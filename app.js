/* quiet games — shell, hints, shared helpers */
const $ = (s, e = document) => e.querySelector(s);
const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const D4 = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const NS = 'http://www.w3.org/2000/svg';
const svgEl = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem('qg_' + k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('qg_' + k, JSON.stringify(v)); } catch {} }
};

const GAMES = {};
const ORDER = ['plots', 'arrows', 'cube', 'jewel'];
let cur = null, curId = null;

const FACES = ['(・ω・)', '(｡•́︿•̀｡)', '( ˘▽˘)っ', '(=^･ω･^=)', '(・_・;)', '٩(◕‿◕)۶'];
const WINS = [['lovely.', 'all tidy. the puzzle thanks you.'], ['there it is.', 'that was nicely done.'], ['all done.', 'no rush. another when you like.'], ['well, look at that.', 'everything in its place.'], ['so good.', 'one more, or a cup of tea?']];

let toastT;
function toast(msg, ms = 2000) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms);
}
const api = {
  toast,
  oops(msg) { toast(pick(FACES) + '  ' + msg); },
  win() {
    const c = store.get('count', {}); c[curId] = (c[curId] || 0) + 1; store.set('count', c);
    const [a, b] = pick(WINS); $('#w-title').textContent = a; $('#w-sub').textContent = b;
    setTimeout(() => { $('#win').hidden = false; }, 700);
  },
  tray: () => $('#tray'),
  size: () => store.get('size_' + curId, 'medium'),
  status(t) { $('#g-kicker').textContent = cur.kicker + (t ? ' · ' + t : ''); },
  moment: fn => hintMoment(fn)
};

function newPuzzle() {
  const b = $('#board'); b.replaceWith(b.cloneNode(false)); // drop old listeners
  const board = $('#board'); board.removeAttribute('style'); board.className = 'board ' + curId; $('#tray').innerHTML = ''; $('#tray').onclick = null; api.status('');
  const sz = api.size();
  $('#sizes').innerHTML = (cur.sizes || []).map(k => `<button class="pill ${k === sz ? 'on' : 'ghost'}" data-size="${k}">${k}</button>`).join('');
  cur.start(board, api);
}
function openGame(id) {
  cur = GAMES[id]; curId = id;
  $('#g-kicker').textContent = cur.kicker; $('#g-title').textContent = cur.title; $('#rule').textContent = cur.rule;
  $('#home').hidden = true; $('#game').hidden = false; window.scrollTo(0, 0);
  newPuzzle();
}
function goHome() { $('#game').hidden = true; $('#win').hidden = true; $('#home').hidden = false; cur = null; renderHome(); }

/* ---------- home ---------- */
const MINI = {
  plots: '<svg class="mini" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="32" height="32" rx="4"/><path d="M4 15h11v10h10v11M15 4v11M25 25h11"/><circle cx="9.500" cy="9.500" r="2" fill="currentColor"/><circle cx="30" cy="19" r="2" fill="currentColor"/><circle cx="14" cy="31" r="2" fill="currentColor"/></svg>',
  arrows: '<svg class="mini" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 30h12V16h14M27 11l5 5-5 5"/><path d="M10 8v12M6 12l4-4 4 4"/></svg>',
  cube: '<svg class="mini" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 4l14 8v16l-14 8-14-8V12zM20 20l14-8M20 20L6 12M20 20v16"/><path d="M11 21v7M9 26l2 2 2-2M24 27l6-3.500M27 22.500l3 1-1 3"/></svg>',
  jewel: '<svg class="mini" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M10 6h20l7 9-17 20L3 15zM3 15h34M10 6l4 9 6 20 6-20 4-9M14 15l6-9 6 9"/></svg>'
};
function renderHome() {
  const counts = store.get('count', {});
  $('#cards').innerHTML = ORDER.map(id => {
    const g = GAMES[id], n = counts[id] || 0;
    return `<button class="card c-${id}" data-id="${id}">${MINI[id]}<p class="kicker">${g.kicker}</p><h3>${g.title}</h3>
      <p class="desc">${g.blurb}</p><div class="row"><span class="count">${n ? n + ' finished' : 'not played yet'}</span>
      <span class="pill ${id === 'cube' ? 'olive' : id === 'jewel' ? 'cream' : 'green'}">play</span></div></button>`;
  }).join('');
  const sel = store.get('stamp', 'sprout');
  const nq = store.get('quotes', []).length;
  $('#hl-status').textContent = nq ? nq + ' of your highlights loaded' : 'scenes only, for now';
  $('#hl-open').textContent = nq ? 'replace' : 'add my highlights';
  $('#stamps').innerHTML = Object.keys(STAMPS).map(k => `<button class="stamp-btn ${k === sel ? 'on' : ''}" data-stamp="${k}" aria-label="${k}">${stampSVG(k)}</button>`).join('');
}
async function loadQuotes(text) {
  const m = (text || '').match(/[0-9a-f]{20,40}/i);
  if (!m) return toast("that doesn't look like the link");
  try {
    const r = await fetch('https://api.github.com/gists/' + m[0]); if (!r.ok) throw 0;
    const f = Object.values((await r.json()).files)[0];
    const arr = JSON.parse(f.content).filter(q => q && q.t).map(q => ({ t: String(q.t), b: q.b || '', a: q.a || '' }));
    if (!arr.length) throw 0;
    store.set('quotes', arr); $('#hl-form').hidden = true; $('#hl-input').value = ''; renderHome();
    toast(arr.length + ' highlights tucked in');
  } catch { toast("couldn't fetch that. check the link and wi-fi"); }
}
function tick() {
  const d = new Date();
  $('#clock-time').textContent = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  $('#clock-date').textContent = d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }).toLowerCase();
}

/* ---------- hint moments ---------- */
const SCENES = [
  { cap: 'listen to the rain for a second.', bg: '#c9dde8', svg: `
    <rect width="320" height="170" fill="#c9dde8"/>
    <g class="rain" stroke="#7fa3b8" stroke-width="1.6" stroke-linecap="round">${Array.from({ length: 22 }, (_, i) => `<line x1="${12 + i * 14}" y1="${(i * 37) % 60}" x2="${8 + i * 14}" y2="${(i * 37) % 60 + 14}" style="animation-delay:-${(i * 0.137) % 1}s"/>`).join('')}</g>
    <g fill="none" stroke="#2b2622" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <rect x="60" y="18" width="200" height="130" rx="6"/><path d="M160 18v130M60 83h200M48 148h224"/>
      <path d="M214 148v-12h26v12" fill="#e8a79b"/><g class="sway"><path d="M227 136c-2-14-12-18-18-18 0 10 8 16 18 18zM227 136c2-18 12-22 20-22 0 12-8 20-20 22zM227 136v-26" fill="#8fbf8a"/></g>
    </g>` },
  { cap: 'something warm is steeping.', bg: '#f5e3a6', svg: `
    <rect width="320" height="170" fill="#f5e3a6"/>
    <g fill="none" stroke="#2b2622" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round">
      <g class="steam"><path d="M140 70c-6-8 6-12 0-22"/><path d="M160 66c-6-8 6-12 0-22"/><path d="M180 70c-6-8 6-12 0-22"/></g>
      <path d="M116 84h88v24c0 20-16 30-44 30s-44-10-44-30z" fill="#fbf7f1"/><path d="M204 92c18-4 22 22 0 22"/><path d="M96 142c30 8 98 8 128 0"/>
      <path d="M128 96c10 4 54 4 64 0" stroke="#b9772f"/>
    </g>` },
  { cap: 'the moon says take your time.', bg: '#10233f', svg: `
    <rect width="320" height="170" fill="#10233f"/>
    <g class="twinkle" fill="#f5e3a6">${[[30, 30], [70, 60], [110, 22], [150, 50], [250, 24], [290, 60], [200, 70], [44, 90], [276, 100]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.800"/>`).join('')}</g>
    <path d="M236 30a26 26 0 1 0 22 40 22 22 0 0 1-22-40z" fill="#f5e3a6"/>
    <g class="drift"><path d="M0 64c0-10 14-12 18-4 6-10 24-6 22 6 10 0 10 12 0 12H4c-8 0-10-10-4-14z" fill="#33496b"/></g>
    <g fill="none" stroke="#eef3f8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
      <path d="M0 150c60-6 120 4 180 0s100-4 140 0"/><path d="M120 150v-34l28-24 28 24v34M112 120l36-32 36 32"/><rect x="140" y="124" width="16" height="16" fill="#f6c453"/>
    </g>` },
  { cap: 'ripples. in, and out.', bg: '#dcefe9', svg: `
    <rect width="320" height="170" fill="#dcefe9"/>
    <g class="ripple" fill="none" stroke="#1f6f5c" stroke-width="1.800"><circle cx="160" cy="92" r="70"/><circle cx="160" cy="92" r="70"/><circle cx="160" cy="92" r="70"/></g>
    <g fill="#8fbf8a" stroke="#2b2622" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">
      <path d="M60 126a22 12 0 1 0 22-10l-20 10z"/><path d="M250 50a18 10 0 1 0 18-8l-16 8z"/>
      <path d="M70 120c-2-8 2-14 6-16 2 6 0 12-6 16z" fill="#f7c6d0"/>
    </g>` }
];
let hintBusy = false;
function hintMoment(then) {
  if (hintBusy) return; hintBusy = true;
  const QUOTES = store.get('quotes', []);
  const useQuote = QUOTES.length && store.get('lastMoment', 'scene') === 'scene';
  store.set('lastMoment', useQuote ? 'quote' : 'scene');
  const body = $('#m-body');
  if (useQuote) {
    const q = pick(QUOTES);
    $('#m-kicker').textContent = 'first, something you underlined';
    body.innerHTML = `<div class="quote ${pick(['', 'alt', 'alt2'])}"><q></q><cite><b></b><br><span></span></cite></div>`;
    $('q', body).textContent = q.t; $('cite b', body).textContent = q.b || ''; $('cite span', body).textContent = q.a || '';
  } else {
    const s = pick(SCENES);
    $('#m-kicker').textContent = 'first, a quiet moment';
    body.innerHTML = `<div class="scene"><svg viewBox="0 0 320 170">${s.svg}</svg></div><p class="scene-cap">${s.cap}</p>`;
  }
  const secs = useQuote ? Math.min(7, 2.5 + $('q', body).textContent.length / 70) : 3.5;
  const bar = $('#m-bar'), go = $('#m-go');
  bar.classList.remove('run'); bar.style.setProperty('--breath', secs + 's');
  go.disabled = true; go.textContent = 'take a breath…';
  $('#moment').hidden = false;
  requestAnimationFrame(() => requestAnimationFrame(() => bar.classList.add('run')));
  const t = setTimeout(() => { go.disabled = false; go.textContent = 'okay, show me'; }, secs * 1000);
  go.onclick = () => { clearTimeout(t); $('#moment').hidden = true; hintBusy = false; then(); };
}

/* ---------- boot ---------- */
function boot() {
  renderHome(); tick(); setInterval(tick, 20000);
  $('#cards').addEventListener('click', e => { const c = e.target.closest('.card'); if (c) openGame(c.dataset.id); });
  $('#stamps').addEventListener('click', e => { const b = e.target.closest('.stamp-btn'); if (b) { store.set('stamp', b.dataset.stamp); renderHome(); } });
  $('#hl-open').onclick = () => { const f = $('#hl-form'); f.hidden = !f.hidden; if (!f.hidden) $('#hl-input').focus(); };
  $('#hl-load').onclick = () => loadQuotes($('#hl-input').value);
  if (/^#[0-9a-f]{20,40}$/i.test(location.hash)) { loadQuotes(location.hash); history.replaceState(null, '', location.pathname); }
  $('#sizes').addEventListener('click', e => { const b = e.target.closest('[data-size]'); if (b && cur) { store.set('size_' + curId, b.dataset.size); newPuzzle(); } });
  $('#back').onclick = goHome;
  $('#again').onclick = newPuzzle;
  $('#hint').onclick = () => { if (cur) hintMoment(() => cur.hint()); };
  $('#w-next').onclick = () => { $('#win').hidden = true; newPuzzle(); };
  $('#w-home').onclick = goHome;
  document.addEventListener('gesturestart', e => e.preventDefault());
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
