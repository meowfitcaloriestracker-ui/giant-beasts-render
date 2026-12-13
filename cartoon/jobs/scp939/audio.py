"""SCP-939 stems: eerie drone bed + SFX. usage: python3 audio.py th|en  -> music.wav, sfx.wav (48 kHz mono float)"""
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

def growl_long(d=2.0, f0=48):
    n = int(d * SR); tt = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(f0 + 8 * np.sin(2 * np.pi * 3 * tt) + 6 * rng.standard_normal(n) * 0.2) / SR
    x = (np.sign(np.sin(ph)) * 0.5 + np.sin(2 * ph) * 0.4) * (0.6 + 0.4 * np.abs(np.sin(2 * np.pi * 11 * tt))) * np.sin(np.pi * tt / d) ** 0.5
    return lp(x.astype(np.float32), 900) * 0.8
def click_breath(d=1.5):   # wet clicks + breathing from the dark
    out = np.zeros(int(d * SR), np.float32)
    for k in range(int(d * 7)): place(out, clack() * (0.3 + 0.4 * rng.random()), k / 7 + rng.random() * 0.05)
    tt = np.arange(len(out)) / SR; out += lp(rng.standard_normal(len(out)).astype(np.float32), 600) * 0.25 * np.sin(np.pi * tt / d) * (0.5 + 0.5 * np.sin(2 * np.pi * 0.8 * tt))
    return out
def heart(n=6, bpm=110):
    out = np.zeros(int((n * 60 / bpm + 0.5) * SR), np.float32)
    for k in range(n): place(out, thunk(45, 0.25) * 0.8, k * 60 / bpm); place(out, thunk(40, 0.2) * 0.5, k * 60 / bpm + 0.18)
    return out
# ---------- music: dark minor music-box + 46 Hz drone + pulse; silence before each jump scare ----------
mus = np.zeros(N, np.float32)
mel = [69, 72, 76, 72, 71, 74, 77, 74, 69, 72, 76, 81, 80, 76, 72, 68]
bed = np.zeros(N, np.float32)
for k, tk in enumerate(np.arange(0.3, N / SR - 0.3, 0.3)):
    if k % 2 == 0: place(bed, pluck(midi(mel[(k // 2) % 16]) * (1 + 0.004 * np.sin(k)), 0.7, 0.3) * 0.22, tk)
    if k % 8 == 0: place(bed, pluck(midi([45, 41, 43, 40][(k // 8) % 4]), 0.6, 0.8) * 0.35, tk)
t_pack = F(ls(3)); t_bed = F(ls(11))
pulse = np.zeros(N, np.float32)
for k, tk in enumerate(np.arange(t_pack, t_bed, 0.5)): place(pulse, drum('kick') * 0.3, tk)
low = (np.sin(2 * np.pi * 46 * t) * 0.35 + np.sin(2 * np.pi * 46.7 * t) * 0.3 + lp(rng.standard_normal(N).astype(np.float32), 300) * 0.25) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.11 * t))
mus += (bed * 0.8 + pulse + low * 0.9) * np.clip(t / 0.6, 0, 1)
JSF = [c(0, 3) + 4, c(8, 1) - 2, TOT - 16]
for jf in JSF:
    tj = F(jf); gap = (t > tj - 0.45) & (t < tj + 0.6); mus[gap] *= 0.08
# mimic voice moments: music almost silent so the voice from the dark carries
MIM = json.load(open('mimic/pad.json'))[LANG]; LL = TM[LANG]['lines']
T_M = [LL[0]['s'] + 0.15, LL[5]['s'] + 0.15, LL[11]['chunks'][-1]['e'] + 0.5]
for tm_, d in zip(T_M, MIM['m']): gap = (t > tm_ - 0.2) & (t < tm_ + d); mus[gap] *= 0.25
# ---------- sfx ----------
sfx = np.zeros(N, np.float32)
place(sfx, buzz(F(ls(1)) - 0.1) * 0.12, 0)
place(sfx, creak() * 0.5, 0.05); place(sfx, click_breath(2.5) * 0.6, F(c(0, 2)))
place(sfx, slam() * 0.7, F(ls(1)) + 0.05); place(sfx, growl_long(1.6) * 0.8, F(c(1, 3)) - 0.1); place(sfx, sting() * 0.5, F(c(1, 3)))
place(sfx, click_breath(2.0) * 0.5, F(ls(2)) + 0.3); place(sfx, hiss() * 0.5, F(c(2, 3)))
for k in range(14): place(sfx, stomp() * 0.25, F(ls(3)) + 0.15 + k * 0.28)
place(sfx, growl_long(2.2, 40) * 0.7, F(c(3, 2)) - 0.1)
place(sfx, growl_long(1.0, 60) * 0.6, F(c(4, 1)) - 0.15); place(sfx, whoosh(0.8) * 0.4, F(c(4, 1)))
place(sfx, ting() * 0.4, F(ls(6)) + 0.1); place(sfx, ding() * 0.3, F(c(6, 2)))
place(sfx, heart(8) * 0.7, F(ls(7)) + 0.1); place(sfx, click_breath(2.0) * 0.5, F(c(7, 1)))
place(sfx, heart(5, 140) * 0.7, F(ls(8)) + 0.05)
place(sfx, chomp() * 0.8, F(JSF[1]) + 0.12); place(sfx, crash(0.8) * 0.5, F(JSF[1]) + 0.15)
place(sfx, hiss() * 0.7, F(ls(9)) + 0.1); place(sfx, hiss() * 0.5, F(ls(9)) + 0.9); place(sfx, buzzer() * 0.3, F(c(9, 1)))
place(sfx, footsteps(8, 0.6, 0.5) * 0.4, F(ls(10)) + 0.2); place(sfx, growl_long(2.0, 44) * 0.6, F(c(10, 2)))
place(sfx, creak() * 0.5, F(ls(11)) + 0.1); place(sfx, click_breath(3.0) * 0.5, T_M[2] + MIM['m'][2] - 1.0)
def scare_hit():
    n = int(1.2 * SR); tt = np.arange(n) / SR
    x = (rng.standard_normal(n) * np.exp(-tt * 5) * 0.8 + np.sin(2 * np.pi * (900 - 500 * tt) * tt) * np.exp(-tt * 3) * 0.6 + np.sin(2 * np.pi * 55 * tt) * np.exp(-tt * 2) * 0.8)
    return np.tanh(2.5 * x).astype(np.float32)
for jf in JSF:
    place(sfx, scare_hit() * 1.0, F(jf)); place(sfx, screech() * 0.6, F(jf) + 0.02); place(sfx, sting() * 0.8, F(jf)); place(sfx, growl_long(1.0, 70) * 0.8, F(jf) + 0.05)
def wr(p, x): x = np.clip(x[: int(DUR * SR)], -1, 1); w = wave.open(p, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype(np.int16).tobytes()); w.close()
wr('music.wav', mus / (np.abs(mus).max() + 1e-6) * 0.8); wr('sfx.wav', sfx / (np.abs(sfx).max() + 1e-6) * 0.9); print('stems', LANG, DUR)
