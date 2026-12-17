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
// ---------------- acid tank chamber (origin): 14 x 14 x 7 steel box, hydrochloric acid fill (S.acid = level in m) ----------------
const cell = new THREE.Group(); world.add(cell);
const AW = 14, AH = 7;
{ add(tbox(AW, 0.1, AW, 3), MC.floor, 0, -0.05, 0, cell, { cast: false });
  add(tbox(AW, 0.1, AW, 3), MC.ceil, 0, AH + 0.05, 0, cell, { cast: false });
  for (const [x, z, w, d] of [[-AW / 2 - 0.15, 0, 0.3, AW], [AW / 2 + 0.15, 0, 0.3, AW], [0, -AW / 2 - 0.15, AW + 0.6, 0.3], [0, AW / 2 + 0.15, AW + 0.6, 0.3]]) add(tbox(w, AH, d, 3), MC.wall, x, AH / 2, z, cell);
  for (const [x, z, w, ry] of [[0, -AW / 2 + 0.01, AW, 0], [-AW / 2 + 0.01, 0, AW, Math.PI / 2], [AW / 2 - 0.01, 0, AW, -Math.PI / 2], [0, AW / 2 - 0.01, AW, Math.PI]]) { const s = add(pl(w, 0.4), new THREE.MeshToonMaterial({ gradientMap: grad, map: stripes }), x, 5.9, z, cell, { cast: false }); s.rotation.y = ry; }
  const sg = add(pl(2.4, 1.2), new THREE.MeshToonMaterial({ gradientMap: grad, map: stencilR('SCP-682', 'KETER') }), 0, 6.4, -AW / 2 + 0.02, cell, { cast: false });
  // catwalk along the back wall
  add(tbox(AW, 0.12, 1.4, 2), MC.steelD, 0, 4.6, -AW / 2 + 0.7, cell);
  for (let x = -6.5; x <= 6.5; x += 1.3) add(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 6), MC.steel, x, 5.1, -AW / 2 + 1.38, cell);
  add(new THREE.CylinderGeometry(0.04, 0.04, AW, 6), MC.steel, 0, 5.6, -AW / 2 + 1.38, cell).rotation.z = Math.PI / 2;
  for (const x of [-4.5, 0, 4.5]) for (const z of [-3.5, 3.5]) tube(cell, x, AH - 0.08, z, 2.0);
  // acid-level marks on the side wall
  for (let y = 1; y < 6; y++) { const m = add(pl(0.8, 0.06), toon({ color: '#f2c230' }), -AW / 2 + 0.02, y, 2, cell, { cast: false }); m.rotation.y = Math.PI / 2; }
}
// acid: a translucent green volume + bright surface, level = S.acid
const acidM = new THREE.MeshBasicMaterial({ color: '#3faa2a', transparent: true, opacity: 0.3, depthWrite: false });
const acidVol = add(new THREE.BoxGeometry(AW - 0.02, 1, AW - 0.02), acidM, 0, 0.5, 0, cell, { cast: false }); acidVol.userData.ndSkip = true; acidVol.renderOrder = 4;
const acidTopT = ctex(cv(512, 512, (g, w, h) => { g.fillStyle = '#7ef25a'; g.fillRect(0, 0, w, h); const r = RNG(77);
  for (let i = 0; i < 160; i++) { g.strokeStyle = `rgba(230,255,200,${0.15 + r() * 0.3})`; g.lineWidth = 2 + r() * 3; g.beginPath(); g.ellipse(r() * w, r() * h, 10 + r() * 40, 4 + r() * 10, r() * 3, 0, 7); g.stroke(); } }), 3, 3);
const acidTop = add(pl(AW - 0.02, AW - 0.02), new THREE.MeshBasicMaterial({ map: acidTopT, transparent: true, opacity: 0.42, depthWrite: false }), 0, 1, 0, cell, { cast: false }); acidTop.rotation.x = -Math.PI / 2; acidTop.userData.ndSkip = true; acidTop.renderOrder = 5;
const bubbles = []; { const bm = new THREE.MeshBasicMaterial({ color: '#d8ffc0', transparent: true, opacity: 0.8 }); const r = RNG(5);
  for (let i = 0; i < 60; i++) { const b = add(new THREE.SphereGeometry(0.04 + r() * 0.06, 8, 6), bm, 0, 0, 0, cell, { cast: false }); b.userData = { ...b.userData, ndSkip: true, x: (r() - 0.5) * 12, z: (r() - 0.5) * 12, s: 0.6 + r() * 0.8, ph: r() * 10 }; b.renderOrder = 6; bubbles.push(b); } }
// nostril bubbles (S.suck: stream of bubbles flowing INTO the snout at S.snout [x,y,z])
const suckB = []; { const bm = new THREE.MeshBasicMaterial({ color: '#eaffd8', transparent: true, opacity: 0.9 });
  for (let i = 0; i < 24; i++) { const b = add(new THREE.SphereGeometry(0.035, 8, 6), bm, 0, -50, 0, world, { cast: false }); b.userData.ndSkip = true; b.renderOrder = 6; suckB.push(b); } }
const doorG = new THREE.Group(); doorG.position.set(0, 0, 0); cell.add(doorG);
// ---------------- corridor outside (x = 60): long hall leading to the cell door ----------------
const hall = new THREE.Group(); hall.position.set(60, 0, 0); world.add(hall);
{ const L = 30, W = 3.6, H = 3.2;
  add(tbox(W, 0.1, L, 2), MC.hallF, 0, -0.05, -L / 2, hall, { cast: false }); add(tbox(W, 0.1, L, 2), MC.ceil, 0, H + 0.05, -L / 2, hall, { cast: false });
  add(tbox(0.2, H, L, 2), MC.hall, -W / 2 - 0.1, H / 2, -L / 2, hall); add(tbox(0.2, H, L, 2), MC.hall, W / 2 + 0.1, H / 2, -L / 2, hall);
  add(tbox(W, H, 0.2, 2), MC.hall, 0, H / 2, -L - 0.1, hall);
  // painted floor line + wall stripes
  const ln = add(pl(0.2, L), toon({ color: '#f2c230' }), 0, 0.005, -L / 2, hall, { cast: false }); ln.rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) { const st = add(pl(L, 0.25), new THREE.MeshToonMaterial({ gradientMap: grad, map: ctex(cv(256, 64, (g, w, h) => { g.drawImage(stripes.image, 0, 0); }), 24, 1) }), s * (W / 2 - 0.01), 1.0, -L / 2, hall, { cast: false }); st.rotation.y = -s * Math.PI / 2; }
  for (let z = -3; z > -L; z -= 4.5) tube(hall, 0, H - 0.06, z, 1.4);
  // side doors (plain) and the end door = SCP-173 (stencil + red light)
  for (const [x, z] of [[-1, -6], [1, -11], [-1, -16], [1, -21]]) { const d = add(tbox(0.12, 2.2, 1.1, 1), MC.steel, x * (W / 2 - 0.02), 1.1, z, hall); }
  const endDoor = add(tbox(1.6, 2.6, 0.2, 1), MC.steel, 0, 1.3, -L + 0.05, hall);
  add(pl(1.3, 0.65), new THREE.MeshToonMaterial({ gradientMap: grad, map: stencil('SCP-682', 'KETER') }), 0, 1.35, -L + 0.17, hall, { cast: false });
  const fr = add(pl(1.9, 0.18), new THREE.MeshToonMaterial({ gradientMap: grad, map: stripes }), 0, 2.72, -L + 0.17, hall, { cast: false });
  const redM = new THREE.MeshBasicMaterial({ color: '#ff3a2a' }); const red = add(new THREE.SphereGeometry(0.09, 12, 8), redM, 0, 2.95, -L + 0.25, hall, { cast: false });
  hall.userData.red = red; glowHalo(hall, 0, 2.95, -L + 0.35, '#ff4a3a', 1.2, 0.9);
}
// ---------------- lab desk (x = -30): monitor showing the tank, mug, clipboard ----------------
const lab = new THREE.Group(); lab.position.set(-30, 0, 0); world.add(lab);
add(tbox(8, 0.1, 8, 2), MC.floor, 0, -0.05, 0, lab, { cast: false }); add(tbox(8, 4, 0.2, 2), MC.wall, 0, 2, -1.6, lab);
add(tbox(1.8, 0.06, 0.8, 1), MC.steel, 0, 0.78, 0, lab); for (const [x, z] of [[-0.85, -0.35], [0.85, -0.35], [-0.85, 0.35], [0.85, 0.35]]) add(tbox(0.05, 0.78, 0.05, 1), MC.steelD, x, 0.39, z, lab);
const monC = cv(512, 320, () => {}); const monT = new THREE.CanvasTexture(monC); monT.colorSpace = THREE.SRGBColorSpace;
const drawMon = (k) => { const g = monC.getContext('2d'), w = 512, h = 320; g.fillStyle = '#0c1410'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#2a6a22'; g.fillRect(40, 150, 432, 140); g.strokeStyle = '#9aff7a'; g.lineWidth = 4; g.strokeRect(40, 60, 432, 230);
  g.fillStyle = '#16301a'; g.beginPath(); g.ellipse(250, 175, 150, 26, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(395, 168, 40, 14, -0.2, 0, 7); g.fill();
  g.fillStyle = '#9aff7a'; g.font = FONT(30, 700); g.fillText('SCP-682  ACID: 100%', 48, 44);
  if (k > 0) { g.fillStyle = '#ff4a3a'; g.font = FONT(30, 800); g.fillText('REGEN +' + Math.round(k * 100) + '%', 280, 130); }
  monT.needsUpdate = true; };
drawMon(0);
add(tbox(0.9, 0.58, 0.06, 1), toon({ color: '#1e2228' }), 0.1, 1.2, -0.25, lab); add(tbox(0.08, 0.35, 0.08, 1), MC.steelD, 0.1, 0.95, -0.25, lab);
add(pl(0.82, 0.5), new THREE.MeshBasicMaterial({ map: monT }), 0.1, 1.2, -0.215, lab, { cast: false }).userData.ndSkip = true;
glowHalo(lab, 0.1, 1.2, 0.2, '#9aff7a', 1.6, 0.4);
add(new THREE.CylinderGeometry(0.05, 0.045, 0.11, 12), toon({ color: '#e8e2d4' }), -0.55, 0.865, 0.1, lab);
add(tbox(0.3, 0.02, 0.4, 1), toon({ color: '#c8a060' }), 0.65, 0.82, 0.15, lab);
// ---------------- test arena (x = -60): big concrete hall ----------------
const arena = new THREE.Group(); arena.position.set(-60, 0, 0); world.add(arena);
{ const A = 26, H = 9; add(tbox(A, 0.1, A, 4), toon({ map: ctex(concrete(61, '#6e6a64', 8), 4, 4) }), 0, -0.05, 0, arena, { cast: false });
  for (const [x, z, w, d] of [[-A / 2, 0, 0.3, A], [A / 2, 0, 0.3, A], [0, -A / 2, A, 0.3]]) add(tbox(w, H, d, 4), MC.hall, x, H / 2, z, arena);
  add(tbox(A, 0.1, A, 3), MC.ceil, 0, H, 0, arena, { cast: false });
  for (const [x, z, w, ry] of [[0, -A / 2 + 0.16, A, 0], [-A / 2 + 0.16, 0, A, Math.PI / 2], [A / 2 - 0.16, 0, A, -Math.PI / 2]]) { const s = add(pl(w, 0.5), new THREE.MeshToonMaterial({ gradientMap: grad, map: stripes }), x, 0.3, z, arena, { cast: false }); s.rotation.y = ry; }
  for (const x of [-6, 0, 6]) for (const z of [-6, 0, 6]) tube(arena, x, H - 0.1, z, 2.4);
  const sg = add(pl(3, 1.5), new THREE.MeshToonMaterial({ gradientMap: grad, map: stencilR('TEST 682-999', 'CROSS-TEST') }), 0, 5.5, -A / 2 + 0.17, arena, { cast: false });
  // barricades for the soldiers
  for (const x of [-3, 0, 3]) add(tbox(1.8, 0.9, 0.5, 1), toon({ map: ctex(concrete(63, '#8a8680'), 1, 1) }), x, 0.45, 6.5, arena); }
// effects in the arena: muzzle flashes, explosion ball, fire, dust cloud, question marks
const fxM = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false });
const flashes = []; for (const x of [-3, 0, 3]) { const m = add(new THREE.SphereGeometry(0.18, 8, 6), fxM('#fff0a0'), -60 + x + 0.3, 1.45, 6.1, world, { cast: false }); m.userData.ndSkip = true; flashes.push(m); }
const tracers = []; for (let i = 0; i < 9; i++) { const m = add(new THREE.CylinderGeometry(0.015, 0.015, 1.2, 4), fxM('#ffe080'), 0, -50, 0, world, { cast: false }); m.userData.ndSkip = true; m.rotation.x = Math.PI / 2; tracers.push(m); }
const boom = add(new THREE.IcosahedronGeometry(1, 2), fxM('#ff8a2a', 0.9), -60, 1, -2, world, { cast: false }); boom.userData.ndSkip = true;
const boomCore = add(new THREE.IcosahedronGeometry(0.6, 2), fxM('#fff2a0', 1), -60, 1, -2, world, { cast: false }); boomCore.userData.ndSkip = true;
const smoke = []; { const r = RNG(9); for (let i = 0; i < 16; i++) { const m = add(new THREE.IcosahedronGeometry(0.6 + r() * 0.6, 1), toon({ color: '#5a5550' }), 0, -50, 0, world, { cast: false }); m.userData.d = new THREE.Vector3((r() - 0.5) * 2, 0.4 + r(), (r() - 0.5) * 2); smoke.push(m); } }
const flames = []; { const r = RNG(19); for (let i = 0; i < 26; i++) { const m = add(new THREE.ConeGeometry(0.35 + r() * 0.3, 1.4 + r() * 1.4, 7), fxM(i % 3 ? '#ff7a1a' : '#ffd23a', 0.9), 0, -50, 0, world, { cast: false }); m.userData = { ...m.userData, ndSkip: true, x: (r() - 0.5) * 6, z: (r() - 0.5) * 2.6, ph: r() * 6, s: 0.7 + r() * 0.6 }; flames.push(m); } }
const qms = []; { for (let i = 0; i < 3; i++) { const T = ctex(cv(256, 256, (g, w, h) => { g.clearRect(0, 0, w, h); g.font = FONT(220); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 18; g.strokeStyle = '#1a1418'; g.strokeText('?', w / 2, h / 2 + 10); g.fillStyle = '#e8322a'; g.fillText('?', w / 2, h / 2 + 10); }));
  const m = add(pl(1.4, 1.4), new THREE.MeshBasicMaterial({ map: T, transparent: true, alphaTest: 0.3 }), 0, -50, 0, world, { cast: false }); m.userData.ndSkip = true; qms.push(m); } }
const regenGlow = add(new THREE.SphereGeometry(1, 16, 12), fxM('#7aff5a', 0.3), 0, -50, 0, world, { cast: false }); regenGlow.userData.ndSkip = true;
// ---------------- SCP-096 cameo (pale runner) ----------------
// ---------------- SCP-096 (original cartoon design): very tall, thin, pale, long arms, egg head ----------------
// rig: shy.root (x,z,ry) > hips > spine > chest > neck > head ; chest > shL/shR > elbow > hand ; hips > hipL/R > knee > foot
const shy = { root: new THREE.Group() }; world.add(shy.root);
{ const skin = toon({ color: '#ebe5da' }), skinD = toon({ color: '#ddd5c8' });
  const seg = (len, r0, r1, mat, parent) => { const g = new THREE.Group(); parent.add(g); const m = add(new THREE.CylinderGeometry(r1, r0, len, 10), mat, 0, -len / 2, 0, g); g.userData.len = len; return g; };
  const hips = new THREE.Group(); hips.position.y = 1.08; shy.root.add(hips); shy.hips = hips;
  add(new THREE.SphereGeometry(0.13, 12, 8), skinD, 0, 0, 0, hips).scale.set(1.25, 0.8, 0.9);
  const spine = new THREE.Group(); hips.add(spine); shy.spine = spine;
  add(new THREE.CylinderGeometry(0.15, 0.11, 0.42, 10), skin, 0, 0.21, 0, spine);                  // belly (thin)
  const chest = new THREE.Group(); chest.position.y = 0.42; spine.add(chest); shy.chest = chest;
  add(new THREE.CylinderGeometry(0.2, 0.15, 0.34, 10), skin, 0, 0.17, 0, chest);
  for (let k = 0; k < 4; k++) add(new THREE.TorusGeometry(0.165 - k * 0.006, 0.008, 4, 16, Math.PI), skinD, 0, 0.05 + k * 0.07, 0.02, chest).rotation.set(0, 0, 0); // ribs hint
  const neck = new THREE.Group(); neck.position.y = 0.34; chest.add(neck); shy.neck = neck;
  add(new THREE.CylinderGeometry(0.045, 0.055, 0.16, 8), skin, 0, 0.08, 0, neck);
  const head = new THREE.Group(); head.position.y = 0.16; neck.add(head); shy.head = head;
  const skull = add(new THREE.SphereGeometry(0.15, 16, 12), skin, 0, 0.14, 0, head); skull.scale.set(0.95, 1.25, 1.0);
  // face plane (front, +z) — drawn only in the final reveal; normally hidden behind hands or turned away
  const faceC = document.createElement('canvas'); faceC.width = faceC.height = 256; const fg = faceC.getContext('2d');
  fg.fillStyle = 'rgba(0,0,0,0)'; fg.clearRect(0, 0, 256, 256);
  fg.fillStyle = '#1a1418'; fg.beginPath(); fg.ellipse(86, 104, 15, 20, 0, 0, 7); fg.fill(); fg.beginPath(); fg.ellipse(170, 104, 15, 20, 0, 0, 7); fg.fill();
  fg.fillStyle = '#fff'; fg.beginPath(); fg.arc(80, 98, 4, 0, 7); fg.fill(); fg.beginPath(); fg.arc(164, 98, 4, 0, 7); fg.fill();
  shy.faceMouth = (open) => { fg.clearRect(0, 140, 256, 116); fg.fillStyle = '#2a1018'; fg.beginPath(); fg.ellipse(128, 160 + open * 40, 34 + open * 6, 6 + open * 60, 0, 0, 7); fg.fill();
    if (open > 0.3) { fg.fillStyle = '#f4f1ea'; for (let k = 0; k < 6; k++) fg.fillRect(100 + k * 10, 160 - open * 10, 6, 10); } faceT.needsUpdate = true; };
  const faceT = new THREE.CanvasTexture(faceC); faceT.colorSpace = THREE.SRGBColorSpace;
  const face = add(new THREE.PlaneGeometry(0.3, 0.3), new THREE.MeshBasicMaterial({ map: faceT, transparent: true, alphaTest: 0.2 }), 0, 0.12, 0.152, head, { cast: false }); face.userData.ndSkip = true; shy.face = face; shy.faceMouth(0);
  const arm = (s) => { const sh = new THREE.Group(); sh.position.set(s * 0.21, 0.3, 0); chest.add(sh);
    add(new THREE.SphereGeometry(0.06, 8, 6), skin, 0, 0, 0, sh);
    const up = seg(0.72, 0.045, 0.05, skin, sh); const el = new THREE.Group(); el.position.y = -0.72; up.add(el);
    add(new THREE.SphereGeometry(0.042, 8, 6), skinD, 0, 0, 0, el);
    const lo = seg(0.66, 0.035, 0.042, skin, el); const hd = new THREE.Group(); hd.position.y = -0.66; lo.add(hd);
    const palm = add(new THREE.BoxGeometry(0.1, 0.16, 0.035), skin, 0, -0.08, 0, hd);
    for (let k = 0; k < 4; k++) add(new THREE.CylinderGeometry(0.011, 0.013, 0.13, 5), skin, -0.04 + k * 0.027, -0.22, 0, hd);
    return { sh, up, el, hd }; };
  shy.L = arm(1); shy.R = arm(-1);
  const leg = (s) => { const hp = new THREE.Group(); hp.position.set(s * 0.09, -0.04, 0); hips.add(hp);
    const th = seg(0.52, 0.055, 0.07, skin, hp); const kn = new THREE.Group(); kn.position.y = -0.52; th.add(kn);
    add(new THREE.SphereGeometry(0.05, 8, 6), skinD, 0, 0, 0, kn); const sn = seg(0.5, 0.04, 0.05, skin, kn);
    const ft = add(new THREE.BoxGeometry(0.09, 0.05, 0.24), skin, 0, -0.52, 0.07, sn);
    return { hp, kn }; };
  shy.LL = leg(1); shy.LR = leg(-1);
  // burlap bag (hidden unless S.bag)
  const bagT = ctex(cv(256, 256, (g, w, h) => { g.fillStyle = '#9a7a52'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(60,40,20,.35)'; g.lineWidth = 2; for (let i = 0; i < w; i += 6) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(w, i); g.stroke(); } }), 2, 2);
  shy.bag = add(new THREE.CylinderGeometry(0.19, 0.17, 0.42, 12), toon({ map: bagT }), 0, 0.12, 0, head); shy.bag.visible = false;
  const tie = add(new THREE.TorusGeometry(0.1, 0.02, 6, 14), toon({ color: '#5a4630' }), 0, -0.07, 0, shy.bag); tie.position.y = -0.19; tie.rotation.x = Math.PI / 2;
}
// pose: all angles in radians. P = { crouch, lean, headX, headY, L: [shX, shZ, el], R: [...], legs: [hipL, kneeL, hipR, kneeR], bag, face, mouth, sit }
function shyPose(P) {
  const d = (v, k) => (v === undefined ? k : v);
  shy.root.position.set(P.x || 0, P.y || 0, P.z || 0); shy.root.rotation.set(0, P.ry || 0, 0);
  shy.hips.position.y = 1.08 - d(P.crouch, 0) * 0.55; shy.hips.rotation.set(d(P.hipTilt, 0), 0, 0);
  shy.spine.rotation.set(d(P.lean, 0.15), d(P.twist, 0), d(P.side, 0)); shy.chest.rotation.set(d(P.hunch, 0.2), 0, 0);
  shy.neck.rotation.set(d(P.headX, 0.25), d(P.headY, 0), d(P.headZ, 0)); shy.head.rotation.set(0, 0, 0);
  const A = (a, v) => { a.sh.rotation.set(v[0], v[3] || 0, v[1]); a.el.rotation.set(v[2], 0, 0); a.hd.rotation.set(v[4] || 0, 0, 0); };
  A(shy.L, P.L || [0.05, 0.12, -0.12]); A(shy.R, P.R || [0.05, -0.12, -0.12]);
  const g = P.legs || [0, 0, 0, 0]; shy.LL.hp.rotation.x = g[0]; shy.LL.kn.rotation.x = g[1]; shy.LR.hp.rotation.x = g[2]; shy.LR.kn.rotation.x = g[3];
  shy.bag.visible = !!P.bag; shy.face.visible = !!P.face; if (P.face && shy._m !== P.mouth) { shy._m = P.mouth; shy.faceMouth(P.mouth || 0); }
}
// ---------------- SCP-173 cameo (concrete totem) ----------------
// ---------------- the statue (original design) ----------------
// a crude, slightly hunched concrete totem: wide stump legs, tapering chunky torso, rebar poking out, a big flat head
// with a hand-sprayed face (one huge ring eye, one small eye, zig-zag mouth) and teal / orange spray streaks.
const statue = new THREE.Group(); world.add(statue); statue.position.set(-400, 0, 0);
{ const conc = toon({ map: ctex(concrete(21, '#a29d93'), 1, 1) }), conc2 = toon({ map: ctex(concrete(22, '#958f85'), 1, 1) });
  const spray = (seed, w, h) => ctex(cv(512, 512, (g, W_, H_) => { g.drawImage(concrete(seed, '#a29d93'), 0, 0); const r = RNG(seed + 1);
    for (const col of ['rgba(40,170,160,.8)', 'rgba(240,120,40,.8)', 'rgba(40,170,160,.6)']) { g.strokeStyle = col; g.lineWidth = 14 + r() * 12; g.lineCap = 'round';
      g.beginPath(); let x = r() * W_, y = r() * H_ * 0.3; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (r() - 0.5) * 180; y += 80 + r() * 40; g.lineTo(x, y); } g.stroke();
      for (let k = 0; k < 40; k++) { g.fillStyle = col; g.beginPath(); g.arc(x + (r() - 0.5) * 90, y + (r() - 0.5) * 90, 2 + r() * 4, 0, 7); g.fill(); } } }), w, h);
  const torsoM = toon({ map: spray(31, 1, 1) });
  // legs
  for (const s of [-1, 1]) { const l = add(new THREE.CylinderGeometry(0.17, 0.22, 0.75, 7), conc2, s * 0.2, 0.37, 0, statue); l.rotation.z = s * 0.06; }
  // torso: stacked tapered blocks, a little twisted
  const t1 = add(new THREE.CylinderGeometry(0.38, 0.33, 0.6, 6), torsoM, 0, 1.02, 0, statue); t1.rotation.y = 0.2;
  const t2 = add(new THREE.CylinderGeometry(0.33, 0.4, 0.5, 6), torsoM, 0.02, 1.55, 0.02, statue); t2.rotation.y = -0.15;
  // arms: long, thin, hanging slightly forward
  for (const s of [-1, 1]) { const a = add(new THREE.CylinderGeometry(0.08, 0.11, 0.95, 6), conc2, s * 0.46, 1.25, 0.08, statue); a.rotation.z = s * 0.12; a.rotation.x = -0.12;
    add(new THREE.DodecahedronGeometry(0.11, 0), conc2, s * 0.52, 0.76, 0.14, statue); }
  // neck + head (big flat slab head with the sprayed face on +z)
  add(new THREE.CylinderGeometry(0.1, 0.12, 0.2, 6), conc2, 0, 1.88, 0, statue);
  const headG = new THREE.Group(); headG.position.set(0, 2.18, 0.02); statue.add(headG); statue.userData.head = headG;
  const face = ctex(cv(512, 512, (g, W_, H_) => { g.drawImage(concrete(41, '#aca69b'), 0, 0);
    g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeStyle = '#ef7a2a'; g.lineWidth = 26; g.beginPath(); g.arc(180, 220, 78, 0, 7); g.stroke();             // big ring eye (orange)
    g.fillStyle = '#16141a'; g.beginPath(); g.arc(186, 226, 30, 0, 7); g.fill();
    g.strokeStyle = '#2fb0a2'; g.lineWidth = 20; g.beginPath(); g.arc(352, 236, 34, 0, 7); g.stroke();             // small eye (teal)
    g.fillStyle = '#16141a'; g.beginPath(); g.arc(352, 240, 12, 0, 7); g.fill();
    g.strokeStyle = '#16141a'; g.lineWidth = 18; g.beginPath(); g.moveTo(140, 380); for (let k = 0; k < 7; k++) g.lineTo(160 + k * 34, k % 2 ? 350 : 400); g.stroke(); // zig-zag mouth
    g.strokeStyle = 'rgba(239,122,42,.85)'; g.lineWidth = 10; g.beginPath(); g.moveTo(180, 300); g.lineTo(170, 470); g.stroke();                               // drip under the eye
    for (let k = 0; k < 60; k++) { g.fillStyle = k % 2 ? 'rgba(47,176,162,.7)' : 'rgba(239,122,42,.7)'; g.beginPath(); g.arc(80 + Math.random() * 360, 120 + Math.random() * 320, 2 + Math.random() * 4, 0, 7); g.fill(); }
  }));
  const headMats = [conc2, conc2, conc2, conc2, toon({ map: face }), conc2];
  const head = add(new THREE.BoxGeometry(0.62, 0.52, 0.34), headMats, 0, 0, 0, headG); head.rotation.z = 0.05;
  // rebar sticking out (rusty)
  const rust = toon({ color: '#8a4a2a' });
  for (const [x, y, z, rx_, rz] of [[0.2, 2.42, -0.05, 0.3, -0.4], [-0.25, 1.75, -0.2, -0.6, 0.5], [0.42, 1.0, -0.1, 0.2, -1.1], [-0.1, 2.45, 0.05, -0.2, 0.25]]) {
    const b = add(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 6), rust, x, y, z, statue); b.rotation.set(rx_, 0, rz); }
}
// ---------------- SCP-682: Meshy reptile model, painted in a dark sick-green with rust spots; spikes grow when it adapts ----------------
const CR = await loadGLB('models/croc.glb');
const croc = autoRig(placeGLB(CR, world, { x: 0, z: 0, ry: 0, length: 9, toon, paint: { base: '#55604a', belly: '#b8ab86', back: '#343c2c', spot: '#7a3022', stripes: 9, spots: 0.18 } }));
croc.g.rotation.order = 'YXZ'; console.log('croc rig', croc.rig && croc.rig.summary);
{ croc.root.updateMatrixWorld(true); const bb = new THREE.Box3().setFromObject(croc.root); console.log('croc bb', JSON.stringify(bb.min), JSON.stringify(bb.max)); croc.bb = bb; }
const spikes = new THREE.Group(); croc.g.add(spikes);
{ const sm = toon({ color: '#c8b48a' }), H = croc.bb.max.y, L = croc.bb.max.z - croc.bb.min.z;
  for (let i = 0; i < 11; i++) { const z = croc.bb.min.z + L * (0.18 + i * 0.055); const s = add(new THREE.ConeGeometry(0.16, 0.7, 6), sm, 0, H * 0.62 - Math.abs(i - 4) * 0.03, z, spikes); s.rotation.x = -0.35; s.userData.base = s.position.clone(); }
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) { const s = add(new THREE.ConeGeometry(0.09, 0.45, 5), sm, sx * 0.55, H * 0.4, croc.bb.min.z + L * (0.3 + i * 0.1), spikes); s.rotation.z = -sx * 1.2; } }

const bricks = []; { const bw = 3.6 / 4, bh = 3.2 / 4; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const b = add(tbox(bw - 0.02, bh - 0.02, 0.3, 1), MC.hall, -1.8 + bw * (i + 0.5), bh * (j + 0.5), -14, hall); b.userData.home = b.position.clone(); b.userData.v = new THREE.Vector3((i - 1.5) * 0.9, 1 + j * 0.6, 3 + ((i * 7 + j * 3) % 5)); b.userData.r = new THREE.Vector3((i + j) % 3, (i * 2 + j) % 4, 1); bricks.push(b); } }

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

// ---------------- SCP-999 play room (x = -90): pastel walls, rug, toys, candy bowl ----------------
const play = new THREE.Group(); play.position.set(-90, 0, 0); world.add(play);
{ const wallp = ctex(cv(512, 512, (g, w, h) => { g.fillStyle = '#f6d8b0'; g.fillRect(0, 0, w, h); for (let y = 40; y < h; y += 110) for (let x = 40; x < w; x += 110) { g.fillStyle = 'rgba(255,140,60,.18)'; g.beginPath(); g.arc(x + (y % 220 ? 55 : 0), y, 18, 0, 7); g.fill(); } }), 2, 1);
  const wm = toon({ map: wallp });
  add(tbox(9, 0.1, 9, 2), toon({ map: ctex(cv(256, 256, (g, w, h) => { g.fillStyle = '#c8a07a'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(80,40,20,.35)'; g.lineWidth = 3; for (let y = 0; y < h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); } }), 3, 3) }), 0, -0.05, 0, play, { cast: false });
  add(tbox(9, 3.4, 0.2, 2), wm, 0, 1.7, -3.5, play); add(tbox(0.2, 3.4, 9, 2), wm, -4.3, 1.7, 1, play); add(tbox(0.2, 3.4, 9, 2), wm, 4.3, 1.7, 1, play); add(tbox(9, 0.1, 9, 2), toon({ color: '#f4ece0' }), 0, 3.45, 1, play, { cast: false });
  const rug = add(new THREE.CylinderGeometry(1.8, 1.8, 0.03, 32), toon({ color: '#7ac0e8' }), 0, 0.015, 0, play, { cast: false });
  add(new THREE.CylinderGeometry(1.3, 1.3, 0.035, 32), toon({ color: '#f6f0e0' }), 0, 0.02, 0, play, { cast: false });
  add(pl(1.8, 0.9), new THREE.MeshToonMaterial({ gradientMap: grad, map: stencilR('SCP-999', 'SAFE') }), 0, 2.5, -3.39, play, { cast: false });
  // toys: ball, blocks, rubber duck-ish shape, bean bag
  add(new THREE.SphereGeometry(0.22, 16, 12), toon({ color: '#e84a5a' }), 1.9, 0.22, 0.8, play);
  for (const [x, z, c] of [[-1.9, 0.9, '#f2c230'], [-1.6, 1.2, '#4ab06a'], [-1.75, 1.05, '#4a7ae8']]) add(tbox(0.3, 0.3, 0.3, 1), toon({ color: c }), x, 0.15, z, play).rotation.y = x;
  add(new THREE.SphereGeometry(0.6, 16, 12), toon({ color: '#a86ae0' }), 2.6, 0.35, -2.2, play).scale.set(1, 0.6, 1);
  // candy bowl on a low table
  add(new THREE.CylinderGeometry(0.5, 0.5, 0.06, 20), toon({ color: '#f4f0e8' }), -1.6, 0.55, -1.8, play); add(new THREE.CylinderGeometry(0.05, 0.05, 0.52, 8), toon({ color: '#d0c8b8' }), -1.6, 0.26, -1.8, play);
  add(new THREE.SphereGeometry(0.32, 20, 10, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), toon({ color: '#ffffff', side: THREE.DoubleSide }), -1.6, 0.86, -1.8, play);
  play.userData.bowl = new THREE.Vector3(-91.6, 0.8, -1.8);
  for (let y = 1.2; y < 3.3; y += 0.7) for (const x of [-3, 3]) tube(play, x, 3.38, y - 2.5, 1.2);
}
const CANDY_C = ['#e84a5a', '#f2c230', '#4ab06a', '#4a7ae8', '#ff8a2a', '#a86ae0'];
const candies = []; { const r = RNG(91); for (let i = 0; i < 26; i++) { const m = add(new THREE.SphereGeometry(0.06, 10, 8), toon({ color: CANDY_C[i % 6] }), 0, -50, 0, world, { cast: false }); m.scale.set(1, 0.55, 1); m.userData = { ...m.userData, a: r() * 6.28, r: r() * 0.22, y: r() * 0.1, d: r() }; candies.push(m); } }
// floating fx: hearts, sparkles, Zzz, laughter "HA" text
const heartT = ctex(cv(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#ff5a7a'; g.strokeStyle = '#7a1a2a'; g.lineWidth = 8; g.beginPath(); g.moveTo(64, 112); g.bezierCurveTo(4, 64, 14, 10, 64, 38); g.bezierCurveTo(114, 10, 124, 64, 64, 112); g.fill(); g.stroke(); }));
const zT = ctex(cv(128, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.font = FONT(110); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = '#1a1418'; g.strokeText('Z', 64, 66); g.fillStyle = '#9ad8ff'; g.fillText('Z', 64, 66); }));
const haT = ctex(cv(256, 128, (g, w, h) => { g.clearRect(0, 0, w, h); g.font = FONT(100); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 14; g.strokeStyle = '#1a1418'; g.strokeText('HA!', 128, 68); g.fillStyle = '#ffd23a'; g.fillText('HA!', 128, 68); }));
const mkFx = (T, n, w, h) => { const a = []; for (let i = 0; i < n; i++) { const m = add(pl(w, h), new THREE.MeshBasicMaterial({ map: T, transparent: true, alphaTest: 0.2, depthWrite: false }), 0, -50, 0, world, { cast: false }); m.userData.ndSkip = true; m.renderOrder = 5; a.push(m); } return a; };
const hearts = mkFx(heartT, 8, 0.35, 0.35), zzz = mkFx(zT, 4, 0.9, 0.9), has = mkFx(haT, 5, 1.4, 0.7);
const sparkles = []; { for (let i = 0; i < 24; i++) { const m = add(new THREE.OctahedronGeometry(0.05, 0), fxM('#fff6a0', 0.95), 0, -50, 0, world, { cast: false }); m.userData.ndSkip = true; sparkles.push(m); } }
// laughter energy wave: expanding glowing ring + dome
const waveRing = add(new THREE.TorusGeometry(1, 0.18, 10, 48), fxM('#ff6ad8', 0.85), -60, 1, -2, world, { cast: false }); waveRing.rotation.x = Math.PI / 2; waveRing.userData.ndSkip = true;
const waveDome = add(new THREE.SphereGeometry(1, 24, 16), fxM('#ffb0f0', 0.35), -60, 0, -2, world, { cast: false }); waveDome.userData.ndSkip = true;
// ---------------- SCP-999 (original cartoon design): orange see-through slime dome with a happy face and stretchy pseudopods ----------------
const blob = { root: new THREE.Group() }; world.add(blob.root);
{ const jelly = new THREE.MeshToonMaterial({ gradientMap: grad, color: '#ff9a2a', transparent: true, opacity: 0.88 }); blob.jelly = jelly;
  const core = toon({ color: '#ff7a10' });
  blob.body = add(new THREE.SphereGeometry(0.55, 28, 18), jelly, 0, 0.42, 0, blob.root); blob.body.scale.set(1, 0.78, 1);
  blob.core = add(new THREE.SphereGeometry(0.3, 16, 12), core, 0.05, 0.36, -0.05, blob.root); blob.core.scale.set(1, 0.7, 1);
  blob.shine = add(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff4dc', transparent: true, opacity: 0.8 }), -0.22, 0.72, 0.25, blob.root, { cast: false }); blob.shine.scale.set(1, 0.6, 0.5); blob.shine.userData.ndSkip = true;
  // face
  const fc = document.createElement('canvas'); fc.width = fc.height = 256; const fg = fc.getContext('2d'); const fT = new THREE.CanvasTexture(fc); fT.colorSpace = THREE.SRGBColorSpace;
  blob.drawFace = (mode) => { fg.clearRect(0, 0, 256, 256); fg.fillStyle = '#2a1408';
    if (mode === 'sleep' || mode === 'blink') { fg.lineWidth = 10; fg.strokeStyle = '#2a1408'; for (const x of [84, 172]) { fg.beginPath(); fg.arc(x, 96, 22, 0.15 * Math.PI, 0.85 * Math.PI); fg.stroke(); } }
    else if (mode === 'wink') { fg.beginPath(); fg.ellipse(84, 96, 20, 26, 0, 0, 7); fg.fill(); fg.lineWidth = 10; fg.strokeStyle = '#2a1408'; fg.beginPath(); fg.arc(172, 104, 22, 1.15 * Math.PI, 1.85 * Math.PI); fg.stroke(); }
    else if (mode === 'creepy') { fg.fillStyle = '#0a0202'; for (const x of [80, 176]) { fg.beginPath(); fg.ellipse(x, 92, 34, 42, x < 128 ? 0.25 : -0.25, 0, 7); fg.fill(); fg.fillStyle = '#ffffff'; fg.beginPath(); fg.arc(x, 98, 5, 0, 7); fg.fill(); fg.fillStyle = '#0a0202'; }
      fg.beginPath(); fg.moveTo(36, 140); fg.quadraticCurveTo(128, 250, 220, 140); fg.quadraticCurveTo(128, 176, 36, 140); fg.fill();
      fg.fillStyle = '#f4ead0'; for (let k = 0; k < 11; k++) { const x = 44 + k * 16.8, yt = 146 + Math.sin(k / 10 * Math.PI) * 20; fg.beginPath(); fg.moveTo(x, yt); fg.lineTo(x + 8, yt + 22); fg.lineTo(x + 16, yt); fg.fill(); const yb = 150 + Math.sin(k / 10 * Math.PI) * 62; fg.beginPath(); fg.moveTo(x, yb); fg.lineTo(x + 8, yb - 18); fg.lineTo(x + 16, yb); fg.fill(); }
      fT.needsUpdate = true; return; }
    else { for (const x of [84, 172]) { fg.beginPath(); fg.ellipse(x, 96, 20, 26, 0, 0, 7); fg.fill(); fg.fillStyle = '#ffffff'; fg.beginPath(); fg.arc(x - 6, 86, 7, 0, 7); fg.fill(); fg.fillStyle = '#2a1408'; } }
    fg.fillStyle = 'rgba(255,90,110,.45)'; for (const x of [52, 204]) { fg.beginPath(); fg.ellipse(x, 138, 22, 13, 0, 0, 7); fg.fill(); }
    fg.fillStyle = '#2a1408'; fg.beginPath(); if (mode === 'laugh' || mode === 'wink') { fg.moveTo(80, 140); fg.quadraticCurveTo(128, 230, 176, 140); fg.closePath(); fg.fill(); fg.fillStyle = '#ff6a7a'; fg.beginPath(); fg.ellipse(128, 182, 24, 14, 0, 0, 7); fg.fill(); }
    else { fg.lineWidth = 10; fg.strokeStyle = '#2a1408'; fg.arc(128, 132, 44, 0.15 * Math.PI, 0.85 * Math.PI); fg.stroke(); }
    fT.needsUpdate = true; };
  blob.face = add(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: fT, transparent: true, alphaTest: 0.1, depthTest: true }), 0, 0.48, 0.58, blob.root, { cast: false }); blob.face.userData.ndSkip = true; blob.face.renderOrder = 4; blob.drawFace('happy'); blob._m = 'happy';
  // two stretchy pseudopods (arms) from the sides
  blob.arms = [-1, 1].map((s) => { const g = new THREE.Group(); g.position.set(s * 0.42, 0.35, 0.1); blob.root.add(g);
    const seg = add(new THREE.CylinderGeometry(0.07, 0.11, 1, 10), jelly, 0, 0.5, 0, g); const tip = add(new THREE.SphereGeometry(0.1, 10, 8), jelly, 0, 1, 0, g); return { g, seg, tip, s }; });
}
// P = { x, y, z, ry, sq (squash -1..1), hop (0..1 height), arms:[len,angZ,angX] , face, s }
function blobPose(P, f) {
  const d = (v, k) => (v === undefined ? k : v);
  blob.root.visible = (P.x ?? 400) < 300;
  const wob = 0.04 * Math.sin(f * 0.25) + d(P.sq, 0) * 0.25;
  blob.root.position.set(P.x ?? 400, (P.y || 0) + d(P.hop, 0) * 0.6, P.z || 0); blob.root.rotation.set(0, P.ry || 0, d(P.tilt, 0));
  const s = d(P.s, 1); blob.root.scale.set(s * (1 + wob * 0.6), s * (1 - wob), s * (1 + wob * 0.6));
  const al = P.arms || [0, 0, 0]; blob.arms.forEach((a) => { const L = Math.max(0.001, al[0]); a.g.visible = al[0] > 0.02; a.seg.scale.set(1, L, 1); a.seg.position.y = L / 2; a.tip.position.y = L;
    a.g.rotation.set(d(al[2], 0) + 0.15 * Math.sin(f * 0.6 + a.s) * d(P.wiggle, 0), 0, -a.s * d(al[1], 1.0)); });
  const m = P.face || 'happy'; if (m !== blob._m) { blob._m = m; blob.drawFace(m); }
  blob.jelly.color.set(P.dark ? '#b84a08' : '#ff9a2a');
}

// ================= 682 vs 001: desert, the Gate, the Gate Guardian (original design), drones, slash, ash =================
const GX = -500, GZ = 0;   // site origin; gate at GZ-120, guardian at GZ-100, "1 km" line at GZ-40
const site = new THREE.Group(); site.position.set(GX, 0, GZ); world.add(site);
{ const sandT = ctex(cv(512, 512, (g, w, h) => { const r = RNG(1); g.fillStyle = '#b58a5a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2500; i++) { g.fillStyle = r() < 0.5 ? 'rgba(90,60,35,.18)' : 'rgba(230,200,150,.16)'; g.fillRect(r() * w, r() * h, 2 + r() * 6, 1 + r() * 2); } }), 60, 60);
  const fl = add(new THREE.PlaneGeometry(1400, 1400), toon({ map: sandT }), 0, 0, -200, site, { cast: false }); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true;
  const r = RNG(5); for (let i = 0; i < 40; i++) { const s = 10 + r() * 40; const d = add(new THREE.SphereGeometry(s, 16, 8), toon({ color: r() < 0.5 ? '#a87d50' : '#9a7048' }), (r() - 0.5) * 900, -s * 0.82, -200 - r() * 500 + (r() < 0.3 ? 300 : 0), site, { cast: false }); if (Math.abs(d.position.x) < 70) d.position.x += 140 * Math.sign(d.position.x || 1); }
  // the Gate: two colossal pillars + massive closed doors + arch
  const st = toon({ color: '#6a5a4a' }), st2 = toon({ color: '#4c4036' }), gold = toon({ color: '#c8a040' });
  for (const s of [-1, 1]) { add(tbox(14, 90, 14, 6), st, s * 34, 45, -122, site); add(tbox(18, 6, 18, 2), st2, s * 34, 3, -122, site); add(tbox(18, 6, 18, 2), st2, s * 34, 88, -122, site);
    add(tbox(24, 72, 4, 6), st2, s * 13.5, 36, -124, site); for (let k = 0; k < 6; k++) add(tbox(18, 1.4, 0.6, 1), gold, s * 13.5, 8 + k * 11, -121.8, site); }
  add(tbox(84, 10, 16, 4), st, 0, 95, -122, site); add(tbox(3, 72, 4.4, 1), gold, 0, 36, -123.6, site);
  // walls running off to the sides
  for (const s of [-1, 1]) add(tbox(400, 40, 8, 10), st2, s * 241, 20, -124, site);
  // "1 km" line markers
  const lineM = toon({ color: '#c83020' }); for (let x = -60; x <= 60; x += 6) add(tbox(3, 0.12, 0.6, 1), lineM, x, 0.06, -40, site, { cast: false });
  const kmT = ctex(cv(256, 128, (g, w, h) => { g.fillStyle = '#d8d0c0'; g.fillRect(0, 0, w, h); g.fillStyle = '#c83020'; g.font = FONT(80); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('1 KM', w / 2, h / 2); }));
  for (const x of [-14, 14]) { add(tbox(0.15, 2.6, 0.15, 1), toon({ color: '#333' }), x, 1.3, -40, site); add(pl(2.2, 1.1), toon({ map: kmT }), x, 2.4, -39.9, site, { cast: false }); }
  // observation post (Site 0) near the camera side
  add(tbox(6, 3, 5, 2), toon({ color: '#7a7a70' }), 22, 1.5, 70, site); add(tbox(6.4, 0.3, 5.4, 1), toon({ color: '#555' }), 22, 3.1, 70, site);
}
// flame canvas
const flameTex = (seed, w = 128, h = 256) => { const T = []; for (let k = 0; k < 4; k++) T.push(ctex(cv(w, h, (g, W, H) => { const r = RNG(seed + k * 31); g.clearRect(0, 0, W, H);
  for (let i = 0; i < 40; i++) { const x = W / 2 + (r() - 0.5) * W * 0.5 * (1 - i / 60), y = H * (0.25 + r() * 0.7), rr = W * (0.12 + r() * 0.22); const gr = g.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, 'rgba(255,250,210,0.9)'); gr.addColorStop(0.35, 'rgba(255,190,60,0.75)'); gr.addColorStop(0.75, 'rgba(240,80,20,0.35)'); gr.addColorStop(1, 'rgba(200,40,10,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, 6.3); g.fill(); }
  const gr2 = g.createLinearGradient(0, 0, 0, H); gr2.addColorStop(0, 'rgba(0,0,0,1)'); gr2.addColorStop(0.35, 'rgba(0,0,0,0)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = gr2; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over'; }))); return T; };
const FT = flameTex(11);
const addM = (map, o = 1) => new THREE.MeshBasicMaterial({ map, transparent: true, opacity: o, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
// Gate Guardian (original look): tall glowing figure of white-gold fire, faceless bright head, four flame wings, blazing blade
const GG = new THREE.Group(); GG.position.set(0, 0, -100); GG.scale.setScalar(1.8); site.add(GG);
const ggBody = new THREE.MeshBasicMaterial({ color: '#ffd890' }), ggCore = new THREE.MeshBasicMaterial({ color: '#fff8e0' });
{ const b = add(new THREE.CapsuleGeometry(2.2, 11, 6, 16), ggBody, 0, 10.5, 0, GG, { cast: false }); b.scale.set(1, 1, 0.7);
  add(new THREE.ConeGeometry(5.2, 13, 16, 1, true), ggBody, 0, 6.5, 0, GG, { cast: false });           // robe of flame
  add(new THREE.SphereGeometry(1.9, 16, 12), ggCore, 0, 19.2, 0, GG, { cast: false });                 // faceless blazing head
  const halo = add(new THREE.TorusGeometry(2.8, 0.18, 8, 40), ggCore, 0, 19.6, -0.8, GG, { cast: false });
  for (const s of [-1, 1]) { const a = add(new THREE.CapsuleGeometry(0.7, 8, 4, 10), ggBody, s * 3.0, 12.5, 0.4, GG, { cast: false }); a.rotation.z = s * 0.35; } }
for (const m of GG.children) m.userData.ndSkip = true;
const wings = []; [[-1, 0.5], [1, 0.5], [-1, -0.25], [1, -0.25]].forEach(([s, a], i) => { const p = new THREE.Group(); p.position.set(s * 1.6, 15.5, -1.2); GG.add(p);
  const m = add(pl(9, 22), addM(FT[i % 4], 0.95), s * 5, 6, 0, p, { cast: false }); m.userData.ndSkip = true; p.rotation.z = -s * (0.9 + a * 0.9); p.rotation.y = s * 0.25; wings.push({ p, m, s, a, i }); });
const robeFl = []; for (let i = 0; i < 6; i++) { const m = add(pl(6, 14), addM(FT[i % 4], 0.8), Math.sin(i * 1.05) * 3.2, 6, Math.cos(i * 1.05) * 2.4, GG, { cast: false }); m.rotation.y = i * 1.05; m.userData.ndSkip = true; robeFl.push(m); }
const sword = new THREE.Group(); sword.position.set(4.4, 9.5, 2.0); GG.add(sword);
{ const bl = add(tbox(0.7, 22, 0.25, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), 0, 11, 0, sword, { cast: false }); bl.userData.ndSkip = true;
  const gl = add(pl(4.5, 26), addM(FT[2], 0.95), 0, 11, 0.2, sword, { cast: false }); gl.userData.ndSkip = true; sword.userData.gl = gl;
  add(tbox(3.4, 0.6, 0.6, 1), new THREE.MeshBasicMaterial({ color: '#ffd060' }), 0, 0, 0, sword, { cast: false }).userData.ndSkip = true; }
const ggLight = new THREE.PointLight('#ffb050', 0, 300, 1.2); ggLight.position.set(GX, 40, GZ - 85); world.add(ggLight);
// slash (fire beam) + blast + ash
const slash = add(pl(18, 140), addM(FT[1], 1), 0, -200, 0, world, { cast: false }); slash.userData.ndSkip = true;
const blast = add(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshBasicMaterial({ color: '#fff4d0', transparent: true, opacity: 1, depthWrite: false }), 0, -200, 0, world, { cast: false }); blast.userData.ndSkip = true;
const ash = []; { const r = RNG(33); for (let i = 0; i < 60; i++) { const m = add(new THREE.IcosahedronGeometry(0.12 + r() * 0.2, 0), fxM(r() < 0.5 ? '#3a3632' : '#ff8a3a', 0.9), 0, -200, 0, world, { cast: false }); m.userData = { ...m.userData, ndSkip: true, d: new THREE.Vector3((r() - 0.5) * 6, 2 + r() * 6, (r() - 0.5) * 6), sp: r() }; ash.push(m); } }
// drones (100)
const drones = []; { const dm = toon({ color: '#2a2e36' }), rm = toon({ color: '#888' }); const r = RNG(100);
  for (let i = 0; i < 100; i++) { const g = new THREE.Group(); world.add(g); add(tbox(0.5, 0.14, 0.5, 1), dm, 0, 0, 0, g); for (const [x, z] of [[-0.35, -0.35], [0.35, -0.35], [-0.35, 0.35], [0.35, 0.35]]) add(new THREE.CylinderGeometry(0.2, 0.2, 0.02, 10), rm, x, 0.1, z, g, { cast: false });
    g.userData = { x: (i % 20 - 9.5) * 4 + (r() - 0.5), y: 8 + Math.floor(i / 20) * 3 + r(), z: r() * 4 }; drones.push(g); } }
const dFlash = []; for (let i = 0; i < 100; i++) { const m = add(new THREE.SphereGeometry(0.9, 8, 6), fxM('#fff2c0', 1), 0, -200, 0, world, { cast: false }); m.userData.ndSkip = true; dFlash.push(m); }
function siteState(S, f) {
  const on = !!S.site; site.visible = on; GG.visible = on && S.gg !== false; ggLight.intensity = on ? (S.ggI ?? 3) : 0;
  if (!on) { slash.position.y = -200; blast.position.y = -200; ash.forEach((m) => (m.position.y = -200)); drones.forEach((d) => (d.visible = false)); dFlash.forEach((m) => (m.position.y = -200)); return; }
  wings.forEach((w) => { w.m.material.map = FT[(Math.floor(f / 3) + w.i) % 4]; w.p.rotation.z = -w.s * (0.9 + w.a * 0.9) + 0.06 * Math.sin(f * 0.07 + w.i); w.m.scale.set(1, 1 + 0.06 * Math.sin(f * 0.5 + w.i), 1); });
  robeFl.forEach((m, i) => { m.material.map = FT[(Math.floor(f / 3) + i) % 4]; m.scale.y = 1 + 0.08 * Math.sin(f * 0.6 + i); });
  sword.userData.gl.material.map = FT[(Math.floor(f / 2)) % 4];
  const sw = S.swing || 0; sword.rotation.set(-sw * 1.9, 0, -0.15 + sw * 0.1); sword.position.set(4.4, 9.5 + sw * 4, 2.0 + sw * 4);
  // drones
  const D = S.drones; drones.forEach((d, i) => { const u = d.userData; d.visible = !!D && D.t < 1 + (i % 7) * 0; if (!D) return; const z = D.z0 + u.z - D.t * D.dz; d.position.set(GX + u.x, u.y + 0.3 * Math.sin(f * 0.2 + i), GZ + z); d.rotation.y = f * 0.02;
    const gone = D.kill >= 0 && f >= D.kill + (i % 5); d.visible = !gone; const fl = dFlash[i]; if (D.kill >= 0 && f >= D.kill + (i % 5) && f < D.kill + (i % 5) + 5) { fl.position.copy(d.position); fl.scale.setScalar(1 + (f - D.kill - (i % 5)) * 0.6); fl.material.opacity = 1 - (f - D.kill - (i % 5)) / 5; } else fl.position.y = -200; });
  // slash beam
  const SL = S.slash; if (SL) { slash.position.set(SL[0], SL[1], SL[2]); slash.rotation.set(SL[3] || 0, SL[4] || 0, SL[5] || 0); slash.material.opacity = SL[6] ?? 1; slash.material.map = FT[Math.floor(f / 2) % 4]; slash.scale.set(SL[7] || 1, 1, 1); } else slash.position.y = -200;
  const BL = S.blast; if (BL) { blast.position.set(BL[0], BL[1], BL[2]); blast.scale.setScalar(BL[3]); blast.material.opacity = BL[4]; } else blast.position.y = -200;
  const AS = S.ash; ash.forEach((m) => { const u = m.userData; if (!AS) { m.position.y = -200; return; } const t = AS[3] * (0.6 + u.sp * 0.6); m.position.set(AS[0] + u.d.x * t, AS[1] + u.d.y * t - 2 * t * t, AS[2] + u.d.z * t); m.material.opacity = Math.max(0, 0.9 - t * 0.5); });
}
// ================= sculpt kit (creatures v2): smooth lofted bodies, muscle limbs, jointed hands, rough surfaces =================
const _cr = (a, b, c, d, t) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
function weld(geo) { geo.computeVertexNormals(); const p = geo.attributes.position, n = geo.attributes.normal, M = new Map();
  for (let i = 0; i < p.count; i++) { const k = Math.round(p.getX(i) * 2e3) + ',' + Math.round(p.getY(i) * 2e3) + ',' + Math.round(p.getZ(i) * 2e3); const e = M.get(k) || [0, 0, 0, []]; e[0] += n.getX(i); e[1] += n.getY(i); e[2] += n.getZ(i); e[3].push(i); M.set(k, e); }
  for (const e of M.values()) { const l = Math.hypot(e[0], e[1], e[2]) || 1; for (const i of e[3]) n.setXYZ(i, e[0] / l, e[1] / l, e[2] / l); } n.needsUpdate = true; return geo; }
// loft(rings, o): rings = [t, rx, rz, ox, oz] along +Y (o.axis 'z': along +Z, 3rd/5th value = vertical). o.shape(a, v) scales the radius: cos(a) > 0 = front (+z) or top for axis z; sin(a) > 0 = +x. v = 0..1 along the body.
function loft(rings, o = {}) {
  const seg = o.seg || 20, sub = o.sub || 5, R = [], n = rings.length, g = (i) => rings[Math.max(0, Math.min(n - 1, i))];
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < sub; k++) R.push([0, 1, 2, 3, 4].map((c) => _cr(g(i - 1)[c] || 0, g(i)[c] || 0, g(i + 1)[c] || 0, g(i + 2)[c] || 0, k / sub)));
  R.push([0, 1, 2, 3, 4].map((c) => rings[n - 1][c] || 0));
  const pos = [], uv = [], idx = [], m = R.length, zAx = o.axis === 'z';
  const P = (x, t, z) => (zAx ? pos.push(x, z, t) : pos.push(x, t, z));
  R.forEach((r, i) => { for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2 + Math.PI, v = i / (m - 1), fn = o.shape ? o.shape(a, v) : 1;
    P(r[3] + Math.sin(a) * Math.max(0, r[1]) * fn, r[0], r[4] + Math.cos(a) * Math.max(0, r[2]) * fn); uv.push(j / seg * (o.ru || 1), v * (o.rv || 1)); } });
  const tri = (a, b, c) => (zAx ? idx.push(a, c, b) : idx.push(a, b, c));
  for (let i = 0; i < m - 1; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; tri(a, a + 1, b); tri(b, a + 1, b + 1); }
  if (!o.open) { const c0 = pos.length / 3; P(R[0][3], R[0][0], R[0][4]); uv.push(0.5, 0); const c1 = c0 + 1; P(R[m - 1][3], R[m - 1][0], R[m - 1][4]); uv.push(0.5, 1); const t = (m - 1) * (seg + 1);
    for (let j = 0; j < seg; j++) { tri(c0, j + 1, j); tri(c1, t + j, t + j + 1); } }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); return weld(geo); }
const _h3 = (x, y, z, s) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + s * 19.19) * 43758.5453; return n - Math.floor(n); };
const vnoise = (x, y, z, s = 0) => { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), fx = x - X, fy = y - Y, fz = z - Z, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), w = fz * fz * (3 - 2 * fz), L = (a, b, t) => a + (b - a) * t;
  return L(L(L(_h3(X, Y, Z, s), _h3(X + 1, Y, Z, s), u), L(_h3(X, Y + 1, Z, s), _h3(X + 1, Y + 1, Z, s), u), v), L(L(_h3(X, Y, Z + 1, s), _h3(X + 1, Y, Z + 1, s), u), L(_h3(X, Y + 1, Z + 1, s), _h3(X + 1, Y + 1, Z + 1, s), u), v), w) - 0.5; };
function rough(geo, amp, freq = 8, seed = 1) { const p = geo.attributes.position, n = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), d = amp * (vnoise(x * freq, y * freq, z * freq, seed) + 0.5 * vnoise(x * freq * 2.3, y * freq * 2.3, z * freq * 2.3, seed + 7)); p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d); }
  p.needsUpdate = true; return weld(geo); }
// limb hanging down from its joint (0 .. -len) with a muscle belly and rounded ends
const limbG = (len, r0, r1, b = 0.12, o = {}) => { const f = o.flat || 1, m = (r0 + r1) / 2 * (1 + b * 0.6), t = r0 * (1 + b);
  return loft([[-len - r1 * 0.5, r1 * 0.35, r1 * 0.35 * f], [-len, r1, r1 * f], [-len * 0.62, m, m * f], [-len * 0.28, t, t * f], [0, r0, r0 * f], [r0 * 0.5, r0 * 0.4, r0 * 0.4 * f]], { seg: o.seg || 12, sub: 4 }); };
const seg2 = (len, r0, r1, mat, parent, b) => { const g = new THREE.Group(); parent.add(g); add(limbG(len, r0, r1, b), mat, 0, 0, 0, g); return g; };
// jointed hand hanging down (-y); fingers curl towards +z. o = { s, n, len, curl, side, thick, claw, clawMat }
function mkHand(parent, mat, o = {}) { const s = o.s || 1, n = o.n || 4, L = (o.len || 0.1) * s, cu = o.curl ?? 0.25, h = new THREE.Group(); parent.add(h); h.userData.f = [];
  const palm = add(new THREE.SphereGeometry(0.05 * s, 10, 8), mat, 0, -0.055 * s, 0, h); palm.scale.set(1, 1.15, 0.42);
  for (let k = 0; k < n + 1; k++) { const th = k === n, u = th ? 0 : k / (n - 1) - 0.5, sd = o.side || 1; const b = new THREE.Group(); b.position.set(th ? 0.045 * s * sd : u * 0.075 * s, th ? -0.04 * s : -0.1 * s, th ? 0.01 : 0); b.rotation.set(-cu, 0, th ? sd * 0.9 : -u * 0.35); h.add(b);
    const l = th ? L * 0.7 : L * (1 - Math.abs(u) * 0.35), r = 0.0115 * s * (o.thick || 1);
    add(new THREE.CapsuleGeometry(r, l * 0.5, 3, 6), mat, 0, -l * 0.25, 0, b); const j = new THREE.Group(); j.position.y = -l * 0.5; j.rotation.x = -cu * 1.4; b.add(j);
    add(new THREE.CapsuleGeometry(r * 0.85, l * 0.45, 3, 6), mat, 0, -l * 0.22, 0, j);
    if (o.claw) { const c = add(new THREE.ConeGeometry(r * 0.95, o.claw * s, 5), o.clawMat || mat, 0, -l * 0.45 - o.claw * s * 0.45, 0, j); c.rotation.x = Math.PI; }
    h.userData.f.push(b); } return h; }
const skinT = (base, o = {}) => ctex(cv(256, 256, (g, w, h) => { const r = RNG(o.seed || 3); g.fillStyle = base; g.fillRect(0, 0, w, h);
  for (let i = 0; i < (o.n || 260); i++) { g.fillStyle = r() < 0.5 ? `rgba(${o.dark || '0,0,0'},${0.03 + r() * (o.da || 0.07)})` : `rgba(${o.light || '255,255,255'},${0.02 + r() * (o.la || 0.05)})`; const s = 3 + r() * (o.sz || 22); g.beginPath(); g.ellipse(r() * w, r() * h, s, s * (0.5 + r()), r() * 3, 0, 7); g.fill(); }
  if (o.veins) { g.strokeStyle = o.veins; g.lineWidth = o.vw || 1.2; for (let k = 0; k < (o.vn || 14); k++) { let x = r() * w, y = r() * h; g.beginPath(); g.moveTo(x, y); for (let j = 0; j < 8; j++) { x += (r() - 0.5) * 40; y += (r() - 0.3) * 30; g.lineTo(x, y); } g.stroke(); } }
  if (o.streak) for (let k = 0; k < 40; k++) { const x = r() * w, y = r() * h, l = 30 + r() * 90; const gr = g.createLinearGradient(x, y, x, y + l); gr.addColorStop(0, o.streak); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x, y, 2 + r() * 5, l); } }), o.rx || 1, o.ry || 1);
// curved face / mask shell facing +z with planar UVs; relief(u, v) in -1..1 adds brows, nose, sockets
function faceShell(W, H, D, relief, o = {}) { const nr = 16, na = 44, pos = [], uv = [], idx = [];
  for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) { const r = i / nr, a = j / na * Math.PI * 2, u = r * Math.cos(a) * (1 - (o.chin ?? 0.18) * Math.max(0, -Math.sin(a)) * r), v = r * Math.sin(a);
    pos.push(u * W / 2, v * H / 2, D * (Math.sqrt(1 - 0.92 * r * r) - Math.sqrt(0.08)) + (relief ? relief(u, v) * (1 - r * r * r) : 0)); uv.push(0.5 + u / 2, 0.5 + v / 2); }
  for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); return weld(geo); }
const gaus2 = (d2, s) => Math.exp(-d2 / s);
const squircle = (n = 4) => (a) => 1 / Math.pow(Math.pow(Math.abs(Math.cos(a)), n) + Math.pow(Math.abs(Math.sin(a)), n), 1 / n);

// ================= EP11 SCP-169 "the Leviathan": dusk ocean at x = 2000, island-armour, warship, lab wall screen =================
const OX = 2000, OZ = 0;
const ocean = new THREE.Group(); ocean.position.set(OX, 0, OZ); world.add(ocean);
const waterMat = new THREE.ShaderMaterial({ side: THREE.DoubleSide,
  uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...waterU }, fog: true,
  vertexShader: `#include <fog_pars_vertex>
    varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;
    #include <fog_vertex>
    }`,
  fragmentShader: `#include <fog_pars_fragment>
    uniform float t; uniform vec3 deep, shal, glint; varying vec3 vW;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
    void main(){ vec2 p = vW.xz*.05 + vec2(t*.03, t*.06);
      float n = noise(p) * .55 + noise(p*2.7 + 7.) * .3 + noise(p*7.1 + 3.) * .15;
      vec3 c = mix(deep, shal, .2 + .6*n);
      float streak = smoothstep(.72, .82, noise(vW.xz*vec2(.04,.25) + vec2(t*.05, t*.3)));
      c = mix(c, glint, streak*.7);
      if (!gl_FrontFacing) c = mix(shal, glint, .35 + .3*n);
      gl_FragColor = vec4(c,1.);
      #include <fog_fragment>
    }` });
const sea = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), waterMat); sea.rotation.x = -Math.PI / 2; sea.position.set(OX, 0, OZ - 600); sea.userData.nd = waterNd; sea.receiveShadow = false; world.add(sea);
// ---- the Leviathan (original design): colossal sea arthropod; armour plates on its back stick out of the sea as an island chain ----
const LV = new THREE.Group(); ocean.add(LV); // body runs from z = +120 (head) to z = -1400
const LVm = { shell: toon({ map: skinT('#3b4a52', { seed: 169, n: 320, dark: '0,10,20', da: 0.2, light: '150,190,190', la: 0.1, sz: 26, veins: 'rgba(120,200,200,.25)', vn: 18, rx: 4, ry: 2 }) }),
  shellD: toon({ map: skinT('#24323a', { seed: 170, n: 260, dark: '0,0,0', da: 0.2, sz: 20, rx: 3, ry: 3 }) }),
  rock: toon({ map: ctex(concrete(81, '#6b6458'), 3, 3) }), grass: toon({ map: skinT('#5f7a3a', { seed: 33, n: 300, dark: '30,40,10', da: 0.2, light: '200,210,120', la: 0.12, sz: 10, rx: 4, ry: 4 }) }),
  barn: toon({ color: '#c9c0aa' }), glow: new THREE.MeshBasicMaterial({ color: '#7ff6ff' }), leg: toon({ map: skinT('#2e3c44', { seed: 7, sz: 14, da: 0.2, rx: 2, ry: 2 }) }) };
// underside body: segmented, fat, below the water line
{ const R = []; for (let i = 0; i <= 26; i++) { const z = 120 - i * 58, s = 1 - Math.max(0, (i - 18) / 10) * 0.6; R.push([z, 95 * s, 42 * s, 0, -44]); }
  const body = add(loft(R, { seg: 26, sub: 3, axis: 'z', shape: (a, v) => 1 + 0.08 * Math.max(0, Math.sin(v * 26 * 3.14 * 2)) }), LVm.shellD, 0, 0, 0, LV, { cast: false }); LV.userData.body = body; }
// dorsal armour plates = islands
const ISL = []; { const r = RNG(1690);
  for (let i = 0; i < 18; i++) { const z = 60 - i * 72, s = (0.75 + r() * 0.5) * (1 - Math.max(0, i - 12) * 0.06), w = 70 * s, d = 50 * s, h = (7 + r() * 9) * s;
    const g = new THREE.Group(); g.position.set((r() - 0.5) * 14, 0, z); g.rotation.y = (r() - 0.5) * 0.3; LV.add(g);
    const shell = add(rough(loft([[-30, w * 0.5, d * 0.5], [-8, w * 0.5, d * 0.52], [0, w * 0.48, d * 0.48], [h * 0.5, w * 0.38, d * 0.37], [h, w * 0.2, d * 0.2], [h * 1.12, 0.5, 0.5]], { seg: 28, shape: (a) => 1 + 0.06 * Math.sin(a * 7 + i) }), 0.9, 0.08, i), LVm.shell, 0, 0, 0, g);
    // rim ridge + spines along the plate edge
    for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283 + i; const sp = add(new THREE.ConeGeometry(1.6 * s, 7 * s, 5), LVm.shellD, Math.sin(a) * w * 0.47, -1.5, Math.cos(a) * d * 0.47, g); sp.rotation.set(Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9); }
    // grass cap, rocks, shrubs, barnacles, glow dots under water
    const cap = add(rough(loft([[h * 0.45, w * 0.37, d * 0.36], [h * 0.8, w * 0.26, d * 0.25], [h * 1.1, w * 0.06, d * 0.06]], { seg: 22 }), 0.5, 0.1, i + 3), LVm.grass, 0, 0.35, 0, g);
    for (let k = 0; k < 5 + i % 3; k++) { const a = r() * 6.283, rr = r() * 0.3; const rk = add(rough(new THREE.IcosahedronGeometry(1.5 + r() * 3.5, 1), 0.5, 0.4, k), LVm.rock, Math.sin(a) * w * rr, h * (0.85 - rr) + 0.5, Math.cos(a) * d * rr, g); rk.scale.y = 0.6; }
    for (let k = 0; k < 14; k++) { const a = r() * 6.283, rr = 0.05 + r() * 0.3; add(new THREE.IcosahedronGeometry(0.9 + r() * 1.2, 0), toon({ color: r() < 0.5 ? '#46602c' : '#6c7f3c' }), Math.sin(a) * w * rr, h * (1 - rr * 1.4) + 0.4, Math.cos(a) * d * rr, g).scale.y = 0.7; }
    for (let k = 0; k < 10; k++) { const a = r() * 6.283; add(new THREE.SphereGeometry(0.7 + r() * 0.8, 6, 5), LVm.barn, Math.sin(a) * w * 0.49, -1 - r() * 6, Math.cos(a) * d * 0.49, g); }
    for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283 + 0.3; const gd = add(new THREE.SphereGeometry(0.9 * s, 8, 6), LVm.glow, Math.sin(a) * w * 0.5, -10, Math.cos(a) * d * 0.5, g, { cast: false }); gd.userData.ndSkip = true; }
    const foam = add(new THREE.RingGeometry(1, 1.12, 48), fxM('#f6efe6', 0.7), 0, 0.15, 0, ocean, { cast: false }); foam.rotation.x = -Math.PI / 2; foam.scale.set(w * 0.47, d * 0.47, 1); foam.position.set(g.position.x, 0.15, z); foam.userData.ndSkip = true;
    ISL.push({ g, foam, w, d, h, z }); } }
// legs (seen under water): pairs per segment, two segments each
const LEGS = []; for (let i = 0; i < 16; i++) for (const s of [-1, 1]) { const z = 70 - i * 72, hip = new THREE.Group(); hip.position.set(s * 82, -60, z); LV.add(hip);
  add(limbG(55, 9, 6, 0.15), LVm.leg, 0, 0, 0, hip, { cast: false }); const kn = new THREE.Group(); kn.position.y = -53; hip.add(kn); add(limbG(50, 6, 2.5, 0.1), LVm.leg, 0, 0, 0, kn, { cast: false });
  hip.rotation.z = s * 1.1; kn.rotation.z = -s * 1.4; LEGS.push({ hip, kn, s, i }); }
// ---- head (separate group so stories can raise it out of the sea): domed carapace, glowing compound eyes, mandibles, antennae ----
const LH = new THREE.Group(); world.add(LH);
const LHm = toon({ map: skinT('#55717a', { seed: 171, n: 320, dark: '0,10,20', da: 0.2, light: '190,230,230', la: 0.12, sz: 22, veins: 'rgba(140,230,230,.3)', vn: 18, rx: 3, ry: 2 }) });
const lhL = new THREE.PointLight('#ffb070', 0, 400, 1.4); world.add(lhL);
const eyeT = ctex(cv(256, 256, (g, W, H) => { const q = g.createRadialGradient(110, 100, 10, 128, 128, 128); q.addColorStop(0, '#fff8d0'); q.addColorStop(0.3, '#ffcf4a'); q.addColorStop(0.75, '#ff6a1a'); q.addColorStop(1, '#5a1004'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(60,10,0,.55)'; g.lineWidth = 2; for (let y = 0; y < H + 20; y += 15) for (let x = (y / 15 % 2) * 8.5; x < W + 20; x += 17) { g.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 6 * 6.283 + 0.52; const px = x + Math.cos(a) * 9, py = y + Math.sin(a) * 9; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); } }));
const eyeM = new THREE.MeshBasicMaterial({ map: eyeT });
{ const dome = add(rough(loft([[-40, 36, 12, 0, 2], [-20, 58, 22, 0, 4], [0, 62, 24, 0, 2], [24, 52, 18, 0, -2], [42, 30, 9, 0, -5], [50, 8, 3, 0, -6]], { seg: 32, axis: 'z', shape: (a) => 1 - 0.55 * Math.min(1, Math.max(0, (-Math.cos(a) - 0.1) / 0.6)) }), 1.0, 0.06, 4), LHm, 0, 0, 0, LH);
  for (let k = 0; k < 7; k++) { const u = k / 6 - 0.5; const ri = add(new THREE.ConeGeometry(2.4, 14 - Math.abs(u) * 8, 6), LVm.shellD, u * 70, 2, 48 - Math.abs(u) * 30, LH); ri.rotation.x = 1.25; }
  for (let k = 0; k < 6; k++) { const sp = add(new THREE.ConeGeometry(2.2, 10, 5), LVm.shellD, 0, 22 - Math.abs(k - 2.5) * 1.2, 30 - k * 12, LH); sp.rotation.x = -0.35; }
  for (const s of [-1, 1]) { const e = add(new THREE.SphereGeometry(9, 24, 16), eyeM, s * 30, 12, 26, LH, { cast: false }); e.scale.set(1, 0.72, 0.8); e.userData.ndSkip = true; LH.userData['eye' + s] = e;
    const br = add(new THREE.TorusGeometry(9.5, 1.6, 6, 24, Math.PI), LVm.shellD, s * 30, 13, 28, LH); br.rotation.set(-0.3, s * 0.4, 0);
    const mand = new THREE.Group(); mand.position.set(s * 12, -4, 46); LH.add(mand); LH.userData['m' + s] = mand;
    add(loft([[0, 5, 4], [10, 4.4, 3.4, s * 1.5, -1], [20, 3, 2.4, s * 0.5, -3], [27, 0.4, 0.4, -s * 2.5, -4.5]], { seg: 10, axis: 'z' }), LVm.shellD, 0, 0, 0, mand);
    for (let k = 0; k < 5; k++) add(new THREE.ConeGeometry(0.8, 4, 5), LVm.barn, -s * 2.5, -1.5, 6 + k * 4, mand).rotation.z = -s * 1.4;
    const ant = new THREE.CatmullRomCurve3([new THREE.Vector3(s * 18, 10, 44), new THREE.Vector3(s * 40, 40, 80), new THREE.Vector3(s * 70, 55, 140), new THREE.Vector3(s * 110, 40, 210)]); add(new THREE.TubeGeometry(ant, 28, 1.2, 6), LVm.shellD, 0, 0, 0, LH, { cast: false });
    for (let k = 0; k < 7; k++) { const gd = add(new THREE.SphereGeometry(1.4, 8, 6), LVm.glow, s * (44 - k * 3), 3 - k * 0.6, 10 - k * 8, LH, { cast: false }); gd.userData.ndSkip = true; } }
  for (let k = 0; k < 6; k++) for (const s of [-1, 1]) { const ml = add(new THREE.CapsuleGeometry(1.2, 9, 3, 6), LVm.leg, s * (5 + k * 2.6), -10, 38 - k * 4, LH); ml.rotation.set(0.5, 0, s * 0.3); }
  add(new THREE.SphereGeometry(10, 12, 8), new THREE.MeshBasicMaterial({ color: '#1a0606' }), 0, -6, 40, LH, { cast: false }).scale.set(1, 0.5, 0.6); }
// ---- warship (grey destroyer) ----
const ship = new THREE.Group(); world.add(ship);
{ const gr = toon({ color: '#7a8088' }), grD = toon({ color: '#4a5058' }), deck = toon({ color: '#5a5550' }), red = toon({ color: '#7a2a24' });
  add(loft([[-60, 5, 3, 0, 0], [-50, 6.5, 4.5, 0, 0], [20, 7, 5, 0, 0], [50, 4, 4, 0, 1], [62, 0.6, 1.2, 0, 3]], { seg: 16, axis: 'z', shape: (a) => (Math.cos(a) > 0.3 ? 0.05 + 0.95 * (1 - Math.cos(a)) / 0.7 : 1) }), gr, 0, 0, 0, ship);
  add(tbox(13, 0.4, 110, 2), deck, 0, 4.8, 0, ship); add(tbox(13.2, 1.6, 108, 2), red, 0, -1.2, 0, ship);
  add(tbox(9, 6, 18, 2), gr, 0, 8, -4, ship); add(tbox(7, 4, 10, 2), gr, 0, 13, -6, ship); add(tbox(4, 3, 5, 1), grD, 0, 16.5, -6, ship);
  add(new THREE.CylinderGeometry(0.4, 0.5, 16, 6), grD, 0, 24, -6, ship); add(tbox(6, 0.3, 0.3, 1), grD, 0, 28, -6, ship);
  add(new THREE.CylinderGeometry(2.2, 2.8, 6, 12), grD, 0, 9, -24, ship);
  for (const z of [26, 14]) { add(new THREE.CylinderGeometry(3, 3.4, 2.6, 14), gr, 0, 6.3, z, ship); const b = add(new THREE.CylinderGeometry(0.4, 0.45, 9, 8), grD, 0, 6.8, z + 5, ship); b.rotation.x = Math.PI / 2; }
  ship.userData.smoke = []; for (let k = 0; k < 8; k++) { const m = add(new THREE.SphereGeometry(2.5, 8, 6), fxM('#3a3432', 0.35), 0, -200, 0, world, { cast: false }); m.userData.ndSkip = true; ship.userData.smoke.push(m); } }
// ---- birds (flock rising from the island on the breath) ----
const birds = []; for (let k = 0; k < 24; k++) { const b = new THREE.Group(); world.add(b); for (const s of [-1, 1]) { const w_ = add(new THREE.PlaneGeometry(1.3, 0.35), new THREE.MeshBasicMaterial({ color: '#1a1a1e', side: THREE.DoubleSide }), s * 0.6, 0, 0, b, { cast: false }); w_.userData.ndSkip = true; } b.userData.k = k; birds.push(b); }
// ---- lab wall screen (map / sonar / doctored) ----
const wsC = document.createElement('canvas'); wsC.width = 1024; wsC.height = 576; const wsG = wsC.getContext('2d'); const wsT = new THREE.CanvasTexture(wsC); wsT.colorSpace = THREE.SRGBColorSpace;
{ add(tbox(2.9, 1.7, 0.1, 1), toon({ color: '#15171b' }), 0, 2.0, -1.5, lab); const s = add(pl(2.78, 1.56), new THREE.MeshBasicMaterial({ map: wsT }), 0, 2.0, -1.44, lab, { cast: false }); s.userData.ndSkip = true; }
const SAM = [[300, 40], [350, 70], [380, 110], [395, 170], [380, 230], [350, 300], [325, 380], [300, 450], [280, 520], [262, 560], [250, 520], [240, 430], [230, 330], [200, 250], [175, 180], [190, 120], [230, 70], [270, 45]];
const AFR = [[700, 0], [760, 30], [790, 110], [770, 200], [740, 270], [720, 330], [700, 360], [680, 300], [670, 200], [650, 120], [640, 40]];
let wsKey = '';
function drawWall(mode, f) { const key = mode + Math.floor(f / 2); if (key === wsKey) return; wsKey = key; const g = wsG, W = 1024, H = 576;
  const poly = (P, c) => { g.fillStyle = c; g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  if (mode === 'map' || mode === 'fake') { g.fillStyle = '#0b2440'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(120,180,255,.12)'; g.lineWidth = 1; for (let x = 0; x < W; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    poly(SAM, '#3a6a3a'); poly(AFR, '#3a6a3a');
    const pulse = 0.6 + 0.4 * Math.sin(f * 0.15); g.strokeStyle = `rgba(255,60,40,${pulse})`; g.lineWidth = 26; g.lineCap = 'round'; g.beginPath(); g.moveTo(560, 330); g.bezierCurveTo(470, 430, 360, 520, 280, 560); g.stroke();
    g.fillStyle = '#ffd23a'; g.font = 'bold 30px sans-serif'; g.font = 'bold 40px sans-serif'; g.fillText('SCP-169', 560, 330); g.font = 'bold 28px sans-serif'; g.fillStyle = '#e8e8e8'; g.fillText('SOUTH ATLANTIC', 430, 250); g.fillText('2,000 - 8,000 km', 560, 372);
    if (mode === 'fake') { const k = Math.min(1, (f % 90) / 40); g.fillStyle = '#0b2440'; g.fillRect(250, 300, 360 * k, 280); g.save(); g.translate(560, 200); g.rotate(-0.15); g.strokeStyle = '#ff3a2a'; g.lineWidth = 8; g.strokeRect(-190, -50, 380, 100); g.fillStyle = '#ff3a2a'; g.font = 'bold 60px sans-serif'; g.textAlign = 'center'; g.fillText('CLASSIFIED', 0, 22); g.restore(); g.textAlign = 'left'; } }
  else if (mode === 'sonar') { g.fillStyle = '#040a08'; g.fillRect(0, 0, W, H); g.strokeStyle = 'rgba(80,220,120,.12)'; for (let x = 0; x < W; x += 48) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    g.fillStyle = '#5aff7a'; g.font = 'bold 30px sans-serif'; g.fillText('HYDROPHONE  ULF  199█', 300, 110); g.strokeStyle = '#5aff7a'; g.lineWidth = 3; g.beginPath();
    for (let x = 0; x < W; x++) { const t = x / W, env = Math.exp(-((t - 0.55) ** 2) / 0.02), a = (12 + 220 * env * Math.min(1, (f % 120) / 60)) * Math.sin(x * 0.05 + f * 0.2) * (0.7 + 0.3 * Math.sin(x * 0.013)); x ? g.lineTo(x, 320 + a) : g.moveTo(x, 320 + a); } g.stroke();
    g.fillStyle = '#ff4a3a'; g.font = 'bold 44px sans-serif'; g.fillText('SOURCE: ???', 380, H - 60); }
  wsT.needsUpdate = true;
  const m = monC.getContext('2d'); m.fillStyle = '#06120c'; m.fillRect(0, 0, 512, 320); m.fillStyle = '#5aff7a'; m.font = 'bold 34px sans-serif'; m.fillText(mode === 'sonar' ? 'HYDROPHONE' : 'SAT LINK', 30, 70); m.font = 'bold 26px sans-serif'; m.fillText('SCP-169  KETER', 30, 120);
  m.strokeStyle = '#5aff7a'; m.lineWidth = 3; m.beginPath(); for (let x = 0; x < 512; x += 4) { const y = 220 + 40 * Math.sin(x * 0.05 + f * 0.3) * (mode === 'sonar' ? 1.6 : 0.4); x ? m.lineTo(x, y) : m.moveTo(x, y); } m.stroke(); monT.needsUpdate = true; }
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

// ================= EP12 SCP-3008 "the endless furniture store": interior at x = 3000, exterior at x = 3600, faceless staff (original design) =================
const X0 = 3000, XE = 3600;
const store = new THREE.Group(); store.position.set(X0, 0, 0); world.add(store);
const storeExt = new THREE.Group(); storeExt.position.set(XE, 0, 0); world.add(storeExt);
const SM = (() => {
  const floorT = ctex(cv(512, 512, (g, w, h) => { const r = RNG(31); g.fillStyle = '#b9b2a4'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.02 + r() * 0.04})`; const s = 3 + r() * 30; g.beginPath(); g.arc(r() * w, r() * h, s, 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(60,54,46,.35)'; g.lineWidth = 3; for (let x = 0; x <= w; x += 256) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); g.beginPath(); g.moveTo(0, x); g.lineTo(w, x); g.stroke(); }
    for (let k = 0; k < 10; k++) { const x = r() * w, y = r() * h, s = 20 + r() * 50; const gr = g.createRadialGradient(x, y, 1, x, y, s); gr.addColorStop(0, 'rgba(70,60,50,.25)'); gr.addColorStop(1, 'rgba(70,60,50,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(x, y, s, s * 0.6, r() * 3, 0, 7); g.fill(); } }), 40, 40);
  const fabric = (c, s) => toon({ map: ctex(cv(128, 128, (g, w, h) => { const r = RNG(s); g.fillStyle = c; g.fillRect(0, 0, w, h); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.03 + r() * 0.05})`; g.fillRect(r() * w, r() * h, 2, 2); } }), 2, 2) });
  const wood = toon({ map: ctex(cv(256, 256, (g, w, h) => { const r = RNG(7); g.fillStyle = '#d9b88a'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(120,80,40,.25)'; for (let y = 0; y < h; y += 3 + r() * 6) { g.lineWidth = 1 + r() * 2; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + r() * 6, w * 0.6, y - r() * 6, w, y); g.stroke(); } }), 1, 1) });
  return { floor: toon({ map: floorT }), ceil: toon({ color: '#3a3c40' }), duct: toon({ color: '#8a8e94' }), pillar: toon({ color: '#e8e4dc' }), band: toon({ map: stripes }),
    sofas: [fabric('#8a8f96', 1), fabric('#c9b79a', 2), fabric('#3f5f8a', 3), fabric('#5a7a5a', 4), fabric('#9a3f36', 5), fabric('#d8d2c4', 6)],
    wood, white: toon({ color: '#f1eee6' }), black: toon({ color: '#26262a' }), rack: toon({ color: '#3d5f9a' }), rackO: toon({ color: '#e09a2a' }),
    box: toon({ map: ctex(cv(128, 128, (g, w, h) => { g.fillStyle = '#c49a64'; g.fillRect(0, 0, w, h); g.fillStyle = '#9a7244'; g.fillRect(0, h * 0.45, w, h * 0.1); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(w * 0.15, h * 0.15, w * 0.3, h * 0.18); })) }),
    rug: [toon({ color: '#d6cdb8' }), toon({ color: '#4a4f58' }), toon({ color: '#b8a070' })], sheet: toon({ color: '#f6f4ee' }), blanket: [fabric('#7a8ab0', 8), fabric('#c9a24a', 9), fabric('#b06a6a', 10)],
    lampMat: new THREE.MeshBasicMaterial({ color: '#fff3d6' }), arrow: new THREE.MeshBasicMaterial({ color: '#f0e9d8' }), glass: new THREE.MeshBasicMaterial({ color: '#9fc8d8', transparent: true, opacity: 0.35 }) };
})();
// floor, ceiling, light strips
add(new THREE.PlaneGeometry(420, 420), SM.floor, 0, 0, -40, store).rotation.x = -Math.PI / 2;
{ const c = add(new THREE.PlaneGeometry(420, 420), SM.ceil, 0, 8, -40, store, { cast: false }); c.rotation.x = Math.PI / 2; }
const storeLamps = [];
for (let z = -170; z <= 40; z += 6) { const l = add(new THREE.BoxGeometry(260, 0.06, 0.22), new THREE.MeshBasicMaterial({ color: '#f4f6ee' }), 0, 7.2, z, store, { cast: false }); storeLamps.push(l);
  add(new THREE.BoxGeometry(260, 0.08, 0.36), SM.duct, 0, 7.27, z, store, { cast: false }); }
for (let x = -120; x <= 120; x += 20) add(new THREE.CylinderGeometry(0.35, 0.35, 230, 8), SM.duct, x, 7.6, -60, store, { cast: false }).rotation.x = Math.PI / 2;
// painted walkway arrows along the main aisle (x = 0) and the cross aisles
const arrowGeo = (() => { const s = new THREE.Shape(); s.moveTo(-0.25, -0.6); s.lineTo(0.25, -0.6); s.lineTo(0.25, 0.1); s.lineTo(0.55, 0.1); s.lineTo(0, 0.7); s.lineTo(-0.55, 0.1); s.lineTo(-0.25, 0.1); s.lineTo(-0.25, -0.6); return new THREE.ShapeGeometry(s); })();
for (let z = -170; z <= 30; z += 7) { const a = add(arrowGeo, SM.arrow, 0, 0.012, z, store, { cast: false }); a.rotation.x = -Math.PI / 2; a.rotation.z = Math.PI; }
// pillars with hazard band and a number plate
const numPlate = (n) => new THREE.MeshBasicMaterial({ map: ctex(cv(128, 128, (g, w, h) => { g.fillStyle = '#f2c230'; g.fillRect(0, 0, w, h); g.fillStyle = '#1e1e24'; g.font = FONT(74); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), w / 2, h / 2 + 4); })) });
{ let n = 1; for (let x = -96; x <= 96; x += 24) for (let z = -168; z <= 24; z += 24) { if (Math.abs(x) < 3) continue; const p = new THREE.Group(); p.position.set(x + 6, 0, z); store.add(p);
  add(tbox(0.8, 8, 0.8, 2), SM.pillar, 0, 4, 0, p); add(new THREE.BoxGeometry(0.84, 0.5, 0.84), SM.band, 0, 0.25, 0, p); const pl_ = add(new THREE.PlaneGeometry(0.6, 0.6), numPlate((n++ * 37) % 97 + 3), 0, 3.2, 0.41, p, { cast: false }); } }
// furniture vignettes on a 10 m grid (main aisle x in -3..3 and cross aisles every 30 m stay clear)
const vRNG = RNG(3008);
function sofaSet(p, r) { const m = SM.sofas[Math.floor(r() * 6)], m2 = SM.sofas[Math.floor(r() * 6)];
  add(rbox(2.4, 0.45, 0.95, 0.08), m, 0, 0.32, 0, p); add(rbox(2.4, 0.55, 0.25, 0.08), m, 0, 0.8, -0.38, p); add(rbox(0.25, 0.35, 0.95, 0.06), m, -1.2, 0.62, 0, p); add(rbox(0.25, 0.35, 0.95, 0.06), m, 1.2, 0.62, 0, p);
  for (const sx of [-0.6, 0.6]) add(rbox(0.5, 0.4, 0.14, 0.06), m2, sx, 0.78, -0.18, p).rotation.x = -0.25;
  add(rbox(1.1, 0.06, 0.6, 0.02), SM.wood, 0, 0.42, 1.2, p); for (const [a, b] of [[-0.5, 0.95], [0.5, 0.95], [-0.5, 1.45], [0.5, 1.45]]) add(new THREE.BoxGeometry(0.05, 0.4, 0.05), SM.wood, a, 0.2, b, p);
  add(new THREE.BoxGeometry(3.2, 0.02, 2.6), SM.rug[Math.floor(r() * 3)], 0, 0.01, 0.6, p);
  add(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 6), SM.black, 1.75, 0.75, -0.3, p); add(new THREE.ConeGeometry(0.25, 0.3, 12, 1, true), SM.white, 1.75, 1.55, -0.3, p); add(new THREE.CylinderGeometry(0.18, 0.18, 0.03, 10), SM.black, 1.75, 0.02, -0.3, p); }
function bedSet(p, r) { add(rbox(1.8, 0.4, 2.1, 0.05), SM.wood, 0, 0.2, 0, p); add(rbox(1.7, 0.22, 2.0, 0.08), SM.sheet, 0, 0.5, 0.02, p); add(rbox(1.74, 0.1, 1.3, 0.05), SM.blanket[Math.floor(r() * 3)], 0, 0.63, 0.38, p);
  add(rbox(1.9, 1.1, 0.1, 0.03), SM.wood, 0, 0.75, -1.05, p); for (const sx of [-0.45, 0.45]) add(rbox(0.6, 0.16, 0.38, 0.07), SM.sheet, sx, 0.7, -0.75, p);
  for (const sx of [-1.25, 1.25]) { add(rbox(0.45, 0.5, 0.4, 0.03), SM.white, sx, 0.25, -0.8, p); add(new THREE.CylinderGeometry(0.12, 0.16, 0.25, 10), SM.lampMat, sx, 0.65, -0.8, p, { cast: false }); }
  add(new THREE.BoxGeometry(2.8, 0.02, 2.8), SM.rug[Math.floor(r() * 3)], 0, 0.01, 0.2, p); }
function rackSet(p, r) { const H = 3.2, L = 6; for (const sx of [-L / 2, 0, L / 2]) for (const sz of [-0.5, 0.5]) add(new THREE.BoxGeometry(0.08, H, 0.08), SM.rack, sx, H / 2, sz, p);
  for (const y of [0.3, 1.3, 2.3, 3.15]) { add(new THREE.BoxGeometry(L, 0.08, 0.1), SM.rackO, 0, y, -0.5, p); add(new THREE.BoxGeometry(L, 0.08, 0.1), SM.rackO, 0, y, 0.5, p); add(new THREE.BoxGeometry(L, 0.03, 1), SM.duct, 0, y + 0.04, 0, p);
    if (y < 3) for (let k = 0; k < 6; k++) if (r() < 0.8) { const w = 0.5 + r() * 0.4, h = 0.3 + r() * 0.5; add(new THREE.BoxGeometry(w, h, 0.7), SM.box, -2.6 + k * 1.05, y + 0.06 + h / 2, 0, p); } } }
function wardrobeSet(p, r) { for (let k = -1; k <= 1; k++) { const m = r() < 0.5 ? SM.white : SM.wood; add(rbox(1.1, 2.2, 0.6, 0.03), m, k * 1.15, 1.1, 0, p); add(new THREE.BoxGeometry(0.02, 2.1, 0.01), SM.black, k * 1.15, 1.1, 0.305, p);
  for (const sx of [-0.05, 0.05]) add(new THREE.BoxGeometry(0.02, 0.18, 0.03), SM.black, k * 1.15 + sx, 1.15, 0.32, p); } }
function kitchenSet(p, r) { add(rbox(3.4, 0.9, 0.65, 0.02), SM.white, 0, 0.45, 0, p); add(new THREE.BoxGeometry(3.45, 0.05, 0.7), SM.wood, 0, 0.92, 0, p); add(rbox(3.4, 0.7, 0.35, 0.02), SM.white, 0, 1.9, -0.15, p);
  add(new THREE.BoxGeometry(0.5, 0.02, 0.4), SM.duct, -0.8, 0.95, 0, p); add(new THREE.CylinderGeometry(0.02, 0.02, 0.3, 6), SM.duct, -0.8, 1.1, -0.2, p);
  add(rbox(1.0, 0.05, 1.0, 0.02), SM.wood, 0, 0.75, 1.5, p); for (const [a, b] of [[-0.6, 1.5], [0.6, 1.5]]) { add(rbox(0.4, 0.05, 0.4, 0.02), SM.wood, a, 0.45, b, p); add(new THREE.BoxGeometry(0.05, 0.45, 0.05), SM.wood, a, 0.22, b, p); } add(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 6), SM.wood, 0, 0.37, 1.5, p); }
const SETF = [sofaSet, bedSet, rackSet, wardrobeSet, kitchenSet, sofaSet, bedSet];
const FORT = [40, -70];
const storeBeyond = new THREE.Group(); store.add(storeBeyond);   // the part that replaces the entrance (z > 2)
for (let gx = -110; gx <= 110; gx += 10) for (let gz = -175; gz <= 35; gz += 10) {
  if (Math.abs(gx) < 6) continue; if (((gz + 175) % 30) === 0 && gz < 0) continue; if (Math.hypot(gx - FORT[0], gz - FORT[1]) < 14) continue;
  const p = new THREE.Group(); p.position.set(gx + (vRNG() - 0.5) * 2, 0, gz + (vRNG() - 0.5) * 2); p.rotation.y = Math.floor(vRNG() * 4) * Math.PI / 2 + (vRNG() - 0.5) * 0.15;
  (gz > 2 ? storeBeyond : store).add(p); SETF[Math.floor(vRNG() * SETF.length)](p, vRNG); }
// entrance wall with glass doors + EXIT sign (shown only while the way out still exists)
const entr = new THREE.Group(); entr.position.set(0, 0, 4); store.add(entr);
{ const wallM = toon({ color: '#3d5f9a' }); add(new THREE.BoxGeometry(60, 8, 0.4), wallM, -32, 4, 0, entr); add(new THREE.BoxGeometry(60, 8, 0.4), wallM, 32, 4, 0, entr); add(new THREE.BoxGeometry(4, 3.4, 0.4), wallM, 0, 6.3, 0, entr);
  const outside = new THREE.MeshBasicMaterial({ map: ctex(cv(64, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a3a6a'); gr.addColorStop(0.45, '#c8708a'); gr.addColorStop(0.62, '#f6b06a'); gr.addColorStop(0.64, '#2a2a34'); gr.addColorStop(1, '#3a3a44'); g.fillStyle = gr; g.fillRect(0, 0, w, h); })) }); add(new THREE.PlaneGeometry(4, 4.6), outside, 0, 2.3, 0.35, entr, { cast: false }).rotation.y = Math.PI;
  for (const sx of [-1, 1]) { add(new THREE.BoxGeometry(1.9, 4.4, 0.05), SM.glass, sx * 1.0, 2.2, 0, entr, { cast: false }); add(new THREE.BoxGeometry(0.08, 4.6, 0.12), SM.black, sx * 2.0, 2.3, 0, entr); }
  add(new THREE.BoxGeometry(4, 0.1, 0.14), SM.black, 0, 4.6, 0, entr);
  const exitT = new THREE.MeshBasicMaterial({ map: ctex(cv(256, 96, (g, w, h) => { g.fillStyle = '#1aa860'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = FONT(62); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('EXIT', w * 0.62, h / 2 + 3);
    g.lineWidth = 7; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.beginPath(); g.arc(46, 22, 8, 0, 7); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.moveTo(44, 32); g.lineTo(38, 56); g.lineTo(24, 76); g.moveTo(38, 56); g.lineTo(54, 74); g.moveTo(42, 40); g.lineTo(26, 48); g.moveTo(42, 40); g.lineTo(60, 46); g.stroke(); })) });
  const ex = add(new THREE.PlaneGeometry(1.4, 0.52), exitT, 0, 5.1, -0.25, entr, { cast: false }); ex.rotation.y = Math.PI; entr.userData.exit = ex; glowHalo(entr, 0, 5.1, -0.6, '#5aff9a', 2.2, 0.35); }
// ceiling speaker (announcement)
const spk = new THREE.Group(); spk.position.set(2.5, 6.4, -24); store.add(spk);
{ add(new THREE.CylinderGeometry(0.03, 0.03, 0.8, 6), SM.black, 0, 0.6, 0, spk); const hb = add(new THREE.CylinderGeometry(0.42, 0.16, 0.5, 14, 1, true), SM.white, 0, 0, 0, spk); hb.rotation.x = Math.PI / 2 + 0.5; hb.material = toon({ color: '#d8d4ca', side: THREE.DoubleSide });
  spk.userData.red = add(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: '#ff2a1a' }), 0.25, 0.25, 0, spk, { cast: false }); }
const rings = []; for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 6, 40), new THREE.MeshBasicMaterial({ color: '#ff5a3a', transparent: true, opacity: 0.6, depthWrite: false })); m.userData.ndSkip = true; store.add(m); rings.push(m); }
// survivors' fort: wardrobes and racks stacked into walls, lantern inside
const fort = new THREE.Group(); fort.position.set(FORT[0], 0, FORT[1]); store.add(fort);
{ const fr = RNG(77); for (let side = 0; side < 4; side++) for (let k = -3; k <= 3; k++) { if (side === 0 && Math.abs(k) <= 0) continue; const g = new THREE.Group(); const a = side * Math.PI / 2; g.rotation.y = a + (fr() - 0.5) * 0.12;
    const d = 4.4, t = k * 1.2; g.position.set(Math.sin(a) * d + Math.cos(a) * t, 0, Math.cos(a) * d - Math.sin(a) * t); fort.add(g); const m = fr() < 0.5 ? SM.wood : SM.white;
    add(rbox(1.15, 2.2, 0.6, 0.03), m, 0, 1.1, 0, g); if (fr() < 0.6) add(rbox(1.0, 0.8, 0.5, 0.03), fr() < 0.5 ? SM.white : SM.wood, (fr() - 0.5) * 0.2, 2.6, 0, g).rotation.z = (fr() - 0.5) * 0.2;
    if (fr() < 0.35) add(new THREE.BoxGeometry(0.6, 0.5, 0.5), SM.box, 0, 3.25, 0, g); }
  for (let k = 0; k < 6; k++) { const a = k * 1.05; add(rbox(1.7, 0.3, 0.8, 0.06), SM.sofas[k % 6], Math.cos(a) * 2.6, 0.15, Math.sin(a) * 2.6, fort).rotation.y = -a + Math.PI / 2; }
  add(new THREE.BoxGeometry(1.0, 0.6, 0.7), SM.box, 0, 0.3, 0, fort);
  const lan = add(new THREE.CylinderGeometry(0.1, 0.12, 0.26, 10), new THREE.MeshBasicMaterial({ color: '#ffd38a' }), 0.25, 0.75, 0.1, fort, { cast: false }); glowHalo(fort, 0.25, 0.8, 0.1, '#ffb050', 1.1, 0.45, 0.15);
  fort.userData.light = new THREE.PointLight('#ffb060', 0, 14, 1.3); fort.userData.light.position.set(0.25, 1.3, 0.1); fort.add(fort.userData.light);
  // journal on the crate: seven tally marks + scribbled lines (language-free)
  const jT = ctex(cv(512, 360, (g, w, h) => { g.fillStyle = '#f1e8cf'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(w / 2 - 4, 0, 8, h);
    g.strokeStyle = 'rgba(90,120,170,.35)'; g.lineWidth = 2; for (let y = 40; y < h; y += 26) { g.beginPath(); g.moveTo(10, y); g.lineTo(w - 10, y); g.stroke(); }
    const r = RNG(9); g.strokeStyle = '#2a2430'; g.lineWidth = 3; g.lineCap = 'round';
    for (let y = 66; y < h - 20; y += 26) { let x = 24; g.beginPath(); g.moveTo(x, y); while (x < w / 2 - 30) { x += 6 + r() * 8; g.lineTo(x, y - 6 + r() * 10); if (r() < 0.12) { x += 10; g.moveTo(x, y); } } g.stroke(); }
    g.lineWidth = 7; g.strokeStyle = '#3a1e22'; for (let k = 0; k < 7; k++) { const x = w / 2 + 50 + (k % 5) * 30 + (k >= 5 ? 40 : 0), y = k >= 5 ? 230 : 120; g.beginPath(); g.moveTo(x, y - 46); g.lineTo(x + (r() - 0.5) * 6, y + 46); g.stroke(); }
    g.beginPath(); g.moveTo(w / 2 + 38, 150); g.lineTo(w / 2 + 190, 90); g.stroke(); g.lineWidth = 5; g.strokeStyle = '#a01818'; g.beginPath(); g.arc(w / 2 + 150, 230, 60, 0, 7); g.stroke(); }));
  const jr = add(new THREE.PlaneGeometry(0.42, 0.3), toon({ map: jT }), -0.12, 0.605, 0.05, fort, { cast: false }); jr.rotation.x = -Math.PI / 2; jr.rotation.z = 0.12;
  const pen = add(new THREE.CylinderGeometry(0.006, 0.006, 0.16, 6), SM.black, 0.05, 0.61, 0.12, fort); pen.rotation.z = Math.PI / 2; pen.rotation.y = 0.6; }
// exterior: dusk car park in front of a big blue box store (no real brand)
{ const asphalt = toon({ map: ctex(concrete(41, '#4a4c52'), 30, 30) }); add(new THREE.PlaneGeometry(400, 400), asphalt, 0, 0, 0, storeExt).rotation.x = -Math.PI / 2;
  for (let x = -40; x <= 40; x += 3) for (const z of [30, 44]) add(new THREE.BoxGeometry(0.12, 0.01, 5), SM.white, x, 0.01, z, storeExt, { cast: false });
  const blue = toon({ color: '#2f5aa8' }), yel = toon({ color: '#f2c230' }); add(tbox(90, 16, 50, 4), blue, 0, 8, -25, storeExt); add(new THREE.BoxGeometry(90.4, 2.2, 50.4), yel, 0, 14.4, -25, storeExt);
  const sign = new THREE.MeshBasicMaterial({ map: ctex(cv(1024, 192, (g, w, h) => { g.fillStyle = '#f2c230'; g.fillRect(0, 0, w, h); g.fillStyle = '#2f5aa8'; g.font = FONT(150); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('HOME  STORE', w / 2, h / 2 + 8); })) });
  add(new THREE.PlaneGeometry(26, 4.9), sign, 0, 11, 0.06, storeExt, { cast: false });
  const warm = new THREE.MeshBasicMaterial({ color: '#ffe2a8' }); add(new THREE.PlaneGeometry(10, 5), warm, 0, 2.5, 0.05, storeExt, { cast: false }); glowHalo(storeExt, 0, 2.6, 0.4, '#ffd08a', 12, 0.5);
  for (const sx of [-2.5, 0, 2.5]) add(new THREE.BoxGeometry(0.1, 5, 0.12), SM.black, sx * 2, 2.5, 0.1, storeExt);
  const cr = RNG(5); for (let k = 0; k < 14; k++) { const c = new THREE.Group(); c.position.set(-38 + k * 6 + (cr() - 0.5), 0, k % 2 ? 31 : 44); c.rotation.y = (cr() - 0.5) * 0.1; storeExt.add(c); const col = toon({ color: ['#c8c8cc', '#3a3a40', '#9a2a2a', '#2a4a7a', '#e8e4dc'][k % 5] });
    add(rbox(1.8, 0.8, 4.2, 0.12), col, 0, 0.6, 0, c); add(rbox(1.6, 0.6, 2.2, 0.12), col, 0, 1.25, -0.2, c); add(new THREE.BoxGeometry(1.62, 0.45, 2.0), toon({ color: '#202630' }), 0, 1.28, -0.2, c);
    for (const [a, b] of [[-0.9, 1.3], [0.9, 1.3], [-0.9, -1.3], [0.9, -1.3]]) add(new THREE.CylinderGeometry(0.33, 0.33, 0.25, 12), SM.black, a, 0.33, b, c).rotation.z = Math.PI / 2; }
  for (const x of [-30, -10, 10, 30]) { add(new THREE.CylinderGeometry(0.1, 0.12, 8, 6), SM.duct, x, 4, 38, storeExt); add(new THREE.BoxGeometry(1.2, 0.2, 0.4), SM.duct, x + 0.5, 8, 38, storeExt); glowHalo(storeExt, x + 0.5, 7.8, 38, '#ffe0a0', 3, 0.6); } }
// ---- SCP-3008-2 "staff": very tall, yellow shirt, navy trousers, smooth blank egg face (a slit mouth opens only in scares) ----
const STAFF = [];
function mkStaff() { const st = { root: new THREE.Group() }; world.add(st.root);
  const skin = toon({ map: skinT('#d9d4cc', { seed: 21, n: 160, sz: 14, da: 0.05 }) }), shirt = toon({ map: skinT('#e9c12a', { seed: 22, n: 120, da: 0.06 }) }), pants = toon({ color: '#24304a' }), shoe = toon({ color: '#16161a' });
  const seg = (len, r0, r1, mat, parent) => { const g = new THREE.Group(); parent.add(g); add(limbG(len, r0, r1, 0.1), mat, 0, 0, 0, g); return g; };
  const hips = new THREE.Group(); hips.position.y = 1.25; st.root.add(hips); st.hips = hips; add(new THREE.SphereGeometry(0.17, 12, 8), pants, 0, 0, 0, hips).scale.set(1.25, 0.7, 0.85);
  const spine = new THREE.Group(); hips.add(spine); st.spine = spine;
  add(loft([[0, 0.17, 0.12], [0.25, 0.16, 0.11], [0.55, 0.22, 0.14], [0.72, 0.21, 0.13], [0.8, 0.1, 0.08]], { seg: 16, sub: 4 }), shirt, 0, 0, 0, spine);
  const tag = add(new THREE.BoxGeometry(0.09, 0.05, 0.01), SM.white, 0.1, 0.55, 0.14, spine, { cast: false }); tag.rotation.x = -0.15;
  const neck = new THREE.Group(); neck.position.y = 0.8; spine.add(neck); st.neck = neck; add(new THREE.CylinderGeometry(0.05, 0.06, 0.2, 8), skin, 0, 0.08, 0, neck);
  const head = new THREE.Group(); head.position.y = 0.18; neck.add(head); st.head = head; const egg = add(new THREE.SphereGeometry(0.15, 20, 16), skin, 0, 0.16, 0.01, head); egg.scale.set(0.92, 1.32, 1.0);
  const mc = document.createElement('canvas'); mc.width = 128; mc.height = 256; const mg = mc.getContext('2d'); const mt = new THREE.CanvasTexture(mc); mt.colorSpace = THREE.SRGBColorSpace;
  st.mouth = (o) => { if (st._o === o) return; st._o = o; mg.clearRect(0, 0, 128, 256); for (const ex of [40, 88]) { const gr = mg.createRadialGradient(ex, 96, 2, ex, 96, 24); gr.addColorStop(0, 'rgba(60,50,50,.22)'); gr.addColorStop(1, 'rgba(60,50,50,0)'); mg.fillStyle = gr; mg.fillRect(ex - 26, 70, 52, 52); } if (o > 0.02) { mg.fillStyle = '#120608'; mg.beginPath(); mg.ellipse(64, 150, 8 + o * 44, 6 + o * 100, 0, 0, 7); mg.fill();
      mg.fillStyle = '#e8e2d4'; for (let k = 0; k < 7; k++) { const a = k / 6 * Math.PI * 2; mg.beginPath(); mg.moveTo(64 + Math.cos(a) * (8 + o * 44), 150 + Math.sin(a) * (6 + o * 100)); mg.lineTo(64 + Math.cos(a) * (2 + o * 26), 150 + Math.sin(a) * (2 + o * 64)); mg.lineTo(64 + Math.cos(a + 0.25) * (8 + o * 44), 150 + Math.sin(a + 0.25) * (6 + o * 100)); mg.fill(); } } mt.needsUpdate = true; };
  st.face = add(new THREE.PlaneGeometry(0.22, 0.44), new THREE.MeshBasicMaterial({ map: mt, transparent: true, alphaTest: 0.2 }), 0, 0.14, 0.168, head, { cast: false }); st.face.userData.ndSkip = true; st.mouth(0);
  const arm = (s) => { const sh = new THREE.Group(); sh.position.set(s * 0.25, 0.7, 0); spine.add(sh); add(new THREE.SphereGeometry(0.08, 10, 8), shirt, 0, 0, 0, sh);
    const up = seg(0.36, 0.07, 0.06, shirt, sh); const up2 = seg(0.5, 0.05, 0.045, skin, up); up2.position.y = -0.3;
    const el = new THREE.Group(); el.position.y = -0.8; up.add(el); add(new THREE.SphereGeometry(0.045, 8, 6), skin, 0, 0, 0, el); const lo = seg(0.72, 0.042, 0.035, skin, el);
    const hd = new THREE.Group(); hd.position.y = -0.72; lo.add(hd); mkHand(hd, skin, { s: 1.4, len: 0.16, curl: 0.35, side: s }); return { sh, el, hd }; };
  st.L = arm(1); st.R = arm(-1);
  const leg = (s) => { const hp = new THREE.Group(); hp.position.set(s * 0.11, -0.05, 0); hips.add(hp); const th = seg(0.6, 0.085, 0.07, pants, hp); const kn = new THREE.Group(); kn.position.y = -0.6; th.add(kn);
    const sn = seg(0.58, 0.065, 0.05, pants, kn); add(rbox(0.12, 0.08, 0.3, 0.03), shoe, 0, -0.6, 0.08, sn); return { hp, kn }; };
  st.LL = leg(1); st.LR = leg(-1); STAFF.push(st); return st; }
for (let k = 0; k < 9; k++) mkStaff();
// P = { x, z, ry, walk (phase, rad), run 0..1, reach 0..1, look, tilt, mouth, s }
function staffPose(st, P) { if (!P) { st.root.visible = false; return; } st.root.visible = true; const w = P.walk ?? null, run = P.run || 0, re = P.reach || 0;
  st.root.position.set(P.x, P.y || 0, P.z); st.root.rotation.set(0, P.ry || 0, 0); st.root.scale.setScalar(P.s || 1);
  const sw = w === null ? 0 : Math.sin(w), amp = 0.35 + 0.35 * run;
  st.hips.position.y = 1.25 - (w === null ? 0 : Math.abs(Math.cos(w)) * 0.04) - run * 0.08; st.spine.rotation.set(0.08 + 0.35 * run + 0.15 * re, 0, sw * 0.05);
  st.neck.rotation.set(-0.1 - 0.3 * run + (P.tilt || 0) * 0.3, P.look || 0, P.tilt || 0);
  const ar = (a, s) => { a.sh.rotation.set(-sw * s * amp * (1 - re) - re * 1.5, 0, s * (0.08 + 0.25 * re)); a.el.rotation.set(-0.15 - 0.4 * run * (1 - re) - re * 0.2, 0, 0); };
  ar(st.L, 1); ar(st.R, -1);
  st.LL.hp.rotation.x = sw * amp; st.LL.kn.rotation.x = Math.max(0, -Math.sin(w ?? 0)) * (0.5 + 0.5 * run) * (w === null ? 0 : 1); st.LR.hp.rotation.x = -sw * amp; st.LR.kn.rotation.x = Math.max(0, Math.sin(w ?? 0)) * (0.5 + 0.5 * run) * (w === null ? 0 : 1);
  st.mouth(q2(P.mouth || 0)); st.face.scale.setScalar(1 + 0.5 * (P.mouth || 0)); }
const q2 = (x) => Math.round(x * 20) / 20;
const flashL = new THREE.SpotLight('#fff2d0', 0, 30, 0.42, 0.55, 1.2); world.add(flashL); world.add(flashL.target);
function storeState(S, f) { const st = S.store; store.visible = !!st; storeExt.visible = !!S.ext;
  STAFF.forEach((s, i) => staffPose(s, st && st.staff ? st.staff[i] : null));
  if (!st) { flashL.intensity = 0; fort.userData.light.intensity = 0; rings.forEach((r) => (r.visible = false)); return; }
  entr.visible = !!st.door; storeBeyond.visible = !st.door;
  const k = st.lamp ?? 1; for (const l of storeLamps) l.material.color.setRGB(0.08 + 0.9 * k, 0.08 + 0.9 * k, 0.09 + 0.84 * k);
  spk.userData.red.material.color.setRGB(st.red ? 0.6 + 0.4 * Math.sin(f * 0.5) : 0.25, 0.06, 0.04);
  rings.forEach((r, i) => { if (!st.ann) { r.visible = false; return; } const ph = ((f * 0.03 + i / rings.length) % 1); r.visible = true; r.position.set(X0 + 2.5, 6.0 - ph * 0.6, -24 + 0.4); r.scale.setScalar(0.4 + ph * 3); r.material.opacity = 0.7 * (1 - ph); });
  fort.userData.light.intensity = st.fort ? (st.fort === 2 ? 0.9 : 2.2) * (0.9 + 0.1 * Math.sin(f * 0.7) + 0.05 * Math.sin(f * 2.3)) : 0;
  const fl = st.flash; flashL.intensity = fl ? fl[6] ?? 40 : 0; if (fl) { flashL.position.set(fl[0], fl[1], fl[2]); flashL.target.position.set(fl[3], fl[4], fl[5]); } }

// ================= EP13 SCP-610 "the flesh that hates": taiga village at x = 4000, Baikal shore at x = 4600, infected (original design) =================
const VX = 4000, LX = 4600;
const vil = new THREE.Group(); vil.position.set(VX, 0, 0); world.add(vil);
const lake = new THREE.Group(); lake.position.set(LX, 0, 0); world.add(lake);
const VM = (() => {
  const snowT = ctex(cv(512, 512, (g, w, h) => { const r = RNG(61); g.fillStyle = '#c9cfd6'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? `rgba(70,80,95,${0.04 + r() * 0.07})` : `rgba(255,255,255,${0.05 + r() * 0.08})`; const s = 4 + r() * 26; g.beginPath(); g.ellipse(r() * w, r() * h, s, s * 0.5, r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(80,70,55,${0.1 + r() * 0.15})`; g.fillRect(r() * w, r() * h, 2 + r() * 8, 1 + r() * 3); } }), 30, 30);
  const logT = ctex(cv(256, 256, (g, w, h) => { const r = RNG(62); g.fillStyle = '#5a4434'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) { const gr = g.createLinearGradient(0, y, 0, y + 32); gr.addColorStop(0, '#3a2a20'); gr.addColorStop(0.25, '#6e5440'); gr.addColorStop(0.7, '#5a4434'); gr.addColorStop(1, '#2a1e16'); g.fillStyle = gr; g.fillRect(0, y, w, 32);
      g.strokeStyle = 'rgba(30,20,14,.35)'; g.lineWidth = 1; for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(0, y + 8 + k * 5 + r() * 3); g.lineTo(w, y + 8 + k * 5 + r() * 3); g.stroke(); } } }), 2, 1);
  const fleshT = (seed, base = '#c8907a') => skinT(base, { seed, n: 300, sz: 26, da: 0.12, dark: '90,20,25', light: '255,220,200', la: 0.08, veins: 'rgba(130,30,40,.45)', vw: 2, vn: 22, rx: 2, ry: 2 });
  return { snow: toon({ map: snowT }), log: toon({ map: logT }), roof: toon({ color: '#3e4650' }), roofS: toon({ color: '#d8dde2' }), win: new THREE.MeshBasicMaterial({ color: '#ffcf8a' }), winD: toon({ color: '#151820' }),
    frame: toon({ color: '#8a6a40' }), pine: [toon({ color: '#24402e' }), toon({ color: '#1c3526' }), toon({ color: '#2e4a34' })], bark: toon({ color: '#4a3a2c' }), stone: toon({ color: '#6a6e72' }),
    flesh: toon({ map: fleshT(71) }), flesh2: toon({ map: fleshT(72, '#b97668') }), fleshD: toon({ map: fleshT(73, '#8e5048') }), bone: toon({ color: '#e8dcc4' }), dark: toon({ color: '#1a1416' }),
    fence: toon({ color: '#4a4a44' }), wire: new THREE.MeshBasicMaterial({ color: '#8a8a86' }), sign: toon({ color: '#e8c020' }) };
})();
// ground, distant hills
{ const g = add(new THREE.PlaneGeometry(500, 500), VM.snow, 0, 0, -60, vil, { cast: false }); g.rotation.x = -Math.PI / 2;
  const r = RNG(8); for (let i = 0; i < 14; i++) { const s = 30 + r() * 40; add(new THREE.SphereGeometry(s, 14, 8), toon({ color: r() < 0.5 ? '#2a3a40' : '#33444a' }), (r() - 0.5) * 400, -s * 0.7, -160 - r() * 80, vil, { cast: false }); } }
// pines
function pine(p, x, z, s, r) { const t = new THREE.Group(); t.position.set(x, 0, z); t.scale.setScalar(s); p.add(t); add(new THREE.CylinderGeometry(0.12, 0.2, 2, 6), VM.bark, 0, 1, 0, t);
  for (let k = 0; k < 4; k++) { const c = add(new THREE.ConeGeometry(1.5 - k * 0.3, 1.8, 8), VM.pine[Math.floor(r() * 3)], 0, 1.6 + k * 1.05, 0, t); c.rotation.y = r() * 3; add(new THREE.ConeGeometry(1.2 - k * 0.27, 0.5, 8), VM.roofS, 0, 2.25 + k * 1.05, 0, t, { cast: false }); } }
{ const r = RNG(91); for (let i = 0; i < 160; i++) { const a = r() * Math.PI * 2, d = 40 + r() * 90; const x = Math.cos(a) * d, z = Math.sin(a) * d - 20; if ((z > 18 && Math.abs(x) < 34) || Math.hypot(x + 30, z - 62) < 12) continue; pine(vil, x, z, 1.6 + r() * 1.6, r); } }
// log houses (izba) in a ring around the well
const HOUSES = [];
function izba(x, z, ry, r) { const h = new THREE.Group(); h.position.set(x, 0, z); h.rotation.y = ry; vil.add(h); HOUSES.push(h);
  add(tbox(6, 3, 5, 2), VM.log, 0, 1.5, 0, h); const rf = new THREE.Group(); rf.position.y = 3; h.add(rf);
  for (const s of [-1, 1]) { const p = add(new THREE.BoxGeometry(6.6, 0.18, 3.3), VM.roof, 0, 1.0, s * 1.3, rf); p.rotation.x = s * 0.62; const sn = add(new THREE.BoxGeometry(6.6, 0.08, 3.0), VM.roofS, 0, 1.12, s * 1.25, rf, { cast: false }); sn.rotation.x = s * 0.62; }
  for (const s of [-1, 1]) { const tri = new THREE.Shape(); tri.moveTo(-2.5, 0); tri.lineTo(2.5, 0); tri.lineTo(0, 1.9); add(new THREE.ShapeGeometry(tri), VM.log, s * 3.0, 0, 0, rf).rotation.y = s * Math.PI / 2; }
  for (const sx of [-1.6, 1.6]) { const lit = r() < 0.4; add(new THREE.PlaneGeometry(0.9, 0.9), lit ? VM.win : VM.winD, sx, 1.7, 2.52, h, { cast: false }); add(new THREE.BoxGeometry(1.1, 1.1, 0.06), VM.frame, sx, 1.7, 2.5, h); if (lit) glowHalo(h, sx, 1.7, 2.8, '#ffb060', 2.2, 0.4); }
  add(new THREE.BoxGeometry(0.5, 1.6, 0.5), VM.stone, 1.8, 4.2, -0.8, h); return h; }
{ const r = RNG(12); [[-16, -6, 0.5], [15, -8, -0.4], [-20, 10, 1.3], [19, 9, -1.4], [-6, -22, 0.1], [8, -24, -0.15], [-28, -12, 0.9], [27, -15, -0.8]].forEach(([x, z, a]) => izba(x, z, a, r)); }
// the well
const well = new THREE.Group(); vil.add(well);
{ for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; add(rbox(0.7, 0.9, 0.4, 0.06), VM.stone, Math.cos(a) * 1.2, 0.45, Math.sin(a) * 1.2, well).rotation.y = -a; }
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.16, 2.2, 0.16), VM.frame, s * 1.3, 1.1, 0, well); add(new THREE.CylinderGeometry(0.1, 0.1, 2.8, 8), VM.frame, 0, 2.1, 0, well).rotation.z = Math.PI / 2; }
// flesh carpet: patches that grow over snow, houses, the well (grow 0..1 via scale)
const carpet = new THREE.Group(); vil.add(carpet); const PATCH = [];
function blobShape(r, seed, n = 22) { const R = RNG(seed), s = new THREE.Shape(); for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, rr = r * (0.7 + 0.5 * R()); i ? s.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : s.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } return s; }
{ const r = RNG(33); for (let i = 0; i < 26; i++) { const a = r() * Math.PI * 2, d = r() * 26, x = Math.cos(a) * d, z = Math.sin(a) * d - 4; const g = new THREE.Group(); g.position.set(x, 0.02 + i * 0.002, z); carpet.add(g);
    const m = add(new THREE.ShapeGeometry(blobShape(3 + r() * 4, 100 + i)), [VM.flesh, VM.flesh2, VM.fleshD][i % 3], 0, 0, 0, g, { cast: false }); m.rotation.x = -Math.PI / 2;
    for (let k = 0; k < 5; k++) { const b = add(rough(new THREE.SphereGeometry(0.4 + r() * 0.9, 12, 8), 0.12, 3, i * 7 + k), VM.flesh, (r() - 0.5) * 5, 0, (r() - 0.5) * 5, g); b.scale.y = 0.45; }
    for (let k = 0; k < 3; k++) { const t = add(limbG(1 + r() * 1.6, 0.14, 0.04, 0.3), VM.flesh2, (r() - 0.5) * 4, 0, (r() - 0.5) * 4, g); t.rotation.set(Math.PI + (r() - 0.5) * 1.2, r() * 3, (r() - 0.5) * 1.2); }
    PATCH.push({ g, d }); }
  // flesh climbing the nearest houses
  HOUSES.slice(0, 4).forEach((h, i) => { const g = new THREE.Group(); h.add(g); g.position.set(0, 0, 2.55); for (let k = 0; k < 4; k++) { const v = add(limbG(2.6 + r() * 1.4, 0.18, 0.05, 0.4), VM.flesh, -2.4 + k * 1.5, 0, 0, g); v.rotation.set(Math.PI + 0.05, 0, (r() - 0.5) * 0.6); }
    const sh = add(new THREE.ShapeGeometry(blobShape(1.8, 300 + i)), VM.flesh2, 0.5, 0.9, 0.01, g, { cast: false }); sh.scale.set(1.6, 0.7, 1); PATCH.push({ g, d: 30 + i }); }); }
// ---- the sphere above the well: flesh ball on angled supports, covered in faces ----
const orb = new THREE.Group(); orb.position.set(0, 0, 0); vil.add(orb);
{ const faceT = ctex(cv(1024, 512, (g, w, h) => { g.fillStyle = '#c08670'; g.fillRect(0, 0, w, h); const r = RNG(610);
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '90,20,25' : '255,210,190'},${0.05 + r() * 0.1})`; const s = 6 + r() * 40; g.beginPath(); g.ellipse(r() * w, r() * h, s, s * 0.6, r() * 3, 0, 7); g.fill(); }
    for (let i = 0; i < 34; i++) { const x = 40 + r() * (w - 80), y = 60 + r() * (h - 120), s = 26 + r() * 26, t = (r() - 0.5) * 0.6; g.save(); g.translate(x, y); g.rotate(t);
      const gr = g.createRadialGradient(0, 0, s * 0.2, 0, 0, s * 1.3); gr.addColorStop(0, 'rgba(225,170,150,.9)'); gr.addColorStop(1, 'rgba(192,134,112,0)'); g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, s * 1.2, s * 1.5, 0, 0, 7); g.fill();
      g.fillStyle = '#1a0a0c'; for (const ex of [-0.42, 0.42]) { g.beginPath(); g.ellipse(ex * s, -0.25 * s, 0.2 * s, 0.26 * s * (0.6 + r() * 0.6), 0, 0, 7); g.fill(); }
      g.beginPath(); g.ellipse(0, 0.55 * s, 0.16 * s + r() * 0.2 * s, 0.1 * s + r() * 0.35 * s, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(90,30,30,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -0.05 * s); g.lineTo(-0.08 * s, 0.25 * s); g.lineTo(0.06 * s, 0.28 * s); g.stroke(); g.restore(); } }), 1, 1);
  const ball = add(rough(new THREE.SphereGeometry(3.6, 48, 32), 0.35, 1.2, 9), toon({ map: faceT }), 0, 8.4, 0, orb); orb.userData.ball = ball;
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + 0.3; const s = add(limbG(8.5, 0.5, 0.75, 0.5), VM.flesh2, Math.cos(a) * 1.4, 7.0, Math.sin(a) * 1.4, orb); s.rotation.set(Math.sin(a) * 0.55, 0, -Math.cos(a) * 0.55); }
  for (let k = 0; k < 9; k++) { const a = k * 0.7; const t = add(limbG(2.5 + (k % 3), 0.2, 0.05, 0.4), VM.flesh, Math.cos(a) * 2.8, 9.5 + Math.sin(k) * 1.5, Math.sin(a) * 2.8, orb); t.rotation.set(Math.PI - Math.sin(a) * 1.2, 0, Math.cos(a) * 1.2); }
  orb.userData.light = new THREE.PointLight('#ff6a50', 0, 26, 1.4); orb.userData.light.position.set(0, 8, 5); orb.add(orb.userData.light); }
// ---- perimeter fence + warning sign (foundation line) at z = +34 ----
const fenceG = new THREE.Group(); fenceG.position.set(0, 0, 34); vil.add(fenceG);
{ for (let x = -40; x <= 40; x += 4) { add(new THREE.BoxGeometry(0.14, 2.6, 0.14), VM.fence, x, 1.3, 0, fenceG); }
  for (const y of [0.6, 1.2, 1.8, 2.4]) add(new THREE.BoxGeometry(80, 0.03, 0.03), VM.wire, 0, y, 0, fenceG, { cast: false });
  const signT = ctex(cv(256, 256, (g, w, h) => { g.fillStyle = '#e8c020'; g.fillRect(0, 0, w, h); g.strokeStyle = '#1a1a1a'; g.lineWidth = 14; g.strokeRect(10, 10, w - 20, h - 20);
    g.fillStyle = '#1a1a1a'; g.save(); g.translate(w / 2, h / 2 - 10); for (let k = 0; k < 3; k++) { g.rotate(Math.PI * 2 / 3); g.beginPath(); g.arc(0, -46, 30, 0, 7); g.fill(); } g.restore(); g.fillStyle = '#e8c020'; g.beginPath(); g.arc(w / 2, h / 2 - 10, 18, 0, 7); g.fill();
    g.fillStyle = '#1a1a1a'; g.font = FONT(40); g.textAlign = 'center'; g.fillText('SCP-610', w / 2, h - 34); }));
  for (const x of [-6, 10]) add(new THREE.PlaneGeometry(1.4, 1.4), toon({ map: signT }), x, 1.6, 0.1, fenceG, { cast: false }); }
// ---- flames (burning) + flamethrower jets + spores ----
const FLM = []; for (let i = 0; i < 18; i++) { const m = add(pl(2.2, 3.6), addM(FT[i % 4], 0.95), 0, -200, 0, world, { cast: false }); m.userData.ndSkip = true; FLM.push(m); }
const JETS = []; for (let i = 0; i < 2; i++) { const m = add(pl(2.2, 14), addM(FT[(i + 1) % 4], 1), 0, -200, 0, world, { cast: false }); m.userData.ndSkip = true; JETS.push(m); }
const fireL = new THREE.PointLight('#ff8a3a', 0, 40, 1.3); world.add(fireL);
const SPORE = []; { const r = RNG(44); for (let i = 0; i < 70; i++) { const m = add(new THREE.SphereGeometry(0.03 + r() * 0.04, 6, 4), fxM('#e8c0a8', 0.45), 0, -200, 0, world, { cast: false }); m.userData = { ...m.userData, ndSkip: true, a: r() * 6.3, r: 0.4 + r() * 2.4, y: r() * 2.6, sp: 0.3 + r() } ; SPORE.push(m); } }
// ---- the Baikal shore: frozen-dark lake, mountains, a tiny village with smoke ----
{ const wm = toon({ color: '#3a5a72' }); add(new THREE.PlaneGeometry(900, 600), wm, 0, 0.02, -320, lake, { cast: false }).rotation.x = -Math.PI / 2;
  const sh = add(new THREE.PlaneGeometry(900, 60), VM.snow, 0, 0.05, 6, lake, { cast: false }); sh.rotation.x = -Math.PI / 2;
  const r = RNG(19); for (let i = 0; i < 12; i++) { const s = 40 + r() * 70; const m = add(new THREE.ConeGeometry(s, s * 0.8, 7), toon({ color: i % 2 ? '#2c3a4a' : '#36465a' }), (r() - 0.5) * 800, s * 0.4 - 4, -480 - r() * 100, lake, { cast: false }); add(new THREE.ConeGeometry(s * 0.35, s * 0.28, 7), VM.roofS, m.position.x, m.position.y + s * 0.26, m.position.z, lake, { cast: false }); }
  for (let i = 0; i < 40; i++) pine(lake, (r() < 0.5 ? -1 : 1) * (14 + r() * 50), 18 + r() * 30, 1.5 + r() * 1.5, r);
  for (let k = 0; k < 6; k++) { const h = new THREE.Group(); h.position.set(-14 + k * 6, 0, 14 + (k % 2) * 4); h.rotation.y = (r() - 0.5) * 0.5; lake.add(h); add(tbox(4, 2.2, 3.4, 1), VM.log, 0, 1.1, 0, h);
    const rf = add(new THREE.ConeGeometry(3.1, 1.6, 4), VM.roof, 0, 3.0, 0, h); rf.rotation.y = Math.PI / 4; add(new THREE.PlaneGeometry(0.7, 0.7), k % 2 ? VM.win : VM.winD, 0, 1.1, 1.72, h, { cast: false }); } }
// ---- close-up arm prop (rash -> scars -> lumps) at the village edge z = 60 ----
const armP = new THREE.Group(); armP.position.set(-30, 0, 62); vil.add(armP);
const rashC = document.createElement('canvas'); rashC.width = rashC.height = 512; const rashG = rashC.getContext('2d'); const rashT = new THREE.CanvasTexture(rashC); rashT.colorSpace = THREE.SRGBColorSpace;
const drawRash = (k) => { const key = Math.round(k * 40); if (drawRash.k === key) return; drawRash.k = key; const g = rashG, w = 512, h = 512, r = RNG(5); g.fillStyle = '#e8bfa0'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(150,90,70,${0.03 + r() * 0.05})`; g.beginPath(); g.arc(r() * w, r() * h, 2 + r() * 10, 0, 7); g.fill(); }
  const n = Math.floor(160 * Math.min(1, k * 2)); for (let i = 0; i < n; i++) { const x = w * 0.5 + (r() - 0.5) * w * Math.min(1, 0.3 + k), y = h * 0.5 + (r() - 0.5) * h * Math.min(1, 0.2 + k); g.fillStyle = `rgba(200,40,40,${0.25 + r() * 0.3})`; g.beginPath(); g.arc(x, y, 2 + r() * 6, 0, 7); g.fill(); }
  const m = Math.floor(60 * Math.max(0, k - 0.4) / 0.6); for (let i = 0; i < m; i++) { const x = r() * w, y = h * 0.25 + r() * h * 0.5, s = 10 + r() * 30; g.fillStyle = 'rgba(176,112,92,.95)'; g.beginPath(); g.ellipse(x, y, s, s * 0.45, r() * 3, 0, 7); g.fill(); g.strokeStyle = 'rgba(110,40,40,.7)'; g.lineWidth = 3; g.stroke(); }
  rashT.needsUpdate = true; };
drawRash(0);
{ const skin = toon({ map: rashT }); const fore = add(limbG(1.6, 0.17, 0.13, 0.12), skin, 0, 1.2, 0, armP); fore.rotation.z = -Math.PI / 2 + 0.08; armP.userData.fore = fore;
  const hd = new THREE.Group(); hd.position.set(-1.6, 0.96, 0); armP.add(hd); hd.rotation.z = -Math.PI / 2 + 0.12; mkHand(hd, toon({ color: '#e8bfa0' }), { s: 2.4, len: 0.15, curl: 0.5, side: 1 });
  const sl = add(new THREE.CylinderGeometry(0.24, 0.22, 0.9, 16), toon({ color: '#4a6a9a' }), 0.4, 1.28, 0, armP); sl.rotation.z = Math.PI / 2 + 0.08; add(new THREE.BoxGeometry(5, 0.1, 2.4), VM.frame, -0.6, 1.0, 0, armP); add(new THREE.BoxGeometry(5.2, 0.02, 2.6), toon({ color: '#6a4a30' }), -0.6, 0.94, 0, armP, { cast: false });
  const nails = new THREE.Group(); armP.add(nails); armP.userData.nails = nails;
  const fh = new THREE.Group(); fh.position.set(-0.6, 1.9, 0.4); armP.add(fh); armP.userData.scratch = fh; fh.rotation.z = -0.4; mkHand(fh, toon({ color: '#e8bfa0' }), { s: 2.2, len: 0.15, curl: 0.9, side: -1 });
  armP.userData.lumps = []; const r = RNG(81); for (let i = 0; i < 9; i++) { const b = add(rough(new THREE.SphereGeometry(0.06 + r() * 0.06, 10, 8), 0.02, 12, i), VM.flesh2, -0.2 - r() * 1.3, 1.25 + (r() - 0.3) * 0.15, (r() - 0.5) * 0.2 + 0.1, armP); b.scale.setScalar(0.001); armP.userData.lumps.push(b); }
  const wall = add(new THREE.PlaneGeometry(14, 10), toon({ map: logT2() }), 0, 2, -3, armP, { cast: false }); }
function logT2() { return VM.log.map; }
// ---- SCP-610 infected: hunched flesh humanoid, scar plates, lumpy head; variants: extra arms, swollen head, back branches, root mound ----
const INF = [];
function mkInf(seed) { const r = RNG(seed), I = { root: new THREE.Group() }; world.add(I.root);
  const fl = [VM.flesh, VM.flesh2][seed % 2], dk = VM.fleshD;
  const hips = new THREE.Group(); hips.position.y = 0.95; I.root.add(hips); I.hips = hips; add(rough(new THREE.SphereGeometry(0.16, 12, 8), 0.03, 6, seed), fl, 0, 0, 0, hips).scale.set(1.3, 0.8, 0.95);
  const spine = new THREE.Group(); hips.add(spine); I.spine = spine;
  add(rough(loft([[0, 0.16, 0.12], [0.22, 0.17, 0.13], [0.45, 0.23, 0.17, 0, -0.03], [0.62, 0.22, 0.17, 0, -0.06], [0.72, 0.1, 0.08, 0, -0.05]], { seg: 18, sub: 4 }), 0.035, 5, seed), fl, 0, 0, 0, spine);
  for (let k = 0; k < 6; k++) { const s = add(new THREE.SphereGeometry(0.07 + r() * 0.06, 8, 6), dk, (r() - 0.5) * 0.3, 0.15 + r() * 0.5, (r() < 0.5 ? 1 : -1) * 0.14, spine); s.scale.set(1, 0.6, 0.35); }
  const neck = new THREE.Group(); neck.position.set(0, 0.72, -0.05); spine.add(neck); I.neck = neck; add(new THREE.CylinderGeometry(0.06, 0.08, 0.18, 8), fl, 0, 0.06, 0, neck);
  const head = new THREE.Group(); head.position.y = 0.16; neck.add(head); I.head = head;
  const hm = add(rough(new THREE.SphereGeometry(0.15, 20, 14), 0.035, 5, seed + 3), fl, 0, 0.12, 0.01, head); hm.scale.set(0.95, 1.15, 1.0); I.headM = hm;
  for (const ex of [-0.055, 0.055]) { const e = add(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: '#f4e8d0' }), ex, 0.16, 0.13, head, { cast: false }); add(new THREE.SphereGeometry(0.012, 6, 4), new THREE.MeshBasicMaterial({ color: '#1a0606' }), ex, 0.16, 0.158, head, { cast: false }); e.scale.set(1, 0.8, 0.6); }
  const mc = document.createElement('canvas'); mc.width = 128; mc.height = 128; const mg = mc.getContext('2d'); const mt = new THREE.CanvasTexture(mc); mt.colorSpace = THREE.SRGBColorSpace;
  I.mouth = (o) => { o = Math.round(o * 20) / 20; if (I._o === o) return; I._o = o; mg.clearRect(0, 0, 128, 128); mg.fillStyle = '#1a0608'; mg.beginPath(); mg.ellipse(64, 64, 14 + o * 34, 4 + o * 44, 0, 0, 7); mg.fill();
    if (o > 0.1) { mg.fillStyle = '#e8dcc0'; for (let k = 0; k < 9; k++) { const x = 64 + (k - 4) * (3 + o * 7); mg.beginPath(); mg.moveTo(x - 4, 64 - (4 + o * 44)); mg.lineTo(x + 4, 64 - (4 + o * 44)); mg.lineTo(x, 64 - (4 + o * 44) + 6 + o * 10); mg.fill(); mg.beginPath(); mg.moveTo(x - 4, 64 + (4 + o * 44)); mg.lineTo(x + 4, 64 + (4 + o * 44)); mg.lineTo(x, 64 + (4 + o * 44) - 6 - o * 10); mg.fill(); } } mt.needsUpdate = true; };
  I.face = add(new THREE.PlaneGeometry(0.16, 0.16), new THREE.MeshBasicMaterial({ map: mt, transparent: true, alphaTest: 0.2 }), 0, 0.04, 0.165, head, { cast: false }); I.face.userData.ndSkip = true; I.mouth(0);
  // swollen side lump (misshapen head)
  I.swell = add(rough(new THREE.SphereGeometry(0.16, 14, 10), 0.04, 5, seed + 9), dk, 0.12, 0.22, -0.02, head); I.swell.scale.setScalar(0.001);
  const arm = (s, y = 0.62, z = 0, len = 1) => { const sh = new THREE.Group(); sh.position.set(s * 0.22, y, z); spine.add(sh); add(new THREE.SphereGeometry(0.075, 10, 8), fl, 0, 0, 0, sh);
    const up = new THREE.Group(); sh.add(up); add(limbG(0.32 * len, 0.065, 0.05, 0.2), fl, 0, 0, 0, up); const el = new THREE.Group(); el.position.y = -0.32 * len; up.add(el);
    add(limbG(0.34 * len, 0.05, 0.035, 0.2), fl, 0, 0, 0, el); const hd = new THREE.Group(); hd.position.y = -0.34 * len; el.add(hd); mkHand(hd, fl, { s: 1.3, len: 0.13, curl: 0.5, side: s, claw: 0.03, clawMat: VM.bone }); return { sh, el, hd }; };
  I.L = arm(1); I.R = arm(-1); I.X = [arm(1.25, 0.46, -0.02, 0.9), arm(-1.25, 0.46, -0.02, 0.9)]; I.X.forEach((a) => a.sh.scale.setScalar(0.001));
  const leg = (s) => { const hp = new THREE.Group(); hp.position.set(s * 0.1, -0.04, 0); hips.add(hp); add(limbG(0.46, 0.08, 0.065, 0.2), fl, 0, 0, 0, hp); const kn = new THREE.Group(); kn.position.y = -0.46; hp.add(kn);
    add(limbG(0.44, 0.06, 0.05, 0.15), fl, 0, 0, 0, kn); add(rbox(0.1, 0.06, 0.22, 0.03), fl, 0, -0.46, 0.06, kn); return { hp, kn }; };
  I.LL = leg(1); I.LR = leg(-1);
  // branching flesh from the back
  I.br = new THREE.Group(); I.br.position.set(0, 0.5, -0.12); spine.add(I.br);
  for (let k = 0; k < 7; k++) { const b = new THREE.Group(); b.rotation.set(-0.5 - r() * 0.9, (r() - 0.5) * 2.4, (r() - 0.5) * 1.6); I.br.add(b); const l = 0.4 + r() * 0.6; add(limbG(l, 0.06, 0.012, 0.3), k % 2 ? fl : dk, 0, 0, 0, b).rotation.x = Math.PI;
    const c = new THREE.Group(); c.position.y = l * 0.7; c.rotation.set((r() - 0.5) * 1.4, 0, (r() - 0.5) * 1.4); b.add(c); add(limbG(l * 0.6, 0.03, 0.008, 0.3), fl, 0, 0, 0, c).rotation.x = Math.PI; }
  I.br.scale.setScalar(0.001);
  // root mound
  I.mound = new THREE.Group(); I.root.add(I.mound); add(rough(new THREE.SphereGeometry(0.9, 18, 10), 0.12, 2.5, seed + 5), fl, 0, -0.25, 0, I.mound).scale.set(1, 0.5, 1);
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + r() * 0.4; const t = add(limbG(1.6 + r() * 1.4, 0.12, 0.03, 0.3), k % 2 ? fl : dk, Math.cos(a) * 0.6, 0.05, Math.sin(a) * 0.6, I.mound); t.rotation.set(Math.sin(a) * 1.45, 0, -Math.cos(a) * 1.45); }
  I.mound.scale.setScalar(0.001);
  INF.push(I); return I; }
for (let k = 0; k < 9; k++) mkInf(610 + k);
// P = { x, y, z, ry, walk, run, reach, lie 0..1, look, tilt, mouth, s, xa (extra arms 0..1), sw (swollen head 0..1), br (branches 0..1), mound 0..1, twitch }
function infPose(I, P, f) { if (!P) { I.root.visible = false; return; } I.root.visible = true; const w = P.walk ?? null, run = P.run || 0, re = P.reach || 0, tw = P.twitch || 0;
  I.root.position.set(P.x, P.y || 0, P.z); I.root.rotation.set(-(P.lie || 0) * Math.PI / 2 * 0.98, P.ry || 0, 0); I.root.scale.setScalar(P.s || 1);
  const sw = w === null ? 0 : Math.sin(w), amp = 0.3 + 0.4 * run, jit = tw * 0.25 * Math.sin(f * 2.7 + I.root.id);
  I.hips.position.y = 0.95 - (w === null ? 0 : Math.abs(Math.cos(w)) * 0.05) - run * 0.1 - (P.mound || 0) * 0.35; I.spine.rotation.set((0.35 + 0.35 * run + 0.15 * re) * (1 - (P.lie || 0)) + jit, jit * 0.6, sw * 0.08 + 0.1 * Math.sin(f * 0.05 + I.root.id));
  I.neck.rotation.set(-0.35 - 0.3 * run + (P.tilt || 0) * 0.4 + jit, (P.look || 0) + jit, (P.tilt || 0) * 0.8);
  const ar = (a, s, k = 1) => { a.sh.rotation.set(-sw * s * amp * (1 - re) - re * 1.45 + jit * k, 0, s * (0.15 + 0.35 * re + (P.mound || 0) * 0.6)); a.el.rotation.set(-0.35 - 0.4 * run * (1 - re) - re * 0.2, 0, 0); };
  ar(I.L, 1); ar(I.R, -1); I.X.forEach((a, i) => { const k = Math.max(0.001, P.xa || 0); a.sh.scale.setScalar(k); ar(a, i ? -1 : 1, -1); a.sh.rotation.z += (i ? -1 : 1) * 0.95; a.sh.rotation.x -= 0.5; });
  I.swell.scale.setScalar(Math.max(0.001, (P.sw || 0) * 1.6)); I.headM.scale.set(0.95 + (P.sw || 0) * 0.3, 1.15 - (P.sw || 0) * 0.15, 1.0);
  I.br.scale.setScalar(Math.max(0.001, (P.br || 0) * 1.4)); I.mound.scale.setScalar(Math.max(0.001, P.mound || 0));
  const lg = P.mound ? 0 : 1; I.LL.hp.rotation.x = sw * amp * lg; I.LL.kn.rotation.x = Math.max(0, -Math.sin(w ?? 0)) * (0.5 + 0.5 * run) * (w === null ? 0 : 1); I.LR.hp.rotation.x = -sw * amp * lg; I.LR.kn.rotation.x = Math.max(0, Math.sin(w ?? 0)) * (0.5 + 0.5 * run) * (w === null ? 0 : 1);
  if (P.lie) { I.LL.hp.rotation.x = 0.1; I.LR.hp.rotation.x = -0.1; }
  I.mouth(P.mouth || 0); I.face.scale.setScalar(1 + 0.6 * (P.mouth || 0)); }
function v610State(S, f) { const V = S.v610; vil.visible = !!V; lake.visible = !!S.lake;
  INF.forEach((I, i) => infPose(I, V && V.inf ? V.inf[i] : null, f));
  if (!V) { FLM.forEach((m) => (m.position.y = -200)); JETS.forEach((m) => (m.position.y = -200)); SPORE.forEach((m) => (m.position.y = -200)); fireL.intensity = 0; orb.userData.light.intensity = 0; return; }
  const gr = V.grow ?? 1; PATCH.forEach((p) => { const k = Math.max(0.001, Math.min(1, gr * 1.6 - p.d / 45)); p.g.scale.setScalar(k); p.g.visible = k > 0.01; });
  orb.visible = !!V.orb; if (V.orb) { const b = orb.userData.ball; const pu = 1 + 0.025 * Math.sin(f * 0.18) + 0.015 * Math.sin(f * 0.47); b.scale.setScalar(pu); b.rotation.y = f * 0.002; orb.userData.light.intensity = V.orb * (1.4 + 0.4 * Math.sin(f * 0.18)); } else orb.userData.light.intensity = 0;
  fenceG.visible = !!V.fence; armP.visible = V.arm !== undefined;
  if (V.arm !== undefined) { drawRash(Math.min(1, V.arm)); const lk = Math.max(0, V.arm - 1); armP.userData.lumps.forEach((b, i) => b.scale.setScalar(Math.max(0.001, Math.min(1, lk * 2.2 - i * 0.12)))); const sc = armP.userData.scratch; sc.visible = !!V.scratch; sc.position.x = -0.6 + 0.18 * Math.sin(f * 0.9); sc.position.y = 1.62 + 0.03 * Math.sin(f * 1.8); }
  const FL = V.fire; FLM.forEach((m, i) => { if (!FL || i >= FL.length * 6) { m.position.y = -200; return; } const p = FL[Math.floor(i / 6)], k = i % 6, a = k * 1.05; const fl = 0.8 + 0.3 * Math.sin(f * 0.9 + i);
    m.position.set(p[0] + Math.cos(a) * 0.35 * p[3], p[1] + 1.1 * p[3] * fl, p[2] + Math.sin(a) * 0.35 * p[3]); m.rotation.y = a; m.scale.set(p[3], p[3] * fl, 1); m.material.map = FT[(Math.floor(f / 3) + i) % 4]; });
  fireL.intensity = FL ? 3 * (0.85 + 0.15 * Math.sin(f * 1.3)) : 0; if (FL) fireL.position.set(FL[0][0], FL[0][1] + 2, FL[0][2] + 2);
  const J = V.jets; JETS.forEach((m, i) => { if (!J || !J[i]) { m.position.y = -200; return; } const [x0, y0, z0, x1, y1, z1] = J[i]; const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, L = Math.hypot(dx, dy, dz);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); m.scale.set(1, L / 14, 1); m.lookAt(x1, y1, z1); m.rotateX(Math.PI / 2); m.material.map = FT[(Math.floor(f / 2) + i) % 4]; });
  const SP = V.spores; SPORE.forEach((m) => { const u = m.userData; if (!SP) { m.position.y = -200; return; } const a = u.a + f * 0.01 * u.sp; m.position.set(SP[0] + Math.cos(a) * u.r, SP[1] + ((u.y + f * 0.004 * u.sp) % 2.6), SP[2] + Math.sin(a) * u.r); }); }

// ================= EP15 SCP-2521 "the one you must not name": archive room at x = 5000, laser rig over the 682 arena (x = -60), tall black tentacle entity (original design) =================
const QX = 5000;
const qroom = new THREE.Group(); qroom.position.set(QX, 0, 0); world.add(qroom);
const QM = { floor: toon({ map: ctex(concrete(77, '#5a5852'), 6, 6) }), wall: toon({ map: ctex(concrete(78, '#8a8a80'), 3, 2) }), wood: toon({ color: '#6a4a30' }), metal: toon({ color: '#5a6068' }), dark: toon({ color: '#202226' }),
  box: toon({ color: '#b89a6a' }), paperM: null, lampM: new THREE.MeshBasicMaterial({ color: '#fff0c8' }) };
// floor, walls (back z=-5, left x=-5 = the wall it walks through), ceiling
add(new THREE.PlaneGeometry(40, 40), QM.floor, 0, 0, 0, qroom, { cast: false }).rotation.x = -Math.PI / 2;
add(new THREE.BoxGeometry(16, 4, 0.3), QM.wall, 0, 2, -5, qroom); const qwallL = add(new THREE.BoxGeometry(0.3, 4, 14), QM.wall, -5, 2, 1, qroom);
add(new THREE.BoxGeometry(0.3, 4, 14), QM.wall, 6, 2, 1, qroom); { const c = add(new THREE.PlaneGeometry(16, 16), QM.dark, 0, 4, 0, qroom, { cast: false }); c.rotation.x = Math.PI / 2; }
// shelves of archive boxes on the back wall
{ const r = RNG(25); for (const sx of [-3.6, 3.2]) { for (const y of [0.4, 1.2, 2.0, 2.8]) { add(new THREE.BoxGeometry(2.6, 0.06, 0.6), QM.metal, sx, y, -4.5, qroom); for (let k = 0; k < 5; k++) if (r() < 0.85) { const h = 0.35 + r() * 0.2; add(rbox(0.42, h, 0.5, 0.02), QM.box, sx - 1.05 + k * 0.52, y + 0.03 + h / 2, -4.5, qroom); } }
    for (const dx of [-1.3, 1.3]) add(new THREE.BoxGeometry(0.06, 3.2, 0.6), QM.metal, sx + dx, 1.6, -4.5, qroom); } }
// filing cabinets
for (const x of [4.4, 5.2]) { add(rbox(0.7, 1.4, 0.7, 0.03), QM.metal, x, 0.7, -2, qroom); for (const y of [0.35, 0.8, 1.2]) add(new THREE.BoxGeometry(0.2, 0.04, 0.02), QM.dark, x, y, -1.64, qroom); }
// whiteboard with pictograms only (no words)
const qboardT = ctex(cv(1024, 640, (g, w, h) => { g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2a2a30'; g.fillStyle = '#1a1a20'; g.lineCap = 'round'; g.lineWidth = 8;
  const dots = '●●|●●●●●|●●|●'; let x = 70; for (const ch of dots) { if (ch === '|') { g.beginPath(); g.moveTo(x + 6, 70); g.lineTo(x + 6, 150); g.stroke(); x += 30; } else { g.beginPath(); g.arc(x + 20, 110, 20, 0, 7); g.fill(); x += 50; } }
  // tall black figure with tentacles
  const fx = 190, fy = 470; g.fillStyle = '#121216'; g.beginPath(); g.ellipse(fx, fy - 230, 26, 34, 0, 0, 7); g.fill(); g.fillRect(fx - 30, fy - 200, 60, 140); g.lineWidth = 16; g.strokeStyle = '#121216';
  for (const s of [-1, 1]) { g.beginPath(); g.moveTo(fx + s * 30, fy - 190); g.lineTo(fx + s * 60, fy - 80); g.stroke(); g.beginPath(); g.moveTo(fx + s * 18, fy - 60); g.lineTo(fx + s * 30, fy + 40); g.stroke(); }
  g.lineWidth = 5; for (let k = 0; k < 10; k++) { const s = k % 2 ? 1 : -1, bx = fx + s * (60 + (k % 3) * 4), by = fy - 80 + (k % 4) * 6; g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + s * 30, by + 30, bx + s * 10 + (k % 3) * 8, by + 60); g.stroke(); }
  g.strokeStyle = '#c01818'; g.lineWidth = 8; g.beginPath(); g.moveTo(fx - 70, fy - 290); g.lineTo(fx + 70, fy - 290); g.stroke(); g.beginPath(); g.moveTo(fx - 50, fy - 300); g.lineTo(fx - 70, fy - 290); g.lineTo(fx - 50, fy - 280); g.stroke(); g.beginPath(); g.moveTo(fx + 50, fy - 300); g.lineTo(fx + 70, fy - 290); g.lineTo(fx + 50, fy - 280); g.stroke();
  // speaking mouth / page with lines -> arrow -> figure ; picture -> check
  g.strokeStyle = '#2a2a30'; g.lineWidth = 6; g.strokeRect(430, 230, 110, 140); for (let y = 260; y < 360; y += 22) { g.beginPath(); g.moveTo(445, y); g.lineTo(525, y); g.stroke(); }
  g.beginPath(); g.moveTo(560, 300); g.lineTo(660, 300); g.lineTo(640, 285); g.moveTo(660, 300); g.lineTo(640, 315); g.stroke();
  g.fillStyle = '#121216'; g.beginPath(); g.ellipse(720, 280, 14, 18, 0, 0, 7); g.fill(); g.fillRect(704, 296, 32, 70); g.strokeStyle = '#c01818'; g.lineWidth = 10; g.beginPath(); g.arc(720, 320, 70, 0, 7); g.stroke();
  g.strokeStyle = '#2a2a30'; g.lineWidth = 6; g.strokeRect(430, 430, 110, 110); g.beginPath(); g.moveTo(440, 530); g.lineTo(475, 470); g.lineTo(500, 505); g.lineTo(515, 485); g.lineTo(535, 530); g.stroke(); g.beginPath(); g.arc(510, 455, 10, 0, 7); g.stroke();
  g.strokeStyle = '#1a9a3a'; g.lineWidth = 12; g.beginPath(); g.moveTo(600, 490); g.lineTo(630, 520); g.lineTo(690, 450); g.stroke();
  g.fillStyle = '#c01818'; g.font = FONT(64); g.fillText('☠', 860, 140); }));
const qboard = new THREE.Group(); qboard.position.set(0.2, 2.0, -4.78); qroom.add(qboard);
add(new THREE.BoxGeometry(3.3, 2.1, 0.05), QM.metal, 0, 0, -0.03, qboard); add(new THREE.PlaneGeometry(3.2, 2.0), toon({ map: qboardT }), 0, 0, 0.01, qboard, { cast: false });
// desk, chair, desk lamp, paper (text <-> pictures), pen
const qdesk = new THREE.Group(); qdesk.position.set(0.6, 0, -1.2); qroom.add(qdesk);
add(rbox(1.8, 0.06, 0.9, 0.02), QM.wood, 0, 0.78, 0, qdesk); for (const [a, b] of [[-0.82, -0.38], [0.82, -0.38], [-0.82, 0.38], [0.82, 0.38]]) add(new THREE.BoxGeometry(0.06, 0.78, 0.06), QM.wood, a, 0.39, b, qdesk);
add(rbox(0.5, 0.06, 0.5, 0.03), QM.dark, 0, 0.48, 0.75, qdesk); add(new THREE.BoxGeometry(0.5, 0.55, 0.06), QM.dark, 0, 0.78, 1.0, qdesk); add(new THREE.CylinderGeometry(0.03, 0.03, 0.45, 6), QM.metal, 0, 0.24, 0.75, qdesk);
add(new THREE.CylinderGeometry(0.1, 0.12, 0.03, 12), QM.dark, 0.65, 0.82, -0.25, qdesk); { const arm = add(new THREE.CylinderGeometry(0.015, 0.015, 0.45, 6), QM.dark, 0.6, 1.03, -0.22, qdesk); arm.rotation.z = 0.35; const sh = add(new THREE.ConeGeometry(0.12, 0.16, 14, 1, true), QM.dark, 0.5, 1.24, -0.18, qdesk); sh.rotation.z = 0.5;
  add(new THREE.SphereGeometry(0.04, 8, 6), QM.lampM, 0.48, 1.19, -0.17, qdesk, { cast: false }); glowHalo(qdesk, 0.48, 1.17, -0.16, '#ffd08a', 1.2, 0.5); }
const qlight = new THREE.PointLight('#ffc880', 2.2, 9, 1.4); qlight.position.set(QX + 1.1, 1.3, -1.35); world.add(qlight);
const qpaperC = document.createElement('canvas'); qpaperC.width = 256; qpaperC.height = 340; const qpaperT = new THREE.CanvasTexture(qpaperC); qpaperT.colorSpace = THREE.SRGBColorSpace;
const drawQPaper = (mode, k) => { const key = mode + Math.round(k * 20); if (drawQPaper.k === key) return; drawQPaper.k = key; const g = qpaperC.getContext('2d'), w = 256, h = 340; g.fillStyle = '#f2eee2'; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(90,120,170,.35)'; g.lineWidth = 2; for (let y = 40; y < h; y += 24) { g.beginPath(); g.moveTo(10, y); g.lineTo(w - 10, y); g.stroke(); }
  const r = RNG(4); g.strokeStyle = '#1a1a30'; g.lineWidth = 3; g.lineCap = 'round';
  if (mode === 't') { const nl = Math.floor(11 * k); for (let l = 0; l < nl; l++) { const y = 36 + l * 24; let x = 18; g.beginPath(); g.moveTo(x, y); const end = l === nl - 1 ? 18 + (w - 40) * ((11 * k) % 1 || 1) : w - 24; while (x < end) { x += 4 + r() * 6; g.lineTo(x, y - 8 + r() * 10); if (r() < 0.15) { x += 8; g.moveTo(x, y); } } g.stroke(); } }
  else { g.fillStyle = '#1a1a20'; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(40 + i * 24, 50, 9, 0, 7); g.fill(); } g.fillRect(28, 90, 8, 40); g.beginPath(); g.ellipse(130, 160, 16, 20, 0, 0, 7); g.fill(); g.fillRect(112, 178, 36, 80); g.strokeStyle = '#c01818'; g.lineWidth = 6; g.beginPath(); g.arc(130, 210, 80, 0, 7); g.stroke(); }
  qpaperT.needsUpdate = true; };
drawQPaper('t', 0);
const qpaper = add(new THREE.PlaneGeometry(0.3, 0.4), toon({ map: qpaperT }), -0.15, 0.815, 0.1, qdesk, { cast: false }); qpaper.rotation.x = -Math.PI / 2; qpaper.rotation.z = 0.12;
const qpen = add(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), QM.dark, 0.05, 0.83, 0.15, qdesk); qpen.rotation.z = Math.PI / 2;
// hanging ceiling lamp
add(new THREE.CylinderGeometry(0.01, 0.01, 0.9, 4), QM.dark, 0.5, 3.55, 0.5, qroom); add(new THREE.ConeGeometry(0.4, 0.3, 16, 1, true), QM.metal, 0.5, 3.0, 0.5, qroom); const qbulb = add(new THREE.SphereGeometry(0.08, 8, 6), QM.lampM, 0.5, 2.9, 0.5, qroom, { cast: false });
const qceil = new THREE.PointLight('#fff0d0', 1.6, 12, 1.2); qceil.position.set(QX + 0.5, 2.7, 0.5); world.add(qceil);
// ---- laser rig for the 682 arena: emitter on a gantry, beam, glowing carved name on the back, torn patch ----
const qlas = new THREE.Group(); world.add(qlas);
{ add(new THREE.BoxGeometry(0.4, 0.4, 0.8), QM.metal, 0, 0, 0, qlas); add(new THREE.CylinderGeometry(0.06, 0.08, 0.3, 10), QM.dark, 0, -0.3, 0, qlas); add(new THREE.BoxGeometry(6, 0.15, 0.15), QM.metal, 0, 0.25, 0, qlas);
  qlas.userData.beam = add(new THREE.CylinderGeometry(0.02, 0.02, 1, 8), new THREE.MeshBasicMaterial({ color: '#ff3030' }), 0, -0.5, 0, qlas, { cast: false }); qlas.userData.beam.userData.ndSkip = true;
  qlas.userData.dot = glowHalo(world, 0, -50, 0, '#ff4040', 1.0, 0.9); }
const qnameC = document.createElement('canvas'); qnameC.width = 512; qnameC.height = 128; const qnameT = new THREE.CanvasTexture(qnameC); qnameT.colorSpace = THREE.SRGBColorSpace;
const drawQName = (k, torn) => { const key = Math.round(k * 30) + (torn ? 'x' : ''); if (drawQName.k === key) return; drawQName.k = key; const g = qnameC.getContext('2d'); g.clearRect(0, 0, 512, 128);
  if (torn) { g.fillStyle = '#5a0e12'; g.beginPath(); for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2, rr = 1 + 0.15 * Math.sin(i * 3.1); g.lineTo(256 + Math.cos(a) * 230 * rr, 64 + Math.sin(a) * 52 * rr); } g.fill(); g.fillStyle = '#9a1a1e'; g.beginPath(); g.ellipse(256, 64, 190, 36, 0, 0, 7); g.fill(); }
  else { g.save(); g.beginPath(); g.rect(0, 0, 40 + 440 * k, 128); g.clip(); g.font = FONT(96); g.textAlign = 'left'; g.textBaseline = 'middle'; g.shadowColor = '#ff6a3a'; g.shadowBlur = 18; g.fillStyle = '#ffd0a0'; g.fillText('SCP-2521', 30, 68); g.restore(); }
  qnameT.needsUpdate = true; };
const qname = add(new THREE.PlaneGeometry(2.2, 0.55), new THREE.MeshBasicMaterial({ map: qnameT, transparent: true, depthWrite: false }), 0, -50, 0, world, { cast: false }); qname.userData.ndSkip = true;
// ---- the entity: very tall, glossy black, featureless head, tentacle bundles at hands/feet and from the back ----
const QE = [];
function mkQ(seed) { const r = RNG(seed), E = { root: new THREE.Group(), tent: [] }; world.add(E.root);
  const mat = toon({ color: '#0d0d12' }); mat.transparent = true; E.mat = mat; const gloss = new THREE.MeshBasicMaterial({ color: '#5a6a80', transparent: true, opacity: 0.35 }); E.gloss = gloss;
  const seg = (len, r0, r1, parent) => { const g = new THREE.Group(); parent.add(g); add(limbG(len, r0, r1, 0.1), mat, 0, 0, 0, g); return g; };
  const hips = new THREE.Group(); hips.position.y = 1.5; E.root.add(hips); E.hips = hips; add(new THREE.SphereGeometry(0.16, 12, 8), mat, 0, 0, 0, hips).scale.set(1.2, 0.8, 0.85);
  const spine = new THREE.Group(); hips.add(spine); E.spine = spine; add(loft([[0, 0.15, 0.11], [0.3, 0.13, 0.1], [0.62, 0.2, 0.13], [0.8, 0.19, 0.12], [0.88, 0.08, 0.07]], { seg: 16, sub: 4 }), mat, 0, 0, 0, spine);
  const neck = new THREE.Group(); neck.position.y = 0.88; spine.add(neck); E.neck = neck; add(new THREE.CylinderGeometry(0.045, 0.055, 0.22, 8), mat, 0, 0.1, 0, neck);
  const head = new THREE.Group(); head.position.y = 0.2; neck.add(head); E.head = head; add(new THREE.SphereGeometry(0.13, 18, 14), mat, 0, 0.14, 0, head).scale.set(0.85, 1.35, 0.95);
  add(new THREE.SphereGeometry(0.03, 8, 6), gloss, 0.04, 0.24, 0.1, head, { cast: false });
  const bundle = (parent, n, len, rad) => { const B = new THREE.Group(); parent.add(B); for (let k = 0; k < n; k++) { const t = new THREE.Group(); t.rotation.set((r() - 0.5) * 0.9, (k / n) * Math.PI * 2, (r() - 0.5) * 0.9); B.add(t);
      const a = seg(len * (0.7 + r() * 0.5), rad, rad * 0.5, t); const b = new THREE.Group(); b.position.y = -len * 0.6; a.add(b); add(limbG(len * 0.6, rad * 0.5, rad * 0.12, 0.2), mat, 0, 0, 0, b); E.tent.push({ a, b, ph: r() * 6.3, amp: 0.3 + r() * 0.4 }); } return B; };
  const arm = (s) => { const sh = new THREE.Group(); sh.position.set(s * 0.22, 0.8, 0); spine.add(sh); add(new THREE.SphereGeometry(0.07, 10, 8), mat, 0, 0, 0, sh); const up = seg(0.55, 0.055, 0.045, sh);
    const el = new THREE.Group(); el.position.y = -0.55; up.add(el); seg(0.55, 0.042, 0.03, el); const hd = new THREE.Group(); hd.position.y = -0.55; el.add(hd); bundle(hd, 6, 0.5, 0.025); return { sh, el }; };
  E.L = arm(1); E.R = arm(-1);
  const leg = (s) => { const hp = new THREE.Group(); hp.position.set(s * 0.1, -0.05, 0); hips.add(hp); seg(0.72, 0.075, 0.06, hp); const kn = new THREE.Group(); kn.position.y = -0.72; hp.add(kn); seg(0.62, 0.055, 0.04, kn);
    const ft = new THREE.Group(); ft.position.y = -0.64; kn.add(ft); bundle(ft, 5, 0.3, 0.03); return { hp, kn }; };
  E.LL = leg(1); E.LR = leg(-1);
  const back = new THREE.Group(); back.position.set(0, 0.62, -0.1); spine.add(back); for (let k = 0; k < 6; k++) { const t = new THREE.Group(); t.rotation.set(-2.2 - r() * 0.6, (k - 2.5) * 0.45, 0); back.add(t); const a = seg(0.7 + r() * 0.4, 0.04, 0.02, t); const b = new THREE.Group(); b.position.y = -0.7; a.add(b); add(limbG(0.5, 0.02, 0.004, 0.2), mat, 0, 0, 0, b); E.tent.push({ a, b, ph: r() * 6.3, amp: 0.4 }); }
  // slime drips
  E.drips = []; for (let k = 0; k < 6; k++) { const d = add(new THREE.SphereGeometry(0.018, 6, 4), gloss, 0, -50, 0, world, { cast: false }); E.drips.push({ d, ph: r(), side: k % 2 ? 1 : -1 }); }
  // wrap rings (around a paper or a person)
  E.wrap = new THREE.Group(); world.add(E.wrap); for (let k = 0; k < 5; k++) { const t = add(new THREE.TorusGeometry(0.3, 0.035, 8, 28), mat, 0, 0, 0, E.wrap); t.rotation.x = Math.PI / 2 + (k % 2 ? 0.2 : -0.2); t.userData.k = k; }
  QE.push(E); return E; }
for (let k = 0; k < 3; k++) mkQ(2521 + k);
// P = { x, y, z, ry, walk, reach 0..1, grab 0..1, look, tilt, s, op (opacity 0..1), wrap: [x, y, z, h, k] }
function qPose(E, P, f) { if (!P) { E.root.visible = false; E.wrap.visible = false; E.drips.forEach((d) => (d.d.position.y = -50)); return; }
  const op = P.op ?? 1; E.root.visible = op > 0.02; E.mat.opacity = op; E.gloss.opacity = 0.35 * op; E.mat.depthWrite = op > 0.95;
  E.root.position.set(P.x, P.y || 0, P.z); E.root.rotation.set(0, P.ry || 0, 0); E.root.scale.setScalar(P.s || 1);
  const w = P.walk ?? null, sw = w === null ? 0 : Math.sin(w), re = P.reach || 0, gr = P.grab || 0;
  E.hips.position.y = 1.5 - (w === null ? 0 : Math.abs(Math.cos(w)) * 0.05); E.spine.rotation.set(0.12 + 0.25 * re + 0.03 * Math.sin(f * 0.04), 0, sw * 0.05);
  E.neck.rotation.set(-0.15 + (P.tilt || 0) * 0.2, P.look || 0, P.tilt || 0);
  const ar = (a, s) => { a.sh.rotation.set(-sw * s * 0.3 * (1 - re) - re * 1.35, 0, s * (0.12 + 0.2 * re)); a.el.rotation.set(-0.2 - re * 0.25, 0, 0); }; ar(E.L, 1); ar(E.R, -1);
  E.LL.hp.rotation.x = sw * 0.4; E.LL.kn.rotation.x = Math.max(0, -Math.sin(w ?? 0)) * 0.5 * (w === null ? 0 : 1); E.LR.hp.rotation.x = -sw * 0.4; E.LR.kn.rotation.x = Math.max(0, Math.sin(w ?? 0)) * 0.5 * (w === null ? 0 : 1);
  for (const t of E.tent) { const s = Math.sin(f * 0.09 + t.ph); t.a.rotation.x = s * t.amp * (1 - gr) - gr * 0.9; t.b.rotation.x = Math.sin(f * 0.13 + t.ph * 2) * t.amp * 1.2 * (1 - gr) - gr * 1.4; }
  E.drips.forEach((d, i) => { const ph = (f * 0.02 + d.ph) % 1; if (op < 0.5) { d.d.position.y = -50; return; } d.d.position.set(P.x + d.side * (0.28 + 0.05 * (i % 3)), (P.y || 0) + 1.05 * (P.s || 1) * (1 - ph), P.z + 0.05 * (i % 2)); });
  const W = P.wrap; E.wrap.visible = !!W; if (W) { E.wrap.position.set(W[0], W[1], W[2]); E.wrap.children.forEach((t) => { const k = t.userData.k, on = Math.max(0, Math.min(1, W[4] * 5 - k)); t.visible = on > 0.02; t.position.y = (k / 4) * W[3]; t.scale.set(W[5] || 1, W[5] || 1, 1); t.rotation.z = f * 0.1 + k; t.scale.multiplyScalar(0.6 + 0.4 * on); }); } }
function qState(S, f) { const Q = S.q2521; qroom.visible = !!(Q && Q.room); qlight.intensity = Q && Q.room ? (Q.lamp ?? 2.2) : 0; qceil.intensity = Q && Q.room ? (Q.ceil ?? 1.6) : 0;
  QE.forEach((E, i) => qPose(E, Q && Q.e ? Q.e[i] : null, f)); qboard.visible = !(Q && Q.noBoard);
  if (Q && Q.room) { drawQPaper(Q.paper || 't', Q.write ?? 1); qpaper.visible = !Q.paperGone; qpen.position.x = 0.05 + 0.04 * Math.sin(f * 0.8) * (Q.writing ? 1 : 0); }
  const L = Q && Q.laser; qlas.visible = !!L; if (L) { const [x, y, z, k] = L; qlas.position.set(x, y + 3.2, z); const b = qlas.userData.beam; b.visible = k > 0 && k < 1; b.scale.y = 3.2 - 0.3; b.position.y = -(3.2) / 2 - 0.15; }
  const N = Q && Q.name; if (N) { qname.position.set(N[0], N[1], N[2]); qname.rotation.set(-Math.PI / 2 + (N[5] || 0), 0, N[6] || 0); drawQName(N[3], N[4]); } else qname.position.y = -50;
  const dot = qlas.userData.dot; if (dot) { if (L && L[3] > 0 && L[3] < 1) { dot.userData.anchor.set(L[0], L[1] + 0.05, L[2]); dot.position.copy(dot.userData.anchor); dot.visible = true; } else { dot.userData.anchor.y = -50; dot.position.y = -50; } } }

// ================= EP16 SCP-1048 "builder bear": teddy bears (plush / made of ears / rusted scrap) — original designs; bed corner + fallen-squad props + scream rings added to the x = 5000 room =================
const BM = { fur: toon({ map: skinT('#9a6a42', { seed: 81, n: 260, sz: 8, da: 0.1 }) }), furL: toon({ color: '#d8b48a' }), bow: toon({ color: '#b0262a' }), black: new THREE.MeshBasicMaterial({ color: '#0c0a0a' }),
  shine: new THREE.MeshBasicMaterial({ color: '#ffffff' }), skin: toon({ map: skinT('#e0a890', { seed: 82, n: 200, sz: 10, da: 0.1, veins: 'rgba(150,60,60,.35)', vn: 10 }) }), skinD: toon({ color: '#a8604e' }),
  rust: toon({ map: skinT('#8a4a28', { seed: 83, n: 400, sz: 14, da: 0.2, dark: '40,20,10', light: '210,120,60', la: 0.15 }) }), steel: toon({ color: '#5a5a5c' }), redEye: new THREE.MeshBasicMaterial({ color: '#ff3020' }) };
const earGeo = (() => { const s = new THREE.Shape(); s.moveTo(0, -0.5); s.bezierCurveTo(0.55, -0.45, 0.6, 0.55, 0.1, 0.6); s.bezierCurveTo(-0.35, 0.62, -0.45, 0.2, -0.25, 0.05); s.bezierCurveTo(-0.1, -0.05, -0.2, -0.4, 0, -0.5);
  const h = new THREE.Path(); h.moveTo(0.05, -0.2); h.bezierCurveTo(0.3, -0.15, 0.32, 0.35, 0.08, 0.38); h.bezierCurveTo(-0.12, 0.38, -0.12, 0.15, 0.05, -0.2); s.holes.push(h);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 10 }); g.center(); return g; })();
const BEARS = [];
function mkBear(kind, seed) { const r = RNG(seed), B = { root: new THREE.Group(), kind }; world.add(B.root);
  const body = kind === 2 ? BM.rust : kind === 1 ? BM.skin : BM.fur, belly = kind === 2 ? BM.steel : kind === 1 ? BM.skinD : BM.furL;
  const hips = new THREE.Group(); hips.position.y = 0.075; B.root.add(hips); B.hips = hips;
  const torso = new THREE.Group(); hips.add(torso); B.torso = torso;
  if (kind === 2) { add(rbox(0.13, 0.13, 0.1, 0.015), body, 0, 0.07, 0, torso); add(rbox(0.07, 0.07, 0.02, 0.01), belly, 0.01, 0.06, 0.052, torso).rotation.z = 0.2; for (let k = 0; k < 6; k++) add(new THREE.SphereGeometry(0.006, 6, 4), BM.steel, (r() - 0.5) * 0.11, 0.02 + r() * 0.1, 0.051, torso); }
  else { add(new THREE.SphereGeometry(0.075, 18, 14), body, 0, 0.07, 0, torso).scale.set(1, 1.12, 0.9); add(new THREE.SphereGeometry(0.048, 14, 10), belly, 0, 0.06, 0.04, torso).scale.set(1, 1.15, 0.6); }
  const head = new THREE.Group(); head.position.y = 0.155; torso.add(head); B.head = head;
  if (kind === 2) { add(rbox(0.13, 0.11, 0.11, 0.02), body, 0, 0.05, 0, head); add(rbox(0.06, 0.04, 0.03, 0.008), BM.steel, 0, 0.03, 0.06, head); for (const s of [-1, 1]) { add(new THREE.CylinderGeometry(0.025, 0.025, 0.02, 8), body, s * 0.055, 0.11, 0, head).rotation.x = Math.PI / 2; } }
  else { add(new THREE.SphereGeometry(0.065, 18, 14), body, 0, 0.05, 0, head); add(new THREE.SphereGeometry(0.032, 12, 10), belly, 0, 0.032, 0.05, head).scale.set(1.15, 0.85, 0.8); add(new THREE.SphereGeometry(0.011, 8, 6), BM.black, 0, 0.045, 0.076, head);
    for (const s of [-1, 1]) { add(new THREE.SphereGeometry(0.024, 10, 8), body, s * 0.05, 0.105, -0.005, head).scale.set(1, 1, 0.6); add(new THREE.SphereGeometry(0.014, 8, 6), belly, s * 0.05, 0.105, 0.006, head).scale.set(1, 1, 0.4); } }
  B.eyes = []; for (const s of [-1, 1]) { const e = add(new THREE.SphereGeometry(0.011, 10, 8), kind === 2 ? BM.redEye : BM.black, s * 0.026, 0.07, 0.056, head, { cast: false }); B.eyes.push(e); if (kind !== 2) add(new THREE.SphereGeometry(0.003, 6, 4), BM.shine, s * 0.026 + 0.004, 0.075, 0.066, head, { cast: false }); }
  if (kind === 2) B.glow = [glowHalo(head, -0.026, 0.07, 0.07, '#ff3020', 0.06, 0.8), glowHalo(head, 0.026, 0.07, 0.07, '#ff3020', 0.06, 0.8)];
  // mouth (opens in screams / scares)
  const mc = document.createElement('canvas'); mc.width = 64; mc.height = 64; const mg = mc.getContext('2d'); const mt = new THREE.CanvasTexture(mc); mt.colorSpace = THREE.SRGBColorSpace;
  B.mouth = (o) => { o = Math.round(o * 20) / 20; if (B._o === o) return; B._o = o; mg.clearRect(0, 0, 64, 64); mg.strokeStyle = '#1a0a0a'; mg.lineWidth = 3;
    if (o < 0.05) { if (kind === 0) { mg.beginPath(); mg.moveTo(32, 18); mg.lineTo(32, 30); mg.moveTo(22, 34); mg.quadraticCurveTo(27, 40, 32, 30); mg.quadraticCurveTo(37, 40, 42, 34); mg.stroke(); } }
    else { mg.fillStyle = '#1a0608'; mg.beginPath(); mg.ellipse(32, 34, 6 + o * 20, 4 + o * 26, 0, 0, 7); mg.fill(); if (kind !== 0) { mg.fillStyle = '#e8dcc0'; for (let k = 0; k < 6; k++) { const x = 32 + (k - 2.5) * (2 + o * 6); mg.beginPath(); mg.moveTo(x - 2, 34 - (4 + o * 26)); mg.lineTo(x + 2, 34 - (4 + o * 26)); mg.lineTo(x, 34 - (4 + o * 26) + 4 + o * 6); mg.fill(); } } }
    mt.needsUpdate = true; };
  B.face = add(new THREE.PlaneGeometry(0.06, 0.06), new THREE.MeshBasicMaterial({ map: mt, transparent: true, alphaTest: 0.2 }), 0, 0.02, kind === 2 ? 0.078 : 0.084, head, { cast: false }); B.face.userData.ndSkip = true; B.mouth(0);
  if (kind === 0) { const bt = new THREE.Group(); bt.position.set(0, 0.135, 0.05); torso.add(bt); for (const s of [-1, 1]) add(new THREE.ConeGeometry(0.02, 0.035, 8), BM.bow, s * 0.018, 0, 0, bt).rotation.z = s * Math.PI / 2; add(new THREE.SphereGeometry(0.009, 8, 6), BM.bow, 0, 0, 0.004, bt); }
  if (kind === 1) { const pts = []; for (let k = 0; k < 46; k++) { const onHead = k < 16; const u = r() * Math.PI * 2, v = Math.acos(2 * r() - 1); const R = onHead ? 0.066 : 0.078;
      const p = new THREE.Vector3(Math.sin(v) * Math.cos(u), Math.cos(v) * (onHead ? 1 : 1.1), Math.sin(v) * Math.sin(u) * 0.9).multiplyScalar(R); const parent = onHead ? head : torso; const yo = onHead ? 0.05 : 0.07;
      const e = add(earGeo, r() < 0.5 ? BM.skin : BM.skinD, p.x, p.y + yo, p.z, parent); e.scale.setScalar(0.03 + r() * 0.015); e.lookAt(parent.localToWorld(new THREE.Vector3(p.x * 3, p.y * 3 + yo, p.z * 3))); e.rotateZ(r() * 6.3); } }
  const limb = (parent, x, y, len, rad) => { const g = new THREE.Group(); g.position.set(x, y, 0); parent.add(g); if (kind === 2) add(rbox(rad * 2, len, rad * 2, rad * 0.4), BM.rust, 0, -len / 2, 0, g); else add(limbG(len, rad, rad * 0.9, 0.5), kind === 1 ? BM.skin : BM.fur, 0, 0, 0, g);
    add(new THREE.SphereGeometry(rad * 1.05, 10, 8), kind === 2 ? BM.steel : kind === 1 ? BM.skinD : BM.furL, 0, -len, 0, g).scale.set(1, 0.8, 1); return g; };
  B.aL = limb(torso, 0.075, 0.115, 0.07, 0.02); B.aR = limb(torso, -0.075, 0.115, 0.07, 0.02); B.lL = limb(hips, 0.04, 0.0, 0.06, 0.024); B.lR = limb(hips, -0.04, 0.0, 0.06, 0.024);
  [B.lL, B.lR].forEach((l) => (l.position.y = 0.0)); hips.position.y = 0.085;
  BEARS.push(B); return B; }
mkBear(0, 1048); mkBear(1, 1049); mkBear(2, 1050); mkBear(1, 1051); mkBear(0, 1052);
// P = { x, y, z, ry, s, walk, wave 0..1, hug 0..1, look, tilt, mouth 0..1, glow }
function bearPose(B, P, f) { if (!P) { B.root.visible = false; return; } B.root.visible = true; B.root.position.set(P.x, P.y || 0, P.z); B.root.rotation.set(P.rx || 0, P.ry || 0, 0); B.root.scale.setScalar(P.s || 1);
  const w = P.walk ?? null, sw = w === null ? 0 : Math.sin(w), wv = P.wave || 0, hg = P.hug || 0;
  B.hips.position.y = 0.085 + (w === null ? 0 : Math.abs(Math.cos(w)) * 0.012); B.torso.rotation.set(0.05 * (1 - hg) - 0.1 * hg, 0, sw * 0.12);
  B.head.rotation.set((P.nod || 0), (P.look || 0), (P.tilt || 0) + sw * 0.08);
  B.lL.rotation.x = sw * 0.6; B.lR.rotation.x = -sw * 0.6;
  B.aL.rotation.set(-sw * 0.5 * (1 - hg) - hg * 1.4, 0, 0.3 + hg * 0.2); B.aR.rotation.set(sw * 0.5 * (1 - hg) * (1 - wv) - hg * 1.4, 0, -0.3 - wv * (2.4 + 0.35 * Math.sin(f * 0.5)) - hg * 0.2);
  B.mouth(P.mouth || 0); B.face.scale.setScalar(1 + 0.4 * (P.mouth || 0)); }
// ---- extra props in the x = 5000 room: bed corner, fallen squad gear, scream rings ----
const broom = new THREE.Group(); broom.position.set(QX, 0, 0); world.add(broom);
const BED = new THREE.Group(); BED.position.set(3.6, 0, 1.6); BED.rotation.y = -Math.PI / 2; broom.add(BED);
{ add(rbox(1.0, 0.35, 2.0, 0.04), QM.metal, 0, 0.2, 0, BED); add(rbox(0.95, 0.15, 1.95, 0.06), toon({ color: '#e8e4da' }), 0, 0.44, 0, BED); add(rbox(0.97, 0.08, 1.2, 0.04), toon({ color: '#4a5a7a' }), 0, 0.53, 0.35, BED);
  add(rbox(0.5, 0.1, 0.3, 0.05), toon({ color: '#f4f2ea' }), 0, 0.54, -0.75, BED); add(new THREE.BoxGeometry(1.0, 0.7, 0.06), QM.metal, 0, 0.6, -1.0, BED); }
const GEAR = new THREE.Group(); broom.add(GEAR);
{ const r = RNG(77); const olive = toon({ color: '#3e4a34' }); for (let k = 0; k < 4; k++) { const g = new THREE.Group(); g.position.set(-2.8 + k * 1.3 + (r() - 0.5) * 0.4, 0, 0.6 + (r() - 0.5) * 1.2); g.rotation.y = r() * 6.3; GEAR.add(g);
    const h = add(new THREE.SphereGeometry(0.15, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), olive, 0.35, 0.02, 0, g); h.rotation.z = 1.6;
    add(new THREE.BoxGeometry(0.75, 0.06, 0.07), QM.dark, -0.2, 0.04, 0.25, g).rotation.y = 0.4; add(new THREE.BoxGeometry(0.08, 0.12, 0.05), QM.dark, -0.05, 0.04, 0.32, g);
    for (let e = 0; e < 3; e++) { const ear = add(earGeo, BM.skin, (r() - 0.5) * 0.5, 0.02, (r() - 0.5) * 0.4, g); ear.scale.setScalar(0.035); ear.rotation.x = -Math.PI / 2; } } }
const BRINGS = []; for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.02, 6, 40), new THREE.MeshBasicMaterial({ color: '#ff8a8a', transparent: true, opacity: 0.6, depthWrite: false })); m.userData.ndSkip = true; world.add(m); BRINGS.push(m); }
function bearState(S, f) { const Bs = S.b1048; broom.visible = !!(Bs && Bs.room); BED.visible = !!(Bs && Bs.bed); GEAR.visible = !!(Bs && Bs.gear);
  BEARS.forEach((B, i) => bearPose(B, Bs && Bs.bears ? Bs.bears[i] : null, f));
  const R = Bs && Bs.rings; BRINGS.forEach((m, i) => { if (!R) { m.visible = false; return; } const ph = (f * 0.04 + i / BRINGS.length) % 1; m.visible = true; m.position.set(R[0], R[1], R[2]); m.scale.setScalar(0.1 + ph * (R[3] || 1.5)); m.material.opacity = 0.7 * (1 - ph); m.lookAt(R[4] ?? R[0], R[5] ?? R[1], R[6] ?? R[2] + 5); });
  BEARS.forEach((B) => { if (B.glow) B.glow.forEach((g) => g && (g.visible = B.root.visible)); }); }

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
  siteState(S, f); storeState(S, f); v610State(S, f); qState(S, f); bearState(S, f);
  const L = S.levi || {}; ocean.visible = !!S.sea; sea.visible = !!S.sea; LV.position.y = (L.y || 0) + 1.2 * Math.sin(f * 0.02); LV.rotation.z = L.roll || 0;
  ISL.forEach((I) => { I.foam.position.y = 0.15 - LV.position.y * 0; I.foam.visible = !!S.sea && (L.y || 0) > -8; I.foam.scale.set(I.w * (0.47 + 0.02 * Math.sin(f * 0.1 + I.z)), I.d * (0.47 + 0.02 * Math.sin(f * 0.1 + I.z)), 1); });
  LEGS.forEach((Lg) => { const a = Math.sin(f * 0.02 + Lg.i * 0.5) * 0.08 * (L.legs ?? 1); Lg.hip.rotation.x = a; });
  const HD = S.head; LH.visible = !!HD; lhL.intensity = 0; if (HD) { LH.position.set(HD[0], HD[1], HD[2]); LH.rotation.set(HD[5] || 0, HD[3] || 0, 0); LH.scale.setScalar(HD[4] || 1); lhL.position.set(HD[0], HD[1] + 30 * (HD[4] || 1), HD[2] + 120 * (HD[4] || 1)); lhL.intensity = 3; lhL.distance = 400 * (HD[4] || 1); const o = HD[6] || 0; LH.userData['m1'].rotation.y = -0.15 - o * 0.5; LH.userData['m-1'].rotation.y = 0.15 + o * 0.5; }
  const SH = S.ship; ship.visible = !!SH; if (SH) { ship.position.set(SH[0], SH[1], SH[2]); ship.rotation.set(SH[4] || 0, SH[3] || 0, SH[5] || 0); }
  ship.userData.smoke.forEach((m, k) => { if (!SH || !SH[6]) { m.position.y = -200; return; } const ph = (f * 0.01 + k / 8) % 1; m.position.set(ship.position.x + (k - 4) * 3, ship.position.y + 6 + ph * 40, ship.position.z + ph * 10); m.scale.setScalar(1 + ph * 3); m.material.opacity = 0.5 * (1 - ph); });
  const BD = S.birds; birds.forEach((b) => { if (!BD) { b.visible = false; return; } b.visible = true; const k = b.userData.k, t = Math.max(0, f - BD[3]) * 0.4; b.position.set(BD[0] + Math.sin(k * 2.3) * (6 + t), BD[1] + t * (0.4 + (k % 5) * 0.12), BD[2] + Math.cos(k * 1.7) * (6 + t * 0.6)); b.children.forEach((w_, i) => { w_.rotation.z = (i ? -1 : 1) * 0.6 * Math.sin(f * 0.9 + k); }); b.lookAt(BD[0], BD[1] + 30, BD[2] - 40); });
  if (S.wall) drawWall(S.wall, f);
  blobPose(S.blob || { x: 400 }, f);
  shyPose(S.shy || { x: 400, z: 400 });
  const st = S.statue || [-400, 0, 0, 0]; statue.position.set(st[0], st[1], st[2]); statue.rotation.y = st[3];
  const C = S.croc || {}; croc.g.position.set(C.x ?? 400, C.y ?? 0, C.z ?? 0); croc.g.rotation.set(C.rx || 0, C.ry || 0, C.rz || 0);
  const sc = C.s ?? 1; croc.g.scale.set(sc * (C.sx ?? 1), sc * (C.sy ?? 1), sc);
  animRig(croc, f, { walk: C.walk || 0, speed: C.speed ?? 0.8, roar: C.roar || 0, bite: C.bite || 0, look: C.look || 0, nod: C.nod || 0, swim: C.swim || 0, tailAmp: C.tail ?? 1 });
  const sp = S.spikes || 0; spikes.visible = sp > 0.01; spikes.children.forEach((s, i) => s.scale.setScalar(Math.max(0.001, Math.min(1, sp * 1.6 - i * 0.04))));
  const k = S.lamp ?? 1;
  for (const l of lamps) l.material.color.setRGB(0.12 + 0.86 * k, 0.12 + 0.88 * k, 0.14 + 0.9 * k);
  for (const h of lampHalo) h.visible = k > 0.4;
  hall.userData.red.material.color.setRGB(0.5 + 0.5 * (0.5 + 0.5 * Math.sin(f * 0.35)), 0.15, 0.1);
  const lv = S.acid ?? 1.2; acidVol.scale.y = Math.max(0.01, lv); acidVol.position.y = lv / 2; acidTop.position.y = lv;
  for (const b of bubbles) { const u = b.userData, y = ((f / 30) * u.s * 0.7 + u.ph) % Math.max(0.2, lv); b.position.set(u.x + 0.1 * Math.sin(f * 0.1 + u.ph), y, u.z); b.visible = lv > 0.3; }
  const sn = S.snout; suckB.forEach((b, i) => { if (!sn) { b.position.y = -50; return; } const ph = ((f * 0.025 + i / suckB.length) % 1), r = 0.9 * (1 - ph), a = i * 2.4;
    b.position.set(sn[0] + r * Math.cos(a) * 0.7 + (sn[3] || 0) * r, sn[1] - r * 0.5, sn[2] + r * Math.sin(a) * 0.7); b.scale.setScalar(0.6 + ph); });
  const bt = S.burst || 0;
  for (const b of bricks) { const v = b.userData.v, r = b.userData.r, h = b.userData.home;
    b.position.set(h.x + v.x * bt * 0.6, Math.max(0.15, h.y + v.y * bt - 4.9 * bt * bt * 0.5), h.z + v.z * bt * 0.9); b.rotation.set(r.x * bt * 2, r.y * bt * 2, r.z * bt); }
  const fl = S.flash || 0; flashes.forEach((m, i) => { const on = fl && ((f + i * 2) % 4 < 2); m.visible = !!on; m.scale.setScalar(0.8 + ((f * 7 + i * 3) % 5) * 0.12); });
  tracers.forEach((m, i) => { if (!fl) { m.position.y = -50; return; } const g = i % 3, u = ((f * 0.22 + i * 0.37) % 1); m.position.set(-60 + (g - 1) * 3 + 0.3 - (g - 1) * 2.4 * u, 1.45 + 0.2 * u, 6.1 - 8 * u); });
  const bo = S.boom ?? -1; boom.visible = boomCore.visible = bo >= 0 && bo < 1; if (boom.visible) { const s = 0.5 + 4.5 * Math.sqrt(bo); boom.scale.setScalar(s); boomCore.scale.setScalar(s * 0.6); boom.material.opacity = 0.9 * (1 - bo); boomCore.material.opacity = 1 - bo; }
  smoke.forEach((m) => { if (bo < 0) { m.position.y = -50; return; } const d = m.userData.d, u = Math.min(1.6, bo); m.position.set(-60 + d.x * 3 * u, 1 + d.y * 3 * u, -2 + d.z * 3 * u); m.scale.setScalar(0.25 + 0.5 * u); });
  const fi = S.fire || 0; flames.forEach((m) => { const u = m.userData; if (!fi) { m.position.y = -50; return; } const fl2 = 0.75 + 0.35 * Math.sin(f * 0.9 + u.ph * 3);
    m.position.set(-60 + u.x, (0.6 + 0.3 * fl2) * fi * u.s, -2 + u.z); m.scale.set(fi * u.s, fi * u.s * fl2, fi * u.s); });
  const qm = S.qm || 0; qms.forEach((m, i) => { if (!qm) { m.position.y = -50; return; } m.position.set(-60 + (i - 1) * 2.6, 4.2 + 0.4 * i + 0.15 * Math.sin(f * 0.12 + i), -2.5); m.scale.setScalar(Math.min(1, qm * 3 - i * 0.6) > 0 ? Math.min(1, qm * 3 - i * 0.6) : 0.001); });
  const rg = S.regen; if (rg) { regenGlow.position.set(rg[0], rg[1], rg[2]); regenGlow.scale.setScalar(rg[3]); regenGlow.material.opacity = rg[4]; } else regenGlow.position.y = -50;
  if (S.mon !== undefined && lab.userData.mon !== S.mon) { lab.userData.mon = S.mon; drawMon(S.mon); }

  const bl = S.bedLamp ?? 1; bed.userData.bulb.material.color.setRGB(0.2 + 0.8 * bl, 0.16 + 0.68 * bl, 0.1 + 0.46 * bl); if (bed.userData.halo) bed.userData.halo.visible = bl > 0.4;
  const B = S.blob || {}, bx = B.x ?? 400, by = (B.y || 0) + (B.hop || 0) * 0.6, bz = B.z || 0;
  // candies: in the bowl, flying into the blob (S.eat 0..1), then floating inside it
  const eat = S.eat ?? -1, bw = play.userData.bowl;
  candies.forEach((m, i) => { const u = m.userData; if (eat < 0) { m.position.y = -50; return; }
    const t = Math.max(0, Math.min(1, eat * 1.6 - u.d * 0.6)); const sx = bw.x + Math.cos(u.a) * u.r, sy = bw.y + u.y, sz = bw.z + Math.sin(u.a) * u.r;
    const ex = bx + Math.cos(u.a + f * 0.02) * 0.25, ey = by + 0.3 + u.y * 2, ez = bz + Math.sin(u.a + f * 0.02) * 0.25;
    m.position.set(sx + (ex - sx) * t, sy + (ey - sy) * t + Math.sin(Math.PI * t) * 0.6, sz + (ez - sz) * t); });
  const hc = S.hearts; hearts.forEach((m, i) => { if (!hc) { m.position.y = -50; return; } const ph = ((f * 0.02 + i / hearts.length) % 1); m.position.set(hc[0] + Math.sin(i * 2.3 + f * 0.05) * 0.5, hc[1] + ph * 1.4, hc[2] + Math.cos(i * 1.7) * 0.3); m.scale.setScalar(Math.sin(Math.PI * ph) * (hc[3] || 1)); });
  const zc = S.zzz; zzz.forEach((m, i) => { if (!zc) { m.position.y = -50; return; } const ph = ((f * 0.015 + i / zzz.length) % 1); m.position.set(zc[0] + ph * 1.2, zc[1] + ph * 1.8, zc[2]); m.scale.setScalar(0.5 + ph); });
  const hz = S.ha; has.forEach((m, i) => { if (!hz) { m.position.y = -50; return; } const ph = ((f * 0.03 + i / has.length) % 1); m.position.set(hz[0] + (i - 2) * 0.9, hz[1] + ph * 1.6, hz[2] + 0.2 * Math.sin(i)); m.scale.setScalar(Math.sin(Math.PI * ph) * 1.1); m.rotation.z = 0.2 * Math.sin(i * 3 + f * 0.1); });
  const sk = S.spark; sparkles.forEach((m, i) => { if (!sk) { m.position.y = -50; return; } const a = i * 2.4 + f * 0.05, r = 0.5 + (i % 4) * 0.25; m.position.set(sk[0] + Math.cos(a) * r, sk[1] + ((f * 0.02 + i * 0.13) % 1) * 1.6, sk[2] + Math.sin(a) * r); m.rotation.set(f * 0.1, f * 0.13, 0); m.scale.setScalar(0.6 + 0.5 * Math.sin(f * 0.3 + i)); });
  const wv = S.wave ?? -1; waveRing.visible = waveDome.visible = wv >= 0 && wv < 1;
  if (waveRing.visible) { const r = 0.5 + 14 * wv; waveRing.scale.set(r, r, 1 + 2 * wv); waveRing.position.set(S.waveAt[0], 1, S.waveAt[2]); waveRing.material.opacity = 0.85 * (1 - wv); waveDome.position.set(S.waveAt[0], 0, S.waveAt[2]); waveDome.scale.setScalar(r * 0.8); waveDome.material.opacity = 0.35 * (1 - wv); }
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

const helmetState = (h) => { return; return; return; return; return; return; return; return; return; return; return; return; return; return; return; return;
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
