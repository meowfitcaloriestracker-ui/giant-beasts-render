"""SCP-3008 stems: eerie drone bed + SFX. usage: python3 audio.py th|en  -> music.wav, sfx.wav (48 kHz mono float)"""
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
t_pack = F(ls(7)); t_bed = F(ls(9))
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
# fluorescent hum while the lights are on
hum_spans = [(0, c(6, 2)), (ls(11), TOT)]
for a_, b_ in hum_spans: place(sfx, buzz(F(b_) - F(a_)) * 0.18, F(a_))
# hook: footsteps in, turn, the door is gone
place(sfx, steps_echo(4, 0.45) * 0.35, 0.1); place(sfx, whoosh(0.4) * 0.35, F(c(0, 1))); place(sfx, whoosh(0.5) * 0.5, F(c(0, 2) - 4)); place(sfx, boomx(2.0) * 0.6, F(c(0, 2) - 3)); place(sfx, sting() * 0.5, F(c(0, 2) - 2))
# name: low groan, sting on the title
place(sfx, groan(3.0, 30) * 0.45, F(ls(1)) + 0.2); place(sfx, sting() * 0.35, F(c(1, 1)))
# exterior: evening wind, car park, door chime, slip into the other world
place(sfx, waves(F(c(2, 1)) - F(ls(2))) * 0.3, F(ls(2))); place(sfx, ting() * 0.35, F(c(2, 1)) - 0.25); place(sfx, whoosh(0.6) * 0.5, F(c(2, 2)) - 0.1); place(sfx, boomx(2.5) * 0.6, F(c(2, 2)))
# aisles: lonely echoing steps
place(sfx, steps_echo(9, 0.55) * 0.3, F(ls(3)) + 0.2)
# lights: relay clacks on every switch
pat = [1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 1, 1, 1, 0, 1, 1, 1, 1]
for k in range(1, len(pat)):
    if pat[k] != pat[k - 1]: place(sfx, clack() * 0.6, F(c(4, 2) + k))
# staff: heavy slow steps, sting on "no face"
place(sfx, steps_echo(6, 0.7) * 0.45, F(ls(5)) + 0.2); place(sfx, sting() * 0.55, F(c(5, 3))); place(sfx, groan(2.2, 44) * 0.5, F(c(5, 3)) + 0.1)
# wander: steps around, then the lights die
place(sfx, steps_echo(7, 0.6) * 0.3, F(ls(6)) + 0.2); place(sfx, clack() * 0.8, F(c(6, 2))); place(sfx, clack() * 0.6, F(c(6, 2)) + 0.1); place(sfx, boomx(3.0) * 0.7, F(c(6, 2)) + 0.18)
# dark: heartbeat, announcement chime + static
place(sfx, heart(8, 96) * 0.55, F(ls(7)) + 0.1); place(sfx, ding() * 0.7, F(c(7, 2)) - 0.9); place(sfx, staticn(F(c(7, 3)) + 1.4 - F(c(7, 2))) * 0.5, F(c(7, 2)))
# hunt: running feet of the chase
place(sfx, run_steps(int((F(ls(9)) - F(ls(8))) / 0.17)) * 0.5, F(ls(8))); place(sfx, groan(2.0, 50) * 0.5, F(c(8, 0)))
# fort: low hiss of the lantern, distant groan outside
place(sfx, staticn(F(ls(10)) - F(ls(9))) * 0.12, F(ls(9))); place(sfx, groan(3.0, 28) * 0.35, F(c(9, 2)))
# journal: pen scratches
place(sfx, scratch(2.0) * 0.6, F(ls(10)) + 0.3); place(sfx, sting() * 0.35, F(c(10, 1)))
# end: hum back, heartbeat, flicker before the last scare
place(sfx, heart(6, 80) * 0.5, F(ls(11)) + 0.3)
for k in range(6): place(sfx, clack() * 0.5, F(LNf(11)) + k * 0.17)
def scare_hit():
    n = int(1.2 * SR); tt = np.arange(n) / SR
    x = (rng.standard_normal(n) * np.exp(-tt * 5) * 0.8 + np.sin(2 * np.pi * (900 - 500 * tt) * tt) * np.exp(-tt * 3) * 0.6 + np.sin(2 * np.pi * 55 * tt) * np.exp(-tt * 2) * 0.8)
    return np.tanh(2.5 * x).astype(np.float32)
for jf in JSF:
    place(sfx, scare_hit() * 1.0, F(jf)); place(sfx, screech() * 0.6, F(jf) + 0.02); place(sfx, sting() * 0.8, F(jf)); place(sfx, groan(1.4, 55) * 0.9, F(jf) + 0.02)
def wr(p, x): x = np.clip(x[: int(DUR * SR)], -1, 1); w = wave.open(p, 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype(np.int16).tobytes()); w.close()
wr('music.wav', mus / (np.abs(mus).max() + 1e-6) * 0.8); wr('sfx.wav', sfx / (np.abs(sfx).max() + 1e-6) * 0.9); print('stems', LANG, DUR)
