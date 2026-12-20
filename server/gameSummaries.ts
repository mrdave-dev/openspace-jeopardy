import type { GameSummary } from '../types/GameSummary'
import { contestantStore } from './contestantStore'
import { gameStore } from './gameStore'
import type { Server } from './Server'
import { sessionStore } from './sessionStore'

function getGameSummaries(): GameSummary[] {
  return gameStore.getAll().map(({ hostUserId, id, name, state }) => ({
    contestantsCount: contestantStore.getByGameId(id).length,
    hostName: sessionStore.getByUserId(hostUserId)?.username ?? '',
    hostUserId,
    id,
    name,
    state,
  }))
}

/* Update the list of games for everyone in the lobby */
export function emitGames(io: Server) {
  io.to('lobby').emit('games', getGameSummaries())
}
