interface Press {
  now: number
  openedAt: number | null
  pressedAt: number
}

/*
 * How long after the buzzer opened it was pressed, or null if that was too
 * early. All times are from this device's own clock (performance.now).
 * pressedAt is when the screen was touched: a busy phone may only tell the page
 * about it later.
 */
export function getReactionMs({ now, openedAt, pressedAt }: Press) {
  if (openedAt === null) return null
  // Some old browsers use another clock for events
  const isSameClock = pressedAt > 0 && pressedAt <= now
  const reactionMs = (isSameClock ? pressedAt : now) - openedAt
  return reactionMs < 0 ? null : reactionMs
}
