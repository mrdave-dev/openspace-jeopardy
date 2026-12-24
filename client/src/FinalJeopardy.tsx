import { CSSProperties, useState } from 'react'
import finalJeopardySrc from './assets/final-jeopardy.jpg'
import { BLUE_BACKGROUND } from './colors'
import { GameLayout } from './GameLayout'
import { Side } from './Side'
import { typography } from './styles'
import { useIsHost } from './useIsHost'
import { useAtomValue } from 'jotai'
import { getHostStep } from './getHostStep'
import { hostContextAtom } from './hostContextAtom'
import { jotaiStore } from './jotaiStore'
import { runHostAction } from './runHostAction'
import { finalJeopardyAtom } from './finalJeopardyAtom'

export function FinalJeopardy() {
  const isHost = useIsHost()
  const state = useAtomValue(finalJeopardyAtom)

  const [containerElement, setContainerElement] =
    useState<HTMLDivElement | null>(null)

  const advance = () => {
    // Once the responses are in, a click would start over
    if (!isHost || (state.step === 'logo' && state.answer)) return
    // The button can show the clue before everyone has wagered, but a click
    // here is too easily a mistake
    if (
      state.step === 'category' &&
      getHostStep(jotaiStore.get(hostContextAtom)).action !== 'advanceFinal'
    ) {
      return
    }
    runHostAction('advanceFinal')
  }

  const containerStyle: CSSProperties = {
    display: 'grid',
    inset: 0,
    position: 'absolute',
  }

  const imgStyle: CSSProperties = {
    height: '100%',
    objectFit: 'contain',
    position: 'absolute',
    width: '100%',
  }

  const logo = <img src={finalJeopardySrc} style={imgStyle} />

  const containerRect = containerElement?.getBoundingClientRect()
  const fontSize = `${containerRect ? containerRect.width / 20 : 24}px`

  const style: CSSProperties = {
    ...typography,
    background: BLUE_BACKGROUND,
    display: 'grid',
    fontSize,
    padding: '1rem',
    placeItems: 'center',
  }

  const category = <div style={style}>{state.category}</div>

  const answer = <div style={style}>{state.answer}</div>

  const node = {
    logo,
    category,
    answer,
  }[state.step]

  const left = (
    <div onClick={advance} ref={setContainerElement} style={containerStyle}>
      {node}
    </div>
  )

  return <GameLayout left={left} right={<Side />} />
}
