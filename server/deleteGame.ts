import { contestantStore } from './contestantStore'
import { emitGames } from './gameSummaries'
import { gameStore } from './gameStore'
import { getHostRoom } from './rooms'
import type { Server } from './Server'
import { spectatorStore } from './spectatorStore'

/* Remove a game and everything that belongs to it, and tell who's in it */
export function deleteGame(io: Server, gameId: string) {
  gameStore.delete(gameId)
  contestantStore.deleteByGameId(gameId)
  spectatorStore.deleteByGameId(gameId)
  io.to(gameId).emit('gameClosed', { gameId })
  io.in([gameId, getHostRoom(gameId)]).socketsLeave([
    gameId,
    getHostRoom(gameId),
  ])
  emitGames(io)
}
