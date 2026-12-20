import { type FormEventHandler, useState } from 'react'
import { socket } from './socket'

export function HostNewGameButton() {
  const [name, setName] = useState('')
  const [episodeId, setEpisodeId] = useState('')
  const [clicked, setClicked] = useState(false)
  const [disabled, setDisabled] = useState(false)

  const [error, setError] = useState('')

  const hostNewGame: FormEventHandler = (event) => {
    event.preventDefault()
    setDisabled(true)
    setError('')
    socket.emit('hostNewGame', { episodeId, name }, ({ error }) => {
      if (!error) return // the gameCreated event opens the game
      setError(error)
      setDisabled(false)
    })
  }

  return clicked ? (
    <form onSubmit={hostNewGame}>
      <input
        type="text"
        placeholder="Game name"
        disabled={disabled}
        onChange={(e) => setName(e.target.value)}
        value={name}
      />
      &nbsp;
      <input
        type="text"
        placeholder="Episode id (or random)"
        disabled={disabled}
        onChange={(e) => setEpisodeId(e.target.value)}
        value={episodeId}
      />
      &nbsp;
      <button disabled={disabled} type="submit">
        Submit
      </button>
      {disabled && <p>Loading episode... this can take up to a minute.</p>}
      {error && <p role="alert">{error}</p>}
    </form>
  ) : (
    <button disabled={disabled} onClick={() => setClicked(true)}>
      Host new
    </button>
  )
}
