// SCP-096 — eerie cartoon short (13 lines). Master = TH. Timing from tm.js (make_tm.py).
import { CH, LN, TOTAL as TT } from './tm.js';
export const FPS = 30, TOTAL = TT, DECK = 0;
const NL = LN.length;
const c = (l, k) => CH[l][Math.min(k, CH[l].length - 1)][0];
const ce = (l, k) => CH[l][Math.min(k, CH[l].length - 1)][1];
const ls = (l) => (l <= 0 ? 0 : l >= NL ? TOTAL : LN[l][0] - 3);
const IDS = ['hook', 'name', 'size', 'pace', 'rules', 'seen', 'scream', 'run', 'unstoppable', 'squad', 'captain', 'drawing', 'twist'];
const LIGHT = { hook: 'cell', name: 'hall', size: 'cell', pace: 'cell', rules: 'cell', seen: 'desk', scream: 'cell', run: 'hall', unstoppable: 'hall', squad: 'cell', captain: 'cell', drawing: 'studio', twist: 'studio' };
export const SHOTS = IDS.map((id, i) => ({ id, a: ls(i), b: ls(i + 1) - 1, light: LIGHT[id], L: i }));
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t, lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const base = { sunDisc: '#000000', sat: 1.0, gain: '#ffffff', lift: '#000000', waterDeep: '#1f4f7a', waterShal: '#3f7fa8', glint: '#dfefff' };
export const LIGHTS = {
  cell: { ...base, az: 120, el: 78, sky: '#c4d0e4', ground: '#3e424a', hemi: 0.9, sun: '#e8f0ff', sunI: 1.2, fog: '#16181f', fogNear: 12, fogFar: 36, skyTop: '#0c0e14', skyHor: '#16181f', vig: 0.55, shadowExt: 7, sat: 0.9 },
  hall: { ...base, az: 90, el: 80, sky: '#d8e0ea', ground: '#585c62', hemi: 1.0, sun: '#f0f4ff', sunI: 1.1, fog: '#20242c', fogNear: 18, fogFar: 46, skyTop: '#101218', skyHor: '#20242c', vig: 0.45, shadowExt: 10, sat: 0.95 },
  desk: { ...base, az: 200, el: 55, sky: '#5a5048', ground: '#1a1614', hemi: 0.45, sun: '#ffe2a8', sunI: 1.5, fog: '#0c0a0a', fogNear: 5, fogFar: 16, skyTop: '#000000', skyHor: '#0c0a0a', vig: 0.7, shadowExt: 4, sat: 0.95 },
  studio: { ...base, az: 150, el: 60, sky: '#f0ead8', ground: '#8a7f70', hemi: 1.05, sun: '#fff6e0', sunI: 1.15, fog: '#c9bfae', fogNear: 14, fogFar: 40, skyTop: '#c9bfae', skyHor: '#c9bfae', vig: 0.3, shadowExt: 6, sat: 1.0 },
  red: { ...base, az: 120, el: 78, sky: '#ff8a7a', ground: '#3a0e0e', hemi: 0.8, sun: '#ffb0a0', sunI: 1.1, fog: '#2a0808', fogNear: 10, fogFar: 34, skyTop: '#100204', skyHor: '#2a0808', vig: 0.65, shadowExt: 7, sat: 1.05 },
};
export const lightFor = (S, f) => {
  if (S.id === 'scream' || (S.id === 'run' && f < S.a + 20)) { const L = { ...LIGHTS.red }; if (S.id === 'scream') L.hemi *= 0.8 + 0.2 * Math.sin(f * 1.7); return L; }
  if (S.id === 'twist' && f >= c(12, 2) - 2) return { ...LIGHTS.red };
  return { ...LIGHTS[S.light] }; };
// ---------- the creature's poses ----------
const P = {
  stand: (o = {}) => ({ lean: 0.18, hunch: 0.28, headX: 0.35, ...o }),
  sitCorner: (o = {}) => ({ crouch: 1, hipTilt: 0, lean: 0.55, hunch: 0.5, headX: 0.6, L: [-0.9, 0.25, -1.6], R: [-0.9, -0.25, -1.6], legs: [-1.5, 2.3, -1.5, 2.3], ...o }),
  cover: (o = {}) => ({ lean: 0.05, hunch: 0.15, headX: 0.2, L: [-1.25, -0.8, -2.55], R: [-1.25, 0.8, -2.55], ...o }),     // hands over face
  run: (f, o = {}) => { const ph = f * 0.75, s = Math.sin(ph); return { lean: 0.55, hunch: 0.25, headX: -0.25, y: Math.abs(Math.cos(ph)) * 0.08,
    L: [-1.4 * s - 0.4, 0.35, -0.5], R: [1.4 * s - 0.4, -0.35, -0.5], legs: [-1.0 * s - 0.2, 0.9 + 0.6 * Math.max(0, s), 1.0 * s - 0.2, 0.9 + 0.6 * Math.max(0, -s)], ...o }; },
  walk: (f, o = {}) => { const ph = f * 0.16, s = Math.sin(ph); return { lean: 0.2, hunch: 0.3, headX: 0.45, y: Math.abs(Math.cos(ph)) * 0.03,
    L: [0.25 * s, 0.12, -0.15], R: [-0.25 * s, -0.12, -0.15], legs: [-0.35 * s, 0.15 + 0.3 * Math.max(0, s), 0.35 * s, 0.15 + 0.3 * Math.max(0, -s)], ...o }; },
};
const hide = { x: 400, z: 400 };
export const worldAt = (f) => {
  const S = shotAt(f); let shy = { ...P.stand(), ...hide }, door = 0, lamp = 1, signs = 0, burst = 0;
  switch (S.id) {
    case 'hook': shy = P.sitCorner({ x: -2.9, z: -2.9, ry: Math.PI * 1.75 }); lamp = f > 8 && f < 20 ? [1, 0.2, 1, 0, 0, 1, 1, 0.3, 1, 1, 1, 1][f - 9] : 1; break;
    case 'name': shy = f >= c(1, 3) - 4 ? P.sitCorner({ x: -2.9, z: -2.9, ry: Math.PI * 1.75 }) : { ...P.stand(), ...hide }; break;
    case 'size': shy = P.stand({ x: -0.3, z: -1.2, ry: Math.PI, L: [0.05, 0.1, -0.1], R: [0.05, -0.1, -0.1] }); break;        // back to camera
    case 'pace': { const t = (f - S.a) / 30, ang = t * 0.5; shy = P.walk(f, { x: 1.4 * Math.cos(ang), z: -0.8 + 1.4 * Math.sin(ang), ry: -ang + Math.PI }); break; }
    case 'rules': signs = f >= c(4, 3) - 2 ? 3 : f >= c(4, 2) - 2 ? 2 : f >= c(4, 1) - 2 ? 1 : 0; break;
    case 'seen': break;
    case 'scream': { const tr = 0.04 * Math.sin(f * 2.1); shy = P.cover({ x: 0, z: -1.2, ry: 0, side: tr, headZ: tr, crouch: 0.15 + 0.1 * Math.abs(Math.sin(f * 0.5)) }); break; }
    case 'run': { const u = (f - S.a) / Math.max(1, S.b - S.a); shy = P.run(f, { x: 60, z: -29 + 11 * u, ry: 0 }); break; }
    case 'unstoppable': { const k = f - S.a; burst = clamp((k - 18) / 28); const z = Math.min(-7.5, -18.5 + k * 0.24); shy = P.run(f, { x: 60, z, ry: 0 }); break; }
    case 'squad': shy = f >= c(9, 3) - 2 ? P.sitCorner({ x: -0.6, z: -1.8, ry: 0.4, bag: true, headX: 0.3 }) : P.cover({ x: -0.6, z: -1.8, ry: 0.4 }); door = 1; break;
    case 'captain': shy = P.sitCorner({ x: -0.6, z: -1.8, ry: 0.4, bag: true, headX: 0.3 }); door = 1; break;
    case 'drawing': break;
    case 'twist': if (f >= c(12, 2) - 2) shy = P.stand({ x: -60, z: 1.6, ry: 0, headX: -0.05, face: true, mouth: q(clamp((f - c(12, 2)) / 10), 1), L: [0.6, 0.6, -0.3], R: [0.6, -0.6, -0.3] }); break;
  }
  return { shy, door, lamp, signs, burst };
};
const K = (f, pos, look, fov = 42, roll = 0) => ({ f, pos, look, fov, roll });
const camKeys = () => ({
  hook: [K(0, [1.4, 1.7, 3.4], [-2.6, 0.8, -2.6], 50), K(c(0, 2), [0.4, 1.5, 1.4], [-2.7, 0.7, -2.7], 44, 2), K(ls(1) - 1, [-0.9, 1.2, -0.5], [-2.8, 0.7, -2.8], 38, 0)],
  name: [K(ls(1), [60, 1.6, -3], [60, 1.4, -30], 50), K(c(1, 2), [60.1, 1.5, -24], [60, 1.4, -30], 46), K(c(1, 3) - 5, [60, 1.38, -28.2], [60, 1.35, -30], 40), K(c(1, 3) - 4, [-0.6, 1.4, 0.2], [-2.8, 0.7, -2.8], 44), K(ls(2) - 1, [-1.2, 1.2, -0.6], [-2.8, 0.7, -2.8], 40)],
  size: [K(ls(2), [0.2, 0.4, 3.2], [-0.3, 1.6, -1.2], 56, 0), K(c(2, 1), [0.3, 1.2, 3.6], [-0.3, 1.5, -1.2], 54), K(c(2, 3), [2.6, 1.7, 2.6], [-0.3, 1.3, -1.2], 52), K(ls(3) - 1, [2.9, 1.8, 3.0], [-0.3, 1.3, -1.2], 50)],
  pace: [K(ls(3), [0.3, 4.1, 3.7], [0, 0.6, -0.8], 70), K(ls(4) - 1, [0.6, 3.9, 3.6], [0, 0.7, -0.8], 66)],
  rules: [K(ls(4), [0.5, 2.2, -1.0], [-3.9, 2.3, -0.3], 54), K(ls(5) - 1, [0.0, 2.25, -0.4], [-3.9, 2.3, -0.3], 50)],
  seen: [K(ls(5), [-30, 1.55, 1.6], [-29.95, 0.95, 0], 46), K(c(5, 3), [-29.95, 1.25, 0.6], [-29.9, 0.8, 0.05], 38), K(ls(6) - 1, [-29.92, 1.12, 0.38], [-29.9, 0.8, 0.05], 34)],
  scream: [K(ls(6), [0.6, 1.5, 2.6], [0, 2.0, -1.2], 50, -3), K(c(6, 2), [0.4, 1.7, 1.6], [0, 2.1, -1.2], 44, 3), K(ls(7) - 1, [0.3, 1.9, 1.0], [0, 2.2, -1.2], 40, 0)],
  run: [K(ls(7), [61.3, 0.6, -15.2], [60, 1.5, -27], 50), K(ls(8) - 1, [61.2, 0.5, -15.2], [60, 1.6, -19.5], 58)],
  unstoppable: [K(ls(8), [60.6, 1.6, -6], [60, 1.5, -14], 54), K(c(8, 2), [60.4, 1.6, -4], [60, 1.6, -12], 50), K(ls(9) - 1, [60.2, 2.0, -1.5], [60, 2.1, -6], 42)],
  squad: [K(ls(9), [1.8, 1.8, 3.6], [-0.5, 1.2, -1.5], 54), K(c(9, 3), [1.5, 1.6, 2.6], [-0.6, 1.0, -1.8], 46), K(ls(10) - 1, [1.3, 1.5, 2.2], [-0.6, 1.0, -1.8], 44)],
  captain: [K(ls(10), [1.7, 1.55, 4.3], [0.9, 1.35, 1.9], 50), K(ls(11) - 1, [1.6, 1.55, 4.0], [0.9, 1.4, 1.9], 46)],
  drawing: [K(ls(11), [-58.6, 1.7, 2.8], [-60, 1.5, 0], 46), K(c(11, 2), [-59.7, 1.55, 1.6], [-60, 1.5, 0], 40), K(ls(12) - 1, [-59.8, 1.55, 1.5], [-60, 1.5, 0], 40)],
  twist: [K(ls(12), [-59.8, 1.55, 1.5], [-60, 1.5, 0], 40), K(c(12, 2) - 3, [-59.2, 1.9, 4.6], [-60, 1.6, 0], 52), K(c(12, 2) - 2, [-60, 2.2, 3.4], [-60, 2.25, 1.6], 44), K(TOTAL - 1, [-60, 2.2, 3.05], [-60, 2.2, 1.6], 42)],
});
let CAMS = null;
export const camAt = (f) => { CAMS = CAMS || camKeys(); const S = shotAt(f), Ks = CAMS[S.id]; let i = 0; while (i < Ks.length - 2 && f >= Ks[i + 1].f) i++;
  const a = Ks[i], b = Ks[i + 1]; const hard = b.f - a.f <= 1;
  const u = hard ? (f >= b.f ? 1 : 0) : smooth((f - a.f) / Math.max(1, b.f - a.f));
  const C = { pos: lerp3(a.pos, b.pos, u), look: lerp3(a.look, b.look, u), fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll, b.roll, u) };
  C.pos[0] += 0.015 * Math.sin(f * 0.05); C.pos[1] += 0.01 * Math.sin(f * 0.07);
  const shake = (t0, n = 9, amp = 0.06) => { const k = f - t0; if (k >= 0 && k < n) { const s = amp * (1 - k / n) * (k % 2 ? 1 : -1); C.pos[0] += s; C.pos[1] += s * 0.6; C.roll += s * 40; } };
  if (S.id === 'scream') { C.pos[0] += 0.02 * Math.sin(f * 2.3); C.roll += 0.8 * Math.sin(f * 1.9); shake(c(6, 1), 12, 0.06); }
  if (S.id === 'run') { C.pos[1] += 0.03 * Math.sin(f * 0.75); C.roll += 1.2 * Math.sin(f * 0.37); }
  if (S.id === 'unstoppable') { shake(S.a + 18, 12, 0.1); C.pos[1] += 0.03 * Math.sin(f * 0.75); }
  if (S.id === 'twist') shake(c(12, 2) - 2, 10, 0.07);
  if (S.id === 'twist' && f >= c(12, 2) - 2 && f < c(12, 2) + 1) C.flash = 1 - (f - c(12, 2) + 2) / 3;
  return C; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const S = shotAt(f), C = camAt(f);
  const cinf = { hook: 8, name: 4, size: 6, pace: 4, rules: 8, seen: 12, scream: 10, run: 6, unstoppable: 4, squad: 6, captain: 12, drawing: 10, twist: 8 }[S.id];
  return { focus: dist(C.pos, C.look), cinf }; };
// ---------- cast ----------
const DC = (tunic, skin, hair, style, extra = {}) => ({ tunic, pants: tunic, skin, hair, style, shoes: '#2a2a2a', badge: '#1e1e28', ...extra });
const SOL = (skin, extra = {}) => ({ tunic: '#4a5a3a', pants: '#3e4a32', skin, hair: '#1e1a16', style: 'buzz', cap: '#3a4630', shoes: '#1e1e1e', badge: '#22281c', ...extra });
const CAST = {
  dA: DC('#ec7a2c', '#e0ac80', '#2a1d16', 'buzz'), dC: DC('#ee8032', '#f3d0b0', '#6a4a32', 'curly'),
  s1: SOL('#e0ac80'), s2: SOL('#b07850'), s3: SOL('#f3d0b0'), cap: SOL('#d8a478', { stubble: '#2a1a12', tunic: '#3e4e30' }),
};
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 0.5 : ph < 4 ? 1 : 0; };
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, CAST[who], o), x: pos[0], y: pos[1] ?? 0, z: pos[2], ground: 0, ...extra });
const bob = (f, s, a = 0.006) => q(a * Math.sin(f * 0.11 + s), 3);
export const actorsAt = (f, T) => { const S = shotAt(f), out = [];
  const A = (who, seed, o, pos, ex) => out.push(R(T, who, { seed, blink: o.blink ?? blinkAt(f, seed), bob: bob(f, seed), ...o }, pos, ex));
  if (S.id === 'size') A('dA', 3, { expr: f > c(2, 3) ? 'shock' : 'nervous', R: 'up', L: 'hang', headTilt: -10 }, [0.75, 0, -1.0]);
  if (S.id === 'seen') { const shock = f >= c(5, 1) - 2; A('dC', 11, { expr: shock ? 'shock' : 'squint', R: 'reach', L: 'hang', headTilt: shock ? -8 : 10, blink: 0 }, [-29.6, 0, 0.75]); }
  if (S.id === 'squad') { const bag = f >= c(9, 3) - 2;
    for (const [w, sd, x, z] of [['s1', 21, 1.5, 1.2], ['s2', 23, 0.6, 1.9], ['s3', 27, 2.1, 0.4]]) A(w, sd, { expr: bag ? 'relief_open' : 'stubborn', R: bag ? 'hang' : 'point', L: 'hang' }, [x, 0, z]); }
  if (S.id === 'captain') A('cap', 31, { expr: 'squint', blink: 1, R: 'up', L: 'up', headTilt: -12 }, [1.0, 0, 2.0]);
  return out; };
export const fxAt = () => [];
