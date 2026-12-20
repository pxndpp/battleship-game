// Plain DOM boards with the same interface as world.js, for devices without WebGL.
const size = (n) => ({ Carrier: 5, Battleship: 4, Cruiser: 3, Submarine: 3, Destroyer: 2 })[n];
const cellsOf = (s) => Array.from({ length: size(s.name) }, (_, i) => s.dir === 'h' ? [s.x + i, s.y] : [s.x, s.y + i]);
const CLASSES = ['ship', 'sunk', 'hit', 'miss', 'last'];

class Tray {
  constructor(...els) {
    this.els = els;
    for (const el of els) for (let i = 0; i < 100; i++) { const c = document.createElement('div'); c.className = 'cell'; el.append(c); }
  }
  each(cells, ...cls) { for (const [x, y] of cells) if (x >= 0 && y >= 0 && x < 10 && y < 10) for (const el of this.els) el.children[y * 10 + x].classList.add(...cls); }
  clear(...cls) { for (const el of this.els) for (const c of el.children) c.classList.remove(...cls); }
  set({ shots = [], ships = [], last = null }) {
    this.clear(...CLASSES);
    for (const s of ships) this.each(cellsOf(s), 'ship', ...(s.sunk ? ['sunk'] : []));
    this.each(shots.filter((s) => s[2]), 'hit'); this.each(shots.filter((s) => !s[2]), 'miss');
    if (last) this.each([last], 'last');
  }
  pads(cells, ok) { this.clear('ok', 'bad'); this.each(cells, ok ? 'ok' : 'bad'); }
  set aim(c) { this.clear('aim'); if (c) this.each([c], 'aim'); }
}

export function createFlat() {
  const $ = (s) => document.querySelector(s), noop = () => {};
  document.body.classList.add('flat');
  const trays = { enemy: new Tray($('#tboard')), own: new Tray($('#pboard'), $('#oboard')) };
  let timers = [];
  return {
    trays, layout: noop, wake: noop, resize: noop, hold: noop, cast: noop, confetti: noop, setReduced: noop, looseWorld: () => null, handWorld: () => null,
    pick(cx, cy, k) {
      const r = (k === 'enemy' ? $('#tboard') : $('#pboard')).getBoundingClientRect();
      const x = Math.floor((cx - r.left - 7) / (r.width - 14) * 10), y = Math.floor((cy - r.top - 7) / (r.height - 14) * 10);
      return x >= 0 && y >= 0 && x < 10 && y < 10 ? [x, y] : null;
    },
    shot({ side, sunk, mid, after, onImpact, onSunk, onDone }) {
      trays[side].set(mid); onImpact?.();
      if (sunk) timers.push(setTimeout(() => { trays[side].set(after); onSunk?.(); }, 350));
      timers.push(setTimeout(() => { trays[side].set(after); onDone?.(); }, sunk ? 1600 : 700));
    },
    stop() { timers.forEach(clearTimeout); timers = []; },
  };
}
