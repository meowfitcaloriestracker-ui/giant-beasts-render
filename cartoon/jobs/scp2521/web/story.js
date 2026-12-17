// SCP-2521 "the one you must not name" — EP15 (horror). Master = TH.
import { CH, LN, TOTAL as TT } from './tm.js';
export const FPS = 30, TOTAL = TT, DECK = 0;
const NL = LN.length;
const c = (l, k) => CH[l][Math.min(k, CH[l].length - 1)][0];
const ls = (l) => (l <= 0 ? 0 : l >= NL ? TOTAL : LN[l][0] - 3);
const IDS = ['hook', 'name', 'body', 'walls', 'info', 'write', 'speak', 'gone', 'laser', 'tear', 'pics', 'end'];
const B = IDS.map((id, i) => (i === 0 ? 0 : ls(i)));
export const SHOTS = IDS.map((id, i) => ({ id, a: B[i], b: (i + 1 < IDS.length ? B[i + 1] : TOTAL) - 1, L: i }));
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t, lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const base = { sunDisc: '#000000', sat: 1.0, gain: '#ffffff', lift: '#000000', waterDeep: '#1f4f7a', waterShal: '#3f7fa8', glint: '#dfefff' };
export const LIGHTS = {
  room: { ...base, az: 120, el: 60, sky: '#c8b8a0', ground: '#2a2420', hemi: 0.62, sun: '#ffe0b0', sunI: 0.35, fog: '#14110e', fogNear: 6, fogFar: 22, skyTop: '#08070a', skyHor: '#14110e', vig: 0.74, shadowExt: 8, sat: 0.85, cardTint: '#e8d8c0' },
  dark: { ...base, az: 120, el: 60, sky: '#7080a8', ground: '#0a0a10', hemi: 0.4, sun: '#90a0d0', sunI: 0.15, fog: '#06070c', fogNear: 4, fogFar: 18, skyTop: '#020204', skyHor: '#06070c', vig: 0.84, shadowExt: 8, sat: 0.75, cardTint: '#8890a8' },
  arena: { ...base, az: 140, el: 70, sky: '#d0d8e4', ground: '#4a4c50', hemi: 1.0, sun: '#f4f6ff', sunI: 1.2, fog: '#1c1e24', fogNear: 22, fogFar: 60, skyTop: '#0e1014', skyHor: '#1c1e24', vig: 0.55, shadowExt: 12, sat: 0.95 },
};
const JS = () => [[LN[0][1] - 8, 14, 'hook'], [c(5, 1) - 1, 12, 'write'], [TOTAL - 16, 16, 'end']];
export const jsAt = (f) => { for (const j of JS()) if (f >= j[0] && f < j[0] + j[1]) return { k: f - j[0], n: j[1], kind: j[2] }; return null; };
const LIGHT = (S) => ({ laser: 'arena', tear: 'arena', gone: 'dark' }[S.id] || 'room');
export const lightFor = (S, f) => { const L = { ...LIGHTS[LIGHT(S, f)] }; const J = jsAt(f);
  if (J) { L.gain = '#ffc8b0'; L.sat = 0.7; L.vig = 0.88; L.hemi = Math.max(L.hemi, 0.6); L.cardTint = '#ffffff'; }
  return L; };
const QX = 5000, AR = -60;
const Q = (x, y, z) => [QX + x, y, z];
const sub = (a, b) => a.map((v, i) => v - b[i]), addv = (a, b) => a.map((v, i) => v + b[i]), mul = (a, k) => a.map((v) => v * k), norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
const S9 = 0.88;   // entity scale (~2.5 m)
const ent = (x, z, o = {}) => ({ x: QX + x, z, ry: 0, walk: null, s: S9, ...o });
const PAPER = Q(0.45, 0.82, -1.1);
export const worldAt = (f) => {
  const S = shotAt(f), C = camAt(f); const k = f - S.a;
  const u = (a, b) => smooth((f - a) / Math.max(1, b - a));
  const flick = (n) => (((f * 7919) % 97) < n ? 0.25 : 1);
  const W = { room: true, e: [], paper: 't', write: 1, writing: false, paperGone: false, lamp: 2.2, ceil: 1.6, laser: null, name: null };
  let croc = { x: 400 };
  switch (S.id) {
    case 'hook': W.write = 0.6; W.writing = f < c(0, 1); W.ceil = 1.6 * flick(f >= c(0, 1) ? 8 : 0);
      if (f >= c(0, 2) - 4) W.e = [ent(-0.9, -3.7, { op: u(c(0, 2) - 4, c(0, 2) + 10) * 0.9, ry: 0.2, tilt: 0.3 })]; break;
    case 'name': W.write = 0.6; break;
    case 'body': W.e = [ent(-1.5, -2.6, { ry: 0.35, tilt: 0.15 * Math.sin(f * 0.03), look: 0.2 * Math.sin(f * 0.02) })]; W.lamp = 1.4; break;
    case 'walls': { const t = u(S.a + 2, ls(4) - 8); W.e = [ent(lerp(-6.4, -2.6, t), -1.2, { ry: Math.PI / 2, walk: t < 1 ? f * 0.12 : null, op: 1 })]; W.lamp = 1.6; break; }
    case 'info': W.e = [ent(-2.6, -1.4, { ry: 1.0, look: lerp(0, 0.5, u(c(4, 1), c(4, 1) + 20)), tilt: 0.2 })]; W.write = 0.8; break;
    case 'write': { W.writing = f < c(5, 1); W.write = lerp(0.1, 0.7, u(S.a, c(5, 1))); const t1 = c(5, 1), t2 = c(5, 2), t3 = ls(6) - 14;
      if (f >= t1) { const op = f < t3 ? Math.min(1, (f - t1 + 1) / 3) : 1 - u(t3, t3 + 10); W.e = [ent(1.5, -2.0, { ry: -0.9, reach: f >= t2 - 8 ? 1 : 0.5, grab: f >= t2 ? 1 : 0, op, tilt: -0.2 })];
        if (f >= t2) W.e[0].wrap = [PAPER[0], 0.8, PAPER[2], 0.06, u(t2, t2 + 10), 0.6]; if (f >= t3) W.paperGone = true; } break; }
    case 'speak': { W.write = 0; const t1 = c(6, 1), t2 = c(6, 2), t3 = ls(7) - 12; const P = Q(-1.2, 0, 0.2);
      if (f >= t1 - 2) { const op = f < t3 ? Math.min(1, (f - t1 + 3) / 3) : 1 - u(t3, t3 + 10); W.e = [ent(-1.25, -0.5, { ry: 0.1, reach: 1, grab: f >= t1 + 8 ? 1 : 0, op })];
        if (f >= t1 + 6) W.e[0].wrap = [P[0], 0.2, P[2], 1.6, u(t1 + 6, t2), 1.3]; } break; }
    case 'gone': W.write = 0; W.paperGone = true; W.lamp = 0.9 * flick(10); W.ceil = 0.6 * flick(20); break;
    case 'laser': { W.room = false; croc = { x: AR, z: -2, ry: 0, roar: 0.3 + 0.3 * Math.sin(f * 0.1), look: 0.1 * Math.sin(f * 0.04) }; const t = u(c(8, 1) - 6, ls(9) - 4);
      W.laser = [AR - 0.85 + 1.7 * t, 1.5, -2.4, f >= c(8, 0) + 8 ? t + 0.001 : 0]; W.name = [AR, 1.5, -2.4, t, false]; break; }
    case 'tear': { W.room = false; const t1 = c(9, 0) + 12, t2 = c(9, 1), t3 = ls(10) - 12; croc = { x: AR, z: -2, ry: 0, roar: f >= t2 ? 1 : 0.4, bite: f >= t2 ? 0.3 * Math.sin(f * 0.3) : 0, look: 0.2 * Math.sin(f * 0.1) };
      W.name = [AR, 1.5, -2.4, 1, f >= t2 + 4];
      if (f >= t1) { const op = f < t3 ? Math.min(1, (f - t1 + 1) / 3) : 1 - u(t3, t3 + 10); W.e = [{ x: AR + 1.6, y: 0, z: -2.3, ry: -Math.PI / 2, walk: null, s: S9, reach: 1, grab: f >= t2 ? 1 : 0.3, op }];
        if (f >= t2) W.e[0].wrap = [AR + 0.3, 1.55, -2.4, 0.2, u(t2, t2 + 8), 0.9]; } break; }
    case 'pics': W.e = [ent(0.2, -3.5, { ry: Math.PI, tilt: 0.45 * Math.sin(f * 0.06), look: 0.25 * Math.sin(f * 0.035) })]; W.write = 0.5; break;
    case 'end': W.writing = f < c(11, 2) + 10; W.write = lerp(0.1, 0.9, u(S.a, TOTAL - 16)); W.ceil = 1.6 * (f >= c(11, 2) ? flick(25) : 1); W.lamp = 2.2 * (f >= c(11, 2) ? flick(15) : 1); break;
  }
  const J = jsAt(f);
  if (J) { const fw = norm(sub(C.look, C.pos)), hz = norm([fw[0], 0, fw[2]]); const dist = lerp(2.8, 1.7, smooth(J.k / 5)); const p = addv(C.pos, mul(hz, dist));
    W.e[2] = { x: p[0], y: C.pos[1] - 2.55, z: p[2], ry: face(p[0], p[2], C.pos[0], C.pos[2]), walk: null, reach: 1, grab: 0, tilt: 0.25, s: 1, op: 1 }; W.lamp = 3.5; W.ceil = 2.5; }
  return { blob: { x: 400 }, croc, eat: -1, hearts: null, zzz: null, ha: null, spark: null, wave: -1, waveAt: [0, -50, 0], lamp: 1, bedLamp: 0, acid: 0,
    site: false, gg: false, swing: 0, drones: null, slash: null, blast: null, ash: null, ggI: 0, sea: false, levi: {}, head: null, ship: null, birds: null, wall: null,
    store: null, ext: false, v610: null, lake: false, q2521: (W.room || W.laser || W.name || W.e.length) ? W : null };
};
const K = (f, pos, look, fov = 46, roll = 0) => ({ f, pos, look, fov, roll });
const camKeys = () => ({
  hook: [K(0, Q(0.9, 1.55, 2.6), Q(0.5, 1.15, -1.6), 44), K(c(0, 2) - 6, Q(0.8, 1.5, 1.9), Q(0.5, 1.2, -1.8), 42), K(c(0, 2) + 2, Q(0.6, 1.5, 1.8), Q(-0.4, 1.7, -3.2), 46), K(ls(1) - 1, Q(0.5, 1.5, 1.5), Q(-0.6, 1.9, -3.5), 44)],
  name: [K(ls(1), Q(0.2, 2.0, -1.2), Q(0.2, 2.0, -4.8), 46), K(ls(2) - 1, Q(0.2, 2.0, -2.4), Q(0.2, 2.0, -4.8), 42)],
  body: [K(ls(2), Q(-0.9, 0.35, 0.4), Q(-1.5, 0.35, -2.6), 50), K(c(2, 1), Q(-0.9, 0.9, 0.3), Q(-1.5, 1.6, -2.6), 50), K(ls(3) - 1, Q(-0.9, 1.2, 0.2), Q(-1.5, 2.3, -2.6), 50)],
  walls: [K(ls(3), Q(-0.6, 1.5, 3.2), Q(-4.6, 1.4, -1.2), 46), K(ls(4) - 1, Q(-0.8, 1.5, 2.8), Q(-3.0, 1.5, -1.2), 46)],
  info: [K(ls(4), Q(2.0, 1.6, 1.6), Q(-1.6, 1.6, -1.4), 46), K(ls(5) - 1, Q(1.8, 1.6, 1.2), Q(-1.2, 1.4, -1.3), 44)],
  write: [K(ls(5), Q(0.9, 1.8, 1.2), Q(0.5, 1.0, -1.4), 42), K(c(5, 1) - 1, Q(0.85, 1.75, 1.0), Q(0.5, 1.0, -1.5), 40), K(c(5, 1), Q(0.9, 1.7, 1.4), Q(1.0, 1.6, -1.8), 46), K(ls(6) - 1, Q(0.9, 1.6, 1.3), Q(0.7, 1.2, -1.5), 46)],
  speak: [K(ls(6), Q(0.9, 1.6, 3.4), Q(-1.2, 1.2, 0.1), 46), K(ls(7) - 1, Q(0.6, 1.5, 3.0), Q(-1.2, 1.3, 0.0), 44)],
  gone: [K(ls(7), Q(2.2, 1.7, 2.8), Q(0, 0.9, -2), 46), K(ls(8) - 1, Q(1.4, 1.6, 2.0), Q(0.3, 0.9, -1.3), 44)],
  laser: [K(ls(8), [AR + 4.5, 3.4, 3.5], [AR, 1.3, -2.4], 46), K(ls(9) - 1, [AR + 2.6, 2.8, 1.5], [AR, 1.4, -2.4], 42)],
  tear: [K(ls(9), [AR + 3.0, 2.4, 2.4], [AR + 0.6, 1.6, -2.4], 46), K(ls(10) - 1, [AR + 2.4, 2.2, 1.8], [AR + 0.4, 1.5, -2.4], 44)],
  pics: [K(ls(10), Q(1.6, 1.6, 0.6), Q(0.2, 1.8, -4.3), 46), K(ls(11) - 1, Q(1.2, 1.7, -0.2), Q(0.2, 1.9, -4.5), 44)],
  end: [K(ls(11), Q(0.9, 1.6, 2.4), Q(0.5, 1.15, -1.6), 44), K(TOTAL - 17, Q(0.75, 1.55, 1.5), Q(0.5, 1.15, -1.7), 40), K(TOTAL - 1, Q(0.75, 1.55, 1.45), Q(0.5, 1.15, -1.7), 40)],
});
let CAMS = null;
export const camAt = (f) => { CAMS = CAMS || camKeys(); const S = shotAt(f), Ks = CAMS[S.id]; let i = 0; while (i < Ks.length - 2 && f >= Ks[i + 1].f) i++;
  const a = Ks[i], b = Ks[i + 1]; const hard = b.f - a.f <= 1;
  const u = hard ? (f >= b.f ? 1 : 0) : smooth((f - a.f) / Math.max(1, b.f - a.f));
  const C = { pos: lerp3(a.pos, b.pos, u), look: lerp3(a.look, b.look, u), fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll, b.roll, u) };
  C.pos[0] += 0.012 * Math.sin(f * 0.05); C.pos[1] += 0.01 * Math.sin(f * 0.07);
  const shake = (t0, n = 9, amp = 0.06) => { const k = f - t0; if (k >= 0 && k < n) { const s = amp * (1 - k / n) * (k % 2 ? 1 : -1); C.pos[0] += s; C.pos[1] += s * 0.6; C.roll += s * 40; } };
  if (S.id === 'speak' && f >= c(6, 1) - 2 && f < c(6, 1)) C.flash = 0.5;
  if (S.id === 'tear' && f >= c(9, 0) + 12 && f < c(9, 0) + 14) C.flash = 0.5;
  if (S.id === 'tear' && f >= c(9, 1)) shake(c(9, 1), 12, 0.06);
  const J = jsAt(f); if (J) { if (S.id === 'hook' || S.id === 'end' || S.id === 'write') { C.look = [C.pos[0], C.pos[1] - 0.1, C.pos[2] - 3]; C.fov = 46; } shake(f - J.k, 12, 0.07); if (J.k < 2) C.flash = 0.75; }
  return C; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const S = shotAt(f), C = camAt(f); const cinf = { hook: 7, name: 6, body: 6, walls: 5, info: 5, write: 7, speak: 5, gone: 6, laser: 5, tear: 6, pics: 5, end: 7 }[S.id];
  return { focus: dist(C.pos, C.look), cinf: jsAt(f) ? 2 : cinf }; };
const DC = (tunic, skin, hair, style, extra = {}) => ({ tunic, pants: tunic, skin, hair, style, shoes: '#2a2a2a', badge: tunic, ...extra });
const CAST = { me: DC('#4a6a9a', '#f0c8a0', '#2a1e18', 'short', { pants: '#2a2e3a' }), d: DC('#d8762a', '#c89070', '#101010', 'short', { pants: '#d8762a' }) };
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 0.5 : ph < 4 ? 1 : 0; };
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, CAST[who], o), x: pos[0], y: pos[1] ?? 0, z: pos[2], ground: pos[1] ?? 0, ...extra });
const bob = (f, s, a = 0.006) => q(a * Math.sin(f * 0.11 + s), 3);
export const actorsAt = (f, T) => { const S = shotAt(f), out = [];
  const Ac = (who, seed, o, pos, ex) => out.push(R(T, who, { seed, blink: o.blink ?? blinkAt(f, seed), bob: bob(f, seed), ...o }, pos, ex));
  const ME = Q(0.35, 0, -2.0);
  if (S.id === 'hook') Ac('me', 3, { expr: f >= c(0, 1) ? 'nervous' : 'neutral', R: 'hang', L: 'hang' }, ME);
  if (S.id === 'write') Ac('me', 3, { expr: f >= c(5, 1) ? 'shock' : 'neutral', R: f >= c(5, 1) ? 'temple' : 'hang', L: 'hang', blink: f >= c(5, 1) ? 0 : undefined }, ME);
  if (S.id === 'speak' && f < ls(7) - 4) { const tk = f < c(6, 1); Ac('d', 5, { expr: tk ? (((f >> 2) % 2) ? 'laugh' : 'grin') : 'shock', R: tk ? 'wave' : 'temple', L: 'hang', blink: tk ? undefined : 0 }, Q(-1.2, 0, 0.2)); }
  if (S.id === 'end') Ac('me', 3, { expr: f >= c(11, 2) ? 'nervous' : 'neutral', R: 'hang', L: 'hang' }, ME);
  return out; };
export const fxAt = () => [];
