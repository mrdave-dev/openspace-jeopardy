import type { Socket } from './Socket'
import type { ClientToServerEvents } from './socket-types'

/*
 * socket.on, but an error in the handler (clients can send anything) is
 * logged, instead of ending the process and with it every game.
 */
export function safeOn(socket: Socket) {
  return <Event extends keyof ClientToServerEvents>(
    event: Event,
    handler: ClientToServerEvents[Event],
  ) => {
    const safeHandler = async (...args: unknown[]) => {
      try {
        await (handler as (...args: unknown[]) => unknown)(...args)
      } catch (error) {
        console.error(`Error in ${event}: ${error}`)
      }
    }
    socket.on(event, safeHandler as never)
  }
}
