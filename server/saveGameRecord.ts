import { database } from '../data/database'
import { contestantStore } from './contestantStore'
import { isGameFinished } from './isGameFinished'
import { addPlayer } from './playerStore'
import { getRulings, type Ruling } from './rulingStore'
import type { ServerGame } from './ServerGame'
import { sessionStore } from './sessionStore'

/*
 * Write what has happened in a game to the database. It's all written again
 * every time, so that undo and corrected scores need nothing special. A game
 * without any rulings isn't kept.
 */
export const saveGameRecord = database.transaction((game: ServerGame) => {
  const { recordId } = game
  const rulings = getRulings(game.id)
  const previous = database
    .query('SELECT finishedAt FROM games WHERE id = ?')
    .get(recordId) as { finishedAt: number | null } | null
  if (rulings.length === 0 && !previous) return

  database.query('DELETE FROM responses WHERE gameId = ?').run(recordId)
  database.query('DELETE FROM gamePlayers WHERE gameId = ?').run(recordId)
  if (rulings.length === 0) {
    database.query('DELETE FROM games WHERE id = ?').run(recordId)
    return
  }

  const contestants = contestantStore.getByGameId(game.id)
  const isFinished = isGameFinished(game, contestants)
  database
    .query(
      `INSERT OR REPLACE INTO games
        (episodeId, finishedAt, id, name, startedAt) VALUES (?, ?, ?, ?, ?)`,
    )
    .run(
      game.episodeId,
      isFinished ? (previous?.finishedAt ?? Date.now()) : null,
      recordId,
      game.name,
      game.startedAt,
    )

  const highScore = Math.max(...contestants.map(({ score }) => score))
  for (const { score, userId } of contestants) {
    const session = sessionStore.getByUserId(userId)
    if (session) addPlayer(userId, session.username)
    // Playing alone isn't winning
    const isWinner = isFinished && contestants.length > 1 && score === highScore
    database
      .query(
        `INSERT INTO gamePlayers (gameId, isWinner, playerId, score)
         VALUES (?, ?, ?, ?)`,
      )
      .run(recordId, isWinner, userId, score)
  }
  for (const [position, ruling] of rulings.entries()) {
    insertResponse(game, ruling, position)
  }
})

function insertResponse(
  { episodeId, recordId }: ServerGame,
  ruling: Ruling,
  position: number,
) {
  const { column, round, row } = ruling
  database
    .query(
      `INSERT INTO responses (
        answeredAt, categoryId, clueId, column, episodeId, gameId, isCorrect,
        kind, playerId, position, reactionMs, round, row, value
      ) VALUES (
        $answeredAt,
        (SELECT id FROM categories WHERE episodeId = $episodeId
          AND round = $round AND column = $column - 1),
        (SELECT id FROM clues WHERE episodeId = $episodeId
          AND round = $round AND column = $column AND row = $row),
        $column, $episodeId, $gameId, $isCorrect, $kind, $playerId, $position,
        $reactionMs, $round, $row, $value
      )`,
    )
    .run({
      $answeredAt: ruling.answeredAt,
      $column: column,
      $episodeId: episodeId,
      $gameId: recordId,
      $isCorrect: ruling.isCorrect,
      $kind: ruling.kind,
      $playerId: ruling.playerId,
      $position: position,
      $reactionMs: ruling.reactionMs,
      $round: round,
      $row: row,
      $value: ruling.value,
    })
}
