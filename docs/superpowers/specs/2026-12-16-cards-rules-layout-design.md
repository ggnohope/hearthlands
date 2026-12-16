# Card art, improvement tracks, rules reference and custom layout — design

Date: 2026-12-16 · Status: draft for review

## Goal

Make the Cities & Knights parts of the game readable at a glance, give every mode a proper rules
reference, and let players arrange the game screen on desktop and mobile. Also move the project's
documentation to English.

Game text (UI strings, tutorial lessons, theme names) stays bilingual Vietnamese/English as today.
Only documentation becomes English-only.

## Scope

| # | Workstream | Summary |
|---|---|---|
| W1 | Docs to English | Translate `README.md`. |
| W2 | Card art + `GameCard` | Ink icon for each of 30 cards (25 progress, 5 development). One horizontal card component. |
| W3 | Improvement tracks | Track glyphs, 15 building glyphs and names, new improvements panel. |
| W4 | Player card | Stat chips and per-track level badges. |
| W5 | Robber / pirate picker | Explicit "move robber / move pirate" choice on a 7 or a Knight card when both are possible. |
| W6 | Rules | In-game quick reference (modal) and a full rules book page from Home. |
| W7 | Custom layout | Drag-and-drop panels on desktop, a mobile layout following touch UX practice, behind a "Customize layout" mode. |

Applies to every workstream: each UI change must work in all three layouts (`desk`, `tall`, `wide`
from `useLayout`), in both themes (fantasy, flat), with touch and mouse, and in both languages.

### Out of scope

- Server rule changes. W5 is client-only. Wall rules already match the official rules (see Appendix A).
- Per-theme redraws of the new art. One shared set is coloured from theme variables; a theme may
  override it later.
- Accounts or server-side storage of layout preferences.

## Architecture

**Chosen: shared art routed through the theme layer, rules content as typed data.** Two
alternatives were rejected:

- Per-theme art for 30 cards, 15 buildings and 3 tracks: twice the work for little gain.
- Markdown rules files: these lose the links to card art and need a markdown renderer dependency.

New and changed files:

```
client/src/theme/cards.tsx          CardArt (30 card glyphs), TrackGlyph (3), BuildingGlyph (15)
client/src/theme/art.tsx            re-exports the above (game code keeps drawing only through art.tsx)
client/src/theme/types.ts           optional Theme.cardArt override hook (not implemented by themes yet)
client/src/theme/Gallery.tsx        adds cards, tracks and buildings to /?gallery
client/src/features/game/cards.ts   CardId union, PROGRESS (id → track, count), DEV (id → count); moved out of Dock.tsx
client/src/features/game/GameCard.tsx   horizontal card component
client/src/features/game/Panels.tsx     new ImprovementsPanel and PlayersPanel
client/src/features/game/RobberPick.tsx robber/pirate choice sheet
client/src/features/rules/content.ts    bilingual rules data, per mode
client/src/features/rules/RulesQuick.tsx  in-game modal
client/src/features/rules/RulesBook.tsx   full page (from Home)
client/src/features/game/layout/        layout model, store, desktop drag-and-drop, mobile settings
client/src/shared/i18n.ts           new UI keys only (button labels, building names, card names already exist)
```

Card ids are a TypeScript union. `CardArt`, the rules content and the i18n keys are typed as
`Record<CardId, …>`, so a card missing art or rules text fails `npm run typecheck`. Card counts in
`cards.ts` are copied from `Game.java` (`PROGRESS_COUNT` and the development deck). Each count
carries a comment naming that source.

## W1 — Docs to English

- Translate `README.md` fully, keeping its structure, commands and links.
- `client/src/theme/README.md` is already English. A repo scan found no other Vietnamese
  documentation or code comments.
- Keep Vietnamese in `i18n.ts`, the tutorial lessons (`server/.../tutorial/*`), the theme `name`,
  `blurb` and `narratorName`, and the default learner name `"Bạn"` in `TutorialRoom.java`. The
  Vietnamese example strings in the `Lesson.java` Javadoc show game text and stay.

## W2 — Card art and `GameCard`

### Art

- 30 glyphs, each in a 24-unit box like the resource icons. Ink outline (`var(--ink)`), at most
  2–3 fills from the theme palette.
- Development cards: knight, vp, roadBuilding, yearOfPlenty, monopoly.
- Progress cards, by track:
  - Science: alchemist, inventor, crane, engineer, irrigation, medicine, mining, printer, roadBuilding, smith
  - Trade: commercialHarbor, masterMerchant, merchant, merchantFleet, resourceMonopoly, tradeMonopoly
  - Politics: bishop, constitution, deserter, diplomat, intrigue, saboteur, spy, warlord, wedding
- `roadBuilding` exists as both a development card and a science card. They share one glyph and
  are told apart by the card's band colour.

### `GameCard` (horizontal)

```
┌───────────────────────────────────┐
│▌ ╭─────╮  Card name            ⚑ │   ▌ band in track colour (development cards: purple)
│▌ │ art │  One-line effect text    │   ⚑ track glyph in the corner
│▌ ╰─────╯                          │
└───────────────────────────────────┘
```

- Props: `id`, `kind: 'dev' | 'progress'`, `count?`, `fresh?` (bought this turn), `disabled?`,
  `onClick?`, `size: 'full' | 'compact' | 'mini'`.
- `full` (desktop hand, rules): medallion, name and description.
- `compact` (`tall`/`wide` hand): medallion and name. The description moves to the tooltip, and on
  touch to a long-press popover, because touch has no hover.
- `mini` (rules grids, player-card hints): medallion only, with an accessible name.
- States: playable (lift on hover or focus), disabled (desaturated, still readable), fresh
  ("new" ribbon), ×n count badge.
- It is a real `<button>` with a visible focus ring. The touch target is at least 44×44 px.
- Used in: the `Dock` hand, `ProgressPickDialog`, `ProgressDiscardDialog`, `TakeProgressDialog`,
  and the rules pages.

## W3 — Improvement tracks

### Identity

| Track | Colour | Glyph | Levels 1–5 (vi / en) |
|---|---|---|---|
| Trade | yellow | scales | Chợ / Market · **Nhà buôn / Trading house** · Phường hội / Merchant guild · Ngân hàng / Bank · Sở giao dịch / Exchange |
| Politics | blue | banner | Toà thị chính / Town hall · Đền thờ / Temple · **Pháo đài / Fortress** · Nghị viện / Parliament · Đại nghị viện / High assembly |
| Science | green | flask | Tu viện / Abbey · Thư viện / Library · **Cống nước / Aqueduct** · Nhà hát / Theater · Đại học / University |

Level 3 (bold) keeps the ability names the game already uses (`track.*.ab`).

### Improvements panel

```
⚖ TRADE                     [+1 ▤]
  [⌂][⌂][☆][♛][♛]
  Not built yet

⚗ SCIENCE                   [+3 ▤]
  [■][■][☆][♛][♛]
  Library (level 2) → next: Aqueduct — if a roll gives you nothing, take 1 resource
```

- Header row: track glyph, track name, improve button showing the cost (commodity icon × n; Crane
  discount applied as today).
- Five building tiles: built tiles are filled in the track colour with the building glyph; unbuilt
  tiles are outlined. Level 3 has a star ring (ability). Levels 4–5 carry a crown mark (metropolis
  levels). When someone holds that track's metropolis, a dot in their colour shows on the tile.
- Status line: current building name, then the next level's name. When the next level is 3, it
  also shows the ability text.
- Each tile has a tooltip with the building name, level, and either the ability (level 3) or the
  metropolis rule (levels 4–5).
- Narrow column or `compact` layout: tiles shrink to 22 px and the status line wraps. The improve
  button never truncates its cost.

## W4 — Player card

```
● ggnohope (you)                 7/13
╭────╮ ╭────╮ ╭────╮ ╭────╮
│▯ 4 │ │═ 1 │ │⛉ 0 │ │◆ 2 │      stat chips: icon + number, tooltip with label
╰────╯ ╰────╯ ╰────╯ ╰────╯
(⚖ 0) (⚑ 0) (⚗ 2)                 track badges: track glyph + level 0–5
```

- Stat chips: rounded, `--paper-sunk` background, icon and bold number. Shown: cards; dev cards
  and knights played (base game only); road length; strength and progress cards (C&K only); fish,
  gold and prisoners when present. Tooltips stay as today.
- Track badges (C&K only): a round badge filled with the track colour, the glyph and the level
  number. Level 0 is outlined and muted. A crown overlays the badge when that player owns the
  track's metropolis. The tooltip gives the building name and level.
- Titles (longest road, largest army, harbormaster, defender ×n, wealthiest, poorest, old boot)
  become small ribbons in the same style. Negative titles (poorest, old boot) use the muted style.
- `PlayerStrip` (the one-line summary on phones) is unchanged except that it uses the new chip
  icon for cards.

## W5 — Robber / pirate picker

Current behaviour: one step. Land hexes and sea hexes light up together; tapping a land hex moves
the robber and tapping a sea hex moves the pirate.

New behaviour (client only; the server action stays `{type: 'robber', hex, victim}`):

1. When a `robber` task has both `robber` and `pirate` flags, and both hex lists are non-empty, show
   a `RobberPick` sheet with two large buttons: Robber art + "Move the robber" and Pirate art +
   "Move the pirate". Each button has a one-line hint: robber blocks a land tile and steals from a
   building next to it; pirate blocks ships and steals from a ship next to it.
2. After the choice, only land hexes (robber) or only sea hexes (pirate) are targets. The status
   line names the chosen piece, and a "Change" button returns to step 1.
3. When only one of the two is possible (for example C&K before the first barbarian attack, when
   only the pirate can move), skip the sheet.
4. This applies to every task source that sets both flags: a 7 and the Knight development card.
   Knight chase and Bishop never move the pirate, so they skip the sheet.
5. The task timer keeps running. If it runs out, the server picks as it does today.

Hexes are classified as land or sea from the board terrain on the client.

On `tall`/`wide` layouts the sheet is a bottom sheet over the hand. On desktop it is a small
dialog anchored at the top of the board, so it does not cover the board.

Tutorial: the `SeaLessons` step "This time move the pirate" (around line 199) changes to "Press Move
the pirate, then choose a sea tile next to an opponent's ship". Its focus first targets the picker's
pirate button (new `data-tut="pick-pirate"`), then the sea hexes. Its `Want` stays the same. The
server test `LessonsTest` must stay green.

## W6 — Rules

### Content model (`features/rules/content.ts`)

```ts
type Txt = { vi: string; en: string };
interface ModeRules {
  id: ModeId;                    // base | big | seafarers | scn.* | citiesKnights | fishermen | harbormaster
                                 // | friendlyRobber | eventCards | specialBuild | rivers | caravans | barbarianAttack
  title: Txt;
  summary: Txt;                  // one sentence
  components: { art: ArtRef; name: Txt; count: string; what: Txt }[];   // pieces, cards, tokens added
  cards?: CardId[];              // card lists rendered as GameCard grids, grouped by track
  quick: Txt[];                  // 3–6 bullets: what differs from the base game (in-game modal)
  full: { heading: Txt; body: Txt[] }[];    // complete rules (book only)
  edgeCases: { q: Txt; a: Txt }[];          // book only
  lesson?: string;               // tutorial mode id to link to
}
```

- `isActive(mode, settings)` decides which modes apply to a table, using the same `Settings` the
  server sends (`seafarers`, `scenario`, `citiesKnights`, `tbScenario`, `fishermen`,
  `harbormaster`, `friendlyRobber`, `eventCards`, `specialBuild` with 5–6 players).
- Source of truth for the content is this game's server code, not memory of any printed game. Each
  `count` and each edge case is checked against `Game.java`, `MapGen.java` or `Settings.java`.
  Examples: the fish deck is 11×1, 10×2, 8×3 plus the old boot; progress decks are 18 cards per
  track; the development deck is 14/5/2/2/2 (20/5/3/3/3 at 5–6 players); walls follow Appendix A.
- The two cases the official rulebook does not cover are documented as house rules:
  1. With Seafarers + C&K, the pirate can move before the first barbarian attack.
  2. A city pillaged while all 5 settlements are on the board still becomes a settlement, so the
     player has 6 and cannot build another until one is upgraded.

### In-game quick reference (`RulesQuick`)

- Entry: a book-icon "Rules" button in the top bar on desktop, and a "Rules" row in the drawer on
  phones.
- Shows tabs only for modes active at this table. Base is always first, then expansions, then
  variants.
- Per tab: summary, component list (art, name, count, what it does), quick bullets, and card grids
  (`GameCard size="mini"`; tapping a card shows its full text).
- Desktop: modal dialog, about 720 px wide, scrollable body, Esc and backdrop close it. Phones:
  full-screen sheet with a sticky header and tabs that scroll horizontally.
- It does not pause or block the game. Task dialogs still open on top of it when a task arrives.

### Rules book (`RulesBook`)

- Entry: a "Game rules" button next to "Learn to play" on Home, and a link from the tutorial menu.
  App state gains a `reading` view next to `learning`, with no router dependency.
- Layout on desktop: a sticky side navigation listing every mode, grouped Base / Expansions /
  Traders scenarios / Variants, with the content on the right.
- Layout on phones: the navigation becomes a select-style header; content is one column.
- Each mode page has: summary, components, card grids with full text, full rules sections, an edge
  cases accordion, and a "Learn this mode" link to the matching tutorial.
- The language follows the current UI language; the Prefs control is in the corner as on Home.

## W7 — Custom layout

### Shared model

```ts
type PanelId = 'players' | 'log' | 'dice' | 'barbarian' | 'improvements' | 'note';
interface DeskLayout { left: PanelId[]; right: PanelId[] }        // order = top to bottom
interface PhoneLayout { pinned: PanelId[]; drawer: PanelId[]; handMini: boolean }
interface LayoutPrefs { v: 1; desk: DeskLayout; tall: PhoneLayout; wide: PhoneLayout }
```

- Stored in `localStorage` under `hl.layout` per device. Sizes stay in `hl.panels` (existing
  `usePanels`). A damaged or old value falls back to defaults, the same pattern `usePanels` uses.
- Panels that do not exist in a game (for example `barbarian` without C&K) are skipped when
  rendering. They keep their saved slot, so the layout comes back in a C&K game.
- The hand and action dock, the board, the top bar and the coach (tutorial) are fixed and never
  movable.
- Customize mode is entered with a "Customize layout" button: in the top bar on desktop, and in the
  drawer header on phones. It is hidden in tutorials, where the coach expects the default layout.
  Leaving the mode (with "Done" or Esc) saves. "Reset to default" restores the defaults for the
  current layout type only.
- Defaults reproduce today's screen exactly:
  - Desk: left = dice, barbarian, improvements, note (C&K); right = players, log. Without C&K the
    dice stay floating on the board, as today.
  - Phones: pinned = dice; drawer = barbarian, improvements, players, log. The barbarian distance
    stays on the drawer button, as today.

### Desktop: drag and drop

- In customize mode every movable panel shows a grip header with its name. Panels can be dragged
  within a column or to the other column. A drop indicator line shows the insertion point, and an
  empty column shows a dashed drop zone.
- Implemented with pointer events, as `usePanels` already does. No new dependency.
- Keyboard and accessibility: each panel in customize mode also has move buttons (up, down, other
  column) with `aria-label`s. A polite live region announces each move ("Log moved to left
  column, position 2").
- When the left column is empty it collapses and the board widens. Existing resize handles keep
  working, and a moved panel keeps the size rules of its column.
- Outside customize mode panels cannot be dragged, which prevents accidental moves mid-game.

### Mobile (`tall`, `wide`)

Proposed by touch UX practice: no free dragging (it fights scrolling and the board's pan gestures),
the thumb reaches all controls, and the board stays primary.

1. **Collapsible hand.** A fold button on the dock switches between full (today's dock) and mini:
   one row with resource counts and the primary action (Roll, End turn, Pass). Tasks that need the
   hand (discard, pick, trade, card choices) open as sheets, so they work in either state; the hand
   stays full during setup and while a spot is being picked on the board. The `handMini` preference
   is saved per orientation.
2. **Pinned mini widgets.** In customize mode the user picks up to 2 panels to pin, shown as small
   floating chips over a board corner: dice result, barbarian distance, current leader / VP, last
   log line. Tapping a chip opens the drawer at that panel. The defaults match today.
3. **Drawer order.** The customize mode lists the drawer panels with up and down buttons (44 px
   targets) instead of drag handles, and a pin toggle per row.
4. **Resizable board** (added after review: players want a bigger map at times, bigger panels at
   others). Upright, a grip under the board drags up to shrink the board and open a panel tray
   beneath it: the drawer panels behind tabs, one at a time. Dragging back down past a snap point
   closes the tray. Sideways, a grip on the board's right edge sets the controls column width
   (240 px up to 68% of the screen). Double-tap resets; arrow keys and Home work on a focused grip.
   Sizes (`trayH`, `sideW`) are saved per orientation in `hl.layout`.
5. General: safe-area insets (`env(safe-area-inset-*)`) on the sheet and drawer; no hover-only
   information (long-press popovers instead); text never under 12 px; tap targets at least 44 px.

## Testing and verification

- `cd client && npm run build`: typecheck and build. Missing card art or rules text fails here.
- `cd server && ./mvnw test`: unchanged server must stay green (and covers any tutorial text
  change in W5).
- `/?gallery`: visual check of all 30 card glyphs, 3 track glyphs and 15 buildings in both themes.
- `node scripts/ui-check.mjs` automates the next two points: a browser tab plays a seat next to bots
  and every check below is asserted, with screenshots.
- Run the app (dev server plus `spring-boot:test-run`) and screenshot each workstream in `desk`
  (1440×900), `tall` (390×844) and `wide` (844×390), fantasy and flat, vi and en. Check: no
  overflow or truncation, focus rings, 44 px targets, Esc and close behaviour on dialogs and
  sheets.
- W7: verify persistence across reload, reset, a damaged `localStorage` value, a C&K game versus a
  base game with the same saved layout, and keyboard-only moves.
- `node scripts/smoke-multiplayer.mjs` against the local jar: the multiplayer flow still works.

## Delivery order

Each step is its own implementation plan and commit series:

1. W1 docs.
2. W2 cards.
3. W3 tracks and W4 player card (shared glyphs).
4. W5 picker.
5. W6 quick reference, then the rules book.
6. W7 layout: desktop, then mobile.

## Appendix A — City walls: official rules vs this game

Sources: *Catan: Cities & Knights — Game Rules & Almanac*, 2020 printing and 5th edition (2015).
The wall text is identical in both. The 2025 6th edition could not be retrieved, so it was not
compared.

| Rule (official) | Code |
|---|---|
| Cost 2 brick; only under a city, never a settlement; 1 per city; at most 3 on the board | `Game.java` build "wall", `MAX_WALLS = 3` ✓ |
| Each wall adds 2 to the safe hand limit on a 7 (2 walls → 11 cards) | `seven()`: `7 + 2 * walls` ✓ |
| No effect on barbarian defence; no victory points | strength counts only active knights ✓ |
| Pillaged city → settlement and its wall is destroyed and removed | `pillage()` clears `vWall` ✓ |
| A removed wall may be rebuilt (the limit counts walls on the board) | `walls()` counts the board ✓ |
| A metropolis is never pillaged, so its wall is safe | `plainCities()` excludes metropolises ✓ |
| Losing a metropolis to a level-5 rival moves only the metropolis; the city and its wall stay | ✓ |
| Lowest active-knight strength loses a city; players with no cities or only metropolises are immune and skipped; ties each lose one | `barbarianAttack()` ✓ |
| Engineer: build 1 wall free, same limits | `playProgress("engineer")` ✓ |
| Before the first attack: a 7 still forces discards (walls count), but the robber does not move; Bishop and knight chase cannot move it | `seven()`, `robber_asleep` ✓ |
| Losing your last city: keep improvements and progress cards, but no new improvements until you own a city | `improve()`: `need_city` ✓ |
| Not covered officially: pirate before the first attack (Seafarers + C&K); pillage with no settlement piece left | house rules, documented in W6 |
