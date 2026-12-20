import type { Express } from 'express'
import { EPISODE_KINDS, type EpisodeKind } from '../types/EpisodeSummary'
import { findEpisodes } from './findEpisodes'
import { getEpisodeUpdate, updateEpisodeList } from './updateEpisodeList'

const MAX_SEARCH_LENGTH = 200

export function addEpisodesEndpoints(app: Express) {
  app.get('/api/episodes/update', (_, res) => {
    res.json(getEpisodeUpdate())
  })

  // Anyone can ask for this, but it only does something every 6 hours
  app.post('/api/episodes/update', (_, res) => {
    updateEpisodeList()
    res.json(getEpisodeUpdate())
  })

  // ?kind=celebrity&search=2024&page=1&downloaded=1, or &random=1 for just one
  app.get('/api/episodes', (req, res) => {
    const { downloaded, kind, page, random, search } = req.query
    const pageNumber = Number(page ?? 0)
    if (
      (kind !== undefined && !EPISODE_KINDS.includes(kind as EpisodeKind)) ||
      (search !== undefined &&
        (typeof search !== 'string' || search.length > MAX_SEARCH_LENGTH)) ||
      !Number.isSafeInteger(pageNumber) ||
      pageNumber < 0
    ) {
      res.status(400).json({ error: 'Invalid search' })
      return
    }
    res.json(
      findEpisodes({
        isDownloadedOnly: downloaded === '1',
        isRandom: random === '1',
        kind: kind as EpisodeKind | undefined,
        page: pageNumber,
        search,
      }),
    )
  })
}
