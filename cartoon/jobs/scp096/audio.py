"""SCP-096 stems: eerie drone bed + SFX. usage: python3 audio.py th|en  -> music.wav, sfx.wav (48 kHz mono float)"""
import numpy as np, json, sys, wave
import remap
from sfxlib import *
LANG = sys.argv[1]; TM = json.load(open("timings.json")); MAP = remap.m2l(TM, remap.master(TM), LANG)
F = lambda f: MAP(f / 30)                       # master frame -> seconds in this language
M = TM[remap.master(TM)]['lines']; fr = lambda s: round(s * 30)
c = lambda l, k: fr(M[l]['chunks'][min(k, len(M[l]['chunks']) - 1)]['s'])
ls = lambda l: 0 if l == 0 else fr(M[l]['s']) - 3
DUR = TM[LANG]['frames'] / 30; N = int(DUR * SR) + SR; t = np.arange(N) / SR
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
end_m = F(c(11, 0)) - 0.05
drone = (np.sin(2 * np.pi * 55 * t) * 0.5 + np.sin(2 * np.pi * 55.6 * t) * 0.4 + np.sin(2 * np.pi * 82.4 * t) * 0.25) * (0.75 + 0.25 * np.sin(2 * np.pi * 0.11 * t))
air = lp(rng.standard_normal(N).astype(np.float32), 400) * 0.25
bed = drone + air
for k, tk in enumerate(np.arange(0.4, end_m, 2.4)):
    place(bed, drum('kick') * 0.5, tk); place(bed, drum('kick') * 0.3, tk + 0.32)
    if k % 2 == 0: place(bed, pluck(midi([69, 72, 68, 67][(k // 2) % 4]), 1.6, 0.2) * 0.35, tk + 1.2)
fade = np.minimum(np.clip((end_m - t) / 0.4, 0, 1), np.clip(t / 1.0, 0, 1))
mus += bed * fade
# light music box for the drawing beat, then stop for the reveal
mb0 = F(c(11, 0)); mb1 = F(c(12, 2)) - 0.1
for k, tk in enumerate(np.arange(mb0, mb1, 0.42)): place(mus, pluck(midi([76, 79, 83, 79, 76, 72][k % 6]), 0.5, 0.1) * 0.3, tk)
mus += np.clip((t - F(c(12, 2))) / 0.2, 0, 1) * np.sin(2 * np.pi * 41 * t) * 0.6
def scream(d=1.8):   # distorted wail (non-human), filtered
    n = int(d * SR); tt = np.arange(n) / SR; f0 = 520 + 180 * np.sin(2 * np.pi * 5.5 * tt) + 120 * tt
    x = np.sin(2 * np.pi * np.cumsum(f0) / SR) + 0.6 * np.sin(4 * np.pi * np.cumsum(f0) / SR) + 0.35 * rng.standard_normal(n)
    x = np.tanh(2.2 * x) * np.minimum(1, tt / 0.1) * np.minimum(1, (d - tt) / 0.4); return lp(x.astype(np.float32), 2600) * 0.6
# ---------- sfx ----------
sfx = np.zeros(N, np.float32)
place(sfx, buzz(F(ls(1))) * 0.45, 0)
for f in (10, 12, 13, 16): place(sfx, clack(), F(f))
place(sfx, sting() * 0.6, F(c(0, 1)))                                   # "if you see its face"
place(sfx, footsteps(6, 0.5, 0.35) * 0.45, F(ls(1)) + 0.2)
place(sfx, ting() * 0.5, F(c(1, 1)))                                    # name reveal
place(sfx, whoosh(0.5) * 0.4, F(c(2, 0)))
for k in range(8): place(sfx, footsteps(1, 0.6, 0.2) * 0.35, F(ls(3)) + 0.3 + k * 0.85)   # pacing
for k in range(3): place(sfx, thunk(70, 0.4) * 0.5, F(c(4, 1 + k)))      # signs light up
place(sfx, sting() * 0.8, F(c(5, 0)))                                   # sees the face (photo)
place(sfx, scream(F(ls(7)) - F(c(6, 1)) - 0.2) * 0.9, F(c(6, 1)))       # screaming
place(sfx, whoosh(0.7) * 0.7, F(ls(7))); place(sfx, footsteps(14, 0.22, 0.5) * 0.6, F(ls(7)) + 0.2)
place(sfx, footsteps(10, 0.22, 0.5) * 0.6, F(ls(8)))
place(sfx, crash(1.2) * 1.0, F(ls(8) + 18)); place(sfx, thunk(45, 0.9) * 0.9, F(ls(8) + 18))   # wall bursts
place(sfx, slam() * 0.5, F(ls(9)))
place(sfx, scrape(0.5) * 0.4, F(c(9, 3)) - 0.1); place(sfx, sting() * 0.4, F(c(9, 3)))          # bag on
place(sfx, whoosh(0.4) * 0.4, F(ls(10)))
place(sfx, ding() * 0.4, F(c(11, 2)))                                   # "don't count"
place(sfx, sting() * 1.1, F(c(12, 2)) - 0.05); place(sfx, scream(0.9) * 0.7, F(c(12, 2)))       # reveal
def wr(p, x): x = np.clip(x[: int(DUR * SR)], -1, 1); w = wave.open(p, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype(np.int16).tobytes()); w.close()
wr('music.wav', mus / (np.abs(mus).max() + 1e-6) * 0.8); wr('sfx.wav', sfx / (np.abs(sfx).max() + 1e-6) * 0.9); print('stems', LANG, DUR)
