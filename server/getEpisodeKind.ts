import type { EpisodeKind } from '../types/EpisodeSummary'

const SEASON_KINDS: Record<string, EpisodeKind> = {
  goattournament: 'champions',
  jm: 'champions',
  ncc: 'college',
  pcj: 'celebrity',
}

const DESCRIPTION_KINDS: [RegExp, EpisodeKind][] = [
  [/celebrity (jeopardy|invitational)/i, 'celebrity'],
  [/\b(teen|kids week|back to school week)\b/i, 'teens'],
  [/college championship/i, 'college'],
  [
    /tournament of champions|champions wildcard|invitational tournament|million dollar masters|battle of the decades/i,
    'champions',
  ],
]

/*
 * j-archive has no field for the kind of game, but its specials have their own
 * season, or say so in the description
 */
export function getEpisodeKind({
  description,
  seasonId,
}: {
  description: string
  seasonId: string
}): EpisodeKind {
  return (
    SEASON_KINDS[seasonId] ??
    DESCRIPTION_KINDS.find(([pattern]) => pattern.test(description))?.[1] ??
    'regular'
  )
}
