# The 3D table

The **Diorama** look (`settings.theme = "diorama"`) shows the table in 3D. The rules, the server and the messages are
the same as for the 2D looks: 3D is one more way to draw the state the server sends.

## Where things are

| Path | What it does |
| --- | --- |
| `client/src/board3d/Board3D.tsx` | The React component. Takes the same props as the 2D `Board` and calls the same handlers, so `GameScreen` only chooses between the two. Pointer, touch and keyboard, build preview, tooltips. |
| `board3d/engine.ts` | Camera, frame loop, what is under the pointer, markers and previews. |
| `board3d/world.ts` | Turns the board and the pieces into models, and animates what changed between two states (drop, hop, sail, fog lifting). |
| `board3d/coast.ts` | Beach and the depth of the sea around any set of land tiles. |
| `board3d/dice.ts` | The dice tray. The page marks a box with `data-tray`; the dice are drawn into it. |
| `board3d/models/` | Every tile, piece and prop, built in code from simple shapes. No model files. |
| `board3d/renderer.ts`, `shaders.ts`, `geo.ts`, `math.ts` | The WebGL2 renderer: soft shadows, ambient occlusion, water, bloom, a little depth of field, FXAA. |
| `board3d/evening/` | The island at dusk behind the title screen. |
| `features/game/Hud3D.tsx`, `theme/diorama/theme.css` | The interface around the 3D board. |
| `theme/LookChooser.tsx` | The 3D or 2D choice in the lobby and before a lesson. |

`Board3D` and the title scene load on their own, so a 2D table never downloads them.

## The look belongs to the table

The host chooses it in the lobby and it stays until the game ends; there is no switch during a game. In 3D a player can
still choose the graphics level for their own device (sound button, "3D graphics").

## Speed

- What does not move is drawn once and kept while the camera rests. The sun's shadow is redrawn only when a piece or the
  sun moves. At rest a frame only redraws the water, the markers and the gulls, at most 30 times a second, and nothing
  while the tab is hidden.
- The water covers most of the picture and costs the most per pixel: `FS_WATER` works out wave height and slope together,
  and foam only near a shore. No picture is drawn with more than 5 million pixels (`MOST_PIXELS` in `engine.ts`).
- Three levels (`TIERS` in `quality.ts`): shadow size and softness, ambient occlusion, depth of field, bloom, resolution.
  "Automatic" starts from a guess (touch devices and small processors get the middle one). If frames keep coming too
  slowly it first draws fewer pixels, then goes one level down, and remembers that for next time.
- With "reduce motion" set, pieces and camera do not animate, the water stands still and the title screen is a still.

## Without WebGL

`canShow3D()` asks for WebGL2 with float targets on a real graphics card. Where that fails, or the board fails to start,
the device shows the same table in the 2D Fantasy look from the start; the lobby says so. If the browser takes the graphics
context away during a game (sleep, another tab), the board starts again on a new canvas.

To try 3D on a machine without a graphics card: `localStorage.setItem('hl.3d.force', '1')`, slow but complete.

## Controls

| | Mouse | Touch | Keyboard |
| --- | --- | --- | --- |
| Turn and tilt | drag | drag | |
| Zoom | wheel, + and − | pinch | + and − buttons |
| Move | drag with the right button or Shift | two fingers | |
| From above / usual view | buttons beside the board | buttons | buttons |
| Build | click a marked spot | tap to see the piece, then confirm | Tab to a spot, Enter |
| What is this? | rest the pointer | long press | |
