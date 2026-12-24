import { expect, test } from 'bun:test'
import { getBuzzerLabel } from '../client/src/getBuzzerLabel'

const label = (values: Partial<Parameters<typeof getBuzzerLabel>[0]>) =>
  getBuzzerLabel({
    activeName: 'Dana',
    activity: 'answering',
    isBeaten: false,
    isLocked: false,
    isSent: false,
    signal: 'waiting',
    ...values,
  })

test('the buzzer says whose turn it is', () => {
  expect(label({ signal: 'active' })).toBe('Your turn')
  expect(label({ signal: 'taken' })).toBe('Dana is answering')
  expect(label({ isBeaten: true, signal: 'taken' })).toBe('Dana was faster')
  expect(label({ activity: 'choosing', isBeaten: true, signal: 'taken' })).toBe(
    'Dana is choosing',
  )
  expect(label({ activity: 'wagering', signal: 'taken' })).toBe(
    'Dana is wagering',
  )
})

test('only a press before the buzzers open is too early', () => {
  expect(label({})).toBe('Wait…')
  expect(label({ isLocked: true })).toBe('Too early!')
  expect(label({ isLocked: true, signal: 'taken' })).toBe('Dana is answering')
  expect(label({ signal: 'open' })).toBe('Buzz!')
  expect(label({ isSent: true, signal: 'open' })).toBe('Buzzed!')
})
