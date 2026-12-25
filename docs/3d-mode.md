# The board

The table is drawn in 3D in the browser. The rules, the server and the messages know nothing about it: the board is one
way to draw the state the server sends.

## Where things are

| Path | What it does |
| --- | --- |
| `client/src/board3d/Board3D.tsx` | The React component. Pointer, touch and keyboard, build preview, tooltips. What it takes is in `types.ts`. |
| `board3d/engine.ts` | Camera, frame loop, what is under the pointer, markers and previews. |
| `board3d/world.ts` | Turns the board and the pieces into models, and animates what changed between two states (drop, hop, sail, fog lifting). |
| `board3d/coast.ts` | Beach and the depth of the sea around any set of land tiles. |
| `board3d/dice.ts` | The dice tray. The page marks a box with `data-tray`; the dice are drawn into it. |
| `board3d/models/` | Every tile, piece and prop, built in code from simple shapes. No model files. |
| `board3d/renderer.ts`, `shaders.ts`, `geo.ts`, `math.ts` | The WebGL2 renderer: soft shadows, ambient occlusion, water, bloom, a little depth of field, FXAA. |
| `board3d/quality.ts` | What this browser can draw, and the graphics level. |
| `board3d/evening/` | The island at dusk behind the title screen. |
| `features/lobby/TableView.tsx` | The table in the lobby: the board for the options chosen so far, seen from a chair. |
| `features/game/Hud.tsx`, `styles.css` | The interface around the board. |

`Board3D`, the lobby's table and the title scene load on their own, so the first page does not wait for them. Each player
can choose the graphics level for their own device (sound button, "3D graphics").

## Speed

- What does not move is drawn once and kept while the camera rests. The sun's shadow is redrawn only when a piece or the
  sun moves. At rest a frame only redraws the water, the markers and the gulls, at most 30 times a second, and nothing
  while the tab is hidden.
- The water covers most of the picture and costs the most per pixel: `FS_WATER` works out wave height and slope together,
  and foam only near a shore. No picture is drawn with more than 5 million pixels (`MOST_PIXELS` in `engine.ts`).
- Three levels (`TIERS` in `quality.ts`): shadow size and softness, ambient occlusion, depth of field, bloom, resolution.
  "Automatic" starts from a guess (touch devices and small processors get the middle one, software graphics the lightest). If frames keep coming too
  slowly it first draws fewer pixels, then goes one level down, and remembers that for next time.
- With "reduce motion" set, pieces and camera do not animate, the water stands still and the title screen is a still.

## Browsers without a graphics card, or without WebGL2

`support()` in `quality.ts` tells three cases apart. On a graphics card everything runs. Where WebGL2 works only in
software the board still runs, at the lightest level, and the scenery outside a game stays a still picture. Without
WebGL2 (or without float targets), or when the board fails to start, the home page, the lobby and the game say what is
wrong and what helps (`NoBoard.tsx`); the panels still work and the seat is kept, so the player can carry on from another
device. If the browser takes the graphics context away during a game (sleep, another tab), the board starts again on a new
canvas.

## Controls

| | Mouse | Touch | Keyboard |
| --- | --- | --- | --- |
| Turn and tilt | drag | drag | |
| Zoom | wheel, + and − | pinch | + and − buttons |
| Move | drag with the right button or Shift | two fingers | |
| From above / usual view | buttons beside the board | buttons | buttons |
| Build | click a marked spot | tap to see the piece, then confirm | Tab to a spot, Enter |
| What is this? | rest the pointer | long press | |
