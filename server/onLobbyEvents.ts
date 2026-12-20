import type { Server } from './Server'
import type { Socket } from './Socket'
import { gameStore } from './gameStore'
import { emitGames } from './gameSummaries'

export function onLobbyEvents(socket: Socket, io: Server) {
  socket.on('joinLobby', () => {
    console.log('joinLobby')
    // Otherwise a game that they left would still take them along
    for (const room of socket.rooms) {
      if (gameStore.getById(room)) socket.leave(room)
    }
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

  socket.on('leaveLobby', () => {
    socket.leave('lobby')
  })
}
