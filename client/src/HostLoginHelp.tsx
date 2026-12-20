import { useAtomValue } from 'jotai'
import { socketAtom } from './socketAtom'

/* Closed by default: whoever has the session id is the host */
export function HostLoginHelp() {
  const { sessionId, username } = useAtomValue(socketAtom)
  return (
    <details>
      <summary>Open this page on another device</summary>
      <p>
        Go to this address there, and log in as <b>{username}</b> with this
        session id:
      </p>
      <p>
        <code>{sessionId}</code>
      </p>
      <p>Keep it to yourself: it makes anyone the host.</p>
    </details>
  )
}
