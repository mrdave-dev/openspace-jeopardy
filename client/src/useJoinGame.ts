import { useAtomValue } from 'jotai'
import { useEffect } from 'react'
import { useRevalidator } from 'react-router-dom'
import { gameAtom } from './gameAtom'
import { socket } from './socket'
import type { UserRole } from './UserRole'

/*
 * Get this game's events. A reconnected socket is a new one to the server, so
 * it has to join again, and load what it missed.
 */
export function useJoinGame(userRole: UserRole | null) {
  const { id: gameId } = useAtomValue(gameAtom)
  const { revalidate } = useRevalidator()

  useEffect(() => {
    if (!userRole) return
    socket.emit('joinGame', { gameId, userRole })
  }, [gameId, userRole])

  useEffect(() => {
    if (!userRole) return
    const onConnect = () => {
      socket.emit('joinGame', { gameId, userRole })
      revalidate()
    }
    socket.on('connect', onConnect)
    return () => {
      socket.off('connect', onConnect)
    }
  }, [gameId, revalidate, userRole])
}
