import { useAtomValue } from 'jotai'
import { CSSProperties, useCallback, useEffect, useState } from 'react'
import { LIGHT_GREEN } from './colors'
import { gameAtom } from './gameAtom'
import { socket } from './socket'
import { clearTimer } from './timerActions'
import { useContestantControlsSignal } from './useContestantControlsSignal'
import { useContestant } from './useContestant'

const buzzerContainerStyle: CSSProperties = {
  borderTop: '1px solid white',
  display: 'grid',
  padding: 16,
  placeItems: 'center',
  position: 'relative',
}

export function ContestantBuzzer() {
  const contestant = useContestant()
  const { color } = useContestantControlsSignal()
  const game = useAtomValue(gameAtom)
  const [disabled, setDisabled] = useState(false)

  const buzzer = useCallback(() => {
    if (color === 'white') return // already their turn
    if (color !== LIGHT_GREEN) {
      // Penalize with 500ms lockout
      setDisabled(true)
      setTimeout(() => setDisabled(false), 500)
      return
    }
    if (!contestant) return
    const contestantId = contestant.contestant.id
    clearTimer()
    socket.emit('contestantBuzzer', { contestantId, gameId: game.id })
  }, [color, contestant, game])

  const onPointerDown = () => {
    buzzer()
  }

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key !== ' ' || event.ctrlKey || event.metaKey) return
      event.preventDefault()
      if (!event.repeat) buzzer()
    },
    [buzzer],
  )

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  const label = disabled
    ? 'Too early!'
    : color === 'white'
      ? 'Your turn'
      : color === LIGHT_GREEN
        ? 'Buzz!'
        : 'Wait…'

  const buttonStyle: CSSProperties = {
    backgroundColor: disabled ? 'red' : color,
    borderRadius: 16,
    color: disabled ? 'white' : 'black',
    cursor: 'pointer',
    fontSize: 24,
    fontWeight: 'bold',
    height: 80,
    // Don't zoom in on a double tap
    touchAction: 'manipulation',
    width: '100%',
  }

  return (
    <div style={buzzerContainerStyle}>
      <button
        className="buzzer"
        disabled={disabled}
        onPointerDown={onPointerDown}
        style={buttonStyle}
        title="<spacebar>"
        type="button"
      >
        {label}
      </button>
    </div>
  )
}
