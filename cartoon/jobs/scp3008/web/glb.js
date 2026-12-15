// glb.js — use real 3D models (Meshy / Sketchfab / any .glb) inside the toon world, with ink outlines and their own animations.
//   import { loadGLB, placeGLB, poseGLB } from './glb.js';
//   const REX = await loadGLB('models/trex.glb');                       // top-level await in main.js world section (before window.ready)
//   const rex = placeGLB(REX, world, { x: 0, z: 0, ry: 0.5, height: 4.5, toon, tint: '#ffffff' });   // height in metres (or length:)
//   in worldState: poseGLB(rex, f, 'Walk', { speed: 1, t0: 0, blend: ['Roar', 0.3] })   // clip names: print rex.clips
// Materials become toon materials (keeps the model's colour map), shadows on, and skinned / morphing meshes get an
// ink-pass material that follows the animation (so outlines move with the body).
import * as THREE from './lib/three.module.js';
import { GLTFLoader } from './lib/GLTFLoader.js';
import * as SkeletonUtils from './lib/SkeletonUtils.js';
const loader = new GLTFLoader();
export const loadGLB = (url) => new Promise((res, rej) => loader.load(url, (g) => res({ scene: g.scene, clips: g.animations }), undefined, rej));
const ndAnim = new THREE.ShaderMaterial({
  vertexShader: `#include <common>
#include <morphtarget_pars_vertex>
#include <skinning_pars_vertex>
varying vec3 vN; varying float vD;
void main(){
#include <beginnormal_vertex>
#include <morphnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <morphtarget_vertex>
#include <skinning_vertex>
  vN = normalize(normalMatrix * objectNormal); vec4 mv = modelViewMatrix * vec4(transformed, 1.); vD = -mv.z; gl_Position = projectionMatrix * mv; }`,
  fragmentShader: `varying vec3 vN; varying float vD; void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; gl_FragColor = vec4(n*.5+.5, vD); }`,
  side: THREE.DoubleSide,
});
// cartoon paint: base colour, light belly, darker back stripes and spots, all from the rest-pose shape (follows skinning)
const C3 = (c) => new THREE.Color(c);
export const PAINTS = {
  rex: { base: '#7a8f3c', belly: '#efe2b8', back: '#55682a', spot: '#55682a', stripes: 6, spots: 0 },
  brown: { base: '#a8744a', belly: '#f2dfba', back: '#7a5032', spot: '#7a5032', stripes: 7, spots: 0 },
  blue: { base: '#3a6fd0', belly: '#f4e8c8', back: '#2a54a8', spot: '#ffd23a', stripes: 0, spots: 0.25 },
  sauro: { base: '#9a9878', belly: '#ece2c8', back: '#76745a', spot: '#76745a', stripes: 10, spots: 0 },
  red: { base: '#c95a3a', belly: '#f6e0be', back: '#9a3c26', spot: '#9a3c26', stripes: 5, spots: 0 },
};
function paintMat(mat, geo, p) {
  p = typeof p === 'string' ? PAINTS[p] : { ...PAINTS.rex, ...p };
  geo.computeBoundingBox(); const bb = geo.boundingBox;
  const U = { pBase: { value: C3(p.base) }, pBelly: { value: C3(p.belly) }, pBack: { value: C3(p.back) }, pSpot: { value: C3(p.spot) },
    bbMin: { value: bb.min.clone() }, bbSize: { value: bb.getSize(new THREE.Vector3()) }, nStripes: { value: p.stripes }, nSpots: { value: p.spots } };
  mat.color.set('#ffffff');
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = 'varying vec3 vRest; varying vec3 vRestN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRest = position; vRestN = normal;');
    sh.fragmentShader = `uniform vec3 pBase, pBelly, pBack, pSpot, bbMin, bbSize; uniform float nStripes, nSpots; varying vec3 vRest; varying vec3 vRestN;
      float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      ` + sh.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );', `
      vec3 q = (vRest - bbMin) / bbSize; vec3 nn = normalize(vRestN);
      vec3 col = pBase;
      // back stripes: clean bands across the top only
      if (nStripes > 0.5) { float st = smoothstep(0.62, 0.70, sin(q.z * nStripes * 6.2832)) * smoothstep(0.35, 0.6, nn.y) * smoothstep(0.45, 0.6, q.y); col = mix(col, pBack, st); }
      if (nSpots > 0.0) { vec2 cell = vec2(q.z * 24.0, q.y * 14.0); vec2 id = floor(cell); vec2 fc = fract(cell) - 0.5;
        float sp = step(h21(id), nSpots) * smoothstep(0.24, 0.2, length(fc)) * smoothstep(0.2, 0.5, nn.y); col = mix(col, pSpot, sp); }
      // belly: one soft, clean underside band
      float belly = smoothstep(-0.05, -0.45, nn.y) * smoothstep(0.75, 0.35, q.y);
      col = mix(col, pBelly, belly);
      vec4 diffuseColor = vec4( diffuse * col, opacity );`);
  };
  mat.customProgramCacheKey = () => 'paint' + JSON.stringify(p);
}
export function placeGLB(M, parent, o = {}) {
  const root = SkeletonUtils.clone(M.scene), g = new THREE.Group(); g.add(root); parent.add(g);
  const grad = o.toon ? o.toon({}).gradientMap : null;
  root.traverse((m) => {
    if (!m.isMesh) return; if (!m.geometry.attributes.normal) m.geometry.computeVertexNormals(); m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false;
    const src = Array.isArray(m.material) ? m.material[0] : m.material;
    const mat = new THREE.MeshToonMaterial({ gradientMap: grad, map: src.map || null, color: src.map ? new THREE.Color(o.tint || '#ffffff') : (src.color || new THREE.Color('#999')).clone(), side: src.side, transparent: src.transparent, alphaTest: src.alphaTest || 0 });
    if (src.vertexColors || m.geometry.attributes.color) { mat.vertexColors = true; mat.color.set(o.tint || '#ffffff'); }
    if (mat.map) mat.map.colorSpace = THREE.SRGBColorSpace;
    if (src.normalMap && (o.bump ?? 0) > 0) { mat.normalMap = src.normalMap; mat.normalScale = new THREE.Vector2(o.bump ?? 0.6, o.bump ?? 0.6); }
    // models exported without a colour map (Meshy rig-only): paint them in the channel's cartoon colours
    if (!mat.map && !mat.vertexColors && (o.paint || !src.map)) paintMat(mat, m.geometry, o.paint || {});
    m.material = mat; if (m.isSkinnedMesh || m.morphTargetInfluences) m.userData.nd = ndAnim;
  });
  // scale to the wanted size and stand on the ground
  root.updateMatrixWorld(true); let box = new THREE.Box3().setFromObject(root); const sz = box.getSize(new THREE.Vector3());
  const k = o.height ? o.height / sz.y : o.length ? o.length / Math.max(sz.x, sz.z) : 1; root.scale.multiplyScalar(k);
  root.updateMatrixWorld(true); box = new THREE.Box3().setFromObject(root); root.position.y -= box.min.y; root.position.x -= (box.min.x + box.max.x) / 2; root.position.z -= (box.min.z + box.max.z) / 2;
  g.position.set(o.x || 0, o.y || 0, o.z || 0); g.rotation.y = o.ry || 0;
  const mixer = new THREE.AnimationMixer(root), actions = {};
  for (const c of M.clips) { const a = mixer.clipAction(c); a.play(); a.setEffectiveWeight(0); actions[c.name] = a; }
  return { g, root, mixer, actions, clips: M.clips.map((c) => c.name) };
}
/** deterministic pose for frame f: clip time = (f - t0) / 30 * speed (looped). blend: [otherClip, weight] */
export function poseGLB(m, f, clip, o = {}) {
  const t = Math.max(0, (f - (o.t0 || 0)) / 30 * (o.speed ?? 1));
  for (const [n, a] of Object.entries(m.actions)) { const w = n === clip ? 1 - (o.blend ? o.blend[1] : 0) : (o.blend && n === o.blend[0] ? o.blend[1] : 0); a.setEffectiveWeight(w); a.time = (n === clip || (o.blend && n === o.blend[0])) ? t % a.getClip().duration : 0; }
  m.mixer.update(0);
}
