// Triangle Trail: seven questions a day, the same for everyone, plus a practice round.
import { CONFIG } from './config.js';

const PER_DAY = 7;
const STORY_PER_DAY = 5;            // the rest are made from the 1929 records
const FIRST_DAY = '2026-11-30';      // Trail #1 opened at 19:29 that evening
const OPENS = { h: 19, m: 29 };       // a new Trail every evening at 19:29
const EUR_PER_1929_POUND = 82.85;    // CSO CPI, mid-January 2024 (see the 1929 in numbers panel)
const LANDMARKS = [
  'Drumcondra Bridge', 'Millmount Avenue', "St Catherine's Well", 'Griffith Park',
  'Ferguson Road', "O'Daly Road", 'Corpus Christi Church', 'Home Farm Road'
];

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const data = JSON.parse($('#quiz-data').textContent);

// ---------------------------------------------------------------- randomness
function hash(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return h >>> 0;
}
function rng(seed) {   // mulberry32
  let a = typeof seed === 'number' ? seed : hash(seed);
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function shuffle(arr, rand) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const pick = (arr, rand) => arr[Math.floor(rand() * arr.length)];

// ---------------------------------------------------------------- dates
// Dublin wall-clock time, whatever the visitor's own time zone
function dublinNow() {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Dublin', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).formatToParts(new Date()).map(p => [p.type, p.value]));
  return { y: +parts.year, mo: +parts.month, d: +parts.day, mins: +parts.hour * 60 + +parts.minute };
}
// The Trail "day" starts at 19:29, so before then it's still yesterday's Trail
function dublinToday() {
  const n = dublinNow();
  const back = n.mins < OPENS.h * 60 + OPENS.m ? 86400000 : 0;
  return new Date(Date.UTC(n.y, n.mo - 1, n.d) - back).toISOString().slice(0, 10);
}
// "in 3 hours 12 minutes" until the next 19:29
function untilNext() {
  const n = dublinNow();
  let left = OPENS.h * 60 + OPENS.m - n.mins;
  if (left <= 0) left += 24 * 60;
  const h = Math.floor(left / 60), m = left % 60;
  return [h && `${h} hour${h === 1 ? '' : 's'}`, m && `${m} minute${m === 1 ? '' : 's'}`].filter(Boolean).join(' ') || 'a moment';
}
const closesWhen = () => (dublinNow().mins < OPENS.h * 60 + OPENS.m ? 'this evening' : 'tomorrow evening');

// Awards by score
function award(score, total) {
  const braine = data.stories[3];
  if (score === total) return { cls: 'mafia', name: 'Drumcondra Mafia',
    html: 'You’re a fully paid-up member of the <strong>Drumcondra Mafia</strong>. Take your rightful place upon the walls of Fagan’s.' };
  if (score >= 4) return { cls: 'braine', name: 'Harry Braine Photographic Memory Award',
    html: `You win the <strong>Harry Braine Photographic Memory Award</strong>, named for the photographer, inventor and magician of 42 O’Daly Road.${braine ? ` <a href="/stories/${esc(braine.slug)}/">Meet Harry</a>.` : ''}` };
  return { cls: 'blowin', name: 'Blow-in',
    html: 'Just a <strong>blow-in</strong>, like Samuel Wright of 37 Walsh Road, formerly of 19 Marino Park, our estate’s closest cousin. Come back at 19:29 and try again!' };
}
const dayNumber = (iso) => Math.max(1, Math.round((Date.parse(iso) - Date.parse(FIRST_DAY)) / 86400000) + 1);

// ---------------------------------------------------------------- storage (may be unavailable)
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } }
};

// ---------------------------------------------------------------- 1929 questions
const houses = data.residents.map(([n, road, lessee, occupation, price, former, param]) => ({ n, road, lessee, occupation, price, former, param }));
const tidy = (s) => String(s || '').trim().replace(/\s+/g, ' ');
const key = (s) => tidy(s).toLowerCase();
const occCounts = houses.reduce((m, h) => (h.occupation && m.set(key(h.occupation), (m.get(key(h.occupation)) || 0) + 1), m), new Map());
// Only real jobs that appear more than once (skips typos and entries like "unknown" or "Widow")
const NOT_JOBS = new Set(['unknown', 'married woman', 'widow', 'pensioner', 'spinster', 'none']);
const commonOcc = [...occCounts].filter(([o, c]) => c >= 2 && !NOT_JOBS.has(o)).map(([o]) => o);
const label = (o) => houses.find(h => key(h.occupation) === o)?.occupation.trim();
const roadCounts = houses.reduce((m, h) => m.set(h.road, (m.get(h.road) || 0) + 1), new Map());
const prices = [...new Set(houses.map(h => h.price).filter(p => p > 0))].sort((a, b) => a - b);
const money = (p) => `£${p}`;
const euro = (e) => `€${(Math.round(e / 100) * 100).toLocaleString('en-IE')}`;
const houseLink = (h) => ({ href: `/?house=${encodeURIComponent(h.param)}`, text: `See ${h.n} ${h.road} on the map` });

const makers = {
  occupation(rand) {
    const h = pick(houses.filter(x => commonOcc.includes(key(x.occupation)) && x.lessee), rand);
    const wrong = shuffle(commonOcc.filter(o => o !== key(h.occupation)), rand).slice(0, 3).map(label);
    return { q: `In 1929, ${tidy(h.lessee)} took the lease on ${h.n} ${h.road}. What job is listed for them?`, a: tidy(h.occupation), wrong,
      why: `The Corporation's 1929 records list ${tidy(h.lessee)} as a ${tidy(h.occupation).toLowerCase()}.`, link: houseLink(h) };
  },
  price(rand) {
    const h = pick(houses.filter(x => x.price > 0), rand);
    const wrong = shuffle(prices.filter(p => p !== h.price), rand).slice(0, 3).map(money);
    return { q: `What did ${h.n} ${h.road} cost its first family in 1929?`, a: money(h.price), wrong,
      why: `£${h.price}, which is roughly ${euro(h.price * EUR_PER_1929_POUND)} in today's money (CSO price index).`, link: houseLink(h) };
  },
  former(rand) {
    const pool = houses.filter(x => x.former && x.lessee);
    if (pool.length < 4) return null;
    const h = pick(pool, rand);
    const wrong = shuffle(pool.filter(x => key(x.former) !== key(h.former)), rand).slice(0, 3).map(x => tidy(x.former));
    return { q: `${tidy(h.lessee)} moved into ${h.n} ${h.road} in 1929. Where did they live before?`, a: tidy(h.former), wrong,
      why: `Many first families came out from crowded city-centre homes.`, link: houseLink(h) };
  },
  roadSize(rand) {
    const [road, count] = pick([...roadCounts], rand);
    const wrong = shuffle([...new Set([...roadCounts.values()].filter(c => c !== count))], rand).slice(0, 3).map(String);
    if (wrong.length < 3) return null;
    return { q: `How many houses were on ${road} when the scheme was finished?`, a: String(count), wrong,
      why: `${road} had ${count} houses. The whole Triangle had ${houses.length}.`, link: { href: '/?view=1929', text: 'Explore the 1929 houses on the map' } };
  },
  todayMoney(rand) {
    const p = pick(prices, rand);
    const right = p * EUR_PER_1929_POUND;
    return { q: `A Triangle house cost £${p} in 1929. Roughly what is that in today's money, allowing for inflation?`, a: euro(right),
      wrong: [euro(right / 9), euro(right * 4), euro(right * 15)],
      why: `The CSO's price index makes £1 in 1929 worth about €${EUR_PER_1929_POUND} now, so £${p} ≈ ${euro(right)}. House prices have risen much faster than that.`,
      link: { href: '/?view=numbers', text: 'See 1929 in numbers' } };
  }
};

function recordsQuestion(rand) {
  for (let tries = 0; tries < 10; tries++) {
    const make = makers[pick(Object.keys(makers), rand)];
    const q = make(rand);
    if (q && q.wrong.length === 3 && new Set([q.a, ...q.wrong].map(key)).size === 4) return { ...q, category: '1929' };
  }
  return null;
}

// ---------------------------------------------------------------- story questions (approved only)
async function loadStoryQuestions() {
  const cols = 'id,question,answer,wrong_1,wrong_2,wrong_3,explanation,article_id,category';
  try {
    const res = await fetch(`${CONFIG.supabase.url}/rest/v1/quiz_questions?select=${cols}&order=id.asc`, {
      headers: { apikey: CONFIG.supabase.key, Authorization: `Bearer ${CONFIG.supabase.key}` }
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return (await res.json()).map(r => {
      const story = r.article_id != null ? data.stories[r.article_id] : null;
      return {
        id: r.id, q: r.question, a: r.answer, wrong: [r.wrong_1, r.wrong_2, r.wrong_3], why: r.explanation || '',
        category: r.category, link: story ? { href: `/stories/${story.slug}/`, text: `Read “${story.title}”` } : null
      };
    });
  } catch (e) {
    console.warn('Quiz questions unavailable, using 1929 records only:', e);
    return [];
  }
}

// Works through every approved question in a fixed shuffled order before any repeats.
function dailySet(pool, iso) {
  const day = dayNumber(iso);
  const rand = rng(`trail-${iso}`);
  const order = shuffle(pool, rng('triangle-trail'));
  const storyCount = Math.min(STORY_PER_DAY, order.length);
  const story = Array.from({ length: storyCount }, (_, i) => order[((day - 1) * STORY_PER_DAY + i) % order.length]);
  const records = [];
  while (story.length + records.length < PER_DAY) { const q = recordsQuestion(rand); if (!q) break; records.push(q); }
  return shuffle([...story, ...records], rand).map(q => ({ ...q, options: shuffle([q.a, ...q.wrong], rand) }));
}

function practiceSet(pool) {
  const rand = rng(Math.floor(Math.random() * 2 ** 32));
  const story = shuffle(pool, rand).slice(0, Math.min(4, pool.length));
  const records = [];
  while (story.length + records.length < PER_DAY) { const q = recordsQuestion(rand); if (!q) break; records.push(q); }
  return shuffle([...story, ...records], rand).map(q => ({ ...q, options: shuffle([q.a, ...q.wrong], rand) }));
}

// ---------------------------------------------------------------- rendering
const card = $('#quiz-card');
const trail = $('#trail');

function drawTrail(results, total) {
  const steps = results.filter(Boolean).length;
  trail.innerHTML = LANDMARKS.slice(0, total + 1).map((name, i) => {
    const state = i < steps ? 'passed' : i === steps ? 'here' : '';
    return `<li class="trail-stop ${state}"${i === steps ? ' aria-current="step"' : ''}><span class="trail-dot" aria-hidden="true"></span><span class="trail-name">${esc(name)}</span></li>`;
  }).join('');
  trail.style.setProperty('--progress', String(steps / total));
}

function play(questions, { mode, iso, onDone, resume = [] }) {
  const results = [...resume];   // answers already given today, if the page was reloaded mid-walk
  let i = results.length;
  drawTrail(results, questions.length);

  const ask = () => {
    const q = questions[i];
    card.innerHTML = `
      <p class="quiz-count">${mode === 'practice' ? 'Practice · ' : ''}Question ${i + 1} of ${questions.length}${q.category === '1929' ? ' · <span class="tag-1929">1929 records</span>' : ''}</p>
      <h2 class="quiz-q" tabindex="-1">${esc(q.q)}</h2>
      <div class="quiz-options" role="group" aria-label="Answers">
        ${q.options.map(o => `<button type="button" class="quiz-option">${esc(o)}</button>`).join('')}
      </div>
      <div class="quiz-feedback" aria-live="polite"></div>`;
    card.querySelector('.quiz-q').focus({ preventScroll: true });
    card.querySelectorAll('.quiz-option').forEach(btn => btn.addEventListener('click', () => answer(btn), { once: true }));
  };

  const answer = (btn) => {
    const q = questions[i];
    const right = btn.textContent === q.a;
    results.push(right);
    card.querySelectorAll('.quiz-option').forEach(b => {
      b.disabled = true;
      if (b.textContent === q.a) b.classList.add('correct');
      else if (b === btn) b.classList.add('wrong');
    });
    const steps = results.filter(Boolean).length;
    const last = i === questions.length - 1;
    card.querySelector('.quiz-feedback').innerHTML = `
      <p class="quiz-verdict ${right ? 'yes' : 'no'}">${right ? `Right! On to ${esc(LANDMARKS[steps])}.` : `Not quite. It was ${esc(q.a)}. You stop for a chat at ${esc(LANDMARKS[steps])}.`}</p>
      ${q.why ? `<p>${esc(q.why)}</p>` : ''}
      ${q.link ? `<p><a href="${esc(q.link.href)}">${esc(q.link.text)}</a></p>` : ''}
      <button type="button" class="btn btn-primary quiz-next">${last ? 'See how far you got' : 'Next question'}</button>`;
    drawTrail(results, questions.length);
    if (mode === 'daily') store.set(`t100-trail-${iso}`, { results, done: false });
    card.querySelector('.quiz-next').addEventListener('click', () => {
      i += 1;
      if (i < questions.length) ask(); else onDone(results);
    });
    card.querySelector('.quiz-next').focus({ preventScroll: true });
  };

  ask();
}

function shareText(iso, results) {
  const score = results.filter(Boolean).length;
  return `Triangle Trail #${dayNumber(iso)} · ${score}/${results.length}\n${results.map(r => (r ? '🟩' : '⬜')).join('')}\n🏅 ${award(score, results.length).name}\nNew Trail daily at 19:29 · https://triangle100.ie/quiz/`;
}

function summary(results, { mode, iso, pool }) {
  const score = results.filter(Boolean).length;
  drawTrail(results, results.length);
  const prize = award(score, results.length);
  const stats = store.get('t100-trail-stats') || { played: 0, streak: 0, last: null, best: 0 };
  card.innerHTML = `
    <p class="quiz-count">${mode === 'practice' ? 'Practice round' : `Trail #${dayNumber(iso)}`}</p>
    <h2 class="quiz-q">${score} out of ${results.length}</h2>
    <p class="quiz-grid" role="img" aria-label="${score} right, ${results.length - score} wrong">${results.map(r => `<span class="${r ? 'yes' : 'no'}"></span>`).join('')}</p>
    <div class="quiz-award ${prize.cls}"><span class="quiz-award-medal" aria-hidden="true"></span><p>${prize.html}</p></div>
    <p>You walked as far as <strong>${esc(LANDMARKS[score])}</strong>.</p>
    ${mode === 'daily' && stats.played ? `<p class="quiz-stats">Played ${stats.played} · streak ${stats.streak} day${stats.streak === 1 ? '' : 's'} · best ${stats.best}/7</p>` : ''}
    <div class="quiz-actions">
      ${mode === 'daily' ? '<button type="button" class="btn btn-primary quiz-share">Share your score</button>' : ''}
      <button type="button" class="btn btn-secondary quiz-practice">Play a practice round</button>
      <a class="btn btn-secondary" href="/stories/">Read the stories</a>
    </div>
    <p class="quiz-note">${mode === 'daily' ? `The next Trail opens at 19:29, in ${untilNext()}.` : 'Practice rounds don’t count towards your streak.'} Got a question we should ask? <a href="mailto:triangle100project@gmail.com?subject=Triangle%20Trail%20question">Send it in</a>.</p>`;
  card.querySelector('.quiz-share')?.addEventListener('click', async () => {
    const text = shareText(iso, results);
    try {
      if (navigator.share) await navigator.share({ text });
      else { await navigator.clipboard.writeText(text); card.querySelector('.quiz-share').textContent = 'Copied! Paste it anywhere'; }
    } catch { /* share sheet closed */ }
  });
  card.querySelector('.quiz-practice').addEventListener('click', () => {
    play(practiceSet(pool), { mode: 'practice', iso, onDone: (r) => summary(r, { mode: 'practice', iso, pool }) });
  });
  card.querySelector('h2').setAttribute('tabindex', '-1');
  card.querySelector('h2').focus({ preventScroll: true });
}

function recordDaily(iso, results) {
  store.set(`t100-trail-${iso}`, { results, done: true });
  const stats = store.get('t100-trail-stats') || { played: 0, streak: 0, last: null, best: 0 };
  if (stats.last === iso) return;
  const yesterday = new Date(Date.parse(iso) - 86400000).toISOString().slice(0, 10);
  stats.streak = stats.last === yesterday ? stats.streak + 1 : 1;
  stats.played += 1;
  stats.best = Math.max(stats.best, results.filter(Boolean).length);
  stats.last = iso;
  store.set('t100-trail-stats', stats);
}

// ---------------------------------------------------------------- start
(async function start() {
  const iso = dublinToday();
  const pool = await loadStoryQuestions();
  $('#quiz-sub').textContent = `Trail #${dayNumber(iso)}, open until 19:29 ${closesWhen()}. Seven questions on the stories and houses of the Triangle. Each right answer walks you a step further.`;
  const saved = store.get(`t100-trail-${iso}`);
  if (saved?.done) { summary(saved.results, { mode: 'daily', iso, pool }); return; }
  const questions = dailySet(pool, iso);
  if (!questions.length) { card.innerHTML = '<p>The Trail is closed for repairs today. Please try again later.</p>'; return; }
  const finish = (r) => { recordDaily(iso, r); summary(r, { mode: 'daily', iso, pool }); };
  if (saved?.results?.length && saved.results.length < questions.length) {
    play(questions, { mode: 'daily', iso, onDone: finish, resume: saved.results });
    return;
  }
  card.innerHTML = `
    <h2 class="quiz-q">Ready for today’s walk?</h2>
    <p>Start at Drumcondra Bridge. Each right answer takes you one landmark closer to Home Farm Road. Everyone gets the same questions today, so you can compare scores with neighbours.</p>
    <div class="quiz-actions"><button type="button" class="btn btn-primary quiz-start">Start walking</button></div>`;
  drawTrail([], PER_DAY);
  card.querySelector('.quiz-start').addEventListener('click', () => {
    play(questions, { mode: 'daily', iso, onDone: finish });
  });
})();
