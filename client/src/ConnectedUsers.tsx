import { useAtomValue } from 'jotai'
import { usersAtom } from './usersAtom'

export function ConnectedUsers() {
  const { usersById } = useAtomValue(usersAtom)
  const users = Object.values(usersById).filter((user) => user.isConnected)

  return (
    <div className="card">
      <h3>Online</h3>
      <ul className="list">
        {users.map(({ id, username }) => (
          <li key={id}>{username}</li>
        ))}
      </ul>
    </div>
  )
}
