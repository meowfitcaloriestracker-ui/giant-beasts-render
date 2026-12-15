"""overlays.py <lang>  — 2D overlays composited onto frames_<lang>/ (after assemble's remap step, before encoding).
Reads overlays.json (timed in MASTER frames, so both languages stay in sync with the picture):
{
  "days":  [[0, 1], [420, 2], ...],                      # day-counter badge: from master frame, day number (omit = no badge)
  "dayLabel": {"th": "วันที่", "en": "DAY"},
  "cards": [                                              # full-screen / pop-up cards, a..b = master frames (slide in/out 8 f)
    {"kind": "phone", "a": 120, "b": 220, "title": {"th": "ไม่มีสัญญาณ", "en": "No signal"}, "lines": [{"th": "...", "en": "..."}], "signal": 0, "battery": 12, "clock": "21:40"},
    {"kind": "calendar", "a": 300, "b": 380, "month": {"th": "พฤษภาคม", "en": "MAY"}, "start": 3, "days": 31, "crossed": 11, "circle": 12},
    {"kind": "board", "a": 500, "b": 600, "title": {"th": "ประกาศ", "en": "NOTICE"}, "lines": [{"th": "...", "en": "..."}], "red": [2]},
    {"kind": "label", "a": 700, "b": 760, "text": {"th": "28 วัน", "en": "28 days"}, "x": 0.5, "y": 0.3}
  ]
}
Strings may be plain (same in every language) or {"th": .., "en": ..}. Works for 9:16 and 16:9 (reads the frame size).
Run by assemble.sh automatically when overlays.json exists. Needs Pillow with raqm for correct Thai marks (pip install pillow)."""
import json, os, sys, math
from PIL import Image, ImageDraw, ImageFont, ImageFilter
import remap
L = sys.argv[1]; OV = json.load(open('overlays.json')); tm = json.load(open('timings.json')); M = remap.master(tm)
f2m = remap.l2m(tm, M, L); FD = 'fonts'
def F(size, w='ExtraBold'): return ImageFont.truetype(os.path.join(FD, f'Kanit-{w}.ttf'), size)
def S(v): return v.get(L, v.get('en', next(iter(v.values())))) if isinstance(v, dict) else str(v)
def ease(t): t = max(0., min(1., t)); return 1 - (1 - t) ** 3
def back(t):
    t = max(0., min(1., t)); c = 1.7; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2
def shadowed(img, box, radius, fill, blur=18, off=10, outline=None, ow=0):
    sh = Image.new('RGBA', img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(sh)
    x0, y0, x1, y1 = box; d.rounded_rectangle((x0 + off, y0 + off, x1 + off, y1 + off), radius, fill=(0, 0, 0, 120))
    img.alpha_composite(sh.filter(ImageFilter.GaussianBlur(blur)))
    ImageDraw.Draw(img).rounded_rectangle(box, radius, fill=fill, outline=outline, width=ow)
def text_c(d, xy, s, font, fill, stroke=0, sfill=(0, 0, 0)):
    d.text(xy, s, font=font, fill=fill, anchor='mm', stroke_width=stroke, stroke_fill=sfill)
def day_badge(img, n, k, u):   # "วันที่ (1)" / "DAY (1)": label pill, then the number in a white circle
    W, H = img.size; r = int(u * 0.06); d = ImageDraw.Draw(img); s = 0.6 + 0.4 * back(k)
    lab = S(OV.get('dayLabel', {'th': 'วันที่', 'en': 'DAY'})); fl = F(int(r * 0.7)); tw = fl.getlength(lab)
    x0, cy = int(r * 0.6), int(r * 1.6)
    d.rounded_rectangle((x0, cy - int(r * 0.62), x0 + tw + r * 1.6, cy + int(r * 0.62)), int(r * 0.62), fill=(20, 22, 34, 200))
    d.text((x0 + r * 0.45, cy), lab, font=fl, fill=(255, 255, 255), anchor='lm')
    cx = int(x0 + tw + r * 1.6); rr = int(r * s)
    d.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), fill=(255, 255, 255, 240), outline=(30, 30, 40), width=max(3, r // 9))
    text_c(d, (cx, cy + int(rr * 0.12)), str(n), F(int(rr * (1.05 if n < 10 else 0.85))), (30, 30, 40))
def phone(img, c, k, u):
    W, H = img.size; ph = int(u * 0.8); pw = int(ph * 0.56); x0 = (W - pw) // 2; y0 = int((H - ph) / 2 + (1 - ease(k)) * H * 0.9)
    shadowed(img, (x0, y0, x0 + pw, y0 + ph), int(pw * 0.12), (25, 25, 32, 255))
    m = int(pw * 0.05); sx0, sy0, sx1, sy1 = x0 + m, y0 + m * 2, x0 + pw - m, y0 + ph - m * 2
    d = ImageDraw.Draw(img); d.rounded_rectangle((sx0, sy0, sx1, sy1), int(pw * 0.07), fill=(236, 242, 250))
    fs = int(pw * 0.07); d.text((sx0 + m, sy0 + m * 0.6), c.get('clock', '21:40'), font=F(fs, 'SemiBold'), fill=(40, 40, 50))
    bx = sx1 - m - fs * 3                                             # signal bars
    for i in range(4):
        h = int(fs * (0.3 + 0.2 * i)); col = (40, 40, 50) if i < c.get('signal', 0) else (190, 195, 205)
        d.rectangle((bx + i * fs * 0.32, sy0 + m * 0.6 + fs - h, bx + i * fs * 0.32 + fs * 0.22, sy0 + m * 0.6 + fs), fill=col)
    bat = c.get('battery', 50); bw = fs * 1.4; bxx = sx1 - m - bw
    d.rounded_rectangle((bxx, sy0 + m * 0.75, bxx + bw, sy0 + m * 0.6 + fs * 0.85), 4, outline=(40, 40, 50), width=2)
    d.rectangle((bxx + 3, sy0 + m * 0.75 + 3, bxx + 3 + (bw - 6) * bat / 100, sy0 + m * 0.6 + fs * 0.85 - 3), fill=(220, 60, 50) if bat < 20 else (60, 170, 90))
    ty = sy0 + fs * 3.2
    if c.get('signal', 1) == 0:                                        # big "no signal" icon
        ix, iy, s_ = (sx0 + sx1) // 2, ty + fs * 1.6, fs * 0.55
        for i in range(4): d.rectangle((ix - s_ * 3 + i * s_ * 1.6, iy + s_ * 2 - s_ * (1 + i), ix - s_ * 3 + i * s_ * 1.6 + s_, iy + s_ * 2), fill=(190, 195, 205))
        d.line((ix - s_ * 3.4, iy - s_ * 2.4, ix + s_ * 3.6, iy + s_ * 2.6), fill=(220, 50, 40), width=max(4, int(s_ * 0.5))); ty += fs * 4.2
    text_c(d, ((sx0 + sx1) // 2, ty), S(c.get('title', '')), F(int(fs * 1.4)), (30, 30, 45))
    y = ty + fs * 1.8
    for ln in c.get('lines', []):
        s = S(ln); bh = int(fs * 1.9)
        d.rounded_rectangle((sx0 + m, y, sx1 - m, y + bh), int(fs * 0.6), fill=(255, 255, 255), outline=(210, 215, 225), width=2)
        d.text((sx0 + m * 2, y + bh / 2), s, font=F(int(fs * 0.95), 'SemiBold'), fill=(40, 40, 55), anchor='lm'); y += bh + fs * 0.5
def calendar(img, c, k, u):
    W, H = img.size; cw = int(u * 0.62); chh = int(cw * 1.05); x0 = (W - cw) // 2; y0 = int((H - chh) / 2 - (1 - ease(k)) * H)
    shadowed(img, (x0, y0, x0 + cw, y0 + chh), 18, (255, 255, 255, 255))
    d = ImageDraw.Draw(img); hh = int(chh * 0.17); d.rounded_rectangle((x0, y0, x0 + cw, y0 + hh), 18, fill=(40, 110, 200)); d.rectangle((x0, y0 + hh - 20, x0 + cw, y0 + hh), fill=(40, 110, 200))
    text_c(d, (x0 + cw // 2, y0 + hh // 2), S(c.get('month', '')), F(int(hh * 0.5)), (255, 255, 255))
    cell = cw / 7; st = c.get('start', 0); nd = c.get('days', 31); fs = int(cell * 0.42)
    for n in range(1, nd + 1):
        i = n - 1 + st; cx = x0 + cell * (i % 7) + cell / 2; cy = y0 + hh + cell * 0.7 + cell * (i // 7) * 0.92
        text_c(d, (cx, cy), str(n), F(fs, 'SemiBold'), (60, 60, 70))
        if n <= c.get('crossed', 0):
            r = fs * 0.55; d.line((cx - r, cy - r, cx + r, cy + r), fill=(220, 50, 40), width=max(3, fs // 6)); d.line((cx - r, cy + r, cx + r, cy - r), fill=(220, 50, 40), width=max(3, fs // 6))
        if n == c.get('circle'):
            r = fs * 0.95; d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=(220, 50, 40), width=max(3, fs // 6))
def board(img, c, k, u):
    W, H = img.size; bw = int(min(W * 0.86, u * 1.25)); lines = c.get('lines', []); fs = int(u * 0.042)
    bh = int(fs * (3.2 + 1.55 * len(lines))); x0 = (W - bw) // 2; y0 = int((H - bh) / 2 + (1 - ease(k)) * H)
    shadowed(img, (x0, y0, x0 + bw, y0 + bh), 14, (250, 250, 246, 255), outline=(150, 150, 160), ow=8)
    d = ImageDraw.Draw(img); text_c(d, (x0 + bw // 2, y0 + fs * 1.3), S(c.get('title', '')), F(int(fs * 1.25)), (40, 60, 140))
    for i, ln in enumerate(lines):
        col = (210, 40, 40) if i in c.get('red', []) else (40, 50, 110)
        d.text((x0 + fs, y0 + fs * 2.9 + i * fs * 1.55), S(ln), font=F(fs, 'SemiBold'), fill=col, anchor='lm')
def label(img, c, k, u):
    W, H = img.size; d = ImageDraw.Draw(img); s = 0.5 + 0.5 * back(k); fs = int(u * 0.09 * s)
    text_c(d, (int(W * c.get('x', 0.5)), int(H * c.get('y', 0.3))), S(c.get('text', '')), F(fs), (255, 216, 50), stroke=max(4, fs // 9))
KIND = {'phone': phone, 'calendar': calendar, 'board': board, 'label': label}
days = sorted(OV.get('days', [])); cards = OV.get('cards', [])
d_ = f'frames_{L}'; N = tm[L]['frames']; done = 0
for j in range(N):
    m = f2m(j / 30) * 30
    act = [c for c in cards if c['a'] - 8 <= m <= c['b'] + 8]
    day = None
    for fr, n in days:
        if m >= fr: day = (n, m - fr)
    if not act and day is None: continue
    p = f'{d_}/f{j:04d}.jpg'; img = Image.open(p).convert('RGBA'); u = min(img.size)
    if act:                                                        # dim the picture behind full-screen cards
        dim = max(min(1, (m - c['a'] + 8) / 8, (c['b'] + 8 - m) / 8) for c in act if c['kind'] != 'label') if any(c['kind'] != 'label' for c in act) else 0
        if dim > 0: img.alpha_composite(Image.new('RGBA', img.size, (10, 12, 25, int(110 * dim))))
    for c in act:
        k = max(0, min(1, (m - c['a'] + 8) / 8, (c['b'] + 8 - m) / 8))
        KIND[c['kind']](img, c, k, u)
    if day: day_badge(img, day[0], min(1, day[1] / 8), u)
    if os.path.islink(p): os.unlink(p)
    img.convert('RGB').save(p, quality=95); done += 1
print('overlays:', done, 'frames for', L)
