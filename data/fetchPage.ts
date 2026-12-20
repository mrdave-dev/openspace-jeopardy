import { renameSync, writeFileSync } from 'fs'

// j-archive.com/robots.txt asks for a 20 second crawl delay.
// CRAWL_DELAY_MS overrides it for one-off catch-up runs.
export const CRAWL_DELAY_MS = Number(process.env.CRAWL_DELAY_MS ?? 20_000)

// Episodes are downloaded one at a time, so one that hangs would block the rest
// (FETCH_TIMEOUT_MS is for the tests).
const FETCH_TIMEOUT_MS = Number(process.env.FETCH_TIMEOUT_MS ?? 30_000)

// When j-archive refuses requests, more of them only make the ban longer
const BLOCKED_MS = 10 * 60 * 1000

let blockedUntil = 0
let lastFetchAt = 0

// Fetch a j-archive page and write it to filePath, waiting between
// requests. Writes to a temp file first so an interrupted run never
// leaves a truncated page in the cache.
export async function fetchPage(url: string, filePath: string) {
  // Take a slot before waiting, so that calls at the same time are spaced too
  const now = Date.now()
  const startAt = Math.max(now, lastFetchAt + CRAWL_DELAY_MS)
  lastFetchAt = startAt
  if (startAt > now) await Bun.sleep(startAt - now)
  if (Date.now() < blockedUntil) {
    throw new Error(
      `Refused earlier, not trying until ${new Date(blockedUntil).toISOString()}`,
    )
  }
  const response = await fetch(url, {
    headers: {
      'User-Agent':
        'jeopardyweb.app scraper (https://github.com/robcmills/openspace-jeopardy)',
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
  })
  if (response.status === 403 || response.status === 429) {
    const retryAfter = Number(response.headers.get('Retry-After')) || 0
    blockedUntil = Date.now() + Math.max(BLOCKED_MS, retryAfter * 1000)
  }
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} for ${url}`)
  }
  const html = await response.text()
  const tempPath = `${filePath}.tmp`
  writeFileSync(tempPath, html)
  renameSync(tempPath, filePath)
  return html
}
