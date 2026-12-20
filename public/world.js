// The table: one scene, one camera. Two trays are fitted onto DOM slots; everything on them is a toy.
import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as M from './models.js';

const PHI = .47, FOV = 26, BFOV = 10, OUTER = 11, TILE = .34, V = (x, y, z) => new T.Vector3(x, y, z);
const size = (n) => ({ Carrier: 5, Battleship: 4, Cruiser: 3, Submarine: 3, Destroyer: 2 })[n];
const cellsOf = (s) => Array.from({ length: size(s.name) }, (_, i) => s.dir === 'h' ? [s.x + i, s.y] : [s.x, s.y + i]);
const ease = { out: (t) => 1 - (1 - t) ** 3, back: (t) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, bounce: (t) => { const n = 7.56, d = 2.75; return t < 1 / d ? n * t * t : t < 2 / d ? n * (t -= 1.5 / d) * t + .75 : t < 2.5 / d ? n * (t -= 2.25 / d) * t + .9375 : n * (t -= 2.625 / d) * t + .984; } };
const cl = (t) => Math.min(1, Math.max(0, t));
const O = new T.Object3D(), COL = new T.Color();
const put = (im, i, x, y, z, s = 1, rx = 0, ry = 0, rz = 0) => { O.position.set(x, y, z); O.rotation.set(rx, ry, rz); typeof s === 'number' ? O.scale.setScalar(s) : O.scale.set(...s); O.updateMatrix(); im.setMatrixAt(i, O.matrix); im.instanceMatrix.needsUpdate = true; };

export function createWorld(canvas, { reduced, freeze }) {
  const R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  R.setPixelRatio(Math.min(devicePixelRatio, 2));
  R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = 1.02;
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(FOV, 1, 1, 400);
  const pm = new T.PMREMGenerator(R); scene.environment = pm.fromScene(new RoomEnvironment(), .035).texture; scene.environmentIntensity = .34; pm.dispose();
  const sun = new T.DirectionalLight('#ffdfb3', 3.1); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.normalBias = .035; sun.shadow.bias = -.0006; sun.shadow.radius = 3;
  scene.add(sun, sun.target, new T.HemisphereLight('#fff0da', '#8a5a3a', .75));

  // ---------- shared materials ----------
  const std = (o) => new T.MeshStandardMaterial({ roughness: .5, ...o });
  const paintMap = M.paintTex(), walnut = M.woodTex({ base: '#70452b', dark: '#3a2013', light: '#a06a43', seed: 21, size: 512, nicks: 30 }), beech = M.woodTex({ base: '#e0b27a', dark: '#a8713c', light: '#f7d7a6', seed: 9, size: 512, nicks: 40 });
  const mat = {
    toy: std({ vertexColors: true, map: paintMap, roughness: .38 }), sunk: std({ vertexColors: true, map: paintMap, roughness: .85, color: '#b7aaa2' }),
    paper: std({ vertexColors: true, roughness: .75, side: T.DoubleSide }), cotton: std({ color: '#fffaf2', roughness: 1 }),
    beech: std({ map: beech, roughness: .55 }), plain: std({ roughness: .6 }),
  };
  const geoCache = new Map(), shipGeo = (n, p) => { const k = n + (p === M.OWN ? 'o' : p === M.ENEMY ? 'e' : 'b'); if (!geoCache.has(k)) geoCache.set(k, M.shipGeo(n, p)); return geoCache.get(k); };
  const mesh = (g, m, cast = true, recv = true) => { const o = new T.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; return o; };
  const inst = (g, m, n, cast = true, recv = true) => { const o = new T.InstancedMesh(g, m, n); o.castShadow = cast; o.receiveShadow = recv; o.frustumCulled = false; o.count = 0; return o; };
  const decal = (t, o = {}) => std({ map: t, transparent: true, depthWrite: false, roughness: .6, polygonOffset: true, polygonOffsetFactor: -1, ...o });
  const tableTex = M.woodTex({ base: '#8f5f3e', dark: '#4b2b18', light: '#bd8a5e', planks: 4, seed: 2, nicks: 60 }); tableTex.repeat.set(16, 16);
  const table = mesh(new T.PlaneGeometry(240, 240).rotateX(-Math.PI / 2), std({ map: tableTex, roughness: .62 }), false); table.position.set(3, -.02, 2); scene.add(table);
  const flat = new T.PlaneGeometry(.94, .94).rotateX(-Math.PI / 2), G = { flame: M.flameGeo(), splash: M.splashGeo(), tile: M.tileGeo(), frame: M.frameGeo(), puff: M.puffGeo(), cross: M.crossGeo() };
  const tx = { char: decal(M.charTex()), pool: decal(M.poolTex(), { roughness: .25 }), ring: decal(M.ringTex()), ok: decal(M.padTex(false)), bad: decal(M.padTex(true)) };

  // ---------- a ship on a tray (or in the hand) ----------
  class Ship {
    constructor(name, pal) { this.name = name; this.root = new T.Group(); this.body = mesh(shipGeo(name, pal), mat.toy); this.root.add(this.body); this.p = V(0, 0, 0); this.ry = 0; this.s = 1; this.tip = 0; this.first = true; }
    pose(tip, sink = 0) { // 0 upright, 1 lying on its side so its whole profile faces up
      const b = this.body, k = 1 - .16 * tip; b.rotation.x = tip * 1.38; b.scale.setScalar(k); b.position.set(0, tip * .27 - sink, -tip * .36); b.rotation.y = 0;
    }
    to(x, y, z, ry, s = 1) { this.p.set(x, y, z); this.ry = ry; this.s = s; if (this.first) { this.step(Infinity); this.first = false; } }
    step(dt) {
      const k = dt === Infinity ? 1 : 1 - Math.exp(-dt * 16), r = this.root;
      const d = r.position.distanceTo(this.p) + Math.abs(r.rotation.y - this.ry) + Math.abs(r.scale.x - this.s);
      if (d < .002) { r.position.copy(this.p); r.rotation.y = this.ry; r.scale.setScalar(this.s); return false; }
      r.position.lerp(this.p, k); r.rotation.y += (this.ry - r.rotation.y) * k; r.scale.setScalar(r.scale.x + (this.s - r.scale.x) * k); return true;
    }
  }
  const shipXZ = (s) => { const h = (size(s.name) - 1) / 2; return s.dir === 'h' ? [s.x + h - 4.5, s.y - 4.5] : [s.x - 4.5, s.y + h - 4.5]; };

  class Tray {
    constructor(enemy) {
      this.enemy = enemy; this.g = new T.Group(); this.ships = new Map(); this.fxTile = -1; this.pos = V(0, 0, 0); this.sc = 1; this.aim = null; this.down = false;
      this.g.add(mesh(G.frame, enemy ? std({ map: walnut, roughness: .5 }) : mat.beech));
      const fl = new T.PlaneGeometry(10.14, 10.14).rotateX(-Math.PI / 2), skirt = mesh(new T.PlaneGeometry(10.6, 10.6).rotateX(-Math.PI / 2), std({ color: enemy ? '#122d3b' : '#6f9f8c' }), false); skirt.position.y = -.01; this.g.add(skirt);
      if (enemy) {
        const floor = mesh(fl, std({ color: '#17394b', roughness: .8 }), false); this.g.add(floor);
        const m = std({ map: M.seaTex(), roughness: .5, envMapIntensity: .55 }); // per-tile UV offset: one painting across 100 wooden tiles
        m.onBeforeCompile = (s) => { s.vertexShader = 'attribute vec2 aOff;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv += aOff;'); };
        const geo = G.tile, off = new Float32Array(200); for (let i = 0; i < 100; i++) { off[i * 2] = (i % 10 + .5) / 10; off[i * 2 + 1] = 1 - (Math.floor(i / 10) + .5) / 10; }
        geo.setAttribute('aOff', new T.InstancedBufferAttribute(off, 2));
        this.tiles = inst(geo, m, 100); this.tiles.count = 100; const r = M.rng(6); this.jit = Array.from({ length: 100 }, () => ({ y: r() * .035, r: (r() - .5) * .03, c: .95 + r() * .1, h: 0 })); this.open = new Set(); this.g.add(this.tiles);
        this.aimRing = mesh(M.aimGeo(), std({ color: '#f5b52e', roughness: .28, metalness: .35 })); this.aimRing.visible = false; this.g.add(this.aimRing);
      } else { const mm = M.mouldMaps(); this.g.add(mesh(fl, std({ ...mm, normalScale: new T.Vector2(1.1, 1.1), roughness: .27 }), false)); }
      this.im = { char: inst(flat, tx.char, 100, false), pool: inst(flat, tx.pool, 100, false), ok: inst(flat, tx.ok, 5, false), bad: inst(flat, tx.bad, 5, false), flame: inst(G.flame, mat.toy, 100), splash: inst(G.splash, mat.paper, 100), cross: inst(G.cross, mat.toy, 17) };
      this.ring = mesh(new T.PlaneGeometry(1.12, 1.12).rotateX(-Math.PI / 2), tx.ring, false, false); this.ring.visible = false;
      this.fx = new T.Group(); this.g.add(...Object.values(this.im), this.ring, this.fx); scene.add(this.g);
    }
    // shots [[x,y,hit]], ships [{name,x,y,dir,sunk}]. Enemy ships reach this function only when sunk or at game over.
    set({ shots = [], ships = [], last = null, grow = null, bare = null }) {
      const fresh = new Set(ships.filter((s) => s.name === bare).flatMap(cellsOf).map(String)), sunk = new Set(ships.filter((s) => s.sunk).flatMap(cellsOf).map(String)), afloat = new Set(ships.filter((s) => !s.sunk).flatMap(cellsOf).map(String)), n = { char: 0, pool: 0, flame: 0, splash: 0, cross: 0 }, I = this.im;
      this.open = new Set(shots.map(([x, y]) => y * 10 + x)); if (this.enemy) ships.flatMap(cellsOf).forEach(([x, y]) => this.open.add(y * 10 + x));
      this.dirty = true; this.grow = null;
      for (const [x, y, hit] of shots) {
        const X = x - 4.5, Z = y - 4.5, j = ((x * 7 + y * 13) % 10) / 10 - .5, g = grow && grow[0] === x && grow[1] === y;
        if (hit) {
          put(I.char, n.char++, X, .012, Z, 1, 0, j * 3);
          if (sunk.has(`${x},${y}`)) { if (!fresh.has(`${x},${y}`)) put(I.cross, n.cross++, X, .8, Z + .1, .42, PHI, j * .5); }
          else { if (g) this.grow = [I.flame, n.flame, X, Z, j, true]; put(I.flame, n.flame++, X, afloat.has(`${x},${y}`) ? .4 : .01, Z + (this.enemy ? .33 : .3), this.enemy ? .95 : .86, -.62, j * .3, j * .14); }
        } else { put(I.pool, n.pool++, X, .012, Z); if (g) this.grow = [I.splash, n.splash, X, Z, j, false]; put(I.splash, n.splash++, X, .03, Z, .82, 0, j * 3); }
      }
      for (const k in n) I[k].count = n[k];
      this.ring.visible = !!last; if (last) { this.ring.position.set(last[0] - 4.5, this.enemy ? TILE + .05 : .045, last[1] - 4.5); this.ring.material.depthTest = true; }
      this.setShips(ships); const hits = new Set(shots.map(([x, y]) => `${x},${y}`)); for (const q of ships) this.ships.get(q.name).hurt = cellsOf(q).some((c) => hits.has(String(c)));
    }
    setGrow(k) { if (!this.grow) return; const [im, i, X, Z, j, f] = this.grow; f ? put(im, i, X, this.enemy ? .01 : .4, Z + .33, .95 * k, -.62, j * .3, j * .14) : put(im, i, X, .03, Z, [.82 * k, .82 * (k + (k > 1 ? (k - 1) * .5 : 0)), .82 * k], 0, j * 3); }
    setShips(list) {
      for (const [n, s] of this.ships) if (!list.some((q) => q.name === n)) { this.g.remove(s.root); this.ships.delete(n); }
      for (const q of list) {
        let s = this.ships.get(q.name); if (!s) { s = new Ship(q.name, this.enemy ? M.ENEMY : M.OWN); this.ships.set(q.name, s); this.g.add(s.root); if (q.from) { s.root.position.copy(this.g.worldToLocal(q.from.clone())); s.root.scale.setScalar(.8); s.first = false; } }
        const [x, z] = shipXZ(q); s.to(x, (q.lift || 0) + .02, z, q.dir === 'h' ? 0 : Math.PI / 2, 1);
        s.pose(q.sunk ? 1 : 0); s.body.material = q.sunk ? mat.sunk : mat.toy;
      }
    }
    pads(cells, ok) { const a = ok ? this.im.ok : this.im.bad, b = ok ? this.im.bad : this.im.ok; a.count = b.count = 0; for (const [x, y] of cells) if (x >= 0 && y >= 0 && x < 10 && y < 10) put(a, a.count++, x - 4.5, .05, y - 4.5); }
    step(dt) {
      let busy = false; for (const s of this.ships.values()) busy = s.step(dt) || busy;
      const k = dt === Infinity ? 1 : 1 - Math.exp(-dt * 22);
      if (this.tiles) {
        const a = this.aim, ai = a ? a[1] * 10 + a[0] : -1, live = a && !this.open.has(ai); let moved = this.dirty;
        for (let i = 0; i < 100; i++) { const q = this.jit[i], w = live && i === ai ? (this.down ? -.17 : .13) : 0; if (Math.abs(q.h - w) > .002) { q.h += (w - q.h) * k; moved = true; } }
        if (moved || this.lastAim !== ai) {
          for (let i = 0; i < 100; i++) { if (i === this.fxTile) continue; const q = this.jit[i], x = i % 10, y = Math.floor(i / 10); put(this.tiles, i, x - 4.5, .02 + q.y + q.h, y - 4.5, this.open.has(i) ? 0 : 1, q.r, q.r, -q.r); this.tiles.setColorAt(i, COL.setScalar(q.c * (live && i === ai ? 1.75 : live && (x === a[0] || y === a[1]) ? 1.4 : 1))); }
          this.tiles.instanceColor.needsUpdate = true; this.lastAim = ai; busy = true;
        }
        this.dirty = false; this.aimRing.visible = !!live; if (live) this.aimRing.position.set(a[0] - 4.5, .36 + Math.max(0, this.jit[ai].h), a[1] - 4.5);
      }
      return busy;
    }
  }
  const trays = { enemy: new Tray(true), own: new Tray(false) };

  // ---------- loose toys: placing tray, stage, props ----------
  const loose = new Map(); // unplaced ships lying on the felt mat
  const mats = new T.Group(), hand = new Ship('Carrier', M.OWN); hand.root.visible = false; scene.add(mats, hand.root);
  const feltMat = std({ color: '#2f6d62', roughness: 1 }), matMesh = mesh(new T.BufferGeometry(), feltMat); mats.add(matMesh); matMesh.visible = false;
  const props = new T.Group(); {
    const pot = M.kit().add(M.cyl(.95, .85, 1.1, 24), '#f7e8c8').add(M.cyl(1.02, 1.02, .14, 24), '#d9a441', 0, 1.02).add(M.cyl(.84, .84, .05, 24), '#2b86a0', 0, 1.13).add(M.cyl(.97, .93, .34, 24), '#2b86a0', 0, .34);
    const brush = M.kit().add(M.cyl(.1, .14, 3.6, 10), '#cf412d', 0, 0, 0, 0, 0, Math.PI / 2).add(M.cyl(.17, .15, .5, 12), '#d9a441', .5, 0, 0, 0, 0, Math.PI / 2).add(M.cyl(.05, .18, .7, 12), '#2b86a0', .48, 0, 0, 0, 0, Math.PI * 1.5);
    const spool = M.kit().add(M.cyl(.62, .62, .16, 20), '#e0b27a').add(M.cyl(.45, .45, .6, 20), '#cf412d', 0, .16).add(M.cyl(.62, .62, .16, 20), '#e0b27a', 0, .76).add(M.cyl(.16, .16, .02, 12), '#4a2a18', 0, .92);
    const bl = M.kit().add(new T.SphereGeometry(.3, 20, 14), '#2667a8', 0, .3).add(new T.SphereGeometry(.24, 20, 14), '#f5b52e', .75, .24, .3).add(new T.SphereGeometry(.26, 20, 14), '#3c8f5a', .35, .26, .75);
    for (const [k, at, ry] of [[pot, [.022, .945], 0], [brush, [.135, .955], .2], [spool, [.982, .945], 0], [bl, [.9, .955], .4]]) { const m = mesh(k.done(), mat.toy); m.userData.at = at; m.rotation.y = ry; if (k === brush) m.position.y = .16; props.add(m); }
    scene.add(props);
  }

  // wind-up toy theatre (home + waiting)
  const stage = new T.Group(); stage.visible = false; scene.add(stage);
  const act = { waves: [], boats: [], clouds: [] };
  {
    const base = mesh(M.box(10.6, .55, 5, .3), mat.beech); base.geometry.attributes.uv.array.forEach((v, i, a) => { a[i] = v * .12; }); stage.add(base);
    const k = M.kit();
    k.add(M.upright(M.slab(M.rrect(9.7, 5.7, .9), .22, .06, 2, 8)), '#f1dfb6', 0, 3.3, -2.15);
    k.add(M.upright(M.slab(M.rrect(9.2, 5.2, .7), .06, .02, 1, 8)), '#9fcfcb', 0, 3.3, -1.96);
    k.add(M.upright(M.slab(M.starShape(1.34, 1.02, 14), .1, .03, 1)), '#ef7f2f', 2.35, 4.35, -1.86).add(M.upright(M.cyl(.86, .88, .14, 36)), '#f7bd3a', 2.35, 4.35, -1.78);
    for (const x of [-5, 5]) k.add(M.cyl(.13, .15, 6.1, 14), '#cf412d', x, .5, -.9).add(new T.SphereGeometry(.26, 16, 12), '#f5b52e', x, 6.75, -.9);
    const cs = ['#cf412d', '#f5b52e', '#fff6df', '#2f7f93', '#ef7f2f'], sag = (u) => 6.45 - 1.05 * (1 - (2 * u - 1) ** 2);
    for (let i = 0; i < 24; i++) { const u = (i + .5) / 24, dx = 10 / 24, dy = sag((i + 1) / 24) - sag(i / 24); k.add(M.cyl(.025, .025, Math.hypot(dx, dy) + .01, 5), '#fff3d6', -5 + i * dx, sag(i / 24), -.9, 0, 0, -Math.PI / 2 + Math.atan2(dy, dx)); if (i % 2 === 0 && i > 0) k.add(M.upright(M.slab(new T.Shape([new T.Vector2(-.3, 0), new T.Vector2(0, -.62), new T.Vector2(.3, 0)]), .04, 0)), cs[(i / 2) % 5], -5 + u * 10, sag(u), -.9, 0, 0, Math.atan2(dy, dx)); }
    stage.add(mesh(k.done(), mat.toy));
    for (const [z, h, n, c, s] of [[-1.35, 1.75, 7, '#1f6688', 1], [-.4, 1.3, 6, '#2b86a0', 2], [.65, .88, 7, '#3fa3ad', 3], [1.75, .42, 6, '#86cfc8', 4]]) { const w = mesh(M.kit().add(M.waveGeo(9.6, h, n, s), c).done(), mat.toy); w.position.set(0, .5, z); act.waves.push(w); stage.add(w); }
    const crank = new T.Group(), ck = M.kit().add(M.cyl(.42, .42, .16, 20), '#f5b52e', 0, 0, 0, 0, 0, -Math.PI / 2).add(M.box(.12, 1, .24, .05), '#cf412d', .2, -.1, 0).add(M.cyl(.14, .16, .7, 14), '#f7e8c8', .24, .78, 0, 0, 0, -Math.PI / 2);
    crank.add(mesh(ck.done(), mat.toy)); crank.position.set(5.3, .5, 1.3); act.crank = crank; stage.add(crank);
    for (const [x, y, s] of [[-2.7, 4.35, .95], [-.25, 5, .62], [4, 3.35, .55]]) { const c = mesh(G.puff, mat.cotton); c.position.set(x, y, -1.4); c.scale.set(s * 1.35, s * .8, s * .6); act.clouds.push(c); stage.add(c); }
    const boat = (n, pal, x, y, z, s, flip) => { const b = mesh(shipGeo(n, pal), mat.toy), g = new T.Group(); g.position.set(x, y, z); g.scale.setScalar(s); g.rotation.y = flip ? Math.PI : 0; g.add(b); g.userData = { y, x, f: x * 1.7 }; stage.add(g); act.boats.push(g); return g; };
    act.home = [boat('Battleship', M.OWN, .35, 1.28, .12, 1.5), boat('Cruiser', M.OWN, -2.95, 1.9, -.9, 1.15), boat('Submarine', M.OWN, -2.75, .72, 1.18, 1.05), boat('Destroyer', M.OWN, 3.45, .82, 1.2, 1.25, true)];
    act.wait = [boat('Battleship', M.OWN, -2.55, 1.28, .12, 1.3), boat('Battleship', M.BARE, 2.75, 1.28, .12, 1.3, true)];
    const pb = new T.BufferGeometry(), a = [0, .62, 0], f = (...q) => q.flat(); // folded paper boat carrying the invitation
    pb.setAttribute('position', new T.Float32BufferAttribute([...f([-.42, .02, 0], [.42, .02, 0], [.8, .42, .2]), ...f([-.42, .02, 0], [.8, .42, .2], [-.8, .42, .2]), ...f([.42, .02, 0], [-.42, .02, 0], [-.8, .42, -.2]), ...f([.42, .02, 0], [-.8, .42, -.2], [.8, .42, -.2]), ...f([-.46, .2, .12], [.46, .2, .12], [0, .95, 0]), ...f([.46, .2, -.12], [-.46, .2, -.12], [0, .95, 0]), ...f([.8, .42, .2], [.42, .02, 0], [.8, .42, -.2]), ...f([-.8, .42, -.2], [-.42, .02, 0], [-.8, .42, .2])], 3)); pb.computeVertexNormals();
    const paper = mesh(M.kit().add(pb, '#ffffff').add(M.cyl(.02, .02, .5, 6), '#2c2f3d', 0, .8).add(M.upright(M.slab(M.rrect(.5, .32, .03), .03, .01, 1)), '#cf412d', .27, 1.18, 0).done(), mat.paper), pg = new T.Group(); pg.add(paper); pg.position.set(.1, .86, 1.2); pg.scale.setScalar(1.35); pg.userData = { y: .86, x: .1, f: .5, sail: 1 }; stage.add(pg); act.boats.push(pg); act.wait.push(pg);
  }

  // ---------- fitting the scene to the DOM ----------
  let W = 1, H = 1, view = 'board', ppu = 40, ppuT = 40, dist = 50, shake = 0, stageRect = null;
  const ray = new T.Raycaster(), plane = new T.Plane(V(0, 1, 0), 0), dir = V(0, Math.cos(PHI), Math.sin(PHI)), vp = { enemy: [], own: [] };
  const aimCam = () => {
    cam.fov = view === 'stage' ? FOV : BFOV; const t2 = 2 * Math.tan(cam.fov * Math.PI / 360); cam.aspect = W / H;
    if (view === 'stage' && stageRect) {
      const r = stageRect, p = Math.min(r.width / 11.1, r.height / 7.5); dist = H / (p * t2);
      const a = 1.3, c = V(0, 3.15, 0); cam.position.set(0, Math.cos(a), Math.sin(a)).multiplyScalar(dist).add(c); cam.lookAt(c);
      cam.setViewOffset(W, H, W / 2 - (r.left + r.width / 2), H / 2 - (r.top + r.height / 2), W, H);
      scene.fog = scene.fog || new T.Fog('#d99f6c', 1, 2); scene.fog.near = dist * 1.02; scene.fog.far = dist * 1.02 + 34; scene.background = scene.fog.color;
    } else { cam.clearViewOffset(); dist = H / (ppu * t2); cam.position.copy(dir).multiplyScalar(dist); cam.lookAt(0, 0, 0); scene.fog = null; }
    cam.near = dist * .4; cam.far = dist * (view === 'stage' ? 5 : 1.6); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const half = view === 'stage' ? 9 : Math.max(W, H) / ppu / 2 + 1.5, s = sun.shadow.camera;
    sun.position.set(-7, view === 'stage' ? 12 : 13, view === 'stage' ? 9 : -5.5).multiplyScalar(2.2); s.left = -half; s.right = half; s.top = half; s.bottom = -half; s.near = 2; s.far = 80; s.updateProjectionMatrix();
  };
  const at = (x, y, h = 0) => { ray.setFromCamera(new T.Vector2(x / W * 2 - 1, 1 - y / H * 2), cam); plane.constant = -h; return ray.ray.intersectPlane(plane, V(0, 0, 0)) || V(0, 0, 0); };
  const depthScale = (p) => dist / Math.abs(p.clone().sub(cam.position).dot(dir)); // ~1: how much nearer/farther than the focus
  const mid = (r) => [r.left + r.width / 2, r.top + r.height / 2];
  let L = {};
  function layout(o, snap) {
    L = o; view = o.stage ? 'stage' : 'board'; stageRect = o.stage || null;
    stage.visible = view === 'stage'; mats.visible = props.visible = view === 'board'; trays.enemy.g.visible = !!o.enemy; trays.own.g.visible = !!o.own;
    if (view === 'board') {
      ppuT = Math.max(o.enemy?.width || 0, o.own?.width || 0) / OUTER; if (snap) ppu = ppuT; const keep = ppu; ppu = ppuT; aimCam();
      for (const k of ['enemy', 'own']) if (o[k]) { const [x, y] = mid(o[k]), t = trays[k], p = at(x, y - 1); t.pos.copy(p); t.sc = o[k].width / OUTER / ppuT / depthScale(p); if (snap) { t.g.position.copy(p); t.g.scale.setScalar(t.sc); } }
      for (const m of props.children) { const p = at(m.userData.at[0] * W, m.userData.at[1] * H); m.position.set(p.x, m.position.y, p.z); m.visible = W > 1000 && !o.tray; m.scale.setScalar(Math.min(1, 50 / ppuT) * 1.05); }
      for (const s of loose.values()) s.root.visible = false;
      matMesh.visible = !!o.tray;
      if (o.tray) {
        const r = o.tray.mat, p = at(...mid(r)), w = r.width / ppu, h = r.height / ppu / Math.cos(PHI); matMesh.geometry.dispose(); matMesh.geometry = M.slab(M.rrect(w, h, .35), .12, .05, 2, 6); matMesh.position.set(p.x, 0, p.z);
        for (const [n, c, sel] of o.tray.ships) { let s = loose.get(n); if (!s) { s = new Ship(n, M.OWN); loose.set(n, s); scene.add(s.root); } s.root.visible = true; const q = at(c.left + c.width / 2, c.top + c.height / 2 + 5); s.to(q.x, sel ? .42 : .12, q.z, 0, (c.width - 10) / ppu / size(n) * .97); if (snap) s.step(Infinity); }
      }
      ppu = keep; aimCam();
    } else aimCam();
    wake();
  }
  const resize = () => { W = innerWidth; H = innerHeight; R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.setSize(W, H, false); };
  function pick(cx, cy, k) { const t = trays[k], q = t.g.worldToLocal(at(cx, cy, (k === 'enemy' ? TILE : .1) * t.g.scale.x)), x = Math.floor(q.x + 5), y = Math.floor(q.z + 5); return x >= 0 && y >= 0 && x < 10 && y < 10 ? [x, y] : null; }
  function screenOf(x, y, k = 'enemy') { const p = trays[k].g.localToWorld(V(x - 4.5, TILE, y - 4.5)).project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; }
  function hold(name, cx, cy, d, off) { // ship in the fingers, floating over the table
    hand.root.visible = !!name; if (!name) return wake();
    if (hand.name !== name) { hand.name = name; hand.body.geometry = shipGeo(name, M.OWN); hand.first = true; }
    const s = trays.own.g.scale.x, p = at(cx, cy, .9).add(V(0, 0, -.1)), o = ((size(name) - 1) / 2 - off) * s; hand.to(p.x + (d === 'h' ? o : 0), .9, p.z + (d === 'v' ? o : 0), d === 'h' ? 0 : Math.PI / 2, s * 1.04); wake();
  }

  // ---------- effects: pure functions of time, so a frozen frame is just apply(t) ----------
  const FX = {
    shell: mesh(M.shellGeo(), mat.toy), star: mesh(M.starGeo(), mat.toy),
    chip: inst(M.box(.34, .07, .12, .03), std({ roughness: .7 }), 26), puff: inst(G.puff, mat.cotton, 22),
    drop: inst(new T.SphereGeometry(.12, 10, 8), std({ color: '#bfeef0', roughness: .12 }), 26), petal: inst(new T.ConeGeometry(.17, .5, 3).scale(1, 1, .25), std({ color: '#ffffff', roughness: .8 }), 18), crown: mesh(G.splash, mat.paper),
  };
  FX.all = Object.values(FX); const fxOff = () => FX.all.forEach((o) => { o.visible = false; o.parent?.remove(o); });
  let run = null;
  function fly(p, t, g = 13) { const b = p.v.y, tl = (b + Math.sqrt(b * b + 2 * g * Math.max(.01, p.p.y - .08))) / g, k = Math.min(t, tl); return [p.p.x + p.v.x * k, p.p.y + b * k - g * k * k / 2, p.p.z + p.v.z * k, k]; }
  function shot({ side, x, y, hit, sunk, before, mid: mids, after, onImpact, onSunk, onDone }) {
    const tr = trays[side], src = trays[side === 'enemy' ? 'own' : 'enemy'], r = M.rng(x * 31 + y * 7 + 5), X = x - 4.5, Z = y - 4.5, cell = V(X, TILE, Z);
    fxOff(); for (const o of FX.all) { tr.fx.add(o); o.visible = false; }
    const spray = (n, sp, up) => Array.from({ length: n }, (_, i) => { const a = i / n * 6.283 + r(), q = sp * (.5 + r() * .8); return { p: V(X, .4, Z), v: V(Math.cos(a) * q, up * (.6 + r() * .7), Math.sin(a) * q), s: .6 + r() * .8, w: 4 + r() * 10, a: r() * 6 }; });
    const chips = spray(26, 3.2, 6), drops = spray(26, 4.2, 5), petals = spray(16, 3.8, 4.2), puffs = spray(9, 1.5, .5), tv = { p: V(X, .2, Z), v: V(2.2 * (r() < .5 ? -1 : 1), 8.5, 1.6) };
    const wood = ['#2b86a0', '#237896', '#e0b27a', '#c98b4e', '#79cbd4']; for (let i = 0; i < 26; i++) FX.chip.setColorAt(i, COL.set(side === 'own' ? ['#7cc9c0', '#fff3d6', '#e0b27a', '#f5b52e', '#d2432f'][i % 5] : wood[i % 5]));
    let st = 0, shipObj = null; const sl = sunk && shipXZ(sunk), len = sunk ? size(sunk.name) : 0;
    tr.set({ ...before, last: null });
    const end = sunk ? 3.1 : 1.7;
    const apply = (t) => {
      FX.shell.visible = t < 0 && !reduced;
      if (t < 0) { const u = cl(1 + t / .85), a = tr.g.worldToLocal(src.g.localToWorld(V(0, 1, 0))), p = (q) => V(a.x + (X - a.x) * q, 1 + (cell.y - 1) * q + 4 * q * (1 - q) * Math.min(6, 2.4 + a.distanceTo(cell) * .22), a.z + (Z - a.z) * q), c = p(u), n = p(u + .02); FX.shell.position.copy(c); FX.shell.quaternion.setFromUnitVectors(V(0, 1, 0), n.sub(c).normalize()); FX.shell.scale.setScalar(1.5); return; }
      if (st === 0) { st = 1; tr.set(mids || after); tr.fxTile = side === 'enemy' && !reduced ? y * 10 + x : -1; onImpact?.(); if (!reduced && !freeze) shake = hit ? .2 : .05; }
      tr.setGrow(reduced ? 1 : t < .12 ? .01 : ease.back(cl((t - .12) / .42)) * (hit ? 1 : 1 + 2.1 * Math.max(0, 1 - Math.max(0, t - .12) / .6)));
      if (!reduced) {
        if (tr.fxTile >= 0) { const q = fly(tv, t, 15), s = cl((1.15 - t) / .3); put(tr.tiles, tr.fxTile, q[0], q[1], q[2], s, q[3] * 8, 0, q[3] * 5); }
        FX.star.visible = hit && t < .62; if (hit) { const s = ease.back(cl(t / .16)) * 1.75 * cl((.62 - t) / .2); FX.star.position.set(X, .95, Z); FX.star.rotation.set(PHI * .9, .25 + t * .5, 0); FX.star.scale.setScalar(Math.max(.001, s)); }
        FX.chip.visible = hit; FX.chip.count = hit ? 26 : 0; if (hit) chips.forEach((p, i) => { const q = fly(p, t); put(FX.chip, i, q[0], q[1], q[2], p.s * 1.15 * cl((1.6 - t) / .4), q[3] * p.w, p.a, q[3] * p.w * .7); });
        FX.drop.visible = !hit; FX.drop.count = !hit ? 26 : 0; if (!hit) drops.forEach((p, i) => { const q = fly(p, t); put(FX.drop, i, q[0], q[1], q[2], p.s * .95 * cl((1.1 - t) / .3)); });
        FX.petal.visible = !hit; FX.petal.count = !hit ? 16 : 0; if (!hit) petals.forEach((p, i) => { const q = fly(p, t, 10); put(FX.petal, i, q[0], q[1], q[2], p.s * 1.7 * cl((1.3 - t) / .3), q[3] * p.w * .6, p.a, q[3] * p.w * .5); });
        const pf = []; if (hit) puffs.forEach((p) => { const u = cl(t / 1.35), o = ease.out(u) * 1.25; pf.push([X + p.v.x * o, .5 + p.s * .5 + u * 1.5, Z + p.v.z * o, p.s * .5 * ease.out(cl(t / .22)) * (1 - u * u), p.a]); });
        if (sunk && t > 1.5) for (let i = 0; i < 13; i++) { const j = puffs[i % 9], u = cl((t - 1.5) / (1 + j.s * .3)), k = (i / 12 - .5) * (len + .5) + Math.sin(i * 5) * .2, sg = i % 2 ? 1 : -1, w = .45 + ease.out(u) * (.35 + j.s * .5); pf.push(sunk.dir === 'h' ? [sl[0] + k, .25 + u * .6, sl[1] + sg * w, j.s * .62 * (1 - u) * cl(u * 9), i] : [sl[0] + sg * w, .25 + u * .6, sl[1] + k, j.s * .62 * (1 - u) * cl(u * 9), i]); }
        if (sunk && t > 1.5) { FX.drop.visible = true; FX.drop.count = 26; drops.forEach((p, i) => { const k = (i / 25 - .5) * len, q = fly({ p: V(sunk.dir === 'h' ? sl[0] + k : sl[0], .3, sunk.dir === 'h' ? sl[1] : sl[1] + k), v: p.v }, t - 1.5); put(FX.drop, i, q[0], q[1], q[2], p.s * cl((2.6 - t) / .3)); }); }
        FX.puff.visible = pf.length > 0; FX.puff.count = Math.min(22, pf.length); pf.slice(0, 22).forEach((p, i) => put(FX.puff, i, p[0], p[1], p[2], Math.max(.001, p[3]), 0, p[4], 0));
      }
      if (sunk && st === 1 && t > .42) { st = 2; tr.set({ ...after, last: null, bare: sunk.name }); shipObj = tr.ships.get(sunk.name); shipObj.body.material = mat.toy; onSunk?.(); }
      if (st === 2 && (reduced || t > 2.2)) { st = 3; tr.set({ ...after, last: null }); }
      if (shipObj) { const up = ease.back(cl((t - .42) / .4)), tp = ease.bounce(cl((t - 1.15) / 1)); if (reduced) { shipObj.pose(1); shipObj.body.material = mat.sunk; } else { shipObj.pose(tp, (1 - up) * 1.3); shipObj.body.scale.multiplyScalar(1 + .3 * (1 - tp)); shipObj.body.position.y += .5 * Math.sin(cl((t - .42) / .8) * Math.PI) ; if (tp > .97) shipObj.body.material = mat.sunk; } }
    };
    run = { t: -.85, end, apply, done() { tr.fxTile = -1; tr.set(after); fxOff(); run = null; onDone?.(); } };
    if (reduced) run.t = -.01;
    wake(); return run;
  }
  const conf = [[inst(new T.CylinderGeometry(.2, .2, .03, 9), std({ roughness: .7 }), 120), 120], [inst(M.slab(M.starShape(.32, .14, 5), .03, 0), std({ roughness: .7 }), 46), 46]]; let cp = null, ct = -1;
  for (const [m] of conf) { m.visible = false; scene.add(m); }
  function confetti(t) { // paper punch-outs that fall and settle on the table
    if (t === null) { ct = -1; for (const [m] of conf) m.visible = false; return; }
    if (ct < 0 || !cp) { const r = M.rng(77), w = W / ppu, h = H / ppu / Math.cos(PHI), cs = ['#cf412d', '#f5b52e', '#fff6df', '#2b86a0', '#3c8f5a', '#ef7f2f', '#9a5bb0']; cp = conf.map(([m, n]) => Array.from({ length: n }, (_, i) => { m.setColorAt(i, COL.set(cs[Math.floor(r() * 7)])); return { x: (r() - .5) * w * 1.05, z: (r() - .5) * h * 1.05, d: r() * 1.7, v: 5 + r() * 3, a: r() * 6, s: .6 + r() * .6, k: r() < .4 ? .35 : 1 }; })); }
    let h = 0; for (const s of trays.own.ships.values()) if (!s.hurt) s.body.position.y = Math.abs(Math.sin(t * 4.5 + h++ * 1.3)) * .5 * cl((5.4 - t) / 1.2); // survivors hop for joy
    ct = t; conf.forEach(([m, n], j) => { m.visible = true; m.count = n; cp[j].forEach((p, i) => { const y = Math.max(.56, 17 - p.v * Math.max(0, t - p.d)), f = y > .57; put(m, i, p.x + (f ? Math.sin(y * 1.1 + p.a) * .7 : Math.sin(.56 * 1.1 + p.a) * .7), y, p.z, t < p.d ? 0 : [p.s, 1, p.s * p.k], f ? y * 1.3 + p.a : 0, p.a, f ? y : 0); }); }); wake();
  }

  // ---------- loop: full rate while something moves, shadows only redrawn then, ambient at ~30fps ----------
  let last = 0, awake = 2, odd = 0, clock = 0;
  const wake = () => { awake = 3; };
  function ambient(t) { if (view !== 'stage') return; act.waves.forEach((w, i) => { w.position.x = Math.sin(t * .7 + i * 1.9) * .13; w.position.y = .5 + Math.sin(t * .9 + i * 1.3) * .05; }); act.crank.rotation.x = t * .9; act.clouds.forEach((c, i) => { c.rotation.z = Math.sin(t * .6 + i) * .07; }); act.boats.forEach((b) => { const u = b.userData; b.position.y = u.y + Math.sin(t * 1.1 + u.f) * .07; b.rotation.z = Math.sin(t * .9 + u.f) * .06; if (u.sail) b.position.x = u.x + Math.sin(t * .35) * .9; }); }
  function draw(dt) {
    let busy = awake > 0; if (awake) awake--;
    const k = dt === Infinity ? 1 : 1 - Math.exp(-dt * 7);
    if (Math.abs(ppu - ppuT) > .02) { ppu += (ppuT - ppu) * k; aimCam(); busy = true; }
    for (const t of Object.values(trays)) { const d = t.g.position.distanceTo(t.pos) + Math.abs(t.g.scale.x - t.sc); if (d > .002) { t.g.position.lerp(t.pos, k); t.g.scale.setScalar(t.g.scale.x + (t.sc - t.g.scale.x) * k); busy = true; } if (t.g.visible) busy = t.step(dt) || busy; }
    for (const s of loose.values()) busy = s.step(dt) || busy; if (hand.root.visible) busy = hand.step(dt) || busy;
    if (run && dt !== Infinity) { run.t += dt; run.apply(run.t); if (run && run.t > run.end) run.done(); busy = true; }
    if (ct >= 0 && ct < 6 && dt !== Infinity) { confetti(ct + dt); busy = true; }
    if (shake > .004) { shake *= Math.exp(-dt * 9); cam.position.copy(dir).multiplyScalar(dist).add(V((Math.random() - .5) * shake, 0, (Math.random() - .5) * shake)); busy = true; } else if (shake) { shake = 0; aimCam(); }
    const amb = view === 'stage' && !reduced && !freeze; if (amb) ambient(clock);
    if (!busy && !(amb && (odd ^= 1))) return;
    if (busy || amb) R.shadowMap.needsUpdate = true;
    R.render(scene, cam);
  }
  function loop(now) { requestAnimationFrame(loop); const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; if (document.hidden) return; clock += dt; draw(dt); }
  if (!freeze) requestAnimationFrame(loop);
  // A lost GPU context loses the baked lighting too. The seat token restores the game, so a reload is the simple recovery.
  canvas.addEventListener('webglcontextrestored', () => location.reload());

  return {
    trays, layout, pick, screenOf, shot, confetti, wake, resize, hold, info: () => ({ ...R.info.render }),
    cast: (who) => { for (const b of act.boats) b.visible = act[who].includes(b); ambient(1.1); wake(); },
    looseWorld: (n) => { const s = loose.get(n); return s && s.root.visible ? s.root.position.clone() : null; },
    handWorld: () => hand.root.position.clone(),
    setReduced(v) { reduced = v; if (v) { shake = 0; confetti(null); } wake(); },
    stop() { if (run) { trays.enemy.fxTile = trays.own.fxTile = -1; run = null; } fxOff(); shake = 0; },
    still() { R.compile(scene, cam); draw(Infinity); wake(); draw(Infinity); },
  };
}
