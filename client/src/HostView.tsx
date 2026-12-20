import { useAtomValue } from 'jotai'
import type { CSSProperties } from 'react'
import { Contestants } from './Contestants'
import { correctResponseAtom } from './correctResponseAtom'
import { finalJeopardyAtom } from './finalJeopardyAtom'
import { gameAtom } from './gameAtom'
import { GAME_STATE_NAMES, GameState } from './GameState'
import { getActiveCategory } from './getActiveCategory'
import { getOpenClue } from './hostActions'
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

const labelStyle: CSSProperties = { fontSize: 16, opacity: 0.8 }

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

  const clue =
    context.gameState === GameState.FinalJeopardy
      ? finalJeopardy.answer
      : getOpenClue(context)?.answer

  if (clue === undefined || (clue === '' && !getOpenClue(context))) {
    return <p style={labelStyle}>The correct response shows up here.</p>
  }

  return (
    <div className="host-clue">
      <p style={labelStyle}>{getActiveCategory()}</p>
      <p>{clue}</p>
      <p style={labelStyle}>Correct response</p>
      <p data-testid="correct-response" style={responseStyle}>
        {correctResponse}
      </p>
    </div>
  )
}
