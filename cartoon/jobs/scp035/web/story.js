// SCP-035 "Possessive Mask" — horror episode (12 lines + whisper pre-rolls). Master = TH.
import { CH, LN, TOTAL as TT } from './tm.js';
export const FPS = 30, TOTAL = TT, DECK = 0;
const NL = LN.length;
const c = (l, k) => CH[l][Math.min(k, CH[l].length - 1)][0];
const ls = (l) => (l <= 0 ? 0 : l >= NL ? TOTAL : LN[l][0] - 3);
const LS = (l) => (l <= 0 ? 0 : LN[l - 1][1] + 2);
const IDS = ['hook', 'name', 'flip', 'photos', 'ooze', 'urge', 'wear', 'rot', 'manq', 'clever', 'whisper', 'bed'];
const LIGHT = { hook: 'cell', name: 'cell', flip: 'cell', photos: 'lab', ooze: 'cell', urge: 'cell', wear: 'cell', rot: 'dark', manq: 'dark', clever: 'cell', whisper: 'cell', bed: 'night' };
const B = IDS.map((id, i) => (i === 0 ? 0 : i === 5 ? LS(5) : ls(i)));
export const SHOTS = IDS.map((id, i) => ({ id, a: B[i], b: (i + 1 < IDS.length ? B[i + 1] : TOTAL) - 1, light: LIGHT[id], L: i }));
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t, lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const base = { sunDisc: '#000000', sat: 1.0, gain: '#ffffff', lift: '#000000', waterDeep: '#1f4f7a', waterShal: '#3f7fa8', glint: '#dfefff' };
export const LIGHTS = {
  cell: { ...base, az: 130, el: 75, sky: '#b0a8c0', ground: '#141018', hemi: 0.5, sun: '#e8e0f0', sunI: 0.75, fog: '#06040a', fogNear: 5, fogFar: 18, skyTop: '#000000', skyHor: '#06040a', vig: 0.8, shadowExt: 6, sat: 0.82 },
  dark: { ...base, az: 100, el: 70, sky: '#7a8494', ground: '#101216', hemi: 0.55, sun: '#b8c0d0', sunI: 0.7, fog: '#05060a', fogNear: 3, fogFar: 15, skyTop: '#020203', skyHor: '#05060a', vig: 0.8, shadowExt: 8, sat: 0.75 },
  night: { ...base, az: 250, el: 40, sky: '#8090b8', ground: '#141826', hemi: 0.72, sun: '#a8b8e8', sunI: 0.75, fog: '#06080e', fogNear: 4, fogFar: 14, skyTop: '#020308', skyHor: '#06080e', vig: 0.78, shadowExt: 6, sat: 0.82 },
  lab: { ...base, az: 110, el: 75, sky: '#b8d0c8', ground: '#2a3030', hemi: 0.85, sun: '#e0f0e8', sunI: 1.0, fog: '#0c1210', fogNear: 10, fogFar: 30, skyTop: '#040606', skyHor: '#0c1210', vig: 0.6, shadowExt: 7, sat: 0.9 },
};
const MK = [0, 1.42, -0.58];       // mask in the glass case
const LAB = -30, HALL = 60, BED = -140, DOORX = BED + 2.4;
const JS = () => [[c(0, 2) - 2, 14, 'hook'], [c(8, 2) - 1, 14, 'manq'], [TOTAL - 16, 16, 'end']];
export const jsAt = (f) => { for (const j of JS()) if (f >= j[0] && f < j[0] + j[1]) return { k: f - j[0], n: j[1], kind: j[2] }; return null; };
export const lightFor = (S, f) => {
  const J = jsAt(f); if (J) { const L = { ...LIGHTS[S.light] }; L.gain = '#ffc0b0'; L.sat = 0.55; L.vig = 0.88; L.hemi = Math.max(L.hemi, 0.6); return L; }
  const L = { ...LIGHTS[S.light] }; if (S.light !== 'lab') { const fl = ((f * 7919) % 97) < 4 ? 0.45 : 1; L.hemi *= fl; }
  if (S.id === 'wear' && f >= c(6, 1) - 2 && f < c(6, 1) + 8) { L.gain = '#ff9080'; L.hemi *= 0.5; }
  if (S.id === 'bed' && f >= LN[NL - 1][1]) { L.hemi *= 0.45; L.sunI *= 0.4; }
  return L; };
const faceRy = (p, C) => Math.atan2(C.pos[0] - p[0], C.pos[2] - p[2]);
// a masked card person: mask plane over the bean head
const HEADY = 1.6;
export const worldAt = (f) => {
  const S = shotAt(f), C = camAt(f); let face = null, rings = null, mon = 'photos', lamp = 1, bedLamp = 1, manq = null, tragic = false, faceKind = 'mask', caseRy = 0;
  const k = f - S.a, u = clamp(k / Math.max(1, S.b - S.a));
  switch (S.id) {
    case 'hook': caseRy = 0.15 * Math.sin(f * 0.02); break;
    case 'flip': tragic = f >= c(2, 2); break;
    case 'photos': mon = f >= c(3, 2) ? 'photosT' : 'photos'; tragic = f >= c(3, 2); break;
    case 'urge': rings = [MK[0], MK[1], MK[2] + 0.2, 1, 0]; break;
    case 'wear': if (f >= c(6, 0) + 6) { const p = [0.35, HEADY, 0.75]; face = [p[0], p[1], p[2] + 0.08, 0.8, faceRy(p, C), 1]; } break;
    case 'rot': { const p = [HALL, HEADY, lerp(-4, -7, u)]; face = [p[0], p[1], p[2] + 0.08, 0.8, faceRy(p, C), 1]; tragic = true; break; }
    case 'manq': manq = { z: -6, hy: f >= c(8, 2) - 8 ? 0.0 : 0.9 * (1 - smooth((f - (c(8, 2) - 30)) / 22)) + 0.0, hx: 0.08 * Math.sin(f * 0.05) }; if (f < c(8, 2) - 30) manq.hy = 0.9; tragic = f >= c(8, 1); break;
    case 'clever': rings = [MK[0], MK[1], MK[2] + 0.2, 0.6, 0]; break;
    case 'whisper': rings = [MK[0], MK[1], MK[2] + 0.2, 1.4, 0]; tragic = f >= c(10, 1); break;
    case 'bed': bedLamp = f >= LN[NL - 1][1] ? ((f % 4) ? 0.06 : 0.5) : 0.4; if (f >= LN[NL - 1][1] + 30) { face = [DOORX, 1.5, -2.82, 0.55, 0, 1]; } break;
  }
  const J = jsAt(f);
  if (J) { const d = [C.look[0] - C.pos[0], C.look[1] - C.pos[1], C.look[2] - C.pos[2]], L = Math.hypot(...d);
    const dist = lerp(2.4, 0.8, smooth(J.k / 5)); const p = [C.pos[0] + d[0] / L * dist, C.pos[1] + d[1] / L * dist, C.pos[2] + d[2] / L * dist];
    face = [p[0], p[1], p[2], 1, faceRy(p, C), 1]; tragic = J.kind !== 'hook'; }
  return { p9: [], flash: null, face, faceKind, tragic, caseRy, manq, rings, mist: null, mon, lamp, bedLamp, old: { x: 400 } };
};
const K = (f, pos, look, fov = 46, roll = 0) => ({ f, pos, look, fov, roll });
const camKeys = () => ({
  hook: [K(0, [1.6, 1.5, 3.2], [0, 1.4, -0.6], 50), K(c(0, 2) - 2, [0.5, 1.5, 1.3], MK, 40), K(ls(1) - 1, [0.4, 1.5, 1.1], MK, 38)],
  name: [K(ls(1), [3.4, 0.8, 3.8], [0, 1.2, -0.5], 54), K(c(1, 2), [2.6, 1.0, 3.0], [0, 1.4, -0.8], 50), K(ls(2) - 1, [1.8, 1.2, 2.6], [0, 1.5, -1.6], 46)],
  flip: [K(ls(2), [0.25, 1.48, 0.55], MK, 40), K(ls(3) - 1, [0.12, 1.45, 0.25], MK, 34)],
  photos: [K(ls(3), [LAB + 1.6, 1.5, 1.8], [LAB, 1.4, -1.6], 50), K(ls(4) - 1, [LAB + 0.3, 1.55, 1.0], [LAB, 1.55, -1.9], 46)],
  ooze: [K(ls(4), [0.6, 1.15, 0.8], [0, 1.2, -0.55], 44), K(c(4, 3), [0.45, 1.3, 0.6], [0, 1.3, -0.55], 40), K(ls(5) - 1, [0.4, 1.3, 0.5], [0, 1.35, -0.55], 38)],
  urge: [K(LS(5), [-1.6, 1.6, 3.4], [0, 1.4, -0.6], 50), K(ls(6) - 1, [-1.0, 1.6, 2.4], [0.1, 1.5, -0.3], 44)],
  wear: [K(ls(6), [1.6, 1.7, 3.2], [0.35, 1.6, 0.75], 46), K(c(6, 1), [1.1, 1.8, 2.6], [0.35, 1.75, 0.75], 40), K(ls(7) - 1, [0.95, 1.8, 2.4], [0.35, 1.8, 0.75], 38)],
  rot: [K(ls(7), [HALL + 0.6, 1.5, -1.0], [HALL, 1.5, -6], 48), K(ls(8) - 1, [HALL + 0.4, 1.6, -2.2], [HALL, 1.6, -7], 44)],
  manq: [K(ls(8), [HALL - 0.8, 1.6, -2.6], [HALL, 1.5, -6], 48), K(c(8, 2) - 30, [HALL - 0.4, 1.7, -3.8], [HALL, 1.7, -6], 42), K(c(8, 2) - 1, [HALL - 0.3, 1.75, -4.4], [HALL, 1.78, -6], 38), K(ls(9) - 1, [HALL - 0.3, 1.75, -4.4], [HALL, 1.78, -6], 38)],
  clever: [K(ls(9), [-1.8, 1.4, 2.8], [-0.2, 1.4, -0.3], 50), K(ls(10) - 1, [-1.3, 1.5, 2.2], [-0.2, 1.5, -0.3], 44)],
  whisper: [K(ls(10), [2.8, 2.2, 3.4], [0, 1.2, -0.4], 52), K(ls(11) - 1, [2.0, 1.9, 2.6], [0, 1.3, -0.4], 46)],
  bed: [K(ls(11), [BED - 2.4, 1.0, 1.6], [DOORX, 1.15, -2.9], 54), K(LN[NL - 1][1], [BED - 1.4, 1.05, 0.8], [DOORX, 1.15, -2.9], 46), K(TOTAL - 1, [BED - 0.9, 1.1, 0.4], [DOORX, 1.15, -2.9], 42)],
});
let CAMS = null;
export const camAt = (f) => { CAMS = CAMS || camKeys(); const S = shotAt(f), Ks = CAMS[S.id]; let i = 0; while (i < Ks.length - 2 && f >= Ks[i + 1].f) i++;
  const a = Ks[i], b = Ks[i + 1]; const hard = b.f - a.f <= 1;
  const u = hard ? (f >= b.f ? 1 : 0) : smooth((f - a.f) / Math.max(1, b.f - a.f));
  const C = { pos: lerp3(a.pos, b.pos, u), look: lerp3(a.look, b.look, u), fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll, b.roll, u) };
  C.pos[0] += 0.01 * Math.sin(f * 0.05); C.pos[1] += 0.008 * Math.sin(f * 0.07);
  const shake = (t0, n = 9, amp = 0.06) => { const k = f - t0; if (k >= 0 && k < n) { const s = amp * (1 - k / n) * (k % 2 ? 1 : -1); C.pos[0] += s; C.pos[1] += s * 0.6; C.roll += s * 40; } };
  const J = jsAt(f); if (J) { shake(f - J.k, 12, 0.07); if (J.k < 2) C.flash = 0.75; }
  if (S.id === 'flip') { shake(c(2, 2), 8, 0.03); if (f >= c(2, 2) && f < c(2, 2) + 2) C.flash = 0.5; }
  if (S.id === 'wear') { shake(c(6, 1) - 2, 10, 0.05); if (f >= c(6, 1) - 2 && f < c(6, 1)) C.flash = 0.6; }
  return C; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const S = shotAt(f), C = camAt(f);
  const cinf = { hook: 8, name: 6, flip: 10, photos: 8, ooze: 10, urge: 6, wear: 8, rot: 6, manq: 8, clever: 6, whisper: 6, bed: 8 }[S.id];
  return { focus: dist(C.pos, C.look), cinf }; };
const DC = (tunic, skin, hair, style, extra = {}) => ({ tunic, pants: tunic, skin, hair, style, shoes: '#2a2a2a', badge: '#1e1e28', ...extra });
const CAST = { dA: DC('#ec7a2c', '#e0ac80', '#2a1d16', 'buzz'), dRot: DC('#9a5a2c', '#8a8a70', '#2a1d16', 'buzz'), rs: DC('#f4f4f0', '#f0c8a0', '#3a2a20', 'short', { pants: '#3a4050', badge: '#2a6ab0' }) };
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 0.5 : ph < 4 ? 1 : 0; };
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, CAST[who], o), x: pos[0], y: pos[1] ?? 0, z: pos[2], ground: pos[1] ?? 0, ...extra });
const bob = (f, s, a = 0.006) => q(a * Math.sin(f * 0.11 + s), 3);
export const actorsAt = (f, T) => { const S = shotAt(f), out = [];
  const A = (who, seed, o, pos, ex) => out.push(R(T, who, { seed, blink: o.blink ?? blinkAt(f, seed), bob: bob(f, seed), ...o }, pos, ex));
  const k = f - S.a, u = clamp(k / Math.max(1, S.b - S.a));
  if (S.id === 'urge') A('dA', 3, { expr: 'squint', R: 'reach', L: 'hang', headTilt: 6 }, [lerp(-0.9, -0.45, u), 0, lerp(1.4, 0.55, u)]);
  if (S.id === 'wear') A('dA', 3, { expr: f >= c(6, 1) ? 'neutral' : 'nervous', blink: f >= c(6, 1) ? 0.5 : undefined, R: f < c(6, 0) + 6 ? 'up' : 'hang', L: 'hang' }, [0.35, 0, 0.75]);
  if (S.id === 'rot') A('dRot', 3, { expr: 'neutral', R: 'hang', L: 'hang', headTilt: 10 }, [HALL, 0, lerp(-4, -7, u)]);
  if (S.id === 'photos') A('rs', 21, { expr: f >= c(3, 2) ? 'nervous' : 'squint', R: 'temple', L: 'hang' }, [LAB + 0.7, 0, -0.9]);
  if (S.id === 'clever') A('rs', 21, { expr: f >= c(9, 2) ? 'nervous' : 'squint', R: 'cheek', L: 'hang' }, [-0.9, 0, 0.3]);
  if (S.id === 'whisper') A('rs', 21, { expr: 'nervous', R: 'temple', L: 'temple' }, [1.1, 0, 0.9]);
  return out; };
export const fxAt = () => [];
