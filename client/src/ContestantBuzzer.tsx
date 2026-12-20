import { useAtomValue } from 'jotai'
import { CSSProperties, useCallback, useEffect, useState } from 'react'
import { gameAtom } from './gameAtom'
import { socket } from './socket'
import { clearTimer } from './timerActions'
import { useContestantControlsSignal } from './useContestantControlsSignal'
import { useContestant } from './useContestant'

const buzzerContainerStyle: CSSProperties = {
  borderTop: '1px solid var(--line)',
  display: 'grid',
  padding: 16,
  placeItems: 'center',
  position: 'relative',
}

export function ContestantBuzzer() {
  const contestant = useContestant()
  const signal = useContestantControlsSignal()
  const game = useAtomValue(gameAtom)
  const [disabled, setDisabled] = useState(false)

  const buzzer = useCallback(() => {
    if (signal === 'active') return // already their turn
    if (signal !== 'open') {
      // Penalize with 500ms lockout
      setDisabled(true)
      setTimeout(() => setDisabled(false), 500)
      return
    }
    if (!contestant) return
    const contestantId = contestant.contestant.id
    clearTimer()
    socket.emit('contestantBuzzer', { contestantId, gameId: game.id })
  }, [signal, contestant, game])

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
    : signal === 'active'
      ? 'Your turn'
      : signal === 'open'
        ? 'Buzz!'
        : 'Wait…'

  return (
    <div style={buzzerContainerStyle}>
      <button
        className={`buzzer ${disabled ? 'locked' : signal}`}
        disabled={disabled}
        onPointerDown={onPointerDown}
        title="<spacebar>"
        type="button"
      >
        {label}
      </button>
    </div>
  )
}
