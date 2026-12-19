import { CONFIG } from './config.js';
import { createRng } from './rng.js';

const COLORS = {
  paper: '#f4efe2',
  wall: '#cdbd9c',
  wallInk: '#5b4a3a',
  snakeInk: '#3a3a36',
  snakeGreen: '#93c13c',
  snakeYellow: '#d9b53a',
};

const lerp = (a, b, t) => a + (b - a) * t;

export class Renderer {
  constructor(canvas, sprites) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.sprites = sprites;
    this.headAngle = 0;
    this.popups = [];
  }

  setMaze(maze) {
    const T = CONFIG.tile;
    const dpr = window.devicePixelRatio || 1;
    this.width = maze.cols * T;
    this.height = maze.rows * T;
    this.canvas.width = this.width * dpr;
    this.canvas.height = this.height * dpr;
    this.canvas.style.aspectRatio = `${maze.cols} / ${maze.rows}`;
    this.canvas.style.width = `${this.width}px`;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.background = this.#drawMaze(maze, dpr);
  }

  // Pre-render the maze once with a wobbly, hand-drawn look.
  #drawMaze(maze, dpr) {
    const T = CONFIG.tile;
    const off = document.createElement('canvas');
    off.width = this.width * dpr;
    off.height = this.height * dpr;
    const g = off.getContext('2d');
    g.scale(dpr, dpr);
    const rng = createRng(1234);

    g.fillStyle = COLORS.paper;
    g.fillRect(0, 0, this.width, this.height);
    // faint paper grain
    for (let i = 0; i < 1800; i++) {
      g.fillStyle = `rgba(120,100,70,${rng.range(0.02, 0.06)})`;
      g.fillRect(rng() * this.width, rng() * this.height, 1.5, 1.5);
    }

    g.fillStyle = COLORS.wall;
    for (let y = 0; y < maze.rows; y++)
      for (let x = 0; x < maze.cols; x++)
        if (maze.isWall(x, y)) g.fillRect(x * T, y * T, T, T);

    // Pencil lines along every wall edge that touches floor.
    const wobble = (x1, y1, x2, y2) => {
      for (let pass = 0; pass < 2; pass++) {
        g.beginPath();
        g.moveTo(x1 + rng.range(-1.2, 1.2), y1 + rng.range(-1.2, 1.2));
        const mx = (x1 + x2) / 2 + rng.range(-1.5, 1.5), my = (y1 + y2) / 2 + rng.range(-1.5, 1.5);
        g.quadraticCurveTo(mx, my, x2 + rng.range(-1.2, 1.2), y2 + rng.range(-1.2, 1.2));
        g.stroke();
      }
    };
    g.strokeStyle = COLORS.wallInk;
    g.lineWidth = 1.6;
    g.lineCap = 'round';
    for (let y = 0; y < maze.rows; y++) {
      for (let x = 0; x < maze.cols; x++) {
        if (!maze.isWall(x, y)) continue;
        const px = x * T, py = y * T;
        if (y > 0 && !maze.isWall(x, y - 1)) wobble(px, py, px + T, py);
        if (y < maze.rows - 1 && !maze.isWall(x, y + 1)) wobble(px, py + T, px + T, py + T);
        if (x > 0 && !maze.isWall(x - 1, y)) wobble(px, py, px, py + T);
        if (x < maze.cols - 1 && !maze.isWall(x + 1, y)) wobble(px + T, py, px + T, py + T);
      }
    }
    // hatching on walls
    g.globalAlpha = 0.18;
    g.lineWidth = 1;
    for (let y = 0; y < maze.rows; y++)
      for (let x = 0; x < maze.cols; x++)
        if (maze.isWall(x, y) && rng() < 0.5) {
          const px = x * T + rng.range(4, T - 12), py = y * T + rng.range(4, T - 12);
          g.beginPath(); g.moveTo(px, py + 8); g.lineTo(px + 8, py); g.stroke();
        }
    g.globalAlpha = 1;
    return off;
  }

  popup(x, y, text) {
    this.popups.push({ x, y, text, age: 0 });
  }

  draw(world, t, dt) {
    const { ctx } = this;
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.drawImage(this.background, 0, 0, this.width, this.height);
    for (const m of world.mice) this.#drawMouse(m, world.time);
    this.#drawSnake(world.snake, t, dt);
    this.#drawPopups(dt);
  }

  #drawMouse(m, time) {
    const T = CONFIG.tile;
    const s = this.sprites.mouse;
    const k = m.progress;
    const cx = (lerp(m.px, m.x, k) + 0.5) * T;
    const bob = k < 1 ? Math.sin(k * Math.PI) * -3 : Math.sin(time / 300 + m.x * 7) * 0.6;
    const cy = (lerp(m.py, m.y, k) + 0.5) * T + bob;
    const scale = (T * 1.35) / s.fit;
    const { ctx } = this;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(m.facing > 0 ? -scale : scale, scale);
    ctx.drawImage(s.img, -s.anchor.x, -s.anchor.y);
    ctx.restore();
  }

  #drawSnake(snake, t, dt) {
    const T = CONFIG.tile;
    const { ctx } = this;
    const pts = snake.body.map((seg, i) => {
      const p = snake.prev[i] ?? seg;
      return { x: (lerp(p.x, seg.x, t) + 0.5) * T, y: (lerp(p.y, seg.y, t) + 0.5) * T };
    });

    // Body: a thick rounded line, ink outline then green fill.
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const trace = () => {
      ctx.beginPath();
      ctx.moveTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
      for (let i = pts.length - 2; i >= 0; i--) ctx.lineTo(pts[i].x, pts[i].y);
      if (pts.length === 1) ctx.lineTo(pts[0].x + 0.01, pts[0].y);
    };
    trace(); ctx.strokeStyle = COLORS.snakeInk; ctx.lineWidth = T * 0.66; ctx.stroke();
    trace(); ctx.strokeStyle = COLORS.snakeGreen; ctx.lineWidth = T * 0.52; ctx.stroke();

    // Yellow zig-zag bands like the drawing.
    ctx.strokeStyle = COLORS.snakeYellow;
    ctx.lineWidth = 3;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i], b = pts[i - 1];
      const dx = b.x - a.x, dy = b.y - a.y;
      const len = Math.hypot(dx, dy);
      if (len < 1) continue;
      const nx = -dy / len, ny = dx / len, w = T * 0.22;
      ctx.beginPath();
      ctx.moveTo(a.x + nx * w, a.y + ny * w);
      ctx.lineTo(a.x + dx / len * 4, a.y + dy / len * 4);
      ctx.lineTo(a.x - nx * w, a.y - ny * w);
      ctx.stroke();
    }

    // Head sprite, rotated to face the direction of travel (sprite is drawn facing up).
    const h = snake.heading();
    const target = Math.atan2(h.x, -h.y);
    let diff = target - this.headAngle;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    this.headAngle += diff * Math.min(1, dt / 70);

    const s = this.sprites.snakeHead;
    const scale = (T * 1.45) / s.fit;
    ctx.save();
    ctx.translate(pts[0].x, pts[0].y);
    ctx.rotate(this.headAngle);
    ctx.scale(scale, scale);
    ctx.drawImage(s.img, -s.anchor.x, -s.anchor.y);
    ctx.restore();
  }

  #drawPopups(dt) {
    const { ctx } = this;
    const T = CONFIG.tile;
    ctx.font = 'bold 18px "Comic Sans MS", "Chalkboard SE", sans-serif';
    ctx.textAlign = 'center';
    this.popups = this.popups.filter((p) => (p.age += dt) < 900);
    for (const p of this.popups) {
      const k = p.age / 900;
      ctx.globalAlpha = 1 - k;
      ctx.fillStyle = COLORS.snakeInk;
      ctx.fillText(p.text, (p.x + 0.5) * T, (p.y + 0.2) * T - k * 24);
    }
    ctx.globalAlpha = 1;
  }
}
