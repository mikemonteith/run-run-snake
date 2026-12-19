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
  keys: $('overlay-keys'), pause: $('pause'),
};

// Phones and tablets: show swipe/tap hints instead of keyboard ones.
const isTouch = window.matchMedia('(pointer: coarse)').matches;

// state: 'ready' | 'playing' | 'paused' | 'won'
let state = 'ready';
let world;
let renderer;
let accumulator = 0;
let lastFrame = 0;

const seedParam = new URLSearchParams(location.search).get('seed');
let seed = seedParam ? Number(seedParam) : Date.now();

function handleAction(action) {
  if (action === 'start' && (state === 'ready' || state === 'won')) {
    if (state === 'won') newGame();
    setState('playing');
  } else if (action === 'start' && state === 'paused') {
    setState('playing');
  } else if (action === 'pause' && (state === 'playing' || state === 'paused')) {
    setState(state === 'playing' ? 'paused' : 'playing');
  }
}

const input = new Input({ onAction: handleAction, touchTarget: $('stage') });
ui.pause.addEventListener('click', () => { ui.pause.blur(); handleAction('pause'); });

function newGame() {
  const rng = createRng(seed++);
  // Stand the maze on its end on portrait screens so the tiles stay a usable size.
  const portrait = window.innerHeight > window.innerWidth;
  const [cols, rows] = portrait ? [CONFIG.rows, CONFIG.cols] : [CONFIG.cols, CONFIG.rows];
  const maze = new Maze(cols, rows, rng, CONFIG.loopChance);
  const snake = new Snake(1, 1, DIRS.right, CONFIG.startLength);
  const mice = spawnMice(CONFIG.mouseCount, maze, rng, snake.head);
  world = { rng, maze, snake, mice, time: 0, eaten: 0, moving: false };
  renderer.setMaze(maze);
  fitCanvas();
  input.clear();
  accumulator = 0;
  updateHud();
}

// Scale the canvas to fit the space under the header (never larger than 1:1).
function fitCanvas() {
  const stage = $('stage');
  const scale = Math.min(stage.clientWidth / renderer.width, stage.clientHeight / renderer.height, 1);
  $('game').style.width = `${Math.floor(renderer.width * scale)}px`;
}
window.addEventListener('resize', () => renderer && fitCanvas());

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
  ui.pause.textContent = state === 'paused' ? '▶' : '⏸';
  ui.pause.setAttribute('aria-label', state === 'paused' ? 'Resume' : 'Pause');
  const verb = state === 'paused' ? 'carry on' : state === 'won' ? 'play a new maze' : 'start';
  ui.overlay.querySelector('.go').innerHTML = isTouch
    ? `Tap to ${verb}`
    : state === 'paused'
      ? 'Press <kbd>P</kbd> or <kbd>Space</kbd> to carry on'
      : `Press <kbd>Space</kbd> to ${verb}`;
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
  if (isTouch) ui.keys.textContent = 'Swipe to steer (keep your finger down to turn again) · swipe back to reverse';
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
