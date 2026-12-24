import { database } from '../data/database'
import type {
  CategoryRecord,
  GameRecord,
  PlayerRecord,
  PlayerSummary,
  ResponseKind,
  Tally,
} from '../types/PlayerRecord'

const CLUES_PER_CATEGORY = 5

const SUMMARY_QUERY = `
  SELECT
    players.id,
    players.name,
    (SELECT count(*) FROM gamePlayers WHERE playerId = players.id) AS games,
    (SELECT count(*) FROM gamePlayers
      WHERE playerId = players.id AND isWinner) AS wins,
    (SELECT count(*) FROM responses
      WHERE playerId = players.id AND isCorrect) AS correct,
    (SELECT count(*) FROM responses
      WHERE playerId = players.id AND NOT isCorrect) AS incorrect,
    (SELECT coalesce(sum(score), 0) FROM gamePlayers
      JOIN games ON games.id = gameId
      WHERE playerId = players.id AND finishedAt IS NOT NULL) AS winnings,
    (SELECT max(score) FROM gamePlayers
      JOIN games ON games.id = gameId
      WHERE playerId = players.id AND finishedAt IS NOT NULL) AS bestScore
  FROM players`

export function getPlayers() {
  return database
    .query(
      `SELECT * FROM (${SUMMARY_QUERY}) WHERE games > 0
       ORDER BY wins DESC, winnings DESC, correct DESC, name`,
    )
    .all() as PlayerSummary[]
}

type ResponseRow = {
  category: string | null
  column: number
  correctResponse: string | null
  everyoneCorrect: number
  everyoneIncorrect: number
  gameId: string
  isCorrect: number
  kind: ResponseKind
  reactionMs: number | null
  round: number
  row: number
  text: string | null
  value: number
}

/* Null for someone who hasn't played. liveIds: the games that are going on */
export function getPlayerRecord(
  playerId: string,
  liveIds: Set<string>,
): PlayerRecord | null {
  const summary = database
    .query(`${SUMMARY_QUERY} WHERE players.id = ?`)
    .get(playerId) as PlayerSummary | null
  if (!summary) return null

  const games = database
    .query(
      `SELECT games.id, games.name, startedAt, finishedAt, score, isWinner,
        airDate
       FROM gamePlayers
       JOIN games ON games.id = gameId
       LEFT JOIN episodes ON episodes.id = episodeId
       WHERE playerId = ? ORDER BY startedAt DESC`,
    )
    .all(playerId) as {
    airDate: string | null
    finishedAt: number | null
    id: string
    isWinner: number
    name: string
    score: number
    startedAt: number
  }[]

  // By place on the board, as the ids of clues can change
  const responses = database
    .query(
      `SELECT mine.gameId, mine.column, mine.row, mine.round, mine.isCorrect,
        mine.kind, mine.reactionMs, mine.value, clues.text,
        clues.correctResponse, categories.name AS category,
        (SELECT count(*) FROM responses AS other WHERE isCorrect
          AND other.episodeId = mine.episodeId AND other.round = mine.round
          AND other.column = mine.column AND other.row = mine.row
        ) AS everyoneCorrect,
        (SELECT count(*) FROM responses AS other WHERE NOT isCorrect
          AND other.episodeId = mine.episodeId AND other.round = mine.round
          AND other.column = mine.column AND other.row = mine.row
        ) AS everyoneIncorrect
       FROM responses AS mine
       LEFT JOIN clues ON clues.episodeId = mine.episodeId
         AND clues.round = mine.round AND clues.column = mine.column
         AND clues.row = mine.row
       LEFT JOIN categories ON categories.episodeId = mine.episodeId
         AND categories.round = mine.round
         AND categories.column = mine.column - 1
       WHERE mine.playerId = ? ORDER BY mine.gameId, mine.position`,
    )
    .all(playerId) as ResponseRow[]

  const isLive = (game: { finishedAt: number | null; id: string }) =>
    game.finishedAt === null && liveIds.has(game.id)
  const liveGameIds = new Set(games.filter(isLive).map(({ id }) => id))
  const past = responses.filter(({ gameId }) => !liveGameIds.has(gameId))
  const reactions = responses.flatMap(({ reactionMs }) => reactionMs ?? [])

  return {
    ...summary,
    averageReactionMs: reactions.length
      ? Math.round(reactions.reduce((a, b) => a + b, 0) / reactions.length)
      : null,
    categories: getCategories(playerId, liveGameIds),
    dailyDoubles: getTally(responses, 'dailyDouble'),
    finalJeopardy: getTally(responses, 'final'),
    gamesPlayed: games.map(
      (game): GameRecord => ({
        airDate: liveGameIds.has(game.id) ? null : game.airDate,
        clues: past
          .filter(({ gameId }) => gameId === game.id)
          .map((response) => ({
            category: response.category ?? '',
            correctResponse: response.correctResponse ?? '',
            everyone: {
              correct: response.everyoneCorrect,
              incorrect: response.everyoneIncorrect,
            },
            isCorrect: Boolean(response.isCorrect),
            kind: response.kind,
            round: response.round,
            text: response.text ?? '',
            value: response.value,
          })),
        id: game.id,
        isFinished: game.finishedAt !== null,
        isLive: liveGameIds.has(game.id),
        isWinner: Boolean(game.isWinner),
        name: game.name,
        score: game.score,
        startedAt: game.startedAt,
      }),
    ),
    sweeps: getSweeps(playerId),
  }
}

function getTally(responses: ResponseRow[], kind: ResponseKind): Tally {
  const ofKind = responses.filter((response) => response.kind === kind)
  const correct = ofKind.filter(({ isCorrect }) => isCorrect).length
  return { correct, incorrect: ofKind.length - correct }
}

/* Categories with the same name count as one, also from other episodes */
function getCategories(playerId: string, liveGameIds: Set<string>) {
  const rows = database
    .query(
      `SELECT categories.name, responses.gameId, responses.playerId,
        sum(isCorrect) AS correct, sum(NOT isCorrect) AS incorrect
       FROM responses
       JOIN categories ON categories.episodeId = responses.episodeId
         AND categories.round = responses.round
         AND categories.column = responses.column - 1
       WHERE categories.name IN (
         SELECT name FROM categories
         JOIN responses AS mine ON categories.episodeId = mine.episodeId
           AND categories.round = mine.round
           AND categories.column = mine.column - 1
         WHERE mine.playerId = ?
       )
       GROUP BY categories.name, responses.gameId, responses.playerId`,
    )
    .all(playerId) as (Tally & {
    gameId: string
    name: string
    playerId: string
  })[]

  const categories = new Map<string, CategoryRecord>()
  for (const row of rows) {
    if (liveGameIds.has(row.gameId)) continue
    const category = categories.get(row.name) ?? {
      correct: 0,
      everyone: { correct: 0, incorrect: 0 },
      incorrect: 0,
      name: row.name,
    }
    categories.set(row.name, category)
    const tallies = [category.everyone]
    if (row.playerId === playerId) tallies.push(category)
    for (const tally of tallies) {
      tally.correct += row.correct
      tally.incorrect += row.incorrect
    }
  }
  return [...categories.values()]
    .filter(({ correct, incorrect }) => correct + incorrect > 0)
    .sort(
      (a, b) =>
        b.correct - a.correct ||
        a.incorrect - b.incorrect ||
        a.name.localeCompare(b.name),
    )
}

/*
 * Categories of which one player got every clue right in one game. Clues that
 * were never revealed on the show don't count.
 */
function getSweeps(playerId: string) {
  return database
    .query(
      `SELECT coalesce(max(categories.name), '') AS category,
        games.id AS gameId, startedAt
       FROM responses
       JOIN games ON games.id = gameId
       LEFT JOIN categories ON categories.episodeId = responses.episodeId
         AND categories.round = responses.round
         AND categories.column = responses.column - 1
       WHERE playerId = ? AND isCorrect AND kind <> 'final'
       GROUP BY games.id, responses.round, responses.column
       HAVING count(DISTINCT responses.row) >= coalesce(
         nullif((SELECT count(*) FROM clues
           WHERE clues.episodeId = responses.episodeId
             AND clues.round = responses.round
             AND clues.column = responses.column), 0),
         ${CLUES_PER_CATEGORY})
       ORDER BY startedAt DESC, responses.round, responses.column`,
    )
    .all(playerId) as PlayerRecord['sweeps']
}
