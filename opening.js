(() => {
  const opening = document.querySelector('.site-opening');
  if (!opening) return;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const navigation = performance.getEntriesByType('navigation')[0];
  if (motion.matches || location.hash || scrollY > 1 || navigation?.type === 'back_forward') return;

  const skipButton = opening.querySelector('.site-opening-skip');
  let skipTimer = 0;

  function finish() {
    clearTimeout(skipTimer);
    opening.hidden = true;
    opening.classList.remove('is-skipping');
    opening.removeEventListener('animationend', endAnimation);
    skipButton.removeEventListener('click', skip);
    document.removeEventListener('keydown', onEscape);
    window.removeEventListener('scroll', onScroll);
    motion.removeEventListener('change', finish);
  }

  function endAnimation(event) {
    if (event.target === opening && event.animationName === 'opening-handoff') finish();
  }

  function skip() {
    if (opening.classList.contains('is-skipping')) return;
    opening.classList.add('is-skipping');
    skipTimer = setTimeout(finish, 320);
  }

  function onEscape(event) {
    if (event.key === 'Escape') skip();
  }

  function onScroll() {
    if (scrollY > 1) skip();
  }

  opening.addEventListener('animationend', endAnimation);
  skipButton.addEventListener('click', skip);
  document.addEventListener('keydown', onEscape);
  window.addEventListener('scroll', onScroll, { passive: true });
  motion.addEventListener('change', finish, { once: true });
  opening.hidden = false;
})();
