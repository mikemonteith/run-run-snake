# Run Run Snake

A 2D in-browser maze game. You are a snake. The maze is full of mice. Eat them all.
Each mouse makes the snake slightly longer.

## Run it

It's plain HTML + ES modules with no build step, but modules need to be served over
http (opening `index.html` straight from disk won't work):

```sh
python3 -m http.server 8000
# then open http://localhost:8000
```

Add `?seed=42` to the URL to replay the same maze.

## Deploy (GitHub Pages)

`.github/workflows/pages.yml` publishes the game on every push to `main` (or manually
from the Actions tab). There's no build: it copies `index.html`, `style.css`, `src/` and
`assets/` into the Pages site. One-time setup: in the repo go to **Settings → Pages** and
set **Source** to **GitHub Actions**.

If you add new files the game loads at runtime, add them to the `cp` line in the workflow.

## Controls

| Key | Action |
| --- | --- |
| Arrow keys / WASD | Steer |
| Opposite direction | Reverse — the tail becomes the head (so dead ends aren't a trap) |
| Space / Enter | Start, or a new maze after winning |
| P / Esc | Pause |

On touch screens: **swipe** to steer (keep your finger down and swipe again to make
another turn), **swipe back** to reverse, **tap** to start/resume, and use the ⏸ button
to pause. On a portrait screen the maze is generated tall instead of wide.

Walls and your own body block you; the snake just waits until you steer somewhere open.
Mice wander about and run away when your head gets close.

## Layout

```
index.html            page shell + HUD + overlay
style.css
assets/               sprites cropped from SnakeAndMouse.jpeg (transparent PNGs)
  snake.png           whole snake drawing
  snake-head.png      head + tongue, used for the in-game snake head
  mouse.png           mouse drawing, used for every mouse
src/
  main.js             game loop, state (ready/playing/paused/won), eating
  config.js           tunables: maze size, speeds, number of mice, growth
  maze.js             maze generator (recursive backtracker + a few loops)
  snake.js            snake body, movement, growth, reversing
  mice.js             mouse wandering / fleeing AI and spawning
  input.js            keyboard handling with a small turn buffer
  render.js           canvas drawing: hand-drawn maze, snake body, sprites
  assets.js           sprite loading + anchor points
  rng.js              seeded random numbers
tools/
  extract_sprites.py  re-crops the sprites from the scan (needs Pillow + numpy)
```

To re-cut the sprites after changing the crop boxes in `tools/extract_sprites.py`:

```sh
pip install pillow numpy
python3 tools/extract_sprites.py SnakeAndMouse.jpeg assets
```
