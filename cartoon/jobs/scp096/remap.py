"""Master-timeline <-> other-language timeline. Picture is rendered ONCE on the master (longest) voice; other languages pick master frames.
Anchors: line starts/ends + chunk starts. Lines with equal chunk counts pair chunk-by-chunk; otherwise list pairs in
subs.json "_anchors": {"en": {"3": [[1, 2]]}}  = line 3 (1-based): master chunk 1 start <-> en chunk 2 start (0-based chunk indices)."""
import json, numpy as np
def anchors(tm, M, L, subs=None):
    subs = subs or json.load(open('subs.json')); manual = subs.get('_anchors', {}).get(L, {})
    A = [(0.0, 0.0), (tm[M]['total'], tm[L]['total'])]
    for i, (lm, ll) in enumerate(zip(tm[M]['lines'], tm[L]['lines'])):
        A += [(lm['s'], ll['s']), (lm['e'], ll['e'])]
        pairs = manual.get(str(i + 1)) or ([(k, k) for k in range(1, len(lm['chunks']))] if len(lm['chunks']) == len(ll['chunks']) else [])
        A += [(lm['chunks'][a]['s'], ll['chunks'][b]['s']) for a, b in pairs]
    A = sorted(set(A)); return np.array([a for a, _ in A]), np.array([b for _, b in A])
def m2l(tm, M, L):
    if L == M: return lambda t: t
    a, b = anchors(tm, M, L); return lambda t: float(np.interp(t, a, b))
def l2m(tm, M, L):
    if L == M: return lambda t: t
    a, b = anchors(tm, M, L); return lambda t: float(np.interp(t, b, a))
import os
def master(tm): return os.environ.get('MASTER') or max(tm, key=lambda k: tm[k]['total'])
