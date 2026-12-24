import express, { type ErrorRequestHandler } from 'express'
import { createServer as createHttpServer } from 'http'
import { createServer as createHttpsServer } from 'https'
import { Server } from 'socket.io'
import type {
  ClientToServerEvents,
  InterServerEvents,
  ServerToClientEvents,
  SocketData,
} from './socket-types'
import { useSessionMiddleware } from './useSessionMiddleware'
import { onConnection } from './onConnection'
import { onGameEvents } from './onGameEvents'
import { onGameManagementEvents } from './onGameManagementEvents'
import { addEpisodesEndpoints } from './episodesEndpoints'
import { join } from 'path'
import { useApiEndpoints } from './useApiEndpoints'
import { onLobbyEvents } from './onLobbyEvents'
import { readFileSync } from 'fs'
import { addPlayerEndpoints } from './playerEndpoints'
import { useLoginEndpoints } from './useLoginEndpoints'
import { deleteAbandonedGames } from './deleteAbandonedGames'
import { deleteExpiredSessions } from './deleteExpiredSessions'
import { setBrowserCookie } from './browserId'
import { initEpisodes } from './loadEpisode'

const IS_PROD = !!process.env.PRODUCTION
const PORT = Number(process.env.PORT) || (IS_PROD ? 443 : 3000)

const app = express()

const httpServer = IS_PROD
  ? createHttpsServer(
      {
        key: readFileSync('../ssl/www_jeopardyweb_app.key'),
        cert: readFileSync('../ssl/www_jeopardyweb_app.pem'),
      },
      app,
    )
  : createHttpServer(app)

const io = new Server<
  ClientToServerEvents,
  ServerToClientEvents,
  InterServerEvents,
  SocketData
>(httpServer, {
  cors: {
    origin: 'http://localhost:5173',
    methods: ['GET', 'POST'],
  },
  // The longest event is a Final Jeopardy response. The default is 1 MB
  maxHttpBufferSize: 100_000,
})

io.engine.on('initial_headers', setBrowserCookie)

app.get('/', (_, res) => {
  res.redirect('/lobby')
})

app.get('/hello', (_, res) => {
  res.send('<h1>Hello world</h1>')
})

addEpisodesEndpoints(app)
useApiEndpoints(app, io)
useLoginEndpoints(app)
addPlayerEndpoints(app)

app.use(express.static('../client/dist'))

// Catch-all route to serve index.html for client-side routing
const CLIENT_INDEX_HTML = join(__dirname, '../client/dist', 'index.html')
app.get('*', (_, res) => {
  res.sendFile(CLIENT_INDEX_HTML)
})

// Without this, Express sends the stack trace
app.use(((error, _req, res, next) => {
  if (res.headersSent) return next(error)
  console.error(`Request failed: ${error}`)
  res.status(error.status || 500).json({ error: 'Something went wrong' })
}) as ErrorRequestHandler)

useSessionMiddleware(io)

io.on('connection', (socket) => {
  console.log(`${socket.data.username} connected`)
  onConnection(socket)
  onLobbyEvents(socket, io)
  onGameEvents(socket, io)
  onGameManagementEvents(socket, io)
})

initEpisodes()

setInterval(
  () => {
    deleteAbandonedGames(io)
    deleteExpiredSessions()
  },
  60 * 60 * 1000,
)

httpServer.listen(PORT, () => {
  console.log(`\nHttp Server listening on port ${PORT}`)
})
