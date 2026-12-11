// combat.js (v5.8) — attack timing for the weapon library in roman.js (WEAPONS / drawWeapon).
// Pure functions of the frame, so a story stays deterministic. Typical use in actorsAt():
//   const a = attackAt('side', f, 90);            // swing starting at frame 90
//   A(T, f, 'you', x, y, z, 1, { weapon: 'bat', ...a.pose });     // a.pose = { swing, R, aim, recoil, flash, drawn, spray }
//   if (a.hitNow) ...                              // frame of contact: impact FX, hit-stop, knockback, SFX cue
// Attack kinds: overhead | side | thrust | shoot | bow | throw | spray | block (WEAPONS[name].attack gives the default kind).
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const ramp = (f, a, b) => clamp((f - a) / (b - a));
const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3), easeIn = (t) => Math.pow(clamp(t), 3);
const back = (t) => { t = clamp(t); const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const lerp = (a, b, t) => a + (b - a) * t;
const q = (x) => Math.round(x * 100) / 100;

/** attackAt(kind, f, start, o) -> { pose, hit (frame), hitNow, phase, lunge, release, done }
 *  o: wind (anticipation frames), strike, follow, shots (shoot), every (frames between shots), aim (deg) */
export const attackAt = (kind, f, start, o = {}) => {
  const t = f - start, out = { pose: {}, hit: null, hitNow: false, phase: 'idle', lunge: 0, release: null, done: false };
  if (kind === 'overhead' || kind === 'side') {
    const W = o.wind ?? 12, S = o.strike ?? 5, F = o.follow ?? 14, R = o.recover ?? 16;
    const lo = kind === 'overhead' ? -0.18 : 0.05, hi = kind === 'overhead' ? 1.05 : 0.95, guard = o.guard ?? 0.3;
    let sw = guard; if (t < 0) out.phase = 'idle';
    else if (t < W) { sw = lerp(guard, lo, easeOut(t / W)); out.phase = 'wind'; }
    else if (t < W + S) { sw = lerp(lo, hi, easeIn((t - W) / S)); out.phase = 'strike'; }
    else if (t < W + S + F) { sw = lerp(hi, hi - 0.18, back((t - W - S) / F)); out.phase = 'follow'; }
    else { sw = lerp(hi - 0.18, guard, easeOut((t - W - S - F) / R)); out.phase = t > W + S + F + R ? 'idle' : 'recover'; out.done = t > W + S + F + R; }
    out.hit = start + W + S; out.hitNow = f === out.hit;
    out.lunge = t >= W && t < W + S + F ? 0.14 * Math.sin(ramp(t, W, W + S + F) * Math.PI) : t >= 0 && t < W ? -0.05 * easeOut(t / W) : 0;
    out.pose = { swing: q(sw), R: out.phase === 'strike' || out.phase === 'follow' ? 'reach' : 'lift' };
    return out;
  }
  if (kind === 'thrust') {   // pull back, jab forward, hold, recoil
    const W = o.wind ?? 10, S = o.strike ?? 4, H = o.hold ?? 8, R = o.recover ?? 12;
    out.lunge = t < 0 ? 0 : t < W ? -0.12 * easeOut(t / W) : t < W + S ? lerp(-0.12, 0.4, easeIn((t - W) / S)) : t < W + S + H ? 0.4 : lerp(0.4, 0, easeOut((t - W - S - H) / R));
    out.hit = start + W + S; out.hitNow = f === out.hit; out.phase = t < W ? 'wind' : t < W + S ? 'strike' : t < W + S + H ? 'follow' : 'recover';
    out.pose = { swing: 0.66, R: 'point' }; out.done = t > W + S + H + R; return out;
  }
  if (kind === 'shoot') {    // raise, n shots with recoil + 2-frame muzzle flash, lower
    const raise = o.raise ?? 8, n = o.shots ?? 1, every = o.every ?? 10, travel = o.travel ?? 2;
    const k = t - raise, i = Math.floor(k / every), ph = k - i * every, shooting = t >= raise && i < n;
    const recoil = shooting ? Math.max(0, 1 - ph / 6) : 0;
    out.pose = { R: 'point', aim: q(lerp(40, o.aim ?? -6, easeOut(ramp(t, 0, raise)))), recoil: q(recoil), flash: shooting && ph < 2 };
    out.shots = Array.from({ length: n }, (_, j) => start + raise + j * every); out.hit = out.shots[0] + travel;
    out.hitNow = out.shots.some((s) => f === s + travel); out.fired = out.shots.filter((s) => f >= s); out.phase = t < raise ? 'raise' : shooting ? 'fire' : 'idle'; out.done = t > raise + n * every + 10;
    out.lunge = -0.05 * recoil; return out;
  }
  if (kind === 'bow') {      // draw the string, hold, release (arrow becomes a projectile)
    const D = o.draw ?? 18, H = o.hold ?? 8, travel = o.travel ?? 6;
    const drawn = t < 0 ? 0 : t < D ? easeOut(t / D) : t < D + H ? 1 : 0;
    out.release = start + D + H; out.hit = out.release + travel; out.hitNow = f === out.hit;
    out.pose = { R: 'point', aim: o.aim ?? -6, drawn: q(drawn), recoil: f >= out.release && f < out.release + 5 ? q(1 - (f - out.release) / 5) * 0.4 : 0 };
    out.phase = t < D ? 'draw' : t < D + H ? 'aim' : 'loose'; out.done = f > out.hit + 10; return out;
  }
  if (kind === 'throw') {    // wind back, whip forward, let go at the top of the arc (weapon leaves the hand)
    const W = o.wind ?? 12, S = o.strike ?? 5, travel = o.travel ?? 16;
    const sw = t < 0 ? 0.3 : t < W ? lerp(0.3, -0.25, easeOut(t / W)) : t < W + S ? lerp(-0.25, 0.85, easeIn((t - W) / S)) : lerp(0.85, 0.6, easeOut((t - W - S) / 10));
    out.release = start + W + Math.round(S * 0.7); out.hit = out.release + travel; out.hitNow = f === out.hit;
    out.pose = { swing: q(sw), R: t >= W ? 'reach' : 'lift' }; out.inHand = f < out.release; out.phase = t < W ? 'wind' : f < out.release ? 'strike' : 'flight'; out.done = f > out.hit + 10;
    out.lunge = t >= W && t < W + S + 8 ? 0.12 * Math.sin(ramp(t, W, W + S + 8) * Math.PI) : 0; return out;
  }
  if (kind === 'spray') {
    const D = o.dur ?? 40; out.pose = { R: 'point', aim: o.aim ?? 0, spray: q(t < 0 ? 0 : t < 6 ? t / 6 : t < D ? 1 : Math.max(0, 1 - (t - D) / 8)) };
    out.hit = start + 6; out.hitNow = f === out.hit; out.phase = t < D ? 'spray' : 'idle'; out.done = t > D + 8; return out;
  }
  if (kind === 'block') { const up = easeOut(ramp(t, 0, 6)); out.pose = { R: 'point', swing: q(lerp(0.3, 0.9, up)) }; out.hit = start + 6; out.hitNow = f === out.hit; out.phase = 'block'; return out; }
  return out;
};

/** frame -> effective frame with a short freeze after each contact (hit-stop sells the impact) */
export const hitStop = (f, hits, n = 3) => { let off = 0; for (const h of hits) { if (f > h && f <= h + n) return h - off; if (f > h + n) off += n; } return f - off; };

/** knockback of the one who is hit: pushed away (dir +1 / -1), arcs up, rotates to lying flat, small bounce */
export const knockAt = (f, hit, o = {}) => {
  if (hit == null || f < hit) return { dx: 0, dy: 0, roll: 0, down: false };
  const T = o.frames ?? 16, k = ramp(f, hit, hit + T), dir = o.dir ?? -1, dist = o.dist ?? 1.4, fall = o.fall ?? true;
  const bounce = f > hit + T ? 0.04 * Math.sin((f - hit - T) * 0.9) * Math.max(0, 1 - (f - hit - T) / 18) : 0;
  return { dx: dir * dist * easeOut(k), dy: Math.sin(k * Math.PI) * (o.height ?? 0.35), roll: fall ? -dir * (1.45 * easeOut(k) + bounce) : -dir * 0.25 * Math.sin(k * Math.PI), down: fall && k >= 1 };
};

/** projectile position in flight (linear + arc), or null outside its flight; spin angle for thrown things */
export const flightAt = (f, release, hit, from, to, arc = 0) => {
  if (release == null || f < release || f > hit) return null; const k = (f - release) / Math.max(1, hit - release);
  return { x: lerp(from[0], to[0], k), y: lerp(from[1], to[1], k) + Math.sin(k * Math.PI) * arc, z: lerp(from[2], to[2], k), k, spin: k };
};

/** camera shake for a few frames after a hit (add to the camera position) */
export const shakeAt = (f, hits, amp = 0.05, len = 12) => { let s = [0, 0];
  for (const h of hits) if (f >= h && f < h + len) { const a = amp * (len - (f - h)) / len; s = [Math.sin((f - h) * 2.6) * a * 0.6, Math.sin((f - h) * 3.1 + 1) * a]; } return s; };
