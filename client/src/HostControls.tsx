import { useAtomValue, useSetAtom } from 'jotai'
import type { CSSProperties } from 'react'
import { gameAtom } from './gameAtom'
import { GameState } from './GameState'
import { getHostPath } from './getGamePath'
import { getHostStep } from './getHostStep'
import { HOST_ACTIONS } from './hostActions'
import { hostContextAtom } from './hostContextAtom'
import { HostActionButton, keepFocus } from './HostActionButton'
import { HostGameMenu } from './HostGameMenu'
import { HostInviteButton } from './HostInviteButton'
import { HostKeys } from './HostKeys'
import { HostStepPanel } from './HostStepPanel'
import { isHostKeysVisibleAtom } from './isHostKeysVisibleAtom'

const controlsStyle: CSSProperties = {
  borderTop: '1px solid var(--line)',
  display: 'grid',
  gap: 12,
  overflowY: 'auto',
  padding: 12,
}

const rowStyle: CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 8,
  justifyContent: 'space-between',
}

interface HostControlsProps {
  // The host page has no use for a link to itself
  isHostPage?: boolean
}

export function HostControls({ isHostPage = false }: HostControlsProps) {
  const game = useAtomValue(gameAtom)
  const context = useAtomValue(hostContextAtom)
  const { action, isGameOver } = getHostStep(context)
  const setIsHostKeysVisible = useSetAtom(isHostKeysVisibleAtom)

  return (
    <footer
      style={{ ...controlsStyle, maxHeight: isHostPage ? undefined : '60vh' }}
    >
      <HostStepPanel />
      {(HOST_ACTIONS.undo.isAvailable(context) ||
        HOST_ACTIONS.redo.isAvailable(context)) && (
        <div className="button-row">
          {(['undo', 'redo'] as const).map(
            (id) =>
              HOST_ACTIONS[id].isAvailable(context) && (
                <HostActionButton action={id} key={id} />
              ),
          )}
        </div>
      )}
      {context.gameState === GameState.Lobby && <HostInviteButton />}
      <div className="host-controls-row" style={rowStyle}>
        {HOST_ACTIONS.previous.isAvailable(context) && (
          <HostActionButton action="previous" />
        )}
        {HOST_ACTIONS.next.isAvailable(context) && action !== 'next' && (
          <HostActionButton action="next" />
        )}
      </div>
      <div className="host-controls-row" style={rowStyle}>
        <button
          className="host-action"
          onClick={() => setIsHostKeysVisible(true)}
          onMouseDown={keepFocus}
          type="button"
        >
          <span>All keys</span>
          <span className="keys">
            <kbd>?</kbd>
          </span>
        </button>
        {!isHostPage && (
          <a
            className="button"
            href={getHostPath(game.id)}
            rel="noreferrer"
            target="_blank"
          >
            Correct responses ↗
          </a>
        )}
      </div>
      <HostGameMenu isGameOver={Boolean(isGameOver)} />
      <HostKeys />
    </footer>
  )
}
