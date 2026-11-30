import { countries } from './countries.js';
import { mountPanoramas, panoramaControl, panoramaPoster, panoramaVideo } from './panorama-player.js?v=home-panoramas';
import { panoramaCredits } from './panorama-credits.js';
import { mountRouteMap } from './route-map.js';
import { countryGuides } from './country-guides.js';
import { rollWorldTransition } from './world-transition.js?v=travel-transitions';

const questions = [
  ['Где ты хочешь проснуться в первый день?', [
    ['У подножия гор', { 0: 2, 3: -2 }], ['В центре большого города', { 0: -2, 3: 2 }],
    ['В гостинице с видом на море', { 2: 2, 3: -1 }], ['На старой улице недалеко от рынка', { 1: 2, 3: 0 }],
  ]],
  ['Что ты первым делом добавишь в маршрут?', [
    ['Тропу со смотровой площадкой', { 0: 2, 4: 2 }], ['Музей или древний храм', { 1: 2 }],
    ['Рынок и пару местных кафе', { 3: 1, 1: 1, 4: -1 }], ['Пляж, к которому можно возвращаться каждый день', { 2: 2, 4: -2 }],
  ]],
  ['Какой климат тебе ближе?', [
    ['Прохлада и ветер', { 5: -2 }], ['Свежий воздух и мягкое солнце', { 5: -1 }],
    ['Тепло в футболке', { 5: 1 }], ['Настоящая жара', { 5: 2 }],
  ]],
  ['Сколько движения хочется в поездке?', [
    ['Только неспешные прогулки', { 4: -2 }], ['Много гулять, никуда не спеша', { 4: -1 }],
    ['Чередовать отдых с активными днями', { 4: 0 }], ['Целый день на ногах — то, что надо', { 4: 2 }],
  ]],
  ['Насколько тебе важно оказаться у воды?', [
    ['Без моря поездка не та', { 2: 2 }], ['Один день у берега я бы оставил', { 2: 1 }],
    ['Подойдёт озеро или река', { 2: -1 }], ['Горы или город интереснее моря', { 2: -2 }],
  ]],
  ['Какой вечер звучит лучше всего?', [
    ['Ужин в старом квартале', { 1: 2, 3: 0 }], ['Еда на ночном рынке', { 1: 0, 3: 2 }],
    ['Солнце садится над водой', { 2: 2, 3: -1 }], ['Закат после дня в горах', { 0: 2, 3: -2 }],
  ]],
  ['Как много истории ты хочешь в программе?', [
    ['Вокруг неё и строится маршрут', { 1: 2 }], ['Пара памятников и прогулка по старому городу', { 1: 1 }],
    ['Хватит одного интересного места', { 1: 0 }], ['Хочется дикой природы и уединения', { 1: -2, 0: 1, 3: -1 }],
  ]],
  ['Какую фотографию ты бы привёз из поездки?', [
    ['Водопад или дикие скалы', { 0: 2 }], ['Оживлённую улицу', { 3: 2, 0: -1 }],
    ['Каменные стены старого города', { 1: 2, 0: 0 }], ['Бухту и горизонт', { 2: 2, 0: 1 }],
  ]],
  ['Как чаще хочется перемещаться?', [
    ['Пешком или на метро по одному городу', { 3: 2, 4: -1 }], ['Поездом между несколькими городами', { 3: 1, 4: 0 }],
    ['По горным дорогам и тропам', { 0: 2, 4: 2 }], ['Медленно, от пляжа к пляжу', { 2: 2, 4: -2 }],
  ]],
  ['На что точно стоит оставить лишний день?', [
    ['На природу и виды', { 0: 2 }], ['На архитектуру и местную культуру', { 1: 2 }],
    ['На море и полное отсутствие планов', { 2: 2, 4: -2 }], ['На городские открытия и новые вкусы', { 3: 2 }],
  ]],
];

const main = document.querySelector('main');
const dialog = document.querySelector('#order-dialog');
const byId = new Map(countries.map(item => [item.id, item]));
const featured = ['jp', 'is', 'pt'];
const homeScenes = [
  ['jp', 'Фудзи'], ['is', 'Водопад Скоугафосс'], ['pe', 'Мачу-Пикчу'], ['th', 'Побережье Краби'],
].map(([id, place]) => ({ id, place, name: byId.get(id).name }));
const photos = fetch('assets/photos.json').then(response => response.ok ? response.json() : {}).catch(() => ({}));
const matchState = { step: 0, answers: [], result: null };
const countryStates = new Map();
const newQuiz = () => ({ step: 0, answers: [], score: null });
const getCountryState = id => countryStates.get(id) || countryStates.set(id, newQuiz()).get(id);
const guideKey = 'travel-atlas:open-guides';
const openGuides = new Set();
let unmountGuideMap;
try {
  for (const id of JSON.parse(localStorage.getItem(guideKey) || '[]')) {
    if (byId.has(id)) openGuides.add(id);
  }
} catch { /* The current visit can still unlock a guide. */ }

const button = (href, label, kind = '') => `<a class="button ${kind}" href="${href}">${label}</a>`;
const back = (href, label) => `<a class="back" href="${href}">${label}</a>`;
const photo = (id, loading = 'lazy') => `<img src="assets/${id}.jpg" alt="" loading="${loading}" decoding="async">`;
const eyebrow = label => `<p class="eyebrow">${label}</p>`;
const countryCard = item => `<a class="country-card" href="#country/${item.id}">
  <figure><img src="${panoramaPoster(item.id)}" alt="" loading="lazy" decoding="async">
    ${panoramaVideo(item.id)}<span class="location">${item.region}</span></figure>
  <div><h3>${item.name}</h3><p>${item.tagline}</p></div>
</a>`;

function renderHome() {
  const firstScene = homeScenes[0];
  main.innerHTML = `<section class="hero home-hero" aria-labelledby="home-title" data-home-panorama>
    <div class="home-panorama-media" aria-hidden="true">
      ${homeScenes.map(({ id, name, place }, index) => `<div class="home-panorama-slide ${index === 0 ? 'is-current' : ''}"
        data-home-slide="${id}" data-country-name="${name}" data-place="${place}">
        <img class="hero-photo" src="${panoramaPoster(id)}" alt="" ${index === 0 ? 'fetchpriority="high"' : 'fetchpriority="low" decoding="async"'}>
        ${panoramaVideo(id)}</div>`).join('')}
    </div>
    <div class="hero-body">
      ${eyebrow('Интерактивный путеводитель')}
      <h1 id="home-title">Куда тебя<br>тянет<span>?</span></h1>
      <p>Ответь на 10 вопросов и узнай, какая из 25 стран подходит тебе по настроению.</p>
      <a class="button" href="#match" data-new-match>Подобрать страну</a>
    </div>
    <div class="home-panorama-controls">
      <div class="home-panorama-caption">
        <a href="#country/${firstScene.id}" data-home-country><strong>${firstScene.name}</strong><span>${firstScene.place}</span></a>
        ${panoramaControl}
      </div>
      <div class="home-panorama-selector" role="group" aria-label="Выбрать панораму">
        ${homeScenes.map(({ name }, index) => `<button type="button" data-home-select="${index}" aria-label="${name}" aria-pressed="${index === 0}"></button>`).join('')}
      </div>
    </div>
  </section>
  <section id="destinations" class="section" aria-labelledby="destinations-title">
    <div class="section-head"><div>${eyebrow('Атлас путешествий')}<h2 id="destinations-title">Куда поехать</h2></div>
    <div class="panorama-tools">${panoramaControl}${button('#catalog', 'Все 25 стран', 'button-outline')}</div></div>
    <div class="directory-grid">${featured.map(id => countryCard(byId.get(id))).join('')}</div>
  </section>
  <section id="how" class="how" aria-labelledby="how-title">
    <div><h2 id="how-title">Как это работает</h2><a class="button" href="#match" data-new-match>Подобрать страну</a></div>
    <ol><li><strong>Расскажи, как любишь путешествовать</strong><span>Десять вопросов о темпе, климате и любимых занятиях.</span></li>
    <li><strong>Открой свою страну</strong><span>Узнай о ней и проверь себя в мини-викторине.</span></li>
    <li><strong>Забери секретный маршрут</strong><span>Ответь правильно на все три вопроса, чтобы открыть гид.</span></li></ol>
  </section>`;
}

function renderCatalog() {
  main.innerHTML = `<article class="page">${back('#', 'На главную')}<div class="page-top panorama-title"><div>
  ${eyebrow('Атлас путешествий')}<h1 class="page-title">Все направления</h1>
  <p class="lede">Выбери страну, чтобы узнать о ней и открыть викторину.</p></div>${panoramaControl}</div>
  <div class="directory-grid">${countries.map(countryCard).join('')}</div></article>`;
}

function pickCountry(answers) {
  const evidence = Array.from({ length: 6 }, () => []);
  answers.forEach((choice, i) => {
    Object.entries(questions[i][1][choice][1]).forEach(([axis, value]) => evidence[axis].push(value));
  });
  let winner, best = Infinity;
  for (const item of countries) {
    const score = evidence.reduce((sum, values, axis) => {
      if (!values.length) return sum;
      const target = values.reduce((total, value) => total + value, 0) / values.length;
      return sum + (target - item.profile[axis]) ** 2 * Math.min(1.5, .7 + values.length * .13);
    }, 0);
    if (score < best) { best = score; winner = item; }
  }
  return winner;
}

function shuffledOptions(quiz, item, step) {
  const [title, ...choices] = quiz;
  const order = [[1, 0, 2], [0, 2, 1], [2, 1, 0]];
  const offset = (item.id.charCodeAt(0) + item.id.charCodeAt(1) + step) % order.length;
  return [title, order[offset].map(index => [choices[index], index])];
}

function questionForm({ group, title, options, state, count, completeLabel, side, sideLabel, returnTo }) {
  const value = state.answers[state.step];
  main.innerHTML = `<article class="page quiz-page">${back(...returnTo)}<div class="quiz-layout">
    <form class="quiz-content" id="question-form">
      ${eyebrow(group)}
      <div class="progress-wrap"><span id="progress-label">Вопрос ${state.step + 1} из ${count}</span>
        <progress aria-labelledby="progress-label" value="${state.step + 1}" max="${count}"></progress></div>
      <h1 tabindex="-1" id="question-title">${title}</h1>
      <fieldset class="options"><legend class="sr-only">Варианты ответа</legend>
        ${options.map(([label, index]) => `<label class="option"><input type="radio" name="answer" value="${index}" ${value === index ? 'checked' : ''}><span>${label}</span></label>`).join('')}
      </fieldset>
      <div class="quiz-actions">${state.step > 0 ? '<button class="button button-outline" type="button" data-previous>Назад</button>' : ''}
        <button class="button next" ${value === undefined ? 'disabled' : ''} type="submit">${state.step + 1 === count ? completeLabel : 'Продолжить'}</button>
      </div>
    </form><div class="quiz-side">${photo(side, 'eager')}<span class="photo-caption">${sideLabel}</span></div>
    </div></article>`;
}

function connectForm(state, onNext, onPrevious) {
  const form = document.querySelector('#question-form');
  let changingStep = false;

  async function showStep(renderStep, direction = 1) {
    if (changingStep) return;
    changingStep = true;
    const currentUrl = location.href;

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && form.animate) {
      form.inert = true;
      const exit = form.animate([
        { opacity: 1, transform: 'translateX(0)' },
        { opacity: 0, transform: `translateX(${-10 * direction}px)` },
      ], { duration: 120, easing: 'ease-in', fill: 'forwards' });
      await exit.finished.catch(() => {});
    }

    if (!form.isConnected || location.href !== currentUrl) return;
    renderStep();
    if (direction < 0) main.querySelector('.quiz-content')?.classList.add('quiz-reverse');
    focusQuestion();
  }

  form.addEventListener('change', () => {
    if (changingStep) return;
    state.answers[state.step] = Number(new FormData(form).get('answer'));
    form.querySelector('.next').disabled = false;
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (state.answers[state.step] === undefined) return;
    void showStep(onNext);
  });
  form.querySelector('[data-previous]')?.addEventListener('click', () => {
    void showStep(() => {
      state.step -= 1;
      onPrevious();
    }, -1);
  });
}

function focusQuestion() {
  main.querySelector('#question-title, h1')?.focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

function renderMatch() {
  const [title, options] = questions[matchState.step];
  questionForm({ group: 'Подбор страны', title, options: options.map(([label], index) => [label, index]), state: matchState,
    count: questions.length, completeLabel: 'Узнать страну', side: 'braies', sideLabel: 'Доломиты · Италия', returnTo: ['#', 'На главную'] });
  connectForm(matchState, () => {
    if (matchState.step + 1 < questions.length) {
      matchState.step += 1;
      renderMatch();
    } else {
      matchState.result = pickCountry(matchState.answers);
      location.hash = 'result';
    }
  }, renderMatch);
}

function heroCountry(item, label, text, action) {
  return `<section class="hero country-hero"><img class="hero-photo" src="${panoramaPoster(item.id)}" alt="" fetchpriority="high">
    ${panoramaVideo(item.id)}
    <div class="hero-body">${eyebrow(label)}<h1 tabindex="-1">${item.name}</h1><p>${text}</p>${action}</div>
    <div class="photo-caption panorama-tools">${panoramaControl}<span>${item.region}</span></div></section>`;
}

function renderResult() {
  if (!matchState.result) { renderMatch(); return; }
  const item = matchState.result;
  main.innerHTML = `<article class="page">${back('#match', 'К ответам')}
    ${heroCountry(item, 'Твой результат', item.tagline, button(`#country/${item.id}`, 'Открыть страну'))}
    <div class="quiz-result"><a class="text-link" href="#match" data-new-match>Пройти опрос заново</a></div></article>`;
}

function countryEditorial(item) {
  const { places, food, season, source } = countryGuides[item.id];
  return `<div class="country-editorial">
    <section class="country-intro" aria-labelledby="country-about">
      <h2 id="country-about">О стране</h2>
      <p class="country-lede">${item.intro}</p>
      <p class="capital">${item.id === 'id' ? item.capital : `Столица: ${item.capital}`}</p>
    </section>
    <section class="country-places" aria-labelledby="country-places">
      <h2 id="country-places">Что посмотреть</h2>
      <ul class="country-place-list">${places.map(([name, description]) => `<li>
        <h3>${name}</h3><p>${description}</p></li>`).join('')}</ul>
    </section>
    <div class="country-practical">
      <section class="country-practical-block"><h2>Что обязательно попробовать</h2><p>${food}</p></section>
      <section class="country-practical-block"><h2>Когда лучше ехать</h2><p>${season}</p></section>
    </div>
    <p class="country-source"><a href="${source[1]}" target="_blank" rel="noopener">${source[0]}</a></p>
  </div>`;
}

function renderCountry(item) {
  const unlocked = openGuides.has(item.id);
  const source = matchState.result?.id === item.id ? ['#result', 'К результату подбора'] : ['#catalog', 'К списку стран'];
  main.innerHTML = `<article class="page">${back(...source)}
  ${heroCountry(item, item.region, item.tagline, button(`#quiz/${item.id}`, 'Пройти викторину'))}
  <div class="country-main">
    ${countryEditorial(item)}
    <aside class="unlock" aria-labelledby="country-secret"><h2 id="country-secret">Секретный маршрут</h2>
    <p>${unlocked ? 'Гид открыт. Его можно посмотреть и сохранить.' : 'Ответь правильно на все три вопроса о стране, чтобы открыть гид с маршрутом.'}</p>
    ${unlocked ? button(`#guide/${item.id}`, 'Открыть гид', 'button-dark') : button(`#quiz/${item.id}`, 'Открыть викторину', 'button-dark')}
    ${unlocked ? '' : `<button class="text-link" type="button" data-order="${item.id}">Хочу купить гид отдельно</button>`}</aside>
  </div></article>`;
}

function renderCountryQuiz(item) {
  const state = getCountryState(item.id);
  if (state.score !== null) { renderCountryScore(item, state); return; }
  const [title, options] = shuffledOptions(item.quiz[state.step], item, state.step);
  questionForm({ group: `Викторина · ${item.name}`, title, options, state, count: item.quiz.length,
    completeLabel: 'Проверить ответы', side: item.id, sideLabel: item.name, returnTo: [`#country/${item.id}`, 'К странице страны'] });
  connectForm(state, () => {
    if (state.step + 1 < item.quiz.length) {
      state.step += 1;
      renderCountryQuiz(item);
      return;
    }
    state.score = state.answers.filter(answer => answer === 0).length;
    if (state.score === item.quiz.length) {
      openGuides.add(item.id);
      try { localStorage.setItem(guideKey, JSON.stringify([...openGuides])); } catch { /* Available during this visit. */ }
    }
    renderCountryScore(item, state);
  }, () => renderCountryQuiz(item));
}

function renderCountryScore(item, state) {
  const won = state.score === item.quiz.length;
  main.innerHTML = `<article class="page quiz-page">${back(`#country/${item.id}`, 'К странице страны')}
  <div class="quiz-layout"><section class="quiz-content">
    ${eyebrow(`${state.score} из ${item.quiz.length} верно`)}
    <h1 class="page-title" tabindex="-1">${won ? 'Маршрут открыт' : 'Ещё одна попытка?'}</h1>
    <p class="lede">${won ? 'Секретный гид твой. Открой маршрут и сохрани его на потом.' : 'Для открытия гида нужны три правильных ответа. Викторину можно пройти ещё раз.'}</p>
    <div class="quiz-result">${won ? button(`#guide/${item.id}`, 'Открыть секретный гид') : '<button class="button" type="button" data-retry>Попробовать снова</button>'}</div>
  </section><div class="quiz-side">${photo(item.id, 'eager')}<span class="photo-caption">${item.name}</span></div></div></article>`;
  main.querySelector('[data-retry]')?.addEventListener('click', () => {
    countryStates.set(item.id, newQuiz());
    renderCountryQuiz(item);
    focusQuestion();
  });
}

function renderGuide(item) {
  if (!openGuides.has(item.id)) { renderCountry(item); return; }
  main.innerHTML = `<article class="page">${back(`#country/${item.id}`, 'К странице страны')}
    <div class="page-top">${eyebrow('Секретный гид')}<h1 class="page-title" tabindex="-1">${item.name}: маршрут</h1>
    <p class="lede">Выбери точку на карте или день в списке, чтобы посмотреть план.</p></div>
    <div class="route-layout">
      <section aria-label="Карта маршрута">
        <div class="route-map-stage">
          <div class="route-map" data-route-map></div>
          <button class="button route-overview" type="button" data-route-overview hidden>Весь маршрут</button>
          <p class="route-map-status" role="status" data-route-map-status>Загружаем карту…</p>
        </div>
      </section>
      <div class="route-sidebar">
        <ol class="route-list">${item.route.map(([day, stop, description], index) => `<li>
          <h2><button class="route-stop" type="button" data-route-stop aria-expanded="${index === 0}" aria-controls="route-day-${index}">
            <span class="route-stop-number" aria-hidden="true">${index + 1}</span>
            <span><span class="route-stop-day">${day}</span>${stop}</span>
          </button></h2>
          <p id="route-day-${index}" class="route-detail" ${index === 0 ? '' : 'hidden'}>${description}</p>
        </li>`).join('')}</ol>
        <aside class="route-cover"><div><p>Сохрани план, чтобы читать его без интернета.</p>
          <button class="button" type="button" data-download>Скачать маршрут</button></div></aside>
      </div>
    </div></article>`;
  unmountGuideMap = mountRouteMap(main, item);
  main.querySelector('[data-download]').addEventListener('click', () => {
    const lines = item.route.map(([day, stop, description]) => `${day} — ${stop}\n${description}`);
    const file = new Blob([`Куда дальше?\nСекретный гид — ${item.name}\n\n${lines.join('\n\n')}\n`], { type: 'text/plain;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(file);
    link.download = `atlas-${item.id}-route.txt`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  });
}

function renderOrder(item) {
  const shareUrl = new URL('https://t.me/share/url');
  shareUrl.searchParams.set('url', `${location.origin}${location.pathname}#country/${item.id}`);
  shareUrl.searchParams.set('text', `Привет! Хочу приобрести гид «${item.name}» из атласа «Куда дальше?».`);
  dialog.innerHTML = `<h2 id="order-heading">Гид «${item.name}»</h2>
    <p>Это демонстрация покупки. Telegram откроет готовый текст заявки, получателя можно выбрать там.</p>
    <div class="quiz-result"><a class="button" href="${shareUrl.toString().replaceAll('&', '&amp;')}" target="_blank" rel="noopener">Открыть Telegram</a>
    <form method="dialog"><button class="button button-outline">Закрыть</button></form></div>`;
  dialog.showModal();
}

async function renderCredits() {
  main.innerHTML = `<article class="page">${back('#', 'На главную')}<h1 class="page-title">Источники фото и видео</h1>
    <h2>Панорамы</h2><ul class="credits">${countries.filter(item => panoramaCredits[item.id]).map(item =>
      `<li><a href="${panoramaCredits[item.id].source}">${item.name} · Pexels</a></li>`).join('')}</ul>
    <h2>Фотографии</h2>
    <p class="lede">На страницах оригиналов указаны авторы и лицензии.</p><ul class="credits" id="photo-credits">
    <li><a href="https://unsplash.com/photos/cabin-on-lake-rECMH-5WQS8">Доломиты · Unsplash</a></li>
    <li><a href="https://svs.gsfc.nasa.gov/2915/">Глобус · Blue Marble, NASA Goddard SVS</a></li></ul></article>`;
  const credits = await photos;
  const list = document.querySelector('#photo-credits');
  if (!list) return;
  for (const item of countries) {
    const credit = credits[item.id];
    if (!credit) continue;
    const entry = document.createElement('li');
    const link = document.createElement('a');
    link.href = credit.source;
    link.textContent = `${item.name} · ${credit.title}`;
    entry.append(link);
    list.append(entry);
  }
}

function render() {
  unmountGuideMap?.();
  unmountGuideMap = undefined;
  const [view, id] = location.hash.slice(1).split('/');
  const item = byId.get(id);
  document.title = item ? `${item.name} — Куда дальше?` : 'Куда дальше? — интерактивный атлас';
  if (view === 'match') renderMatch();
  else if (view === 'result') renderResult();
  else if (view === 'catalog') renderCatalog();
  else if (view === 'country' && item) renderCountry(item);
  else if (view === 'quiz' && item) renderCountryQuiz(item);
  else if (view === 'guide' && item) renderGuide(item);
  else if (view === 'photos') renderCredits();
  else renderHome();
  mountPanoramas(main);
  if (view === 'how' || view === 'destinations') {
    document.getElementById(view)?.scrollIntoView();
  } else if (view === 'main-content') {
    main.focus();
  } else {
    window.scrollTo(0, 0);
    if (view) main.focus({ preventScroll: true });
  }
}

function pageIdentity(hash) {
  const [view, id] = hash.slice(1).split('/');
  if (view === 'match' || view === 'catalog' || view === 'photos') return view;
  if (view === 'result') return matchState.result ? view : 'match';
  if (byId.has(id) && (view === 'country' || view === 'quiz' || view === 'guide')) return `${view}/${id}`;
  return 'home';
}

let displayedHash;
let changingPage = false;

function showCurrentPage() {
  displayedHash = location.hash;
  render();
}

async function navigatePage() {
  if (changingPage || displayedHash === location.hash) return;
  if (pageIdentity(displayedHash) === pageIdentity(location.hash)) {
    showCurrentPage();
    return;
  }

  changingPage = true;
  try {
    if (dialog.open) dialog.close();
    await rollWorldTransition(showCurrentPage);
  } finally {
    changingPage = false;
    if (displayedHash !== location.hash) void navigatePage();
  }
}

document.addEventListener('click', event => {
  if (event.target.closest('.skip')) {
    event.preventDefault();
    main.focus();
    return;
  }
  const start = event.target.closest('[data-new-match]');
  if (start && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
    matchState.step = 0;
    matchState.answers = [];
    matchState.result = null;
    if (!changingPage && location.hash === '#match') renderMatch();
  }
  const order = event.target.closest('[data-order]');
  if (order) renderOrder(byId.get(order.dataset.order));
});
window.addEventListener('hashchange', navigatePage);
showCurrentPage();
