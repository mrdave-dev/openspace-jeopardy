import { atom } from 'jotai'
import type { GameSummary } from '../../types/GameSummary'

export const gamesAtom = atom<GameSummary[]>([])
