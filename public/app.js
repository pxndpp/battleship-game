import { FLEET, cellsOf, randomFleet, validateFleet } from '/game.js';

const urlCode = location.pathname.match(/^\/r\/([A-Za-z0-9]{6})$/)?.[1].toUpperCase() ?? null;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const store = {
  get: (k) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k, v) => { try { localStorage.setItem(k, v); } catch {} },
  del: (k) => { try { localStorage.removeItem(k); } catch {} },
};

// ---------- i18n ----------
const I18N = {
  en: {
    title: 'Battleship', tagline: 'Play Battleship with a friend via a link.', nickname: 'Your nickname',
    create: 'Create room', join: 'Join room', joinTitle: 'Join room {n}', createTitle: 'New game',
    waitingTitle: 'Waiting for your friend…', shareHint: 'Send this link to your friend.',
    copy: 'Copy link', copied: 'Copied!', leave: 'Leave', confirmLeave: 'Leaving now counts as a loss. Leave?',
    placeTitle: 'Place your ships', placeHint: 'Tap a ship, then tap the board, or drag it. Tap a placed ship to rotate.',
    rotate: 'Rotate', orientH: 'horizontal', orientV: 'vertical', random: 'Random', reset: 'Clear', ready: 'Ready',
    readyWait: 'Waiting for your friend to place ships…', oppAway: 'Opponent disconnected, waiting up to 5 minutes.',
    yourFleet: 'Your fleet', enemyWaters: 'Enemy waters', yourTurn: 'Your turn: tap a cell to fire', oppTurn: 'Waiting for {n} to fire…',
    youWin: 'You win!', youLose: 'You lose', winForfeit: 'Your opponent left the game.', loseForfeit: 'You left or were away too long.',
    rematch: 'Rematch', rematchWait: 'Waiting for your friend to accept…', rematchOpp: 'Your friend wants a rematch!',
    roomClosed: 'Room closed.', newRoom: 'New room', full: 'This room is full.', expired: 'This room has expired. Create a new one.',
    reconnecting: 'Reconnecting…', left: 'Enemy ships left', leftN: '{n} of 5 enemy ships left',
    fxOn: 'Full effects: on', fxOff: 'Full effects: off', sunkYou: 'You sunk their {n}!', sunkThem: 'Your {n} was sunk!',
    mute: 'Mute', unmute: 'Unmute',
  },
  th: {
    title: 'เกมเรือรบ', tagline: 'เล่นเรือรบกับเพื่อนผ่านลิงก์', nickname: 'ชื่อเล่นของคุณ',
    create: 'สร้างห้อง', join: 'เข้าห้อง', joinTitle: 'เข้าห้อง {n}', createTitle: 'เกมใหม่',
    waitingTitle: 'รอเพื่อนเข้าห้อง…', shareHint: 'ส่งลิงก์นี้ให้เพื่อน',
    copy: 'คัดลอกลิงก์', copied: 'คัดลอกแล้ว!', leave: 'ออก', confirmLeave: 'ออกตอนนี้จะนับว่าแพ้ ออกไหม?',
    placeTitle: 'วางเรือของคุณ', placeHint: 'แตะเรือแล้วแตะช่องบนกระดาน หรือลากไปวาง แตะเรือที่วางแล้วเพื่อหมุน',
    rotate: 'หมุน', orientH: 'แนวนอน', orientV: 'แนวตั้ง', random: 'สุ่ม', reset: 'ล้าง', ready: 'พร้อม',
    readyWait: 'รอเพื่อนวางเรือ…', oppAway: 'เพื่อนหลุดการเชื่อมต่อ รอได้ถึง 5 นาที',
    yourFleet: 'กองเรือของคุณ', enemyWaters: 'น่านน้ำศัตรู', yourTurn: 'ตาของคุณ แตะช่องเพื่อยิง', oppTurn: 'รอ {n} ยิง…',
    youWin: 'คุณชนะ!', youLose: 'คุณแพ้', winForfeit: 'เพื่อนออกจากเกม', loseForfeit: 'คุณออกจากเกมหรือหลุดนานเกินไป',
    rematch: 'เล่นอีกตา', rematchWait: 'รอเพื่อนกดเล่นอีกตา…', rematchOpp: 'เพื่อนอยากเล่นอีกตา!',
    roomClosed: 'ห้องปิดแล้ว', newRoom: 'สร้างห้องใหม่', full: 'ห้องเต็ม', expired: 'ห้องหมดอายุ สร้างห้องใหม่ได้เลย',
    reconnecting: 'กำลังเชื่อมต่อใหม่…', left: 'เรือศัตรูที่เหลือ', leftN: 'เรือศัตรูเหลือ {n} จาก 5 ลำ',
    fxOn: 'เอฟเฟกต์เต็ม: เปิด', fxOff: 'เอฟเฟกต์เต็ม: ปิด', sunkYou: 'คุณจม {n} ของศัตรู!', sunkThem: '{n} ของคุณถูกจม!',
    mute: 'ปิดเสียง', unmute: 'เปิดเสียง',
  },
};
let lang = store.get('bs:lang') || ((navigator.language || '').toLowerCase().startsWith('th') ? 'th' : 'en');
const t = (k, p = {}) => (I18N[lang][k] ?? k).replace(/\{(\w+)\}/g, (_, n) => p[n] ?? '');
const ICON = (off) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 18.5v-13L7.500 9.500z" fill="currentColor"/>${off ? '<path d="M16 9.500l5 5M21 9.500l-5 5"/>' : '<path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>'}</svg>`;
// side profiles, told apart by length only (order matches FLEET)
const PROFILE = ['M1 12h98l-5 7H8zM8 8h84v4H8zM55 3h14v5H55zM60 0h4v3h-4z', 'M1 12h78l-7 7H7zM12 8h12v4H12zM24 9h5v2h-5zM32 4h14v8H32zM36 0h6v4h-6zM50 6h7v6h-7zM62 8h10v4H62zM71 9h6v2h-6z', 'M1 12h58l-6 7H6zM20 5h12v7H20zM24 0h3v5h-3zM36 6h5v6h-5zM44 8h8v4h-8zM8 9h8v3H8z', 'M8 10h46q6 4.500 0 9H8Q-2 14.500 8 10zM26 4h12v6H26zM34 0h2.500v4H34z', 'M1 12h38l-5 7H6zM10 5h7v7h-7zM20 8h10v4H20z'];

const SPARK = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M10 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM18.500 14l1 2.500 2.500 1-2.500 1-1 2.500-1-2.500-2.500-1 2.500-1z"/></svg>';

// ---------- sound (synth, no assets) ----------
let ac;
const muted = () => store.get('bs:mute') === '1';
document.addEventListener('pointerdown', () => { try { ac ||= new AudioContext(); ac.resume(); } catch {} });
function tone(freq, dur, { type = 'sine', at = 0, vol = 0.15, to } = {}) {
  const o = ac.createOscillator(), g = ac.createGain(), s = ac.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(freq, s);
  if (to) o.frequency.exponentialRampToValueAtTime(to, s + dur);
  g.gain.setValueAtTime(vol, s); g.gain.exponentialRampToValueAtTime(0.001, s + dur);
  o.connect(g).connect(ac.destination); o.start(s); o.stop(s + dur);
}
function noise(dur, vol = 0.25) {
  const n = ac.sampleRate * dur, buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ac.createBufferSource(), g = ac.createGain();
  g.gain.value = vol; src.buffer = buf; src.connect(g).connect(ac.destination); src.start();
}
function sound(kind) {
  if (muted() || !ac) return;
  try {
    if (kind === 'hit') { noise(0.3); tone(120, 0.3, { type: 'square', to: 40, vol: 0.2 }); }
    else if (kind === 'miss') tone(500, 0.25, { to: 150, vol: 0.12 });
    else if (kind === 'sunk') [440, 330, 220].forEach((f, i) => tone(f, 0.25, { type: 'sawtooth', at: i * 0.18, vol: 0.12 }));
    else if (kind === 'win') [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, { at: i * 0.14 }));
    else if (kind === 'lose') [392, 330, 262].forEach((f, i) => tone(f, 0.35, { type: 'triangle', at: i * 0.22 }));
  } catch {}
}

// ---------- effects setting: follows the OS until the player chooses ----------
const osCalm = matchMedia('(prefers-reduced-motion: reduce)');
const calm = () => { const v = store.get('bs:fx'); return v === null ? osCalm.matches : v === '0'; };
function applyCalm() { document.body.classList.toggle('calm', calm()); world?.setReduced(calm()); labels(); }

// ---------- state ----------
let world = null, S = null, focus = 'enemy', lastSeq = null;
const later = (f, ms) => setTimeout(f, ms);

// ---------- layout ----------
const rect = (el) => { const r = el.getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; };
const screen = () => document.body.dataset.screen;
function relayout(snap = false) {
  if (!world) return;
  const s = screen();
  if (['home', 'waiting', 'msg'].includes(s)) world.layout({ stage: rect($(`#${s} .stage`)) }, snap);
  else if (s === 'placing') world.layout({ own: rect($('#pboard')), tray: $('#tray').hidden ? null : { mat: rect($('#tray')), ships: $$('.tship:not(.used)').filter((e) => e.dataset.ship !== drag?.name || !drag.moved).map((e) => [e.dataset.ship, rect(e), e.classList.contains('sel')]) } }, snap);
  else if (s === 'play') world.layout({ enemy: rect($('#tboard')), own: rect($('#oboard')) }, snap);
}

// ---------- views ----------
function labels() {
  document.documentElement.lang = lang; document.title = t('title');
  $$('[data-i18n]').forEach((e) => { e.textContent = t(e.dataset.i18n); });
  const tool = (id, html, label) => { $(id).innerHTML = html; $(id).setAttribute('aria-label', label); $(id).title = label; };
  tool('#lang', lang === 'th' ? 'EN' : 'ไทย', lang === 'th' ? 'English' : 'ภาษาไทย');
  tool('#mute', ICON(muted()), t(muted() ? 'unmute' : 'mute'));
  tool('#fx', SPARK, t(calm() ? 'fxOff' : 'fxOn')); $('#fx').setAttribute('aria-pressed', !calm());
  $('#homeTitle').textContent = urlCode ? t('joinTitle', { n: urlCode }) : t('createTitle'); $('#homeBtn').textContent = t(urlCode ? 'join' : 'create');
  $('#copy').textContent = t('copy'); $('#rotate').textContent = `${t('rotate')}: ${t(orient === 'h' ? 'orientH' : 'orientV')}`;
  $('#pboard').setAttribute('aria-label', t('placeHint')); $('#tboard').setAttribute('aria-label', t('enemyWaters'));
  if ($('#msgText').dataset.key) $('#msgText').textContent = t($('#msgText').dataset.key);
  if (screen() === 'play') playText();
}
const fromCells = (s) => ({ name: s.name, x: Math.min(...s.cells.map((c) => c[0])), y: Math.min(...s.cells.map((c) => c[1])), dir: s.cells[0][1] === s.cells[1][1] ? 'h' : 'v', sunk: true });
const ringFor = (by) => S.last && S.last.by === by && S.phase !== 'over' ? [S.last.x, S.last.y] : null;
const goneNames = () => new Set(S.oppSunk.map((s) => s.name));
const enemyView = () => { const gone = goneNames(); return { shots: S.outgoing, last: ringFor(S.seat), ships: [...S.oppSunk.map(fromCells), ...(S.phase === 'over' ? S.reveal.filter((s) => !gone.has(s.name)) : [])] }; };
const ownView = () => { const h = new Set(S.incoming.filter((s) => s[2]).map(([x, y]) => `${x},${y}`)); return { shots: S.incoming, last: ringFor(1 - S.seat), ships: S.myFleet.map((s) => ({ ...s, sunk: cellsOf(s).every((c) => h.has(String(c))) })) }; };
let secret = null; // a ship sunk by the shot still in the air: the text must not announce it early
function playText() {
  const over = S.phase === 'over' && !busy, won = S.winner === S.seat, mine = S.myTurn && !busy, p = $('#play');
  p.dataset.turn = over ? 'over' : mine ? 'me' : 'opp'; p.dataset.won = won ? 1 : 0; p.dataset.focus = focus;
  $('#turn').textContent = !S.oppConnected && !busy ? t('oppAway') : mine ? t('yourTurn') : t('oppTurn', { n: S.names[1] });
  $('#tboard').classList.toggle('live', mine && !over);
  const gone = goneNames(); gone.delete(secret);
  $('#enemy').innerHTML = FLEET.map((s, i) => `<div class="es${gone.has(s.name) ? ' sunk' : ''}" style="--n:${s.size}"><svg viewBox="0 0 ${s.size * 20} 20" preserveAspectRatio="none" fill="currentColor"><path d="${PROFILE[i]}"/></svg></div>`).join('');
  $('#enemy').setAttribute('aria-label', t('leftN', { n: 5 - gone.size }));
  $('#leavePlay').textContent = t(over && S.closed ? 'newRoom' : 'leave');
  $('#rematch').hidden = !over || S.closed; $('#rematch').disabled = S.rematch[0];
  if (!over) return;
  $('#overTitle').textContent = t(won ? 'youWin' : 'youLose');
  $('#overSub').textContent = S.reason === 'forfeit' ? t(won ? 'winForfeit' : 'loseForfeit') : S.closed ? t('roomClosed') : S.rematch[0] ? t('rematchWait') : S.rematch[1] ? t('rematchOpp') : S.oppConnected ? '' : t('oppAway');
}
let toastId; const toast = (s) => { const e = $('#toast'); e.textContent = s; e.classList.add('show'); clearTimeout(toastId); toastId = setTimeout(() => e.classList.remove('show'), 2200); };

// ---------- placing ----------
let fleet = [], selected = 'Carrier', orient = 'h', drag = null, locked = false, kb = null, from = {};
const fits = (s, others) => { const u = new Set(others.flatMap(cellsOf).map(String)); return cellsOf(s).every(([x, y]) => x >= 0 && y >= 0 && x < 10 && y < 10 && !u.has(`${x},${y}`)); };
const nextUnplaced = () => FLEET.find((s) => !fleet.some((f) => f.name === s.name))?.name ?? null;
function renderPlacing(snap) {
  world.trays.own.set({ ships: fleet.map((s) => ({ ...s, from: from[s.name] })) }); from = {};
  $('#tray').hidden = $('#placeBtns').hidden = locked; $('#placeStatus').hidden = !locked && S.oppConnected; $('#placeStatus').textContent = t(S.oppConnected ? 'readyWait' : 'oppAway');
  if (!$('#tray').children.length) $('#tray').innerHTML = FLEET.map((s) => `<button type="button" class="tship" data-ship="${s.name}" style="--n:${s.size}" aria-label="${s.name} (${s.size})"></button>`).join('');
  $$('.tship').forEach((e) => { const u = fleet.some((f) => f.name === e.dataset.ship); e.classList.toggle('used', u); e.disabled = u; const on = !u && selected === e.dataset.ship; e.classList.toggle('sel', on); e.setAttribute('aria-pressed', on); });
  $('#ready').disabled = !!validateFleet(fleet); labels(); relayout(snap);
}
const keepFrom = () => { for (const s of FLEET) { const p = world.looseWorld(s.name); if (p && !fleet.some((f) => f.name === s.name)) from[s.name] = p; } };
const bad = (s) => { world.trays.own.pads(cellsOf(s), false); world.wake(); later(() => { world.trays.own.pads([], true); world.wake(); }, 420); };
const lift = (e) => e.pointerType === 'touch' ? rect($('#pboard')).width / 11 : 0; // keep the ship visible above a finger
const candidate = (e, d) => { const c = world.pick(e.clientX, e.clientY - lift(e), 'own'); return c && { name: d.name, x: d.dir === 'h' ? c[0] - d.off : c[0], y: d.dir === 'h' ? c[1] : c[1] - d.off, dir: d.dir }; };
document.addEventListener('pointerdown', (e) => {
  if (screen() !== 'placing' || locked || drag || e.button > 0) return;
  const b = { id: e.pointerId, sx: e.clientX, sy: e.clientY }, ts = e.target.closest('.tship');
  if (ts && !ts.disabled) drag = { ...b, name: ts.dataset.ship, off: Math.floor((FLEET.find((s) => s.name === ts.dataset.ship).size - 1) / 2), dir: orient };
  else if (e.target.closest('#pboard')) {
    const c = world.pick(e.clientX, e.clientY, 'own'); if (!c) return;
    const s = fleet.find((q) => cellsOf(q).some((k) => String(k) === String(c)));
    drag = s ? { ...b, name: s.name, off: s.dir === 'h' ? c[0] - s.x : c[1] - s.y, dir: s.dir, orig: s } : { ...b, tap: c };
  }
});
document.addEventListener('pointermove', (e) => {
  if (!drag || drag.tap || e.pointerId !== drag.id) return;
  if (!drag.moved) { if (Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 7) return; drag.moved = true; if (drag.orig) fleet = fleet.filter((s) => s !== drag.orig); renderPlacing(); }
  const c = candidate(e, drag); world.hold(drag.name, e.clientX, e.clientY - lift(e), drag.dir, drag.off);
  world.trays.own.pads(c ? cellsOf(c) : [], c && fits(c, fleet)); world.wake();
});
function endDrag(e, cancel) {
  if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; world.trays.own.pads([], true);
  if (d.moved) {
    const c = !cancel && candidate(e, d); from[d.name] = world.handWorld(); world.hold(null);
    if (c && fits(c, fleet)) { fleet.push(c); if (selected === c.name || !selected) selected = nextUnplaced(); } else { if (d.orig) fleet.push(d.orig); if (c) bad(c); }
  } else if (cancel) { /* nothing moved */ } else if (d.tap) placeAt(...d.tap);
  else if (d.orig) turn(d.orig);
  else selected = d.name;
  renderPlacing();
}
function turn(s) { const o = fleet.filter((q) => q !== s), n = { ...s, dir: s.dir === 'h' ? 'v' : 'h' }; if (fits(n, o)) fleet = [...o, n]; else bad(n); }
function placeAt(x, y) { if (!selected) return; const c = { name: selected, x, y, dir: orient }; if (fits(c, fleet)) { keepFrom(); fleet.push(c); selected = nextUnplaced(); } else bad(c); }
document.addEventListener('pointerup', (e) => endDrag(e, false)); document.addEventListener('pointercancel', (e) => endDrag(e, true));
$('#rotate').onclick = () => { orient = orient === 'h' ? 'v' : 'h'; labels(); };
$('#random').onclick = () => { keepFrom(); fleet = randomFleet(); selected = null; renderPlacing(); };
$('#reset').onclick = () => { fleet = []; selected = 'Carrier'; renderPlacing(); };
$('#ready').onclick = () => { if (!validateFleet(fleet)) send({ t: 'place', fleet }); };
$('#tray').addEventListener('click', (e) => { const b = e.target.closest('.tship'); if (b && e.detail === 0) { selected = b.dataset.ship; renderPlacing(); $(`.tship[data-ship=${selected}]`).focus(); } }); // keyboard select

// ---------- play ----------
let busy = false, sent = false; // busy: a shot is playing; sent: our shot is on its way to the server
const canFire = (c) => c && S?.myTurn && S.phase === 'playing' && !busy && !sent && !S.outgoing.some(([x, y]) => x === c[0] && y === c[1]);
const aim = (c, down = false) => { const tr = world.trays.enemy; tr.aim = canFire(c) ? c : null; tr.down = down; world.wake(); };
const tb = $('#tboard');
tb.addEventListener('pointermove', (e) => { if (screen() === 'play') aim(world.pick(e.clientX, e.clientY, 'enemy'), e.buttons > 0); });
tb.addEventListener('pointerdown', (e) => { if (e.button > 0 || !world) return; tb.setPointerCapture(e.pointerId); aim(world.pick(e.clientX, e.clientY, 'enemy'), true); });
tb.addEventListener('pointerup', (e) => { const c = world.pick(e.clientX, e.clientY, 'enemy'); if (canFire(c)) fire(...c); aim(null); });
tb.addEventListener('pointerleave', () => world && aim(null)); tb.addEventListener('pointercancel', () => aim(null));
for (const b of [tb, $('#pboard')]) b.addEventListener('keydown', (e) => {
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], pl = b.id === 'pboard';
  if (d) { kb = kb ? [Math.min(9, Math.max(0, kb[0] + d[0])), Math.min(9, Math.max(0, kb[1] + d[1]))] : [4, 4]; } else if (pl && e.key.toLowerCase() === 'r') $('#rotate').click(); else if (!kb || (e.key !== 'Enter' && e.key !== ' ')) return;
  e.preventDefault();
  if (!pl) { if (d) aim(kb); else if (canFire(kb)) { fire(...kb); aim(null); } return; }
  if (locked) return;
  if (!d && e.key.toLowerCase() !== 'r') { const s = fleet.find((q) => cellsOf(q).some((k) => String(k) === String(kb))); s ? turn(s) : placeAt(...kb); renderPlacing(); }
  const g = kb && selected && { name: selected, x: kb[0], y: kb[1], dir: orient }; world.trays.own.pads(g ? cellsOf(g) : kb ? [kb] : [], !g || fits(g, fleet)); world.wake();
});

const fire = (x, y) => { sent = true; send({ t: 'fire', x, y }); };

// The state already holds the result; play the shot that led to it, then settle.
function playShot() {
  const L = S.last, mine = L.by === S.seat, name = L.sunk, key = mine ? 'outgoing' : 'incoming';
  busy = true; secret = mine ? name : null; focus = mine ? 'enemy' : 'own'; playText(); relayout();
  const after = { ...(mine ? enemyView() : ownView()), last: [L.x, L.y] };
  if (mine) after.ships = after.ships.filter((s) => s.sunk); // on the winning shot, reveal only when the game is settled
  const before = mine ? after.ships.filter((s) => s.name !== name) : after.ships.map((s) => s.name === name ? { ...s, sunk: false } : s);
  const other = mine ? 'own' : 'enemy'; world.trays[other].set({ ...(mine ? ownView() : enemyView()), ...(S.phase === 'over' && !mine ? { ships: S.oppSunk.map(fromCells) } : {}) });
  world.shot({
    side: mine ? 'enemy' : 'own', x: L.x, y: L.y, hit: L.result === 'hit', sunk: name ? after.ships.find((s) => s.name === name) : null,
    before: { shots: S[key].filter(([x, y]) => x !== L.x || y !== L.y), ships: before }, mid: { shots: S[key], ships: before, grow: [L.x, L.y] }, after: { ...after, grow: [L.x, L.y] },
    onImpact() { sound(L.result); },
    onSunk() { secret = null; sound('sunk'); toast(t(mine ? 'sunkYou' : 'sunkThem', { n: name })); playText(); },
    onDone() { later(() => { busy = false; secret = null; settle(S.phase === 'over'); next(); }, S.phase === 'over' ? 600 : 350); },
  });
}
function settle(ended) {
  focus = S.phase === 'over' || S.myTurn ? 'enemy' : 'own';
  world.trays.enemy.set(enemyView()); world.trays.own.set(ownView()); playText(); relayout();
  if (!ended) return;
  const won = S.winner === S.seat; sound(won ? 'win' : 'lose'); if (won && !calm()) world.confetti(0);
}

// ---------- incoming states: shown one at a time so a quick reply never cuts an animation short ----------
const queue = [];
function next() {
  if (busy || !queue.length) return;
  apply(queue.length > 2 ? queue.splice(0).at(-1) : queue.shift()); // far behind (hidden tab): jump to the newest
  next();
}
function enter(s) {
  if (screen() === s) return;
  document.body.dataset.screen = s; drag = null; kb = null; sent = false;
  world.stop(); world.confetti(null); world.hold(null); world.trays.own.pads([], true); world.trays.own.set({}); world.trays.enemy.set({}); aim(null);
  if (s === 'msg') world.cast('home'); else if (s === 'waiting') world.cast('wait');
  scrollTo(0, 0); relayout(true);
}
function apply(m) {
  const fresh = lastSeq !== null && m.seq !== lastSeq, was = S?.phase;
  lastSeq = m.seq; sent = false;
  S = { outgoing: [], incoming: [], oppSunk: [], reveal: [], ...m, myFleet: m.myFleet ?? [] }; // a forfeit while placing has no game data
  $('#conn').hidden = true;
  if (S.phase === 'waiting') { $('#link').value = `${location.origin}/r/${S.code}`; enter('waiting'); }
  else if (S.phase === 'placing') {
    if (was !== 'placing') { fleet = []; selected = 'Carrier'; orient = 'h'; }
    if (S.youReady) { if (drag) { drag = null; world.hold(null); world.trays.own.pads([], true); } fleet = S.myFleet; }
    locked = S.youReady; const first = screen() !== 'placing'; enter('placing'); renderPlacing(first);
  } else {
    const first = screen() !== 'play'; enter('play');
    if (fresh && S.last && !document.hidden) playShot();
    else { settle(fresh && S.phase === 'over'); if (first) relayout(true); }
  }
}

// ---------- connection ----------
let ws, code = null, token = null, leaving = false, fatal = false;
const send = (m) => ws && ws.readyState === 1 && ws.send(JSON.stringify(m));
function connect(onopen) {
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}`);
  ws.onopen = onopen;
  ws.onmessage = (e) => onMsg(JSON.parse(e.data));
  ws.onclose = () => {
    sent = false;
    if (leaving || fatal || !code || !token) return;
    $('#conn').hidden = false;
    setTimeout(() => connect(() => send({ t: 'join', code, token })), 2000);
  };
}
function onMsg(m) {
  if (m.t === 'joined') {
    code = m.code; token = m.token; store.set('bs:' + code, token);
    if (location.pathname !== '/r/' + code) history.replaceState(null, '', '/r/' + code);
  } else if (m.t === 'state') { queue.push(m); next(); }
  else if (m.t === 'left') { leaving = true; store.del('bs:' + code); location.href = '/'; }
  else if (m.t === 'error') {
    sent = false;
    if (m.code === 'expired' || m.code === 'full') {
      fatal = true; if (code) store.del('bs:' + code); ws.close();
      $('#msgText').dataset.key = m.code; $('#conn').hidden = true; queue.length = 0; world.stop(); busy = false; enter('msg'); labels();
    } else if (m.code === 'bad-name') $('#name').focus();
  }
}

// ---------- controls ----------
$('#name').value = store.get('bs:name') || '';
$('#homeForm').onsubmit = async (e) => {
  e.preventDefault();
  const name = $('#name').value.trim(); if (!name) return;
  store.set('bs:name', name); $('#homeBtn').disabled = true; await booted; // the scene may still be loading
  connect(() => send(urlCode ? { t: 'join', code: urlCode, name } : { t: 'create', name }));
  ws.addEventListener('close', () => { $('#homeBtn').disabled = false; });
};
$('#copy').onclick = async () => {
  $('#link').select(); try { await navigator.clipboard.writeText($('#link').value); } catch { document.execCommand('copy'); }
  $('#copy').textContent = t('copied'); setTimeout(() => { $('#copy').textContent = t('copy'); }, 1500);
};
$('#lang').onclick = () => { lang = lang === 'th' ? 'en' : 'th'; store.set('bs:lang', lang); labels(); if (screen() === 'placing') renderPlacing(); else relayout(); };
$('#mute').onclick = () => { store.set('bs:mute', muted() ? '0' : '1'); labels(); };
$('#fx').onclick = () => { store.set('bs:fx', calm() ? '1' : '0'); applyCalm(); toast($('#fx').title); };
osCalm.addEventListener('change', applyCalm);
$('#rematch').onclick = () => send({ t: 'rematch' });
$$('.leave').forEach((b) => { b.onclick = () => {
  if (S && (S.phase === 'placing' || S.phase === 'playing') && !confirm(t('confirmLeave'))) return;
  if (!ws || ws.readyState !== 1) { location.href = '/'; return; }
  send({ t: 'leave' });
}; });

// ---------- boot ----------
async function boot() {
  try { const { createWorld } = await import('/world.js'); world = createWorld($('#gl'), { reduced: calm(), freeze: false }); }
  catch (e) { console.info('3D unavailable, using flat boards:', e.message); const { createFlat } = await import('/flat.js'); world = createFlat(); }
  world.resize(); world.cast('home'); relayout(true);
  addEventListener('resize', () => { world.resize(); relayout(true); }); addEventListener('scroll', () => relayout(true), { passive: true });
  const ro = new ResizeObserver(() => relayout()); $$('.slot, #tray').forEach((e) => ro.observe(e));
}
applyCalm();
const booted = boot();
const saved = urlCode && store.get('bs:' + urlCode);
if (saved) { $('#homeBtn').disabled = true; code = urlCode; token = saved; booted.then(() => connect(() => send({ t: 'join', code, token }))); }
else if (urlCode) $('#name').focus();
