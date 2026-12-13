/* way out — flat arrow puzzle. tap an arrow to send it off the board if its path is clear */
/* shapes in a -1..1 box, y pointing down (shared with the bead game) */
const inPoly = (pts, x, y) => {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const STAR = Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? .46 : 1; return [Math.cos(a) * r, Math.sin(a) * r + .05]; });
const SHAPES = {
  heart: (x, y) => { const X = x * 1.2, Y = -y * 1.2 + .15, a = X * X + Y * Y - 1; return a * a * a - X * X * Y * Y * Y <= 0; },
  round: (x, y) => x * x + y * y <= .96,
  gem: (x, y) => inPoly([[-.58, -.8], [.58, -.8], [1, -.3], [0, 1], [-1, -.3]], x, y),
  star: (x, y) => inPoly(STAR, x, y),
  moon: (x, y) => x * x + y * y <= .96 && (x - .45) ** 2 + (y + .12) ** 2 > .5,
  flower: (x, y) => Math.hypot(x, y) <= .52 + .46 * Math.abs(Math.cos(2.5 * Math.atan2(y, x) + Math.PI * 1.25)),
  drop: (x, y) => x * x + (y - .32) ** 2 <= .44 || inPoly([[0, -1], [.6, .02], [-.6, .02]], x, y),
  cat: (x, y) => (x / .9) ** 2 + ((y - .22) / .76) ** 2 <= 1 || inPoly([[-.86, -1], [-.2, -.4], [-.88, .05]], x, y) || inPoly([[.86, -1], [.2, -.4], [.88, .05]], x, y),
  mushroom: (x, y) => (y <= 0 && (x / .98) ** 2 + (y / .9) ** 2 <= 1) || (Math.abs(x) <= .32 && y > 0 && y <= .95) || (y > .6 && (x / .46) ** 2 + ((y - .72) / .27) ** 2 <= 1),
  leaf: (x, y) => { const u = (x + y) / 1.414, v = (x - y) / 1.414; return Math.abs(v) <= .6 * (1 - (u / 1.05) ** 2) && Math.abs(u) < 1.05; }
};
function shapeMask(G, name, k = .93) {
  const f = SHAPES[name], m = new Uint8Array(G * G);
  for (let r = 0; r < G; r++) for (let c = 0; c < G; c++) m[r * G + c] = f(((c + .5) / G * 2 - 1) * k, ((r + .5) / G * 2 - 1) * k) ? 1 : 0;
  return m;
}

/* cover the whole board with winding arrows, then turn stuck ones around (or, as a last resort, lift one out) until the tangle can be fully undone.
   works on any board: adj(id) lists neighbours as {to, out, in}; rayOf(id, dir) lists the squares ahead; dirs(id) lists ways a lone arrow can point. opposite directions differ in their lowest bit. */
function tangle(nCells, ids, adj, rayOf, dirs, maxLen) {
  const owner = new Int32Array(nCells).fill(-1); let snakes = [];
  for (const st of shuffle(ids.slice())) {
    if (owner[st] >= 0) continue;
    const nodes = [{ id: st, in: -1, out: -1 }], L = Math.random() < .72 ? 4 + rnd(5) : 9 + rnd(Math.max(1, maxLen - 8)); owner[st] = snakes.length; let last = -1;
    for (let k = 1; k < L; k++) {
      const cur = nodes[nodes.length - 1], opts = shuffle(adj(cur.id).filter(x => owner[x.to] < 0));
      if (!opts.length) break;
      const ch = opts.find(x => x.out === last && Math.random() < .55) || opts[0];
      cur.out = ch.out; nodes.push({ id: ch.to, in: ch.in, out: -1 }); owner[ch.to] = snakes.length; last = ch.in;
    }
    snakes.push({ nodes });
  }
  /* join short arrows end to end with a neighbour, so few stubby ones are left */
  const rev = nodes => nodes.slice().reverse().map(n => ({ id: n.id, in: n.out < 0 ? -1 : n.out ^ 1, out: n.in < 0 ? -1 : n.in ^ 1 }));
  for (let round = 0; round < 3; round++) snakes.map((_, i) => i).sort((x, y) => snakes[x].nodes.length - snakes[y].nodes.length).forEach(si => {
    const S = snakes[si]; if (S.dead || S.nodes.length > 4) return;
    for (const A of S.nodes.length > 1 ? [S.nodes, rev(S.nodes)] : [S.nodes]) {
      const tail = A[A.length - 1];
      for (const x of shuffle(adj(tail.id))) {
        const ti = owner[x.to], T = snakes[ti]; if (!T || T === S || T.dead || T.nodes.length + A.length > maxLen + 2) continue;
        let B; if (T.nodes[0].id === x.to) B = T.nodes; else if (T.nodes[T.nodes.length - 1].id === x.to) B = rev(T.nodes); else continue;
        tail.out = x.out; B[0].in = x.in; T.nodes = A.concat(B); A.forEach(n => { owner[n.id] = ti; }); S.dead = true; return;
      }
    }
  });
  const relabel = () => { owner.fill(-1); snakes.forEach((S, i) => S.nodes.forEach(n => { owner[n.id] = i; })); };
  snakes = snakes.filter(S => !S.dead); relabel();
  const optsOf = (S, i) => {
    if (S.nodes.length === 1) return dirs(S.nodes[0].id).map(d => ({ rev: false, dir: d }));
    const f = S.nodes[0], l = S.nodes[S.nodes.length - 1];
    return [{ rev: false, dir: l.in, head: l.id }, { rev: true, dir: f.out ^ 1, head: f.id }].filter(o => !rayOf(o.head, o.dir).some(c => owner[c] === i));
  };
  /* give arrow i a direction; if it would run into itself either way, cut it in two and try again */
  const split = (i, at) => {
    const S = snakes[i], m = at || S.nodes.length >> 1, B = { nodes: S.nodes.splice(m) }, j = snakes.length;
    S.nodes[S.nodes.length - 1].out = -1; B.nodes[0].in = -1; snakes.push(B); B.nodes.forEach(n => { owner[n.id] = j; });
    return j;
  };
  const added = [];
  const settle = i => {
    const S = snakes[i]; S.opts = optsOf(S, i);
    if (!S.opts.length) { const j = split(i); added.push(j); settle(i); settle(j); return; }
    S.opt = pick(S.opts);
  };
  for (let i = 0, n0 = snakes.length; i < n0; i++) settle(i);
  const alive = snakes.map(() => 1); let left = snakes.length; added.length = 0;
  const clear = (S, o) => !rayOf(o.head !== undefined ? o.head : S.nodes[0].id, o.dir).some(c => owner[c] >= 0 && alive[owner[c]]);
  while (left) {
    let prog = true;
    while (prog) { prog = false; for (let i = 0; i < snakes.length; i++) if (alive[i] && clear(snakes[i], snakes[i].opt)) { alive[i] = 0; left--; prog = true; } }
    if (!left) break;
    const U = shuffle(snakes.map((_, i) => i).filter(i => alive[i])); let fixed = false;
    for (const i of U) { const S = snakes[i], o = S.opts.find(q => q !== S.opt && clear(S, q)); if (o) { S.opt = o; fixed = true; break; } }
    if (fixed) continue;
    /* a knot no turn can undo: cut the longest stuck arrow in two, which gives it new ends to leave by */
    U.sort((x, y) => snakes[y].nodes.length - snakes[x].nodes.length);
    /* look for a cut that frees one of the two pieces straight away, keeping both pieces as long as possible */
    const open = (id, d) => !rayOf(id, d).some(c => owner[c] >= 0 && alive[owner[c]]);
    let i = U[0], at = 0;
    find: for (const mp of [4, 3, 2, 1]) for (const k of U) {
      const nd = snakes[k].nodes, n = nd.length; if (n < 2 * mp) continue;
      for (const m of shuffle([...Array(n - 2 * mp + 1).keys()].map(x => x + mp))) {
        const a = nd[m - 1], b = nd[m];
        const okA = m === 1 ? dirs(a.id).some(d => open(a.id, d)) : open(a.id, a.in);
        const okB = n - m === 1 ? dirs(b.id).some(d => open(b.id, d)) : open(b.id, b.out ^ 1);
        if (okA || okB) { i = k; at = m; break find; }
      }
    }
    if (snakes[i].nodes.length > 1) {
      added.length = 0; const j = split(i, at); alive[j] = 1; left++; settle(i); settle(j);
      added.forEach(k => { alive[k] = 1; left++; });
      [i, j, ...added].forEach(k => { const S = snakes[k], o = S.opts.find(q => clear(S, q)); if (o) S.opt = o; });
    } else { snakes[i].dead = true; alive[i] = 0; left--; owner[snakes[i].nodes[0].id] = -1; }
  }
  return snakes.filter(S => !S.dead).map(S => {
    const nodes = S.opt.rev ? S.nodes.slice().reverse().map(n => ({ id: n.id, in: n.out < 0 ? -1 : n.out ^ 1, out: n.in < 0 ? -1 : n.in ^ 1 })) : S.nodes;
    return { nodes, dir: S.opt.dir };
  });
}

/* make a few and keep the one with the fewest stubby arrows */
function tangleBest(...a) {
  let best = null, score = 1e9;
  for (let t = 0, n = a[0] > 1400 ? 2 : 3; t < n; t++) { const r = tangle(...a), sc = r.filter(S => S.nodes.length < 4).length; if (sc < score) { best = r; score = sc; } }
  return best;
}

function flatGen(N, mask, maxLen) {
  const inb = (r, c) => r >= 0 && c >= 0 && r < N && c < N, ok = i => !mask || mask[i];
  const ids = []; for (let i = 0; i < N * N; i++) if (ok(i)) ids.push(i);
  const adj = i => { const r = i / N | 0, c = i % N, out = []; D4.forEach(([dr, dc], k) => { if (inb(r + dr, c + dc) && ok((r + dr) * N + c + dc)) out.push({ to: (r + dr) * N + c + dc, out: k, in: k }); }); return out; };
  const rayOf = (i, k) => { const out = []; let r = (i / N | 0) + D4[k][0], c = i % N + D4[k][1]; while (inb(r, c)) { out.push(r * N + c); r += D4[k][0]; c += D4[k][1]; } return out; };
  const res = tangleBest(N * N, ids, adj, rayOf, () => [0, 1, 2, 3], maxLen);
  const occ = new Int16Array(N * N).fill(-1);
  const snakes = res.map((S, si) => { S.nodes.forEach(n => { occ[n.id] = si; }); return { cells: S.nodes.map(n => [n.id / N | 0, n.id % N]), d: D4[S.dir] }; });
  return { snakes, occ };
}

GAMES.arrows = {
  title: 'way out', kicker: 'arrows · flat', sizes: ['medium', 'large'],
  blurb: 'a tangle of arrows that all want to leave. tap one to send it off, if nothing is in its way.',
  rule: 'tap an arrow and it slides off the page in the direction it points, as long as its path is clear. send them all home.',
  start(el, api) {
    const big = api.size() === 'large', N = big ? pick([40, 41, 42]) : pick([32, 33, 34]), S = 10, SW = big ? 1.25 : 1.45;
    const mask = Math.random() < .55 ? shapeMask(N, pick(Object.keys(SHAPES))) : null;
    const { snakes, occ } = flatGen(N, mask, 12);
    const svg = svgEl('svg', { class: 'arrows-svg', viewBox: `0 0 ${N * S} ${N * S}` }, el);
    const COL = ['#2b2622', '#1f6f5c', '#5a1e06', '#10233f', '#b4532a'];
    let left = snakes.length; api.status(left + ' to go');
    const inb = (r, c) => r >= 0 && c >= 0 && r < N && c < N;
    const blockerOf = s => {
      let [r, c] = s.cells[s.cells.length - 1]; r += s.d[0]; c += s.d[1];
      while (inb(r, c)) { if (occ[r * N + c] >= 0) return occ[r * N + c]; r += s.d[0]; c += s.d[1]; }
      return -1;
    };
    snakes.forEach((s, k) => {
      const dx = s.d[1], dy = s.d[0], pts = s.cells.map(([r, c]) => [c * S + 5, r * S + 5]), head = pts[pts.length - 1];
      if (pts.length === 1) pts.unshift([head[0] - dx * 3, head[1] - dy * 3]);
      let bodyLen = 0; for (let i = 1; i < pts.length; i++) bodyLen += Math.abs(pts[i][0] - pts[i - 1][0]) + Math.abs(pts[i][1] - pts[i - 1][1]);
      let steps = 0, [r, c] = s.cells[s.cells.length - 1]; while (inb(r + s.d[0], c + s.d[1])) { r += s.d[0]; c += s.d[1]; steps++; }
      const ext = (steps + 1) * S + bodyLen + 6, col = COL[k % COL.length];
      const body = 'M' + pts.map(p => p.join(' ')).join('L');
      const g = svgEl('g', { class: 'snake' }, svg); s.g = g;
      const vis = svgEl('path', { class: 'vis', d: `${body}L${head[0] + dx * ext} ${head[1] + dy * ext}`, stroke: col, 'stroke-width': SW, 'stroke-dasharray': `${bodyLen} ${ext + bodyLen + 40}` }, g);
      const P = (f, p) => `${head[0] + dx * f - dy * p},${head[1] + dy * f + dx * p}`;
      const hd = svgEl('polygon', { class: 'head', points: `${P(3.8, 0)} ${P(.4, big ? 2.05 : 2.2)} ${P(.4, big ? -2.05 : -2.2)}`, fill: col, stroke: col, 'stroke-width': big ? .4 : .5, 'stroke-linejoin': 'round' }, g);
      svgEl('path', { class: 'hit', d: `${body}L${head[0] + dx * 3} ${head[1] + dy * 3}`, 'stroke-width': 9 }, g);
      g.addEventListener('click', () => {
        if (s.gone) return;
        const b = blockerOf(s);
        if (b < 0) {
          s.gone = true; s.cells.forEach(([a, bb]) => occ[a * N + bb] = -1); g.classList.add('gone'); g.classList.remove('glow');
          const o = { duration: 140 + ext * 2.4, easing: 'cubic-bezier(.4,0,.9,.7)', fill: 'forwards' };
          vis.animate({ strokeDashoffset: [0, -ext] }, o);
          hd.animate({ transform: ['translate(0px,0px)', `translate(${dx * ext}px,${dy * ext}px)`] }, o).onfinish = () => g.remove();
          left--; api.status(left ? left + ' to go' : ''); if (!left) api.win();
        } else {
          g.animate({ transform: ['translate(0px,0px)', `translate(${dx * 1.6}px,${dy * 1.6}px)`, 'translate(0px,0px)'] }, { duration: 200 });
          const bg = snakes[b].g; bg.classList.add('blush'); setTimeout(() => bg.classList.remove('blush'), 650);
          api.oops(pick(["something's in the way", "not yet, that one's stuck", 'blocked for now', 'someone has to leave first']));
        }
      });
    });
    this._hint = () => {
      const free = snakes.filter(s => !s.gone && blockerOf(s) < 0); if (!free.length) return;
      const s = pick(free); s.g.classList.add('glow'); svg.appendChild(s.g); setTimeout(() => s.g.classList.remove('glow'), 4200);
      api.toast('the glowing one is free to go');
    };
  },
  hint() { this._hint && this._hint(); }
};
