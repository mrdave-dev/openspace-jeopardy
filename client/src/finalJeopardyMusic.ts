import themeMp3 from './assets/final-jeopardy-theme.mp3'
import { isFinalJeopardyMusicPlayingAtom } from './finalJeopardyMusicAtom'
import { jotaiStore } from './jotaiStore'

const audio = new Audio(themeMp3)

/* Play the 30 second music from the start. onEnded isn't called if stopped */
export function playFinalJeopardyMusic(onEnded: () => void) {
  audio.currentTime = 0
  audio.onended = () => {
    jotaiStore.set(isFinalJeopardyMusicPlayingAtom, false)
    onEnded()
  }
  jotaiStore.set(isFinalJeopardyMusicPlayingAtom, true)
  audio.play().catch((error) => {
    console.error('Could not play the Final Jeopardy music:', error)
    jotaiStore.set(isFinalJeopardyMusicPlayingAtom, false)
  })
}

export function stopFinalJeopardyMusic() {
  audio.pause()
  jotaiStore.set(isFinalJeopardyMusicPlayingAtom, false)
}
