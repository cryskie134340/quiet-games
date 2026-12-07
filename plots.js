/* garden plots — one stamp per row, column and bed; none touching */
const STAMPS = {
  sprout: '<path d="M20 34V18M12 34h16"/><path d="M20 21c-2-7-8-9-13-8 0 6 5 10 13 8z" fill="#8fbf8a"/><path d="M20 17c1-7 7-10 13-9 0 6-5 10-13 9z" fill="#b5d99c"/>',
  cat: '<path d="M9 30c-3-6-2-13 0-19l6 5c3-1 7-1 10 0l6-5c2 6 3 13 0 19-4 5-18 5-22 0z" fill="#f3d9b8"/><path d="M15 21v2.500M25 21v2.500M18.500 26.500l1.500 1.500 1.500-1.500M5 24l5 1M35 24l-5 1"/>',
  mushroom: '<path d="M16 21v9c0 3.500 8 3.500 8 0v-9" fill="#fff8ee"/><path d="M5 21c0-9 7-15 15-15s15 6 15 15z" fill="#e8a79b"/><circle cx="14" cy="14" r="2" fill="#fff8ee"/><circle cx="24" cy="12" r="2.500" fill="#fff8ee"/><circle cx="27" cy="18" r="1.500" fill="#fff8ee"/>'
};
function stampSVG(k) { return `<svg viewBox="0 0 40 40" fill="none" stroke="#2b2622" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${STAMPS[k] || STAMPS.sprout}</svg>`; }

const BEDS = ['#dcefe9', '#f3c9bf', '#c9dde8', '#f5e3a6', '#ddd2ee', '#cfe0b4', '#f6d5ad', '#ead9c8', '#f4c9d8', '#bfd9d2', '#e9c7a4'];

function plotsRandSol(N) {
  const c = [], used = new Set();
  const go = r => {
    if (r === N) return true;
    for (const x of shuffle([...Array(N).keys()])) {
      if (used.has(x) || (r && Math.abs(c[r - 1] - x) < 2)) continue;
      c[r] = x; used.add(x); if (go(r + 1)) return true; used.delete(x);
    }
    return false;
  };
  return go(0) ? c : null;
}
function plotsGrow(N, sol) {
  const reg = new Int8Array(N * N).fill(-1); sol.forEach((c, r) => reg[r * N + c] = r);
  let left = N * N - N;
  while (left) {
    const i = rnd(N * N); if (reg[i] < 0) continue;
    const [dr, dc] = pick(D4), rr = (i / N | 0) + dr, cc = i % N + dc;
    if (rr < 0 || cc < 0 || rr >= N || cc >= N || reg[rr * N + cc] >= 0) continue;
    reg[rr * N + cc] = reg[i]; left--;
  }
  return reg;
}
function plotsSolve(N, reg, cap) {
  const colU = new Uint8Array(N), regU = new Uint8Array(N), cur = new Int8Array(N), out = [];
  const go = r => {
    if (r === N) { out.push(Array.from(cur)); return; }
    for (let c = 0; c < N && out.length < cap; c++) {
      const g = reg[r * N + c];
      if (colU[c] || regU[g] || (r && Math.abs(cur[r - 1] - c) < 2)) continue;
      colU[c] = regU[g] = 1; cur[r] = c; go(r + 1); colU[c] = regU[g] = 0;
    }
  };
  go(0); return out;
}
function plotsConnected(N, reg, g, sol) {
  let total = 0; for (let i = 0; i < N * N; i++) if (reg[i] === g) total++;
  const seen = new Uint8Array(N * N), q = [g * N + sol[g]]; seen[q[0]] = 1; let n = 0;
  while (q.length) {
    const i = q.pop(); n++;
    for (const [dr, dc] of D4) { const r = (i / N | 0) + dr, c = i % N + dc; if (r < 0 || c < 0 || r >= N || c >= N) continue; const j = r * N + c; if (!seen[j] && reg[j] === g) { seen[j] = 1; q.push(j); } }
  }
  return n === total;
}
/* start from a random layout, then nudge bed borders until exactly one solution is left */
function plotsGen(N) {
  for (let t = 0; t < 300; t++) {
    const sol = plotsRandSol(N); if (!sol) continue;
    const reg = plotsGrow(N, sol);
    for (let step = 0; step < 500; step++) {
      const S = plotsSolve(N, reg, 2);
      if (S.length === 1) return { N, sol, reg };
      const A = S.find(x => x.some((c, r) => c !== sol[r])); if (!A) break;
      let moved = false;
      for (const r of shuffle([...Array(N).keys()].filter(r => A[r] !== sol[r]))) {
        const i = r * N + A[r], g = reg[i];
        const ngs = shuffle(D4.map(([dr, dc]) => { const rr = r + dr, cc = A[r] + dc; return rr < 0 || cc < 0 || rr >= N || cc >= N ? -1 : reg[rr * N + cc]; }).filter(x => x >= 0 && x !== g));
        if (!ngs.length) continue;
        reg[i] = ngs[0]; if (plotsConnected(N, reg, g, sol)) { moved = true; break; } reg[i] = g;
      }
      if (!moved) break;
    }
  }
  return null;
}

GAMES.plots = {
  title: 'garden plots', kicker: 'logic', sizes: ['medium', 'large'],
  blurb: 'plant one in every row, column and coloured bed. give them room to grow.',
  rule: 'tap once to pencil a dot, twice to plant. one in every row, column and coloured bed, and no two touching, not even on the diagonal.',
  start(el, api) {
    const N = api.size() === 'large' ? pick([9, 10, 10]) : pick([7, 7, 8]);
    const P = plotsGen(N) || plotsGen(7);
    const n = P.N, st = new Int8Array(n * n), stamp = store.get('stamp', 'sprout');
    const cols = shuffle(BEDS.slice());
    const grid = document.createElement('div'); grid.className = 'plots-grid';
    grid.style.gridTemplateColumns = `repeat(${n},1fr)`; grid.style.gridTemplateRows = `repeat(${n},1fr)`;
    const cells = [];
    for (let i = 0; i < n * n; i++) {
      const r = i / n | 0, c = i % n, d = document.createElement('div'); d.className = 'cell'; d.dataset.i = i;
      d.style.background = cols[P.reg[i] % cols.length];
      const w = (rr, cc) => (rr < 0 || cc < 0 || rr >= n || cc >= n) ? '0' : P.reg[rr * n + cc] !== P.reg[i] ? '1.5px' : '.5px';
      d.style.borderWidth = `${w(r - 1, c)} ${w(r, c + 1)} ${w(r + 1, c)} ${w(r, c - 1)}`;
      d.style.borderColor = 'rgba(43,38,34,.85)';
      cells.push(d); grid.appendChild(d);
    }
    el.appendChild(grid);
    let done = false;
    const draw = i => { cells[i].innerHTML = st[i] === 1 ? '<span class="dot"></span>' : st[i] === 2 ? stampSVG(stamp) : ''; };
    const clashWhy = (a, b) => {
      const ar = a / n | 0, ac = a % n, br = b / n | 0, bc = b % n;
      if (ar === br) return 'two in the same row';
      if (ac === bc) return 'two in the same column';
      if (Math.abs(ar - br) < 2 && Math.abs(ac - bc) < 2) return 'those two are a bit too cosy';
      if (P.reg[a] === P.reg[b]) return 'that bed already has one';
      return null;
    };
    const check = justPlaced => {
      const S = []; for (let i = 0; i < n * n; i++) if (st[i] === 2) S.push(i);
      const bad = new Set(); let why = null;
      for (let a = 0; a < S.length; a++) for (let b = a + 1; b < S.length; b++) {
        const w = clashWhy(S[a], S[b]); if (w) { bad.add(S[a]); bad.add(S[b]); if (S[a] === justPlaced || S[b] === justPlaced) why = why || w; }
      }
      cells.forEach((c, i) => c.classList.toggle('clash', bad.has(i)));
      if (why) api.oops(why);
      if (!done && S.length === n && !bad.size) { done = true; api.win(); }
    };
    this._hint = () => {
      if (done) return;
      for (let i = 0; i < n * n; i++) if (st[i] === 2 && P.sol[i / n | 0] !== i % n) {
        const c = cells[i]; c.classList.remove('nudge'); void c.offsetWidth; c.classList.add('nudge');
        setTimeout(() => c.classList.remove('nudge'), 1700);
        return api.toast("this one isn't quite home yet");
      }
      const rows = shuffle([...Array(n).keys()]).filter(r => st[r * n + P.sol[r]] !== 2);
      if (!rows.length) return;
      const i = rows[0] * n + P.sol[rows[0]]; st[i] = 2; draw(i);
      cells[i].classList.add('gift'); setTimeout(() => cells[i].classList.remove('gift'), 3800);
      api.toast('one planted for you'); check(-1);
    };
    let drag = false;
    const cellAt = e => { const t = document.elementFromPoint(e.clientX, e.clientY); return t && t.closest ? t.closest('.cell') : null; };
    el.addEventListener('pointerdown', e => {
      const c = cellAt(e); if (!c || done) return; e.preventDefault();
      const i = +c.dataset.i; st[i] = (st[i] + 1) % 3; draw(i); drag = st[i] === 1; check(st[i] === 2 ? i : -1);
    });
    el.addEventListener('pointermove', e => {
      if (!drag || !e.buttons && e.pointerType === 'mouse') return;
      const c = cellAt(e); if (!c) return; const i = +c.dataset.i; if (st[i] === 0) { st[i] = 1; draw(i); }
    });
    const stop = () => { drag = false; };
    el.addEventListener('pointerup', stop); el.addEventListener('pointercancel', stop);
  },
  hint() { this._hint && this._hint(); }
};
