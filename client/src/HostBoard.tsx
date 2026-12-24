import { useAtomValue } from 'jotai'
import { categoriesAtoms } from './categoriesAtoms'
import { gameAtom } from './gameAtom'
import { getRoundForGameState } from './getRoundForGameState'
import { getTileValue } from './getTileValue'
import { getOpenClue } from './hostActions'
import { hostContextAtom } from './hostContextAtom'
import { socket } from './socket'
import { startStep } from './startStep'

/* A small board, to open clues from the host page */
export function HostBoard() {
  const context = useAtomValue(hostContextAtom)
  const game = useAtomValue(gameAtom)
  const round = getRoundForGameState(context.gameState)
  if (!round) return null

  const isClueOpen = Boolean(getOpenClue(context))

  return (
    <div className="host-board">
      {categoriesAtoms.map((_, column) => (
        <div key={column}>
          <p title={context.categories[column].category}>
            {context.categories[column].step === 'category'
              ? context.categories[column].category
              : '…'}
          </p>
          {[0, 1, 2, 3, 4].map((row) => {
            const { step } = context.tiles[column * 5 + row]
            return (
              <button
                disabled={step !== 'money' || isClueOpen}
                key={row}
                onClick={() => {
                  startStep('opening a clue')
                  socket.emit('cycleTileState', {
                    column,
                    gameId: game.id,
                    row,
                    step,
                  })
                }}
                type="button"
              >
                {step === 'blank' ? '' : `$${getTileValue(game, round, row)}`}
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}
