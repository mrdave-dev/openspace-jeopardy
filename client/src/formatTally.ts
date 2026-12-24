import type { Tally } from '../../types/PlayerRecord'

export function formatTally({ correct, incorrect }: Tally) {
  return `${correct} right, ${incorrect} wrong`
}

export function formatAccuracy({ correct, incorrect }: Tally) {
  const total = correct + incorrect
  return total === 0 ? '–' : `${Math.round((correct / total) * 100)}%`
}
