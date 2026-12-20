export enum GameState {
  Lobby = 'lobby',
  Video = 'video',
  Jeopardy = 'jeopardy',
  DoubleJeopardy = 'doubleJeopardy',
  TripleJeopardy = 'tripleJeopardy',
  FinalJeopardy = 'finalJeopardy',
}

export const GAME_STATE_PATHS = {
  [GameState.Lobby]: 'lobby',
  [GameState.Video]: 'video',
  [GameState.Jeopardy]: 'jeopardy',
  [GameState.DoubleJeopardy]: 'doubleJeopardy',
  [GameState.TripleJeopardy]: 'tripleJeopardy',
  [GameState.FinalJeopardy]: 'finalJeopardy',
}

export const GAME_STATE_NAMES = {
  [GameState.Lobby]: 'Lobby',
  [GameState.Video]: 'Intro video',
  [GameState.Jeopardy]: 'Jeopardy',
  [GameState.DoubleJeopardy]: 'Double Jeopardy',
  [GameState.TripleJeopardy]: 'Triple Jeopardy',
  [GameState.FinalJeopardy]: 'Final Jeopardy',
}
