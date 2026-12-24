import { contestantStore } from './contestantStore'
import { deleteGame } from './deleteGame'
import { emitGames } from './gameSummaries'
import { clearHistory, getHistory } from './gameHistory'
import { gameStore } from './gameStore'
import { isGameHost } from './isGameHost'
import { EpisodeError, loadEpisode } from './loadEpisode'
import type { Server } from './Server'
import { getHostRoom } from './rooms'
import { clearRulings } from './rulingStore'
import { safeOn } from './safeOn'
import type { Socket } from './Socket'

/* Only for the host: ending a game, or playing another one with the same players */
export function onGameManagementEvents(socket: Socket, io: Server) {
  const on = safeOn(socket)

  on('closeGame', (data) => {
    const game = gameStore.getById(data?.gameId)
    if (!game || !isGameHost(socket, game)) return
    console.log('closeGame', game.id)
    deleteGame(io, game.id)
  })

  on('restartGame', async (data, callback) => {
    const respond = typeof callback === 'function' ? callback : () => {}
    const game = gameStore.getById(data?.gameId)
    if (!game || !isGameHost(socket, game)) {
      respond({ error: 'Only the host can start a new game' })
      return
    }
    let episodeId: string
    try {
      episodeId = await loadEpisode(data.episodeId)
    } catch (error) {
      console.error('Failed to load episode:', error)
      respond({
        error:
          error instanceof EpisodeError
            ? error.message
            : 'Could not load the episode',
      })
      return
    }
    // Downloading can take a while
    if (!gameStore.getById(game.id)) {
      respond({ error: 'The game has ended' })
      return
    }
    console.log('restartGame', { episodeId, gameId: game.id })
    gameStore.restart(game, episodeId)
    clearHistory(game.id)
    clearRulings(game.id)
    io.to(getHostRoom(game.id)).emit('history', getHistory(game.id))
    for (const contestant of contestantStore.getByGameId(game.id)) {
      contestant.question = ''
      contestant.score = 0
      contestant.wager = -1
    }
    respond({})
    io.to(game.id).emit('gameRestarted', { gameId: game.id })
    emitGames(io)
  })
}
