import { useAtomValue } from 'jotai'
import { Contestants } from './Contestants'
import { gameAtom } from './gameAtom'
import { useHost } from './useHost'
import { Spectators } from './Spectators'
import { CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { ContestantControls } from './ContestantControls'
import { useIsHost } from './useIsHost'
import { HostControls } from './HostControls'
import { useGameState } from './useGameState'
import { GameState } from './GameState'
import { isBoardGameState } from './getRoundForGameState'
import { Timer } from './Timer'
import { activeContestantAtom } from './activeContestantAtom'
import { ellipsify } from './styles'
import { ReconnectingBanner } from './ReconnectingBanner'
import { useIsContestant } from './useIsContestant'

const sideStyle: CSSProperties = {
  display: 'grid',
  gridTemplateRows: 'auto 1fr auto',
  overflow: 'hidden',
}

const headerStyle: CSSProperties = {
  overflow: 'hidden',
}

const scrollStyle: CSSProperties = {
  alignContent: 'start',
  display: 'grid',
  gap: 10,
  overflowY: 'auto',
}

const titleStyle: CSSProperties = {
  alignItems: 'baseline',
  display: 'grid',
  gridTemplateColumns: '1fr auto',
  paddingRight: 12,
}

const gameNameStyle: CSSProperties = {
  ...ellipsify,
  padding: '10px 12px 0',
}

const hostStyle: CSSProperties = {
  borderBottom: '1px solid var(--line)',
  padding: '0 6px 6px',
}

const hostNameStyle: CSSProperties = {
  ...ellipsify,
  padding: '0 6px 4px',
}

export function Side() {
  const game = useAtomValue(gameAtom)
  const host = useHost()
  const isContestant = useIsContestant()
  const isHost = useIsHost()
  const { gameState } = useGameState()
  const activeContestantId = useAtomValue(activeContestantAtom)

  const isContestantControlsVisible =
    isContestant &&
    (isBoardGameState(gameState) || gameState === GameState.FinalJeopardy)

  return (
    <div id="Side" style={sideStyle}>
      <header style={headerStyle}>
        <div style={titleStyle}>
          <h2 style={gameNameStyle} title={game.name}>
            {game.name}
          </h2>
          <Link className="muted" to="/lobby">
            Lobby
          </Link>
        </div>
        <ReconnectingBanner />
        <div style={hostStyle}>
          <p className="muted" style={hostNameStyle}>
            Hosted by {host?.username}
          </p>
          <Timer isActive={!activeContestantId} />
        </div>
      </header>
      <section id="ScrollSection" style={scrollStyle}>
        <Contestants />
        <Spectators />
      </section>
      {isHost && <HostControls />}
      {isContestantControlsVisible && <ContestantControls />}
    </div>
  )
}
