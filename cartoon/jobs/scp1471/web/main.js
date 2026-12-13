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
  add(pl(2.2, 1.1), new THREE.MeshToonMaterial({ gradientMap: grad, map: stencilR('SCP-1471', 'EUCLID') }), 0, 3.6, -AW / 2 + 0.02, cell, { cast: false });
  for (const x of [-2.5, 2.5]) for (const z of [-2.5, 2.5]) tube(cell, x, AH - 0.08, z, 1.8);
}
// the steel crate + chair that rot when touched (S.rot 0..1)
const rotG = new THREE.Group(); rotG.position.set(1.6, 0, -1.4); cell.add(rotG);
const rotParts = []; { const sm = toon({ color: '#7a848e' });
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const b = add(tbox(0.4, 0.4, 0.8, 1), sm.clone(), -0.4 + i * 0.4, 0.2 + j * 0.4, 0, rotG); b.userData.home = b.position.clone(); b.userData.k = (i * 5 + j * 3) % 7 / 7; rotParts.push(b); } }
const dust = []; { const r = RNG(31); for (let i = 0; i < 40; i++) { const m = add(new THREE.IcosahedronGeometry(0.05 + r() * 0.06, 0), toon({ color: '#4a3424' }), 0, -50, 0, cell, { cast: false }); m.userData.d = [(r() - 0.5) * 1.4, r() * 1.2, (r() - 0.5) * 1.0, r()]; dust.push(m); } }
const stFloorCell = mkStain(cell, -1.2, 0.012, 0.6, 0, -Math.PI / 2, 2.6, 3);
const stWallCell = mkStain(cell, -AW / 2 + 0.03, 1.4, -0.8, Math.PI / 2, 0, 2.8, 7, 1);
const stBackCell = mkStain(cell, 1.2, 1.5, -AW / 2 + 0.03, 0, 0, 2.6, 11, 1);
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
  add(pl(1.3, 0.65), new THREE.MeshToonMaterial({ gradientMap: grad, map: stencil('SCP-1471', 'EUCLID') }), 0, 1.35, -L + 0.17, hall, { cast: false });
  add(pl(1.9, 0.18), new THREE.MeshToonMaterial({ gradientMap: grad, map: stripes }), 0, 2.72, -L + 0.17, hall, { cast: false });
  const redM = new THREE.MeshBasicMaterial({ color: '#ff3a2a' }); const red = add(new THREE.SphereGeometry(0.09, 12, 8), redM, 0, 2.95, -L + 0.25, hall, { cast: false });
  hall.userData.red = red; glowHalo(hall, 0, 2.95, -L + 0.35, '#ff4a3a', 1.2, 0.9);
  // pipe along the right wall that rots where he touched it
  add(new THREE.CylinderGeometry(0.07, 0.07, L, 8), MC.steel, W / 2 - 0.15, 2.3, -L / 2, hall).rotation.x = Math.PI / 2;
}
const stWallHall = mkStain(hall, -1.79, 1.25, -8, Math.PI / 2, 0, 2.4, 13, 1);
const stFloorHall = mkStain(hall, -0.6, 0.012, -7.2, 0, -Math.PI / 2, 2.0, 17);
const stPipe = mkStain(hall, 1.78, 1.35, -9.8, -Math.PI / 2, 0, 1.3, 19, 1);
// ---------------- pocket dimension (x = -60): rust-brown endless corridors, dark red fog ----------------
const pd = new THREE.Group(); pd.position.set(-60, 0, 0); world.add(pd);
{ const rot = (seed) => cv(512, 512, (g, w, h) => { const r = RNG(seed); g.fillStyle = '#4a2e22'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '10,6,4' : '120,70,40'},${0.05 + r() * 0.12})`; g.beginPath(); g.arc(r() * w, r() * h, 3 + r() * 40, 0, 7); g.fill(); }
    for (let k = 0; k < 14; k++) { const x = r() * w; g.fillStyle = 'rgba(8,4,2,.6)'; g.fillRect(x, 0, 4 + r() * 8, 60 + r() * 300); } });
  const wM = toon({ map: ctex(rot(41), 2, 1) }), fM = toon({ map: ctex(rot(43), 6, 6) });
  add(tbox(80, 0.1, 80, 6), fM, 0, -0.05, -20, pd, { cast: false });
  const H = 4.2;
  // a maze of parallel corridors (walls every 3.4 m) with side openings
  for (let i = -5; i <= 5; i++) { const x = i * 3.4 + 1.7; for (let z = 4; z > -60; z -= 7) { if (((i * 7 + Math.round(z)) % 3) === 0) continue; add(tbox(0.4, H, 5.6, 2), wM, x, H / 2, z - 2.8, pd); } }
  for (let z = -10; z > -60; z -= 14) for (let i = -5; i <= 4; i++) if (i !== -1 && i !== 0 && (i + z) % 2) add(tbox(3.0, H, 0.4, 2), wM, i * 3.4 + 3.4, H / 2, z, pd);
  // drifting ash / floating debris
}
const pdAsh = []; { const r = RNG(55); for (let i = 0; i < 70; i++) { const m = add(new THREE.IcosahedronGeometry(0.03 + r() * 0.04, 0), fxM('#c8a08a', 0.7), 0, -50, 0, world, { cast: false }); m.userData = { ...m.userData, ndSkip: true, x: (r() - 0.5) * 12, z: -r() * 30, y: r() * 4, s: 0.2 + r() * 0.5, ph: r() * 6 }; pdAsh.push(m); } }
const stPd = mkStain(pd, 0, 3.9, -2, 0, Math.PI / 2, 3, 23);   // the hole in the "sky" they fell through
// ---------------- layered containment (x = -100): nested cutaway boxes ----------------
const lay = new THREE.Group(); lay.position.set(-100, 0, 0); world.add(lay);
{ const cols = ['#5d6670', '#8a8680', '#3a4048', '#b8b6ae', '#4a525c'];
  for (let k = 0; k < 5; k++) { const s = 2.4 + k * 1.6, h = 2.6 + k * 0.6, t = 0.18, m = toon({ map: ctex(k % 2 ? concrete(70 + k, cols[k]) : plates(70 + k, cols[k]), 1, 1) });
    add(tbox(s, 0.12, s, 1), m, 0, k === 0 ? 0.06 : -0.06 - k * 0.04, 0, lay, { cast: false });
    add(tbox(t, h, s, 1), m, -s / 2, h / 2, 0, lay); add(tbox(t, h, s, 1), m, s / 2, h / 2, 0, lay); add(tbox(s, h, t, 1), m, 0, h / 2, -s / 2, lay);
    // front wall cut away: only a low sill so the layers read like a cross-section
    add(tbox(s, 0.35, t, 1), toon({ map: stripes }), 0, 0.17, s / 2, lay);
  }
  add(tbox(14, 0.1, 14, 3), toon({ map: ctex(concrete(77, '#3a3c40'), 3, 3) }), 0, -0.3, 0, lay, { cast: false });
  add(pl(2.6, 1.3), new THREE.MeshToonMaterial({ gradientMap: grad, map: stencilR('SCP-1471', 'EUCLID') }), 0, 5.6, -5.0, lay, { cast: false });
  for (const x of [-3, 0, 3]) tube(lay, x, 6.8, 0, 2.0);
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
const stBed = mkStain(bed, 0.9, 1.3, -2.88, 0, 0, 2.2, 29, 1);
// eyes + grin inside the bedroom stain (twist)
const peekT = ctex(cv(512, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#e8e0c8'; for (const x of [170, 342]) { g.beginPath(); g.ellipse(x, 90, 34, 22, 0, 0, 7); g.fill(); g.fillStyle = '#0a0606'; g.beginPath(); g.arc(x + 4, 92, 9, 0, 7); g.fill(); g.fillStyle = '#e8e0c8'; }
  g.fillStyle = '#e8e0c8'; g.beginPath(); g.moveTo(140, 170); g.quadraticCurveTo(256, 250, 372, 170); g.quadraticCurveTo(256, 215, 140, 170); g.fill();
  g.strokeStyle = '#0a0606'; g.lineWidth = 4; for (let k = 0; k < 9; k++) { const x = 160 + k * 24; g.beginPath(); g.moveTo(x, 172 + Math.sin(k / 8 * 3.14) * 14); g.lineTo(x, 196 + Math.sin(k / 8 * 3.14) * 18); g.stroke(); } }));
const peek = add(pl(1.0, 0.5), new THREE.MeshBasicMaterial({ map: peekT, transparent: true, alphaTest: 0.1, depthWrite: false }), -140 + 0.9, 1.4, -2.86, world, { cast: false }); peek.userData.ndSkip = true; peek.renderOrder = 4;
// ---------------- SCP-106 "the Old Man" (original cartoon design): hunched, tar-black, dripping, pale wrinkled grin ----------------
// rig like the 096 rig: old.root > hips > spine > chest > neck > head ; arms/legs
const old = { root: new THREE.Group() }; world.add(old.root);
{ const skin = toon({ color: '#2a2420' }), skinD = toon({ color: '#14100e' }), wet = toon({ color: '#3e3630' });
  const seg = (len, r0, r1, mat, parent) => { const g = new THREE.Group(); parent.add(g); add(new THREE.CylinderGeometry(r1, r0, len, 10), mat, 0, -len / 2, 0, g); return g; };
  const hips = new THREE.Group(); hips.position.y = 0.92; old.root.add(hips); old.hips = hips;
  add(new THREE.SphereGeometry(0.15, 12, 8), skinD, 0, 0, 0, hips).scale.set(1.2, 0.8, 0.9);
  const spine = new THREE.Group(); hips.add(spine); old.spine = spine;
  add(new THREE.CylinderGeometry(0.17, 0.14, 0.4, 10), skin, 0, 0.2, 0, spine);
  const chest = new THREE.Group(); chest.position.y = 0.38; spine.add(chest); old.chest = chest;
  add(new THREE.CylinderGeometry(0.21, 0.17, 0.34, 10), skin, 0, 0.17, 0, chest);
  add(new THREE.SphereGeometry(0.16, 10, 8), skin, 0, 0.3, -0.06, chest).scale.set(1.3, 0.8, 0.9);   // hunched shoulders / back
  // tattered remains of an old coat
  for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28; const c = add(new THREE.ConeGeometry(0.06, 0.3, 4), skinD, Math.sin(a) * 0.17, -0.05, Math.cos(a) * 0.15, spine); c.rotation.x = Math.PI; }
  const neck = new THREE.Group(); neck.position.y = 0.32; chest.add(neck); old.neck = neck;
  add(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 8), skin, 0, 0.06, 0, neck);
  const head = new THREE.Group(); head.position.y = 0.12; neck.add(head); old.head = head;
  const skull = add(new THREE.SphereGeometry(0.15, 16, 12), wet, 0, 0.13, 0, head); skull.scale.set(0.95, 1.1, 1.0);
  for (const s of [-1, 1]) add(new THREE.SphereGeometry(0.035, 8, 6), wet, s * 0.15, 0.12, -0.01, head).scale.set(0.5, 1, 0.8);    // ears
  // face: pale sunken eyes, long wrinkles, wide toothy grin
  const faceC = document.createElement('canvas'); faceC.width = faceC.height = 256; const fg = faceC.getContext('2d');
  const faceT = new THREE.CanvasTexture(faceC); faceT.colorSpace = THREE.SRGBColorSpace;
  old.drawFace = (grin) => { fg.clearRect(0, 0, 256, 256);
    fg.strokeStyle = 'rgba(0,0,0,.65)'; fg.lineWidth = 4; for (const y of [40, 54]) { fg.beginPath(); fg.moveTo(70, y); fg.quadraticCurveTo(128, y - 10, 186, y); fg.stroke(); }
    fg.fillStyle = '#0a0606'; fg.beginPath(); fg.ellipse(88, 100, 26, 22, 0.15, 0, 7); fg.fill(); fg.beginPath(); fg.ellipse(168, 100, 26, 22, -0.15, 0, 7); fg.fill();
    fg.fillStyle = '#e8e0c8'; fg.beginPath(); fg.arc(92, 102, 9, 0, 7); fg.fill(); fg.beginPath(); fg.arc(164, 102, 9, 0, 7); fg.fill();
    fg.fillStyle = '#0a0606'; fg.beginPath(); fg.arc(93, 103, 3.5, 0, 7); fg.fill(); fg.beginPath(); fg.arc(163, 103, 3.5, 0, 7); fg.fill();
    fg.strokeStyle = 'rgba(0,0,0,.6)'; fg.lineWidth = 3; for (const s of [-1, 1]) { fg.beginPath(); fg.moveTo(128 + s * 52, 130); fg.quadraticCurveTo(128 + s * 66, 160, 128 + s * 58, 190); fg.stroke(); }
    const o = grin; fg.fillStyle = '#0a0606'; fg.beginPath(); fg.moveTo(72, 168); fg.quadraticCurveTo(128, 196 + 40 * o, 184, 168); fg.quadraticCurveTo(128, 186, 72, 168); fg.fill();
    fg.fillStyle = '#d8cfb4'; for (let k = 0; k < 10; k++) { const x = 80 + k * 10.5; fg.fillRect(x, 170 + Math.sin(k / 9 * 3.14) * 10, 6, 7 + o * 8); }
    faceT.needsUpdate = true; };
  old.face = add(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ map: faceT, transparent: true, alphaTest: 0.1 }), 0, 0.12, 0.152, head, { cast: false }); old.face.userData.ndSkip = true; old.drawFace(0.2); old._g = 0.2;
  const arm = (s) => { const sh = new THREE.Group(); sh.position.set(s * 0.22, 0.28, 0); chest.add(sh);
    add(new THREE.SphereGeometry(0.065, 8, 6), skin, 0, 0, 0, sh);
    const up = seg(0.36, 0.05, 0.06, skin, sh); const el = new THREE.Group(); el.position.y = -0.36; up.add(el);
    add(new THREE.SphereGeometry(0.048, 8, 6), skinD, 0, 0, 0, el);
    const lo = seg(0.34, 0.04, 0.05, skin, el); const hd = new THREE.Group(); hd.position.y = -0.34; lo.add(hd);
    add(new THREE.BoxGeometry(0.1, 0.13, 0.04), wet, 0, -0.065, 0, hd);
    for (let k = 0; k < 4; k++) add(new THREE.CylinderGeometry(0.01, 0.013, 0.14, 5), wet, -0.04 + k * 0.027, -0.19, 0, hd);
    return { sh, up, el, hd }; };
  old.L = arm(1); old.R = arm(-1);
  const leg = (s) => { const hp = new THREE.Group(); hp.position.set(s * 0.1, -0.04, 0); hips.add(hp);
    const th = seg(0.45, 0.06, 0.075, skin, hp); const kn = new THREE.Group(); kn.position.y = -0.45; th.add(kn);
    add(new THREE.SphereGeometry(0.055, 8, 6), skinD, 0, 0, 0, kn); const sn = seg(0.42, 0.045, 0.055, skin, kn);
    add(new THREE.BoxGeometry(0.1, 0.05, 0.24), skinD, 0, -0.44, 0.06, sn);
    return { hp, kn }; };
  old.LL = leg(1); old.LR = leg(-1);
  // drips hanging from chin and hands
  old.drips = []; for (const [p, x, y] of [[head, -0.04, -0.02], [head, 0.05, -0.03], [old.L.hd, 0, -0.27], [old.R.hd, 0.01, -0.27]]) { const d = add(new THREE.ConeGeometry(0.014, 0.12, 5), skinD, x, y, 0.1, p); d.rotation.x = Math.PI; old.drips.push(d); }
}
// pose P = { x, y, z, ry, sink (0..1 = sunk into floor), crouch, lean, hunch, headX, headY, L:[shX, shZ, el], R:[...], legs:[hipL, kneeL, hipR, kneeR], grin }
function oldPose(P, f) {
  const d = (v, k) => (v === undefined ? k : v);
  old.root.visible = P.x < 300;
  old.root.position.set(P.x || 0, (P.y || 0) - d(P.sink, 0) * 1.9, P.z || 0); old.root.rotation.set(d(P.rx, 0), P.ry || 0, d(P.rz, 0));
  old.hips.position.y = 0.92 - d(P.crouch, 0) * 0.4;
  old.spine.rotation.set(d(P.lean, 0.25), d(P.twist, 0), d(P.side, 0)); old.chest.rotation.set(d(P.hunch, 0.35), 0, 0);
  old.neck.rotation.set(d(P.headX, -0.35), d(P.headY, 0), d(P.headZ, 0));
  const A = (a, v) => { a.sh.rotation.set(v[0], v[3] || 0, v[1]); a.el.rotation.set(v[2], 0, 0); a.hd.rotation.set(v[4] || 0, 0, 0); };
  A(old.L, P.L || [0.15, 0.15, -0.35]); A(old.R, P.R || [0.15, -0.15, -0.35]);
  const g = P.legs || [0, 0.08, 0, 0.08]; old.LL.hp.rotation.x = g[0]; old.LL.kn.rotation.x = g[1]; old.LR.hp.rotation.x = g[2]; old.LR.kn.rotation.x = g[3];
  const gr = Math.round(d(P.grin, 0.2) * 10) / 10; if (gr !== old._g) { old._g = gr; old.drawFace(gr); }
  old.drips.forEach((m, i) => { const ph = ((f * 0.04 + i * 0.37) % 1); m.scale.set(1, 0.6 + ph * 1.2, 1); });
}

// ---------------- EP07 SCP-939 additions ----------------
// dark doorway in the bedroom back wall (the voice calls from it)
{ add(pl(1.0, 2.1), new THREE.MeshBasicMaterial({ color: '#020203' }), -140 + 2.4, 1.05, -2.88, world, { cast: false }).userData.ndSkip = true;
  const fr = toon({ color: '#5e3c26' }); add(tbox(0.1, 2.2, 0.08, 1), fr, -140 + 1.85, 1.1, -2.86, world); add(tbox(0.1, 2.2, 0.08, 1), fr, -140 + 2.95, 1.1, -2.86, world); add(tbox(1.2, 0.1, 0.08, 1), fr, -140 + 2.4, 2.2, -2.86, world); }
// lab desk with two big monitors (waveforms / bar chart) at x = -30
const lab = new THREE.Group(); lab.position.set(-30, 0, 0); world.add(lab);
const monC = document.createElement('canvas'); monC.width = 512; monC.height = 320; const monG = monC.getContext('2d'); const monT = new THREE.CanvasTexture(monC); monT.colorSpace = THREE.SRGBColorSpace;
{ add(tbox(10, 0.1, 10, 2), MC.floor, 0, -0.05, 0, lab, { cast: false }); add(tbox(10, 3.2, 0.2, 2), MC.wall, 0, 1.6, -2.4, lab); add(tbox(0.2, 3.2, 10, 2), MC.wall, -3.4, 1.6, 2, lab); add(tbox(0.2, 3.2, 10, 2), MC.wall, 3.4, 1.6, 2, lab); add(tbox(10, 0.1, 10, 2), MC.ceil, 0, 3.25, 2, lab, { cast: false });
  add(tbox(2.6, 0.08, 0.9, 1), toon({ color: '#8a9098' }), 0, 0.8, -1.6, lab); for (const x of [-1.2, 1.2]) add(tbox(0.06, 0.8, 0.8, 1), toon({ color: '#3a3e44' }), x, 0.4, -1.6, lab);
  add(tbox(1.9, 1.15, 0.1, 1), toon({ color: '#1a1c20' }), 0, 1.55, -1.95, lab); const scr = add(pl(1.78, 1.05), new THREE.MeshBasicMaterial({ map: monT }), 0, 1.55, -1.89, lab, { cast: false }); scr.userData.ndSkip = true;
  add(tbox(0.6, 0.03, 0.2, 1), toon({ color: '#2a2a2e' }), 0, 0.85, -1.3, lab);
  for (let z = -1; z < 4; z += 2.4) tube(lab, 0, 3.17, z, 1.4); }
let monKey = '';
const drawMon = (mode, f) => { const key = mode + Math.floor(f / 2); if (key === monKey) return; monKey = key; const g = monG, W = 512, H = 320; g.fillStyle = '#050a08'; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(80,220,120,.12)'; for (let x = 0; x < W; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
  g.font = 'bold 26px sans-serif';
  if (mode === 'wave') { const rows = [['SCP-939', '#ff4a3a'], ['HUMAN', '#5aff7a']];
    rows.forEach(([lab_, col], r) => { const y0 = 90 + r * 150; g.fillStyle = col; g.fillText(lab_, 14, y0 - 46); g.strokeStyle = col; g.lineWidth = 3; g.beginPath();
      for (let x = 0; x < W; x++) { const t = x * 0.06 + f * 0.25; const a = 34 * Math.sin(t) * Math.sin(t * 0.21 + 1.3) * (0.6 + 0.4 * Math.sin(t * 0.05)); x ? g.lineTo(x, y0 + a) : g.moveTo(x, y0 + a); } g.stroke(); });
    g.fillStyle = '#ffd23a'; g.fillText('MATCH 100%', W - 200, H - 16); }
  else if (mode === 'bars') { g.fillStyle = '#e8e8e8'; g.fillText('MISSING PERSONS', 14, 34); const v = [1, 1.1, 0.9, 1.2, 10.4]; v.forEach((h, i) => { g.fillStyle = i === 4 ? '#ff4a3a' : '#5aa0ff'; const bh = h * 24; g.fillRect(40 + i * 92, H - 40 - bh, 60, bh); });
    g.fillStyle = '#ff4a3a'; g.font = 'bold 40px sans-serif'; g.fillText('x10', W - 120, 90); }
  else if (mode === 'depth') { g.fillStyle = '#e8e8e8'; g.fillText('SCP-087  DEPTH', 14, 34); g.fillStyle = '#333'; g.fillRect(230, 50, 40, 250); const yv = 60 + 240 * Math.min(1, (f % 300) / 260); g.fillStyle = '#5aff7a'; g.fillRect(222, yv - 4, 56, 8); g.fillText('YOU', 290, yv + 9);
    g.fillStyle = '#ff4a3a'; g.beginPath(); g.arc(250, 300, 12, 0, 6.3); g.fill(); g.fillText('-200 m ?', 290, 310); g.fillStyle = '#ffd23a'; g.fillText('DISTANCE: SAME', 14, 80); }
  else if (mode === 'photos' || mode === 'photosT') { const im = (mode === 'photosT' ? MASK_T : MASK_C).image; g.fillStyle = '#e8e8e8'; g.fillText('SCP-035  ARCHIVE', 14, 34);
    [[20, 50], [180, 50], [340, 50]].forEach(([x, y], i) => { g.fillStyle = '#ddd'; g.fillRect(x - 4, y - 4, 150, 200); g.drawImage(im, x, y, 142, 178); g.fillStyle = '#333'; g.font = 'bold 18px sans-serif'; g.fillText(['PHOTO 1952', 'PHOTO 1989', 'VIDEO 2003'][i], x + 6, y + 214); }); g.font = 'bold 26px sans-serif'; }
  else if (mode === 'feeds') { ['I', 'II', 'III', 'IV'].forEach((n, i) => { const x = 10 + (i % 2) * 250, y = 10 + Math.floor(i / 2) * 152; g.fillStyle = '#0b0b0d'; g.fillRect(x, y, 240, 142); g.strokeStyle = '#666'; g.strokeRect(x, y, 240, 142);
      g.fillStyle = 'rgba(255,240,200,0.18)'; g.beginPath(); g.moveTo(x + 120, y + 142); g.lineTo(x + 40, y + 30); g.lineTo(x + 200, y + 30); g.fill(); g.fillStyle = '#ff4a3a'; g.beginPath(); g.arc(x + 14, y + 14, 6, 0, 6.3); g.fill();
      g.fillStyle = '#e8e8e8'; g.font = 'bold 22px sans-serif'; g.fillText('EXPLORATION ' + n, x + 26, y + 22); if (i === 3 && (f % 20) < 10) { g.fillStyle = '#ff4a3a'; g.fillText('SIGNAL LOST', x + 50, y + 90); } }); }
  monT.needsUpdate = true; };
// sound rings from the mouth + amnestic breath cloud
const rings = []; for (let i = 0; i < 5; i++) { const m = add(new THREE.TorusGeometry(0.3, 0.025, 6, 32), fxM('#ff6a5a', 0.7), 0, -50, 0, world, { cast: false }); m.userData.ndSkip = true; rings.push(m); }
const mist = []; { const r = RNG(939); for (let i = 0; i < 26; i++) { const m = add(new THREE.SphereGeometry(0.18 + r() * 0.2, 8, 6), fxM('#7fb8a0', 0.2), 0, -50, 0, world, { cast: false }); m.userData = { ...m.userData, ndSkip: true, a: r() * 6.28, s: 0.5 + r(), h: r() }; mist.push(m); } }
// ---------------- SCP-939 (original cartoon design): eyeless red translucent quadruped, long jaw full of needle teeth, back spines ----------------
function make939(seed) {
  const R9 = { root: new THREE.Group() }; world.add(R9.root);
  const skin = new THREE.MeshToonMaterial({ gradientMap: grad, color: '#c8282a', transparent: true, opacity: 0.9 }), dark = toon({ color: '#5a0c10' }), tooth = toon({ color: '#ff8a7a' }), bone = toon({ color: '#3a0608' });
  const body = new THREE.Group(); body.position.y = 1.05; R9.root.add(body); R9.body = body;
  const torso = add(new THREE.SphereGeometry(0.5, 18, 12), skin, 0, 0, 0, body); torso.scale.set(0.7, 0.62, 1.45);
  add(new THREE.SphereGeometry(0.32, 12, 10), dark, 0, -0.02, 0.05, body).scale.set(0.8, 0.7, 1.9);   // dark organs inside (see-through skin)
  for (let k = 0; k < 8; k++) { const sp = add(new THREE.ConeGeometry(0.045, 0.32 - Math.abs(k - 3) * 0.03, 5), tooth, 0, 0.3 + 0.04 * Math.sin(k), 0.55 - k * 0.16, body); sp.rotation.x = -0.35; }
  // neck + head with hinged jaws
  const neck = new THREE.Group(); neck.position.set(0, 0.1, 0.62); body.add(neck); R9.neck = neck;
  add(new THREE.CylinderGeometry(0.17, 0.24, 0.55, 10), skin, 0, 0.05, 0.25, neck).rotation.x = Math.PI / 2 - 0.35;
  const head = new THREE.Group(); head.position.set(0, 0.18, 0.55); neck.add(head); R9.head = head;
  const upper = new THREE.Group(); head.add(upper); R9.upper = upper;
  add(new THREE.SphereGeometry(0.2, 14, 10), skin, 0, 0.04, 0.1, upper).scale.set(0.85, 0.6, 1.9);
  for (let s of [-1, 1]) for (let k = 0; k < 9; k++) { const t = add(new THREE.ConeGeometry(0.018, 0.12, 4), tooth, s * (0.1 - k * 0.008), -0.05, 0.5 - k * 0.055, upper); t.rotation.x = Math.PI; }
  const lower = new THREE.Group(); lower.position.set(0, -0.05, 0.0); head.add(lower); R9.lower = lower;
  add(new THREE.SphereGeometry(0.16, 12, 8), skin, 0, -0.06, 0.12, lower).scale.set(0.8, 0.4, 2.1);
  for (let s of [-1, 1]) for (let k = 0; k < 9; k++) add(new THREE.ConeGeometry(0.016, 0.1, 4), tooth, s * (0.09 - k * 0.007), 0.0, 0.46 - k * 0.05, lower);
  R9.maw = add(new THREE.SphereGeometry(0.13, 10, 8), new THREE.MeshBasicMaterial({ color: '#4a0810' }), 0, -0.06, 0.22, head, { cast: false }); R9.maw.scale.set(0.8, 0.5, 1.8);
  // legs: shoulder > knee > claw (3 claws)
  R9.legs = [[-1, 0.42], [1, 0.42], [-1, -0.5], [1, -0.5]].map(([s, z]) => { const hip = new THREE.Group(); hip.position.set(s * 0.3, -0.05, z); body.add(hip);
    const up = add(new THREE.CylinderGeometry(0.07, 0.1, 0.6, 8), skin, 0, -0.3, 0, hip); const knee = new THREE.Group(); knee.position.y = -0.58; hip.add(knee);
    add(new THREE.CylinderGeometry(0.045, 0.07, 0.55, 8), skin, 0, -0.27, 0, knee); for (let c = -1; c <= 1; c++) { const cl = add(new THREE.ConeGeometry(0.022, 0.16, 4), bone, c * 0.05, -0.55, 0.07, knee); cl.rotation.x = Math.PI / 2 + 0.6; }
    return { hip, knee, s, z }; });
  const tail = new THREE.Group(); tail.position.set(0, 0.05, -0.68); body.add(tail); R9.tail = tail; add(new THREE.ConeGeometry(0.12, 0.9, 8), skin, 0, 0, -0.45, tail).rotation.x = -Math.PI / 2;
  return R9;
}
const P9 = [make939(1), make939(2), make939(3)];
// P = { x, z, ry, walk (speed), crouch, jaw (0..1), headX, headY, lunge, s }
function pose939(R9, P, f) {
  const d = (v, k) => (v === undefined ? k : v);
  R9.root.visible = (P.x ?? 400) < 300;
  const ph = f * d(P.walk, 0) * 0.3 + (P.ph || 0), cr = d(P.crouch, 0);
  R9.root.position.set(P.x ?? 400, (P.y || 0) - cr * 0.25 + (P.walk ? Math.abs(Math.sin(ph)) * 0.04 : 0), P.z || 0); R9.root.rotation.set(0, P.ry || 0, 0); R9.root.scale.setScalar(d(P.s, 1));
  R9.body.rotation.set(0.08 * cr - d(P.lunge, 0) * 0.25, 0, P.walk ? 0.05 * Math.sin(ph) : 0);
  R9.neck.rotation.set(d(P.headX, 0.15) + 0.04 * Math.sin(f * 0.07), d(P.headY, 0) + 0.06 * Math.sin(f * 0.05 + (P.ph || 0)), 0);
  const j = d(P.jaw, 0.05); R9.lower.rotation.x = j * 0.9; R9.upper.rotation.x = -j * 0.25; R9.maw.scale.set(0.7, 0.3 + j * 0.8, 1.7);
  R9.legs.forEach((L, i) => { const o = (i === 0 || i === 3) ? 0 : Math.PI; const a = P.walk ? Math.sin(ph + o) * 0.45 : 0; L.hip.rotation.x = a + cr * (L.z > 0 ? 0.5 : -0.3); L.knee.rotation.x = -Math.max(0, -Math.sin(ph + o)) * 0.6 * (P.walk ? 1 : 0) - cr * 0.6; });
  R9.tail.rotation.set(0.1 * Math.sin(f * 0.09), 0.3 * Math.sin(f * 0.06 + (P.ph || 0)), 0);
}

// ---------------- EP08 SCP-087: endless platform stairwell at x = 150 ----------------
const SX = 150, FL = 2.6, RUN = 3.33, NF = 34;
const stair = new THREE.Group(); stair.position.set(SX, 0, 0); world.add(stair);
{ const con = toon({ color: '#77736c' }), con2 = toon({ color: '#5c5953' }), wall = toon({ color: '#4c4a46' }), rail = toon({ color: '#3a3a3c' });
  const r = RNG(87);
  for (let k = 0; k < NF; k++) {
    const side = k % 2 ? 0.66 : -0.66, dir = k % 2 ? -1 : 1, y0 = -k * FL, z0 = k % 2 ? RUN : 0;
    for (let i = 0; i < 13; i++) { const st = add(tbox(1.2, 0.2, 0.27, 1), (i + k) % 5 ? con : con2, side, y0 - (i + 0.5) * 0.2, z0 + dir * (i + 0.5) * 0.256, stair); }
    // underside slab
    const sl = add(tbox(1.2, 0.12, 3.9, 1), con2, side, y0 - 1.42, z0 + dir * RUN / 2, stair); sl.rotation.x = dir * 0.66;
    // outer handrail
    const rl = add(new THREE.CylinderGeometry(0.025, 0.025, 4.3, 6), rail, side + Math.sign(side) * 0.55, y0 - 1.3 + 0.95, z0 + dir * RUN / 2, stair); rl.rotation.x = Math.PI / 2 - dir * 0.66 * -1; rl.rotation.x = Math.PI / 2 + dir * 0.66;
    // platform at the bottom of this flight (semicircle)
    const zP = k % 2 ? 0 : RUN, yP = -(k + 1) * FL;
    const pf = add(new THREE.CylinderGeometry(1.5, 1.5, 0.2, 24, 1, false, 0, Math.PI), con, 0, yP - 0.1, zP, stair); pf.rotation.y = k % 2 ? Math.PI / 2 : -Math.PI / 2;
    add(tbox(2.6, 0.2, 0.3, 1), con, 0, yP - 0.1, zP, stair);
    const cw = add(new THREE.CylinderGeometry(1.62, 1.62, FL + 0.2, 24, 1, true, 0, Math.PI), wall, 0, yP + FL / 2 - 0.1, zP, stair); cw.rotation.y = k % 2 ? Math.PI / 2 : -Math.PI / 2; cw.material = wall; cw.material.side = THREE.DoubleSide;
    // grime marks
    if (r() < 0.5) add(pl(0.3 + r() * 0.4, 0.2 + r() * 0.3), toon({ color: '#3e3b36' }), side + Math.sign(side) * 0.59, y0 - 0.4 - r() * 1.4, z0 + dir * r() * RUN, stair, { cast: false }).rotation.y = -Math.sign(side) * Math.PI / 2;
  }
  // walls along the flights + centre divider
  const H = NF * FL + 4;
  add(tbox(0.12, H, RUN + 0.2, 4), wall, 0, -H / 2 + 2, RUN / 2, stair);
  add(tbox(0.12, H, RUN + 0.2, 4), wall, -1.32, -H / 2 + 2, RUN / 2, stair);
  add(tbox(0.12, H, RUN + 0.2, 4), wall, 1.32, -H / 2 + 2, RUN / 2, stair);
  // top room: floor, back wall, steel door frame, sign
  add(tbox(3, 0.2, 3.7, 2), con, 0, -0.1, -1.85, stair); add(tbox(3, 3.2, 0.2, 2), wall, 0, 1.5, -3.6, stair);
  add(tbox(0.12, 3.2, 3, 2), wall, -1.32, 1.5, -2.2, stair); add(tbox(0.12, 3.2, 3, 2), wall, 1.32, 1.5, -2.2, stair); add(tbox(3, 0.2, 7, 2), toon({ color: '#3a3836' }), 0, 3.1, 0, stair, { cast: false });
  const sgC = document.createElement('canvas'); sgC.width = 512; sgC.height = 256; const g = sgC.getContext('2d'); g.fillStyle = '#d8d2c0'; g.fillRect(0, 0, 512, 256); g.fillStyle = '#1a1a1a'; g.font = 'bold 96px sans-serif'; g.textAlign = 'center'; g.fillText('SCP-087', 256, 120); g.fillStyle = '#c8961a'; g.fillRect(0, 160, 512, 70); g.fillStyle = '#111'; g.font = 'bold 54px sans-serif'; g.fillText('EUCLID', 256, 214);
  const sgT = new THREE.CanvasTexture(sgC); sgT.colorSpace = THREE.SRGBColorSpace; add(pl(1.1, 0.55), toon({ map: sgT }), 0.55, 2.3, -3.48, stair, { cast: false });
  add(tbox(0.9, 2.1, 0.1, 1), toon({ color: '#5a5f66' }), -0.7, 1.05, -3.45, stair); }
// flashlight (75 W) + its beam glow
const flash = new THREE.SpotLight('#fff1c8', 0, 11, 0.42, 0.55, 1.6); flash.castShadow = true; flash.shadow.mapSize.set(512, 512); world.add(flash); world.add(flash.target);
// SCP-087-1: pale face with no eyes, nose or mouth
const faceC = document.createElement('canvas'); faceC.width = 256; faceC.height = 320; { const g = faceC.getContext('2d');
  const gr = g.createRadialGradient(128, 150, 20, 128, 160, 140); gr.addColorStop(0, '#d8d3ca'); gr.addColorStop(0.75, '#a9a296'); gr.addColorStop(1, '#6e675e');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 320);
  g.fillStyle = 'rgba(70,60,55,0.28)'; for (const x of [88, 168]) { g.beginPath(); g.ellipse(x, 140, 26, 14, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = 'rgba(70,60,55,0.12)'; g.beginPath(); g.ellipse(128, 238, 30, 8, 0, 0, Math.PI * 2); g.fill(); }
const faceT = new THREE.CanvasTexture(faceC); faceT.colorSpace = THREE.SRGBColorSpace;
const face = add(new THREE.CircleGeometry(0.25, 40), new THREE.MeshBasicMaterial({ map: faceT, transparent: true }), 0, -60, 0, world, { cast: false }); face.geometry.scale(1, 1.24, 1);

// ---------------- EP09 SCP-035: porcelain mask (comedy / tragedy), glass case, black ooze, mannequin ----------------
function maskCanvas(tragic) { const c = document.createElement('canvas'); c.width = 256; c.height = 320; const g = c.getContext('2d');
  const gr = g.createRadialGradient(110, 120, 20, 128, 160, 150); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#e8e6e0'); gr.addColorStop(1, '#b8b4aa');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 320);
  g.fillStyle = '#0a0606';
  for (const s of [-1, 1]) { g.save(); g.translate(128 + s * 52, 128); g.scale(s, 1); g.beginPath();
    if (!tragic) { g.moveTo(-34, 8); g.quadraticCurveTo(0, -30, 34, 8); g.quadraticCurveTo(0, -6, -34, 8); }
    else { g.moveTo(-34, -6); g.quadraticCurveTo(0, 26, 34, -6); g.quadraticCurveTo(0, 8, -34, -6); }
    g.fill(); g.restore(); }
  g.beginPath(); if (!tragic) { g.moveTo(60, 205); g.quadraticCurveTo(128, 290, 196, 205); g.quadraticCurveTo(128, 245, 60, 205); } else { g.moveTo(66, 250); g.quadraticCurveTo(128, 185, 190, 250); g.quadraticCurveTo(128, 222, 66, 250); } g.fill();
  // black tears from eyes and mouth
  g.strokeStyle = 'rgba(10,4,4,0.92)'; g.lineCap = 'round';
  for (const [x, y, l, w] of [[78, 140, 70, 7], [176, 140, 90, 8], [88, 232, 60, 6], [168, 236, 75, 7], [128, 250, 50, 5]]) { g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 3, y + l * 0.4, x - 3, y + l * 0.7, x + 1, y + l); g.stroke(); g.beginPath(); g.arc(x + 1, y + l, w * 0.9, 0, 6.3); g.fillStyle = 'rgba(10,4,4,0.92)'; g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const MASK_C = maskCanvas(false), MASK_T = maskCanvas(true);
const maskMat = () => toon({ map: MASK_C });
function makeMask(parent, s = 1) { const g = new THREE.Group(); parent.add(g);
  const geo = new THREE.SphereGeometry(0.2, 28, 20, Math.PI * 0.5 - 1.15, 2.3, 0.55, 2.1); // front shell of an ellipsoid
  geo.computeBoundingBox(); const uv = geo.attributes.uv, pos = geo.attributes.position; for (let i = 0; i < pos.count; i++) { uv.setXY(i, 0.5 + pos.getX(i) / 0.36, 0.5 + pos.getY(i) / 0.42); }
  const m = add(geo, maskMat(), 0, 0, 0, g); m.scale.set(1, 1.25, 0.55); g.userData.m = m; g.scale.setScalar(s); return g; }
// containment cell centrepiece: pedestal + glass case + mask + ooze puddle
const caseG = new THREE.Group(); caseG.position.set(0, 0, -0.6); world.add(caseG);
{ add(tbox(0.9, 1.0, 0.9, 1), toon({ color: '#3a3c42' }), 0, 0.5, 0, caseG); add(tbox(1.0, 0.06, 1.0, 1), toon({ color: '#202228' }), 0, 1.03, 0, caseG);
  const glass = new THREE.MeshBasicMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.06, depthWrite: false });
  const gb = add(new THREE.BoxGeometry(0.8, 0.9, 0.8), glass, 0, 1.51, 0, caseG, { cast: false }); gb.userData.ndSkip = true;
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.8, 0.9, 0.8)), new THREE.LineBasicMaterial({ color: '#d8f0ff', transparent: true, opacity: 0.6 })); edge.position.set(0, 1.51, 0); caseG.add(edge); edge.userData.ndSkip = true;
  add(new THREE.CylinderGeometry(0.28, 0.3, 0.012, 24), toon({ color: '#0c0606' }), 0, 1.07, 0.05, caseG, { cast: false }); }
const caseMask = makeMask(caseG, 1.0); caseMask.position.set(0, 1.42, 0.02); caseMask.rotation.x = -0.25;
// ooze drips (thin black strands growing from eyes/mouth)
const drips = [[-0.07, 0.03], [0.07, 0.03], [0, -0.1], [-0.05, -0.09], [0.05, -0.09]].map(([x, y]) => { const d = add(new THREE.CylinderGeometry(0.008, 0.006, 1, 6), toon({ color: '#080303' }), x, y - 0.5, 0.08, caseMask, { cast: false }); d.userData.ndSkip = true; return d; });
// mannequin wearing a mask, hall x = 60 (z = -8)
const manq = new THREE.Group(); world.add(manq); manq.position.set(60, 0, -8);
{ const pl_ = toon({ color: '#cfcac0' });
  add(new THREE.CylinderGeometry(0.05, 0.05, 0.9, 8), toon({ color: '#555' }), 0, 0.45, 0, manq); add(tbox(0.5, 0.05, 0.5, 1), toon({ color: '#444' }), 0, 0.03, 0, manq);
  const torso = add(new THREE.CapsuleGeometry(0.2, 0.55, 6, 12), pl_, 0, 1.2, 0, manq); torso.scale.set(1, 1, 0.65);
  for (const s of [-1, 1]) { const a = add(new THREE.CapsuleGeometry(0.055, 0.6, 4, 8), pl_, s * 0.28, 1.12, 0, manq); a.rotation.z = s * 0.12; }
  for (const s of [-1, 1]) add(new THREE.CapsuleGeometry(0.07, 0.55, 4, 8), pl_, s * 0.1, 0.62, 0, manq);
  add(new THREE.CylinderGeometry(0.05, 0.06, 0.12, 8), pl_, 0, 1.6, 0, manq); }
const mHead = new THREE.Group(); mHead.position.set(0, 1.78, 0); manq.add(mHead); add(new THREE.SphereGeometry(0.13, 16, 12), toon({ color: '#cfcac0' }), 0, 0, 0, mHead).scale.set(1, 1.25, 1);
const mMask = makeMask(mHead, 0.75); mMask.position.set(0, 0, 0.06);

// ---------------- EP10 SCP-1471: phone with screen modes + SCP-1471-A (tall black-haired figure, canid skull) ----------------
const phC = document.createElement('canvas'); phC.width = 360; phC.height = 720; const phG = phC.getContext('2d'); const phT = new THREE.CanvasTexture(phC); phT.colorSpace = THREE.SRGBColorSpace;
const phone = new THREE.Group(); world.add(phone);
add(tbox(0.075, 0.155, 0.009, 1), toon({ color: '#16171b' }), 0, 0, 0, phone);
{ const s = add(pl(0.068, 0.146), new THREE.MeshBasicMaterial({ map: phT }), 0, 0, 0.0052, phone, { cast: false }); s.userData.ndSkip = true; }
const phGlow = new THREE.PointLight('#9fc0ff', 0, 2.5, 2); world.add(phGlow);
function drawSkull(g, x, y, s) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = '#ece6d8'; g.beginPath(); g.ellipse(0, 0, 16, 14, 0, 0, 6.3); g.fill(); g.beginPath(); g.moveTo(-9, 6); g.lineTo(9, 6); g.lineTo(4, 30); g.lineTo(-4, 30); g.fill();
  g.fillStyle = '#000'; g.beginPath(); g.ellipse(-6, 2, 4, 5, 0, 0, 6.3); g.ellipse(6, 2, 4, 5, 0, 0, 6.3); g.fill(); g.fillRect(-2, 24, 4, 4); g.restore(); }
function drawFigure(g, x, y, s) { g.save(); g.translate(x, y); g.scale(s, s); g.fillStyle = '#060606';
  g.beginPath(); g.moveTo(-14, -60); g.quadraticCurveTo(-26, 0, -18, 70); g.lineTo(18, 70); g.quadraticCurveTo(26, 0, 14, -60); g.fill();
  g.fillRect(-12, 68, 8, 50); g.fillRect(4, 68, 8, 50); g.fillRect(-26, -50, 7, 90); g.fillRect(19, -50, 7, 90);
  g.beginPath(); g.moveTo(-18, -80); g.lineTo(-24, -10); g.lineTo(24, -10); g.lineTo(18, -80); g.fill(); g.restore(); drawSkull(g, x, y - 86 * s, s * 1.1); }
let phKey = '';
function drawPhone(mode, f) { const key = mode + Math.floor(f / 3); if (key === phKey) return; phKey = key; const g = phG, W = 360, H = 720; g.fillStyle = '#0b0d12'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#ddd'; g.font = 'bold 22px sans-serif'; g.fillText('03:1' + (Math.floor(f / 900) % 10), 20, 34); g.fillRect(W - 60, 18, 36, 16);
  const T = (t, x, y, sz = 26, col = '#fff') => { g.fillStyle = col; g.font = `bold ${sz}px sans-serif`; g.fillText(t, x, y); };
  if (mode === 'store') { g.fillStyle = '#1b1f2a'; g.fillRect(0, 60, W, H); g.fillStyle = '#2a2f3c'; g.fillRect(24, 90, 110, 110); drawSkull(g, 79, 135, 2.2); T('MalO ver1.0.0', 150, 130, 26); T('Developer: ???', 150, 168, 20, '#9aa'); T('FREE   9.8 MB', 150, 200, 22, '#7fdc8a');
    g.fillStyle = '#3d7bff'; g.fillRect(24, 230, W - 48, 60); T('INSTALL', 125, 270, 28); T('"Never feel alone again."', 30, 340, 20, '#ccc'); }
  else if (mode === 'home') { g.fillStyle = '#1a2340'; g.fillRect(0, 60, W, H); const ic = ['#e44', '#4a4', '#48f', '#fa3', '#a5f', '#3cc', '#f6a', '#999']; ic.forEach((col, i) => { g.fillStyle = col; g.fillRect(30 + (i % 4) * 80, 100 + Math.floor(i / 4) * 100, 60, 60); });
    if ((f % 40) < 26) { g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(20, 380, W - 40, 150); T('Uninstall failed', 40, 430, 28, '#ff6a5a'); T('App not found: MalO', 40, 480, 22, '#ccc'); } }
  else if (mode.startsWith('chat')) { g.fillStyle = '#0f1218'; g.fillRect(0, 60, W, H); T('Unknown number', 20, 100, 24); const n = +mode.slice(4) || 1;
    for (let i = 0; i < n; i++) { const y = 130 + i * 190; g.fillStyle = '#2a2e38'; g.fillRect(20, y, 230, 170); g.fillStyle = '#5b6a52'; g.fillRect(28, y + 8, 214, 154); g.fillStyle = '#3a4a34'; for (let k = 0; k < 5; k++) { g.beginPath(); g.moveTo(40 + k * 44, y + 160); g.lineTo(58 + k * 44, y + 40); g.lineTo(76 + k * 44, y + 160); g.fill(); }
      drawFigure(g, 150 + i * 30, y + 110, 0.55); T(['3:12', '6:40', '9:58'][i] + ' AM', 260, y + 160, 18, '#999'); } }
  else if (mode === 'photoNow') { g.fillStyle = '#20232c'; g.fillRect(0, 60, W, H); g.fillStyle = '#2f3444'; g.fillRect(20, 120, W - 40, 470); g.fillStyle = '#4a3a2c'; g.fillRect(20, 470, W - 40, 120);
    g.fillStyle = '#5a78b0'; g.beginPath(); g.ellipse(150, 420, 50, 90, 0, 0, 6.3); g.fill(); g.fillStyle = '#e0ac80'; g.beginPath(); g.arc(150, 300, 42, 0, 6.3); g.fill(); g.fillStyle = '#111'; g.fillRect(185, 360, 18, 30);
    drawFigure(g, 255, 330, 1.25); T('NOW', 26, 112, 22, '#ff5a4a'); }
  else if (mode === 'buzz') { g.fillStyle = '#05060a'; g.fillRect(0, 60, W, H); T('03:33', 95, 260, 64); g.fillStyle = 'rgba(40,44,56,.95)'; g.fillRect(20, 330, W - 40, 110); T('New photo', 40, 375, 24); T('from: Unknown', 40, 412, 20, '#aaa'); }
  else { g.fillStyle = '#05060a'; g.fillRect(0, 60, W, H); }
  phT.needsUpdate = true; }
// SCP-1471-A
const M1 = new THREE.Group(); world.add(M1);
const fur = toon({ color: '#0b0b0d' }), bone = toon({ color: '#e6dfcf' }), socket = new THREE.MeshBasicMaterial({ color: '#000000' });
const mBody = new THREE.Group(); M1.add(mBody);
add(new THREE.CapsuleGeometry(0.26, 0.9, 6, 12), fur, 0, 1.75, 0, mBody).scale.set(1, 1, 0.7);
const mLegs = [-1, 1].map((s) => { const l = add(new THREE.CapsuleGeometry(0.09, 1.0, 4, 8), fur, s * 0.13, 0.62, 0, mBody); return l; });
const mArms = [-1, 1].map((s) => { const p = new THREE.Group(); p.position.set(s * 0.32, 2.15, 0); mBody.add(p); add(new THREE.CapsuleGeometry(0.06, 1.25, 4, 8), fur, 0, -0.7, 0, p);
  for (let k = -1; k <= 1; k++) { const cl = add(new THREE.ConeGeometry(0.015, 0.16, 4), fur, k * 0.03, -1.42, 0.02, p); cl.rotation.x = Math.PI; } return p; });
const mHeadG = new THREE.Group(); mHeadG.position.set(0, 2.55, 0.02); mBody.add(mHeadG);
{ const cr = add(new THREE.SphereGeometry(0.15, 16, 12), bone, 0, 0.06, -0.06, mHeadG); cr.scale.set(0.85, 0.8, 1.35);
  const sn = add(new THREE.BoxGeometry(0.13, 0.1, 0.42), bone, 0, -0.01, 0.2, mHeadG); sn.geometry.translate(0, 0, 0); 
  { const p = sn.geometry.attributes.position; for (let i = 0; i < p.count; i++) { if (p.getZ(i) > 0) { p.setX(i, p.getX(i) * 0.45); p.setY(i, p.getY(i) * 0.6 - 0.015); } } p.needsUpdate = true; sn.geometry.computeVertexNormals(); }
  const jaw = add(new THREE.BoxGeometry(0.1, 0.035, 0.36), bone, 0, -0.085, 0.17, mHeadG); jaw.rotation.x = 0.18;
  add(tbox(0.2, 0.03, 0.08, 1), bone, 0, 0.1, 0.08, mHeadG);  // brow ridge
  for (const s of [-1, 1]) { const so = add(new THREE.SphereGeometry(0.04, 10, 8), socket, s * 0.07, 0.065, 0.12, mHeadG, { cast: false }); so.scale.set(1.25, 0.6, 0.7); so.rotation.z = s * 0.35; }
  add(new THREE.SphereGeometry(0.018, 8, 6), socket, 0, 0.02, 0.41, mHeadG, { cast: false }).scale.set(1.4, 0.8, 0.6);
  for (let k = 0; k < 8; k++) for (const s of [-1, 1]) { const t = add(new THREE.ConeGeometry(0.007, 0.045, 4), bone, s * (0.045 - k * 0.003), -0.075, 0.36 - k * 0.035, mHeadG); t.rotation.x = Math.PI; }
  for (const s of [-1, 1]) { const fg = add(new THREE.ConeGeometry(0.012, 0.08, 4), bone, s * 0.04, -0.09, 0.34, mHeadG); fg.rotation.x = Math.PI; } }
// long black hair hanging straight down behind the skull
{ const r = RNG(1471); for (let k = 0; k < 30; k++) { const x = -0.17 + (k / 29) * 0.34, L = 0.9 + r() * 0.7; const h = add(new THREE.ConeGeometry(0.03, L, 4), fur, x, 0.12 - L / 2, -0.1 - r() * 0.08 - (1 - Math.abs(x) / 0.17) * 0.03, mHeadG); h.rotation.set(Math.PI, 0, 0); h.rotation.z = x * 0.15; } }
function poseM1(P, f) { M1.visible = !!P; if (!P) return; M1.position.set(P.x, P.y || 0, P.z); M1.rotation.y = P.ry || 0; M1.scale.setScalar(P.s || 1);
  mHeadG.rotation.set(P.hx || 0.15, P.hy || 0, (P.tilt || 0) + 0.03 * Math.sin(f * 0.04));
  mArms[0].rotation.set(P.armL || 0, 0, 0.08); mArms[1].rotation.set(P.armR || 0, 0, -0.08); mBody.rotation.x = P.lean || 0;
  mBody.position.y = 0.01 * Math.sin(f * 0.05); }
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
  const PS = S.p9 || []; P9.forEach((R9, i) => pose939(R9, PS[i] || { x: 400 }, f));
  drawMon(S.mon || 'wave', f);
  const FS = S.flash; if (FS) { flash.intensity = FS[6] ?? 6; flash.position.set(FS[0], FS[1], FS[2]); flash.target.position.set(FS[3], FS[4], FS[5]); flash.target.updateMatrixWorld(); } else flash.intensity = 0;
  const tr = !!S.tragic; for (const mk of [caseMask, mMask]) mk.userData.m.material.map = tr ? MASK_T : MASK_C;
  face.material.map = S.faceKind === 'mask' ? (tr ? MASK_T : MASK_C) : faceT; face.material.needsUpdate = true; face.material.color.setScalar(S.faceKind === 'mask' ? 0.82 : 1);
  drips.forEach((d, i) => { const L = 0.05 + ((f * 0.004 + i * 0.37) % 1) * 0.3; d.scale.set(1, L, 1); d.position.y = [0.03, 0.03, -0.1, -0.09, -0.09][i] - L / 2; });
  const MQ = S.manq || {}; manq.visible = !!S.manq; mHead.rotation.set(MQ.hx || 0, MQ.hy || 0, MQ.hz || 0); manq.position.z = MQ.z ?? -8; manq.rotation.y = MQ.ry || 0;
  caseMask.rotation.y = S.caseRy || 0;
  const PH = S.phone; phone.visible = !!PH; if (PH) { phone.position.set(PH[0], PH[1], PH[2]); phone.rotation.set(PH[4] || 0, PH[3] || 0, (PH[6] || 0)); phone.scale.setScalar(PH[5] || 1); drawPhone(S.scr || 'off', f); phGlow.position.set(PH[0] + Math.sin(PH[3] || 0) * 0.25, PH[1], PH[2] + Math.cos(PH[3] || 0) * 0.25); phGlow.intensity = S.scr && S.scr !== 'off' ? (S.glow ?? 1.2) : 0; } else phGlow.intensity = 0;
  poseM1(S.m1, f);
  const FC = S.face; if (FC) { face.position.set(FC[0], FC[1], FC[2]); face.scale.setScalar(FC[3] || 1); face.rotation.set(0, FC[4] || 0, 0); face.material.opacity = FC[5] ?? 1; face.visible = (FC[5] ?? 1) > 0.02; } else face.position.y = -60;
  const RG = S.rings; rings.forEach((m, i) => { if (!RG) { m.position.y = -50; return; } const ph = ((f * 0.03 + i / rings.length) % 1); m.position.set(RG[0], RG[1], RG[2] + ph * 2.0 * (RG[3] || 1)); m.scale.setScalar(0.4 + ph * 3); m.material.opacity = 0.7 * (1 - ph); m.rotation.y = RG[4] || 0; });
  const MS = S.mist; mist.forEach((m) => { const u = m.userData; if (!MS) { m.position.y = -50; return; } const ph = ((f * 0.008 * u.s + u.h) % 1); m.position.set(MS[0] + Math.cos(u.a) * ph * 1.1, MS[1] + ph * 0.6, MS[2] + Math.sin(u.a) * ph * 1.1 + ph * (MS[3] || 0)); m.scale.setScalar(0.3 + ph * 0.9); m.material.opacity = 0.15 * Math.sin(Math.PI * ph) * (MS[4] ?? 1); });
  oldPose(S.old || { x: 400 }, f);
  const st = S.st || {}; const set = (m, k) => { const v = st[k] || 0; m.scale.setScalar(Math.max(0.001, v)); m.visible = v > 0.01; };
  set(stFloorCell, 'fc'); set(stWallCell, 'wc'); set(stBackCell, 'bc'); set(stWallHall, 'wh'); set(stFloorHall, 'fh'); set(stPipe, 'pipe'); set(stPd, 'pd'); set(stBed, 'bed');
  const rt = S.rot || 0;
  rotParts.forEach((b) => { const v = Math.max(0, Math.min(1, (rt - b.userData.k * 0.3) / 0.7)); b.material.color.setRGB(0.48 - 0.3 * v, 0.52 - 0.38 * v, 0.56 - 0.46 * v);
    const c = Math.max(0, v - 0.55) / 0.45; const h = b.userData.home; b.position.set(h.x * (1 + 0.3 * c), Math.max(0.08, h.y * (1 - c * 0.9)), h.z); b.scale.set(1 - 0.3 * c, Math.max(0.05, 1 - c * 0.85), 1 - 0.3 * c); b.rotation.z = c * (b.userData.k - 0.5); });
  dust.forEach((m) => { const d = m.userData.d, c = Math.max(0, rt - 0.5) / 0.5; if (c <= 0) { m.position.y = -50; return; } m.position.set(1.6 + d[0] * c * 1.6, 0.1 + d[1] * Math.sin(c * 3.1) * 0.9, -1.4 + d[2] * c * 1.6); });
  const pk = S.peek || 0; peek.visible = pk > 0.01; peek.scale.setScalar(Math.max(0.01, pk)); peek.material.opacity = pk;
  pdAsh.forEach((m) => { const u = m.userData; if (!S.ash) { m.position.y = -50; return; } m.position.set(-60 + u.x + 0.4 * Math.sin(f * 0.02 + u.ph), (u.y + f * 0.01 * u.s) % 4.2, u.z); });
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

const helmetState = (h) => { return; return; return; return; return; return; return; return; return; return; return; return; return; return; return; return; return; return; return; return;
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
