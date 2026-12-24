import { cancelBuzzes } from './buzzes'
import { contestantStore } from './contestantStore'
import { emitGames } from './gameSummaries'
import { clearHistory } from './gameHistory'
import { gameStore } from './gameStore'
import { getHostRoom } from './rooms'
import type { Server } from './Server'
import { clearRulings } from './rulingStore'
import { spectatorStore } from './spectatorStore'

/* Remove a game and everything that belongs to it, and tell who's in it */
export function deleteGame(io: Server, gameId: string) {
  gameStore.delete(gameId)
  clearHistory(gameId)
  cancelBuzzes(gameId)
  clearRulings(gameId)
  contestantStore.deleteByGameId(gameId)
  spectatorStore.deleteByGameId(gameId)
  io.to(gameId).emit('gameClosed', { gameId })
  io.in([gameId, getHostRoom(gameId)]).socketsLeave([
    gameId,
    getHostRoom(gameId),
  ])
  emitGames(io)
}
