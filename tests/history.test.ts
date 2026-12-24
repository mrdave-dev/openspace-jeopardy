import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test'
import { GameState } from '../client/src/GameState'
import type { ServerGame } from '../server/ServerGame'
import type { GameHistory } from '../types/GameHistory'
import { next, record, startTestServer, type TestSocket } from './testServer'

let server: Awaited<ReturnType<typeof startTestServer>>
let count = 0
let host: TestSocket
let player: TestSocket
let gameId: string
let annId: string
let bobId: string

beforeAll(async () => {
  server = await startTestServer(3996)
})

afterAll(() => server.stop())

// A clue is open, and Ann buzzed in
beforeEach(async () => {
  count++
  host = (await server.connect({ username: `h${count}` })).socket
  const ann = await server.connect({ username: `a${count}` })
  const bob = await server.connect({ username: `b${count}` })
  player = ann.socket
  const created = next<ServerGame>(host, 'gameCreated')
  host.emit('hostNewGame', { episodeId: '1', name: '' }, () => {})
  gameId = (await created).id
  await server.join(gameId, ann.session.userId)
  await server.join(gameId, bob.session.userId)
  const { contestants } = await server.getGame(gameId)
  ;[annId, bobId] = contestants.map(({ id }) => id)
  host.emit('joinGame', { gameId, userRole: 'host' })
  player.emit('joinGame', { gameId, userRole: 'contestant' })
  host.emit('setGameState', { gameId, gameState: GameState.Jeopardy }, () => {})
  host.emit('revealTiles', { gameId })
  host.emit('cycleTileState', { column: 2, gameId, row: 0 })
  host.emit('setActiveContestant', { contestantId: annId, gameId })
  await settle()
})

async function settle(socket = host) {
  const game = next(socket, 'game')
  socket.emit('getGame', gameId)
  await game
}

/* As the host's client does it */
async function markCorrect(contestantId: string) {
  host.emit('startStep', { gameId, label: 'right' })
  host.emit('setContestantScore', { contestantId, gameId, score: 200 })
  host.emit('cycleTileState', { column: 2, gameId, row: 0, step: 'answer' })
  host.emit('setPreviousActiveContestant', { contestantId, gameId })
  await settle()
}

async function getState() {
  const { contestants, game } = await server.getGame(gameId)
  const score = (id: string) => contestants.find((c) => c.id === id)?.score
  return {
    active: game.activeContestantId,
    ann: score(annId),
    bob: score(bobId),
    step: game.tiles[2][0].step,
  }
}

test('an award to the wrong contestant can be undone and redone', async () => {
  const before = await getState()
  expect(before).toEqual({ active: annId, ann: 0, bob: 0, step: 'answer' })
  await markCorrect(annId)
  const after = await getState()
  expect(after).toMatchObject({ ann: 200, step: 'blank' })

  const restored = next(player, 'gameRestored')
  const history = next<GameHistory>(host, 'history')
  const response = next<{ correctResponse: string }>(host, 'setCorrectResponse')
  host.emit('undo', { gameId })
  expect(await restored).toEqual({ gameId, gameState: GameState.Jeopardy })
  expect(await history).toEqual({ redoLabel: 'right', undoLabel: null })
  expect((await response).correctResponse).toBe('Response 1-3-1')
  expect(await getState()).toEqual(before)

  host.emit('redo', { gameId })
  await settle()
  expect(await getState()).toEqual(after)

  // And then to the right one
  host.emit('undo', { gameId })
  host.emit('setActiveContestant', { contestantId: bobId, gameId })
  await markCorrect(bobId)
  expect(await getState()).toMatchObject({ ann: 0, bob: 200, step: 'blank' })
  // There's nothing to redo after doing something else
  host.emit('redo', { gameId })
  await settle()
  expect(await getState()).toMatchObject({ ann: 0, bob: 200 })
})

test('leaving a round can be undone, with the clues that were played', async () => {
  await markCorrect(annId)
  host.emit('startStep', { gameId, label: 'next' })
  host.emit('resetTiles', { gameId })
  const gameState = GameState.DoubleJeopardy
  host.emit('setGameState', { gameId, gameState }, () => {})
  host.emit('undo', { gameId })
  await settle()
  expect(await getState()).toMatchObject({ ann: 200, step: 'blank' })
  const { game } = await server.getGame(gameId)
  expect(game.state).toBe(GameState.Jeopardy)
})

test('undo keeps Final Jeopardy responses sent in the meantime', async () => {
  const gameState = GameState.FinalJeopardy
  host.emit('setGameState', { gameId, gameState }, () => {})
  const contestantId = annId
  const setStep = (step: 'category' | 'answer') => {
    const state = { answer: '', category: '', step }
    host.emit('setFinalJeopardyState', { gameId, state })
  }
  host.emit('setContestantScore', { contestantId, gameId, score: 400 })
  setStep('category')
  host.emit('startStep', { gameId, label: 'score' })
  host.emit('setContestantScore', { contestantId, gameId, score: 500 })
  await settle()
  player.emit('setContestantWager', { contestantId, gameId, wager: 300 })
  await settle(player)
  const getWager = async () => {
    const seen = next<{ wager: number }>(host, 'setContestantWager')
    host.emit('joinGame', { gameId, userRole: 'host' })
    return (await seen).wager
  }
  host.emit('undo', { gameId })
  await settle()
  expect(await getWager()).toBe(300)
  expect((await getState()).ann).toBe(400)

  // And the same for a response, sent after the clue was shown
  setStep('answer')
  host.emit('startStep', { gameId, label: 'score' })
  await settle()
  player.emit('setContestantQuestion', { contestantId, gameId, question: 'X' })
  await settle(player)
  const seen = next<{ question: string }>(host, 'setContestantQuestion')
  host.emit('undo', { gameId })
  host.emit('joinGame', { gameId, userRole: 'host' })
  expect((await seen).question).toBe('X')
  expect(await getWager()).toBe(300)
})

test('contestants cannot undo, or see what can be undone', async () => {
  const events = record(player)
  await markCorrect(annId)
  player.emit('undo', { gameId })
  player.emit('startStep', { gameId, label: 'x' })
  await settle(player)
  expect(await getState()).toMatchObject({ ann: 200 })
  expect(events).not.toContain('history')
  expect(events).not.toContain('gameRestored')
})
