import { describe, expect, test } from 'bun:test'
import { GameState } from '../client/src/GameState'
import { getHostStep } from '../client/src/getHostStep'
import {
  getHostActionForKey,
  HOST_ACTIONS,
  isRoundInProgress,
} from '../client/src/hostActions'
import type { HostContestant, HostContext } from '../client/src/hostContextAtom'
import type { TileState } from '../client/src/TileState'

const tile = (step: TileState['step'], isDailyDouble = false): TileState => ({
  answer: ['answer', 'dailyDouble'].includes(step) ? 'A clue' : '',
  isDailyDouble,
  step,
})

const tiles = (step: TileState['step'], first?: TileState) => [
  first ?? tile(step),
  ...Array.from({ length: 29 }, () => tile(step)),
]

const contestant = (
  name: string,
  values: Partial<HostContestant> = {},
): HostContestant => ({
  id: name,
  name,
  question: '',
  score: 0,
  wager: -1,
  ...values,
})

const categories = (step: 'logo' | 'category') =>
  Array.from({ length: 6 }, () => ({ category: '', step }))

const context = (values: Partial<HostContext> = {}): HostContext => ({
  activeContestant: null,
  categories: categories('category'),
  contestants: [contestant('Ann'), contestant('Bob')],
  finalJeopardy: { answer: '', category: '', step: 'logo' },
  game: {
    hasFinalJeopardy: true,
    rounds: [
      { round: 1, values: [200, 400, 600, 800, 1000] },
      { round: 2, values: [400, 800, 1200, 1600, 2000] },
    ],
  },
  gameState: GameState.Jeopardy,
  history: { redoLabel: null, undoLabel: null },
  isMusicPlaying: false,
  isResponseHidden: false,
  isTimerExpired: false,
  isTimerRunning: false,
  tiles: tiles('money'),
  zoomColumn: -1,
  ...values,
})

const ann = contestant('Ann')

describe('next step', () => {
  const cases: [string, Partial<HostContext>, string | null][] = [
    ['lobby', { gameState: GameState.Lobby }, 'next'],
    ['video', { gameState: GameState.Video }, 'next'],
    ['hidden board', { tiles: tiles('logo') }, 'revealTiles'],
    ['hidden categories', { categories: categories('logo') }, 'zoomIn'],
    [
      'zoomed on a hidden category',
      { categories: categories('logo'), zoomColumn: 0 },
      'revealCategory',
    ],
    ['zoomed on a revealed category', { zoomColumn: 0 }, 'nextCategory'],
    ['zoomed on the last category', { zoomColumn: 5 }, 'zoomOut'],
    ['nobody to choose a clue', {}, 'activateRandom'],
    ['no contestants', { contestants: [] }, null],
    ['someone chooses a clue', { activeContestant: ann }, null],
    ['clue opened', { tiles: tiles('money', tile('answer')) }, 'toggleTimer'],
    [
      'buzzers open',
      { isTimerRunning: true, tiles: tiles('money', tile('answer')) },
      null,
    ],
    [
      'nobody knew',
      { isTimerExpired: true, tiles: tiles('money', tile('answer')) },
      'closeClue',
    ],
    [
      'someone buzzed in: the host has to judge',
      { activeContestant: ann, tiles: tiles('money', tile('answer')) },
      null,
    ],
    [
      'clue missing from j-archive',
      { tiles: tiles('money', { ...tile('answer'), answer: '' }) },
      'closeClue',
    ],
    [
      'wagering',
      { activeContestant: ann, tiles: tiles('money', tile('dailyDouble')) },
      null,
    ],
    [
      'Daily Double missed',
      { tiles: tiles('money', tile('answer', true)) },
      'closeClue',
    ],
    ['round finished', { tiles: tiles('blank') }, 'next'],
  ]
  test.each(cases)('%s', (_, values, action) => {
    const value = context(values)
    const step = getHostStep(value)
    expect(step.action).toBe(action as typeof step.action)
    // Never suggest something that does nothing
    for (const id of [step.action, ...step.others]) {
      if (id) expect(HOST_ACTIONS[id].isAvailable(value)).toBe(true)
    }
  })

  test('the game ends after the last round without Final Jeopardy', () => {
    const value = context({
      contestants: [contestant('Ann', { score: 400 }), contestant('Bob')],
      game: { hasFinalJeopardy: false, rounds: context().game.rounds },
      gameState: GameState.DoubleJeopardy,
      tiles: tiles('blank'),
    })
    expect(getHostStep(value)).toMatchObject({
      action: null,
      detail: 'Ann wins with $400!',
      title: 'Game over',
    })
  })

  test('Final Jeopardy, from start to winner', () => {
    const final = (values: Partial<HostContext>) =>
      context({
        gameState: GameState.FinalJeopardy,
        tiles: tiles('logo'),
        ...values,
      })
    const played = { answer: 'A clue', category: 'C', step: 'logo' } as const
    const low = contestant('Low', { question: 'Who?', score: 100, wager: 50 })
    const high = contestant('High', { question: 'What?', score: 900, wager: 0 })

    expect(getHostStep(final({})).action).toBe('advanceFinal')

    // Everyone wagers before the clue, but the host doesn't have to wait
    const wagering = { ...played, step: 'category' } as const
    const waiting = getHostStep(final({ finalJeopardy: wagering }))
    expect(waiting).toMatchObject({ action: null, others: ['advanceFinal'] })
    expect(waiting.detail).toContain('0 of 2 wagered')
    expect(
      getHostStep(final({ contestants: [high, low], finalJeopardy: wagering }))
        .action,
    ).toBe('advanceFinal')
    // And nobody can be judged yet
    expect(
      HOST_ACTIONS.correct.isAvailable(
        final({ activeContestant: low, finalJeopardy: wagering }),
      ),
    ).toBe(false)
    expect(
      getHostStep(final({ finalJeopardy: { ...played, step: 'answer' } }))
        .action,
    ).toBe('playMusic')

    const scoring = final({
      contestants: [high, low],
      finalJeopardy: played,
    })
    expect(getHostStep(scoring).action).toBe('showResponse')
    expect(HOST_ACTIONS.showResponse.label(scoring)).toContain('Low')

    const judging = { ...scoring, activeContestant: low }
    expect(getHostStep(judging).action).toBeNull()
    expect(HOST_ACTIONS.correct.isAvailable(judging)).toBe(true)

    expect(getHostStep(final({ finalJeopardy: played })).title).toBe(
      'Game over',
    )
  })
})

describe('keys', () => {
  test('every key belongs to one action', () => {
    for (const [id, { hotkey }] of Object.entries(HOST_ACTIONS)) {
      if (!hotkey) continue
      const event = { key: hotkey.key, shiftKey: hotkey.shift ?? false }
      expect(getHostActionForKey(event)).toBe(id as 'next')
    }
  })

  test('caps lock does not swap C and Shift + C', () => {
    expect(getHostActionForKey({ key: 'C', shiftKey: false })).toBe('zoomIn')
    expect(getHostActionForKey({ key: 'c', shiftKey: true })).toBe('zoomOut')
  })

  test('V does nothing once the board is filled, or it would bring back played clues', () => {
    const value = context({ tiles: tiles('money', tile('blank')) })
    expect(HOST_ACTIONS.revealTiles.isAvailable(value)).toBe(false)
  })
})

test('leaving a round is only a loss halfway through it', () => {
  const isInProgress = (values: Partial<HostContext>) =>
    isRoundInProgress(context(values))
  expect(isInProgress({ tiles: tiles('money') })).toBe(false)
  expect(isInProgress({ tiles: tiles('money', tile('blank')) })).toBe(true)
  expect(isInProgress({ tiles: tiles('blank', tile('answer')) })).toBe(true)
  expect(isInProgress({ tiles: tiles('blank') })).toBe(false)
})
