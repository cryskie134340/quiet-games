/* way out — flat arrow puzzle. tap an arrow to send it off the board if its path is clear */
function flatGen(N) {
  const occ = new Int16Array(N * N).fill(-1), snakes = [];
  const inb = (r, c) => r >= 0 && c >= 0 && r < N && c < N;
  for (let t = 0; t < 4000; t++) {
    const L = t < 2600 ? 2 + rnd(4) : 1 + rnd(2);
    let r = rnd(N), c = rnd(N); if (occ[r * N + c] >= 0) continue;
    const cells = [[r, c]], mine = new Set([r * N + c]); let d = pick(D4);
    for (let k = 1; k < L; k++) {
      const opts = shuffle(D4.slice()).filter(([dr, dc]) => inb(r + dr, c + dc) && occ[(r + dr) * N + c + dc] < 0 && !mine.has((r + dr) * N + c + dc));
      if (!opts.length) break;
      d = opts.find(o => o === d && Math.random() < .5) || opts[0];
      r += d[0]; c += d[1]; cells.push([r, c]); mine.add(r * N + c);
    }
    let rr = r + d[0], cc = c + d[1], ok = true;
    while (inb(rr, cc)) { if (occ[rr * N + cc] >= 0 || mine.has(rr * N + cc)) { ok = false; break; } rr += d[0]; cc += d[1]; }
    if (!ok) continue;
    cells.forEach(([a, b]) => occ[a * N + b] = snakes.length); snakes.push({ cells, d });
  }
  return { snakes, occ };
}

GAMES.arrows = {
  title: 'way out', kicker: 'arrows · flat',
  blurb: 'every arrow wants to leave. tap one to send it off, if nothing is in its way.',
  rule: 'tap an arrow and it slides off the page in the direction it points, as long as its path is clear. send them all home.',
  start(el, api) {
    const N = pick([7, 8, 8]), { snakes, occ } = flatGen(N), S = 10;
    const svg = svgEl('svg', { class: 'arrows-svg', viewBox: `0 0 ${N * S} ${N * S}` }, el);
    for (let r = 0; r <= N; r++) for (let c = 0; c <= N; c++) svgEl('circle', { cx: c * S, cy: r * S, r: .32, fill: '#cbbfb1' }, svg);
    const COL = ['#2b2622', '#1f6f5c', '#5a1e06', '#10233f', '#b4532a'];
    let left = snakes.length;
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
      const vis = svgEl('path', { class: 'vis', d: `${body}L${head[0] + dx * ext} ${head[1] + dy * ext}`, stroke: col, 'stroke-width': 2.3, 'stroke-dasharray': `${bodyLen} ${ext + bodyLen + 40}` }, g);
      const P = (f, p) => `${head[0] + dx * f - dy * p},${head[1] + dy * f + dx * p}`;
      const hd = svgEl('polygon', { class: 'head', points: `${P(3.9, 0)} ${P(.2, 2.7)} ${P(.2, -2.7)}`, fill: col, stroke: col, 'stroke-width': .8, 'stroke-linejoin': 'round' }, g);
      svgEl('path', { class: 'hit', d: `${body}L${head[0] + dx * 3} ${head[1] + dy * 3}`, 'stroke-width': 8.6 }, g);
      g.addEventListener('click', () => {
        if (s.gone) return;
        const b = blockerOf(s);
        if (b < 0) {
          s.gone = true; s.cells.forEach(([a, bb]) => occ[a * N + bb] = -1); g.classList.add('gone'); g.classList.remove('glow');
          const o = { duration: 260 + ext * 7, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' };
          vis.animate({ strokeDashoffset: [0, -ext] }, o);
          hd.animate({ transform: ['translate(0px,0px)', `translate(${dx * ext}px,${dy * ext}px)`] }, o).onfinish = () => g.remove();
          if (!--left) api.win();
        } else {
          g.animate({ transform: ['translate(0px,0px)', `translate(${dx * 1.6}px,${dy * 1.6}px)`, 'translate(0px,0px)'] }, { duration: 260 });
          const bg = snakes[b].g; bg.classList.add('blush'); setTimeout(() => bg.classList.remove('blush'), 650);
          api.oops(pick(["something's in the way", "not yet, that one's stuck", 'blocked for now', 'someone has to leave first']));
        }
      });
    });
    this._hint = () => {
      const free = snakes.filter(s => !s.gone && blockerOf(s) < 0); if (!free.length) return;
      const s = pick(free); s.g.classList.add('glow'); setTimeout(() => s.g.classList.remove('glow'), 4200);
      api.toast('the glowing one is free to go');
    };
  },
  hint() { this._hint && this._hint(); }
};
