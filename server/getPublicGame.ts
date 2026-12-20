import type { Contestant } from './Contestant'
import type { ServerGame } from './ServerGame'

/*
 * A game without what would help a contestant: the episode, as j-archive has
 * all of its responses, and the text of a Daily Double before the wager.
 */
export function getPublicGame(game: ServerGame): ServerGame {
  return {
    ...game,
    episodeId: '',
    tiles: game.tiles.map((column) =>
      column.map((tile) =>
        tile.step === 'dailyDouble' ? { ...tile, answer: '' } : tile,
      ),
    ),
  }
}

/* Wagers and responses are between a contestant and the host */
export function getPublicContestant(contestant: Contestant): Contestant {
  return { ...contestant, question: '', wager: -1 }
}
