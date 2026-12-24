import { useAtomValue } from 'jotai'
import type { CSSProperties } from 'react'
import { Contestants } from './Contestants'
import { correctResponseAtom } from './correctResponseAtom'
import { finalJeopardyAtom } from './finalJeopardyAtom'
import { gameAtom } from './gameAtom'
import { GAME_STATE_NAMES, GameState } from './GameState'
import { getActiveCategory } from './getActiveCategory'
import { getOpenClue } from './hostActions'
import { HostActionButton } from './HostActionButton'
import { HostBoard } from './HostBoard'
import { hostContextAtom } from './hostContextAtom'
import { HostControls } from './HostControls'
import { HostKeysList } from './HostKeys'
import { HostLoginHelp } from './HostLoginHelp'
import { ReconnectingBanner } from './ReconnectingBanner'
import { Timer } from './Timer'
import { useHostKeyBindings } from './useHostKeyBindings'
import { useJoinGame } from './useJoinGame'

const responseStyle: CSSProperties = {
  color: 'rgb(254, 199, 95)',
  fontSize: '2rem',
  fontWeight: 'bold',
}

/*
 * The host's own page: the correct responses, what to do next and every
 * control. Works next to the game's page, or from a phone.
 */
export function HostView() {
  useJoinGame('host')
  useHostKeyBindings()
  const context = useAtomValue(hostContextAtom)
  const game = useAtomValue(gameAtom)

  return (
    <main className="host-view">
      <ReconnectingBanner />
      <header>
        <h2>{game.name}</h2>
        <span>{GAME_STATE_NAMES[context.gameState]}</span>
      </header>
      <section className="host-view-main">
        <HostClue />
        <Timer isActive />
        <HostControls isHostPage />
      </section>
      <section className="host-view-side">
        <HostBoard />
        <Contestants />
        {/* A phone has no keys */}
        <details open={window.matchMedia('(min-width: 900px)').matches}>
          <summary>Keys</summary>
          <HostKeysList />
        </details>
        <HostLoginHelp />
      </section>
    </main>
  )
}

function HostClue() {
  const context = useAtomValue(hostContextAtom)
  const finalJeopardy = useAtomValue(finalJeopardyAtom)
  const correctResponse = useAtomValue(correctResponseAtom)
  const { isResponseHidden } = context

  const openClue = getOpenClue(context)
  const clue =
    context.gameState === GameState.FinalJeopardy
      ? finalJeopardy.answer
      : openClue?.answer

  const toggle = <HostActionButton action="toggleResponse" />

  if (clue === undefined || (clue === '' && !openClue)) {
    return (
      <div className="host-clue-empty">
        <p className="muted">
          {isResponseHidden
            ? 'The correct response stays hidden.'
            : 'The correct response shows up here.'}
        </p>
        {toggle}
      </div>
    )
  }

  // The host gets the text of a Daily Double before the wager, but whoever is
  // looking along may be the one who's wagering
  const isClueHidden = isResponseHidden && openClue?.step === 'dailyDouble'

  return (
    <div className="host-clue">
      <p className="muted">{getActiveCategory()}</p>
      <p>{isClueHidden ? 'The clue shows up after the wager.' : clue}</p>
      <div className="host-clue-response">
        <p className="muted">Correct response</p>
        {toggle}
      </div>
      {isResponseHidden ? (
        <p className="muted">Hidden</p>
      ) : (
        <p data-testid="correct-response" style={responseStyle}>
          {correctResponse}
        </p>
      )}
    </div>
  )
}
