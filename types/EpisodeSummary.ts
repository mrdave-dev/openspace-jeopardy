// In the order they're shown
export const EPISODE_KINDS = [
  'regular',
  'celebrity',
  'teens',
  'college',
  'champions',
] as const

export type EpisodeKind = (typeof EPISODE_KINDS)[number]

export type EpisodeSummary = {
  airDate: string
  contestants: string
  description: string
  id: string
  // Its clues are already downloaded, so a game starts right away
  isDownloaded: boolean
  kind: EpisodeKind
  number: number
  seasonTitle: string
}

export type EpisodesResponse = {
  episodes: EpisodeSummary[]
  total: number
}
