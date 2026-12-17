// sets.js — ready-made worlds + a dinosaur builder for cartoon-short-kit (toon materials, ink-friendly primitives).
// usage in main.js (world section):
//   import { makeSets } from './sets.js';
//   const S = makeSets({ THREE, add, tbox, toon, texM, P });
//   const castle = S.castle(world, { x: 0, z: -20 });            // every builder returns a THREE.Group
//   const rex = S.dino('trex', world, { x: 3, z: 2, color: '#6f8f4a' });  // then each frame: S.dinoPose(rex, f, { walk: 1, roar: 0.8, look: 0.2 })
// Sets: castle, ship, village, palace, desert, lab, jungle, cave, campfire.  Dinos: trex, raptor, sauropod, stego, trike, iguanodon, ptero.
// All sizes in metres; characters (cards) are 2.25 m tall. Sets face +z (the camera side) unless rotated.
export function makeSets({ THREE, add, tbox, toon, texM, P }) {
  const mats = {};
  const M = (key, color) => mats[key] || (mats[key] = toon({ color }));
  const TX = (key, fn) => mats[key] || (mats[key] = fn());
  const cv = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
  const grp = (parent, o = {}) => { const g = new THREE.Group(); g.position.set(o.x || 0, o.y || 0, o.z || 0); g.rotation.y = o.ry || 0; if (o.s) g.scale.setScalar(o.s); parent.add(g); return g; };
  const R = (seed) => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
  const stone = () => TX('stone', () => texM(P.stone(4), 1, 1));
  const plaster = () => TX('plaster', () => texM(P.plaster(8), 1, 1));
  const planks = () => TX('planks', () => texM(P.planks(1), 1, 4));
  const roofT = () => TX('roof', () => texM(P.roof(9), 2, 2));
  const scales = (hex) => TX('scales' + hex, () => {
    const c = cv(256, 256, (g, w, h) => { g.fillStyle = hex; g.fillRect(0, 0, w, h); const r = R(5);
      for (let y = 0; y < h + 20; y += 20) for (let x = (y / 20) % 2 ? 10 : 0; x < w + 20; x += 20) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.10)'; g.beginPath(); g.arc(x, y, 9, 0, 6.3); g.fill(); g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 2; g.stroke(); } });
    return texM(c, 3, 2);
  });
  const prism = (w, h, d) => { const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(0, h); s.lineTo(-w / 2, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); g.translate(0, 0, -d / 2); return g; };
  const tree = (p, x, z, s = 1, leaf = '#5c8a3c') => { const g = grp(p, { x, z, s }); add(new THREE.CylinderGeometry(0.2, 0.28, 2.4, 7), M('trunk', '#6a4a32'), 0, 1.2, 0, g);
    const r = R(x * 13 + z * 7); for (let k = 0; k < 4; k++) add(new THREE.SphereGeometry(1.1 + r() * 0.5, 12, 10), M('leaf' + leaf, leaf), (r() - .5) * 1.5, 3 + r() * 1.1, (r() - .5) * 1.5, g); return g; };
  const palm = (p, x, z, s = 1) => { const g = grp(p, { x, z, s }); const r = R(x * 31 + z);
    for (let k = 0; k < 6; k++) { const seg = add(new THREE.CylinderGeometry(0.17, 0.2, 0.8, 8), M('palmT', '#8a6a42'), Math.sin(k * 0.25) * 0.3 * k * 0.3, 0.4 + k * 0.75, 0, g); seg.rotation.z = -0.06 * k; }
    for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; const l = add(new THREE.ConeGeometry(0.35, 2.6, 4), M('palmL', '#4f8a38'), Math.cos(a) * 1.0 + 0.6, 4.8, Math.sin(a) * 1.0, g); l.rotation.set(Math.sin(a) * 1.25, 0, -Math.cos(a) * 1.25); l.scale.z = 0.25; }
    return g; };

  // ---------------- sets ----------------
  const castle = (p, o = {}) => {
    const g = grp(p, o), W = o.w || 18, D = o.d || 14, H = 6;
    for (const [x, z, w, d] of [[0, D / 2, W, 1.2], [0, -D / 2, W, 1.2], [W / 2, 0, 1.2, D], [-W / 2, 0, 1.2, D]]) {
      add(tbox(w, H, d, 2), stone(), x, H / 2, z, g);
      const n = Math.floor(Math.max(w, d) / 1.4); for (let i = 0; i < n; i += 2) { const t = (i + 0.5) / n - 0.5; add(tbox(0.7, 0.8, 0.7, 1), stone(), x + (w > d ? t * w : 0), H + 0.4, z + (w > d ? 0 : t * d), g); }
    }
    for (const [x, z] of [[W / 2, D / 2], [-W / 2, D / 2], [W / 2, -D / 2], [-W / 2, -D / 2]]) {
      add(new THREE.CylinderGeometry(1.8, 2.0, H + 3, 16), stone(), x, (H + 3) / 2, z, g);
      add(new THREE.ConeGeometry(2.3, 3.4, 16), M('castleRoof', '#3b5aa8'), x, H + 3 + 1.7, z, g);
      const pole = add(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 5), M('iron', '#5c5a57'), x, H + 3 + 4.0, z, g);
      const fl = add(new THREE.PlaneGeometry(1.0, 0.6), M('flagRed', '#d23a3a'), x + 0.5, H + 3 + 4.4, z, g); fl.material.side = THREE.DoubleSide; fl.userData.flag = true;
    }
    add(tbox(3.2, 4.2, 0.4, 1), M('door', '#4a3020'), 0, 2.1, D / 2 + 0.45, g);
    const arch = add(new THREE.CylinderGeometry(1.6, 1.6, 0.42, 20, 1, false, 0, Math.PI), M('door', '#4a3020'), 0, 4.2, D / 2 + 0.45, g); arch.rotation.set(Math.PI / 2, 0, Math.PI / 2); arch.rotation.z = -Math.PI / 2;
    add(tbox(6, 7, 6, 2), stone(), 0, 3.5, -1, g); add(new THREE.ConeGeometry(4.4, 4, 4), M('castleRoof', '#3b5aa8'), 0, 9, -1, g).rotation.y = Math.PI / 4;
    return g;
  };
  const ship = (p, o = {}) => {
    const g = grp(p, o); const hullM = M('hull', '#7a4a2a');
    const hull = add(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), hullM, 0, 1.2, 0, g); hull.scale.set(7, 2.2, 2.2);
    const deck = add(new THREE.CylinderGeometry(1, 1, 0.15, 24), planks(), 0, 1.2, 0, g); deck.scale.set(7, 1, 2.2);
    add(tbox(3, 1.4, 4.0, 1), hullM, -5.2, 1.9, 0, g); add(tbox(2.4, 0.8, 3.2, 1), hullM, -5.2, 3.0, 0, g);
    for (const [x, h] of [[1.5, 9], [-2, 7.5]]) {
      add(new THREE.CylinderGeometry(0.14, 0.18, h, 8), M('mast', '#8a6040'), x, 1.2 + h / 2, 0, g);
      const sail = add(new THREE.PlaneGeometry(4.2, h * 0.55, 8, 4), M('sail', '#f2ead6'), x + 0.25, 1.2 + h * 0.58, 0, g); sail.rotation.y = Math.PI / 2; sail.material.side = THREE.DoubleSide;
      const pa = sail.geometry.attributes.position; for (let i = 0; i < pa.count; i++) pa.setZ(i, 0.5 * Math.cos(pa.getX(i) / 4.2 * Math.PI)); pa.needsUpdate = true; sail.geometry.computeVertexNormals();
      add(new THREE.CylinderGeometry(0.06, 0.06, 4.6, 6), M('mast', '#8a6040'), x, 1.2 + h * 0.86, 0, g).rotation.x = Math.PI / 2;
    }
    for (const z of [-2.2, 2.2]) for (const x of [-2, 0, 2]) { const c = add(new THREE.CylinderGeometry(0.14, 0.18, 0.9, 10), M('iron', '#3c3a38'), x, 1.6, z * 1.02, g); c.rotation.x = Math.PI / 2; }
    const bow = add(new THREE.ConeGeometry(0.12, 4, 6), M('mast', '#8a6040'), 8.4, 2.2, 0, g); bow.rotation.z = -1.2;
    return g;
  };
  const house = (p, x, z, o = {}) => {
    const g = grp(p, { x, z, ry: o.ry || 0 }); const w = o.w || 4, d = o.d || 3.6, h = o.h || 3;
    add(tbox(w, h, d, 2), plaster(), 0, h / 2, 0, g); const rf = add(prism(w + 0.6, 1.8, d + 0.6), roofT(), 0, h, 0, g); rf.rotation.y = Math.PI / 2; rf.scale.set((d + 0.6) / (w + 0.6), 1, (w + 0.6) / (d + 0.6));
    add(tbox(0.9, 1.8, 0.1, 1), M('door', '#5a3a24'), 0, 0.9, d / 2 + 0.05, g);
    for (const s of [-1, 1]) add(tbox(0.7, 0.7, 0.1, 1), M('win', '#2b2430'), s * w * 0.3, h * 0.62, d / 2 + 0.05, g);
    return g;
  };
  const village = (p, o = {}) => {
    const g = grp(p, o); const r = R(o.seed || 3);
    for (let i = 0; i < (o.n || 7); i++) { const a = -1.2 + i * 0.42, rad = 11 + r() * 3; house(g, Math.sin(a) * rad, -Math.cos(a) * rad * 0.6 - 2, { ry: -a * 0.6, w: 3.4 + r() * 1.4, h: 2.6 + r() * 0.8 }); }
    add(new THREE.CylinderGeometry(0.9, 1.0, 0.9, 16), stone(), 0, 0.45, 0, g); add(new THREE.CylinderGeometry(0.7, 0.7, 0.2, 16), M('water', '#4a8ab8'), 0, 0.8, 0, g, { cast: false });
    for (const s of [-1, 1]) add(new THREE.CylinderGeometry(0.06, 0.06, 1.6, 6), M('wood', '#7a5434'), s * 0.8, 1.5, 0, g); add(prism(2.0, 0.6, 1.4), roofT(), 0, 2.2, 0, g);
    for (let i = 0; i < 10; i++) { const x = -9 + i * 2; add(tbox(0.12, 0.9, 0.12, 1), M('wood', '#7a5434'), x, 0.45, 6, g); add(tbox(2, 0.1, 0.06, 1), M('wood', '#7a5434'), x + 1, 0.65, 6, g); }
    tree(g, -14, -4); tree(g, 15, -6, 1.2); tree(g, 12, 4, 0.9);
    return g;
  };
  const palace = (p, o = {}) => {
    const g = grp(p, o); const marble = TX('marble', () => texM(P.marble(10), 1, 1)); const gold = M('gold', '#e0b44a');
    for (let k = 0; k < 4; k++) add(tbox(16 - k * 1.2, 0.35, 8 - k * 0.6, 2), marble, 0, 0.17 + k * 0.35, 1.5 - k * 0.3, g);
    add(tbox(13, 6, 5, 2), marble, 0, 4.4, -1, g);
    for (let i = 0; i < 8; i++) { const x = -5.6 + i * 1.6; add(new THREE.CylinderGeometry(0.32, 0.36, 5.4, 14), marble, x, 4.1, 1.7, g); add(tbox(0.9, 0.3, 0.9, 1), gold, x, 6.9, 1.7, g); }
    add(tbox(14, 0.7, 6.4, 2), marble, 0, 7.4, -0.4, g); const pd = add(prism(14, 2.4, 1.2), M('palRoof', '#c2452f'), 0, 7.75, 2.0, g); pd.rotation.y = 0;
    add(new THREE.SphereGeometry(3, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), gold, 0, 7.8, -1.5, g); add(new THREE.ConeGeometry(0.4, 2.2, 10), gold, 0, 11.8, -1.5, g);
    for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.8, 1.0, 9, 12), marble, s * 8.2, 4.5, -1, g); add(new THREE.ConeGeometry(1.2, 3, 12), gold, s * 8.2, 10.5, -1, g); }
    return g;
  };
  const desert = (p, o = {}) => {
    const g = grp(p, o); const sand = M('sand', '#e8c88a'); const r = R(9);
    const fl = add(new THREE.CircleGeometry(160, 40), sand, 0, 0.01, 0, g, { cast: false }); fl.rotation.x = -Math.PI / 2;
    for (let i = 0; i < 14; i++) { const d = add(new THREE.SphereGeometry(6 + r() * 8, 18, 10), M('sand2', i % 2 ? '#dfbd7c' : '#ecd29a'), (r() - 0.5) * 120, -3, -15 - r() * 80, g); d.scale.set(1.8, 0.45, 1); }
    const py = add(new THREE.ConeGeometry(14, 13, 4), TX('pyr', () => texM(P.stone(14, 22, 40, 52, 64, 32), 4, 4, '#e8cf98')), -18, 6.5, -45, g); py.rotation.y = Math.PI / 4;
    const py2 = add(new THREE.ConeGeometry(9, 8.5, 4), TX('pyr', () => null), 10, 4.25, -60, g); py2.rotation.y = Math.PI / 4;
    for (const [x, z] of [[6, -6], [-8, -3]]) { const c = grp(g, { x, z }); const cm = M('cactus', '#5f9a4a'); add(new THREE.CylinderGeometry(0.35, 0.4, 3, 10), cm, 0, 1.5, 0, c); for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.22, 0.22, 1.0, 8), cm, s * 0.55, 1.5, 0, c).rotation.z = Math.PI / 2; add(new THREE.CylinderGeometry(0.22, 0.22, 1.2, 8), cm, s * 1.0, 2.1, 0, c); } }
    return g;
  };
  const lab = (p, o = {}) => {
    const g = grp(p, o); add(tbox(12, 5, 0.3, 2), plaster(), 0, 2.5, -3, g); add(tbox(0.3, 5, 8, 2), plaster(), -6, 2.5, 1, g);
    const fl = add(new THREE.PlaneGeometry(14, 10), TX('labFloor', () => texM(P.planks(3), 3, 3)), 0, 0.01, 1, g, { cast: false }); fl.rotation.x = -Math.PI / 2;
    const board = add(tbox(5, 2.4, 0.1, 1), M('board', '#2e4a3a'), 1.5, 2.8, -2.8, g);
    for (let i = 0; i < 5; i++) add(tbox(0.9 + (i % 3) * 0.4, 0.05, 0.02, 1), M('chalk', '#e8eee8'), 0 + i * 0.6, 2.2 + (i % 3) * 0.5, -2.73, g);
    add(tbox(4, 0.12, 1.4, 1), M('bench', '#6a4a32'), 0, 1.0, 0, g); for (const [x, z] of [[-1.8, -0.6], [1.8, -0.6], [-1.8, 0.6], [1.8, 0.6]]) add(tbox(0.12, 1.0, 0.12, 1), M('bench', '#6a4a32'), x, 0.5, z, g);
    const glow = ['#7affb0', '#ff7ad8', '#7ad8ff', '#ffd36a'];
    glow.forEach((c, i) => { const x = -1.4 + i * 0.9; add(new THREE.SphereGeometry(0.2, 14, 10), new THREE.MeshBasicMaterial({ color: c }), x, 1.3, 0.1, g, { cast: false }); add(new THREE.CylinderGeometry(0.06, 0.08, 0.35, 10), M('glass', '#cfe6f0'), x, 1.55, 0.1, g); });
    for (let i = 0; i < 3; i++) add(tbox(0.4, 0.5 + i * 0.1, 0.4, 1), M('book' + i, ['#8a2a2a', '#2a4a8a', '#3a6a2a'][i]), -5.4, 1.4 + i * 0.6, -2.4, g);
    add(tbox(1.2, 2.6, 0.8, 1), M('bench', '#6a4a32'), -5.3, 1.3, -2.4, g);
    return g;
  };
  const jungle = (p, o = {}) => {
    const g = grp(p, o); const r = R(o.seed || 11);
    const fl = add(new THREE.CircleGeometry(160, 40), M('jfloor', '#4f7a34'), 0, 0.01, 0, g, { cast: false }); fl.rotation.x = -Math.PI / 2;
    for (let i = 0; i < (o.n || 26); i++) { const a = r() * Math.PI * 2, d = 9 + r() * 28; (r() < 0.55 ? palm : (pp, x, z, s) => tree(pp, x, z, s, r() < .5 ? '#3f7a32' : '#4f8f3a'))(g, Math.cos(a) * d, Math.sin(a) * d - 6, 0.8 + r() * 0.7); }
    for (let i = 0; i < 18; i++) { const a = r() * Math.PI * 2, d = 5 + r() * 16; const f = add(new THREE.ConeGeometry(0.7, 1.4, 5), M('fern', '#5aa03e'), Math.cos(a) * d, 0.6, Math.sin(a) * d, g); f.scale.y = 0.6; }
    for (let i = 0; i < 6; i++) { const rk = add(new THREE.DodecahedronGeometry(0.8 + r() * 1.2), M('rock', '#8a8478'), (r() - 0.5) * 30, 0.3, -4 - r() * 20, g); rk.scale.y = 0.6; }
    const vol = grp(g, { x: o.volX ?? 25, z: o.volZ ?? -90 }); add(new THREE.ConeGeometry(34, 30, 24, 1, true), M('volcano', '#6a5a52'), 0, 15, 0, vol); add(new THREE.CylinderGeometry(4.6, 5, 0.6, 20), new THREE.MeshBasicMaterial({ color: '#ff7a2a' }), 0, 29.8, 0, vol, { cast: false });
    return g;
  };
  const cave = (p, o = {}) => {
    const g = grp(p, o); const rock = M('caveRock', '#6e6658');
    const shell = add(new THREE.SphereGeometry(9, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshToonMaterial({ color: '#5e574c', side: THREE.BackSide }), 0, 0, -2, g); shell.scale.set(1.3, 0.75, 1);
    for (let i = 0; i < 9; i++) { const s = add(new THREE.ConeGeometry(0.4 + (i % 3) * 0.2, 2 + (i % 4), 6), rock, -7 + i * 1.7, 6.4 - (i % 3) * 0.5, -4 + (i % 2) * 3, g); s.rotation.x = Math.PI; }
    const fl = add(new THREE.CircleGeometry(12, 30), M('caveFloor', '#7a7062'), 0, 0.02, -2, g, { cast: false }); fl.rotation.x = -Math.PI / 2;
    return g;
  };
  const campfire = (p, o = {}) => {
    const g = grp(p, o); for (let i = 0; i < 5; i++) { const l = add(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 7), M('log', '#6a4a32'), 0, 0.15, 0, g); l.rotation.set(Math.PI / 2 - 0.35, i / 5 * Math.PI * 2, 0); }
    const fire = new THREE.MeshBasicMaterial({ color: '#ffb347' }); const f1 = add(new THREE.ConeGeometry(0.35, 0.9, 8), fire, 0, 0.6, 0, g, { cast: false }); f1.userData.fire = true;
    add(new THREE.ConeGeometry(0.2, 0.55, 8), new THREE.MeshBasicMaterial({ color: '#fff0a0' }), 0, 0.45, 0, g, { cast: false }).userData.fire = true;
    for (let i = 0; i < 8; i++) add(new THREE.DodecahedronGeometry(0.17), M('rock', '#8a8478'), Math.cos(i / 8 * 6.28) * 0.75, 0.08, Math.sin(i / 8 * 6.28) * 0.75, g);
    return g;
  };

  // ---------------- dinosaurs (anatomy from paleoart references, cartoon eyes) ----------------
  // body+neck+tail = ONE smooth tube along a spine curve with an elliptical cross-section profile (tail sways by vertex bend).
  // Theropods: horizontal posture, tail straight back as counterweight, digitigrade legs (thigh fwd, shin back, long metatarsus, 3 toes).
  // Sauropods: columnar legs, brachiosaur front legs longer. Stegosaur: hips highest, head low, 2 alternating plate rows, 4 tail spikes.
  // Ceratopsian: big frill, 2 long brow horns + nose horn, beak. Pterosaur: membrane wings on the arm + 4th finger, crest, toothless beak.
  // Every dino faces +x; origin = ground under the hips. g.userData.rig = { tube, head, jaw, legs[], arms[], wings[], tailStart }.
  const skinTex = (hex, stripe) => TX('dskin' + hex + (stripe || ''), () => {
    const c = cv(512, 256, (g, w, h) => {
      const gr = g.createLinearGradient(0, 0, 0, h); const dk = shade(hex, -0.22), lt = shade(hex, 0.35);
      gr.addColorStop(0, dk); gr.addColorStop(0.32, hex); gr.addColorStop(0.5, lt); gr.addColorStop(0.68, hex); gr.addColorStop(1, dk); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      if (stripe) { g.fillStyle = stripe; for (let x = 10; x < w; x += 46) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 16, 0); g.lineTo(x + 8, h * 0.28); g.fill(); g.beginPath(); g.moveTo(x, h); g.lineTo(x + 16, h); g.lineTo(x + 8, h * 0.72); g.fill(); } }
      const r = R(3); for (let y = 0; y < h; y += 12) for (let x = (y / 12) % 2 ? 6 : 0; x < w; x += 12) { g.fillStyle = r() < .5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.06)'; g.beginPath(); g.arc(x, y, 5, 0, 6.3); g.fill(); }
    });
    return texM(c, 1, 1);
  });
  function shade(hex, k) { const n = parseInt(hex.slice(1), 16); let [r, g, b] = [n >> 16, (n >> 8) & 255, n & 255]; const f = (v) => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)); return '#' + [f(r), f(g), f(b)].map((v) => v.toString(16).padStart(2, '0')).join(''); }
  /** tube along spine points [[x,y],...] (z=0) with radius profile prof(u) -> [ry, rz]; u=0 at tail tip, 1 at the front */
  const tubeBody = (pts, prof, mat, segs = 90, ring = 22) => {
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, y]) => new THREE.Vector3(x, y, 0)), false, 'centripetal');
    const pos = [], uv = [], idx = [], U = []; const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= segs; i++) { const u = i / segs, c = curve.getPointAt(u), T_ = curve.getTangentAt(u).normalize();
      const N_ = up.clone().sub(T_.clone().multiplyScalar(up.dot(T_))).normalize(), B_ = new THREE.Vector3().crossVectors(T_, N_).normalize(); const [ry, rz] = prof(u);
      for (let j = 0; j <= ring; j++) { const a = j / ring * Math.PI * 2, v = c.clone().addScaledVector(N_, Math.cos(a) * ry).addScaledVector(B_, Math.sin(a) * rz);
        pos.push(v.x, v.y, v.z); uv.push(u * 4, j / ring); U.push(u); } }
    for (let i = 0; i < segs; i++) for (let j = 0; j < ring; j++) { const a = i * (ring + 1) + j, b = a + ring + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; m.userData.base = Float32Array.from(pos); m.userData.U = U; m.userData.curve = curve; return m;
  };
  const dino = (type, p, o = {}) => {
    const g = grp(p, o);
    const D = {
      trex: { col: '#6f8f4a', stripe: 'rgba(40,50,20,0.35)', pts: [[-7.2, 2.55], [-5, 2.95], [-2.6, 3.45], [-0.2, 3.75], [1.7, 3.55], [2.8, 3.75], [3.45, 4.25]], prof: (u) => { const a = [[0, .06, .05], [.18, .35, .28], [.42, .78, .62], [.6, .98, .78], [.78, .92, .7], [.88, .6, .5], [1, .5, .45]]; return lerpProf(a, u); }, tailEnd: .45, legs: 'biped', hipX: -0.2, hipH: 3.45, leg: [1.5, 1.55, 1.0], th: .58, head: 'rex', arms: 'tiny' },
      raptor: { col: '#b87a3a', stripe: 'rgba(60,30,10,0.45)', s: .36, pts: [[-7.4, 3.0], [-5, 3.05], [-2.6, 3.2], [-0.2, 3.5], [1.6, 3.4], [2.6, 3.9], [3.2, 4.6]], prof: (u) => lerpProf([[0, .1, .1], [.2, .25, .22], [.45, .62, .5], [.62, .78, .62], [.8, .7, .55], [.9, .42, .38], [1, .36, .32]], u), tailEnd: .45, legs: 'biped', hipX: -0.2, hipH: 3.2, leg: [1.45, 1.5, 1.1], th: .32, head: 'raptor', arms: 'wings', feathers: true },
      sauropod: { col: '#8f9aa6', stripe: 'rgba(50,60,70,0.3)', pts: [[-8.5, 2.6], [-6, 3.7], [-3, 4.9], [-0.5, 5.4], [2.2, 5.9], [3.6, 7.6], [4.6, 10.2], [5.1, 12.6]], prof: (u) => lerpProf([[0, .08, .07], [.2, .55, .45], [.4, 1.55, 1.25], [.55, 1.65, 1.35], [.68, 1.1, .9], [.8, .55, .48], [1, .34, .3]], u), tailEnd: .38, legs: 'column', hipX: -1.3, shX: 2.1, hindL: 4.1, frontL: 4.7, th: .55, head: 'sauro' },
      stego: { col: '#8a9a52', stripe: 'rgba(40,50,20,0.35)', pts: [[-6.2, 1.0], [-4.2, 1.9], [-2, 3.0], [0, 3.3], [1.8, 2.6], [2.9, 1.7], [3.5, 1.25]], prof: (u) => lerpProf([[0, .06, .05], [.2, .45, .35], [.45, 1.05, .85], [.58, 1.1, .9], [.75, .8, .65], [.88, .4, .35], [1, .3, .26]], u), tailEnd: .42, legs: 'column', hipX: -0.6, shX: 1.7, hindL: 2.5, frontL: 1.6, th: .38, head: 'stego', plates: true },
      trike: { col: '#a87e52', stripe: 'rgba(70,40,20,0.35)', pts: [[-5.0, 1.15], [-3.4, 1.75], [-1.4, 2.35], [0.6, 2.45], [2.2, 2.2], [3.0, 2.05]], prof: (u) => lerpProf([[0, .06, .05], [.22, .5, .4], [.45, 1.15, 1.0], [.65, 1.2, 1.05], [.85, .85, .75], [1, .62, .55]], u), tailEnd: .4, legs: 'column', hipX: -1.2, shX: 1.7, hindL: 1.75, frontL: 1.5, th: .42, head: 'trike' },
      iguanodon: { col: '#6f9a4a', stripe: 'rgba(30,50,20,0.35)', pts: [[-7.0, 1.9], [-4.8, 2.6], [-2.4, 3.25], [-0.2, 3.45], [1.9, 3.05], [3.0, 3.25], [3.7, 3.7]], prof: (u) => lerpProf([[0, .06, .05], [.2, .42, .34], [.42, .95, .78], [.6, 1.05, .86], [.78, .85, .68], [.9, .5, .44], [1, .42, .38]], u), tailEnd: .42, legs: 'biped', hipX: -0.2, hipH: 3.2, leg: [1.3, 1.35, .9], th: .42, head: 'igu', arms: 'iguarms' },
      ptero: { col: '#b08a62', pts: [[-0.9, 3.5], [-0.3, 3.55], [0.4, 3.6], [0.8, 3.75], [1.1, 4.0]], prof: (u) => lerpProf([[0, .05, .05], [.3, .32, .3], [.6, .34, .3], [.85, .14, .12], [1, .12, .11]], u), tailEnd: .2, legs: 'none', head: 'ptero', wings: true },
    }[type];
    const col = o.color || D.col, skin = skinTex(col, D.stripe), dark = M('dark', '#1b1a20'), white = M('eyeW', '#fff6e6'), bone = M('horn', '#efe3c4'), beakM = M('beak', '#e0b44a'), clawM = M('claw', '#3a3230');
    const sk = M('sk' + col, col), skL = M('skl' + col, shade(col, 0.3)), limbM = M('limb' + col, shade(col, -0.06));
    const rig = { head: null, jaw: null, legs: [], arms: [], wings: [], type, tailEnd: D.tailEnd };
    const S = D.s || 1; const body = grp(g, { s: S }); rig.body = body;
    const tube = tubeBody(D.pts, D.prof, skin); body.add(tube); rig.tube = tube;
    const ell = (par, sx, sy, sz, x, y, z, m = sk) => { const e = add(new THREE.SphereGeometry(1, 20, 14), m, x, y, z, par); e.scale.set(sx, sy, sz); return e; };
    const piv = (par, x, y, z) => { const q = new THREE.Group(); q.position.set(x, y, z); par.add(q); return q; };
    const cone = (par, r, l, x, y, z, rz = 0, m = bone, rx = 0) => { const c = add(new THREE.ConeGeometry(r, l, 10), m, x, y, z, par); c.rotation.set(rx, 0, rz); return c; };
    const eyes = (h, x, y, zr, r) => { for (const s_ of [-1, 1]) { add(new THREE.SphereGeometry(r, 14, 10), white, x, y, s_ * zr, h); const lid = add(new THREE.SphereGeometry(r * 1.08, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), sk, x, y, s_ * zr, h); lid.rotation.z = 0.25; lid.scale.y = 0.35; (rig.lids ||= []).push(lid); add(new THREE.SphereGeometry(r * 0.55, 10, 8), dark, x + r * 0.35, y + r * 0.05, s_ * (zr + r * 0.55), h); const brow = add(tbox(r * 2.0, r * 0.35, r * 0.6, 1), sk, x - r * 0.1, y + r * 0.95, s_ * zr, h); brow.rotation.z = -0.15; } };
    const tip = D.pts[D.pts.length - 1];
    // ---- heads ----
    const head = piv(body, tip[0], tip[1], 0); rig.head = head; const jaw = piv(head, 0, -0.05, 0); rig.jaw = jaw;
    if (D.head === 'rex') { ell(head, 0.95, 0.55, 0.48, 0.65, 0.05, 0); ell(head, 0.55, 0.32, 0.36, 1.35, -0.05, 0); eyes(head, 0.55, 0.38, 0.36, 0.13);
      ell(jaw, 0.9, 0.2, 0.4, 0.75, -0.35, 0); for (let i = 0; i < 7; i++) for (const s_ of [-1, 1]) cone(head, 0.045, 0.17, 0.55 + i * 0.17, -0.3, s_ * (0.3 - i * 0.012), Math.PI);
      for (let i = 0; i < 6; i++) for (const s_ of [-1, 1]) cone(jaw, 0.04, 0.14, 0.6 + i * 0.16, -0.2, s_ * 0.28, 0); }
    if (D.head === 'raptor') { ell(head, 0.55, 0.3, 0.26, 0.45, 0, 0); ell(head, 0.45, 0.17, 0.18, 1.0, -0.07, 0); eyes(head, 0.45, 0.17, 0.22, 0.11); ell(jaw, 0.6, 0.1, 0.16, 0.8, -0.18, 0);
      for (let i = 0; i < 5; i++) for (const s_ of [-1, 1]) cone(head, 0.025, 0.09, 0.7 + i * 0.13, -0.2, s_ * 0.15, Math.PI); }
    if (D.head === 'sauro') { ell(head, 0.6, 0.38, 0.34, 0.4, 0.05, 0); ell(head, 0.3, 0.32, 0.28, 0.2, 0.32, 0); eyes(head, 0.35, 0.22, 0.28, 0.1); ell(jaw, 0.5, 0.12, 0.3, 0.55, -0.22, 0); head.rotation.z = -1.0; }
    if (D.head === 'stego') { ell(head, 0.55, 0.28, 0.26, 0.35, -0.05, 0); eyes(head, 0.35, 0.1, 0.22, 0.09); ell(jaw, 0.45, 0.1, 0.22, 0.45, -0.22, 0); head.rotation.z = -0.35; }
    if (D.head === 'trike') { ell(head, 1.0, 0.65, 0.6, 0.55, 0.1, 0); ell(head, 0.45, 0.35, 0.3, 1.35, -0.15, 0); eyes(head, 0.75, 0.32, 0.5, 0.13);
      const beak = cone(head, 0.22, 0.55, 1.85, -0.25, 0, -Math.PI / 2 - 0.4, beakM); ell(jaw, 0.8, 0.18, 0.45, 1.1, -0.48, 0);
      const fr = add(new THREE.CircleGeometry(1.5, 28), M('frill', shade(col, 0.15)), -0.35, 0.95, 0, head); fr.rotation.y = Math.PI / 2; fr.rotation.x = 0; fr.rotation.z = 0; fr.lookAt(head.localToWorld(new THREE.Vector3(1, 0.3, 0))); fr.material.side = THREE.DoubleSide;
      const frRim = add(new THREE.TorusGeometry(1.5, 0.1, 6, 28), sk, -0.35, 0.95, 0, head); frRim.rotation.copy(fr.rotation);
      for (let i = 0; i < 9; i++) { const a = Math.PI * (0.1 + 0.8 * i / 8); cone(head, 0.1, 0.3, -0.35 - Math.cos(0) * 0.0, 0.95 + Math.sin(a) * 1.6 * 0.95, Math.cos(a) * 1.6 * 0.95, 0, bone).lookAt(new THREE.Vector3(0, 100, 0)); }
      for (const s_ of [-1, 1]) { const h_ = cone(head, 0.12, 1.25, 1.0, 0.95, s_ * 0.3, -1.05, bone); h_.rotation.x = s_ * -0.15; }
      cone(head, 0.09, 0.4, 1.55, 0.3, 0, -0.5, bone); head.rotation.z = -0.2; }
    if (D.head === 'igu') { ell(head, 0.75, 0.38, 0.32, 0.5, 0, 0); ell(head, 0.45, 0.28, 0.25, 1.05, -0.08, 0); eyes(head, 0.45, 0.2, 0.28, 0.12);
      cone(head, 0.16, 0.35, 1.45, -0.15, 0, -Math.PI / 2, beakM); ell(jaw, 0.6, 0.13, 0.26, 0.85, -0.25, 0); head.rotation.z = -0.25; }
    if (D.head === 'ptero') { ell(head, 0.32, 0.22, 0.18, 0.15, 0, 0); eyes(head, 0.15, 0.08, 0.13, 0.08); const bk = cone(head, 0.1, 1.5, 1.0, -0.05, 0, -Math.PI / 2, beakM); bk.scale.z = 0.7;
      const cr = cone(head, 0.09, 1.1, -0.55, 0.22, 0, Math.PI / 2 + 0.3, sk); cr.scale.z = 0.4; ell(jaw, 0.6, 0.05, 0.08, 0.75, -0.1, 0, beakM); }
    // ---- legs ----
    const toes = (par, len, th) => { for (const a of [-0.35, 0, 0.35]) { const t = add(new THREE.CylinderGeometry(th * 0.25, th * 0.32, len, 6), sk, len * 0.45 * Math.cos(a), 0, len * 0.45 * Math.sin(a), par); t.rotation.set(0, -a, Math.PI / 2); cone(par, th * 0.18, th * 0.5, len * 0.95 * Math.cos(a), 0, len * 0.95 * Math.sin(a), -Math.PI / 2, clawM).rotation.y = -a; } };
    // tapered limb with rounded ends (lathe), hangs down from its pivot: top radius r0, bottom r1
    const limb = (par, len, r0, r1, x = 0, y = 0, z = 0) => { const pts = [];
      for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + i / 6 * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r1, -len + Math.sin(a) * r1 + r1 * 0)); }
      for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; pts.push(new THREE.Vector2(Math.cos(a) * r0, Math.sin(a) * r0)); }
      const m = add(new THREE.LatheGeometry(pts.map((v) => new THREE.Vector2(Math.max(0.001, v.x), v.y)), 16), limbM, x, y, z, par); return m; };
    const toeSet = (par, th, fwd) => { for (const a of [-0.38, 0, 0.38]) { const t = piv(par, 0, 0, 0); t.rotation.y = -a; limb(t, th * 1.1, th * 0.3, th * 0.2).rotation.z = Math.PI / 2 * 0.98; const c = cone(t, th * 0.17, th * 0.45, th * 1.25, -0.02, 0, -Math.PI / 2, clawM); } };
    if (D.legs === 'biped') for (const s_ of [-1, 1]) {
      const [l1, l2, l3] = D.leg, th = D.th, hip = piv(body, D.hipX, D.hipH + th * 0.9, s_ * th * 1.15);
      const thigh = limb(hip, l1, th * 1.45, th * 0.72); thigh.rotation.z = 0.32;                         // big drumstick thigh, angled forward
      const knee = piv(hip, Math.sin(0.32) * l1, -Math.cos(0.32) * l1, 0); knee.rotation.z = -0.62 + 0.32;
      limb(knee, l2, th * 0.72, th * 0.44);                                                               // shin goes back-down
      const ankle = piv(knee, 0, -l2, 0); ankle.rotation.z = 0.95;
      limb(ankle, l3, th * 0.44, th * 0.34);                                                              // long metatarsus, near vertical
      const foot = piv(ankle, 0, -l3, 0); foot.rotation.z = -0.65; toeSet(foot, th);
      if (type === 'raptor') { const sc = cone(foot, th * 0.22, th * 1.1, th * 0.2, th * 0.55, 0, 0.5, clawM); }
      rig.legs.push({ hip, knee, ankle, foot, side: s_, front: false, biped: true, k0: knee.rotation.z, f0: foot.rotation.z });
    }
    if (D.legs === 'column') for (const [x, L, front] of [[D.hipX, D.hindL, false], [D.shX, D.frontL, true]]) for (const s_ of [-1, 1]) {
      const th = D.th * (front ? 0.85 : 1), topY = (L + 0.1), hip = piv(body, x, topY, s_ * D.th * 2.0);
      const up = limb(hip, L * 0.52, th * 1.35, th * 0.88); up.rotation.z = front ? -0.08 : 0.1;
      const knee = piv(hip, Math.sin(front ? -0.08 : 0.1) * L * 0.52, -L * 0.52, 0); knee.rotation.z = front ? 0.16 : -0.2;
      limb(knee, L * 0.46, th * 0.9, th * 0.8);
      const foot = piv(knee, 0, -L * 0.46, 0); foot.rotation.z = -(knee.rotation.z + hip.rotation.z);
      ell(foot, th * 1.2, th * 0.42, th * 1.1, th * 0.12, -th * 0.6, 0);
      for (let k = -1; k <= 1; k++) ell(foot, th * 0.22, th * 0.16, th * 0.2, th * 1.15, -th * 0.72, k * th * 0.55, M('nail', '#efe3c4'));
      if (front && type === 'trike') hip.rotation.x = s_ * 0.1;
      rig.legs.push({ hip, knee, foot, side: s_, front, biped: false, k0: knee.rotation.z, f0: foot.rotation.z });
    }
    // ---- arms ----
    if (D.arms === 'tiny') for (const s_ of [-1, 1]) { const a = piv(body, 1.75, 3.05, s_ * 0.62); add(new THREE.CylinderGeometry(0.1, 0.08, 0.6, 8), sk, 0.1, -0.25, 0, a).rotation.z = 0.4; const h_ = piv(a, 0.25, -0.55, 0); for (const k of [-0.06, 0.06]) cone(h_, 0.03, 0.18, 0.06, -0.05, k, -1.9, clawM); a.rotation.z = 0.5; rig.arms.push(a); }
    if (D.arms === 'wings') for (const s_ of [-1, 1]) { const a = piv(body, 1.6, 3.25, s_ * 0.55); add(new THREE.CylinderGeometry(0.11, 0.08, 1.1, 8), sk, 0.25, -0.45, 0, a).rotation.z = 0.5;
      for (let k = 0; k < 6; k++) { const f = add(new THREE.ConeGeometry(0.16, 0.9, 4), M('feather', shade(col, -0.25)), 0.05 + k * 0.1, -0.75 - k * 0.04, s_ * 0.05, a); f.rotation.z = 1.9 + k * 0.08; f.scale.z = 0.25; } a.rotation.z = 0.7; rig.arms.push(a); }
    if (D.arms === 'iguarms') for (const s_ of [-1, 1]) { const a = piv(body, 1.75, 2.75, s_ * 0.6); add(new THREE.CylinderGeometry(0.17, 0.13, 1.5, 8), sk, 0, -0.7, 0, a); const h_ = piv(a, 0, -1.45, 0); ell(h_, 0.2, 0.1, 0.16, 0.05, 0, 0); cone(h_, 0.08, 0.35, 0.05, 0.2, s_ * 0.12, 0.3, bone); a.rotation.z = 0.15; rig.arms.push(a); }
    if (D.feathers) { for (let i = 0; i < 14; i++) { const u = 0.45 + i * 0.03, c = tube.userData.curve.getPointAt(Math.min(1, u)); const f = cone(body, 0.06, 0.32, c.x, c.y + D.prof(u)[0] * 0.95, 0, 0.9, M('feather', shade(col, -0.25))); } }
    if (D.plates) { for (let i = 0; i < 16; i++) { const u = 0.32 + i * 0.034, c = tube.userData.curve.getPointAt(u), ry = D.prof(u)[0], sz = 0.35 + 0.65 * Math.exp(-(((u - 0.55) / 0.13) ** 2));
        const pl = add(new THREE.CircleGeometry(0.55 * sz, 5), M('plate', '#d27a46'), c.x, c.y + ry * 0.95 + 0.42 * sz, (i % 2 ? 0.16 : -0.16), body); pl.material.side = THREE.DoubleSide; pl.scale.set(1, 1.35, 1);
        const rim = add(new THREE.RingGeometry(0.5 * sz, 0.55 * sz, 5), dark, c.x, c.y + ry * 0.95 + 0.42 * sz, (i % 2 ? 0.17 : -0.17), body); rim.material.side = THREE.DoubleSide; rim.scale.set(1, 1.35, 1); }
      rig.spikes = []; for (const s_ of [-1, 1]) for (const k of [0, 1]) { const c = tube.userData.curve.getPointAt(0.05 + k * 0.05); const sp = cone(body, 0.07, 0.85, c.x, c.y + 0.1, s_ * 0.12, 0, bone); sp.rotation.set(s_ * 1.0, 0, 0.9); rig.spikes.push(sp); } }
    if (D.wings) { const wingM = new THREE.MeshToonMaterial({ color: shade(col, -0.1), side: THREE.DoubleSide });
      for (const s_ of [-1, 1]) { const w = piv(body, 0.6, 3.75, s_ * 0.25); const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(-0.2, 1.4); sh.lineTo(0.35, 2.6); sh.lineTo(0.25, 3.4); sh.quadraticCurveTo(-0.8, 2.4, -1.4, 0.2); sh.lineTo(0, 0);
        const inner = piv(w, 0, 0, 0); inner.rotation.x = s_ * Math.PI / 2; add(new THREE.ShapeGeometry(sh, 12), wingM, 0, 0, 0, inner);
        for (const [x0, y0, x1, y1, r] of [[0, 0, -0.2, 1.4, 0.07], [-0.2, 1.4, 0.35, 2.6, 0.05], [0.35, 2.6, 0.25, 3.4, 0.035]]) { const q = piv(inner, x0, y0, 0); q.rotation.z = Math.atan2(x0 - x1, y1 - y0) + Math.PI; limb(q, Math.hypot(x1 - x0, y1 - y0), r, r * 0.8); }
        rig.wings.push(w); } }
    // ground the feet: shift the whole body so the lowest foot rests on y = 0 in the rest pose
    if (rig.legs.length) { g.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(g.matrixWorld).invert(); let minY = Infinity;
      for (const L of rig.legs) { const v = new THREE.Vector3(); L.foot.getWorldPosition(v); v.applyMatrix4(inv); minY = Math.min(minY, v.y); }
      body.position.y -= minY - (D.th || 0.3) * 0.18 * S; }
    body.userData.y0 = body.position.y;
    g.userData.rig = rig; return g;
  };
  function lerpProf(a, u) { for (let i = 0; i < a.length - 1; i++) if (u <= a[i + 1][0]) { const t = (u - a[i][0]) / (a[i + 1][0] - a[i][0]), s = t * t * (3 - 2 * t); return [a[i][1] + (a[i + 1][1] - a[i][1]) * s, a[i][2] + (a[i + 1][2] - a[i][2]) * s]; } return [a[a.length - 1][1], a[a.length - 1][2]]; }
  /** pose a dino for frame f. o: { walk: 0..1, roar: 0..1 (jaw open, head up), look: -1..1, flap: 0..1, sway: tail sway amount } */
  const dinoPose = (g, f, o = {}) => {
    const rg = g.userData.rig, w = o.walk || 0, ph = f * 0.2 * (0.5 + w), roar = o.roar || 0;
    // tail sway: bend tube vertices behind tailEnd sideways (z) and a little vertical
    const m = rg.tube, pos = m.geometry.attributes.position, b = m.userData.base, U = m.userData.U, amp = (o.sway ?? 1) * (0.25 + 0.35 * w);
    for (let i = 0; i < U.length; i++) { const k = Math.max(0, (rg.tailEnd - U[i]) / rg.tailEnd); const off = k * k * amp * Math.sin(f * 0.11 + ph * 0.5 - k * 2.2);
      pos.array[i * 3 + 2] = b[i * 3 + 2] + off; pos.array[i * 3 + 1] = b[i * 3 + 1] + k * k * 0.12 * Math.sin(f * 0.07); }
    pos.needsUpdate = true; m.geometry.computeVertexNormals();
    rg.legs.forEach((L) => { const a = (L.front ? Math.PI : 0) + (L.side > 0 ? 0 : Math.PI), sw = Math.sin(ph + a);
      if (L.biped) { L.hip.rotation.z = w * 0.45 * sw; L.knee.rotation.z = L.k0 - w * 0.45 * Math.max(0, -Math.cos(ph + a)); L.foot.rotation.z = L.f0 - w * 0.3 * sw; }
      else { L.hip.rotation.z = w * 0.25 * sw; L.knee.rotation.z = L.k0 + (L.front ? 1 : -1) * w * 0.3 * Math.max(0, Math.cos(ph + a)); } });
    if (rg.lids) { const bl = ((f + (g.id * 37) % 90) % 95) < 4; rg.lids.forEach((l) => { l.scale.y = bl ? 1.0 : 0.35 + (o.sleepy || 0) * 0.5; }); }
    rg.body.position.y = (rg.body.userData.y0 || 0) + 0.05 * w * Math.abs(Math.sin(ph)) + 0.02 * Math.sin(f * 0.09);
    rg.body.rotation.z = -roar * 0.06 + 0.012 * Math.sin(f * 0.07);
    rg.arms.forEach((A, i) => { A.userData.r0 ??= A.rotation.z; A.rotation.z = A.userData.r0 + 0.15 * Math.sin(f * 0.13 + i) + roar * 0.4; });
    if (rg.jaw) rg.jaw.rotation.z = -roar * 0.6 - 0.03 * (1 + Math.sin(f * 0.12));
    if (rg.head) { rg.head.userData.rz0 ??= rg.head.rotation.z; rg.head.rotation.z = rg.head.userData.rz0 + roar * 0.3 + 0.03 * Math.sin(f * 0.08); rg.head.rotation.y = (o.look || 0) * 0.6; }
    rg.wings.forEach((W, i) => { W.rotation.x = (i ? -1 : 1) * (0.15 + (o.flap ?? 0.7) * 0.6 * Math.sin(f * 0.3)); });
  };
  return { castle, ship, village, palace, desert, lab, jungle, cave, campfire, house, tree, palm, dino, dinoPose };
}
