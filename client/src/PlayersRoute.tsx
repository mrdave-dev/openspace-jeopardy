import { useAtomValue } from 'jotai'
import { Link } from 'react-router-dom'
import type { PlayerSummary } from '../../types/PlayerRecord'
import { formatScore } from './formatScore'
import { formatAccuracy } from './formatTally'
import { socketAtom } from './socketAtom'
import { useFetched } from './useFetched'

/* Everyone who has played here */
export function PlayersRoute() {
  const { userId } = useAtomValue(socketAtom)
  const { data: players, error } = useFetched<PlayerSummary[]>('/api/players')

  return (
    <main className="page top">
      <div className="card records">
        <header>
          <h1>Player records</h1>
          <Link className="button" to="/lobby">
            Lobby
          </Link>
        </header>
        {error && <p role="alert">Could not load the records</p>}
        {players?.length === 0 && (
          <p className="muted">
            Nobody has a record yet. It starts with the first response in a
            game.
          </p>
        )}
        {players && players.length > 0 && (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Player</th>
                  <th scope="col">Wins</th>
                  <th scope="col">Games</th>
                  <th scope="col">Right</th>
                  <th scope="col">Wrong</th>
                  <th scope="col">Accuracy</th>
                  <th scope="col">Winnings</th>
                </tr>
              </thead>
              <tbody>
                {players.map((player) => (
                  <tr key={player.id}>
                    <td>
                      <Link to={`/players/${player.id}`}>{player.name}</Link>
                      {player.id === userId && ' (you)'}
                    </td>
                    <td>{player.wins}</td>
                    <td>{player.games}</td>
                    <td>{player.correct}</td>
                    <td>{player.incorrect}</td>
                    <td>{formatAccuracy(player)}</td>
                    <td>{formatScore(player.winnings)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="muted">
          Wins and winnings count finished games. Playing alone isn’t a win.
        </p>
      </div>
    </main>
  )
}
