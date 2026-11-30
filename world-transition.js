const textureUrl = new URL('./assets/globe-earth.jpg', import.meta.url).href;
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const phoneScreen = window.matchMedia('(max-width: 690px), (hover: none) and (pointer: coarse) and (max-height: 540px)');
const earth = new Image();
earth.decoding = 'async';
earth.fetchPriority = 'low';

function loadEarth() {
  if (!phoneScreen.matches && !reducedMotion.matches && !earth.hasAttribute('src')) earth.src = textureUrl;
}

loadEarth();

let earthPixels;

function readEarth() {
  if (earthPixels) return earthPixels;
  if (!earth.complete || !earth.naturalWidth) return null;
  const source = document.createElement('canvas');
  source.width = earth.naturalWidth;
  source.height = earth.naturalHeight;
  const context = source.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(earth, 0, 0);
  earthPixels = context.getImageData(0, 0, source.width, source.height);
  return earthPixels;
}

function paintEarth(canvas, animation, duration) {
  const texture = readEarth();
  const context = canvas.getContext('2d');
  if (!texture || !context) return () => {};

  const size = canvas.width;
  const image = context.createImageData(size, size);
  const samples = [];
  for (let row = 0; row < size; row += 1) {
    const y = 1 - (row + .5) * 2 / size;
    const latitude = Math.asin(y);
    const sourceRow = Math.min(texture.height - 1, Math.round((.5 - latitude / Math.PI) * texture.height));
    for (let column = 0; column < size; column += 1) {
      const x = (column + .5) * 2 / size - 1;
      const distance = x * x + y * y;
      if (distance >= 1) continue;
      const z = Math.sqrt(1 - distance);
      const longitude = Math.atan2(x, z);
      const sourceColumn = Math.round((.5 + longitude / (2 * Math.PI)) * texture.width);
      const light = .49 + .61 * Math.max(0, -.43 * x + .48 * y + .76 * z);
      const rim = (1 - z) ** 3;
      samples.push({ target: (row * size + column) * 4, sourceColumn, sourceRow, light, rim });
    }
  }

  let frame;
  let lastPaint = -Infinity;
  function draw(time) {
    if (time - lastPaint >= 27) {
      const progress = Math.min(1, Math.max(0, Number(animation.currentTime || 0) / duration));
      const shift = Math.round((.88 + .47 * progress) * texture.width);
      for (const { target, sourceColumn, sourceRow, light, rim } of samples) {
        const pixel = (sourceRow * texture.width + (sourceColumn + shift) % texture.width) * 4;
        image.data[target] = texture.data[pixel] * light + 24 * rim;
        image.data[target + 1] = texture.data[pixel + 1] * light + 46 * rim;
        image.data[target + 2] = texture.data[pixel + 2] * light + 70 * rim;
        image.data[target + 3] = 255;
      }
      context.putImageData(image, 0, 0);
      lastPaint = time;
    }
    if (animation.playState !== 'finished') frame = window.requestAnimationFrame(draw);
  }

  draw(performance.now());
  return () => window.cancelAnimationFrame(frame);
}

function animateGlobe(overlay) {
  loadEarth();
  overlay.innerHTML = `<div class="world-switch__wash"></div>
    <div class="world-switch__globe"><div class="world-switch__surface"><canvas width="208" height="208"></canvas></div></div>`;
  const wash = overlay.querySelector('.world-switch__wash');
  const globe = overlay.querySelector('.world-switch__globe');
  const surface = overlay.querySelector('.world-switch__surface');
  const radius = globe.offsetWidth / 2;
  const width = overlay.offsetWidth;
  const rollDuration = 1000;

  const roll = globe.animate([
    { transform: `translate3d(${width + radius * .4}px,-50%,0)` },
    { transform: `translate3d(${-radius - 12}px,-50%,0)` },
  ], { duration: rollDuration, easing: 'linear', fill: 'both' });
  surface.animate([{ transform: 'rotate(14deg)' }, { transform: 'rotate(-129deg)' }],
    { duration: rollDuration, easing: 'linear', fill: 'both' });
  const cover = wash.animate([{ transform: 'translateX(100%)' }, { transform: 'translateX(0)' }],
    { duration: 800, easing: 'linear', fill: 'both' });

  let stopPainting;
  try { stopPainting = paintEarth(overlay.querySelector('canvas'), roll, rollDuration); }
  catch { /* The sphere has a CSS fallback when the texture is unavailable. */ }

  return { cover, stopPainting, revealDuration: 310 };
}

function animateRoad(overlay) {
  overlay.innerHTML = `<div class="road-switch__track"></div>
    <div class="road-switch__car">
      <div class="road-car__luggage"><i></i><i></i></div>
      <div class="road-car__cabin"><i></i><i></i></div>
      <div class="road-car__body"></div>
      <div class="road-car__wheel road-car__wheel--front"></div>
      <div class="road-car__wheel road-car__wheel--rear"></div>
    </div>`;
  const car = overlay.querySelector('.road-switch__car');
  const exit = car.animate([
    { transform: `translate3d(${overlay.offsetWidth - 12}px,0,0)` },
    { transform: `translate3d(${-car.offsetWidth - 12}px,0,0)` },
  ], { duration: 760, easing: 'linear', fill: 'both' });
  const cover = overlay.animate([{ opacity: 0 }, { opacity: 1, offset: .42 }, { opacity: 1 }],
    { duration: 365, easing: 'linear', fill: 'both' });
  return { cover, exit, revealDuration: 150 };
}

export async function rollWorldTransition(swapPage) {
  if (reducedMotion.matches || document.hidden || typeof Element.prototype.animate !== 'function') {
    swapPage();
    return;
  }

  const mobile = phoneScreen.matches;
  const overlay = document.createElement('div');
  overlay.className = mobile ? 'world-switch road-switch' : 'world-switch';
  overlay.setAttribute('aria-hidden', 'true');
  document.body.append(overlay);
  let transition;
  let swapped = false;

  try {
    transition = mobile ? animateRoad(overlay) : animateGlobe(overlay);
    await transition.cover.finished.catch(() => {});
    swapped = true;
    swapPage();
    if (transition.exit) await transition.exit.finished.catch(() => {});
    const reveal = overlay.animate([{ opacity: 1 }, { opacity: 0 }],
      { duration: transition.revealDuration, easing: 'ease-out', fill: 'both' });
    await reveal.finished.catch(() => {});
  } finally {
    transition?.stopPainting?.();
    overlay.remove();
    if (!swapped) swapPage();
  }
}
