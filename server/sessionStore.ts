import type { Session } from './Session'
import { getNameKey } from './getValidUsername'
import { findPlayer } from './playerStore'
import { randomId } from './randomId'

const MAX_BROWSER_IDS = 20
export const MAX_SESSIONS = 5000
export const SESSION_LIFETIME_MS = 24 * 60 * 60 * 1000

export const sessionStore = {
  sessionMap: new Map<string, Session>(),
  indexByBrowserId: new Map<string, string>(),
  indexByUserId: new Map<string, string>(),
  indexByUsername: new Map<string, string>(),

  new(username: string): Session {
    // Someone who has played before has their record, and its id
    const player = findPlayer(username)
    const session: Session = {
      browserIds: [],
      isConnected: false,
      lastSeenAt: Date.now(),
      sessionId: randomId(),
      userId: player?.id ?? randomId(),
      username: player?.name ?? username,
    }
    this.sessionMap.set(session.sessionId, session)
    this.indexByUserId.set(session.userId, session.sessionId)
    this.indexByUsername.set(getNameKey(username), session.sessionId)
    return session
  },

  get(sessionId: string) {
    return this.sessionMap.get(sessionId)
  },

  getByUserId(userId: string) {
    const id = this.indexByUserId.get(userId)
    return id ? this.sessionMap.get(id) : null
  },

  getByUsername(username: string) {
    const id = this.indexByUsername.get(getNameKey(username))
    const session = id ? this.sessionMap.get(id) : null
    return session || null
  },

  getUserIdByBrowserId(browserId: string) {
    return this.indexByBrowserId.get(browserId) ?? null
  },

  connect(session: Session, browserId: string | null) {
    session.isConnected = true
    session.lastSeenAt = Date.now()
    if (!browserId) return
    this.indexByBrowserId.set(browserId, session.userId)
    if (session.browserIds.includes(browserId)) return
    session.browserIds.push(browserId)
    if (session.browserIds.length > MAX_BROWSER_IDS) {
      this.deleteBrowserId(session, session.browserIds.shift() ?? '')
    }
  },

  disconnect(session: Session) {
    session.isConnected = false
    session.lastSeenAt = Date.now()
  },

  delete(session: Session) {
    this.sessionMap.delete(session.sessionId)
    this.indexByUserId.delete(session.userId)
    this.indexByUsername.delete(getNameKey(session.username))
    for (const browserId of session.browserIds) {
      this.deleteBrowserId(session, browserId)
    }
  },

  deleteBrowserId(session: Session, browserId: string) {
    // Someone else may have logged in there since
    if (this.getUserIdByBrowserId(browserId) !== session.userId) return
    this.indexByBrowserId.delete(browserId)
  },

  /* Forget who left long ago, which also frees their username */
  deleteExpired(isInUse: (userId: string) => boolean, now = Date.now()) {
    for (const session of this.sessionMap.values()) {
      if (session.isConnected) continue
      if (now - session.lastSeenAt < SESSION_LIFETIME_MS) continue
      if (!isInUse(session.userId)) this.delete(session)
    }
  },
}
