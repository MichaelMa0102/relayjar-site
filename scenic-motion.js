'use strict';

(() => {
  const hero = document.getElementById('hero');
  const video = document.getElementById('shore-video');
  const button = document.getElementById('shore-motion');
  const label = document.getElementById('shore-motion-label');
  const source = video?.dataset.src;
  if (!hero || !video || !button || !label || !source) return;

  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;
  const viewportMargin = 80;
  let nearViewport = isNearViewport();
  let playbackChoice;
  let playAttempt;
  let unavailable = false;

  function isNearViewport() {
    const bounds = hero.getBoundingClientRect();
    return bounds.bottom > -viewportMargin && bounds.top < window.innerHeight + viewportMargin;
  }

  function wantsPlayback() {
    const mayAutoplay = !motionPreference.matches && !connection?.saveData;
    return !unavailable && nearViewport && !document.hidden && (playbackChoice ?? mayAutoplay);
  }

  function canPause() {
    return Boolean(playAttempt) || !video.paused;
  }

  function updateButton() {
    button.hidden = unavailable;
    const active = canPause();
    button.dataset.active = String(active);
    const chinese = document.documentElement.lang.toLowerCase().startsWith('zh');
    label.textContent = chinese
      ? (active ? '暂停动景' : '播放动景')
      : (active ? 'Pause motion' : 'Play motion');
  }

  function stopVideo() {
    const wasActive = canPause();
    playAttempt = null;
    if (wasActive) video.pause();
    delete video.dataset.playing;
  }

  function usePoster() {
    unavailable = true;
    stopVideo();
    updateButton();
  }

  async function startVideo() {
    const attempt = {};
    playAttempt = attempt;
    if (!video.hasAttribute('src')) video.src = source;

    try {
      await video.play();
    } catch (error) {
      if (playAttempt !== attempt) return;
      if (error?.name === 'NotAllowedError' || error?.name === 'AbortError') {
        playbackChoice = false;
        stopVideo();
        updateButton();
      } else {
        usePoster();
      }
    } finally {
      if (playAttempt === attempt) {
        playAttempt = null;
        updateButton();
      }
    }
  }

  function syncPlayback() {
    if (!wantsPlayback()) stopVideo();
    else if (!canPause()) void startVideo();
    updateButton();
  }

  button.addEventListener('click', () => {
    playbackChoice = !canPause();
    nearViewport = isNearViewport();
    syncPlayback();
  });

  video.addEventListener('playing', () => {
    if (wantsPlayback() && !video.paused) video.dataset.playing = 'true';
    updateButton();
  });
  video.addEventListener('pause', () => {
    if (video.paused) delete video.dataset.playing;
    updateButton();
  });
  video.addEventListener('error', usePoster);
  document.addEventListener('visibilitychange', syncPlayback);
  document.addEventListener('relay-language-change', updateButton);
  if (motionPreference.addEventListener) motionPreference.addEventListener('change', syncPlayback);
  else motionPreference.addListener(syncPlayback);
  connection?.addEventListener?.('change', syncPlayback);

  if (typeof IntersectionObserver === 'function') {
    const observer = new IntersectionObserver(([entry]) => {
      nearViewport = entry.isIntersecting;
      syncPlayback();
    }, { rootMargin: `${viewportMargin}px 0px` });
    observer.observe(hero);
  } else {
    const followViewport = () => {
      nearViewport = isNearViewport();
      syncPlayback();
    };
    window.addEventListener('scroll', followViewport, { passive: true });
    window.addEventListener('resize', followViewport);
  }

  syncPlayback();
})();
