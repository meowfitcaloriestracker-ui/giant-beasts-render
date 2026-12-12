// SCP-999 "the Tickle Monster" — cute bedtime episode (12 lines). Master = TH. Timing from tm.js (make_tm.py th).
import { CH, LN, TOTAL as TT } from './tm.js';
export const FPS = 30, TOTAL = TT, DECK = 0;
const NL = LN.length;
const c = (l, k) => CH[l][Math.min(k, CH[l].length - 1)][0];
const ls = (l) => (l <= 0 ? 0 : l >= NL ? TOTAL : LN[l][0] - 3);
const IDS = ['hook', 'name', 'desc', 'puppy', 'happy', 'candy', 'test', 'fear', 'tickle', 'wave', 'rescue', 'bed'];
const LIGHT = { hook: 'hall', name: 'play', desc: 'play', puppy: 'play', happy: 'play', candy: 'play', test: 'arena', fear: 'arena', tickle: 'arena', wave: 'pink', rescue: 'red', bed: 'cozy' };
export const SHOTS = IDS.map((id, i) => ({ id, a: ls(i), b: ls(i + 1) - 1, light: LIGHT[id], L: i }));
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t, lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const base = { sunDisc: '#000000', sat: 1.0, gain: '#ffffff', lift: '#000000', waterDeep: '#1f4f7a', waterShal: '#3f7fa8', glint: '#dfefff' };
export const LIGHTS = {
  hall: { ...base, az: 90, el: 80, sky: '#b0b8c4', ground: '#30343a', hemi: 0.75, sun: '#e0e6f4', sunI: 1.0, fog: '#1a1e26', fogNear: 14, fogFar: 40, skyTop: '#0c0e14', skyHor: '#1a1e26', vig: 0.6, shadowExt: 10, sat: 0.9 },
  play: { ...base, az: 120, el: 60, sky: '#d8c8b0', ground: '#4a3a2a', hemi: 0.82, sun: '#f0dcc0', sunI: 1.0, fog: '#2a2018', fogNear: 8, fogFar: 26, skyTop: '#0e0a08', skyHor: '#2a2018', vig: 0.62, shadowExt: 7, sat: 0.85 },
  arena: { ...base, az: 140, el: 70, sky: '#d0d8e4', ground: '#4a4c50', hemi: 1.0, sun: '#f4f6ff', sunI: 1.2, fog: '#1c1e24', fogNear: 22, fogFar: 60, skyTop: '#0e1014', skyHor: '#1c1e24', vig: 0.5, shadowExt: 12, sat: 0.95 },
  pink: { ...base, az: 140, el: 70, sky: '#ffb0e8', ground: '#4a2040', hemi: 1.0, sun: '#ffd0f4', sunI: 1.2, fog: '#2a0c24', fogNear: 18, fogFar: 50, skyTop: '#10040c', skyHor: '#2a0c24', vig: 0.55, shadowExt: 12, sat: 1.1 },
  red: { ...base, az: 120, el: 78, sky: '#ff8a7a', ground: '#3a0e0e', hemi: 0.9, sun: '#ffb0a0', sunI: 1.1, fog: '#2a0808', fogNear: 12, fogFar: 40, skyTop: '#100204', skyHor: '#2a0808', vig: 0.6, shadowExt: 10, sat: 1.05 },
  cozy: { ...base, az: 230, el: 40, sky: '#c8b8a0', ground: '#1a1420', hemi: 0.8, sun: '#e8c890', sunI: 0.85, fog: '#1a1420', fogNear: 6, fogFar: 18, skyTop: '#06040a', skyHor: '#1a1420', vig: 0.6, shadowExt: 6, sat: 1.0 },
};
// ---------- jump scares: [start frame, length, kind] ----------
const JS = () => [[c(0, 3) - 2, 12, 'blob'], [c(9, 1) - 3, 12, 'croc'], [TOTAL - 16, 16, 'end']];
export const jsAt = (f) => { for (const j of JS()) if (f >= j[0] && f < j[0] + j[1]) return { k: f - j[0], n: j[1], kind: j[2] }; return null; };
export const lightFor = (S, f) => {
  const J = jsAt(f); if (J) { const L = { ...LIGHTS[S.light] }; L.gain = '#ff9a8a'; L.sat = 0.6; L.vig = 0.85; L.hemi *= 0.8; return L; }
  if (S.id === 'bed' && f >= TOTAL - 30) { const L = { ...LIGHTS.cozy }; L.hemi *= 0.35; L.sunI *= 0.3; return L; }
  if (S.light === 'play') { const L = { ...LIGHTS.play }; const fl = ((f * 7919) % 97) < 4 ? 0.55 : 1; L.hemi *= fl; return L; }
  if (S.id === 'wave' && f < c(9, 1) - 2) return { ...LIGHTS.arena };
  return { ...LIGHTS[S.light] }; };
const HALL = 60, PLAY = -90, AR = -60, BED = -140;
const HOP = (f, sp = 0.22) => { const ph = (f * sp) % (Math.PI); const h = Math.sin(ph); return { hop: h * 0.5, sq: h < 0.15 ? 0.6 * (0.15 - h) / 0.15 : -0.15 * h }; };
const CROC = (o) => ({ x: AR, z: -2, ry: 0, ...o });
export const worldAt = (f) => {
  const S = shotAt(f); let blob = { x: 400 }, croc = { x: 400 }, eat = -1, hearts = null, zzz = null, ha = null, spark = null, wave = -1, waveAt = [AR, 0, 2], lamp = 1, bedLamp = 1, acid = 0;
  const k = f - S.a, u = clamp(k / Math.max(1, S.b - S.a));
  switch (S.id) {
    case 'hook': { lamp = 0.6; const v = clamp((f - c(0, 1)) / (c(0, 3) - c(0, 1) + 10)); if (f >= c(0, 1) - 4) blob = { x: HALL - 0.2, z: lerp(-12, -4.2, v), ...(v < 1 ? HOP(f) : {}), face: f >= c(0, 3) ? 'wink' : 'happy' }; break; }
    case 'name': blob = { x: PLAY, z: 0, ...HOP(f, 0.12), hop: 0, face: f >= c(1, 3) - 2 ? 'wink' : f >= c(1, 1) ? 'laugh' : 'happy', arms: f >= c(1, 1) ? [0.5, 2.2 + 0.3 * Math.sin(f * 0.3), 0] : [0, 0, 0] }; spark = f >= c(1, 3) - 2 ? [PLAY, 0.2, 0] : null; break;
    case 'desc': { const poke = f >= c(2, 2) - 2 ? Math.sin((f - c(2, 2)) * 0.35) * Math.exp(-(f - c(2, 2)) / 30) : 0; blob = { x: PLAY, z: 0, ry: 0.3 * Math.sin(k * 0.02), sq: 0.8 * poke, face: poke > 0.3 ? 'laugh' : 'happy' }; break; }
    case 'puppy': { const t = c(3, 1); const v = clamp((f - t + 4) / 16); blob = { x: lerp(PLAY - 0.8, PLAY + 0.3, smooth(v)), z: 0.2, ry: 1.2 * (1 - v), ...(v > 0 && v < 1 ? HOP(f, 0.3) : {}), face: 'laugh', arms: f >= c(3, 2) - 2 ? [0.75, 0.35, -0.5] : [0, 0, 0], wiggle: 1 }; hearts = f >= c(3, 2) ? [PLAY + 0.7, 1.4, 0.4] : null; break; }
    case 'happy': blob = { x: PLAY - 0.3, z: -0.2, ry: -0.5, face: 'laugh', arms: f >= c(4, 0) ? [0.7, 1.2, -0.4] : [0, 0, 0], wiggle: 1, ...HOP(f, 0.15), hop: 0 }; ha = f >= c(4, 2) - 2 ? [PLAY - 1.0, 1.6, 0.4] : null; spark = f >= c(4, 1) ? [PLAY - 1.1, 0.4, 0.6] : null; break;
    case 'candy': blob = { x: PLAY - 1.0, z: -0.9, ry: -0.6, face: f >= c(5, 1) ? 'laugh' : 'happy', arms: f >= c(5, 0) && f < c(5, 2) + 20 ? [0.9, 0.6, -0.9] : [0, 0, 0], ...HOP(f, 0.1), hop: 0 }; eat = f >= c(5, 1) - 6 ? clamp((f - c(5, 1) + 6) / 40) : 0; break;
    case 'test': croc = CROC({ roar: f >= c(6, 3) - 2 ? smooth((f - c(6, 3) + 2) / 8) : 0.1, look: 0.2 * Math.sin(f * 0.03) }); if (f >= c(6, 1) - 2) blob = { x: AR + 0.2, z: 3.4, ry: Math.PI, face: 'happy', ...HOP(f, 0.1), hop: 0 }; break;
    case 'fear': croc = CROC({ roar: 1, bite: 0.3 * Math.sin(f * 0.2) }); blob = { x: AR + 0.2, z: 3.4, ry: Math.PI, face: 'happy', sq: 0.1 * Math.sin(f * 0.3) }; break;
    case 'tickle': { const sleep = f >= c(8, 2) - 2; const t = smooth((f - S.a) / 12);
      croc = CROC({ roar: sleep ? 0 : 0.5 + 0.4 * Math.sin(f * 0.6), nod: sleep ? 0 : 0.6 * Math.sin(f * 0.5), look: sleep ? 0 : 0.5 * Math.sin(f * 0.37), y: sleep ? -0.15 * smooth((f - c(8, 2) + 2) / 16) : 0, rz: sleep ? 0 : 0.05 * Math.sin(f * 0.5) });
      blob = { x: AR + 0.1, y: lerp(0, 1.05, t), z: lerp(3.4, 2.6, t), ry: Math.PI, face: sleep ? 'happy' : 'laugh', arms: [0.8, 0.9 + 0.3 * Math.sin(f * 0.8), -0.6], wiggle: 1 };
      ha = !sleep && f >= c(8, 0) + 6 ? [AR, 3.2, 1.2] : null; zzz = sleep ? [AR + 0.6, 2.2, 1.8] : null; break; }
    case 'wave': { const t1 = c(9, 1) - 2, t2 = c(9, 2) - 2;
      blob = f < t1 ? { x: lerp(AR + 0.1, AR + 2.6, smooth((f - S.a) / 14)), z: lerp(2.6, 5.5, smooth((f - S.a) / 14)), y: lerp(1.05, 0, smooth((f - S.a) / 10)), ry: 2.4, ...HOP(f), face: 'happy' } : { x: AR + 2.6, z: 5.5, ry: 2.6, face: 'blink', sq: 0.4 };
      croc = CROC({ roar: f >= t1 ? 1 : 0, y: f >= t1 ? 0 : -0.15, nod: f >= t2 ? 0.3 * Math.sin(f * 0.6) : 0 }); zzz = f < t1 ? [AR + 0.6, 2.2, 1.8] : null;
      wave = f >= t2 ? clamp((f - t2) / 36) : -1; waveAt = [AR, 0, 1.5]; ha = f >= t2 && f < t2 + 40 ? [AR, 3.6, 2] : null; break; }
    case 'rescue': { lamp = 0.4; const v = u; blob = { x: HALL + 0.1, z: lerp(-12, -4.6, smooth(clamp(v * 1.4))), ...(v < 0.7 ? HOP(f, 0.26) : {}), face: f >= c(10, 2) - 2 ? 'wink' : 'happy', arms: [0.45, 0.4, -0.2] }; spark = f >= c(10, 2) - 2 ? [HALL + 0.1, 0.3, -4.6] : null; break; }
    case 'bed': { bedLamp = 1; const t3 = c(11, 3) - 2; const v = clamp((f - t3) / 24);
      blob = { x: BED + lerp(0.2, 0.9, smooth(v)), z: lerp(0.9, 1.8, smooth(v)), ry: -2.2 * (1 - v) + -2.6 * v, face: f >= c(11, 2) ? 'happy' : 'blink', arms: f >= t3 ? [0.8, 1.6, -0.9] : f >= c(11, 1) ? [0.5, 2.4 + 0.3 * Math.sin(f * 0.25), 0] : [0, 0, 0], ...HOP(f, 0.08), hop: 0 };
      hearts = f >= t3 + 6 ? [BED + 0.9, 1.2, 1.8, 0.8] : null; break; }
  }
  const J = jsAt(f);
  if (J && J.kind !== 'croc') { const C = camAt(f); const d = [C.look[0] - C.pos[0], C.look[1] - C.pos[1], C.look[2] - C.pos[2]], L = Math.hypot(...d); const t = smooth(J.k / 4), dist2 = lerp(2.8, 1.55, t);
    blob = { x: C.pos[0] + d[0] / L * dist2, y: C.pos[1] + d[1] / L * dist2 - 0.6, z: C.pos[2] + d[2] / L * dist2, s: 1.2, face: 'creepy', dark: true, arms: [0.9, 0.5, -1.2], sq: -0.2, ry: Math.atan2(-d[0], -d[2]) }; return { blob, croc, eat, hearts: null, zzz: null, ha: null, spark: null, wave, waveAt, lamp: 0.3, bedLamp: 0, acid }; }
  if (J && J.kind === 'croc') { croc = CROC({ roar: 1, bite: 0, z: -2 + smooth(J.k / 5) * 1.4, nod: 0.2 }); }
  if (S.id === 'bed' && f >= TOTAL - 30) bedLamp = (f % 3) ? 0.05 : 0.6;
  if (['hook', 'name', 'desc', 'candy', 'rescue', 'bed'].includes(S.id) && blob.x < 300 && !(S.id === 'candy' && f < c(5, 2) + 20)) { const C = camAt(f); blob.ry = Math.atan2(C.pos[0] - blob.x, C.pos[2] - (blob.z || 0)); }
  return { blob, croc, eat, hearts, zzz, ha, spark, wave, waveAt, lamp, bedLamp, acid };
};
const K = (f, pos, look, fov = 46, roll = 0) => ({ f, pos, look, fov, roll });
const camKeys = () => ({
  hook: [K(0, [HALL + 0.7, 1.7, -1.0], [HALL - 0.1, 1.4, -12], 52), K(c(0, 1), [HALL + 0.6, 1.3, -1.4], [HALL - 0.1, 0.8, -9], 50), K(c(0, 3) - 2, [HALL + 0.5, 1.0, -1.5], [HALL - 0.1, 0.55, -4.2], 46), K(ls(1) - 1, [HALL + 0.45, 0.95, -1.8], [HALL - 0.1, 0.55, -4.2], 44)],
  name: [K(ls(1), [PLAY + 0.3, 1.9, 4.4], [PLAY, 1.2, -1.5], 54), K(c(1, 1) - 2, [PLAY + 0.1, 1.0, 2.4], [PLAY, 0.6, 0], 46), K(ls(2) - 1, [PLAY + 0.05, 0.9, 2.1], [PLAY, 0.6, 0], 44)],
  desc: [K(ls(2), [PLAY + 1.6, 1.3, 2.0], [PLAY, 0.5, 0], 50), K(c(2, 2) - 2, [PLAY - 1.5, 1.2, 2.0], [PLAY, 0.5, 0], 48), K(ls(3) - 1, [PLAY - 1.2, 1.1, 1.9], [PLAY, 0.5, 0], 46)],
  puppy: [K(ls(3), [PLAY + 0.2, 1.3, 3.2], [PLAY, 0.8, 0.2], 50), K(ls(4) - 1, [PLAY + 0.4, 1.3, 2.8], [PLAY + 0.4, 0.9, 0.3], 46)],
  happy: [K(ls(4), [PLAY - 0.4, 1.3, 3.0], [PLAY - 0.6, 0.9, 0.3], 50), K(ls(5) - 1, [PLAY - 0.6, 1.4, 2.6], [PLAY - 0.8, 1.1, 0.4], 46)],
  candy: [K(ls(5), [PLAY + 0.4, 1.3, 1.2], [PLAY - 1.3, 0.6, -1.4], 48), K(ls(6) - 1, [PLAY + 0.1, 1.2, 0.9], [PLAY - 1.1, 0.55, -1.1], 44)],
  test: [K(ls(6), [AR + 7, 3.4, 8], [AR, 1.2, 0.5], 52), K(c(6, 2) - 2, [AR + 5, 2.4, 7.5], [AR, 1.1, 1.0], 50), K(ls(7) - 1, [AR + 4.4, 2.0, 7.0], [AR, 1.4, 1.2], 48)],
  fear: [K(ls(7), [AR + 1.8, 0.7, 6.6], [AR, 2.0, 0.5], 56, 3), K(ls(8) - 1, [AR + 1.6, 0.6, 6.2], [AR, 2.2, 0.5], 58, -3)],
  tickle: [K(ls(8), [AR + 3.6, 2.4, 6.0], [AR, 1.5, 2.0], 48), K(c(8, 2) - 2, [AR + 3.0, 2.2, 5.2], [AR, 1.5, 2.2], 46), K(ls(9) - 1, [AR + 2.6, 1.9, 4.8], [AR, 1.2, 2.0], 44)],
  wave: [K(ls(9), [AR + 6, 2.6, 9], [AR + 1, 1.0, 2.5], 52), K(c(9, 2) - 2, [AR + 6.4, 2.8, 9.5], [AR, 1.5, 1.5], 54), K(ls(10) - 1, [AR + 9, 4.4, 13], [AR, 1.5, 1.5], 60)],
  rescue: [K(ls(10), [HALL + 0.7, 1.3, -1.2], [HALL - 0.1, 0.8, -9], 52), K(c(10, 2) - 2, [HALL + 0.4, 1.0, -2.0], [HALL, 0.7, -4.8], 46), K(ls(11) - 1, [HALL + 0.3, 0.9, -2.6], [HALL, 0.6, -4.6], 42)],
  bed: [K(ls(11), [BED + 2.6, 1.7, 3.6], [BED - 0.6, 0.8, -0.2], 54), K(c(11, 2), [BED + 2.2, 1.2, 3.4], [BED + 0.3, 0.6, 0.9], 48), K(TOTAL - 1, [BED + 1.4, 0.9, 3.6], [BED + 0.9, 0.6, 1.8], 46)],
});
let CAMS = null;
export const camAt = (f) => { CAMS = CAMS || camKeys(); const S = shotAt(f), Ks = CAMS[S.id];
  const J = jsAt(f); if (J && J.kind === 'croc') { const s = (J.k % 2 ? 1 : -1) * 0.05 * (1 - J.k / J.n); return { pos: [AR + 0.3 + s, 1.25 + s, 5.6], look: [AR, 1.1, 2.0], fov: 42, roll: s * 60, flash: J.k < 2 ? 0.8 : 0 }; } let i = 0; while (i < Ks.length - 2 && f >= Ks[i + 1].f) i++;
  const a = Ks[i], b = Ks[i + 1]; const hard = b.f - a.f <= 1;
  const u = hard ? (f >= b.f ? 1 : 0) : smooth((f - a.f) / Math.max(1, b.f - a.f));
  const C = { pos: lerp3(a.pos, b.pos, u), look: lerp3(a.look, b.look, u), fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll, b.roll, u) };
  C.pos[0] += 0.012 * Math.sin(f * 0.05); C.pos[1] += 0.01 * Math.sin(f * 0.07);
  const shake = (t0, n = 9, amp = 0.06) => { const k = f - t0; if (k >= 0 && k < n) { const s = amp * (1 - k / n) * (k % 2 ? 1 : -1); C.pos[0] += s; C.pos[1] += s * 0.6; C.roll += s * 40; } };
  if (J) { shake(J.k > 0 ? f - J.k : f, 10, 0.07); if (J.k < 2) C.flash = 0.7; }
  if (S.id === 'test') shake(c(6, 3) - 2, 10, 0.06);
  if (S.id === 'fear') shake(S.a + 2, 14, 0.07);
  if (S.id === 'wave') { shake(c(9, 1) - 2, 10, 0.06); shake(c(9, 2) - 2, 16, 0.12); if (f >= c(9, 2) - 2 && f < c(9, 2) + 2) C.flash = 0.9; }
  return C; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const S = shotAt(f), C = camAt(f);
  const cinf = { hook: 6, name: 10, desc: 10, puppy: 6, happy: 6, candy: 8, test: 3, fear: 6, tickle: 4, wave: 3, rescue: 6, bed: 8 }[S.id];
  return { focus: dist(C.pos, C.look), cinf }; };
// ---------- cast ----------
const DC = (tunic, skin, hair, style, extra = {}) => ({ tunic, pants: tunic, skin, hair, style, shoes: '#2a2a2a', badge: '#1e1e28', ...extra });
const CAST = { dA: DC('#ec7a2c', '#e0ac80', '#2a1d16', 'buzz'), dB: DC('#ec7a2c', '#b07850', '#1a1410', 'short'), rs: DC('#f4f4f0', '#f0c8a0', '#3a2a20', 'short', { pants: '#3a4050', badge: '#2a6ab0' }) };
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 0.5 : ph < 4 ? 1 : 0; };
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, CAST[who], o), x: pos[0], y: pos[1] ?? 0, z: pos[2], ground: 0, ...extra });
const bob = (f, s, a = 0.006) => q(a * Math.sin(f * 0.11 + s), 3);
export const actorsAt = (f, T) => { const S = shotAt(f), out = [];
  const A = (who, seed, o, pos, ex) => out.push(R(T, who, { seed, blink: o.blink ?? blinkAt(f, seed), bob: bob(f, seed), ...o }, pos, ex));
  if (S.id === 'hook') A('dA', 3, { expr: f >= c(0, 3) - 2 ? 'grin' : 'nervous', R: f >= c(0, 3) ? 'wave' : 'hang', L: 'hang' }, [HALL + 1.1, 0, -5.4]);
  if (S.id === 'puppy') { const lg = f >= c(3, 2) - 2; A('rs', 21, { expr: lg ? 'laugh' : 'grin', R: lg ? 'up' : 'hang', L: 'hang', headTilt: lg ? q(8 * Math.sin(f * 0.4), 1) : 0, bob: lg ? q(0.02 * Math.sin(f * 0.6), 3) : bob(f, 21) }, [PLAY + 1.0, 0, 0.3]); }
  if (S.id === 'happy') { const lg = f >= c(4, 1) - 2; A('dA', 3, { expr: lg ? 'laugh' : 'grin', R: lg ? 'belly' : 'hang', L: lg ? 'up' : 'hang', headTilt: lg ? q(10 * Math.sin(f * 0.45), 1) : 0, bob: lg ? q(0.025 * Math.sin(f * 0.7), 3) : bob(f, 3) }, [PLAY - 1.2, 0, 0.5]); }
  if (S.id === 'test' || S.id === 'fear') A('rs', 21, { expr: 'nervous', R: 'cheek', L: 'hang' }, [AR + 3.8, 0, 6.6]);
  if (S.id === 'tickle') A('rs', 21, { expr: 'laugh', R: 'belly', L: 'hang' }, [AR + 3.6, 0, 6.6]);
  if (S.id === 'rescue') { const B = worldAt(f).blob; A('dA', 3, { expr: 'relief', R: 'up', L: 'hang' }, [B.x, (B.hop || 0) * 0.6 + 0.62, (B.z || 0) - 0.05], { blob: false, s: 0.75 }); A('dB', 7, { expr: 'nervous', R: 'hang', L: 'hang' }, [HALL - 0.9, 0, (B.z || 0) - 1.6]); }
  return out; };
export const fxAt = () => [];
