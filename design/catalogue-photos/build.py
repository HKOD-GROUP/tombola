#!/usr/bin/env python3
"""Recadre les photos sources (raw/<id>.jpg) vers final/<nom>.jpg selon SPEC.
SPEC : nom -> (id Pexels, cx, y0, w, format) ; cx/y0/w en fraction de l'image source."""
import os, sys, io
from PIL import Image
B = os.path.dirname(os.path.abspath(__file__))
FMT = {"p": (1200, 1500, 350), "hero": (2400, 1350, 500), "land": (2400, 1600, 500), "seo": (1200, 630, 300)}
SPEC = {
 "t-shirt-trefle-homme-1": (18257675, .5, .10, 1, "p"),
 "t-shirt-trefle-homme-2": (30710033, .5, .10, 1, "p"),
 "polo-pique-heritage-1": (38010898, .47, .305, .77, "p"),
 "sweat-cercle-col-rond-1": (12600067, .5, .635, .44, "p"),
 "pull-merinos-maille-fine-1": (28053263, .47, .36, .76, "p"),
 "pull-merinos-maille-fine-2": (38545837, .5, .03, 1, "p"),
 "surchemise-atelier-1": (16158030, .40, .445, .66, "p"),
 "surchemise-atelier-2": (15939316, .5, .31, .82, "p"),
 "manteau-laine-long-1": (34609625, .5, .33, .76, "p"),
 "manteau-laine-long-2": (6598784, .55, .52, .57, "p"),
 "chino-coupe-droite-1": (15471821, .5, .5, .6, "p"),
 "chino-coupe-droite-2": (38487163, .52, .5, .6, "p"),
 "baskets-cuir-minimal-1": (7193625, .45, 0, .8, "p"),
 "baskets-cuir-minimal-2": (17430802, .5, .10, 1, "p"),
 "t-shirt-trefle-femme-1": (6786611, .5, 0, .488, "p"),
 "t-shirt-trefle-femme-2": (6786618, .5, 0, .52, "p"),
 "pull-col-montant-maille-1": (7737917, .45, .34, .79, "p"),
 "manteau-ceinture-laine-1": (5424917, .5, 0, 1, "p"),
 "manteau-ceinture-laine-2": (19114520, .55, .33, .8, "p"),
 "veste-matelassee-1": (9604195, .5, .46, .65, "p"),
 "veste-matelassee-2": (9604189, .5, .12, 1, "p"),
 "pantalon-large-taille-haute-1": (28168172, .47, .44, .67, "p"),
 "pantalon-large-taille-haute-2": (15920999, .5, .33, .71, "p"),
 "jogging-premium-femme-1": (39457735, .5, .10, 1, "p"),
 "jogging-premium-femme-2": (39457536, .5, .15, 1, "p"),
 "baskets-cuir-femme-1": (7193629, .45, 0, .9, "p"),
 "tote-bag-trefle-1": (4068314, .5, .10, 1, "p"),
 "echarpe-laine-cachemire-1": (3657043, .45, .56, .45, "p"),
 "echarpe-laine-cachemire-2": (6276068, .5, .10, 1, "p"),
 "t-shirt-trefle-enfant-1": (30683099, .5, .31, .82, "p"),
 "t-shirt-trefle-enfant-2": (9266466, .3, .52, .57, "p"),
 "sweat-capuche-enfant-1": (15526203, .5, 0, 1, "p"),
 "doudoune-legere-enfant-1": (36116932, .47, .38, .55, "p"),
 "bonnet-cotele-enfant-1": (30695109, .5, .22, .42, "p"),
 "campagne-accueil": (5706273, .5, .156, 1, "hero"),
 "univers-homme": (6626412, .5, .05, 1, "p"),
 "univers-femme": (10014976, .5, .08, 1, "p"),
 "univers-enfant": (28259753, .5, .03, 1, "p"),
 "histoire-1": (6461086, .5, 0, 1, "land"),
 "histoire-2": (6461156, .5, 0, 1, "land"),
 "partage": (5706273, .5, .2, 1, "seo"),
}
RETOUCH = {"t-shirt-trefle-homme-1": (548, 350, 628, 425, -85)}
def build(name):
    pid, cx, y0, w, f = SPEC[name]
    tw, th, kb = FMT[f]
    im = Image.open(f"{B}/raw/{pid}.jpg").convert("RGB"); W, H = im.size
    cw = w * W; ch = cw * th / tw
    if ch > H: ch = H; cw = ch * tw / th
    x0 = min(max(cx * W - cw / 2, 0), W - cw); yy = min(max(y0 * H, 0), H - ch)
    out = im.crop((round(x0), round(yy), round(x0 + cw), round(yy + ch))).resize((tw, th), Image.LANCZOS)
    if name in RETOUCH:  # zone (x0, y0, x1, y1) recouverte par la matière voisine, bords adoucis
        from PIL import ImageFilter, ImageDraw
        x0r, y0r, x1r, y1r, dx = RETOUCH[name]
        patch = out.crop((x0r + dx, y0r, x1r + dx, y1r)).filter(ImageFilter.GaussianBlur(3))
        mask = Image.new("L", patch.size, 0); ImageDraw.Draw(mask).rectangle((6, 6, patch.width - 6, patch.height - 6), fill=255)
        out.paste(patch, (x0r, y0r), mask.filter(ImageFilter.GaussianBlur(4)))
    for q in (88, 84, 80, 76, 72, 68, 62, 56, 50, 44):
        b = io.BytesIO(); out.save(b, "JPEG", quality=q, optimize=True, progressive=True)
        if b.tell() <= kb * 1000: break
    open(f"{B}/photos/{name}.jpg", "wb").write(b.getvalue())
    return name, int(cw), int(ch), q, b.tell() // 1000
def sheet(names, out):
    ims = [Image.open(f"{B}/photos/{n}.jpg") for n in names]
    hh = 600; tiles = [i.resize((int(i.width * hh / i.height), hh)) for i in ims]
    sh = Image.new("RGB", (sum(t.width for t in tiles) + 8 * len(tiles), hh), "red"); x = 0
    for t in tiles: sh.paste(t, (x, 0)); x += t.width + 8
    sh.save(f"{B}/sheets/{out}.jpg", quality=85)
if __name__ == "__main__":
    names = sys.argv[1:] or list(SPEC)
    for n in names: print(*build(n))
    if "--sheets" in os.environ.get("OPTS", "--sheets"):
        for k in range(0, len(names), 4): sheet(names[k:k + 4], f"rev{k // 4:02d}"); print("rev%02d" % (k // 4), names[k:k + 4])
