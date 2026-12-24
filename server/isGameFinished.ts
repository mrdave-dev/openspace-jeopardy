import { GameState } from '../client/src/GameState'
import { getNextGameState } from '../client/src/getNextGameState'
import { isBoardGameState } from '../client/src/getRoundForGameState'
import type { Contestant } from './Contestant'
import type { ServerGame } from './ServerGame'

/* Whether everything has been played and scored */
export function isGameFinished(
  game: ServerGame,
  contestants: Pick<Contestant, 'wager'>[],
) {
  if (game.state === GameState.FinalJeopardy) {
    const { answer, step } = game.finalJeopardy
    // Scoring someone resets their wager
    return (
      step === 'logo' && answer !== '' && contestants.every((c) => c.wager < 0)
    )
  }
  return (
    isBoardGameState(game.state) &&
    getNextGameState(game.state, game) === game.state &&
    game.tiles.flat().every(({ step }) => step === 'blank')
  )
}
