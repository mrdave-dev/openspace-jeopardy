import { useSetAtom } from 'jotai'
import { type FormEventHandler, useState } from 'react'
import { socketAtom } from './socketAtom'
import { socket } from './socket'
import logo from './assets/jeopardy-logo.png'

export function LoginForm() {
  const setSocketAtom = useSetAtom(socketAtom)

  const [isExistingUser, setIsExistingUser] = useState(false)

  const [error, setError] = useState('')

  const [username, setUsername] = useState('')
  const onChangeUsername: React.ChangeEventHandler<HTMLInputElement> = (
    event,
  ) => {
    setUsername(event.target.value)
  }
  const isUsernameValid = !!username

  const [sessionId, setSessionId] = useState('')
  const onChangeSessionId: React.ChangeEventHandler<HTMLInputElement> = (
    event,
  ) => {
    setSessionId(event.target.value)
  }
  const isSessionIdValid = !!sessionId

  const submitUsername: FormEventHandler = async (event) => {
    event.preventDefault()
    setError('')
    try {
      const response = await fetch(
        `/login?username=${encodeURIComponent(username)}`,
        {
          method: 'POST',
        },
      )
      if (!response.ok) {
        const { error } = await response.json()
        if (error === 'Username already exists') {
          setIsExistingUser(true)
          return
        }
        setError(error)
        return
      }
      setSocketAtom((prev) => ({ ...prev, username: username }))
      socket.auth = { username: username }
      socket.connect()
    } catch (error) {
      console.error(error)
      setError('Could not reach the server')
    }
  }

  const submitSessionId: FormEventHandler = async (event) => {
    event.preventDefault()
    setError('')
    try {
      const response = await fetch(
        `/login?username=${encodeURIComponent(username)}&sessionId=${encodeURIComponent(sessionId)}`,
        {
          method: 'POST',
        },
      )
      if (!response.ok) {
        const { error } = await response.json()
        setError(error)
        return
      }
      localStorage.setItem('sessionId', sessionId)
      setSocketAtom((prev) => ({ ...prev, sessionId, username }))
      socket.auth = { sessionId, username }
      socket.connect()
    } catch (error) {
      console.error(error)
      setError('Could not reach the server')
    }
  }

  return (
    <main className="page">
      <img alt="Jeopardy!" className="page-logo" src={logo} />
      <div className="card narrow">
        {isExistingUser ? (
          <form onSubmit={submitSessionId}>
            <h3>{username} is already logged in</h3>
            <p className="muted">
              If that’s you, close it on the other device and try again in a
              minute, or enter your session id. If not, pick another name.
            </p>
            <label className="field">
              Session id
              <input
                autoFocus
                onChange={onChangeSessionId}
                type="text"
                value={sessionId}
              />
            </label>
            <button
              className="primary"
              disabled={!isSessionIdValid}
              type="submit"
            >
              Log in
            </button>
            <button onClick={() => setIsExistingUser(false)} type="button">
              Use another name
            </button>
          </form>
        ) : (
          <form onSubmit={submitUsername}>
            <label className="field">
              Your name
              <input
                autoFocus
                onChange={onChangeUsername}
                type="text"
                value={username}
              />
            </label>
            <p className="muted">
              Use the same name every time to keep your record.
            </p>
            <button
              className="primary"
              disabled={!isUsernameValid}
              type="submit"
            >
              Log in
            </button>
          </form>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </main>
  )
}
