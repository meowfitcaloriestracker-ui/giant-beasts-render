"""sfxlib: synthesized, copyright-free music parts + sound effects for cartoon shorts (48 kHz mono float32).
from sfxlib import *        -> SR, rng, place(buf, sig, t_sec, gain), and every sound below.
python3 sfxlib.py demo      -> sfx_demo.wav: every sound in order, announced by a click, with a printed index.
Funny:  boing pfff tap cuckoo ting sting pop clink flap slide_up slide_down honk bonk splat rimshot scratch zip_run squeak
        sad_trombone cork tada gulp chomp bomb_whistle tick_tock crickets sproing ding buzzer
Animals / dinosaurs: roar (big theropod) roar_small (raptor screech) bellow (sauropod) trumpet (hadrosaur crest / elephant)
        growl hiss stomp(heavy step) footsteps(n) wing_flap screech (pterosaur) chirp frog meow bark rooster fly_buzz
World:  thunk rumble crash scrape creak snap splash whoosh snore leaves water
Music:  pluck brass drum(kind) midi(m)"""
import numpy as np, sys, wave
from scipy.signal import butter, sosfilt
SR = 48000
rng = np.random.default_rng(7)
def env(n, a=0.005, r=0.2, sus=None):
    t = np.arange(n) / SR
    e = np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / r)
    return e

def lp(x, k):  # one-pole low-pass, k in (0,1)
    y = np.empty_like(x); acc = 0.0
    for i in range(len(x)): acc += k * (x[i] - acc); y[i] = acc
    return y

def lp_fast(x, cutoff):
    # FFT brick-ish low-pass (fast, fine for beds)
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 / (1 + (f / cutoff) ** 4); return np.fft.irfft(X, len(x)).astype(np.float32)

def hp_fast(x, cutoff):
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR)
    X *= 1 - 1 / (1 + (f / cutoff) ** 4); return np.fft.irfft(X, len(x)).astype(np.float32)

def place(buf, sig, t0, gain=1.0):
    N = len(buf); i = int(t0 * SR); j = min(N, i + len(sig))
    if i < N and j > i: buf[i:j] += sig[: j - i] * gain

midi = lambda m: 440 * 2 ** ((m - 69) / 12)

def noise(d): return rng.standard_normal(int(d * SR)).astype(np.float32)
def thunk(f0=90, d=0.3):
    n = int(d * SR); t = np.arange(n) / SR
    return (np.sin(2 * np.pi * f0 * t * (1 + 0.6 * np.exp(-t * 40))) * np.exp(-t * 14) + lp_fast(noise(d), 1200) * np.exp(-t * 30) * 0.5).astype(np.float32)
def rumble(d):
    n = int(d * SR); t = np.arange(n) / SR
    s = lp_fast(noise(d), 160) * 3 * np.minimum(1, t / 0.15) * np.exp(-t / (d * 0.45))
    return s.astype(np.float32)
def crash(d=1.2):
    n = int(d * SR); t = np.arange(n) / SR; s = np.zeros(n, np.float32)
    for k in range(14):
        tk = rng.uniform(0, d * 0.6); i = int(tk * SR); g = thunk(rng.uniform(60, 160), 0.35) * rng.uniform(0.3, 0.9)
        s[i:i + len(g)] += g[: n - i]
    s += lp_fast(noise(d), 2500) * np.exp(-t * 3) * 0.25
    return s
def cuckoo():
    out = []
    for f, d in [(740, 0.16), (587, 0.24)]:
        n = int(d * SR); t = np.arange(n) / SR
        out.append(np.sin(2 * np.pi * f * t) * np.minimum(1, t / 0.01) * np.exp(-t * 6)); out.append(np.zeros(int(0.06 * SR)))
    return np.concatenate(out).astype(np.float32)
def scrape(d=0.8):
    n = int(d * SR); t = np.arange(n) / SR
    s = noise(d) * (0.5 + 0.5 * np.sin(2 * np.pi * 13 * t)) * np.sin(np.pi * t / d)
    s = hp_fast(lp_fast(s, 5000), 1500)
    ring = np.sin(2 * np.pi * 1870 * t) * np.exp(-t * 3) * 0.2
    return (s * 0.6 + ring).astype(np.float32)
def ting():
    n = int(1.2 * SR); t = np.arange(n) / SR
    return (sum(np.sin(2 * np.pi * f * t) * np.exp(-t * k) for f, k in [(2093, 4), (3136, 6), (4186, 8)]) * 0.3).astype(np.float32)
def sting():
    n = int(2.0 * SR); t = np.arange(n) / SR
    low = np.sin(2 * np.pi * 41 * t) * np.exp(-t * 1.5) * 1.2
    hit = lp_fast(noise(2.0), 900) * np.exp(-t * 6) * 0.8
    stab = brass([midi(45), midi(48), midi(51)], 1.4); s = low + hit; s[: len(stab)] += stab * 2.2 * np.exp(-np.arange(len(stab)) / SR * 2)
    return s.astype(np.float32)
def creak(d=0.6, f0=140):
    n = int(d * SR); t = np.arange(n) / SR
    rate = f0 * (1 + 0.35 * np.sin(2 * np.pi * 1.3 * t / d))
    ph = np.cumsum(rate) / SR; pulses = (np.mod(ph, 1) < 0.08).astype(np.float32)
    s = lp_fast(pulses * (0.6 + 0.4 * rng.random(n).astype(np.float32)), 2200) * np.sin(np.pi * t / d)
    return hp_fast(s, 200) * 2.5
def snap():
    d = 0.5; n = int(d * SR); t = np.arange(n) / SR
    return (hp_fast(noise(d), 800) * np.exp(-t * 18) * 1.4 + np.pad(thunk(120, 0.4), (0, n - int(0.4 * SR))) * 0.6).astype(np.float32)
def splash(d=1.0):
    n = int(d * SR); t = np.arange(n) / SR
    s = lp_fast(noise(d), 4000) * (np.exp(-t * 4) * np.minimum(1, t / 0.01)) + lp_fast(noise(d), 400) * np.exp(-t * 7) * 1.5
    return s.astype(np.float32)
def whoosh(d=0.5):
    n = int(d * SR); t = np.arange(n) / SR
    return (lp_fast(noise(d), 1500) * np.sin(np.pi * t / d) ** 2 * 0.6).astype(np.float32)
def snore(d=1.1):
    n = int(d * SR); t = np.arange(n) / SR
    buzz = (np.mod(np.cumsum(60 + 25 * np.sin(np.pi * t / d)) / SR, 1) < 0.3).astype(np.float32)
    return (lp_fast(buzz * 0.5 + noise(d) * 0.15, 700) * np.sin(np.pi * t / d) ** 2).astype(np.float32)
def leaves(d):
    n = int(d * SR); t = np.arange(n) / SR
    return (hp_fast(lp_fast(noise(d), 6000), 2500) * (0.3 + 0.3 * np.sin(2 * np.pi * 0.7 * t) ** 2) * np.minimum(1, t / 0.4) * np.minimum(1, (d - t) / 0.4)).astype(np.float32)
def water(d):
    n = int(d * SR); t = np.arange(n) / SR
    return (lp_fast(noise(d), 900) * 0.5 + hp_fast(lp_fast(noise(d), 3000), 1200) * 0.15 * (0.6 + 0.4 * np.sin(2 * np.pi * 0.4 * t))).astype(np.float32)


def boing(d=0.6):
    n = int(d * SR); t = np.arange(n) / SR; f = 220 + 120 * np.sin(2 * np.pi * 9 * t) * np.exp(-t * 4)
    return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 4)).astype(np.float32)
def pfff(d=0.6):
    t = np.arange(int(d * SR)) / SR
    return (lp_fast(noise(d), 1200) * np.exp(-t * 5)).astype(np.float32)
def tap(f0=1800): return (click_ := (np.sin(2 * np.pi * f0 * np.arange(int(0.05 * SR)) / SR) * np.exp(-np.arange(int(0.05 * SR)) / SR * 90)).astype(np.float32))

def pluck(f, dur=0.35, bright=0.5):
    n = int(dur * SR); t = np.arange(n) / SR
    s = sum((bright ** k) * np.sin(2 * np.pi * f * (k + 1) * t) / (k + 1) for k in range(6))
    return (s * env(n, 0.003, dur * 0.35)).astype(np.float32)
def brass(fs, dur):
    n = int(dur * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for f in fs:
        ph = 2 * np.pi * f * t + 0.003 * np.sin(2 * np.pi * 5 * t)
        s += sum(np.sin((k + 1) * ph) / (k + 1) ** 1.3 for k in range(8))
    a = np.minimum(1, t / 0.08) * np.minimum(1, (dur - t) / 0.15).clip(0)
    return lp_fast((s * a).astype(np.float32), 1800) / len(fs)

def drum(kind):
    if kind == "kick":
        n = int(0.35 * SR); t = np.arange(n) / SR; f = 50 + 90 * np.exp(-t * 30)
        return (np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9)).astype(np.float32)
    n = int(0.18 * SR); t = np.arange(n) / SR
    s = rng.standard_normal(n) * np.exp(-t * 28) * 0.6 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 20) * 0.5
    return hp_fast(s.astype(np.float32), 300)

def pop(): return (hp_fast(noise(0.5), 1500) * np.exp(-np.arange(int(0.5 * SR)) / SR * 9) * 0.5 + thunk(70, 0.5) * 0.6).astype(np.float32)
def clink(): t = np.arange(int(0.6 * SR)) / SR; return (sum(np.sin(2 * np.pi * f * t) * np.exp(-t * k) for f, k in [(2637, 7), (3520, 9), (5274, 12)]) * 0.25).astype(np.float32)
def flap(): return (lp_fast(noise(0.35), 2500) * (np.mod(np.arange(int(0.35 * SR)) / SR * 22, 1) < 0.5) * np.exp(-np.arange(int(0.35 * SR)) / SR * 6) * 0.6).astype(np.float32)

# ---------------- helpers for the new sounds ----------------
def _t(d): return np.arange(int(d * SR)) / SR
def _bp(x, lo, hi, order=2): return sosfilt(butter(order, [lo, hi], 'bandpass', fs=SR, output='sos'), x).astype(np.float32)
def _lp(x, f, order=2): return sosfilt(butter(order, f, 'lowpass', fs=SR, output='sos'), x).astype(np.float32)
def _saw(freq):  # freq = array (Hz per sample)
    ph = np.cumsum(freq) / SR; return (2 * (ph % 1) - 1).astype(np.float32)
def _sq(freq, duty=0.5): ph = np.cumsum(freq) / SR; return np.where(ph % 1 < duty, 1.0, -1.0).astype(np.float32)
def _norm(x, peak=0.9): m = np.abs(x).max() or 1; return (x / m * peak).astype(np.float32)
def _adsr(n, a=0.01, r=0.1):
    t = np.arange(n) / SR; d = n / SR; return np.minimum(1, t / a) * np.minimum(1, (d - t) / r)
def _formant(src, fs_bw):  # sum of band-passes = vowel colour
    return sum(_bp(src, max(30, f - bw / 2), f + bw / 2) * g for f, bw, g in fs_bw)

# ---------------- funny ----------------
def slide_up(d=0.6, f0=500, f1=1700):
    t = _t(d); f = f0 * (f1 / f0) ** (t / d); return _norm(np.sin(2 * np.pi * np.cumsum(f) / SR) * (1 + 0.15 * np.sin(2 * np.pi * 6 * t)) * _adsr(len(t), 0.02, 0.08), 0.6)
def slide_down(d=0.7): return slide_up(d, 1600, 380)
def honk(d=0.32, f=330):  # clown bulb horn
    t = _t(d); s = _sq(np.full(len(t), f) * (1 + 0.03 * np.sin(2 * np.pi * 30 * t)), 0.35); return _norm(_formant(s, [(700, 400, 1), (1600, 600, .6)]) * _adsr(len(t), .01, .05), 0.8)
def bonk(): t = _t(0.35); return _norm(np.sin(2 * np.pi * (520 * np.exp(-t * 6) + 180) * t) * np.exp(-t * 12) + _bp(noise(0.35), 300, 2000) * np.exp(-t * 40) * .4, .9)
def splat(): t = _t(0.45); return _norm(_lp(noise(0.45), 1800) * np.exp(-t * 9) * (1 + np.sin(2 * np.pi * 35 * t)) + np.sin(2 * np.pi * 90 * t) * np.exp(-t * 20), .9)
def rimshot():
    out = np.zeros(int(1.3 * SR), np.float32)
    for t0, k in [(0, 'snare'), (0.18, 'snare')]: place(out, drum(k), t0, .8)
    t = _t(0.9); cym = _bp(noise(0.9), 5000, 12000) * np.exp(-t * 3.5) * 1.2; place(out, cym, 0.4); place(out, drum('kick'), 0.4, .6); return _norm(out, .9)
def scratch(d=0.45):  # record scratch
    t = _t(d); sp = np.sin(2 * np.pi * 7 * t); s = _bp(noise(d), 600, 4000) * np.abs(sp); return _norm(s + _saw(400 + 300 * sp) * .15 * np.abs(sp), .8)
def zip_run(d=0.35): t = _t(d); return _norm(_saw(900 + 2600 * t / d) * np.sin(np.pi * t / d) * .5 + _bp(noise(d), 2000, 7000) * .5 * np.sin(np.pi * t / d), .7)
def squeak(d=0.25): t = _t(d); f = 1400 + 500 * np.sin(np.pi * t / d); return _norm(_formant(_saw(f), [(1500, 500, 1), (3000, 800, .5)]) * _adsr(len(t), .01, .05), .6)
def sad_trombone():
    out = np.zeros(int(2.2 * SR), np.float32)
    for i, (m, d) in enumerate([(58, .38), (57, .38), (56, .38), (55, 1.0)]):
        t = _t(d); f = midi(m) * (1 + (0.02 * np.sin(2 * np.pi * 5.5 * t) if d > .5 else 0 * t)); s = _formant(_saw(f), [(500, 300, 1), (1200, 500, .5)])
        place(out, s * _adsr(len(t), .03, .12), i * 0.4)
    return _norm(out, .75)
def cork(): t = _t(0.25); return _norm(np.sin(2 * np.pi * (900 - 500 * t / .25) * t) * np.exp(-t * 25) + _bp(noise(.25), 1000, 5000) * np.exp(-t * 60) * .6, .9)
def tada():
    out = np.zeros(int(1.6 * SR), np.float32)
    place(out, brass([midi(67), midi(71), midi(74)], .14), 0, 1); place(out, brass([midi(72), midi(76), midi(79)], 1.2), .18, 1.2); return _norm(out, .8)
def gulp(): t = _t(0.3); return _norm(np.sin(2 * np.pi * np.cumsum(300 - 220 * t / .3) / SR) * np.sin(np.pi * t / .3) ** 2, .7)
def chomp():
    out = np.zeros(int(0.5 * SR), np.float32)
    for t0 in (0, .16): t = _t(.14); place(out, _lp(noise(.14), 2500) * np.exp(-t * 30) + np.sin(2 * np.pi * 140 * t) * np.exp(-t * 35), t0)
    return _norm(out, .9)
def bomb_whistle(d=1.2): t = _t(d); f = 2200 * (600 / 2200) ** (t / d); return _norm(np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, t / .2), .5)
def tick_tock(n=4):
    out = np.zeros(int(n * .5 * SR + SR * .1), np.float32)
    for k in range(n): place(out, tap(2400 if k % 2 == 0 else 1700), k * .5, 1)
    return out
def crickets(d=3.0):
    t = _t(d); chirp = (np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 30 * t) > 0) * (np.mod(t, .9) < .35)); return _norm(chirp * np.minimum(1, t / .3) * np.minimum(1, (d - t) / .3), .25)
def sproing(): return boing(0.9)
def ding(): t = _t(1.0); return _norm(np.sin(2 * np.pi * 1320 * t) * np.exp(-t * 4) + .4 * np.sin(2 * np.pi * 2640 * t) * np.exp(-t * 6), .7)
def buzzer(d=0.6): t = _t(d); return _norm(_lp(_sq(np.full(len(t), 110.0)), 1800) * _adsr(len(t), .01, .05), .6)

# ---------------- animals & dinosaurs (all synthesized, original) ----------------
def roar(d=2.2, f0=58, size=1.0):
    """big theropod roar: low growl source + noisy throat, rising then falling, with sub-rumble"""
    t = _t(d); shape = np.sin(np.pi * np.clip(t / d, 0, 1)) ** 0.6
    f = f0 / size * (1 + 0.35 * np.sin(np.pi * t / d)) * (1 + 0.05 * rng.standard_normal(len(t)).cumsum() / np.sqrt(len(t)))
    src = _saw(f) * (0.8 + 0.4 * np.abs(np.sin(2 * np.pi * 23 * t))) + _lp(noise(d), 2500) * 0.7
    s = _formant(src, [(260 / size, 200, 1.0), (620 / size, 380, .8), (1300 / size, 700, .45), (2600, 1400, .2)]) * shape
    sub = np.sin(2 * np.pi * np.cumsum(f / 2) / SR) * shape * .5
    return _norm(s + sub + _lp(noise(d), 120) * shape * 1.5, .95)
def roar_small(d=0.9):  # raptor screech-roar
    t = _t(d); f = 520 * (1 + 0.6 * np.sin(np.pi * t / d)) ; src = _saw(f) + _bp(noise(d), 1500, 6000) * 1.2
    return _norm(_formant(src, [(900, 500, 1), (2200, 900, .8), (3800, 1500, .4)]) * np.sin(np.pi * t / d) ** .5 * (0.7 + 0.3 * np.sin(2 * np.pi * 37 * t)), .85)
def bellow(d=2.6):  # long-necked sauropod moan
    t = _t(d); f = 38 * (1 + 0.25 * np.sin(np.pi * t / d)) ; src = _saw(f) + _lp(noise(d), 400) * .3
    return _norm(_formant(src, [(180, 120, 1), (420, 220, .7), (900, 400, .3)]) * np.sin(np.pi * t / d) ** .8, .9)
def trumpet(d=1.4, f0=180):  # hadrosaur crest call / elephant-ish
    t = _t(d); f = f0 * (1 + 0.5 * np.minimum(1, t / .25)) * (1 + .02 * np.sin(2 * np.pi * 7 * t)); src = _saw(f) + _bp(noise(d), 800, 3000) * .4
    return _norm(_formant(src, [(600, 300, 1), (1400, 600, .9), (2800, 900, .5)]) * _adsr(len(t), .08, .3), .85)
def growl(d=1.2): t = _t(d); src = _saw(70 * (1 + .1 * np.sin(2 * np.pi * 3 * t))) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 17 * t))) + _lp(noise(d), 900) * .6; return _norm(_formant(src, [(300, 200, 1), (700, 400, .6)]) * _adsr(len(t), .15, .3), .8)
def hiss(d=0.9): t = _t(d); return _norm(_bp(noise(d), 3000, 9000) * _adsr(len(t), .05, .25), .6)
def stomp(size=1.0):  # heavy footstep: low thump + ground rumble + debris
    d = 0.9; t = _t(d); thump = np.sin(2 * np.pi * (55 / size) * t * (1 + 0.8 * np.exp(-t * 25))) * np.exp(-t * 7)
    return _norm(thump * 1.3 + _lp(noise(d), 160) * np.exp(-t * 5) * 1.2 + _bp(noise(d), 1500, 5000) * np.exp(-t * 18) * .15, .95)
def footsteps(n=4, gap=0.55, size=1.0):
    out = np.zeros(int((n * gap + 1) * SR), np.float32)
    for k in range(n): place(out, stomp(size), k * gap, 0.8 + 0.2 * (k % 2))
    return out
def wing_flap(n=3, gap=0.28):
    out = np.zeros(int((n * gap + .4) * SR), np.float32)
    for k in range(n): t = _t(.3); place(out, _lp(noise(.3), 900) * np.sin(np.pi * t / .3) ** 2 * 1.2, k * gap)
    return _norm(out, .7)
def screech(d=0.8):  # pterosaur cry
    t = _t(d); f = 1100 * (1 + .4 * np.sin(np.pi * t / d)) * (1 + .03 * np.sin(2 * np.pi * 40 * t)); return _norm(_formant(_saw(f) + _bp(noise(d), 2000, 6000) * .5, [(1500, 600, 1), (3200, 1000, .7)]) * np.sin(np.pi * t / d) ** .7, .7)
def chirp(n=3):
    out = np.zeros(int((n * .16 + .2) * SR), np.float32)
    for k in range(n): t = _t(.09); place(out, np.sin(2 * np.pi * np.cumsum(3200 + 2200 * t / .09) / SR) * np.sin(np.pi * t / .09), k * .16)
    return _norm(out, .5)
def frog(n=2):
    out = np.zeros(int((n * .45 + .3) * SR), np.float32)
    for k in range(n): t = _t(.22); place(out, _formant(_sq(np.full(len(t), 95.0)), [(400, 250, 1), (1100, 400, .5)]) * np.sin(np.pi * t / .22), k * .45)
    return _norm(out, .7)
def meow(d=0.7): t = _t(d); f = 520 * (1 + .45 * np.sin(np.pi * t / d)); return _norm(_formant(_saw(f), [(800 + 900 * np.sin(np.pi * .5) * 0, 400, 1), (1900, 700, .8), (3300, 900, .3)]) * np.sin(np.pi * t / d) ** .7, .7)
def bark(): t = _t(.22); return _norm(_formant(_saw(380 * (1 - .3 * t / .22)) + _bp(noise(.22), 500, 3000) * .6, [(700, 400, 1), (1600, 700, .7)]) * np.exp(-t * 9) * np.minimum(1, t / .01), .85)
def rooster():
    out = np.zeros(int(1.8 * SR), np.float32)
    for t0, d, f in [(0, .12, 600), (.16, .12, 700), (.32, .3, 800), (.66, .9, 760)]:
        t = _t(d); place(out, _formant(_saw(f * (1 + .1 * np.sin(np.pi * t / d))), [(900, 400, 1), (2000, 700, .7)]) * _adsr(len(t), .02, .05), t0)
    return _norm(out, .7)
def fly_buzz(d=1.5): t = _t(d); return _norm(_bp(_saw(210 * (1 + .08 * np.sin(2 * np.pi * 2.5 * t))), 200, 3000) * (0.6 + 0.4 * np.sin(2 * np.pi * .8 * t)) * _adsr(len(t), .1, .2), .35)

CATALOG = ['boing', 'pfff', 'cuckoo', 'ting', 'pop', 'clink', 'slide_up', 'slide_down', 'honk', 'bonk', 'splat', 'rimshot', 'scratch', 'zip_run', 'squeak', 'sad_trombone',
           'cork', 'tada', 'gulp', 'chomp', 'bomb_whistle', 'tick_tock', 'crickets', 'ding', 'buzzer', 'sting',
           'roar', 'roar_small', 'bellow', 'trumpet', 'growl', 'hiss', 'stomp', 'footsteps', 'wing_flap', 'screech', 'chirp', 'frog', 'meow', 'bark', 'rooster', 'fly_buzz',
           'thunk', 'crash', 'scrape', 'creak', 'snap', 'splash', 'whoosh', 'snore']
def write(name, x):
    x = np.clip(x, -1, 1); y = (x * 32767).astype(np.int16)
    with wave.open(name, 'wb') as f: f.setnchannels(1); f.setsampwidth(2); f.setframerate(SR); f.writeframes(y.tobytes())
if __name__ == '__main__' and 'demo' in sys.argv:
    g = globals(); pieces = []; tcur = 0.0; idx = []
    for name in CATALOG:
        s = g[name]() if name not in ('crash',) else g[name](1.2)
        s = _norm(s, .8); idx.append((round(tcur, 2), name)); pieces += [s, np.zeros(int(.5 * SR), np.float32)]; tcur += len(s) / SR + .5
    write('sfx_demo.wav', np.concatenate(pieces))
    for t0, n in idx: print(f'{t0:7.2f}s  {n}')
