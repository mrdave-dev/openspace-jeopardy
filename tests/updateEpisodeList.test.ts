import { afterAll, beforeAll, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'

/*
 * With made up pages instead of j-archive's. The modules are imported after
 * DATABASE_PATH is set, so they don't open the real database.
 */
const directory = mkdtempSync(join(tmpdir(), 'jeopardy-test-'))
let database: typeof import('../data/database').database
let find: typeof import('../server/findEpisodes').findEpisodes
let updates: typeof import('../server/updateEpisodeList')

beforeAll(async () => {
  process.env.DATABASE_PATH = join(directory, 'database.sqlite')
  process.env.EPISODES_PATH = directory
  ;({ database } = await import('../data/database'))
  const { initDatabase } = await import('../data/initDatabase')
  initDatabase()
  find = (await import('../server/findEpisodes')).findEpisodes
  updates = await import('../server/updateEpisodeList')
  database.run(
    `INSERT INTO seasons (id, title, gamesCount) VALUES
      ('1', 'Season 1', '(1 games archived)'),
      ('2', 'Season 2', '(1 games archived)')`,
  )
  database.run(
    `INSERT INTO episodes (id, seasonId, description) VALUES
      ('10', '1', ''), ('20', '2', 'Ours')`,
  )
})

afterAll(() => {
  database.close()
  delete process.env.DATABASE_PATH
  delete process.env.EPISODES_PATH
  rmSync(directory, { recursive: true })
})

const seasonRow = (id: string, count: number) =>
  `<tr><td><a href="showseason.php?season=${id}">Season ${id}</a></td>
  <td>2026</td><td>(${count} games archived)</td></tr>`

const episodeRow = (id: string) =>
  `<tr><td><a href="showgame.php?game_id=${id}">#${id}, aired 2026-01-${id}</a>
  </td><td>Ann vs. Bob</td><td>Theirs</td></tr>`

const LIST = `<table>${seasonRow('3', 1)}${seasonRow('2', 3)}${seasonRow('1', 1)}</table>`
const PAGES: Record<string, string> = {
  'https://j-archive.com/listseasons.php': LIST,
  'https://j-archive.com/showseason.php?season=2': `<table>${['22', '21', '20'].map(episodeRow).join('')}</table>`,
  'https://j-archive.com/showseason.php?season=3': `<table>${episodeRow('30')}</table>`,
}

const allowNextCheck = () => database.run('DELETE FROM episodeListChecks')

test('only seasons with new games are fetched, and only new games added', async () => {
  const urls: string[] = []
  let running = 0
  expect(find({}).total).toBe(2)

  await updates.updateEpisodeList(async (url) => {
    urls.push(url)
    expect(++running).toBe(1)
    await Bun.sleep(5)
    running--
    return PAGES[url]
  })

  expect(urls).toEqual([
    'https://j-archive.com/listseasons.php',
    'https://j-archive.com/showseason.php?season=3',
    'https://j-archive.com/showseason.php?season=2',
  ])
  expect(updates.getEpisodeUpdate()).toMatchObject({
    addedCount: 3,
    canCheck: false,
    error: '',
    isChecking: false,
  })
  expect(find({}).total).toBe(5)
  // What we had isn't replaced
  expect(find({ search: 'ours' }).episodes[0].id).toBe('20')
})

test('it can not be repeated right away', async () => {
  let requests = 0
  await updates.updateEpisodeList(async () => {
    requests++
    return LIST
  })
  expect(requests).toBe(0)
})

test('without new games, one request is enough', async () => {
  allowNextCheck()
  let requests = 0
  await updates.updateEpisodeList(async () => {
    requests++
    return LIST
  })
  expect(requests).toBe(1)
  expect(updates.getEpisodeUpdate().addedCount).toBe(0)
})

test('it stops at the first refusal, and leaves j-archive alone', async () => {
  let requests = 0
  const refuse = async () => {
    requests++
    throw new Error('HTTP 429 for https://j-archive.com')
  }
  allowNextCheck()
  await updates.updateEpisodeList(refuse)
  expect(updates.getEpisodeUpdate().error).not.toBe('')
  allowNextCheck()
  await updates.updateEpisodeList(refuse)
  expect(updates.getEpisodeUpdate().error).toContain('for an hour')
  expect(requests).toBe(1)
})
