import { database } from '../data/database'
import { getNameKey } from './getValidUsername'

/*
 * People who have played a game here, by name: whoever logs in with it is that
 * player. Someone is added with the first game that's saved (saveGameRecord.ts)
 */
export function findPlayer(username: string) {
  return database
    .query('SELECT id, name FROM players WHERE nameKey = ?')
    .get(getNameKey(username)) as { id: string; name: string } | null
}

export function addPlayer(id: string, username: string) {
  database
    .query(
      `INSERT OR IGNORE INTO players (createdAt, id, name, nameKey)
       VALUES (?, ?, ?, ?)`,
    )
    .run(Date.now(), id, username, getNameKey(username))
}
