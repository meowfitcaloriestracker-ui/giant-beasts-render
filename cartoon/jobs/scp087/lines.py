"""Per-line voice timing for one or more languages, no ASR needed.
usage: python3 lines.py            (run in the project folder)
needs: subs.json  {"th": [[["chunk text", ""], ...], ...one list per voice line], "en": [...]}  (chunks = the | pieces; {yellow} [red] highlights)
       vo_<lang>/ holding the TTS app's per-line files (01.wav 02.wav ... any depth; sorted by name)
writes: voice_<lang>.wav (lines joined with 0.18 s gaps), timings.json (line + chunk times in seconds, frames @30)"""
import subprocess, json, re, sys, itertools, os, glob
GAP = 0.18; SUBS = json.load(open("subs.json"))
def dur(p): return float(subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', p]))
def sil(p, n=-35, d=0.12):
    o = subprocess.run(['ffmpeg', '-nostats', '-i', p, '-af', f'silencedetect=n={n}dB:d={d}', '-f', 'null', '-'], capture_output=True, text=True).stderr
    return list(zip([float(x) for x in re.findall(r'silence_start: ([\d.]+)', o)], [float(x) for x in re.findall(r'silence_end: ([\d.]+)', o)]))
def plen(t): return len(re.sub(r'[\s{}\[\]…,./]', '', t)) or 1
out = {}
for L in [k for k in SUBS if not k.startswith('_')]:
    files = sorted(f for f in glob.glob(f"vo_{L}/**/*", recursive=True) if f.lower().endswith(('.wav', '.mp3', '.m4a')))
    assert len(files) == len(SUBS[L]), f"{L}: {len(files)} voice files but {len(SUBS[L])} lines in subs.json"
    t0 = 0; lines = []; cat = []
    gap = os.path.abspath(f"_gap_{L}.wav")
    sr = subprocess.check_output(['ffprobe', '-v', 'error', '-select_streams', 'a:0', '-show_entries', 'stream=sample_rate', '-of', 'csv=p=0', files[0]]).decode().strip()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'lavfi', '-i', f'anullsrc=r={sr}:cl=mono', '-t', str(GAP), gap])
    for i, p in enumerate(files):
        D = dur(p); S = sil(p)
        a = S[0][1] if S and S[0][0] < 0.05 else 0.0
        b = S[-1][0] if S and S[-1][1] > D - 0.05 else D
        inner = [x for x in S if x[0] > a + 0.05 and x[1] < b - 0.05]
        if len(inner) < len(SUBS[L][i]) - 1:   # TTS voices (Gemini) often run phrases together: listen for shorter, shallower pauses
            inner = [x for x in sil(p, -30, 0.07) if x[0] > a + 0.05 and x[1] < b - 0.05]
        ch = SUBS[L][i]; k = len(ch); w = [plen(c[0]) for c in ch]; tot = sum(w); acc = 0; exp = []
        for j in range(k - 1): acc += w[j]; exp.append(a + (b - a) * acc / tot)
        best = None
        for combo in itertools.combinations(inner, k - 1):   # pick the pauses closest to where each chunk should end, preferring long pauses
            sc = sum(abs((c[0] + c[1]) / 2 - e) for c, e in zip(combo, exp)) - 0.8 * sum(c[1] - c[0] for c in combo)
            if best is None or sc < best[0]: best = (sc, combo)
        if best is None and k > 1: print(f"!! {L} line {i+1}: only {len(inner)} pauses for {k} chunks -> merge chunks in subs.json to match the pauses")
        cuts = list(best[1]) if best else []
        st = [a] + [c[1] for c in cuts]; en = [c[0] for c in cuts] + [b]
        if len(st) < k: st, en, ch = [a], [b], [[' '.join(c[0] for c in ch), ' '.join(c[1] for c in ch)]]
        lines.append(dict(s=round(t0, 3), e=round(t0 + D, 3), chunks=[dict(s=round(t0 + s, 3), e=round(t0 + e, 3), top=c[0], bot=c[1]) for s, e, c in zip(st, en, ch)]))
        cat.append(f"file '{os.path.abspath(p)}'")
        if i < len(files) - 1: cat.append(f"file '{gap}'")
        t0 += D + (GAP if i < len(files) - 1 else 0)
    open(f"_cat_{L}.txt", 'w').write('\n'.join(cat))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f"_cat_{L}.txt", '-c:a', 'pcm_s16le', f"voice_{L}.wav"])
    out[L] = dict(total=round(t0, 3), frames=round(t0 * 30), lines=lines)
    json.dump(out, open("timings.json", 'w'), ensure_ascii=False, indent=1)
    print(L, out[L]['total'], 's', out[L]['frames'], 'frames')
    clean = lambda t: re.sub(r'[{}\[\]/]', '', t)[:22]
    for i, l in enumerate(lines): print('  %2d ' % (i + 1) + ' | '.join('%.2f-%.2f %s' % (c['s'], c['e'], clean(c['top'])) for c in l['chunks']))
