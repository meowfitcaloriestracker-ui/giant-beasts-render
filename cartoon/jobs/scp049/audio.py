"""SCP-049 stems: eerie drone bed + SFX. usage: python3 audio.py th|en  -> music.wav, sfx.wav (48 kHz mono float)"""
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
# ---------- music: dark harpsichord-like plucks over a low drone; stops at the twist hit (line 11 chunk 3) ----------
mus = np.zeros(N, np.float32)
end_m = F(c(11, 3)) - 0.05
drone = (np.sin(2 * np.pi * 55 * t) * 0.45 + np.sin(2 * np.pi * 55.4 * t) * 0.35 + np.sin(2 * np.pi * 82.4 * t) * 0.2) * (0.75 + 0.25 * np.sin(2 * np.pi * 0.07 * t))
bed = drone + lp(rng.standard_normal(N).astype(np.float32), 400) * 0.2
mel = [69, 72, 76, 75, 72, 69, 68, 71]
for k, tk in enumerate(np.arange(0.5, end_m, 0.55)):
    place(bed, pluck(midi(mel[k % 8]), 0.9, 0.2) * 0.22, tk)
    if k % 4 == 0: place(bed, drum('kick') * 0.35, tk)
fade = np.minimum(np.clip((end_m - t) / 0.3, 0, 1), np.clip(t / 1.0, 0, 1))
mus += bed * fade
mus += np.clip((t - F(c(11, 3))) / 0.2, 0, 1) * np.sin(2 * np.pi * 41 * t) * 0.6
def beep(d=0.12, f0=1000):
    n = int(d * SR); tt = np.arange(n) / SR; return (np.sin(2 * np.pi * f0 * tt) * np.minimum(1, (d - tt) / 0.02) * 0.5).astype(np.float32)
def flat(d=2.0):
    n = int(d * SR); tt = np.arange(n) / SR; return (np.sin(2 * np.pi * 1000 * tt) * np.minimum(1, (d - tt) / 0.3) * 0.45).astype(np.float32)
def breath(d=1.2):
    n = int(d * SR); tt = np.arange(n) / SR; x = lp(rng.standard_normal(n).astype(np.float32), 700) * np.sin(np.pi * tt / d); return (x / (np.abs(x).max() + 1e-6) * 0.6).astype(np.float32)
def groan(d=1.6):
    n = int(d * SR); tt = np.arange(n) / SR; f0 = 95 + 20 * np.sin(2 * np.pi * 2.5 * tt) - 15 * tt
    x = np.tanh(2.2 * (np.sin(2 * np.pi * np.cumsum(f0) / SR) + 0.4 * rng.standard_normal(n))) * np.sin(np.pi * tt / d); return lp(x.astype(np.float32), 900) * 0.6
# ---------- sfx ----------
sfx = np.zeros(N, np.float32)
place(sfx, buzz(F(ls(1)) - 0.1) * 0.25, 0)
place(sfx, footsteps(4, 0.5, 0.35) * 0.4, 0.2); place(sfx, breath(1.0) * 0.5, F(c(0, 1)) - 0.2)
place(sfx, thunk(70, 0.6) * 0.6, F(c(0, 3)) + 0.1); place(sfx, sting() * 0.5, F(c(0, 3)) - 0.05)
place(sfx, ting() * 0.35, F(c(1, 1))); place(sfx, slide_up() * 0.3, F(c(1, 2)))
place(sfx, creak() * 0.35, F(c(2, 2))); place(sfx, sting() * 0.35, F(c(2, 3)))
place(sfx, breath(1.0) * 0.4, F(c(3, 2)))
place(sfx, rumble(1.0) * 0.3, F(c(4, 1))); place(sfx, sting() * 0.4, F(c(4, 3)))
place(sfx, breath(1.4) * 0.5, F(c(5, 2)) - 0.1)
for k in range(int((F(c(6, 2)) - F(ls(6))) / 0.8)): place(sfx, beep() * 0.35, F(ls(6)) + 0.2 + k * 0.8)
place(sfx, flat(2.2) * 0.55, F(c(6, 2))); place(sfx, thunk(60, 0.6) * 0.5, F(c(6, 2)) + 0.15)
place(sfx, creak() * 0.5, F(c(7, 0)) + 0.2); place(sfx, scrape(0.6) * 0.4, F(c(7, 1))); place(sfx, scrape(0.5) * 0.35, F(c(7, 1)) + 0.8)
place(sfx, creak() * 0.6, F(c(8, 0)) + 0.2); place(sfx, groan(1.6) * 0.8, F(c(8, 2)) - 0.1)
place(sfx, sting() * 0.6, F(c(9, 2)) - 0.05)
place(sfx, groan(1.4) * 0.6, F(c(10, 2)))
place(sfx, crickets(2.2) * 0.25, F(ls(11)) + 0.1); place(sfx, footsteps(2, 0.6, 0.3) * 0.35, F(ls(11)) + 0.4)
place(sfx, sting() * 1.1, F(c(11, 3)) - 0.05); place(sfx, breath(1.6) * 0.8, F(c(11, 3)) + 0.2)
def wr(p, x): x = np.clip(x[: int(DUR * SR)], -1, 1); w = wave.open(p, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype(np.int16).tobytes()); w.close()
wr('music.wav', mus / (np.abs(mus).max() + 1e-6) * 0.8); wr('sfx.wav', sfx / (np.abs(sfx).max() + 1e-6) * 0.9); print('stems', LANG, DUR)
