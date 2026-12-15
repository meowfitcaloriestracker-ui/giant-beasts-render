// SCP-169 "The Leviathan" — EP11 (beautiful / fierce / cool). Master = TH.
import { CH, LN, TOTAL as TT } from './tm.js';
export const FPS = 30, TOTAL = TT, DECK = 0;
const NL = LN.length;
const c = (l, k) => CH[l][Math.min(k, CH[l].length - 1)][0];
const ls = (l) => (l <= 0 ? 0 : l >= NL ? TOTAL : LN[l][0] - 3);
const IDS = ['hook', 'name', 'arth', 'map', 'armor', 'ship', 'breath', 'drift', 'sonar', 'fake', 'sink', 'bed'];
const LIGHT = { hook: 'dusk', name: 'dusk', arth: 'under', map: 'lab', armor: 'dusk', ship: 'dusk', breath: 'dusk', drift: 'dusk', sonar: 'lab', fake: 'lab', sink: 'storm', bed: 'night' };
const B = IDS.map((id, i) => (i === 0 ? 0 : ls(i)));
export const SHOTS = IDS.map((id, i) => ({ id, a: B[i], b: (i + 1 < IDS.length ? B[i + 1] : TOTAL) - 1, light: LIGHT[id], L: i }));
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t, lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const base = { sunDisc: '#000000', sat: 1.0, gain: '#ffffff', lift: '#000000', waterDeep: '#1f4f7a', waterShal: '#3f7fa8', glint: '#dfefff' };
export const LIGHTS = {
  dusk: { ...base, az: 250, el: 10, sky: '#ffb08a', ground: '#24304a', hemi: 0.9, sun: '#ffc79a', sunI: 1.2, fog: '#d9907a', fogNear: 250, fogFar: 1350, skyTop: '#252c5a', skyHor: '#f59c6a', vig: 0.6, shadowExt: 140, sat: 1.05, sunDisc: '#fff0c8', waterDeep: '#173a5e', waterShal: '#3d7d96', glint: '#ffd6a8' },
  storm: { ...base, az: 250, el: 8, sky: '#9a8aa0', ground: '#1a1e2a', hemi: 0.75, sun: '#e8b0a0', sunI: 0.8, fog: '#5a4a5c', fogNear: 120, fogFar: 900, skyTop: '#14162a', skyHor: '#8a5a5a', vig: 0.75, shadowExt: 140, sat: 0.95, waterDeep: '#0e2236', waterShal: '#2a4a5c', glint: '#e8a890' },
  under: { ...base, az: 200, el: 80, sky: '#5ab0c0', ground: '#04141c', hemi: 0.75, sun: '#9fe0f0', sunI: 0.55, fog: '#0d4658', fogNear: 15, fogFar: 330, skyTop: '#0d4658', skyHor: '#0d4658', vig: 0.7, shadowExt: 120, sat: 0.95, waterDeep: '#1a6a80', waterShal: '#5ab8c8', glint: '#d0f8ff' },
  lab: { ...base, az: 110, el: 75, sky: '#b8d0c8', ground: '#2a3030', hemi: 0.85, sun: '#e0f0e8', sunI: 1.0, fog: '#0c1210', fogNear: 10, fogFar: 30, skyTop: '#040606', skyHor: '#0c1210', vig: 0.6, shadowExt: 7, sat: 0.9 },
  night: { ...base, az: 250, el: 40, sky: '#8090b8', ground: '#141826', hemi: 0.72, sun: '#a8b8e8', sunI: 0.75, fog: '#06080e', fogNear: 4, fogFar: 14, skyTop: '#020308', skyHor: '#06080e', vig: 0.78, shadowExt: 6, sat: 0.82 },
};
const JS = () => [[c(0, 2) - 2, 14, 'hook'], [c(10, 2) - 1, 14, 'sink'], [TOTAL - 16, 16, 'end']];
export const jsAt = (f) => { for (const j of JS()) if (f >= j[0] && f < j[0] + j[1]) return { k: f - j[0], n: j[1], kind: j[2] }; return null; };
export const lightFor = (S, f) => { const L = { ...LIGHTS[S.light] }; const J = jsAt(f);
  if (J) { L.gain = '#ffc8b0'; L.sat = 0.75; L.vig = 0.85; L.hemi = Math.max(L.hemi, 0.7); return L; }
  if (S.id === 'sink' || S.id === 'bed') { const fl = ((f * 7919) % 97) < 4 ? 0.5 : 1; L.hemi *= fl; }
  if (S.id === 'bed' && f >= LN[NL - 1][1]) { L.hemi *= 0.45; L.sunI *= 0.4; }
  return L; };
const OX = 2000, LAB = -30, BED = -140;
const O = (x, y, z) => [OX + x, y, z];
const sub = (a, b) => a.map((v, i) => v - b[i]), addv = (a, b) => a.map((v, i) => v + b[i]), mul = (a, k) => a.map((v) => v * k), norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const facing = (p, C) => Math.atan2(C.pos[0] - p[0], C.pos[2] - p[2]);
export const worldAt = (f) => {
  const S = shotAt(f), C = camAt(f); const k = f - S.a, u = clamp(k / Math.max(1, S.b - S.a));
  let sea = false, levi = {}, head = null, ship = null, birds = null, wall = null, bedLamp = 1;
  const SEA = ['hook', 'name', 'arth', 'armor', 'ship', 'breath', 'drift', 'sink'].includes(S.id);
  if (SEA) sea = true;
  switch (S.id) {
    case 'hook': levi = { y: 2.5 * Math.sin(f * 0.06), roll: 0.012 * Math.sin(f * 0.05) }; break;
    case 'name': head = [OX, -3, 150, 0, 1, -0.05, 0.08 * Math.sin(f * 0.04)]; break;
    case 'arth': levi = { legs: 3 }; head = [OX, -40, 150, 0, 1, 0.3]; break;
    case 'map': wall = 'map'; break;
    case 'armor': break;
    case 'ship': { const t5 = c(5, 1); const s = clamp((f - t5) / 70); ship = [OX - 150 + (f < t5 ? (f - S.a) * 0.15 : (t5 - S.a) * 0.15), lerp(0, -30, smooth(s)), -230, 0.25, -smooth(s) * 0.35, smooth(s) * 0.25, f >= t5 ? 1 : 0]; break; }
    case 'breath': { const t = clamp((f - c(6, 1) + 6) / 50); levi = { y: 7 * Math.sin(Math.PI * t) }; birds = [OX + 4, 22, -84, c(6, 1)]; break; }
    case 'drift': break;
    case 'sonar': wall = 'sonar'; break;
    case 'fake': wall = 'fake'; break;
    case 'sink': levi = { y: -45 * smooth(clamp((f - c(10, 1)) / Math.max(1, c(10, 2) + 10 - c(10, 1)))), roll: 0.02 * Math.sin(f * 0.07) }; break;
    case 'bed': bedLamp = f >= LN[NL - 1][1] ? ((f % 4) ? 0.06 : 0.5) : 0.6; break;
  }
  const J = jsAt(f);
  if (J) { const fw = norm(sub(C.look, C.pos)), hz = norm([fw[0], 0, fw[2]]); const big = J.kind !== 'end'; const s = big ? 0.13 : 0.02, dist = lerp(big ? 80 : 5, big ? 30 : 1.9, smooth(J.k / 5));
    const p = addv(C.pos, mul(hz, dist)); p[1] = C.pos[1] - 12 * s; head = [p[0], p[1], p[2], 0, s, -0.28, 1]; head[3] = facing(p, C); }
  return { blob: { x: 400 }, croc: { x: 400 }, eat: -1, hearts: null, zzz: null, ha: null, spark: null, wave: -1, waveAt: [0, -50, 0], lamp: 1, bedLamp, acid: 0,
    site: false, gg: false, swing: 0, drones: null, slash: null, blast: null, ash: null, ggI: 0, sea, levi, head, ship, birds, wall };
};
const K = (f, pos, look, fov = 46, roll = 0) => ({ f, pos, look, fov, roll });
const camKeys = () => ({
  hook: [K(0, O(-14, 26, -60), O(-30, 10, -420), 56), K(c(0, 2) - 3, O(-12, 25, -66), O(-20, 6, -430), 50, 3), K(ls(1) - 1, O(-12, 25, -66), O(-20, 6, -430), 50, 3)],
  name: [K(ls(1), O(150, 70, 340), O(0, 5, 60), 50), K(ls(2) - 1, O(110, 45, 290), O(0, 5, 70), 46)],
  arth: [K(ls(2), O(240, -55, 40), O(0, -60, -140), 56), K(ls(3) - 1, O(200, -75, -160), O(0, -55, -330), 56)],
  map: [K(ls(3), [LAB + 0.4, 2.2, 3.0], [LAB, 2.0, -1.5], 54), K(ls(4) - 1, [LAB + 0.2, 2.2, 2.3], [LAB, 2.0, -1.5], 50)],
  armor: [K(ls(4), O(110, 4, -110), O(0, 3, -160), 50), K(c(4, 1), O(75, 2.5, -130), O(0, 2, -160), 50), K(ls(5) - 1, O(55, 2.0, -140), O(0, 4, -170), 54)],
  ship: [K(ls(5), O(-60, 14, -150), O(-150, 6, -230), 50), K(ls(6) - 1, O(-70, 10, -165), O(-145, -2, -232), 46)],
  breath: [K(ls(6), O(150, 30, 60), O(0, 8, -80), 50), K(ls(7) - 1, O(120, 26, 30), O(0, 12, -90), 50)],
  drift: [K(ls(7), O(300, 360, 160), O(0, 0, -380), 50), K(ls(8) - 1, O(260, 330, 60), O(0, 0, -480), 50)],
  sonar: [K(ls(8), [LAB + 0.4, 1.8, 3.0], [LAB, 2.0, -1.5], 54), K(ls(9) - 1, [LAB + 0.2, 1.95, 2.2], [LAB, 2.0, -1.5], 50)],
  fake: [K(ls(9), [LAB - 0.6, 1.9, 2.4], [LAB, 2.0, -1.5], 52), K(ls(10) - 1, [LAB - 0.3, 2.0, 1.9], [LAB, 2.0, -1.5], 48)],
  sink: [K(ls(10), O(200, 60, 120), O(0, 0, -150), 54), K(c(10, 2) - 2, O(150, 40, 60), O(0, 0, -150), 50), K(ls(11) - 1, O(150, 40, 60), O(0, 0, -150), 50)],
  bed: [K(ls(11), [BED - 0.2, 1.6, 2.4], [BED - 2.4, 0.6, -0.4], 52), K(LN[NL - 1][1], [BED - 0.8, 1.4, 1.6], [BED - 2.4, 0.6, -0.4], 46), K(TOTAL - 17, [BED - 1.0, 1.3, 1.4], [BED - 2.4, 0.6, -0.4], 44), K(TOTAL - 16, [BED - 0.5, 1.5, 1.8], [BED + 1.5, 1.4, -2.0], 52), K(TOTAL - 1, [BED - 0.5, 1.5, 1.8], [BED + 1.5, 1.4, -2.0], 52)],
});
let CAMS = null;
export const camAt = (f) => { CAMS = CAMS || camKeys(); const S = shotAt(f), Ks = CAMS[S.id]; let i = 0; while (i < Ks.length - 2 && f >= Ks[i + 1].f) i++;
  const a = Ks[i], b = Ks[i + 1]; const hard = b.f - a.f <= 1;
  const u = hard ? (f >= b.f ? 1 : 0) : smooth((f - a.f) / Math.max(1, b.f - a.f));
  const C = { pos: lerp3(a.pos, b.pos, u), look: lerp3(a.look, b.look, u), fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll, b.roll, u) };
  const big = ['hook', 'name', 'arth', 'armor', 'ship', 'breath', 'drift', 'sink'].includes(S.id);
  C.pos[0] += (big ? 0.3 : 0.01) * Math.sin(f * 0.05); C.pos[1] += (big ? 0.25 : 0.008) * Math.sin(f * 0.07);
  const shake = (t0, n = 9, amp = 0.06) => { const k = f - t0; if (k >= 0 && k < n) { const s = amp * (1 - k / n) * (k % 2 ? 1 : -1); C.pos[0] += s; C.pos[1] += s * 0.6; C.roll += s * (big ? 2 : 40); } };
  if (S.id === 'hook') { C.roll += 2.5 * Math.sin(f * 0.05); C.pos[1] += 2.5 * Math.sin(f * 0.06); }
  if (S.id === 'breath') shake(c(6, 1) - 2, 24, 1.2);
  if (S.id === 'ship') shake(c(5, 1), 14, 0.8);
  if (S.id === 'sink') { C.roll += 1.5 * Math.sin(f * 0.11); C.pos[1] += 0.6 * Math.sin(f * 0.4); }
  if (S.id === 'bed') { const amp = f >= c(11, 1) ? 0.012 : 0.004; C.pos[0] += amp * Math.sin(f * 1.7); C.pos[1] += amp * Math.sin(f * 2.3); }
  const J = jsAt(f); if (J) { shake(f - J.k, 12, J.kind === 'end' ? 0.07 : 1.2); if (J.k < 2) C.flash = 0.75; }
  if (S.id === 'ship' && f >= c(5, 1) && f < c(5, 1) + 2) C.flash = 0.6;
  return C; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const S = shotAt(f), C = camAt(f); const cinf = { hook: 3, name: 2, arth: 4, map: 8, armor: 4, ship: 3, breath: 3, drift: 0, sonar: 8, fake: 8, sink: 3, bed: 8 }[S.id];
  return { focus: dist(C.pos, C.look), cinf }; };
const DC = (tunic, skin, hair, style, extra = {}) => ({ tunic, pants: tunic, skin, hair, style, shoes: '#2a2a2a', badge: '#1e1e28', ...extra });
const CAST = { rs: DC('#f4f4f0', '#f0c8a0', '#3a2a20', 'short', { pants: '#3a4050', badge: '#2a6ab0' }) };
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 0.5 : ph < 4 ? 1 : 0; };
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, CAST[who], o), x: pos[0], y: pos[1] ?? 0, z: pos[2], ground: pos[1] ?? 0, ...extra });
const bob = (f, s, a = 0.006) => q(a * Math.sin(f * 0.11 + s), 3);
export const actorsAt = (f, T) => { const S = shotAt(f), out = [];
  const A = (who, seed, o, pos, ex) => out.push(R(T, who, { seed, blink: o.blink ?? blinkAt(f, seed), bob: bob(f, seed), ...o }, pos, ex));
  if (S.id === 'map') A('rs', 21, { expr: f >= c(3, 1) ? 'nervous' : 'squint', R: 'point', L: 'hang' }, [LAB + 1.0, 0, -0.6]);
  if (S.id === 'sonar') A('rs', 21, { expr: f >= c(8, 2) ? 'nervous' : 'squint', R: 'temple', L: 'hang' }, [LAB + 1.0, 0, -0.6]);
  if (S.id === 'fake') A('rs', 22, { expr: 'squint', R: 'point', L: 'hang' }, [LAB - 0.9, 0, -0.6]);
  return out; };
export const fxAt = () => [];
