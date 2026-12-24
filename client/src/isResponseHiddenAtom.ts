import { atomWithStorage } from 'jotai/utils'

/*
 * Whether the host page hides the correct response, from someone next to the
 * host. Read at once, or it would show for a moment when the page loads
 */
export const isResponseHiddenAtom = atomWithStorage(
  'isResponseHidden',
  false,
  undefined,
  { getOnInit: true },
)
