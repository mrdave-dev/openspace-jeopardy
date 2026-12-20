import { useAtomValue } from 'jotai'
import { type CSSProperties, type FormEventHandler, useState } from 'react'
import type { Contestant } from '../../server/Contestant'
import { BLUE_BACKGROUND } from './colors'
import { formatScore } from './formatScore'
import { gameAtom } from './gameAtom'
import { setContestant } from './setContestant'
import { socket } from './socket'

const scoreStyle: CSSProperties = {
  backgroundColor: BLUE_BACKGROUND,
  border: 'none',
  color: 'inherit',
  padding: '0 4px',
  textAlign: 'left',
}

/* A contestant's score, which the host can click to correct it */
export function HostScore({ contestant }: { contestant: Contestant }) {
  const game = useAtomValue(gameAtom)
  const [value, setValue] = useState<string | null>(null)

  if (value === null) {
    return (
      <button
        onClick={() => setValue(String(contestant.score))}
        style={scoreStyle}
        title="Edit score"
        type="button"
      >
        {formatScore(contestant.score)}
      </button>
    )
  }

  const onSubmit: FormEventHandler = (event) => {
    event.preventDefault()
    const score = Number(value)
    setValue(null)
    if (value.trim() === '' || !Number.isInteger(score)) return
    setContestant({ id: contestant.id, score })
    socket.emit('setContestantScore', {
      contestantId: contestant.id,
      gameId: game.id,
      score,
    })
  }

  return (
    <form onSubmit={onSubmit}>
      <input
        aria-label="Score"
        autoFocus
        onBlur={() => setValue(null)}
        onChange={(event) => setValue(event.target.value)}
        onFocus={(event) => event.target.select()}
        onKeyDown={(event) => {
          if (event.key === 'Escape') setValue(null)
        }}
        style={{ boxSizing: 'border-box', width: '100%' }}
        type="number"
        value={value}
      />
    </form>
  )
}
