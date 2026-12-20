import intro from './assets/intro.mp4'
import { useAtomValue } from 'jotai'
import { GameState } from './GameState'
import { gameAtom } from './gameAtom'
import { changeGameState } from './gameStateActions'
import { getNextGameState } from './getNextGameState'
import { HostControls } from './HostControls'
import { useIsHost } from './useIsHost'

const fullscreenStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateRows: 'minmax(0, 1fr) auto',
  height: '100%',
  inset: 0,
  position: 'absolute',
  width: '100%',
}

const videoStyle: React.CSSProperties = {
  height: '100%',
  width: '100%',
}

export function Video() {
  const game = useAtomValue(gameAtom)
  const isHost = useIsHost()

  // Only the host's video moves the game on, not whoever's is done first
  const onEnded = () => {
    if (isHost) changeGameState(getNextGameState(GameState.Video, game))
  }

  return (
    <div style={fullscreenStyle}>
      <video autoPlay controls onEnded={onEnded} style={videoStyle}>
        <source src={intro} type="video/mp4" />
      </video>
      {isHost && <HostControls />}
    </div>
  )
}
