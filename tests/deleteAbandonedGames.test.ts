import { expect, mock, test } from 'bun:test'
import {
  ABANDONED_MS,
  deleteAbandonedGames,
} from '../server/deleteAbandonedGames'
import { gameStore } from '../server/gameStore'
import type { Server } from '../server/Server'
import type { ServerGame } from '../server/ServerGame'

test('only games that nobody has had open for long are deleted', () => {
  const rooms = new Set(['open', 'visited'])
  const target = { emit: mock(), socketsLeave: mock() }
  const io = {
    in: () => target,
    sockets: { adapter: { rooms } },
    to: () => target,
  } as unknown as Server
  for (const id of ['open', 'visited', 'left']) {
    gameStore.set({ hostUserId: id, id } as ServerGame)
  }
  const ids = () => gameStore.getAll().map(({ id }) => id)

  deleteAbandonedGames(io, 0)
  rooms.delete('visited')
  deleteAbandonedGames(io, ABANDONED_MS - 1)
  expect(ids()).toEqual(['open', 'visited', 'left'])

  deleteAbandonedGames(io, ABANDONED_MS)
  expect(ids()).toEqual(['open', 'visited'])

  // Someone came back in time
  rooms.add('visited')
  deleteAbandonedGames(io, ABANDONED_MS * 2)
  expect(ids()).toEqual(['open', 'visited'])
})
