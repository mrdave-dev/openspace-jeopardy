/*
 * All requests to j-archive.com go through here, one at a time: fetchPage
 * only spaces out requests that don't overlap. j-archive blocks an address
 * that asks for too much, so when it refuses one, leave it alone for a while.
 */
const REFUSED = /HTTP (403|429|503)/
const PAUSE_MS = 60 * 60 * 1000

let last: Promise<unknown> = Promise.resolve()
let pausedUntil = 0

export class JArchivePausedError extends Error {}

export function queueJArchiveRequest<T>(request: () => Promise<T>): Promise<T> {
  const result = last.then(async () => {
    if (Date.now() < pausedUntil) {
      throw new JArchivePausedError(
        'j-archive.com refused a request. Not asking again for an hour',
      )
    }
    try {
      return await request()
    } catch (error) {
      if (REFUSED.test(String(error))) pausedUntil = Date.now() + PAUSE_MS
      throw error
    }
  })
  last = result.catch(() => undefined)
  return result
}
