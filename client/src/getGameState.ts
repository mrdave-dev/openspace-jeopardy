import { matchPath } from 'react-router-dom'
import { isGameState } from './isGameState'
import { getGamePath } from './getGamePath'
import type { GameState } from './GameState'
import { gameStateAtom } from './gameStateAtom'
import { jotaiStore } from './jotaiStore'

export function getGameState() {
  const match = matchPath(
    getGamePath(':gameId', ':gameState' as GameState),
    window.location.pathname,
  )
  return isGameState(match?.params.gameState)
    ? match.params.gameState
    : jotaiStore.get(gameStateAtom)
}
