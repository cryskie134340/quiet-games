/* facets — colour-by-number on a faceted gem picture, generated fresh every time */
const JEWEL_PALETTES = [
  ['#f6c453', '#f08a4b', '#d95d5d', '#a23e63', '#5c2a5e', '#2f2a55'],
  ['#bfe6df', '#6cc4c1', '#2f9aa8', '#1f6f8c', '#1d4b73', '#162b4d'],
  ['#e3e8a6', '#a8c66c', '#5fa35a', '#2f7d5b', '#1f5c50', '#163b3a'],
  ['#f7c6d0', '#ee8fa8', '#d85a86', '#a53a78', '#6b2a6b', '#3a1f4f'],
  ['#ffd6a5', '#f4e58a', '#b8e6a3', '#8fd8e8', '#a99cf0', '#f0a6dc']
];
const inPoly = (pts, x, y) => {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const STAR = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .42 : .98; return [Math.cos(a) * r, Math.sin(a) * r + .04]; });
/* shapes in a -1..1 box, y pointing down */
const JEWEL_SHAPES = {
  heart: (x, y) => { const X = x * 1.2, Y = -y * 1.2 + .15, a = X * X + Y * Y - 1; return a * a * a - X * X * Y * Y * Y <= 0; },
  round: (x, y) => x * x + y * y <= .9,
  gem: (x, y) => inPoly([[-.55, -.75], [.55, -.75], [.97, -.3], [0, .95], [-.97, -.3]], x, y),
  star: (x, y) => inPoly(STAR, x, y),
  moon: (x, y) => x * x + y * y <= .9 && (x - .42) ** 2 + (y + .12) ** 2 > .56,
  flower: (x, y) => Math.hypot(x, y) <= .5 + .44 * Math.abs(Math.cos(2.5 * Math.atan2(y, x) + Math.PI / 2 * 2.5)),
  drop: (x, y) => x * x + (y - .3) ** 2 <= .4 || inPoly([[0, -.97], [.56, .02], [-.56, .02]], x, y),
  cat: (x, y) => (x / .86) ** 2 + ((y - .2) / .72) ** 2 <= 1 || inPoly([[-.82, -.95], [-.2, -.4], [-.84, .05]], x, y) || inPoly([[.82, -.95], [.2, -.4], [.84, .05]], x, y),
  mushroom: (x, y) => (y <= 0 && (x / .95) ** 2 + ((y) / .85) ** 2 <= 1) || (Math.abs(x) <= .3 && y > 0 && y <= .9) || (y > .6 && (x / .42) ** 2 + ((y - .7) / .26) ** 2 <= 1),
  leaf: (x, y) => { const u = (x + y) / 1.414, v = (x - y) / 1.414; return Math.abs(v) <= .55 * (1 - (u / .98) ** 2) && Math.abs(u) < .98; }
};
const mix = (hex, to, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), a = p(hex), b = p(to); return 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',') + ')'; };
const lum = hex => { const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); return (r * 299 + g * 587 + b * 114) / 1000; };

function jewelGen() {
  const G = 11, cell = 100 / G, shape = JEWEL_SHAPES[pick(Object.keys(JEWEL_SHAPES))];
  const P = []; for (let r = 0; r <= G; r++) for (let c = 0; c <= G; c++) P.push([c * cell + (Math.random() - .5) * cell * .55, r * cell + (Math.random() - .5) * cell * .55]);
  const tris = [], id = (r, c) => r * (G + 1) + c;
  for (let r = 0; r < G; r++) for (let c = 0; c < G; c++) {
    const a = id(r, c), b = id(r, c + 1), d = id(r + 1, c), e = id(r + 1, c + 1);
    (Math.random() < .5 ? [[a, b, e], [a, e, d]] : [[a, b, d], [b, e, d]]).forEach(t => {
      const pts = t.map(i => P[i]), cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3;
      if (shape(cx / 50 - 1, cy / 50 - 1)) tris.push({ pts, cx, cy });
    });
  }
  const pal = pick(JEWEL_PALETTES), n = pal.length, type = rnd(3), fx = (Math.random() - .5) * 40 + 50, fy = (Math.random() - .5) * 40 + 50, ang = Math.random() * 6.28, k = .05 + Math.random() * .03;
  for (const t of tris) {
    const dx = t.cx - fx, dy = t.cy - fy;
    const f = type === 0 ? Math.hypot(dx, dy) * k * 1.3 : type === 1 ? (t.cx * Math.cos(ang) + t.cy * Math.sin(ang) + 150) * k : Math.atan2(dy, dx) / 6.283 * n + Math.hypot(dx, dy) * k;
    t.col = ((Math.floor(f + (Math.random() - .5) * .7) % n) + n) % n;
  }
  const used = [...new Set(tris.map(t => t.col))].sort((a, b) => a - b);
  tris.forEach(t => { t.col = used.indexOf(t.col); });
  return { tris, colors: used.map(i => pal[i]) };
}

GAMES.jewel = {
  title: 'facets', kicker: 'colour by number',
  blurb: 'pick a colour, fill its numbers, and watch a little gem appear.',
  rule: 'choose a colour below, then tap or drag across the matching numbers. the pieces waiting for your colour are lightly tinted.',
  start(el, api) {
    let J = jewelGen(); for (let i = 0; i < 20 && (J.tris.length < 60 || J.colors.length < 3); i++) J = jewelGen();
    const { tris, colors } = J, PAPER = '#fbf7f1';
    const svg = svgEl('svg', { class: 'jewel-svg', viewBox: '-2 -2 104 104' }, el);
    const remain = colors.map((_, i) => tris.filter(t => t.col === i).length);
    let sel = 0, left = tris.length;
    tris.forEach((t, i) => {
      t.el = svgEl('polygon', { points: t.pts.map(p => p.map(v => v.toFixed(2)).join(',')).join(' '), fill: PAPER, 'data-i': i }, svg);
    });
    tris.forEach(t => { t.tx = svgEl('text', { x: t.cx.toFixed(2), y: t.cy.toFixed(2) }, svg); t.tx.textContent = t.col + 1; });
    const tray = api.tray();
    const paint = () => {
      tris.forEach(t => { if (!t.done) t.el.setAttribute('fill', t.col === sel ? mix(colors[sel], PAPER, .68) : PAPER); });
      tray.innerHTML = colors.map((c, i) => `<button class="sw ${i === sel ? 'on' : ''} ${remain[i] ? '' : 'fin'}" data-c="${i}" style="background:${c};color:${lum(c) > 150 ? '#2b2622' : '#fff'}">${remain[i] ? i + 1 : '✓'}${remain[i] ? `<small>${remain[i]}</small>` : ''}</button>`).join('');
    };
    tray.onclick = e => { const b = e.target.closest('.sw'); if (b) { sel = +b.dataset.c; paint(); } };
    const fill = t => {
      t.done = true; t.tx.remove(); t.el.classList.add('done'); t.el.classList.remove('pulse');
      const s = Math.random(); t.el.setAttribute('fill', s < .5 ? mix(colors[t.col], '#ffffff', s * .36) : mix(colors[t.col], '#000000', (s - .5) * .3));
      t.el.animate({ transform: ['scale(.6)', 'scale(1.12)', 'scale(1)'] }, { duration: 260 });
      remain[t.col]--; left--;
      if (!remain[t.col]) { const nx = remain.findIndex(r => r > 0); if (nx >= 0) sel = nx; }
      paint();
      if (!left) { svg.classList.add('finished'); api.win(); }
    };
    const triAt = e => { const p = document.elementFromPoint(e.clientX, e.clientY); return p && p.dataset && p.dataset.i != null && p.tagName === 'polygon' ? tris[+p.dataset.i] : null; };
    let drag = false;
    el.addEventListener('pointerdown', e => {
      const t = triAt(e); drag = true; if (!t || t.done) return; e.preventDefault();
      if (t.col === sel) fill(t);
      else {
        t.el.classList.remove('wob'); void t.el.getBoundingClientRect(); t.el.classList.add('wob');
        api.oops(pick([`that one's a ${t.col + 1}`, `close! it wants colour ${t.col + 1}`, `not this colour, try ${t.col + 1}`]));
      }
    });
    el.addEventListener('pointermove', e => { if (!drag || (e.pointerType === 'mouse' && !e.buttons)) return; const t = triAt(e); if (t && !t.done && t.col === sel) fill(t); });
    const stop = () => { drag = false; }; el.addEventListener('pointerup', stop); el.addEventListener('pointercancel', stop);
    this._hint = () => {
      const t = tris.find(x => !x.done && x.col === sel) || tris.find(x => !x.done); if (!t) return;
      sel = t.col; paint(); t.el.classList.add('pulse'); svg.appendChild(t.el); svg.appendChild(t.tx);
      setTimeout(() => t.el.classList.remove('pulse'), 3600);
      api.toast(`look for the wiggling ${t.col + 1}`);
    };
    paint();
  },
  hint() { this._hint && this._hint(); }
};
