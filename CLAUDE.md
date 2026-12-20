# OpenSpace Jeopardy (fork)

Multiplayer Jeopardy: a host runs a real episode from j-archive.com, contestants buzz in from their own devices. Fork of `robcmills/openspace-jeopardy`. How a game is played: `readme.md`. Ideas and known bugs: `todo.md`.

## Commands

Uses Bun (runtime, package manager, `bun:sqlite`), not Node. From the repo root:

- `bun install`
- `bun run dev`: server on http://localhost:3000, restarted on changes in `server/`; the client is rebuilt on changes in `client/src` (refresh the page, no hot reload)
- `bun run build`: client to `client/dist`, which the server serves
- `bunx eslint client/src server data types`: passes, keep it that way. Prettier runs through it (no semicolons, single quotes)
- `bunx tsc --noEmit`: 68 errors that came with upstream, mostly missing `import type`. Compare against that and add none

There are no automated tests. To check server behavior, script two `socket.io-client` connections (host and contestant) against a running server.

## Layout

- `server/`: Express and socket.io. `onGameEvents.ts` handles nearly all game actions, `socket-types.ts` types every event in both directions, and `loadEpisode.ts` downloads an episode when a game is created
- `client/src/`: React, React Router, Jotai. Socket events write to atoms through `jotaiStore` (`onSocketGameEvents.ts`), and components read the atoms. `useHostKeyBindings.ts` has the host's keyboard shortcuts
- `data/`: the j-archive scraper and parser, and the SQLite database. Only the season lists (`data/seasons`) are committed. `database.sqlite` and `data/episodes` are gitignored and fill up as episodes are played
- `types/`: shared types. The server also imports types and constants from `client/src`

## Things to know

- Games, scores and sessions are only in memory (`*Store.ts`). A server restart ends every game
- `episodeId` is j-archive's `game_id`, not the show number
- Rounds are 1-3 on the board and 4 for Final Jeopardy. Columns and rows count from 0 in socket events and in `categories`, but from 1 in `clues`
- The host's client applies most actions locally and ignores the echoed event (`getIsHost()`), so a new host action needs both paths
- The server doesn't check who sends an event: any client can act as host or change scores, and an exception in a handler can crash the process. Validate input in anything new
- Keep j-archive's 20 seconds between requests (`data/fetchPage.ts`)
- Upstream has no license

## Git

`origin` is the fork, `upstream` the original. Pull requests go to the fork unless asked otherwise. To take in upstream's changes: `git fetch upstream && git merge upstream/main`.
