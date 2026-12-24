import { GameState } from '../client/src/GameState'
import type { GameHistory } from '../types/GameHistory'
import { contestantStore } from './contestantStore'
import { getRulings, setRulings, type Ruling } from './rulingStore'
import type { ServerGame } from './ServerGame'

/*
 * Undo and redo, with a copy of the game from before each step. A step can be
 * several events (e.g. a score, closing the clue and whose turn it is), so the
 * host's client says when one starts.
 */
const MAX_STEPS = 50
const MAX_LABEL_LENGTH = 80

type Snapshot = {
  contestants: { id: string; question: string; score: number; wager: number }[]
  game: Pick<
    ServerGame,
    | 'activeContestantId'
    | 'categories'
    | 'finalJeopardy'
    | 'previousActiveContestantId'
    | 'state'
    | 'tiles'
  >
  label: string
  rulings: Ruling[]
}

const histories = new Map<string, { redo: Snapshot[]; undo: Snapshot[] }>()

function takeSnapshot(game: ServerGame, label: string): Snapshot {
  return structuredClone({
    contestants: contestantStore
      .getByGameId(game.id)
      .map(({ id, question, score, wager }) => ({
        id,
        question,
        score,
        wager,
      })),
    game: {
      activeContestantId: game.activeContestantId,
      categories: game.categories,
      finalJeopardy: game.finalJeopardy,
      previousActiveContestantId: game.previousActiveContestantId,
      state: game.state,
      tiles: game.tiles,
    },
    label,
    rulings: getRulings(game.id),
  })
}

function restore(game: ServerGame, snapshot: Snapshot) {
  const previousStep = game.finalJeopardy.step
  Object.assign(game, structuredClone(snapshot.game))
  setRulings(game.id, structuredClone(snapshot.rulings))
  const { step } = game.finalJeopardy
  // Don't lose what was sent in for Final Jeopardy in the meantime
  const isWriting =
    game.state === GameState.FinalJeopardy &&
    (step === 'category' || step === 'answer')
  for (const { id, question, score, wager } of snapshot.contestants) {
    const contestant = contestantStore.contestantsById.get(id)
    if (!contestant) continue
    contestant.score = score
    const isKept = isWriting && contestant.wager >= 0
    if (isKept && step === previousStep) continue
    contestant.question =
      question || (isKept && step === 'answer' ? contestant.question : '')
    contestant.wager = isKept && wager < 0 ? contestant.wager : wager
  }
}

export function startStep(game: ServerGame, label: unknown) {
  const history = histories.get(game.id) ?? { redo: [], undo: [] }
  histories.set(game.id, history)
  history.undo.push(
    takeSnapshot(game, String(label ?? '').slice(0, MAX_LABEL_LENGTH)),
  )
  if (history.undo.length > MAX_STEPS) history.undo.shift()
  history.redo = []
}

/* Whether there was a step to undo or redo */
export function moveInHistory(game: ServerGame, direction: 'redo' | 'undo') {
  const history = histories.get(game.id)
  const snapshot = history?.[direction].pop()
  if (!history || !snapshot) return false
  history[direction === 'undo' ? 'redo' : 'undo'].push(
    takeSnapshot(game, snapshot.label),
  )
  restore(game, snapshot)
  return true
}

export function getHistory(gameId: string): GameHistory {
  const history = histories.get(gameId)
  return {
    redoLabel: history?.redo.at(-1)?.label ?? null,
    undoLabel: history?.undo.at(-1)?.label ?? null,
  }
}

export function clearHistory(gameId: string) {
  histories.delete(gameId)
}
