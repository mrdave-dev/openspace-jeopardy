import { deleteGame } from './deleteGame'
import { gameStore } from './gameStore'
import type { Server } from './Server'

export const ABANDONED_MS = 12 * 60 * 60 * 1000

// Since when nobody has had a game open
const emptySince = new Map<string, number>()

/* Games are only in memory, so without this they'd pile up. Run it regularly */
export function deleteAbandonedGames(io: Server, now = Date.now()) {
  for (const { id } of gameStore.getAll()) {
    if (io.sockets.adapter.rooms.has(id)) {
      emptySince.delete(id)
      continue
    }
    const since = emptySince.get(id) ?? now
    emptySince.set(id, since)
    if (now - since >= ABANDONED_MS) deleteGame(io, id)
  }
  for (const id of emptySince.keys()) {
    if (!gameStore.getById(id)) emptySince.delete(id)
  }
}
