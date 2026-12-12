import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import * as P from './paint.js';
import { SHOTS, TOTAL, shotAt, camAt, dofAt, LIGHTS, lightFor, actorsAt, worldAt, fxAt } from './story.js';
import { loadKanit } from './condo.js';
import { loadGLB, placeGLB } from './glb.js';
import { autoRig, animRig } from './glbrig.js';

const QS = new URLSearchParams(location.search), WIDE = QS.get('wide') === '1';   // WIDE=1 node render.mjs ... = 16:9 long-form (1920x1080)
const RS = (+QS.get('res') || 1080) / 1080, W = Math.round((WIDE ? 1920 : 1080) * RS), H = Math.round((WIDE ? 1080 : 1920) * RS);
window.WIDE = WIDE;  // RES=810 node render.mjs ... = fast CPU mode
const BEAUTY = QS.get('beauty') !== '0'; window.BEAUTY = BEAUTY;  // v5.13 beauty pass (AO, bloom, film grade, sea glitter, rounded props). BEAUTY=0 node render.mjs ... = old look
const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, preserveDrawingBuffer: true });
renderer.setPixelRatio(1); renderer.setSize(W, H, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.08, 1500);
const rx = (a) => a * Math.PI / 180;

// ---------- materials ----------
const RAMP = BEAUTY ? (QS.get('ramp') || '3') : '2';
const grad = (() => { const v = RAMP === '3' ? [84, 168, 255] : [90, 255]; const d = new Uint8Array(v.flatMap((x) => [x, x, x, 255])); const t = new THREE.DataTexture(d, v.length, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
const toon = (opts) => new THREE.MeshToonMaterial({ gradientMap: grad, ...opts });
const texM = (c, rx_ = 1, ry_ = 1, color = '#ffffff') => toon({ map: P.tex(c, rx_, ry_), color });
const M = {
  plank: texM(P.planks(1), 1, 6), beam: texM(P.beam(2), 1, 2), beamDark: texM(P.beam(3, [28, 36, 30]), 1, 2),
  rot: texM(P.rotten(4), 1, 1), rotB: texM(P.rotten(14), 1, 1),
  stone: texM(P.stone(4), 1, 1), stoneMoss: texM(P.mossy(P.stone(4), 5, 1.2), 1, 1),
  grass: texM(P.grass(6), 40, 40), dirt: texM(P.dirt(7), 6, 30), plaster: texM(P.plaster(8), 1, 1), plaster2: texM(P.plaster(18, 28), 1, 1),
  roof: texM(P.roof(9), 2, 2), marble: texM(P.marble(10), 1, 1), marbleTop: toon({ color: '#ece2cf' }),
  trunk: toon({ color: '#6a4a32' }), cypress: toon({ color: '#3f6b36' }), pine: toon({ color: '#5c8a3c' }), bush: toon({ color: '#6c9a42' }),
  hill: toon({ color: '#7aa64c' }), hillFar: toon({ color: '#86ad60' }), mount: toon({ color: '#8fa7b8' }), snow: toon({ color: '#f4f6fa' }),
  iron: toon({ color: '#5c5a57' }), bronze: toon({ color: '#b08a4a' }), wood: toon({ color: '#7a5434' }), door: toon({ color: '#5a3a24' }),
  window: toon({ color: '#2b2430' }), red: toon({ color: '#b8282b' }),
};
M.banner = new THREE.MeshToonMaterial({ gradientMap: grad, map: P.tex(P.banner()), alphaTest: 0.5, side: THREE.DoubleSide });
// helmet
const helmetIn = P.tex(P.helmetInside()); helmetIn.wrapS = helmetIn.wrapT = THREE.ClampToEdgeWrapping;
M.helmIn = new THREE.MeshToonMaterial({ gradientMap: grad, map: helmetIn, side: THREE.BackSide });
M.helmOut = toon({ color: '#8f8a7e' });

// ---------- ink / normal-depth contract ----------
const NOINK = 'noink'; // userData flag: never outlined (cards, fx, water handled specially)
const ndMat = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN; varying float vD; void main(){ vec3 nn = normal; vec4 p = vec4(position,1.);
    #ifdef USE_INSTANCING
    p = instanceMatrix*p; nn = mat3(instanceMatrix)*nn;
    #endif
    vN = normalize(normalMatrix*nn); vec4 mv = modelViewMatrix*p; vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vN; varying float vD; void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; gl_FragColor = vec4(n*.5+.5, vD); }`,
  side: THREE.DoubleSide,
});
const cardNd = (map) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map } },
  vertexShader: `varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 mv = modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vD; void main(){ if(texture2D(map,vUv).a<.5) discard; gl_FragColor=vec4(0.,0.,0.,vD); }`,
  side: THREE.DoubleSide,
});
const waterNd = new THREE.ShaderMaterial({
  vertexShader: `varying float vD; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `varying float vD; void main(){ gl_FragColor=vec4(.5,1.,.5,vD); }`,
});

// ---------- helpers ----------
const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene, opts = {}) => {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = opts.cast ?? true; m.receiveShadow = true; parent.add(m); return m;
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const uvScale = (geo, su, sv) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return geo; };
/** box with world-scaled UVs per face (texel density 1 tile per `t` metres) */
const tbox = (w, h, d, t = 2) => {
  const g = box(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / t, uv.getY(i) * dims[f][1] / t); }
  return g;
};

/** rounded box (beauty mode): bevelled edges catch the light. Cached per size: clone before translate()/scale() on the geometry. */
const RBOX = new Map();
const rbox = (w, h, d, r, seg = 2) => {
  r = Math.min(r ?? Math.min(w, h, d) * 0.16, 0.12, w / 2, h / 2, d / 2);
  if (!BEAUTY || r < 0.004) return new THREE.BoxGeometry(w, h, d);
  const key = [w, h, d, r, seg].map((v) => +(+v).toFixed(4)).join(','); if (RBOX.has(key)) return RBOX.get(key);
  const S = seg * 2 + 1, g = new THREE.BoxGeometry(1, 1, 1, S, S, S), pa = g.attributes.position.array, na = g.attributes.normal.array, hs = 0.5 / S;
  const bx = w / 2 - r, by = h / 2 - r, bz = d / 2 - r, n = new THREE.Vector3();
  for (let i = 0; i < pa.length; i += 3) {
    const sx = Math.sign(pa[i]), sy = Math.sign(pa[i + 1]), sz = Math.sign(pa[i + 2]);
    n.set(pa[i] - sx * hs, pa[i + 1] - sy * hs, pa[i + 2] - sz * hs).normalize();
    pa[i] = bx * sx + n.x * r; pa[i + 1] = by * sy + n.y * r; pa[i + 2] = bz * sz + n.z * r; na[i] = n.x; na[i + 1] = n.y; na[i + 2] = n.z;
  }
  g.computeBoundingSphere(); RBOX.set(key, g); return g;
};

/** beauty: soft additive glow around a light (billboard, pushed toward the camera so its own lamp never clips it) */
const HALOS = [];
const haloTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.12, 'rgba(255,255,255,.6)'); gr.addColorStop(0.4, 'rgba(255,255,255,.16)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
const glowHalo = (parent, x, y, z, color = '#ffd27a', size = 1, k = 1, push) => {
  if (!BEAUTY) return null;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: haloTex, color: new THREE.Color(color).multiplyScalar(k), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  m.position.set(x, y, z); m.userData.ndSkip = true; m.userData.anchor = new THREE.Vector3(x, y, z); m.userData.push = push ?? size * 0.45; m.castShadow = false; m.receiveShadow = false; m.renderOrder = 3;
  (parent || scene).add(m); HALOS.push(m); return m;
};
/** beauty: light beam / shaft material for an open cone or cylinder (bright at the narrow top = uv.y 1, soft edges, additive) */
const glowBeamMat = (color = '#fff6c8', k = 0.5) => BEAUTY ? new THREE.ShaderMaterial({ uniforms: { color: { value: new THREE.Color(color) }, k: { value: k } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  vertexShader: `varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 mv = modelViewMatrix*vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `uniform vec3 color; uniform float k; varying vec2 vUv; varying vec3 vN, vV; void main(){ float core = pow(clamp(abs(dot(normalize(vN), normalize(vV))), 1e-4, 1.), 1.5); gl_FragColor = vec4(color*k*core*pow(clamp(vUv.y, 1e-4, 1.), 1.4), 1.); }` })
  : new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide });
const cardTint = new THREE.Color(1, 1, 1), SCATTER = [];

// ---------- sky ----------
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, sunSize: { value: 0 }, glowCol: { value: new THREE.Color() }, glowK: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), new THREE.ShaderMaterial({
  uniforms: skyU, side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform vec3 top, hor, sunDir, sunCol, glowCol; uniform float sunSize, glowK; varying vec3 vP;
    void main(){ float h = clamp(vP.y,0.,1.); vec3 c = mix(hor, top, pow(h, .55)); if(vP.y<0.) c = hor;
      float s = dot(normalize(vP), normalize(sunDir)); c += sunCol * (smoothstep(1.-sunSize, 1.-sunSize*.6, s) + .35*pow(max(s,0.), 24.)*step(.001,sunSize));
      c += glowCol * glowK * (pow(max(s,0.), 6.)*.55 + pow(max(s,0.), 60.)*.9) * smoothstep(-.05, .05, vP.y);   // beauty: soft sun halo
      c = mix(c, hor + (vec3(1.)-hor)*.25, glowK > 0. ? exp(-abs(vP.y)*22.)*.45 : 0.);                       // beauty: bright haze band on the horizon
      gl_FragColor = vec4(c,1.); }`,
}));
sky.userData.sky = true; scene.add(sky);

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1); scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffffff', 2); sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 2;
scene.add(sun); scene.add(sun.target);
scene.fog = new THREE.Fog('#ffffff', 40, 600);

// ---------- world ----------
// SCP-682 containment: acid tank chamber (origin), corridor (x = 60), lab desk (x = -30), test arena (x = -60).
const DECK = 0;
const world = new THREE.Group(); scene.add(world);
await loadKanit();
const waterU = { t: { value: 0 }, deep: { value: new THREE.Color() }, shal: { value: new THREE.Color() }, glint: { value: new THREE.Color() } };
const cv = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); return c; };
const ctex = (c, rx = 1, ry = 1) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t; };
const RNG = (seed) => { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
const FONT = (px, w = 800) => `${w} ${px}px Kanit, Tahoma, sans-serif`;
// concrete texture: grey with blotches, form-tie holes, cracks
const concrete = (seed, base = '#8d8a84', stains = 0) => cv(512, 512, (g, w, h) => {
  const r = RNG(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 900; i++) { const a = 0.03 + r() * 0.06; g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${a * 0.7})`; const s = 4 + r() * 40; g.beginPath(); g.arc(r() * w, r() * h, s, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 3; for (let y = 0; y <= h; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  for (let y = 64; y < h; y += 128) for (let x = 64; x < w; x += 128) { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(30,26,24,.45)'; g.lineWidth = 2; for (let k = 0; k < 4; k++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 7; j++) { x += (r() - 0.5) * 60; y += r() * 40; g.lineTo(x, y); } g.stroke(); }
  for (let k = 0; k < stains; k++) { const x = r() * w, y = r() * h, s = 30 + r() * 70; const gr = g.createRadialGradient(x, y, 2, x, y, s); gr.addColorStop(0, 'rgba(70,40,30,.55)'); gr.addColorStop(1, 'rgba(70,40,30,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, s, s * 0.6, r() * 3, 0, 7); g.fill(); }
});
const plates = (seed, base = '#6f777f') => cv(512, 512, (g, w, h) => { const r = RNG(seed); g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.02 + r() * 0.04})`; g.fillRect(r() * w, r() * h, 6 + r() * 60, 2 + r() * 8); }
  g.strokeStyle = 'rgba(20,24,30,.6)'; g.lineWidth = 4; for (let y = 0; y <= h; y += 256) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } for (let x = 0; x <= w; x += 256) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 12; y < h; y += 256) for (let x = 12; x < w; x += 40) { g.fillStyle = 'rgba(30,34,40,.7)'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); g.beginPath(); g.arc(x, y + 232, 4, 0, 7); g.fill(); }
  for (let k = 0; k < 6; k++) { const x = r() * w, y = r() * h; const gr = g.createLinearGradient(x, y, x, y + 140); gr.addColorStop(0, 'rgba(120,70,40,.35)'); gr.addColorStop(1, 'rgba(120,70,40,0)'); g.fillStyle = gr; g.fillRect(x, y, 6 + r() * 10, 140); } });
const MC = {
  wall: toon({ map: ctex(plates(3), 2, 1) }), floor: toon({ map: ctex(concrete(9, '#77736d', 5), 3, 3) }),
  ceil: toon({ map: ctex(plates(5, '#5a6068'), 2, 2) }), steel: toon({ color: '#5d6670' }), steelD: toon({ color: '#3a4048' }),
  hall: toon({ map: ctex(concrete(11, '#b8b6ae'), 3, 1) }), hallF: toon({ map: ctex(concrete(12, '#5c6168'), 1, 8) }),
};
const stripes = ctex(cv(256, 64, (g, w, h) => { g.fillStyle = '#f2c230'; g.fillRect(0, 0, w, h); g.fillStyle = '#1e1e24'; for (let x = -64; x < w + 64; x += 64) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 32, h); g.lineTo(x + 64, 0); g.lineTo(x + 32, 0); g.fill(); } }), 4, 1);
const stencil = (txt, sub) => ctex(cv(512, 256, (g, w, h) => { g.fillStyle = '#5d6670'; g.fillRect(0, 0, w, h); g.fillStyle = '#f4f1ea'; g.font = FONT(108); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h * 0.42);
  if (sub) { g.font = FONT(44, 600); g.fillStyle = '#f2c230'; g.fillText(sub, w / 2, h * 0.8); } }));
const lamps = []; const lampHalo = [];
const tube = (p, x, y, z, len = 1.6) => { const m = new THREE.MeshBasicMaterial({ color: '#f2f6ff' }); add(new THREE.BoxGeometry(len + 0.1, 0.06, 0.24), MC.steelD, x, y + 0.04, z, p, { cast: false });
  const l = add(new THREE.BoxGeometry(len, 0.05, 0.14), m, x, y, z, p, { cast: false }); l.userData.ndSkip = false; lamps.push(l);
  const h = glowHalo(p, x, y - 0.1, z, '#dfe8ff', 2.4, 0.5); if (h) lampHalo.push(h); return l; };
const pl = (w, h) => new THREE.PlaneGeometry(w, h);

const stencilR = (txt, sub) => ctex(cv(512, 256, (g, w, h) => { g.fillStyle = '#4a525c'; g.fillRect(0, 0, w, h); g.fillStyle = '#f4f1ea'; g.font = FONT(108); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h * 0.42);
  g.font = FONT(48, 700); g.fillStyle = '#e8322a'; g.fillText(sub, w / 2, h * 0.8); }));
const fxM = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
// black corrosion stain texture (blobby, wet rim, drips)
const stainT = (seed, drip = 0) => ctex(cv(512, 512, (g, w, h) => { const r = RNG(seed); g.clearRect(0, 0, w, h);
  const blob = (col, k) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.283, rr = (150 + 60 * Math.sin(a * 3 + seed) + 30 * Math.sin(a * 7 + seed * 2)) * k; const x = w / 2 + Math.cos(a) * rr, y = h / 2 + Math.sin(a) * rr; i ? g.lineTo(x, y) : g.moveTo(x, y); } g.fill(); };
  blob('rgba(60,40,26,.85)', 1.08); blob('#140e0a', 0.95); blob('#060404', 0.7);
  for (let k = 0; k < 18; k++) { g.fillStyle = '#0a0706'; g.beginPath(); g.arc(w / 2 + (r() - 0.5) * 380, h / 2 + (r() - 0.5) * 380, 6 + r() * 18, 0, 7); g.fill(); }
  if (drip) for (let k = 0; k < 7; k++) { const x = w / 2 + (r() - 0.5) * 260; g.fillStyle = '#0a0706'; g.fillRect(x - 6, h / 2, 12, 120 + r() * 120); g.beginPath(); g.arc(x, h / 2 + 130 + r() * 110, 10, 0, 7); g.fill(); }
  g.fillStyle = 'rgba(255,255,255,.18)'; for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(w / 2 + (r() - 0.5) * 200, h / 2 + (r() - 0.5) * 200, 18, 6, r() * 3, 0, 7); g.fill(); } }));
const stains = [];
const mkStain = (p, x, y, z, ry, rx, size, seed, drip = 0) => { const m = add(pl(size, size), new THREE.MeshBasicMaterial({ map: stainT(seed, drip), transparent: true, alphaTest: 0.08, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), x, y, z, p, { cast: false });
  m.rotation.set(rx, ry, 0); m.userData.ndSkip = true; m.renderOrder = 3; m.scale.setScalar(0.001); stains.push(m); return m; };
// ---------------- containment cell (origin): 10 x 10 x 5 concrete/steel room ----------------
const cell = new THREE.Group(); world.add(cell);
const AW = 10, AH = 5;
{ add(tbox(AW, 0.1, AW, 3), MC.floor, 0, -0.05, 0, cell, { cast: false });
  add(tbox(AW, 0.1, AW, 3), MC.ceil, 0, AH + 0.05, 0, cell, { cast: false });
  for (const [x, z, w, d] of [[-AW / 2 - 0.15, 0, 0.3, AW], [AW / 2 + 0.15, 0, 0.3, AW], [0, -AW / 2 - 0.15, AW + 0.6, 0.3], [0, AW / 2 + 0.15, AW + 0.6, 0.3]]) add(tbox(w, AH, d, 3), MC.wall, x, AH / 2, z, cell);
  for (const [x, z, w, ry] of [[0, -AW / 2 + 0.01, AW, 0], [-AW / 2 + 0.01, 0, AW, Math.PI / 2], [AW / 2 - 0.01, 0, AW, -Math.PI / 2], [0, AW / 2 - 0.01, AW, Math.PI]]) { const s = add(pl(w, 0.35), new THREE.MeshToonMaterial({ gradientMap: grad, map: stripes }), x, 0.3, z, cell, { cast: false }); s.rotation.y = ry; }
  add(pl(2.2, 1.1), new THREE.MeshToonMaterial({ gradientMap: grad, map: stencilR('SCP-049', 'EUCLID') }), 0, 3.6, -AW / 2 + 0.02, cell, { cast: false });
  for (const x of [-2.5, 2.5]) for (const z of [-2.5, 2.5]) tube(cell, x, AH - 0.08, z, 1.8);
}
// the steel crate + chair that rot when touched (S.rot 0..1)
// ---------------- corridor outside (x = 60) ----------------
const hall = new THREE.Group(); hall.position.set(60, 0, 0); world.add(hall);
{ const L = 30, W = 3.6, H = 3.2;
  add(tbox(W, 0.1, L, 2), MC.hallF, 0, -0.05, -L / 2, hall, { cast: false }); add(tbox(W, 0.1, L, 2), MC.ceil, 0, H + 0.05, -L / 2, hall, { cast: false });
  add(tbox(0.2, H, L, 2), MC.hall, -W / 2 - 0.1, H / 2, -L / 2, hall); add(tbox(0.2, H, L, 2), MC.hall, W / 2 + 0.1, H / 2, -L / 2, hall);
  add(tbox(W, H, 0.2, 2), MC.hall, 0, H / 2, -L - 0.1, hall);
  const ln = add(pl(0.2, L), toon({ color: '#f2c230' }), 0, 0.005, -L / 2, hall, { cast: false }); ln.rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) { const st = add(pl(L, 0.25), new THREE.MeshToonMaterial({ gradientMap: grad, map: ctex(cv(256, 64, (g) => { g.drawImage(stripes.image, 0, 0); }), 24, 1) }), s * (W / 2 - 0.01), 1.0, -L / 2, hall, { cast: false }); st.rotation.y = -s * Math.PI / 2; }
  for (let z = -3; z > -L; z -= 4.5) tube(hall, 0, H - 0.06, z, 1.4);
  for (const [x, z] of [[-1, -6], [1, -11], [-1, -16], [1, -21]]) add(tbox(0.12, 2.2, 1.1, 1), MC.steel, x * (W / 2 - 0.02), 1.1, z, hall);
  add(tbox(1.6, 2.6, 0.2, 1), MC.steel, 0, 1.3, -L + 0.05, hall);
  add(pl(1.3, 0.65), new THREE.MeshToonMaterial({ gradientMap: grad, map: stencil('SCP-049', 'EUCLID') }), 0, 1.35, -L + 0.17, hall, { cast: false });
  add(pl(1.9, 0.18), new THREE.MeshToonMaterial({ gradientMap: grad, map: stripes }), 0, 2.72, -L + 0.17, hall, { cast: false });
  const redM = new THREE.MeshBasicMaterial({ color: '#ff3a2a' }); const red = add(new THREE.SphereGeometry(0.09, 12, 8), redM, 0, 2.95, -L + 0.25, hall, { cast: false });
  hall.userData.red = red; glowHalo(hall, 0, 2.95, -L + 0.35, '#ff4a3a', 1.2, 0.9);
  // pipe along the right wall that rots where he touched it
  add(new THREE.CylinderGeometry(0.07, 0.07, L, 8), MC.steel, W / 2 - 0.15, 2.3, -L / 2, hall).rotation.x = Math.PI / 2;
}
// ---------------- bedroom at night (x = -140) ----------------
const bed = new THREE.Group(); bed.position.set(-140, 0, 0); world.add(bed);
{ const wallp = ctex(cv(512, 512, (g, w, h) => { g.fillStyle = '#5a6a8a'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 10; for (let x = 0; x < w; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 32; y < h; y += 128) for (let x = 32; x < w; x += 64) { g.fillStyle = 'rgba(255,255,255,.08)'; g.beginPath(); g.arc(x, y, 8, 0, 7); g.fill(); } }), 2, 1);
  const wm = toon({ map: wallp }), wood = toon({ color: '#8a5a3a' }), woodD = toon({ color: '#5e3c26' });
  add(tbox(8, 0.1, 8, 2), toon({ map: ctex(cv(256, 256, (g, w, h) => { g.fillStyle = '#7a5236'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(30,16,8,.5)'; g.lineWidth = 3; for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }), 3, 3) }), 0, -0.05, 0, bed, { cast: false });
  add(tbox(8, 3, 0.2, 2), wm, 0, 1.5, -3, bed); add(tbox(0.2, 3, 8, 2), wm, -3.5, 1.5, 1, bed); add(tbox(0.2, 3, 8, 2), wm, 3.5, 1.5, 1, bed); add(tbox(8, 0.1, 8, 2), toon({ color: '#3a3c48' }), 0, 3.05, 1, bed, { cast: false });
  // bed: frame, mattress, blanket, pillow (along the left wall)
  add(tbox(1.5, 0.4, 2.3, 1), woodD, -2.6, 0.2, 0.2, bed); add(tbox(1.4, 0.25, 2.2, 1), toon({ color: '#e8e4dc' }), -2.6, 0.52, 0.2, bed);
  add(tbox(1.45, 0.14, 1.5, 1), toon({ color: '#3a6ab0' }), -2.6, 0.7, 0.55, bed); add(tbox(0.9, 0.16, 0.4, 1), toon({ color: '#f4f0e8' }), -2.6, 0.72, -0.65, bed);
  add(tbox(1.5, 1.0, 0.1, 1), woodD, -2.6, 0.5, -0.95, bed);
  // nightstand + lamp (S.lamp dims it) , window with moon
  add(tbox(0.6, 0.6, 0.5, 1), wood, -1.4, 0.3, -2.6, bed); add(new THREE.CylinderGeometry(0.12, 0.18, 0.3, 10), toon({ color: '#f0d890' }), -1.4, 0.78, -2.6, bed);
  const bulbM = new THREE.MeshBasicMaterial({ color: '#ffd890' }); bed.userData.bulb = add(new THREE.SphereGeometry(0.07, 10, 8), bulbM, -1.4, 0.72, -2.55, bed, { cast: false });
  bed.userData.halo = glowHalo(bed, -1.4, 0.8, -2.4, '#ffc870', 1.6, 0.6);
  const win = add(pl(1.4, 1.1), new THREE.MeshBasicMaterial({ map: ctex(cv(256, 200, (g, w, h) => { g.fillStyle = '#0c1430'; g.fillRect(0, 0, w, h); g.fillStyle = '#f4f0d8'; g.beginPath(); g.arc(190, 52, 22, 0, 7); g.fill(); g.fillStyle = '#0c1430'; g.beginPath(); g.arc(180, 46, 20, 0, 7); g.fill(); g.strokeStyle = '#3a2a20'; g.lineWidth = 10; g.strokeRect(0, 0, w, h); g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.stroke(); })) }), 3.38, 1.8, -0.6, bed, { cast: false }); win.rotation.y = -Math.PI / 2; win.userData.ndSkip = true;
  // poster + shelf so the wall reads as a real kid's/teen's room
  add(pl(0.7, 0.9), toon({ color: '#c84a3a' }), 1.6, 1.8, -2.89, bed, { cast: false });
  add(tbox(1.2, 0.05, 0.25, 1), wood, 0.2, 1.5, -2.85, bed); for (let k = 0; k < 5; k++) add(tbox(0.08, 0.28, 0.2, 1), toon({ color: ['#c8a040', '#3a8a6a', '#a04a6a', '#4a6ab0', '#e8e4dc'][k] }), -0.2 + k * 0.12, 1.67, -2.85, bed);
}
// ---------------- surgery corner in the cell: steel table, lamp, tool tray, ECG monitor, doctor's bag ----------------
const surg = new THREE.Group(); surg.position.set(1.4, 0, -1.6); cell.add(surg);
{ const st = toon({ color: '#9aa4ae' }), dk = toon({ color: '#3a3e44' });
  add(tbox(2.0, 0.08, 0.8, 1), st, 0, 0.86, 0, surg); for (const x of [-0.9, 0.9]) for (const z of [-0.32, 0.32]) add(tbox(0.06, 0.84, 0.06, 1), dk, x, 0.42, z, surg);
  add(new THREE.CylinderGeometry(0.02, 0.02, 1.6, 6), dk, 0, 4.2, 0, surg); const shade = add(new THREE.CylinderGeometry(0.12, 0.38, 0.25, 14, 1, true), toon({ color: '#d8dce0', side: THREE.DoubleSide }), 0, 3.35, 0, surg);
  surg.userData.lampM = new THREE.MeshBasicMaterial({ color: '#fff6d8' }); add(new THREE.CircleGeometry(0.3, 16), surg.userData.lampM, 0, 3.23, 0, surg, { cast: false }).rotation.x = Math.PI / 2;
  glowHalo(surg, 0, 3.1, 0, '#fff0c0', 1.6, 0.5);
  add(tbox(0.6, 0.05, 0.4, 1), st, 1.45, 1.0, 0.2, surg); add(tbox(0.04, 0.98, 0.04, 1), dk, 1.45, 0.49, 0.2, surg);
  for (let k = 0; k < 5; k++) { const t = add(tbox(0.03, 0.02, 0.22, 1), toon({ color: '#e8eef4' }), 1.27 + k * 0.08, 1.04, 0.2, surg); t.rotation.y = 0.2 * (k - 2); }
}
const ecgC = document.createElement('canvas'); ecgC.width = 256; ecgC.height = 160; const ecgG = ecgC.getContext('2d');
const ecgT = new THREE.CanvasTexture(ecgC); ecgT.colorSpace = THREE.SRGBColorSpace;
const ecg = new THREE.Group(); ecg.position.set(3.4, 0, -2.6); cell.add(ecg);
{ const dk = toon({ color: '#2a2e34' }); add(tbox(0.06, 1.5, 0.06, 1), dk, 0, 0.75, 0, ecg); add(tbox(0.7, 0.5, 0.12, 1), dk, 0, 1.7, 0, ecg);
  const scr = add(pl(0.6, 0.4), new THREE.MeshBasicMaterial({ map: ecgT }), 0, 1.7, 0.065, ecg, { cast: false }); scr.userData.ndSkip = true; ecg.rotation.y = -0.6; }
let ecgKey = '';
const drawEcg = (f, flat) => { const key = (flat ? 'F' : 'B') + (Math.floor(f / 2)); if (key === ecgKey) return; ecgKey = key; const g = ecgG;
  g.fillStyle = '#04140a'; g.fillRect(0, 0, 256, 160); g.strokeStyle = 'rgba(60,200,90,.15)'; g.lineWidth = 1; for (let x = 0; x < 256; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 160); g.stroke(); }
  g.strokeStyle = flat ? '#ff4a3a' : '#5aff7a'; g.lineWidth = 4; g.beginPath();
  for (let x = 0; x < 256; x++) { const ph = ((x + f * 4) % 96); let y = 80; if (!flat) { if (ph > 40 && ph < 46) y = 80 - (ph - 40) * 12; else if (ph >= 46 && ph < 52) y = 8 + (ph - 46) * 22; else if (ph >= 52 && ph < 56) y = 140 - (ph - 52) * 15; }
    x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
  g.fillStyle = flat ? '#ff4a3a' : '#5aff7a'; g.font = 'bold 26px sans-serif'; g.fillText(flat ? '0' : '72', 200, 30); ecgT.needsUpdate = true; };
// the doctor's black bag (open/closed)
const bag = new THREE.Group(); bag.position.set(2.9, 1.03, -1.4); cell.add(bag);
{ const lm = toon({ color: '#2a1e16' }); add(tbox(0.42, 0.24, 0.2, 1), lm, 0, 0.12, 0, bag); bag.userData.lidL = add(tbox(0.42, 0.04, 0.1, 1), lm, 0, 0.25, -0.05, bag); bag.userData.lidR = add(tbox(0.42, 0.04, 0.1, 1), lm, 0, 0.25, 0.05, bag);
  add(new THREE.TorusGeometry(0.07, 0.015, 6, 12, Math.PI), toon({ color: '#b8a070' }), 0, 0.27, 0, bag); }
// height ruler (1.9 m) beside the doctor
const rulerT = ctex(cv(128, 1024, (g, w, h) => { g.fillStyle = '#f2c230'; g.fillRect(0, 0, w, h); g.fillStyle = '#1a1a1a'; for (let i = 0; i <= 20; i++) { const y = h - i * h / 20; g.fillRect(0, y - 3, i % 5 ? 50 : 90, 6); } g.font = 'bold 44px sans-serif'; g.save(); g.translate(108, h / 2); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.fillText('2 m', 0, 0); g.restore(); }));
const ruler = add(pl(0.16, 2.0), new THREE.MeshBasicMaterial({ map: rulerT, transparent: true }), -0.75, 1.0, 0.2, cell, { cast: false }); ruler.userData.ndSkip = true;
const tag19 = add(pl(0.7, 0.3), new THREE.MeshBasicMaterial({ map: ctex(cv(256, 110, (g, w, h) => { g.fillStyle = '#f2c230'; g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 20); g.fill(); g.fillStyle = '#1a1a1a'; g.font = 'bold 70px sans-serif'; g.textAlign = 'center'; g.fillText('1.9 m', w / 2, 80); })), transparent: true }), -0.75, 2.12, 0.22, cell, { cast: false }); tag19.userData.ndSkip = true;
// ---------------- interview room (x = -60) ----------------
const room = new THREE.Group(); room.position.set(-60, 0, 0); world.add(room);
{ const wm = toon({ map: ctex(concrete(91, '#8a9098'), 2, 1) });
  add(tbox(8, 0.1, 8, 2), toon({ map: ctex(concrete(93, '#4a4e54'), 3, 3) }), 0, -0.05, 0, room, { cast: false });
  add(tbox(8, 3.2, 0.2, 2), wm, 0, 1.6, -3, room); add(tbox(0.2, 3.2, 8, 2), wm, -3.5, 1.6, 1, room); add(tbox(0.2, 3.2, 8, 2), wm, 3.5, 1.6, 1, room); add(tbox(8, 0.1, 8, 2), MC.ceil, 0, 3.25, 1, room, { cast: false });
  add(pl(2.4, 1.0), new THREE.MeshBasicMaterial({ color: '#1a2230' }), 0, 1.8, -2.89, room, { cast: false });   // one-way mirror
  add(pl(1.2, 0.5), new THREE.MeshToonMaterial({ gradientMap: grad, map: stencil('SCP-049', 'EUCLID') }), -2.2, 2.3, -2.89, room, { cast: false });
  const tm = toon({ color: '#c8ccd0' }), dk = toon({ color: '#3a3e44' });
  add(tbox(1.6, 0.06, 0.9, 1), tm, 0, 0.76, 0, room); for (const x of [-0.75, 0.75]) for (const z of [-0.4, 0.4]) add(tbox(0.05, 0.74, 0.05, 1), dk, x, 0.37, z, room);
  add(tbox(0.3, 0.02, 0.4, 1), toon({ color: '#f4f0e4' }), 0.35, 0.8, 0.15, room); add(tbox(0.18, 0.04, 0.12, 1), dk, -0.4, 0.81, 0.1, room);
  for (let z = -1.5; z < 3; z += 2.2) tube(room, 0, 3.17, z, 1.4);
}
// ---------------- pestilence haze: sickly green motes that hover around "infected" people ----------------
const miasma = []; { const r = RNG(77); for (let i = 0; i < 60; i++) { const m = add(new THREE.SphereGeometry(0.04 + r() * 0.05, 6, 5), new THREE.MeshBasicMaterial({ color: '#8adf5a', transparent: true, opacity: 0.55, depthWrite: false }), 0, -50, 0, world, { cast: false }); m.userData = { ...m.userData, ndSkip: true, a: r() * 6.28, r: 0.25 + r() * 0.35, h: 0.3 + r() * 1.6, s: 0.5 + r(), g: i % 6 }; miasma.push(m); } }
// ---------------- SCP-049 "the Plague Doctor" (original cartoon design): tall, black robe + hood, white beaked mask ----------------
const doc = { root: new THREE.Group() }; world.add(doc.root);
{ const robe = toon({ color: '#1c1a20' }), robeL = toon({ color: '#2c2a32' }), mask = toon({ color: '#eee8dc' }), glove = toon({ color: '#141214' }), lens = new THREE.MeshBasicMaterial({ color: '#0a0c10' });
  const seg = (len, r0, r1, mat, parent) => { const g = new THREE.Group(); parent.add(g); add(new THREE.CylinderGeometry(r1, r0, len, 10), mat, 0, -len / 2, 0, g); return g; };
  const hips = new THREE.Group(); hips.position.y = 1.0; doc.root.add(hips); doc.hips = hips;
  // long robe skirt (cone to the floor) that sways while walking
  doc.skirt = add(new THREE.CylinderGeometry(0.2, 0.42, 1.0, 14, 1, true), toon({ color: '#1c1a20', side: THREE.DoubleSide }), 0, -0.5, 0, hips);
  const spine = new THREE.Group(); hips.add(spine); doc.spine = spine;
  add(new THREE.CylinderGeometry(0.21, 0.2, 0.42, 12), robe, 0, 0.21, 0, spine);
  const chest = new THREE.Group(); chest.position.y = 0.42; spine.add(chest); doc.chest = chest;
  add(new THREE.CylinderGeometry(0.24, 0.21, 0.36, 12), robe, 0, 0.18, 0, chest);
  add(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6), toon({ color: '#3a2a20' }), -0.08, 0.1, 0.2, chest).rotation.z = 0.7;       // belt strap
  for (let k = 0; k < 4; k++) add(new THREE.SphereGeometry(0.018, 6, 5), toon({ color: '#b8a070' }), 0, 0.33 - k * 0.1, 0.225, chest);   // buttons
  // cape over the shoulders
  add(new THREE.CylinderGeometry(0.16, 0.34, 0.3, 14), robeL, 0, 0.3, -0.01, chest);
  const neck = new THREE.Group(); neck.position.y = 0.4; chest.add(neck); doc.neck = neck;
  const head = new THREE.Group(); head.position.y = 0.05; neck.add(head); doc.head = head;
  add(new THREE.SphereGeometry(0.17, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.7), robeL, 0, 0.16, -0.02, head).scale.set(1, 1.15, 1.05);   // hood
  add(new THREE.SphereGeometry(0.135, 16, 12), mask, 0, 0.14, 0.04, head).scale.set(0.95, 1.05, 0.9);
  const beak = add(new THREE.ConeGeometry(0.075, 0.36, 12), mask, 0, 0.07, 0.27, head); beak.rotation.x = Math.PI / 2 + 0.35;
  for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 14), toon({ color: '#8a7050' }), s * 0.058, 0.18, 0.15, head).rotation.x = Math.PI / 2;
    const e = add(new THREE.CircleGeometry(0.036, 14), lens, s * 0.058, 0.18, 0.167, head, { cast: false }); e.userData.ndSkip = true; }
  doc.eyeM = new THREE.MeshBasicMaterial({ color: '#c8ffd0', transparent: true, opacity: 0 });
  for (const s of [-1, 1]) { const g = add(new THREE.CircleGeometry(0.014, 10), doc.eyeM, s * 0.058, 0.18, 0.169, head, { cast: false }); g.userData.ndSkip = true; }
  const arm = (s) => { const sh = new THREE.Group(); sh.position.set(s * 0.26, 0.3, 0); chest.add(sh);
    const up = seg(0.36, 0.07, 0.08, robe, sh); const el = new THREE.Group(); el.position.y = -0.36; up.add(el);
    const lo = seg(0.32, 0.075, 0.06, robe, el); const hd = new THREE.Group(); hd.position.y = -0.32; lo.add(hd);
    add(new THREE.BoxGeometry(0.09, 0.12, 0.04), glove, 0, -0.06, 0, hd); for (let k = 0; k < 4; k++) add(new THREE.CylinderGeometry(0.011, 0.013, 0.1, 5), glove, -0.034 + k * 0.023, -0.16, 0, hd);
    return { sh, up, el, hd }; };
  doc.L = arm(1); doc.R = arm(-1);
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.11, 0.07, 0.26), glove, s * 0.1, 0.035, 0.05, doc.root);   // boots peeking out
}
// P = { x, z, ry, lean, bow, headX, headY, headZ, L:[shX, shZ, el, shY], R:[...], sway, eyes }
function docPose(P, f) {
  const d = (v, k) => (v === undefined ? k : v);
  doc.root.visible = (P.x ?? 400) < 300;
  doc.root.position.set(P.x ?? 400, P.y || 0, P.z || 0); doc.root.rotation.set(0, P.ry || 0, 0);
  doc.spine.rotation.set(d(P.lean, 0.02) + d(P.bow, 0), 0, d(P.side, 0)); doc.chest.rotation.set(0.04, d(P.twist, 0), 0);
  doc.neck.rotation.set(d(P.headX, 0.05), d(P.headY, 0), d(P.headZ, 0));
  const A = (a, v) => { a.sh.rotation.set(v[0], v[3] || 0, v[1]); a.el.rotation.set(v[2], 0, 0); a.hd.rotation.set(v[4] || 0, 0, 0); };
  A(doc.L, P.L || [0.05, 0.12, -0.25]); A(doc.R, P.R || [0.05, -0.12, -0.25]);
  const sw = d(P.sway, 0); doc.skirt.rotation.set(0.06 * Math.sin(sw), 0, 0.05 * Math.cos(sw));
  doc.eyeM.opacity = d(P.eyes, 0);
}
const LIT = [];

// clouds: painted billboards far away (no fog, no ink)
const clouds = [];
/** beauty cloud: overlapping puffs on a soft flat base, white tops, cool shaded undersides, feathered edges */
const paintCloud = (g, r, W_, H_) => {
  const puffs = []; const n = 7 + Math.floor(r() * 5), base = H_ * 0.68;
  for (let k = 0; k < n; k++) { const t = (k + 0.5) / n, x = W_ * (0.14 + 0.72 * t) + (r() - 0.5) * 30, rad = (40 + r() * 55) * (1 - Math.abs(t - 0.5) * 0.9); puffs.push([x, base - rad * (0.35 + r() * 0.5), rad]); }
  puffs.push([W_ * 0.5 + (r() - 0.5) * 60, base - 110 - r() * 40, 70 + r() * 30]);
  const gr = g.createLinearGradient(0, base - 200, 0, base); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.55, '#f4f8ff'); gr.addColorStop(1, '#c4d2e8');
  g.filter = 'blur(4px)'; g.fillStyle = gr; g.beginPath(); for (const [x, y, rad] of puffs) { g.moveTo(x + rad, y); g.arc(x, y, rad, 0, Math.PI * 2); } g.rect(W_ * 0.12, base - 30, W_ * 0.76, 30); g.fill();
  g.filter = 'none'; g.globalCompositeOperation = 'source-atop';
  for (const [x, y, rad] of puffs) { const rg = g.createRadialGradient(x - rad * 0.3, y - rad * 0.45, rad * 0.1, x, y, rad * 1.05); rg.addColorStop(0, 'rgba(255,255,255,.95)'); rg.addColorStop(0.6, 'rgba(255,255,255,.25)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(x - rad * 1.2, y - rad * 1.2, rad * 2.4, rad * 2.4); }
  g.globalCompositeOperation = 'source-over';
};
{ const r = P.rng(90);
  for (let i = 0; i < 14; i++) {
    const c = document.createElement('canvas'); c.width = 600; c.height = 400;
    if (BEAUTY) paintCloud(c.getContext('2d'), r, 600, 400);   // v5.13: soft, shaded cumulus
    else { const pen = new T.Pen(c.getContext('2d')); pen.ol = 0; pen.g.translate(300, 200); pen.g.scale(1.4, 1.2); pen.g.translate(-300, -200); T.fxCloud(pen, i + 1); }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.667), new THREE.MeshBasicMaterial({ map: P.tex(c), transparent: true, fog: false, depthWrite: false }));
    const a = r() * Math.PI * 2, d = 650 + r() * 250; m.position.set(Math.cos(a) * d, 120 + r() * 160, Math.sin(a) * d); m.scale.setScalar(160 + r() * 140);
    m.userData.ndSkip = true; m.renderOrder = -1; scene.add(m); clouds.push(m);
  } }

// ---------- beauty: ground scatter (grass tufts, flowers, pebbles, shells) on meshes tagged userData.scatter = [{ kind, n, area: [x0, x1, z0, z1] }] ----------
if (BEAUTY && typeof world !== 'undefined') {
  const targets = []; scene.updateMatrixWorld(true);
  world.traverse((o) => { if (o.isMesh && o.userData.scatter) targets.push(o); });
  if (targets.length) {
    const blockers = []; world.traverse((o) => { if (o.isMesh && o.visible && !o.userData.ndSkip && !o.material?.transparent) blockers.push(o); });
    const ray = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), from = new THREE.Vector3(), rnd = P.rng(777), nrm = new THREE.Vector3();
    const KIND = { grass: [], flower: [], pebble: [], shell: [] };
    for (const t of targets) for (const sc of [].concat(t.userData.scatter)) {
      const bb = new THREE.Box3().setFromObject(t), [x0, x1, z0, z1] = sc.area || [bb.min.x, bb.max.x, bb.min.z, bb.max.z];
      let cx = 0, cz = 0;
      for (let i = 0, tries = 0; i < sc.n && tries < sc.n * 4; tries++) {
        // grass grows in clumps: half the samples land near the previous one
        let x, z; if (sc.kind === 'grass' && i > 0 && rnd() < 0.55) { x = cx + (rnd() - 0.5) * 1.6; z = cz + (rnd() - 0.5) * 1.6; } else { x = x0 + rnd() * (x1 - x0); z = z0 + rnd() * (z1 - z0); }
        from.set(x, bb.max.y + 30, z); ray.set(from, down); const hit = ray.intersectObjects(blockers, false)[0];
        if (!hit || hit.object !== t) continue;
        nrm.copy(hit.face ? hit.face.normal : down).transformDirection(t.matrixWorld); if (hit.face && nrm.y < 0.7) continue;
        KIND[sc.kind].push({ p: hit.point.clone(), s: 0.65 + rnd() * 0.75, ry: rnd() * 6.2832, c: rnd() }); cx = x; cz = z; i++;
      }
    }
    const blades = (n, hMin, hMax, base, tip, spread) => { const pos = [], col = [], cb = new THREE.Color(base), ct = new THREE.Color(tip);
      for (let i = 0; i < n; i++) { const a = rnd() * 6.2832, r = rnd() * spread, h = hMin + rnd() * (hMax - hMin), w = 0.022 + rnd() * 0.018, bx = Math.cos(a) * r, bz = Math.sin(a) * r, la = a + (rnd() - 0.5), lean = 0.05 + rnd() * 0.1;
        const px = -Math.sin(la) * w, pz = Math.cos(la) * w; pos.push(bx - px, 0, bz - pz, bx + px, 0, bz + pz, bx + Math.cos(la) * lean, h, bz + Math.sin(la) * lean);
        const k = 0.85 + rnd() * 0.3; col.push(cb.r * k, cb.g * k, cb.b * k, cb.r * k, cb.g * k, cb.b * k, ct.r * k, ct.g * k, ct.b * k); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); return g; };
    const inst = (geo, mat, list, colors, lift = 0, sy = 1) => { if (!list.length) return null; const m = new THREE.InstancedMesh(geo, mat, list.length), M4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
      list.forEach((o, i) => { e.set(0, o.ry, 0); q.setFromEuler(e); M4.compose(o.p.clone().setY(o.p.y + lift), q, new THREE.Vector3(o.s, o.s * sy, o.s)); m.setMatrixAt(i, M4); if (colors) m.setColorAt(i, c.set(colors[Math.floor(o.c * colors.length) % colors.length])); });
      m.userData.ndSkip = true; m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; world.add(m); SCATTER.push(m); return m; };
    inst(blades(7, 0.18, 0.42, '#2f6a26', '#a8d860', 0.09), toon({ vertexColors: true, side: THREE.DoubleSide }), KIND.grass, ['#ffffff', '#f0ffd8', '#e4f0c0', '#ffffff', '#d8eab0']);
    inst(blades(3, 0.2, 0.3, '#2f6a26', '#6aa040', 0.03), toon({ vertexColors: true, side: THREE.DoubleSide }), KIND.flower);
    inst(new THREE.IcosahedronGeometry(0.05, 0), toon({}), KIND.flower, ['#ffffff', '#ffd23a', '#ff7aa8', '#ff5a4a', '#c8a0ff', '#ffffff'], 0.27);
    inst(new THREE.IcosahedronGeometry(0.07, 0), toon({}), KIND.pebble, ['#b8ab98', '#8f8a84', '#d8cbb0', '#a49280', '#ece0c8'], 0.01, 0.45);
    inst(new THREE.ConeGeometry(0.045, 0.09, 7).rotateZ(Math.PI / 2), toon({}), KIND.shell, ['#fff2e4', '#ffd8d0', '#f4e0c0', '#ffffff'], 0.02, 0.7);
  }
}

// ---------- helmet prop (3D) ----------
const helmet = new THREE.Group(); scene.add(helmet); helmet.visible = false;
{
  const inGeo = new THREE.SphereGeometry(0.98, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2);
  const uv = inGeo.attributes.uv, pos = inGeo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 - pos.getX(i) / 2.1, 0.5 - pos.getZ(i) / 2.1);
  add(inGeo, M.helmIn, 0, 0, 0, helmet);
  add(new THREE.SphereGeometry(1.0, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), M.helmOut, 0, 0, 0, helmet);
  const band = add(new THREE.TorusGeometry(1.0, 0.07, 8, 48), toon({ color: '#a88a4a' }), 0, 0.02, 0, helmet); band.rotation.x = Math.PI / 2;
  const crest = add(new THREE.CylinderGeometry(1.3, 1.3, 0.22, 32, 1, false, 0, Math.PI), toon({ color: '#8d4b3f' }), 0, 0.95, 0, helmet);
  crest.rotation.z = Math.PI / 2; crest.rotation.y = Math.PI / 2; crest.scale.set(1, 1, 0.6);
}

// ---------- cards ----------
const CW = 2000, CH = 2000, CM = 2.25; // canvas px, card height in metres. v5.8: cards are 1000x1000 design units (the 600-wide figure sits in the middle, +200) so swung weapons and FX are not cut at the card edge
const cardGeo = new THREE.PlaneGeometry(CM * 1.0, CM); cardGeo.translate(0, CM / 2 - CM * 0.025, 0);
const blobTex = P.tex(P.radial('20,14,30', 0.6));
class Card {
  constructor(scale = 1) {
    [this.c, this.g] = (() => { const c = document.createElement('canvas'); c.width = CW; c.height = CH; return [c, c.getContext('2d')]; })();
    this.t = new THREE.CanvasTexture(this.c); this.t.colorSpace = THREE.SRGBColorSpace; this.t.anisotropy = 4;
    this.mat = new THREE.MeshBasicMaterial({ map: this.t, transparent: true, alphaTest: 0.02, side: THREE.DoubleSide, fog: true });
    this.mesh = new THREE.Mesh(cardGeo, this.mat); this.mesh.userData.nd = cardNd(this.t); this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.t, alphaTest: 0.5 });
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, fog: true }));
    this.blob.rotation.x = -Math.PI / 2; this.blob.userData.ndSkip = true; this.blob.renderOrder = 1;
    scene.add(this.mesh); scene.add(this.blob); this.key = ''; this.mesh.visible = this.blob.visible = false;
  }
  draw(key, fn) {
    if (key === this.key) return; this.key = key;
    const g = this.g; g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, CW, CH); g.setTransform(CH / 1000, 0, 0, CH / 1000, 200 * CH / 1000, 0);
    const p = new T.Pen(g); fn(p); this.t.needsUpdate = true;
  }
}
const cards = []; const getCard = (i) => cards[i] || (cards[i] = new Card());

// ---------- render targets & post ----------
const rtColor = new THREE.WebGLRenderTarget(W, H, { samples: 4, type: THREE.HalfFloatType });
const rtNd = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const rtInk = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType });
const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), fsGeo = new THREE.PlaneGeometry(2, 2);
const fs = (mat) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(fsGeo, mat)); return s; };
const VS_FS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
// beauty targets: half-res AO (r = ambient occlusion, g = depth), quarter + eighth res bloom
const hw = Math.max(1, Math.round(W / 2)), hh = Math.max(1, Math.round(H / 2));
const rtAO = new THREE.WebGLRenderTarget(hw, hh, { type: THREE.HalfFloatType }), rtAO2 = new THREE.WebGLRenderTarget(hw, hh, { type: THREE.HalfFloatType });
const qw = Math.max(1, Math.round(W / 4)), qh = Math.max(1, Math.round(H / 4)), ew = Math.max(1, Math.round(W / 8)), eh = Math.max(1, Math.round(H / 8));
const rtB1 = new THREE.WebGLRenderTarget(qw, qh, { type: THREE.HalfFloatType }), rtB2 = new THREE.WebGLRenderTarget(qw, qh, { type: THREE.HalfFloatType });
const rtC1 = new THREE.WebGLRenderTarget(ew, eh, { type: THREE.HalfFloatType }), rtC2 = new THREE.WebGLRenderTarget(ew, eh, { type: THREE.HalfFloatType });
// screen-space ambient occlusion from the normal+depth pass (cards occlude the ground but get no AO themselves; sky = no occluder)
const aoU = { nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, tanH: { value: new THREE.Vector2(1, 1) }, R: { value: 0.7 } };
const aoScene = fs(new THREE.ShaderMaterial({ uniforms: aoU, vertexShader: VS_FS,
  fragmentShader: `uniform sampler2D nd; uniform vec2 res, tanH; uniform float R; varying vec2 vUv;
  vec3 vpos(vec2 uv, float d){ return vec3((uv*2.-1.)*tanH*d, -d); }
  float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898,78.233)))*43758.5453); }
  void main(){
    vec4 c = texture2D(nd, vUv); float d = c.a;
    if (d <= 0. || dot(c.rgb,c.rgb) < .01 || d > 160.) { gl_FragColor = vec4(1., d, 0., 1.); return; }
    vec3 n = normalize(c.rgb*2.-1.); vec3 P = vpos(vUv, d);
    float rUv = min(R/(2.*tanH.y*d), 110./res.y);
    if (rUv*res.y < 1.5) { gl_FragColor = vec4(1., d, 0., 1.); return; }
    float asp = res.x/res.y, a0 = hash(gl_FragCoord.xy)*6.2832, occ = 0., R2 = R*R;
    for (int i=0;i<16;i++){ float t = (float(i)+.5)/16.; float a = a0 + t*7.*6.2832;
      vec2 o = vec2(cos(a)/asp, sin(a))*rUv*t; vec4 s = texture2D(nd, vUv+o); if (s.a <= 0.) continue;
      vec3 v = vpos(vUv+o, s.a) - P; float vv = dot(v,v); if (vv > R2) continue;
      occ += max(dot(v, n)/sqrt(vv + 1e-5) - .14, 0.) * (1. - vv/R2); }
    float A = clamp(1. - occ*2.4/16., 0., 1.);
    gl_FragColor = vec4(mix(A, 1., smoothstep(70., 160., d)), d, 0., 1.); }` }));
const aoBU = { src: { value: null }, dir: { value: new THREE.Vector2() } };
const aoBlurScene = fs(new THREE.ShaderMaterial({ uniforms: aoBU, vertexShader: VS_FS,
  fragmentShader: `uniform sampler2D src; uniform vec2 dir; varying vec2 vUv;
  void main(){ vec2 c0 = texture2D(src, vUv).rg; float d0 = c0.g, sum = c0.r, ws = 1.;
    for (int i=-4;i<=4;i++){ if (i==0) continue; vec2 s = texture2D(src, vUv + dir*float(i)).rg;
      float w = exp(-float(i*i)/9.) * (d0 > 0. ? max(0., 1. - abs(s.g - d0)/(d0*.04 + .04)) : 1.); sum += s.r*w; ws += w; }
    gl_FragColor = vec4(sum/ws, d0, 0., 1.); }` }));
// bloom: soft-knee bright pass of the HDR colour, then separable gaussian blurs
const brU = { col: { value: rtColor.texture }, res: { value: new THREE.Vector2(W, H) }, T: { value: 0.9 }, knee: { value: 0.35 } };
const brightScene = fs(new THREE.ShaderMaterial({ uniforms: brU, vertexShader: VS_FS,
  fragmentShader: `uniform sampler2D col; uniform vec2 res; uniform float T, knee; varying vec2 vUv;
  void main(){ vec2 t = 1./res; vec3 c = (texture2D(col, vUv+t*vec2(-1.,-1.)).rgb + texture2D(col, vUv+t*vec2(1.,-1.)).rgb + texture2D(col, vUv+t*vec2(-1.,1.)).rgb + texture2D(col, vUv+t*vec2(1.,1.)).rgb)*.25;
    if (any(isnan(c)) || any(isinf(c))) c = vec3(0.); c = min(max(c, 0.), vec3(64.));
    float br = max(c.r, max(c.g, c.b)); float s = clamp(br - T + knee, 0., 2.*knee); s = s*s/(4.*knee + 1e-4);
    gl_FragColor = vec4(c*max(s, br - T)/max(br, 1e-4), 1.); }` }));
const gU = { src: { value: null }, dir: { value: new THREE.Vector2() } };
const gaussScene = fs(new THREE.ShaderMaterial({ uniforms: gU, vertexShader: VS_FS,
  fragmentShader: `uniform sampler2D src; uniform vec2 dir; varying vec2 vUv;
  void main(){ vec3 c = texture2D(src, vUv).rgb*.227027;
    c += (texture2D(src, vUv+dir*1.3846).rgb + texture2D(src, vUv-dir*1.3846).rgb)*.316216;
    c += (texture2D(src, vUv+dir*3.2308).rgb + texture2D(src, vUv-dir*3.2308).rgb)*.070270;
    gl_FragColor = vec4(c, 1.); }` }));
const gauss = (src, dst, dx, dy) => { gU.src.value = src.texture; gU.dir.value.set(dx / src.width, dy / src.height); renderer.setRenderTarget(dst); renderer.render(gaussScene, fsCam); };
const inkU = { col: { value: rtColor.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, px: { value: 1.6 }, fogCol: { value: new THREE.Color() },
  sat: { value: 1.08 }, lift: { value: new THREE.Color(0, 0, 0) }, gain: { value: new THREE.Color(1, 1, 1) }, vig: { value: 0.22 }, flash: { value: 0 },
  beauty: { value: BEAUTY ? 1 : 0 }, aoT: { value: rtAO.texture }, aoK: { value: 0.8 }, aoCol: { value: new THREE.Color('#4a4466') }, bl1: { value: rtB1.texture }, bl2: { value: rtC1.texture },
  bloomK: { value: 0.35 }, vib: { value: 0.18 }, warm: { value: new THREE.Color(1.04, 1.0, 0.95) }, cool: { value: new THREE.Color(0.95, 0.98, 1.05) }, knee: { value: 0.78 }, far0: { value: 140 }, far1: { value: 520 } };
const inkScene = fs(new THREE.ShaderMaterial({ uniforms: inkU, vertexShader: VS_FS,
  fragmentShader: `uniform sampler2D col, nd, aoT, bl1, bl2; uniform vec2 res; uniform float px, sat, vig, flash, beauty, aoK, bloomK, vib, knee, far0, far1; uniform vec3 fogCol, lift, gain, aoCol, warm, cool; varying vec2 vUv;
  vec4 ndAt(vec2 o){ return texture2D(nd, vUv + o/res); }
  // v5.13: depth edges are tested against the plane through the pixel (1/depth is linear on screen), so ground and sea seen at a
  // grazing angle no longer turn into a black band near the horizon; sample offsets are whole pixels so opposite taps are symmetric.
  float edgeAt(float r){
    vec4 c = ndAt(vec2(0.)); if (dot(c.rgb,c.rgb) < .01) return 0.; float d = c.a; vec3 n = c.rgb*2.-1.; float w = 1./d;
    float e = 0.; float rr = r * clamp(7./d, .62, 1.25);
    for (int k=0;k<2;k++){
      float rad = k==0 ? rr : rr*.5, a0 = k==0 ? 0. : .39; vec4 S[8];
      for (int i=0;i<8;i++){ float a = float(i)*.785398 + a0; S[i] = ndAt(floor(vec2(cos(a), sin(a))*max(rad, 1.) + .5)); }
      for (int i=0;i<8;i++){
        vec4 s = S[i], so = S[i<4 ? i+4 : i-4]; float ds = s.a; bool card = dot(s.rgb,s.rgb) < .01;
        if (card && ds > 0.) continue;                        // character cards: never outlined by the world ink
        float ws = card ? 0. : 1./ds;                         // sky = infinitely far
        bool oOk = dot(so.rgb,so.rgb) >= .01 && so.a > 0.; float wo = oOk ? 1./so.a : w; if (abs(wo - w) > .9*w) wo = w;
        e = max(e, smoothstep(.006, .02, (2.*w - wo - ws)/w));             // farther than the plane predicts = near side of an edge
        if (!card && abs(ds-d)/d < .06) e = max(e, smoothstep(.88, .72, dot(n, s.rgb*2.-1.)) * .9); // crease
      }
    }
    return e * (1. - smoothstep(far0, far1, d)*(beauty > .5 ? 1. : .8));
  }
  void main(){
    vec3 c = texture2D(col, vUv).rgb; if (any(isnan(c)) || any(isinf(c))) c = vec3(0.);
    if (beauty > .5) { float A = texture2D(aoT, vUv).r; c *= mix(vec3(1.), aoCol, (1.-A)*aoK); }
    float e = edgeAt(px);
    c = mix(c, vec3(.012,.01,.014), e);
    if (flash < -0.5) c = vec3(e);
    if (beauty > .5) c += (texture2D(bl1, vUv).rgb + texture2D(bl2, vUv).rgb*.8) * bloomK;
    float l = dot(c, vec3(.299,.587,.114));
    float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)); float sv = beauty > .5 ? vib*(1. - clamp((mx-mn)/max(mx,1e-3), 0., 1.)) : 0.;
    c = mix(vec3(l), c, sat + sv);
    c = c*gain + lift;
    if (beauty > .5) { c *= mix(cool, warm, smoothstep(.05, .7, l)); vec3 t = max(c - knee, 0.); c = min(c, vec3(knee)) + (1.-knee)*(1.-exp(-t/(1.-knee))); }
    vec2 q = vUv-.5; c *= 1. - vig*dot(q*vec2(1.,.75), q*vec2(1.,.75))*2.2;
    c = mix(c, vec3(1.), flash);
    gl_FragColor = vec4(c,1.); }` }));
const dofU = { src: { value: rtInk.texture }, nd: { value: rtNd.texture }, res: { value: new THREE.Vector2(W, H) }, focus: { value: 5 }, cinf: { value: 0 }, near: { value: 1 } };
const dofScene = fs(new THREE.ShaderMaterial({ uniforms: dofU, vertexShader: VS_FS,
  fragmentShader: `uniform sampler2D src, nd; uniform vec2 res; uniform float focus, cinf, near; varying vec2 vUv;
  float coc(vec2 uv){ float d = texture2D(nd, uv).a; if (d <= 0.) d = 2000.; float k = 1. - focus/d; return k > 0. ? cinf*k : min(-k*cinf*near, cinf*1.4); }
  void main(){
    float c0 = coc(vUv);
    if (cinf < .5 || c0 < .6) { gl_FragColor = linearToOutputTexel(vec4(texture2D(src, vUv).rgb, 1.)); return; }
    vec3 acc = vec3(0.); float wsum = 0.;
    for (int i=0;i<48;i++){ float fi = float(i); float r = sqrt((fi+.5)/48.); float a = fi*2.39996;
      vec2 o = vec2(cos(a), sin(a))*r*c0/res; float cs = coc(vUv+o);
      float w = smoothstep(r*c0-1.5, r*c0+.5, cs + .5);
      acc += texture2D(src, vUv+o).rgb*w; wsum += w; }
    gl_FragColor = linearToOutputTexel(vec4(acc/max(wsum,1e-3), 1.)); }` }));
// final copy with sRGB handled by the renderer output (we render to screen with linear->sRGB in the shader chunk)
dofScene.children[0].material.toneMapped = false;

// ---------- per-frame state ----------
const tmpV = new THREE.Vector3();
function applyLight(L, f) {
  hemi.color.set(L.sky); hemi.groundColor.set(L.ground); hemi.intensity = L.hemi;
  sun.color.set(L.sun); sun.intensity = L.sunI;
  scene.fog.color.set(L.fog); scene.fog.near = L.fogNear; scene.fog.far = L.fogFar;
  skyU.top.value.set(L.skyTop); skyU.hor.value.set(L.skyHor); skyU.sunCol.value.set(L.sunDisc || '#000'); skyU.sunSize.value = L.sunSize || 0;
  inkU.sat.value = L.sat; inkU.gain.value.set(L.gain || '#ffffff'); inkU.lift.value.set(L.lift || '#000000');
  waterU.deep.value.set(L.waterDeep); waterU.shal.value.set(L.waterShal); waterU.glint.value.set(L.glint); if (waterU.sunI) waterU.sunI.value = L.sunI;
  // beauty defaults follow the light: dark skies (night, interiors) get stronger, lower-threshold bloom so lamps glow
  const dark = new THREE.Color(L.skyTop).getHSL({}).l < 0.22;
  skyU.glowCol.value.set(L.sun); skyU.glowK.value = BEAUTY ? (L.halo ?? (dark ? 0.12 : 0.3)) : 0;
  inkU.aoK.value = L.ao ?? 0.8; inkU.aoCol.value.set(L.aoCol || (dark ? '#2e3458' : '#4a4466')); aoU.R.value = L.aoR ?? 0.7;
  inkU.bloomK.value = L.bloom ?? (dark ? 0.85 : 0.3); brU.T.value = L.bloomT ?? (dark ? 0.55 : 0.92);
  inkU.vib.value = L.vib ?? 0.18; inkU.warm.value.set(L.warm || '#fff4ea'); inkU.cool.value.set(L.cool || (dark ? '#e6ecff' : '#f0f6ff'));
  inkU.warm.value.multiplyScalar(1.04); inkU.cool.value.multiplyScalar(1.02);
  if (BEAUTY) {
    // characters take a little of the light's colour and level, clouds take the sky's, exteriors get a touch more aerial haze
    if (L.cardTint) cardTint.set(L.cardTint); else cardTint.set('#ffffff').lerp(new THREE.Color(L.sun), 0.28).multiplyScalar(Math.min(1, 0.55 + 0.18 * (L.sunI ?? 2.5)));
    const cc = new THREE.Color(L.cloud || L.skyHor).lerp(new THREE.Color('#ffffff'), L.cloud ? 0 : (dark ? 0.1 : 0.8)); for (const c of clouds) c.material.color.copy(cc);
    if (L.fogFar > 450) { const hz = L.haze ?? 1; scene.fog.near = L.fogNear * (1 - 0.45 * hz); scene.fog.far = L.fogFar * (1 - 0.2 * hz); }
  } else cardTint.set('#ffffff');
}
function placeSun(L, focus) {
  // sun direction from azimuth/elevation in world space
  const az = rx(L.az), el = rx(L.el); tmpV.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
  skyU.sunDir.value.copy(tmpV);
  sun.position.copy(focus).addScaledVector(tmpV, 80); sun.target.position.copy(focus);
  const ext = L.shadowExt || 30, sc = sun.shadow.camera; sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext; sc.near = 1; sc.far = 200; sc.updateProjectionMatrix();
}

function worldState(S, f) {
  docPose(S.doc || { x: 400 }, f);
  ruler.visible = !!S.ruler; tag19.visible = !!S.ruler; if (S.ruler) { const v = S.ruler; ruler.scale.y = Math.max(0.01, v); ruler.position.y = v * 1.0; tag19.material.opacity = Math.min(1, v * 1.5); tag19.material.transparent = true; }
  drawEcg(f, !!S.flat);
  bag.userData.lidL.rotation.x = -(S.bagOpen || 0) * 1.2; bag.userData.lidR.rotation.x = (S.bagOpen || 0) * 1.2;
  const M = S.mias || []; // list of {x,y,z,k} centres
  miasma.forEach((m, i) => { const u = m.userData, c = M[u.g % Math.max(1, M.length)]; if (!c || !(c.k > 0.01)) { m.position.y = -50; return; }
    const a = u.a + f * 0.03 * u.s; m.position.set(c.x + Math.cos(a) * u.r, c.y + u.h * 0.9 + 0.08 * Math.sin(f * 0.05 + u.a), c.z + Math.sin(a) * u.r); m.material.opacity = 0.55 * c.k; m.scale.setScalar(0.6 + 0.4 * c.k); });
  const k = S.lamp ?? 1;
  for (const l of lamps) l.material.color.setRGB(0.12 + 0.86 * k, 0.12 + 0.88 * k, 0.14 + 0.9 * k);
  for (const h of lampHalo) h.visible = k > 0.4;
  const bl = S.bedLamp ?? 1; bed.userData.bulb.material.color.setRGB(0.2 + 0.8 * bl, 0.16 + 0.68 * bl, 0.1 + 0.46 * bl); if (bed.userData.halo) bed.userData.halo.visible = bl > 0.4;
  hall.userData.red.material.color.setRGB(0.5 + 0.5 * (0.5 + 0.5 * Math.sin(f * 0.35)), 0.15, 0.1);
  for (const cl of clouds) cl.visible = false;
  waterU.t.value = f / 30;
}

function drawActors(list, cam) {
  cards.forEach((c) => { c.mesh.visible = c.blob.visible = false; });
  list.forEach((a, i) => {
    const c = getCard(i);
    c.draw(a.key, a.draw);
    c.mesh.visible = true; c.mesh.position.set(a.x, a.y, a.z);
    const s = a.s || 1; c.mesh.scale.set(s * (a.flip ? -1 : 1), s, s);
    c.mesh.rotation.set(0, Math.atan2(cam.position.x - a.x, cam.position.z - a.z) + (a.yaw || 0), a.roll || 0);
    if (a.tint) c.mat.color.set(a.tint); else c.mat.color.copy(cardTint); c.mat.opacity = a.alpha ?? 1;
    c.mesh.castShadow = a.shadow !== false;
    c.mesh.renderOrder = a.order || 2;
    if (a.blob !== false && a.y < DECK + 0.5) { c.blob.visible = true; c.blob.position.set(a.x, (a.ground ?? DECK) + 0.02, a.z); c.blob.scale.set(0.95 * s, 0.6 * s, 1); }
  });
}

const helmetState = (h) => { return; return; return; return; return; return; return; return; return; return; return; return;
  helmet.visible = !!h; if (!h) return;
  helmet.position.set(h.x, h.y, h.z); helmet.rotation.set(h.rx || 0, h.ry || 0, h.rz || 0); helmet.scale.setScalar(h.s || 0.17);
};

const swapForNd = (on) => {
  scene.traverse((o) => {
    if (!o.isMesh) return;
    if (on) {
      o.userData.mat0 = o.material;
      if (o.userData.ndSkip) { o.userData.vis0 = o.visible; o.visible = false; return; }
      if (o === sky || o.userData.sky) { o.userData.vis0 = o.visible; o.visible = false; return; }
      o.material = o.userData.nd || ndMat;
    } else {
      o.material = o.userData.mat0; if (o.userData.vis0 !== undefined) { o.visible = o.userData.vis0; delete o.userData.vis0; }
    }
  });
};

window.renderFrame = (f) => {
  const S = shotAt(f), L = lightFor(S, f), C = camAt(f);
  applyLight(L, f);
  camera.position.set(...C.pos); camera.up.set(0, 1, 0); camera.lookAt(...C.look); camera.rotateZ(rx(C.roll || 0));
  camera.fov = C.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const W_ = worldAt(f); worldState(W_, f);
  placeSun(L, new THREE.Vector3(...(C.shadowAt || C.look)));
  drawActors([...actorsAt(f, T), ...fxAt(f, T)], camera);

  if (HALOS.length) { scene.updateMatrixWorld(); const q = new THREE.Quaternion(), A = new THREE.Vector3(), D = new THREE.Vector3();
    for (const h of HALOS) { const p = h.parent; if (!p) continue; A.copy(h.userData.anchor); p.localToWorld(A); D.copy(camera.position).sub(A); const dl = D.length();
      A.addScaledVector(D, Math.min(h.userData.push, dl * 0.5) / Math.max(dl, 1e-3)); p.worldToLocal(A); h.position.copy(A); p.getWorldQuaternion(q); h.quaternion.copy(q.invert().multiply(camera.quaternion)); } }
  sky.position.copy(camera.position);
  for (const c of clouds) c.quaternion.copy(camera.quaternion);
  // pass A: colour
  renderer.setRenderTarget(rtColor); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
  // pass B: normal + depth
  const fog = scene.fog; scene.fog = null; const sm = renderer.shadowMap.enabled; renderer.shadowMap.enabled = false; renderer.shadowMap.autoUpdate = false;
  swapForNd(true); renderer.setRenderTarget(rtNd); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, camera); swapForNd(false);
  scene.fog = fog; renderer.shadowMap.enabled = sm; renderer.shadowMap.autoUpdate = true;
  if (window.DEBUG_ND) { const dm = new THREE.MeshBasicMaterial({ map: rtNd.texture }); const ds = fs(dm); renderer.setRenderTarget(null); renderer.render(ds, fsCam); return true; }
  if (BEAUTY) {
    const th = Math.tan(rx(camera.fov / 2)); aoU.tanH.value.set(th * camera.aspect, th);
    renderer.setRenderTarget(rtAO); renderer.render(aoScene, fsCam);
    aoBU.src.value = rtAO.texture; aoBU.dir.value.set(1 / hw, 0); renderer.setRenderTarget(rtAO2); renderer.render(aoBlurScene, fsCam);
    aoBU.src.value = rtAO2.texture; aoBU.dir.value.set(0, 1 / hh); renderer.setRenderTarget(rtAO); renderer.render(aoBlurScene, fsCam);
    renderer.setRenderTarget(rtB1); renderer.render(brightScene, fsCam);
    gauss(rtB1, rtB2, 1, 0); gauss(rtB2, rtB1, 0, 1); gauss(rtB1, rtC2, 2, 0); gauss(rtC2, rtC1, 0, 1); gauss(rtC1, rtC2, 1.5, 0); gauss(rtC2, rtC1, 0, 1.5);
  }
  // ink + grade
  const D = dofAt(f);
  inkU.px.value = 2.5 * RS; inkU.flash.value = window.DEBUG_E ? -1 : (C.flash || 0); inkU.vig.value = L.vig ?? 0.22;
  renderer.setRenderTarget(rtInk); renderer.render(inkScene, fsCam);
  // lens
  dofU.focus.value = D.focus; dofU.cinf.value = D.cinf * RS; dofU.near.value = D.near ?? 1;
  renderer.setRenderTarget(null); renderer.render(dofScene, fsCam);
  return true;
};
window.TOTAL = TOTAL;
window.ready = true;
