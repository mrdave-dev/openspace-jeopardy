import { Link, useRouteError } from 'react-router-dom'

export function GameRouteError() {
  const error = useRouteError() as Error & { status: number }
  const isNotFound = error.status === 404
  if (!isNotFound) console.error(error)

  return (
    <main className="page">
      <div className="card narrow">
        <h2>{isNotFound ? 'This game has ended' : 'Something went wrong'}</h2>
        <p className="muted">
          {isNotFound
            ? 'Or the link isn’t right.'
            : 'Reload the page to try again.'}
        </p>
        <Link className="button primary" to="/lobby">
          Go to the lobby
        </Link>
      </div>
    </main>
  )
}
