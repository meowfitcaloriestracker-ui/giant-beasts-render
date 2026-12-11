// SCP-682 — eerie cartoon short (13 lines). Master = TH. Timing from tm.js (make_tm.py).
import { CH, LN, TOTAL as TT } from './tm.js';
export const FPS = 30, TOTAL = TT, DECK = 0;
const NL = LN.length;
const c = (l, k) => CH[l][Math.min(k, CH[l].length - 1)][0];
const ls = (l) => (l <= 0 ? 0 : l >= NL ? TOTAL : LN[l][0] - 3);
const IDS = ['hook', 'name', 'origin', 'hate', 'regen', 'tried', 'adapt', 'versus', 'escape', 'tank', 'safe', 'filter', 'twist'];
const LIGHT = { hook: 'acid', name: 'hall', origin: 'arena', hate: 'arena', regen: 'arena', tried: 'arena', adapt: 'arena', versus: 'arena', escape: 'red', tank: 'acid', safe: 'desk', filter: 'acid', twist: 'acid' };
export const SHOTS = IDS.map((id, i) => ({ id, a: ls(i), b: ls(i + 1) - 1, light: LIGHT[id], L: i }));
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t, lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const base = { sunDisc: '#000000', sat: 1.0, gain: '#ffffff', lift: '#000000', waterDeep: '#1f4f7a', waterShal: '#3f7fa8', glint: '#dfefff' };
export const LIGHTS = {
  acid: { ...base, az: 120, el: 75, sky: '#b8e8a8', ground: '#1e3a1a', hemi: 0.95, sun: '#e4ffd8', sunI: 1.15, fog: '#0e1a10', fogNear: 14, fogFar: 40, skyTop: '#060c08', skyHor: '#0e1a10', vig: 0.6, shadowExt: 10, sat: 1.0 },
  hall: { ...base, az: 90, el: 80, sky: '#d8e0ea', ground: '#585c62', hemi: 1.0, sun: '#f0f4ff', sunI: 1.1, fog: '#20242c', fogNear: 18, fogFar: 46, skyTop: '#101218', skyHor: '#20242c', vig: 0.45, shadowExt: 10, sat: 0.95 },
  arena: { ...base, az: 140, el: 70, sky: '#d0d8e4', ground: '#4a4c50', hemi: 1.0, sun: '#f4f6ff', sunI: 1.2, fog: '#1c1e24', fogNear: 22, fogFar: 60, skyTop: '#0e1014', skyHor: '#1c1e24', vig: 0.5, shadowExt: 14, sat: 0.95 },
  desk: { ...base, az: 200, el: 55, sky: '#5a6a58', ground: '#141a14', hemi: 0.5, sun: '#e8ffd8', sunI: 1.3, fog: '#0a0c0a', fogNear: 5, fogFar: 16, skyTop: '#000000', skyHor: '#0a0c0a', vig: 0.7, shadowExt: 4, sat: 0.95 },
  red: { ...base, az: 120, el: 78, sky: '#ff8a7a', ground: '#3a0e0e', hemi: 0.85, sun: '#ffb0a0', sunI: 1.1, fog: '#2a0808', fogNear: 12, fogFar: 40, skyTop: '#100204', skyHor: '#2a0808', vig: 0.65, shadowExt: 10, sat: 1.05 },
};
export const lightFor = (S, f) => {
  if (S.id === 'escape') { const L = { ...LIGHTS.red }; L.hemi *= 0.8 + 0.2 * Math.sin(f * 0.35); return L; }
  if (S.id === 'twist' && f >= c(12, 2) - 2) { const L = { ...LIGHTS.red }; return L; }
  return { ...LIGHTS[S.light] }; };
// croc poses: {x,y,z,ry,rx,s,walk,roar,bite,look,nod,swim}
const AR = -60; const hide = { x: 400 };
const sub = (o) => ({ y: 0, swim: 0.5, tail: 1.3, ...o });   // submerged in acid
export const worldAt = (f) => {
  const S = shotAt(f); let croc = { ...hide }, acid = 1.2, spikes = 0, shy, statue, burst = 0, flash = 0, boom = -1, fire = 0, qm = 0, regen = null, snout = null, mon = 0, lamp = 1;
  const k = f - S.a, u = clamp(k / Math.max(1, S.b - S.a));
  switch (S.id) {
    case 'hook': acid = 1.35; croc = sub({ x: 0, z: 0, ry: 0.5, y: (f > c(0, 3) - 6 ? smooth((f - c(0, 3) + 6) / 14) * 0.7 : 0), roar: f > c(0, 3) ? smooth((f - c(0, 3)) / 8) : 0 }); break;
    case 'name': if (f >= c(1, 1) - 3) croc = { x: AR, z: -2, ry: 0.3, roar: f >= c(1, 3) - 2 ? 1 : 0.25, walk: 0 }; break;
    case 'origin': croc = { x: AR - 4 + 6 * u, z: -2, ry: Math.PI / 2, walk: 1, speed: 0.6 }; qm = clamp((f - c(2, 1) + 4) / 20); break;
    case 'hate': croc = { x: AR, z: -2, ry: 0.15, look: f < c(3, 2) ? 0.4 * Math.sin(f * 0.05) : 0, roar: f >= c(3, 3) - 3 ? smooth((f - c(3, 3) + 3) / 6) : 0, nod: 0 }; break;
    case 'regen': { const t1 = c(4, 1) - 4, t2 = c(4, 3) - 2; let sy = 1, s = 1;
      if (f >= t1 && f < t2) { const v = clamp((f - t1) / 8); sy = lerp(1, 0.08, smooth(v)); s = lerp(1, 0.75, smooth(v)); }
      if (f >= t2) { const v = clamp((f - t2) / 14); sy = lerp(0.08, 1, smooth(v)) + 0.12 * Math.sin(v * Math.PI) ; s = lerp(0.75, 1, smooth(v)); }
      croc = { x: AR, z: -2, ry: 0.4, sx: 1, sy, s, roar: f >= t2 + 10 ? 0.8 : 0 };
      if (f >= t1) { const g = f >= t2 ? clamp((f - t2) / 16) : 0; regen = [AR, 0.6, -2, 2.5 + 3 * g, 0.55 * (1 - g) * (f >= t2 ? 1 : 0.4)]; }
      break; }
    case 'tried': croc = { x: AR, z: -2, ry: 0.2, roar: 0.3, bite: 0 };
      flash = f >= c(5, 1) - 2 && f < c(5, 2) - 2 ? 1 : 0; boom = f >= c(5, 2) - 2 ? (f - c(5, 2) + 2) / 22 : -1; if (boom >= 1.6) boom = 1.6; fire = f >= c(5, 3) - 2 ? clamp((f - c(5, 3) + 2) / 8) : 0; break;
    case 'adapt': croc = { x: AR, z: -2, ry: 0.5, roar: f >= c(6, 3) ? 0.7 : 0.15 }; spikes = clamp((f - c(6, 2) + 4) / 24); break;
    case 'versus': { spikes = 1; const t1 = c(7, 1) - 2; croc = { x: AR, z: -2, ry: -0.3, roar: f >= c(7, 2) - 4 ? 1 : 0.2, bite: f >= t1 && f < c(7, 2) ? 0.8 : 0 };
      const ph = clamp((f - S.a) / Math.max(1, t1 - S.a)); shy = { run: true, x: AR - 7 + 4.8 * ph, z: 1.5 - 2.5 * ph, ry: Math.PI / 2 + 0.5 };
      if (f >= t1) shy = null; statue = [AR + 4, 0, 1.2, -0.9]; if (f >= t1 && f < c(7, 2)) boom = 1 + (f - t1) / (c(7, 2) - t1) * 0.6; break; }
    case 'escape': { spikes = 1; burst = clamp((k - 10) / 26); const z = Math.min(-6, -22 + k * 0.22); croc = { x: 60, z, ry: 0, walk: 1, speed: 1.3, roar: k > 12 && k < 40 ? 1 : 0.3 }; break; }
    case 'tank': spikes = 0; acid = lerp(0.2, 1.35, smooth((f - S.a) / 40)); croc = sub({ x: 0, z: 0, ry: 0.5, swim: 0.3 }); break;
    case 'safe': mon = f >= c(10, 1) ? 0 : 0; acid = 1.35; if (f >= c(10, 2) - 3) { croc = sub({ x: 0, z: 0, ry: 0.5, swim: 0.3 }); snout = SN(); } break;
    case 'filter': acid = 1.35; croc = sub({ x: 0, z: 0, ry: 0.5, swim: 0.3 }); snout = SN(); mon = 0; break;
    case 'twist': acid = 1.35; { const rise = f >= c(12, 2) - 2 ? smooth((f - c(12, 2) + 2) / 10) : 0; croc = sub({ x: 0, z: 0, ry: 0.5, y: rise * 0.9, roar: rise, rx: -0.12 * rise }); if (!rise) snout = SN(); } break;
  }
  return { croc, acid, spikes, shy: shy ? SHY(shy, f) : undefined, statue, burst, flash, boom, fire, qm, regen, snout, mon, lamp };
};
// snout tip of the submerged croc (model faces +z, rotated by ry=0.5, length 9 m → head ≈ 4.3 m forward)
const SN = () => { const r = 4.1, a = 0.5; return [Math.sin(a) * r, 1.05, Math.cos(a) * r]; };
const SHY = (o, f) => { const ph = f * 0.75, s = Math.sin(ph);
  return { x: o.x, z: o.z, ry: o.ry, lean: 0.55, hunch: 0.25, headX: -0.25, y: Math.abs(Math.cos(ph)) * 0.08, L: [-1.4 * s - 0.4, 0.35, -0.5], R: [1.4 * s - 0.4, -0.35, -0.5], legs: [-1.0 * s - 0.2, 0.9 + 0.6 * Math.max(0, s), 1.0 * s - 0.2, 0.9 + 0.6 * Math.max(0, -s)] }; };
const K = (f, pos, look, fov = 42, roll = 0) => ({ f, pos, look, fov, roll });
const SNP = () => SN();
const camKeys = () => { const sn = SNP();
  return {
  hook: [K(0, [6.4, 5.8, 6.6], [0, 0.6, 0], 58), K(c(0, 3) - 6, [5.2, 4.2, 6.2], [1.2, 1.0, 1.8], 50, 2), K(ls(1) - 1, [4.6, 2.6, 7.2], [1.8, 1.4, 3.4], 46, -2)],
  name: [K(ls(1), [60, 1.6, -3], [60, 1.4, -30], 50), K(c(1, 1) - 4, [60, 1.38, -27.6], [60, 1.35, -30], 42), K(c(1, 1) - 3, [AR + 2.2, 1.6, 4.6], [AR + 1.2, 1.2, 1.0], 48), K(ls(2) - 1, [AR + 1.6, 1.4, 3.3], [AR + 1.3, 1.3, 1.2], 42)],
  origin: [K(ls(2), [AR + 1, 2.2, 10], [AR, 1.6, -2], 54), K(ls(3) - 1, [AR + 3, 2.6, 9], [AR + 1, 2.4, -2], 52)],
  hate: [K(ls(3), [AR + 6.2, 1.7, 9.0], [AR + 1.8, 1.1, 2.6], 46), K(c(3, 3) - 4, [AR + 5.0, 1.4, 7.6], [AR + 1.6, 1.0, 2.6], 42), K(ls(4) - 1, [AR + 4.4, 1.3, 6.8], [AR + 1.4, 1.1, 2.4], 40, 3)],
  regen: [K(ls(4), [AR + 6, 3.2, 7], [AR, 0.8, -2], 50), K(ls(5) - 1, [AR + 5, 2.6, 6], [AR, 0.9, -2], 46)],
  tried: [K(ls(5), [AR + 0.5, 2.0, 11.5], [AR, 1.2, -2], 50), K(c(5, 2) - 2, [AR + 1, 2.4, 12], [AR, 1.6, -2], 54), K(ls(6) - 1, [AR + 2, 2.8, 12.5], [AR, 1.4, -2], 56)],
  adapt: [K(ls(6), [AR + 4.5, 3.4, 3.5], [AR, 1.6, -2.5], 48), K(ls(7) - 1, [AR + 3.6, 2.8, 2.6], [AR, 1.5, -2.5], 44)],
  versus: [K(ls(7), [AR + 1, 2.2, 10.5], [AR - 1, 1.2, -1], 56), K(c(7, 2) - 4, [AR + 1.5, 2.0, 9.5], [AR, 1.3, -1.5], 52), K(ls(8) - 1, [AR + 2.5, 1.6, 7], [AR + 1, 1.6, -1], 46, -3)],
  escape: [K(ls(8), [60.9, 1.4, -2.5], [60, 1.4, -14], 54), K(ls(9) - 1, [60.7, 1.0, -0.5], [60, 1.8, -8], 60, 3)],
  tank: [K(ls(9), [0.5, 5.6, -6.0], [0, 0.4, 1.2], 64), K(ls(10) - 1, [-3, 6.2, 6.4], [0, 0.6, 0], 60)],
  safe: [K(ls(10), [-28.2, 1.6, 2.9], [-29.6, 1.15, 0.1], 46), K(c(10, 2) - 4, [-28.8, 1.45, 1.9], [-29.6, 1.2, 0.2], 40), K(c(10, 2) - 3, [sn[0] + 2.4, 2.9, sn[2] + 2.0], [sn[0], 1.1, sn[2]], 46), K(ls(11) - 1, [sn[0] + 1.5, 2.3, sn[2] + 1.3], [sn[0], 1.1, sn[2]], 40)],
  filter: [K(ls(11), [sn[0] + 1.5, 2.3, sn[2] + 1.3], [sn[0], 1.1, sn[2]], 40), K(c(11, 2), [sn[0] + 3.2, 3.6, sn[2] + 3.0], [sn[0] - 1.2, 0.9, sn[2] - 1.2], 50), K(ls(12) - 1, [sn[0] + 4.5, 4.8, sn[2] + 4.4], [sn[0] - 1.8, 0.8, sn[2] - 1.8], 54)],
  twist: [K(ls(12), [sn[0] + 4.5, 4.8, sn[2] + 4.4], [sn[0] - 1.8, 0.8, sn[2] - 1.8], 54), K(c(12, 2) - 3, [5.6, 5.4, 5.8], [0.5, 0.8, 0.5], 58), K(c(12, 2) - 2, [sn[0] + 2.6, 2.4, sn[2] + 3.0], [sn[0], 1.8, sn[2]], 46), K(TOTAL - 1, [sn[0] + 2.0, 2.3, sn[2] + 2.3], [sn[0], 1.9, sn[2]], 42)],
}; };
let CAMS = null;
export const camAt = (f) => { CAMS = CAMS || camKeys(); const S = shotAt(f), Ks = CAMS[S.id]; let i = 0; while (i < Ks.length - 2 && f >= Ks[i + 1].f) i++;
  const a = Ks[i], b = Ks[i + 1]; const hard = b.f - a.f <= 1;
  const u = hard ? (f >= b.f ? 1 : 0) : smooth((f - a.f) / Math.max(1, b.f - a.f));
  const C = { pos: lerp3(a.pos, b.pos, u), look: lerp3(a.look, b.look, u), fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll, b.roll, u) };
  C.pos[0] += 0.015 * Math.sin(f * 0.05); C.pos[1] += 0.01 * Math.sin(f * 0.07);
  const shake = (t0, n = 9, amp = 0.06) => { const k = f - t0; if (k >= 0 && k < n) { const s = amp * (1 - k / n) * (k % 2 ? 1 : -1); C.pos[0] += s; C.pos[1] += s * 0.6; C.roll += s * 40; } };
  if (S.id === 'hook') shake(c(0, 3), 10, 0.05);
  if (S.id === 'name') shake(c(1, 3) - 2, 10, 0.06);
  if (S.id === 'hate') shake(c(3, 3) - 3, 10, 0.05);
  if (S.id === 'regen') shake(c(4, 3) - 2, 10, 0.06);
  if (S.id === 'tried') { shake(c(5, 2) - 2, 14, 0.12); if (f >= c(5, 1) - 2 && f < c(5, 2) - 2) C.roll += 0.6 * Math.sin(f * 2.1); }
  if (S.id === 'versus') shake(c(7, 1) - 2, 14, 0.1);
  if (S.id === 'escape') { shake(S.a + 10, 14, 0.12); C.pos[1] += 0.03 * Math.sin(f * 0.75); C.roll += 1.0 * Math.sin(f * 0.37); }
  if (S.id === 'twist') shake(c(12, 2) - 2, 12, 0.08);
  if (S.id === 'twist' && f >= c(12, 2) - 2 && f < c(12, 2) + 1) C.flash = 1 - (f - c(12, 2) + 2) / 3;
  if (S.id === 'tried' && f >= c(5, 2) - 2 && f < c(5, 2) + 1) C.flash = 0.7 - (f - c(5, 2) + 2) * 0.25;
  return C; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const S = shotAt(f), C = camAt(f);
  const cinf = { hook: 6, name: 4, origin: 4, hate: 8, regen: 4, tried: 4, adapt: 6, versus: 4, escape: 4, tank: 4, safe: 10, filter: 8, twist: 6 }[S.id];
  return { focus: dist(C.pos, C.look), cinf }; };
// ---------- cast ----------
const DC = (tunic, skin, hair, style, extra = {}) => ({ tunic, pants: tunic, skin, hair, style, shoes: '#2a2a2a', badge: '#1e1e28', ...extra });
const SOL = (skin, extra = {}) => ({ tunic: '#4a5a3a', pants: '#3e4a32', skin, hair: '#1e1a16', style: 'buzz', cap: '#3a4630', shoes: '#1e1e1e', badge: '#22281c', ...extra });
const CAST = {
  dA: DC('#ec7a2c', '#e0ac80', '#2a1d16', 'buzz'), sci: DC('#f2f2ee', '#f3d0b0', '#6a4a32', 'curly', { pants: '#3a4048' }),
  s1: SOL('#e0ac80'), s2: SOL('#b07850'), s3: SOL('#f3d0b0'),
};
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 0.5 : ph < 4 ? 1 : 0; };
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, CAST[who], o), x: pos[0], y: pos[1] ?? 0, z: pos[2], ground: 0, ...extra });
const bob = (f, s, a = 0.006) => q(a * Math.sin(f * 0.11 + s), 3);
export const actorsAt = (f, T) => { const S = shotAt(f), out = [];
  const A = (who, seed, o, pos, ex) => out.push(R(T, who, { seed, blink: o.blink ?? blinkAt(f, seed), bob: bob(f, seed), ...o }, pos, ex));
  if (S.id === 'hate') A('dA', 3, { expr: f >= c(3, 3) - 3 ? 'shock' : 'nervous', R: 'up', L: 'hang', headTilt: -8 }, [AR + 3.3, 0, 3.6]);
  if (S.id === 'tried') { const sc = S.id === 'tried' && f >= c(5, 2) - 2;
    for (const [w, sd, x] of [['s1', 21, -3], ['s2', 23, 0], ['s3', 27, 3]]) A(w, sd, { expr: sc ? 'shock' : 'stubborn', R: S.id === 'tried' ? 'point' : 'hang', L: 'hang' }, [AR + x, 0, 7.1]); }
  if (S.id === 'escape') for (const [w, sd, x, z] of [['s1', 21, -1.2, -5.5], ['s2', 23, 1.1, -4.6]]) A(w, sd, { expr: 'shock', R: 'up', L: 'up' }, [60 + x, 0, z]);
  if (S.id === 'safe' && f < c(10, 2) - 3) { const shock = f >= c(10, 1) - 2; A('sci', 11, { expr: shock ? 'shock' : 'relief_open', R: shock ? 'cheek' : 'hang', L: 'hang', headTilt: shock ? -8 : 6 }, [-29.4, 0, 0.75]); }
  return out; };
export const fxAt = () => [];
