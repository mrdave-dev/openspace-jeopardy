import { useState } from 'react'
import { useAtomValue } from 'jotai'
import logo from './assets/jeopardy-logo.png'
import { socketAtom } from './socketAtom'
import type { UserRole } from './UserRole'
import { joinGameAsRole } from './joinGameAsRole'
import { gameAtom } from './gameAtom'
import { useHost } from './useHost'

export function JoinGame() {
  const [isJoining, setIsJoining] = useState(false)
  const game = useAtomValue(gameAtom)
  const host = useHost()
  const { userId } = useAtomValue(socketAtom)

  const onClickJoinAs = (role: UserRole) => () => {
    setIsJoining(true)
    if (userId) joinGameAsRole({ gameId: game.id, role, userId })
  }

  return (
    <main className="page">
      <img alt="Jeopardy!" className="page-logo" src={logo} />
      <div className="card narrow">
        <div>
          <h2>{game.name}</h2>
          {host && <p className="muted">Hosted by {host.username}</p>}
        </div>
        <button
          className="primary"
          disabled={isJoining}
          onClick={onClickJoinAs('contestant')}
        >
          {isJoining ? 'Joining…' : 'Join as Contestant'}
        </button>
        <button disabled={isJoining} onClick={onClickJoinAs('spectator')}>
          Just watch
        </button>
      </div>
    </main>
  )
}
