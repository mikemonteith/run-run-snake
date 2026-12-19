import { DIRS } from './config.js';

const KEY_TO_DIR = {
  ArrowUp: DIRS.up, KeyW: DIRS.up,
  ArrowDown: DIRS.down, KeyS: DIRS.down,
  ArrowLeft: DIRS.left, KeyA: DIRS.left,
  ArrowRight: DIRS.right, KeyD: DIRS.right,
};

const SWIPE_PX = 24; // finger travel needed to count as a swipe
const TAP_PX = 10;   // anything shorter than this on release is a tap

// Keyboard + swipe input. Buffers a couple of direction changes so quick turns
// between ticks aren't lost. Emits 'start' (Space/Enter/tap) and 'pause' actions.
export class Input {
  constructor({ onAction, touchTarget } = {}) {
    this.queue = [];
    this.onAction = onAction;

    window.addEventListener('keydown', (e) => {
      const dir = KEY_TO_DIR[e.code];
      if (dir) {
        e.preventDefault();
        this.#push(dir);
        return;
      }
      if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); onAction?.('start'); }
      if (e.code === 'KeyP' || e.code === 'Escape') onAction?.('pause');
    });

    if (touchTarget) this.#attachSwipe(touchTarget);
  }

  nextDirection() { return this.queue.shift() ?? null; }
  clear() { this.queue.length = 0; }

  #push(dir) {
    const last = this.queue[this.queue.length - 1];
    if (last !== dir && this.queue.length < 3) this.queue.push(dir);
  }

  // Swipes are read while the finger is still moving: once it has travelled
  // SWIPE_PX we emit a direction and re-anchor, so one continuous drag can
  // steer round several corners without lifting. Works with a mouse drag too.
  #attachSwipe(el) {
    let anchor = null;
    let origin = null;

    el.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary) return;
      anchor = origin = { x: e.clientX, y: e.clientY };
      el.setPointerCapture?.(e.pointerId);
    });

    el.addEventListener('pointermove', (e) => {
      if (!anchor || !e.isPrimary) return;
      const dx = e.clientX - anchor.x;
      const dy = e.clientY - anchor.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PX) return;
      const dir = Math.abs(dx) > Math.abs(dy)
        ? (dx > 0 ? DIRS.right : DIRS.left)
        : (dy > 0 ? DIRS.down : DIRS.up);
      this.#push(dir);
      anchor = { x: e.clientX, y: e.clientY };
    });

    const end = (e) => {
      if (!anchor || !e.isPrimary) return;
      const moved = Math.hypot(e.clientX - origin.x, e.clientY - origin.y);
      if (e.type === 'pointerup' && moved < TAP_PX) this.onAction?.('start');
      anchor = origin = null;
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
  }
}
