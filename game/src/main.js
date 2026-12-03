import { BEST_KEY, STEP } from './config.js';
import { bindInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';
import { createWorld } from './world.js';

const query = new URLSearchParams(location.search);
const seed = Number.parseInt(query.get('seed'), 10);
const nextWorld = () => createWorld(Number.isFinite(seed) ? seed : Math.random() * 4294967296);
const draw = createRenderer({ animateFeedback: !query.has('shot') });
let world = nextWorld();
let screen = 'start';
let best = 0;
let previousFrame;
let remainder = 0;

function loadRecord() {
  try {
    return Number(localStorage.getItem(BEST_KEY)) || 0;
  } catch {
    return 0;
  }
}

function finish() {
  screen = 'end';
  if (world.state.score <= best) return;
  best = world.state.score;
  try {
    localStorage.setItem(BEST_KEY, String(best));
  } catch {
    // The page can still show the visit's record when storage is unavailable.
  }
}

function start() {
  if (screen !== 'start' && screen !== 'end') return;
  world = nextWorld();
  screen = 'play';
  remainder = 0;
  document.activeElement?.blur();
}

function pause() {
  if (screen === 'play') screen = 'paused';
  else if (screen === 'paused') screen = 'play';
  document.activeElement?.blur();
}

function tick(now) {
  if (screen === 'play' && previousFrame !== undefined) {
    remainder += Math.min((now - previousFrame) / 1000, 0.1);
    while (remainder >= STEP && screen === 'play') {
      world.step(STEP);
      remainder -= STEP;
      if (world.state.ended) finish();
    }
  }
  previousFrame = now;
  draw(world.state, screen, best);
  requestAnimationFrame(tick);
}

if (query.has('shot')) {
  screen = stageShot(query.get('shot'), world);
  requestAnimationFrame(() => {
    draw(world.state, screen, world.state.score);
    requestAnimationFrame(() => {
      draw(world.state, screen, world.state.score);
      window.__shotReady = true;
    });
  });
} else {
  best = loadRecord();
  bindInput(document.getElementById('stage'), document.getElementById('board'), {
    start, pause,
    select: lane => { if (screen === 'play') world.move(lane); },
    move: delta => { if (screen === 'play') world.move(world.state.lane + delta); },
    forge: () => { if (screen === 'play') world.forge(); },
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') pause();
  });
  requestAnimationFrame(tick);
}
