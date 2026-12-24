import type { Server } from './Server'
import type { Session } from './Session'
import { getValidUsername } from './getValidUsername'
import { MAX_SESSIONS, sessionStore } from './sessionStore'

export function useSessionMiddleware(io: Server) {
  io.use((socket, next) => {
    const useSession = (session: Session) => {
      socket.data.sessionId = session.sessionId
      socket.data.userId = session.userId
      socket.data.username = session.username
      next()
    }

    const sessionId = socket.handshake.auth.sessionId
    if (sessionId) {
      const session = sessionStore.get(sessionId)
      if (session) return useSession(session)
      // session expired
      console.warn('Invalid session')
      return next(new Error('Invalid session'))
    }
    const username = getValidUsername(socket.handshake.auth.username)
    if (!username) {
      console.warn('Invalid username')
      return next(new Error('Invalid username'))
    }
    // The login form checks this too, but nothing makes a client use it
    const existing = sessionStore.getByUsername(username)
    if (existing?.isConnected) {
      return next(new Error('Username already exists'))
    }
    // There are no passwords: a name is whoever's using it. So they're back,
    // maybe on another device, and still in their games
    if (existing) return useSession(existing)
    if (sessionStore.sessionMap.size >= MAX_SESSIONS) {
      console.error('Too many sessions')
      return next(new Error('Too many users'))
    }
    useSession(sessionStore.new(username))
  })
}
