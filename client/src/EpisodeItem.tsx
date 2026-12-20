import type { EpisodeSummary } from '../../types/EpisodeSummary'
import { EPISODE_KIND_NAMES } from './episodeKinds'

interface EpisodeItemProps {
  episode: EpisodeSummary
  onPlay: () => void
}

function formatDate(airDate: string) {
  const date = new Date(`${airDate}T12:00:00`)
  return isNaN(date.getTime())
    ? airDate || 'Unknown date'
    : date.toLocaleDateString('en-US', { dateStyle: 'medium' })
}

export function EpisodeItem({ episode, onPlay }: EpisodeItemProps) {
  const { airDate, contestants, description, isDownloaded, kind, seasonTitle } =
    episode
  const date = formatDate(airDate)

  return (
    <li className="episode">
      <div>
        <p className="episode-title">
          {date}
          {kind !== 'regular' && (
            <span className={`tag ${kind}`}>{EPISODE_KIND_NAMES[kind]}</span>
          )}
          {isDownloaded && <span className="tag">Starts right away</span>}
        </p>
        <p>{contestants}</p>
        <p className="muted">
          {[seasonTitle, description].filter(Boolean).join(' · ')}
        </p>
      </div>
      <button
        aria-label={`Play the episode of ${date}`}
        onClick={onPlay}
        type="button"
      >
        Play
      </button>
    </li>
  )
}
