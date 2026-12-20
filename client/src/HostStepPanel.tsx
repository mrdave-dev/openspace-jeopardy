import { useAtomValue } from 'jotai'
import type { CSSProperties } from 'react'
import { getHostStep } from './getHostStep'
import { HOST_ACTIONS } from './hostActions'
import { HostActionButton } from './HostActionButton'
import { hostContextAtom } from './hostContextAtom'

const panelStyle: CSSProperties = {
  display: 'grid',
  gap: 8,
}

const judgeStyle: CSSProperties = {
  display: 'grid',
  gap: 8,
  gridTemplateColumns: '1fr 1fr',
}

const othersStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 8,
}

const detailStyle: CSSProperties = { fontSize: 16, opacity: 0.8 }

/* What the host should do now, and the buttons to do it */
export function HostStepPanel() {
  const context = useAtomValue(hostContextAtom)
  const { action, detail, others, title } = getHostStep(context)
  const { activeContestant } = context

  return (
    <div style={panelStyle}>
      <div aria-live="polite">
        <h3 data-testid="host-step">{title}</h3>
        {detail && <p style={detailStyle}>{detail}</p>}
      </div>
      {activeContestant?.question && (
        <p>
          Response: <b>{activeContestant.question}</b>
        </p>
      )}
      {activeContestant && activeContestant.wager >= 0 && (
        <p>Wager: ${activeContestant.wager.toLocaleString()}</p>
      )}
      {HOST_ACTIONS.correct.isAvailable(context) && (
        <div style={judgeStyle}>
          <HostActionButton action="correct" className="correct" />
          <HostActionButton action="incorrect" className="incorrect" />
        </div>
      )}
      {action && <HostActionButton action={action} isNextStep />}
      {others.length > 0 && (
        <div style={othersStyle}>
          {others.map((other) => (
            <HostActionButton action={other} key={other} />
          ))}
        </div>
      )}
    </div>
  )
}
