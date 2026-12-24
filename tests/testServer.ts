import { mkdtempSync, rmSync } from 'fs'
import { tmpdir } from 'os'
import { join } from 'path'
import { io, type Socket } from 'socket.io-client'
import { randomId } from '../server/randomId'
import type { GetGameResponse } from '../server/GetGameResponse'
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  SocketData,
} from '../server/socket-types'

const ROOT = join(import.meta.dir, '..')

export type TestSocket = Socket<ServerToClientEvents, ClientToServerEvents>

/* A real server, with its own port and database */
export async function startTestServer(port: number) {
  const directory = mkdtempSync(join(tmpdir(), 'jeopardy-test-'))
  const env = {
    ...process.env,
    DATABASE_PATH: join(directory, 'database.sqlite'),
    EPISODES_PATH: join(directory, 'episodes'),
    PORT: String(port),
    PRODUCTION: '',
  }
  const seed = Bun.spawnSync(['bun', join(ROOT, 'tests/seed.ts')], { env })
  if (!seed.success) throw new Error(seed.stderr.toString())

  const server = Bun.spawn(['bun', 'index.ts'], {
    cwd: join(ROOT, 'server'),
    env,
    stderr: 'ignore',
    stdout: 'ignore',
  })
  const url = `http://localhost:${port}`
  for (let attempt = 0; ; attempt++) {
    const isUp = await fetch(`${url}/hello`).then(
      (response) => response.ok,
      () => false,
    )
    if (isUp) break
    if (attempt > 100) throw new Error('The server did not start')
    await Bun.sleep(50)
  }

  const sockets: TestSocket[] = []
  // What a browser would send with its requests
  const cookies = new Map<string, string>()
  const getHeaders = (userId?: string): Record<string, string> => ({
    cookie: cookies.get(userId ?? '') ?? '',
  })

  return {
    async connect(auth: { username?: string; sessionId?: string }) {
      const cookie = `jeopardy_browser=${randomId()}`
      const socket: TestSocket = io(url, {
        auth,
        extraHeaders: { cookie },
        forceNew: true,
      })
      // As a device that isn't going to buzz in
      socket.on('buzzCheck', (_, reply) => reply(true))
      sockets.push(socket)
      const session = await next<SocketData>(socket, 'session')
      cookies.set(session.userId, cookie)
      return { session, socket }
    },
    /* Why a connection is refused */
    connectError(auth: Record<string, unknown>) {
      const socket: TestSocket = io(url, { auth, forceNew: true })
      sockets.push(socket)
      return new Promise<string>((resolve, reject) => {
        socket.on('connect_error', ({ message }) => resolve(message))
        socket.on('connect', () => reject(new Error('It was accepted')))
      })
    },
    /* As a user, or as someone who isn't logged in */
    async getGame(gameId: string, userId?: string): Promise<GetGameResponse> {
      const headers = getHeaders(userId)
      return (await fetch(`${url}/api/games/${gameId}`, { headers })).json()
    },
    fetch: (path: string, init?: RequestInit) => fetch(`${url}${path}`, init),
    isRunning: () => server.exitCode === null,
    join: (
      gameId: string,
      userId: string,
      role = 'contestant',
      senderId?: string,
    ) =>
      fetch(`${url}/api/games/${gameId}/join?role=${role}&userId=${userId}`, {
        headers: getHeaders(senderId ?? userId),
        method: 'POST',
      }),
    async stop() {
      for (const socket of sockets) socket.disconnect()
      server.kill()
      await server.exited
      rmSync(directory, { recursive: true })
    },
  }
}

/* The data of the next event with this name */
export function next<T>(
  socket: TestSocket,
  event: keyof ServerToClientEvents,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(new Error(`No ${event} event received`)),
      2000,
    )
    socket.once(event, ((data: T) => {
      clearTimeout(timer)
      resolve(data)
    }) as never)
  })
}

/* Collect the events a socket receives, to check what it doesn't receive */
export function record(socket: TestSocket) {
  const events: string[] = []
  socket.onAny((event) => events.push(event))
  return events
}
