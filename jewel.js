/* bead tray — a pixel picture whose beads are in the wrong places. tap a colour to send its beads home; extras wait in the tray */
const BEAD_COLS = ['#e2474f', '#f39ab0', '#f4f0e6', '#5b2f96', '#2e8bd8', '#2f9e52', '#f2b632', '#7c1f2e', '#f08a3c', '#1f7f8c', '#e3419a'];
const mix = (hex, to, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), a = p(hex), b = p(to); return 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',') + ')'; };

function beadPicture(G) {
  let mask, n = 0;
  for (let t = 0; t < 20 && n < G * G * .4; t++) { mask = shapeMask(G, pick(Object.keys(SHAPES)), .9); n = mask.reduce((a, b) => a + b, 0); }
  /* rings: how many steps in from the edge each cell sits */
  const dist = new Int16Array(G * G).fill(-1); let frontier = [];
  for (let i = 0; i < G * G; i++) {
    if (!mask[i]) continue; const r = i / G | 0, c = i % G;
    if (D4.some(([dr, dc]) => { const rr = r + dr, cc = c + dc; return rr < 0 || cc < 0 || rr >= G || cc >= G || !mask[rr * G + cc]; })) { dist[i] = 1; frontier.push(i); }
  }
  while (frontier.length) {
    const next = [];
    for (const i of frontier) for (const [dr, dc] of D4) { const rr = (i / G | 0) + dr, cc = i % G + dc; if (rr < 0 || cc < 0 || rr >= G || cc >= G) continue; const j = rr * G + cc; if (mask[j] && dist[j] < 0) { dist[j] = dist[i] + 1; next.push(j); } }
    frontier = next;
  }
  const w = G >= 22 ? 3 : 2, style = pick(['rings', 'halves', 'halves', 'quarters', 'stripes']), cells = [];
  for (let i = 0; i < G * G; i++) {
    if (!mask[i]) continue;
    const gx = i % G, gy = i / G | 0, band = dist[i] === 1 ? 0 : Math.min(3, 1 + Math.floor((dist[i] - 2) / w));
    let alt = false;
    if (style === 'halves') alt = band >= 1 && gx >= G / 2;
    else if (style === 'quarters') alt = band >= 2 && (gx >= G / 2) !== (gy >= G / 2);
    else if (style === 'stripes') alt = band >= 2 && Math.floor((gx + gy) / 3) % 2 === 1;
    cells.push({ gx, gy, band, t: alt ? 4 + band : band, b: -1 });
  }
  const count = {}; cells.forEach(c => { count[c.t] = (count[c.t] || 0) + 1; });
  cells.forEach(c => { if (count[c.t] < 5) c.t = c.band; });
  return cells;
}
function beadGen(G) {
  let cells = beadPicture(G);
  for (let t = 0; t < 12 && new Set(cells.map(c => c.t)).size < 4; t++) cells = beadPicture(G);
  const pal = shuffle(BEAD_COLS.slice()), used = shuffle([...new Set(cells.map(c => c.t))]);
  cells.forEach(c => { c.t = used.indexOf(c.t); });
  /* scramble in chunks: line the cells up colour by colour and slide the beads along */
  const order = cells.slice().sort((a, b) => a.t - b.t || a.gy - b.gy || a.gx - b.gx), m = order.length;
  for (let tries = 0; tries < 30; tries++) {
    const k = Math.floor(m * (.2 + Math.random() * .6));
    order.forEach((c, i) => { c.b = order[(i + k) % m].t; });
    if (cells.filter(c => c.b !== c.t).length > m * .45) break;
  }
  return { cells, colors: used.map(i => pal[i]) };
}

GAMES.jewel = {
  title: 'bead tray', kicker: 'bead sorting', sizes: ['medium', 'large'],
  blurb: 'the beads are in the wrong spots. tap a colour to send them home and watch the picture appear.',
  rule: 'each square shows the colour it wants. tap a bead and every bead of that colour heads for its open squares; any extras wait in the tray. beads leave the tray on their own as soon as there is room.',
  start(el, api) {
    const big = api.size() === 'large', G = big ? 26 : 18, PAPER = '#fbf7f1';
    const { cells, colors } = beadGen(G);
    let cap = big ? 24 : 12, done = false; const tray = [];
    const cs = 77 / G, ox = (100 - G * cs) / 2, oy = .5, br = cs * .36;
    const svg = svgEl('svg', { class: 'bead-svg', viewBox: '0 0 100 100' }, el);
    const gCells = svgEl('g', {}, svg), gTray = svgEl('g', {}, svg), gFly = svgEl('g', { 'pointer-events': 'none' }, svg);
    const bead = (parent, x, y, r, col, attrs = {}) => {
      const g = svgEl('g', { class: 'bead', transform: `translate(${x} ${y})`, ...attrs }, parent);
      svgEl('circle', { r, fill: col, stroke: mix(col, '#000000', .28), 'stroke-width': r * .16 }, g);
      svgEl('circle', { cx: -r * .3, cy: -r * .32, r: r * .26, fill: '#ffffff', opacity: .55 }, g);
      return g;
    };
    cells.forEach((c, i) => {
      c.x = ox + (c.gx + .5) * cs; c.y = oy + (c.gy + .5) * cs;
      c.g = svgEl('g', { 'data-i': i }, gCells);
      c.rect = svgEl('rect', { x: c.x - cs / 2 + .08, y: c.y - cs / 2 + .08, width: cs - .16, height: cs - .16, rx: cs * .16 }, c.g);
    });
    const slot = k => { const rows = Math.ceil(cap / 12), py = Math.min(6, 19.5 / rows); return { x: 17 + (k % 12) * 6, y: 80.3 + py * (.5 + Math.floor(k / 12)), r: Math.min(6, py) * .4 }; };
    const drawCell = c => {
      const col = colors[c.t], home = c.b === c.t;
      c.rect.setAttribute('fill', c.b < 0 ? mix(col, '#000000', .3) : home ? mix(col, '#000000', .08) : col);
      if (c.bd) { c.bd.remove(); c.bd = null; }
      if (c.b >= 0) c.bd = bead(c.g, c.x, c.y, br, colors[c.b]);
    };
    const drawTray = () => {
      gTray.innerHTML = '';
      const rows = Math.ceil(cap / 12), py = Math.min(6, 19.5 / rows);
      svgEl('rect', { x: 12.5, y: 79.6, width: 75, height: py * rows + 1.4, rx: 2.4, fill: '#f3e3cf', stroke: '#d9c3a6', 'stroke-width': .25 }, gTray);
      for (let k = 0; k < cap; k++) { const s = slot(k); svgEl('circle', { cx: s.x, cy: s.y, r: s.r, fill: '#e6cfb0' }, gTray); if (k < tray.length) bead(gTray, s.x, s.y, s.r, colors[tray[k]]); }
    };
    const drawAll = () => { cells.forEach(drawCell); drawTray(); };
    let flights = 0, redrawT;
    const fly = (from, to, col) => {
      const g = bead(gFly, from.x, from.y, br, colors[col]), delay = Math.min(flights++ * 9, 380);
      g.animate({ transform: [`translate(${from.x}px,${from.y}px)`, `translate(${to.x}px,${to.y}px)`] }, { duration: 300, delay, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'both' }).onfinish = () => g.remove();
      clearTimeout(redrawT); redrawT = setTimeout(() => { flights = 0; drawAll(); }, delay + 310);
    };
    const hide = c => { if (c.bd) { c.bd.remove(); c.bd = null; } };
    const stuck = () => tray.length >= cap && !cells.some(c => c.b >= 0 && c.b !== c.t && cells.some(q => q.b < 0 && q.t === c.b));
    const htmlTray = api.tray();
    const makeRoom = () => api.moment(() => { cap += 12; htmlTray.innerHTML = ''; drawAll(); api.toast('twelve more spots in the tray'); });
    htmlTray.onclick = e => { if (e.target.closest('#room')) makeRoom(); };
    const after = () => {
      /* beads waiting in the tray drop into any square of their colour that has opened up */
      for (let k = 0; k < tray.length; k++) {
        const X = tray[k], d = cells.find(q => q.b < 0 && q.t === X);
        if (d) { fly(slot(k), d, X); d.b = X; tray.splice(k, 1); k--; }
      }
      if (!done && !tray.length && cells.every(c => c.b === c.t)) { done = true; svg.classList.add('finished'); api.status(''); api.win(); return; }
      api.status(cells.filter(c => c.b !== c.t).length + ' to go');
      htmlTray.innerHTML = stuck() ? '<button class="pill olive" id="room">the tray is full · make room</button>' : '';
    };
    const tap = c => {
      if (done || c.b < 0) return;
      if (c.b === c.t) { c.bd && c.bd.animate({ transform: [`translate(${c.x}px,${c.y}px) scale(1)`, `translate(${c.x}px,${c.y}px) scale(1.25)`, `translate(${c.x}px,${c.y}px) scale(1)`] }, { duration: 220 }); return; }
      const X = c.b, src = cells.filter(q => q.b === X && q.t !== X).sort((a, b) => Math.hypot(a.gx - c.gx, a.gy - c.gy) - Math.hypot(b.gx - c.gx, b.gy - c.gy));
      const open = cells.filter(q => q.b < 0 && q.t === X); let moved = 0;
      for (const s of src) {
        if (open.length) { const d = open.shift(); fly(s, d, X); s.b = -1; hide(s); d.b = X; }
        else if (tray.length < cap) { tray.push(X); fly(s, slot(tray.length - 1), X); s.b = -1; hide(s); }
        else break;
        moved++;
      }
      if (!moved) api.oops(pick(['no room for those yet', 'the tray is full. try another colour', 'nowhere for those to go just yet']));
      after();
    };
    el.addEventListener('pointerdown', e => { const g = e.target.closest ? e.target.closest('[data-i]') : null; if (g) { e.preventDefault(); tap(cells[+g.dataset.i]); } });
    this._hint = () => {
      if (done) return;
      if (stuck()) return makeRoom();
      let best = -1, score = -1;
      colors.forEach((_, X) => {
        const mis = cells.filter(c => c.b === X && c.t !== X).length; if (!mis) return;
        const open = cells.filter(c => c.b < 0 && c.t === X).length, room = cap - tray.length;
        const sc = Math.min(mis, open) * 10 + (mis - open <= room ? 5 : 0) - Math.max(0, mis - open) * .01;
        if (sc > score) { score = sc; best = X; }
      });
      if (best < 0) return;
      cells.forEach(c => { if (c.b === best && c.t !== best && c.bd) { c.bd.classList.add('pulse'); } });
      api.toast('try the glowing ones');
    };
    drawAll(); after();
  },
  hint() { this._hint && this._hint(); }
};
