import { database } from '../data/database'
import { fetchPage } from '../data/fetchPage'
import { insertEpisode } from '../data/insertEpisode'
import { insertSeason } from '../data/insertSeason'
import { parseSeasonHtml } from '../data/parseSeasons'
import { parseSeasonsListHtml } from '../data/parseSeasonsList'
import { EPISODES_PATH } from '../data/paths'
import type { Episode } from '../types/Episode'
import type { EpisodeUpdate } from '../types/EpisodeUpdate'
import { clearListedEpisodes } from './findEpisodes'
import { JArchivePausedError, queueJArchiveRequest } from './jArchiveQueue'

const CHECK_INTERVAL_MS = 6 * 60 * 60 * 1000
// The others are left for the next check
const MAX_SEASONS = 10

let isChecking = false
let addedCount = 0
let error = ''

// In the database, so a restart doesn't allow another check right away
function getCheckedAt() {
  database.run(
    'CREATE TABLE IF NOT EXISTS episodeListChecks (checkedAt INTEGER)',
  )
  const row = database
    .query('SELECT max(checkedAt) AS checkedAt FROM episodeListChecks')
    .get() as { checkedAt: number | null }
  return row.checkedAt
}

export function getEpisodeUpdate(): EpisodeUpdate {
  const checkedAt = getCheckedAt()
  return {
    addedCount,
    canCheck: !isChecking && Date.now() - (checkedAt ?? 0) >= CHECK_INTERVAL_MS,
    checkedAt,
    error,
    isChecking,
  }
}

const insertNewEpisodes = database.transaction((episodes: Episode[]) => {
  let count = 0
  for (const episode of episodes) {
    const isKnown = database
      .query('SELECT 1 FROM episodes WHERE id = ?')
      .get(episode.id)
    if (isKnown) continue
    insertEpisode(episode)
    count++
  }
  return count
})

/*
 * Add the episodes that j-archive has got since the last check. The list of
 * seasons has the number of games in each, so only seasons with a different
 * number are fetched: usually just the current one. The clues of an episode
 * are downloaded when it's first played (loadEpisode.ts).
 */
export async function updateEpisodeList(
  fetchHtml: typeof fetchPage = fetchPage,
) {
  if (!getEpisodeUpdate().canCheck) return
  isChecking = true
  addedCount = 0
  error = ''
  database.run('INSERT INTO episodeListChecks (checkedAt) VALUES (?)', [
    Date.now(),
  ])

  try {
    const listHtml = await queueJArchiveRequest(() =>
      fetchHtml(
        'https://j-archive.com/listseasons.php',
        `${EPISODES_PATH}/seasons-list.html`,
      ),
    )
    const seasons = parseSeasonsListHtml(listHtml)
    if (seasons.length === 0) throw new Error('No seasons in the list')

    const changedSeasons = seasons.filter(({ gamesCount, id }) => {
      const known = database
        .query('SELECT gamesCount FROM seasons WHERE id = ?')
        .get(id) as { gamesCount: string } | null
      return known?.gamesCount !== gamesCount
    })
    for (const season of changedSeasons.slice(0, MAX_SEASONS)) {
      // Each in its own turn, so a game that someone starts now can go between
      const html = await queueJArchiveRequest(() =>
        fetchHtml(
          `https://j-archive.com/showseason.php?season=${season.id}`,
          `${EPISODES_PATH}/season-${season.id}.html`,
        ),
      )
      const episodes = parseSeasonHtml(season.id, html)
      if (episodes.length === 0) {
        throw new Error(`No episodes in season ${season.id}`)
      }
      addedCount += insertNewEpisodes(episodes)
      // Only now, so a season that failed is fetched again next time
      insertSeason(season)
      clearListedEpisodes()
    }
    console.log(`Added ${addedCount} new episodes`)
  } catch (cause) {
    // Don't go on with the other seasons: it may be blocking us
    console.error('Failed to update the list of episodes:', cause)
    error =
      cause instanceof JArchivePausedError
        ? cause.message
        : 'Could not get the new episodes from j-archive.com'
  } finally {
    isChecking = false
  }
}
