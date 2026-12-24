import { useSetAtom } from 'jotai'
import { useEffect } from 'react'
import { getHostActionForKey, HOST_ACTIONS } from './hostActions'
import { getHostStep } from './getHostStep'
import { hostContextAtom } from './hostContextAtom'
import { isHostKeysVisibleAtom } from './isHostKeysVisibleAtom'
import { jotaiStore } from './jotaiStore'
import { runHostAction } from './runHostAction'
import { useIsHost } from './useIsHost'

const isInside = (target: EventTarget | null, selector: string) =>
  target instanceof Element && Boolean(target.closest(selector))

export function useHostKeyBindings() {
  const isHost = useIsHost()
  const setIsHostKeysVisible = useSetAtom(isHostKeysVisibleAtom)

  useEffect(() => {
    if (!isHost) return

    const handleKeyDown = (event: KeyboardEvent) => {
      // Leave typing, and the browser's own shortcuts (e.g. Ctrl+R), alone
      if (isInside(event.target, 'input, textarea, select')) return
      if (
        (event.ctrlKey || event.metaKey) &&
        !event.altKey &&
        event.key.toLowerCase() === 'z'
      ) {
        event.preventDefault()
        if (!event.repeat) runHostAction(event.shiftKey ? 'redo' : 'undo')
        return
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return
      // A button focused with Tab is pressed with these
      if (
        ['Enter', ' '].includes(event.key) &&
        isInside(event.target, 'button, a, summary, audio, video')
      ) {
        return
      }

      if (event.key === '?') {
        event.preventDefault()
        setIsHostKeysVisible((isVisible) => !isVisible)
        return
      }
      if (event.key === 'Escape' && jotaiStore.get(isHostKeysVisibleAtom)) {
        event.preventDefault()
        setIsHostKeysVisible(false)
        return
      }
      if (jotaiStore.get(isHostKeysVisibleAtom)) return
      if (event.key === 'r' && !event.repeat) {
        window.location.reload()
        return
      }

      const context = jotaiStore.get(hostContextAtom)
      const action =
        event.key === 'Enter'
          ? getHostStep(context).action
          : getHostActionForKey(event)
      if (!action) return
      event.preventDefault()
      // Holding a key down doesn't race through the game
      if (event.repeat || !HOST_ACTIONS[action].isAvailable(context)) return
      runHostAction(action)
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isHost])
}
