import { GameState } from './GameState'
import { getNextGameState } from './getNextGameState'
import { isBoardGameState } from './getRoundForGameState'
import {
  getOpenClue,
  getUnscoredContestants,
  type HostActionId,
} from './hostActions'
import type { HostContext } from './hostContextAtom'

export type HostStep = {
  // What Enter does. Null when the game waits for someone, or when the host
  // has to make a choice
  action: HostActionId | null
  detail?: string
  isGameOver?: boolean
  // Other actions that make sense now
  others: HostActionId[]
  title: string
}

/* What the host should do now */
export function getHostStep(context: HostContext): HostStep {
  const { gameState } = context
  if (gameState === GameState.Lobby) return getLobbyStep(context)
  if (gameState === GameState.Video) {
    return {
      action: 'next',
      detail: 'The board opens by itself when the video ends.',
      others: [],
      title: 'Intro video',
    }
  }
  if (isBoardGameState(gameState)) return getBoardStep(context)
  return getFinalJeopardyStep(context)
}

function getLobbyStep({ contestants }: HostContext): HostStep {
  return {
    action: 'next',
    detail:
      contestants.length === 0
        ? 'Send them the link to this game.'
        : 'Start once everybody is here.',
    others: [],
    title:
      contestants.length === 0
        ? 'Waiting for contestants'
        : contestants.length === 1
          ? '1 contestant is in'
          : `${contestants.length} contestants are in`,
  }
}

function getBoardStep(context: HostContext): HostStep {
  const clue = getOpenClue(context)
  if (clue?.step === 'dailyDouble') return getDailyDoubleStep(context)
  if (clue) return getClueStep(context, clue)

  const { activeContestant, categories, contestants, tiles, zoomColumn } =
    context

  if (tiles.every(({ step }) => step === 'logo') && zoomColumn < 0) {
    return {
      action: 'revealTiles',
      others: [],
      title: 'Fill the board',
    }
  }

  if (zoomColumn >= 0) {
    const isRevealed = categories[zoomColumn].step === 'category'
    const isLast = zoomColumn === categories.length - 1
    return {
      action: !isRevealed
        ? 'revealCategory'
        : isLast
          ? 'zoomOut'
          : 'nextCategory',
      detail: isRevealed ? 'Read it aloud.' : undefined,
      others: isRevealed && isLast ? [] : ['zoomOut'],
      title: `Category ${zoomColumn + 1} of ${categories.length}`,
    }
  }

  const cluesLeft = tiles.filter(({ step }) => step !== 'blank').length
  if (cluesLeft === 0) {
    const isLastRound =
      getNextGameState(context.gameState, context.game) === context.gameState
    return isLastRound
      ? getGameOverStep(context)
      : {
          action: 'next',
          detail: 'All clues have been played.',
          others: [],
          title: 'End of the round',
        }
  }

  if (categories.some(({ step }) => step === 'logo')) {
    return {
      action: 'zoomIn',
      others: [],
      title: 'Introduce the categories',
    }
  }

  const detail = `${cluesLeft} ${cluesLeft === 1 ? 'clue' : 'clues'} left.`
  if (activeContestant) {
    return {
      action: null,
      detail: `Click it on the board. ${detail}`,
      others: [],
      title: `${activeContestant.name} chooses a clue`,
    }
  }
  return contestants.length === 0
    ? { action: null, detail, others: [], title: 'No contestants yet' }
    : {
        action: 'activateRandom',
        detail: 'Or click on a contestant’s name.',
        others: [],
        title: 'Who goes first?',
      }
}

function getDailyDoubleStep({ activeContestant }: HostContext): HostStep {
  return {
    action: null,
    detail: activeContestant
      ? 'The clue opens once they submit their wager.'
      : 'Click on the name of the contestant who chose it.',
    others: [],
    title: activeContestant
      ? `Daily Double! ${activeContestant.name} is wagering`
      : 'Daily Double! Who found it?',
  }
}

function getClueStep(
  { activeContestant, isTimerExpired, isTimerRunning }: HostContext,
  clue: { answer: string; isDailyDouble: boolean },
): HostStep {
  if (activeContestant) {
    const { name } = activeContestant
    return {
      action: null,
      detail: isTimerExpired ? 'Their time is up.' : undefined,
      others: isTimerExpired ? [] : ['toggleTimer'],
      title: clue.isDailyDouble
        ? `Read the clue to ${name}. Are they right?`
        : `${name} buzzed in. Are they right?`,
    }
  }
  if (!clue.answer) {
    return {
      action: 'closeClue',
      detail: 'It was never revealed on the show.',
      others: [],
      title: 'This clue is missing',
    }
  }
  if (isTimerRunning) {
    return {
      action: null,
      detail: 'Waiting for someone to buzz in.',
      others: ['toggleTimer', 'closeClue'],
      title: 'Buzzers are open',
    }
  }
  if (isTimerExpired || clue.isDailyDouble) {
    return {
      action: 'closeClue',
      detail: 'Say the correct response.',
      others: clue.isDailyDouble ? [] : ['toggleTimer'],
      title: clue.isDailyDouble ? 'Daily Double missed' : 'Time’s up',
    }
  }
  return {
    action: 'toggleTimer',
    detail: 'Nobody can buzz in until you open the buzzers.',
    others: ['closeClue'],
    title: 'Read the clue aloud',
  }
}

function getFinalJeopardyStep(context: HostContext): HostStep {
  const { activeContestant, contestants, finalJeopardy, isMusicPlaying } =
    context

  if (finalJeopardy.step === 'category') {
    const wagered = contestants.filter(({ wager }) => wager >= 0).length
    const count = `${wagered} of ${contestants.length} wagered.`
    return wagered === contestants.length
      ? {
          action: 'advanceFinal',
          detail: count,
          others: [],
          title: 'The wagers are in',
        }
      : {
          action: null,
          detail: `${count} Whoever hasn’t when you reveal the clue plays for $0.`,
          others: ['advanceFinal'],
          title: 'Read the category. Contestants are wagering',
        }
  }
  if (finalJeopardy.step === 'answer') {
    const submitted = contestants.filter(({ question }) => question).length
    const detail = `${submitted} of ${contestants.length} responded.`
    return isMusicPlaying
      ? {
          action: null,
          detail: `${detail} Responses are collected when the music ends.`,
          others: ['advanceFinal'],
          title: 'Contestants are writing',
        }
      : {
          action: 'playMusic',
          detail,
          others: ['advanceFinal'],
          title: 'Read the clue aloud',
        }
  }

  // The answer is only known once it has been revealed
  if (!finalJeopardy.answer) {
    return {
      action: 'advanceFinal',
      others: [],
      title: 'Final Jeopardy',
    }
  }
  if (activeContestant && activeContestant.wager >= 0) {
    return {
      action: null,
      others: [],
      title: `Is ${activeContestant.name} right?`,
    }
  }
  const unscored = getUnscoredContestants(context).length
  return unscored > 0
    ? {
        action: 'showResponse',
        detail: `Lowest score first. ${unscored} to go.`,
        others: [],
        title: 'Reveal the responses',
      }
    : getGameOverStep(context)
}

function getGameOverStep({ contestants }: HostContext): HostStep {
  const highScore = Math.max(...contestants.map(({ score }) => score))
  const winners = contestants
    .filter(({ score }) => score === highScore)
    .map(({ name }) => name)
  return {
    action: null,
    detail:
      winners.length === 0
        ? undefined
        : winners.length === 1
          ? `${winners[0]} wins with $${highScore.toLocaleString()}!`
          : `Tied at $${highScore.toLocaleString()}: ${winners.join(', ')}`,
    isGameOver: true,
    others: [],
    title: 'Game over',
  }
}
