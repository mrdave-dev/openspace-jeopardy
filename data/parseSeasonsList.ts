import { readFileSync } from 'fs'
import { load } from 'cheerio'
import { insertSeason } from './insertSeason'
import { SEASONS_PATH } from './paths'
import type { Season } from '../types/Season'

export function parseSeasonsListHtml(html: string): Season[] {
  const seasons: Season[] = []
  const $ = load(html)
  $('table tr').each((_, tr) => {
    const season: Season = {
      id: '',
      title: '',
      airDate: '',
      gamesCount: '',
    }
    $(tr)
      .find('a')
      .each((_, a) => {
        const href = $(a).attr('href')
        if (!href) throw new Error('href not found')
        season.id = href.split('=')[1]
      })
    $(tr)
      .find('td')
      .each((i, td) => {
        const text = $(td).text()
        if (i === 0) {
          season.title = text
        } else if (i === 1) {
          season.airDate = text
        } else if (i === 2) {
          season.gamesCount = text
        }
      })
    if (season.id) seasons.push(season)
  })
  return seasons
}

export function parseSeasonsList() {
  const html = readFileSync(`${SEASONS_PATH}/list.html`, 'utf-8')
  for (const season of parseSeasonsListHtml(html)) insertSeason(season)
}
