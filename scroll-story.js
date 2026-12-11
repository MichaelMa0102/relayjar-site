'use strict';

(() => {
  const root = document.documentElement;
  const chapters = [...document.querySelectorAll('[data-scroll-chapter]')];
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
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
    const chapterTops = chapters.map(chapter => chapter.getBoundingClientRect().top);

    chapters.forEach((chapter, index) => {
      const top = chapterTops[index];
      chapter.style.setProperty('--heading-entry', reveal(top, height * .85, height * .28).toFixed(3));
      chapter.style.setProperty('--content-entry', reveal(top, height * .68, height * .09).toFixed(3));
    });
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
