import type { UserState } from '../client/src/UserState'
import type { Contestant } from './Contestant'
import { getPublicContestant } from './getPublicGame'
import { getHostRoom } from './rooms'
import type { Server } from './Server'

/* Also sent when a contestant is back, maybe with a wager and a response */
export function emitContestantJoined(
  io: Server,
  contestant: Contestant,
  user: UserState,
) {
  const insiders = [getHostRoom(contestant.gameId), contestant.userId]
  io.to(insiders).emit('contestantJoined', { contestant, user })
  io.to(contestant.gameId)
    .except(insiders)
    .emit('contestantJoined', {
      contestant: getPublicContestant(contestant),
      user,
    })
}
