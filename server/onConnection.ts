import type { Socket } from './Socket'
import { getBrowserId } from './browserId'
import { sessionStore } from './sessionStore'

export function onConnection(socket: Socket) {
  const { sessionId, userId, username } = socket.data
  const session = sessionStore.get(sessionId)
  if (!session) {
    socket.disconnect()
    return
  }
  // All of a user's windows, to tell when the last one is closed
  socket.join(userId)
  sessionStore.connect(session, getBrowserId(socket.request))

  // Emit session details
  socket.emit('session', { sessionId, userId, username })

  socket.broadcast.emit('userConnected', {
    isConnected: true,
    id: userId,
    username,
  })

  socket.on('disconnect', () => {
    console.log(`${username} disconnected`)
    // The socket has left its rooms by now
    if (socket.nsp.adapter.rooms.has(userId)) return
    sessionStore.disconnect(session)
    socket.broadcast.emit('userDisconnected', userId)
  })
}
