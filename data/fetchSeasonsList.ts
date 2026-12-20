import { fetchPage } from './fetchPage'
import { SEASONS_PATH } from './paths'

export async function fetchSeasonsList() {
  await fetchPage(
    'https://j-archive.com/listseasons.php',
    `${SEASONS_PATH}/list.html`,
  )
}
