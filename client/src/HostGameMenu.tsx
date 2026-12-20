import { useAtomValue } from 'jotai'
import { Link } from 'react-router-dom'
import { closeGame } from './closeGame'
import { gameAtom } from './gameAtom'
import { keepFocus } from './HostActionButton'

/* For after the game, or when this one isn't working out */
export function HostGameMenu({ isGameOver }: { isGameOver: boolean }) {
  const game = useAtomValue(gameAtom)
  const buttons = (
    <div className="button-row">
      <Link
        className={`button ${isGameOver ? 'primary' : ''}`}
        to={`/new-game?gameId=${game.id}`}
      >
        New game, same players
      </Link>
      <button
        onClick={() => closeGame(game)}
        onMouseDown={keepFocus}
        type="button"
      >
        End game
      </button>
    </div>
  )
  if (isGameOver) return buttons
  return (
    <details>
      <summary className="muted">Manage game</summary>
      {buttons}
    </details>
  )
}
