import { GameState } from './GameState'

export function getGamePath(
  gameId: string,
  gameState: GameState = GameState.Lobby,
) {
  return `/games/${gameId}/${gameState}`
}

export function getHostPath(gameId: string) {
  return `/games/${gameId}/host`
}

export function isHostPath(path: string) {
  return /^\/games\/[^/]+\/host\/?$/.test(path)
}
