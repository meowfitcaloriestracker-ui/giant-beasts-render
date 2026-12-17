"""SCP-1048 stems: eerie drone bed + SFX. usage: python3 audio.py th|en  -> music.wav, sfx.wav (48 kHz mono float)"""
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
mel = [76, 75, 72, 71, 76, 75, 72, 68, 76, 75, 72, 71, 69, 68, 64, 63]
bed = np.zeros(N, np.float32)
for k, tk in enumerate(np.arange(0.3, N / SR - 0.3, 0.3)):
    if k % 2 == 0: place(bed, pluck(midi(mel[(k // 2) % 16]) * (1 + 0.004 * np.sin(k)), 0.7, 0.3) * 0.22, tk)
    if k % 8 == 0: place(bed, pluck(midi([45, 41, 43, 40][(k // 8) % 4]), 0.6, 0.8) * 0.35, tk)
t_pack = F(ls(4)); t_bed = F(ls(9))
pulse = np.zeros(N, np.float32)
for k, tk in enumerate(np.arange(t_pack, t_bed, 0.5)): place(pulse, drum('kick') * 0.3, tk)
low = (np.sin(2 * np.pi * 46 * t) * 0.35 + np.sin(2 * np.pi * 46.7 * t) * 0.3 + lp(rng.standard_normal(N).astype(np.float32), 300) * 0.25) * (0.7 + 0.3 * np.sin(2 * np.pi * 0.11 * t))
mus += (bed * 0.8 + pulse + low * 0.9) * np.clip(t / 0.6, 0, 1)
LNf = lambda l: fr(M[l]['e'])
JSF = [LNf(0) - 8, c(8, 1) - 1, TOT - 16]
for jf in JSF:
    tj = F(jf); gap = (t > tj - 0.45) & (t < tj + 0.6); mus[gap] *= 0.08
# ---------- sfx ----------
sfx = np.zeros(N, np.float32)
def drip():
    tt = np.arange(int(0.25 * SR)) / SR; return (np.sin(2 * np.pi * (1400 - 2600 * tt) * tt) * np.exp(-tt * 30) * 0.6).astype(np.float32)
def echo(x, d=0.28, g=0.45, n=4):
    out = np.zeros(len(x) + int(d * n * SR) + 1, np.float32)
    for k in range(n + 1): place(out, x * (g ** k), d * k)
    return out
def steps_echo(n, gap=0.5): 
    out = np.zeros(int((n * gap + 1.5) * SR), np.float32)
    for k in range(n): place(out, echo(stomp(0.3) * 0.8), k * gap + rng.random() * 0.03)
    return out
def waves(d):
    n = int(d * SR); tt = np.arange(n) / SR; x = lp(rng.standard_normal(n).astype(np.float32), 700) * (0.55 + 0.45 * np.sin(2 * np.pi * 0.13 * tt) ** 2)
    return x * 0.6
def groan(d=3.0, f0=38):
    n = int(d * SR); tt = np.arange(n) / SR; ph = 2 * np.pi * np.cumsum(f0 * (1 + 0.25 * np.sin(np.pi * tt / d)) + 2 * np.sin(2 * np.pi * 0.7 * tt)) / SR
    x = (np.sin(ph) * 0.7 + np.sin(2 * ph) * 0.35 + np.sin(3.01 * ph) * 0.2 + lp(rng.standard_normal(n).astype(np.float32), 300) * 0.2) * np.sin(np.pi * tt / d) ** 0.6
    return np.tanh(x.astype(np.float32) * 1.6) * 0.9
def ping():
    n = int(1.6 * SR); tt = np.arange(n) / SR; return (np.sin(2 * np.pi * 1250 * tt) * np.exp(-tt * 3) * 0.5).astype(np.float32)
def boomx(d=3.0):
    n = int(d * SR); tt = np.arange(n) / SR; x = (lp(rng.standard_normal(n).astype(np.float32), 400) * 1.4 + np.sin(2 * np.pi * (60 - 20 * tt) * tt) * 0.8) * np.exp(-tt * 1.6)
    return np.tanh(x * 2).astype(np.float32) * 0.9
def ding():
    out = np.zeros(int(1.6 * SR), np.float32); place(out, pluck(midi(79), 1.2, 0.1) * 0.6, 0); place(out, pluck(midi(74), 1.2, 0.1) * 0.6, 0.45); return out
def staticn(d):
    n = int(d * SR); return (rng.standard_normal(n).astype(np.float32) * 0.18 * (0.6 + 0.4 * np.sin(2 * np.pi * 13 * np.arange(n) / SR)))
def scratch(d=1.6):
    out = np.zeros(int(d * SR), np.float32)
    for k in range(int(d * 6)): n = int(0.09 * SR); tt = np.arange(n) / SR; place(out, lp(rng.standard_normal(n).astype(np.float32), 3000) * np.sin(np.pi * tt / 0.09) * 0.35, k / 6 + rng.random() * 0.04)
    return out
def run_steps(n, gap=0.17):
    out = np.zeros(int((n * gap + 1) * SR), np.float32)
    for k in range(n): place(out, stomp(0.25) * (0.5 + 0.3 * rng.random()), k * gap + rng.random() * 0.02)
    return out
def squelch(d=0.5):
    n = int(d * SR); t = np.arange(n) / SR; x = lp(rng.standard_normal(n).astype(np.float32), 900) * np.exp(-t * 5) * (0.6 + 0.4 * np.sin(2 * np.pi * 7 * t)); return x * 0.9
def itch(d=1.4):
    out = np.zeros(int(d * SR), np.float32)
    for k in range(int(d * 9)): m = int(0.06 * SR); tt = np.arange(m) / SR; place(out, lp(rng.standard_normal(m).astype(np.float32), 5000) * np.sin(np.pi * tt / 0.06) * 0.3, k / 9 + rng.random() * 0.02)
    return out
def crackle(d):
    n = int(d * SR); x = np.zeros(n, np.float32); idx = rng.integers(0, n, int(d * 60)); x[idx] = (rng.random(len(idx)) - 0.5) * 1.6; return lp(x, 4000) + lp(rng.standard_normal(n).astype(np.float32), 300) * 0.25
def shots(n=3, gap=0.18):
    out = np.zeros(int((n * gap + 1) * SR), np.float32)
    for k in range(n): place(out, crash(0.5) * 0.6, k * gap); place(out, boomx(0.6) * 0.5, k * gap)
    return out
def scribble(d=1.5):
    out = np.zeros(int(d * SR), np.float32)
    for k in range(int(d * 7)): m = int(0.1 * SR); tt = np.arange(m) / SR; place(out, lp(rng.standard_normal(m).astype(np.float32), 6000) * np.sin(np.pi * tt / 0.1) * 0.22, k / 7 + rng.random() * 0.03)
    return out
def laser(d):
    n = int(d * SR); t = np.arange(n) / SR; return (np.sin(2 * np.pi * 1800 * t + 3 * np.sin(2 * np.pi * 7 * t)) * 0.12 + lp(rng.standard_normal(n).astype(np.float32), 2500) * 0.08).astype(np.float32)
def musicbox(d, root=72):
    out = np.zeros(int(d * SR), np.float32); notes = [0, 4, 7, 12, 7, 4, 0, -1, 2, 5, 9, 5]
    for k in range(int(d / 0.32)): place(out, pluck(midi(root + notes[k % len(notes)]), 0.9, 0.1) * 0.35, k * 0.32 * (1 + 0.04 * (k % 3)))
    return out
def squeak():
    n = int(0.25 * SR); t = np.arange(n) / SR; return (np.sin(2 * np.pi * (900 + 600 * t / 0.25) * t) * np.exp(-t * 10) * 0.25).astype(np.float32)
def shriek(d):
    n = int(d * SR); t = np.arange(n) / SR; x = np.sin(2 * np.pi * (650 + 90 * np.sin(2 * np.pi * 6 * t)) * t) * 0.35 + lp(rng.standard_normal(n).astype(np.float32), 3500) * 0.25; return (x * np.minimum(1, t * 8) * np.minimum(1, (d - t) * 6)).astype(np.float32)
def metal(d=0.4):
    n = int(d * SR); t = np.arange(n) / SR; return ((np.sin(2 * np.pi * 420 * t) + 0.6 * np.sin(2 * np.pi * 1130 * t)) * np.exp(-t * 7) * 0.25).astype(np.float32)
# hook: creepy music box, squeaky wave, sting when the head tilts
place(sfx, musicbox(F(LNf(0)) - 0.2) * 0.55, 0.1); place(sfx, squeak() * 0.5, F(c(0, 0)) + 0.4); place(sfx, sting() * 0.45, F(c(0, 2)))
# name: music box continues, low groan on Keter
place(sfx, musicbox(F(ls(2)) - F(ls(1)), 74) * 0.4, F(ls(1))); place(sfx, groan(2.0, 34) * 0.35, F(c(1, 2)))
# size + cute: soft plush footsteps, squeaks
for k in range(8): place(sfx, squeak() * 0.25, F(ls(2)) + 0.4 + k * 0.4)
place(sfx, musicbox(F(ls(4)) - F(ls(3)), 76) * 0.35, F(ls(3)))
# friend: music box detunes, wet steps
place(sfx, musicbox(F(ls(5)) - F(ls(4)), 71) * 0.35, F(ls(4)))
for k in range(6): place(sfx, squelch(0.3) * 0.35, F(c(4, 1)) + k * 0.45)
place(sfx, sting() * 0.5, F(c(4, 2)))
# scientist: heartbeat, sting on "ears gone"
place(sfx, heart(5, 80) * 0.45, F(ls(5)) + 0.2); place(sfx, sting() * 0.5, F(c(5, 2)))
# scream: the ear bear shrieks
place(sfx, shriek(F(ls(7)) - F(c(6, 0)) - 0.2) * 0.55, F(c(6, 0)) + 0.05); place(sfx, crackle(1.2) * 0.4, F(c(6, 2)))
# squad: silence + dripping + groan
place(sfx, groan(3.0, 26) * 0.4, F(ls(7)) + 0.2)
for k in range(4): place(sfx, squelch(0.25) * 0.3, F(ls(7)) + 0.6 + k * 0.7)
# more: music box returns, one note per bear
place(sfx, musicbox(F(ls(9)) - F(ls(8)), 69) * 0.35, F(ls(8))); place(sfx, sting() * 0.35, F(c(8, 1))); place(sfx, sting() * 0.4, F(c(8, 1)) + 0.6)
# carver: pen scribble, metal clank when the scrap bear appears
place(sfx, scribble(F(ls(10)) - F(ls(9))) * 0.4, F(ls(9))); place(sfx, metal(0.6) * 0.7, F(c(9, 1)) - 0.1); place(sfx, metal(0.4) * 0.5, F(c(9, 1)) + 0.35)
# hiding: heartbeat, squeak in the dark
place(sfx, heart(6, 90) * 0.4, F(ls(10)) + 0.2); place(sfx, squeak() * 0.35, F(c(10, 2)))
# end: music box slows, squeak, heartbeat before the last scare
place(sfx, musicbox(F(LNf(11)) - F(ls(11)), 67) * 0.45, F(ls(11))); place(sfx, heart(5, 110) * 0.5, F(c(11, 2)))
def scare_hit():
    n = int(1.2 * SR); tt = np.arange(n) / SR
    x = (rng.standard_normal(n) * np.exp(-tt * 5) * 0.8 + np.sin(2 * np.pi * (900 - 500 * tt) * tt) * np.exp(-tt * 3) * 0.6 + np.sin(2 * np.pi * 55 * tt) * np.exp(-tt * 2) * 0.8)
    return np.tanh(2.5 * x).astype(np.float32)
for jf in JSF:
    place(sfx, scare_hit() * 1.0, F(jf)); place(sfx, screech() * 0.6, F(jf) + 0.02); place(sfx, sting() * 0.8, F(jf)); place(sfx, groan(1.4, 55) * 0.9, F(jf) + 0.02)
def wr(p, x): x = np.clip(x[: int(DUR * SR)], -1, 1); w = wave.open(p, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype(np.int16).tobytes()); w.close()
wr('music.wav', mus / (np.abs(mus).max() + 1e-6) * 0.8); wr('sfx.wav', sfx / (np.abs(sfx).max() + 1e-6) * 0.9); print('stems', LANG, DUR)
