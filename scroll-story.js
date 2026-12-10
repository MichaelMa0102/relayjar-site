'use strict';

(() => {
  const root = document.documentElement;
  const hero = document.getElementById('hero');
  const chapters = [...document.querySelectorAll('[data-scroll-chapter]')];
  const log = document.getElementById('log');
  const logStage = log.querySelector('.log-stage');
  const logCards = [...log.querySelectorAll('.log-grid > li')];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const pinnedLog = matchMedia('(min-width: 961px) and (min-height: 720px)');
  let frame = 0;

  function clamp(value) {
    return Math.max(0, Math.min(1, value));
  }

  function reveal(top, start, end) {
    const progress = clamp((start - top) / (start - end));
    return progress * progress * (3 - 2 * progress);
  }

  function draw() {
    frame = 0;
    const height = window.innerHeight;
    const heroBounds = hero.getBoundingClientRect();
    const pushIn = clamp(-heroBounds.top / (Math.min(heroBounds.height, height) * .82));
    const chapterTops = chapters.map(chapter => chapter.getBoundingClientRect().top);
    const pinned = pinnedLog.matches;
    const logTop = log.getBoundingClientRect().top;
    const logStyle = getComputedStyle(log);
    const stageTop = logTop + parseFloat(logStyle.paddingTop);
    const runway = log.offsetHeight - logStage.offsetHeight
      - parseFloat(logStyle.paddingTop) - parseFloat(logStyle.paddingBottom);
    const distance = pinned ? parseFloat(getComputedStyle(logStage).top) - stageTop : 0;

    // offsetTop is measured from the stage and excludes a card's reveal transform.
    const cardEntries = pinned ? [
      reveal(stageTop, height * .81, height * .34),
      reveal(-distance, -runway * .06, -runway * .32),
      reveal(-distance, -runway * .46, -runway * .73),
    ] : logCards.map(card => reveal(stageTop + card.offsetTop, height * .9, height * .59));

    hero.style.setProperty('--push-in', (1 - (1 - pushIn) ** 2).toFixed(3));
    chapters.forEach((chapter, index) => {
      const top = chapterTops[index];
      chapter.style.setProperty('--heading-entry', reveal(top, height * .85, height * .28).toFixed(3));
      chapter.style.setProperty('--content-entry', reveal(top, height * .68, height * .09).toFixed(3));
    });
    logCards.forEach((card, index) => card.style.setProperty('--card-entry', cardEntries[index].toFixed(3)));
  }

  function requestDraw() {
    if (!frame && !reducedMotion.matches) frame = requestAnimationFrame(draw);
  }

  function syncMotion() {
    root.toggleAttribute('data-scroll-story', !reducedMotion.matches);
    if (!reducedMotion.matches) draw();
  }

  window.addEventListener('scroll', requestDraw, { passive: true });
  window.addEventListener('resize', requestDraw);
  window.addEventListener('pageshow', requestDraw);
  document.addEventListener('relay-language-change', requestDraw);
  reducedMotion.addEventListener('change', syncMotion);
  document.fonts?.ready.then(requestDraw);
  syncMotion();
})();
