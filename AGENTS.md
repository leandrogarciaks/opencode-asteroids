# AGENTS.md

## Repo shape
- Vanilla HTML5 Canvas Asteroids clone. There is **no** `package.json`, bundler, dependencies, test suite, lint/format config, or CI. Don't invent `npm`/test commands — none exist.
- `index.html` is the entrypoint: a fixed 800×600 `<canvas>` that loads `game.js` via a plain `<script>` tag (not a module). All game logic lives in the single `game.js`; there are no module/package boundaries.
- Verification is manual: play the game in a browser after changing `game.js`.

## Run
- Open `index.html` directly in a browser, or run `npx serve .` and visit `http://localhost:3000`.

## Conventions
- Comments, HUD/overlay strings, and the README are in Spanish. Keep new comments and player-facing text in Spanish.

## Non-obvious implementation details
- Input uses a one-shot edge detector: `pressed(code)` returns the pressed flag and immediately clears `justPressed[code]`. Calling `pressed()` twice for the same key in one frame only fires the first time.
- Asteroid `size` is 1–3 and indexes parallel `RADII` / `SPEEDS` / `POINTS` arrays: `3` = large (20 pts), `2` = medium (50), `1` = small (100). Smaller size index scores more — counterintuitive.
- Space is toroidal via `wrap()`; the main loop clamps `dt` to 0.05 s.
- Game state is module-scoped vars with `state` = `playing` | `dead` | `gameover`; Space restarts from `gameover`.

## Docs caveat
- README mentions power-ups and an "estrella fugaz" (shooting star) that are **not** implemented in `game.js`. Trust the code over the README.
