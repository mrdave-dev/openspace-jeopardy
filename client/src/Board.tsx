import { CSSProperties, ReactNode, useLayoutEffect, useState } from 'react'
import { Column } from './Column'
import { Round } from './Round'
import { getFitDimensions } from './getFitDimensions'
import { boardAspect } from './constants'
import { useAtom, useAtomValue } from 'jotai'
import { type BoardSize, boardSizeAtom } from './boardSizeAtom'
import { categoryZoomAtom } from './categoryZoomAtom'
import { getCategoryZoomTransform } from './getCategoryZoomTransform'

interface BoardProps {
  round: Round
}

const containerStyle: CSSProperties = {
  display: 'grid',
  height: '100%',
  minHeight: 0,
  minWidth: 0,
  placeContent: 'center',
  width: '100%',
}

export function Board({ round }: BoardProps) {
  const [boardSize, setBoardSize] = useAtom(boardSizeAtom)
  const zoomColumn = useAtomValue(categoryZoomAtom)
  const [container, setContainer] = useState<HTMLElement | null>(null)
  const [containerSize, setContainerSize] = useState<BoardSize>({
    height: 0,
    width: 0,
  })

  // Fit the board in its container, also after the window is resized
  useLayoutEffect(() => {
    if (!container) return
    const measure = () => {
      const size = {
        height: container.clientHeight,
        width: container.clientWidth,
      }
      if (!size.height || !size.width) return
      setContainerSize(size)
      setBoardSize(getFitDimensions({ aspectRatio: boardAspect, ...size }))
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(container)
    return () => observer.disconnect()
  }, [container])

  const boardStyle: CSSProperties = {
    alignItems: 'stretch',
    backgroundColor: 'hsl(0, 0%, 10%)',
    boxSizing: 'border-box',
    display: 'grid',
    gridTemplateColumns: 'repeat(6, 1fr)',
    height: boardSize.height,
    justifyContent: 'stretch',
    transform: getCategoryZoomTransform({
      board: boardSize,
      column: zoomColumn,
      container: containerSize,
    }),
    transformOrigin: '0 0',
    transition: 'transform 1s',
    width: boardSize.width,
  }

  const columnNodes: ReactNode[] = []
  for (let i = 0; i < 6; i++) {
    columnNodes.push(<Column index={i} key={i} round={round} />)
  }

  return (
    <div ref={setContainer} style={containerStyle}>
      <div className="board" id="Board" style={boardStyle}>
        {columnNodes}
      </div>
    </div>
  )
}
