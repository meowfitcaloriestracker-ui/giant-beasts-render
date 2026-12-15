"""Thai-YouTube style cover (style D/E/F, same look as giant-beast EP.31 covers):
small label top-left "A/B" (yellow / red slash / white), 3 left-aligned lines at the bottom:
short white lead line -> HUGE key word (red or yellow) -> small fact line, thick black outline,
bottom dark gradient, soft vignette, red bar on the bottom edge, optional red arrow.
Light grade only (contrast/saturation ~1.15) - never tint the picture.

usage: python3 cover_th.py spec.json        (list of covers, see keys below)
  {"src": "frame.jpg", "out": "cover.jpg", "wide": 0|1,
   "crop": [cx, cy, zoom]   (centre 0..1 of the source, zoom >=1; optional),
   "bright": 1.0, "label": ["เรื่องหลอน", "ก่อนนอน"],
   "lead": "...", "key": "...", "keycol": "red"|"yellow", "fact": "...",
   "arrow": [x0, y0, x1, y1]  (0..1 of the output, optional), "ep": "EP.1" (optional corner tag)}
Fonts: fonts/Kanit-ExtraBold.ttf (run from the project or kit root)."""
import sys, json, math, os
from PIL import Image, ImageDraw, ImageFont, ImageEnhance, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
def font(sz):
    for p in ("fonts/Kanit-ExtraBold.ttf", os.path.join(HERE, "../fonts/Kanit-ExtraBold.ttf")):
        if os.path.exists(p): return ImageFont.truetype(p, int(sz))
    raise SystemExit("Kanit-ExtraBold.ttf not found")
RED, YEL, WHITE, INK = (232, 38, 38), (255, 214, 0), (255, 255, 255), (11, 11, 11)

def load(src, W, H, crop):
    im = Image.open(src).convert("RGB"); sw, sh = im.size
    cx, cy, z = (crop or [.5, .5, 1])
    tw = sw / z; th = tw * H / W
    if th > sh / z: th = sh / z; tw = th * W / H
    x0 = min(max(cx * sw - tw / 2, 0), sw - tw); y0 = min(max(cy * sh - th / 2, 0), sh - th)
    im = im.crop((int(x0), int(y0), int(x0 + tw), int(y0 + th))).resize((W, H), Image.LANCZOS)
    if tw < W * .8: im = im.filter(ImageFilter.UnsharpMask(2, 60, 2))   # upscaled: keep outlines crisp
    return im

def heavy(img, txt, x, y, px, col, maxw):
    f = font(px)
    if f.getlength(txt) > maxw: px = px * maxw / f.getlength(txt); f = font(px)
    lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    sw = max(2, int(px * .13))
    d.text((x + px * .06, y + px * .08), txt, font=f, fill=(0, 0, 0, 150), anchor="ls", stroke_width=sw, stroke_fill=(0, 0, 0, 150))
    d.text((x, y), txt, font=f, fill=col, anchor="ls", stroke_width=sw, stroke_fill=INK)
    img.alpha_composite(lay); return px

def label(img, a, b, x, y, px):
    d = ImageDraw.Draw(img); f = font(px); cx = x
    for t, c in ((a, YEL), ("/", RED), (b, WHITE)):
        d.text((cx, y), t, font=f, fill=c, anchor="ls", stroke_width=max(2, int(px * .11)), stroke_fill=INK); cx += f.getlength(t) + px * .1

def arrow(img, x0, y0, x1, y1, s):
    W, H = img.size; x0, y0, x1, y1 = x0 * W, y0 * H, x1 * W, y1 * H
    ang = math.atan2(y1 - y0, x1 - x0); L = math.hypot(x1 - x0, y1 - y0); hw = 34 * s; hl = 70 * s; sw = 18 * s
    bx, by = x1 - hl * math.cos(ang), y1 - hl * math.sin(ang); nx, ny = -math.sin(ang), math.cos(ang)
    pts = [(x0 + nx * sw / 2, y0 + ny * sw / 2), (bx + nx * sw / 2, by + ny * sw / 2), (bx + nx * hw, by + ny * hw), (x1, y1),
           (bx - nx * hw, by - ny * hw), (bx - nx * sw / 2, by - ny * sw / 2), (x0 - nx * sw / 2, y0 - ny * sw / 2)]
    lay = Image.new("RGBA", img.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    d.polygon([(px + 5 * s, py + 7 * s) for px, py in pts], fill=(0, 0, 0, 140))
    d.polygon(pts, fill=RED, outline=INK, width=int(7 * s)); img.alpha_composite(lay)

def make(c):
    wide = c.get("wide"); W, H = (1280, 720) if wide else (1080, 1920); s = W / 1080 if not wide else 720 / 1080 * 1.0
    im = load(c["src"], W, H, c.get("crop"))
    im = ImageEnhance.Contrast(im).enhance(1.15); im = ImageEnhance.Color(im).enhance(1.15)
    if c.get("bright", 1) != 1: im = ImageEnhance.Brightness(im).enhance(c["bright"])
    im = im.convert("RGBA"); ov = Image.new("RGBA", (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    g0 = int(H * (.5 if not wide else .42))
    for y in range(g0, H): d.line([(0, y), (W, y)], fill=(0, 0, 0, int(205 * ((y - g0) / (H - g0)) ** 1.3)))
    for y in range(int(H * .16)): d.line([(0, y), (W, y)], fill=(0, 0, 0, int(120 * (1 - y / (H * .16)))))
    im.alpha_composite(ov)
    vg = Image.new("L", (W, H), 0); ImageDraw.Draw(vg).ellipse((-W * .25, -H * .2, W * 1.25, H * 1.2), fill=255)
    vg = vg.filter(ImageFilter.GaussianBlur(W * .12)); dark = Image.new("RGBA", (W, H), (0, 0, 0, 105))
    im = Image.composite(im, Image.alpha_composite(im, dark), vg)
    if c.get("arrow"): arrow(im, *c["arrow"], s=(W / 1080 if not wide else .75))
    kc = RED if c.get("keycol", "red") == "red" else YEL; fc = YEL if kc == RED else WHITE
    # stack the 3 lines bottom-up from their real ink boxes (Thai upper vowels/tone marks rise high)
    if wide: m, lab, base, sizes, gap = 40, (m_ := 40, 74, 50), H - 34, (78, 150, 46), 10
    else:    m, lab, base, sizes, gap = 60, (50, 130, 68), H - 70, (118, 230, 70), 16
    label(im, *c["label"], *lab)
    def fitpx(txt, px):
        f = font(px); w = f.getlength(txt)
        return px * (W - 2 * m) / w if w > W - 2 * m else px
    y = base
    for txt, px, col in ((c["fact"], sizes[2], fc), (c["key"], sizes[1], kc), (c["lead"], sizes[0], WHITE)):
        px = fitpx(txt, px); l, t, r, b = font(px).getbbox(txt, anchor="ls"); sw = px * .13
        yb = y - b - sw; heavy(im, txt, m, yb, px, col, W - 2 * m); y = yb + t - sw - gap
    if c.get("ep"):
        d = ImageDraw.Draw(im); f = font(54 if not wide else 40); w = f.getlength(c["ep"]); pad = 26 if not wide else 18
        x1 = W - (40 if not wide else 28); y0 = (70 if not wide else 30); hh = (84 if not wide else 62)
        d.rounded_rectangle([x1 - w - 2 * pad, y0, x1, y0 + hh], hh // 2, fill=RED, outline=INK, width=5)
        d.text((x1 - pad - w / 2, y0 + hh / 2), c["ep"], font=f, fill=WHITE, anchor="mm")
    d = ImageDraw.Draw(im); bar = 22 if not wide else 12; d.rectangle([0, H - bar, W, H], fill=RED)
    im.convert("RGB").save(c["out"], quality=93); print("cover ->", c["out"])

if __name__ == "__main__":
    for c in json.load(open(sys.argv[1])): make(c)
