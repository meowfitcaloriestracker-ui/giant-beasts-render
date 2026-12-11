"""Word-level timing for captions -> words.json.   usage: python3 align.py   (in the project folder, after lines.py)
1) If faster-whisper + a model are available (user's PC: pip install faster-whisper), use real word timestamps per chunk.
2) Otherwise (no model download, e.g. the cloud workspace): syllable-onset alignment. Inside every chunk the loudness
   envelope is split into syllable nuclei (peaks); each word gets as many nuclei as it has spoken syllables, and the
   word boundary is put on the quietest point between its last nucleus and the next word's first one.
Spoken numbers are counted as said ("1853" -> หนึ่งพันแปดร้อยห้าสิบสาม / eighteen fifty-three)."""
import json, re, subprocess, sys, wave, numpy as np
from pythainlp.tokenize import word_tokenize, syllable_tokenize
from pythainlp.util import num_to_thaiword
tm = json.load(open('timings.json'))
def seg_words(t, th):
    out = []
    for m in re.finditer(r'\{([^}]*)\}|\[([^\]]*)\]|([^{\[]+)', t.replace('/', '')):
        txt, c = (m.group(1), 'y') if m.group(1) is not None else (m.group(2), 'r') if m.group(2) is not None else (m.group(3), 'w')
        toks = word_tokenize(txt, engine='newmm') if th else txt.split(' ')
        for k in toks:
            k = k.strip()
            if not k: continue
            if re.fullmatch(r'[,.!?…]+', k) and out: out[-1]['w'] += k; continue
            out.append(dict(w=k, c=c))
    return out
ONES = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split()
TENS = 'x x twenty thirty forty fifty sixty seventy eighty ninety'.split()
def en_num(n):
    if n < 20: return ONES[n]
    if n < 100: return TENS[n // 10] + ('' if n % 10 == 0 else '-' + ONES[n % 10])
    if 1100 <= n < 2000 and n % 100: return en_num(n // 100) + ' ' + en_num(n % 100)          # years: eighteen fifty-three
    if n < 1000: return ONES[n // 100] + ' hundred' + ('' if n % 100 == 0 else ' ' + en_num(n % 100))
    return en_num(n // 1000) + ' thousand' + ('' if n % 1000 == 0 else ' ' + en_num(n % 1000))
def sylls(w, th):
    if th:
        w = re.sub(r'\d+', lambda m: num_to_thaiword(int(m.group())), w); w = re.sub(r'[^฀-๿]', '', w).replace('ๆ', '')
        return max(1, len([s for s in syllable_tokenize(w, engine='dict') if s.strip()])) if w else 1
    w = re.sub(r'\d+', lambda m: en_num(int(m.group())), w.lower())
    n = sum(len(re.findall(r'[aeiouy]+', p)) - (1 if p.endswith('e') and len(re.findall(r'[aeiouy]+', p)) > 1 else 0) for p in re.split(r'[\s-]+', w) if p)
    return max(1, n)
def load(p):
    with wave.open(p) as f: sr = f.getframerate(); x = np.frombuffer(f.readframes(f.getnframes()), np.int16).astype(np.float32)
    if f.getnchannels() > 1: x = x.reshape(-1, f.getnchannels()).mean(1)
    return x / 32768, sr
def onset_align(x, sr, s, e, words, th):
    """word starts = dips in the loudness envelope, chosen by DP near the syllable-proportional estimate"""
    hop = int(sr * 0.01); seg = x[int(s * sr):int(e * sr)]
    if len(seg) < hop * 6 or len(words) < 2: return [s] + [None] * (len(words) - 1)
    env = np.sqrt(np.convolve(seg ** 2, np.ones(hop * 2) / (hop * 2), 'same')[::hop] + 1e-9)
    env = np.convolve(env, np.hanning(5) / np.hanning(5).sum(), 'same'); n = len(env); mx = env.max()
    on = np.where(env > 0.08 * mx)[0]; a0, a1 = (on[0], on[-1]) if len(on) else (0, n - 1)
    syl = [sylls(w['w'], th) for w in words]; cum = np.cumsum(syl); tot = cum[-1]; per = (a1 - a0) / tot
    exp = [a0 + (a1 - a0) * cum[k] / tot for k in range(len(words) - 1)]
    cand = []
    for i in range(max(a0 + 3, 2), min(a1 - 3, n - 2)):
        if env[i] <= env[i - 1] and env[i] <= env[i + 1]:
            depth = (min(env[max(0, i - 18):i].max(), env[i + 1:i + 19].max()) - env[i]) / mx
            if depth > 0.04: cand.append((i, depth))
    K = len(exp)
    if not cand: return [s] + [s + v * 0.01 for v in exp]
    def sc(j, c): return 1.6 * c[1] - abs(c[0] - exp[j]) / max(per * 1.3, 4)
    NEG = -1e9; best = [[NEG] * len(cand) for _ in range(K)]; back = [[-1] * len(cand) for _ in range(K)]
    for ci, c in enumerate(cand): best[0][ci] = sc(0, c)
    for j in range(1, K):
        for ci, c in enumerate(cand):
            for pi in range(ci):
                if best[j - 1][pi] > NEG and c[0] - cand[pi][0] >= 7 and best[j - 1][pi] + sc(j, c) > best[j][ci]: best[j][ci] = best[j - 1][pi] + sc(j, c); back[j][ci] = pi
    ci = int(np.argmax(best[K - 1]))
    if best[K - 1][ci] <= NEG / 2: return [s] + [s + v * 0.01 for v in exp]
    path = [ci]
    for j in range(K - 1, 0, -1): path.append(back[j][path[-1]])
    path = path[::-1]
    return [s] + [s + cand[p][0] * 0.01 for p in path]
def whisper_words(path, L):
    try:
        from faster_whisper import WhisperModel
        m = WhisperModel('small', device='auto', compute_type='int8')
        segs, _ = m.transcribe(path, language=L, word_timestamps=True)
        return [(w.start, w.end, w.word) for sg in segs for w in sg.words]
    except Exception as ex:
        print('whisper not available (' + type(ex).__name__ + ') -> onset alignment'); return None
out = {}
for L in tm:
    th = L == 'th'; x, sr = load(f'voice_{L}.wav'); ww = whisper_words(f'voice_{L}.wav', L) if '--whisper' in sys.argv else None
    chunks = [c for l in tm[L]['lines'] for c in l['chunks']]; res = []
    for c in chunks:
        words = seg_words(c['top'], th)
        if ww:   # map each script word to the whisper words inside the chunk by character position
            inside = [w for w in ww if w[0] >= c['s'] - 0.15 and w[1] <= c['e'] + 0.15]
            if inside:
                tot = sum(len(w['w']) for w in words); acc = 0; st = []
                for w in words:
                    pos = acc / tot; idx = min(len(inside) - 1, int(pos * len(inside))); st.append(max(c['s'], inside[idx][0])); acc += len(w['w'])
            else: st = onset_align(x, sr, c['s'], c['e'], words, th)
        else: st = onset_align(x, sr, c['s'], c['e'], words, th)
        if st is None or any(v is None for v in st):   # fallback: spread by syllables
            syl = [sylls(w['w'], th) for w in words]; cum = np.concatenate([[0], np.cumsum(syl)]); st = [c['s'] + (c['e'] - c['s']) * cum[k] / cum[-1] for k in range(len(words))]
        for k, w in enumerate(words): w['s'] = round(st[k], 3); w['e'] = round(st[k + 1] if k + 1 < len(words) else c['e'], 3)
        res.append(dict(s=c['s'], e=c['e'], words=words))
    out[L] = res; print(L, sum(len(r['words']) for r in res), 'words aligned')
json.dump(out, open('words.json', 'w'), ensure_ascii=False, indent=1)
