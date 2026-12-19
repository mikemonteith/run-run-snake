import { CONFIG } from './config.js';

const STEPS = [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];

export class Mouse {
  constructor(x, y, rng) {
    this.x = x; this.y = y;
    this.px = x; this.py = y;          // previous tile, for smooth movement
    this.progress = 1;                  // 0..1 between prev and current tile
    this.stepMs = rng.range(...CONFIG.mouseStepMs);
    this.wait = rng.range(0, this.stepMs * 2);
    this.facing = rng() < 0.5 ? -1 : 1; // -1 = facing left (as drawn), 1 = right
    this.lastDir = null;
  }

  update(dt, world, rng) {
    this.progress = Math.min(1, this.progress + dt / this.stepMs);
    this.wait -= dt;
    if (this.wait > 0) return;
    this.wait = this.stepMs * rng.range(0.8, 2.2); // pause a little between steps

    const { maze, snake, mice } = world;
    const free = STEPS.filter(({ x, y }) => {
      const nx = this.x + x, ny = this.y + y;
      return !maze.isWall(nx, ny) && !snake.occupies(nx, ny)
        && !mice.some((m) => m !== this && m.x === nx && m.y === ny);
    });
    if (!free.length) return;

    const head = snake.head;
    const dist = (x, y) => Math.abs(x - head.x) + Math.abs(y - head.y);
    let choice;
    if (dist(this.x, this.y) <= CONFIG.mouseFleeRadius) {
      // Scared: pick the move that gets furthest from the snake's head.
      choice = free.reduce((best, d) =>
        dist(this.x + d.x, this.y + d.y) > dist(this.x + best.x, this.y + best.y) ? d : best);
    } else {
      // Wander: prefer to keep going the same way, avoid doubling back.
      const ahead = free.find((d) => this.lastDir && d.x === this.lastDir.x && d.y === this.lastDir.y);
      const notBack = free.filter((d) => !this.lastDir || d.x !== -this.lastDir.x || d.y !== -this.lastDir.y);
      choice = ahead && rng() < 0.6 ? ahead : rng.pick(notBack.length ? notBack : free);
    }

    this.px = this.x; this.py = this.y;
    this.x += choice.x; this.y += choice.y;
    this.progress = 0;
    this.lastDir = choice;
    if (choice.x) this.facing = choice.x;
  }
}

export function spawnMice(count, maze, rng, avoid) {
  const tiles = rng.shuffle(maze.floorTiles())
    .filter((t) => Math.abs(t.x - avoid.x) + Math.abs(t.y - avoid.y) > 5);
  return tiles.slice(0, count).map((t) => new Mouse(t.x, t.y, rng));
}
