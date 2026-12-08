/* unpack — arrows wind across the faces of a cube. spin it, tap one, and it slides off the edge if its run is clear */
const AX = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const V3 = {
  add: (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  neg: a => [-a[0] || 0, -a[1] || 0, -a[2] || 0],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
};
const axIdx = t => AX.findIndex(a => a[0] === t[0] && a[1] === t[1] && a[2] === t[2]);
const cubeKey = (f, p) => f + ':' + p[0] + ',' + p[1] + ',' + p[2];
const faceU = f => AX[f][0] ? [0, 0, 1] : [1, 0, 0];
const faceV = f => V3.cross(AX[f], faceU(f));

/* a cell is a face plus a point on it. stepping past a face edge folds onto the neighbouring face */
function cubeStep(N, f, p, t) {
  const q = V3.add(p, t);
  if (Math.abs(V3.dot(q, t)) < N / 2) return { f, p: q, t };
  return { f: axIdx(t), p: V3.add(V3.add(p, t, .5), AX[f], -.5), t: V3.neg(AX[f]) };
}
function cubeGen(N, maxLen) {
  const H = N / 2, cells = [], idx = new Map();
  const tang = f => AX.filter(a => V3.dot(a, AX[f]) === 0);
  for (let f = 0; f < 6; f++) for (let a = -H + .5; a < H; a++) for (let b = -H + .5; b < H; b++) {
    const p = V3.add(V3.add([AX[f][0] * H, AX[f][1] * H, AX[f][2] * H], faceU(f), a), faceV(f), b);
    idx.set(cubeKey(f, p), cells.length); cells.push({ f, p });
  }
  const adjC = cells.map(c => tang(c.f).map(tt => { const o = cubeStep(N, c.f, c.p, tt); return { to: idx.get(cubeKey(o.f, o.p)), out: axIdx(tt), in: axIdx(o.t) }; }));
  const rayOf = (i, k) => { const c = cells[i], t = AX[k], out = []; let q = V3.add(c.p, t); while (Math.abs(V3.dot(q, t)) < H) { out.push(idx.get(cubeKey(c.f, q))); q = V3.add(q, t); } return out; };
  const res = tangleBest(cells.length, cells.map((_, i) => i), i => adjC[i], rayOf, i => tang(cells[i].f).map(axIdx), maxLen);
  const occ = new Map();
  const snakes = res.map((S, si) => ({
    nodes: S.nodes.map(n => { const c = cells[n.id]; occ.set(cubeKey(c.f, c.p), si); return { f: c.f, p: c.p, in: n.in < 0 ? null : AX[n.in], out: n.out < 0 ? null : AX[n.out] }; }),
    dir: AX[S.dir]
  }));
  return { snakes, occ };
}

GAMES.cube = {
  title: 'unpack', kicker: 'arrows · cube', sizes: ['medium', 'large'],
  blurb: 'arrows wrapped all around a cube. spin it and slide each one off the edge.',
  rule: 'drag to spin the cube. tap an arrow and it slides straight off the edge of its face, if nothing on that face is in its way.',
  start(el, api) {
    const big = api.size() === 'large', N = big ? pick([13, 14]) : pick([10, 11]), H = N / 2;
    const { snakes, occ } = cubeGen(N, big ? 14 : 12);
    const W = el.clientWidth || 600, S = W * .56, cell = 10;
    const root = document.createElement('div'); root.className = 'cube-root' + (big ? ' fine' : ''); el.appendChild(root);
    let R = new DOMMatrix().rotateAxisAngle(1, 0, 0, -26).rotateAxisAngle(0, 1, 0, -36);
    const apply = () => { root.style.transform = R.toString(); }; apply();
    const SHADE = ['#fbf7f1', '#f1e9de', '#f7f1e8', '#ece3d6', '#fffdf9', '#f4ecdf'];
    const svgs = AX.map((n, f) => {
      const u = faceU(f), v = faceV(f), d = document.createElement('div'); d.className = 'cface';
      d.style.cssText = `width:${S}px;height:${S}px;left:${-S / 2}px;top:${-S / 2}px;background-color:${SHADE[f]};background-size:${S / N}px ${S / N}px;` +
        `transform:matrix3d(${u},0,${v},0,${n},0,${n.map(q => q * S / 2)},1)`;
      root.appendChild(d);
      return svgEl('svg', { viewBox: `0 0 ${N * cell} ${N * cell}` }, d);
    });
    const to2d = (f, p) => [(V3.dot(p, faceU(f)) + H) * cell, (V3.dot(p, faceV(f)) + H) * cell];
    const d2 = (f, t) => [V3.dot(t, faceU(f)), V3.dot(t, faceV(f))];
    const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
    let left = snakes.length; api.status(left + ' to go');

    snakes.forEach((s, idx) => {
      const k = s.nodes.length, single = k === 1, pieces = []; let cur = null;
      s.nodes.forEach((nd, i) => {
        const c = to2d(nd.f, nd.p);
        if (!cur || cur.f !== nd.f) { cur = { f: nd.f, pts: [], a: null, b: 0 }; pieces.push(cur); }
        const add = (pt, pos) => { if (cur.a === null) cur.a = pos; cur.pts.push(pt); cur.b = pos; };
        if (nd.in) { const d = d2(nd.f, nd.in); add([c[0] - d[0] * 5, c[1] - d[1] * 5], i * 10 - 5); }
        else if (single) { const d = d2(nd.f, s.dir); add([c[0] - d[0] * 3, c[1] - d[1] * 3], -3); }
        add(c, i * 10);
        if (nd.out) { const d = d2(nd.f, nd.out); add([c[0] + d[0] * 5, c[1] + d[1] * 5], i * 10 + 5); }
      });
      const hn = s.nodes[k - 1], hc = to2d(hn.f, hn.p), hd = d2(hn.f, s.dir);
      s.tail = single ? -3 : 0; s.head = (k - 1) * 10; const Lb = s.head - s.tail;
      let steps = 0, q = V3.add(hn.p, s.dir); while (Math.abs(V3.dot(q, s.dir)) < H) { steps++; q = V3.add(q, s.dir); }
      s.E = (steps + .5) * 10 + Lb + 14;
      s.els = []; const path = pts => 'M' + pts.map(p => p[0].toFixed(2) + ' ' + p[1].toFixed(2)).join('L');
      pieces.forEach((pc, pi) => {
        const last = pi === pieces.length - 1, hitPts = pc.pts.slice();
        if (last) { hitPts.push([hc[0] + hd[0] * 3, hc[1] + hd[1] * 3]); pc.pts.push([hc[0] + hd[0] * s.E, hc[1] + hd[1] * s.E]); pc.b = s.head + s.E; }
        pc.el = svgEl('path', { class: 'cvis', d: path(pc.pts) }, svgs[pc.f]);
        const hit = svgEl('path', { class: 'chit', d: path(hitPts), 'data-k': idx }, svgs[pc.f]);
        s.els.push(pc.el, hit);
      });
      const P = (fw, pp) => `${hc[0] + hd[0] * fw - hd[1] * pp},${hc[1] + hd[1] * fw + hd[0] * pp}`;
      s.arrow = svgEl('polygon', { class: 'chead', points: `${P(3.9, 0)} ${P(.3, 2.6)} ${P(.3, -2.6)}`, 'data-k': idx }, svgs[hn.f]);
      s.els.push(s.arrow);
      s.draw = sl => {
        for (const pc of pieces) {
          const lo = clamp(s.tail + sl, pc.a, pc.b) - pc.a, hi = clamp(s.head + sl, pc.a, pc.b) - pc.a;
          if (hi - lo < .01) pc.el.style.display = 'none';
          else { pc.el.style.display = ''; pc.el.setAttribute('stroke-dasharray', `${hi - lo} 99999`); pc.el.setAttribute('stroke-dashoffset', -lo); }
        }
        s.arrow.setAttribute('transform', `translate(${hd[0] * sl} ${hd[1] * sl})`);
      };
      s.draw(0);
    });

    const blockerOf = s => {
      const hn = s.nodes[s.nodes.length - 1]; let q = V3.add(hn.p, s.dir);
      while (Math.abs(V3.dot(q, s.dir)) < H) { const o = occ.get(cubeKey(hn.f, q)); if (o !== undefined) return snakes[o]; q = V3.add(q, s.dir); }
      return null;
    };
    const run = (s, dur, fn, done) => {
      const t0 = performance.now();
      const tick = now => { const t = Math.min(1, (now - t0) / dur); s.draw(fn(t)); if (t < 1) requestAnimationFrame(tick); else if (done) done(); };
      requestAnimationFrame(tick);
    };
    const mark = (s, cls, on) => s.els.forEach(e => e.classList.toggle(cls, on));
    const tap = s => {
      if (s.gone || s.busy) return;
      const o = blockerOf(s);
      if (!o) {
        s.gone = true; s.nodes.forEach(n => occ.delete(cubeKey(n.f, n.p))); mark(s, 'glow', false);
        s.els.forEach(e => { e.style.pointerEvents = 'none'; });
        run(s, 150 + s.E * 2.4, t => s.E * t * t, () => s.els.forEach(e => e.remove()));
        left--; api.status(left ? left + ' to go' : ''); if (!left) api.win();
      } else {
        s.busy = true; run(s, 200, t => 2.4 * Math.sin(t * Math.PI), () => { s.busy = false; s.draw(0); });
        mark(o, 'blush', true); setTimeout(() => mark(o, 'blush', false), 650);
        api.oops(pick(["something's in the way", 'not yet, try another', "that one's stuck for now", 'someone has to leave first']));
      }
    };
    let down = null;
    el.addEventListener('pointerdown', e => {
      const k = e.target.getAttribute && e.target.getAttribute('data-k');
      down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, s: k != null ? snakes[+k] : null };
      try { el.setPointerCapture(e.pointerId); } catch {}
      e.preventDefault();
    });
    el.addEventListener('pointermove', e => {
      if (!down) return;
      if (!down.moved && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8) return;
      down.moved = true;
      const dx = e.clientX - down.lx, dy = e.clientY - down.ly; down.lx = e.clientX; down.ly = e.clientY;
      R = new DOMMatrix().rotateAxisAngle(0, 1, 0, dx * .45).rotateAxisAngle(1, 0, 0, -dy * .45).multiply(R); apply();
    });
    el.addEventListener('pointerup', () => { if (down && !down.moved && down.s) tap(down.s); down = null; });
    el.addEventListener('pointercancel', () => { down = null; });
    this._hint = () => {
      const free = snakes.filter(s => !s.gone && !blockerOf(s)); if (!free.length) return;
      const s = pick(free); mark(s, 'glow', true); setTimeout(() => mark(s, 'glow', false), 5000);
      api.toast('the green one can go. spin to find it');
    };
  },
  hint() { this._hint && this._hint(); }
};
