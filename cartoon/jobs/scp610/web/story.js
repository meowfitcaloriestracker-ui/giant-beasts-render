// SCP-610 "the flesh that hates" — EP13 (horror). Master = TH.
import { CH, LN, TOTAL as TT } from './tm.js';
export const FPS = 30, TOTAL = TT, DECK = 0;
const NL = LN.length;
const c = (l, k) => CH[l][Math.min(k, CH[l].length - 1)][0];
const ls = (l) => (l <= 0 ? 0 : l >= NL ? TOTAL : LN[l][0] - 3);
const IDS = ['hook', 'name', 'lake', 'contact', 'scars', 'heart', 'mutate', 'root', 'sees', 'burn', 'orb', 'end'];
const B = IDS.map((id, i) => (i === 0 ? 0 : ls(i)));
export const SHOTS = IDS.map((id, i) => ({ id, a: B[i], b: (i + 1 < IDS.length ? B[i + 1] : TOTAL) - 1, L: i }));
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t, lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const base = { sunDisc: '#000000', sat: 1.0, gain: '#ffffff', lift: '#000000', waterDeep: '#1f4f7a', waterShal: '#3f7fa8', glint: '#dfefff' };
export const LIGHTS = {
  vil: { ...base, az: 210, el: 14, sky: '#9aa6bc', ground: '#3a3a44', hemi: 0.85, sun: '#d0d8e8', sunI: 0.7, fog: '#5e6878', fogNear: 20, fogFar: 140, skyTop: '#141a28', skyHor: '#5e6878', vig: 0.66, shadowExt: 40, sat: 0.8 },
  night: { ...base, az: 210, el: 20, sky: '#7a88b0', ground: '#1a1418', hemi: 0.62, sun: '#a0b0d8', sunI: 0.45, fog: '#0c1018', fogNear: 8, fogFar: 60, skyTop: '#04060a', skyHor: '#0c1018', vig: 0.8, shadowExt: 30, sat: 0.78, cardTint: '#7a84a0' },
  fire: { ...base, az: 210, el: 20, sky: '#7a6a80', ground: '#1a0c08', hemi: 0.5, sun: '#ffb070', sunI: 0.35, fog: '#1a1010', fogNear: 10, fogFar: 80, skyTop: '#050304', skyHor: '#2a1612', vig: 0.76, shadowExt: 30, sat: 0.9, cardTint: '#e8b090' },
  arm: { ...base, az: 120, el: 40, sky: '#ffd8b0', ground: '#3a2a20', hemi: 0.8, sun: '#ffd0a0', sunI: 0.9, fog: '#2a2018', fogNear: 6, fogFar: 30, skyTop: '#1a1210', skyHor: '#2a2018', vig: 0.72, shadowExt: 6, sat: 0.9 },
  lake: { ...base, az: 250, el: 6, sky: '#ffb08a', ground: '#24304a', hemi: 0.9, sun: '#ffc79a', sunI: 1.0, fog: '#a08088', fogNear: 80, fogFar: 600, skyTop: '#1e2850', skyHor: '#e08a6a', vig: 0.62, shadowExt: 60, sat: 0.95, sunDisc: '#fff0c8' },
};
const JS = () => [[LN[0][1] - 8, 14, 'hook'], [c(8, 1) - 1, 14, 'sees'], [TOTAL - 16, 16, 'end']];
export const jsAt = (f) => { for (const j of JS()) if (f >= j[0] && f < j[0] + j[1]) return { k: f - j[0], n: j[1], kind: j[2] }; return null; };
const LIGHT = (S) => ({ hook: 'arm', scars: 'arm', end: 'arm', lake: 'lake', name: 'vil', contact: 'vil', heart: 'vil', mutate: 'vil', root: 'vil', sees: 'night', burn: 'fire', orb: 'night' }[S.id]);
export const lightFor = (S, f) => { const L = { ...LIGHTS[LIGHT(S, f)] }; const J = jsAt(f);
  if (J) { L.gain = '#ffc8b0'; L.sat = 0.7; L.vig = 0.88; L.hemi = Math.max(L.hemi, 0.6); L.cardTint = '#ffffff'; }
  return L; };
const VX = 4000, LX = 4600;
const P = (x, y, z) => [VX + x, y, z];
const AX = -30, AZ = 62;   // arm prop
const sub = (a, b) => a.map((v, i) => v - b[i]), addv = (a, b) => a.map((v, i) => v + b[i]), mul = (a, k) => a.map((v) => v * k), norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
const rooted = (x, z, i, extra = {}) => ({ x: VX + x, z, ry: i * 1.3, walk: null, mound: 1, br: 0.8, xa: i % 2, sw: (i % 3) / 2, tilt: 0.4 * Math.sin(i), ...extra });
export const worldAt = (f) => {
  const S = shotAt(f), C = camAt(f); const k = f - S.a;
  const V = { grow: 1, inf: [], orb: 0, fence: false, fire: null, jets: null, spores: null };
  let lakeOn = false, vOn = true;
  const u = (a, b) => smooth((f - a) / Math.max(1, b - a));
  switch (S.id) {
    case 'hook': V.arm = f < c(0, 2) ? lerp(0.05, 0.45, u(0, c(0, 2))) : lerp(0.6, 1.5, u(c(0, 2), LN[0][1])); V.scratch = f < c(0, 1) + 10; break;
    case 'name': V.orb = 1; V.inf = [rooted(-9, -2, 0), rooted(10, 3, 1), rooted(-4, 9, 2), rooted(6, -12, 3), rooted(-14, -14, 4)]; break;
    case 'lake': lakeOn = true; vOn = false; break;
    case 'contact': { V.grow = 0.25; const t = u(S.a, c(3, 1)); V.inf = [{ x: VX - 1.6 + 1.2 * t, z: 16.5, ry: 1.2, walk: t < 1 ? f * 0.14 : null, reach: f >= c(3, 0) + 10 ? 0.9 : 0.2, tilt: 0.2, mouth: 0.1, br: 0.2 }];
      if (f >= c(3, 1)) V.spores = [VX - 0.2, 0.6, 16.5]; break; }
    case 'scars': V.arm = lerp(0.5, 1.0, u(S.a, c(4, 1))) + (f >= c(4, 2) ? 0.7 * u(c(4, 2), ls(5)) : 0); break;
    case 'heart': { V.grow = 0.45; const t0 = c(5, 1); const lie = f < c(5, 2) - 10 ? 1 : 1 - u(c(5, 2) - 10, c(5, 2) + 4);
      V.inf = [{ x: VX + 4, y: lie * 0.18, z: 18, ry: -0.8, walk: null, lie, twitch: f >= t0 ? 1 : 0, tilt: 0.5, mouth: f >= c(5, 2) ? 0.35 : 0, sw: f >= c(5, 2) ? 0.5 * u(c(5, 2), ls(6)) : 0 }]; break; }
    case 'mutate': { V.grow = 0.6; const g = (i) => u(c(6, i), c(6, i) + 14);
      V.inf = [{ x: VX - 3, z: 14, ry: 0.25, walk: null, xa: g(0), tilt: 0.2, mouth: 0.2 * g(0) }, { x: VX, z: 12.6, ry: 0, walk: null, sw: g(1), tilt: 0.45, mouth: 0.15 }, { x: VX + 3, z: 14, ry: -0.25, walk: null, br: g(2), tilt: -0.3, mouth: 0.45 * g(2) }]; break; }
    case 'root': { V.grow = lerp(0.45, 1, u(S.a, ls(8))); const m = u(S.a + 6, c(7, 1)); V.inf = [rooted(-14, 5, 1, { mound: m, br: m * 0.8, sw: 0.4 }), rooted(-19, 0, 2, { mound: 1 }), rooted(-11, -2, 3, { mound: 1 })]; break; }
    case 'sees': { V.grow = 1; const t1 = c(8, 1); const run = f >= t1 ? u(t1, ls(9)) : 0; const z = lerp(6, 12, run);
      V.inf = [{ x: VX + 0.5, z, ry: f >= c(8, 0) + 6 ? face(VX + 0.5, z, C.pos[0], C.pos[2]) : 2.6, walk: f >= t1 ? f * 0.45 : null, run: f >= t1 ? 1 : 0, reach: f >= t1 ? 0.7 : 0, xa: 1, br: 0.6, mouth: f >= c(8, 0) + 6 ? 0.5 : 0, look: f < c(8, 0) + 6 ? 0 : 0.2, tilt: f < c(8, 0) + 6 ? 0.3 : 0 },
        rooted(-8, -4, 2), rooted(8, -6, 3)]; break; }
    case 'burn': { V.grow = 0.7; V.fence = true; const t2 = c(9, 2); const down = f >= c(9, 1) + 6;
      V.inf = [[-3, 26], [1.5, 24.5], [5, 27]].map((p, i) => { const lie = down ? u(c(9, 1) + 6 + i * 5, c(9, 1) + 20 + i * 5) : 0; return { x: VX + p[0], y: lie * 0.18, z: p[1] + (down ? 0 : (f - S.a) * 0.03), ry: 0, walk: down ? null : f * 0.14 + i, lie, twitch: down ? 1 : 0, reach: down ? 0 : 0.6, xa: i === 1 ? 1 : 0, br: i === 2 ? 0.7 : 0, mouth: 0.3 }; });
      if (f >= t2) { V.fire = V.inf.map((p) => [p.x, 0, p.z, lerp(0.4, 1.3, u(t2, t2 + 20))]); V.jets = [[VX - 6.5, 1.25, 35.5, VX - 3, 0.6, 26], [VX + 7.5, 1.25, 35.5, VX + 5, 0.6, 27]]; } break; }
    case 'orb': V.orb = 1; V.inf = [rooted(-5, 4, 0), rooted(5, 3, 1), rooted(-3, -6, 2), rooted(6, -5, 3)]; break;
    case 'end': V.arm = f < LN[NL - 1][1] ? lerp(0.15, 0.4, u(S.a, LN[NL - 1][1])) : 1.6; V.scratch = f < c(11, 1) + 6; break;
  }
  const J = jsAt(f);
  if (J) { const fw = norm(sub(C.look, C.pos)), hz = norm([fw[0], 0, fw[2]]); const dist = lerp(2.8, 1.3, smooth(J.k / 5)); const p = addv(C.pos, mul(hz, dist));
    V.inf[8] = { x: p[0], y: C.pos[1] - 2.0, z: p[2], ry: face(p[0], p[2], C.pos[0], C.pos[2]) + 0.1, walk: null, reach: 1, mouth: smooth(J.k / 4), tilt: -0.25, xa: 1, sw: 0.6, br: 0.5, s: 1.1 }; }
  return { blob: { x: 400 }, croc: { x: 400 }, eat: -1, hearts: null, zzz: null, ha: null, spark: null, wave: -1, waveAt: [0, -50, 0], lamp: 1, bedLamp: 0, acid: 0,
    site: false, gg: false, swing: 0, drones: null, slash: null, blast: null, ash: null, ggI: 0, sea: false, levi: {}, head: null, ship: null, birds: null, wall: null,
    store: null, ext: false, v610: vOn ? V : null, lake: lakeOn };
};
const K = (f, pos, look, fov = 46, roll = 0) => ({ f, pos, look, fov, roll });
const A = (x, y, z) => P(AX + x, y, AZ + z);
const camKeys = () => ({
  hook: [K(0, A(-0.4, 2.6, 3.2), A(-0.8, 1.2, 0), 40), K(c(0, 2) - 1, A(-0.6, 2.3, 2.5), A(-0.8, 1.22, 0), 36), K(c(0, 2), A(-0.6, 2.1, 2.0), A(-0.7, 1.22, 0), 34), K(ls(1) - 1, A(-0.6, 2.0, 1.8), A(-0.7, 1.22, 0), 32)],
  name: [K(ls(1), P(22, 18, 30), P(0, 4, 0), 50), K(ls(2) - 1, P(-8, 14, 26), P(0, 6, 0), 50)],
  lake: [K(ls(2), [LX + 4, 10, 80], [LX, 6, -200], 50), K(ls(3) - 1, [LX + 2, 7, 62], [LX - 2, 2, 10], 46)],
  contact: [K(ls(3), P(3.5, 1.6, 22), P(-0.5, 1.2, 16.5), 46), K(c(3, 1), P(2.6, 1.5, 20), P(-0.4, 1.3, 16.5), 42), K(ls(4) - 1, P(1.6, 1.4, 18.8), P(-0.2, 1.0, 16.5), 38)],
  scars: [K(ls(4), A(0.2, 2.5, 2.8), A(-0.6, 1.2, 0), 38), K(ls(5) - 1, A(-0.8, 2.1, 1.8), A(-0.8, 1.22, 0), 32)],
  heart: [K(ls(5), P(6.8, 1.6, 19.8), P(4, 0.2, 17.1), 46), K(c(5, 2) - 11, P(6.4, 1.2, 19.4), P(4, 0.3, 17.2), 44), K(ls(6) - 1, P(6, 1.3, 20.6), P(4, 1.2, 18), 44)],
  mutate: [K(ls(6), P(-3.6, 1.6, 17.2), P(-3, 1.3, 14), 44), K(c(6, 1) - 7, P(-3.4, 1.55, 16.6), P(-3, 1.35, 14), 42), K(c(6, 1) + 1, P(-0.2, 1.7, 15.4), P(0, 1.5, 12.6), 42), K(c(6, 2) - 7, P(-0.15, 1.75, 15.0), P(0, 1.6, 12.6), 40), K(c(6, 2) + 1, P(2.6, 1.6, 17.4), P(3, 1.3, 14), 44), K(ls(7) - 1, P(2.5, 1.5, 16.8), P(3, 1.4, 14), 42)],
  root: [K(ls(7), P(-8, 1.0, 12), P(-14, 1.0, 4), 50), K(ls(8) - 1, P(-6, 3.5, 14), P(-15, 0.5, 2), 54)],
  sees: [K(ls(8), P(3.5, 1.7, 21), P(0.5, 1.4, 6), 42), K(c(8, 1), P(3.2, 1.7, 20.5), P(0.5, 1.4, 8), 44, -2), K(ls(9) - 1, P(3.0, 1.7, 20.0), P(0.5, 1.4, 12), 48, -3)],
  burn: [K(ls(9), P(12, 2.8, 42), P(0.5, 1.0, 27), 44), K(c(9, 2), P(11, 2.6, 41), P(1, 1.0, 26.5), 44), K(ls(10) - 1, P(10, 3.0, 40), P(1, 1.2, 26.5), 46)],
  orb: [K(ls(10), P(4, 1.2, 15), P(0, 6, 0), 54), K(ls(11) - 1, P(2.5, 1.0, 10), P(0, 8, 0), 56)],
  end: [K(ls(11), A(-0.3, 2.6, 3.2), A(-0.7, 1.2, 0), 40), K(LN[NL - 1][1], A(-0.6, 2.2, 2.0), A(-0.7, 1.22, 0), 34), K(TOTAL - 17, A(-0.6, 2.1, 1.8), A(-0.65, 1.22, 0), 32), K(TOTAL - 1, A(-0.6, 2.1, 1.75), A(-0.65, 1.22, 0), 32)],
});
let CAMS = null;
export const camAt = (f) => { CAMS = CAMS || camKeys(); const S = shotAt(f), Ks = CAMS[S.id]; let i = 0; while (i < Ks.length - 2 && f >= Ks[i + 1].f) i++;
  const a = Ks[i], b = Ks[i + 1]; const hard = b.f - a.f <= 1;
  const u = hard ? (f >= b.f ? 1 : 0) : smooth((f - a.f) / Math.max(1, b.f - a.f));
  const C = { pos: lerp3(a.pos, b.pos, u), look: lerp3(a.look, b.look, u), fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll, b.roll, u) };
  if (S.id === 'name') { const t = (f - S.a) * 0.004; C.pos = P(26 * Math.cos(0.9 + t), 16, 26 * Math.sin(0.9 + t)); C.look = P(0, 4, -2); }
  C.pos[0] += 0.012 * Math.sin(f * 0.05); C.pos[1] += 0.01 * Math.sin(f * 0.07);
  const shake = (t0, n = 9, amp = 0.06) => { const k = f - t0; if (k >= 0 && k < n) { const s = amp * (1 - k / n) * (k % 2 ? 1 : -1); C.pos[0] += s; C.pos[1] += s * 0.6; C.roll += s * 40; } };
  if (S.id === 'hook' && f >= c(0, 2) && f < c(0, 2) + 2) C.flash = 0.45;
  if (S.id === 'heart' && f >= c(5, 1)) { const k = (f - c(5, 1)) % 16; if (k < 3) shake(f - k, 3, 0.02); }
  if (S.id === 'sees' && f >= c(8, 1)) { C.pos[1] += 0.04 * Math.sin(f * 0.6); C.roll += 2 * Math.sin(f * 0.3); }
  if (S.id === 'burn' && f >= c(9, 2)) shake(c(9, 2), 10, 0.05);
  if (S.id === 'burn' && f >= c(9, 1) && f < c(9, 1) + 8 && (f % 3 === 0)) C.flash = 0.25;
  const J = jsAt(f); if (J) { if (S.id === 'hook' || S.id === 'end') { C.look = [C.pos[0] - 0.1, C.pos[1] - 0.15, C.pos[2] - 3]; C.fov = 46; } shake(f - J.k, 12, 0.07); if (J.k < 2) C.flash = 0.75; }
  return C; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const S = shotAt(f), C = camAt(f); const cinf = { hook: 10, name: 0, lake: 2, contact: 6, scars: 10, heart: 6, mutate: 6, root: 4, sees: 6, burn: 5, orb: 3, end: 10 }[S.id];
  return { focus: dist(C.pos, C.look), cinf: jsAt(f) ? 2 : cinf }; };
const DC = (tunic, skin, hair, style, extra = {}) => ({ tunic, pants: tunic, skin, hair, style, shoes: '#2a2a2a', badge: tunic, ...extra });
const CAST = { me: DC('#4a6a9a', '#f0c8a0', '#2a1e18', 'short', { pants: '#2a2e3a' }),
  t1: DC('#3e4a34', '#e0b890', '#1a1410', 'short', { pants: '#2e3428', shoes: '#16161a' }), t2: DC('#3e4a34', '#c89070', '#101010', 'short', { pants: '#2e3428', shoes: '#16161a' }), t3: DC('#3e4a34', '#f0d0b0', '#3a2a20', 'short', { pants: '#2e3428', shoes: '#16161a' }) };
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 0.5 : ph < 4 ? 1 : 0; };
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, CAST[who], o), x: pos[0], y: pos[1] ?? 0, z: pos[2], ground: pos[1] ?? 0, ...extra });
const bob = (f, s, a = 0.006) => q(a * Math.sin(f * 0.11 + s), 3);
export const actorsAt = (f, T) => { const S = shotAt(f), out = [];
  const Ac = (who, seed, o, pos, ex) => out.push(R(T, who, { seed, blink: o.blink ?? blinkAt(f, seed), bob: bob(f, seed), ...o }, pos, ex));
  if (S.id === 'contact') Ac('me', 3, { expr: f >= c(3, 0) + 10 ? 'shock' : 'nervous', R: f >= c(3, 2) ? 'temple' : 'hang', L: 'hang', blink: f >= c(3, 0) + 10 ? 0 : undefined }, P(0.3, 0, 16.4));
  if (S.id === 'burn') [['t1', 4, -6.5], ['t2', 5, 7.5]].forEach(([w, sd, x]) => Ac(w, sd, { expr: 'stern', R: 'hang', L: 'hang', weapon: 'rifle' }, P(x, 0, 36.4)));
  return out; };
export const fxAt = () => [];
