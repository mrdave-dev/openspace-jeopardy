import { ConnectionStatus } from './ConnectionStatus'
import { useAtomValue } from 'jotai'
import logo from './assets/jeopardy-logo.png'
import { socketAtom } from './socketAtom'
import { ConnectedUsers } from './ConnectedUsers'
import { Link } from 'react-router-dom'
import { noticeAtom } from './noticeAtom'
import { LiveGames } from './LiveGames'

export function Lobby() {
  const { isSessionEstablished } = useAtomValue(socketAtom)

  const notice = useAtomValue(noticeAtom)

  return (
    <main className="page">
      <img alt="Jeopardy!" className="page-logo" src={logo} />
      <h1>Lobby</h1>
      {notice && <p role="status">{notice}</p>}
      {isSessionEstablished && (
        <div className="page-columns">
          <div className="card">
            <LiveGames />
            <Link className="button primary" to="/new-game">
              Host a new game
            </Link>
            <Link className="button" to="/players">
              Player records
            </Link>
          </div>
          <ConnectedUsers />
        </div>
      )}
      <p className="muted">
        <ConnectionStatus />
      </p>
    </main>
  )
}
