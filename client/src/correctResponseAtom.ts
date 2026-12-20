import { atom } from 'jotai'

/* The server only sends this to the host */
export const correctResponseAtom = atom<string | null>(null)
