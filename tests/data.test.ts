import { afterAll, beforeAll, expect, test } from 'bun:test'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

const directory = mkdtempSync(join(tmpdir(), 'jeopardy-data-'))
// These are read when the modules are, so those are imported after this
process.env.DATABASE_PATH = join(directory, 'database.sqlite')
process.env.EPISODES_PATH = join(directory, 'episodes')
process.env.CRAWL_DELAY_MS = '100'
process.env.FETCH_TIMEOUT_MS = '200'

const { database } = await import('../data/database')
const { fetchPage } = await import('../data/fetchPage')
const { initDatabase } = await import('../data/initDatabase')
const { parseEpisode } = await import('../data/parseEpisodes')
const { deleteExpiredSessions } = await import(
  '../server/deleteExpiredSessions'
)
const { gameStore } = await import('../server/gameStore')
const { getEpisodeRounds } = await import('../server/getEpisodeRounds')
const { SESSION_LIFETIME_MS, sessionStore } = await import(
  '../server/sessionStore'
)

const requestTimes: number[] = []
const archive = Bun.serve({
  port: 0,
  fetch: async (request) => {
    requestTimes.push(Date.now())
    const { pathname } = new URL(request.url)
    if (pathname === '/slow') await Bun.sleep(1000)
    if (pathname === '/banned') return new Response('', { status: 429 })
    if (pathname === '/missing') return new Response('', { status: 404 })
    return new Response('a page')
  },
})

beforeAll(() => {
  mkdirSync(join(directory, 'episodes'))
  initDatabase()
})

afterAll(() => {
  archive.stop(true)
  database.close()
  rmSync(directory, { recursive: true })
})

/* Like a j-archive page, with only what the parser reads */
function getClue(id: string, value: string, text: string, response: string) {
  const valueClass = value.startsWith('DD')
    ? 'clue_value_daily_double'
    : 'clue_value'
  return `<td class="clue"><table>
    <tr><td class="${valueClass}">${value}</td></tr>
    <tr><td id="${id}" class="clue_text">${text}</td></tr>
    <tr><td id="${id}_r" class="clue_text" style="display:none;">
      <em class="correct_response">${response}</em>
    </td></tr>
  </table></td>`
}

const category = (name: string) =>
  `<td class="category"><table><tr><td class="category_name">${name}</td></tr>
   <tr><td class="category_comments"></td></tr></table></td>`

const EPISODE = `
  <div id="jeopardy_round"><table class="round">
    <tr>${category('WORDS<br />&amp; MORE')}${category('SEEN')}</tr>
    <tr>
      ${getClue('clue_J_1_1', '$100', 'up:down::<br />left:', '<i>right</i>')}
      <td class="clue"></td>
    </tr>
    <tr>
      ${getClue('clue_J_1_2', 'DD: $1,500', 'A wager', 'a Daily Double')}
      ${getClue('clue_J_2_2', '$200', '<a href="https://www.j-archive.com/media/1.jpg">This</a>', 'it')}
    </tr>
  </table></div>
  <div id="final_jeopardy_round">
    <table class="final_round">
      <tr>${category('THE END')}</tr>
      <tr><td><table><tr>
        <td id="clue_FJ" class="clue_text">Last one</td>
        <td id="clue_FJ_r" class="clue_text">
          <em class="correct_response">the end</em>
        </td>
      </tr></table></td></tr>
    </table>
    <table class="final_round">
      <tr>${category('TIEBREAKER')}</tr>
    </table>
  </div>`

test('an episode page is parsed, again if needed', () => {
  writeFileSync(join(directory, 'episodes/7.html'), EPISODE)
  parseEpisode('7')
  parseEpisode('7')

  const clues = database
    .query(
      `SELECT round, column, row, value, isDailyDouble, text, correctResponse
       FROM clues WHERE episodeId = '7' ORDER BY round, column, row`,
    )
    .values()
  expect(clues).toEqual([
    [1, 1, 1, 100, 0, 'up:down:: left:', 'right'],
    // The value of its place on the board, not the wager
    [1, 1, 2, 200, 1, 'A wager', 'a Daily Double'],
    [1, 2, 2, 200, 0, 'This', 'it'],
    [4, 1, 1, 0, 0, 'Last one', 'the end'],
  ])
  const categories = database
    .query(
      `SELECT round, column, name FROM categories
       WHERE episodeId = '7' ORDER BY round, column`,
    )
    .values()
  expect(categories).toEqual([
    [1, 0, 'WORDS & MORE'],
    [1, 1, 'SEEN'],
    [4, 0, 'THE END'],
  ])
  expect(getEpisodeRounds('7')).toEqual({
    hasFinalJeopardy: true,
    rounds: [{ round: 1, values: [100, 200, 300, 400, 500] }],
  })
})

test('sessions are forgotten after a day, unless they are in a game', () => {
  const [away, host, online] = ['away', 'host', 'online'].map((name) =>
    sessionStore.new(name),
  )
  sessionStore.connect(away, 'away browser')
  sessionStore.disconnect(away)
  sessionStore.connect(online, 'online browser')
  gameStore.new('7', host.userId, 'A game')

  deleteExpiredSessions()
  expect(sessionStore.get(away.sessionId)).toBe(away)

  deleteExpiredSessions(Date.now() + SESSION_LIFETIME_MS + 1)
  expect(sessionStore.get(away.sessionId)).toBeUndefined()
  expect(sessionStore.getByUsername('away')).toBeNull()
  expect(sessionStore.getUserIdByBrowserId('away browser')).toBeNull()
  expect(sessionStore.get(host.sessionId)).toBe(host)
  expect(sessionStore.get(online.sessionId)).toBe(online)
})

test('requests at the same time are still spaced out', async () => {
  requestTimes.length = 0
  const paths = ['a', 'b', 'c'].map((name) => join(directory, name))
  await Promise.all(paths.map((path) => fetchPage(`${archive.url}ok`, path)))
  const [a, b, c] = requestTimes
  expect(b - a).toBeGreaterThan(80)
  expect(c - b).toBeGreaterThan(80)
  expect(readFileSync(paths[2], 'utf-8')).toBe('a page')
})

/* Last, as it blocks the requests after it */
test('a page that hangs, is missing or is refused', async () => {
  const path = join(directory, 'page')
  await expect(fetchPage(`${archive.url}slow`, path)).rejects.toThrow(
    'timed out',
  )
  await expect(fetchPage(`${archive.url}missing`, path)).rejects.toThrow('404')
  await expect(fetchPage(`${archive.url}banned`, path)).rejects.toThrow('429')

  const { length } = requestTimes
  await expect(fetchPage(`${archive.url}ok`, path)).rejects.toThrow('Refused')
  expect(requestTimes).toHaveLength(length)
  expect(existsSync(path)).toBe(false)
})
