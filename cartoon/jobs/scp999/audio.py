"""SCP-999 stems: eerie drone bed + SFX. usage: python3 audio.py th|en  -> music.wav, sfx.wav (48 kHz mono float)"""
import numpy as np, json, sys, wave
import remap
from sfxlib import *
LANG = sys.argv[1]; TM = json.load(open("timings.json")); MAP = remap.m2l(TM, remap.master(TM), LANG)
F = lambda f: MAP(f / 30)                       # master frame -> seconds in this language
M = TM[remap.master(TM)]['lines']; fr = lambda s: round(s * 30)
c = lambda l, k: fr(M[l]['chunks'][min(k, len(M[l]['chunks']) - 1)]['s'])
ls = lambda l: 0 if l == 0 else fr(M[l]['s']) - 3
DUR = TM[LANG]['frames'] / 30; TOT = len(M) and fr(TM[remap.master(TM)]['frames'] / 30) if False else TM[remap.master(TM)]['frames']; N = int(DUR * SR) + SR; t = np.arange(N) / SR
def lp(x, f): return np.fft.irfft(np.fft.rfft(x) / (1 + (np.fft.rfftfreq(len(x), 1 / SR) / f) ** 4), len(x)).astype(np.float32)
def grind(d=1.2):   # stone dragged on concrete: low gritty scrape
    n = int(d * SR); tt = np.arange(n) / SR; g = rng.standard_normal(n).astype(np.float32)
    s = lp(g, 700) * (0.6 + 0.4 * np.abs(np.sin(2 * np.pi * 9 * tt + 3 * np.sin(2 * np.pi * 1.3 * tt)))) * np.sin(np.pi * tt / d) ** 0.6
    return (s / (np.abs(s).max() + 1e-6) * 0.8).astype(np.float32)
def buzz(d):        # fluorescent hum 100 Hz + harmonics
    tt = np.arange(int(d * SR)) / SR; return (sum(np.sin(2 * np.pi * 100 * k * tt) / k for k in (1, 2, 3, 5)) * 0.18).astype(np.float32)
def clack():        # relay click of a flickering tube
    tt = np.arange(int(0.06 * SR)) / SR; return (rng.standard_normal(len(tt)) * np.exp(-tt * 120) * 0.7).astype(np.float32)
def slam():         # heavy steel door
    a = thunk(55, 0.9); out = np.zeros(len(a), np.float32); place(out, a, 0); place(out, crash(0.8) * 0.35, 0); place(out, clink() * 0.25, 0.02); return out
# ---------- music: playful music-box + plucked bass (cute), turns tense in the arena, warm lullaby at the end ----------
mus = np.zeros(N, np.float32)
t_ar = F(ls(6)); t_bed = F(ls(11))
mel = [72, 75, 79, 75, 74, 77, 80, 77, 72, 75, 79, 84, 83, 79, 75, 71]   # minor, music-box gone wrong
bed = np.zeros(N, np.float32)
for k, tk in enumerate(np.arange(0.2, t_ar, 0.25)):
    if k % 2 == 0: place(bed, pluck(midi(mel[(k // 2) % 16]), 0.6, 0.25) * 0.28, tk)
    if k % 4 == 0: place(bed, pluck(midi([48, 53, 55, 48][(k // 4) % 4]), 0.5, 0.4) * 0.3, tk)
drone = (np.sin(2 * np.pi * 55 * t) * 0.4 + np.sin(2 * np.pi * 55.5 * t) * 0.3) * np.clip((t - t_ar) / 0.3, 0, 1) * np.clip((F(ls(10)) - t) / 0.3, 0, 1)
for k, tk in enumerate(np.arange(t_ar, F(ls(10)), 0.6)): place(bed, drum('kick') * 0.35, tk)
lull = [75, 74, 72, 74, 75, 75, 75, 74, 74, 74, 75, 78, 78]
for k, tk in enumerate(np.arange(t_bed + 0.2, N / SR - 0.3, 0.42)): place(bed, pluck(midi(lull[k % 13]), 1.2, 0.2) * 0.3, tk)
for k, tk in enumerate(np.arange(F(ls(10)), t_bed, 0.3)): place(bed, pluck(midi([72, 76, 79][k % 3]), 0.4, 0.3) * 0.25, tk)
low = (np.sin(2 * np.pi * 46 * t) * 0.35 + np.sin(2 * np.pi * 46.7 * t) * 0.3 + lp(rng.standard_normal(N).astype(np.float32), 300) * 0.2) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.11 * t))
detune = np.zeros(N, np.float32); place(detune, (bed[:N] * 0.0), 0)
mus += (bed * 0.85 + drone + low * 0.8) * np.clip(t / 0.6, 0, 1)
# jump scares: 0.45 s of silence before each, then a hit
JSF = [c(0, 3) - 2, c(9, 1) - 3, TOT - 16]
for jf in JSF:
    tj = F(jf); gap = (t > tj - 0.45) & (t < tj + 0.6); mus[gap] *= 0.08
def giggle(d=1.2, f0=420):
    n = int(d * SR); tt = np.arange(n) / SR; env_ = (np.sin(2 * np.pi * 6.5 * tt) > 0.2).astype(np.float32) * np.sin(np.pi * tt / d)
    x = np.sin(2 * np.pi * np.cumsum(f0 + 60 * np.sin(2 * np.pi * 6.5 * tt)) / SR) + 0.3 * np.sin(4 * np.pi * np.cumsum(np.full(n, f0)) / SR)
    return lp((x * env_).astype(np.float32), 3000) * 0.5
def big_laugh(d=1.6): return giggle(d, 140) * 1.2
# ---------- sfx ----------
sfx = np.zeros(N, np.float32)
place(sfx, buzz(F(ls(1)) - 0.1) * 0.2, 0)
for k in range(5): place(sfx, boing() * 0.4, F(c(0, 1)) + k * 0.45)
place(sfx, ding() * 0.4, F(c(0, 3)))
place(sfx, tada() * 0.35, F(c(1, 1))); place(sfx, ting() * 0.4, F(c(1, 3)))
place(sfx, squeak() * 0.5, F(c(2, 2))); place(sfx, splat() * 0.35, F(c(2, 2)) + 0.3)
place(sfx, boing() * 0.4, F(c(3, 1))); place(sfx, giggle(1.4, 380) * 0.6, F(c(3, 2)))
place(sfx, sproing() * 0.4, F(c(4, 0))); place(sfx, giggle(1.8, 330) * 0.7, F(c(4, 2)) - 0.2)
place(sfx, zip_run() * 0.3, F(c(5, 1)) - 0.2); place(sfx, gulp() * 0.6, F(c(5, 1)) + 1.0); place(sfx, chomp() * 0.4, F(c(5, 2)))
place(sfx, thunk(50, 0.8) * 0.6, F(ls(6)) + 0.1); place(sfx, roar() * 0.7, F(c(6, 3)) - 0.05)
place(sfx, roar() * 0.8, F(ls(7)) + 0.05); place(sfx, sting() * 0.5, F(c(7, 1)))
place(sfx, big_laugh(1.8) * 0.8, F(c(8, 0)) + 0.2); place(sfx, big_laugh(1.4) * 0.7, F(c(8, 1))); place(sfx, snore() * 0.6, F(c(8, 2)) + 0.4)
place(sfx, pop() * 0.4, F(c(9, 0))); place(sfx, roar() * 0.8, F(c(9, 1)) - 0.05); place(sfx, whoosh(1.0) * 0.7, F(c(9, 2)) - 0.1); place(sfx, crash(1.0) * 0.6, F(c(9, 2))); place(sfx, big_laugh(1.4) * 0.6, F(c(9, 2)) + 0.3)
place(sfx, buzzer() * 0.3, F(ls(10))); 
for k in range(6): place(sfx, boing() * 0.35, F(ls(10)) + 0.2 + k * 0.4)
place(sfx, tada() * 0.4, F(c(10, 2)))
place(sfx, crickets(2.0) * 0.2, F(ls(11)) + 0.1)
def scare_hit():
    n = int(1.2 * SR); tt = np.arange(n) / SR
    x = (rng.standard_normal(n) * np.exp(-tt * 5) * 0.8 + np.sin(2 * np.pi * (900 - 500 * tt) * tt) * np.exp(-tt * 3) * 0.6 + np.sin(2 * np.pi * 55 * tt) * np.exp(-tt * 2) * 0.8)
    return np.tanh(2.5 * x).astype(np.float32)
for jf in JSF:
    place(sfx, scare_hit() * 1.0, F(jf)); place(sfx, screech() * 0.6, F(jf) + 0.02); place(sfx, sting() * 0.8, F(jf))
def wr(p, x): x = np.clip(x[: int(DUR * SR)], -1, 1); w = wave.open(p, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype(np.int16).tobytes()); w.close()
wr('music.wav', mus / (np.abs(mus).max() + 1e-6) * 0.8); wr('sfx.wav', sfx / (np.abs(sfx).max() + 1e-6) * 0.9); print('stems', LANG, DUR)
