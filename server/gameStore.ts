import { GameState } from '../client/src/GameState'
import type { ServerGame } from './ServerGame'
import { getEpisodeRounds } from './getEpisodeRounds'
import { initialTilesState } from './TilesState'
import { randomId } from './randomId'

// What a game starts with, also when it's played again with another episode
function getInitialState(episodeId: string) {
  const { hasFinalJeopardy, rounds } = getEpisodeRounds(episodeId)
  return {
    activeContestantId: null,
    categories: Array.from({ length: 6 }, () => ({
      category: '',
      step: 'logo' as const,
    })),
    episodeId,
    finalJeopardy: { answer: '', category: '', step: 'logo' as const },
    hasFinalJeopardy,
    previousActiveContestantId: null,
    recordId: randomId(),
    rounds,
    startedAt: Date.now(),
    state: GameState.Lobby,
    // Each game changes its own copy
    tiles: structuredClone(initialTilesState),
  }
}

export const gameStore = {
  gamesById: new Map<string, ServerGame>(),
  indexByHostUserId: new Map<string, string>(),

  new(episodeId: string, hostUserId: string, name: string): ServerGame {
    const newGame: ServerGame = {
      ...getInitialState(episodeId),
      id: randomId(),
      hostUserId,
      name,
    }
    this.set(newGame)
    return newGame
  },

  restart(game: ServerGame, episodeId: string) {
    Object.assign(game, getInitialState(episodeId))
  },

  delete(id: string) {
    const game = this.gamesById.get(id)
    if (!game) return
    this.gamesById.delete(id)
    if (this.indexByHostUserId.get(game.hostUserId) === id) {
      this.indexByHostUserId.delete(game.hostUserId)
    }
  },

  getAll() {
    return [...this.gamesById.values()]
  },

  getByHostUserId(hostUserId: string) {
    const gameId = this.indexByHostUserId.get(hostUserId)
    return gameId ? this.gamesById.get(gameId) || null : null
  },

  getById(id: string) {
    return this.gamesById.get(id)
  },

  set(game: ServerGame) {
    this.gamesById.set(game.id, game)
    this.indexByHostUserId.set(game.hostUserId, game.id)
  },
}
