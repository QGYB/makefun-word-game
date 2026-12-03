import { STEP } from './config.js';
import { longestWord } from './words.js';

// Follow the tile nearest the catch line and wait for a full-tray word.
export function stageShot(name, world) {
  if (name !== 'play' && name !== 'end') return 'start';
  const { state } = world;
  while (!state.ended) {
    const next = state.drops.reduce((lowest, drop) =>
      !lowest || drop.progress > lowest.progress ? drop : lowest, null);
    if (next) world.move(next.lane);
    world.step(STEP);
    if (state.tray.length >= 6 || state.tray.length === 5 && state.history.length >= 2) {
      const word = longestWord(state.tray);
      if (word.length === state.tray.length || state.tray.length === 8) world.forge();
    }
    if (name === 'play' && state.history.length >= 2 && state.tray.length === 3 && state.drops.length >= 3) {
      return 'play';
    }
  }
  return 'end';
}
