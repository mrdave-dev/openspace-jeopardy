import { gameAtom } from './gameAtom'
import { jotaiStore } from './jotaiStore'
import { socket } from './socket'

/* Call this before the events of something that the host can undo */
export function startStep(label: string) {
  socket.emit('startStep', { gameId: jotaiStore.get(gameAtom).id, label })
}
