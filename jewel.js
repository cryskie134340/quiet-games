/* bead tray — a pixel picture whose beads are in the wrong places.
   tap a bead to pick up its group (touching beads of one colour), then tap the tray to pull them in (nearest first, like beads on a string),
   or tap an open square of that colour to pour them in from there. nothing moves on its own. */
const BEAD_COLS = ['#e2474f', '#f39ab0', '#f4f0e6', '#5b2f96', '#2e8bd8', '#2f9e52', '#f2b632', '#7c1f2e', '#f08a3c', '#1f7f8c', '#e3419a', '#a8d65c', '#9fd3f2', '#8a5a2b', '#1d2f6f', '#3a3340'];
const mix = (hex, to, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), a = p(hex), b = p(to); return 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',') + ')'; };

function beadPicture(G) {
  let mask, n = 0;
  for (let t = 0; t < 30 && n < G * G * .45; t++) { mask = shapeMask(G, pick(Object.keys(SHAPES)), .9); n = mask.reduce((a, b) => a + b, 0); }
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
  /* each ring gets its own pattern, so a picture ends up with eight to ten colours */
  const w = G >= 30 ? 3 : 2, S = G >= 30 ? 4 : 3, pats = [Math.random() < .3 ? 'halves' : 'none'];
  for (let b = 1; b < 6; b++) pats.push(pick(['halves', 'halves', 'quarters', 'stripes', 'blocks', 'none']));
  const cells = [];
  for (let i = 0; i < G * G; i++) {
    if (!mask[i]) continue;
    const gx = i % G, gy = i / G | 0, band = dist[i] === 1 ? 0 : Math.min(5, 1 + Math.floor((dist[i] - 2) / w)), p = pats[band];
    const alt = p === 'halves' ? gx >= G / 2 : p === 'quarters' ? (gx >= G / 2) !== (gy >= G / 2) : p === 'stripes' ? Math.floor((gx + gy) / S) % 2 === 1 : p === 'blocks' ? (Math.floor(gx / S) + Math.floor(gy / S)) % 2 === 1 : false;
    cells.push({ gx, gy, band, t: band * 2 + (alt ? 1 : 0), b: -1 });
  }
  const tally = () => { const m = {}; cells.forEach(c => { m[c.t] = (m[c.t] || 0) + 1; }); return m; };
  let count = tally(); cells.forEach(c => { if (count[c.t] < 8) c.t = c.band * 2; });
  for (let b = 5; b >= 0 && Object.keys(tally()).length > 10; b--) cells.forEach(c => { if (c.band === b) c.t = b * 2; });
  return cells;
}
function beadGen(G) {
  let cells = beadPicture(G), best = cells;
  for (let t = 0; t < 40 && new Set(cells.map(c => c.t)).size < 8; t++) { cells = beadPicture(G); if (new Set(cells.map(c => c.t)).size > new Set(best.map(c => c.t)).size) best = cells; }
  if (new Set(cells.map(c => c.t)).size < 8) cells = best;
  const pal = shuffle(BEAD_COLS.slice()), used = shuffle([...new Set(cells.map(c => c.t))]);
  cells.forEach(c => { c.t = used.indexOf(c.t); });
  /* scramble in chunks: line the cells up colour by colour and slide the beads along */
  const order = cells.slice().sort((a, b) => a.t - b.t || a.gy - b.gy || a.gx - b.gx), m = order.length;
  for (let tries = 0; tries < 30; tries++) {
    const k = Math.floor(m * (.2 + Math.random() * .6));
    order.forEach((c, i) => { c.b = order[(i + k) % m].t; });
    if (cells.filter(c => c.b !== c.t).length > m * .6) break;
  }
  return { cells, colors: used.map((_, i) => pal[i]) };
}
/* nearest-first, each bead leading to the next, like pulling a string */
function beadChain(list, origin) {
  const left = list.slice(), out = []; let cur = origin;
  while (left.length) {
    let bi = 0, bd = Infinity;
    for (let i = 0; i < left.length; i++) { const d = (left[i].gx - cur.gx) ** 2 + (left[i].gy - cur.gy) ** 2; if (d < bd) { bd = d; bi = i; } }
    cur = left.splice(bi, 1)[0]; out.push(cur);
  }
  return out;
}

GAMES.jewel = {
  title: 'bead tray', kicker: 'bead sorting', sizes: ['medium', 'large'],
  blurb: 'the beads are in the wrong spots. scoop up a colour, find where it belongs, and pour it in.',
  rule: 'each square shows the colour it wants. tap a bead to pick up its group of touching beads, then tap the tray to pull in as many as fit, or tap an open square of that colour to pour them in from there.',
  start(el, api) {
    const big = api.size() === 'large', G = big ? 36 : 26;
    const { cells, colors } = beadGen(G);
    let cap = big ? 48 : 36, done = false, sel = null; const tray = [];
    /* fit the picture to the full width, tray underneath */
    const xs = cells.map(c => c.gx), ys = cells.map(c => c.gy), x0 = Math.min(...xs), y0 = Math.min(...ys), bw = Math.max(...xs) - x0 + 1, bh = Math.max(...ys) - y0 + 1;
    const cs = 100 / Math.max(bw, bh), ox = (100 - bw * cs) / 2, oy = (100 - bh * cs) / 2, br = cs * .37, TY = 103, VH = 129;
    el.style.aspectRatio = `100 / ${VH}`; el.style.width = 'min(100%, calc((100dvh - 330px) * .775), 880px)';
    const svg = svgEl('svg', { class: 'bead-svg', viewBox: `0 0 100 ${VH}` }, el);
    const gCells = svgEl('g', {}, svg), gTray = svgEl('g', {}, svg), gFly = svgEl('g', { 'pointer-events': 'none' }, svg);
    const bead = (parent, x, y, r, col, cls = '') => {
      const g = svgEl('g', { class: 'bead ' + cls, transform: `translate(${x} ${y})` }, parent);
      svgEl('circle', { r, fill: col, stroke: mix(col, '#000000', .3), 'stroke-width': r * .17 }, g);
      svgEl('circle', { cx: -r * .3, cy: -r * .32, r: r * .26, fill: '#ffffff', opacity: .55 }, g);
      return g;
    };
    cells.forEach((c, i) => {
      c.x = ox + (c.gx - x0 + .5) * cs; c.y = oy + (c.gy - y0 + .5) * cs; c.wait = 0;
      c.g = svgEl('g', { 'data-i': i }, gCells);
      c.rect = svgEl('rect', { x: c.x - cs / 2 + .05, y: c.y - cs / 2 + .05, width: cs - .1, height: cs - .1, rx: cs * .16 }, c.g);
    });
    const rows = () => Math.ceil(cap / 12), pitch = () => Math.min(6, 24 / rows());
    const slot = k => ({ x: 17 + (k % 12) * 6, y: TY + .9 + pitch() * (.5 + Math.floor(k / 12)), r: pitch() * .4 });
    const at = new Map(cells.map(c => [c.gy * G + c.gx, c]));
    /* the group a bead belongs to: out-of-place beads of its colour that touch, side to side */
    const groupOf = c => {
      const set = new Set([c]), q = [c];
      while (q.length) { const a = q.pop(); for (const [dr, dc] of D4) { const n = a.gx + dc >= 0 && a.gx + dc < G ? at.get((a.gy + dr) * G + a.gx + dc) : null; if (n && !set.has(n) && !n.wait && n.b === c.b && n.b !== n.t) { set.add(n); q.push(n); } } }
      return set;
    };
    const isSel = c => sel && sel.from === 'board' && sel.set.has(c);
    const drawCell = c => {
      const col = colors[c.t], home = c.b === c.t, shown = c.b >= 0 && !c.wait;
      c.rect.setAttribute('fill', !shown ? mix(col, '#000000', .32) : home ? mix(col, '#000000', .08) : col);
      if (c.bd) { c.bd.remove(); c.bd = null; }
      if (shown) c.bd = bead(c.g, c.x, c.y, br, colors[c.b], isSel(c) ? 'sel' : '');
    };
    let trayWait = 0;
    const drawTray = () => {
      gTray.innerHTML = '';
      svgEl('rect', { 'data-tray': 1, x: 12.5, y: TY, width: 75, height: pitch() * rows() + 1.8, rx: 2.4, fill: '#f3e3cf', stroke: sel && sel.from === 'board' ? '#2b2622' : '#d9c3a6', 'stroke-width': sel && sel.from === 'board' ? .45 : .25 }, gTray);
      for (let k = 0; k < cap; k++) {
        const s = slot(k); svgEl('circle', { 'data-tray': 1, cx: s.x, cy: s.y, r: s.r, fill: '#e6cfb0' }, gTray);
        if (k < tray.length - trayWait) bead(gTray, s.x, s.y, s.r, colors[tray[k]], sel && sel.from === 'tray' && tray[k] === sel.col ? 'sel' : '').setAttribute('data-slot', k);
      }
    };
    const drawSel = () => { cells.forEach(c => { if (c.bd) c.bd.classList.toggle('sel', !!isSel(c)); }); drawTray(); };
    let batch = 0, step = 7;
    const fly = (from, to, col, done) => {
      const g = bead(gFly, 0, 0, br, colors[col]), delay = batch++ * step;
      g.animate({ transform: [`translate(${from.x}px,${from.y}px)`, `translate(${to.x}px,${to.y}px)`] }, { duration: 300, delay, easing: 'cubic-bezier(.3,.1,.3,1)', fill: 'both' }).onfinish = () => { g.remove(); done(); };
    };
    const land = (from, c, col) => { c.b = col; c.wait++; fly(from, c, col, () => { c.wait--; drawCell(c); }); };
    const open = col => cells.filter(q => q.b < 0 && q.t === col);
    const loose = col => cells.filter(q => q.b === col && q.t !== col);
    const stuck = () => tray.length >= cap && !colors.some((_, X) => open(X).length && (loose(X).length || tray.includes(X)));
    const htmlTray = api.tray();
    const makeRoom = () => api.moment(() => { cap += 12; htmlTray.innerHTML = ''; drawTray(); api.toast('twelve more spots in the tray'); });
    htmlTray.onclick = e => { if (e.target.closest('#room')) makeRoom(); };
    const after = () => {
      batch = 0; sel = null; drawSel();
      svg.querySelectorAll('.pulse,.want').forEach(x => x.classList.remove('pulse', 'want'));
      const mis = cells.filter(c => c.b !== c.t).length;
      if (!done && !mis) { done = true; svg.classList.add('finished'); api.status(''); api.win(); return; }
      api.status(mis + ' to go');
      htmlTray.innerHTML = stuck() ? '<button class="pill olive" id="room">the tray is full · make room</button>' : '';
    };
    /* board beads into the tray: as many as fit, nearest to the tapped bead first */
    const scoop = () => {
      const room = cap - tray.length;
      if (room <= 0) return api.oops(pick(['the tray is full', 'no room in the tray just now']));
      const src = beadChain([...sel.set], sel.origin).slice(0, room), col = sel.col; step = Math.min(26, 1300 / src.length);
      src.forEach(s => { tray.push(col); trayWait++; const k = tray.length - 1; s.b = -1; drawCell(s); fly(s, slot(k), col, () => { trayWait--; drawTray(); }); });
      after();
    };
    /* the picked-up colour pours into open squares of that colour, spreading out from the tapped square */
    const pour = at => {
      const col = sel.col, dests = open(col).sort((a, b) => ((a.gx - at.gx) ** 2 + (a.gy - at.gy) ** 2) - ((b.gx - at.gx) ** 2 + (b.gy - at.gy) ** 2));
      if (sel.from === 'board') {
        const src = beadChain([...sel.set], sel.origin).slice(0, dests.length); step = Math.min(26, 1300 / (src.length || 1));
        src.forEach((s, i) => { s.b = -1; drawCell(s); land({ x: s.x, y: s.y }, dests[i], col); });
      } else {
        const idx = tray.map((x, k) => x === col ? k : -1).filter(k => k >= 0).sort((a, b) => Math.abs(a - sel.origin) - Math.abs(b - sel.origin)).slice(0, dests.length);
        step = Math.min(26, 1300 / (idx.length || 1)); idx.forEach((k, i) => land(slot(k), dests[i], col));
        idx.sort((a, b) => b - a).forEach(k => tray.splice(k, 1));
      }
      after();
    };
    el.addEventListener('pointerdown', e => {
      if (done || !e.target.closest) return;
      const cg = e.target.closest('[data-i]'), sg = e.target.closest('[data-slot]'), tg = e.target.closest('[data-tray]');
      if (cg) {
        e.preventDefault(); const c = cells[+cg.dataset.i];
        if (c.b >= 0 && c.b === c.t) { c.bd && c.bd.firstChild.animate({ transform: ['scale(1)', 'scale(1.3)', 'scale(1)'] }, { duration: 220 }); return; }
        if (c.b >= 0) { sel = sel && sel.from === 'board' && sel.set.has(c) ? null : { from: 'board', col: c.b, origin: c, set: groupOf(c) }; drawSel(); return; }
        if (c.wait) return;
        if (!sel) return api.toast('pick up some beads first');
        if (c.t !== sel.col) return api.oops(pick(['that square wants a different colour', 'not their spot. look for the matching squares', 'close, but that one is for another colour']));
        pour(c);
      } else if (sg || tg) {
        e.preventDefault();
        if (sel && sel.from === 'board') return scoop();
        if (sg) { const k = +sg.getAttribute('data-slot'), col = tray[k]; sel = sel && sel.from === 'tray' && sel.col === col ? null : { from: 'tray', col, origin: k }; drawSel(); }
      }
    });
    this._hint = () => {
      if (done) return;
      if (stuck()) return makeRoom();
      const flash = (list, cls) => list.forEach(x => { x.classList.add(cls); setTimeout(() => x.classList.remove(cls), 4200); });
      const inTray = colors.map((_, X) => X).filter(X => tray.includes(X) && open(X).length);
      const onBoard = colors.map((_, X) => X).filter(X => loose(X).length && open(X).length);
      const X = inTray.length ? inTray[0] : onBoard.length ? onBoard.sort((a, b) => open(b).length - open(a).length)[0] : -1;
      if (X >= 0) {
        flash(open(X).map(c => c.rect), 'want');
        if (inTray.length) { flash([...gTray.querySelectorAll('[data-slot]')].filter(g => tray[+g.getAttribute('data-slot')] === X), 'pulse'); api.toast('those tray beads have open squares waiting'); }
        else { flash(loose(X).map(c => c.bd).filter(Boolean), 'pulse'); api.toast('these beads have open squares waiting'); }
        return;
      }
      /* nothing has a home yet: suggest the colour whose squares the tray beads (or the most beads) are waiting on */
      const need = colors.map((_, C) => cells.filter(c => c.b >= 0 && c.b !== c.t && c.t === C).length);
      const cand = colors.map((_, C) => C).filter(C => loose(C).length).sort((a, b) => {
        const gain = C => loose(C).filter(c => tray.includes(c.t)).length * 3 + need[C];
        return gain(b) - gain(a);
      });
      if (!cand.length) return;
      flash(loose(cand[0]).map(c => c.bd).filter(Boolean), 'pulse'); api.toast('try scooping these into the tray');
    };
    cells.forEach(drawCell); after();
  },
  hint() { this._hint && this._hint(); }
};
