// SCP-173 — eerie cartoon short. Master = TH. Shot timing comes from tm.js (line / chunk frame starts, written by make_tm.py).
import { CH, LN, TOTAL as TT } from './tm.js';
export const FPS = 30, TOTAL = TT, DECK = 0;
const c = (l, k) => CH[l][Math.min(k, CH[l].length - 1)][0];          // chunk start frame
const ce = (l, k) => CH[l][Math.min(k, CH[l].length - 1)][1];         // chunk end frame
const ls = (l) => (l === 0 ? 0 : LN[l][0] - 3);                        // shot cut a little before the line
const S_ = (id, a, b, light) => ({ id, a, b, light });
export const SHOTS = [
  S_('hook', 0, ls(1) - 1, 'cell'), S_('hall', ls(1), ls(2) - 1, 'hall'), S_('material', ls(2), ls(3) - 1, 'cell'),
  S_('stare', ls(3), ls(4) - 1, 'cell'), S_('jump', ls(4), ls(5) - 1, 'cell'), S_('rules', ls(5), ls(6) - 1, 'cell'),
  S_('blink', ls(6), ls(7) - 1, 'cell'), S_('twist', ls(7), TOTAL - 1, 'cell'),
];
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
const lerp = (a, b, t) => a + (b - a) * t, lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t)), ramp = (f, a, b) => clamp((f - a) / Math.max(1, b - a));
const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const base = { sunDisc: '#000000', sat: 1.0, gain: '#ffffff', lift: '#000000', waterDeep: '#1f4f7a', waterShal: '#3f7fa8', glint: '#dfefff' };
export const LIGHTS = {
  cell: { ...base, az: 120, el: 78, sky: '#c8d4e8', ground: '#4a4a52', hemi: 0.95, sun: '#e8f0ff', sunI: 1.25, fog: '#1a1c24', fogNear: 14, fogFar: 40, skyTop: '#101218', skyHor: '#1a1c24', vig: 0.5, shadowExt: 7, sat: 0.92 },
  hall: { ...base, az: 90, el: 80, sky: '#d8e0ea', ground: '#585c62', hemi: 1.0, sun: '#f0f4ff', sunI: 1.1, fog: '#20242c', fogNear: 18, fogFar: 46, skyTop: '#101218', skyHor: '#20242c', vig: 0.45, shadowExt: 10, sat: 0.95 },
  dark: { ...base, az: 120, el: 78, sky: '#1c2030', ground: '#08080c', hemi: 0.16, sun: '#4a5a8a', sunI: 0.12, fog: '#040408', fogNear: 3, fogFar: 14, skyTop: '#000000', skyHor: '#040408', vig: 0.75, shadowExt: 7, sat: 0.7 },
};
// blackout windows (master frames): everyone looks away (L3 chunk 2..end) and the twist (L7 chunk 1 flicker)
const darkAt = (f) => {
  const a = c(3, 2), b = ls(4); if (f >= a && f < b) return 1;
  const t0 = c(7, 1); if (f >= t0 - 8 && f < t0 + 6) return [0, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1][f - (t0 - 8)] ?? 1;
  return 0; };
export const lightFor = (S, f) => {
  if (S.light === 'cell' && darkAt(f)) return { ...LIGHTS.dark };
  const L = { ...LIGHTS[S.light] };
  if (S.id === 'hook' && f > 10 && f < 22) L.hemi *= [1, 0.3, 1, 0.2, 0.2, 1, 1, 0.4, 1, 1, 1, 1][f - 11];   // flicker on the open
  return L; };
const HOME = { x: 0, z: -1.2, ry: 0 };
export const worldAt = (f) => {
  const S = shotAt(f); let statue = { ...HOME }, door = 0, lamp = darkAt(f) ? 0 : 1;
  if (S.id === 'hook' && f > 10 && f < 22) lamp = [1, 0.2, 1, 0, 0, 1, 1, 0.3, 1, 1, 1, 1][f - 11];
  if (S.id === 'stare') statue = { x: -0.6, z: -1.6, ry: 0.35 };
  if (S.id === 'jump') statue = { x: 0.55, z: 1.95, ry: 0.55, hy: -0.25 };                // it is right in front of him
  if (S.id === 'rules') { statue = { x: -0.3, z: -2.6, ry: 0.2 }; door = 1; }
  if (S.id === 'blink') { statue = { x: -0.3, z: -2.6, ry: 0.2 }; door = 1; }
  if (S.id === 'twist') { const t0 = c(7, 1); statue = f < t0 ? { x: 0, z: -2.6, ry: 0 } : { x: 0, z: 2.2, ry: 0, hx: 0.12 }; }
  return { statue, door, lamp };
};
const K = (f, pos, look, fov = 42, roll = 0) => ({ f, pos, look, fov, roll });
const H = (y = 2.18) => [0, y, -1.2];
const camKeys = () => ({
  hook: [K(0, [0.6, 1.5, 3.6], [0, 1.6, -1.2], 46), K(c(0, 2), [0.3, 1.8, 1.2], [0, 1.9, -1.2], 40, 1.5), K(LN[0][1], [0.05, 2.15, 0.05], H(), 34, 0)],
  hall: [K(ls(1), [60, 1.6, -3], [60, 1.4, -30], 50), K(c(1, 2), [60.1, 1.55, -22], [60, 1.4, -30], 46), K(ls(2) - 1, [60, 1.38, -28.2], [60, 1.35, -30], 40)],
  material: [K(ls(2), [0.9, 0.7, 0.4], [0, 1.0, -1.2], 44, -3), K(c(2, 1), [0.5, 2.3, 0.2], [0, 2.1, -1.2], 40), K(c(2, 2), [2.6, 1.7, 2.6], [-0.2, 1.35, -1.0], 46), K(ls(3) - 1, [2.9, 1.7, 3.0], [-0.2, 1.3, -1.0], 44)],
  stare: [K(ls(3), [2.3, 1.75, 3.7], [-0.2, 1.45, -1.4], 56), K(c(3, 2), [2.1, 1.7, 3.55], [-0.3, 1.5, -1.5], 54), K(ls(4) - 1, [2.05, 1.7, 3.5], [-0.3, 1.5, -1.5], 54)],
  jump: [K(ls(4), [0.35, 1.7, 3.85], [0.2, 1.7, 2.1], 64, 4), K(ls(4) + 10, [0.35, 1.7, 3.8], [0.2, 1.8, 2.1], 60, -2), K(ls(5) - 1, [0.35, 1.7, 3.7], [0.2, 1.85, 2.1], 56, 0)],
  rules: [K(ls(5), [-2.6, 2.3, -3.6], [0.4, 1.2, 3.6], 54), K(c(5, 1), [-2.9, 2.4, -3.3], [0.6, 1.1, 1.6], 54), K(ls(6) - 1, [2.9, 1.8, 3.6], [-0.3, 1.4, -2.0], 48)],
  blink: [K(ls(6), [1.2, 1.6, 3.6], [0.6, 1.55, 1.6], 36), K(ls(7) - 1, [1.3, 1.55, 3.2], [0.5, 1.55, 1.6], 34, 2)],
  twist: [K(ls(7), [0, 1.65, 3.4], [0, 1.6, -2.6], 44), K(c(7, 1) - 1, [0, 1.65, 3.0], [0, 1.7, -2.6], 40), K(c(7, 1), [0, 2.15, 3.15], [0, 2.18, 2.2], 44), K(TOTAL - 1, [0, 2.17, 2.95], [0, 2.18, 2.2], 40, 0)],
});
let CAMS = null;
export const camAt = (f) => { CAMS = CAMS || camKeys(); const S = shotAt(f), Ks = CAMS[S.id]; let i = 0; while (i < Ks.length - 2 && f >= Ks[i + 1].f) i++;
  const a = Ks[i], b = Ks[i + 1]; const hard = S.id === 'twist' && b.f === c(7, 1);
  const u = hard ? (f >= b.f ? 1 : 0) : smooth((f - a.f) / Math.max(1, b.f - a.f));
  const C = { pos: lerp3(a.pos, b.pos, u), look: lerp3(a.look, b.look, u), fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll, b.roll, u) };
  // creep + shakes
  C.pos[0] += 0.015 * Math.sin(f * 0.05); C.pos[1] += 0.01 * Math.sin(f * 0.07);
  const shake = (t0, n = 9, amp = 0.06) => { const k = f - t0; if (k >= 0 && k < n) { const s = amp * (1 - k / n) * (k % 2 ? 1 : -1); C.pos[0] += s; C.pos[1] += s * 0.6; C.roll += s * 40; } };
  if (S.id === 'jump') shake(ls(4), 10, 0.09);
  if (S.id === 'hall') shake(c(1, 1), 7, 0.04);
  if (S.id === 'twist') shake(c(7, 1), 8, 0.05);
  if (S.id === 'jump' && f < ls(4) + 3) C.flash = 1 - (f - ls(4)) / 3;
  return C; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const S = shotAt(f), C = camAt(f); const cinf = { hook: 8, hall: 4, material: 10, stare: 6, jump: 10, rules: 4, blink: 12, twist: 6 }[S.id];
  let focus = dist(C.pos, C.look); if (S.id === 'jump' || S.id === 'blink') focus = dist(C.pos, [0.9, 1.7, 1.9]);
  return { focus, cinf }; };
// ---- cast ----
const DC = (tunic, skin, hair, style, extra = {}) => ({ tunic, pants: tunic, skin, hair, style, shoes: '#2a2a2a', badge: '#1e1e28', ...extra });
const CAST = {
  dA: DC('#ec7a2c', '#e0ac80', '#2a1d16', 'buzz'), dB: DC('#e8732a', '#b07850', '#18120f', 'side', { stubble: '#2a1a12' }), dC: DC('#ee8032', '#f3d0b0', '#6a4a32', 'curly'),
  doc: { tunic: '#f4f4f0', skin: '#f5c9a0', hair: '#3b2a20', style: 'side', glasses: 'square', collar: true, tie: '#2a4a8a', pants: '#3a3a48', shoes: '#1f1d26', badge: '#2a4a9a' },
};
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 0.5 : ph < 4 ? 1 : 0; };
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, CAST[who], o), x: pos[0], y: pos[1] ?? 0, z: pos[2], ground: 0, ...extra });
const bob = (f, s, a = 0.006) => q(a * Math.sin(f * 0.11 + s), 3);
export const actorsAt = (f, T) => { const S = shotAt(f), out = [];
  const P = (who, seed, o, pos, ex) => out.push(R(T, who, { seed, blink: o.noblink ? 0 : blinkAt(f, seed), bob: bob(f, seed), ...o }, pos, ex));
  if (S.id === 'material' && f >= c(2, 2) - 4) P('doc', 5, { expr: 'squint', R: 'temple', L: 'hang', headTilt: 8 }, [1.25, 0, -0.6]);
  if (S.id === 'stare') { const dk = darkAt(f);
    const ex = dk ? 'shock' : 'stubborn';
    P('dA', 3, { expr: ex, L: 'hang', R: dk ? 'up' : 'point', noblink: !dk }, [1.45, 0, 1.0]);
    P('dB', 7, { expr: ex, L: 'hang', R: 'hang', noblink: !dk }, [1.9, 0, 1.75]);
    P('dC', 11, { expr: dk ? 'shock' : 'nervous', L: 'hang', R: 'hang', noblink: !dk }, [1.0, 0, 0.25]); }
  if (S.id === 'jump') P('dA', 3, { expr: 'shock', L: 'up', R: 'up', headTilt: -6, noblink: true, bob: 0 }, [0.0, 0, 2.5]);
  if (S.id === 'rules') { const k = ramp(f, ls(5), c(5, 1));
    const z = (z0) => lerp(4.6, z0, easeOut(k)), st = k < 1 ? (f % 20) / 20 : 0;
    P('dA', 3, { expr: 'stubborn', R: 'point', L: 'hang', step: st, noblink: true }, [0.4, 0, z(1.2)]);
    P('dB', 7, { expr: 'stubborn', R: 'point', L: 'hang', step: st, noblink: true }, [-0.5, 0, z(1.0)]);
    P('dC', 11, { expr: 'nervous', R: 'hang', L: 'hang', step: st }, [1.4, 0, z(0.4)]); }
  if (S.id === 'blink') { const shout = f >= c(6, 0) - 2 && f < ce(6, 0) + 6;
    P('dC', 11, { expr: shout ? 'shock' : 'nervous', R: shout ? 'cheek' : 'hang', L: shout ? 'cheek' : 'hang', headTilt: shout ? -4 : 0 }, [0.55, 0, 1.6]);
    P('dA', 3, { expr: f > c(6, 1) ? 'stern' : 'stubborn', R: 'point', L: 'hang', noblink: true }, [-0.6, 0, 0.6]); }
  return out; };
export const fxAt = () => [];
