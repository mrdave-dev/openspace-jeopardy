import { useEffect } from 'react'
import { jotaiStore } from './jotaiStore'
import { Lobby } from './Lobby'
import { noticeAtom } from './noticeAtom'
import { socket } from './socket'

export function LobbyRoute() {
  useEffect(() => {
    const join = () => socket.emit('joinLobby')
    join()
    // A reconnected socket is a new one to the server
    socket.on('connect', join)
    return () => {
      socket.off('connect', join)
      socket.emit('leaveLobby')
    }
  }, [])
  // A notice is only for this visit
  useEffect(() => () => jotaiStore.set(noticeAtom, ''), [])
  return <Lobby />
}
