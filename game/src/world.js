import { CAPACITY, LANES, LEVEL_SECONDS, ROUND_SECONDS } from './config.js';
import { seededRandom, shuffle } from './random.js';
import { longestWord } from './words.js';

const warmup = ['PLANET', 'SILVER'];
const batches = 'GARDEN ROCKET FOREST MARBLE COPPER SPARK WINTER ANCHOR BLAZE GINGER FLOWER CANDLE STORM RIBBON JASMINE PUZZLE ORCHID LANTERN FEATHER'.split(' ');

export function createWorld(seed) {
  const random = seededRandom(seed);
  const state = {
    time: 0, level: 1, score: 0, lives: 3, chain: 0, lane: 2,
    tray: [], drops: [], history: [], feedback: null, ended: '',
  };
  let nextDrop = 0.35;
  let batchIndex = 0;
  let lastLane = -1;
  let bag = [];

  function move(lane) {
    state.lane = Math.max(0, Math.min(LANES - 1, lane));
  }

  function spawnLetter() {
    if (!bag.length) {
      const word = warmup[batchIndex] ?? batches[Math.floor(random() * batches.length)];
      batchIndex += 1;
      bag = shuffle([...word], random);
    }
    const offset = 1 + Math.floor(random() * (LANES - 1));
    const lane = (lastLane + offset + LANES) % LANES;
    lastLane = lane;
    state.drops.push({
      lane, letter: bag.pop(), progress: 0, speed: 1 / (3.25 - (state.level - 1) * 0.31),
    });
  }

  function catchLetter(letter) {
    if (state.tray.length < CAPACITY) {
      state.tray.push(letter);
      return;
    }
    state.lives -= 1;
    state.tray = [];
    state.chain = 0;
    state.feedback = { kind: 'danger', word: 'OVERFLOW', note: 'Tray emptied · −1 life' };
    if (!state.lives) state.ended = 'The last tray overflowed.';
  }

  function forge() {
    if (state.ended) return;
    const word = longestWord(state.tray);
    if (!word) {
      state.feedback = {
        kind: 'hint', word: 'NO MATCH',
        note: state.tray.length < 3 ? 'Catch at least 3 letters' : 'Try catching a vowel or a new consonant',
      };
      return;
    }

    for (const letter of word) state.tray.splice(state.tray.indexOf(letter), 1);
    const clean = state.tray.length === 0;
    state.chain = clean ? state.chain + 1 : 0;
    const points = word.length * 20 + (clean ? 40 + 20 * (state.chain - 1) : 0);
    state.score += points;
    state.history.push({ word, points, chain: state.chain });
    state.feedback = {
      kind: 'success', word, points,
      note: clean ? (state.chain > 1 ? `CLEAN CHAIN ×${state.chain}` : 'CLEAN FORGE · TRAY CLEARED')
        : `${state.tray.length} LEFT IN TRAY`,
    };
  }

  function step(seconds) {
    if (state.ended) return;
    state.time += seconds;
    if (state.time + 0.000001 >= ROUND_SECONDS) {
      state.time = ROUND_SECONDS;
      state.ended = 'The shift is complete.';
      return;
    }
    state.level = 1 + Math.floor(state.time / LEVEL_SECONDS);
    if (state.time >= nextDrop) {
      spawnLetter();
      nextDrop += 1.05 - (state.level - 1) * 0.145;
    }
    for (const drop of state.drops) drop.progress += seconds * drop.speed;
    const landed = state.drops.filter(drop => drop.progress >= 1);
    state.drops = state.drops.filter(drop => drop.progress < 1);
    for (const drop of landed) {
      if (drop.lane === state.lane) catchLetter(drop.letter);
      if (state.ended) break;
    }
  }

  return { state, move, forge, step };
}
