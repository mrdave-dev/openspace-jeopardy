import { useSetAtom } from 'jotai'
import {
  type ChangeEventHandler,
  type FormEventHandler,
  useEffect,
  useState,
} from 'react'
import type { Contestant } from '../../server/Contestant'
import type { ServerToClientEvents } from '../../server/socket-types'
import { finalJeopardyAtom } from './finalJeopardyAtom'
import { setContestant } from './setContestant'
import { socket } from './socket'

interface ContestantResponseFormProps {
  contestant: Contestant
}

/* The response to the Final Jeopardy clue. They have wagered by now */
export function ContestantResponseForm({
  contestant,
}: ContestantResponseFormProps) {
  const setFinalJeopardyState = useSetAtom(finalJeopardyAtom)
  const [question, setQuestion] = useState(contestant.question)
  const [isSubmitted, setIsSubmitted] = useState(Boolean(contestant.question))

  const onChange: ChangeEventHandler<HTMLTextAreaElement> = (event) => {
    setQuestion(event.target.value)
    setIsSubmitted(false)
  }

  const submit = () => {
    setIsSubmitted(true)
    setContestant({ id: contestant.id, question })
    socket.emit('setContestantQuestion', {
      contestantId: contestant.id,
      gameId: contestant.gameId,
      question,
    })
  }

  const onSubmit: FormEventHandler = (event) => {
    event.preventDefault()
    submit()
  }

  useEffect(() => {
    // The host collects the responses when the 30 seconds of music end. Send
    // what's typed so far, if it wasn't submitted
    const callback: ServerToClientEvents['setFinalJeopardyState'] = ({
      state,
    }) => {
      if (state.step !== 'logo') return
      if (!isSubmitted && question.trim()) submit()
      setFinalJeopardyState(state)
    }
    socket.on('setFinalJeopardyState', callback)
    return () => {
      socket.off('setFinalJeopardyState', callback)
    }
  }, [submit])

  return (
    <form className="contestant-form" onSubmit={onSubmit}>
      <p>
        Your wager: <b>${Math.max(contestant.wager, 0).toLocaleString()}</b>
      </p>
      <textarea
        aria-label="Your response"
        autoFocus
        onChange={onChange}
        placeholder="Your response"
        required
        value={question}
      />
      <button className="primary" disabled={isSubmitted} type="submit">
        {isSubmitted ? 'Submitted' : 'Submit'}
      </button>
    </form>
  )
}
