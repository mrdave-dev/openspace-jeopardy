import { join, resolve } from 'path'

// Absolute, so the scraper (run from the repo root) and the server (run from
// server/) find the same files.
export const SEASONS_PATH = join(__dirname, 'seasons')

// EPISODES_PATH lets a deployment keep downloaded pages outside the checkout.
export const EPISODES_PATH = process.env.EPISODES_PATH
  ? resolve(process.env.EPISODES_PATH)
  : join(__dirname, 'episodes')
