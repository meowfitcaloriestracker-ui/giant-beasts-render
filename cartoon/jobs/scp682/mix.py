#!/usr/bin/env python3
"""Level-locked mix:  python3 mix.py voice.(mp3|wav) music.wav sfx.wav [--out mix_raw.wav] [--music-level 0.5] [--sfx-level 0.5]

- Voice is never changed.
- Music is set so its gated RMS = 50 % of the voice's gated RMS (-6.0 dB).
- SFX is set to the same 50 % target, then lowered further if needed so its peak <= 0.7 x voice peak.
- No ducking, no compression. Output length = voice length. finish.sh applies one linear gain + a peak limiter.
"""
import sys, subprocess, argparse, wave
import numpy as np
SR = 48000

def load(path):
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", path, "-ac", "1", "-ar", str(SR), "-f", "f32le", "-"], capture_output=True)
    if raw.returncode != 0 or not raw.stdout:
        sys.exit(f"mix.py: cannot read {path}: {raw.stderr.decode()[:200]}")
    return np.frombuffer(raw.stdout, np.float32).astype(np.float64)

def gated_rms(x, block=0.4, rel_gate_db=-20.0, abs_gate_db=-60.0):
    """RMS over 400 ms blocks, keeping blocks above an absolute gate and within rel_gate_db of the loudest-blocks mean
    (EBU-R128-style two-stage gate, without K-weighting)."""
    n = int(block * SR); hop = n // 4
    if len(x) < n: x = np.pad(x, (0, n - len(x)))
    ms = np.array([np.mean(x[i:i + n] ** 2) for i in range(0, len(x) - n + 1, hop)])
    ms = ms[ms > 10 ** (abs_gate_db / 10)]
    if not len(ms): return 0.0
    rel = np.mean(ms) * 10 ** (rel_gate_db / 10)
    ms = ms[ms > rel]
    return float(np.sqrt(np.mean(ms))) if len(ms) else 0.0

db = lambda r: 20 * np.log10(max(r, 1e-12))

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("voice"); ap.add_argument("music"); ap.add_argument("sfx")
    ap.add_argument("--out", default="mix_raw.wav"); ap.add_argument("--music-level", dest="ml", type=float, default=0.5); ap.add_argument("--sfx-level", dest="sl", type=float, default=0.5)
    a = ap.parse_args()
    v = load(a.voice); m = load(a.music); s = load(a.sfx); N = len(v)
    fit = lambda x: np.pad(x[:N], (0, max(0, N - len(x))))
    m, s = fit(m), fit(s)
    vr, vp = gated_rms(v), float(np.abs(v).max())
    if vr <= 0: sys.exit("mix.py: voice is silent - check the voice file")
    mr, sr_ = gated_rms(m), gated_rms(s)
    gm = a.ml * vr / mr if mr > 0 else 0.0
    gs = a.sl * vr / sr_ if sr_ > 0 else 0.0
    sp = float(np.abs(s).max())
    if sp * gs > 0.7 * vp: gs = 0.7 * vp / sp
    mix = v + m * gm + s * gs
    pk = float(np.abs(mix).max())
    if pk > 0.999: mix *= 0.999 / pk           # one linear gain only if the sum would clip (ratios unchanged)
    pcm = (np.clip(mix, -1, 1) * 32767).astype(np.int16)
    with wave.open(a.out, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes())
    print(f"voice  gated RMS {db(vr):6.1f} dBFS  peak {db(vp):6.1f} dBFS  ({N / SR:.2f} s)")
    print(f"music  {db(gated_rms(m * gm)) - db(vr):+5.1f} dB vs voice   (target {db(a.ml):+.1f})")
    print(f"sfx    {db(gated_rms(s * gs)) - db(vr):+5.1f} dB vs voice   peak {db(sp * gs) - db(vp):+.1f} dB vs voice peak (cap -3.1)")
    if pk > 0.999: print(f"note   whole mix scaled by {db(0.999 / pk):+.1f} dB to avoid clipping (ratios kept)")
    print("->", a.out)

if __name__ == "__main__": main()
