"""sfx_combat.py (v5.8) — layered fight / weapon / zombie sounds for the weapon library (engine/combat.js).
Each sound = transient (the click you feel) + body (the tone you hear) + tail (the space it rings in), so hits read
clearly even at the 50 % SFX level that mix.py sets. Use like sfxlib:  from sfx_combat import *;  place(sfx, gunshot('pistol'), t, 0.9)
Demo: python3 sfx_combat.py demo  -> combat_demo.wav + index printed."""
import numpy as np
from sfxlib import SR, place, noise, _t, _bp, _lp, _norm, _saw, creak
from scipy.signal import butter, sosfilt
_rng = np.random.default_rng(7)
def _hp(x, f, o=2): return sosfilt(butter(o, f, 'highpass', fs=SR, output='sos'), x)
def _n(d, seed=None): r = np.random.default_rng(seed) if seed is not None else _rng; return r.standard_normal(int(d * SR)).astype(np.float32)
def _decay(d, k): return np.exp(-_t(d) * k)
def _pad(x, d): out = np.zeros(int(d * SR), np.float32); m = min(len(x), len(out)); out[:m] = x[:m]; return out
def _mix(*parts):
    n = max(len(p) for p in parts); out = np.zeros(n, np.float32)
    for p in parts: out[:len(p)] += p
    return out
def _at(x, t, d): out = np.zeros(int(d * SR), np.float32); i = int(t * SR); m = min(len(x), len(out) - i); out[i:i + m] += x[:m]; return out
def room(x, size=0.35, mix=0.25, bright=3500):
    """cheap reverb: a few decaying early reflections + a filtered diffuse tail"""
    n = len(x) + int(size * 2.5 * SR); y = np.zeros(n, np.float32); y[:len(x)] += x
    for i, (dl, g) in enumerate([(0.023, .5), (0.037, .42), (0.053, .35), (0.071, .3), (0.097, .24), (0.131, .18)]):
        d = int(dl * size / 0.35 * SR); y[d:d + len(x)] += x * g * mix
    ir = _lp(_n(size * 2.5, 3), bright * 0.6).astype(np.float32) * _decay(size * 2.5, 3.2 / size) * 0.05; tail = _pad(_lp(np.convolve(x, ir, mode='full'), bright).astype(np.float32), n / SR)
    m = min(len(y), len(tail)); y[:m] += tail[:m] * mix
    return _norm(y, 0.95)
# ---------------- swings and hits ----------------
def swing(d=0.28, speed=1.0, heavy=False):
    """air whoosh that rises and falls in pitch; heavy = lower, slower (sledgehammer, chair)"""
    t = _t(d); src = _n(d); env = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 2
    lo, hi = (350, 1400) if heavy else (700, 3200); out = np.zeros_like(src)
    for k in range(6):
        c = lo + (hi - lo) * np.sin(np.pi * (k + .5) / 6); w = np.exp(-((t / d - (k + .5) / 6) ** 2) / 0.02)
        out += _bp(src, c * 0.8 * speed, c * 1.25 * speed) * w
    return _norm(out * env, 0.9)
def hit_wood(size=1.0):
    """bat / paddle / chair on a zombie: crack + hollow knock + low body thud"""
    d = 0.45; t = _t(d)
    crack = _hp(_n(0.012), 2500) * _decay(0.012, 300)
    knock = (np.sin(2 * np.pi * (210 / size) * t) + .5 * np.sin(2 * np.pi * (470 / size) * t)) * _decay(d, 28)
    mid = _bp(_n(d), 700, 2600) * _decay(d, 45) * .8
    thud = _lp(_n(d), 180) * _decay(d, 14) * 2.5 + np.sin(2 * np.pi * 62 * t) * _decay(d, 16) * 0.9
    return room(_norm(_lp(_mix(crack * 0.45, knock * 1.2, mid * 0.6, thud * 1.3), 6000)), 0.25, 0.18, 2500)
def hit_metal(f0=420):
    """frying pan / pipe / crowbar: bright clang with inharmonic ringing"""
    d = 1.2; t = _t(d); parts = [(1, 1), (2.76, .6), (5.4, .45), (8.93, .3), (13.3, .2)]
    ring = sum(a * np.sin(2 * np.pi * f0 * r * t + r) * np.exp(-t * (3 + r * 1.6)) for r, a in parts)
    return room(_norm(_mix(_hp(_n(0.01), 3000) * _decay(0.01, 400) * 0.4, ring * 1.0, hit_wood(1.3) * 0.6)), 0.3, 0.2, 4000)
def hit_soft():
    """thrust / punch into a zombie: squishy low thump"""
    d = 0.35; t = _t(d); f = 140 * np.exp(-t * 9) + 55
    return _norm(_mix(np.sin(2 * np.pi * np.cumsum(f) / SR) * _decay(d, 12), _lp(_n(d), 400) * _decay(d, 20) * 1.5, _bp(_n(0.08), 900, 2500) * _decay(0.08, 50) * .5))
def body_fall(sand=True):
    """someone hits the ground: heavy thud, sand / floor scuff, a small second bounce"""
    d = 0.9; t = _t(d)
    thud = np.sin(2 * np.pi * np.cumsum(70 * np.exp(-t * 4) + 40) / SR) * _decay(d, 9) * 1.2 + _lp(_n(d), 220) * _decay(d, 11) * 1.6
    scuff = _bp(_n(d), 1200 if sand else 2500, 5000) * _decay(d, 7) * (0.45 if sand else 0.3)
    bounce = _at(_lp(_n(0.2), 260) * _decay(0.2, 25) * .8, 0.17, d)
    return _norm(_mix(thud, scuff, bounce))
# ---------------- guns ----------------
def gunshot(kind='pistol'):
    """crack (supersonic snap) + boom (muzzle blast) + low punch + outdoor tail"""
    big = {'pistol': .7, 'rifle': 1.0, 'shotgun': 1.35, 'flare': .5, 'nail': .25}.get(kind, .7)
    d = 0.35 + 0.5 * big; t = _t(d)
    crack = _lp(_hp(_n(0.006), 1500), 7000) * _decay(0.006, 500) * 0.7
    boom = _lp(_n(d), 900 + 1500 * (1 - big)) * np.exp(-t * (22 / big)) * 2.2
    punch = np.sin(2 * np.pi * np.cumsum(120 * np.exp(-t * 30) + 45) / SR) * np.exp(-t * 14) * 1.4 * big
    tail = _lp(_n(d), 1200) * np.exp(-t * (4.5 / big)) * 0.35 * big
    x = _mix(crack, boom, punch, tail)
    if kind == 'flare': x = _mix(x * .6, _bp(_n(1.2), 1500, 6000) * _decay(1.2, 2.5) * .5)     # whoosh of the burning flare
    if kind == 'nail': x = _mix(_hp(_n(0.02), 1500) * _decay(0.02, 150), np.sin(2 * np.pi * 900 * _t(.05)) * _decay(.05, 60) * .6)
    return room(_norm(_lp(x, 7000)), 0.5 * big + 0.1, 0.22, 2200)
def shell_casing(n=3):
    """brass casing tinkling on the ground: a few small metallic bounces"""
    d = 0.7; out = np.zeros(int(d * SR), np.float32); tt = 0.0
    for i in range(n):
        t = _t(0.12); s = (np.sin(2 * np.pi * 5200 * t) + .6 * np.sin(2 * np.pi * 7900 * t) + .3 * np.sin(2 * np.pi * 3100 * t)) * np.exp(-t * 55)
        out = _mix(out, _at(s * (0.9 ** i) * (1 if i == 0 else 0.6), tt, d)); tt += 0.13 - i * 0.025
    return _norm(out, 0.6)
def shotgun_pump():
    d = 0.5; return _norm(_mix(_at(_bp(_n(0.08), 800, 4000) * _decay(0.08, 40), 0, d), _at(_bp(_n(0.06), 1200, 5000) * _decay(0.06, 50) * 1.2, 0.2, d), _at(np.sin(2 * np.pi * 180 * _t(.05)) * _decay(.05, 60), 0.21, d)))
def dry_fire(): return _norm(_mix(_hp(_n(0.01), 3000) * _decay(0.01, 300), np.sin(2 * np.pi * 2400 * _t(.03)) * _decay(.03, 120) * .4), 0.5)
# ---------------- bows, throws, sprays ----------------
def bow_draw(d=0.6): return _norm(creak(d, 180) * 0.7 + _bp(_n(d), 2000, 6000) * np.linspace(0, .15, int(d * SR)), 0.6)
def bow_release():
    d = 0.6; t = _t(d); f = 110 * (1 + .15 * np.exp(-t * 20))
    twang = (_saw(f) * np.exp(-t * 9)); twang = _lp(twang, 1800)
    return _norm(_mix(twang * 1.3, _hp(_n(0.015), 2000) * _decay(0.015, 200) * .3, swing(0.18, 1.6) * .3))
def arrow_whizz(d=0.2): t = _t(d); return _norm(_bp(_n(d), 2500, 7000) * np.sin(np.pi * t / d) ** 2, 0.6)
def arrow_hit(): return _norm(_mix(hit_soft(), _at(np.sin(2 * np.pi * 190 * _t(.4)) * np.sin(2 * np.pi * 16 * _t(.4)) * _decay(.4, 8) * .5, 0.01, 0.45)))   # thunk + shaft wobble
def throw_whoosh(): return swing(0.35, 0.8)
def coconut_bonk():
    d = 0.5; t = _t(d); return room(_norm(_mix(_hp(_n(0.008), 2000) * _decay(0.008, 300) * .35, np.sin(2 * np.pi * 330 * t) * _decay(d, 18) + .6 * np.sin(2 * np.pi * 680 * t) * _decay(d, 25), _lp(_n(d), 300) * _decay(d, 15))), 0.2, 0.15, 2500)
def spray(d=1.6, kind='extinguisher'):
    """pressurised spray: hard start, steady hiss with flutter, tail off"""
    t = _t(d); env = np.minimum(1, t / 0.04) * np.minimum(1, (d - t) / 0.25) * (1 + .12 * np.sin(2 * np.pi * 13 * t))
    lo, hi = (1500, 9000) if kind == 'extinguisher' else (2500, 7000)
    x = _bp(_n(d), lo, hi) * env + _lp(_n(d), 250) * env * (.6 if kind == 'extinguisher' else .1)
    return _norm(_mix(_hp(_n(0.02), 3000) * _decay(.02, 150) * 2, x))
def fuse_fizz(d=0.8): t = _t(d); return _norm(_bp(_n(d), 3000, 9000) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 23 * t))) * np.minimum(1, t / .05), 0.5)
def firecracker_string(n=14, d=2.4, seed=11):
    """string of crackers: fizz, then irregular sharp bangs, each with its own little echo"""
    r = np.random.default_rng(seed); out = _pad(fuse_fizz(0.4), d); tt = 0.35
    for i in range(n):
        dd = 0.25; t = _t(dd); bang = _mix(_hp(_n(0.004), 2500) * _decay(0.004, 600) * 0.7, _lp(_n(dd), 1400) * np.exp(-t * 30) * 1.6, np.sin(2 * np.pi * 90 * t) * np.exp(-t * 35))
        out = _mix(out, _at(bang * (0.7 + .3 * r.random()), tt, d)); tt += 0.06 + r.random() * 0.12
        if tt > d - 0.3: break
    return room(_norm(_lp(out, 6500)), 0.6, 0.25, 2200)
def explosion(d=2.0): t = _t(d); return room(_norm(_mix(_hp(_n(.01), 1500) * _decay(.01, 300) * 2, _lp(_n(d), 500) * np.exp(-t * 3) * 2, np.sin(2 * np.pi * np.cumsum(60 * np.exp(-t * 2) + 25) / SR) * np.exp(-t * 2.5) * 1.5)), 0.9, 0.3)
# ---------------- zombies ----------------
_VOWEL = {'u': [(320, 1.0), (800, .45), (2300, .15)], 'a': [(700, 1.0), (1200, .6), (2600, .2)], 'o': [(450, 1.0), (850, .5), (2500, .15)]}
def zombie_groan(d=1.4, f0=95, vowel='u', seed=0):
    """throaty moan: rough buzzing voice + vowel colour + breath, pitch sags"""
    r = np.random.default_rng(seed); t = _t(d)
    f = f0 * (1 + .1 * np.sin(2 * np.pi * (3 + r.random() * 2) * t) - .18 * t / d + .03 * r.standard_normal(len(t)).cumsum() / np.sqrt(len(t)))
    src = _saw(f) * (1 + .5 * (np.sin(2 * np.pi * 31 * t) > 0.6))       # vocal fry
    voice = sum(a * _bp(src, c * .85, c * 1.15) for c, a in _VOWEL[vowel])
    breath = _bp(_n(d), 500, 3000) * .18
    env = np.minimum(1, t / .12) * np.minimum(1, (d - t) / .35)
    return _norm((voice + breath) * env, 0.85)
def zombie_hit_grunt(seed=1): return _norm(_mix(zombie_groan(0.32, 120, 'a', seed) * 1.2, hit_soft() * 0.3), 0.85)
def zombie_crowd(d=3.0, n=7, seed=5):
    out = np.zeros(int(d * SR), np.float32); r = np.random.default_rng(seed)
    for i in range(n): g = zombie_groan(d * (0.4 + .5 * r.random()), 75 + r.random() * 60, 'uao'[i % 3], seed + i); out = _mix(out, _at(g * (0.5 + .5 * r.random()), r.random() * d * .4, d))
    return _norm(out, 0.85)
def sand_steps(n=6, gap=0.16):
    d = n * gap + 0.3; out = np.zeros(int(d * SR), np.float32)
    for i in range(n): out = _mix(out, _at(_mix(_lp(_n(.12), 300) * _decay(.12, 30), _bp(_n(.12), 1500, 5000) * _decay(.12, 25) * .5), i * gap, d))
    return _norm(out, 0.7)

CATALOG = ['swing', 'hit_wood', 'hit_metal', 'hit_soft', 'body_fall', 'gunshot', 'shell_casing', 'shotgun_pump', 'dry_fire', 'bow_draw', 'bow_release', 'arrow_whizz', 'arrow_hit',
           'throw_whoosh', 'coconut_bonk', 'spray', 'fuse_fizz', 'firecracker_string', 'explosion', 'zombie_groan', 'zombie_hit_grunt', 'zombie_crowd', 'sand_steps', 'room']
if __name__ == '__main__':
    import sys, wave
    if len(sys.argv) > 1 and sys.argv[1] == 'demo':
        items = [('swing', swing()), ('hit_wood', hit_wood()), ('hit_metal (pan)', hit_metal()), ('hit_soft', hit_soft()), ('body_fall', body_fall()), ('pistol', gunshot('pistol')), ('shell_casing', shell_casing()),
                 ('shotgun', gunshot('shotgun')), ('shotgun_pump', shotgun_pump()), ('rifle', gunshot('rifle')), ('flare gun', gunshot('flare')), ('nail gun', gunshot('nail')), ('bow_draw', bow_draw()), ('bow_release', bow_release()),
                 ('arrow_whizz', arrow_whizz()), ('arrow_hit', arrow_hit()), ('throw_whoosh', throw_whoosh()), ('coconut_bonk', coconut_bonk()), ('spray', spray()), ('firecracker_string', firecracker_string()), ('explosion', explosion()),
                 ('zombie_groan', zombie_groan()), ('zombie_hit_grunt', zombie_hit_grunt()), ('zombie_crowd', zombie_crowd()), ('sand_steps', sand_steps())]
        out = np.zeros(0, np.float32); t = 0.0
        for name, x in items: print(f'{t:6.2f}s  {name}'); out = np.concatenate([out, x.astype(np.float32), np.zeros(int(0.5 * SR), np.float32)]); t = len(out) / SR
        w = wave.open('combat_demo.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((np.clip(out, -1, 1) * 32767 * .9).astype(np.int16).tobytes()); w.close()
