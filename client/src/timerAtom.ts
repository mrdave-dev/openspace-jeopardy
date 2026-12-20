import { atom } from 'jotai'

export const timerAtom = atom(0)

/* Whether the timer ran out, until it is started or cleared again */
export const isTimerExpiredAtom = atom(false)
