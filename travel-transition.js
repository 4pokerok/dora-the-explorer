const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

export async function playTravelTransition(swapPage) {
  if (reducedMotion.matches || document.hidden || typeof Element.prototype.animate !== 'function') {
    swapPage();
    return;
  }

  const overlay = document.createElement('div');
  overlay.className = 'travel-transition';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.innerHTML = `
    <div class="travel-transition__panel travel-transition__panel--top"><span>TRAVEL</span></div>
    <div class="travel-transition__panel travel-transition__panel--bottom"><span>TRAVEL</span></div>
    <div class="travel-transition__plane"></div>`;
  document.body.append(overlay);

  const panels = [...overlay.querySelectorAll('.travel-transition__panel')];
  const plane = overlay.querySelector('.travel-transition__plane');
  const flightDistance = 'calc(50dvh + var(--travel-plane-width))';
  let swapped = false;

  try {
    const cover = overlay.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 145, easing: 'ease-out', fill: 'both',
    }).finished.catch(() => {});
    const flight = plane.animate([
      { transform: `translateY(${flightDistance})` },
      { transform: `translateY(calc(-1 * ${flightDistance}))` },
    ], { duration: 900, easing: 'linear', fill: 'both' }).finished.catch(() => {});

    for (const panel of panels) {
      panel.firstElementChild.animate([
        { transform: 'translateY(calc(50dvh + 1em))' },
        { transform: 'translateY(0)' },
      ], { duration: 680, delay: 175, easing: 'cubic-bezier(.18,.68,.3,1)', fill: 'both' });
    }

    await cover;
    swapped = true;
    swapPage();

    await flight;
    await Promise.all(panels.map((panel, index) => panel.animate([
      { transform: 'translateY(0)' },
      { transform: `translateY(${index === 0 ? '-51%' : '51%'})` },
    ], { duration: 560, easing: 'cubic-bezier(.7,.05,.24,1)', fill: 'both' }).finished.catch(() => {})));
  } finally {
    overlay.remove();
    if (!swapped) swapPage();
  }
}
