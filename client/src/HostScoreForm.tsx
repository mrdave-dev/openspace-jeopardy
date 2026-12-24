import { useAtomValue } from 'jotai'
import { type FormEventHandler, useState } from 'react'
import type { Contestant } from '../../server/Contestant'
import { formatScore } from './formatScore'
import { gameAtom } from './gameAtom'
import { gameStateAtom } from './gameStateAtom'
import { getRoundForGameState } from './getRoundForGameState'
import { getTileValue } from './getTileValue'
import { setContestant } from './setContestant'
import { socket } from './socket'
import { startStep } from './startStep'

interface HostScoreFormProps {
  contestant: Contestant
  name: string
  onClose: () => void
}

/* To correct a score: type it, or add and subtract the value of a clue */
export function HostScoreForm({
  contestant,
  name,
  onClose,
}: HostScoreFormProps) {
  const game = useAtomValue(gameAtom)
  const gameState = useAtomValue(gameStateAtom)
  const [value, setValue] = useState(String(contestant.score))
  const step = getTileValue(game, getRoundForGameState(gameState) ?? 1, 0)

  const change = (amount: number) =>
    setValue((prev) => String((Number(prev) || 0) + amount))

  const onSubmit: FormEventHandler = (event) => {
    event.preventDefault()
    onClose()
    const score = Number(value)
    if (value.trim() === '' || !Number.isSafeInteger(score)) return
    if (score === contestant.score) return
    startStep(`${name}’s score to ${formatScore(score)}`)
    setContestant({ id: contestant.id, score })
    socket.emit('setContestantScore', {
      contestantId: contestant.id,
      gameId: game.id,
      score,
    })
  }

  return (
    <form
      className="score-form"
      onKeyDown={(event) => {
        if (event.key === 'Escape') onClose()
      }}
      onSubmit={onSubmit}
    >
      <button onClick={() => change(-step)} type="button">
        −${step}
      </button>
      <input
        aria-label={`Score of ${name}`}
        autoFocus
        onChange={(event) => setValue(event.target.value)}
        onFocus={(event) => event.target.select()}
        type="number"
        value={value}
      />
      <button onClick={() => change(step)} type="button">
        +${step}
      </button>
      <button onClick={onClose} type="button">
        Cancel
      </button>
      <button className="primary" type="submit">
        Save
      </button>
    </form>
  )
}
