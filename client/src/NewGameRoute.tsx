import { useAtomValue } from 'jotai'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import type {
  EpisodeKind,
  EpisodesResponse,
  EpisodeSummary,
} from '../../types/EpisodeSummary'
import { EpisodeItem } from './EpisodeItem'
import { EPISODE_KIND_NAMES } from './episodeKinds'
import { EpisodeUpdates } from './EpisodeUpdates'
import { getGamePath } from './getGamePath'
import { socket } from './socket'
import { socketAtom } from './socketAtom'

type Filters = {
  isDownloadedOnly: boolean
  kind: EpisodeKind | null
  search: string
}

async function fetchEpisodes(
  { isDownloadedOnly, kind, search }: Filters,
  options: Record<string, string>,
): Promise<EpisodesResponse> {
  const params = new URLSearchParams(options)
  if (isDownloadedOnly) params.set('downloaded', '1')
  if (kind) params.set('kind', kind)
  if (search.trim()) params.set('search', search.trim())
  const response = await fetch(`/api/episodes?${params}`)
  if (!response.ok) throw new Error('Could not load the episodes')
  return response.json()
}

/*
 * Choose an episode, for a new game, or with ?gameId= for another game with
 * the same players
 */
export function NewGameRoute() {
  const [searchParams] = useSearchParams()
  const gameId = searchParams.get('gameId')
  const { username } = useAtomValue(socketAtom)

  const [name, setName] = useState('')
  // Changes when there are new episodes, to load the list again
  const [version, setVersion] = useState(0)
  const [filters, setFilters] = useState<Filters>({
    isDownloadedOnly: false,
    kind: null,
    search: '',
  })
  const [episodes, setEpisodes] = useState<EpisodeSummary[] | null>(null)
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(0)
  const [error, setError] = useState('')
  const [isStarting, setIsStarting] = useState(false)

  const changeFilters = (changes: Partial<Filters>) => {
    setFilters((prev) => ({ ...prev, ...changes }))
    setPage(0)
  }

  useEffect(() => {
    let isCurrent = true
    // Not for every letter of a search
    const timer = setTimeout(async () => {
      try {
        const result = await fetchEpisodes(filters, { page: String(page) })
        if (!isCurrent) return
        setError('')
        setTotal(result.total)
        setEpisodes((prev) =>
          page === 0 ? result.episodes : [...(prev ?? []), ...result.episodes],
        )
      } catch {
        if (isCurrent) setError('Could not load the episodes')
      }
    }, 200)
    return () => {
      isCurrent = false
      clearTimeout(timer)
    }
  }, [filters, page, version])

  const start = (episodeId: string) => {
    setIsStarting(true)
    setError('')
    const onResult = ({ error }: { error?: string }) => {
      if (!error) return // the gameCreated or gameRestarted event opens it
      setError(error)
      setIsStarting(false)
    }
    if (gameId) socket.emit('restartGame', { episodeId, gameId }, onResult)
    else socket.emit('hostNewGame', { episodeId, name }, onResult)
  }

  const startRandom = async () => {
    setIsStarting(true)
    try {
      const result = await fetchEpisodes(filters, { random: '1' })
      if (!result.episodes[0]) throw new Error('No episodes')
      start(result.episodes[0].id)
    } catch {
      setError('Could not pick an episode')
      setIsStarting(false)
    }
  }

  // Newer episodes than the ones listed can still be played by their id
  const unlistedId =
    total === 0 &&
    filters.search.trim().match(/^(?:.*game_id=)?(\d{1,6})$/)?.[1]

  if (isStarting) {
    return (
      <main className="page">
        <div className="card narrow" role="status">
          <h2>Getting the clues…</h2>
          <p className="muted">
            An episode that nobody has played here before is downloaded from
            j-archive.com first. That can take up to a minute.
          </p>
        </div>
      </main>
    )
  }

  return (
    <main className="page top">
      <div className="card new-game">
        <header>
          <h1>{gameId ? 'Next game, same players' : 'Host a new game'}</h1>
          <Link className="button" to={gameId ? getGamePath(gameId) : '/lobby'}>
            Cancel
          </Link>
        </header>
        {gameId ? (
          <p className="muted">
            Everyone goes back to the game’s lobby, and all scores start at $0.
          </p>
        ) : (
          <label className="field">
            Game name
            <input
              maxLength={60}
              onChange={(event) => setName(event.target.value)}
              placeholder={`${username}'s game`}
              type="text"
              value={name}
            />
          </label>
        )}

        <div aria-label="Type of episode" className="chips" role="group">
          <button
            aria-pressed={filters.kind === null}
            onClick={() => changeFilters({ kind: null })}
            type="button"
          >
            All
          </button>
          {Object.entries(EPISODE_KIND_NAMES).map(([kind, label]) => (
            <button
              aria-pressed={filters.kind === kind}
              key={kind}
              onClick={() => changeFilters({ kind: kind as EpisodeKind })}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>
        <label className="field">
          Search
          <input
            onChange={(event) => changeFilters({ search: event.target.value })}
            placeholder="Contestant, year, season or j-archive link"
            type="search"
            value={filters.search}
          />
        </label>
        <label className="checkbox">
          <input
            checked={filters.isDownloadedOnly}
            onChange={(event) =>
              changeFilters({ isDownloadedOnly: event.target.checked })
            }
            type="checkbox"
          />
          Only episodes that start right away
        </label>
        <EpisodeUpdates
          onAdded={() => {
            setPage(0)
            setVersion((prev) => prev + 1)
          }}
        />

        <div className="results-header">
          <p aria-live="polite" className="muted">
            {total.toLocaleString()} {total === 1 ? 'episode' : 'episodes'}
          </p>
          <button
            className="primary"
            disabled={total === 0}
            onClick={startRandom}
            type="button"
          >
            Play a random one
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
        {unlistedId && (
          <button onClick={() => start(unlistedId)} type="button">
            Play j-archive game {unlistedId}
          </button>
        )}
        <ul className="episodes">
          {episodes?.map((episode) => (
            <EpisodeItem
              episode={episode}
              key={episode.id}
              onPlay={() => start(episode.id)}
            />
          ))}
        </ul>
        {episodes && episodes.length < total && (
          <button onClick={() => setPage(page + 1)} type="button">
            Show more
          </button>
        )}
      </div>
    </main>
  )
}
