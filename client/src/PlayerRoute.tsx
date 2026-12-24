import { Link, useParams } from 'react-router-dom'
import type { GameRecord, PlayerRecord } from '../../types/PlayerRecord'
import { formatScore } from './formatScore'
import { formatAccuracy, formatTally } from './formatTally'
import { useFetched } from './useFetched'

const KIND_NAMES = {
  clue: '',
  dailyDouble: 'Daily Double, ',
  final: 'Final Jeopardy, ',
}

const formatDate = (time: number) =>
  new Date(time).toLocaleDateString('en-US', { dateStyle: 'medium' })

/* What one player has done in all of their games */
export function PlayerRoute() {
  const { playerId } = useParams()
  const { data: player, error } = useFetched<PlayerRecord>(
    `/api/players/${encodeURIComponent(playerId ?? '')}`,
  )

  return (
    <main className="page top">
      <div className="card records">
        <header>
          <h1>{player?.name ?? 'Player record'}</h1>
          <Link className="button" to="/players">
            All players
          </Link>
        </header>
        {error === 'notFound' && (
          <p className="muted">This player has no record yet.</p>
        )}
        {error === 'failed' && <p role="alert">Could not load the record</p>}
        {player && <Record player={player} />}
      </div>
    </main>
  )
}

function Record({ player }: { player: PlayerRecord }) {
  const { averageReactionMs, bestScore, sweeps } = player
  const stats = [
    ['Wins', `${player.wins} of ${player.games}`],
    ['Winnings', formatScore(player.winnings)],
    ['Best game', bestScore === null ? '–' : formatScore(bestScore)],
    ['Accuracy', formatAccuracy(player)],
    ['Right / wrong', `${player.correct} / ${player.incorrect}`],
    [
      'Daily Doubles',
      `${player.dailyDoubles.correct} / ${player.dailyDoubles.incorrect}`,
    ],
    [
      'Final Jeopardy',
      `${player.finalJeopardy.correct} / ${player.finalJeopardy.incorrect}`,
    ],
    [
      'Average buzz',
      averageReactionMs === null
        ? '–'
        : `${(averageReactionMs / 1000).toFixed(2)} s`,
    ],
    ['Category sweeps', sweeps.length],
  ]

  return (
    <>
      <dl className="stats">
        {stats.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      {sweeps.length > 0 && (
        <section>
          <h3>Categories swept</h3>
          <p className="muted">Every clue right, in one game</p>
          <ul>
            {sweeps.map(({ category, gameId, startedAt }) => (
              <li key={`${gameId} ${category}`}>
                {category}{' '}
                <span className="muted">{formatDate(startedAt)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h3>Games</h3>
        {player.gamesPlayed.map((game) => (
          <Game game={game} key={game.id} />
        ))}
      </section>

      {player.categories.length > 0 && (
        <details>
          <summary>Results by category ({player.categories.length})</summary>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th scope="col">Category</th>
                  <th scope="col">Right</th>
                  <th scope="col">Wrong</th>
                  <th scope="col">Everyone</th>
                </tr>
              </thead>
              <tbody>
                {player.categories.map((category) => (
                  <tr key={category.name}>
                    <td>{category.name}</td>
                    <td>{category.correct}</td>
                    <td>{category.incorrect}</td>
                    <td>{formatAccuracy(category.everyone)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </>
  )
}

function Game({ game }: { game: GameRecord }) {
  const status = game.isLive
    ? 'Still playing'
    : !game.isFinished
      ? 'Not finished'
      : game.isWinner
        ? 'Won'
        : null

  return (
    <div className="record-game">
      <p>
        <b>{formatScore(game.score)}</b> in {game.name}
        {status && <span className="tag">{status}</span>}
      </p>
      <p className="muted">
        Played {formatDate(game.startedAt)}
        {game.airDate && `, aired ${game.airDate}`}
      </p>
      {game.clues.length > 0 && (
        <details>
          <summary>
            {game.clues.length} {game.clues.length === 1 ? 'clue' : 'clues'}{' '}
            answered
          </summary>
          <ul className="record-clues">
            {game.clues.map((clue, index) => (
              <li key={index}>
                <p className="muted">
                  {clue.category}, {KIND_NAMES[clue.kind]}$
                  {clue.value.toLocaleString()}
                </p>
                <p>{clue.text}</p>
                <p className={clue.isCorrect ? 'right' : 'wrong'}>
                  {clue.isCorrect ? '✓ Right' : '✗ Wrong'}
                </p>
                <p>Correct response: {clue.correctResponse}</p>
                <p className="muted">Everyone: {formatTally(clue.everyone)}</p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
