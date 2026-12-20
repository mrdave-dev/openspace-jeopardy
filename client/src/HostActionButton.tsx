import { useAtomValue } from 'jotai'
import type { MouseEventHandler } from 'react'
import { HOST_ACTIONS, type HostActionId } from './hostActions'
import { hostContextAtom } from './hostContextAtom'
import { runHostAction } from './runHostAction'

interface HostActionButtonProps {
  action: HostActionId
  className?: string
  // Shows Enter, also if the action has a key of its own
  isNextStep?: boolean
}

// A clicked button would keep the focus, and then take the next space or Enter
export const keepFocus: MouseEventHandler = (event) => event.preventDefault()

export function HostActionButton({
  action,
  className = '',
  isNextStep = false,
}: HostActionButtonProps) {
  const context = useAtomValue(hostContextAtom)
  const { hotkey, isAvailable, label } = HOST_ACTIONS[action]

  const keys = [isNextStep ? 'Enter' : null, hotkey?.label].filter(Boolean)

  return (
    <button
      className={`host-action ${isNextStep ? 'next-step' : ''} ${className}`}
      disabled={!isAvailable(context)}
      onClick={() => runHostAction(action)}
      onMouseDown={keepFocus}
      type="button"
    >
      <span>{label(context)}</span>
      <span className="keys">
        {keys.map((key) => (
          <kbd key={key}>{key}</kbd>
        ))}
      </span>
    </button>
  )
}
