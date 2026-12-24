import type { ContestantControlsSignal } from './useContestantControlsSignal'

/* What's on the buzzer: what happens when it's pressed, or whom to wait for */
export function getBuzzerLabel({
  activeName,
  activity,
  isBeaten,
  isLocked,
  isSent,
  signal,
}: {
  activeName: string
  activity: 'answering' | 'choosing' | 'wagering'
  // They buzzed in, but someone else was first
  isBeaten: boolean
  // After a press that was too early
  isLocked: boolean
  isSent: boolean
  signal: ContestantControlsSignal
}) {
  if (signal === 'active') return 'Your turn'
  if (signal === 'taken') {
    return isBeaten && activity === 'answering'
      ? `${activeName} was faster`
      : `${activeName} is ${activity}`
  }
  if (isLocked) return 'Too early!'
  if (signal === 'waiting') return 'Wait…'
  return isSent ? 'Buzzed!' : 'Buzz!'
}
