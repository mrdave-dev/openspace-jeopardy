import { socket } from './socket'

export function closeGame({ id, name }: { id: string; name: string }) {
  if (!window.confirm(`End "${name}" for everyone? Scores are not kept.`)) {
    return
  }
  socket.emit('closeGame', { gameId: id })
}
