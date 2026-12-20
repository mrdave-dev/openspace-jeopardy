import { useAtomValue } from 'jotai'
import { gameAtom } from './gameAtom'
import { useSpectators } from './useSpectators'

export function Spectators() {
  const game = useAtomValue(gameAtom)
  const spectators = useSpectators(game.id)
  if (spectators.length === 0) return null

  return (
    <div>
      <h3 className="section-title">Spectators</h3>
      <p className="muted" style={{ padding: '0 12px' }}>
        {spectators.map(({ username }) => username).join(', ')}
      </p>
    </div>
  )
}
