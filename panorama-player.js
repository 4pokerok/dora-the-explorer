import { panoramaCredits } from './panorama-credits.js';

const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const players = new Map();
const warmups = new Map();
const lookAhead = 6;
const maxWarmups = 2;
const sceneDuration = 6800;
const fadeDuration = 750;
let enabledByUser;
let sceneCarousel;

const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.target === sceneCarousel?.element) sceneCarousel.visibility = entry.intersectionRatio;
    const player = players.get(entry.target);
    if (player) player.visibility = entry.intersectionRatio;
  }
  syncPlayback();
}, { threshold: [0, .2, .4, .65, 1] }) : null;

export function panoramaPoster(id) {
  return Object.hasOwn(panoramaCredits, id) ? `assets/videos/${id}.jpg` : `assets/${id}.jpg`;
}

export function panoramaVideo(id) {
  if (!Object.hasOwn(panoramaCredits, id)) return '';
  return `<video class="panorama-video" data-panorama-src="assets/videos/${id}.mp4" muted playsinline loop preload="none" aria-hidden="true"></video>`;
}

export const panoramaControl = '<button class="panorama-control" type="button" data-panorama-control aria-label="Приостановить панорамы" title="Приостановить панорамы"></button>';

function playbackEnabled() {
  return enabledByUser ?? (!motionPreference.matches && !navigator.connection?.saveData);
}

function backgroundLoadingAllowed() {
  const connection = navigator.connection;
  return playbackEnabled() && !document.hidden && !motionPreference.matches && !connection?.saveData
    && connection?.effectiveType !== 'slow-2g' && connection?.effectiveType !== '2g';
}

function attachSource(video) {
  if (video.hasAttribute('src')) return;
  video.preload = 'auto';
  video.src = video.dataset.panoramaSrc;
}

function finishWarmup(video) {
  const timeout = warmups.get(video);
  if (timeout === undefined) return false;
  window.clearTimeout(timeout);
  warmups.delete(video);
  return true;
}

function resetSource(video) {
  video.preload = 'none';
  video.removeAttribute('src');
  video.load();
}

function warmUpcoming(active) {
  const entries = [...players];
  const lastOnScreen = entries.findLastIndex(([, player]) => player.visibility >= .2);
  const canWarm = backgroundLoadingAllowed() && sceneCarousel?.visibility !== -1;
  const upcoming = canWarm ? entries.slice(lastOnScreen + 1, lastOnScreen + 1 + lookAhead) : [];
  const candidates = new Set(upcoming.map(([video]) => video));

  for (const video of warmups.keys()) {
    if (active.has(video)) finishWarmup(video);
    else if (!candidates.has(video)) {
      finishWarmup(video);
      resetSource(video);
    }
  }

  for (const [video, player] of upcoming) {
    if (warmups.size >= maxWarmups) break;
    if (player.failed || player.warmupTimedOut || video.hasAttribute('src')) continue;
    warmups.set(video, window.setTimeout(() => {
      finishWarmup(video);
      // If the browser ignores preload, let the next videos try and keep normal playback available.
      if (video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
        player.warmupTimedOut = true;
        resetSource(video);
      }
      syncPlayback();
    }, 8000));
    attachSource(video);
  }
}

function createSceneCarousel(element) {
  const slides = [...element.querySelectorAll('[data-scene-slide]')];
  const videos = slides.map(slide => slide.querySelector('video'));
  const caption = element.querySelector('[data-scene-caption]');
  const captionCountry = caption.querySelector('strong');
  const captionPlace = caption.querySelector('span');
  const selectors = [...element.querySelectorAll('[data-scene-select]')];
  let current = 0;
  let outgoing;
  let timer;
  let fadeTimer;
  let running = false;

  function scheduleNext(captionBlurred = false) {
    window.clearTimeout(timer);
    if (!running || (!captionBlurred && document.activeElement === caption)) return;
    timer = window.setTimeout(() => showScene((current + 1) % slides.length), sceneDuration);
  }

  function warmNext() {
    if (running && backgroundLoadingAllowed()) attachSource(videos[(current + 1) % slides.length]);
  }

  function playCurrent() {
    const video = videos[current];
    video.muted = true;
    attachSource(video);
    video.play().catch(() => {
      // The scene still has a matching poster if autoplay is unavailable.
      warmNext();
    });
  }

  function showScene(index) {
    if (index !== current) {
      videos[current].pause();
      window.clearTimeout(fadeTimer);
      outgoing?.classList.remove('is-outgoing');
      outgoing = slides[current];
      outgoing.classList.replace('is-current', 'is-outgoing');
      fadeTimer = window.setTimeout(() => outgoing.classList.remove('is-outgoing'), fadeDuration);
      selectors[current].setAttribute('aria-pressed', 'false');

      current = index;
      const slide = slides[current];
      const video = videos[current];
      slide.classList.add('is-current');
      selectors[current].setAttribute('aria-pressed', 'true');
      if (caption.hasAttribute('href')) caption.href = `#country/${slide.dataset.sceneSlide}`;
      captionCountry.textContent = slide.dataset.countryName;
      captionPlace.textContent = slide.dataset.place;
      if (video.readyState >= HTMLMediaElement.HAVE_METADATA) video.currentTime = 0;
      if (running) playCurrent();
    }
    scheduleNext();
  }

  for (const [index, selector] of selectors.entries()) {
    selector.addEventListener('click', () => showScene(index));
  }
  for (const [index, video] of videos.entries()) {
    video.addEventListener('playing', () => {
      video.classList.add('is-playing');
      if (index === current) warmNext();
    });
    video.addEventListener('error', () => video.classList.remove('is-playing'));
  }
  caption.addEventListener('focus', () => window.clearTimeout(timer));
  caption.addEventListener('blur', () => scheduleNext(true));

  return {
    element,
    visibility: observer ? -1 : 1,
    sync(enabled) {
      const shouldRun = enabled && !document.hidden && this.visibility >= .2;
      if (shouldRun === running) return;
      running = shouldRun;
      if (running) playCurrent();
      else videos[current].pause();
      scheduleNext();
    },
    dispose() {
      running = false;
      window.clearTimeout(timer);
      window.clearTimeout(fadeTimer);
      for (const video of videos) {
        video.pause();
        if (video.hasAttribute('src')) resetSource(video);
      }
    },
  };
}

function syncPlayback() {
  const enabled = playbackEnabled();
  const label = enabled ? 'Приостановить панорамы' : 'Включить панорамы';
  for (const control of document.querySelectorAll('[data-panorama-control]')) {
    control.dataset.paused = String(!enabled);
    control.setAttribute('aria-label', label);
    control.title = label;
  }
  sceneCarousel?.sync(enabled);

  const active = new Set();
  if (enabled && !document.hidden) {
    const visible = [...players].filter(([, player]) => player.visibility >= .2 && !player.failed);
    visible.sort((a, b) => b[1].visibility - a[1].visibility);
    for (const [video] of visible.slice(0, 6)) active.add(video);
  }

  for (const [video, player] of players) {
    if (!active.has(video)) {
      if (player.requested) video.pause();
      player.requested = false;
    } else if (!player.requested) {
      player.requested = true;
      video.muted = true;
      attachSource(video);
      video.play().catch(() => {
        // Keep the poster visible if the browser declines autoplay.
      });
    }
  }
  warmUpcoming(active);
}

export function mountPanoramas(root) {
  observer?.disconnect();
  sceneCarousel?.dispose();
  const carousel = root.querySelector('[data-scene-carousel]');
  sceneCarousel = carousel ? createSceneCarousel(carousel) : null;
  if (carousel) observer?.observe(carousel);
  for (const video of players.keys()) {
    finishWarmup(video);
    video.pause();
    if (video.hasAttribute('src')) resetSource(video);
  }
  players.clear();

  for (const video of root.querySelectorAll('[data-panorama-src]')) {
    if (carousel?.contains(video)) continue;
    players.set(video, { visibility: observer ? 0 : 1, requested: false, failed: false, warmupTimedOut: false });
    const warmupReady = () => {
      if (finishWarmup(video)) syncPlayback();
    };
    video.addEventListener('canplaythrough', warmupReady);
    video.addEventListener('suspend', () => {
      if (video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) warmupReady();
    });
    video.addEventListener('playing', () => video.classList.add('is-playing'), { once: true });
    video.addEventListener('error', () => {
      const player = players.get(video);
      if (!player) return;
      player.failed = true;
      finishWarmup(video);
      video.classList.remove('is-playing');
      syncPlayback();
    }, { once: true });
    observer?.observe(video);
  }
  for (const control of root.querySelectorAll('[data-panorama-control]')) {
    control.addEventListener('click', () => {
      enabledByUser = !playbackEnabled();
      syncPlayback();
    });
  }
  syncPlayback();
}

motionPreference.addEventListener('change', syncPlayback);
document.addEventListener('visibilitychange', syncPlayback);
