<img src="client/src/assets/jeopardy-logo.png" width="50%" />

Jeopardy web app is a web-based implementation of the [Jeopardy!](https://en.wikipedia.org/wiki/Jeopardy!) game.
Free to play, open-source, no adds and multiplayer.
It is designed to be played with friends, family, or colleagues on a video call, in addition to the web app.

Thanks to [j-archive.com](https://j-archive.com/) for the episode questions and clues.

## How to Play

### Setup

- Host creates a new game in https://jeopardyweb.app/lobby
- Host selects an episode from j-archive.com
  + Filter by type (celebrity and teen games are easier), or search by contestant, year or season
  + "Play a random one" picks from the episodes that match
  + A link from j-archive also works as a search: https://j-archive.com/showgame.php?game_id=1234
  + "Check for new episodes" adds the ones that aired since the last time. It only asks j-archive for seasons with new games, 20 seconds apart, and at most every 6 hours
  + Clues are downloaded the first time an episode is played, which can take up to a minute
  + Host screens episode questions for appropriate content
  + Some episodes may be missing questions or require missing visual/audio/video clues
- Host joins the same game from another device or in another window
  + The "Correct responses" link next to the board opens the host page, `/games/{game_id}/host`
  + The host page shows the correct response to each clue, and has all of the host's controls, so it also works as a remote control on a phone. Don't share it on the video call
  + On another device or browser, login with the same username. It asks for the session id, which is at the bottom of the host page
- Host creates a video call and invites contestants
- Host sends the game url to contestants
  + `/games/{game_id}/lobby`
- Host waits for all contestants to join video call and game lobby

### Managing games

- "Manage game", at the bottom of the host's panel, has "New game, same players" (choose another episode, scores start at $0) and "End game", which sends everyone back to the lobby
- The host can also end a game from the lobby
- Anyone can go back to the lobby, and join the game again later

### Player records

- "Player records" in the lobby shows everyone's wins, accuracy and winnings. Click a name for their games, the clues they answered, results by category, and the categories they swept (every clue right in one game)
- There are no passwords: a player is their name, in any capitals. Log in with the same name every time, on any device. If that name is still logged in somewhere else, close it there first
- Every ✓ and ✗ counts, and undoing one takes it back. Wins and winnings only count for games that were finished, and playing alone isn't a win

### Host controls

The panel next to the board (and on the host page) always says what to do next. **Enter** does the suggested step, so most of the game can be hosted with Enter and the judging keys. Every button shows its key, and **?** lists them all:

| Key | Action |
| --- | --- |
| Enter | Do the suggested next step |
| v | Reveal the dollar values |
| c | Zoom in on the categories |
| → | Next category |
| shift + c | Zoom out to the whole board |
| a | Pick a random contestant to choose a clue |
| space | Open the buzzers, or start the 5 seconds to answer |
| y / x | Correct / incorrect response |
| esc | Close the clue |
| u | Undo the last step: a ruling, a score change, opening or closing a clue, or changing rounds (also ctrl + z) |
| shift + u | Redo (also ctrl + shift + z) |
| h | Hide or show the correct response on the host page, for when someone sits next to you |
| m | Play the Final Jeopardy music |
| n / p | Next / previous part of the game (asks first if the round isn't finished) |
| r | Reload the page |

Click a contestant's name to make them active, and their score (✎) to correct it.

If you gave a clue to the wrong contestant, press "u": the score is taken back and the clue opens again. Then click the right contestant's name, and press "y".

### Game Play

- Host starts the game by advancing to the next game state (video intro)
  + Host can do this by pressing "n" key
  + `/games/{game_id}/video`
  + Once video finishes, game state automatically advances to the next state (jeopardy round)
- Host welcomes contestants and explains the rules
- Host reveals the money values on the board by pressing the "v" key (reVeal)
- Host reveals the categories one-by-one
  + press the "c" key will zoom in on the first category
  + press Enter (or click on the category) to reveal it and read aloud
  + press the right arrow key to advance to the next category
  + after revealing last category, press the "shift + c" key to zoom out
- Host randomly selects a contestant to go first by pressing the "a" key (Activate)
- The active contestant has a white outline in the contestants list

### Clues

- The active contestant chooses a category and value for the next question and tells the host.
- Host reveals the clue by clicking on the tile.
- Host reads the clue aloud.
- While the clue is being read, all contestant buzzers are not yet enabled (orange).
- Once host finishes reading the clue, they will start the host timer by pressing spacebar.
- Once the host timer starts, all contestant buzzers are enabled (green).
- If contestants buzz in before buzzers are enabled, they will be penalized with a 500ms timeout. Their buzzer will turn red and be disabled for 500ms, after which it will become enabled again and turn green. This discourages button mashing.
- The first contestant to buzz in by clicking their buzzer button in the bottom right or pressing the space bar becomes the active contestant. First means the shortest time between the buzzer turning green and the press, as measured on each contestant's own device, so a slow connection or phone is no disadvantage. After the first buzz, the server waits for up to a second for a faster one that's still on its way.
- While it's someone else's turn, the buzzer says so ("Dana is answering"), and pressing it does nothing.
- Once clue has been read
  + if there is an active contestant
    * host prompts for an answer by speaking that contestants name 
    * host then starts the contestant timer by pressing spacebar
    * contestant has 5 seconds to respond
    * if the contestant responds correctly, host awards points by clicking the correct button (✓), and play continues with that contestant choosing the next category and value
    * if the contestant responds incorrectly or their timer runs out, host detracts points by clicking the incorrect button (x), the host timer is automatically started, and any contestant can buzz in to become the active contestant and respond.
    * if no contestant buzzes in after an incorrect response, and the host timer runs out, host speaks correct response orally to all and play continues with the previous active contestant choosing the next category and value (activated automatically by closing the clue)
  + if there is no active contestant
    * if no contestant buzzes in and host timer expires, host speaks correct response orally to all and play continues with the previous active contestant choosing the next category and value (activated automatically by closing the clue)

### Daily Double

- When a contestant chooses a clue that is a daily double
  + contestant can wager up to their current score, or up to the highest value on the board if that's more
  + as soon as contestant submits their wager, clue is automatically revealed
  + host reads the clue aloud and starts the contestant timer
  + active contestant must respond within 5 seconds
  + if the contestant responds correctly, host awards the wagered points by clicking the correct button (✓)
  + if the contestant responds incorrectly or their timer runs out, host detracts the wagered points by clicking the incorrect button (x)
  + play continues with the active contestant choosing the next category and value

### Double Jeopardy

- Once all clues have been revealed in the jeopardy round, host advances to the double jeopardy round
- Game play is the same as first round, but clues are worth more and there are two daily doubles

### Triple Jeopardy

- Some episodes (mostly Celebrity Jeopardy) have a third board round; the game only includes it when the episode does
- Once all clues have been revealed in the double jeopardy round, host advances to the triple jeopardy round
- Game play is the same as double jeopardy, with higher clue values

Board values come from the episode itself (they vary by era and show), so a round's values match what aired.

### Final Jeopardy

- When all clues have been revealed in the last board round, host advances to the final jeopardy round (if the episode has one)
- Host reveals the final jeopardy category by clicking on the tile
- Contestants wager none, some or all of their current score. With $0 or less they still play, for $0
- Once everyone has wagered, host reveals the final jeopardy clue by pressing Enter (or clicking on the tile). Host can also reveal it sooner with the button: whoever hasn't wagered plays for $0
- Host reads the clue aloud, and then starts the 30 second music clip ("m")
- Contestants enter their response. Their wager can't be changed anymore
- Once the 30 second music clip finishes, the responses are collected automatically
- Contestants that submitted a response are marked "response in"
- Host starts with the lowest scoring contestant and reveals their response and wager by pressing Enter (or clicking on their name)
- If their response is correct, host awards the wagered points
- If their response is incorrect, host detracts the wagered points
- Host continues revealing responses and wagers for each contestant and awarding or detracting points
- Once all responses have been revealed and points awarded or detracted, game is finished

