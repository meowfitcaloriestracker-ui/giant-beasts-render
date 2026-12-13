// SCP-939 "With Many Voices" — fierce horror episode (12 lines + mimic voice pre-rolls). Master = TH.
import { CH, LN, TOTAL as TT } from './tm.js';
export const FPS = 30, TOTAL = TT, DECK = 0;
const NL = LN.length;
const c = (l, k) => CH[l][Math.min(k, CH[l].length - 1)][0];
const ls = (l) => (l <= 0 ? 0 : l >= NL ? TOTAL : LN[l][0] - 3);
const LS = (l) => (l <= 0 ? 0 : LN[l - 1][1] + 2);      // line start incl. its silent pre-roll (mimic voice plays there)
const IDS = ['hook', 'name', 'body', 'pack', 'weapon', 'copy', 'cant', 'unknown', 'bite', 'breath', 'forget', 'bed'];
const LIGHT = { hook: 'night', name: 'cell', body: 'cell', pack: 'red', weapon: 'red', copy: 'dark', cant: 'lab', unknown: 'dark', bite: 'dark', breath: 'cell', forget: 'dark', bed: 'night' };
const B = IDS.map((id, i) => (i === 0 ? 0 : i === 5 ? LS(5) : ls(i)));
export const SHOTS = IDS.map((id, i) => ({ id, a: B[i], b: (i + 1 < IDS.length ? B[i + 1] : TOTAL) - 1, light: LIGHT[id], L: i }));
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t, lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const base = { sunDisc: '#000000', sat: 1.0, gain: '#ffffff', lift: '#000000', waterDeep: '#1f4f7a', waterShal: '#3f7fa8', glint: '#dfefff' };
export const LIGHTS = {
  night: { ...base, az: 250, el: 40, sky: '#8090b8', ground: '#141826', hemi: 0.72, sun: '#a8b8e8', sunI: 0.75, fog: '#06080e', fogNear: 4, fogFar: 14, skyTop: '#020308', skyHor: '#06080e', vig: 0.78, shadowExt: 6, sat: 0.82 },
  cell: { ...base, az: 130, el: 72, sky: '#d09088', ground: '#2a1414', hemi: 0.78, sun: '#f0c8b8', sunI: 1.0, fog: '#140808', fogNear: 8, fogFar: 26, skyTop: '#060202', skyHor: '#140808', vig: 0.7, shadowExt: 8, sat: 0.9 },
  red: { ...base, az: 120, el: 78, sky: '#ff7a6a', ground: '#2a0808', hemi: 0.78, sun: '#ff9a8a', sunI: 1.0, fog: '#1a0404', fogNear: 6, fogFar: 24, skyTop: '#080102', skyHor: '#1a0404', vig: 0.72, shadowExt: 10, sat: 1.0 },
  dark: { ...base, az: 100, el: 70, sky: '#7a8494', ground: '#101216', hemi: 0.62, sun: '#b8c0d0', sunI: 0.8, fog: '#05060a', fogNear: 3, fogFar: 15, skyTop: '#020203', skyHor: '#05060a', vig: 0.8, shadowExt: 8, sat: 0.78 },
  lab: { ...base, az: 110, el: 75, sky: '#b8d0c8', ground: '#2a3030', hemi: 0.85, sun: '#e0f0e8', sunI: 1.0, fog: '#0c1210', fogNear: 10, fogFar: 30, skyTop: '#040606', skyHor: '#0c1210', vig: 0.6, shadowExt: 7, sat: 0.9 },
};
// ---------- jump scares ----------
const JS = () => [[c(0, 3) + 4, 14, 'door'], [c(8, 1) - 2, 14, 'bite'], [TOTAL - 16, 16, 'end']];
export const jsAt = (f) => { for (const j of JS()) if (f >= j[0] && f < j[0] + j[1]) return { k: f - j[0], n: j[1], kind: j[2] }; return null; };
export const lightFor = (S, f) => {
  const J = jsAt(f); if (J) { const L = { ...LIGHTS[S.light] }; L.gain = '#ffb0a0'; L.sat = 0.75; L.vig = 0.85; L.hemi = Math.max(L.hemi, 0.9) * 1.5; L.sunI = Math.max(L.sunI, 0.9) * 1.3; return L; }
  const L = { ...LIGHTS[S.light] }; const fl = ((f * 7919) % 89) < 5 ? 0.5 : 1; L.hemi *= fl;
  if (S.id === 'bed' && f >= LN[NL - 1][1]) { L.hemi *= 0.45; L.sunI *= 0.4; }
  return L; };
const HALL = 60, LAB = -30, BED = -140, DOORX = BED + 2.4;
const W = (walk, o = {}) => ({ walk, ...o });
export const worldAt = (f) => {
  const S = shotAt(f); let p9 = [], rings = null, mist = null, mon = 'wave', lamp = 1, bedLamp = 1;
  const k = f - S.a, u = clamp(k / Math.max(1, S.b - S.a));
  switch (S.id) {
    case 'hook': bedLamp = 0.35; break;
    case 'name': { const a = k * 0.012; p9 = [W(0.35, { x: Math.sin(a) * 2.2, z: Math.cos(a) * 1.4 - 0.5, ry: a + Math.PI / 2, headX: 0.3, jaw: f >= c(1, 3) - 2 ? 0.8 : 0.1 })]; break; }
    case 'body': p9 = [{ x: 0, z: 0, ry: 0.4, crouch: 0.2, headX: 0.2, headY: 0.2 * Math.sin(k * 0.03), jaw: f >= c(2, 3) ? 0.5 : 0.1 }]; break;
    case 'pack': lamp = 0.3; p9 = [0, 1, 2].map((i) => W(0.4, { x: HALL - 0.9 + i * 0.9, z: lerp(-22 - i * 1.5, -9 - i * 1.5, u), ry: 0, ph: i * 1.7, headX: 0.25, jaw: f >= c(3, 2) ? 0.6 : 0.1 })); break;
    case 'weapon': lamp = 0.3; p9 = [{ x: HALL, z: -6, ry: 0, crouch: 0.3, headX: 0.1, jaw: f >= c(4, 1) - 4 ? 0.9 : 0.2 }]; rings = f >= c(4, 1) - 4 ? [HALL, 1.25, -4.2, 1, 0] : null; break;
    case 'copy': lamp = 0.25; p9 = [{ x: HALL - 0.6, z: -9, ry: 0.15, crouch: 0.4, headX: 0.2, jaw: 0.6 + 0.3 * Math.sin(f * 0.4) }]; rings = [HALL - 0.4, 1.2, -7.4, 1, 0.15]; break;
    case 'cant': break;
    case 'unknown': lamp = 0.25; p9 = [{ x: HALL + 0.6, z: -12, ry: -0.3, crouch: 0.6, headX: 0.35, jaw: 0.4 }]; rings = [HALL + 0.5, 1.0, -10.4, 1, -0.3]; break;
    case 'bite': lamp = 0.25; p9 = [{ x: HALL + 0.2, z: -7.5, ry: -0.1, crouch: 0.5, headX: 0.3, jaw: 0.3 }]; break;
    case 'breath': { const t2 = c(9, 1) - 2; if (f < t2) { p9 = [{ x: 0, z: -0.5, ry: 0.5, headX: 0.1, jaw: 0.5 }]; mist = [0.9, 1.2, 0.9, 0.8, 1]; } else mon = 'bars'; break; }
    case 'forget': lamp = 0.25; p9 = [{ x: HALL, z: -13, ry: 0, crouch: 0.4, headX: 0.25, jaw: 0.7 }]; mist = [HALL, 0.5, -6, -1.2, 0.8]; break;
    case 'bed': bedLamp = f >= LN[NL - 1][1] ? ((f % 4) ? 0.06 : 0.5) : 0.4; break;
  }
  const J = jsAt(f);
  if (J) { const C = camAt(f); const d = [C.look[0] - C.pos[0], C.look[1] - C.pos[1], C.look[2] - C.pos[2]], L = Math.hypot(...d);
    const dist = lerp(3.4, 2.0, smooth(J.k / 5)); const tx = C.pos[0] + d[0] / L * dist, ty = C.pos[1] + d[1] / L * dist, tz = C.pos[2] + d[2] / L * dist;
    const ry = Math.atan2(-d[0], -d[2]) + 0.4; const s = 1.25;
    p9 = [{ x: tx - Math.sin(ry) * 1.3 * s, y: ty - 1.38 * s, z: tz - Math.cos(ry) * 1.3 * s, ry, jaw: 1, headX: -0.3, headY: 0, lunge: 0.15, crouch: 0, s }]; }
  return { p9, rings, mist, mon, lamp, bedLamp, old: { x: 400 } };
};
const K = (f, pos, look, fov = 46, roll = 0) => ({ f, pos, look, fov, roll });
const camKeys = () => ({
  hook: [K(0, [BED - 2.2, 1.05, 1.6], [DOORX, 1.15, -2.9], 52), K(c(0, 1), [BED - 1.4, 1.1, 0.9], [DOORX, 1.15, -2.9], 46), K(c(0, 3) + 4, [BED - 0.6, 1.15, 0.2], [DOORX, 1.2, -2.9], 40), K(ls(1) - 1, [BED - 0.5, 1.15, 0.1], [DOORX, 1.2, -2.9], 40)],
  name: [K(ls(1), [3.4, 0.7, 3.8], [0, 1.0, -0.5], 54), K(c(1, 2), [2.6, 0.9, 3.0], [0, 1.2, -0.8], 50), K(ls(2) - 1, [1.8, 1.0, 2.6], [0, 1.3, -1.6], 46)],
  body: [K(ls(2), [2.4, 1.3, 1.6], [0, 1.0, 0], 50), K(c(2, 3) - 4, [0.8, 1.35, 2.6], [0.4, 1.25, 1.2], 44), K(ls(3) - 1, [0.7, 1.3, 2.3], [0.45, 1.25, 1.3], 40)],
  pack: [K(ls(3), [HALL + 0.3, 0.6, -2.0], [HALL, 1.0, -14], 54), K(ls(4) - 1, [HALL + 0.3, 0.55, -2.6], [HALL, 1.0, -10], 50)],
  weapon: [K(ls(4), [HALL + 0.8, 1.3, -2.4], [HALL, 1.25, -4.6], 46), K(ls(5) - 1, [HALL + 0.5, 1.3, -3.0], [HALL, 1.25, -4.6], 40)],
  copy: [K(LS(5), [HALL + 1.2, 1.5, -1.8], [HALL - 0.5, 1.1, -9], 50), K(ls(6) - 1, [HALL + 1.0, 1.4, -3.8], [HALL - 0.5, 1.2, -8], 44)],
  cant: [K(ls(6), [LAB + 1.6, 1.5, 1.8], [LAB, 1.4, -1.6], 50), K(c(6, 2), [LAB + 0.4, 1.55, 1.3], [LAB, 1.55, -1.9], 48), K(ls(7) - 1, [LAB + 0.3, 1.55, 1.0], [LAB, 1.55, -1.9], 46)],
  unknown: [K(ls(7), [HALL - 0.4, 1.5, -1.0], [HALL + 0.3, 1.0, -12], 50), K(ls(8) - 1, [HALL - 0.3, 1.4, -2.0], [HALL + 0.4, 1.0, -12], 46)],
  bite: [K(ls(8), [HALL - 0.5, 1.4, -2.2], [HALL + 0.2, 1.0, -7.5], 48), K(c(8, 1) - 2, [HALL - 0.3, 1.3, -3.6], [HALL + 0.2, 1.1, -7.5], 44), K(ls(9) - 1, [HALL - 0.3, 1.3, -3.8], [HALL + 0.2, 1.1, -7.5], 44)],
  breath: [K(ls(9), [3.6, 1.5, 3.6], [0.6, 1.1, 0.4], 46), K(c(9, 1) - 3, [3.1, 1.45, 3.1], [0.7, 1.1, 0.5], 44), K(c(9, 1) - 2, [LAB + 0.2, 1.55, 1.5], [LAB, 1.55, -1.9], 50), K(ls(10) - 1, [LAB + 0.1, 1.55, 1.1], [LAB, 1.55, -1.9], 48)],
  forget: [K(ls(10), [HALL + 0.4, 1.6, -1.2], [HALL, 1.1, -12], 50), K(ls(11) - 1, [HALL + 0.3, 1.5, -2.2], [HALL, 1.1, -12], 46)],
  bed: [K(ls(11), [BED - 2.4, 1.0, 1.6], [DOORX, 1.15, -2.9], 54), K(LN[NL - 1][1], [BED - 1.4, 1.05, 0.8], [DOORX, 1.15, -2.9], 46), K(TOTAL - 1, [BED - 0.9, 1.1, 0.4], [DOORX, 1.15, -2.9], 42)],
});
let CAMS = null;
export const camAt = (f) => { CAMS = CAMS || camKeys(); const S = shotAt(f), Ks = CAMS[S.id]; let i = 0; while (i < Ks.length - 2 && f >= Ks[i + 1].f) i++;
  const a = Ks[i], b = Ks[i + 1]; const hard = b.f - a.f <= 1;
  const u = hard ? (f >= b.f ? 1 : 0) : smooth((f - a.f) / Math.max(1, b.f - a.f));
  const C = { pos: lerp3(a.pos, b.pos, u), look: lerp3(a.look, b.look, u), fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll, b.roll, u) };
  C.pos[0] += 0.012 * Math.sin(f * 0.05); C.pos[1] += 0.01 * Math.sin(f * 0.07);
  const shake = (t0, n = 9, amp = 0.06) => { const k = f - t0; if (k >= 0 && k < n) { const s = amp * (1 - k / n) * (k % 2 ? 1 : -1); C.pos[0] += s; C.pos[1] += s * 0.6; C.roll += s * 40; } };
  const J = jsAt(f); if (J) { shake(f - J.k, 12, 0.08); if (J.k < 2) C.flash = 0.75; }
  if (S.id === 'name') shake(c(1, 3) - 2, 10, 0.05);
  if (S.id === 'weapon') shake(c(4, 1) - 2, 10, 0.05);
  return C; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const S = shotAt(f), C = camAt(f);
  const cinf = { hook: 8, name: 6, body: 10, pack: 4, weapon: 10, copy: 6, cant: 8, unknown: 6, bite: 6, breath: 6, forget: 6, bed: 8 }[S.id];
  return { focus: dist(C.pos, C.look), cinf }; };
const DC = (tunic, skin, hair, style, extra = {}) => ({ tunic, pants: tunic, skin, hair, style, shoes: '#2a2a2a', badge: '#1e1e28', ...extra });
const CAST = { dA: DC('#ec7a2c', '#e0ac80', '#2a1d16', 'buzz'), rs: DC('#f4f4f0', '#f0c8a0', '#3a2a20', 'short', { pants: '#3a4050', badge: '#2a6ab0' }) };
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 0.5 : ph < 4 ? 1 : 0; };
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, CAST[who], o), x: pos[0], y: pos[1] ?? 0, z: pos[2], ground: 0, ...extra });
const bob = (f, s, a = 0.006) => q(a * Math.sin(f * 0.11 + s), 3);
export const actorsAt = (f, T) => { const S = shotAt(f), out = [];
  const A = (who, seed, o, pos, ex) => out.push(R(T, who, { seed, blink: o.blink ?? blinkAt(f, seed), bob: bob(f, seed), ...o }, pos, ex));
  const k = f - S.a, u = clamp(k / Math.max(1, S.b - S.a));
  if (S.id === 'cant') A('rs', 21, { expr: f >= c(6, 1) ? 'nervous' : 'squint', R: 'temple', L: 'hang' }, [LAB + 0.7, 0, -0.9]);
  if (S.id === 'unknown') A('dA', 3, { expr: 'nervous', R: 'hang', L: 'hang', headTilt: 6 }, [HALL, 0, lerp(-4, -6.5, u)]);
  if (S.id === 'bite' && !(jsAt(f) || f >= c(8, 1) - 2)) A('dA', 3, { expr: 'nervous', R: 'reach', L: 'hang' }, [HALL - 0.1, 0, lerp(-5.2, -6.0, u)]);
  if (S.id === 'forget') A('dA', 3, { expr: 'neutral', blink: 0.5, R: 'hang', L: 'hang' }, [HALL - 0.1, 0, lerp(-4.2, -8.5, u)]);
  return out; };
export const fxAt = () => [];
