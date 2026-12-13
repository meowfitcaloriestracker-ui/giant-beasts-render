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
  siteState(S, f);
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

const helmetState = (h) => { return; return; return; return; return; return; return; return; return; return; return; return; return;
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
