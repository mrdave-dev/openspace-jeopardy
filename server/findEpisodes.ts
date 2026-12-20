import { database } from '../data/database'
import type {
  EpisodeKind,
  EpisodesResponse,
  EpisodeSummary,
} from '../types/EpisodeSummary'
import { getEpisodeKind } from './getEpisodeKind'

type ListedEpisode = Omit<EpisodeSummary, 'isDownloaded'> & {
  searchText: string
}

const PAGE_SIZE = 20

let listedEpisodes: ListedEpisode[] | null = null

/* Read the list again after it has changed */
export function clearListedEpisodes() {
  listedEpisodes = null
}

function getListedEpisodes() {
  if (listedEpisodes) return listedEpisodes
  const rows = database
    .query(
      `SELECT episodes.id, episodes.airDate, contestants, description, number,
        seasonId, seasons.title AS seasonTitle
      FROM episodes LEFT JOIN seasons ON seasons.id = seasonId
      ORDER BY episodes.airDate DESC, CAST(episodes.id AS INTEGER) DESC`,
    )
    .all() as Record<string, string | number | null>[]
  listedEpisodes = rows.map((row) => {
    const text = (column: string) => String(row[column] ?? '').trim()
    const description = text('description')
    const episode = {
      airDate: text('airDate'),
      contestants: text('contestants'),
      description,
      id: text('id'),
      kind: getEpisodeKind({ description, seasonId: text('seasonId') }),
      number: Number(row.number) || 0,
      seasonTitle: text('seasonTitle'),
    }
    const { airDate, contestants, number, seasonTitle } = episode
    return {
      ...episode,
      searchText: [airDate, contestants, description, `#${number}`, seasonTitle]
        .join(' ')
        .toLowerCase(),
    }
  })
  return listedEpisodes
}

function isDownloaded(episodeId: string) {
  return Boolean(
    database
      .query('SELECT 1 FROM clues WHERE episodeId = ? LIMIT 1')
      .get(episodeId),
  )
}

function toSummary(episode: ListedEpisode): EpisodeSummary {
  const { searchText, ...summary } = episode
  void searchText // only for the server
  return { ...summary, isDownloaded: isDownloaded(episode.id) }
}

export type FindEpisodesArgs = {
  isDownloadedOnly?: boolean
  // One random match instead of a page of them
  isRandom?: boolean
  kind?: EpisodeKind
  page?: number
  search?: string
}

/* Find episodes, newest first. Every word of the search has to match */
export function findEpisodes({
  isDownloadedOnly = false,
  isRandom = false,
  kind,
  page = 0,
  search = '',
}: FindEpisodesArgs): EpisodesResponse {
  // A j-archive address, as on the page of the episode itself
  const id = search.match(/game_id=(\d+)/)?.[1]
  const words = search.toLowerCase().split(/\s+/).filter(Boolean)
  const downloadedIds = isDownloadedOnly
    ? new Set(
        database
          .query('SELECT DISTINCT episodeId FROM clues')
          .all()
          .map((row) => (row as { episodeId: string }).episodeId),
      )
    : null

  const matches = getListedEpisodes().filter(
    (episode) =>
      (!kind || episode.kind === kind) &&
      (!downloadedIds || downloadedIds.has(episode.id)) &&
      (id
        ? episode.id === id
        : words.every(
            (word) => episode.searchText.includes(word) || episode.id === word,
          )),
  )
  const episodes = isRandom
    ? matches.slice(Math.floor(Math.random() * matches.length)).slice(0, 1)
    : matches.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE)
  return { episodes: episodes.map(toSummary), total: matches.length }
}
