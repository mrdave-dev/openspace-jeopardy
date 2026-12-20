import { useAtomValue } from 'jotai'
import { activeContestantAtom } from './activeContestantAtom'
import { useIsAnyClueVisible } from './useIsAnyClueVisible'
import { useContestant } from './useContestant'
import { useIsHostTimerActive } from './useIsHostTimerActive'

/* Whether it's this contestant's turn, and if not, whether they can buzz in */
export function useContestantControlsSignal() {
  const contestant = useContestant()
  const activeContestantId = useAtomValue(activeContestantAtom)
  const isAnyClueVisible = useIsAnyClueVisible()
  const isHostTimerActive = useIsHostTimerActive()

  const contestantId = contestant?.contestant.id
  const isActive = activeContestantId === contestantId

  if (isActive) return 'active'
  const isOpen =
    activeContestantId === null && isAnyClueVisible && isHostTimerActive
  return isOpen ? 'open' : 'waiting'
}
