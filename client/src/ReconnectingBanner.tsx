import { useAtomValue } from 'jotai'
import type { CSSProperties } from 'react'
import { socketAtom } from './socketAtom'

const bannerStyle: CSSProperties = {
  backgroundColor: 'darkred',
  padding: '4px 10px',
}

export function ReconnectingBanner() {
  const { isConnected } = useAtomValue(socketAtom)
  if (isConnected) return null
  return (
    <p role="alert" style={bannerStyle}>
      Connection lost. Reconnecting…
    </p>
  )
}
