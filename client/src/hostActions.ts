import { GAME_STATE_NAMES, GameState } from './GameState'
import { getNextGameState } from './getNextGameState'
import { getPreviousGameState } from './getPreviousGameState'
import { isBoardGameState } from './getRoundForGameState'
import type { HostContestant, HostContext } from './hostContextAtom'

/*
 * Every action the host has during a game. The shortcuts, the buttons and the
 * list of keys all come from here, so they can't disagree. What each action
 * does is in runHostAction.ts.
 */
export type HostActionId =
  | 'activateRandom'
  | 'advanceFinal'
  | 'closeClue'
  | 'correct'
  | 'incorrect'
  | 'next'
  | 'nextCategory'
  | 'playMusic'
  | 'previous'
  | 'redo'
  | 'revealCategory'
  | 'revealTiles'
  | 'showResponse'
  | 'toggleResponse'
  | 'toggleTimer'
  | 'undo'
  | 'zoomIn'
  | 'zoomOut'

type Hotkey = {
  key: string // KeyboardEvent.key, lower case
  label: string
  shift?: boolean // Only checked when given
}

export type HostAction = {
  // What the key does, for the list of keys
  description: string
  // Actions without a key are only suggested as the next step (Enter)
  hotkey?: Hotkey
  isAvailable: (context: HostContext) => boolean
  label: (context: HostContext) => string
}

export function getOpenClue({ gameState, tiles }: HostContext) {
  if (!isBoardGameState(gameState)) return null
  return (
    tiles.find(({ step }) => step === 'answer' || step === 'dailyDouble') ??
    null
  )
}

/* Who has yet to be scored in Final Jeopardy, in the order they're revealed */
export function getUnscoredContestants({ contestants }: HostContext) {
  return contestants
    .filter(({ wager }) => wager >= 0)
    .sort((a: HostContestant, b: HostContestant) => a.score - b.score)
}

/* Whether going to another game state loses the progress on the board */
export function isRoundInProgress({ gameState, tiles }: HostContext) {
  return (
    isBoardGameState(gameState) &&
    tiles.some(({ step }) => !['logo', 'money'].includes(step)) &&
    !tiles.every(({ step }) => step === 'blank')
  )
}

const isAnswerOpen = (context: HostContext) =>
  getOpenClue(context)?.step === 'answer'

const isBoardHidden = ({ gameState, tiles }: HostContext) =>
  isBoardGameState(gameState) && tiles.every(({ step }) => step === 'logo')

const isJudging = (context: HostContext) => {
  if (!context.activeContestant) return false
  return context.gameState === GameState.FinalJeopardy
    ? context.finalJeopardy.step === 'logo' &&
        context.activeContestant.wager >= 0
    : isAnswerOpen(context)
}

const isCategoryRevealed = ({ categories, zoomColumn }: HostContext) =>
  categories[zoomColumn]?.step === 'category'

export const HOST_ACTIONS: Record<HostActionId, HostAction> = {
  revealTiles: {
    description: 'Reveal the dollar values',
    hotkey: { key: 'v', label: 'V' },
    isAvailable: isBoardHidden,
    label: () => 'Reveal the dollar values',
  },
  zoomIn: {
    description: 'Zoom in on the categories',
    hotkey: { key: 'c', label: 'C', shift: false },
    isAvailable: (context) =>
      isBoardGameState(context.gameState) &&
      !getOpenClue(context) &&
      context.zoomColumn < 0,
    label: () => 'Show the categories',
  },
  revealCategory: {
    description: 'Reveal the category',
    isAvailable: (context) =>
      isBoardGameState(context.gameState) &&
      context.zoomColumn >= 0 &&
      !isCategoryRevealed(context),
    label: () => 'Reveal the category',
  },
  nextCategory: {
    description: 'Next category',
    hotkey: { key: 'arrowright', label: '→' },
    isAvailable: ({ gameState, zoomColumn }) =>
      isBoardGameState(gameState) && zoomColumn >= 0 && zoomColumn < 5,
    label: () => 'Next category',
  },
  zoomOut: {
    description: 'Back to the whole board',
    hotkey: { key: 'c', label: 'Shift + C', shift: true },
    isAvailable: ({ gameState, zoomColumn }) =>
      isBoardGameState(gameState) && zoomColumn >= 0,
    label: () => 'Back to the whole board',
  },
  activateRandom: {
    description: 'Pick a random contestant to choose a clue',
    hotkey: { key: 'a', label: 'A' },
    isAvailable: (context) =>
      isBoardGameState(context.gameState) &&
      context.contestants.length > 0 &&
      !getOpenClue(context),
    label: () => 'Pick who goes first',
  },
  toggleTimer: {
    description: 'Open the buzzers, or start the 5 seconds to answer',
    hotkey: { key: ' ', label: 'Space' },
    isAvailable: isAnswerOpen,
    label: ({ activeContestant, isTimerRunning }) =>
      isTimerRunning
        ? 'Stop the timer'
        : activeContestant
          ? 'Start their 5 seconds'
          : 'Open the buzzers',
  },
  correct: {
    description: 'Correct response',
    hotkey: { key: 'y', label: 'Y' },
    isAvailable: isJudging,
    label: () => '✓ Correct',
  },
  incorrect: {
    description: 'Incorrect response',
    hotkey: { key: 'x', label: 'X' },
    isAvailable: isJudging,
    label: () => '✗ Wrong',
  },
  closeClue: {
    description: 'Close the clue',
    hotkey: { key: 'escape', label: 'Esc' },
    isAvailable: isAnswerOpen,
    label: () => 'Close the clue',
  },
  advanceFinal: {
    description: 'Next step of Final Jeopardy',
    isAvailable: ({ gameState }) => gameState === GameState.FinalJeopardy,
    label: ({ finalJeopardy }) =>
      ({
        logo: 'Reveal the category',
        category: 'Reveal the clue',
        answer: 'Collect the responses',
      })[finalJeopardy.step],
  },
  playMusic: {
    description: 'Play the Final Jeopardy music (30 seconds)',
    hotkey: { key: 'm', label: 'M' },
    isAvailable: ({ finalJeopardy, gameState, isMusicPlaying }) =>
      gameState === GameState.FinalJeopardy &&
      finalJeopardy.step === 'answer' &&
      !isMusicPlaying,
    label: () => 'Play the music',
  },
  showResponse: {
    description: 'Show the next Final Jeopardy response',
    isAvailable: (context) =>
      context.gameState === GameState.FinalJeopardy &&
      context.finalJeopardy.step === 'logo' &&
      getUnscoredContestants(context).length > 0,
    label: (context) =>
      `Show ${getUnscoredContestants(context)[0]?.name}'s response`,
  },
  toggleResponse: {
    description: 'Hide or show the correct response on the host page',
    hotkey: { key: 'h', label: 'H' },
    isAvailable: () => true,
    label: ({ isResponseHidden }) =>
      isResponseHidden ? 'Show response' : 'Hide response',
  },
  undo: {
    description: 'Undo, e.g. a wrong ruling (also Ctrl + Z)',
    hotkey: { key: 'u', label: 'U', shift: false },
    isAvailable: ({ history }) => history.undoLabel !== null,
    label: ({ history }) => `Undo: ${history.undoLabel ?? ''}`,
  },
  redo: {
    description: 'Redo (also Ctrl + Shift + Z)',
    hotkey: { key: 'u', label: 'Shift + U', shift: true },
    isAvailable: ({ history }) => history.redoLabel !== null,
    label: ({ history }) => `Redo: ${history.redoLabel ?? ''}`,
  },
  next: {
    description: 'Next part of the game',
    hotkey: { key: 'n', label: 'N' },
    isAvailable: ({ game, gameState }) =>
      getNextGameState(gameState, game) !== gameState,
    label: ({ game, gameState }) =>
      `Go to ${GAME_STATE_NAMES[getNextGameState(gameState, game)]}`,
  },
  previous: {
    description: 'Previous part of the game',
    hotkey: { key: 'p', label: 'P' },
    isAvailable: ({ game, gameState }) =>
      getPreviousGameState(gameState, game) !== gameState,
    label: ({ game, gameState }) =>
      `← ${GAME_STATE_NAMES[getPreviousGameState(gameState, game)]}`,
  },
}

export function getHostActionForKey(
  event: Pick<KeyboardEvent, 'key' | 'shiftKey'>,
): HostActionId | null {
  const key = event.key.toLowerCase()
  for (const [id, { hotkey }] of Object.entries(HOST_ACTIONS)) {
    if (hotkey?.key !== key) continue
    if (hotkey.shift !== undefined && hotkey.shift !== event.shiftKey) continue
    return id as HostActionId
  }
  return null
}
