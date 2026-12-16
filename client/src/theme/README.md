# Themes

A theme is everything the game draws plus the interface's colours and textures.

```
theme/
  types.ts        the Theme interface (what a theme must provide)
  shared.ts       hexPoints, shade/tint, hash01 helpers
  index.tsx       registry: THEMES (first = default), setTheme, useTheme, preferredTheme
                  (the look is a table setting picked by the host; App applies it)
  art.tsx         what the rest of the app draws with; forwards to the current theme
  ThemePicker.tsx the look chooser used in the lobby and the lesson menu
  Gallery.tsx     every tile, piece and icon of the current theme: open /?gallery
  fantasy/        cozy fantasy (default): tiles.tsx, icons.tsx, index.tsx, theme.css
  flat/           cozy flat: index.tsx, theme.css
```

To add a theme:

1. Copy `flat/` to `<id>/` and change `id`, `cssId`, `name` and `blurb` in its `index.tsx`.
2. Redraw what you want. Board units: hexes are pointy-topped with radius 100; pieces are drawn
   centred on their corner, edge or hex at about 40 units across. Give symbols in `TileDefs`
   ids unique to your theme and return them from `tileHref` (that is where tile variants are chosen).
3. In `theme.css`, set the variables listed at the top of `src/styles.css` under
   `:root[data-theme='<cssId>']`, plus any extra rules scoped the same way.
4. Import the theme and its CSS in `index.tsx` and add it to `THEMES`.

Nothing else needs to change: the game only draws through `theme/art.tsx`, which asks the current theme.
