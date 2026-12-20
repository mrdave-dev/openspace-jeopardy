import { contestantStore } from './contestantStore'
import { gameStore } from './gameStore'
import { sessionStore } from './sessionStore'
import { spectatorStore } from './spectatorStore'

/* Sessions of people in a game are kept, however long they're away */
export function deleteExpiredSessions(now = Date.now()) {
  const userIds = new Set<string>()
  for (const { hostUserId, id } of gameStore.getAll()) {
    userIds.add(hostUserId)
    for (const { userId } of contestantStore.getByGameId(id)) {
      userIds.add(userId)
    }
    for (const { userId } of spectatorStore.getByGameId(id)) {
      userIds.add(userId)
    }
  }
  sessionStore.deleteExpired((userId) => userIds.has(userId), now)
}
