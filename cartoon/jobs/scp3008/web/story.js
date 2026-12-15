// SCP-3008 "the endless furniture store" — EP12 (horror). Master = TH.
import { CH, LN, TOTAL as TT } from './tm.js';
export const FPS = 30, TOTAL = TT, DECK = 0;
const NL = LN.length;
const c = (l, k) => CH[l][Math.min(k, CH[l].length - 1)][0];
const ce = (l, k) => CH[l][Math.min(k, CH[l].length - 1)][1];
const ls = (l) => (l <= 0 ? 0 : l >= NL ? TOTAL : LN[l][0] - 3);
const IDS = ['hook', 'name', 'ext', 'aisles', 'lights', 'staff', 'wander', 'dark', 'hunt', 'fort', 'journal', 'end'];
const B = IDS.map((id, i) => (i === 0 ? 0 : ls(i)));
export const SHOTS = IDS.map((id, i) => ({ id, a: B[i], b: (i + 1 < IDS.length ? B[i + 1] : TOTAL) - 1, L: i }));
export const shotAt = (f) => SHOTS.find((s) => f >= s.a && f <= s.b) || SHOTS[SHOTS.length - 1];
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t, lerp3 = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
const q = (x, n = 2) => Math.round(x * 10 ** n) / 10 ** n;
const base = { sunDisc: '#000000', sat: 1.0, gain: '#ffffff', lift: '#000000', waterDeep: '#1f4f7a', waterShal: '#3f7fa8', glint: '#dfefff' };
export const LIGHTS = {
  store: { ...base, az: 90, el: 80, sky: '#eceee0', ground: '#5a5448', hemi: 0.88, sun: '#fff6e0', sunI: 0.65, fog: '#aaa496', fogNear: 18, fogFar: 85, skyTop: '#2a2a2c', skyHor: '#bdb7a6', vig: 0.62, shadowExt: 30, sat: 0.82, halo: 0.05 },
  dark: { ...base, az: 90, el: 80, sky: '#5a6a90', ground: '#0a0c12', hemi: 0.34, sun: '#8090c0', sunI: 0.12, fog: '#04050a', fogNear: 3, fogFar: 26, skyTop: '#020204', skyHor: '#04050a', vig: 0.82, shadowExt: 20, sat: 0.75, cardTint: '#5c6478' },
  fort: { ...base, az: 90, el: 80, sky: '#8a7060', ground: '#0a0706', hemi: 0.3, sun: '#ffb070', sunI: 0.1, fog: '#070504', fogNear: 4, fogFar: 30, skyTop: '#020101', skyHor: '#070504', vig: 0.8, shadowExt: 12, sat: 0.85, cardTint: '#e0b090' },
  ext: { ...base, az: 250, el: 9, sky: '#ffb08a', ground: '#24304a', hemi: 0.9, sun: '#ffc79a', sunI: 1.1, fog: '#c88a78', fogNear: 60, fogFar: 380, skyTop: '#232a58', skyHor: '#f09a6a', vig: 0.62, shadowExt: 60, sat: 1.0, sunDisc: '#fff0c8' },
};
const JS = () => [[LN[0][1] - 8, 14, 'hook'], [c(8, 1) - 1, 14, 'hunt'], [TOTAL - 16, 16, 'end']];
export const jsAt = (f) => { for (const j of JS()) if (f >= j[0] && f < j[0] + j[1]) return { k: f - j[0], n: j[1], kind: j[2] }; return null; };
const DARK_FROM = () => c(6, 2) + 6;
const lampAt = (f, S) => {
  if (S.id === 'lights') { const t0 = c(4, 2); if (f >= t0 && f < t0 + 22) return [1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 1, 1, 1, 0, 1, 1, 1, 1][f - t0]; return 1; }
  if (S.id === 'wander') { const t0 = c(6, 2); if (f < t0) return 1; if (f < t0 + 6) return [1, 0, 1, 0, 0, 1][f - t0] * 0.8; return 0; }
  if (S.id === 'dark' || S.id === 'hunt' || S.id === 'fort' || S.id === 'journal') return 0;
  if (S.id === 'end') { if (f >= LN[NL - 1][1]) return (f % 5 < 2) ? 0.6 : 0.05; return ((f * 7919) % 97) < 3 ? 0.4 : 1; }
  return 1; };
const LIGHT = (S, f) => { if (S.id === 'ext') return f < c(2, 1) ? 'ext' : 'store'; if (S.id === 'fort' || S.id === 'journal') return 'fort'; return lampAt(f, S) > 0.5 ? 'store' : 'dark'; };
export const lightFor = (S, f) => { const L = { ...LIGHTS[LIGHT(S, f)] }; const J = jsAt(f);
  if (J) { L.gain = '#ffc8b0'; L.sat = 0.7; L.vig = 0.88; L.hemi = Math.max(L.hemi, 0.6); L.cardTint = '#ffffff'; return L; }
  if (S.id === 'lights' || S.id === 'end') { const k = lampAt(f, S); if (k < 0.5) { L.hemi = 0.28; L.sunI = 0.1; } }
  return L; };
const X0 = 3000, XE = 3600, FX = X0 + 40, FZ = -70;
const sub = (a, b) => a.map((v, i) => v - b[i]), addv = (a, b) => a.map((v, i) => v + b[i]), mul = (a, k) => a.map((v) => v * k), norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
const face = (x, z, tx, tz) => Math.atan2(tx - x, tz - z);
// hunt: the camera retreats down the main aisle, the runner and the staff chase it
const huntZ = (f) => { const S = shotAt(f); return -78 + (f - S.a) * 0.16; };
// staff list per frame (index 8 is reserved for jump scares)
const wanderStaff = (f, n, area) => { const out = []; for (let i = 0; i < n; i++) { const a = area[i]; const t = f * 0.022 * (a[3] || 1);
  const x = a[0] + Math.sin(t + i) * a[2], z = a[1] + Math.cos(t * 0.7 + i * 2) * a[2] * 0.6; const dx = Math.cos(t + i) * a[2], dz = -Math.sin(t * 0.7 + i * 2) * a[2] * 0.42;
  out.push({ x, z, ry: Math.atan2(dx, dz), walk: f * 0.16 + i * 1.7, tilt: 0.12 * Math.sin(f * 0.03 + i) }); } return out; };
export const worldAt = (f) => {
  const S = shotAt(f), C = camAt(f); const k = f - S.a;
  const st = { door: false, lamp: lampAt(f, S), staff: [], red: false, ann: false, fort: false, flash: null };
  let ext = false, store = true;
  switch (S.id) {
    case 'hook': st.door = f < c(0, 2) - 3; break;
    case 'name': st.staff = wanderStaff(f, 4, [[X0 - 8, -40, 3], [X0 + 12, -55, 4], [X0 - 15, -75, 3], [X0 + 6, -90, 5]]); break;
    case 'ext': if (f < c(2, 1)) { ext = true; store = false; } else st.door = f < c(2, 2); break;
    case 'aisles': break;
    case 'lights': break;
    case 'staff': { const t3 = c(5, 3) - 6; const x = X0 + 6 - 3.4 * smooth(clamp((f - S.a) / Math.max(1, t3 - S.a)) * 0.6 + clamp((f - S.a) / Math.max(1, t3 - S.a)) * 0.4); st.staff = [{ x, z: -50, ry: f < t3 ? -Math.PI / 2 : face(x, -50, C.pos[0], C.pos[2]), walk: f < t3 ? f * 0.16 : null, tilt: f < t3 ? 0 : 0.25 * smooth((f - t3) / 20) }];
      st.staff.push(...wanderStaff(f, 2, [[X0 - 10, -66, 3], [X0 + 14, -72, 4]])); break; }
    case 'wander': { st.staff = wanderStaff(f, 5, [[X0 - 3.5, -88, 2.5, 0.8], [X0 + 4, -92, 2.2, 1.1], [X0 - 6, -98, 3], [X0 + 7, -101, 3, 0.9], [X0 - 1, -106, 2.4]]);
      if (f >= c(6, 2)) st.staff.forEach((s, i) => { s.walk = null; s.ry = face(s.x, s.z, C.pos[0], C.pos[2]) + 0.4 * Math.sin(i * 3); }); break; }
    case 'dark': { st.red = true; st.ann = f >= c(7, 2) - 4; st.staff = [[X0 - 2.5, -31], [X0 + 3, -33], [X0 - 5.5, -37], [X0 + 1, -40], [X0 + 6, -43]].map((p, i) => ({ x: p[0], z: p[1], ry: face(p[0], p[1], C.pos[0], C.pos[2]) + 0.3 * Math.sin(i * 2.1), walk: null, tilt: 0.3 * Math.sin(i * 1.3) + (f >= c(7, 2) ? 0.15 * Math.sin(f * 0.2 + i) : 0) }));
      st.flash = [...addv(C.pos, [0.3, -0.25, 0]), ...C.look, 34]; break; }
    case 'hunt': { const z = huntZ(f); st.staff = [[-1.4, -3.2], [1.6, -4.5], [-0.2, -7], [3, -9], [-3, -11], [0.8, -14]].map((p, i) => { const x = X0 + p[0], zz = z + p[1] - 2 - 0.4 * Math.sin(f * 0.1 + i);
        return { x, z: zz, ry: 0, walk: f * 0.42 + i * 1.3, run: 1, reach: 0.6, mouth: 0.25 }; }); st.flash = [...addv(C.pos, [0.2, -0.2, 0]), ...C.look, 30]; break; }
    case 'fort': st.fort = true; st.staff = [[FX - 12, FZ - 6], [FX + 11, FZ + 5], [FX + 4, FZ - 13]].map((p, i) => ({ x: p[0], z: p[1], ry: face(p[0], p[1], FX, FZ), walk: null, tilt: 0.25 * Math.sin(i) })); break;
    case 'journal': st.fort = 2; break;
    case 'end': st.door = f < LN[NL - 1][1] + 4; break;
  }
  const J = jsAt(f);
  if (J) { const fw = norm(sub(C.look, C.pos)), hz = norm([fw[0], 0, fw[2]]); const dist = lerp(2.6, 1.05, smooth(J.k / 5)); const p = addv(C.pos, mul(hz, dist));
    st.staff[8] = { x: p[0], y: C.pos[1] - 2.5, z: p[2], ry: face(p[0], p[2], C.pos[0], C.pos[2]) + 0.12, walk: null, reach: 1, mouth: smooth(J.k / 4), tilt: -0.2 }; if (st.flash) st.flash[6] = 8; }
  return { blob: { x: 400 }, croc: { x: 400 }, eat: -1, hearts: null, zzz: null, ha: null, spark: null, wave: -1, waveAt: [0, -50, 0], lamp: 1, bedLamp: 0, acid: 0,
    site: false, gg: false, swing: 0, drones: null, slash: null, blast: null, ash: null, ggI: 0, sea: false, levi: {}, head: null, ship: null, birds: null, wall: null,
    store: store ? st : null, ext };
};
const K = (f, pos, look, fov = 46, roll = 0) => ({ f, pos, look, fov, roll });
const P = (x, y, z) => [X0 + x, y, z];
const camKeys = () => ({
  hook: [K(0, P(1.3, 1.7, -4.5), P(0, 2.2, 4), 50), K(c(0, 1), P(1.1, 1.7, -4.2), P(0.2, 2.1, 4), 48), K(c(0, 1) + 10, P(1.1, 1.7, -4.2), P(-6, 1.6, -30), 52, -3), K(c(0, 2) - 4, P(1.0, 1.7, -4.0), P(-5, 1.5, -32), 52, -3),
    K(c(0, 2) + 3, P(1.0, 1.7, -4.0), P(0, 2.0, 6), 50, 2), K(ls(1) - 1, P(0.9, 1.7, -3.4), P(0, 1.9, 12), 46, 2)],
  name: [K(ls(1), P(9, 6.6, 12), P(-3, 1.0, -55), 56), K(ls(2) - 1, P(7, 6.2, -12), P(-3, 1.0, -80), 54)],
  ext: [K(ls(2), [XE + 9, 1.8, 42], [XE, 6, 0], 54), K(c(2, 1) - 1, [XE + 6, 1.7, 32], [XE, 5, 0], 52), K(c(2, 1), P(0.5, 1.55, -2.6), P(0, 1.4, 0.4), 44), K(ls(3) - 1, P(0.35, 1.55, -2.1), P(0, 1.45, 0.5), 40)],
  aisles: [K(ls(3), P(4.6, 1.35, -8), P(6.5, 1.0, -30), 50), K(ls(4) - 1, P(4.6, 1.35, -38), P(6.0, 1.0, -60), 50)],
  lights: [K(ls(4), P(1, 1.6, -26), P(1.5, 7.4, -40), 54), K(ls(5) - 1, P(1, 1.6, -30), P(2.5, 7.2, -46), 54)],
  staff: [K(ls(5), P(1.2, 1.6, -42), P(4, 2.0, -50), 50), K(c(5, 3) - 6, P(1.6, 1.8, -46), P(2.8, 2.2, -50), 46), K(c(5, 3) + 4, P(2.2, 2.4, -48.6), P(2.6, 2.45, -50), 40), K(ls(6) - 1, P(2.25, 2.42, -48.85), P(2.62, 2.45, -50), 38)],
  wander: [K(ls(6), P(-0.8, 1.5, -80), P(0.5, 1.4, -98), 52), K(c(6, 2), P(-0.4, 1.4, -84), P(0.5, 1.6, -100), 50), K(ls(7) - 1, P(-0.4, 1.4, -84.5), P(0.5, 1.6, -100), 48, 3)],
  dark: [K(ls(7), P(0.4, 1.5, -18), P(2.5, 5.9, -24), 52), K(c(7, 2) - 6, P(0.5, 1.5, -19), P(2.5, 6.1, -24), 46), K(c(7, 2), P(0.4, 1.5, -20), P(0.5, 1.9, -36), 52, -2), K(ls(8) - 1, P(0.4, 1.5, -21.5), P(0.5, 1.9, -37), 50, -2)],
  hunt: [K(ls(8), P(0, 0, 0), P(0, 0, 0), 56), K(ls(9) - 1, P(0, 0, 0), P(0, 0, 0), 56)],
  fort: [K(ls(9), [FX + 7, 6.5, FZ + 8], [FX, 0.6, FZ], 50), K(c(9, 2), [FX + 4.5, 3.2, FZ + 5.5], [FX, 0.9, FZ], 50), K(ls(10) - 1, [FX + 2.4, 1.9, FZ + 3.0], [FX, 1.0, FZ], 48)],
  journal: [K(ls(10), [FX - 0.05, 1.35, FZ + 0.55], [FX - 0.12, 0.6, FZ + 0.05], 44), K(ls(11) - 1, [FX - 0.1, 1.05, FZ + 0.32], [FX - 0.12, 0.6, FZ + 0.05], 40)],
  end: [K(ls(11), P(0.6, 1.7, -9), P(0, 2.4, 4), 48), K(LN[NL - 1][1], P(0.3, 1.7, -3.5), P(0, 2.4, 4), 46), K(TOTAL - 17, P(0.25, 1.7, -2.6), P(0, 2.2, 4), 44), K(TOTAL - 1, P(0.25, 1.7, -2.4), P(0, 2.2, 4), 44)],
});
let CAMS = null;
export const camAt = (f) => { CAMS = CAMS || camKeys(); const S = shotAt(f), Ks = CAMS[S.id]; let i = 0; while (i < Ks.length - 2 && f >= Ks[i + 1].f) i++;
  const a = Ks[i], b = Ks[i + 1]; const hard = b.f - a.f <= 1;
  const u = hard ? (f >= b.f ? 1 : 0) : smooth((f - a.f) / Math.max(1, b.f - a.f));
  const C = { pos: lerp3(a.pos, b.pos, u), look: lerp3(a.look, b.look, u), fov: lerp(a.fov, b.fov, u), roll: lerp(a.roll, b.roll, u) };
  if (S.id === 'hunt') { const z = huntZ(f); C.pos = P(0.6 + 0.15 * Math.sin(f * 0.5), 1.45 + 0.06 * Math.abs(Math.sin(f * 0.5)), z + 3.5); C.look = P(0, 1.6, z - 10); C.fov = 56; C.roll = 3 * Math.sin(f * 0.25); }
  C.pos[0] += 0.012 * Math.sin(f * 0.05); C.pos[1] += 0.01 * Math.sin(f * 0.07);
  const shake = (t0, n = 9, amp = 0.06) => { const k = f - t0; if (k >= 0 && k < n) { const s = amp * (1 - k / n) * (k % 2 ? 1 : -1); C.pos[0] += s; C.pos[1] += s * 0.6; C.roll += s * 40; } };
  if (S.id === 'wander' && f >= c(6, 2)) shake(c(6, 2) + 3, 10, 0.05);
  if (S.id === 'ext' && f >= c(2, 2) && f < c(2, 2) + 2) C.flash = 0.6;
  if (S.id === 'hook' && f >= c(0, 2) - 3 && f < c(0, 2) - 1) C.flash = 0.5;
  const J = jsAt(f); if (J) { shake(f - J.k, 12, 0.07); if (J.k < 2) C.flash = 0.75; }
  return C; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
export const dofAt = (f) => { const S = shotAt(f), C = camAt(f); const cinf = { hook: 6, name: 0, ext: 3, aisles: 4, lights: 3, staff: 8, wander: 7, dark: 6, hunt: 5, fort: 6, journal: 10, end: 6 }[S.id];
  if (S.id === 'ext' && f >= c(2, 1)) return { focus: 2.6, cinf: 9 }; if (S.id === 'wander') return { focus: 3.0, cinf };
  return { focus: dist(C.pos, C.look), cinf: jsAt(f) ? 2 : cinf }; };
const DC = (tunic, skin, hair, style, extra = {}) => ({ tunic, pants: tunic, skin, hair, style, shoes: '#2a2a2a', badge: tunic, ...extra });
const CAST = { me: DC('#4a6a9a', '#f0c8a0', '#2a1e18', 'short', { pants: '#2a2e3a' }),
  s1: DC('#8a4a3a', '#d8a880', '#1a1410', 'short', { pants: '#3a3430' }), s2: DC('#5a7a5a', '#f0c8a0', '#6a3a20', 'long', { pants: '#2a2a30' }), s3: DC('#c8b890', '#c89070', '#101010', 'short', { pants: '#4a4038' }),
  s4: DC('#3a3a48', '#f0d0b0', '#c8b070', 'long', { pants: '#2a2a30' }), s5: DC('#9a7a3a', '#a87050', '#1a1a1a', 'short', { pants: '#2e3440' }), s6: DC('#6a5a8a', '#f0c8a0', '#3a2a20', 'long', { pants: '#2a2a30' }) };
const blinkAt = (f, seed) => { const per = 38 + (seed * 17) % 31, ph = (f + seed * 13) % per; return ph < 2 ? 0.5 : ph < 4 ? 1 : 0; };
const R = (T, who, o, pos, extra = {}) => ({ key: who + JSON.stringify(o), draw: (p) => T.romanFront(p, CAST[who], o), x: pos[0], y: pos[1] ?? 0, z: pos[2], ground: pos[1] ?? 0, ...extra });
const bob = (f, s, a = 0.006) => q(a * Math.sin(f * 0.11 + s), 3);
export const actorsAt = (f, T) => { const S = shotAt(f), out = [];
  const A = (who, seed, o, pos, ex) => out.push(R(T, who, { seed, blink: o.blink ?? blinkAt(f, seed), bob: bob(f, seed), ...o }, pos, ex));
  if (S.id === 'hook') { const z = lerp(3.0, 0.6, smooth((f - 0) / Math.max(1, c(0, 1)))); A('me', 3, { expr: f >= c(0, 2) - 3 ? 'shock' : f >= c(0, 1) ? 'nervous' : 'neutral', R: f >= c(0, 2) - 3 ? 'temple' : 'hang', L: 'hang' }, P(-0.6, 0, z)); }
  if (S.id === 'ext' && f < c(2, 1)) { const z = lerp(16, 2.5, smooth((f - S.a) / Math.max(1, c(2, 1) - S.a))); A('me', 3, { expr: 'neutral', R: 'hang', L: 'hang', walk: q((f * 0.2) % 6.28, 1) }, [XE + 0.8, 0, z]); }
  if (S.id === 'ext' && f >= c(2, 1)) A('me', 3, { expr: f >= c(2, 2) ? 'shock' : 'nervous', R: f >= c(2, 2) ? 'temple' : 'hang', L: 'hang' }, P(0, 0, -0.2));
  if (S.id === 'aisles') A('me', 3, { expr: 'nervous', R: 'hang', L: 'hang' }, P(3.2, 0, -14 - (f - S.a) * 0.13));
  if (S.id === 'wander') A('me', 3, { expr: f >= c(6, 2) ? 'shock' : 'nervous', R: f >= c(6, 2) ? 'temple' : 'hang', L: 'hang', blink: 0 }, P(0.15, 0, -87.2));
  if (S.id === 'dark') A('me', 3, { expr: 'shock', R: 'hang', L: 'hang', weapon: 'flashlight', flash: true }, P(-0.6, 0, -21.5 - (f - S.a) * 0.01));
  if (S.id === 'hunt') { const z = huntZ(f); A('me', 3, { expr: 'shock', R: 'hang', L: 'hang', blink: 0, run: q((f * 0.5) % 6.28, 1) }, P(0.1 + 0.1 * Math.sin(f * 0.5), 0.05 * Math.abs(Math.sin(f * 0.5)), z - 0.8)); }
  if (S.id === 'fort') { [['s1', 1, 2.2, 0.6], ['s2', 2, 1.0, 1.9], ['s3', 4, -1.2, 1.6], ['s4', 5, -2.0, -0.2], ['s5', 6, -0.6, -1.9], ['s6', 7, 1.6, -1.6]].forEach(([w, sd, dx, dz], i) =>
      A(w, sd, { expr: i % 3 === 0 ? 'nervous' : i % 3 === 1 ? 'pained' : 'dazed', R: i === 1 ? 'temple' : 'hang', L: 'hang' }, [FX + dx, 0, FZ + dz], { s: 0.9 })); }
  if (S.id === 'end') A('me', 3, { expr: f >= LN[NL - 1][1] ? 'shock' : 'nervous', R: 'hang', L: 'hang' }, P(-0.7, 0, 0.6));
  return out; };
export const fxAt = () => [];
