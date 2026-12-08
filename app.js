import { copy } from './content.js';

// These are invented website examples, separate from the app and its catalogue.
const examples = [
  { points: 5, type: 1, missed: true, marked: false },
  { points: 4, type: 3, missed: false, marked: true },
  { points: 3, type: 2, missed: true, marked: true },
  { points: 5, type: 1, missed: false, marked: false },
  { points: 2, type: 4, missed: false, marked: false },
  { points: 3, type: 4, missed: true, marked: false },
  { points: 5, type: 2, missed: false, marked: true },
  { points: 4, type: 3, missed: true, marked: false },
];
const siteLanguages = ['de', 'ar', 'en'];
const screenTypes = ['exam', 'library', 'progress', 'home', 'language'];
const screenFile = index => `assets/screens/${screenTypes[index]}-${lang}.jpg`;
const progressSamples = [[1040, 94, 29, 6], [606, 360, 126, 77], [159, 170, 120, 720]];
const colors = ['#c8d3c4', '#69ba85', '#d1705e', '#10633e'];
const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
let lang = 'de';
let info = null;
let hero = 0;
let question = 0;
let selections = new Set();
let graded = false;
let validation = false;
let theme = 0;
let points = new Set();
let type = 0;
let status = 0;
let review = false;
let stage = 1;
let galleryIndex = 0;
let videoViews = 0;
let videoRunning = false;
let videoRevealed = false;
let videoTimer;

const t = () => copy[lang];
const number = value => new Intl.NumberFormat(lang, { useGrouping: false }).format(value);
const icon = name => `<svg aria-hidden="true"><use href="#i-${name}"/></svg>`;
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const normalize = value => value.toLocaleLowerCase(lang).normalize('NFD').replace(/[\u0300-\u036f\u064b-\u065f\u0670]/g, '').replace(/[أإآ]/g, 'ا');
const pressed = (selected, text, data) => `<button type="button" aria-pressed="${selected}" ${data}>${escape(text)}</button>`;

function renderLocale() {
  const c = t();
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  document.title = c.title;
  $('meta[name="description"]').content = c.description;
  $('meta[property="og:title"]').content = c.title;
  $('meta[property="og:description"]').content = c.description;
  $$('[data-t]').forEach(node => { node.textContent = c[node.dataset.t]; });
  $$('[data-placeholder]').forEach(node => {
    node.placeholder = c[node.dataset.placeholder];
    node.setAttribute('aria-label', c[node.dataset.placeholder]);
  });
  $$('[data-aria]').forEach(node => node.setAttribute('aria-label', c[node.dataset.aria]));
  $$('[data-nav]').forEach(node => { node.textContent = c.nav[Number(node.dataset.nav)]; });
  $$('[data-lang]').forEach(node => node.setAttribute('aria-pressed', String(node.dataset.lang === lang)));
  $$('[data-metric-label]').forEach(node => { node.textContent = c.metrics[Number(node.dataset.metricLabel)]; });
  $('#navigation').setAttribute('aria-label', lang === 'ar' ? 'التنقّل' : 'Navigation');
  $('.hero-screen-tabs').setAttribute('aria-label', c.seeApp);
  $('.language-switch').setAttribute('aria-label', c.languageLabel);
  $('.metrics').setAttribute('aria-label', c.metricsLabel);
  $('#road-art').setAttribute('aria-label', c.roadLabel);
  $('#learning-loop').innerHTML = c.loop.map(([n, title, body]) => `<article class="loop-step reveal"><span class="step-number" dir="ltr">${n}</span><h3>${escape(title)}</h3><p>${escape(body)}</p></article>`).join('');
  $('#exam-stats').innerHTML = c.examStats.map(([n, label]) => `<div><strong dir="ltr">${n}</strong><span>${escape(label)}</span></div>`).join('');
  $('#pricing-includes').innerHTML = c.pricingIncludes.map(item => `<li>${icon('check')}<span>${escape(item)}</span></li>`).join('');
  $('#capability-grid').innerHTML = c.groups.map(([symbol, title, items], i) => `<details class="capability reveal"${i < 2 ? ' open' : ''}><summary><span class="capability-icon">${icon(symbol)}</span><span>${escape(title)}</span><span class="plus" aria-hidden="true">+</span></summary><ul>${items.map(item => `<li>${escape(item)}</li>`).join('')}</ul></details>`).join('');
  $('#faq-list').innerHTML = c.faqs.map(([q, answer]) => `<details class="faq-item"><summary>${escape(q)}<span class="plus" aria-hidden="true">+</span></summary><p>${escape(answer)}</p></details>`).join('');
  renderInfo();
  renderHero();
  renderQuestion();
  renderThemes();
  renderFilters();
  renderResults();
  renderVideo();
  renderProgress();
  renderGallery();
  if ($('#gallery-dialog').open) renderGalleryDialog();
  observeReveals();
}

function renderInfo() {
  if (!info) return;
  $$('.version').forEach(node => { node.textContent = `v${info.version}`; });
  $$('[data-catalogue-date]').forEach(node => { node.textContent = info.catalogueDate.split('-').reverse().join('-'); });
  const plan = info.subscription;
  if (plan) {
    const formatter = new Intl.NumberFormat({ ar: 'ar-DE', de: 'de-DE', en: 'en-IE' }[lang], {
      style: 'currency', currency: plan.currency,
    });
    $$('[data-price]').forEach(node => { node.textContent = formatter.format(plan[node.dataset.price]); });
    $('[data-free-limit]').textContent = number(info.freeQuestionLimit);
    $('#pricing-note').hidden = plan.status !== 'planned';
    $$('.pricing-status').forEach(node => { node.hidden = plan.status !== 'planned'; });
    $$('.pricing-internet, .hero-price small, .price-divider').forEach(node => { node.hidden = !plan.internetRequired; });
  }
  $$('[data-metric]').forEach(node => {
    const value = info[node.dataset.metric];
    node.textContent = number(Array.isArray(value) ? value.length : value);
  });
  $('#app-languages').innerHTML = info.languages.map(({ code, name }) =>
    `<li><bdi lang="${escape(code)}">${escape(name)}</bdi></li>`).join('');
  const repo = $('#repository-link');
  // No GitHub destination is advertised until a real repository is configured.
  if (/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/.test(info.repository)) {
    repo.href = info.repository;
    repo.hidden = false;
  }
}

function renderHero() {
  const image = $('#hero-screen');
  image.src = screenFile(hero);
  image.alt = t().screenshotNames[hero];
  $$('[data-hero]').forEach((node, i) => {
    node.textContent = t().heroTabs[i];
    node.setAttribute('aria-pressed', String(i === hero));
  });
}

function renderQuestion() {
  const c = t();
  const q = c.demoQs[question];
  $('#demo-question').textContent = q.text;
  $('#demo-pre').textContent = q.pre;
  $('#demo-points').textContent = `${number([4, 3, 5][question])} ${c.demoPoint}`;
  $('.exam-number').textContent = `DEMO-0${question + 1}`;
  $('.demo-pagination').innerHTML = `0${question + 1} <span>/ 03</span>`;
  $('#demo-answers').innerHTML = q.answers.map((answer, i) => {
    const chosen = selections.has(i);
    const right = graded && q.good.includes(i);
    const wrong = graded && chosen && !q.good.includes(i);
    const description = graded ? ` aria-description="${escape(q.good.includes(i) ? c.correct : c.wrong)}"` : '';
    return `<button type="button" role="checkbox" aria-checked="${chosen}"${description} class="demo-answer${chosen ? ' selected' : ''}${right ? ' is-right' : ''}${wrong ? ' is-wrong' : ''}" data-answer="${i}"${graded ? ' disabled' : ''}><span class="answer-box" aria-hidden="true">${icon(wrong ? 'close' : 'check')}</span><span>${escape(answer)}</span></button>`;
  }).join('');
  const feedback = $('#demo-feedback');
  feedback.className = 'answer-feedback';
  if (graded) {
    const correct = q.good.length === selections.size && q.good.every(i => selections.has(i));
    feedback.classList.add(correct ? 'success' : 'error');
    feedback.innerHTML = `<strong>${escape(correct ? c.correct : c.wrong)}</strong>${escape(correct ? c.correctBody : c.wrongBody)}`;
  } else {
    feedback.textContent = validation ? c.chooseFirst : '';
    if (validation) feedback.classList.add('error');
  }
  $('#demo-submit').textContent = graded ? c.next : c.check;
}

function renderThemes() {
  const palettes = [['#d3f5dd', '#237b3d'], ['#d2f1ed', '#147b75'], ['#dcecf7', '#276e9c']];
  $('#theme-controls').innerHTML = t().demoThemes.map((text, i) => `<button type="button" class="theme-button" data-theme="${i}" aria-pressed="${i === theme}"><span style="background:${palettes[i][1]}" aria-hidden="true"></span>${escape(text)}</button>`).join('');
  $('#exam-preview').style.setProperty('--exam', palettes[theme][0]);
  $('#exam-preview').style.setProperty('--exam-bar', palettes[theme][1]);
}

function renderFilters() {
  const c = t();
  $('#point-filters').innerHTML = [2, 3, 4, 5].map(p => pressed(points.has(p), number(p), `data-point="${p}" class="chip"`)).join('');
  $('#type-filters').innerHTML = c.types.map((label, i) => pressed(type === i, label, `data-type="${i}" class="chip"`)).join('');
  $('#status-filters').innerHTML = c.statuses.map((label, i) => pressed(status === i, label, `data-status="${i}" class="chip"`)).join('');
  $('#review-toggle').setAttribute('aria-pressed', String(review));
  $('#review-toggle span').textContent = review ? c.reviewOn : c.review;
  renderExamples();
}

function renderExamples() {
  const c = t();
  const query = normalize($('#question-search').value.trim());
  const matches = examples.map((data, index) => ({ ...data, index })).filter(item => {
    const [title, topic] = c.cards[item.index];
    return (!points.size || points.has(item.points)) && (!type || item.type === type)
      && (status === 0 || (status === 1 ? item.missed : item.marked))
      && (!query || normalize(`${title} ${topic} DEMO-0${item.index + 1}`).includes(query));
  });
  $('#result-count').textContent = `${c.found}: ${number(matches.length)}`;
  $('#question-examples').innerHTML = matches.length ? matches.map(item => {
    const [title, topic] = c.cards[item.index];
    return `<article class="example-question${item.missed ? ' was-wrong' : ''}"><span class="example-thumb">${item.type === 3 ? '<b dir="ltr">123</b>' : icon(item.type === 1 ? 'play' : item.type === 2 ? 'image' : 'book')}</span><div class="example-question-content"><div class="example-question-meta"><span dir="ltr">DEMO-0${item.index + 1}</span><b>${number(item.points)} ${escape(c.demoPoint)}</b></div><h4>${escape(title)}</h4><div class="example-question-meta"><span>${escape(topic)}</span>${item.missed ? `<span class="missed-label">${escape(c.statuses[1])}</span>` : ''}</div>${review ? `<span class="demo-solution">${icon('lock')}${escape(c.demoSolution)}</span>` : ''}</div><button type="button" class="bookmark-button" data-bookmark="${item.index}" aria-pressed="${item.marked}" aria-label="${escape(item.marked ? c.unmark : c.mark)}: ${escape(title)}">${icon('bookmark')}</button></article>`;
  }).join('') : `<p class="no-results">${escape(c.none)}</p>`;
}

function renderResults() {
  const c = t();
  const bLabels = c.classBResultLabels;
  const rows = (counts, misses, labels) => counts.map((count, i) => `<div class="result-row"><span>${escape(labels[i])}</span><div class="result-cells">${Array.from({ length: count }, (_, j) => `<span class="result-cell${j >= count - misses[i] ? ' error' : ''}" aria-hidden="true">${j >= count - misses[i] ? '×' : '✓'}</span>`).join('')}</div></div>`).join('');
  $('#result-rows').innerHTML = `<div class="result-part"><h3>${escape(c.basic)} <span dir="ltr">20</span></h3>${rows([8, 6, 3, 2, 1], [0, 1, 0, 1, 0], c.resultLabels)}</div><div class="result-part"><h3>${escape(c.classB)} <span dir="ltr">10</span></h3>${rows([2, 1, 2, 4, 1], [0, 0, 0, 0, 0], bLabels)}</div>`;
}

function renderVideo() {
  $('#view-counter').textContent = `${number(videoViews)} ${t().views}`;
  $('#video-play').disabled = videoRunning || videoRevealed;
  $('#video-play').setAttribute('aria-label', videoRunning ? t().playing : t().play);
  $('#video-play').innerHTML = videoRevealed ? icon('check') : videoRunning ? '<span class="playing-indicator" aria-hidden="true">•••</span>' : icon('play');
  $('#video-reveal').disabled = videoRunning || !videoViews;
  $('#video-note').textContent = videoRevealed ? `${t().videoDone} ${t().mediaNote}` : t().mediaNote;
  $('#video-scene').classList.toggle('is-playing', videoRunning);
}

function renderProgress() {
  const counts = progressSamples[stage];
  const total = counts.reduce((a, b) => a + b, 0);
  $('#progress-stages').innerHTML = t().progressStages.map((label, i) => pressed(stage === i, label, `data-stage="${i}"`)).join('');
  let offset = 0;
  const stops = counts.map((count, i) => {
    const start = offset;
    offset += count / total * 100;
    return `${colors[i]} ${start}% ${offset}%`;
  });
  $('#progress-donut').style.background = `conic-gradient(${stops.join(',')})`;
  $('#progress-donut').setAttribute('aria-label', counts.map((count, i) => `${t().progressLabels[i]}: ${number(count)}`).join(lang === 'ar' ? '، ' : ', '));
  $('#donut-total').textContent = number(total);
  $('#donut-legend').innerHTML = counts.map((count, i) => `<div class="legend-row"><span class="legend-dot" style="background:${colors[i]}"></span><span class="legend-name">${escape(t().progressLabels[i])}</span><strong>${number(count)}</strong></div>`).join('');
}

function renderGallery() {
  const c = t();
  $('#screenshot-grid').innerHTML = screenTypes.map((_, i) => `<button type="button" class="screenshot-card reveal" data-screen="${i}" aria-label="${escape(c.galleryOpen)} · ${escape(c.screenshotNames[i])}"><div class="screenshot-image"><img src="${screenFile(i)}" width="540" height="1126" loading="lazy" alt="${escape(c.screenshotNames[i])}"><span class="screenshot-expand">${icon('expand')}</span></div><h3>${escape(c.screenshotNames[i])}</h3><p>${escape(c.screenshotNotes[i])}</p></button>`).join('');
}

function renderGalleryDialog() {
  const c = t();
  const image = $('#dialog-screenshot');
  image.src = screenFile(galleryIndex);
  image.alt = c.screenshotNames[galleryIndex];
  $('#dialog-language').textContent = { ar: 'العربية', de: 'Deutsch', en: 'English' }[lang];
  $('#dialog-title').textContent = c.screenshotNames[galleryIndex];
  $('#dialog-caption').textContent = c.screenshotNotes[galleryIndex];
  $('#dialog-position').textContent = `${number(galleryIndex + 1)} / ${number(screenTypes.length)}`;
}

function moveGallery(direction) {
  galleryIndex = (galleryIndex + direction + screenTypes.length) % screenTypes.length;
  renderGalleryDialog();
}

function showDialog(id) {
  $(id).showModal();
  document.body.classList.add('modal-open');
}

function openZoom() {
  const illustration = $('#open-zoom > svg').cloneNode(true);
  illustration.removeAttribute('id');
  illustration.setAttribute('role', 'img');
  illustration.setAttribute('aria-label', t().signLabel);
  illustration.removeAttribute('aria-hidden');
  $('#zoom-viewport').replaceChildren(illustration);
  $('#zoom-range').value = 1;
  $('#zoom-value').textContent = '1×';
  showDialog('#zoom-dialog');
}

function observeReveals() {
  if (!('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    $$('.reveal').forEach(node => node.classList.add('visible'));
    return;
  }
  $$('.reveal:not(.visible)').forEach(node => revealObserver.observe(node));
}

const revealObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries => entries.forEach(entry => {
  if (entry.isIntersecting) {
    entry.target.classList.add('visible');
    revealObserver.unobserve(entry.target);
  }
}), { threshold: 0.06 }) : null;

document.addEventListener('click', event => {
  const button = event.target.closest('button');
  if (!button) return;
  const d = button.dataset;
  if (d.lang) {
    lang = d.lang;
    try { localStorage.setItem('fuhrerschein-site-language', lang); } catch { /* Private browsing may block storage. */ }
    const url = new URL(location.href);
    url.searchParams.set('lang', lang);
    history.replaceState(null, '', url);
    renderLocale();
  } else if (d.hero !== undefined) {
    hero = Number(d.hero); renderHero();
  } else if (d.answer !== undefined && !graded) {
    const answer = Number(d.answer);
    selections.has(answer) ? selections.delete(answer) : selections.add(answer);
    validation = false;
    // Keep focus on the same checkbox after updating its state.
    renderQuestion();
    $(`[data-answer="${answer}"]`).focus({ preventScroll: true });
  } else if (d.theme !== undefined) {
    theme = Number(d.theme); renderThemes();
    $(`[data-theme="${theme}"]`).focus({ preventScroll: true });
  } else if (d.point !== undefined) {
    const point = Number(d.point);
    points.has(point) ? points.delete(point) : points.add(point);
    renderFilters(); $(`[data-point="${point}"]`).focus({ preventScroll: true });
  } else if (d.type !== undefined) {
    type = Number(d.type); renderFilters(); $(`[data-type="${type}"]`).focus({ preventScroll: true });
  } else if (d.status !== undefined) {
    status = Number(d.status); renderFilters(); $(`[data-status="${status}"]`).focus({ preventScroll: true });
  } else if (d.bookmark !== undefined) {
    const index = Number(d.bookmark);
    examples[index].marked = !examples[index].marked; renderExamples();
    ($(`[data-bookmark="${index}"]`) || $('[data-status="2"]')).focus({ preventScroll: true });
  } else if (d.stage !== undefined) {
    stage = Number(d.stage); renderProgress(); $(`[data-stage="${stage}"]`).focus({ preventScroll: true });
  } else if (d.screen !== undefined) {
    galleryIndex = Number(d.screen); renderGalleryDialog(); showDialog('#gallery-dialog');
  } else if (d.close) {
    $(`#${d.close}`).close();
  }
});

$('#demo-submit').addEventListener('click', () => {
  if (graded) {
    question = (question + 1) % t().demoQs.length;
    selections = new Set(); graded = false; validation = false;
  } else if (!selections.size) validation = true;
  else graded = true;
  renderQuestion();
});
$('#question-search').addEventListener('input', renderExamples);
$('#reset-filters').addEventListener('click', () => {
  points.clear(); type = 0; status = 0; $('#question-search').value = ''; renderFilters();
});
$('#review-toggle').addEventListener('click', () => { review = !review; renderFilters(); });
$('#practice-mistakes').addEventListener('click', () => {
  points.clear(); type = 0; status = 1; $('#question-search').value = ''; renderFilters();
  $('#filters').scrollIntoView({ behavior: 'smooth', block: 'start' });
  $('#question-search').focus({ preventScroll: true });
});
$('#video-play').addEventListener('click', () => {
  if (videoRunning || videoRevealed) return;
  videoViews++; videoRunning = true; renderVideo();
  videoTimer = setTimeout(() => {
    videoRunning = false;
    if (videoViews >= 5) videoRevealed = true;
    renderVideo();
  }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 300 : 2200);
});
$('#video-reveal').addEventListener('click', () => {
  videoRevealed = true; renderVideo();
  $('#demo').scrollIntoView({ behavior: 'smooth', block: 'start' });
});
$('#video-reset').addEventListener('click', () => {
  clearTimeout(videoTimer); videoViews = 0; videoRunning = false; videoRevealed = false; renderVideo();
});
$('#open-zoom').addEventListener('click', openZoom);
$('#zoom-trigger').addEventListener('click', openZoom);
$('#zoom-range').addEventListener('input', event => {
  const zoom = Number(event.target.value);
  $('#zoom-viewport svg').style.transform = `scale(${zoom})`;
  $('#zoom-value').textContent = `${zoom}×`;
});
$('#gallery-prev').addEventListener('click', () => moveGallery(-1));
$('#gallery-next').addEventListener('click', () => moveGallery(1));
$('#gallery-dialog').addEventListener('keydown', event => {
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault();
    moveGallery((event.key === 'ArrowRight' ? 1 : -1) * (lang === 'ar' ? -1 : 1));
  }
});
$$('dialog').forEach(dialog => {
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => document.body.classList.remove('modal-open'));
});
$('#menu-toggle').addEventListener('click', () => {
  const open = $('#menu-toggle').getAttribute('aria-expanded') !== 'true';
  $('#menu-toggle').setAttribute('aria-expanded', String(open));
  $('#navigation').classList.toggle('open', open);
});
$('#hero-device').addEventListener('click', () => {
  galleryIndex = hero;
  renderGalleryDialog();
  showDialog('#gallery-dialog');
});

// Match the reference's edge-aware tilt on fine pointers. Touch keeps normal
// scrolling and tapping; reduced-motion users get a still, accessible button.
const tiltZone = $('#hero-tilt-zone');
const device = $('#hero-device');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let tiltFrame;
function resetTilt() {
  cancelAnimationFrame(tiltFrame);
  device.classList.remove('is-tilting');
  device.style.setProperty('--tilt-x', '0deg');
  device.style.setProperty('--tilt-y', '0deg');
  device.style.setProperty('--tilt-raise', '0px');
}
tiltZone.addEventListener('pointermove', event => {
  if (!finePointer.matches || reducedMotion.matches || event.pointerType !== 'mouse') return;
  const rect = tiltZone.getBoundingClientRect();
  const x = Math.max(-1, Math.min(1, (event.clientX - rect.left - rect.width / 2) / (rect.width / 2)));
  const y = Math.max(-1, Math.min(1, (event.clientY - rect.top - rect.height / 2) / (rect.height / 2)));
  cancelAnimationFrame(tiltFrame);
  tiltFrame = requestAnimationFrame(() => {
    device.classList.add('is-tilting');
    device.style.setProperty('--tilt-y', `${(13 * x).toFixed(2)}deg`);
    device.style.setProperty('--tilt-x', `${(-13 * y).toFixed(2)}deg`);
    device.style.setProperty('--tilt-raise', '-8px');
    device.style.setProperty('--glare-x', `${50 + x * 35}%`);
    device.style.setProperty('--glare-y', `${50 + y * 35}%`);
  });
});
tiltZone.addEventListener('pointerleave', resetTilt);
tiltZone.addEventListener('pointercancel', resetTilt);
device.addEventListener('blur', resetTilt);
reducedMotion.addEventListener('change', resetTilt);
finePointer.addEventListener('change', resetTilt);
$$('#navigation a').forEach(link => link.addEventListener('click', () => {
  $('#menu-toggle').setAttribute('aria-expanded', 'false'); $('#navigation').classList.remove('open');
}));

const queryLocale = new URLSearchParams(location.search).get('lang');
let storedLocale;
try { storedLocale = localStorage.getItem('fuhrerschein-site-language'); }
catch { /* URL language and the German default work without storage access. */ }
lang = [queryLocale, storedLocale].find(value => siteLanguages.includes(value)) || 'de';
document.documentElement.classList.add('js');
renderLocale();
fetch('./app-info.json').then(response => {
  if (!response.ok) throw new Error('App information unavailable');
  return response.json();
}).then(data => { info = data; renderInfo(); }).catch(() => {
  // The page remains usable even if optional version information cannot load.
  $$('.version').forEach(node => { node.textContent = ''; });
});
