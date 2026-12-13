// SPECIAL: SCP-682 vs SCP-001 (Gate Guardian) — viewer request. Master = TH. Timing from tm.js (make_tm.py th).
import { CH, LN, TOTAL as TT } from './tm.js';
export const FPS = 30, TOTAL = TT, DECK = 0;
const NL = LN.length;
const c = (l, k) => CH[l][Math.min(k, CH[l].length - 1)][0];
const ls = (l) => (l <= 0 ? 0 : l >= NL ? TOTAL : LN[l][0] - 3);
const IDS = ['hook', 'vs', 'k682', 'adapt', 'g001', 'gate', 'drones', 'charge', 'word', 'strike', 'gone', 'cell'];
const LIGHT = { hook: 'arena', vs: 'desert', k682: 'arena', adapt: 'red', g001: 'desert', gate: 'desert', drones: 'desert', charge: 'desert', word: 'desert', strike: 'desert', gone: 'desert', cell: 'dusk' };
export const SHOTS = IDS.map((id, i) => ({ id, a: ls(i), b: ls(i + 1) - 1, light: LIGHT[id], L: i }));
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t, lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const base = { sunDisc: '#000000', sat: 1.0, gain: '#ffffff', lift: '#000000', waterDeep: '#1f4f7a', waterShal: '#3f7fa8', glint: '#dfefff' };
export const LIGHTS = {
  desert: { ...base, az: 200, el: 14, sky: '#ffa070', ground: '#3a2418', hemi: 0.85, sun: '#ffb888', sunI: 1.15, fog: '#8a4a32', fogNear: 140, fogFar: 760, skyTop: '#1c0e1c', skyHor: '#d0663e', vig: 0.6, shadowExt: 70, sat: 1.0, sunDisc: '#ffd8a8' },
  dusk: { ...base, az: 200, el: 10, sky: '#c06a50', ground: '#2a1410', hemi: 0.6, sun: '#ff9a70', sunI: 0.8, fog: '#4a2018', fogNear: 30, fogFar: 300, skyTop: '#0c060c', skyHor: '#6a2a1e', vig: 0.75, shadowExt: 20, sat: 0.95 },
  hall: { ...base, az: 90, el: 80, sky: '#b0b8c4', ground: '#30343a', hemi: 0.75, sun: '#e0e6f4', sunI: 1.0, fog: '#1a1e26', fogNear: 14, fogFar: 40, skyTop: '#0c0e14', skyHor: '#1a1e26', vig: 0.6, shadowExt: 10, sat: 0.9 },
  play: { ...base, az: 120, el: 60, sky: '#d8c8b0', ground: '#4a3a2a', hemi: 0.82, sun: '#f0dcc0', sunI: 1.0, fog: '#2a2018', fogNear: 8, fogFar: 26, skyTop: '#0e0a08', skyHor: '#2a2018', vig: 0.62, shadowExt: 7, sat: 0.85 },
  arena: { ...base, az: 140, el: 70, sky: '#d0d8e4', ground: '#4a4c50', hemi: 1.0, sun: '#f4f6ff', sunI: 1.2, fog: '#1c1e24', fogNear: 22, fogFar: 60, skyTop: '#0e1014', skyHor: '#1c1e24', vig: 0.5, shadowExt: 12, sat: 0.95 },
  pink: { ...base, az: 140, el: 70, sky: '#ffb0e8', ground: '#4a2040', hemi: 1.0, sun: '#ffd0f4', sunI: 1.2, fog: '#2a0c24', fogNear: 18, fogFar: 50, skyTop: '#10040c', skyHor: '#2a0c24', vig: 0.55, shadowExt: 12, sat: 1.1 },
  red: { ...base, az: 120, el: 78, sky: '#ff8a7a', ground: '#3a0e0e', hemi: 0.9, sun: '#ffb0a0', sunI: 1.1, fog: '#2a0808', fogNear: 12, fogFar: 40, skyTop: '#100204', skyHor: '#2a0808', vig: 0.6, shadowExt: 10, sat: 1.05 },
  cozy: { ...base, az: 230, el: 40, sky: '#c8b8a0', ground: '#1a1420', hemi: 0.8, sun: '#e8c890', sunI: 0.85, fog: '#1a1420', fogNear: 6, fogFar: 18, skyTop: '#06040a', skyHor: '#1a1420', vig: 0.6, shadowExt: 6, sat: 1.0 },
};
const JS = () => [[c(0, 2) - 2, 12, 'croc'], [c(9, 2) - 1, 14, 'blast'], [TOTAL - 16, 16, 'end']];
export const jsAt = (f) => { for (const j of JS()) if (f >= j[0] && f < j[0] + j[1]) return { k: f - j[0], n: j[1], kind: j[2] }; return null; };
export const lightFor = (S, f) => {
  const J = jsAt(f); const L = { ...LIGHTS[shotLight(S, f)] };
  if (J) { L.gain = J.kind === 'blast' ? '#fff0d0' : '#ff9a8a'; L.sat = 0.7; L.vig = 0.85; return L; }
  if (S.light === 'red') { const fl = ((f * 7919) % 53) < 6 ? 0.6 : 1; L.hemi *= fl; }
  return L; };
const shotLight = (S, f) => (S.id === 'hook' ? (f >= c(0, 1) - 2 && f < c(0, 2) - 2 ? 'desert' : 'arena') : S.light);
const AR = -60, GX = -500, GZ = 0;
const CROC = (o) => ({ x: AR, z: -2, ry: 0, ...o });
const DCROC = (z, o) => ({ x: GX, z: GZ + z, ry: Math.PI, s: 1.6, ...o });
const LINEZ = -40, GGZ = -100;
const chargeZ = (f) => { const S = SHOTS[7]; return lerp(85, 0, clamp((f - S.a) / Math.max(1, S.b - S.a))); };
export const worldAt = (f) => {
  const S = shotAt(f); let croc = { x: 400 }, site = false, gg = true, swing = 0, drones = null, slash = null, blast = null, ash = null, spark = null, ggI = 3;
  const k = f - S.a, u = clamp(k / Math.max(1, S.b - S.a));
  const tStrike = c(9, 2) - 2, tCross = c(9, 1);
  switch (S.id) {
    case 'hook': if (f < c(0, 1) - 2 || f >= c(0, 2) - 2) croc = CROC({ roar: 0.6 + 0.4 * Math.sin(f * 0.2), look: 0.2 * Math.sin(f * 0.05) }); else site = true; break;
    case 'vs': site = true; croc = DCROC(40, { walk: 0, roar: f >= c(1, 1) ? 1 : 0.2, look: 0.1 * Math.sin(f * 0.04) }); break;
    case 'k682': croc = CROC({ roar: f >= c(2, 1) ? 1 : 0.3, bite: f >= c(2, 2) ? 0.4 * Math.sin(f * 0.25) : 0, look: 0.3 * Math.sin(f * 0.04) }); break;
    case 'adapt': croc = CROC({ roar: 0.5 + 0.5 * Math.sin(f * 0.3), nod: 0.4 * Math.sin(f * 0.4), rz: 0.04 * Math.sin(f * 0.5) }); spark = [AR, 0.6, -1]; break;
    case 'g001': site = true; break;
    case 'gate': site = true; break;
    case 'drones': { site = true; const t0 = ls(6), kill = c(6, 2) - 4; drones = { z0: 30, dz: 75, t: clamp((f - t0) / (kill - t0)), kill };
      if (f >= kill - 4 && f < kill + 10) { const v = (f - kill + 4) / 14; slash = [GX + lerp(-40, 40, v), 14, GZ + LINEZ - 6, 0, 0, lerp(0.9, -0.9, v), 1 - v * 0.6, 1.4]; swing = 1 - Math.abs(v - 0.3) * 1.4; } break; }
    case 'charge': { site = true; const z = chargeZ(f); croc = DCROC(z, { walk: 1, speed: 1.6, roar: f >= c(7, 2) ? 0.8 : 0.2 }); break; }
    case 'word': site = true; ggI = 3 + (f >= (CH[8][CH[8].length - 1][1] + 10) ? 2 : 0); break;
    case 'strike': { site = true; const z = f < tStrike ? lerp(-8, LINEZ - 6, clamp((f - S.a) / (tStrike - S.a))) : LINEZ - 6;
      if (f < tStrike + 3) croc = DCROC(z, { walk: f < tStrike ? 1 : 0, speed: 1.8, roar: f >= c(9, 0) ? 0.9 : 0.3 });
      swing = f < tStrike - 10 ? 0 : f < tStrike ? smooth((f - tStrike + 10) / 10) : 1;
      if (f >= tStrike - 2 && f < tStrike + 16) slash = [GX, 55, GZ + LINEZ - 6, 0, 0, 0, 1 - clamp((f - tStrike) / 16), 1.8];
      if (f >= tStrike) { const v = (f - tStrike) / 40; blast = [GX, 2, GZ + LINEZ - 6, 3 + v * 40, Math.max(0, 1 - v * 1.2)]; ash = [GX, 1, GZ + LINEZ - 6, clamp((f - tStrike) / 60) * 2.2]; } break; }
    case 'gone': site = true; swing = lerp(1, 0, smooth(u * 2)); ash = [GX, 1, GZ + LINEZ - 6, 2.2 + u * 0.4]; break;
    case 'cell': site = true; spark = [GX + 0.2, 0.05, GZ + LINEZ - 6]; break;
  }
  const J = jsAt(f);
  if (J && J.kind === 'croc') croc = CROC({ roar: 1, bite: 0, z: -2 + smooth(J.k / 5) * 1.4, nod: 0.2 });
  if (J && J.kind === 'end') { site = true; croc = DCROC(LINEZ - 6 - 4 + smooth(J.k / 5) * 1.6, { ry: 0, roar: 1, nod: 0.2, s: 1 }); }
  // keep green cell glow: reuse 999's regen spark field via "spark"
  return { blob: { x: 400 }, croc, eat: -1, hearts: null, zzz: null, ha: null, spark: S.id === 'cell' ? spark : (S.id === 'adapt' ? spark : null), wave: -1, waveAt: [AR, 0, 2], lamp: 1, bedLamp: 1, acid: 0,
    site, gg, swing, drones, slash, blast, ash, ggI };
};
const K = (f, pos, look, fov = 46, roll = 0) => ({ f, pos, look, fov, roll });
const G = (x, y, z) => [GX + x, y, GZ + z];
const camKeys = () => ({
  hook: [K(0, [AR + 1.8, 0.7, 6.6], [AR, 2.0, 0.5], 56), K(c(0, 1) - 3, [AR + 1.5, 0.7, 6.0], [AR, 2.1, 0.5], 54), K(c(0, 1) - 2, G(4, 2, 40), G(0, 32, GGZ), 44), K(c(0, 2) - 3, G(3, 2.5, 30), G(0, 34, GGZ), 40), K(c(0, 2) - 2, [AR + 0.3, 1.25, 5.6], [AR, 1.1, 2.0], 42), K(ls(1) - 1, [AR + 0.3, 1.25, 5.6], [AR, 1.1, 2.0], 42)],
  vs: [K(ls(1), G(3, 3.2, 60), G(0, 26, GGZ), 54), K(ls(2) - 1, G(2.5, 2.8, 54), G(0, 28, GGZ), 50)],
  k682: [K(ls(2), [AR + 4, 1.2, 6], [AR, 1.6, -1], 54), K(ls(3) - 1, [AR + 2, 1.0, 5.2], [AR, 1.9, -0.5], 50)],
  adapt: [K(ls(3), [AR - 3, 2.2, 5], [AR, 1.4, -1], 52, 3), K(ls(4) - 1, [AR - 1.8, 1.6, 4.4], [AR, 1.6, -1], 48, -3)],
  g001: [K(ls(4), G(3, 1.5, -55), G(0, 2, GGZ), 56), K(c(4, 1), G(4, 3, -58), G(0, 22, GGZ), 54), K(ls(5) - 1, G(5, 8, -60), G(0, 34, GGZ), 50)],
  gate: [K(ls(5), G(-30, 4, 40), G(0, 40, -115), 56), K(ls(6) - 1, G(-14, 3, 25), G(0, 40, -115), 54)],
  drones: [K(ls(6), G(26, 6, 40), G(0, 12, -30), 56), K(c(6, 2) - 6, G(22, 6, 20), G(0, 12, -40), 56), K(ls(7) - 1, G(20, 6, 12), G(0, 14, -50), 54)],
  charge: [K(ls(7), G(6, 1.2, 82), G(0, 2.5, 60), 56), K(c(7, 2), G(7, 1.4, 40), G(0, 3, 10), 54), K(ls(8) - 1, G(8, 1.6, 26), G(0, 4, -40), 50)],
  word: [K(ls(8), G(4, 6, -45), G(0, 34, GGZ), 44), K(CH[8][CH[8].length - 1][1] + 10, G(3, 14, -62), G(0, 34.5, GGZ), 34), K(ls(9) - 1, G(2.5, 18, -68), G(0, 34.5, GGZ), 30)],
  strike: [K(ls(9), G(14, 3, 6), G(0, 4, -40), 54), K(c(9, 2) - 6, G(18, 6, -10), G(0, 14, -60), 56), K(ls(10) - 1, G(22, 8, -6), G(0, 6, -46), 58)],
  gone: [K(ls(10), G(8, 1.0, -30), G(0, 0.5, -46), 50), K(ls(11) - 1, G(5, 0.8, -36), G(0, 0.3, -46), 46)],
  cell: [K(ls(11), G(2.5, 1.2, -42), G(0.2, 0.05, -46), 46), K(TOTAL - 17, G(0.9, 0.5, -44.4), G(0.2, 0.05, -46), 34), K(TOTAL - 16, G(0, 1.4, -44.5), G(0, 1.4, -52), 44), K(TOTAL - 1, G(0, 1.4, -44.5), G(0, 1.4, -52), 44)],
});
let CAMS = null;
export const camAt = (f) => { CAMS = CAMS || camKeys(); const S = shotAt(f), Ks = CAMS[S.id];
  let i = 0; while (i < Ks.length - 2 && f >= Ks[i + 1].f) i++;
  const a = Ks[i], b = Ks[i + 1]; const hard = b.f - a.f <= 1;
  const u = hard ? (f >= b.f ? 1 : 0) : smooth((f - a.f) / Math.max(1, b.f - a.f));
  const C = { pos: lerp3(a.pos, b.pos, u), look: lerp3(a.look, b.look, u), fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll, b.roll, u) };
  C.pos[0] += 0.02 * Math.sin(f * 0.05); C.pos[1] += 0.015 * Math.sin(f * 0.07);
  const shake = (t0, n = 9, amp = 0.06) => { const k = f - t0; if (k >= 0 && k < n) { const s = amp * (1 - k / n) * (k % 2 ? 1 : -1); C.pos[0] += s; C.pos[1] += s * 0.6; C.roll += s * 40; } };
  const J = jsAt(f); if (J) { shake(f - J.k, 12, J.kind === 'blast' ? 0.5 : 0.07); if (J.k < 2) C.flash = J.kind === 'blast' ? 1 : 0.75; }
  if (S.id === 'drones') { shake(c(6, 2) - 4, 12, 0.3); if (f >= c(6, 2) - 4 && f < c(6, 2) - 2) C.flash = 0.6; }
  if (S.id === 'word') { const tg = (CH[8][CH[8].length - 1][1] + 10); shake(tg, 16, 0.05); }
  if (S.id === 'charge') { const z = chargeZ(f); C.pos = [GX + 7, 1.8 + 0.05 * Math.abs(Math.sin(f * 0.5)), GZ + z + 17]; C.look = [GX, 3, GZ + z - 25]; C.fov = 52; }
  return C; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const S = shotAt(f), C = camAt(f);
  const cinf = { hook: 6, vs: 3, k682: 6, adapt: 6, g001: 3, gate: 2, drones: 2, charge: 4, word: 6, strike: 3, gone: 8, cell: 10 }[S.id];
  return { focus: dist(C.pos, C.look), cinf }; };
export const actorsAt = () => [];
export const fxAt = () => [];
