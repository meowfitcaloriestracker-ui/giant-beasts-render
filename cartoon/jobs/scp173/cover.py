"""Cover 1080x1920 from a rendered frame: dark top gradient, 2-line title (2nd line yellow, tilted), red tag pill.
usage: python3 cover.py <frame.jpg> <out.jpg> "<line 1>" "<line 2>" "<tag>"      (fonts/Kanit-*.ttf)"""
import sys, os; from PIL import Image, ImageDraw, ImageFont
fr, out, l1, l2, tag = sys.argv[1:6]
if os.environ.get('WIDE'):   # 16:9 YouTube thumbnail 1280x720: title block on the left, picture on the right
    bg = Image.open(fr).convert('RGB').resize((1280, 720), Image.LANCZOS).convert('RGBA')
    ov = Image.new('RGBA', bg.size, (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
    for x in range(760): d.line([(x, 0), (x, 720)], fill=(8, 10, 30, int(215 * (1 - x / 760) ** 1.1)))
    im = Image.alpha_composite(bg, ov); dd = ImageDraw.Draw(im)
    def fit(txt, size, maxw):
        f = ImageFont.truetype("fonts/Kanit-ExtraBold.ttf", size)
        while f.getlength(txt) > maxw: size -= 4; f = ImageFont.truetype("fonts/Kanit-ExtraBold.ttf", size)
        return f, size
    f1, s1 = fit(l1, 120, 640); dd.text((48, 90), l1, font=f1, fill='white', stroke_width=10, stroke_fill=(20, 16, 24))
    f2, s2 = fit(l2, 140, 660); y2 = 90 + int(s1 * 1.3); dd.text((48, y2), l2, font=f2, fill=(255, 217, 44), stroke_width=12, stroke_fill=(20, 16, 24))
    ft = ImageFont.truetype("fonts/Kanit-Bold.ttf", 46); w = ft.getlength(tag); yt = y2 + int(s2 * 1.35)
    dd.rounded_rectangle([48, yt, 48 + w + 60, yt + 76], 38, fill=(226, 54, 54)); dd.text((78, yt + 38), tag, font=ft, fill='white', anchor='lm')
    im.convert('RGB').save(out, quality=93); print('cover (16:9) ->', out); sys.exit()
bg = Image.open(fr).convert('RGB').resize((1080, 1920), Image.LANCZOS)
ov = Image.new('RGBA', (1080, 1920), (0, 0, 0, 0)); d = ImageDraw.Draw(ov)
for y in range(760): d.line([(0, y), (1080, y)], fill=(8, 10, 30, int(200 * (1 - y / 760) ** 1.2)))
im = Image.alpha_composite(bg.convert('RGBA'), ov)
def put(img, txt, y, size, fill, rot=0):
    f = ImageFont.truetype("fonts/Kanit-ExtraBold.ttf", size)
    while f.getlength(txt) > 1000: size -= 4; f = ImageFont.truetype("fonts/Kanit-ExtraBold.ttf", size)
    lay = Image.new('RGBA', img.size, (0, 0, 0, 0)); dd = ImageDraw.Draw(lay)
    dd.text((546, y + 10), txt, font=f, fill=(0, 0, 0, 150), anchor='ma', stroke_width=14, stroke_fill=(0, 0, 0, 150))
    dd.text((540, y), txt, font=f, fill=fill, anchor='ma', stroke_width=14, stroke_fill=(20, 16, 24))
    if rot: lay = lay.rotate(rot, center=(540, y + size // 2), resample=Image.BICUBIC)
    return Image.alpha_composite(img, lay), size
y = 150; im, s = put(im, l1, y, 150, (255, 255, 255)); y += int(s * 1.25); im, s = put(im, l2, y, 166, (255, 217, 44), -3); y += int(s * 1.25)
f = ImageFont.truetype("fonts/Kanit-Bold.ttf", 58); w = f.getlength(tag); dd = ImageDraw.Draw(im)
dd.rounded_rectangle([540 - w / 2 - 34, y + 20, 540 + w / 2 + 34, y + 110], 45, fill=(226, 54, 54)); dd.text((540, y + 65), tag, font=f, fill='white', anchor='mm')
im.convert('RGB').save(out, quality=93); print('cover ->', out)
