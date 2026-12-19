// Tunable game settings. Maze dimensions must be odd numbers.
export const CONFIG = {
  cols: 25,
  rows: 17,
  tile: 36,             // pixels per maze tile (canvas scales down via CSS on small screens)

  mouseCount: 15,
  startLength: 3,
  growPerMouse: 1,      // "slightly longer"

  snakeStepMs: 140,     // time for the snake to move one tile
  mouseStepMs: [380, 700], // random range per mouse step; mice are slower than the snake
  mouseFleeRadius: 4,   // mice run away when the snake head is this close (tiles)

  loopChance: 0.1,      // fraction of extra walls knocked out so the maze has loops
};

export const DIRS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
