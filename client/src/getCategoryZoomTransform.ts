import type { BoardSize } from './boardSizeAtom'

/*
 * The transform (from the top left corner) that fills the board's container
 * with one category tile. Computed from layout sizes, so it's also right while
 * the previous zoom is still animating.
 */
export function getCategoryZoomTransform({
  board,
  column,
  container,
}: {
  board: BoardSize
  column: number
  container: BoardSize
}) {
  const tileWidth = board.width / 6
  const tileHeight = board.height / 6
  if (column < 0 || !tileWidth || !tileHeight) return undefined

  const scale = Math.min(
    container.width / tileWidth,
    container.height / tileHeight,
  )
  // The board is centered in its container, and so should the tile be
  const x = board.width / 2 - (column + 0.5) * tileWidth * scale
  const y = board.height / 2 - 0.5 * tileHeight * scale
  return `translate(${x}px, ${y}px) scale(${scale})`
}
