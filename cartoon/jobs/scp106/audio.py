"""SCP-106 stems: eerie drone bed + SFX. usage: python3 audio.py th|en  -> music.wav, sfx.wav (48 kHz mono float)"""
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
# ---------- music: low drone + slow heartbeat + music-box notes; stops at the twist hit (line 11 chunk 3) ----------
mus = np.zeros(N, np.float32)
end_m = F(c(11, 3)) - 0.05
drone = (np.sin(2 * np.pi * 49 * t) * 0.5 + np.sin(2 * np.pi * 49.5 * t) * 0.4 + np.sin(2 * np.pi * 73.4 * t) * 0.22) * (0.75 + 0.25 * np.sin(2 * np.pi * 0.09 * t))
air = lp(rng.standard_normal(N).astype(np.float32), 380) * 0.25
bed = drone + air
for k, tk in enumerate(np.arange(0.4, end_m, 2.2)):
    place(bed, drum('kick') * 0.45, tk); place(bed, drum('kick') * 0.28, tk + 0.3)
    if k % 2 == 1: place(bed, pluck(midi([76, 75, 71, 72][(k // 2) % 4]), 1.8, 0.25) * 0.3, tk + 1.1)
fade = np.minimum(np.clip((end_m - t) / 0.3, 0, 1), np.clip(t / 1.0, 0, 1))
mus += bed * fade
mus += np.clip((t - F(c(11, 3))) / 0.2, 0, 1) * np.sin(2 * np.pi * 38 * t) * 0.6
def ooze(d=1.0):    # wet sticky goo: low filtered noise + bubbly pops
    n = int(d * SR); tt = np.arange(n) / SR; x = lp(rng.standard_normal(n).astype(np.float32), 300) * (0.5 + 0.5 * np.abs(np.sin(2 * np.pi * 3 * tt))) * np.sin(np.pi * tt / d) ** 0.5
    for k in range(int(d * 6)): place(x, pop() * 0.25, rng.random() * d * 0.9)
    return (x / (np.abs(x).max() + 1e-6) * 0.8).astype(np.float32)
def rasp(d=1.4):    # old man's slow rattling breath / chuckle
    n = int(d * SR); tt = np.arange(n) / SR; x = lp(rng.standard_normal(n).astype(np.float32), 900) * (0.5 + 0.5 * np.sin(2 * np.pi * 7 * tt) ** 2) * np.sin(np.pi * tt / d)
    return (x / (np.abs(x).max() + 1e-6) * 0.7).astype(np.float32)
def scream(d=1.4):  # human scream, distant and filtered
    n = int(d * SR); tt = np.arange(n) / SR; f0 = 640 + 90 * np.sin(2 * np.pi * 6 * tt) - 140 * tt
    x = np.sin(2 * np.pi * np.cumsum(f0) / SR) + 0.5 * np.sin(4 * np.pi * np.cumsum(f0) / SR) + 0.25 * rng.standard_normal(n)
    x = np.tanh(1.8 * x) * np.minimum(1, tt / 0.08) * np.minimum(1, (d - tt) / 0.4); return lp(x.astype(np.float32), 3000) * 0.6
# ---------- sfx ----------
sfx = np.zeros(N, np.float32)
place(sfx, buzz(F(ls(1)) - 0.1) * 0.25, 0)                               # hall tubes hum
place(sfx, ooze(1.2) * 0.8, F(0) + 0.1); place(sfx, creak() * 0.4, F(c(0, 1)))      # wall melts, he steps out
place(sfx, rasp(1.2) * 0.6, F(c(0, 2))); place(sfx, ooze(0.8) * 0.7, F(c(0, 3)) - 0.1)
place(sfx, ting() * 0.35, F(c(1, 0))); place(sfx, rasp(1.0) * 0.7, F(c(1, 3)) - 0.1)
place(sfx, ooze(1.4) * 0.4, F(c(2, 1)))
place(sfx, scrape(0.4) * 0.5, F(c(3, 1))); place(sfx, creak() * 0.6, F(c(3, 2))); place(sfx, crash(0.9) * 0.6, F(c(3, 3))); place(sfx, rumble(0.8) * 0.4, F(c(3, 3)))
place(sfx, ooze(1.4) * 0.8, F(c(4, 0)) + 0.1); place(sfx, ooze(1.0) * 0.7, F(c(4, 1)) - 0.1); place(sfx, footsteps(4, 0.45, 0.4) * 0.45, F(c(4, 1)) + 0.4)
place(sfx, whoosh(0.8) * 0.6, F(c(5, 1)) - 0.25); place(sfx, sting() * 0.5, F(c(5, 1)))
place(sfx, footsteps(6, 0.5, 0.3) * 0.4, F(ls(6)) + 0.2); place(sfx, rasp(1.2) * 0.6, F(c(6, 2))); place(sfx, sting() * 0.5, F(c(6, 3)) - 0.05)
place(sfx, footsteps(8, 0.55, 0.4) * 0.5, F(ls(7)) + 0.2); place(sfx, rasp(1.6) * 0.8, F(c(7, 3)) - 0.1)
place(sfx, creak() * 0.3, F(c(8, 1)))
place(sfx, thunk(50, 0.9) * 0.7, F(c(9, 1))); place(sfx, thunk(45, 0.9) * 0.6, F(c(9, 1)) + 0.35); place(sfx, thunk(40, 0.9) * 0.5, F(c(9, 1)) + 0.7)
place(sfx, ooze(1.0) * 0.7, F(c(10, 0)))
place(sfx, buzzer() * 0.35, F(c(10, 1)) - 0.05)
place(sfx, scream(1.3) * 0.7, F(c(10, 2)) - 0.05); place(sfx, ooze(0.8) * 0.6, F(c(10, 3)))
place(sfx, crickets(2.0) * 0.25 if callable(crickets) else np.zeros(1, np.float32), F(ls(11)) + 0.1)
place(sfx, ooze(1.6) * 0.6, F(c(11, 1)))
place(sfx, sting() * 1.1, F(c(11, 3)) - 0.05); place(sfx, rasp(1.6) * 0.8, F(c(11, 3)) + 0.2)
def wr(p, x): x = np.clip(x[: int(DUR * SR)], -1, 1); w = wave.open(p, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype(np.int16).tobytes()); w.close()
wr('music.wav', mus / (np.abs(mus).max() + 1e-6) * 0.8); wr('sfx.wav', sfx / (np.abs(sfx).max() + 1e-6) * 0.9); print('stems', LANG, DUR)
