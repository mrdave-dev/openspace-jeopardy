import { useAtomValue } from 'jotai'
import { closeGame } from './closeGame'
import { GAME_STATE_NAMES, GameState } from './GameState'
import { gamesAtom } from './gamesAtom'
import { Link } from 'react-router-dom'
import { getGamePath } from './getGamePath'
import { socketAtom } from './socketAtom'

export function LiveGames() {
  const games = useAtomValue(gamesAtom)
  const { userId } = useAtomValue(socketAtom)

  return (
    <>
      <h3>Live games</h3>
      {games.length === 0 ? (
        <p className="muted">No games right now. Host one to get started.</p>
      ) : (
        <ul className="list">
          {games.map((game) => {
            const isHost = game.hostUserId === userId
            return (
              <li key={game.id}>
                <div>
                  <p>{game.name}</p>
                  <p className="muted">
                    {isHost ? 'You’re the host' : `Hosted by ${game.hostName}`}
                    {' · '}
                    {game.contestantsCount}{' '}
                    {game.contestantsCount === 1 ? 'contestant' : 'contestants'}
                    {' · '}
                    {game.state === GameState.Lobby
                      ? 'Not started'
                      : GAME_STATE_NAMES[game.state]}
                  </p>
                </div>
                <div className="button-row">
                  {isHost && (
                    <button onClick={() => closeGame(game)} type="button">
                      End
                    </button>
                  )}
                  <Link className="button" to={getGamePath(game.id)}>
                    {isHost ? 'Open' : 'Join'}
                  </Link>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </>
  )
}
