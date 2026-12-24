import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test'
import { GameState } from '../client/src/GameState'
import type { TileState } from '../client/src/TileState'
import type { ServerGame } from '../server/ServerGame'
import { next, record, startTestServer, type TestSocket } from './testServer'

let server: Awaited<ReturnType<typeof startTestServer>>
let count = 0

// A new game for every test: the host with two windows, and a contestant
let host: TestSocket
let hostPage: TestSocket
let hostSessionId: string
let contestant: TestSocket
let contestantUserId: string
let contestantId: string
let gameId: string

beforeAll(async () => {
  server = await startTestServer(3999)
})

afterAll(() => server.stop())

beforeEach(async () => {
  count++
  const hostLogin = await server.connect({ username: `host${count}` })
  host = hostLogin.socket
  hostSessionId = hostLogin.session.sessionId
  hostPage = (await server.connect({ sessionId: hostSessionId })).socket
  const login = await server.connect({ username: `contestant${count}` })
  contestant = login.socket
  contestantUserId = login.session.userId

  const created = next<ServerGame>(host, 'gameCreated')
  host.emit('hostNewGame', { episodeId: '1', name: '' }, () => {})
  gameId = (await created).id

  await server.join(gameId, contestantUserId)
  contestantId = (await server.getGame(gameId)).contestants[0].id
  host.emit('joinGame', { gameId, userRole: 'host' })
  hostPage.emit('joinGame', { gameId, userRole: 'host' })
  const joined = next(contestant, 'contestantJoined')
  contestant.emit('joinGame', { gameId, userRole: 'contestant' })
  await joined
  // Events of one socket are handled in order, so the host has joined by then
  await Promise.all([settle(host), settle(hostPage)])
})

/* Wait until the server has handled what a socket has sent so far */
async function settle(socket: TestSocket) {
  const game = next(socket, 'game')
  socket.emit('getGame', gameId)
  await game
}

function setGameState(gameState: GameState) {
  return new Promise<void>((resolve) =>
    host.emit('setGameState', { gameId, gameState }, resolve),
  )
}

async function cycleTile(column: number, row: number) {
  const changed = next<{ state: TileState }>(contestant, 'setTileState')
  host.emit('cycleTileState', { column, gameId, row })
  return (await changed).state
}

test('a game without a name is named after its host', async () => {
  const { game } = await server.getGame(gameId)
  expect(game.name).toBe(`host${count}'s game`)
})

test('host actions reach every window but the one they came from', async () => {
  const hostEvents = record(host)
  const timer = next(contestant, 'toggleTimer')
  const hostPageTimer = next(hostPage, 'toggleTimer')
  host.emit('toggleTimer', { gameId })
  await Promise.all([timer, hostPageTimer, settle(host)])
  expect(hostEvents).not.toContain('toggleTimer')
})

test('the next part of the game is announced to the other windows', async () => {
  const state = next<{ gameState: GameState }>(hostPage, 'setGameState')
  await setGameState(GameState.Jeopardy)
  expect((await state).gameState).toBe(GameState.Jeopardy)
  expect((await server.getGame(gameId)).game.state).toBe(GameState.Jeopardy)
})

test('only the host gets the correct response', async () => {
  await setGameState(GameState.Jeopardy)
  host.emit('revealTiles', { gameId })
  const contestantEvents = record(contestant)
  const response = next<{ correctResponse: string }>(
    hostPage,
    'setCorrectResponse',
  )
  expect(await cycleTile(2, 0)).toMatchObject({
    answer: 'Clue 1-3-1',
    step: 'answer',
  })
  expect((await response).correctResponse).toBe('Response 1-3-1')
  await settle(contestant)
  expect(contestantEvents).not.toContain('setCorrectResponse')
})

test('a host page opened during a clue still gets the response', async () => {
  await setGameState(GameState.Jeopardy)
  host.emit('revealTiles', { gameId })
  await cycleTile(2, 0)

  const { socket } = await server.connect({ sessionId: hostSessionId })
  const response = next<{ correctResponse: string }>(
    socket,
    'setCorrectResponse',
  )
  socket.emit('joinGame', { gameId, userRole: 'host' })
  expect((await response).correctResponse).toBe('Response 1-3-1')

  // But saying you're the host isn't enough
  const events = record(contestant)
  contestant.emit('joinGame', { gameId, userRole: 'host' })
  await settle(contestant)
  expect(events).not.toContain('setCorrectResponse')
})

test('only the first to buzz in is active', async () => {
  const login = await server.connect({ username: `late${count}` })
  await server.join(gameId, login.session.userId)
  const { contestants } = await server.getGame(gameId)
  const lateId = contestants.find((c) => c.id !== contestantId)?.id ?? ''

  await setGameState(GameState.Jeopardy)
  host.emit('revealTiles', { gameId })
  await cycleTile(2, 0)
  await settle(host) // opening a clue sends setActiveContestant too
  const active = next<{ contestantId: string }>(host, 'setActiveContestant')
  contestant.emit('contestantBuzzer', {
    contestantId,
    gameId,
    reactionMs: 300,
  })
  expect((await active).contestantId).toBe(contestantId)
  login.socket.emit('contestantBuzzer', {
    contestantId: lateId,
    gameId,
    reactionMs: 200,
  })
  await settle(login.socket)
  expect((await server.getGame(gameId)).game.activeContestantId).toBe(
    contestantId,
  )
})

test('a Daily Double is wagered on before it opens', async () => {
  await setGameState(GameState.Jeopardy)
  host.emit('revealTiles', { gameId })
  host.emit('setActiveContestant', { contestantId, gameId })
  expect((await cycleTile(0, 1)).step).toBe('dailyDouble')
  const wager = next<{ wager: number }>(hostPage, 'setContestantWager')
  contestant.emit('setContestantWager', { contestantId, gameId, wager: 300 })
  expect((await wager).wager).toBe(300)
  expect((await cycleTile(0, 1)).step).toBe('answer')
})

test('joining twice does not make a second contestant', async () => {
  await server.join(gameId, contestantUserId)
  expect((await server.getGame(gameId)).contestants).toHaveLength(1)
})

test('a user is online until their last window closes', async () => {
  const isHostConnected = async () =>
    (await server.getGame(gameId)).users.find(
      ({ username }) => username === `host${count}`,
    )?.isConnected

  hostPage.disconnect()
  await Bun.sleep(100)
  expect(await isHostConnected()).toBe(true)

  const left = next(contestant, 'userDisconnected')
  host.disconnect()
  await left
  expect(await isHostConnected()).toBe(false)
})

test('bad input does not take the server down', async () => {
  contestant.emit('cycleTileState', { column: 9, gameId, row: 9 })
  contestant.emit('setCategoryState', {
    column: 9,
    gameId,
    state: { category: '', step: 'category' },
  })
  contestant.emit('setContestantScore', {
    contestantId,
    gameId,
    score: 'a lot' as never,
  })
  await settle(contestant)
  expect(server.isRunning()).toBe(true)
  expect((await server.getGame(gameId)).contestants[0].score).toBe(0)
})
