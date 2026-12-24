/* What the host can undo and redo, or null if there's nothing */
export type GameHistory = {
  redoLabel: string | null
  undoLabel: string | null
}
