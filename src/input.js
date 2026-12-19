import { DIRS } from './config.js';

const KEY_TO_DIR = {
  ArrowUp: DIRS.up, KeyW: DIRS.up,
  ArrowDown: DIRS.down, KeyS: DIRS.down,
  ArrowLeft: DIRS.left, KeyA: DIRS.left,
  ArrowRight: DIRS.right, KeyD: DIRS.right,
};

// Buffers a couple of direction presses so quick turns between ticks aren't lost.
export class Input {
  constructor({ onAction } = {}) {
    this.queue = [];
    window.addEventListener('keydown', (e) => {
      const dir = KEY_TO_DIR[e.code];
      if (dir) {
        e.preventDefault();
        const last = this.queue[this.queue.length - 1];
        if (last !== dir && this.queue.length < 3) this.queue.push(dir);
        return;
      }
      if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); onAction?.('start'); }
      if (e.code === 'KeyP' || e.code === 'Escape') onAction?.('pause');
    });
  }

  nextDirection() { return this.queue.shift() ?? null; }
  clear() { this.queue.length = 0; }
}
