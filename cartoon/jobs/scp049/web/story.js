// SCP-049 "the Plague Doctor" — eerie cartoon short (12 lines). Master = TH. Timing from tm.js (make_tm.py th).
import { CH, LN, TOTAL as TT } from './tm.js';
export const FPS = 30, TOTAL = TT, DECK = 0;
const NL = LN.length;
const c = (l, k) => CH[l][Math.min(k, CH[l].length - 1)][0];
const ls = (l) => (l <= 0 ? 0 : l >= NL ? TOTAL : LN[l][0] - 3);
const IDS = ['hook', 'name', 'mask', 'polite', 'believe', 'sense', 'cure', 'surgery', 'rise', 'told', 'next', 'twist'];
const LIGHT = { hook: 'hall', name: 'cell', mask: 'cell', polite: 'room', believe: 'hall', sense: 'room', cure: 'cell', surgery: 'cell', rise: 'sick', told: 'room', next: 'sick', twist: 'night' };
export const SHOTS = IDS.map((id, i) => ({ id, a: ls(i), b: ls(i + 1) - 1, light: LIGHT[id], L: i }));
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t, lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const base = { sunDisc: '#000000', sat: 1.0, gain: '#ffffff', lift: '#000000', waterDeep: '#1f4f7a', waterShal: '#3f7fa8', glint: '#dfefff' };
export const LIGHTS = {
  hall: { ...base, az: 90, el: 80, sky: '#d8e0ea', ground: '#585c62', hemi: 1.0, sun: '#f0f4ff', sunI: 1.1, fog: '#20242c', fogNear: 18, fogFar: 46, skyTop: '#101218', skyHor: '#20242c', vig: 0.5, shadowExt: 10, sat: 0.95 },
  cell: { ...base, az: 130, el: 72, sky: '#c8d0c8', ground: '#4a4a46', hemi: 0.95, sun: '#eef2e8', sunI: 1.15, fog: '#1a1c1c', fogNear: 14, fogFar: 36, skyTop: '#0a0c0c', skyHor: '#1a1c1c', vig: 0.55, shadowExt: 8, sat: 0.92 },
  room: { ...base, az: 110, el: 75, sky: '#e0e4ea', ground: '#5a5c60', hemi: 1.0, sun: '#fff8ea', sunI: 1.15, fog: '#22252a', fogNear: 14, fogFar: 36, skyTop: '#101216', skyHor: '#22252a', vig: 0.5, shadowExt: 7, sat: 0.95 },
  sick: { ...base, az: 130, el: 70, sky: '#a8d0a0', ground: '#1e2a1a', hemi: 0.9, sun: '#c8f0b0', sunI: 1.05, fog: '#0e180c', fogNear: 10, fogFar: 30, skyTop: '#040804', skyHor: '#0e180c', vig: 0.68, shadowExt: 8, sat: 1.0 },
  night: { ...base, az: 250, el: 40, sky: '#a0b0e0', ground: '#2a2a3a', hemi: 1.05, sun: '#c8d4ff', sunI: 1.0, fog: '#0a0c18', fogNear: 6, fogFar: 18, skyTop: '#020308', skyHor: '#0a0c18', vig: 0.72, shadowExt: 6, sat: 0.9 },
};
export const lightFor = (S, f) => {
  if (S.id === 'twist' && f >= c(11, 3) - 2) { const L = { ...LIGHTS.night }; L.hemi *= 0.65; L.sunI *= 0.55; return L; }
  if (S.id === 'next' && f < c(10, 1) - 3) return { ...LIGHTS.room };
  if (S.id === 'cure' && f >= c(6, 2) - 2) { const L = { ...LIGHTS.cell }; L.sat = 0.7; L.vig = 0.7; return L; }
  return { ...LIGHTS[S.light] }; };
// slow, gliding walk (the robe hides the legs)
const WALK = (f, sp = 0.16) => { const ph = f * sp, s = Math.sin(ph); return { L: [0.25 * s, 0.12, -0.3], R: [-0.25 * s, -0.12, -0.3], y: Math.abs(Math.cos(ph)) * 0.025, sway: ph, side: 0.03 * s }; };
const HALL = 60, ROOM = -60, BED = -140;
const TOUCH = (k) => [lerp(0.05, -1.35, k), -0.1, lerp(-0.25, -0.15, k)];   // right arm reaching forward
export const worldAt = (f) => {
  const S = shotAt(f); let doc = { x: 400 }, ruler = 0, flat = false, bagOpen = 0, mias = [], lamp = 1, bedLamp = 1;
  const k = f - S.a, u = clamp(k / Math.max(1, S.b - S.a));
  switch (S.id) {
    case 'hook': { const t1 = c(0, 1), v = clamp((f - 4) / (t1 - 4)); const z = lerp(-11, -5.4, smooth(v));
      doc = f < t1 ? { x: HALL + 0.1, z, ry: -0.1, ...WALK(f) } : { x: HALL + 0.1, z: -5.4, ry: -0.35, R: TOUCH(smooth((f - t1) / 8)), headX: 0.2 }; break; }
    case 'name': doc = { x: 0, z: 0, ry: 0, headX: f >= c(1, 1) ? 0.0 : 0.1, headZ: 0.05 * Math.sin(k * 0.03) }; ruler = f >= c(1, 2) - 4 ? smooth((f - c(1, 2) + 4) / 12) : 0; break;
    case 'mask': doc = { x: 0, z: 0, ry: 0.2 * Math.sin(k * 0.015), headX: 0.05, headY: -0.15 + 0.3 * u, L: [0.3, 0.3, -0.8], R: [0.05, -0.12, -0.25], eyes: f >= c(2, 2) ? 0.6 : 0 }; break;
    case 'polite': { const bowK = Math.sin(clamp((f - c(3, 0)) / 26) * Math.PI); doc = { x: ROOM, z: -0.5, ry: 0, bow: 0.35 * bowK, headX: 0.2 * bowK, R: f >= c(3, 1) ? [-0.9, -0.4, -0.6] : [0.05, -0.12, -0.25], L: [0.25, 0.5, -1.4] }; break; }
    case 'believe': { doc = { x: HALL + 1.0, z: -2.6, ry: Math.PI + 0.2 * Math.sin(k * 0.02), headY: 0.35 * Math.sin(k * 0.025) };
      const kk = f >= c(4, 1) ? smooth((f - c(4, 1)) / 12) : 0, k2 = f >= c(4, 3) - 4 ? 1 : 0.6;
      mias = [{ x: HALL - 0.8, y: 0, z: -5.2, k: kk * k2 }, { x: HALL + 0.6, y: 0, z: -7.4, k: kk * k2 }, { x: HALL - 0.4, y: 0, z: -10, k: kk * k2 }]; break; }
    case 'sense': { doc = { x: ROOM, z: -0.5, ry: 0, headZ: 0.25 * Math.sin(clamp((f - c(5, 1)) / 20) * 1.6), R: f >= c(5, 2) - 2 ? [-1.4, -0.3, -1.2] : [0.05, -0.12, -0.25] };
      mias = [{ x: ROOM + 0.1, y: 0, z: 0.55, k: f >= c(5, 2) ? smooth((f - c(5, 2)) / 14) * 0.7 : 0 }]; break; }
    case 'cure': { const t = c(6, 1) - 2; doc = { x: 0.2, z: -0.1, ry: 1.2, R: f >= t ? TOUCH(smooth((f - t) / 8)) : [0.05, -0.12, -0.25] }; flat = f >= c(6, 2); break; }
    case 'surgery': { flat = true; bagOpen = f >= c(7, 0) + 4 ? smooth((f - c(7, 0) - 4) / 10) : 0;
      const op = f >= c(7, 1) ? 1 : 0; const saw = op * Math.sin(f * 0.5) * 0.25;
      doc = { x: 1.4, z: -0.95, ry: Math.PI, bow: 0.3 + 0.1 * op, headX: 0.35, R: op ? [-0.9 + saw, -0.15, -0.6] : (bagOpen > 0 ? TOUCH(0.6) : [0.05, -0.12, -0.25]), L: op ? [-0.8 - saw, 0.2, -0.7] : [0.05, 0.12, -0.25] }; break; }
    case 'rise': flat = true; doc = { x: 2.7, z: -0.5, ry: -2.3, headX: 0.1, L: [0.05, 0.12, -0.25], R: [-0.4, -0.3, -0.5] }; break;
    case 'told': { doc = { x: ROOM, z: -0.5, ry: 0, R: f >= c(9, 2) - 3 ? [-1.45, -0.05, -0.05] : [0.05, -0.12, -0.25], headX: f >= c(9, 2) - 3 ? 0.15 : 0.05, eyes: f >= c(9, 2) ? 0.7 : 0 };
      mias = [{ x: ROOM + 0.1, y: 0, z: 0.55, k: f >= c(9, 2) ? smooth((f - c(9, 2)) / 10) : 0 }]; break; }
    case 'next': { flat = true; if (f >= c(10, 1) - 3) doc = { x: -0.4, z: -0.6, ry: 0.4, L: [-0.3, 0.6, -0.9], R: [0.05, -0.12, -0.25], headX: 0.1, eyes: 0.5 }; break; }
    case 'twist': { const t1 = c(11, 1) - 2; doc = { x: BED + 0.6, z: 1.6, ry: -2.25, headX: 0.15, R: f >= t1 ? TOUCH(smooth((f - t1) / 14) * 0.95) : [0.05, -0.12, -0.25], eyes: f >= c(11, 3) - 2 ? 0.9 : 0.2 };
      bedLamp = f >= c(11, 3) - 2 ? (f < c(11, 3) + 4 ? ((f % 2) ? 0.2 : 1) : 0.08) : 1; break; }
  }
  return { doc, ruler, flat, bagOpen, mias, lamp, bedLamp };
};
const K = (f, pos, look, fov = 46, roll = 0) => ({ f, pos, look, fov, roll });
const camKeys = () => ({
  hook: [K(0, [HALL + 1.0, 1.6, -1.2], [HALL - 0.1, 1.5, -7], 50), K(c(0, 1) - 4, [HALL + 0.95, 1.6, -1.6], [HALL - 0.1, 1.55, -5.4], 46), K(c(0, 3) - 2, [HALL + 0.9, 1.5, -1.9], [HALL - 0.2, 1.2, -4.8], 46), K(ls(1) - 1, [HALL + 0.8, 1.3, -2.3], [HALL - 0.5, 0.5, -4.6], 48, 3)],
  name: [K(ls(1), [0.4, 1.5, 5.0], [0, 1.4, -1], 52), K(c(1, 1) - 3, [0.1, 2.0, 1.7], [0, 1.95, 0], 40), K(c(1, 2) - 4, [0.6, 1.4, 3.6], [-0.3, 1.1, 0], 50), K(ls(2) - 1, [0.7, 1.4, 3.9], [-0.3, 1.1, 0], 52)],
  mask: [K(ls(2), [0.5, 2.05, 1.3], [0, 1.95, 0], 42), K(c(2, 2) - 3, [-0.45, 2.0, 1.25], [0, 1.95, 0], 40), K(c(2, 3), [1.4, 1.6, 2.4], [0, 1.3, 0], 50), K(ls(3) - 1, [1.0, 1.8, 2.2], [0, 1.6, 0], 48)],
  polite: [K(ls(3), [ROOM + 3.35, 1.7, 0.05], [ROOM, 1.45, 0.05], 60), K(ls(4) - 1, [ROOM + 2.8, 1.75, -0.2], [ROOM, 1.6, -0.3], 52)],
  believe: [K(ls(4), [HALL - 0.4, 1.9, -0.4], [HALL - 0.1, 1.2, -8], 52), K(c(4, 3) - 3, [HALL - 0.4, 1.85, -0.9], [HALL - 0.1, 1.2, -8], 48), K(ls(5) - 1, [HALL - 0.4, 1.8, -1.2], [HALL - 0.1, 1.2, -8], 46)],
  sense: [K(ls(5), [ROOM + 3.3, 1.65, 0.05], [ROOM, 1.4, 0.05], 58), K(c(5, 2) - 2, [ROOM + 2.6, 1.9, -0.3], [ROOM, 1.8, -0.5], 48), K(ls(6) - 1, [ROOM + 2.4, 1.6, 0.5], [ROOM, 1.3, 0.6], 46)],
  cure: [K(ls(6), [2.2, 1.5, 2.6], [0.8, 1.2, -0.3], 48), K(c(6, 2) - 2, [1.9, 1.4, 2.1], [0.9, 1.1, -0.2], 44), K(c(6, 2) - 1, [4.0, 1.75, -1.4], [3.4, 1.7, -2.6], 34), K(ls(7) - 1, [3.95, 1.72, -1.6], [3.4, 1.7, -2.6], 32)],
  surgery: [K(ls(7), [3.6, 1.7, -0.3], [2.6, 1.0, -1.4], 46), K(c(7, 1) - 2, [3.4, 1.6, -0.2], [2.4, 1.05, -1.4], 44), K(c(7, 1) + 2, [1.4, 2.6, 1.6], [1.4, 0.9, -1.5], 50), K(ls(8) - 1, [1.6, 2.4, 1.3], [1.4, 0.9, -1.5], 46)],
  rise: [K(ls(8), [0.4, 1.5, 1.9], [1.0, 1.0, -1.5], 50), K(c(8, 1) - 2, [1.3, 1.55, 0.9], [1.5, 1.5, -0.6], 40), K(c(8, 2) - 2, [0.2, 1.5, 2.4], [1.4, 1.2, -0.4], 52), K(ls(9) - 1, [0.4, 1.45, 2.0], [1.5, 1.2, -0.2], 48)],
  told: [K(ls(9), [ROOM + 3.35, 1.7, 0.05], [ROOM, 1.45, 0.05], 60), K(c(9, 2) - 3, [ROOM + 1.0, 1.55, 2.6], [ROOM, 1.5, 0.9], 44), K(ls(10) - 1, [ROOM + 0.5, 1.5, 2.2], [ROOM + 0.1, 1.5, 0.9], 38, -2)],
  next: [K(ls(10), [ROOM + 1.6, 1.3, 1.8], [ROOM + 0.3, 0.6, 0.6], 50), K(c(10, 1) - 4, [ROOM + 1.4, 1.25, 1.6], [ROOM + 0.3, 0.6, 0.6], 48), K(c(10, 1) - 3, [0.6, 1.6, 3.4], [-0.1, 1.3, -0.3], 48), K(ls(11) - 1, [0.4, 1.55, 2.6], [0.1, 1.4, -0.2], 42)],
  twist: [K(ls(11), [BED - 2.5, 0.95, -0.5], [BED + 0.6, 1.6, 1.6], 52), K(c(11, 1) + 4, [BED - 2.4, 0.95, -0.4], [BED + 0.4, 1.55, 1.4], 46), K(c(11, 3) - 2, [BED - 2.0, 1.05, -0.1], [BED + 0.5, 1.75, 1.55], 40), K(TOTAL - 1, [BED - 1.6, 1.15, 0.25], [BED + 0.55, 1.8, 1.6], 34)],
});
let CAMS = null;
export const camAt = (f) => { CAMS = CAMS || camKeys(); const S = shotAt(f), Ks = CAMS[S.id]; let i = 0; while (i < Ks.length - 2 && f >= Ks[i + 1].f) i++;
  const a = Ks[i], b = Ks[i + 1]; const hard = b.f - a.f <= 1;
  const u = hard ? (f >= b.f ? 1 : 0) : smooth((f - a.f) / Math.max(1, b.f - a.f));
  const C = { pos: lerp3(a.pos, b.pos, u), look: lerp3(a.look, b.look, u), fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll, b.roll, u) };
  C.pos[0] += 0.012 * Math.sin(f * 0.05); C.pos[1] += 0.01 * Math.sin(f * 0.07);
  const shake = (t0, n = 9, amp = 0.06) => { const k = f - t0; if (k >= 0 && k < n) { const s = amp * (1 - k / n) * (k % 2 ? 1 : -1); C.pos[0] += s; C.pos[1] += s * 0.6; C.roll += s * 40; } };
  if (S.id === 'hook') shake(c(0, 3) - 2, 10, 0.05);
  if (S.id === 'cure') shake(c(6, 2) - 1, 10, 0.04);
  if (S.id === 'rise') shake(c(8, 2) - 2, 10, 0.05);
  if (S.id === 'told') shake(c(9, 2) - 2, 10, 0.05);
  if (S.id === 'twist') shake(c(11, 3), 12, 0.05);
  return C; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const S = shotAt(f), C = camAt(f);
  const cinf = { hook: 6, name: 8, mask: 12, polite: 6, believe: 4, sense: 6, cure: 6, surgery: 4, rise: 8, told: 8, next: 6, twist: 8 }[S.id];
  return { focus: dist(C.pos, C.look), cinf }; };
// ---------- cast ----------
const DC = (tunic, skin, hair, style, extra = {}) => ({ tunic, pants: tunic, skin, hair, style, shoes: '#2a2a2a', badge: '#1e1e28', ...extra });
const CAST = { dA: DC('#ec7a2c', '#e0ac80', '#2a1d16', 'buzz'), dB: DC('#ec7a2c', '#b07850', '#1a1410', 'short'), dC: DC('#ec7a2c', '#f3d0b0', '#6a4a32', 'curly'),
  rs: DC('#f4f4f0', '#f0c8a0', '#3a2a20', 'short', { pants: '#3a4050', badge: '#2a6ab0' }),
  zA: DC('#ec7a2c', '#9ab88a', '#2a1d16', 'buzz'), zR: DC('#e8ece0', '#9ab88a', '#3a2a20', 'short', { pants: '#3a4050', badge: '#2a6ab0' }) };
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 0.5 : ph < 4 ? 1 : 0; };
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, CAST[who], o), x: pos[0], y: pos[1] ?? 0, z: pos[2], ground: 0, ...extra });
const bob = (f, s, a = 0.006) => q(a * Math.sin(f * 0.11 + s), 3);
const ZT = '#c8f0b8';
export const actorsAt = (f, T) => { const S = shotAt(f), out = [];
  const A = (who, seed, o, pos, ex) => out.push(R(T, who, { seed, blink: o.blink ?? blinkAt(f, seed), bob: bob(f, seed), ...o }, pos, ex));
  if (S.id === 'hook') { const fall = f >= c(0, 3) - 2 ? smooth((f - c(0, 3) + 2) / 8) : 0; const dead = fall > 0.5;
    A('dA', 3, { expr: dead ? 'snore' : f >= c(0, 1) ? 'nervous' : 'neutral', blink: dead ? 1 : undefined, R: 'hang', L: 'hang' }, [HALL - 0.5, 0, -4.4], { roll: -fall * 1.5, yaw: 0 }); }
  if (S.id === 'polite' || S.id === 'sense' || S.id === 'told') { const sh = S.id === 'told' && f >= c(9, 2); const nerv = S.id === 'polite' ? 'grin' : S.id === 'sense' ? 'nervous' : sh ? 'shock' : 'neutral';
    A('rs', 21, { expr: nerv, R: S.id === 'sense' ? 'point' : sh ? 'up' : 'hang', L: 'hang' }, [ROOM + 0.1, 0, 0.55]); }
  if (S.id === 'believe') { A('dA', 3, { expr: 'nervous', R: 'hang', L: 'hang' }, [HALL - 0.8, 0, -5.2]); A('rs', 21, { expr: 'neutral', R: 'cheek', L: 'hang' }, [HALL + 0.6, 0, -7.4]); A('dB', 7, { expr: 'nervous', R: 'hang', L: 'hang' }, [HALL - 0.4, 0, -10]); }
  if (S.id === 'cure') { const fall = f >= c(6, 2) ? smooth((f - c(6, 2)) / 8) : 0; A('dB', 7, { expr: fall > 0.5 ? 'snore' : 'nervous', blink: fall > 0.5 ? 1 : undefined, R: 'hang', L: 'hang' }, [1.1, 0, 0.2], { roll: fall * 1.5 }); }
  if (S.id === 'surgery') A('dB', 7, { expr: 'snore', blink: 1, R: 'hang', L: 'hang' }, [0.45, 0.93, -1.6], { roll: -1.5708, blob: false });
  if (S.id === 'rise') { const up = smooth((f - c(8, 0)) / 26); const z = f >= c(8, 1) - 2;
    A(z ? 'zA' : 'dB', 7, { expr: z ? 'stern' : 'snore', blink: z ? 0 : 1, R: z ? 'reach' : 'hang', L: z ? 'reach' : 'hang' }, up < 1 ? [lerp(0.45, 1.6, up), lerp(0.93, 0, up), -0.6] : [1.6, 0, lerp(-0.6, 0.2, clamp((f - c(8, 2)) / 40))], { roll: -1.5708 * (1 - up), blob: up > 0.9, tint: z ? ZT : undefined }); }
  if (S.id === 'next') { if (f < c(10, 1) - 3) {} else A('zR', 23, { expr: 'stern', blink: 0, R: 'reach', L: 'reach' }, [0.6, 0, 0.3], { tint: ZT }); }
  return out; };
export const fxAt = (f) => { const S = shotAt(f); const out = [];
  if (S.id === 'next' && f < c(10, 1) - 3) out.push({ type: 'none' });
  return []; };
