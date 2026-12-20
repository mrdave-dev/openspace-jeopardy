import type { Express } from 'express'
import { gameStore } from './gameStore'
import { emitGames } from './gameSummaries'
import { sessionStore } from './sessionStore'
import type { UserState } from '../client/src/UserState'
import { contestantStore } from './contestantStore'
import { spectatorStore } from './spectatorStore'
import type { Server } from './Server'
import type { GetGameResponse } from './GetGameResponse'
import type { Session } from './Session'
import { emitContestantJoined } from './emitContestantJoined'
import { getPublicContestant, getPublicGame } from './getPublicGame'
import { getRequestUserId } from './browserId'

export function useApiEndpoints(app: Express, io: Server) {
  app.get('/api/games/:gameId', (req, res) => {
    // game
    const gameId = req.params.gameId
    const game = gameStore.getById(gameId)
    if (!game) {
      res.status(404).json({ error: 'Game not found' })
      return
    }

    const contestants = contestantStore.getByGameId(gameId)
    const spectators = spectatorStore.getByGameId(gameId)

    const users = [...contestants, ...spectators, { userId: game.hostUserId }]
      .map(({ userId }) => sessionStore.getByUserId(userId))
      .filter((session): session is Session => Boolean(session))
      .map((session) => {
        const user: UserState = {
          id: session.userId,
          isConnected: session.isConnected,
          username: session.username,
        }
        return user
      })

    const userId = getRequestUserId(req)
    const isHost = userId === game.hostUserId
    const getGameResponse: GetGameResponse = {
      contestants: contestants.map((contestant) =>
        isHost || contestant.userId === userId
          ? contestant
          : getPublicContestant(contestant),
      ),
      game: isHost ? game : getPublicGame(game),
      spectators,
      users,
    }

    res.json(getGameResponse)
  })

  app.post('/api/games/:gameId/join', (req, res) => {
    const gameId = req.params.gameId
    if (!gameStore.getById(gameId)) {
      res.status(404).json({ error: 'Game not found' })
      return
    }
    const role = req.query.role
    if (role !== 'contestant' && role !== 'spectator') {
      res.status(400).json({ error: 'role must be contestant or spectator' })
      return
    }
    const userId = req.query.userId
    if (!userId || typeof userId !== 'string') {
      res.status(400).json({ error: 'userId is required' })
      return
    }
    // User ids are public, so this has to come from the user's own browser
    if (getRequestUserId(req) !== userId) {
      res.status(403).json({ error: 'You can only join as yourself' })
      return
    }

    const session = sessionStore.getByUserId(userId)
    if (!session) {
      res.status(404).json({ error: 'User not found' })
      return
    }
    const user: UserState = {
      id: session.userId,
      isConnected: session.isConnected,
      username: session.username,
    }

    if (role === 'contestant') {
      // Joining twice (e.g. from a second window) keeps the same contestant
      const contestant =
        contestantStore
          .getByGameId(gameId)
          .find((existing) => existing.userId === userId) ??
        contestantStore.new(gameId, userId)
      emitContestantJoined(io, contestant, user)
      emitGames(io)
      res.status(200).send()
      return
    }

    // Joining twice (e.g. from a second window) keeps the same spectator
    const spectator =
      spectatorStore
        .getByGameId(gameId)
        .find((existing) => existing.userId === userId) ??
      spectatorStore.new(gameId, userId)
    io.to(gameId).emit('spectatorJoined', { spectator, user })
    res.status(200).send()
  })
}
