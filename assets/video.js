'use strict';

let activePlayer;

function closePlayer(restoreFocus) {
  if (!activePlayer) return;
  const { card, link } = activePlayer;
  activePlayer = undefined;
  card.replaceChildren(link);
  if (restoreFocus) link.focus();
}

document.addEventListener('click', (event) => {
  const link = event.target.closest('a[data-player]');
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey ||
      event.ctrlKey || event.shiftKey || event.altKey) return;

  event.preventDefault();
  closePlayer(false);
  const card = link.closest('.video-card');
  const frame = document.createElement('iframe');
  frame.src = link.dataset.player;
  frame.title = link.getAttribute('aria-label');
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
  frame.allowFullscreen = true;
  frame.referrerPolicy = 'strict-origin-when-cross-origin';

  const actions = document.createElement('div');
  actions.className = 'player-actions';
  const close = document.createElement('button');
  close.type = 'button';
  close.textContent = 'Close player';
  close.addEventListener('click', () => closePlayer(true));

  const external = document.createElement('a');
  external.href = link.href;
  external.textContent = 'Open on ' + link.querySelector('.video-provider').textContent;
  actions.append(close, external);
  activePlayer = { card, link };
  card.replaceChildren(frame, actions);
  close.focus();
});
