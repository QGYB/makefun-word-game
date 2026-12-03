import { LANES } from './config.js';

export function bindInput(stage, board, actions) {
  stage.addEventListener('click', event => {
    const button = event.target.closest('button[data-action]');
    if (button) actions[button.dataset.action]();
  });

  board.addEventListener('pointermove', event => {
    const bounds = board.getBoundingClientRect();
    actions.select(Math.floor((event.clientX - bounds.left) / bounds.width * LANES));
  });

  document.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key;
    if (key === 'Tab' || event.target instanceof HTMLButtonElement && (key === 'Enter' || key === ' ')) return;
    if (!['ArrowLeft', 'ArrowRight', 'Enter', ' ', 'Escape'].includes(key)) return;
    event.preventDefault();
    if (key === 'ArrowLeft') actions.move(-1);
    if (key === 'ArrowRight') actions.move(1);
    if (event.repeat) return;
    if (key === 'Enter') actions.start();
    if (key === ' ') actions.forge();
    if (key === 'Escape') actions.pause();
  });
}
