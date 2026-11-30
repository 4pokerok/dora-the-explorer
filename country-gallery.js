import { galleryPhotos } from './gallery-photos.js?v=country-galleries';

const galleryDialog = document.querySelector('#gallery-dialog');
const galleryHeading = galleryDialog.querySelector('#gallery-heading');
const galleryImage = galleryDialog.querySelector('.gallery-image');
const galleryAuthor = galleryDialog.querySelector('.gallery-author');
const galleryLicense = galleryDialog.querySelector('.gallery-license');
const galleryCounter = galleryDialog.querySelector('.gallery-counter');
let activePhotos = [];
let activeIndex = 0;

const photoPath = (photo, suffix = '') => `assets/gallery/${photo.file}${suffix}.webp`;

export function countryGallery(id) {
  const photos = galleryPhotos[id];
  return `<section class="country-gallery" aria-labelledby="country-gallery-heading">
    <h2 id="country-gallery-heading">Фотогалерея</h2>
    <ul class="gallery-grid">${photos.map((photo, index) => `<li>
      <button class="gallery-tile" type="button" data-gallery-index="${index}" aria-haspopup="dialog">
        <span class="gallery-tile-image"><img src="${photoPath(photo, '-preview')}" alt="" loading="lazy" decoding="async"></span>
        <span class="gallery-tile-title">${photo.name}</span>
      </button>
    </li>`).join('')}</ul>
  </section>`;
}

function showPhoto(index) {
  activeIndex = (index + activePhotos.length) % activePhotos.length;
  const photo = activePhotos[activeIndex];
  galleryHeading.textContent = photo.name;
  galleryImage.src = photoPath(photo);
  galleryImage.alt = photo.name;
  galleryAuthor.textContent = photo.author;
  galleryAuthor.href = photo.source;
  galleryLicense.textContent = photo.license;
  if (photo.licenseUrl) galleryLicense.href = photo.licenseUrl;
  else galleryLicense.removeAttribute('href');
  galleryCounter.textContent = `Фото ${activeIndex + 1} из ${activePhotos.length}`;
}

export function mountCountryGallery(root, id) {
  root.querySelector('.country-gallery').addEventListener('click', event => {
    const tile = event.target.closest('[data-gallery-index]');
    if (!tile) return;
    activePhotos = galleryPhotos[id];
    showPhoto(Number(tile.dataset.galleryIndex));
    galleryDialog.showModal();
  });
}

export function closeCountryGallery() {
  if (galleryDialog.open) galleryDialog.close();
}

galleryDialog.querySelector('.gallery-prev').addEventListener('click', () => showPhoto(activeIndex - 1));
galleryDialog.querySelector('.gallery-next').addEventListener('click', () => showPhoto(activeIndex + 1));
galleryDialog.addEventListener('keydown', event => {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  showPhoto(activeIndex + (event.key === 'ArrowLeft' ? -1 : 1));
});
