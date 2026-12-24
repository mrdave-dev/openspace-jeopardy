import { useAtomValue } from 'jotai'
import { activeContestantAtom } from './activeContestantAtom'
import { useIsAnyClueVisible } from './useIsAnyClueVisible'
import { useContestant } from './useContestant'
import { useIsHostTimerActive } from './useIsHostTimerActive'

export type ContestantControlsSignal = 'active' | 'open' | 'taken' | 'waiting'

/*
 * Whether it's this contestant's turn (active) or someone else's (taken), and
 * if it's nobody's, whether they can buzz in
 */
export function useContestantControlsSignal(): ContestantControlsSignal {
  const contestant = useContestant()
  const activeContestantId = useAtomValue(activeContestantAtom)
  const isAnyClueVisible = useIsAnyClueVisible()
  const isHostTimerActive = useIsHostTimerActive()

  if (activeContestantId !== null) {
    return activeContestantId === contestant?.contestant.id ? 'active' : 'taken'
  }
  return isAnyClueVisible && isHostTimerActive ? 'open' : 'waiting'
}
