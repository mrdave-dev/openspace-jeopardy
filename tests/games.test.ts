import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { GameState } from '../client/src/GameState'
import { getEpisodeKind } from '../server/getEpisodeKind'
import type { ServerGame } from '../server/ServerGame'
import type { EpisodesResponse } from '../types/EpisodeSummary'
import type { GameSummary } from '../types/GameSummary'
import { next, record, startTestServer, type TestSocket } from './testServer'

const PORT = 3997
let server: Awaited<ReturnType<typeof startTestServer>>
let count = 0

beforeAll(async () => {
  server = await startTestServer(PORT)
})

afterAll(() => server.stop())

test('kinds of episodes', () => {
  const cases = [
    ['pcj', '', 'celebrity'],
    ['31', '2015 Celebrity Jeopardy! game 1.', 'celebrity'],
    ['26', '2009-2010 Million Dollar Celebrity Invitational', 'celebrity'],
    ['22', "(Kelly: We're here celebrating 200 years of...", 'regular'],
    ['23', '2007 Teen Tournament Summer Games quarterfinal', 'teens'],
    ['16', '2000-A College Championship quarterfinal game 1.', 'college'],
    ['40', '2024 Tournament of Champions quarterfinal game 1', 'champions'],
    ['jm', '', 'champions'],
    ['29', 'Kristin Morgan game 4.', 'regular'],
  ]
  for (const [seasonId, description, kind] of cases) {
    expect(getEpisodeKind({ description, seasonId })).toBe(kind as 'regular')
  }
})

describe('episodes', () => {
  const find = async (query: string): Promise<EpisodesResponse> =>
    (await fetch(`http://localhost:${PORT}/api/episodes?${query}`)).json()

  test('are listed in pages, newest first', async () => {
    const first = await find('kind=celebrity')
    expect(first.total).toBe(30)
    expect(first.episodes).toHaveLength(20)
    expect(first.episodes[0]).toMatchObject({
      airDate: '2024-01-30',
      id: '129',
      isDownloaded: false,
      seasonTitle: 'Primetime',
    })
    expect((await find('kind=celebrity&page=1')).episodes).toHaveLength(10)
  })

  test('can be searched for', async () => {
    const ids = async (query: string) =>
      (await find(query)).episodes.map(({ id }) => id)
    expect(await ids('search=famous%202024-01-05')).toEqual(['104'])
    const url = 'https://j-archive.com/showgame.php?game_id=110'
    expect(await ids(`search=${encodeURIComponent(url)}`)).toEqual(['110'])
    expect(await ids('downloaded=1')).toEqual(['1'])
    expect(await ids('search=nobody')).toEqual([])
  })

  test('can be picked at random', async () => {
    const { episodes } = await find('kind=celebrity&random=1')
    expect(episodes).toHaveLength(1)
    expect((await find('search=nobody&random=1')).episodes).toEqual([])
  })

  test('a bad search is refused', async () => {
    for (const query of ['kind=x', 'page=-1', 'page=a', 'search=a&search=b']) {
      const url = `http://localhost:${PORT}/api/episodes?${query}`
      expect((await fetch(url)).status).toBe(400)
    }
  })
})

/* A game with a host and a contestant, and someone in the lobby */
async function setUp() {
  count++
  const host = (await server.connect({ username: `h${count}` })).socket
  const player = await server.connect({ username: `c${count}` })
  const visitor = (await server.connect({ username: `v${count}` })).socket
  const created = next<ServerGame>(host, 'gameCreated')
  host.emit('hostNewGame', { episodeId: '1', name: 'Game' }, () => {})
  const gameId = (await created).id
  await server.join(gameId, player.session.userId)
  host.emit('joinGame', { gameId, userRole: 'host' })
  const joined = next(player.socket, 'contestantJoined')
  player.socket.emit('joinGame', { gameId, userRole: 'contestant' })
  await joined
  return { contestant: player.socket, gameId, host, visitor }
}

const getStatus = async (gameId: string) =>
  (await fetch(`http://localhost:${PORT}/api/games/${gameId}`)).status

const restart = (socket: TestSocket, gameId: string, episodeId = '1') =>
  new Promise<{ error?: string }>((resolve) =>
    socket.emit('restartGame', { episodeId, gameId }, resolve),
  )

test('the lobby lists games, without their episode', async () => {
  const { gameId, visitor } = await setUp()
  const games = next<GameSummary[]>(visitor, 'games')
  visitor.emit('joinLobby')
  expect((await games).find(({ id }) => id === gameId)).toEqual({
    contestantsCount: 1,
    hostName: `h${count}`,
    hostUserId: expect.any(String),
    id: gameId,
    name: 'Game',
    state: GameState.Lobby,
  })
})

test('the host ends a game for everyone', async () => {
  const { contestant, gameId, host } = await setUp()
  const closed = next(contestant, 'gameClosed')
  host.emit('closeGame', { gameId })
  expect(await closed).toEqual({ gameId })
  expect(await getStatus(gameId)).toBe(404)
})

test('nobody else can end or restart a game', async () => {
  const { contestant, gameId } = await setUp()
  contestant.emit('closeGame', { gameId })
  contestant.emit('closeGame', undefined as never)
  expect((await restart(contestant, gameId)).error).toBeDefined()
  expect(await getStatus(gameId)).toBe(200)
})

test('another game with the same players starts from zero', async () => {
  const { contestant, gameId, host } = await setUp()
  const [{ id: contestantId }] = (await server.getGame(gameId)).contestants
  host.emit('setContestantScore', { contestantId, gameId, score: 800 })
  host.emit('setActiveContestant', { contestantId, gameId })
  host.emit('setGameState', { gameId, gameState: GameState.Jeopardy }, () => {})
  host.emit('revealTiles', { gameId })

  const restarted = next(contestant, 'gameRestarted')
  expect(await restart(host, gameId)).toEqual({})
  await restarted

  const { contestants, game } = await server.getGame(gameId)
  expect(contestants).toMatchObject([{ id: contestantId, score: 0 }])
  expect(game.state).toBe(GameState.Lobby)
  expect(game.activeContestantId).toBeNull()
  expect(game.tiles[0][0].step).toBe('logo')
})

test('a host can only have so many games', async () => {
  const { host } = await setUp()
  const start = () =>
    new Promise<{ error?: string }>((resolve) =>
      host.emit('hostNewGame', { episodeId: '1', name: '' }, resolve),
    )
  for (let games = 1; games < 5; games++) expect(await start()).toEqual({})
  expect((await start()).error).toContain('5 games')
})

test('a double click does not close the clue it opened', async () => {
  const { gameId, host } = await setUp()
  host.emit('setGameState', { gameId, gameState: GameState.Jeopardy }, () => {})
  host.emit('revealTiles', { gameId })
  const click = { column: 2, gameId, row: 0, step: 'money' } as const
  host.emit('cycleTileState', click)
  host.emit('cycleTileState', click)
  const game = next(host, 'game')
  host.emit('getGame', gameId)
  await game
  const { tiles } = (await server.getGame(gameId)).game
  expect(tiles[2][0].step).toBe('answer')
})

test('a bad episode leaves the game as it was', async () => {
  const { gameId, host } = await setUp()
  const result = await restart(host, gameId, 'nope')
  expect(result.error).toContain('game_id')
  expect(await getStatus(gameId)).toBe(200)
})

test('someone who went back to the lobby is not taken along', async () => {
  const { contestant, gameId, host } = await setUp()
  const games = next(contestant, 'games')
  contestant.emit('joinLobby')
  await games
  const events = record(contestant)
  host.emit('toggleTimer', { gameId })
  await restart(host, gameId)
  await Bun.sleep(50)
  expect(events).not.toContain('toggleTimer')
  expect(events).not.toContain('gameRestarted')
})
