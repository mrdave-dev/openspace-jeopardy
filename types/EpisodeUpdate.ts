export type EpisodeUpdate = {
  // New episodes found by the last check
  addedCount: number
  canCheck: boolean
  // When the last check started, in ms. Null if there never was one
  checkedAt: number | null
  error: string
  isChecking: boolean
}
