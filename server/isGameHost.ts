import type { ServerGame } from './ServerGame'
import type { Socket } from './Socket'

export function isGameHost(socket: Socket, game: ServerGame): boolean {
  return socket.data.userId === game.hostUserId
}
