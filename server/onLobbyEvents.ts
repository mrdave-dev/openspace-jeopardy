import type { Server } from './Server'
import type { Socket } from './Socket'
import { emitGames } from './gameSummaries'
import { leaveGames } from './rooms'
import { safeOn } from './safeOn'

export function onLobbyEvents(socket: Socket, io: Server) {
  const on = safeOn(socket)

  on('joinLobby', () => {
    console.log('joinLobby')
    leaveGames(socket)
    socket.join('lobby')

    io.in('lobby')
      .fetchSockets()
      .then((sockets) => {
        io.to('lobby').emit(
          'users',
          sockets.map((s) => ({
            isConnected: true,
            id: s.data.userId,
            username: s.data.username,
          })),
        )
      })

    emitGames(io)
  })

  on('leaveLobby', () => {
    socket.leave('lobby')
  })
}
