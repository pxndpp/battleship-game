// Procedural toy parts: textures, ships, tiles, markers. No files loaded.
import * as T from 'three';
import { mergeGeometries, toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

export const rng = (a) => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
const tex = (c, srgb = true) => { const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };

// ---------- textures ----------
export function woodTex({ base, dark, light, planks = 1, seed = 1, size = 1024, nicks = 0 }) {
  const r = rng(seed);
  const t = tex(canvas(size, size, (g, w, h) => {
    const ph = h / planks;
    for (let p = 0; p < planks; p++) {
      const y0 = p * ph;
      g.save(); g.beginPath(); g.rect(0, y0, w, ph); g.clip();
      g.fillStyle = base; g.fillRect(0, y0, w, ph);
      g.globalAlpha = .16 * r(); g.fillStyle = r() < .5 ? dark : light; g.fillRect(0, y0, w, ph);
      const f = 1 + Math.floor(r() * 2), ph0 = r() * 6, kx = w * (.3 + r() * .4), ky = y0 + ph * (.25 + r() * .5), kr = ph * (.1 + r() * .12);
      for (let i = 0; i < 90; i++) {
        const yy = y0 + ph * (i / 90) + r() * 4;
        g.globalAlpha = .05 + r() * .17; g.strokeStyle = r() < .68 ? dark : light; g.lineWidth = .6 + r() * 2.4;
        g.beginPath();
        for (let x = 0; x <= w; x += 16) {
          const d = (x - kx) / (kr * 2.4), k = Math.exp(-d * d) * kr * Math.sign(yy - ky) * Math.exp(-Math.abs(yy - ky) / (kr * 2));
          const y = yy + Math.sin(x / w * Math.PI * 2 * f + ph0) * ph * .035 + k; // periodic in x, so it tiles
          x ? g.lineTo(x, y) : g.moveTo(x, y);
        }
        g.stroke();
      }
      g.strokeStyle = dark; g.fillStyle = dark; for (let q = 1; q > .2; q -= .2) { g.globalAlpha = .13; g.beginPath(); g.ellipse(kx + q * 3, ky, kr * .7 * q, kr * .36 * q, .05, 0, 7); g.fill(); }
      g.restore();
      if (planks > 1) { g.globalAlpha = .75; g.fillStyle = '#2a1509'; g.fillRect(0, y0, w, 3); g.globalAlpha = .3; g.fillStyle = light; g.fillRect(0, y0 + 3, w, 2); }
    }
    for (let i = 0; i < nicks; i++) { g.globalAlpha = .12 + r() * .2; g.strokeStyle = r() < .5 ? dark : light; g.lineWidth = 1 + r(); const x = r() * w, y = r() * h, a = r() * 6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 40 * r(), y + Math.sin(a) * 40 * r()); g.stroke(); }
  }));
  t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
// near-white brushed paint, multiplied over vertex colours
export function paintTex() {
  const r = rng(5);
  const t = tex(canvas(512, 512, (g, w, h) => {
    g.fillStyle = '#fbf8f4'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 420; i++) { g.globalAlpha = .05 + r() * .1; g.strokeStyle = r() < .55 ? '#8a7a70' : '#fff'; g.lineWidth = 1 + r() * 4; const y = r() * h, x = r() * w, l = 60 + r() * 260; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l, y + r() * 6 - 3); g.stroke(); }
    for (let i = 0; i < 46; i++) { g.globalAlpha = .5; g.fillStyle = '#b98a5c'; const x = r() * w, y = r() * h; g.beginPath(); g.ellipse(x, y, 1 + r() * 5, .8 + r() * 1.6, r(), 0, 7); g.fill(); }
  }));
  t.wrapS = t.wrapT = T.RepeatWrapping; return t;
}
// one hand painted sea picture that runs across all 100 tiles
export function seaTex() {
  const r = rng(11);
  return tex(canvas(1024, 1024, (g, w, h) => {
    const c = ['#1d6688', '#237896', '#1b5c80', '#2b86a0', '#206f90'];
    for (let y = 0; y < 10; y++) for (let x = 0; x < 10; x++) { g.fillStyle = c[Math.floor(r() * 5)]; g.fillRect(x * 102.4, y * 102.4, 103, 103); }
    for (let i = 0; i < 900; i++) { g.globalAlpha = .05 + r() * .08; g.strokeStyle = r() < .5 ? '#0e4563' : '#58b4c4'; g.lineWidth = 2 + r() * 7; const x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 40, y - 8 + r() * 16, x + 90, y); g.stroke(); }
    g.lineCap = 'round';
    for (let row = 0; row < 20; row++) for (let i = -1; i < 11; i++) { // tone-on-tone scallops: never as light as a miss
      const x = i * 102.4 + (row % 2) * 51, y = row * 51.2 + 36;
      g.globalAlpha = .34 + r() * .2; g.strokeStyle = '#79cbd4'; g.lineWidth = 4 + r() * 2.5;
      g.beginPath(); g.moveTo(x + 8, y); g.quadraticCurveTo(x + 30, y - 25 - r() * 6, x + 62 + r() * 8, y - 6); g.stroke();
    }
  }));
}
// moulded resin floor: 10x10 rounded cells pressed in, waves embossed on the ridges
export function mouldMaps(N = 1024) {
  const H = new Float32Array(N * N), col = new Uint8ClampedArray(N * N * 4), nor = new Uint8ClampedArray(N * N * 4), C = N / 10, r = rng(3);
  const ss = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / C, v = j / C, x = Math.abs(u % 1 - .5), y = Math.abs(v % 1 - .5);
    const d = Math.hypot(Math.max(x - .28, 0), Math.max(y - .28, 0));
    const rim = ss(.1, .2, d); // 0 in the well, 1 on the ridge
    const cy = v % 1 - .5, cx = u % 1 - .5, wave = Math.exp(-(((cy - .07 * Math.sin(cx * 13 + Math.floor(u) * 1.3)) / .045) ** 2)) * (1 - ss(.16, .27, Math.abs(cx)));
    const swell = Math.sin(u * 2.1 + Math.sin(v * 1.7) * 1.2) * .5 + Math.sin(v * 3.1 + u) * .5;
    H[j * N + i] = rim * 7 + wave * 1.6 * (1 - rim) + swell * rim * .8;
    const ao = 1 - .30 * Math.exp(-(((d - .085) / .05) ** 2)), k = (.9 + swell * .035 + r() * .025) * ao, p = (j * N + i) * 4;
    col[p] = (94 + rim * 62 + wave * 24) * k; col[p + 1] = (184 + rim * 34 + wave * 18) * k; col[p + 2] = (184 + rim * 18 + wave * 16) * k; col[p + 3] = 255;
  }
  const at = (i, j) => H[Math.min(N - 1, Math.max(0, j)) * N + Math.min(N - 1, Math.max(0, i))];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const dx = (at(i - 1, j) - at(i + 1, j)) * .34, dy = (at(i, j + 1) - at(i, j - 1)) * .34, l = 1 / Math.hypot(dx, dy, 1), p = (j * N + i) * 4;
    nor[p] = (dx * l * .5 + .5) * 255; nor[p + 1] = (dy * l * .5 + .5) * 255; nor[p + 2] = (l * .5 + .5) * 255; nor[p + 3] = 255;
  }
  const mk = (d, s) => tex(canvas(N, N, (g) => g.putImageData(new ImageData(d, N, N), 0, 0)), s);
  return { map: mk(col, true), normalMap: mk(nor, false) };
}
export const charTex = () => { const r = rng(8); return tex(canvas(256, 256, (g) => {
  g.translate(128, 128); g.fillStyle = '#3a1712'; g.beginPath(); for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, q = 92 + r() * 26; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.fill();
  for (let i = 0; i < 120; i++) { const a = r() * 6.283, q = 50 + r() * 60; g.globalAlpha = .4; g.strokeStyle = r() < .4 ? '#8c3a1c' : '#1b0a08'; g.lineWidth = 2 + r() * 4; g.beginPath(); g.moveTo(Math.cos(a) * 30, Math.sin(a) * 30); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); g.stroke(); }
})); };
export const poolTex = () => tex(canvas(256, 256, (g) => {
  g.fillStyle = '#4ba3b1'; g.beginPath(); g.roundRect(8, 8, 240, 240, 54); g.fill();
  g.strokeStyle = '#9fd9da'; g.globalAlpha = .7; for (const [q, w] of [[104, 7], [76, 9], [48, 8]]) { g.lineWidth = w; g.beginPath(); g.ellipse(128, 128, q, q * .96, .3, 0, 7); g.stroke(); }
}));
export const ringTex = () => tex(canvas(256, 256, (g) => { // stitched "last shot" frame
  g.lineCap = 'round'; g.strokeStyle = '#2b2333'; g.lineWidth = 24; g.beginPath(); g.roundRect(18, 18, 220, 220, 50); g.stroke();
  g.strokeStyle = '#ffe9b8'; g.lineWidth = 13; g.setLineDash([30, 25]); g.stroke();
}));
export const padTex = (bad) => tex(canvas(128, 128, (g) => {
  g.fillStyle = bad ? '#c9302c' : '#fff3c9'; g.beginPath(); g.roundRect(7, 7, 114, 114, 26); g.fill();
  g.lineCap = 'round'; g.lineWidth = bad ? 15 : 9; g.strokeStyle = bad ? '#fff' : '#2f8a52'; g.beginPath();
  if (bad) { g.moveTo(40, 40); g.lineTo(88, 88); g.moveTo(88, 40); g.lineTo(40, 88); } else g.roundRect(14, 14, 100, 100, 20);
  g.stroke();
}));

// ---------- geometry ----------
const C = new T.Color();
export function tint(geo, color) { // vertex colour + planar UV so every part merges into one draw call
  const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = p.count, c = new Float32Array(n * 3), uv = new Float32Array(n * 2);
  C.set(color);
  for (let i = 0; i < n; i++) { c.set([C.r, C.g, C.b], i * 3); uv[i * 2] = p.getX(i) * .31 + p.getY(i) * .07; uv[i * 2 + 1] = p.getZ(i) * .31 + p.getY(i) * .29; }
  g.setAttribute('color', new T.BufferAttribute(c, 3)); g.setAttribute('uv', new T.BufferAttribute(uv, 2)); return g;
}
export function slab(shape, h, b = .05, seg = 2, curve = 5) { // extrude upward from y=0, rounded edges
  const g = new T.ExtrudeGeometry(shape, { depth: h - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelOffset: -b, bevelSegments: seg, curveSegments: curve });
  g.translate(0, 0, b); g.rotateX(-Math.PI / 2); return toCreasedNormals(g, .75);
}
export function rrect(w, h, r) { const s = new T.Shape(), x = -w / 2, y = -h / 2, q = Math.PI / 2; s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -q, 0); s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, q); s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, q, 2 * q); s.lineTo(x, y + r); s.absarc(x + r, y + r, r, 2 * q, 3 * q); return s; }
const boat = (a, w, bow = .7) => { const s = new T.Shape(); s.moveTo(-a + .22, -w); s.lineTo(a - bow, -w); s.quadraticCurveTo(a - bow * .25, -w * .85, a, -.05); s.lineTo(a, .05); s.quadraticCurveTo(a - bow * .25, w * .85, a - bow, w); s.lineTo(-a + .22, w); s.quadraticCurveTo(-a, w, -a, w - .2); s.lineTo(-a, -w + .2); s.quadraticCurveTo(-a, -w, -a + .22, -w); return s; };
export const box = (w, h, d, r = .06) => slab(rrect(w, d, Math.min(r, w / 2.1, d / 2.1)), h, Math.min(.035, h / 3, w / 3, d / 3), 1, 3);
export const cyl = (r1, r2, h, s = 14) => new T.CylinderGeometry(r1, r2, h, s).translate(0, h / 2, 0);
export const kit = () => {
  const L = [];
  return {
    add(g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { if (rx || ry || rz) g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz))); L.push(tint(g.translate(x, y, z), c)); return this; },
    done() { return mergeGeometries(L.map((g) => { for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color', 'uv'].includes(k)) g.deleteAttribute(k); return g; })); },
  };
};
export const upright = (g) => g.rotateX(Math.PI / 2); // a slab lies flat: stand it up facing +z

const CREAM = '#f7e8c8', INK = '#2c2f3d', BRASS = '#d9a441';
export const OWN = {
  Carrier: ['#2c5488', CREAM, '#e0503c'], Battleship: ['#d2432f', '#f5dfb4', '#27476e'], Cruiser: ['#3c8f5a', CREAM, '#f0b02f'],
  Submarine: ['#f4bb27', '#fbe6a6', '#d2432f'], Destroyer: ['#ef7f2f', CREAM, '#2c5488'],
};
const all = (p) => Object.fromEntries(Object.keys(OWN).map((k) => [k, p]));
export const ENEMY = all(['#744088', '#e6cdec', '#f2b632']);
export const BARE = all(['#d9b483', '#e9cda2', '#caa06c']);

export function shipGeo(name, pal) {
  const [H, D, A] = pal[name], bare = pal === BARE, dk = bare ? '#b98d58' : INK, br = bare ? '#caa06c' : BRASS, wh = bare ? D : '#fffaf0', k = kit();
  const hull = (a, w, h, bow) => k.add(slab(boat(a, w, bow), h, .07, 2, 5), H).add(slab(boat(a - .015, w + .012, bow), .1, .03, 1, 5), wh, 0, .06, 0);
  const flag = (x, y, z, h = .5) => k.add(cyl(.022, .022, h, 6), dk, x, y, z).add(slab(new T.Shape([new T.Vector2(0, 0), new T.Vector2(0, .2), new T.Vector2(-.3, .1)]), .03, 0), A, x, y + h - .22, z, Math.PI / 2 - .5);
  const gun = (x, y, dir = 1, s = 1) => { k.add(cyl(.19 * s, .22 * s, .17 * s, 16), A, x, y, 0); for (const z of [-.075, .075]) k.add(cyl(.036 * s, .042 * s, .42 * s, 8), dk, x + .1 * dir, y + .1 * s, z * s, 0, 0, -dir * (Math.PI / 2 - .16)); };
  const funnel = (x, y, r, h, rake = .12) => k.add(cyl(r, r * 1.08, h, 14), H, x, y, 0, 0, 0, rake).add(cyl(r * 1.06, r * 1.08, h * .24, 14), A, x - rake * h * .5, y + h * .5, 0, 0, 0, rake).add(cyl(r * .7, r * .7, .03, 12), dk, x - rake * h, y + h - .005, 0, 0, 0, rake);
  if (name === 'Carrier') {
    hull(2.36, .3, .32, 1);
    k.add(slab(rrect(4.74, .86, .16), .13, .04, 2, 4), D, 0, .3, 0);
    for (let i = 0; i < 6; i++) k.add(box(.36, .035, .05, .02), A, -1.85 + i * .62, .42, .12);
    k.add(box(4.2, .03, .03, .01), dk, 0, .42, .34);
    k.add(box(.82, .3, .26), H, .62, .42, -.26).add(box(.5, .2, .22), wh, .7, .7, -.26).add(cyl(.085, .095, .34), A, .36, .7, -.26); flag(.9, .88, -.26, .42);
    for (const [x, z, a] of [[-1.5, -.2, .35], [-.75, -.2, .35], [1.75, -.18, -.1]]) { const c = bare ? A : '#e8b13a'; k.add(box(.42, .08, .09, .04), c, x, .47, z, 0, a).add(box(.13, .035, .44, .05), c, x + .03, .5, z, 0, a).add(new T.SphereGeometry(.045, 8, 6), dk, x + .2 * Math.cos(a), .51, z - .2 * Math.sin(a)); }
  } else if (name === 'Battleship') {
    hull(1.92, .38, .36, 1.05);
    k.add(slab(boat(1.74, .29, .95), .1, .03, 1, 5), D, 0, .33, 0);
    gun(1.02, .42); gun(-1.28, .42, -1);
    k.add(box(1.15, .2, .5), wh, -.12, .42, 0).add(box(.46, .34, .38), H, .2, .6, 0).add(box(.5, .06, .44), D, .2, .92, 0);
    for (const z of [-.1, .1]) k.add(box(.03, .1, .1, .02), dk, .43, .74, z);
    funnel(-.36, .6, .155, .44); flag(.1, .96, 0, .4);
  } else if (name === 'Cruiser') {
    hull(1.42, .35, .32, .85);
    k.add(slab(boat(1.27, .26, .78), .08, .025, 1, 5), D, 0, .3, 0); gun(.72, .36, 1, .9);
    k.add(box(.34, .42, .42), wh, .22, .37, 0).add(box(.4, .06, .48), A, .22, .78, 0);
    for (const z of [-.11, .11]) k.add(box(.03, .1, .12, .02), dk, .39, .6, z);
    funnel(-.22, .37, .13, .46); funnel(-.64, .37, .13, .38); flag(-1.08, .36, 0, .46);
  } else if (name === 'Submarine') {
    k.add(new T.CapsuleGeometry(.33, 2.06, 7, 18).rotateZ(Math.PI / 2).scale(1, .9, 1), H, 0, .28, 0);
    k.add(box(1.9, .07, .24, .1), D, -.05, .55, 0).add(slab(rrect(.62, .32, .15), .34, .06, 2, 5), H, .1, .56, 0).add(slab(rrect(.52, .22, .1), .04, .015, 1, 4), dk, .1, .89, 0);
    k.add(cyl(.035, .035, .34, 8), br, .2, .88, 0).add(cyl(.035, .035, .16, 8), br, .2, 1.2, 0, 0, 0, -Math.PI / 2);
    for (const x of [-.55, .0, .55]) k.add(cyl(.085, .085, .05, 14), wh, x, .34, .3, Math.PI / 2 - .25).add(cyl(.055, .055, .06, 12), dk, x, .345, .305, Math.PI / 2 - .25);
    k.add(box(.3, .05, .86, .08), A, -1.12, .28, 0).add(box(.3, .5, .06, .03), A, -1.14, .2, 0).add(cyl(.2, .2, .05, 6), br, -1.42, .28, 0, 0, 0, Math.PI / 2);
  } else {
    hull(.92, .38, .36, .7);
    k.add(slab(boat(.78, .29, .62), .08, .025, 1, 5), D, 0, .34, 0);
    k.add(box(.44, .36, .44), wh, .02, .4, 0).add(box(.52, .07, .52), A, .02, .75, 0);
    for (const z of [-.11, .11]) k.add(box(.03, .11, .12, .02), dk, .25, .57, z);
    funnel(-.46, .4, .17, .5); k.add(cyl(.05, .065, .34, 8), dk, .42, .5, 0, 0, 0, -1.25).add(cyl(.1, .13, .12, 12), A, .46, .4, 0);
  }
  return k.done();
}

const flameShape = (s) => { const p = new T.Shape(); p.moveTo(0, 0); p.bezierCurveTo(.42 * s, 0, .46 * s, .34 * s, .28 * s, .56 * s); p.quadraticCurveTo(.25 * s, .47 * s, .19 * s, .45 * s); p.quadraticCurveTo(.2 * s, .76 * s, -.05 * s, .98 * s); p.quadraticCurveTo(-.02 * s, .74 * s, -.19 * s, .58 * s); p.quadraticCurveTo(-.22 * s, .62 * s, -.24 * s, .7 * s); p.bezierCurveTo(-.44 * s, .42 * s, -.42 * s, 0, 0, 0); return p; };
export const flameGeo = () => kit().add(cyl(.27, .3, .09, 16), '#5b2a17')
  .add(upright(slab(flameShape(1), .15, .045, 2, 6)), '#e23b22', 0, .07, -.05).add(upright(slab(flameShape(.66), .15, .04, 2, 5)), '#ff9a1f', 0, .09, .03).add(upright(slab(flameShape(.34), .12, .03, 1, 4)), '#fff0b0', 0, .11, .1).done();
export function splashGeo() { // folded paper crown around a marble
  const k = kit();
  for (let i = 0; i < 10; i++) {
    const w = .3, l = i % 2 ? .56 : .47, g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([-w * .55, .06, .1, 0, .01, .12, 0, l * .3, l, 0, .01, .12, w * .55, .06, .1, 0, l * .3, l], 3)); g.computeVertexNormals();
    k.add(g, i % 2 ? '#ffffff' : '#d3e6ee', 0, .02, 0, 0, i / 10 * 6.283);
  }
  return k.add(new T.SphereGeometry(.17, 16, 10), '#2667a8', 0, .17, 0).done();
}
export const starShape = (r1, r2, n) => new T.Shape(Array.from({ length: n * 2 }, (_, i) => { const a = i / n * Math.PI + Math.PI / 2, r = i % 2 ? r2 : r1; return new T.Vector2(Math.cos(a) * r, Math.sin(a) * r); }));
export const starGeo = () => kit().add(slab(starShape(1, .6, 11), .08, .02, 1), '#e23b22').add(slab(starShape(.74, .44, 11), .08, .02, 1), '#ffb52b', 0, .07, 0).add(slab(starShape(.42, .26, 9), .08, .02, 1), '#fff6d6', 0, .14, 0).done();
export const shellGeo = () => kit().add(cyl(.24, .24, .5, 18), '#c8452f', 0, -.3).add(cyl(.255, .255, .09, 18), BRASS, 0, -.26).add(new T.SphereGeometry(.24, 18, 12, 0, 6.3, 0, 1.6).scale(1, 1.6, 1), CREAM, 0, .2).add(cyl(.2, .24, .08, 18), BRASS, 0, -.38).done();
export function puffGeo() { // cotton ball: overlapping lumps
  const r = rng(4), L = [];
  for (let i = 0; i < 7; i++) { const a = i * 2.4; L.push(new T.IcosahedronGeometry(i ? .34 + r() * .14 : .52, 2).translate(i ? Math.cos(a) * .4 : 0, i ? (r() - .35) * .5 : 0, i ? Math.sin(a) * .4 : 0)); }
  return mergeGeometries(L);
}
export const tileGeo = () => { const g = slab(rrect(.93, .93, .13), .34, .07, 2, 2), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 10, -p.getZ(i) / 10); return g; };
export function frameGeo(inner = 10.12, w = .44, h = .5) {
  const o = inner + 2 * w, s = rrect(o, o, .42); s.holes.push(new T.Path(rrect(inner, inner, .16).getPoints(4).reverse()));
  const g = slab(s, h, .09, 3, 6), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getZ(i), v = Math.abs(a) > Math.abs(b); uv.setXY(i, (v ? b : a) / 11 + .5, (v ? a : b) / 9 + p.getY(i) / 9 + .5); }
  return g;
}
export const crossGeo = () => kit().add(box(1.25, .12, .3, .08), '#fff1cf', 0, 0, 0, 0, Math.PI / 4).add(box(1.25, .12, .3, .08), '#fff1cf', 0, .02, 0, 0, -Math.PI / 4).add(box(1.42, .07, .46, .1), '#2c2233', 0, -.05, 0, 0, Math.PI / 4).add(box(1.42, .07, .46, .1), '#2c2233', 0, -.05, 0, 0, -Math.PI / 4).done();
export const aimGeo = () => { const s = rrect(1.16, 1.16, .24); s.holes.push(new T.Path(rrect(.93, .93, .15).getPoints(4).reverse())); return slab(s, .13, .035, 1, 4); };
export function waveGeo(w, h, n, seed) {
  const s = new T.Shape(), r = rng(seed), st = w / n; s.moveTo(-w / 2, 0); s.lineTo(-w / 2, h);
  for (let i = 0; i < n; i++) { const x = -w / 2 + i * st, k = h + (r() - .5) * .06; s.bezierCurveTo(x + st * .2, k + st * .05, x + st * .42, k + st * .55, x + st * .84, k + st * .42); s.bezierCurveTo(x + st * .66, k + st * .34, x + st * .7, k + st * .08, x + st, h); }
  s.lineTo(w / 2, 0); return upright(slab(s, .16, .04, 2, 6)).translate(0, 0, -.08);
}
