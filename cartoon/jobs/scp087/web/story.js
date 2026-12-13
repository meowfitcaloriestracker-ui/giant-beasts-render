// SCP-087 "The Stairwell" — horror episode (12 lines + crying-child pre-rolls). Master = TH.
import { CH, LN, TOTAL as TT } from './tm.js';
export const FPS = 30, TOTAL = TT, DECK = 0;
const NL = LN.length;
const c = (l, k) => CH[l][Math.min(k, CH[l].length - 1)][0];
const ls = (l) => (l <= 0 ? 0 : l >= NL ? TOTAL : LN[l][0] - 3);
const LS = (l) => (l <= 0 ? 0 : LN[l - 1][1] + 2);
const IDS = ['hook', 'name', 'steps', 'nolight', 'swallow', 'child', 'depth', 'feeds', 'face', 'last', 'unknown', 'bed'];
const LIGHT = { hook: 'stair', name: 'top', steps: 'stair', nolight: 'stair', swallow: 'stair', child: 'stair', depth: 'lab', feeds: 'lab', face: 'stair', last: 'top', unknown: 'stair', bed: 'night' };
const B = IDS.map((id, i) => (i === 0 ? 0 : i === 5 ? LS(5) : ls(i)));
export const SHOTS = IDS.map((id, i) => ({ id, a: B[i], b: (i + 1 < IDS.length ? B[i + 1] : TOTAL) - 1, light: LIGHT[id], L: i }));
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t, lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const base = { sunDisc: '#000000', sat: 1.0, gain: '#ffffff', lift: '#000000', waterDeep: '#1f4f7a', waterShal: '#3f7fa8', glint: '#dfefff' };
export const LIGHTS = {
  stair: { ...base, az: 100, el: 80, sky: '#606870', ground: '#08080a', hemi: 0.22, sun: '#9098a8', sunI: 0.12, fog: '#010102', fogNear: 2.5, fogFar: 9.5, skyTop: '#000000', skyHor: '#010102', vig: 0.82, shadowExt: 6, sat: 0.8 },
  top: { ...base, az: 120, el: 75, sky: '#a8a8a0', ground: '#141412', hemi: 0.55, sun: '#e0d8c0', sunI: 0.6, fog: '#040404', fogNear: 4, fogFar: 14, skyTop: '#000000', skyHor: '#040404', vig: 0.75, shadowExt: 6, sat: 0.85 },
  night: { ...base, az: 250, el: 40, sky: '#8090b8', ground: '#141826', hemi: 0.72, sun: '#a8b8e8', sunI: 0.75, fog: '#06080e', fogNear: 4, fogFar: 14, skyTop: '#020308', skyHor: '#06080e', vig: 0.78, shadowExt: 6, sat: 0.82 },
  lab: { ...base, az: 110, el: 75, sky: '#b8d0c8', ground: '#2a3030', hemi: 0.85, sun: '#e0f0e8', sunI: 1.0, fog: '#0c1210', fogNear: 10, fogFar: 30, skyTop: '#040606', skyHor: '#0c1210', vig: 0.6, shadowExt: 7, sat: 0.9 },
};
// ---------- stair geometry (matches world_087) ----------
const SX = 150, FLH = 2.6, RUN = 3.33;
const SP = (k, u) => { const side = k % 2 ? 0.66 : -0.66, dir = k % 2 ? -1 : 1, z0 = k % 2 ? RUN : 0; return [SX + side, -k * FLH - u * FLH, z0 + dir * u * RUN]; };
const PLAT = (k) => [SX, -(k + 1) * FLH, k % 2 ? -0.75 : RUN + 0.75];
const LAB = -30, BED = -140, DOORX = BED + 2.4;
// ---------- jump scares ----------
const JS = () => [[c(0, 2) + 8, 14, 'hook'], [c(8, 2) - 1, 14, 'face'], [TOTAL - 16, 16, 'end']];
export const jsAt = (f) => { for (const j of JS()) if (f >= j[0] && f < j[0] + j[1]) return { k: f - j[0], n: j[1], kind: j[2] }; return null; };
export const lightFor = (S, f) => {
  const J = jsAt(f); if (J) { const L = { ...LIGHTS[S.light] }; L.gain = '#ffd0c8'; L.sat = 0.6; L.vig = 0.88; L.hemi = Math.max(L.hemi, 0.5); return L; }
  const L = { ...LIGHTS[S.light] }; if (S.light !== 'lab') { const fl = ((f * 7919) % 97) < 4 ? 0.45 : 1; L.hemi *= fl; }
  if (S.id === 'last' && f >= c(9, 3) - 2) { L.gain = '#ff8070'; L.hemi *= ((f % 10) < 5 ? 1 : 0.5); }
  if (S.id === 'bed' && f >= LN[NL - 1][1]) { L.hemi *= 0.45; L.sunI *= 0.4; }
  return L; };
export const worldAt = (f) => {
  const S = shotAt(f), C = camAt(f); let flash = null, face = null, rings = null, mon = 'depth', lamp = 1, bedLamp = 1;
  const k = f - S.a, u = clamp(k / Math.max(1, S.b - S.a));
  const pov = (I = 7) => { flash = [C.pos[0] + 0.15, C.pos[1] - 0.25, C.pos[2], C.look[0], C.look[1], C.look[2], I]; };
  switch (S.id) {
    case 'hook': pov(7); break;
    case 'name': pov(3); break;
    case 'steps': pov(7); break;
    case 'nolight': { const p = PLAT(3); flash = [p[0] + 0.2, p[1] + 1.25, p[2] - 0.2, ...SP(4, 0.7), 8]; break; }
    case 'swallow': pov(lerp(9, 4, u)); break;
    case 'child': { pov(5); const p = SP(7, 0); rings = [p[0], p[1] + 0.5, p[2], 1, Math.PI / 2]; break; }
    case 'depth': mon = 'depth'; break;
    case 'feeds': mon = 'feeds'; break;
    case 'face': { const dp = dAt(f); flash = [dp[0] + 0.1, dp[1] + 1.25, dp[2] + 0.25, ...SP(10, 0.95), 9]; if (f >= c(8, 2) - 30) { const fp = SP(10, 0.98); face = [fp[0], fp[1] + 1.4, fp[2], 1, faceRy(fp, C), smooth((f - (c(8, 2) - 30)) / 20)]; } break; }
    case 'last': { if (f < c(9, 3) - 2) { const dp = SP(2, clamp(u * 1.6)); flash = [dp[0], dp[1] + 1.2, dp[2], ...SP(3, 0.6), 4 * (1 - u)]; } else pov(2); break; }
    case 'unknown': pov(6); break;
    case 'bed': bedLamp = f >= LN[NL - 1][1] ? ((f % 4) ? 0.06 : 0.5) : 0.4; if (f >= LN[NL - 1][1] + 40) face = [DOORX, 1.5, -2.82, 0.6, 0, 0.35]; break;
  }
  const J = jsAt(f);
  if (J) { const d = [C.look[0] - C.pos[0], C.look[1] - C.pos[1], C.look[2] - C.pos[2]], L = Math.hypot(...d);
    const dist = lerp(2.4, 0.85, smooth(J.k / 5)); const p = [C.pos[0] + d[0] / L * dist, C.pos[1] + d[1] / L * dist, C.pos[2] + d[2] / L * dist];
    face = [p[0], p[1], p[2], 1, faceRy(p, C), 1]; if (!flash) pov(8); }
  return { p9: [], flash, face, rings, mist: null, mon, lamp, bedLamp, old: { x: 400 } };
};
const faceRy = (p, C) => Math.atan2(C.pos[0] - p[0], C.pos[2] - p[2]);
// D-class walking down flight 10 for the face shot
const dAt = (f) => { const S = SHOTS[8]; const u = clamp((f - S.a) / Math.max(1, c(8, 2) - 20 - S.a)) * 0.55; return SP(10, u); };
const K = (f, pos, look, fov = 46, roll = 0) => ({ f, pos, look, fov, roll });
const add3 = (a, b) => a.map((v, i) => v + b[i]);
const camKeys = () => {
  const p0 = SP(0, 0), p2 = SP(2, 0), P3 = PLAT(3), d8 = SP(10, 0);
  return {
    hook: [K(0, add3(SP(0, -0.15), [0, 1.6, 0]), add3(SP(0, 0.9), [0, 0.4, 0]), 58), K(c(0, 2) + 8, add3(SP(0, 0.12), [0, 1.55, 0]), add3(SP(0, 0.95), [0, 0.3, 0]), 50), K(ls(1) - 1, add3(SP(0, 0.15), [0, 1.55, 0]), add3(SP(0, 0.95), [0, 0.3, 0]), 48)],
    name: [K(ls(1), [SX - 0.3, 1.5, 0.6], [SX + 0.2, 1.9, -3.5], 52), K(ls(2) - 1, [SX - 0.1, 1.6, -1.0], [SX + 0.3, 2.1, -3.5], 44)],
    steps: [K(ls(2), add3(SP(2, 0.0), [0.1, 1.6, -0.6]), add3(SP(2, 0.7), [0, 0, 0]), 54), K(c(2, 2), add3(SP(2, 0.75), [0.1, 1.6, 0]), add3(PLAT(2), [0, 0, 0]), 54), K(ls(3) - 1, add3(PLAT(2), [0.3, 1.6, 0.3]), add3(SP(3, 0.6), [0, 0, 0]), 54)],
    nolight: [K(ls(3), add3(P3, [0.66, 1.9, 2.7]), add3(P3, [0, 1.0, -0.6]), 54), K(ls(4) - 1, add3(P3, [0.66, 1.75, 2.2]), add3(P3, [0, 1.0, -0.6]), 50)],
    swallow: [K(ls(4), add3(SP(5, 0), [0, 1.6, 0.2]), add3(SP(5, 1), [0, 0, 0]), 54), K(ls(5) - 1, add3(SP(5, 0.15), [0, 1.6, 0]), add3(SP(5, 1), [0, -0.5, 0]), 50)],
    child: [K(LS(5), add3(PLAT(6), [0, 1.6, 0]), add3(SP(7, 0.8), [0, -0.3, 0]), 54), K(ls(6) - 1, add3(PLAT(6), [-0.3, 1.5, -0.3]), add3(SP(7, 1), [0, -0.5, 0]), 46)],
    depth: [K(ls(6), [LAB + 1.6, 1.5, 1.8], [LAB, 1.4, -1.6], 50), K(ls(7) - 1, [LAB + 0.3, 1.55, 1.0], [LAB, 1.55, -1.9], 46)],
    feeds: [K(ls(7), [LAB - 0.6, 1.55, 1.3], [LAB, 1.55, -1.9], 48), K(ls(8) - 1, [LAB + 0.1, 1.55, 0.9], [LAB, 1.55, -1.9], 44)],
    face: [K(ls(8), add3(d8, [0.2, 2.2, -1.6]), add3(SP(10, 0.5), [0, 0.6, 0]), 52), K(c(8, 2) - 30, add3(SP(10, 0.35), [0.15, 1.9, -1.1]), add3(SP(10, 0.98), [0, 1.2, 0]), 46), K(c(8, 2) - 1, add3(SP(10, 0.45), [0.15, 1.75, -0.6]), add3(SP(10, 0.98), [0, 1.35, 0]), 42), K(ls(9) - 1, add3(SP(10, 0.45), [0.15, 1.75, -0.6]), add3(SP(10, 0.98), [0, 1.35, 0]), 42)],
    last: [K(ls(9), add3(p2, [0.1, 1.8, -0.8]), add3(SP(2, 0.9), [0, 0, 0]), 50), K(c(9, 3) - 3, add3(p2, [0.1, 1.7, -0.4]), add3(SP(3, 0.3), [0, 0, 0]), 46), K(c(9, 3) - 2, [SX - 0.3, 1.6, -0.6], [SX + 0.2, 1.9, -3.5], 50), K(ls(10) - 1, [SX - 0.1, 1.6, -1.4], [SX + 0.3, 2.1, -3.5], 44)],
    unknown: [K(ls(10), add3(SP(14, 0), [0, 1.6, 0]), add3(SP(14, 1), [0, 0, 0]), 54), K(ls(11) - 1, add3(SP(14, 0.85), [0, 1.6, 0]), add3(SP(15, 0.3), [0, -0.5, 0]), 54)],
    bed: [K(ls(11), [BED - 2.4, 1.0, 1.6], [DOORX, 1.15, -2.9], 54), K(LN[NL - 1][1], [BED - 1.4, 1.05, 0.8], [DOORX, 1.15, -2.9], 46), K(TOTAL - 1, [BED - 0.9, 1.1, 0.4], [DOORX, 1.15, -2.9], 42)],
  }; };
let CAMS = null;
export const camAt = (f) => { CAMS = CAMS || camKeys(); const S = shotAt(f), Ks = CAMS[S.id]; let i = 0; while (i < Ks.length - 2 && f >= Ks[i + 1].f) i++;
  const a = Ks[i], b = Ks[i + 1]; const hard = b.f - a.f <= 1;
  const u = hard ? (f >= b.f ? 1 : 0) : smooth((f - a.f) / Math.max(1, b.f - a.f));
  const C = { pos: lerp3(a.pos, b.pos, u), look: lerp3(a.look, b.look, u), fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll, b.roll, u) };
  const walk = ['steps', 'unknown', 'swallow'].includes(S.id) ? 0.03 : 0.012;
  C.pos[0] += 0.012 * Math.sin(f * 0.05); C.pos[1] += walk * Math.abs(Math.sin(f * 0.18));
  const shake = (t0, n = 9, amp = 0.06) => { const k = f - t0; if (k >= 0 && k < n) { const s = amp * (1 - k / n) * (k % 2 ? 1 : -1); C.pos[0] += s; C.pos[1] += s * 0.6; C.roll += s * 40; } };
  const J = jsAt(f); if (J) { shake(f - J.k, 12, 0.07); if (J.k < 2) C.flash = 0.75; }
  if (S.id === 'last') shake(c(9, 3) - 2, 10, 0.05);
  return C; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const S = shotAt(f), C = camAt(f);
  const cinf = { hook: 6, name: 6, steps: 4, nolight: 8, swallow: 4, child: 6, depth: 8, feeds: 8, face: 6, last: 6, unknown: 4, bed: 8 }[S.id];
  return { focus: dist(C.pos, C.look), cinf }; };
const DC = (tunic, skin, hair, style, extra = {}) => ({ tunic, pants: tunic, skin, hair, style, shoes: '#2a2a2a', badge: '#1e1e28', ...extra });
const CAST = { dA: DC('#ec7a2c', '#e0ac80', '#2a1d16', 'buzz'), rs: DC('#f4f4f0', '#f0c8a0', '#3a2a20', 'short', { pants: '#3a4050', badge: '#2a6ab0' }) };
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 0.5 : ph < 4 ? 1 : 0; };
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, CAST[who], o), x: pos[0], y: pos[1] ?? 0, z: pos[2], ground: pos[1] ?? 0, ...extra });
const bob = (f, s, a = 0.006) => q(a * Math.sin(f * 0.11 + s), 3);
export const actorsAt = (f, T) => { const S = shotAt(f), out = [];
  const A = (who, seed, o, pos, ex) => out.push(R(T, who, { seed, blink: o.blink ?? blinkAt(f, seed), bob: bob(f, seed), ...o }, pos, ex));
  const k = f - S.a, u = clamp(k / Math.max(1, S.b - S.a));
  if (S.id === 'nolight') { const p = PLAT(3); A('dA', 3, { expr: 'nervous', R: 'reach', L: 'hang' }, [p[0], p[1], p[2] - 0.35]); }
  if (S.id === 'feeds') A('rs', 21, { expr: f >= c(7, 1) ? 'nervous' : 'squint', R: 'temple', L: 'hang' }, [LAB + 0.7, 0, -0.9]);
  if (S.id === 'face' && !jsAt(f)) { const p = dAt(f); A('dA', 3, { expr: f >= c(8, 2) - 25 ? 'nervous' : 'squint', R: 'reach', L: 'hang', headTilt: 4 }, [p[0], p[1] - 0.1, p[2]]); }
  if (S.id === 'last' && f < c(9, 3) - 2) { const p = SP(2, clamp(u * 1.6)); A('dA', 3, { expr: 'nervous', R: 'reach', L: 'hang' }, [p[0], p[1] - 0.1, p[2]]); }
  return out; };
export const fxAt = () => [];
