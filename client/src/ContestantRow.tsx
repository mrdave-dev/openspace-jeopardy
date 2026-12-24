import { useEffect, useRef, useState } from 'react'
import { UserState } from './UserState'
import { Contestant } from '../../server/Contestant'
import { useAtom, useAtomValue } from 'jotai'
import { activeContestantAtom } from './activeContestantAtom'
import { useIsHost } from './useIsHost'
import { socket } from './socket'
import { Timer } from './Timer'
import { timerAtom } from './timerAtom'
import { isElementVisible } from './isElementVisible'
import { finalJeopardyAtom } from './finalJeopardyAtom'
import { formatScore } from './formatScore'
import { keepFocus } from './HostActionButton'
import { HostScoreForm } from './HostScoreForm'

type ContestantRowProps = {
  contestant: {
    contestant: Contestant
    user: UserState
  }
}

export function ContestantRow(props: ContestantRowProps) {
  const contestant = props.contestant.contestant
  const user = props.contestant.user
  const [activeContestantId, setActiveContestantId] =
    useAtom(activeContestantAtom)
  const isActive = activeContestantId === contestant.id
  const isHost = useIsHost()
  const timerValue = useAtomValue(timerAtom)
  const finalJeopardyState = useAtomValue(finalJeopardyAtom)

  const [isEditingScore, setIsEditingScore] = useState(false)

  const rowRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (isActive && rowRef.current) {
      const parent = document.querySelector('#Side #ScrollSection')
      if (!parent || !(parent instanceof HTMLElement)) return
      const isVisible = isElementVisible(rowRef.current, parent)
      if (isVisible) return
      rowRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      })
    }
  }, [isActive])

  const toggleActive = () => {
    const nextActiveContestantId = isActive ? null : contestant.id
    setActiveContestantId(nextActiveContestantId)
    socket.emit('setActiveContestant', {
      contestantId: nextActiveContestantId,
      gameId: contestant.gameId,
    })
  }

  // Only the host knows who sent a Final Jeopardy wager or response
  const submitted = !isHost
    ? null
    : finalJeopardyState.step === 'category'
      ? contestant.wager >= 0 && 'wagered'
      : contestant.question && 'response in'

  const name = (
    <>
      <span>{user.username}</span>
      {!user.isConnected && <span className="contestant-tag">offline</span>}
      {submitted && (
        <span className="contestant-tag submitted">{submitted}</span>
      )}
    </>
  )

  return (
    <div
      className={`contestant ${isActive ? 'active' : ''} ${user.isConnected ? '' : 'offline'}`}
      ref={rowRef}
    >
      <div className="contestant-row">
        {isHost ? (
          <button
            aria-pressed={isActive}
            className="contestant-name"
            onClick={toggleActive}
            onMouseDown={keepFocus}
            title={`Make ${user.username} the active contestant`}
            type="button"
          >
            {name}
          </button>
        ) : (
          <div className="contestant-name" title={user.username}>
            {name}
          </div>
        )}
        {isHost ? (
          <button
            className="contestant-score"
            onClick={() => setIsEditingScore((isEditing) => !isEditing)}
            title="Edit score"
            type="button"
          >
            {formatScore(contestant.score)}
            <span aria-hidden className="edit-icon">
              ✎
            </span>
          </button>
        ) : (
          <div className="contestant-score">
            {formatScore(contestant.score)}
          </div>
        )}
      </div>
      {isEditingScore && (
        <HostScoreForm
          contestant={contestant}
          name={user.username}
          onClose={() => setIsEditingScore(false)}
        />
      )}
      {isActive && timerValue > 0 && <Timer isActive={isActive} />}
    </div>
  )
}
