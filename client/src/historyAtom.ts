import { atom } from 'jotai'
import type { GameHistory } from '../../types/GameHistory'

/* What the host can undo and redo. Kept by the server */
export const historyAtom = atom<GameHistory>({
  redoLabel: null,
  undoLabel: null,
})
