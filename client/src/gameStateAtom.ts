import { atom } from 'jotai'
import { GameState } from './GameState'

/*
 * The state of the game on the server. The game's own pages also have it in
 * their url, the host page (/games/:gameId/host) doesn't.
 */
export const gameStateAtom = atom<GameState>(GameState.Lobby)
