// SCP-1048 "builder bear" — EP16 (horror). Master = TH. Reuses the x = 5000 room (S.q2521) + bears/bed/gear (S.b1048).
import { CH, LN, TOTAL as TT } from './tm.js';
export const FPS = 30, TOTAL = TT, DECK = 0;
const NL = LN.length;
const c = (l, k) => CH[l][Math.min(k, CH[l].length - 1)][0];
const ls = (l) => (l <= 0 ? 0 : l >= NL ? TOTAL : LN[l][0] - 3);
const IDS = ['hook', 'name', 'size', 'cute', 'friend', 'sci', 'scream', 'squad', 'more', 'carver', 'hiding', 'end'];
const B = IDS.map((id, i) => (i === 0 ? 0 : ls(i)));
export const SHOTS = IDS.map((id, i) => ({ id, a: B[i], b: (i + 1 < IDS.length ? B[i + 1] : TOTAL) - 1, L: i }));
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t, lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const base = { sunDisc: '#000000', sat: 1.0, gain: '#ffffff', lift: '#000000', waterDeep: '#1f4f7a', waterShal: '#3f7fa8', glint: '#dfefff' };
export const LIGHTS = {
  room: { ...base, az: 120, el: 60, sky: '#c8b8a0', ground: '#2a2420', hemi: 0.7, sun: '#ffe0b0', sunI: 0.4, fog: '#14110e', fogNear: 6, fogFar: 22, skyTop: '#08070a', skyHor: '#14110e', vig: 0.7, shadowExt: 8, sat: 0.88, cardTint: '#ecdcc4' },
  warm: { ...base, az: 120, el: 60, sky: '#ffe0b8', ground: '#3a3028', hemi: 0.95, sun: '#fff0d0', sunI: 0.7, fog: '#2a2018', fogNear: 8, fogFar: 26, skyTop: '#100c0a', skyHor: '#2a2018', vig: 0.6, shadowExt: 8, sat: 0.95 },
  dark: { ...base, az: 120, el: 60, sky: '#7080a8', ground: '#0a0a10', hemi: 0.45, sun: '#90a0d0', sunI: 0.18, fog: '#06070c', fogNear: 4, fogFar: 18, skyTop: '#020204', skyHor: '#06070c', vig: 0.84, shadowExt: 8, sat: 0.75, cardTint: '#8890a8' },
};
const JS = () => [[LN[0][1] - 8, 14, 'hook'], [c(6, 0) + 2, 12, 'scream'], [TOTAL - 16, 16, 'end']];
export const jsAt = (f) => { for (const j of JS()) if (f >= j[0] && f < j[0] + j[1]) return { k: f - j[0], n: j[1], kind: j[2] }; return null; };
const LIGHT = (S) => ({ size: 'warm', cute: 'warm', name: 'warm', more: 'dark', hiding: 'dark', squad: 'dark' }[S.id] || 'room');
export const lightFor = (S, f) => { const L = { ...LIGHTS[LIGHT(S, f)] }; const J = jsAt(f);
  if (J) { L.gain = '#ffc8b0'; L.sat = 0.7; L.vig = 0.88; L.hemi = Math.max(L.hemi, 0.65); L.cardTint = '#ffffff'; }
  return L; };
const QX = 5000;
const Q = (x, y, z) => [QX + x, y, z];
const sub = (a, b) => a.map((v, i) => v - b[i]), addv = (a, b) => a.map((v, i) => v + b[i]), mul = (a, k) => a.map((v) => v * k), norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
const bear = (p, o = {}) => ({ x: p[0], y: p[1], z: p[2], ry: 0, walk: null, s: 1, ...o });
export const worldAt = (f) => {
  const S = shotAt(f), C = camAt(f);
  const u = (a, b) => smooth((f - a) / Math.max(1, b - a));
  const flick = (n) => (((f * 7919) % 97) < n ? 0.25 : 1);
  const W = { room: true, noBoard: true, e: [], paper: 't', write: 0, writing: false, paperGone: true, lamp: 2.2, ceil: 1.6 };
  const Bs = { room: true, bears: [], bed: true, gear: false, rings: null };
  const cam = (p) => face(p[0], p[2], C.pos[0], C.pos[2]);
  switch (S.id) {
    case 'hook': { const p = Q(0.2, 0.81, -1.0); Bs.bears[0] = bear(p, { ry: cam(p), wave: f < c(0, 2) ? 1 : 0, tilt: f >= c(0, 2) ? 0.45 : 0.1 * Math.sin(f * 0.1) }); W.lamp = 1.8; W.ceil = f >= c(0, 2) ? 0.5 : 1.2; break; }
    case 'name': { const p = Q(0.2, 0.81, -1.0); Bs.bears[0] = bear(p, { ry: cam(p), tilt: 0.15 * Math.sin(f * 0.05), wave: f >= c(1, 1) && f < c(1, 2) ? 1 : 0 }); break; }
    case 'size': { const t = u(S.a + 3, c(2, 2) - 4); const p = Q(lerp(-1.4, -0.35, t), 0, lerp(-0.4, 0.45, t)); Bs.bears[0] = bear(p, { ry: f < c(2, 2) ? 0.9 : face(p[0], p[2], QX + 0.2, 0.2), walk: t < 1 ? f * 0.35 : null, wave: f >= c(2, 2) && f < c(2, 2) + 20 ? 1 : 0, hug: f >= c(2, 2) + 20 ? 1 : 0 }); break; }
    case 'cute': { const p = Q(0.2, 0.81, -1.0); Bs.bears[0] = bear(p, { ry: cam(p), wave: 1, tilt: 0.12 * Math.sin(f * 0.12) }); break; }
    case 'friend': { const t = u(S.a, ls(5) - 4); const z = lerp(-3.2, -0.6, t); W.lamp = 0.9 * flick(6); W.ceil = 0.5;
      Bs.bears[0] = bear(Q(-1.75, 0, z), { walk: t < 1 ? f * 0.3 : null, ry: 0 }); if (f >= c(4, 1) - 6) Bs.bears[1] = bear(Q(-1.3, 0, z - 0.1), { walk: t < 1 ? f * 0.3 + 1.6 : null, ry: 0, tilt: 0.2, mouth: f >= c(4, 2) ? 0.15 : 0 }); break; }
    case 'sci': W.lamp = 1.2; W.ceil = 0.8; Bs.bears[1] = bear(Q(4.3, 0, 2.6), { ry: 0.5 + 0.2 * Math.sin(f * 0.04), tilt: 0.3 }); break;
    case 'scream': { const p = Q(-0.5, 0, 0.2); const sc = f >= c(6, 0) + 2; Bs.bears[1] = bear(p, { ry: cam(p), mouth: sc ? 0.9 + 0.1 * Math.sin(f * 0.8) : 0, tilt: sc ? 0.15 * Math.sin(f * 0.9) : 0, hug: sc ? 0.4 : 0 });
      if (sc) Bs.rings = [p[0], 0.22, p[2] + 0.1, 2.5, C.pos[0], C.pos[1], C.pos[2]]; W.ceil = 1.6 * flick(sc ? 12 : 0); break; }
    case 'squad': { Bs.gear = true; const p = Q(-0.8, 0, 0.7); Bs.bears[1] = bear(p, { ry: cam(p) + 0.3, tilt: 0.35, mouth: 0.1 }); W.lamp = 1.6 * flick(12); W.ceil = 1.2 * flick(20); break; }
    case 'more': { W.lamp = 0.6; W.ceil = 0.4; const sh = (x, k) => Q(x * 0.25 + 1.1, 0.81, -1.0);
      Bs.bears[0] = bear(sh(-4.25), { ry: 0, tilt: 0.3 }); if (f >= c(8, 1)) Bs.bears[1] = bear(sh(-3.6), { ry: 0, tilt: -0.2 }); if (f >= c(8, 1) + 18) Bs.bears[2] = bear(sh(-2.95), { ry: 0, tilt: 0.15 }); break; }
    case 'carver': { W.writing = true; W.paperGone = false; W.write = lerp(0.3, 0.9, u(S.a, ls(10))); W.lamp = 2.0; W.ceil = 0.7;
      if (f >= c(9, 1) - 4) { const p = Q(1.1, 0.81, -0.8); Bs.bears[2] = bear(p, { ry: face(p[0], p[2], QX + 0.35, -2.0), look: 0.1 * Math.sin(f * 0.02) }); } break; }
    case 'hiding': W.lamp = 0.5; W.ceil = 0.4 * flick(10); Bs.bears[0] = bear(Q(2.95, 2.03, -4.32), { ry: 0, tilt: 0.3 }); Bs.bears[2] = bear(Q(4.4, 1.41, -2.0), { ry: -0.6 }); Bs.bears[1] = bear(Q(-3.0, 0.43, -4.32), { ry: 0, tilt: -0.3 }); break;
    case 'end': { const p = Q(2.75, 0.58, 1.6); Bs.bears[4] = bear(p, { ry: Math.PI / 2, wave: f < LN[NL - 1][1] ? 1 : 0, tilt: f >= c(11, 1) ? 0.4 : 0.1 * Math.sin(f * 0.1) }); W.lamp = 0.6; W.ceil = f >= c(11, 2) ? 0.6 * flick(25) : 0.6; break; }
  }
  const J = jsAt(f);
  if (J) { const fw = norm(sub(C.look, C.pos)), hz = norm([fw[0], 0, fw[2]]); const dist = lerp(2.6, 1.5, smooth(J.k / 5)); const p = addv(C.pos, mul(hz, dist));
    Bs.bears[3] = { x: p[0], y: C.pos[1] - 1.35, z: p[2], ry: face(p[0], p[2], C.pos[0], C.pos[2]), walk: null, hug: 1, mouth: smooth(J.k / 4), tilt: 0.25, s: 6 }; W.lamp = 3.2; W.ceil = 2.4; }
  return { blob: { x: 400 }, croc: { x: 400 }, eat: -1, hearts: null, zzz: null, ha: null, spark: null, wave: -1, waveAt: [0, -50, 0], lamp: 1, bedLamp: 0, acid: 0,
    site: false, gg: false, swing: 0, drones: null, slash: null, blast: null, ash: null, ggI: 0, sea: false, levi: {}, head: null, ship: null, birds: null, wall: null,
    store: null, ext: false, v610: null, lake: false, q2521: W, b1048: Bs };
};
const K = (f, pos, look, fov = 46, roll = 0) => ({ f, pos, look, fov, roll });
const camKeys = () => ({
  hook: [K(0, Q(0.3, 1.1, -0.2), Q(0.2, 0.92, -1.0), 40), K(c(0, 2) - 1, Q(0.28, 1.05, -0.4), Q(0.2, 0.93, -1.0), 36), K(c(0, 2), Q(0.27, 1.02, -0.4), Q(0.2, 0.95, -1.0), 36), K(ls(1) - 1, Q(0.26, 1.0, -0.45), Q(0.2, 0.95, -1.0), 34)],
  name: [K(ls(1), Q(0.9, 1.15, -0.2), Q(0.2, 0.92, -1.0), 42), K(ls(2) - 1, Q(-0.4, 1.1, -0.25), Q(0.2, 0.92, -1.0), 40)],
  size: [K(ls(2), Q(-0.3, 0.32, 1.7), Q(-0.6, 0.25, 0.0), 46), K(ls(3) - 1, Q(-0.2, 0.45, 1.6), Q(-0.1, 0.4, 0.3), 46)],
  cute: [K(ls(3), Q(0.9, 1.45, 1.4), Q(0.35, 1.0, -1.2), 46), K(ls(4) - 1, Q(0.7, 1.3, 1.0), Q(0.3, 1.0, -1.1), 44)],
  friend: [K(ls(4), Q(-1.3, 0.28, 1.3), Q(-1.6, 0.2, -2.0), 44), K(c(4, 2), Q(-1.45, 0.3, 0.3), Q(-1.5, 0.2, -1.2), 36), K(ls(5) - 1, Q(-1.45, 0.25, 0.1), Q(-1.45, 0.2, -0.8), 34)],
  sci: [K(ls(5), Q(3.0, 1.5, 5.2), Q(3.4, 0.8, 1.8), 46), K(c(5, 2), Q(3.0, 1.3, 4.4), Q(3.0, 0.8, 2.2), 44), K(ls(6) - 1, Q(4.5, 0.45, 3.6), Q(4.3, 0.2, 2.6), 38)],
  scream: [K(ls(6), Q(0.1, 0.45, 1.6), Q(-0.5, 0.25, 0.2), 42), K(ls(7) - 1, Q(-0.1, 0.4, 1.1), Q(-0.5, 0.25, 0.2), 40)],
  squad: [K(ls(7), Q(0.7, 1.3, 2.4), Q(-0.8, 0.1, 0.6), 46), K(ls(8) - 1, Q(0.3, 0.9, 1.9), Q(-0.8, 0.15, 0.7), 42)],
  more: [K(ls(8), Q(0.2, 1.05, 0.4), Q(0.2, 0.92, -1.0), 40), K(ls(9) - 1, Q(0.2, 1.0, -0.15), Q(0.2, 0.92, -1.0), 38)],
  carver: [K(ls(9), Q(1.1, 1.5, 1.3), Q(0.7, 1.05, -1.3), 46), K(c(9, 1), Q(1.0, 1.4, 0.9), Q(0.9, 1.0, -1.2), 44), K(ls(10) - 1, Q(1.6, 1.05, -0.2), Q(1.1, 0.9, -0.8), 38)],
  hiding: [K(ls(10), Q(1.5, 1.7, -0.6), Q(2.95, 2.1, -4.4), 40), K(c(10, 1), Q(1.6, 1.6, -0.5), Q(4.4, 1.5, -2.0), 42), K(c(10, 2), Q(-1.4, 0.9, -2.2), Q(-3.0, 0.5, -4.4), 42), K(ls(11) - 1, Q(-1.6, 0.85, -2.6), Q(-3.0, 0.5, -4.4), 40)],
  end: [K(ls(11), Q(4.45, 0.95, 1.6), Q(2.6, 0.62, 1.6), 44), K(TOTAL - 17, Q(4.3, 0.9, 1.6), Q(2.7, 0.65, 1.6), 38), K(TOTAL - 1, Q(4.28, 0.9, 1.6), Q(2.7, 0.65, 1.6), 38)],
});
let CAMS = null;
export const camAt = (f) => { CAMS = CAMS || camKeys(); const S = shotAt(f), Ks = CAMS[S.id]; let i = 0; while (i < Ks.length - 2 && f >= Ks[i + 1].f) i++;
  const a = Ks[i], b = Ks[i + 1]; const hard = b.f - a.f <= 1;
  const u = hard ? (f >= b.f ? 1 : 0) : smooth((f - a.f) / Math.max(1, b.f - a.f));
  const C = { pos: lerp3(a.pos, b.pos, u), look: lerp3(a.look, b.look, u), fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll, b.roll, u) };
  C.pos[0] += 0.008 * Math.sin(f * 0.05); C.pos[1] += 0.006 * Math.sin(f * 0.07);
  const shake = (t0, n = 9, amp = 0.06) => { const k = f - t0; if (k >= 0 && k < n) { const s = amp * (1 - k / n) * (k % 2 ? 1 : -1); C.pos[0] += s; C.pos[1] += s * 0.6; C.roll += s * 40; } };
  if (S.id === 'hook' && f >= c(0, 2) && f < c(0, 2) + 2) C.flash = 0.35;
  if (S.id === 'scream' && f >= c(6, 0) + 14) { C.roll += 3 * Math.sin(f * 0.9); C.pos[1] += 0.01 * Math.sin(f * 1.3); }
  const J = jsAt(f); if (J) { C.look = [C.pos[0] + (C.look[0] - C.pos[0]) * 0.2, C.pos[1] - 0.05, C.pos[2] + (C.look[2] - C.pos[2]) * 0.2]; const d = norm([C.look[0] - C.pos[0], 0, C.look[2] - C.pos[2]]); C.look = [C.pos[0] + d[0] * 3, C.pos[1] - 0.05, C.pos[2] + d[2] * 3]; C.fov = 46; shake(f - J.k, 12, 0.07); if (J.k < 2) C.flash = 0.75; }
  return C; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const S = shotAt(f), C = camAt(f); const cinf = { hook: 10, name: 9, size: 7, cute: 5, friend: 8, sci: 6, scream: 8, squad: 5, more: 8, carver: 6, hiding: 7, end: 8 }[S.id];
  return { focus: dist(C.pos, C.look), cinf: jsAt(f) ? 2 : cinf }; };
const DC = (tunic, skin, hair, style, extra = {}) => ({ tunic, pants: tunic, skin, hair, style, shoes: '#2a2a2a', badge: tunic, ...extra });
const CAST = { me: DC('#4a6a9a', '#f0c8a0', '#2a1e18', 'short', { pants: '#2a2e3a' }), t1: DC('#3e4a34', '#e0b890', '#1a1410', 'short', { pants: '#2e3428', shoes: '#16161a' }), t2: DC('#3e4a34', '#c89070', '#101010', 'short', { pants: '#2e3428', shoes: '#16161a' }),
  sci: DC('#ecece6', '#f0c8a0', '#3a2a20', 'short', { pants: '#3a3e48' }), carver: DC('#ecece6', '#e8bc98', '#8a8a86', 'short', { pants: '#2e3240' }) };
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 0.5 : ph < 4 ? 1 : 0; };
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, CAST[who], o), x: pos[0], y: pos[1] ?? 0, z: pos[2], ground: pos[1] ?? 0, ...extra });
const bob = (f, s, a = 0.006) => q(a * Math.sin(f * 0.11 + s), 3);
export const actorsAt = (f, T) => { const S = shotAt(f), out = [];
  const Ac = (who, seed, o, pos, ex) => out.push(R(T, who, { seed, blink: o.blink ?? blinkAt(f, seed), bob: bob(f, seed), ...o }, pos, ex));
  if (S.id === 'size') Ac('me', 3, { expr: f >= c(2, 2) + 20 ? 'smile' : 'neutral', R: 'hang', L: 'hang' }, Q(0.25, 0, 0.15));
  if (S.id === 'cute') { Ac('me', 3, { expr: 'smile', R: 'wave', L: 'hang' }, Q(-0.6, 0, -1.9)); Ac('t1', 4, { expr: 'grin', R: 'hang', L: 'hang', weapon: 'rifle' }, Q(1.5, 0, -2.0)); }
  if (S.id === 'sci' && f >= c(5, 1) - 2) Ac('sci', 6, { expr: f >= c(5, 2) ? 'shock' : 'dazed', R: f >= c(5, 2) ? 'temple' : 'hang', L: f >= c(5, 2) ? 'cheek' : 'hang', blink: f >= c(5, 2) ? 0 : undefined }, Q(2.85, 0, 2.95));
  if (S.id === 'scream') { const sc = f >= c(6, 1); Ac('t1', 4, { expr: sc ? 'pained' : 'shock', R: sc ? 'temple' : 'hang', L: sc ? 'cheek' : 'hang', weapon: sc ? undefined : 'rifle' }, Q(-1.7, 0, -1.0)); Ac('t2', 5, { expr: sc ? 'pained' : 'shock', R: sc ? 'cheek' : 'hang', L: sc ? 'temple' : 'hang', weapon: sc ? undefined : 'rifle' }, Q(0.8, 0, -1.2)); }
  if (S.id === 'carver') Ac('carver', 7, { expr: f >= c(9, 2) ? 'nervous' : 'neutral', R: 'hang', L: 'hang' }, Q(0.35, 0, -2.0));
  return out; };
export const fxAt = () => [];
