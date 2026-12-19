// The player's snake. body[0] is the head. `prev` holds where each segment was at the
// start of the current step so the renderer can slide segments smoothly between tiles.
export class Snake {
  constructor(x, y, dir, length) {
    // All segments start stacked on one tile and unfold as the snake moves.
    this.body = [{ x, y }];
    this.prev = [{ x, y }];
    this.dir = dir;
    this.pendingGrowth = length - 1;
  }

  get head() { return this.body[0]; }
  get length() { return this.body.length + this.pendingGrowth; }

  // Direction the head is actually pointing (from the neck to the head).
  heading() {
    const [h, n] = this.body;
    if (!n || (n.x === h.x && n.y === h.y)) return this.dir;
    return { x: h.x - n.x, y: h.y - n.y };
  }

  grow(n) { this.pendingGrowth += n; }

  // Swap head and tail. Corridors are one tile wide, so without this a snake
  // that wanders into a dead end would be stuck forever.
  reverse() {
    this.body.reverse();
    this.prev.reverse();
  }

  occupies(x, y, { ignoreTail = false } = {}) {
    const end = ignoreTail && this.pendingGrowth === 0 ? this.body.length - 1 : this.body.length;
    for (let i = 0; i < end; i++) if (this.body[i].x === x && this.body[i].y === y) return true;
    return false;
  }

  // Try to move one tile in `dir`. Returns true if the snake moved.
  step(dir, maze) {
    this.dir = dir;
    const next = { x: this.head.x + dir.x, y: this.head.y + dir.y };
    if (maze.isWall(next.x, next.y) || this.occupies(next.x, next.y, { ignoreTail: true })) {
      this.prev = this.body.map((s) => ({ ...s }));
      return false;
    }
    const old = this.body;
    const growing = this.pendingGrowth > 0;
    this.body = [next, ...old.slice(0, growing ? old.length : old.length - 1)];
    if (growing) this.pendingGrowth--;
    // Segment i slides from old[i] to old[i-1]; a newly grown tail stays put.
    this.prev = this.body.map((_, i) => ({ ...old[Math.min(i, old.length - 1)] }));
    return true;
  }
}
