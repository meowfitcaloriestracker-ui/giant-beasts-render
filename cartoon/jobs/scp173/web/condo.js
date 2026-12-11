// condo.js — city / condo sets for "survival day-counter" stories (power cut, flood, heat wave …). Toon + ink friendly.
//   import { makeCondo, loadKanit } from './condo.js';  await loadKanit();
//   const C = makeCondo({ THREE, add, tbox, toon, texM, P });
//   const room = C.room(world, { x: 0, z: 0, num: '2704', lights: 1 });   // open to +z (camera side), 6 x 3 x 5 m
//   const hall = C.corridor(world, { x: 0, z: -8, doors: ['2701', '2702', ...] });
//   const lob  = C.lobby(world, { x: 30, z: 0, board: ['วันที่ 19 | ลุง ชั้น 12 | เคอร์ฟิว 20:00-04:00', ...] });
//   const tw   = C.tower(world, { x: 0, z: -60, floors: 30 });   const city = C.skyline(world, { z: -140, n: 40 });
//   const st   = C.stairs(world, { x: -20, z: 0, floor: 15 });
// Floors are 0.1 m boxes with their top at y = 0. A street/ground plane must sit BELOW 0 (e.g. y = -0.03), never at 0, or the floor z-fights (flickers).
// Every group gets userData.setLights(k): 1 = normal electric light, 0 = blackout (windows dark, lamps off). Call it each frame.
// Thai text on signs / boards needs Kanit inside the page: setup.sh copies fonts into web/fonts; await loadKanit() before building.
export async function loadKanit() {
  for (const [w, f] of [[800, 'ExtraBold'], [600, 'SemiBold'], [500, 'Medium']]) {
    try { const ff = new FontFace('Kanit', `url(fonts/Kanit-${f}.ttf)`, { weight: String(w) }); document.fonts.add(await ff.load()); } catch (e) { console.log('font', f, e.message); }
  }
}
export function makeCondo({ THREE, add, tbox, toon, texM, P }) {
  const cv = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
  const tex = (c, rx = 1, ry = 1) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t; };
  const R = (seed) => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const grp = (p, o = {}) => { const g = new THREE.Group(); g.position.set(o.x || 0, o.y || 0, o.z || 0); g.rotation.y = o.ry || 0; p.add(g); return g; };
  const FONT = (px, w = 800) => `${w} ${px}px Kanit, "Noto Sans Thai", Tahoma, sans-serif`;
  const mats = {}; const M = (k, c) => mats[k] || (mats[k] = toon({ color: c }));
  const wallT = (hex, seed) => tex(cv(256, 256, (g, w, h) => { g.fillStyle = hex; g.fillRect(0, 0, w, h); const r = R(seed); for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(0,0,0,${0.02 + r() * 0.03})`; g.fillRect(r() * w, r() * h, 2 + r() * 6, 2 + r() * 6); } g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, h - 10, w, 10); }), 2, 1);
  const floorT = (a, b) => tex(cv(256, 256, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect(0, i * 32, w, 32); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(0, i * 32 + 31, w, 1); for (let k = 0; k < 3; k++) g.fillRect(((i * 97 + k * 83) % w), i * 32, 1, 32); } }), 3, 3);
  const tileT = () => tex(cv(256, 256, (g, w, h) => { g.fillStyle = '#e8e4dc'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 2; for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, h); g.moveTo(0, i * 64); g.lineTo(w, i * 64); g.stroke(); } }), 8, 8);
  const sign = (txt, w = 256, h = 96, bg = '#f2c230', fg = '#1e1e28') => tex(cv(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.font = FONT(h * 0.62); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 2); }));
  const lampSet = []; const winSet = [];
  const lamp = (p, x, y, z, w = 1.2) => { const m = new THREE.MeshBasicMaterial({ color: '#fff6dc' }); const l = add(new THREE.BoxGeometry(w, 0.06, 0.25), m, x, y, z, p, { cast: false }); lampSet.push(l); l.userData.ndSkip = false; return l; };
  const setter = (g) => { g.userData.setLights = (k) => { for (const l of lampSet) l.material.color.setRGB(0.25 + 0.75 * k, 0.24 + 0.72 * k, 0.22 + 0.64 * k); for (const w of winSet) w.material.emissiveIntensity = w.userData.base * k; }; return g; };
  const door = (p, x, z, ry, num, col = '#8a5a3a') => { const d = new THREE.Group(); d.position.set(x, 0, z); d.rotation.y = ry; p.add(d);
    add(tbox(1.0, 2.1, 0.08, 1), M('door' + col, col), 0, 1.05, 0, d); add(new THREE.SphereGeometry(0.05, 8, 6), M('knob', '#d8c060'), 0.38, 1.0, 0.07, d);
    if (num) { const s = add(new THREE.PlaneGeometry(0.42, 0.16), new THREE.MeshBasicMaterial({ map: sign(num) }), 0, 2.32, 0.05, d, { cast: false }); s.userData.ndSkip = true; }
    return d; };
  // city view painted on a plane (used behind windows)
  const cityTex = (night) => tex(cv(1024, 512, (g, w, h) => { const r = R(night ? 9 : 4); g.fillStyle = night ? '#1b2448' : '#a9cdef'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 40; i++) { const bw = 30 + r() * 70, bh = 120 + r() * 330, x = r() * w; g.fillStyle = night ? '#141a33' : `hsl(${210 + r() * 20},18%,${62 + r() * 14}%)`; g.fillRect(x, h - bh, bw, bh);
      for (let yy = h - bh + 8; yy < h - 6; yy += 14) for (let xx = x + 5; xx < x + bw - 6; xx += 10) { if (r() < (night ? 0.08 : 0.5)) { g.fillStyle = night ? '#ffd98a' : 'rgba(40,60,90,.35)'; g.fillRect(xx, yy, 5, 7); } } } }));
  const CITY = { day: null, night: null };
  // ---------------- room ----------------
  const room = (p, o = {}) => { const g = setter(grp(p, o)); const W = o.w || 6, D = o.d || 5, H = 3;
    const wm = toon({ map: wallT(o.wall || '#efe6d6', 3) }), fm = toon({ map: floorT('#b07a4c', '#a26e44') });
    add(tbox(W, 0.1, D, 1), fm, 0, -0.05, 0, g, { cast: false });
    add(tbox(W, H, 0.15, 1), wm, 0, H / 2, -D / 2, g); add(tbox(0.15, H, D, 1), wm, -W / 2, H / 2, 0, g); add(tbox(0.15, H, D, 1), wm, W / 2, H / 2, 0, g);
    add(tbox(W, 0.1, D, 1), M('ceil', '#f6f2ea'), 0, H, 0, g, { cast: false });
    // window with city view
    const wv = add(new THREE.PlaneGeometry(2.2, 1.4), new THREE.MeshBasicMaterial({ map: CITY.day || (CITY.day = cityTex(false)) }), 0.6, 1.7, -D / 2 + 0.09, g, { cast: false }); wv.userData.ndSkip = false; g.userData.view = wv;
    for (const [x, y, w, h] of [[0.6, 2.42, 2.4, 0.1], [0.6, 0.98, 2.4, 0.1], [-0.55, 1.7, 0.1, 1.5], [1.75, 1.7, 0.1, 1.5], [0.6, 1.7, 0.06, 1.4]]) add(tbox(w, h, 0.12, 1), M('frame', '#e8e8ea'), x, y, -D / 2 + 0.1, g);
    // bed, table, kitchen
    add(tbox(1.6, 0.45, 2.1, 1), M('bedF', '#6a4a36'), -W / 2 + 1.0, 0.22, -D / 2 + 1.2, g); add(tbox(1.5, 0.2, 2.0, 1), M('sheet', '#e9eef6'), -W / 2 + 1.0, 0.55, -D / 2 + 1.2, g);
    add(tbox(1.4, 0.15, 0.5, 1), M('pillow', '#ffffff'), -W / 2 + 1.0, 0.72, -D / 2 + 0.4, g); add(tbox(1.5, 0.12, 1.0, 1), M('blanket', o.blanket || '#3a6fb0'), -W / 2 + 1.0, 0.68, -D / 2 + 1.7, g);
    add(tbox(1.2, 0.08, 0.7, 1), M('table', '#c89a64'), 0.7, 0.75, 0.6, g); for (const [x, z] of [[0.15, 0.3], [1.25, 0.3], [0.15, 0.9], [1.25, 0.9]]) add(tbox(0.06, 0.75, 0.06, 1), M('table', '#c89a64'), x, 0.37, z, g);
    add(tbox(0.6, 0.9, 2.2, 1), M('counter', '#d8d4cc'), W / 2 - 0.4, 0.45, -0.8, g); add(tbox(0.62, 0.05, 2.22, 1), M('top', '#5a5a62'), W / 2 - 0.4, 0.92, -0.8, g);
    add(tbox(0.4, 0.06, 0.5, 1), M('sink', '#9aa4b0'), W / 2 - 0.4, 0.95, -1.2, g); const tap = add(new THREE.TorusGeometry(0.12, 0.025, 6, 10, Math.PI), M('chrome', '#c8ccd2'), W / 2 - 0.55, 1.05, -1.2, g); tap.rotation.y = Math.PI / 2;
    add(tbox(0.7, 1.8, 0.65, 1), M('fridge', '#eef0f2'), W / 2 - 0.45, 0.9, 0.8, g); add(tbox(0.04, 0.5, 0.04, 1), M('chrome', '#c8ccd2'), W / 2 - 0.82, 1.2, 0.6, g);
    door(g, -W / 2 + 0.09, 1.2, Math.PI / 2, o.num || '', '#7a5236');
    lamp(g, 0, H - 0.05, 0, 1.6);
    return g; };
  // ---------------- corridor ----------------
  const corridor = (p, o = {}) => { const g = setter(grp(p, o)); const L = o.len || 24, W = 2.6, H = 2.8;
    const wm = toon({ map: wallT(o.wall || '#e6dccb', 7) });
    add(tbox(W, 0.1, L, 1), toon({ map: tileT() }), 0, -0.05, -L / 2, g, { cast: false });
    add(tbox(0.15, H, L, 1), wm, -W / 2, H / 2, -L / 2, g); add(tbox(0.15, H, L, 1), wm, W / 2, H / 2, -L / 2, g); add(tbox(W, 0.1, L, 1), M('ceil', '#f6f2ea'), 0, H, -L / 2, g, { cast: false });
    add(tbox(0.16, 0.12, L, 1), M('skirt', '#b44a3a'), -W / 2 + 0.01, 0.06, -L / 2, g); add(tbox(0.16, 0.12, L, 1), M('skirt', '#b44a3a'), W / 2 - 0.01, 0.06, -L / 2, g);
    const doors = o.doors || []; doors.forEach((n, i) => { const side = i % 2 ? 1 : -1, z = -2 - Math.floor(i / 2) * 4; door(g, side * (W / 2 - 0.09), z, -side * Math.PI / 2, n); });
    for (let z = -2; z > -L; z -= 4) lamp(g, 0, H - 0.05, z, 0.9);
    const end = add(new THREE.PlaneGeometry(W - 0.3, 1.6), new THREE.MeshBasicMaterial({ map: CITY.day || (CITY.day = cityTex(false)) }), 0, 1.6, -L + 0.09, g, { cast: false }); g.userData.view = end;
    add(tbox(W, H, 0.15, 1), wm, 0, H / 2, -L, g);
    return g; };
  // ---------------- stairs ----------------
  const stairs = (p, o = {}) => { const g = setter(grp(p, o)); const steps = 10, rise = 0.17, run = 0.28, w = 1.2;
    const cm = M('conc', '#c4c0b8'); const wm = toon({ map: wallT('#ddd6c8', 11) });
    for (let i = 0; i < steps; i++) add(tbox(w, rise, run, 1), cm, -w / 2 - 0.05, rise * (i + 0.5), -i * run, g);
    add(tbox(2.6, 0.15, 1.3, 1), cm, 0, rise * steps, -steps * run - 0.6, g);
    for (let i = 0; i < steps; i++) add(tbox(w, rise, run, 1), cm, w / 2 + 0.05, rise * steps + rise * (i + 0.5), -steps * run + i * run - 0.1, g);
    add(tbox(0.15, 6, 5, 1), wm, -1.4, 2.5, -1.5, g); add(tbox(2.9, 6, 0.15, 1), wm, 0, 2.5, -steps * run - 1.3, g);
    const rail = M('rail', '#2a2a30'); for (const s of [0, 1]) { const r = add(tbox(0.05, 0.05, steps * run + 0.4, 1), rail, 0, 1.0 + rise * steps * (s + 0.5), -steps * run / 2, g); r.rotation.x = s ? -Math.atan(rise / run) : Math.atan(rise / run); }
    const sg = add(new THREE.PlaneGeometry(0.9, 0.7), new THREE.MeshBasicMaterial({ map: sign(String(o.floor ?? 15), 256, 200, '#ddd6c8', '#c8342b'), transparent: false }), -1.32, 2.2, -0.5, g, { cast: false }); sg.rotation.y = Math.PI / 2; sg.userData.ndSkip = true;
    add(tbox(4, 0.1, 6, 1), cm, 0, -0.05, -1.5, g, { cast: false }); add(tbox(0.15, 6, 5, 1), wm, 1.45, 2.5, -2.2, g);
    lamp(g, 0, 4.0, -1.5, 0.6);
    return g; };
  // ---------------- lobby + notice board ----------------
  const boardTex = (lines, title) => tex(cv(1024, 640, (g, w, h) => { g.fillStyle = '#f7f7f2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#9a9aa4'; g.lineWidth = 16; g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = '#2a3c8c'; g.font = FONT(58); g.textBaseline = 'top'; g.fillText(title || '', 40, 34);
    (lines || []).forEach((l, i) => { const red = l.startsWith('!'); g.fillStyle = red ? '#d23a2a' : '#2a3c7c'; g.font = FONT(40, 600); g.fillText(red ? l.slice(1) : l, 40, 120 + i * 62); }); }));
  const lobby = (p, o = {}) => { const g = setter(grp(p, o)); const W = 12, D = 10, H = 3.6;
    add(tbox(W, 0.1, D, 1), toon({ map: tileT() }), 0, -0.05, 0, g, { cast: false });
    const wm = toon({ map: wallT('#e2dccf', 5) }); add(tbox(W, H, 0.2, 1), wm, 0, H / 2, -D / 2, g); add(tbox(0.2, H, D, 1), wm, -W / 2, H / 2, 0, g);
    // mailboxes
    const mb = toon({ map: tex(cv(256, 256, (gg, w, h) => { gg.fillStyle = '#9aa0a8'; gg.fillRect(0, 0, w, h); gg.strokeStyle = '#5a6068'; gg.lineWidth = 4; for (let i = 0; i <= 4; i++) { gg.beginPath(); gg.moveTo(i * 64, 0); gg.lineTo(i * 64, h); gg.moveTo(0, i * 64); gg.lineTo(w, i * 64); gg.stroke(); } gg.fillStyle = '#3a3e44'; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) gg.fillRect(x * 64 + 20, y * 64 + 28, 24, 5); }), 3, 2) });
    add(tbox(3.4, 1.8, 0.3, 1), mb, -W / 2 + 2.2, 1.4, -D / 2 + 0.25, g);
    // notice board
    const bt = boardTex(o.board || [], o.boardTitle || ''); const bm = new THREE.MeshBasicMaterial({ map: bt });
    const b = add(new THREE.PlaneGeometry(3.2, 2.0), bm, 1.2, 1.7, -D / 2 + 0.12, g, { cast: false }); b.userData.ndSkip = false;
    g.userData.setBoard = (lines, title) => { bm.map = boardTex(lines, title); bm.needsUpdate = true; };
    // lift doors + glass entrance
    add(tbox(1.6, 2.4, 0.1, 1), M('lift', '#b8bcc4'), 4.4, 1.2, -D / 2 + 0.14, g); add(tbox(0.04, 2.4, 0.12, 1), M('liftL', '#6a6e76'), 4.4, 1.2, -D / 2 + 0.2, g);
    const gl = new THREE.MeshStandardMaterial({ color: '#9fd0e8', transparent: true, opacity: 0.35 }); add(tbox(0.1, 3.0, 5, 1), gl, W / 2, 1.5, 0, g, { cast: false });
    add(tbox(1.6, 0.8, 0.7, 1), M('desk', '#8a6a4a'), -1.5, 0.4, 1.0, g);
    lamp(g, -2, H - 0.05, 0, 2); lamp(g, 2, H - 0.05, 0, 2);
    return g; };
  // ---------------- tower + skyline ----------------
  const winMat = (seed, litFrac) => { const c = cv(256, 512, (g, w, h) => { const r = R(seed); g.fillStyle = '#d8d2c6'; g.fillRect(0, 0, w, h);
      for (let y = 0; y < 16; y++) { g.fillStyle = '#c4bcac'; g.fillRect(0, y * 32 + 26, w, 6); for (let x = 0; x < 8; x++) { g.fillStyle = '#3a4a64'; g.fillRect(x * 32 + 5, y * 32 + 6, 22, 18); } } });
    const e = cv(256, 512, (g, w, h) => { const r = R(seed + 1); g.fillStyle = '#000'; g.fillRect(0, 0, w, h); for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) if (r() < litFrac) { g.fillStyle = r() < 0.5 ? '#ffd98a' : '#fff0c8'; g.fillRect(x * 32 + 5, y * 32 + 6, 22, 18); } });
    const m = toon({ map: tex(c), emissive: new THREE.Color('#ffffff'), emissiveMap: tex(e), emissiveIntensity: 1.6 }); m.userData = {}; return m; };
  const tower = (p, o = {}) => { const g = setter(grp(p, o)); const fl = o.floors || 30, fh = 3.1, W = o.w || 22, D = o.d || 14;
    const m = winMat(o.seed || 3, o.lit ?? 0.45); m.map.repeat.set(W / 12, fl / 16); m.emissiveMap.repeat.set(W / 12, fl / 16);
    const b = add(new THREE.BoxGeometry(W, fl * fh, D), m, 0, fl * fh / 2, 0, g);   // plain UVs: window grid repeats per floor
    const wm = { material: m, userData: { base: 0.9 } }; winSet.push(wm); wm.userData.base = 1.6;
    for (let i = 1; i < fl; i += 3) add(tbox(W + 0.4, 0.12, 0.6, 1), M('balc', '#cfc8ba'), 0, i * fh, D / 2 + 0.3, g);
    add(tbox(W * 0.3, 2.5, D * 0.3, 1), M('roofbox', '#b8b2a6'), 0, fl * fh + 1.25, 0, g);
    return g; };
  const skyline = (p, o = {}) => { const g = setter(grp(p, o)); const r = R(o.seed || 21); const n = o.n || 36;
    for (let i = 0; i < n; i++) { const w = 12 + r() * 20, h = 30 + r() * 120, d = 12 + r() * 16; const m = winMat(40 + i, 0.5); m.map.repeat.set(w / 12, h / 50); m.emissiveMap.repeat.set(w / 12, h / 50);
      add(new THREE.BoxGeometry(w, h, d), m, (r() - 0.5) * (o.spread || 500), h / 2, -r() * 120, g); winSet.push({ material: m, userData: { base: 1.6 } }); }
    return g; };
  return { room, corridor, stairs, lobby, tower, skyline, door, sign, boardTex, cityTex };
}
