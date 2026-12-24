import { database } from './database'

function createCluesTable() {
  database.run(
    `CREATE TABLE IF NOT EXISTS clues (
        column INTEGER,
      	correctResponse TEXT,
        episodeId TEXT,
        id TEXT PRIMARY KEY,
      	isDailyDouble BOOL,
        mediaUrls TEXT,
        round INTEGER,
      	row INTEGER,
      	text TEXT,
        value INTEGER,
        FOREIGN KEY (episodeId) REFERENCES episodes(id)
      )`,
  )
}

function createCluesIndex() {
  database.run(
    'CREATE INDEX IF NOT EXISTS idx_clues_episodeId ON clues(episodeId)',
  )
}

function createCategoriesTable() {
  database.run(
    `CREATE TABLE IF NOT EXISTS categories (
        column INTEGER,
        comments TEXT,
        episodeId TEXT,
        id TEXT PRIMARY KEY,
        name TEXT,
        round INTEGER,
        FOREIGN KEY (episodeId) REFERENCES episodes(id)
      )`,
  )
}

function createCategoriesIndex() {
  database.run(
    'CREATE INDEX IF NOT EXISTS idx_categories_episodeId ON categories(episodeId)',
  )
}

function createEpisodesTable() {
  database.run(
    `CREATE TABLE IF NOT EXISTS episodes (
        airDate TEXT,
        anchorText TEXT,
        contestants TEXT,
        description TEXT,
        id TEXT PRIMARY KEY,
        number INTEGER,
        seasonId TEXT,
        tapedDate TEXT,
        FOREIGN KEY (seasonId) REFERENCES seasons(id)
      )`,
  )
}

function createEpisodesIndex() {
  database.run(
    'CREATE INDEX IF NOT EXISTS idx_episodes_seasonId ON episodes(seasonId)',
  )
}

function createSeasonsTable() {
  database.run(
    `CREATE TABLE IF NOT EXISTS seasons (
        airDate TEXT,
        gamesCount TEXT,
        id TEXT PRIMARY KEY,
        title TEXT
      )`,
  )
}

/*
 * Who played here, and what they got right and wrong. Unlike the rest, this
 * can't be downloaded again
 */
function createRecordTables() {
  database.run(
    `CREATE TABLE IF NOT EXISTS players (
        createdAt INTEGER,
        id TEXT PRIMARY KEY,
        name TEXT,
        nameKey TEXT UNIQUE
      )`,
  )
  database.run(
    `CREATE TABLE IF NOT EXISTS games (
        episodeId TEXT,
        finishedAt INTEGER,
        id TEXT PRIMARY KEY,
        name TEXT,
        startedAt INTEGER,
        FOREIGN KEY (episodeId) REFERENCES episodes(id)
      )`,
  )
  database.run(
    `CREATE TABLE IF NOT EXISTS gamePlayers (
        gameId TEXT,
        isWinner BOOL,
        playerId TEXT,
        score INTEGER,
        PRIMARY KEY (gameId, playerId),
        FOREIGN KEY (gameId) REFERENCES games(id),
        FOREIGN KEY (playerId) REFERENCES players(id)
      )`,
  )
  // The ids of clues and categories are random, and change if an episode is
  // parsed again. Its place on the board stays the same. As in clues, columns
  // and rows count from 1
  database.run(
    `CREATE TABLE IF NOT EXISTS responses (
        answeredAt INTEGER,
        categoryId TEXT,
        clueId TEXT,
        column INTEGER,
        episodeId TEXT,
        gameId TEXT,
        isCorrect BOOL,
        kind TEXT,
        playerId TEXT,
        position INTEGER,
        reactionMs INTEGER,
        round INTEGER,
        row INTEGER,
        value INTEGER,
        PRIMARY KEY (gameId, position),
        FOREIGN KEY (gameId) REFERENCES games(id),
        FOREIGN KEY (playerId) REFERENCES players(id)
      )`,
  )
  database.run(
    'CREATE INDEX IF NOT EXISTS idx_responses_playerId ON responses(playerId)',
  )
  database.run(
    `CREATE INDEX IF NOT EXISTS idx_responses_clue
     ON responses(episodeId, round, column, row)`,
  )
}

export function initDatabase() {
  database.exec('PRAGMA journal_mode = WAL;')
  createSeasonsTable()
  createEpisodesTable()
  createEpisodesIndex()
  createCategoriesTable()
  createCategoriesIndex()
  createCluesTable()
  createCluesIndex()
  createRecordTables()
}
