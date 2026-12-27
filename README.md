# Hearthlands

![An island of villages at sunset, with the word Hearthlands above it](docs/gallery/evening-island.jpg)

A village-building island game you play online with friends in the browser (2–6 players), with **computer
players** for the seats nobody takes. The rules follow the classic Catan-style base game and its expansions;
the name and all artwork are original. The table is in 3D, a hand-painted wooden island you can turn and
zoom. A **How to play** mode teaches every mode through ready-made situations, and a **Game rules** book
documents every mode in full.

- **Backend:** Java 21 + Spring Boot (WebSocket, Jackson), built with Maven. The server owns all game
  rules, so clients cannot cheat.
- **Frontend:** React + TypeScript + Vite, the board drawn with the project's own small WebGL2 renderer (no 3D
  library), in Vietnamese and English.

## Gallery

All pictures are taken in the game itself, drawn by its own renderer.

<table>
  <tr>
    <td width="50%"><img src="docs/gallery/rivers.jpg" alt="A river under a bridge, between wheat fields and towers"><br><sub>Rivers: bridges across the wheat</sub></td>
    <td width="50%"><img src="docs/gallery/caravans.jpg" alt="An island seen from low above the sea, an oasis in its middle"><br><sub>Caravans: camels leave the oasis</sub></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/gallery/knights-and-islands.jpg" alt="Several islands with domes, castles and forests"><br><sub>Knights & barbarians on the islands</sub></td>
    <td width="50%"><img src="docs/gallery/six-players.jpg" alt="A large island with the villages of six players"><br><sub>A table for six</sub></td>
  </tr>
</table>

![The game screen: players on the left, the board in the middle, cards below](docs/gallery/game-screen.jpg)

## Quick start (only JDK 21+ needed)

```bash
cd server
./mvnw package                 # Windows: mvnw.cmd package
java -jar target/hearthlands.jar
```

The first `./mvnw` run downloads Maven, the Spring libraries and Node.js (to build the web client into
the jar), so the machine needs a network connection. Open http://localhost:8080, enter a name, press
**Create a room**, then send the invite link (`http://.../?room=CODE`) to your friends. Change the port
with the environment variable `PORT=9000`.

## Playing with friends over the internet

**Option 1 — run it on your machine and open a tunnel:**

```bash
java -jar server/target/hearthlands.jar
# in another terminal, pick one:
cloudflared tunnel --url http://localhost:8080      # brew install cloudflared
ngrok http 8080                                     # brew install ngrok
```

Send the https link the tool prints (with `?room=CODE`). WebSockets work through both.

**Option 2 — deploy with Docker** (Render, Railway, Fly.io…):

```bash
docker build -t hearthlands .
docker run -p 8080:8080 hearthlands
```

On Render: the repo ships a `render.yaml` (free plan, Singapore region). Open
https://render.com/deploy?repo=https://github.com/ggnohope/hearthlands (or Dashboard → **New** →
**Blueprint** → pick the repo), give the Render GitHub App read access to the repo, and press **Apply**.
The free plan sleeps after ~15 minutes without visitors (waking takes about a minute) and does not keep
rooms across a sleep or a deploy.

**CI/CD:** every push and pull request runs `.github/workflows/ci.yml` on GitHub Actions: build the client
(typecheck), run every server test, run a 6-player smoke test against the jar, then build the Docker image
and smoke-test it inside a 512 MB limit like Render's. A push to `main` is deployed by Render only when both
jobs are green (`autoDeployTrigger: checksPass`); on a red job the running version stays. Do not add
`paths-ignore` to the workflow: a commit without any check is never deployed by Render. A deploy in the
middle of a game loses that game.

**Quick multiplayer check** against any server (needs Node 22+): the script acts as 3 browsers that create
a room, join it, chat, start, play the whole setup round, roll the dice, drop a connection and rejoin, open
a seat in a second tab, then the host removes a player and the game plays on through their turn.

```bash
node scripts/smoke-multiplayer.mjs https://your-app.onrender.com      # add a player count at the end, e.g. 6
```

### Saved games

Each room is written to a file `data/rooms/CODE.jsonl` (the seed plus every action). When the server
restarts, rooms are replayed exactly and players reconnect to the same game. Change the folder with
`DATA_DIR=/some/path`, or turn saving off with `DATA_DIR=none`. When deploying, mount a persistent disk at
`/app/data` (a Docker volume, a Fly or Railway volume). Render's free plan has no persistent disk.
Empty rooms are deleted after 7 days (games in progress) or 1 day (lobbies and finished games).

## Development

```bash
cd server && ./mvnw spring-boot:test-run   # server on :8080, tops up everyone's resources for quick testing
cd client && npm install && npm run dev    # http://localhost:5173, proxies /ws to :8080
```

For a normal server (no free resources) use `./mvnw spring-boot:run`. Configuration lives in
`server/src/main/resources/application.properties`; the `PORT` and `DATA_DIR` environment variables
still apply.

Tests, with `./mvnw test` in `server/`:

- `GameSimulationTest`: random games through every combination of expansions, Seafarers scenarios and
  Traders scenarios; checks for errors, that no card is lost, and that replaying the save file yields the
  exact same state. One game per combination by default; run longer with `./mvnw test -Dsim.games=5`.
- `LessonsTest`: plays every tutorial lesson with its scripted moves (and tries every wrong quiz answer)
  to make sure no lesson gets stuck.
- `BotGamesTest`: whole games between computer players in every mode and with every number of seats; checks
  that no move is refused and no game gets stuck, that Normal beats Easy and that Easy beats the automatic
  moves of an empty seat. More games with `./mvnw test -Dbot.games=5`.
- `RoomBotsTest`: computer players in a room: adding and removing them, who can be host, their pace, the pause
  when nobody is watching, and a restart in the middle of a game.
- `GameSocketHandlerTest`: starts a real server on a random port and talks to it over WebSocket like a
  browser.

Client side: `npm run typecheck`.

Browser check of the whole interface (desktop, phone portrait and phone landscape), ending with whole games
against computer players: `node scripts/ui-check.mjs` with the server and the dev client running (see the
script header).

The pictures on cards and buttons, and the still pictures, are rendered from the board's own models. After
changing a model in `client/src/board3d/models`, redraw them with `node scripts/render-sprites.mjs` (dev client
running).

Where the client keeps what: `board3d/` draws the board ([docs/3d-mode.md](docs/3d-mode.md)), `features/` has the
pages, `art/` the icons, card pictures and the narrator, `styles.css` the interface's look.

## How to play (tutorials)

The **How to play** button on the home page opens the lessons, grouped by mode. Each lesson runs on a
real server table with a few computer players (who only roll "quiet" dice and pass, unless the lesson
needs them to act), set up for exactly the situation being taught and with scripted dice. Granny Owl explains, highlights what to press on the board and in the interface,
blocks off-topic moves with a hint, asks a few multiple-choice questions (answers shuffled), and offers a
"Show me" button when you are stuck. Finished lessons are ticked.

| Mode | Lessons |
| --- | --- |
| The basics | The island · Placing your first settlements · Building · The robber and the 7 · Trading · Development cards · Titles and winning |
| 5–6 players | The special building phase |
| Seas & islands | Ships and new islands · Gold, moving ships, the pirate · The scenarios (revealing fog) |
| Knights & barbarians | Commodities and city improvements · Knights · The barbarian ship · Progress cards |
| Traders: variants | Fishermen · Harbormaster, friendly robber, event cards |
| Traders: scenarios | Rivers · Caravans · Barbarian attack |

To add a lesson: write a `Lesson` in `server/src/main/java/com/hearthlands/tutorial/*Lessons.java` (set up
the position with `Stage`, then chain `info` / `quiz` / `act` steps), add it to that class's `all()` list,
and run `./mvnw test` so `LessonsTest` plays it.

## Game rules

The home page has a **Game rules** button that opens the full rules book: every mode with its components
and counts, all cards with their effects, the complete rules and a list of edge cases. During a game, the
**Rules** button in the top bar (in the ☰ drawer on phones) opens a quick reference limited to the modes
that table uses. The content lives in `client/src/features/rules/content.ts` and is written from the server
code, which is the source of truth for every count and edge case.

## Computer players

In the lobby the host fills free seats with **Add computer player** (up to six at the table), picks a level for
each, and can take one away again. One person and one computer player are enough to start.

- **Normal** plays like a sensible casual player: it weighs numbers and resources when it settles, saves for what
  it wants next, uses harbors, cards, knights and the robber with a purpose, and now and then makes a fair offer.
- **Easy** has the same rules in its head but counts worse, plans less far and makes mistakes. It never offers a
  trade itself.
- They play every mode and every scenario, and make every choice a player can be asked to make.
- They know only what a person in that seat would see: the brain gets the same view of the table that the server
  sends to that seat's browser, and answers with the same messages.
- They take a second or two per move, and stop when nobody is connected.
- They are marked with a small robot in the lobby, on the player panel, in the log and in trade offers. A computer
  player is never the host, and nobody can take over its seat.

The code is `server/src/main/java/com/hearthlands/bot`: `Brain.decide(view, now)` returns one action, `Traits` holds
the numbers that make a level. `Room.playBots` gives each its turn and records every move like anyone else's, so a
saved game replays without asking the brain again. A move that the rules refuse is replaced by the automatic move
an absent player would get.

## At the table

- **Move preview:** the spots you can pick are marked on the board in your colour; hovering one shows a
  see-through preview of the piece (settlement, road, city, wall, knight, robber…) and what it would bring. On
  a touch screen the first tap shows the piece and a button confirms it. Tutorials light only the spot that
  matters.
- **Details:** resting the pointer (or long-pressing on a phone) on a tile, corner, building or harbor shows
  its resource, number and odds, who built what, and which numbers a corner touches. Cards, build buttons
  (cost and what is missing), development and progress cards and player stats have tooltips too.
- **Rolling:** the dice tumble, tiles with the rolled number flash (a tile the robber blocks flashes dark),
  then each resource card flies from the tile to its receiver: to the right card in your hand, or to
  another player's row. The number on a card only goes up when the card lands. With "reduce motion" set,
  only the tiles light up and no cards fly.
- **Secret cards:** a development or progress card you receive is shown large in the middle of the
  screen, then flies into your hand (it waits in a dashed slot until it lands). A stolen, taken or given
  card flies from the loser's hand to the taker, with a line saying what it was. Only the two players
  involved see it: the server names the card to them alone (`notes` in each player's own view), everyone
  else only reads in the log that it happened.
- **Robber or pirate:** when a 7 (or a Knight card) lets you move either the robber or the pirate, you
  first pick which one, then only land or only sea tiles light up; "Change" goes back to the choice.
- **Cards and improvements:** every development and progress card has its own ink medallion and a band in
  its track colour. Each improvement track shows its five city buildings, the level-3 ability and the
  metropolis levels; player cards show each track as a badge with its level.
- **Metropolises:** each Knights & barbarians track has its own style: trade is a guildhall with a golden
  dome, politics a castle with council banners, science an observatory with a telescope.
- **Sound:** dice, placing pieces, improvements, trades, the robber, barbarians, your turn, victory; the
  background music follows the game phase (setup, normal, barbarians close, someone about to win). All
  synthesized with Web Audio (`client/src/shared/sound.ts`), no audio files. The speaker button (top right, in
  the ☰ drawer on phones, or on the home page) switches effects and music and sets their volumes separately,
  and holds the graphics level; all remembered on this device.
- **Custom layout:** drag the edges between the board and the side columns, or between the players panel
  and the log, to resize (double-click resets). **Customize layout** (the grid button in the top bar)
  lets you drag panels to reorder them or move them between the left and right columns; each panel also
  has move buttons for keyboard use, and **Reset** restores the default. Everything is remembered on this
  device. Big screens (from ~1700 px) get larger cards and text.

## Playing on a phone

The interface picks a layout from the screen size (`client/src/shared/useLayout.ts`):

- **Phone upright** (and portrait tablets): status bar and ☰ button on top, a strip with every player in
  view, even six on a small phone (name, then points and cards; tap for details), the board in the middle,
  cards and build buttons at the bottom. Log, chat, players, the barbarian ship and city improvements
  live in the ☰ drawer (with a dot for new messages).
- **Phone sideways:** the board on the left, the controls column on the right; the room above the hand
  shows the latest log lines (tap for the whole log), more of them with the hand folded.
- **Board size:** upright, drag the grip under the board upwards to shrink the board and open a panel
  tray beneath it (players, log, barbarians, improvements behind tabs), or down again to give the board
  the room back. Sideways, drag the grip at the board's right edge to trade board width for the controls
  column. Double-tap a grip to reset; sizes are remembered per orientation. The hand can also be folded
  to a single row (resource counts and the main button) with the fold button; it stays open during setup
  and while you pick a spot on the board.
- **Customize layout** in the ☰ drawer: reorder the drawer panels with ↑/↓ buttons and pin up to two
  panels (barbarians, the leader, the log) as small chips over the board.
- **Build buttons** always show their cost (one icon per resource, with a count). Up to four kinds sit in
  one row with their names; five or more (ships, bridges, knights, walls), or a narrow screen, take two
  rows, with the name where it fits. A long press shows name, cost and what is missing. While a piece or
  card is being placed, Cancel takes Trade's place, so the board does not jump.
- Pinch (or the +/− buttons) zooms the board, dragging pans it; corner, edge and tile touch targets are
  enlarged on touch screens; the board is cropped to the land so no space is wasted on empty sea.
- Touch targets are at least 44 px; small buttons (zoom, steppers, close, fold) get an invisible margin
  that takes the tap too. A long press shows a tooltip, not the browser's menu, and a swipe down at the
  table never reloads the page.
- Dialogs (discard, pick resources, trade…) slide up from the bottom as sheets; the tutorial guide folds
  away and scrolls to the button to press. Focus moves into a dialog, and Escape closes one that can be
  closed.
- Held sideways, the home page puts the picture beside the name field, so the buttons are on the first
  screen.
- The lobby has a sticky "Start" bar at the bottom for the host.

## What is in the game

| Lobby option | Corresponds to | Contents |
| --- | --- | --- |
| (always) | Base game | Two snake-order setup rounds, dice, robber, discarding on a 7, roads/settlements/cities, development cards, largest army, longest road (cut by opponents' buildings), 3:1/2:1 harbors, trading with the bank and with players |
| 5–6 players (on automatically with enough players) | 5–6 Player Extension | 30-tile board, more cards and resources, special building phase |
| Seas & islands | Seafarers | Ships, moving open ships, the pirate, gold fields, trade routes counting ships. 5 scenarios: New shores, Four islands, Fog islands (tiles revealed as you build towards them), Through the desert, New world (randomly generated) |
| Knights & barbarians | Cities & Knights | Commodities, 3 improvement tracks of 5 levels, metropolises, 3-level knights (activate, promote, move, chase the robber, displace weaker knights), the barbarian ship and event die, city walls, all 54 progress cards |
| Fishermen, Harbormaster, Friendly robber, Event cards | Traders & Barbarians | Lake + fishing grounds + fish tokens + the old boot; harbormaster bonus; no robbing players with few points; drawing cards instead of rolling, with 8 events |
| Traders scenarios | Traders & Barbarians | **Rivers** (bridges, gold, wealthiest/poorest), **Caravans** (oasis, wool/grain votes leading camels), **Barbarian attack** (barbarians landing, knights on roads, prisoners, its own 26-card deck) |

Expansions can be switched on and off freely and combined. The three Traders scenarios are played with the
base game (including 5–6 players) and the variants. The points needed to win are computed from the options;
the host can change them.

Trading: the player whose turn it is may offer to everyone or to one player; anyone else cannot open a
trade, but may accept, decline or counter an open offer from the active player that is meant for them.
Accepting an offer sent to you alone trades at once. Each offer has a clock (30 seconds by default; the
host picks off, 15, 30, 45 or 60 seconds in the lobby): a bar drains on the offer card, turns red with a
soft tick in the last 5 seconds for those who can still answer, and at zero everyone who has not answered
counts as declining. With no yes the offer closes; if someone accepted, the offerer can still confirm, but
answers and counters are closed. The room keeps the clock and logs the timeout, so a restart replays it.

When a card or situation needs a player's choice (discarding, Spy, Wedding, a knight retreating, a city
pillaged…), that player has a time limit (90 seconds by default, set in the lobby). When it runs out, or
the player has been offline for more than 15 seconds, the server picks for them so the table never gets
stuck.

Connections: a seat belongs to a token kept in the browser, so a reload, a dropped network or a phone that
slept puts the player back in the same seat. The page pings every 20 seconds, reconnects when the server
goes quiet for 45 seconds, and checks the link at once when the tab comes back or the network returns
(phones often keep a dead socket that still says open). Opening the same seat in a second tab or device
moves it there; the first page says so and offers "Play here" instead of fighting for the seat. When the
table is gone (the server restarted without saved rooms), the page goes back home and says why.

While a player is away on their own turn the table waits for them, and the status bar says so. The host
can remove a player at any time: in the lobby the seat just goes; in a game the seat stays (pieces and
cards remain on the board), the server rolls, ends the turn and makes every choice for it, and that seat
can no longer win. A removed player's link no longer gets them back in. A host who has been offline for
30 seconds hands the room to the first player still connected.

### Where the game still differs from the original rules

- The Seas & islands scenario maps are adaptations, not copies of the printed maps; harbors sit in the
  starting area.
- Caravans: the "majority parties agree on the spot" step is replaced by: the most votes picks, and a tie
  is decided by the player who just ended their turn.
- Barbarian attack: the mix of the 26 cards (14 Knighthood, 4 Black knight, 4 Treason, 4 Intrigue) is our
  own; knights still standing on the castle at the end of a turn step out to the nearest free edge.
- Gold is only used to buy resources (2 gold = 1 card, twice per turn) and cannot be traded at harbors yet.
- Event cards (except "Good neighbors") resolve by themselves; the original "Traders & Barbarians" scenario
  and the 2-player rules are not included.
- Rulebook gaps decided by this game: with Seas & islands plus Knights & barbarians, the pirate can move
  before the first barbarian attack (the robber cannot); a city pillaged while all five settlements are on
  the board still becomes a settlement, so the player has six until one is upgraded.
