/* What a player did in all of their games */
export type PlayerSummary = {
  // Highest final score of a finished game
  bestScore: number | null
  correct: number
  games: number
  id: string
  incorrect: number
  name: string
  winnings: number
  wins: number
}

export type Tally = { correct: number; incorrect: number }

export type CategoryRecord = Tally & {
  // By everyone who has played it here
  everyone: Tally
  name: string
}

export type ClueRecord = {
  category: string
  correctResponse: string
  everyone: Tally
  isCorrect: boolean
  kind: ResponseKind
  round: number
  text: string
  value: number
}

export type GameRecord = {
  airDate: string | null
  // Empty while the game is going on, or it would tell what the clues are
  clues: ClueRecord[]
  id: string
  isFinished: boolean
  isLive: boolean
  isWinner: boolean
  name: string
  score: number
  startedAt: number
}

export type PlayerRecord = PlayerSummary & {
  averageReactionMs: number | null
  categories: CategoryRecord[]
  dailyDoubles: Tally
  finalJeopardy: Tally
  gamesPlayed: GameRecord[]
  sweeps: { category: string; gameId: string; startedAt: number }[]
}

export type ResponseKind = 'clue' | 'dailyDouble' | 'final'
