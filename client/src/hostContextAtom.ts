import { atom } from 'jotai'
import { activeContestantAtom } from './activeContestantAtom'
import { categoriesAtoms } from './categoriesAtoms'
import type { CategoryTileState } from './CategoryTileState'
import { categoryZoomAtom } from './categoryZoomAtom'
import type { ClientGame } from './ClientGame'
import { contestantsAtom } from './contestantsAtom'
import { finalJeopardyAtom } from './finalJeopardyAtom'
import type { FinalJeopardyState } from './FinalJeopardyState'
import { isFinalJeopardyMusicPlayingAtom } from './finalJeopardyMusicAtom'
import { gameAtom } from './gameAtom'
import type { GameState } from './GameState'
import { gameStateAtom } from './gameStateAtom'
import type { GameHistory } from '../../types/GameHistory'
import { historyAtom } from './historyAtom'
import { isResponseHiddenAtom } from './isResponseHiddenAtom'
import { tilesAtoms } from './tilesAtoms'
import type { TileState } from './TileState'
import { isTimerExpiredAtom, timerAtom } from './timerAtom'
import { usersAtom } from './usersAtom'

export type HostContestant = {
  id: string
  name: string
  question: string
  score: number
  wager: number
}

/* Everything that decides what the host can do, and should do next */
export type HostContext = {
  activeContestant: HostContestant | null
  categories: CategoryTileState[]
  contestants: HostContestant[]
  finalJeopardy: FinalJeopardyState
  game: Pick<ClientGame, 'hasFinalJeopardy' | 'rounds'>
  gameState: GameState
  history: GameHistory
  isMusicPlaying: boolean
  isResponseHidden: boolean
  isTimerExpired: boolean
  isTimerRunning: boolean
  tiles: TileState[]
  zoomColumn: number
}

export const hostContextAtom = atom<HostContext>((get) => {
  const game = get(gameAtom)
  const { usersById } = get(usersAtom)
  const contestants = Object.values(get(contestantsAtom).contestantsById)
    .filter(({ gameId }) => gameId === game.id)
    .map(({ id, question, score, userId, wager }) => ({
      id,
      name: usersById[userId]?.username ?? 'Contestant',
      question,
      score,
      wager,
    }))
  const activeContestantId = get(activeContestantAtom)

  return {
    activeContestant:
      contestants.find(({ id }) => id === activeContestantId) ?? null,
    categories: categoriesAtoms.map((categoryAtom) => get(categoryAtom)),
    contestants,
    finalJeopardy: get(finalJeopardyAtom),
    game,
    gameState: get(gameStateAtom),
    history: get(historyAtom),
    isMusicPlaying: get(isFinalJeopardyMusicPlayingAtom),
    isResponseHidden: get(isResponseHiddenAtom),
    isTimerExpired: get(isTimerExpiredAtom),
    isTimerRunning: get(timerAtom) > 0,
    tiles: tilesAtoms.flat().map((tileAtom) => get(tileAtom)),
    zoomColumn: get(categoryZoomAtom),
  }
})
