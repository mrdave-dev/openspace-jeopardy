import { getReactionMs } from './getReactionMs'

// Time for the page to show an open buzzer, and to hear of a touch
const GRACE_MS = 50

let openedAt: number | null = null

/* Call this when the buzzer opens. Returns what to call when it closes */
export function startBuzzerClock() {
  openedAt = performance.now()
  // More exactly, when the screen shows it
  const frame = requestAnimationFrame(() => {
    openedAt = performance.now()
  })
  return () => {
    cancelAnimationFrame(frame)
    openedAt = null
  }
}

export function getPressReactionMs(pressedAt: number) {
  return getReactionMs({ now: performance.now(), openedAt, pressedAt })
}

/*
 * Wait until this device can't buzz in faster than reactionMs anymore. Events
 * arrive in order, so a faster buzz reaches the server before what's sent next.
 */
export async function waitForReactionMs(reactionMs: number) {
  await sleep(GRACE_MS)
  if (openedAt === null) return
  const remaining = openedAt + reactionMs - performance.now()
  if (remaining > -GRACE_MS) await sleep(remaining + GRACE_MS)
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}
