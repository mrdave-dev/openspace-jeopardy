import type { TileState } from '../client/src/TileState'
import type { UserState } from '../client/src/UserState'
import { initialTileState } from '../client/src/tilesAtoms'
import { initialCategoryState } from '../client/src/categoriesAtoms'
import { GameState } from '../client/src/GameState'
import { getMaxWager } from '../client/src/getMaxWager'
import { getTileValue } from '../client/src/getTileValue'
import { getRoundForGameState } from '../client/src/getRoundForGameState'
import { isGameState } from '../client/src/isGameState'
import { FINAL_JEOPARDY_ROUND } from '../client/src/Round'
import type { Contestant } from './Contestant'
import type { Server } from './Server'
import type { ServerGame } from './ServerGame'
import type { Socket } from './Socket'
import { addBuzz, canBuzz, cancelBuzzes, getWonReactionMs } from './buzzes'
import { contestantStore } from './contestantStore'
import { emitContestantJoined } from './emitContestantJoined'
import { gameStore } from './gameStore'
import { emitGames } from './gameSummaries'
import { getHistory, moveInHistory, startStep } from './gameHistory'
import { getAnswer } from './getAnswer'
import { getCategory } from './getCategory'
import { getPublicGame } from './getPublicGame'
import { isGameHost } from './isGameHost'
import { EpisodeError, loadEpisode } from './loadEpisode'
import { getHostRoom, leaveGames } from './rooms'
import { getRulings, setRulings } from './rulingStore'
import { safeOn } from './safeOn'
import { saveGameRecord } from './saveGameRecord'
import { sessionStore } from './sessionStore'
import { spectatorStore } from './spectatorStore'

const MAX_GAME_NAME_LENGTH = 100
const MAX_GAMES_PER_HOST = 5
const MAX_QUESTION_LENGTH = 1000
// For what contestants were still typing when the responses are collected
const COLLECT_MS = 3000

// When the Final Jeopardy responses of a game were collected
const collectedAt = new WeakMap<ServerGame, number>()

/*
 * Events that the host's client has already applied are sent with socket.to,
 * which skips that client, but not the host's other windows. The others are
 * sent to everyone with io.to.
 */
export function onGameEvents(socket: Socket, io: Server) {
  const on = safeOn(socket)

  /* A Final Jeopardy wager that the contestant didn't make themselves */
  const lockWager = (contestant: Contestant, wager: number) => {
    contestant.wager = wager
    io.to([getHostRoom(contestant.gameId), contestant.userId]).emit(
      'setContestantWager',
      { contestantId: contestant.id, wager },
    )
  }

  /* The game, if this socket is allowed to run it */
  const getHostedGame = (gameId: string) => {
    const game = gameStore.getById(gameId)
    if (game && isGameHost(socket, game)) return game
    console.warn(`${socket.data.userId} doesn't host game ${gameId}`)
    return null
  }

  on('activateRandomContestant', ({ contestantId, gameId }) => {
    const game = getHostedGame(gameId)
    if (!game) return
    console.log('activateRandomContestant', { contestantId, gameId })
    if (!getContestant(game, contestantId)) return
    game.activeContestantId = contestantId
    game.previousActiveContestantId = contestantId
    socket.to(gameId).emit('activateRandomContestant', { contestantId })
  })

  on('clearTimer', ({ gameId }) => {
    if (!getHostedGame(gameId)) return
    console.log('clearTimer', { gameId })
    io.to(gameId).emit('clearTimer')
  })

  on('contestantBuzzer', async ({ contestantId, gameId, reactionMs }) => {
    console.log('contestantBuzzer', { contestantId, gameId, reactionMs })
    const game = gameStore.getById(gameId)
    if (!game) {
      console.error(`Game not found for gameId: ${gameId}`)
      return
    }
    if (getContestant(game, contestantId)?.userId !== socket.data.userId) return
    if (!Number.isFinite(reactionMs) || reactionMs < 0) return
    if (!canBuzz(game)) return
    await addBuzz(io, game, contestantId, reactionMs)
  })

  on('getGame', (gameId: string) => {
    console.log('getGame', gameId)
    const game = gameStore.getById(gameId)
    if (!game) {
      console.error(`Game not found for gameId: ${gameId}`)
      return
    }
    socket.emit('game', isGameHost(socket, game) ? game : getPublicGame(game))
  })

  on('hostNewGame', async ({ episodeId, name }, callback) => {
    console.log('hostNewGame', { episodeId })
    const hasTooMany = () =>
      gameStore.getAll().filter((game) => isGameHost(socket, game)).length >=
      MAX_GAMES_PER_HOST
    const tooManyError = {
      error: `You already have ${MAX_GAMES_PER_HOST} games. End one in the lobby first`,
    }
    if (hasTooMany()) {
      callback?.(tooManyError)
      return
    }
    let loadedEpisodeId: string
    try {
      loadedEpisodeId = await loadEpisode(episodeId)
    } catch (error) {
      console.error('Failed to load episode:', error)
      callback?.({
        error:
          error instanceof EpisodeError
            ? error.message
            : 'Could not load the episode',
      })
      return
    }
    // Again, as they may have started others while it was downloading
    if (hasTooMany()) {
      callback?.(tooManyError)
      return
    }
    callback?.({})
    const newGame = gameStore.new(
      loadedEpisodeId,
      socket.data.userId,
      String(name ?? '')
        .trim()
        .slice(0, MAX_GAME_NAME_LENGTH) || `${socket.data.username}'s game`,
    )
    // They may have left while it was downloading. It's still in the lobby
    if (socket.connected) socket.join([newGame.id, getHostRoom(newGame.id)])
    socket.emit('gameCreated', newGame)
    emitGames(io)
  })

  on('joinGame', ({ gameId, userRole }) => {
    console.log('joinGame', { gameId, userRole })
    // Anything else isn't a game, but may be the name of another room
    const game = gameStore.getById(gameId)
    if (!game) {
      console.error(`Game not found for gameId: ${gameId}`)
      return
    }
    socket.leave('lobby')
    leaveGames(socket)
    socket.join(gameId)

    const session = sessionStore.getByUserId(socket.data.userId)
    if (!session) {
      console.error(`Session not found for userId: ${socket.data.userId}`)
      return
    }
    const user: UserState = {
      id: session.userId,
      isConnected: true,
      username: session.username,
    }

    if (userRole === 'host') {
      if (!isGameHost(socket, game)) return
      socket.join(getHostRoom(gameId))
      const correctResponse = getOpenCorrectResponse(game)
      if (correctResponse !== null) {
        socket.emit('setCorrectResponse', { correctResponse })
      }
      socket.emit('history', getHistory(gameId))
      sendSubmissions(socket, gameId)
      return
    }

    if (userRole === 'contestant') {
      const contestants = contestantStore.getByGameId(gameId)
      const contestant = contestants.find(
        ({ userId }) => userId === socket.data.userId,
      )
      if (!contestant) {
        console.error('Contestant not found', {
          username: user.username,
          gameId: gameId,
        })
        return
      }

      emitContestantJoined(io, contestant, user)
      return
    }

    if (userRole === 'spectator') {
      const spectators = spectatorStore.getByGameId(gameId)
      const spectator = spectators.find(
        ({ userId }) => userId === socket.data.userId,
      )
      if (!spectator) {
        console.error('Spectator not found', {
          username: user.username,
          gameId: gameId,
        })
        return
      }

      io.to(gameId).emit('spectatorJoined', { spectator, user })
      return
    }
  })

  on('resetTiles', ({ gameId }) => {
    const game = getHostedGame(gameId)
    if (!game) return
    console.log('resetTiles', { gameId })
    for (let column = 0; column < 6; column++) {
      game.categories[column] = { ...initialCategoryState }
      for (let row = 0; row < 5; row++) {
        game.tiles[column][row] = { ...initialTileState }
      }
    }
  })

  on('restartTimer', ({ gameId }) => {
    if (!getHostedGame(gameId)) return
    console.log('restartTimer', { gameId })
    socket.to(gameId).emit('restartTimer')
  })

  on('setCategoryState', ({ column, gameId, state: { step } }) => {
    const game = getHostedGame(gameId)
    if (!game) return
    console.log('setCategoryState', { column, gameId, step })
    if (!Number.isInteger(column)) return
    const state = game.categories[column]
    if (!state || !['logo', 'category'].includes(step)) return
    state.step = step
    if (step === 'category') {
      state.category = getCategory({
        column,
        episodeId: game.episodeId,
        round: getRoundForGameState(game.state) ?? 0,
      })
    }
    io.to(gameId).emit('setCategoryState', { column, state })
  })

  on('revealTiles', ({ gameId }) => {
    const game = getHostedGame(gameId)
    if (!game) return
    console.log('revealTiles', { gameId })
    for (const tile of game.tiles.flat()) {
      // Not the clues that have been played
      if (tile.step === 'logo') tile.step = 'money'
    }
    socket.to(gameId).emit('revealTiles')
  })

  on('ruleResponse', ({ contestantId, gameId, isCorrect }) => {
    const game = getHostedGame(gameId)
    const contestant = game && getContestant(game, contestantId)
    if (!contestant || typeof isCorrect !== 'boolean') return
    if (game.activeContestantId !== contestantId) return
    const place = getRuledPlace(game, contestant.wager)
    if (!place) return
    console.log('ruleResponse', { contestantId, gameId, isCorrect })
    setRulings(gameId, [
      ...getRulings(gameId),
      {
        ...place,
        answeredAt: Date.now(),
        isCorrect,
        playerId: contestant.userId,
        reactionMs:
          place.kind === 'clue' ? getWonReactionMs(gameId, contestantId) : null,
      },
    ])
    saveGameRecord(game)
  })

  on('setActiveContestant', ({ contestantId, gameId }) => {
    const game = getHostedGame(gameId)
    if (!game) return
    console.log('setActiveContestant', { contestantId, gameId })
    if (contestantId !== null && !getContestant(game, contestantId)) return
    cancelBuzzes(gameId)
    game.activeContestantId = contestantId
    io.to(gameId).emit('setActiveContestant', { contestantId })
  })

  on('setContestantQuestion', ({ contestantId, gameId, question }) => {
    const game = gameStore.getById(gameId)
    const contestant = game && getContestant(game, contestantId)
    if (!contestant) {
      console.error(`Contestant not found for contestantId: ${contestantId}`)
      return
    }
    if (typeof question !== 'string') return
    const isOwn = contestant.userId === socket.data.userId
    const canAnswer =
      isOwn &&
      game.state === GameState.FinalJeopardy &&
      (game.finalJeopardy.step === 'answer' ||
        (contestant.wager >= 0 &&
          Date.now() - (collectedAt.get(game) ?? 0) < COLLECT_MS))
    if (!canAnswer && !isGameHost(socket, game)) return
    console.log('setContestantQuestion', { contestantId, gameId })
    contestant.question = question.slice(0, MAX_QUESTION_LENGTH)
    // They joined after the wagers
    if (canAnswer && contestant.wager < 0) lockWager(contestant, 0)
    // Resetting is fine to broadcast to all contestants
    // Setting question should not be broadcast to all contestants
    const room = question === '' ? gameId : getHostRoom(gameId)
    io.to(room).emit('setContestantQuestion', {
      contestantId,
      question: contestant.question,
    })
  })

  on('setContestantScore', ({ contestantId, gameId, score }) => {
    const game = getHostedGame(gameId)
    const contestant = game && getContestant(game, contestantId)
    if (!contestant || !Number.isSafeInteger(score)) return
    console.log('setContestantScore', { contestantId, gameId, score })
    contestant.score = score
    io.to(gameId).emit('setContestantScore', { contestantId, score })
    saveGameRecord(game)
  })

  on('setContestantWager', ({ contestantId, gameId, wager }) => {
    const game = gameStore.getById(gameId)
    const contestant = game && getContestant(game, contestantId)
    if (!contestant) {
      console.error(`Contestant not found for contestantId: ${contestantId}`)
      return
    }
    if (!Number.isSafeInteger(wager)) return
    if (!isGameHost(socket, game)) {
      if (contestant.userId !== socket.data.userId || wager < 0) return
      // A wager replaces the value of a clue, so only when one is asked for
      const canWager =
        // Not anymore once they can see the clue
        (game.state === GameState.FinalJeopardy &&
          game.finalJeopardy.step === 'category') ||
        (game.activeContestantId === contestantId &&
          hasTile(game, 'dailyDouble'))
      if (!canWager) return
    }
    console.log('setContestantWager', { contestantId, gameId })
    const { score } = contestant
    const maxWager = getMaxWager({ game, gameState: game.state, score })
    contestant.wager = wager < 0 ? -1 : Math.min(wager, maxWager)
    // Resetting wager is fine to broadcast to all contestants
    // Setting wager should not be broadcast to all contestants
    const room = wager < 0 ? gameId : getHostRoom(gameId)
    io.to(room).emit('setContestantWager', {
      contestantId,
      wager: contestant.wager,
    })
    // Final Jeopardy is over when the last wager has been scored
    if (wager < 0) saveGameRecord(game)
  })

  on('setFinalJeopardyState', ({ gameId, state: { step } }) => {
    const game = getHostedGame(gameId)
    if (!game) return
    console.log('setFinalJeopardyState', { gameId, step })
    if (!['logo', 'category', 'answer'].includes(step)) return
    // Only the step comes from the host: the rest is in the database
    const state = game.finalJeopardy
    if (state.step === 'answer' && step === 'logo') {
      collectedAt.set(game, Date.now())
    }
    state.step = step
    if (state.step === 'category') {
      const category = getCategory({
        column: 0,
        episodeId: game.episodeId,
        round: FINAL_JEOPARDY_ROUND,
      })
      if (!category) {
        console.error('Final Jeopardy category not found')
      } else {
        state.category = category
      }
    }
    if (state.step === 'answer') {
      for (const contestant of contestantStore.getByGameId(gameId)) {
        if (contestant.wager < 0) lockWager(contestant, 0)
      }
      const answer = getAnswer({
        column: 1,
        episodeId: game.episodeId,
        row: 1,
        round: FINAL_JEOPARDY_ROUND,
      })
      if (!answer) {
        console.error('Final Jeopardy answer not found')
      } else {
        state.answer = answer.answer
        io.to(getHostRoom(gameId)).emit('setCorrectResponse', {
          correctResponse: answer.correctResponse,
        })
      }
    }
    io.to(gameId).emit('setFinalJeopardyState', { state })
    saveGameRecord(game)
  })

  on('setGameState', ({ gameId, gameState }, callback) => {
    const game = getHostedGame(gameId)
    if (!game) return
    console.log('setGameState', { gameId, gameState })
    if (!isGameState(gameState)) return
    game.state = gameState
    cancelBuzzes(gameId)
    emitGames(io)
    callback?.()
    socket.to(gameId).emit('setGameState', { gameId, gameState })
  })

  on('startStep', ({ gameId, label }) => {
    const game = getHostedGame(gameId)
    if (!game) return
    startStep(game, label)
    io.to(getHostRoom(gameId)).emit('history', getHistory(gameId))
  })

  for (const direction of ['undo', 'redo'] as const) {
    on(direction, ({ gameId }) => {
      const game = getHostedGame(gameId)
      if (!game || !moveInHistory(game, direction)) return
      cancelBuzzes(gameId)
      saveGameRecord(game)
      console.log(direction, { gameId })
      const hostRoom = getHostRoom(gameId)
      // Everyone loads the game again
      io.to(gameId).emit('gameRestored', { gameId, gameState: game.state })
      io.to(hostRoom).emit('history', getHistory(gameId))
      const correctResponse = getOpenCorrectResponse(game)
      if (correctResponse !== null) {
        io.to(hostRoom).emit('setCorrectResponse', { correctResponse })
      }
      emitGames(io)
    })
  }

  on('setPreviousActiveContestant', ({ contestantId, gameId }) => {
    const game = getHostedGame(gameId)
    if (!game) return
    console.log('setPreviousActiveContestant', { contestantId, gameId })
    if (!getContestant(game, contestantId)) return
    game.previousActiveContestantId = contestantId
  })

  on('cycleTileState', ({ gameId, column, row, step }) => {
    console.log('cycleTileState', { gameId, column, row })
    const game = gameStore.getById(gameId)
    if (!game) {
      console.error(`Game not found for gameId: ${gameId}`)
      return
    }

    if (!Number.isInteger(column) || !Number.isInteger(row)) return
    const oldState = game.tiles[column]?.[row]
    if (!oldState) return
    // A second click, or another window, was first
    if (step !== undefined && step !== oldState.step) return
    if (!isGameHost(socket, game)) {
      // Contestants only open the Daily Double that they have wagered on
      const contestant = getContestant(game, game.activeContestantId)
      if (contestant?.userId !== socket.data.userId) return
      if (oldState.step !== 'dailyDouble' || contestant.wager < 0) return
    }

    const answer = getAnswer({
      column: column + 1,
      episodeId: game.episodeId,
      row: row + 1,
      round: getRoundForGameState(game.state) ?? 0,
    })

    const nextStep = (
      {
        logo: 'money',
        money: answer?.isDailyDouble ? 'dailyDouble' : 'answer',
        dailyDouble: 'answer',
        answer: 'blank',
        blank: 'logo',
      } as const
    )[oldState.step]

    const newState: TileState = { ...oldState, step: nextStep }

    if (nextStep === 'dailyDouble' || nextStep === 'answer') {
      if (answer) {
        newState.answer = answer.answer
        newState.isDailyDouble = answer.isDailyDouble
      }
      // Empty for a missing clue, or the host would see the previous response
      io.to(getHostRoom(gameId)).emit('setCorrectResponse', {
        correctResponse: answer?.correctResponse ?? '',
      })
    }

    game.tiles[column][row] = newState
    if (nextStep === 'blank') saveGameRecord(game)
    cancelBuzzes(gameId)

    if (nextStep === 'answer' && oldState.step !== 'dailyDouble') {
      game.activeContestantId = null
      io.to(gameId).emit('setActiveContestant', { contestantId: null })
    }

    if (
      nextStep === 'blank' &&
      !game.activeContestantId &&
      game.previousActiveContestantId !== null
    ) {
      game.activeContestantId = game.previousActiveContestantId
      io.to(gameId).emit('setActiveContestant', {
        contestantId: game.previousActiveContestantId,
      })
    }

    if (nextStep === 'dailyDouble') {
      // Wagers come before the clue, so only the host gets its text
      const hostRoom = getHostRoom(gameId)
      const state = { ...newState, answer: '' }
      io.to(hostRoom).emit('setTileState', { column, row, state: newState })
      io.to(gameId)
        .except(hostRoom)
        .emit('setTileState', { column, row, state })
      return
    }
    io.to(gameId).emit('setTileState', { column, row, state: newState })
  })

  on('toggleTimer', ({ gameId }) => {
    if (!getHostedGame(gameId)) return
    console.log('toggleTimer', { gameId })
    socket.to(gameId).emit('toggleTimer')
  })

  on('zoomCategories', ({ direction, gameId }) => {
    if (!getHostedGame(gameId)) return
    if (direction !== 'in' && direction !== 'out') return
    console.log('zoomCategories', { direction, gameId })
    socket.to(gameId).emit('zoomCategories', { direction })
  })

  on('panCategories', ({ gameId }) => {
    if (!getHostedGame(gameId)) return
    console.log('panCategories', { gameId })
    socket.to(gameId).emit('panCategories')
  })
}

/* Which clue a ruling is about, and what it's worth. Null if it's too early */
function getRuledPlace(game: ServerGame, wager: number) {
  if (game.state === GameState.FinalJeopardy) {
    const { answer, step } = game.finalJeopardy
    if (step !== 'logo' || !answer || wager < 0) return null
    const round = FINAL_JEOPARDY_ROUND
    return { column: 1, kind: 'final' as const, round, row: 1, value: wager }
  }
  const round = getRoundForGameState(game.state)
  if (!round) return null
  for (const [column, tiles] of game.tiles.entries()) {
    const row = tiles.findIndex(({ step }) => step === 'answer')
    if (row < 0) continue
    return {
      column: column + 1,
      kind: tiles[row].isDailyDouble
        ? ('dailyDouble' as const)
        : ('clue' as const),
      round,
      row: row + 1,
      value: wager >= 0 ? wager : getTileValue(game, round, row),
    }
  }
  return null
}

/* The correct response to what's open now, or null if nothing is */
function getOpenCorrectResponse(game: ServerGame) {
  const { episodeId } = game
  if (game.state === GameState.FinalJeopardy) {
    if (!game.finalJeopardy.answer) return null
    const round = FINAL_JEOPARDY_ROUND
    const answer = getAnswer({ column: 1, episodeId, row: 1, round })
    return answer?.correctResponse ?? ''
  }

  const round = getRoundForGameState(game.state) ?? 0
  for (const [column, tiles] of game.tiles.entries()) {
    const row = tiles.findIndex(({ step }) =>
      ['answer', 'dailyDouble'].includes(step),
    )
    if (row < 0) continue
    const answer = getAnswer({
      column: column + 1,
      episodeId,
      row: row + 1,
      round,
    })
    return answer?.correctResponse ?? ''
  }
  return null
}

/*
 * For a host who logged in on this page: it was loaded before the server knew
 * who they are, so without the wagers and responses of Final Jeopardy
 */
function sendSubmissions(socket: Socket, gameId: string) {
  for (const { id, question, wager } of contestantStore.getByGameId(gameId)) {
    if (wager < 0) continue
    socket.emit('setContestantQuestion', { contestantId: id, question })
    socket.emit('setContestantWager', { contestantId: id, wager })
  }
}

function getContestant(game: ServerGame, contestantId: string | null) {
  const contestant = contestantStore.contestantsById.get(contestantId ?? '')
  return contestant?.gameId === game.id ? contestant : null
}

function hasTile(game: ServerGame, step: TileState['step']) {
  return game.tiles.flat().some((tile) => tile.step === step)
}
