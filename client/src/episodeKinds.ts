import type { EpisodeKind } from '../../types/EpisodeSummary'

export const EPISODE_KIND_NAMES: Record<EpisodeKind, string> = {
  celebrity: 'Celebrity (easier)',
  teens: 'Teens & kids (easier)',
  college: 'College',
  regular: 'Regular',
  champions: 'Champions (harder)',
}
