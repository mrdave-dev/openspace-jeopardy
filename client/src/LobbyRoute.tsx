import { useEffect } from 'react'
import { jotaiStore } from './jotaiStore'
import { Lobby } from './Lobby'
import { noticeAtom } from './noticeAtom'
import { socket } from './socket'

export function LobbyRoute() {
  useEffect(() => {
    socket.emit('joinLobby')
    return () => {
      socket.emit('leaveLobby')
    }
  }, [])
  // A notice is only for this visit
  useEffect(() => () => jotaiStore.set(noticeAtom, ''), [])
  return <Lobby />
}
