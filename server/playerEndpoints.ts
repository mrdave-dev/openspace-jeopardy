import type { Express } from 'express'
import { gameStore } from './gameStore'
import { getPlayerRecord, getPlayers } from './playerRecords'

export function addPlayerEndpoints(app: Express) {
  app.get('/api/players', (_, res) => {
    res.json(getPlayers())
  })

  app.get('/api/players/:playerId', (req, res) => {
    const liveIds = new Set(gameStore.getAll().map(({ recordId }) => recordId))
    const record = getPlayerRecord(req.params.playerId, liveIds)
    if (!record) {
      res.status(404).json({ error: 'Player not found' })
      return
    }
    res.json(record)
  })
}
