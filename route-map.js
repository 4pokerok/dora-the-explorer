import { routePoints } from './route-points.js';

const tileUrl = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const attribution = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
let libraryPromise;

function loadLeaflet() {
  if (libraryPromise) return libraryPromise;
  const css = document.createElement('link');
  css.rel = 'stylesheet';
  css.href = 'assets/leaflet/leaflet.css';
  const script = document.createElement('script');
  script.src = 'assets/leaflet/leaflet.js';

  function load(element) {
    return new Promise((resolve, reject) => {
      element.addEventListener('load', resolve, { once: true });
      element.addEventListener('error', reject, { once: true });
      document.head.append(element);
    });
  }

  libraryPromise = Promise.all([load(css), load(script)]).then(() => window.L).catch(error => {
    css.remove();
    script.remove();
    libraryPromise = undefined;
    throw error;
  });
  return libraryPromise;
}

function popupContent(day, name, description) {
  const popup = document.createElement('div');
  popup.className = 'route-popup';
  const label = document.createElement('span');
  const title = document.createElement('strong');
  const copy = document.createElement('p');
  label.textContent = day;
  title.textContent = name;
  copy.textContent = description;
  popup.append(label, title, copy);
  return popup;
}

export function mountRouteMap(root, country) {
  const container = root.querySelector('[data-route-map]');
  const status = root.querySelector('[data-route-map-status]');
  const overview = root.querySelector('[data-route-overview]');
  const buttons = [...root.querySelectorAll('[data-route-stop]')];
  const points = routePoints[country.id];
  const markers = [];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let map;
  let resize;
  let activeStop = 0;

  function selectStop(index, openPopup = true) {
    activeStop = index;
    buttons.forEach((button, i) => {
      const active = index === i;
      button.setAttribute('aria-expanded', String(active));
      document.getElementById(button.getAttribute('aria-controls')).hidden = !active;
      markers[i]?.getElement()?.classList.toggle('is-selected', active);
      markers[i]?.setZIndexOffset(active ? 100 : 0);
    });
    if (openPopup) markers[index]?.openPopup();
  }

  buttons.forEach((button, i) => button.addEventListener('click', () => selectStop(i)));

  loadLeaflet().then(L => {
    if (!container.isConnected) return;
    map = L.map(container, { scrollWheelZoom: false, zoomControl: false, attributionControl: false, zoomAnimation: !reducedMotion });
    L.control.attribution({ prefix: false }).addTo(map);
    L.control.zoom({ position: 'topright', zoomInTitle: 'Приблизить карту', zoomOutTitle: 'Отдалить карту' }).addTo(map);

    let hasTiles = false;
    L.tileLayer(tileUrl, { maxZoom: 18, attribution, referrerPolicy: 'strict-origin-when-cross-origin' })
      .on('tileload', () => {
        hasTiles = true;
        status.hidden = true;
      })
      .on('load', () => {
        if (!hasTiles) {
          status.textContent = 'Подложка карты недоступна';
          status.hidden = false;
        }
      }).addTo(map);

    L.polyline(points, { color: '#7f431f', opacity: .27, weight: 7, interactive: false }).addTo(map);
    L.polyline(points, { color: '#bf4b23', dashArray: '5 8', weight: 3, interactive: false }).addTo(map);

    function showRoute() {
      map.closePopup();
      map.fitBounds(points, { padding: [37, 37], maxZoom: 13, animate: false });
    }

    showRoute();
    for (const [i, point] of points.entries()) {
      const [day, name, description] = country.route[i];
      const icon = L.divIcon({ className: 'route-marker', html: `<span style="--stop-index:${i}">${i + 1}</span>`, iconSize: [40, 40] });
      const marker = L.marker(point, { icon, title: `${day}: ${name}` })
        .addTo(map)
        .bindPopup(popupContent(day, name, description), { closeButton: false, minWidth: 160, maxWidth: 255, offset: [0, -20] });
      marker.getElement()?.setAttribute('aria-label', `${day}: ${name}`);
      marker.on('popupopen', () => selectStop(i, false));
      markers.push(marker);
    }

    selectStop(activeStop, false);
    overview.hidden = false;
    overview.addEventListener('click', showRoute);
    if (typeof ResizeObserver === 'function') {
      resize = new ResizeObserver(() => map.invalidateSize({ debounceMoveend: true, pan: false }));
      resize.observe(container);
    }
  }).catch(() => {
    status.textContent = 'Карта недоступна. Можно открыть любую остановку в списке.';
    status.hidden = false;
  });

  return () => {
    resize?.disconnect();
    map?.remove();
  };
}
