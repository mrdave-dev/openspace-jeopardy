import type { GameState } from '../client/src/GameState'

/*
 * What anyone in the lobby can see of a game. Not its episode: contestants
 * could look up the answers.
 */
export type GameSummary = {
  contestantsCount: number
  hostName: string
  hostUserId: string
  id: string
  name: string
  state: GameState
}
