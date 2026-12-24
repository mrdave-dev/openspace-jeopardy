# OpenSpace Jeopardy (fork)

Multiplayer Jeopardy: a host runs a real episode from j-archive.com, contestants buzz in from their own devices. Fork of `robcmills/openspace-jeopardy`. How a game is played: `readme.md`. Ideas and known bugs: `todo.md`.

## Commands

Uses Bun (runtime, package manager, `bun:sqlite`), not Node. From the repo root:

- `bun install`
- `bun run dev`: server on http://localhost:3000, restarted on changes in `server/`; the client is rebuilt on changes in `client/src` (refresh the page, no hot reload)
- `bun run build`: client to `client/dist`, which the server serves
- `bun run test`: unit tests of the game rules, parser tests, and socket tests against a real server on ports 3994 to 3999 with a made up episode (`tests/seed.ts`), so without j-archive. Put new rules in files that don't import `socket.ts` or sounds, so they can be tested. Files run in separate processes (`--parallel`), as some open their own database
- `bunx eslint client/src server data types tests`: passes, keep it that way. Prettier runs through it (no semicolons, single quotes)
- `bunx tsc --noEmit`: 50 errors that came with upstream, mostly missing `import type`. Compare against that and add none

The tests don't cover React components: check those in a browser, as host and as contestant.

## Layout

- `server/`: Express and socket.io. `onGameEvents.ts` handles nearly all game actions, `socket-types.ts` types every event in both directions, and `loadEpisode.ts` downloads an episode when a game is created
- `client/src/`: React, React Router, Jotai. Socket events write to atoms through `jotaiStore` (`onSocketGameEvents.ts`), and components read the atoms. `hostActions.ts` lists everything the host can do (key, label, when), `runHostAction.ts` does it, and `getHostStep.ts` decides what the host should do next (Enter). The keys, buttons and help all come from these
- `data/`: the j-archive scraper and parser, and the SQLite database. Only the season lists (`data/seasons`) are committed. `database.sqlite` and `data/episodes` are gitignored and fill up as episodes are played
- `types/`: shared types. The server also imports types and constants from `client/src`

## Things to know

- Games in progress and sessions are only in memory (`*Store.ts`). A server restart ends every game, and games that nobody has open for 12 hours are deleted
- `episodeId` is j-archive's `game_id`, not the show number
- Records of what players got right and wrong are in the same database (`players`, `games`, `gamePlayers`, `responses`), and can't be downloaded again like the rest. `ruleResponse` (✓ and ✗) adds a ruling, and `saveGameRecord.ts` writes the whole game again after every ruling, score or undo. Totals are counted in `playerRecords.ts`, never stored. `ServerGame.id` stays the same when a game is restarted with another episode; `recordId` is what's in the database
- A player is their name, ignoring capitals (`getNameKey`), without a password: logging in with the name of someone who isn't connected continues their session
- Final Jeopardy: wagers are only accepted while the category is shown, and responses once the clue is
- Rounds are 1-3 on the board and 4 for Final Jeopardy. Columns and rows count from 0 in socket events and in `categories`, but from 1 in `clues`
- The host's client applies most actions locally, and the server sends them to the other sockets only (`socket.to`), because the host can have two windows open: the game and `/games/:gameId/host`. A new host action needs both paths
- Anyone can send any event. In `onGameEvents.ts`, start host events with `getHostedGame(gameId)`, and check that contestants act for themselves. Register handlers with `safeOn`, as an exception in a plain `socket.on` handler ends the process and every game. Validate input in anything new
- Wagers, responses, the episode id and a Daily Double's text are only for the host: send them to `getHostRoom(gameId)`, or use `getPublicGame.ts`. API requests are tied to a user by a cookie that is set when the browser connects (`browserId.ts`)
- Every request from the server to j-archive goes through `queueJArchiveRequest` (`server/jArchiveQueue.ts`): one at a time, 20 seconds apart (`data/fetchPage.ts`), and none for an hour after it refuses one, because it bans addresses. Never request it in tests
- j-archive doesn't label the kind of episode (celebrity etc.): `server/getEpisodeKind.ts` derives it from the season and description
- Buttons get their look from `root.css`: use `className="primary"` for the main action, and `button` for a link that looks like one
- Undo (`server/gameHistory.ts`) puts back a copy of the game from before a step. A new host action that should be undoable calls `startStep(label)` before its first event, and new game state has to be added to the snapshot
- Who buzzed in first is decided by the reaction time that each device measures (`buzzerClock.ts`), not by arrival: `server/buzzes.ts` asks the other devices (`buzzCheck`) before it decides. Reaction times come from the client, so someone can fake them
- Upstream has no license

## Git

`origin` is the fork, `upstream` the original. Pull requests go to the fork unless asked otherwise. To take in upstream's changes: `git fetch upstream && git merge upstream/main`.
