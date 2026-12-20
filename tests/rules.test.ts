import { expect, test } from 'bun:test'
import { formatScore } from '../client/src/formatScore'
import { GameState } from '../client/src/GameState'
import { getCategoryZoomTransform } from '../client/src/getCategoryZoomTransform'
import { isHostPath } from '../client/src/getGamePath'
import { getMaxWager } from '../client/src/getMaxWager'
import { getNextGameState } from '../client/src/getNextGameState'
import { getPreviousGameState } from '../client/src/getPreviousGameState'

const game = {
  hasFinalJeopardy: true,
  rounds: [{ round: 1 as const, values: [100, 200, 300, 400, 500] }],
}

test('a Daily Double can be played with a low or negative score', () => {
  const gameState = GameState.Jeopardy
  expect(getMaxWager({ game, gameState, score: -600 })).toBe(500)
  expect(getMaxWager({ game, gameState, score: 800 })).toBe(800)
})

test('Final Jeopardy is limited to the score', () => {
  const gameState = GameState.FinalJeopardy
  expect(getMaxWager({ game, gameState, score: -600 })).toBe(0)
  expect(getMaxWager({ game, gameState, score: 800 })).toBe(800)
})

test('rounds that the episode does not have are skipped', () => {
  expect(getNextGameState(GameState.Jeopardy, game)).toBe(
    GameState.FinalJeopardy,
  )
  expect(getPreviousGameState(GameState.FinalJeopardy, game)).toBe(
    GameState.Jeopardy,
  )
  expect(getNextGameState(GameState.FinalJeopardy, game)).toBe(
    GameState.FinalJeopardy,
  )
})

test('the category zoom centers the tile in the container', () => {
  const board = { height: 600, width: 1200 }
  const container = { height: 600, width: 1300 }
  for (const column of [0, 3, 5]) {
    const transform = getCategoryZoomTransform({ board, column, container })
    const [x, y, scale] = transform?.match(/-?[\d.]+/g)?.map(Number) ?? []
    expect(x + (column + 0.5) * 200 * scale).toBeCloseTo(600)
    expect(y + 50 * scale).toBeCloseTo(300)
    expect(scale).toBeCloseTo(6)
  }
  expect(
    getCategoryZoomTransform({ board, column: -1, container }),
  ).toBeUndefined()
})

test('scores', () => {
  expect(formatScore(1200)).toBe('$1,200')
  expect(formatScore(-400)).toBe('-$400')
})

test('host page path', () => {
  expect(isHostPath('/games/abc/host')).toBe(true)
  expect(isHostPath('/games/abc/jeopardy')).toBe(false)
})
