"""SCP-682 stems: eerie drone bed + SFX. usage: python3 audio.py th|en  -> music.wav, sfx.wav (48 kHz mono float)"""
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
# ---------- music: low drone + heartbeat; stops at the twist (line 12), sub drone remains ----------
mus = np.zeros(N, np.float32)
end_m = F(c(12, 0)) - 0.05
drone = (np.sin(2 * np.pi * 55 * t) * 0.5 + np.sin(2 * np.pi * 55.6 * t) * 0.4 + np.sin(2 * np.pi * 82.4 * t) * 0.25) * (0.75 + 0.25 * np.sin(2 * np.pi * 0.11 * t))
air = lp(rng.standard_normal(N).astype(np.float32), 400) * 0.25
bed = drone + air
for k, tk in enumerate(np.arange(0.4, end_m, 2.4)):
    place(bed, drum('kick') * 0.5, tk); place(bed, drum('kick') * 0.3, tk + 0.32)
    if k % 2 == 0: place(bed, pluck(midi([69, 72, 68, 67][(k // 2) % 4]), 1.6, 0.2) * 0.35, tk + 1.2)
fade = np.minimum(np.clip((end_m - t) / 0.4, 0, 1), np.clip(t / 1.0, 0, 1))
mus += bed * fade
mus += np.clip((t - F(c(12, 2))) / 0.2, 0, 1) * np.sin(2 * np.pi * 41 * t) * 0.6
def scream(d=1.8):   # distorted wail (non-human), filtered
    n = int(d * SR); tt = np.arange(n) / SR; f0 = 520 + 180 * np.sin(2 * np.pi * 5.5 * tt) + 120 * tt
    x = np.sin(2 * np.pi * np.cumsum(f0) / SR) + 0.6 * np.sin(4 * np.pi * np.cumsum(f0) / SR) + 0.35 * rng.standard_normal(n)
    x = np.tanh(2.2 * x) * np.minimum(1, tt / 0.1) * np.minimum(1, (d - tt) / 0.4); return lp(x.astype(np.float32), 2600) * 0.6
# ---------- sfx ----------
sfx = np.zeros(N, np.float32)
def bubbles(d):     # acid bubbling: random soft pops over low hiss
    n = int(d * SR); out = lp(rng.standard_normal(n).astype(np.float32), 500) * 0.15
    for k in range(int(d * 9)): place(out, pop() * (0.15 + 0.2 * rng.random()), rng.random() * d)
    return out
for l0, l1 in ((0, 1), (9, 13)): place(sfx, bubbles(F(ls(l1) if l1 < 13 else TOT) - F(ls(l0))) * 0.6, F(ls(l0)))
place(sfx, roar() * 0.9, F(c(0, 3)) - 0.1)                               # rises from the acid
place(sfx, ting() * 0.5, F(c(1, 0)))                                     # door stencil
place(sfx, roar() * 1.0, F(c(1, 3)) - 0.1)                               # maximum danger
for k in range(6): place(sfx, stomp() * 0.5, F(ls(2)) + 0.4 + k * 0.8)   # walking
place(sfx, whoosh(0.5) * 0.4, F(c(2, 1)))
place(sfx, growl() * 0.6, F(c(3, 0))); place(sfx, roar() * 0.9, F(c(3, 3)) - 0.1)
place(sfx, splat() * 0.7, F(c(4, 1)) - 0.1); place(sfx, rumble(1.0) * 0.5, F(c(4, 3)) - 0.1); place(sfx, roar_small() * 0.7, F(c(4, 3)) + 0.3)
for k in range(10): place(sfx, snap() * 0.5, F(c(5, 1)) - 0.05 + k * 0.07)   # gunfire
place(sfx, crash(1.2) * 0.9, F(c(5, 2)) - 0.05); place(sfx, thunk(40, 1.0) * 0.9, F(c(5, 2)) - 0.05)
place(sfx, rumble(1.2) * 0.6, F(c(5, 3)) - 0.05); place(sfx, hiss() * 0.4, F(c(5, 3)))
for k in range(4): place(sfx, scrape(0.25) * 0.4, F(c(6, 2)) + k * 0.3)  # spikes grow
place(sfx, growl() * 0.7, F(c(6, 3)))
place(sfx, footsteps(8, 0.2, 0.5) * 0.5, F(ls(7)) + 0.1)
place(sfx, crash(1.0) * 0.9, F(c(7, 1)) - 0.1); place(sfx, roar() * 0.9, F(c(7, 2)) - 0.1)
place(sfx, crash(1.3) * 1.0, F(ls(8) + 10)); place(sfx, thunk(45, 0.9) * 0.9, F(ls(8) + 10)); place(sfx, roar() * 0.8, F(ls(8) + 14))
place(sfx, buzzer() * 0.35, F(c(8, 2))); place(sfx, footsteps(10, 0.22, 0.5) * 0.5, F(c(8, 2)))
place(sfx, splash() * 0.6, F(ls(9)) + 0.2)
place(sfx, ding() * 0.3, F(c(10, 0)))
place(sfx, sting() * 0.7, F(c(10, 1)))
place(sfx, gulp() * 0.5, F(c(11, 1)))
place(sfx, sting() * 1.1, F(c(12, 2)) - 0.05); place(sfx, roar() * 1.0, F(c(12, 2)))
def wr(p, x): x = np.clip(x[: int(DUR * SR)], -1, 1); w = wave.open(p, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype(np.int16).tobytes()); w.close()
wr('music.wav', mus / (np.abs(mus).max() + 1e-6) * 0.8); wr('sfx.wav', sfx / (np.abs(sfx).max() + 1e-6) * 0.9); print('stems', LANG, DUR)
