// SCP-1471 "MalO ver1.0.0" — horror episode. Master = TH.
import { CH, LN, TOTAL as TT } from './tm.js';
export const FPS = 30, TOTAL = TT, DECK = 0;
const NL = LN.length;
const c = (l, k) => CH[l][Math.min(k, CH[l].length - 1)][0];
const ls = (l) => (l <= 0 ? 0 : l >= NL ? TOTAL : LN[l][0] - 3);
const LS = (l) => (l <= 0 ? 0 : LN[l - 1][1] + 2);
const IDS = ['hook', 'name', 'store', 'home', 'chat', 'reveal', 'h24', 'h48', 'h72', 'side', 'talk', 'bed'];
const LIGHT = { hook: 'night', name: 'night', store: 'night', home: 'night', chat: 'night', reveal: 'hall2', h24: 'lab', h48: 'dark', h72: 'night', side: 'dark', talk: 'dark', bed: 'night' };
const B = IDS.map((id, i) => (i === 0 ? 0 : ls(i)));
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
  hall2: { ...base, az: 100, el: 70, sky: '#7a8494', ground: '#101216', hemi: 0.5, sun: '#b8c0d0', sunI: 0.75, fog: '#05060a', fogNear: 7, fogFar: 18, skyTop: '#020203', skyHor: '#05060a', vig: 0.82, shadowExt: 8, sat: 0.75 },
  lab: { ...base, az: 110, el: 75, sky: '#b8d0c8', ground: '#2a3030', hemi: 0.85, sun: '#e0f0e8', sunI: 1.0, fog: '#0c1210', fogNear: 10, fogFar: 30, skyTop: '#040606', skyHor: '#0c1210', vig: 0.6, shadowExt: 7, sat: 0.9 },
};
const LAB = -30, HALL = 60, BED = -140, DOORX = BED + 2.4;
const JS = () => [[c(0, 3) - 2, 14, 'hook'], [c(8, 3) - 1, 14, 'h72'], [TOTAL - 16, 16, 'end']];
export const jsAt = (f) => { for (const j of JS()) if (f >= j[0] && f < j[0] + j[1]) return { k: f - j[0], n: j[1], kind: j[2] }; return null; };
export const lightFor = (S, f) => {
  const J = jsAt(f); if (J) { const L = { ...LIGHTS[S.light] }; L.gain = '#ffc0b0'; L.sat = 0.55; L.vig = 0.88; L.hemi = Math.max(L.hemi, 0.7); L.sunI = Math.max(L.sunI, 0.8); return L; }
  const L = { ...LIGHTS[S.light] }; if (S.light !== 'lab') { const fl = ((f * 7919) % 97) < 4 ? 0.45 : 1; L.hemi *= fl; }
  if (['hook', 'name', 'store', 'home', 'chat', 'bed'].includes(S.id)) { L.hemi *= 0.6; L.sunI *= 0.5; }
  return L; };
const sub = (a, b) => a.map((v, i) => v - b[i]), addv = (a, b) => a.map((v, i) => v + b[i]), mul = (a, k) => a.map((v) => v * k);
const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
// phone held in front of the camera (POV)
const povPhone = (C, d = 0.3, dy = -0.015, rz = 0) => { const fw = norm(sub(C.look, C.pos)); const p = addv(C.pos, addv(mul(fw, d), [0, dy, 0])); return [p[0], p[1], p[2], Math.atan2(-fw[0], -fw[2]), Math.asin(fw[1]) * 0.9, 1, rz]; };
const HEADH = 2.55;
export const worldAt = (f) => {
  const S = shotAt(f), C = camAt(f); let phone = null, scr = 'off', m1 = null, lamp = 1, bedLamp = 0.25, glow = 1.2;
  const k = f - S.a, u = clamp(k / Math.max(1, S.b - S.a));
  switch (S.id) {
    case 'hook': phone = povPhone(C, 0.3, -0.01, 0.04 * Math.sin(f * 0.03)); scr = f < c(0, 1) ? ((f % 12) < 6 && f < 40 ? 'buzz' : 'buzz') : 'photoNow'; if (f < 40) phone[6] = 0.03 * Math.sin(f * 2.4); break;
    case 'name': case 'store': phone = povPhone(C, S.id === 'name' ? 0.34 : 0.26); scr = 'store'; break;
    case 'home': phone = povPhone(C, 0.28); scr = 'home'; break;
    case 'chat': phone = povPhone(C, 0.28); scr = 'chat' + (f >= c(4, 2) ? 3 : f >= c(4, 1) ? 2 : 1); break;
    case 'reveal': m1 = { x: HALL, z: -10.5, ry: 0.15, hx: 0.3, tilt: 0.1 }; break;
    case 'h24': m1 = { x: LAB - 2.3, z: -1.5, ry: 0.5, s: 0.82, hx: 0.3, tilt: 0.15 }; break;
    case 'h48': m1 = { x: HALL + 0.4, z: -15, ry: 0, hx: 0.2 }; break;
    case 'h72': m1 = { x: BED + 0.2, z: -1.7, ry: 0.15, s: 0.95, hx: 0.35, tilt: -0.12, armR: -0.2 }; break;
    case 'side': m1 = { x: HALL + 1.15, z: lerp(-5.5, -6.5, u), ry: -0.4, hx: 0.25 }; break;
    case 'talk': m1 = { x: HALL, z: -6.5, ry: 0, hx: 0.1, tilt: 0.35 * Math.sin(f * 0.03), armR: -lerp(0.1, 1.3, smooth(u * 1.4)) }; break;
    case 'bed': phone = [BED - 2.3, 0.8, 0.5, 0, -Math.PI / 2, 1.2, 0.03 * Math.sin(f * 2.2) * ((f % 50) < 30 ? 1 : 0)]; scr = f >= c(11, 1) ? 'buzz' : 'off'; glow = 0.8; break;
  }
  const J = jsAt(f);
  if (J) { const f0 = sub(C.look, C.pos); const fw = norm([f0[0], 0, f0[2]]); const dist = lerp(3.0, 1.15, smooth(J.k / 5)); const p = addv(C.pos, mul(fw, dist)); const ry = Math.atan2(-fw[0], -fw[2]) + 0.35; const s = 0.9;
    m1 = { x: p[0] - Math.sin(ry) * 0.2 * s, y: p[1] - HEADH * s, z: p[2] - Math.cos(ry) * 0.2 * s, ry, s, hx: -0.1, armR: -0.9, armL: -0.9, lean: 0.1 }; phone = null; }
  return { p9: [], flash: null, face: null, faceKind: 'mask', tragic: false, caseRy: 0, manq: null, rings: null, mist: null, mon: 'none', lamp, bedLamp, phone, scr, glow, m1, old: { x: 400 } };
};
const K = (f, pos, look, fov = 46, roll = 0) => ({ f, pos, look, fov, roll });
const bedC = [BED - 2.0, 1.15, 1.4], bedL = [BED + 0.5, 1.0, -2.0];
const camKeys = () => ({
  hook: [K(0, bedC, bedL, 50), K(ls(1) - 1, [BED - 1.9, 1.15, 1.3], bedL, 48)],
  name: [K(ls(1), [BED - 2.0, 1.15, 1.4], [BED - 2.0, 0.95, 0.4], 50), K(ls(2) - 1, [BED - 2.0, 1.15, 1.4], [BED - 2.0, 0.98, 0.4], 46)],
  store: [K(ls(2), [BED - 2.0, 1.15, 1.4], [BED - 2.1, 0.98, 0.4], 46, 3), K(ls(3) - 1, [BED - 2.0, 1.15, 1.4], [BED - 2.1, 0.98, 0.4], 42, 3)],
  home: [K(ls(3), [BED - 2.0, 1.15, 1.4], [BED - 1.9, 0.98, 0.4], 46, -3), K(ls(4) - 1, [BED - 2.0, 1.15, 1.4], [BED - 1.9, 0.98, 0.4], 42, -3)],
  chat: [K(ls(4), [BED - 2.0, 1.15, 1.4], [BED - 2.0, 0.98, 0.4], 44), K(ls(5) - 1, [BED - 2.0, 1.15, 1.4], [BED - 2.0, 0.98, 0.4], 40)],
  reveal: [K(ls(5), [HALL + 0.5, 0.4, -6.4], [HALL, 0.6, -10.5], 54), K(c(5, 1), [HALL + 0.5, 1.0, -6.8], [HALL, 2.3, -10.5], 50), K(ls(6) - 1, [HALL + 0.5, 1.9, -7.3], [HALL, 2.45, -10.5], 44)],
  h24: [K(ls(6), [LAB + 1.6, 1.6, 2.6], [LAB - 0.6, 1.3, -1.2], 54), K(ls(7) - 1, [LAB + 1.4, 1.6, 2.2], [LAB - 0.8, 1.4, -1.3], 50)],
  h48: [K(ls(7), [HALL - 0.3, 1.5, -1.5], [HALL + 0.2, 1.4, -10], 50), K(ls(8) - 1, [HALL - 0.3, 1.5, -2.0], [HALL + 0.2, 1.5, -10], 46)],
  h72: [K(ls(8), [BED + 2.4, 1.5, 2.4], [BED - 0.2, 1.2, -1.0], 54), K(c(8, 3) - 1, [BED + 1.6, 1.6, 1.4], [BED + 0.1, 1.6, -1.3], 46), K(ls(9) - 1, [BED + 1.6, 1.6, 1.4], [BED + 0.1, 1.6, -1.3], 46)],
  side: [K(ls(9), [HALL - 0.2, 1.55, -2.6], [HALL - 0.3, 1.45, -8], 46), K(c(9, 1), [HALL - 0.2, 1.55, -3.0], [HALL - 0.2, 1.45, -8], 46), K(c(9, 1) + 14, [HALL - 0.1, 1.6, -3.0], [HALL + 1.2, 1.9, -6], 46), K(ls(10) - 1, [HALL - 0.1, 1.6, -3.1], [HALL + 1.2, 2.0, -6], 44)],
  talk: [K(ls(10), [HALL + 0.5, 1.4, -2.4], [HALL, 1.9, -6.5], 50), K(ls(11) - 1, [HALL + 0.3, 1.6, -3.4], [HALL, 2.2, -6.5], 44)],
  bed: [K(ls(11), [BED - 0.4, 1.6, 2.6], [BED - 2.3, 0.75, 0.5], 50), K(c(11, 2) + 10, [BED - 1.5, 1.3, 1.5], [BED - 2.3, 0.8, 0.5], 44), K(TOTAL - 17, [BED - 1.9, 1.15, 1.1], [BED - 2.3, 0.8, 0.5], 40), K(TOTAL - 16, [BED - 1.0, 1.5, 1.6], [BED + 0.5, 1.5, -2.0], 50), K(TOTAL - 1, [BED - 1.0, 1.5, 1.6], [BED + 0.5, 1.5, -2.0], 50)],
});
let CAMS = null;
export const camAt = (f) => { CAMS = CAMS || camKeys(); const S = shotAt(f), Ks = CAMS[S.id]; let i = 0; while (i < Ks.length - 2 && f >= Ks[i + 1].f) i++;
  const a = Ks[i], b = Ks[i + 1]; const hard = b.f - a.f <= 1;
  const u = hard ? (f >= b.f ? 1 : 0) : smooth((f - a.f) / Math.max(1, b.f - a.f));
  const C = { pos: lerp3(a.pos, b.pos, u), look: lerp3(a.look, b.look, u), fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll, b.roll, u) };
  C.pos[0] += 0.01 * Math.sin(f * 0.05); C.pos[1] += 0.008 * Math.sin(f * 0.07);
  const shake = (t0, n = 9, amp = 0.06) => { const k = f - t0; if (k >= 0 && k < n) { const s = amp * (1 - k / n) * (k % 2 ? 1 : -1); C.pos[0] += s; C.pos[1] += s * 0.6; C.roll += s * 40; } };
  const J = jsAt(f); if (J) { shake(f - J.k, 12, 0.07); if (J.k < 2) C.flash = 0.75; }
  if (['h24', 'h48'].includes(S.id) && f - S.a < 3) C.flash = 0.55;     // "photo" flash
  if (S.id === 'side' && f >= c(9, 1) && f < c(9, 1) + 3) C.flash = 0.3;
  return C; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const S = shotAt(f), C = camAt(f);
  const pov = ['hook', 'name', 'store', 'home', 'chat'].includes(S.id) && !jsAt(f);
  return { focus: pov ? 0.3 : dist(C.pos, C.look), cinf: pov ? 14 : 6 }; };
const DC = (tunic, skin, hair, style, extra = {}) => ({ tunic, pants: tunic, skin, hair, style, shoes: '#2a2a2a', badge: '#1e1e28', ...extra });
const CAST = { usr: DC('#5a78b0', '#e0ac80', '#1e1a18', 'short', { pants: '#3a4a70', badge: '#5a78b0' }) };
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 0.5 : ph < 4 ? 1 : 0; };
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, CAST[who], o), x: pos[0], y: pos[1] ?? 0, z: pos[2], ground: pos[1] ?? 0, ...extra });
const bob = (f, s, a = 0.006) => q(a * Math.sin(f * 0.11 + s), 3);
export const actorsAt = (f, T) => { const S = shotAt(f), out = [];
  const A = (who, seed, o, pos, ex) => out.push(R(T, who, { seed, blink: o.blink ?? blinkAt(f, seed), bob: bob(f, seed), ...o }, pos, ex));
  const k = f - S.a, u = clamp(k / Math.max(1, S.b - S.a));
  if (jsAt(f)) return out;
  if (S.id === 'h24') A('usr', 5, { expr: 'neutral', R: 'cheek', L: 'hang' }, [LAB + 0.2, 0, -0.6]);
  if (S.id === 'h48') A('usr', 5, { expr: 'squint', R: 'hang', L: 'hang' }, [HALL + 0.1, 0, lerp(-7, -5, u)]);
  if (S.id === 'h72') A('usr', 5, { expr: f >= c(8, 1) ? 'nervous' : 'squint', R: 'cheek', L: 'hang' }, [BED + 0.3, 0, -0.8]);
  if (S.id === 'side') A('usr', 5, { expr: f >= c(9, 1) + 10 ? 'nervous' : 'squint', R: 'hang', L: 'hang', headTilt: f >= c(9, 1) + 10 ? 8 : 0 }, [HALL - 0.3, 0, lerp(-5.6, -5.0, u)]);
  return out; };
export const fxAt = () => [];
