import { gameStore } from './gameStore'
import type { Socket } from './Socket'

/*
 * Rooms: 'lobby', one per game (its id), one per user (all of their windows),
 * and one with the host's windows of a game, for what only the host may see.
 */
export function getHostRoom(gameId: string) {
  return `${gameId}/host`
}

/* A window only follows one game, or it would show the other one's clues */
export function leaveGames(socket: Socket) {
  for (const room of [...socket.rooms]) {
    if (!gameStore.getById(room)) continue
    socket.leave(room)
    socket.leave(getHostRoom(room))
  }
}
