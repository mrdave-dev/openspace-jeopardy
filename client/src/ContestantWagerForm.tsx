import { useAtomValue } from 'jotai'
import { type ChangeEventHandler, type FormEventHandler, useState } from 'react'
import type { Contestant } from '../../server/Contestant'
import { clamp } from './clamp'
import { gameAtom } from './gameAtom'
import { GameState } from './GameState'
import { getActiveCategory } from './getActiveCategory'
import { getMaxWager } from './getMaxWager'
import { revealDailyDoubleClue } from './revealDailyDoubleClue'
import { setContestant } from './setContestant'
import { socket } from './socket'
import { useGameState } from './useGameState'

type ContestantWagerFormProps = {
  contestant: Contestant
}

/* For a Daily Double, or for Final Jeopardy while only its category is shown */
export function ContestantWagerForm({ contestant }: ContestantWagerFormProps) {
  const activeCategory = getActiveCategory()
  const game = useAtomValue(gameAtom)
  const { gameState } = useGameState()
  const isFinal = gameState === GameState.FinalJeopardy

  const maxWager = getMaxWager({ game, gameState, score: contestant.score })

  // With nothing to wager, they still play
  const [wager, setWager] = useState(
    contestant.wager < 0 && maxWager === 0 ? 0 : contestant.wager,
  )
  const [isSubmitted, setIsSubmitted] = useState(contestant.wager >= 0)

  const onChangeWager: ChangeEventHandler<HTMLInputElement> = (event) => {
    setWager(event.target.valueAsNumber)
    setIsSubmitted(false)
  }

  const onSubmit: FormEventHandler = (event) => {
    event.preventDefault()
    setIsSubmitted(true)
    const submitWager = clamp(Math.floor(wager) || 0, 0, maxWager)

    setContestant({ id: contestant.id, wager: submitWager })
    socket.emit('setContestantWager', {
      contestantId: contestant.id,
      gameId: game.id,
      wager: submitWager,
    })
    if (isFinal) return

    // Daily Double
    const location = revealDailyDoubleClue()
    if (!location) return
    socket.emit('cycleTileState', {
      column: location.column,
      gameId: game.id,
      row: location.row,
      step: 'dailyDouble',
    })
  }

  return (
    <form className="contestant-form" onSubmit={onSubmit}>
      <p>
        Category: <i>{activeCategory}</i>
      </p>
      <div className="wager-row">
        <input
          aria-label="Your wager"
          max={maxWager}
          min={0}
          onChange={onChangeWager}
          placeholder={`Wager (up to $${maxWager.toLocaleString()})`}
          required
          type="number"
          value={wager >= 0 ? wager : ''}
        />
        <button className="primary" disabled={isSubmitted} type="submit">
          {isSubmitted ? 'Submitted' : 'Submit'}
        </button>
      </div>
      {isFinal && (
        <p className="muted">
          {maxWager === 0
            ? 'You play for $0, just for fun.'
            : 'You can change it until the clue is shown. Without a wager you play for $0.'}
        </p>
      )}
    </form>
  )
}
