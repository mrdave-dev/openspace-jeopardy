import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test'
import { GameState } from '../client/src/GameState'
import { getReactionMs } from '../client/src/getReactionMs'
import { getFastestBuzz } from '../server/getFastestBuzz'
import type { ServerGame } from '../server/ServerGame'
import { next, startTestServer, type TestSocket } from './testServer'

let server: Awaited<ReturnType<typeof startTestServer>>
let count = 0
let gameId: string
let host: TestSocket
let ann: { id: string; socket: TestSocket }
let bob: { id: string; socket: TestSocket }

beforeAll(async () => {
  server = await startTestServer(3995)
})

afterAll(() => server.stop())

beforeEach(async () => {
  count++
  host = (await server.connect({ username: `h${count}` })).socket
  const created = next<ServerGame>(host, 'gameCreated')
  host.emit('hostNewGame', { episodeId: '1', name: '' }, () => {})
  gameId = (await created).id
  const join = async (username: string) => {
    const { session, socket } = await server.connect({ username })
    await server.join(gameId, session.userId)
    socket.emit('joinGame', { gameId, userRole: 'contestant' })
    await settle(socket)
    const { contestants } = await server.getGame(gameId)
    const id = contestants.find((c) => c.userId === session.userId)?.id ?? ''
    return { id, socket }
  }
  ann = await join(`a${count}`)
  bob = await join(`b${count}`)
  host.emit('setGameState', { gameId, gameState: GameState.Jeopardy }, () => {})
  host.emit('revealTiles', { gameId })
  host.emit('cycleTileState', { column: 2, gameId, row: 0 })
  await settle(host)
})

async function settle(socket: TestSocket) {
  const game = next(socket, 'game')
  socket.emit('getGame', gameId)
  await game
}

function buzz({ id, socket }: typeof ann, reactionMs: number) {
  socket.emit('contestantBuzzer', { contestantId: id, gameId, reactionMs })
}

const getActive = async () =>
  (await server.getGame(gameId)).game.activeContestantId

async function getWinner() {
  const active = next<{ contestantId: string }>(host, 'setActiveContestant')
  return (await active).contestantId
}

/* Ann's buzz is still on its way when Bob's arrives */
function buzzLate(reactionMs: number) {
  ann.socket.off('buzzCheck')
  ann.socket.on('buzzCheck', async (_, reply) => {
    await Bun.sleep(200)
    buzz(ann, reactionMs)
    reply(true)
  })
}

test('a faster reaction wins, also when it arrives later', async () => {
  buzzLate(250)
  const winner = getWinner()
  buzz(bob, 300)
  expect(await winner).toBe(ann.id)
})

test('a slower reaction that arrives later does not win', async () => {
  buzzLate(350)
  const winner = getWinner()
  buzz(bob, 300)
  expect(await winner).toBe(bob.id)
})

test('a device that does not answer cannot hold up the game', async () => {
  ann.socket.off('buzzCheck')
  const winner = getWinner()
  const start = Date.now()
  buzz(bob, 300)
  expect(await winner).toBe(bob.id)
  expect(Date.now() - start).toBeWithin(900, 1500)
})

test('what the host does in the meantime goes first', async () => {
  buzzLate(250)
  buzz(bob, 300)
  await settle(bob.socket)
  host.emit('cycleTileState', { column: 2, gameId, row: 0, step: 'answer' })
  await Bun.sleep(300)
  expect(await getActive()).toBeNull()
})

test('impossible reaction times are ignored', async () => {
  for (const time of [-1, NaN, Infinity, null, '1', undefined]) {
    buzz(bob, time as number)
  }
  await settle(bob.socket)
  await Bun.sleep(50)
  expect(await getActive()).toBeNull()
})

test('a tie is decided by chance', () => {
  const buzzes = new Map([
    ['a', 200],
    ['b', 200],
    ['c', 201],
  ])
  expect(getFastestBuzz(buzzes, () => 0)).toBe('a')
  expect(getFastestBuzz(buzzes, () => 0.99)).toBe('b')
})

test('reaction times count from the touch, not from when it is handled', () => {
  const press = { now: 900, openedAt: 500, pressedAt: 700 }
  expect(getReactionMs(press)).toBe(200)
  expect(getReactionMs({ ...press, pressedAt: 400 })).toBeNull()
  expect(getReactionMs({ ...press, openedAt: null })).toBeNull()
  // A clock that can't be compared
  expect(getReactionMs({ ...press, pressedAt: 1.7e12 })).toBe(400)
})
