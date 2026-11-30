import { panoramaCredits } from './panorama-credits.js';

const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const players = new Map();
const warmups = new Map();
const lookAhead = 6;
const maxWarmups = 2;
let enabledByUser;

const observer = typeof IntersectionObserver === 'function' ? new IntersectionObserver(entries => {
  for (const entry of entries) {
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
  const connection = navigator.connection;
  const entries = [...players];
  const lastOnScreen = entries.findLastIndex(([, player]) => player.visibility >= .2);
  const canWarm = playbackEnabled() && !document.hidden && !motionPreference.matches && !connection?.saveData
    && connection?.effectiveType !== 'slow-2g' && connection?.effectiveType !== '2g';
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

function syncPlayback() {
  const enabled = playbackEnabled();
  const label = enabled ? 'Приостановить панорамы' : 'Включить панорамы';
  for (const control of document.querySelectorAll('[data-panorama-control]')) {
    control.dataset.paused = String(!enabled);
    control.setAttribute('aria-label', label);
    control.title = label;
  }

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
  for (const video of players.keys()) {
    finishWarmup(video);
    video.pause();
    if (video.hasAttribute('src')) resetSource(video);
  }
  players.clear();

  for (const video of root.querySelectorAll('[data-panorama-src]')) {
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
  root.querySelector('[data-panorama-control]')?.addEventListener('click', () => {
    enabledByUser = !playbackEnabled();
    syncPlayback();
  });
  syncPlayback();
}

motionPreference.addEventListener('change', syncPlayback);
document.addEventListener('visibilitychange', syncPlayback);
