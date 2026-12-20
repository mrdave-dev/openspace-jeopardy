import { useAtom, useAtomValue } from 'jotai'
import { useEffect, useRef } from 'react'
import { getHostStep } from './getHostStep'
import { HOST_ACTIONS, type HostAction } from './hostActions'
import { hostContextAtom } from './hostContextAtom'
import { isHostKeysVisibleAtom } from './isHostKeysVisibleAtom'

const OTHER_KEYS = [
  ['R', 'Reload this page'],
  ['?', 'Open or close this list'],
]

/* All of the host's keys. The ones that do nothing right now are dimmed */
export function HostKeysList() {
  const context = useAtomValue(hostContextAtom)
  const { action } = getHostStep(context)
  const actions: HostAction[] = Object.values(HOST_ACTIONS)

  return (
    <dl className="host-keys">
      <div className={action ? '' : 'unavailable'}>
        <dt>
          <kbd>Enter</kbd>
        </dt>
        <dd>
          <b>Do the next step</b>
          {action && `: ${HOST_ACTIONS[action].label(context)}`}
        </dd>
      </div>
      {actions.map(
        ({ description, hotkey, isAvailable }) =>
          hotkey && (
            <div
              className={isAvailable(context) ? '' : 'unavailable'}
              key={hotkey.label}
            >
              <dt>
                <kbd>{hotkey.label}</kbd>
              </dt>
              <dd>{description}</dd>
            </div>
          ),
      )}
      {OTHER_KEYS.map(([key, description]) => (
        <div key={key}>
          <dt>
            <kbd>{key}</kbd>
          </dt>
          <dd>{description}</dd>
        </div>
      ))}
    </dl>
  )
}

export function HostKeys() {
  const [isVisible, setIsVisible] = useAtom(isHostKeysVisibleAtom)
  const dialogRef = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (isVisible && !dialog.open) dialog.showModal()
    if (!isVisible && dialog.open) dialog.close()
  }, [isVisible])

  return (
    <dialog
      onClick={(event) => {
        // The dialog itself is only clicked on its backdrop
        if (event.target === event.currentTarget) setIsVisible(false)
      }}
      onClose={() => setIsVisible(false)}
      ref={dialogRef}
    >
      <div className="dialog-content">
        <h3>Host keys</h3>
        <HostKeysList />
        <button
          className="primary"
          onClick={() => setIsVisible(false)}
          type="button"
        >
          Close
        </button>
      </div>
    </dialog>
  )
}
