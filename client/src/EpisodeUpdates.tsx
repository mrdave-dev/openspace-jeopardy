import { useEffect, useRef, useState } from 'react'
import type { EpisodeUpdate } from '../../types/EpisodeUpdate'

const POLL_MS = 3000

async function request(method: 'GET' | 'POST'): Promise<EpisodeUpdate> {
  const response = await fetch('/api/episodes/update', { method })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

/* Get the episodes that j-archive has added since the last time */
export function EpisodeUpdates({ onAdded }: { onAdded: () => void }) {
  const [update, setUpdate] = useState<EpisodeUpdate | null>(null)
  // Whether a check ran while this page was open
  const [hasChecked, setHasChecked] = useState(false)
  const shownCount = useRef(0)
  const isChecking = update?.isChecking ?? false

  useEffect(() => {
    request('GET').then(setUpdate, console.error)
  }, [])

  useEffect(() => {
    if (!isChecking) return
    setHasChecked(true)
    const timer = setInterval(
      () => request('GET').then(setUpdate, console.error),
      POLL_MS,
    )
    return () => clearInterval(timer)
  }, [isChecking])

  const addedCount = update?.addedCount ?? 0
  useEffect(() => {
    if (hasChecked && addedCount > shownCount.current) onAdded()
    shownCount.current = addedCount
  }, [addedCount, hasChecked])

  if (!update) return null

  const added = `${addedCount} new ${addedCount === 1 ? 'episode' : 'episodes'}`
  const status = isChecking
    ? `Looking for new episodes, slowly to be nice to j-archive… ${addedCount ? `${added} so far.` : ''}`
    : update.error
      ? update.error
      : hasChecked
        ? `Added ${added}.`
        : update.checkedAt
          ? `Last checked for new episodes on ${new Date(update.checkedAt).toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}.`
          : 'New episodes air all the time.'

  return (
    <div className="results-header">
      <p aria-live="polite" className="muted">
        {status}
      </p>
      <button
        disabled={!update.canCheck}
        onClick={() => {
          setHasChecked(true)
          request('POST').then(setUpdate, console.error)
        }}
        title={
          update.canCheck || isChecking
            ? undefined
            : 'This can be done once every 6 hours'
        }
        type="button"
      >
        {isChecking ? 'Checking…' : 'Check for new episodes'}
      </button>
    </div>
  )
}
