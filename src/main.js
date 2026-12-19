import { CONFIG, DIRS } from './config.js';
import { createRng } from './rng.js';
import { Maze } from './maze.js';
import { Snake } from './snake.js';
import { spawnMice } from './mice.js';
import { Input } from './input.js';
import { loadSprites } from './assets.js';
import { Renderer } from './render.js';

const $ = (id) => document.getElementById(id);
const ui = {
  miceLeft: $('mice-left'), length: $('length'), time: $('time'),
  overlay: $('overlay'), title: $('overlay-title'), text: $('overlay-text'),
};

// state: 'ready' | 'playing' | 'paused' | 'won'
let state = 'ready';
let world;
let renderer;
let accumulator = 0;
let lastFrame = 0;

const seedParam = new URLSearchParams(location.search).get('seed');
let seed = seedParam ? Number(seedParam) : Date.now();

const input = new Input({
  onAction(action) {
    if (action === 'start' && (state === 'ready' || state === 'won')) {
      if (state === 'won') newGame();
      setState('playing');
    } else if (action === 'start' && state === 'paused') {
      setState('playing');
    } else if (action === 'pause' && (state === 'playing' || state === 'paused')) {
      setState(state === 'playing' ? 'paused' : 'playing');
    }
  },
});

function newGame() {
  const rng = createRng(seed++);
  const maze = new Maze(CONFIG.cols, CONFIG.rows, rng, CONFIG.loopChance);
  const snake = new Snake(1, 1, DIRS.right, CONFIG.startLength);
  const mice = spawnMice(CONFIG.mouseCount, maze, rng, snake.head);
  world = { rng, maze, snake, mice, time: 0, eaten: 0, moving: false };
  renderer.setMaze(maze);
  input.clear();
  accumulator = 0;
  updateHud();
}

function setState(next) {
  state = next;
  ui.overlay.classList.toggle('hidden', state === 'playing');
  if (state === 'paused') {
    ui.title.textContent = 'Paused';
    ui.text.textContent = 'Have a rest, the mice will wait.';
  } else if (state === 'won') {
    ui.title.textContent = 'Yum! All gone!';
    ui.text.textContent = `You ate ${world.eaten} mice in ${formatTime(world.time)} and grew to ${world.snake.length} long.`;
  }
  ui.overlay.querySelector('.go').innerHTML = state === 'paused'
    ? 'Press <kbd>P</kbd> or <kbd>Space</kbd> to carry on'
    : `Press <kbd>Space</kbd> to ${state === 'won' ? 'play a new maze' : 'start'}`;
}

function snakeTick() {
  const { snake, maze, mice } = world;
  const heading = snake.heading();
  let dir = snake.dir;

  const wanted = input.nextDirection();
  if (wanted) {
    const isReverse = wanted.x === -heading.x && wanted.y === -heading.y;
    if (isReverse && snake.body.length > 1) snake.reverse();
    dir = wanted;
  }

  world.moving = snake.step(dir, maze);
  if (!world.moving) return;

  const i = mice.findIndex((m) => m.x === snake.head.x && m.y === snake.head.y);
  if (i >= 0) eatMouse(i);
}

function eatMouse(i) {
  const [m] = world.mice.splice(i, 1);
  world.eaten++;
  world.snake.grow(CONFIG.growPerMouse);
  renderer.popup(m.x, m.y, 'nom!');
  if (!world.mice.length) setState('won');
}

function update(dt) {
  world.time += dt;
  accumulator += dt;
  while (accumulator >= CONFIG.snakeStepMs && state === 'playing') {
    accumulator -= CONFIG.snakeStepMs;
    snakeTick();
  }
  // Mice never step onto the snake, so eating only happens on the snake's own tick.
  for (const m of world.mice) m.update(dt, world, world.rng);
}

function updateHud() {
  ui.miceLeft.textContent = world.mice.length;
  ui.length.textContent = world.snake.length;
  ui.time.textContent = formatTime(world.time);
}

function formatTime(ms) {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function frame(now) {
  const dt = Math.min(100, now - (lastFrame || now));
  lastFrame = now;
  if (state === 'playing') update(dt);
  const t = state === 'playing' && world.moving ? Math.min(1, accumulator / CONFIG.snakeStepMs) : 1;
  renderer.draw(world, t, state === 'playing' ? dt : 0);
  updateHud();
  requestAnimationFrame(frame);
}

async function boot() {
  const sprites = await loadSprites();
  renderer = new Renderer($('game'), sprites);
  newGame();
  setState('ready');
  window.game = { get world() { return world; }, get state() { return state; } }; // handy in devtools
  requestAnimationFrame(frame);
}

boot().catch((err) => {
  ui.title.textContent = 'Oops';
  ui.text.textContent = `${err.message}. Serve this folder over http (see README).`;
});
