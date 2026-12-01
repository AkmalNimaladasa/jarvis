from PIL import Image, ImageDraw, ImageFilter
import math, os
os.makedirs('icons', exist_ok=True)
def draw(size, pad=0.0):
    S = size * 4
    im = Image.new('RGBA', (S, S), (4, 8, 15, 255))
    glow = Image.new('RGBA', (S, S), (0, 0, 0, 0)); g = ImageDraw.Draw(glow)
    c = S / 2; R = S * (0.40 - pad)
    g.ellipse([c - R * .7, c - R * .7, c + R * .7, c + R * .7], fill=(62, 230, 255, 140))
    glow = glow.filter(ImageFilter.GaussianBlur(S * .06)); im.alpha_composite(glow)
    d = ImageDraw.Draw(im); cy = (62, 230, 255, 255)
    d.ellipse([c - R, c - R, c + R, c + R], outline=(15, 163, 196, 255), width=int(S * .012))
    r1 = R * .83; d.ellipse([c - r1, c - r1, c + r1, c + r1], fill=(6, 20, 32, 255), outline=cy, width=int(S * .016))
    for i in range(10):
        a = math.radians(i * 36 - 90); w = math.radians(11)
        pts = []
        for rr, aa in ((R * .74, a - w), (R * .74, a + w), (R * .52, a + w * .8), (R * .52, a - w * .8)):
            pts.append((c + rr * math.cos(aa), c + rr * math.sin(aa)))
        d.polygon(pts, fill=(62, 230, 255, 210))
    r2 = R * .40; d.ellipse([c - r2, c - r2, c + r2, c + r2], outline=cy, width=int(S * .014))
    r3 = R * .26; d.ellipse([c - r3, c - r3, c + r3, c + r3], fill=(201, 251, 255, 255))
    return im.resize((size, size), Image.LANCZOS).convert('RGB')
draw(192).save('icons/icon-192.png'); draw(512).save('icons/icon-512.png')
draw(512, 0.08).save('icons/maskable-512.png'); draw(180).save('icons/apple-touch-icon.png')
print('icons ok')
