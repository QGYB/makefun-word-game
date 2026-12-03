import { CAPACITY, LANES, ROUND_SECONDS } from './config.js';

const element = id => document.getElementById(id);
const position = value => `${value / LANES * 100}%`;

function tile(letter) {
  const card = document.createElement('span');
  card.className = 'tile';
  if ('AEIOU'.includes(letter) && letter) card.classList.add('vowel');
  if (!letter) card.classList.add('empty');
  card.textContent = letter;
  return card;
}

function showWords(id, entries) {
  const rows = entries.map(({ word, points }) => {
    const row = document.createElement('li');
    const value = document.createElement('span');
    value.textContent = `+${points}`;
    row.append(word, value);
    return row;
  });
  element(id).replaceChildren(...rows);
}

export function createRenderer({ animateFeedback = true } = {}) {
  const stage = element('stage');
  function fit() {
    stage.style.setProperty('--scale', Math.min(innerWidth / 1280, innerHeight / 720));
  }
  window.addEventListener('resize', fit);
  fit();

  const lanes = Array.from({ length: LANES }, (_, index) => {
    const lane = document.createElement('div');
    lane.className = 'lane label';
    lane.textContent = index + 1;
    return lane;
  });
  element('lanes').append(...lanes);
  const dropNodes = new Map();
  let previousScreen;
  let previousWorld;
  let previousFeedback;
  let previousScore;
  let previousTray;

  function drawPlay(state) {
    const seconds = Math.ceil(ROUND_SECONDS - state.time);
    element('time').textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    element('score').textContent = state.score;
    element('level').textContent = state.level;
    element('lives').textContent = '♥'.repeat(state.lives) + '♡'.repeat(3 - state.lives);
    element('lives').setAttribute('aria-label', `${state.lives} lives`);
    element('paddle').style.left = position(state.lane);
    lanes.forEach((lane, index) => lane.classList.toggle('selected', index === state.lane));
    for (const [drop, card] of dropNodes) {
      if (state.drops.includes(drop)) continue;
      card.remove();
      dropNodes.delete(drop);
    }
    for (const drop of state.drops) {
      let card = dropNodes.get(drop);
      if (!card) {
        card = tile(drop.letter);
        card.dataset.lane = drop.lane;
        card.style.left = position(drop.lane + 0.5);
        element('drops').append(card);
        dropNodes.set(drop, card);
      }
      card.style.top = `${38 + drop.progress * 298}px`;
    }
    const tray = state.tray.join('');
    if (tray !== previousTray) {
      element('tray-size').textContent = `${tray.length} / ${CAPACITY}`;
      element('tray').closest('.tray-panel').dataset.full = tray.length === CAPACITY;
      element('tray').replaceChildren(...Array.from({ length: CAPACITY }, (_, index) => tile(tray[index] ?? '')));
      previousTray = tray;
    }
    if (state.feedback !== previousFeedback) {
      const feedback = state.feedback ?? { kind: 'ready', word: 'READY', note: 'Catch letters to make a word.' };
      element('feedback-label').parentElement.dataset.kind = feedback.kind;
      element('feedback-label').textContent = feedback.kind === 'success' ? 'FORGED' : 'AT THE ANVIL';
      element('feedback-word').textContent = feedback.word;
      element('feedback-points').textContent = feedback.points ? `+${feedback.points} POINTS` : '';
      element('feedback-note').textContent = feedback.note;
      if (animateFeedback && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        element('feedback-word').animate([{ opacity: 0.55 }, { opacity: 1 }], { duration: 180 });
      }
      previousFeedback = state.feedback;
    }
    if (state.score !== previousScore) {
      showWords('recent', state.history.slice(-2).reverse());
      previousScore = state.score;
    }
  }

  function draw(state, screen, best) {
    if (screen !== previousScreen) {
      for (const panel of ['start', 'play', 'end']) {
        element(panel).hidden = panel !== screen && !(panel === 'play' && screen === 'paused');
      }
      element('paused').hidden = screen !== 'paused';
      element('play').inert = screen === 'paused';
      if (screen === 'end') {
        element('end-reason').textContent = state.ended;
        element('end-score').textContent = state.score;
        element('end-best').textContent = `BEST SCORE  ${best}`;
        const highest = [...state.history].sort((left, right) => right.points - left.points);
        const unique = highest.filter((entry, index) => highest.findIndex(row => row.word === entry.word) === index);
        showWords('best-words', unique.slice(0, 4));
        element('end-count').textContent = state.history.length
          ? `${state.history.length} words forged · Level ${state.level} reached`
          : 'No words forged this shift.';
      }
      previousScreen = screen;
    }
    if (previousWorld !== state) {
      previousFeedback = undefined;
      previousScore = undefined;
      previousWorld = state;
    }
    if (screen === 'play') drawPlay(state);
  }

  return draw;
}
