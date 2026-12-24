import { activateRandomContestant } from './activateRandomContestant'
import { addToContestantScore } from './addToContestantScore'
import { closeActiveClue } from './closeActiveClue'
import { finalJeopardyAtom } from './finalJeopardyAtom'
import {
  playFinalJeopardyMusic,
  stopFinalJeopardyMusic,
} from './finalJeopardyMusic'
import { gameAtom } from './gameAtom'
import { GAME_STATE_NAMES, GameState } from './GameState'
import { changeGameState } from './gameStateActions'
import { getNextGameState } from './getNextGameState'
import { getPreviousGameState } from './getPreviousGameState'
import { getRandomContestantId } from './getRandomContestantId'
import {
  getOpenClue,
  getUnscoredContestants,
  HOST_ACTIONS,
  isRoundInProgress,
  type HostActionId,
} from './hostActions'
import { hostContextAtom, type HostContext } from './hostContextAtom'
import { isResponseHiddenAtom } from './isResponseHiddenAtom'
import { jotaiStore } from './jotaiStore'
import { resetActiveContestantWager } from './resetActiveContestantWager'
import { revealCategory } from './revealCategory'
import { revealTiles } from './revealTiles'
import { setActiveContestant } from './setActiveContestant'
import { setPreviousActiveContestant } from './setPreviousActiveContestant'
import { socket } from './socket'
import { startStep } from './startStep'
import { clearTimer, restartTimer, toggleTimer } from './timerActions'
import {
  panCategories,
  zoomInCategories,
  zoomOutCategories,
} from './zoomCategories'

/*
 * Do one of the host's actions, here and in every other window: the server
 * sends these events to everyone but the socket that they came from.
 */
export function runHostAction(id: HostActionId) {
  const context = jotaiStore.get(hostContextAtom)
  if (!HOST_ACTIONS[id].isAvailable(context)) return
  const gameId = jotaiStore.get(gameAtom).id

  switch (id) {
    case 'next':
      return goTo(getNextGameState(context.gameState, context.game), context)
    case 'previous':
      return goTo(
        getPreviousGameState(context.gameState, context.game),
        context,
      )
    case 'undo':
    case 'redo':
      socket.emit(id, { gameId })
      return
    case 'revealTiles':
      revealTiles()
      socket.emit('revealTiles', { gameId })
      return
    case 'zoomIn':
      zoomInCategories()
      socket.emit('zoomCategories', { direction: 'in', gameId })
      return
    case 'zoomOut':
      zoomOutCategories()
      socket.emit('zoomCategories', { direction: 'out', gameId })
      return
    case 'nextCategory':
      panCategories()
      socket.emit('panCategories', { gameId })
      return
    case 'revealCategory':
      revealCategory({
        category: context.categories[context.zoomColumn].category,
        column: context.zoomColumn,
      })
      return
    case 'activateRandom': {
      const contestantId = getRandomContestantId()
      activateRandomContestant(contestantId)
      socket.emit('activateRandomContestant', { contestantId, gameId })
      return
    }
    case 'toggleResponse':
      jotaiStore.set(isResponseHiddenAtom, !context.isResponseHidden)
      return
    case 'toggleTimer':
      toggleTimer()
      socket.emit('toggleTimer', { gameId })
      return
    case 'correct':
      return markCorrect(context, gameId)
    case 'incorrect':
      return markIncorrect(context, gameId)
    case 'closeClue':
      startStep('closing the clue')
      clearTimer()
      socket.emit('clearTimer', { gameId })
      closeActiveClue()
      resetActiveContestantWager()
      return
    case 'advanceFinal':
      startStep(HOST_ACTIONS.advanceFinal.label(context).toLowerCase())
      return advanceFinalJeopardy()
    case 'playMusic':
      playFinalJeopardyMusic(() => {
        if (jotaiStore.get(finalJeopardyAtom).step === 'answer') {
          startStep('collect the responses')
          advanceFinalJeopardy()
        }
      })
      return
    case 'showResponse':
      setActiveContestant(getUnscoredContestants(context)[0].id)
      return
  }
}

function goTo(gameState: GameState, context: HostContext) {
  if (
    isRoundInProgress(context) &&
    !window.confirm(
      `This round isn't finished. Leave it and go to ${GAME_STATE_NAMES[gameState]}?`,
    )
  ) {
    return
  }
  startStep(`going to ${GAME_STATE_NAMES[gameState]}`)
  stopFinalJeopardyMusic()
  const gameId = jotaiStore.get(gameAtom).id
  socket.emit('resetTiles', { gameId })
  if (gameState === GameState.FinalJeopardy) setActiveContestant(null)
  changeGameState(gameState)
}

function markCorrect(context: HostContext, gameId: string) {
  const contestantId = context.activeContestant?.id
  if (!contestantId) return
  startStep(`${context.activeContestant?.name} was right`)
  socket.emit('ruleResponse', { contestantId, gameId, isCorrect: true })
  addToContestantScore(1)
  closeActiveClue()
  resetActiveContestantWager()
  clearTimer()
  socket.emit('clearTimer', { gameId })
  setPreviousActiveContestant(contestantId)
  socket.emit('setPreviousActiveContestant', { contestantId, gameId })
  if (context.gameState === GameState.FinalJeopardy) setActiveContestant(null)
}

function markIncorrect(context: HostContext, gameId: string) {
  const contestantId = context.activeContestant?.id
  if (!contestantId) return
  startStep(`${context.activeContestant?.name} was wrong`)
  socket.emit('ruleResponse', { contestantId, gameId, isCorrect: false })
  addToContestantScore(-1)
  resetActiveContestantWager()
  setActiveContestant(null)
  if (context.gameState === GameState.FinalJeopardy) return
  if (getOpenClue(context)?.isDailyDouble) {
    clearTimer()
    socket.emit('clearTimer', { gameId })
  } else {
    // The others can buzz in now
    restartTimer()
    socket.emit('restartTimer', { gameId })
  }
}

function advanceFinalJeopardy() {
  stopFinalJeopardyMusic()
  const state = jotaiStore.get(finalJeopardyAtom)
  const step = (
    { logo: 'category', category: 'answer', answer: 'logo' } as const
  )[state.step]
  jotaiStore.set(finalJeopardyAtom, { ...state, step })
  socket.emit('setFinalJeopardyState', {
    gameId: jotaiStore.get(gameAtom).id,
    state: { ...state, step },
  })
}
