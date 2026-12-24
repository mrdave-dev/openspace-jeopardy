import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test'
import { GameState } from '../client/src/GameState'
import type { TileState } from '../client/src/TileState'
import type { Contestant } from '../server/Contestant'
import type { ServerGame } from '../server/ServerGame'
import type { SocketData } from '../server/socket-types'
import { next, record, startTestServer, type TestSocket } from './testServer'

/* What strangers, and contestants who open the dev tools, can't do or see */

let server: Awaited<ReturnType<typeof startTestServer>>
let count = 0

type Player = { id: string; session: SocketData; socket: TestSocket }

let host: { session: SocketData; socket: TestSocket }
let ann: Player
let bob: Player
let gameId: string

beforeAll(async () => {
  server = await startTestServer(3998)
})

afterAll(() => server.stop())

async function createGame(socket: TestSocket) {
  const created = next<ServerGame>(socket, 'gameCreated')
  socket.emit('hostNewGame', { episodeId: '1', name: '' }, () => {})
  return (await created).id
}

async function addPlayer(username: string): Promise<Player> {
  const { session, socket } = await server.connect({ username })
  await server.join(gameId, session.userId)
  const { contestants } = await server.getGame(gameId)
  const id = contestants.find((c) => c.userId === session.userId)?.id ?? ''
  socket.emit('joinGame', { gameId, userRole: 'contestant' })
  await settle(socket)
  return { id, session, socket }
}

beforeEach(async () => {
  count++
  host = await server.connect({ username: `host${count}` })
  gameId = await createGame(host.socket)
  host.socket.emit('joinGame', { gameId, userRole: 'host' })
  await settle(host.socket)
  ann = await addPlayer(`ann${count}`)
  bob = await addPlayer(`bob${count}`)
})

/* Wait until the server has handled what a socket has sent so far */
async function settle(socket: TestSocket) {
  const game = next(socket, 'game')
  socket.emit('getGame', gameId)
  await game
}

async function startRound(gameState = GameState.Jeopardy) {
  host.socket.emit('setGameState', { gameId, gameState }, () => {})
  host.socket.emit('revealTiles', { gameId })
  await settle(host.socket)
}

async function cycleTile(column: number, row: number, { socket } = host) {
  socket.emit('cycleTileState', { column, gameId, row })
  await settle(socket)
  return (await server.getGame(gameId)).game.tiles[column][row]
}

async function setFinalStep(step: 'logo' | 'category' | 'answer') {
  const state = { answer: 'made up', category: 'made up', step }
  host.socket.emit('setFinalJeopardyState', { gameId, state })
  await settle(host.socket)
}

async function getContestant(player: Player, viewerId = host.session.userId) {
  const { contestants } = await server.getGame(gameId, viewerId)
  return contestants.find(({ id }) => id === player.id) as Contestant
}

test('contestants cannot do what the host does', async () => {
  await startRound()
  const before = await server.getGame(gameId, host.session.userId)
  const events = [record(host.socket), record(bob.socket)]
  const { id: contestantId, socket } = ann

  socket.emit('activateRandomContestant', { contestantId, gameId })
  socket.emit('clearTimer', { gameId })
  socket.emit('cycleTileState', { column: 0, gameId, row: 0 })
  socket.emit('panCategories', { gameId })
  socket.emit('resetTiles', { gameId })
  socket.emit('restartTimer', { gameId })
  socket.emit('revealTiles', { gameId })
  socket.emit('ruleResponse', { contestantId, gameId, isCorrect: true })
  socket.emit('setActiveContestant', { contestantId, gameId })
  socket.emit('setCategoryState', {
    column: 0,
    gameId,
    state: { category: '', step: 'category' },
  })
  socket.emit('setContestantScore', { contestantId, gameId, score: 9000 })
  socket.emit('setFinalJeopardyState', {
    gameId,
    state: { answer: '', category: '', step: 'answer' },
  })
  socket.emit(
    'setGameState',
    { gameId, gameState: GameState.FinalJeopardy },
    () => {},
  )
  socket.emit('setPreviousActiveContestant', { contestantId, gameId })
  socket.emit('toggleTimer', { gameId })
  socket.emit('zoomCategories', { direction: 'in', gameId })
  await settle(socket)
  await Promise.all([settle(host.socket), settle(bob.socket)])

  expect(await server.getGame(gameId, host.session.userId)).toEqual(before)
  expect(events).toEqual([['game'], ['game']])
})

test('contestants cannot act for each other', async () => {
  await startRound(GameState.FinalJeopardy)
  ann.socket.emit('setContestantWager', {
    contestantId: bob.id,
    gameId,
    wager: 0,
  })
  ann.socket.emit('setContestantQuestion', {
    contestantId: bob.id,
    gameId,
    question: 'What is wrong?',
  })
  await settle(ann.socket)
  expect(await getContestant(bob)).toMatchObject({ question: '', wager: -1 })

  await startRound()
  await cycleTile(2, 0)
  ann.socket.emit('contestantBuzzer', {
    contestantId: bob.id,
    gameId,
    reactionMs: 1,
  })
  await settle(ann.socket)
  expect((await server.getGame(gameId)).game.activeContestantId).toBeNull()
})

test('buzzing in takes an open clue', async () => {
  const buzz = async () => {
    bob.socket.emit('contestantBuzzer', {
      contestantId: bob.id,
      gameId,
      reactionMs: 300,
    })
    await settle(bob.socket)
    await Bun.sleep(100) // the others are asked first
    return (await server.getGame(gameId)).game.activeContestantId
  }
  expect(await buzz()).toBeNull()
  await startRound()
  expect(await buzz()).toBeNull()
  await cycleTile(2, 0)
  expect(await buzz()).toBe(bob.id)

  // After a wrong response everyone may buzz in, also the same contestant
  host.socket.emit('setActiveContestant', { contestantId: null, gameId })
  await settle(host.socket)
  expect(await buzz()).toBe(bob.id)
})

test('a wager is for a Daily Double, by the one who found it', async () => {
  const wager = async (player: Player, amount: number) => {
    player.socket.emit('setContestantWager', {
      contestantId: player.id,
      gameId,
      wager: amount,
    })
    await settle(player.socket)
    return (await getContestant(player)).wager
  }
  await startRound()
  host.socket.emit('setActiveContestant', { contestantId: ann.id, gameId })
  await settle(host.socket)
  // It would replace the value of a regular clue
  expect(await wager(ann, 1000)).toBe(-1)

  await cycleTile(0, 1)
  expect((await cycleTile(0, 1, ann)).step).toBe('dailyDouble')
  expect(await wager(bob, 500)).toBe(-1)
  expect(await wager(ann, 0.5)).toBe(-1)
  expect(await wager(ann, 1_000_000)).toBe(1000)
  expect((await cycleTile(0, 1, bob)).step).toBe('dailyDouble')
  expect((await cycleTile(0, 1, ann)).step).toBe('answer')
  // Once more would close it
  expect((await cycleTile(0, 1, ann)).step).toBe('answer')
})

test('the text of a Daily Double is secret until the wager', async () => {
  await startRound()
  const hostTile = next<{ state: TileState }>(host.socket, 'setTileState')
  const tile = next<{ state: TileState }>(ann.socket, 'setTileState')
  await cycleTile(0, 1)
  expect((await hostTile).state.answer).toBe('Clue 1-1-2')
  expect((await tile).state).toMatchObject({ answer: '', step: 'dailyDouble' })
  const getAnswer = async (userId?: string) =>
    (await server.getGame(gameId, userId)).game.tiles[0][1].answer
  expect(await getAnswer(ann.session.userId)).toBe('')
  expect(await getAnswer(host.session.userId)).toBe('Clue 1-1-2')
})

test('Final Jeopardy responses are only for the host', async () => {
  await startRound(GameState.FinalJeopardy)
  await setFinalStep('category')
  const events = record(bob.socket)
  const question = 'What is right?'
  const contestantId = ann.id
  ann.socket.emit('setContestantWager', { contestantId, gameId, wager: 0 })
  await settle(ann.socket)
  const hidden = { question: '', wager: -1 }
  expect(await getContestant(ann, bob.session.userId)).toMatchObject(hidden)
  // Bob didn't wager, which only he and the host hear
  await setFinalStep('answer')
  await settle(bob.socket)
  expect(events.filter((event) => event === 'setContestantWager')).toHaveLength(
    1,
  )
  ann.socket.emit('setContestantQuestion', { contestantId, gameId, question })
  await settle(ann.socket)

  expect(await getContestant(ann)).toMatchObject({ question, wager: 0 })
  expect(await getContestant(ann, ann.session.userId)).toMatchObject({
    question,
    wager: 0,
  })
  expect(await getContestant(ann, bob.session.userId)).toMatchObject(hidden)
  expect(await getContestant(ann, 'nobody')).toMatchObject(hidden)

  // Nor when she reconnects
  const joined = next<{ contestant: Contestant }>(
    bob.socket,
    'contestantJoined',
  )
  ann.socket.emit('joinGame', { gameId, userRole: 'contestant' })
  expect((await joined).contestant).toMatchObject(hidden)
  expect(events).not.toContain('setContestantQuestion')
  expect(events.filter((event) => event === 'setContestantWager')).toHaveLength(
    1,
  )

  // A host who logs in on another device gets them
  const { socket } = await server.connect({
    sessionId: host.session.sessionId,
  })
  const submitted = next(socket, 'setContestantQuestion')
  socket.emit('joinGame', { gameId, userRole: 'host' })
  expect(await submitted).toEqual({ contestantId, question })
})

test('a Final Jeopardy wager comes before the clue, a response after', async () => {
  const contestantId = ann.id
  host.socket.emit('setContestantScore', { contestantId, gameId, score: 500 })
  await startRound(GameState.FinalJeopardy)
  const send = async (wager: number, question: string) => {
    ann.socket.emit('setContestantWager', { contestantId, gameId, wager })
    ann.socket.emit('setContestantQuestion', { contestantId, gameId, question })
    await settle(ann.socket)
    const { question: sent, wager: wagered } = await getContestant(ann)
    return [wagered, sent]
  }
  // Without knowing the category
  expect(await send(100, 'Early')).toEqual([-1, ''])
  await setFinalStep('category')
  expect(await send(200, 'Early')).toEqual([200, ''])
  expect(await send(900, 'Early')).toEqual([500, ''])
  await setFinalStep('answer')
  expect(await send(0, 'On time')).toEqual([500, 'On time'])
  // Bob didn't wager
  expect((await getContestant(bob)).wager).toBe(0)
  // What was still being typed when they were collected
  await setFinalStep('logo')
  expect(await send(0, 'Just in time')).toEqual([500, 'Just in time'])
  await Bun.sleep(3100)
  expect(await send(0, 'Too late')).toEqual([500, 'Just in time'])
})

test('only the host knows which episode it is', async () => {
  const { game } = await server.getGame(gameId, ann.session.userId)
  expect(game.episodeId).toBe('')
  const own = await server.getGame(gameId, host.session.userId)
  expect(own.game.episodeId).toBe('1')
})

test('the rooms of users and hosts cannot be joined as a game', async () => {
  await startRound()
  const events = record(ann.socket)
  for (const room of [host.session.userId, host.socket.id, `${gameId}/host`]) {
    ann.socket.emit('joinGame', { gameId: room ?? '', userRole: 'spectator' })
  }
  await settle(ann.socket)
  await cycleTile(2, 0)
  await settle(ann.socket)
  expect(events).not.toContain('setCorrectResponse')
})

test('users only join as themselves', async () => {
  const stranger = await server.connect({ username: `stranger${count}` })
  const { userId } = stranger.session
  const join = async (role: string, senderId: string) =>
    (await server.join(gameId, userId, role, senderId)).status
  expect(await join('contestant', 'nobody')).toBe(403)
  expect(await join('contestant', ann.session.userId)).toBe(403)
  expect(await join('king', userId)).toBe(400)
  expect((await server.getGame(gameId)).contestants).toHaveLength(2)
  expect(await join('contestant', userId)).toBe(200)
  expect((await server.getGame(gameId)).contestants).toHaveLength(3)
})

test('the server gives browsers the cookie that identifies them', async () => {
  const path = '/socket.io/?EIO=4&transport=polling'
  const response = await server.fetch(path)
  const { sid } = JSON.parse((await response.text()).slice(1))
  const setCookie = response.headers.get('set-cookie') ?? ''
  expect(setCookie).toMatch(/^jeopardy_browser=[0-9a-f]{16};.* HttpOnly/)
  const headers = { cookie: setCookie.split(';')[0] }

  // Log in and join on that connection
  const url = `${path}&sid=${sid}`
  const username = `browser${count}`
  const body = `40${JSON.stringify({ username })}`
  await server.fetch(url, { body, headers, method: 'POST' })
  const packets = await (await server.fetch(url, { headers })).text()
  const userId = packets.match(/"userId":"(\w+)"/)?.[1]
  const joined = await server.fetch(
    `/api/games/${gameId}/join?role=spectator&userId=${userId}`,
    { headers, method: 'POST' },
  )
  expect(joined.status).toBe(200)

  // It doesn't change: a page loads its game while it's still connecting
  const again = await server.fetch(path, { headers })
  expect(again.headers.get('set-cookie')).toBeNull()
})

test('a username belongs to the first who takes it', async () => {
  const username = `ann${count}`
  expect(await server.connectError({ username })).toBe(
    'Username already exists',
  )
  expect(await server.connectError({ username: ` ${username} ` })).toBe(
    'Username already exists',
  )
  expect(await server.connectError({ username: { a: 1 } })).toBe(
    'Invalid username',
  )
  expect(await server.connectError({ username: 'a'.repeat(41) })).toBe(
    'Invalid username',
  )
  const login = async (query: string) =>
    (await server.fetch(`/login?${query}`, { method: 'POST' })).status
  expect(await login(`username=${username}`)).toBe(403)
  expect(await login(`username=${username}&sessionId=1`)).toBe(403)
  expect(await login(`username=nobody${count}&sessionId=1`)).toBe(403)
  expect(
    await login(`username=${username}&sessionId=${ann.session.sessionId}`),
  ).toBe(200)
})

test('a player is their name, in any capitals and on any device', async () => {
  expect(await server.connectError({ username: `ANN${count}` })).toBe(
    'Username already exists',
  )
  const left = next(bob.socket, 'userDisconnected')
  ann.socket.disconnect()
  await left
  const login = await server.fetch(`/login?username=ANN${count}`, {
    method: 'POST',
  })
  expect(login.status).toBe(200)
  const { session } = await server.connect({ username: `ANN${count}` })
  // Still in the game too
  expect(session.userId).toBe(ann.session.userId)
  expect(session.username).toBe(`ann${count}`)
})

test('a window only gets the events of the game it shows', async () => {
  const events = record(host.socket)
  const firstGameId = gameId
  gameId = await createGame(host.socket)
  host.socket.emit('joinGame', { gameId, userRole: 'host' })
  await settle(host.socket)
  ann.socket.emit('joinGame', { gameId: firstGameId, userRole: 'contestant' })
  await settle(ann.socket)
  await settle(host.socket)
  expect(events).not.toContain('contestantJoined')
})

test('a missing clue does not show the previous response', async () => {
  await startRound()
  const responses: string[] = []
  host.socket.on('setCorrectResponse', (data) =>
    responses.push(data.correctResponse),
  )
  await cycleTile(2, 0)
  await cycleTile(2, 0)
  expect((await cycleTile(5, 4)).step).toBe('answer')
  expect(responses).toEqual(['Response 1-3-1', ''])
})

test('Final Jeopardy texts come from the database', async () => {
  await startRound(GameState.FinalJeopardy)
  await setFinalStep('category')
  await setFinalStep('answer')
  await setFinalStep('logo')
  expect((await server.getGame(gameId)).game.finalJeopardy).toEqual({
    answer: 'Clue 4-1-1',
    category: 'Category 4-1',
    step: 'logo',
  })
})

test('broken events and requests do not take the server down', async () => {
  const emit = host.socket.emit.bind(host.socket) as (
    event: string,
    ...args: unknown[]
  ) => void
  for (const event of [
    'activateRandomContestant',
    'clearTimer',
    'contestantBuzzer',
    'cycleTileState',
    'getGame',
    'hostNewGame',
    'joinGame',
    'resetTiles',
    'revealTiles',
    'ruleResponse',
    'setActiveContestant',
    'setCategoryState',
    'setContestantQuestion',
    'setContestantScore',
    'setContestantWager',
    'setFinalJeopardyState',
    'setGameState',
    'setPreviousActiveContestant',
    'zoomCategories',
  ]) {
    emit(event)
    emit(event, null)
    emit(event, { gameId }, 'not a function')
  }
  emit('setGameState', { gameId, gameState: 'made up' })
  emit('setActiveContestant', { contestantId: 'made up', gameId })
  await settle(host.socket)
  expect(server.isRunning()).toBe(true)
  const { game } = await server.getGame(gameId)
  expect(game.state).toBe(GameState.Lobby)
  expect(game.activeContestantId).toBeNull()

  const response = await server.fetch('/api/games/%E0%A4%A')
  expect(response.status).toBe(400)
  expect(await response.text()).not.toContain('node_modules')
})
