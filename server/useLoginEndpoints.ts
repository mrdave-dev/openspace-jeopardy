import type { Express } from 'express'
import { getValidUsername } from './getValidUsername'
import { sessionStore } from './sessionStore'

export function useLoginEndpoints(app: Express) {
  app.post('/login', (req, res) => {
    if (!req.query.username) {
      res.status(400).json({ error: 'Username is required' })
      return
    }
    const username = getValidUsername(req.query.username)
    if (!username) {
      res.status(400).json({ error: 'Username is empty or too long' })
      return
    }
    const sessionId = req.query.sessionId
    const maybeSession = sessionStore.getByUsername(username)
    if (maybeSession?.isConnected && !sessionId) {
      // Someone is logged in with this username
      // Require user to provide sessionId to rejoin
      res.status(403).json({ error: 'Username already exists' })
      return
    }
    if (sessionId && maybeSession?.sessionId !== sessionId) {
      res.status(403).json({ error: 'Invalid sessionId' })
      return
    }
    res.status(200).send()
  })
}
