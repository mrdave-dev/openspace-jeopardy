import { categoryZoomAtom } from './categoryZoomAtom'
import { gameAtom } from './gameAtom'
import type { GameState } from './GameState'
import { gameStateAtom } from './gameStateAtom'
import { getGamePath, isHostPath } from './getGamePath'
import { jotaiStore } from './jotaiStore'
import { navigate } from './navigate'
import { resetTiles } from './resetTiles'
import { socket } from './socket'
import { clearTimer } from './timerActions'

/* Move this window to a game state that the server is already in */
export function enterGameState(gameId: string, gameState: GameState) {
  resetTiles()
  clearTimer()
  jotaiStore.set(categoryZoomAtom, -1)
  jotaiStore.set(gameStateAtom, gameState)
  // The host page stays open through the whole game
  if (isHostPath(window.location.pathname)) return
  navigate.to(getGamePath(gameId, gameState))
}

/* Move the whole game to a game state. Only for the host */
export function changeGameState(gameState: GameState) {
  const gameId = jotaiStore.get(gameAtom).id
  socket.emit('setGameState', { gameId, gameState }, () => {
    enterGameState(gameId, gameState)
  })
}
