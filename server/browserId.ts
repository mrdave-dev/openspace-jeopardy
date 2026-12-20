import type { IncomingMessage } from 'http'
import { randomId } from './randomId'
import { sessionStore } from './sessionStore'

/*
 * A cookie that identifies a browser. It's set when a browser first connects
 * with socket.io, where the user logs in. The browser sends it with its api
 * requests too, which tells whose they are.
 */
const COOKIE_NAME = 'jeopardy_browser'
const COOKIE_REGEX = new RegExp(`(?:^|; )${COOKIE_NAME}=([0-9a-f]{16})(?:;|$)`)

// For the first connection, as that request had no cookie yet
const newBrowserIds = new WeakMap<IncomingMessage, string>()

export function setBrowserCookie(
  headers: Record<string, string>,
  request: IncomingMessage,
) {
  // It stays the same, as a page requests its game while it's reconnecting
  if (getBrowserId(request)) return
  const browserId = randomId()
  newBrowserIds.set(request, browserId)
  headers['Set-Cookie'] =
    `${COOKIE_NAME}=${browserId}; Path=/; HttpOnly; SameSite=Lax`
}

export function getBrowserId(request: IncomingMessage) {
  const fromCookie = request.headers.cookie?.match(COOKIE_REGEX)?.[1]
  return fromCookie ?? newBrowserIds.get(request) ?? null
}

export function getRequestUserId(request: IncomingMessage) {
  const browserId = getBrowserId(request)
  return browserId ? sessionStore.getUserIdByBrowserId(browserId) : null
}
