import { FinalJeopardy } from './FinalJeopardy'
import { Jeopardy } from './Jeopardy'
import { useGameState } from './useGameState'
import { useHostKeyBindings } from './useHostKeyBindings'
import { useJoinGame } from './useJoinGame'
import { useUserRole } from './useUserRole'
import { Video } from './Video'
import { GameLobby } from './GameLobby'

export function Game() {
  useHostKeyBindings()
  useJoinGame(useUserRole())
  const { gameState } = useGameState()

  return {
    lobby: <GameLobby />,
    video: <Video />,
    jeopardy: <Jeopardy round={1} />,
    doubleJeopardy: <Jeopardy round={2} />,
    tripleJeopardy: <Jeopardy round={3} />,
    finalJeopardy: <FinalJeopardy />,
  }[gameState]
}
