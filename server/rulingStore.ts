import type { ResponseKind } from '../types/PlayerRecord'

/* The host's decision about a response. Columns and rows count from 1 */
export type Ruling = {
  answeredAt: number
  column: number
  isCorrect: boolean
  kind: ResponseKind
  playerId: string
  reactionMs: number | null
  round: number
  row: number
  value: number
}

const rulingsByGameId = new Map<string, Ruling[]>()

export function getRulings(gameId: string) {
  return rulingsByGameId.get(gameId) ?? []
}

export function setRulings(gameId: string, rulings: Ruling[]) {
  rulingsByGameId.set(gameId, rulings)
}

export function clearRulings(gameId: string) {
  rulingsByGameId.delete(gameId)
}
