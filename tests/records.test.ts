import { afterAll, beforeAll, beforeEach, expect, test } from 'bun:test'
import { GameState } from '../client/src/GameState'
import type { ServerGame } from '../server/ServerGame'
import type { SocketData } from '../server/socket-types'
import type { PlayerRecord, PlayerSummary } from '../types/PlayerRecord'
import { next, startTestServer, type TestSocket } from './testServer'

let server: Awaited<ReturnType<typeof startTestServer>>
let count = 0

type Player = { id: string; session: SocketData; socket: TestSocket }

let host: TestSocket
let ann: Player
let bob: Player
let gameId: string

beforeAll(async () => {
  server = await startTestServer(3994)
})

afterAll(() => server.stop())

beforeEach(async () => {
  count++
  host = (await server.connect({ username: `h${count}` })).socket
  await createGame()
  ann = await addPlayer(`Ann${count}`)
  bob = await addPlayer(`Bob${count}`)
  await setGameState(GameState.Jeopardy)
})

async function createGame() {
  const created = next<ServerGame>(host, 'gameCreated')
  host.emit('hostNewGame', { episodeId: '1', name: 'Game' }, () => {})
  gameId = (await created).id
  host.emit('joinGame', { gameId, userRole: 'host' })
}

async function addPlayer(username: string): Promise<Player> {
  const { session, socket } = await server.connect({ username })
  await server.join(gameId, session.userId)
  const { contestants } = await server.getGame(gameId)
  const id = contestants.find((c) => c.userId === session.userId)?.id ?? ''
  socket.emit('joinGame', { gameId, userRole: 'contestant' })
  return { id, session, socket }
}

async function settle(socket = host) {
  const game = next(socket, 'game')
  socket.emit('getGame', gameId)
  await game
}

async function setGameState(gameState: GameState) {
  host.emit('resetTiles', { gameId })
  host.emit('setGameState', { gameId, gameState }, () => {})
  host.emit('revealTiles', { gameId })
  await settle()
}

/* As the host's client does it. The scores don't matter here */
function rule({ id: contestantId }: Player, isCorrect: boolean) {
  host.emit('startStep', { gameId, label: 'ruling' })
  host.emit('ruleResponse', { contestantId, gameId, isCorrect })
}

/* Open a clue, rule on who answers it, and close it */
async function play(
  column: number,
  row: number,
  ...rulings: [Player, boolean][]
) {
  host.emit('cycleTileState', { column, gameId, row, step: 'money' })
  for (const [player, isCorrect] of rulings) {
    const contestantId = player.id
    host.emit('setActiveContestant', { contestantId, gameId })
    rule(player, isCorrect)
  }
  host.emit('cycleTileState', { column, gameId, row, step: 'answer' })
  await settle()
}

const getRecord = async ({ session }: Player): Promise<PlayerRecord> =>
  (await server.fetch(`/api/players/${session.userId}`)).json()

test('responses are recorded, for the player and for the clue', async () => {
  await play(2, 0, [bob, false], [ann, true])
  await play(2, 1, [ann, false])
  expect(await getRecord(ann)).toMatchObject({ correct: 1, incorrect: 1 })
  expect(await getRecord(bob)).toMatchObject({ correct: 0, incorrect: 1 })

  // The clues are a secret while others are still playing them
  const live = await getRecord(ann)
  expect(live.gamesPlayed[0]).toMatchObject({ clues: [], isLive: true })
  expect(live.categories).toEqual([])
  const closed = next(host, 'gameClosed')
  host.emit('closeGame', { gameId })
  await closed
  const record = await getRecord(ann)
  // An unfinished game only counts for its clues
  expect(record).toMatchObject({ bestScore: null, winnings: 0, wins: 0 })
  expect(record.gamesPlayed[0]).toMatchObject({
    isFinished: false,
    isLive: false,
  })
  expect(record.gamesPlayed[0].clues[0]).toEqual({
    category: 'Category 1-3',
    correctResponse: 'Response 1-3-1',
    everyone: { correct: 1, incorrect: 1 },
    isCorrect: true,
    kind: 'clue',
    round: 1,
    text: 'Clue 1-3-1',
    value: 200,
  })
  expect(record.categories).toEqual([
    {
      correct: 1,
      everyone: { correct: 1, incorrect: 2 },
      incorrect: 1,
      name: 'Category 1-3',
    },
  ])
})

test('a ruling can be undone and redone', async () => {
  host.emit('cycleTileState', { column: 2, gameId, row: 0 })
  host.emit('setActiveContestant', { contestantId: ann.id, gameId })
  rule(ann, true)
  await settle()
  expect(await getRecord(ann)).toMatchObject({ correct: 1, games: 1 })
  host.emit('undo', { gameId })
  await settle()
  expect(await getRecord(ann)).toMatchObject({ correct: 0, games: 0 })
  host.emit('redo', { gameId })
  await settle()
  expect(await getRecord(ann)).toMatchObject({ correct: 1, games: 1 })
})

test('only what can be judged is recorded', async () => {
  // No clue is open
  host.emit('setActiveContestant', { contestantId: ann.id, gameId })
  rule(ann, true)
  await settle()
  expect(
    (await server.fetch(`/api/players/${ann.session.userId}`)).status,
  ).toBe(404)
  // Someone else is answering
  await play(3, 0, [bob, true])
  host.emit('cycleTileState', { column: 2, gameId, row: 0 })
  host.emit('setActiveContestant', { contestantId: bob.id, gameId })
  rule(ann, true)
  await settle()
  expect(await getRecord(ann)).toMatchObject({ correct: 0, incorrect: 0 })
})

test('sweeping a category takes all of its clues', async () => {
  for (let row = 0; row < 4; row++) await play(2, row, [ann, true])
  expect((await getRecord(ann)).sweeps).toEqual([])
  await play(2, 4, [bob, false], [ann, true])
  expect((await getRecord(ann)).sweeps).toMatchObject([
    { category: 'Category 1-3' },
  ])
  // The last clue of this one was never revealed on the show
  for (let row = 0; row < 4; row++) await play(5, row, [ann, true])
  expect((await getRecord(ann)).sweeps).toHaveLength(2)
  expect((await getRecord(bob)).sweeps).toEqual([])
})

test('reaction times and Daily Doubles are kept', async () => {
  host.emit('cycleTileState', { column: 2, gameId, row: 0 })
  await settle()
  const active = next(host, 'setActiveContestant')
  ann.socket.emit('contestantBuzzer', {
    contestantId: ann.id,
    gameId,
    reactionMs: 321.4,
  })
  await active
  rule(ann, true)
  host.emit('cycleTileState', { column: 2, gameId, row: 0 })

  host.emit('setActiveContestant', { contestantId: ann.id, gameId })
  host.emit('cycleTileState', { column: 0, gameId, row: 1 })
  await settle()
  const wager = { contestantId: ann.id, gameId, wager: 700 }
  ann.socket.emit('setContestantWager', wager)
  await settle(ann.socket)
  host.emit('cycleTileState', { column: 0, gameId, row: 1 })
  rule(ann, false)
  await settle()
  host.emit('closeGame', { gameId })
  await next(host, 'gameClosed')
  const record = await getRecord(ann)
  expect(record.averageReactionMs).toBe(321)
  expect(record.dailyDoubles).toEqual({ correct: 0, incorrect: 1 })
  expect(record.gamesPlayed[0].clues[1].value).toBe(700)
})

test('a finished game has a winner, and counts for later logins', async () => {
  await play(2, 0, [ann, true])
  const setScore = ({ id: contestantId }: Player, score: number) =>
    host.emit('setContestantScore', { contestantId, gameId, score })
  setScore(ann, 1000)
  setScore(bob, 600)
  await setGameState(GameState.FinalJeopardy)
  const setStep = async (step: 'category' | 'answer' | 'logo') => {
    const state = { answer: '', category: '', step }
    host.emit('setFinalJeopardyState', { gameId, state })
    await settle()
  }
  await setStep('category')
  bob.socket.emit('setContestantWager', {
    contestantId: bob.id,
    gameId,
    wager: 600,
  })
  await settle(bob.socket)
  await setStep('answer')
  await setStep('logo')

  for (const [player, isCorrect, score] of [
    [bob, true, 1200],
    [ann, false, 1000],
  ] as const) {
    expect(await getRecord(bob)).toMatchObject({ wins: 0 })
    host.emit('setActiveContestant', { contestantId: player.id, gameId })
    rule(player, isCorrect)
    setScore(player, score)
    const wager = { contestantId: player.id, gameId, wager: -1 }
    host.emit('setContestantWager', wager)
    await settle()
  }
  const finalJeopardy = { correct: 1, incorrect: 0 }
  expect(await getRecord(bob)).toMatchObject({
    bestScore: 1200,
    finalJeopardy,
    winnings: 1200,
    wins: 1,
  })
  expect(await getRecord(ann)).toMatchObject({ winnings: 1000, wins: 0 })

  // A corrected score can change who won
  setScore(ann, 1500)
  await settle()
  expect(await getRecord(ann)).toMatchObject({ winnings: 1500, wins: 1 })
  expect(await getRecord(bob)).toMatchObject({ wins: 0 })

  // Another episode with the same players is another game
  const restarted = next(host, 'gameRestarted')
  host.emit('restartGame', { episodeId: '1', gameId }, () => {})
  await restarted
  await setGameState(GameState.Jeopardy)
  await play(2, 0, [ann, true])
  expect(await getRecord(ann)).toMatchObject({ correct: 2, games: 2, wins: 1 })

  const players: PlayerSummary[] = await (
    await server.fetch('/api/players')
  ).json()
  expect(players.find(({ id }) => id === ann.session.userId)).toMatchObject({
    name: `Ann${count}`,
    wins: 1,
  })
})
