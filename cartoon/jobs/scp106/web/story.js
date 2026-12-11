// SCP-106 "the Old Man" — eerie cartoon short (12 lines). Master = TH. Timing from tm.js (make_tm.py th).
import { CH, LN, TOTAL as TT } from './tm.js';
export const FPS = 30, TOTAL = TT, DECK = 0;
const NL = LN.length;
const c = (l, k) => CH[l][Math.min(k, CH[l].length - 1)][0];
const ls = (l) => (l <= 0 ? 0 : l >= NL ? TOTAL : LN[l][0] - 3);
const IDS = ['hook', 'name', 'body', 'touch', 'sink', 'pocket', 'lost', 'hunt', 'young', 'layers', 'lure', 'twist'];
const LIGHT = { hook: 'hall', name: 'cell', body: 'cell', touch: 'cell', sink: 'cell', pocket: 'pocket', lost: 'pocket', hunt: 'pocket', young: 'pocket', layers: 'arena', lure: 'cell', twist: 'night' };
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
  pocket: { ...base, az: 160, el: 62, sky: '#a8705a', ground: '#1e0c06', hemi: 0.85, sun: '#e0a080', sunI: 1.05, fog: '#24100a', fogNear: 5, fogFar: 24, skyTop: '#060202', skyHor: '#24100a', vig: 0.7, shadowExt: 10, sat: 1.0 },
  arena: { ...base, az: 140, el: 70, sky: '#d0d8e4', ground: '#4a4c50', hemi: 1.0, sun: '#f4f6ff', sunI: 1.2, fog: '#1c1e24', fogNear: 22, fogFar: 60, skyTop: '#0e1014', skyHor: '#1c1e24', vig: 0.5, shadowExt: 10, sat: 0.95 },
  red: { ...base, az: 120, el: 78, sky: '#ff8a7a', ground: '#3a0e0e', hemi: 0.85, sun: '#ffb0a0', sunI: 1.1, fog: '#2a0808', fogNear: 12, fogFar: 40, skyTop: '#100204', skyHor: '#2a0808', vig: 0.65, shadowExt: 10, sat: 1.05 },
  night: { ...base, az: 250, el: 40, sky: '#a0b0e0', ground: '#2a2a3a', hemi: 1.05, sun: '#c8d4ff', sunI: 1.0, fog: '#0a0c18', fogNear: 6, fogFar: 18, skyTop: '#020308', skyHor: '#0a0c18', vig: 0.72, shadowExt: 6, sat: 0.9 },
};
export const lightFor = (S, f) => {
  if (S.id === 'lure' && f >= c(10, 1) - 2) { const L = { ...LIGHTS.red }; L.hemi *= 0.8 + 0.2 * Math.sin(f * 0.35); return L; }
  if (S.id === 'twist' && f >= c(11, 3) - 2) { const L = { ...LIGHTS.night }; L.hemi *= 0.7; L.sunI *= 0.6; return L; }
  return { ...LIGHTS[S.light] }; };
// walking helper for the old man: slow, heavy shuffle
const WALK = (f, sp = 0.18) => { const ph = f * sp, s = Math.sin(ph); return { legs: [-0.45 * s, 0.2 + 0.35 * Math.max(0, s), 0.45 * s, 0.2 + 0.35 * Math.max(0, -s)], L: [0.3 * s + 0.15, 0.18, -0.45], R: [-0.3 * s + 0.15, -0.18, -0.45], y: Math.abs(Math.cos(ph)) * 0.03, side: 0.05 * s }; };
const HALL = 60, PD = -60, LAY = -100, BED = -140;
export const worldAt = (f) => {
  const S = shotAt(f); let old = { x: 400 }, st = {}, rot = 0, peek = 0, ash = 0, lamp = 1, bedLamp = 1;
  const k = f - S.a, u = clamp(k / Math.max(1, S.b - S.a));
  const grow = (t0, d = 14) => smooth((f - t0) / d);
  switch (S.id) {
    case 'hook': { st.wh = grow(S.a + 2, 18); const t1 = c(0, 1), t2 = c(0, 2) + 6;
      if (f >= t1 - 14) { const v = clamp((f - t1 + 14) / (t2 - t1 + 14)); const x = lerp(HALL - 2.4, HALL + 1.0, smooth(v)), z = lerp(-8, -9.7, smooth(v));
        old = { x, z, ry: 1.75, ...WALK(f), grin: 0.3 };
        if (f >= t2) old = { x: HALL + 1.0, z: -9.7, ry: 1.6, R: [-1.35, -0.2, -0.25], L: [0.15, 0.15, -0.35], headY: -0.3, grin: 0.6 }; }
      st.fh = grow(t1, 20) * 0.9; st.pipe = grow(c(0, 3) - 4, 12); break; }
    case 'name': old = { x: 0, z: -0.4, ry: 0, headX: f >= c(1, 1) ? -0.15 : -0.3, grin: f >= c(1, 3) - 2 ? 0.9 : 0.4, L: [0.15, 0.15, -0.35], R: [0.15, -0.15, -0.35] }; st.fc = 0.8; break;
    case 'body': old = { x: 0, z: -0.4, ry: 0.15 * Math.sin(k * 0.02), headX: -0.2, headY: 0.15 * Math.sin(k * 0.03), grin: f >= c(2, 2) ? 0.7 : 0.4, L: [0.25, 0.25, -0.7], R: [0.1, -0.2, -0.3] }; st.fc = 0.8; break;
    case 'touch': { const t = c(3, 0); const reach = smooth((f - t + 4) / 10);
      old = { x: 0.6, z: -0.5, ry: 2.3, lean: 0.4, R: [lerp(0.15, -1.25, reach), -0.15, lerp(-0.35, -0.2, reach)], L: [0.2, 0.2, -0.4], grin: 0.6 };
      rot = clamp((f - c(3, 1)) / (c(3, 3) + 16 - c(3, 1))); st.fc = 0.8; break; }
    case 'sink': { rot = 1; const t1 = c(4, 0), t2 = c(4, 1) - 2; st.fc = 1;
      if (f < t2) old = { x: -1.2, z: 0.6, ry: 0.5, sink: clamp((f - t1 - 4) / (t2 - t1 - 6)), grin: 0.6, L: [-0.6, 0.4, -0.5], R: [-0.6, -0.4, -0.5] };
      else { const v = clamp((f - t2) / 24); old = { x: 1.2, z: lerp(-5.7, -4.3, smooth(v)), ry: 0, ...WALK(f), grin: 0.6 }; }
      st.bc = f >= t2 - 8 ? grow(t2 - 8, 10) : 0; break; }
    case 'pocket': { st.fc = 1; st.bc = 1; rot = 1; ash = f >= c(5, 1) - 2 ? 1 : 0; st.pd = ash; break; }
    case 'lost': { ash = 1; st.pd = 1; if (f >= c(6, 2) - 6) { const v = clamp((f - c(6, 2) + 6) / 50); old = { x: PD - 0.3, z: lerp(-17, -13.2, v), ry: 0, ...WALK(f), grin: 0.7 }; } break; }
    case 'hunt': { ash = 1; st.pd = 1; old = { x: PD, z: lerp(-9.2, -6.6, u), ry: 0, ...WALK(f, 0.16), headX: -0.1, grin: f >= c(7, 3) - 2 ? 1 : 0.5 }; break; }
    case 'young': ash = 1; st.pd = 1; old = { x: PD + 0.6, z: -26, ry: 0.2, grin: 0.6 }; break;
    case 'layers': old = { x: LAY, z: -0.1, ry: 0, headX: -0.2, grin: 0.5, sink: 0, L: [0.3, 0.6, -0.9], R: [0.3, -0.6, -0.9] }; break;
    case 'lure': { const t1 = c(10, 1) - 2, t2 = c(10, 2) - 2; st.fc = 1; rot = 1;
      if (f < t1) old = { x: -1.2, z: 0.6, ry: 0.6, sink: clamp((f - S.a - 6) / Math.max(8, t1 - S.a - 10)), grin: 0.9 };
      else if (f < t2) { lamp = 0.25; }
      else { lamp = 0.5; st.bc = grow(c(10, 3) - 10, 10); if (f >= c(10, 3) - 2) { const v = clamp((f - c(10, 3) + 2) / 26); old = { x: 1.2, z: lerp(-5.7, -4.2, smooth(v)), ry: -0.2, ...WALK(f), grin: 1, R: [-1.2, -0.3, -0.3] }; } }
      break; }
    case 'twist': { st.bed = f >= c(11, 1) - 4 ? grow(c(11, 1) - 4, 26) : 0; peek = f >= c(11, 3) ? smooth((f - c(11, 3)) / 14) : 0;
      bedLamp = f >= c(11, 3) - 2 ? (f < c(11, 3) + 4 ? ((f % 2) ? 0.2 : 1) : 0.1) : 1; break; }
  }
  return { old, st, rot, peek, ash, lamp, bedLamp };
};
const K = (f, pos, look, fov = 46, roll = 0) => ({ f, pos, look, fov, roll });
const camKeys = () => ({
  hook: [K(0, [HALL + 0.9, 1.65, -2.2], [HALL - 1.4, 1.3, -8.4], 52), K(c(0, 1) - 6, [HALL + 0.7, 1.55, -3.6], [HALL - 1.3, 1.25, -8.2], 46), K(c(0, 3) - 6, [HALL - 0.4, 1.45, -5.3], [HALL + 1.2, 1.4, -9.8], 48), K(ls(1) - 1, [HALL - 0.5, 1.4, -6.0], [HALL + 1.4, 1.4, -9.9], 42, 2)],
  name: [K(ls(1), [0, 2.0, 4.4], [0, 1.6, -3], 50), K(c(1, 1) - 3, [0, 1.62, 1.2], [0, 1.52, -0.4], 42), K(ls(2) - 1, [0.05, 1.6, 0.85], [0, 1.53, -0.4], 38, -2)],
  body: [K(ls(2), [1.6, 1.3, 1.3], [0, 1.0, -0.4], 46), K(c(2, 2) - 2, [0.6, 1.0, 1.6], [0, 0.9, -0.4], 48), K(ls(3) - 1, [-1.3, 1.7, 1.1], [0, 1.35, -0.4], 44, 2)],
  touch: [K(ls(3), [3.8, 1.9, 2.6], [0.9, 0.9, -1.0], 50), K(c(3, 2), [3.4, 1.6, 2.0], [1.1, 0.7, -1.1], 48), K(ls(4) - 1, [3.6, 1.8, 2.2], [1.2, 0.5, -1.2], 50)],
  sink: [K(ls(4), [2.2, 2.0, 4.2], [-1.0, 0.8, 0.2], 54), K(c(4, 1) - 3, [2.6, 2.4, 4.4], [0, 1.0, -1.8], 58), K(c(4, 2) + 4, [2.4, 2.2, 3.8], [0.6, 1.2, -3.4], 54), K(ls(5) - 1, [0.2, 2.2, 2.8], [-1.2, 0, 0.6], 50)],
  pocket: [K(ls(5), [0.2, 2.2, 2.8], [-1.2, 0, 0.6], 50), K(c(5, 1) - 3, [-1.05, 0.7, 0.9], [-1.2, 0, 0.6], 56), K(c(5, 1) - 2, [PD, 3.6, 0.6], [PD, 0, -5], 60), K(c(5, 2) + 6, [PD, 1.7, 1.2], [PD, 1.5, -14], 56), K(ls(6) - 1, [PD, 1.6, -2.5], [PD, 1.5, -22], 54)],
  lost: [K(ls(6), [PD + 0.8, 1.5, -4.2], [PD, 1.3, -9.5], 48), K(c(6, 2) - 4, [PD + 0.9, 1.45, -5.2], [PD - 0.1, 1.4, -11], 46), K(ls(7) - 1, [PD + 0.5, 1.4, -6.0], [PD - 0.1, 1.3, -10], 40, 2)],
  hunt: [K(ls(7), [PD + 0.2, 1.4, -4.2], [PD, 1.4, -9], 44), K(c(7, 3) - 3, [PD + 0.1, 1.45, -4.6], [PD, 1.45, -7.4], 40), K(ls(8) - 1, [PD + 0.05, 1.5, -5.0], [PD, 1.5, -6.6], 34, -2)],
  young: [K(ls(8), [PD + 0.3, 3.2, -3.2], [PD, 0.9, -14], 52), K(ls(9) - 1, [PD + 0.2, 2.4, -6.5], [PD, 1.0, -18], 48)],
  layers: [K(ls(9), [LAY, 1.45, 1.4], [LAY, 1.3, -0.1], 44), K(c(9, 1) - 4, [LAY + 0.4, 2.6, 3.6], [LAY, 1.2, 0], 48), K(ls(10) - 1, [LAY + 1.5, 6.8, 10.4], [LAY, 0.9, 0], 52)],
  lure: [K(ls(10), [2.3, 2.1, 3.6], [-1.1, 0.7, 0.4], 50), K(c(10, 1) - 3, [1.8, 1.8, 3.0], [-1.2, 0.3, 0.6], 46), K(c(10, 1) - 2, [HALL + 0.6, 1.5, -1.5], [HALL, 1.4, -22], 54), K(c(10, 2) - 3, [HALL + 0.4, 1.45, -4.0], [HALL, 1.4, -22], 50), K(c(10, 2) - 2, [0.5, 1.5, 3.8], [0.3, 1.3, 0.2], 46), K(ls(11) - 1, [0.4, 1.55, 3.4], [0.6, 1.35, -1.0], 48, 2)],
  twist: [K(ls(11), [BED + 2.6, 1.9, 3.4], [BED - 1.4, 0.7, -0.8], 56), K(c(11, 1) + 6, [BED + 1.6, 1.5, 1.6], [BED + 0.9, 1.3, -2.88], 46), K(c(11, 3) - 2, [BED + 1.0, 1.42, 0.0], [BED + 0.9, 1.35, -2.88], 44), K(TOTAL - 1, [BED + 0.9, 1.4, -1.4], [BED + 0.9, 1.4, -2.88], 40)],
});
let CAMS = null;
export const camAt = (f) => { CAMS = CAMS || camKeys(); const S = shotAt(f), Ks = CAMS[S.id]; let i = 0; while (i < Ks.length - 2 && f >= Ks[i + 1].f) i++;
  const a = Ks[i], b = Ks[i + 1]; const hard = b.f - a.f <= 1;
  const u = hard ? (f >= b.f ? 1 : 0) : smooth((f - a.f) / Math.max(1, b.f - a.f));
  const C = { pos: lerp3(a.pos, b.pos, u), look: lerp3(a.look, b.look, u), fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll, b.roll, u) };
  C.pos[0] += 0.012 * Math.sin(f * 0.05); C.pos[1] += 0.01 * Math.sin(f * 0.07);
  const shake = (t0, n = 9, amp = 0.06) => { const k = f - t0; if (k >= 0 && k < n) { const s = amp * (1 - k / n) * (k % 2 ? 1 : -1); C.pos[0] += s; C.pos[1] += s * 0.6; C.roll += s * 40; } };
  if (S.id === 'name') shake(c(1, 3) - 2, 10, 0.04);
  if (S.id === 'touch') shake(c(3, 3), 10, 0.05);
  if (S.id === 'hunt') shake(c(7, 3) - 2, 10, 0.05);
  if (S.id === 'lure') { shake(c(10, 2) - 2, 12, 0.08); if (f >= c(10, 1) - 2 && f < c(10, 1) + 1) C.flash = 0.8; }
  if (S.id === 'pocket' && f >= c(5, 1) - 2 && f < c(5, 1) + 2) C.flash = 1 - (f - c(5, 1) + 2) / 4;
  if (S.id === 'twist') shake(c(11, 3), 12, 0.05);
  return C; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const S = shotAt(f), C = camAt(f);
  const cinf = { hook: 4, name: 10, body: 10, touch: 6, sink: 4, pocket: 4, lost: 6, hunt: 10, young: 4, layers: 4, lure: 6, twist: 8 }[S.id];
  return { focus: dist(C.pos, C.look), cinf }; };
// ---------- cast ----------
const DC = (tunic, skin, hair, style, extra = {}) => ({ tunic, pants: tunic, skin, hair, style, shoes: '#2a2a2a', badge: '#1e1e28', ...extra });
const CAST = { dA: DC('#ec7a2c', '#e0ac80', '#2a1d16', 'buzz'), dB: DC('#ec7a2c', '#b07850', '#1a1410', 'short'), dC: DC('#ec7a2c', '#f3d0b0', '#6a4a32', 'curly') };
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 0.5 : ph < 4 ? 1 : 0; };
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, CAST[who], o), x: pos[0], y: pos[1] ?? 0, z: pos[2], ground: 0, ...extra });
const bob = (f, s, a = 0.006) => q(a * Math.sin(f * 0.11 + s), 3);
export const actorsAt = (f, T) => { const S = shotAt(f), out = [];
  const A = (who, seed, o, pos, ex) => out.push(R(T, who, { seed, blink: o.blink ?? blinkAt(f, seed), bob: bob(f, seed), ...o }, pos, ex));
  if (S.id === 'lost') { const sh = f >= c(6, 3) - 3; A('dA', 3, { expr: sh ? 'shock' : 'nervous', R: sh ? 'up' : 'cheek', L: 'hang', headTilt: q(6 * Math.sin(f * 0.04), 1), look: sh ? 0 : q(Math.sin(f * 0.05), 1) }, [PD + 0.1, 0, -8.6]); }
  if (S.id === 'young') { A('dA', 3, { expr: 'nervous', R: 'hang', L: 'hang' }, [PD - 0.4, 0, -10]); A('dB', 7, { expr: 'nervous', R: 'cheek', L: 'hang' }, [PD + 0.6, 0, -14]); A('dC', 11, { expr: 'nervous', R: 'hang', L: 'hang' }, [PD - 0.3, 0, -19]); }
  if (S.id === 'lure' && f >= c(10, 2) - 2) { const sc = true; A('dA', 3, { expr: 'shock', R: 'up', L: 'up', headTilt: -6 }, [0.3, 0, 0.9]); }
  return out; };
export const fxAt = () => [];
