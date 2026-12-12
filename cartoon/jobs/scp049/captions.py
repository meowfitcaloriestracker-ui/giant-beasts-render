"""Word-by-word pop captions burned in (1-3 words, big white + black outline, a bit below centre, {yellow} [red] highlights)
+ phrase-level SRT per language (single language only, as the user wants).  usage: python3 captions.py <slug>   (in the project folder)
Thai words: pythainlp (pip install pythainlp). Word times are spread over each chunk by length (digits count as spoken numbers)."""
import json, re, sys
from pythainlp.tokenize import word_tokenize
import os
WJ = json.load(open("words.json")) if os.path.exists("words.json") else {}   # exact word times from align.py
WIDE = bool(os.environ.get("WIDE"))   # 16:9 long-form: 1920x1080, captions bottom-centre, smaller
P = "."; SLUG = sys.argv[1] if len(sys.argv) > 1 else "clip"; tm = json.load(open("timings.json"))
COL = {'w': r'\c&HFFFFFF&', 'y': r'\c&H2CD9FF&', 'r': r'\c&H3A4AFF&'}
def segs(t):  # -> [(text, colour)]
    out = []
    for m in re.finditer(r'\{([^}]*)\}|\[([^\]]*)\]|([^{\[]+)', t.replace('/', '')):
        if m.group(1) is not None: out.append((m.group(1), 'y'))
        elif m.group(2) is not None: out.append((m.group(2), 'r'))
        else: out.append((m.group(3), 'w'))
    return out
def words(t, th):
    W = []
    for txt, c in segs(t):
        toks = [x for x in (word_tokenize(txt, engine='newmm') if th else txt.split(' ')) if x.strip()] if txt.strip() else []
        for k in toks: W.append([k.strip(), c])
    return W
def weight(w, th):
    d = len(re.findall(r'\d', w)); base = len(re.sub(r'[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e0-9]', '', w))
    return max(1, base + d * (3 if th else 3.5)) + (0 if th else 2)
ts_ass = lambda x: f"{int(x // 3600)}:{int(x % 3600 // 60):02d}:{x % 60:05.2f}"
ts_srt = lambda x: f"{int(x // 3600):02d}:{int(x % 3600 // 60):02d}:{int(x % 60):02d},{int(round((x % 1) * 1000)) % 1000:03d}"
plain = lambda t: re.sub(r'[{}\[\]/]', '', t)
for L in tm:
    th = L == 'th'; MAXC = (16 if th else 20) if WIDE else (11 if th else 13)
    ch = [c for l in tm[L]['lines'] for c in l['chunks']]; ev = []
    for i, c in enumerate(ch):
        W = [[x['w'], x['c'], x['s']] for x in WJ[L][i]['words']] if L in WJ else words(c['top'], th)
        groups, cur, n = [], [], 0          # 1-3 words, max ~MAXC visible chars
        for w in W:
            if re.fullmatch(r'[,.!?…]+', w[0]) and cur: cur.append(w); continue
            wl = len(re.sub(r'[\u0e31\u0e34-\u0e3a\u0e47-\u0e4e]', '', w[0]))
            if cur and (n + wl > MAXC or len(cur) == 3): groups.append(cur); cur, n = [], 0
            cur.append(w); n += wl
        if cur: groups.append(cur)
        tot = sum(weight(w[0], th) for g in groups for w in g); t = c['s']; dur = c['e'] - c['s']
        end = c['e'] + 0.1
        if i + 1 < len(ch) and ch[i + 1]['s'] - c['e'] < 0.3: end = ch[i + 1]['s']
        for k, g in enumerate(groups):
            d = dur * sum(weight(w[0], th) for w in g) / tot
            if L in WJ: t = g[0][2]; d = (groups[k + 1][0][2] - t) if k < len(groups) - 1 else (end - t)
            e = t + d if k < len(groups) - 1 else end
            sep = '' if th else ' '
            txt = ''.join(('' if (j == 0 or re.fullmatch(r'[,.!?…]+', w[0])) else (' ' if (not th or re.search(r'[0-9A-Za-z]', w[0] + g[j - 1][0])) else '')) + '{' + COL[w[1]] + '}' + w[0] for j, w in enumerate(g))
            if not th: txt = txt.upper() if False else txt
            ev.append((t, min(e, tm[L]['total']), txt)); t += d
    font, size = ('Kanit ExtraBold', 118) if th else ('Kanit ExtraBold', 112)
    if WIDE: size = 86 if th else 80
    hdr = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {1920 if WIDE else 1080}
PlayResY: {1080 if WIDE else 1920}
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Pop,{font},{size},&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,0,0,0,0,100,100,0,0,1,{8 if WIDE else 11},{4 if WIDE else 5},5,40,40,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    POS = '960,955' if WIDE else '540,1180'
    rows = [f"Dialogue: 0,{ts_ass(s)},{ts_ass(e)},Pop,,0,0,0,,{{\\an5\\pos({POS})\\fscx70\\fscy70\\t(0,70,\\fscx108\\fscy108)\\t(70,140,\\fscx100\\fscy100)}}{x}" for s, e, x in ev]
    open(f"{P}/subs_{L}.ass", 'w').write(hdr + '\n'.join(rows) + '\n')
    srt = []  # SRT stays phrase-level (easier to read on YouTube CC)
    for k, c in enumerate(ch):
        e = ch[k + 1]['s'] if k + 1 < len(ch) and ch[k + 1]['s'] - c['e'] < 0.3 else c['e'] + 0.1
        srt.append(f"{k + 1}\n{ts_srt(c['s'])} --> {ts_srt(e)}\n{plain(c['top'])}\n")
    open(f"out/{SLUG}_{L.upper()}.{L}.srt", 'w').write('\n'.join(srt))
    print(L, len(ev), 'word groups')
