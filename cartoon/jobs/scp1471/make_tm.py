import json, sys
T = json.load(open('timings.json'))[sys.argv[1] if len(sys.argv) > 1 else 'th']
fr = lambda s: round(s * 30)
CH = [[[fr(c['s']), fr(c['e'])] for c in l['chunks']] for l in T['lines']]
LN = [[fr(l['s']), fr(l['e'])] for l in T['lines']]
open('web/tm.js', 'w').write(f"export const CH = {json.dumps(CH)};\nexport const LN = {json.dumps(LN)};\nexport const TOTAL = {T['frames']};\n")
print('tm.js', T['frames'])
