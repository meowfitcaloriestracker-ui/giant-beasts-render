# splice.py <engine main.js> <world.js> <ws.js> <out> [import lines...] — drop a story world into the engine (replaces the example temple world)
import sys, re
eng, wld, ws, out = sys.argv[1:5]; imps = sys.argv[5:]
s = open(eng).read(); W = open(wld).read(); WS = open(ws).read()
a = s.index('// ---------- world ----------'); b = s.index('// clouds: painted billboards')
s = s[:a] + W + '\n' + s[b:]
a = s.index('function worldState(S, f) {'); b = s.index('\nfunction drawActors')
s = s[:a] + WS.strip() + '\n' + s[b:]
s = s.replace('const helmetState = (h) => {', 'const helmetState = (h) => { return;').replace('  helmetState(W_.helmet);', '')
lines = s.split('\n'); i = max(k for k, l in enumerate(lines[:12]) if l.startswith('import'))
lines[i + 1:i + 1] = imps; open(out, 'w').write('\n'.join(lines)); print('spliced ->', out)
