import { GameState } from '../client/src/GameState'
import { getRoundForGameState } from '../client/src/getRoundForGameState'
import { contestantStore } from './contestantStore'
import { gameStore } from './gameStore'
import { getFastestBuzz } from './getFastestBuzz'
import type { Server } from './Server'
import type { ServerGame } from './ServerGame'

/*
 * Who buzzed in first is decided by reaction time, which each device measures
 * itself, and not by whose buzz arrives first: that depends on the connection
 * and the phone. So after the first buzz, the other contestants' devices are
 * asked to answer once they can't be faster anymore.
 */
export const MAX_WAIT_MS = 1000

// Contestant id to reaction time, for games where a buzz is being decided
const pendingBuzzes = new Map<string, Map<string, number>>()

// The last buzz that won, to keep with the ruling on the response
const wonBuzzes = new Map<
  string,
  { contestantId: string; reactionMs: number }
>()

export function getWonReactionMs(gameId: string, contestantId: string) {
  const buzz = wonBuzzes.get(gameId)
  return buzz?.contestantId === contestantId ? buzz.reactionMs : null
}

export function canBuzz(game: ServerGame) {
  return (
    game.state !== GameState.FinalJeopardy &&
    Boolean(getRoundForGameState(game.state)) &&
    !game.activeContestantId &&
    game.tiles.flat().some(({ step }) => step === 'answer')
  )
}

export async function addBuzz(
  io: Server,
  game: ServerGame,
  contestantId: string,
  reactionMs: number,
) {
  const pending = pendingBuzzes.get(game.id)
  if (pending) {
    if (!pending.has(contestantId)) pending.set(contestantId, reactionMs)
    return
  }

  const buzzes = new Map([[contestantId, reactionMs]])
  pendingBuzzes.set(game.id, buzzes)
  await waitForOthers(io, game.id, contestantId, reactionMs)

  // The host may have done something else in the meantime
  if (pendingBuzzes.get(game.id) !== buzzes) return
  pendingBuzzes.delete(game.id)
  if (gameStore.getById(game.id) !== game || !canBuzz(game)) return

  const fastestId = getFastestBuzz(buzzes)
  console.log('buzzes (ms)', { fastestId, ...Object.fromEntries(buzzes) })
  game.activeContestantId = fastestId
  if (fastestId !== null) {
    wonBuzzes.set(game.id, {
      contestantId: fastestId,
      reactionMs: Math.round(buzzes.get(fastestId) ?? 0),
    })
  }
  io.to(game.id).emit('clearTimer')
  io.to(game.id).emit('setActiveContestant', { contestantId: fastestId })
}

export function cancelBuzzes(gameId: string) {
  pendingBuzzes.delete(gameId)
  wonBuzzes.delete(gameId)
}

async function waitForOthers(
  io: Server,
  gameId: string,
  contestantId: string,
  reactionMs: number,
) {
  const otherUserIds = new Set(
    contestantStore
      .getByGameId(gameId)
      .filter(({ id }) => id !== contestantId)
      .map(({ userId }) => userId),
  )
  const socketIds = [...(io.sockets.adapter.rooms.get(gameId) ?? [])]
  await Promise.allSettled(
    socketIds.map(async (id) => {
      const socket = io.sockets.sockets.get(id)
      if (!socket || !otherUserIds.has(socket.data.userId)) return
      // A device that's asleep or offline can't hold up the game
      await socket.timeout(MAX_WAIT_MS).emitWithAck('buzzCheck', { reactionMs })
    }),
  )
}
