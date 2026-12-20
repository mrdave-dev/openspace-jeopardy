import { useAtomValue } from 'jotai'
import { useState } from 'react'
import { gameAtom } from './gameAtom'
import { getGamePath } from './getGamePath'
import { keepFocus } from './HostActionButton'

export function HostInviteButton() {
  const game = useAtomValue(gameAtom)
  const [isCopied, setIsCopied] = useState(false)
  const url = `${window.location.origin}${getGamePath(game.id)}`

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setIsCopied(true)
    } catch {
      // Not allowed, or not served over https
      window.prompt('Link for the contestants:', url)
    }
  }

  return (
    <button
      className="host-action"
      onClick={copy}
      onMouseDown={keepFocus}
      type="button"
    >
      {isCopied ? 'Link copied' : 'Copy the link for contestants'}
    </button>
  )
}
