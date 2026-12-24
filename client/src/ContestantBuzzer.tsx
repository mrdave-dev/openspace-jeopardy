import { useAtomValue } from 'jotai'
import {
  type CSSProperties,
  type PointerEventHandler,
  useCallback,
  useEffect,
  useLayoutEffect,
  useState,
} from 'react'
import { getPressReactionMs, startBuzzerClock } from './buzzerClock'
import { gameAtom } from './gameAtom'
import { getBuzzerLabel } from './getBuzzerLabel'
import { socket } from './socket'
import { useActiveContestant } from './useActiveContestant'
import { useContestantControlsSignal } from './useContestantControlsSignal'
import { useContestant } from './useContestant'
import { useIsAnyClueVisible } from './useIsAnyClueVisible'
import { useIsDailyDouble } from './useIsDailyDouble'

const buzzerContainerStyle: CSSProperties = {
  borderTop: '1px solid var(--line)',
  display: 'grid',
  padding: 16,
  placeItems: 'center',
  position: 'relative',
}

export function ContestantBuzzer() {
  const contestant = useContestant()
  const activeContestant = useActiveContestant()
  const isAnyClueVisible = useIsAnyClueVisible()
  const isDailyDouble = useIsDailyDouble()
  const signal = useContestantControlsSignal()
  const game = useAtomValue(gameAtom)
  const [disabled, setDisabled] = useState(false)
  // Until the server has decided who was first
  const [isSent, setIsSent] = useState(false)
  // Whether they buzzed in on this clue, for when someone else was first
  const [isBeaten, setIsBeaten] = useState(false)

  useLayoutEffect(() => {
    if (signal !== 'open') return
    setIsBeaten(false)
    const stopClock = startBuzzerClock()
    return () => {
      stopClock()
      setIsSent(false)
    }
  }, [signal])

  const buzzer = useCallback(
    (pressedAt: number) => {
      // Someone's turn already, already sent, or still locked out
      if (signal === 'active' || signal === 'taken') return
      if (isSent || disabled) return
      const reactionMs = getPressReactionMs(pressedAt)
      if (reactionMs === null) {
        // Penalize with 500ms lockout
        setDisabled(true)
        setTimeout(() => setDisabled(false), 500)
        return
      }
      if (!contestant) return
      setIsSent(true)
      setIsBeaten(true)
      socket.emit('contestantBuzzer', {
        contestantId: contestant.contestant.id,
        gameId: game.id,
        reactionMs,
      })
    },
    [signal, isSent, disabled, contestant, game],
  )

  const onPointerDown: PointerEventHandler = (event) => {
    buzzer(event.nativeEvent.timeStamp)
  }

  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      if (event.key !== ' ' || event.ctrlKey || event.metaKey) return
      event.preventDefault()
      if (!event.repeat) buzzer(event.timeStamp)
    },
    [buzzer],
  )

  useEffect(() => {
    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [handleKeyDown])

  useEffect(() => {
    if (!isAnyClueVisible) setIsBeaten(false)
  }, [isAnyClueVisible])

  // Being too early doesn't matter anymore when it's someone's turn
  const isLocked = disabled && (signal === 'open' || signal === 'waiting')
  const label = getBuzzerLabel({
    activeName: activeContestant?.user.username ?? 'Someone else',
    activity: isDailyDouble
      ? 'wagering'
      : isAnyClueVisible
        ? 'answering'
        : 'choosing',
    isBeaten,
    isLocked,
    isSent,
    signal,
  })

  return (
    <div style={buzzerContainerStyle}>
      <button
        className={`buzzer ${isLocked ? 'locked' : signal}`}
        disabled={isLocked}
        onPointerDown={onPointerDown}
        title="<spacebar>"
        type="button"
      >
        {label}
      </button>
    </div>
  )
}
