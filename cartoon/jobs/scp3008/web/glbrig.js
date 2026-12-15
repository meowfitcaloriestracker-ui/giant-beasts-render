// glbrig.js — procedural animation for rigged .glb models that come WITHOUT animation clips (Meshy "rig only" exports,
// generic Bone_000… names). Finds legs / arms / tail / neck / jaw from the bind pose, then poses them every frame.
//   import { autoRig, animRig } from './glbrig.js';
//   const rex = placeGLB(REX, world, {...});  autoRig(rex);   console.log(rex.rig.summary)
//   in worldState: animRig(rex, f, { walk: 1, speed: 1, roar: 0..1, look: -1..1, tailAmp: 1, bite: 0..1, swim: 0 })
import * as THREE from './lib/three.module.js';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);

export function autoRig(m) {
  const bones = []; m.root.traverse((o) => { if (o.isBone) bones.push(o); });
  if (!bones.length) { m.rig = null; return m; }
  m.root.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(m.root.matrixWorld).invert();
  const P = new Map(); for (const b of bones) P.set(b, b.getWorldPosition(V()).applyMatrix4(inv));
  const kids = (b) => b.children.filter((c) => c.isBone);
  const sub = (b) => { const out = [b]; for (const c of kids(b)) out.push(...sub(c)); return out; };
  const root = bones.find((b) => !b.parent || !b.parent.isBone);
  let minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const p of P.values()) { minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
  const H = maxY - minY, L = maxZ - minZ;
  if (globalThis.DEBUG_RIG) console.log('rigdbg', JSON.stringify({root: root.name, H, L, rootP: P.get(root), pts: bones.slice(0, 12).map((b) => [b.name, b.parent && b.parent.name, +P.get(b).x.toFixed(2), +P.get(b).y.toFixed(2), +P.get(b).z.toFixed(2)])}));
  // limb roots: the first bone of a chain that ends low (feet) or hangs sideways (arms), branching off a body bone
  const limbs = [], used = new Set();
  const lowest = (b) => Math.min(...sub(b).map((x) => P.get(x).y));
  const walkChain = (b) => { const c = [b]; let k = kids(b); while (k.length === 1) { c.push(k[0]); k = kids(k[0]); } return c; };
  // forward axis: toes point forward → mean (toe.z - ankle.z) of foot chains; fallback +z
  for (const b of bones) {
    const par = b.parent; if (!par || !par.isBone || used.has(b)) continue;
    const pb = P.get(b), pp = P.get(par);
    const side = Math.abs(pb.x - P.get(root).x) > 0.04 * Math.max(H, L * 0.5);
    const low = lowest(b);
    if (side && kids(par).length >= 2) {
      const chain = walkChain(b);
      const reachesGround = low < minY + 0.18 * H;
      limbs.push({ chain, side: Math.sign(pb.x - P.get(root).x), z: pb.z, ground: reachesGround });
      sub(b).forEach((x) => used.add(x));
    }
  }
  const feet = limbs.filter((l) => l.ground && l.chain.length >= 3);
  let fwd = 0; for (const l of feet) { const c = l.chain; fwd += P.get(c[c.length - 1]).z - P.get(c[c.length - 3]).z; }
  const F = fwd < 0 ? -1 : 1;  // +1: head towards +z
  // body chains from the root: tail goes backwards, spine/neck forwards
  const body = bones.filter((b) => !used.has(b));
  const rz = P.get(root).z;
  const tail = body.filter((b) => (P.get(b).z - rz) * F < -0.08 * L).sort((a, b) => (P.get(b).z - P.get(a).z) * F);
  const front = body.filter((b) => (P.get(b).z - rz) * F > 0.04 * L).sort((a, b) => (P.get(a).z - P.get(b).z) * F);
  // jaw: a branch at the far front whose children go down/forward while a sibling stays up
  let jaw = null, head = null;
  const tips = front.filter((b) => !kids(b).length);
  for (const b of front) {
    const k = kids(b).filter((c) => !used.has(c));
    if (k.length >= 2 && (P.get(b).z - rz) * F > 0.25 * L) {
      const s = [...k].sort((a, c) => P.get(a).y - P.get(c).y);
      if (P.get(s[s.length - 1]).y - P.get(s[0]).y > 0.03 * H) { jaw = s[0]; head = b; }
    }
  }
  if (!head && tips.length) head = tips.sort((a, b) => (P.get(b).z - P.get(a).z) * F)[0].parent;
  const neck = front.filter((b) => b !== jaw && !(jaw && sub(jaw).includes(b)) && (P.get(b).z - rz) * F > 0.18 * L);
  const spine = front.filter((b) => !neck.includes(b) && b !== jaw);
  const rest = new Map(); for (const b of bones) rest.set(b, b.quaternion.clone());
  // world→bone-local conversion of a model-space axis rotation, from the parent's bind orientation
  const parQ = new Map(); for (const b of bones) { const q = Q(); (b.parent || m.root).getWorldQuaternion(q); const r = Q(); m.root.getWorldQuaternion(r); parQ.set(b, r.invert().multiply(q)); }
  const legs = limbs.filter((l) => l.ground).sort((a, b) => (b.z - a.z) * F);
  const arms = limbs.filter((l) => !l.ground);
  const hipZ = legs.length ? Math.min(...legs.map((l) => l.z * F)) : rz * F;
  legs.forEach((l) => { l.front = legs.length >= 4 && l.z * F > hipZ + 0.2 * L; });
  m.rig = { root, bones, rest, parQ, legs, arms, tail, neck, spine, jaw, head, F, H, L, P,
    summary: `bones ${bones.length} | legs ${legs.length} (${legs.filter((l) => l.front).length} front) | arms ${arms.length} | tail ${tail.length} | neck ${neck.length} | jaw ${jaw ? 'yes' : 'no'} | head→${F > 0 ? '+z' : '-z'}` };
  return m;
}

const tq = Q(), tq2 = Q(), tq3 = Q();
// rotate bone b by angle a around a MODEL-space axis (as the bone's parent was in the bind pose), on top of the current pose
function rot(R, b, axis, a) {
  if (!a) return; const pq = R.parQ.get(b);
  tq.setFromAxisAngle(axis, a); tq2.copy(pq).invert().multiply(tq).multiply(pq);
  b.quaternion.premultiply(tq2);
}

/** o: walk (0..1 blend), speed (cycles/s), roar 0..1, bite 0..1, look -1..1 (head yaw), nod, tailAmp, swim (side-to-side body wave), breathe */
export function animRig(m, f, o = {}) {
  const R = m.rig; if (!R) return;
  for (const b of R.bones) b.quaternion.copy(R.rest.get(b));
  const t = f / 30, w = o.walk ?? 0, sp = o.speed ?? 1, ph = t * sp * Math.PI * 2 + (o.phase || 0);
  const F = R.F, roar = o.roar || 0, bite = o.bite || 0;
  // legs: hip swing + knee bend + ankle counter, diagonal gait for 4 legs
  R.legs.forEach((l) => {
    const off = (l.side > 0 ? 0 : Math.PI) + (l.front ? Math.PI : 0);
    const s = Math.sin(ph + off), c = Math.cos(ph + off);
    const [hip, knee, ankle, toe] = l.chain;
    rot(R, hip, AX, -F * w * 0.42 * s);
    if (knee) rot(R, knee, AX, F * w * 0.55 * Math.max(0, c));
    if (ankle) rot(R, ankle, AX, -F * w * 0.35 * Math.max(0, c) + F * w * 0.15 * s);
    if (toe) rot(R, toe, AX, F * w * 0.25 * Math.max(0, -s));
  });
  // arms: small dangle swing (theropods) / flap
  R.arms.forEach((l, i) => { const s = Math.sin(t * 2.2 + i); rot(R, l.chain[0], AX, 0.08 * s + w * 0.12 * Math.sin(ph + (l.side > 0 ? 0 : Math.PI))); if (l.chain[1]) rot(R, l.chain[1], AX, 0.1 * Math.sin(t * 2.2 + 1 + i)); });
  // body bob/roll from the root's first child (pelvis) — keeps feet roughly planted
  const breathe = (o.breathe ?? 1) * 0.02 * Math.sin(t * 2.0);
  R.spine.forEach((b, i) => { rot(R, b, AX, F * (breathe + w * 0.03 * Math.sin(ph * 2)) * (i === 0 ? 1 : 0.4)); rot(R, b, AZ, w * 0.03 * Math.sin(ph)); rot(R, b, AY, (o.swim || 0) * 0.12 * Math.sin(t * 3 - i * 0.6)); });
  // tail: travelling wave side to side, slight up/down
  const ta = o.tailAmp ?? 1;
  R.tail.forEach((b, i) => { const k = (i + 1) / R.tail.length; rot(R, b, AY, ta * (0.06 + 0.06 * w + 0.15 * (o.swim || 0)) * Math.sin(t * (2.4 + w * sp * 2) - i * 0.55)); rot(R, b, AX, F * ta * 0.025 * Math.sin(t * 1.7 - i * 0.4) * k); });
  // neck/head: nod with steps, look left/right, roar lifts head and opens jaw
  const nN = Math.max(1, R.neck.length);
  R.neck.forEach((b, i) => {
    rot(R, b, AY, (o.look || 0) * 0.5 / nN + 0.03 * Math.sin(t * 1.3 + i * 0.3) / nN * 3);
    rot(R, b, AX, F * (-(roar * 0.16) - bite * 0.1 + (o.nod || 0) * 0.4 + w * 0.05 * Math.sin(ph * 2 + 0.6)) / nN);
  });
  if (R.jaw) rot(R, R.jaw, AX, F * (0.05 + roar * 0.55 + bite * 0.45 * Math.abs(Math.sin(t * 9))) * 1);
  m.root.updateMatrixWorld(true);
}
