import { useAtomValue } from 'jotai'
import { gameAtom } from './gameAtom'
import { useContestants } from './useContestants'
import { ContestantRow } from './ContestantRow'

export function Contestants() {
  const game = useAtomValue(gameAtom)
  const contestants = useContestants(game.id)

  // Sort by score descending with a secondary sort by name
  const contestantsNodes = contestants
    .sort((a, b) => {
      if (a.contestant.score !== b.contestant.score) {
        return b.contestant.score - a.contestant.score
      }
      return a.user.username.localeCompare(b.user.username)
    })
    .map((contestant) => (
      <ContestantRow key={contestant.user.id} contestant={contestant} />
    ))

  const content =
    contestants.length === 0 ? (
      <p className="muted">Nobody has joined yet</p>
    ) : (
      contestantsNodes
    )

  return (
    <div>
      <h3 className="section-title">Contestants</h3>
      <div className="contestants">{content}</div>
    </div>
  )
}
