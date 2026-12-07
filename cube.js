/* unpack — a cube of arrow blocks. spin it, tap a block, it flies off if its path is clear */
const DIR6 = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
const CUBE_COL = ['#dcefe9', '#f3c9bf', '#c9dde8', '#f5e3a6', '#ddd2ee', '#cfe0b4'];

function cubeGen(N) {
  const occ = new Array(N * N * N).fill(null), blocks = [];
  const inb = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < N && y < N && z < N;
  const cells = [];
  for (let x = 0; x < N; x++) for (let y = 0; y < N; y++) for (let z = 0; z < N; z++)
    cells.push({ x, y, z, k: Math.min(x, y, z, N - 1 - x, N - 1 - y, N - 1 - z) * 10 + Math.random() });
  cells.sort((a, b) => b.k - a.k); // inside first: placed first, leaves last
  for (const c of cells) {
    const opts = [], deep = [];
    DIR6.forEach((d, di) => {
      let x = c.x + d[0], y = c.y + d[1], z = c.z + d[2], len = 0, ok = true;
      while (inb(x, y, z)) { if (occ[(x * N + y) * N + z]) { ok = false; break; } x += d[0]; y += d[1]; z += d[2]; len++; }
      if (ok) { opts.push(di); if (len) deep.push(di); }
    });
    const di = deep.length && Math.random() < .75 ? pick(deep) : pick(opts);
    const b = { x: c.x, y: c.y, z: c.z, di, d: DIR6[di] };
    occ[(c.x * N + c.y) * N + c.z] = b; blocks.push(b);
  }
  return { blocks, occ };
}

GAMES.cube = {
  title: 'unpack', kicker: 'arrows · cube',
  blurb: 'a little cube of arrow blocks. spin it around and send each one flying.',
  rule: 'drag to spin the cube. tap a block and it flies off the way its arrow points, if nothing is in front of it. a dot means it comes straight toward you.',
  start(el, api) {
    const N = pick([3, 4, 4]), { blocks, occ } = cubeGen(N);
    const W = el.clientWidth || 600, s = W * .5 / N, h = (N - 1) / 2, fs = s * .93;
    const root = document.createElement('div'); root.className = 'cube-root'; el.appendChild(root);
    let R = new DOMMatrix().rotateAxisAngle(1, 0, 0, -24).rotateAxisAngle(0, 1, 0, -34);
    const apply = () => { root.style.transform = R.toString(); }; apply();
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    const inb = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < N && y < N && z < N;
    let left = blocks.length;
    for (const b of blocks) {
      const cb = document.createElement('div'); cb.className = 'cb'; cb.__b = b; b.el = cb;
      b.p = [(b.x - h) * s, (b.y - h) * s, (b.z - h) * s];
      cb.style.transform = `translate3d(${b.p[0]}px,${b.p[1]}px,${b.p[2]}px)`;
      for (const n of DIR6) {
        const u = n[0] ? [0, 0, 1] : [1, 0, 0], v = cross(n, u), f = document.createElement('div'); f.className = 'f';
        f.style.cssText = `width:${fs}px;height:${fs}px;left:${-fs / 2}px;top:${-fs / 2}px;background:${CUBE_COL[b.di]};` +
          `transform:matrix3d(${u},0,${v},0,${n},0,${n.map(q => q * s / 2)},1)`;
        const dn = dot(b.d, n), i = document.createElement('i');
        if (dn > 0) i.className = 'tip'; else if (dn < 0) i.className = 'tail';
        else { i.className = 'ar'; i.style.transform = `rotate(${Math.atan2(dot(b.d, v), dot(b.d, u)) * 180 / Math.PI}deg)`; }
        f.appendChild(i); cb.appendChild(f);
      }
      root.appendChild(cb);
    }
    const blockerOf = b => {
      let x = b.x + b.d[0], y = b.y + b.d[1], z = b.z + b.d[2];
      while (inb(x, y, z)) { const o = occ[(x * N + y) * N + z]; if (o) return o; x += b.d[0]; y += b.d[1]; z += b.d[2]; }
      return null;
    };
    const tr = (b, k) => `translate3d(${b.p[0] + b.d[0] * k}px,${b.p[1] + b.d[1] * k}px,${b.p[2] + b.d[2] * k}px)`;
    const tap = b => {
      if (b.gone) return;
      const o = blockerOf(b);
      if (!o) {
        b.gone = true; occ[(b.x * N + b.y) * N + b.z] = null; b.el.classList.remove('glow'); b.el.style.pointerEvents = 'none';
        b.el.animate({ transform: [tr(b, 0), tr(b, s * (N + 1.5))], opacity: [1, 1, 0] }, { duration: 480, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' }).onfinish = () => b.el.remove();
        if (!--left) api.win();
      } else {
        b.el.animate({ transform: [tr(b, 0), tr(b, s * .16), tr(b, 0)] }, { duration: 260 });
        o.el.classList.add('blush'); setTimeout(() => o.el.classList.remove('blush'), 650);
        api.oops(pick(["something's in front of it", 'not yet, try another', "it's boxed in for now", 'someone has to leave first']));
      }
    };
    let down = null;
    el.addEventListener('pointerdown', e => {
      const t = e.target.closest ? e.target.closest('.cb') : null;
      down = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, b: t && t.__b };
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
    el.addEventListener('pointerup', () => { if (down && !down.moved && down.b) tap(down.b); down = null; });
    el.addEventListener('pointercancel', () => { down = null; });
    this._hint = () => {
      const free = blocks.filter(b => !b.gone && !blockerOf(b)); if (!free.length) return;
      const b = pick(free); b.el.classList.add('glow'); setTimeout(() => b.el.classList.remove('glow'), 4600);
      api.toast('the glowing one can go. spin to find it');
    };
  },
  hint() { this._hint && this._hint(); }
};
