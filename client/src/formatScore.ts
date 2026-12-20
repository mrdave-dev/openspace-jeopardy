export function formatScore(score: number) {
  return `${score < 0 ? '-' : ''}$${Math.abs(score).toLocaleString()}`
}
