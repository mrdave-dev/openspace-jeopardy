import { useAtomValue } from 'jotai'
import { useParams } from 'react-router-dom'
import { gameStateAtom } from './gameStateAtom'
import { isGameState } from './isGameState'

export function useGameState() {
  const { gameState } = useParams()
  const currentGameState = useAtomValue(gameStateAtom)

  return {
    // The host page has no game state in its url
    gameState: isGameState(gameState) ? gameState : currentGameState,
  } as const
}
