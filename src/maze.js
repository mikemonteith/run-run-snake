// Grid maze: grid[y][x] === WALL or FLOOR. Corridors are one tile wide.
export const WALL = 1;
export const FLOOR = 0;

export class Maze {
  constructor(cols, rows, rng, loopChance = 0) {
    if (cols % 2 === 0 || rows % 2 === 0) throw new Error('Maze cols/rows must be odd');
    this.cols = cols;
    this.rows = rows;
    this.grid = Array.from({ length: rows }, () => new Array(cols).fill(WALL));
    this.#carve(rng);
    this.#addLoops(rng, loopChance);
  }

  isWall(x, y) {
    return x < 0 || y < 0 || x >= this.cols || y >= this.rows || this.grid[y][x] === WALL;
  }

  floorTiles() {
    const tiles = [];
    for (let y = 0; y < this.rows; y++)
      for (let x = 0; x < this.cols; x++)
        if (this.grid[y][x] === FLOOR) tiles.push({ x, y });
    return tiles;
  }

  // Iterative recursive-backtracker over the odd-coordinate cells.
  #carve(rng) {
    const stack = [{ x: 1, y: 1 }];
    this.grid[1][1] = FLOOR;
    const steps = [[2, 0], [-2, 0], [0, 2], [0, -2]];
    while (stack.length) {
      const cur = stack[stack.length - 1];
      const options = steps
        .map(([dx, dy]) => ({ x: cur.x + dx, y: cur.y + dy, dx, dy }))
        .filter((n) => n.x > 0 && n.y > 0 && n.x < this.cols - 1 && n.y < this.rows - 1
          && this.grid[n.y][n.x] === WALL);
      if (!options.length) { stack.pop(); continue; }
      const n = rng.pick(options);
      this.grid[cur.y + n.dy / 2][cur.x + n.dx / 2] = FLOOR;
      this.grid[n.y][n.x] = FLOOR;
      stack.push({ x: n.x, y: n.y });
    }
  }

  // A perfect maze has dead ends everywhere; knocking out a few walls adds loops.
  #addLoops(rng, chance) {
    for (let y = 1; y < this.rows - 1; y++) {
      for (let x = 1; x < this.cols - 1; x++) {
        if (this.grid[y][x] !== WALL) continue;
        const horiz = this.grid[y][x - 1] === FLOOR && this.grid[y][x + 1] === FLOOR;
        const vert = this.grid[y - 1][x] === FLOOR && this.grid[y + 1][x] === FLOOR;
        if ((horiz !== vert) && rng() < chance) this.grid[y][x] = FLOOR;
      }
    }
  }
}
