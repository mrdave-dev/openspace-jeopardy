import type { ClientGame } from './ClientGame'
import type { GameState } from './GameState'
import { getRoundForGameState } from './getRoundForGameState'
import { getTileValue } from './getTileValue'

/*
 * As on the show: a Daily Double can be played for up to the highest value on
 * the board, also by someone with less (or a negative score).
 */
export function getMaxWager({
  game,
  gameState,
  score,
}: {
  game: Pick<ClientGame, 'rounds'>
  gameState: GameState
  score: number
}) {
  const round = getRoundForGameState(gameState)
  return Math.max(score, round ? getTileValue(game, round, 4) : 0)
}
