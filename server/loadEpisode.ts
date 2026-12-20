import { existsSync, mkdirSync, rmSync } from 'fs'
import { database } from '../data/database'
import { fetchPage } from '../data/fetchPage'
import { initDatabase } from '../data/initDatabase'
import { parseEpisode } from '../data/parseEpisodes'
import { parseSeasons } from '../data/parseSeasons'
import { parseSeasonsList } from '../data/parseSeasonsList'
import { EPISODES_PATH } from '../data/paths'
import { JArchivePausedError, queueJArchiveRequest } from './jArchiveQueue'

// Errors whose message is meant for the host
export class EpisodeError extends Error {}

const MAX_PENDING_DOWNLOADS = 3
let pendingDownloads = 0

// Create the tables, and list the known episodes from the season pages
// committed in data/seasons, so a random one can be picked.
export function initEpisodes() {
  mkdirSync(EPISODES_PATH, { recursive: true })
  initDatabase()
  if (database.query('SELECT 1 FROM episodes LIMIT 1').get()) return
  console.log('Listing episodes from data/seasons...')
  database.transaction(() => {
    parseSeasonsList()
    parseSeasons()
  })()
}

function hasClues(episodeId: string) {
  return Boolean(
    database
      .query('SELECT 1 FROM clues WHERE episodeId = ? LIMIT 1')
      .get(episodeId),
  )
}

function getRandomEpisodeId() {
  // Numbered seasons only: the others are specials and pilots
  const episode = database
    .query(
      `SELECT id FROM episodes WHERE seasonId GLOB '[0-9]*'
       ORDER BY random() LIMIT 1`,
    )
    .get() as { id: string } | null
  if (!episode) throw new EpisodeError('No episodes to choose from')
  return episode.id
}

async function downloadEpisode(episodeId: string) {
  const filePath = `${EPISODES_PATH}/${episodeId}.html`
  if (!existsSync(filePath)) {
    try {
      await queueJArchiveRequest(async () => {
        // Another host may have asked for it while this one was queued
        if (existsSync(filePath)) return
        await fetchPage(
          `https://j-archive.com/showgame.php?game_id=${episodeId}`,
          filePath,
        )
      })
    } catch (error) {
      console.error(`Failed to fetch episode ${episodeId}:`, error)
      if (error instanceof JArchivePausedError) {
        throw new EpisodeError(error.message)
      }
      throw new EpisodeError(
        `Could not download episode ${episodeId} from j-archive.com`,
      )
    }
  }
  if (hasClues(episodeId)) return
  parseEpisode(episodeId)
  if (!hasClues(episodeId)) {
    rmSync(filePath, { force: true })
    throw new EpisodeError(`Episode ${episodeId} has no clues on j-archive.com`)
  }
}

// Make sure an episode's clues are in the database, downloading them if
// needed, and return its id. An empty id picks a random episode.
export async function loadEpisode(requestedId: unknown) {
  const id = String(requestedId ?? '').trim() || getRandomEpisodeId()
  if (!/^[1-9]\d{0,5}$/.test(id)) {
    throw new EpisodeError('Episode id must be a j-archive.com game_id number')
  }
  if (hasClues(id)) return id

  // Anyone can host a game, so the queue is limited
  if (pendingDownloads >= MAX_PENDING_DOWNLOADS) {
    throw new EpisodeError(
      'Too many episodes are downloading. Try again in a minute',
    )
  }
  pendingDownloads++
  try {
    await downloadEpisode(id)
  } finally {
    pendingDownloads--
  }
  return id
}
