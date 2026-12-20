import { categoryZoomAtom } from './categoryZoomAtom'
import { clamp } from './clamp'
import { jotaiStore } from './jotaiStore'

/*
 * The Board follows categoryZoomAtom. Can be called by host or contestant
 * so we can not include the socket emission
 */
export function zoomInCategories() {
  jotaiStore.set(categoryZoomAtom, 0)
}

export function zoomOutCategories() {
  jotaiStore.set(categoryZoomAtom, -1)
}

export function panCategories() {
  jotaiStore.set(categoryZoomAtom, (column) => clamp(column + 1, 0, 5))
}
