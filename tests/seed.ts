import { database } from '../data/database'
import { initDatabase } from '../data/initDatabase'
import { insertCategories } from '../data/insertCategories'
import { insertClues } from '../data/insertClues'

/*
 * Fill the database at DATABASE_PATH with one made up episode (id 1), so that
 * nothing is downloaded from j-archive. Daily Double: first column, second row.
 * The last clue of each round was never revealed
 */
if (!process.env.DATABASE_PATH) throw new Error('Set DATABASE_PATH')

initDatabase()
database.run("INSERT INTO seasons (id, title) VALUES ('1', 'Season 1')")
database.run("INSERT INTO seasons (id, title) VALUES ('pcj', 'Primetime')")
database.run("INSERT INTO episodes (id, seasonId) VALUES ('1', '1')")
// Without clues, and not in a numbered season, so it's not picked at random
// for a new game and then downloaded
for (let id = 100; id < 130; id++) {
  database.run(
    `INSERT INTO episodes (id, seasonId, airDate, contestants, number)
     VALUES (?, 'pcj', ?, 'Ann Famous vs. Bob Star', ?)`,
    [String(id), `2024-01-${id - 99}`.replace(/-(\d)$/, '-0$1'), id],
  )
}

const episodeId = '1'
for (const round of [1, 2, 4]) {
  const columns = round === 4 ? 1 : 6
  const rows = round === 4 ? 1 : 5
  for (let column = 1; column <= columns; column++) {
    insertCategories([
      {
        column: column - 1,
        comments: '',
        episodeId,
        id: `${round}-${column}`,
        name: `Category ${round}-${column}`,
        round,
      },
    ])
    for (let row = 1; row <= rows; row++) {
      if (column === 6 && row === 5) continue
      insertClues([
        {
          column,
          correctResponse: `Response ${round}-${column}-${row}`,
          episodeId,
          id: `${round}-${column}-${row}`,
          isDailyDouble: round < 4 && column === 1 && row === 2,
          mediaUrls: '[]',
          round,
          row,
          text: `Clue ${round}-${column}-${row}`,
          value: round === 4 ? 0 : row * 200 * round,
        },
      ])
    }
  }
}
