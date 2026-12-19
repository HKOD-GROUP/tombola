#!/usr/bin/env python3
"""Visuels du catalogue de démonstration ESPER.

Vêtements dessinés en SVG (à plat, fond studio), rendus par Chrome sans interface puis
convertis en JPEG. Usage : python3 gen.py [nom ...]   (sans argument : tout).
Sorties : out/<nom>.jpg ; sources HTML/SVG : html/<nom>.html
"""
import base64, os, re, subprocess, sys
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
EMBLEM = os.environ.get("ESPER_EMBLEM", os.path.join(HERE, "esper-emblem.png"))
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
EMB64 = base64.b64encode(open(EMBLEM, "rb").read()).decode()

# Teintes de rendu (le blanc et le noir sont adoucis pour garder du modelé).
COL = {
    "blanc": "#F6F5F1", "noir": "#1E1E1F", "emeraude": "#05603A", "ecru": "#EAE2D0",
    "sable": "#CDB896", "gris": "#C6C7CA", "marine": "#222D49",
}
EMERALD, ECRU = "#025532", "#EFE8D8"


def rgb(h):
    h = h.lstrip("#")
    return [int(h[i:i + 2], 16) for i in (0, 2, 4)]


def mix(a, b, t):
    A, B = rgb(a), rgb(b)
    return "#%02x%02x%02x" % tuple(round(A[i] + (B[i] - A[i]) * t) for i in range(3))


def lum(h):
    r, g, b = rgb(h)
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255


def sym(left):
    """Chemin symétrique autour de x=600 à partir de la moitié gauche (M/L/C/Q absolus)."""
    tok = re.findall(r"[MLCQ]|-?\d+\.?\d*", left)
    segs, cur, i = [], None, 0
    n = {"M": 1, "L": 1, "Q": 2, "C": 3}
    while i < len(tok):
        c = tok[i]; i += 1
        pts = [(float(tok[i + 2 * k]), float(tok[i + 2 * k + 1])) for k in range(n[c])]
        i += 2 * n[c]
        if c != "M":
            segs.append((c, cur, pts))
        cur = pts[-1]
    out = []
    for c, start, pts in reversed(segs):
        rp = pts[:-1][::-1] + [start]
        out.append(c + " ".join("%g,%g" % (1200 - x, y) for x, y in rp))
    return left + " " + " ".join(out) + " Z"


class G:
    """Un vêtement : couleur, encre des détails, filtres et motifs propres."""
    n = 0

    def __init__(self, color, heather=False):
        G.n += 1
        self.u = "g%d" % G.n
        self.c = COL.get(color, color)
        self.dark = lum(self.c) < 0.33
        self.ink = "#ffffff" if self.dark else "#000000"
        self.k = 0.55 if self.dark else 1.0
        self.heather = heather or color == "gris"
        self.inner = mix(self.c, "#000000", 0.45 if self.dark else 0.24)
        self.hi = mix(self.c, "#ffffff", 0.10 if self.dark else 0.35)
        self.lo = mix(self.c, "#000000", 0.14)
        self.emb = ECRU if lum(self.c) < 0.5 else EMERALD
        self.s = []

    # --- primitives -------------------------------------------------------------------------
    def defs(self):
        u, ink = self.u, self.ink
        r, g, b = [v / 255 for v in rgb(ink)]
        if self.dark:
            ia, gk, wk, wo, contour = 0.18, 0.10, 0.20, -0.09, 0
        else:
            ia, gk, wk, wo, contour = 0.30, 0.14, 0.40, -0.17, 0.24
        freq = "1.1" if self.heather else ".85"
        if self.heather:
            gk = 0.36
        return f'''<defs>
<filter id="{u}p" x="-20%" y="-20%" width="140%" height="140%" color-interpolation-filters="sRGB">
 <feMorphology in="SourceAlpha" operator="dilate" radius="1.1"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 {contour} 0" result="contour"/>
 <feGaussianBlur in="SourceAlpha" stdDeviation="8"/><feOffset dy="7"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .32 0" result="drop"/>
 <feColorMatrix in="SourceAlpha" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -1 1"/><feGaussianBlur stdDeviation="17"/><feComposite in2="SourceAlpha" operator="in"/>
 <feColorMatrix values="0 0 0 0 {r} 0 0 0 0 {g} 0 0 0 0 {b} 0 0 0 {ia} 0" result="inner"/>
 <feTurbulence type="fractalNoise" baseFrequency="{freq}" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 {r} 0 0 0 0 {g} 0 0 0 0 {b} {gk} 0 0 0 0"/><feComposite in2="SourceAlpha" operator="in" result="grain"/>
 <feTurbulence type="fractalNoise" baseFrequency=".006 .0035" numOctaves="2" seed="11"/><feColorMatrix values="0 0 0 0 {r} 0 0 0 0 {g} 0 0 0 0 {b} {wk} 0 0 0 {wo}"/><feComposite in2="SourceAlpha" operator="in" result="wave"/>
 <feMerge><feMergeNode in="drop"/><feMergeNode in="contour"/><feMergeNode in="SourceGraphic"/><feMergeNode in="inner"/><feMergeNode in="grain"/><feMergeNode in="wave"/></feMerge>
</filter>
<pattern id="{u}rib" width="9" height="9" patternUnits="userSpaceOnUse"><rect x="0" y="0" width="3.2" height="9" fill="{ink}" opacity="{.16*self.k+.04:.2f}"/></pattern>
<pattern id="{u}ribh" width="9" height="9" patternUnits="userSpaceOnUse"><rect x="0" y="0" width="9" height="3.2" fill="{ink}" opacity="{.16*self.k+.04:.2f}"/></pattern>
<pattern id="{u}riba" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(18)"><rect x="0" y="0" width="3.2" height="9" fill="{ink}" opacity="{.16*self.k+.04:.2f}"/></pattern>
<pattern id="{u}knit" width="14" height="12" patternUnits="userSpaceOnUse"><path d="M0,1 L7,9 L14,1" fill="none" stroke="{ink}" stroke-width="2.2" opacity="{.13*self.k+.03:.2f}"/><path d="M0,-5 L7,3 L14,-5 M0,7 L7,15 L14,7" fill="none" stroke="{'#000' if self.dark else '#fff'}" stroke-width="1.6" opacity=".10"/></pattern>
<pattern id="{u}quilt" width="84" height="84" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0,0 H84 M0,0 V84" stroke="{ink}" stroke-width="2.4" opacity="{.22*self.k:.2f}" fill="none"/><path d="M0,4 H84 M4,0 V84" stroke="{'#000' if self.dark else '#fff'}" stroke-width="3" opacity=".12" fill="none"/></pattern>
<linearGradient id="{u}pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".12" stop-color="#000" stop-opacity=".04"/><stop offset=".45" stop-color="#fff" stop-opacity="{.07 if self.dark else .16}"/><stop offset=".85" stop-color="#000" stop-opacity=".06"/><stop offset="1" stop-color="#000" stop-opacity=".26"/></linearGradient>
<pattern id="{u}puff" width="1200" height="74" patternUnits="userSpaceOnUse"><rect width="1200" height="74" fill="url(#{u}pg)"/></pattern>
</defs>'''

    def part(self, d, fill=None, pat=None, mirror=False):
        fill = fill or self.c
        s = f'<g filter="url(#{self.u}p)"><path d="{d}" fill="{fill}"/>'
        if pat:
            s += f'<path d="{d}" fill="url(#{self.u}{pat})"/>'
        s += "</g>"
        self.s.append(s)
        if mirror:
            self.s.append(f'<g transform="translate(1200,0) scale(-1,1)">{s}</g>')

    def band(self, d, w, fill=None, pat=None):
        fill = fill or self.c
        s = f'<g filter="url(#{self.u}p)"><path d="{d}" fill="none" stroke="{fill}" stroke-width="{w}"/>'
        if pat:
            s += f'<path d="{d}" fill="none" stroke="url(#{self.u}{pat})" stroke-width="{w}"/>'
        self.s.append(s + "</g>")

    def raw(self, s, mirror=False):
        self.s.append(s)
        if mirror:
            self.s.append(f'<g transform="translate(1200,0) scale(-1,1)">{s}</g>')

    def fold(self, d, w=9, op=0.10, mirror=False):
        self.raw(f'<path d="{d}" fill="none" stroke="{self.ink}" stroke-width="{w}" stroke-linecap="round" opacity="{op*self.k:.3f}" filter="url(#blur)"/>', mirror)

    def stitch(self, d, mirror=False, op=0.42):
        self.raw(f'<path d="{d}" fill="none" stroke="{self.ink}" stroke-width="1.7" stroke-dasharray="7 4.5" opacity="{op*self.k:.2f}"/>', mirror)

    def seam(self, d, mirror=False, op=0.34, w=1.8):
        self.raw(f'<path d="{d}" fill="none" stroke="{self.ink}" stroke-width="{w}" opacity="{op*self.k:.2f}" stroke-linecap="round"/>', mirror)

    def emblem(self, x, y, size, color=None):
        color = color or self.emb
        self.raw(f'<image href="data:image/png;base64,{EMB64}" x="{x-size/2}" y="{y-size/2}" width="{size}" height="{size}" filter="url(#t{color.lstrip("#")})"/>')

    def button(self, x, y, r=9, color=None):
        color = color or mix(self.c, "#000000" if not self.dark else "#ffffff", 0.22)
        self.raw(f'<g filter="url(#sm)"><circle cx="{x}" cy="{y}" r="{r}" fill="{color}"/></g>'
                 f'<circle cx="{x-r*.28}" cy="{y}" r="{r*.13}" fill="#000" opacity=".5"/><circle cx="{x+r*.28}" cy="{y}" r="{r*.13}" fill="#000" opacity=".5"/>')

    def label(self, x, y, w=58, h=30):
        self.raw(f'<g filter="url(#sm)"><rect x="{x-w/2}" y="{y}" width="{w}" height="{h}" rx="2" fill="{ECRU}"/></g>'
                 f'<text x="{x}" y="{y+h*.66}" text-anchor="middle" font-family="Futura, Avenir Next, Helvetica Neue, sans-serif" font-size="{h*.36}" letter-spacing="{h*.12}" fill="{EMERALD}">ESPER</text>')

    def svg(self):
        return self.defs() + "".join(self.s)


# --- vêtements ------------------------------------------------------------------------------
def neck(g, band=24):
    g.part("M522,290 Q600,326 678,290 Q600,432 522,290 Z", g.inner)
    g.band("M523,291 Q600,324 677,291", 15, g.c, "rib")
    g.label(600, 322)
    g.band("M518,290 Q600,438 682,290", band, g.c, "rib")


def tshirt(color, polo=False, back=False, tip=None):
    g = G(color)
    g.part("M352,326 C286,368 212,440 160,512 L250,598 C300,562 346,543 386,532 Z", mirror=True)
    g.stitch("M173,499 L263,585", True)
    g.part(sym("M600,318 Q556,314 522,290 C455,300 390,318 342,340 C357,420 367,490 377,548 C371,740 369,900 373,1024 Q486,1042 600,1042"))
    if back:
        g.band("M523,291 Q600,330 677,291", 22, g.c, "rib")
        g.seam("M346,344 Q600,372 854,344", op=.22)
        g.emblem(600, 420, 54)
    elif polo:
        g.part("M522,290 Q600,318 678,290 L600,384 Z", g.inner)
        g.label(600, 316, 50, 26)
        g.part("M583,378 L617,378 L617,548 L583,548 Z")
        g.stitch("M588,384 L588,542"); g.stitch("M612,384 L612,542")
        g.button(600, 430, 7, ECRU); g.button(600, 498, 7, ECRU)
        g.part("M516,282 C546,292 582,330 600,376 L540,434 C504,392 497,330 516,282 Z", g.hi if not g.dark else g.c, mirror=True)
        if tip:
            g.raw(f'<path d="M541,428 C508,390 501,332 518,288" fill="none" stroke="{tip}" stroke-width="3.5" opacity=".9"/>', True)
            g.raw(f'<path d="M168,506 L256,590" fill="none" stroke="{tip}" stroke-width="4" opacity=".9"/>', True)
    else:
        neck(g)
    g.stitch("M376,1004 Q486,1022 600,1022 Q714,1022 824,1004")
    g.fold("M384,560 C420,578 452,604 474,646", mirror=True)
    g.fold("M392,612 C430,650 470,662 520,668", 7, .07, True)
    g.fold("M425,990 C442,920 432,850 452,780", 10, .07)
    g.fold("M768,1000 C752,930 772,870 756,800", 10, .07)
    g.fold("M230,470 C260,500 290,520 330,528", 6, .08, True)
    if not back:
        g.emblem(694, 478, 62)
    return g.svg()


def sweat(color, hood=False, knit=False, roll=False, pocket=False):
    g = G(color)
    pat = "knit" if knit else None
    if hood:
        g.part(sym("M600,118 C514,118 462,196 476,306 L522,336 L600,346"))
    g.part("M354,330 C272,400 206,700 152,1030 L248,1062 C286,860 342,690 394,570 Z", pat=pat, mirror=True)
    g.part("M147,1024 L252,1058 L238,1124 L132,1090 Z", pat="riba", mirror=True)
    g.fold("M214,720 C250,738 280,734 302,764", 8, .10, True)
    g.fold("M250,560 C280,590 320,600 350,640", 8, .08, True)
    g.part(sym("M600,318 Q556,314 522,290 C455,300 392,318 344,340 C360,430 375,510 385,590 C379,780 377,960 381,1128 L600,1128"), pat=pat)
    g.part(sym("M600,1118 L384,1118 C380,1150 382,1182 389,1206 L600,1206"), pat="rib")
    if roll:
        g.part(sym("M600,196 L528,202 C518,240 514,272 512,304 Q560,334 600,334"), pat="rib")
        g.fold("M520,262 Q600,282 680,262", 6, .12)
    elif hood:
        g.part(sym("M600,166 C546,166 512,216 522,290 Q548,376 600,376"), g.inner)
        g.band("M600,166 C546,166 512,216 522,290 Q548,376 600,376 Q652,376 678,290 C688,216 654,166 600,166", 13)
        g.label(600, 250)
        for x, y2 in ((566, 560), (634, 590)):
            g.raw(f'<g filter="url(#sm)"><path d="M{x},372 C{x-6},440 {x+5},500 {x},{y2}" fill="none" stroke="{ECRU}" stroke-width="6" stroke-linecap="round"/><rect x="{x-5}" y="{y2-4}" width="10" height="22" rx="3" fill="{g.emb}"/></g>')
    else:
        neck(g, 30)
    if pocket:
        g.part(sym("M600,830 L462,830 L424,1010 L600,1010"))
        g.stitch("M470,842 L436,998", True)
    g.fold("M394,604 C432,626 462,650 482,694", mirror=True)
    g.fold("M430,1090 C446,960 438,880 456,790", 10, .07)
    g.fold("M764,1100 C750,990 768,900 754,820", 10, .07)
    if not pocket or True:
        g.emblem(694, 486, 62)
    return g.svg()


def jacket(color, style="work"):
    g = G(color)
    pat = {"quilt": "quilt", "puffer": "puff"}.get(style)
    if style == "puffer":
        g.part(sym("M600,112 C512,112 458,194 474,306 L522,336 L600,346"), pat=pat)
    g.part("M354,330 C272,400 206,700 152,1040 L250,1070 C286,860 342,690 394,570 Z", pat=pat, mirror=True)
    if style == "puffer":
        g.part("M147,1030 L254,1064 L242,1112 L136,1080 Z", g.lo, pat="riba", mirror=True)
    else:
        g.seam("M163,978 L262,1008", True); g.stitch("M166,968 L264,998", True)
        g.button(226, 1022, 6)
    g.fold("M214,720 C250,738 280,734 302,764", 8, .10, True)
    g.part(sym("M600,304 Q560,300 524,284 C455,296 392,316 344,340 C360,430 375,510 385,590 C379,800 377,1000 380,1218 L600,1218"), pat=pat)
    if style == "work":
        g.part("M524,284 Q600,310 676,284 L600,404 Z", g.inner)
        g.label(600, 312, 50, 26)
        g.part("M648,520 L772,520 L772,650 Q710,668 648,650 Z"); g.stitch("M656,528 L764,528 L764,644 Q710,658 656,644 Z")
        for m in (False, True):
            pass
        g.part("M412,880 L562,880 L562,1086 Q487,1100 412,1086 Z", mirror=True)
        g.stitch("M420,890 L554,890 L554,1078 Q487,1090 420,1078 Z", True)
        g.seam("M600,404 L600,1218"); g.stitch("M580,430 L580,1212")
        for y in range(470, 1180, 172):
            g.button(600, y, 10)
        g.part("M518,278 C550,292 586,342 600,404 L524,446 C492,402 492,330 518,278 Z", mirror=True)
        g.stitch("M526,300 C552,318 578,356 590,398", True)
        g.emblem(710, 586, 50)
    elif style == "quilt":
        g.part("M522,288 Q600,318 678,288 Q600,410 522,288 Z", g.inner)
        g.label(600, 316, 50, 26)
        g.band("M518,288 Q600,416 682,288", 16, g.lo)
        g.band("M600,356 L600,1218", 16, g.lo)
        for y in range(420, 1180, 150):
            g.button(600, y, 9, "#C9B27C")
        g.seam("M430,900 L540,870", True, .4, 3)
        g.emblem(694, 478, 54)
    else:
        g.part(sym("M600,170 C548,170 514,218 522,290 Q548,372 600,372"), g.inner)
        g.label(600, 250)
        g.band("M600,372 L600,1218", 12, g.lo)
        g.seam("M600,372 L600,1218", op=.5, w=2.5)
        g.raw(f'<g filter="url(#sm)"><rect x="593" y="372" width="14" height="34" rx="4" fill="#C9B27C"/></g>')
        g.seam("M440,920 L530,890", True, .45, 3)
        g.part(sym("M600,1170 L381,1170 C380,1190 381,1206 384,1222 L600,1222"), g.lo, "rib")
        g.emblem(694, 478, 56)
    g.fold("M394,604 C432,626 462,650 482,694", mirror=True)
    g.fold("M436,1150 C450,1000 440,900 458,800", 10, .06)
    return g.svg()


def coat(color, belt=False):
    g = G(color)
    g.part("M340,296 C264,372 228,700 208,1012 L302,1024 C314,810 354,620 386,540 Z", mirror=True)
    g.seam("M214,950 L306,962", True); g.button(270, 985, 6)
    g.fold("M250,640 C280,660 310,660 330,690", 8, .10, True)
    g.part(sym("M600,264 Q566,260 532,240 C462,254 386,278 338,300 C354,400 368,480 376,560 C364,850 350,1150 340,1374 L600,1374"))
    g.part("M538,246 Q600,270 662,246 L600,648 Z", g.inner)
    g.label(600, 282)
    g.seam("M600,648 L600,1374", op=.45, w=2.2)
    g.fold("M612,660 L612,1370", 10, .10)
    g.part("M558,292 L520,372 L462,404 L599,652 Z", mirror=True)
    g.part("M530,236 L470,326 L520,374 L560,296 Z", mirror=True)
    g.stitch("M534,380 L476,410 L590,622", True, .3)
    if belt:
        g.part("M362,770 L838,770 L840,826 L360,826 Z")
        g.stitch("M366,778 L834,778"); g.stitch("M366,818 L834,818")
        g.part("M646,790 L700,786 L716,990 L668,998 Z")
        g.raw('<g filter="url(#sm)"><rect x="572" y="760" width="62" height="76" rx="8" fill="none" stroke="#C9B27C" stroke-width="9"/></g>')
    else:
        for y in (720, 880, 1040):
            g.button(628, y, 12)
    g.part("M408,980 L544,980 L544,1026 L408,1026 Z", mirror=True)
    g.stitch("M414,1018 L538,1018", True)
    g.fold("M400,580 C440,620 470,680 480,760", mirror=True)
    g.fold("M450,1340 C460,1200 448,1100 462,1040", 12, .07)
    g.fold("M748,1340 C742,1220 756,1120 746,1060", 12, .07)
    g.emblem(712, 520, 46)
    return g.svg()


def pants(color, style="chino"):
    g = G(color)
    if style == "wide":
        g.part("M410,304 L790,304 C830,600 880,1000 900,1356 L620,1356 C614,1000 606,760 600,624 C594,760 586,1000 580,1356 L300,1356 C320,1000 370,600 410,304 Z")
        g.part("M408,232 L792,232 L792,310 L408,310 Z")
        g.stitch("M414,300 L786,300"); g.stitch("M414,242 L786,242")
        for x in (470, 530):
            g.fold(f"M{x},312 C{x-6},420 {x-22},520 {x-40},640", 7, .13, True)
        g.seam("M455,312 L440,1350", True, .16); g.stitch("M306,1334 L580,1334", True)
        g.button(600, 270, 10)
        g.seam("M600,310 L600,600"); g.stitch("M628,312 C630,430 624,500 602,540")
        g.emblem(716, 372, 40)
    elif style == "jog":
        g.part("M398,312 L802,312 C830,600 822,1000 792,1272 L668,1272 C650,1000 615,770 600,654 C585,770 550,1000 532,1272 L408,1272 C378,1000 370,600 398,312 Z")
        g.part("M406,236 L794,236 L803,320 L397,320 Z", pat="rib")
        g.part("M408,1262 L533,1262 L529,1342 L414,1342 Z", pat="rib", mirror=True)
        g.seam("M600,320 L600,640")
        g.seam("M452,322 C448,400 430,450 396,480", True, .4, 2.4)
        for x, x2, y2 in ((582, 566, 450), (618, 640, 474)):
            g.raw(f'<g filter="url(#sm)"><path d="M{x},284 C{x},340 {x2},380 {x2},{y2}" fill="none" stroke="{ECRU}" stroke-width="6" stroke-linecap="round"/><rect x="{x2-5}" y="{y2-4}" width="10" height="22" rx="3" fill="{g.emb}"/></g>')
        g.fold("M430,900 C470,920 500,915 530,940", 9, .10, True)
        g.fold("M440,1180 C470,1195 500,1190 525,1210", 9, .10, True)
        g.emblem(718, 420, 46)
    else:
        g.part("M402,300 L798,300 C820,600 842,1000 850,1356 L642,1356 C630,1000 612,770 600,644 C588,770 570,1000 558,1356 L350,1356 C358,1000 380,600 402,300 Z")
        g.part("M400,246 L800,246 L800,306 L400,306 Z")
        for x in (446, 540):
            g.part(f"M{x},238 L{x+14},238 L{x+14},314 L{x},314 Z", mirror=True)
        g.button(600, 276, 10)
        g.seam("M600,306 L600,620"); g.stitch("M630,308 C632,430 626,490 602,530")
        g.seam("M468,308 C458,384 430,434 394,456", True, .4, 2.2)
        g.fold("M468,500 L452,1340", 5, .10, True)
        g.stitch("M356,1334 L558,1334", True)
        g.fold("M560,640 C520,660 480,660 440,700", 8, .09, True)
        g.emblem(716, 372, 38)
    return g.svg()


def sneaker(color, accent=None, pair=True):
    g = G(color)
    accent = accent or (ECRU if g.dark else EMERALD)
    sole = "#F3F1EA"

    def one():
        g.part("M206,872 C192,770 198,660 232,598 C262,580 302,588 332,612 C382,664 432,672 474,640 L528,556 C566,552 596,574 606,598 C706,690 856,742 962,782 C1022,802 1046,832 1042,872 Z")
        g.part("M206,872 C196,800 198,730 212,668 L290,690 C288,750 300,810 326,870 Z", accent)
        g.part("M474,640 L528,574 C600,640 690,700 772,738 L740,786 C650,760 548,716 474,640 Z", g.lo)
        g.stitch("M334,800 C450,826 600,826 724,800")
        g.seam("M866,748 C842,792 850,842 872,868", op=.4, w=2.2); g.stitch("M878,752 C856,794 862,840 884,866")
        for i in range(5):
            t = i / 4
            t = .1 + t * .8
            x1, y1 = 524 + 240 * t, 584 + 160 * t
            x2, y2 = 486 + 240 * t, 634 + 160 * t
            g.raw(f'<g filter="url(#sm)"><path d="M{x1},{y1} L{x2},{y2}" stroke="#FBFAF6" stroke-width="6" stroke-linecap="round"/></g>')
        g.part("M168,907 C166,874 196,864 240,864 L992,864 C1042,864 1062,894 1052,932 C1044,964 1004,970 962,970 L232,970 C190,970 170,944 168,907 Z", sole)
        g.raw('<path d="M176,922 L1050,922" stroke="#000" stroke-width="1.6" opacity=".16"/>')
        g.raw(f'<path d="M180,944 L1040,944" stroke="{accent}" stroke-width="4" opacity=".85"/>')
        g.emblem(420, 756, 58, accent if lum(accent) != lum(g.c) else None)

    if pair:
        g.s.append('<g transform="translate(150,-150) scale(.86)">'); one(); g.s.append("</g>")
        g.s.append('<g transform="translate(-40,120)">'); one(); g.s.append("</g>")
    else:
        one()
    return g.svg()


def cap(color):
    g = G(color)
    g.part(sym("M600,780 L350,768 C292,860 372,1016 600,1026"), g.lo)
    for o in (0, 22, 44):
        g.stitch(f"M{352+o},{800+o*.4} C{350+o},{930-o*.4} 480,{1002-o} 600,{1004-o} C720,{1002-o} {850-o},{930-o*.4} {848-o},{800+o*.4}", op=.3)
    g.part(sym("M600,392 C440,392 346,540 340,790 Q470,812 600,812"))
    g.seam("M600,396 L600,810", op=.3)
    g.seam("M560,398 C470,470 430,620 428,800", True, .26)
    g.raw(f'<g filter="url(#sm)"><ellipse cx="600" cy="394" rx="20" ry="9" fill="{g.lo}"/></g>')
    g.raw(f'<circle cx="500" cy="520" r="5" fill="{g.inner}"/>', True)
    g.fold("M360,780 Q470,800 600,800 Q730,800 840,780", 10, .16)
    g.emblem(600, 628, 150)
    return g.svg()


def tote(color):
    g = G(color)
    g.band("M452,560 C452,230 748,230 748,560", 34, g.lo)
    g.part("M326,560 L874,560 L894,1326 L306,1326 Z")
    g.stitch("M330,606 L870,606"); g.stitch("M314,1304 L886,1304")
    g.band("M430,640 L430,560 C430,300 770,300 770,560 L770,640", 36)
    for x in (430, 770):
        g.stitch(f"M{x-13},570 L{x+13},570 L{x+13},636 L{x-13},636 Z M{x-13},570 L{x+13},636 M{x+13},570 L{x-13},636")
    g.fold("M380,700 C420,900 400,1100 430,1280", 12, .07)
    g.fold("M800,720 C780,900 810,1100 790,1290", 12, .07)
    g.emblem(600, 880, 230)
    g.raw(f'<text x="612" y="1110" text-anchor="middle" font-family="Futura, Avenir Next, Helvetica Neue, sans-serif" font-size="54" letter-spacing="24" fill="{g.emb}">ESPER</text>')
    return g.svg()


def scarf(color, stripe=None):
    g = G(color)
    stripe = stripe or g.emb
    for x, y in ((470, 1196), (730, 1296)):
        for i in range(18):
            fx = x - 82 + i * 9.6
            g.raw(f'<path d="M{fx},{y-6} l{(i%3-1)*2},62" stroke="{g.c}" stroke-width="4.6" stroke-linecap="round" filter="url(#sm)"/>')
    g.band("M470,1200 L470,520 C470,320 730,320 730,520 L730,1300", 172, pat="knit")
    g.fold("M470,560 C520,450 680,450 730,560", 16, .14)
    g.fold("M420,700 L420,1180", 9, .08); g.fold("M690,700 L690,1280", 9, .08)
    for x, y in ((470, 1110), (730, 1210)):
        g.raw(f'<path d="M{x-86},{y} h172 M{x-86},{y+28} h172" stroke="{stripe}" stroke-width="10" opacity=".9"/>')
    g.raw(f'<g filter="url(#sm)"><rect x="694" y="1040" width="72" height="72" rx="4" fill="{ECRU}"/></g>')
    g.emblem(730, 1076, 52, EMERALD)
    return g.svg()


def beanie(color):
    g = G(color)
    g.part(sym("M600,400 C450,400 384,550 376,800 L600,800"), pat="rib")
    g.fold("M600,410 C560,520 548,660 548,790", 8, .08, True)
    g.part(sym("M600,772 L364,772 C357,830 359,888 368,940 Q486,956 600,956"), pat="rib")
    g.raw(f'<g filter="url(#sm)"><rect x="556" y="812" width="88" height="94" rx="4" fill="{ECRU}"/></g>')
    g.stitch("M562,818 L638,818 L638,900 L562,900 Z", op=.5)
    g.emblem(600, 859, 62, EMERALD)
    return g.svg()


# --- pages ----------------------------------------------------------------------------------
def place(svg, x=600, y=750, s=1.0, rot=0, sx=None, sy=None):
    sx, sy = sx or s, sy or s
    return f'<g transform="translate({x},{y}) rotate({rot}) scale({sx},{sy}) translate(-600,-780)"><g filter="url(#ground)">{svg}</g></g>'


def kid(svg):
    return place(svg, 600, 770, sx=.84, sy=.74)


def page(body, w=1200, h=1500, bg=("#F2F0EA", "#E2DFD6"), extra=""):
    tints = "".join(
        f'<filter id="t{c.lstrip("#")}" x="-10%" y="-10%" width="120%" height="130%"><feFlood flood-color="{c}"/><feComposite in2="SourceAlpha" operator="in" result="c"/>'
        f'<feGaussianBlur in="SourceAlpha" stdDeviation="1.2"/><feOffset dy="1.5"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .35 0"/><feMerge><feMergeNode/><feMergeNode in="c"/></feMerge></filter>'
        for c in {EMERALD, ECRU, "#ffffff", "#C9B27C", "#013F25", "#0A6B42"})
    return f'''<!doctype html><html><head><meta charset="utf-8"><style>html,body{{margin:0;background:{bg[0]}}}svg{{display:block}}</style></head><body>
<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{bg[0]}"/><stop offset="1" stop-color="{bg[1]}"/></linearGradient>
<radialGradient id="spot" cx=".5" cy=".42" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".10"/></radialGradient>
<filter id="blur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="5"/></filter>
<filter id="sm" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur in="SourceAlpha" stdDeviation="2.2"/><feOffset dy="2.5"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .38 0"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="ground" x="-30%" y="-30%" width="160%" height="170%"><feGaussianBlur in="SourceAlpha" stdDeviation="26"/><feOffset dy="30"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .26 0"/><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>
<filter id="paper"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="5"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 .05 0 0 0 0"/></filter>
{tints}
</defs>
<rect width="{w}" height="{h}" fill="url(#bg)"/><rect width="{w}" height="{h}" fill="url(#spot)"/><rect width="{w}" height="{h}" filter="url(#paper)"/>
{extra}{body}
</svg></body></html>'''


def watermark(x, y, size, color, op):
    return f'<image href="data:image/png;base64,{EMB64}" x="{x-size/2}" y="{y-size/2}" width="{size}" height="{size}" filter="url(#t{color.lstrip("#")})" opacity="{op}"/>'


P = {}  # nom -> (html, largeur, hauteur)


def add(name, svg, **kw):
    P[name] = (page(place(svg, **kw)), 1200, 1500)


def addk(name, svg):
    P[name] = (page(kid(svg)), 1200, 1500)


# Produits : <slug>-1 (face, couleur principale), <slug>-2 (autre couleur ou dos)
add("tshirt-trefle-homme-1", tshirt("blanc"), y=830, s=1.08);            add("tshirt-trefle-homme-2", tshirt("emeraude"), y=830, s=1.08)
add("tshirt-trefle-homme-3", tshirt("noir", back=True), y=830, s=1.08)
add("polo-pique-homme-1", tshirt("marine", polo=True, tip=ECRU), y=830, s=1.08); add("polo-pique-homme-2", tshirt("blanc", polo=True, tip=EMERALD), y=830, s=1.08)
add("sweat-cercle-homme-1", sweat("gris"));                add("sweat-cercle-homme-2", sweat("emeraude"))
add("pull-merinos-homme-1", sweat("ecru", knit=True));     add("pull-merinos-homme-2", sweat("marine", knit=True))
add("surchemise-atelier-homme-1", jacket("sable"));        add("surchemise-atelier-homme-2", jacket("marine"))
add("manteau-laine-homme-1", coat("noir"), y=720, s=.97);  add("manteau-laine-homme-2", coat("sable"), y=720, s=.97)
add("chino-homme-1", pants("sable"), y=760);               add("chino-homme-2", pants("marine"), y=760)
add("baskets-cuir-homme-1", sneaker("blanc"));             add("baskets-cuir-homme-2", sneaker("noir"))
add("casquette-trefle-1", cap("emeraude"), y=870);         add("casquette-trefle-2", cap("ecru"), y=870)
add("tshirt-trefle-femme-1", tshirt("ecru"), y=830, sx=1.0, sy=1.06);  add("tshirt-trefle-femme-2", tshirt("emeraude"), y=830, sx=1.0, sy=1.06)
add("pull-col-montant-femme-1", sweat("ecru", knit=True, roll=True), y=800); add("pull-col-montant-femme-2", sweat("emeraude", knit=True, roll=True), y=800)
add("manteau-ceinture-femme-1", coat("sable", belt=True), y=720, s=.97); add("manteau-ceinture-femme-2", coat("noir", belt=True), y=720, s=.97)
add("veste-matelassee-femme-1", jacket("emeraude", "quilt")); add("veste-matelassee-femme-2", jacket("noir", "quilt"))
add("pantalon-large-femme-1", pants("noir", "wide"), y=760); add("pantalon-large-femme-2", pants("ecru", "wide"), y=760)
add("jogging-femme-1", pants("gris", "jog"), y=770);        add("jogging-femme-2", pants("emeraude", "jog"), y=770)
add("baskets-femme-1", sneaker("blanc", "#C9B27C"));        add("baskets-femme-2", sneaker("emeraude", ECRU))
add("tote-bag-1", tote("ecru"), y=760, s=.95);              add("tote-bag-2", tote("noir"), y=760, s=.95)
add("echarpe-laine-1", scarf("emeraude"), y=770);           add("echarpe-laine-2", scarf("gris", EMERALD), y=770)
addk("tshirt-trefle-enfant-1", tshirt("blanc"));            addk("tshirt-trefle-enfant-2", tshirt("emeraude"))
addk("sweat-capuche-enfant-1", sweat("emeraude", hood=True, pocket=True)); addk("sweat-capuche-enfant-2", sweat("gris", hood=True, pocket=True))
addk("jogging-enfant-1", pants("marine", "jog"));           addk("jogging-enfant-2", pants("gris", "jog"))
addk("doudoune-enfant-1", jacket("emeraude", "puffer"));    addk("doudoune-enfant-2", jacket("marine", "puffer"))
add("bonnet-enfant-1", beanie("emeraude"), y=880, s=.9);    add("bonnet-enfant-2", beanie("ecru"), y=880, s=.9)

# Univers (portrait) et campagne (large)
P["univers-homme"] = (page(
    place(coat("noir"), 500, 700, .92, -4) + place(sweat("gris"), 880, 1000, .62, 9) + place(sneaker("blanc"), 380, 1260, .5, -6),
    bg=("#E4E9E3", "#CBD4CC"), extra=watermark(900, 330, 520, "#ffffff", .5)), 1200, 1500)
P["univers-femme"] = (page(
    place(coat("sable", belt=True), 690, 700, .92, 4) + place(sweat("ecru", knit=True, roll=True), 330, 1010, .6, -8) + place(tote("noir"), 900, 1200, .42, 7),
    bg=("#F1E9DC", "#E0D3BF"), extra=watermark(300, 330, 520, "#ffffff", .5)), 1200, 1500)
P["univers-enfant"] = (page(
    place(sweat("emeraude", hood=True, pocket=True), 520, 660, .8, -5, ) + place(pants("gris", "jog"), 860, 1030, .58, 8) + place(beanie("ecru"), 330, 1200, .5, -10),
    bg=("#EEF1E6", "#D9E0CC"), extra=watermark(900, 300, 480, "#ffffff", .55)), 1200, 1500)
P["campagne-accueil"] = (page(
    place(coat("sable"), 1380, 700, .86, -3) + place(sweat("ecru", knit=True), 1880, 640, .8, 6)
    + place(tshirt("blanc"), 1020, 870, .62, -8) + place(sneaker("blanc"), 1950, 1130, .5, 4) + place(cap("ecru"), 1560, 1150, .42, -6),
    w=2400, h=1350, bg=("#05603A", "#013F25"), extra=watermark(520, 640, 900, "#0A6B42", .9)), 2400, 1350)


def render(name):
    html, w, h = P[name]
    hp = os.path.join(HERE, "html", name + ".html")
    png = os.path.join(HERE, "png", name + ".png")
    jpg = os.path.join(HERE, "out", name + ".jpg")
    open(hp, "w").write(html)
    subprocess.run([CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1",
                    f"--user-data-dir={HERE}/.chrome/{name}", f"--window-size={w},{h}", f"--screenshot={png}", "file://" + hp],
                   check=True, capture_output=True, timeout=120)
    subprocess.run(["magick", png, "-strip", "-interlace", "Plane", "-sampling-factor", "4:2:0", "-quality", "84", jpg], check=True)
    return name, os.path.getsize(jpg)


if __name__ == "__main__":
    for d in ("html", "png", "out", ".chrome"):
        os.makedirs(os.path.join(HERE, d), exist_ok=True)
    names = sys.argv[1:] or list(P)
    with ThreadPoolExecutor(6) as ex:
        for n, size in ex.map(render, names):
            print(f"{n}: {size//1024} Ko")
