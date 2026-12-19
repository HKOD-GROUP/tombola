#!/usr/bin/env python3
"""Planche-contact : python3 sheet.py nom id1 id2 ... (vignettes Pexels)."""
import sys, os, subprocess
from concurrent.futures import ThreadPoolExecutor
from PIL import Image, ImageDraw
B = os.path.dirname(os.path.abspath(__file__))
def get(i):
    p = f"{B}/thumbs/{i}.jpg"
    if not os.path.exists(p) or os.path.getsize(p) < 2000:
        subprocess.run(["curl", "-sS", "-f", "-A", "Mozilla/5.0", "-o", p,
                        f"https://images.pexels.com/photos/{i}/pexels-photo-{i}.jpeg?auto=compress&cs=tinysrgb&w=420"])
    return p
name, ids = sys.argv[1], sys.argv[2:]
with ThreadPoolExecutor(8) as ex: paths = list(ex.map(get, ids))
W, H, cols = 330, 440, 5
rows = (len(ids) + cols - 1) // cols
sh = Image.new("RGB", (W * cols, (H + 22) * rows), "white"); d = ImageDraw.Draw(sh)
for k, (i, p) in enumerate(zip(ids, paths)):
    x, y = (k % cols) * W, (k // cols) * (H + 22)
    try:
        im = Image.open(p).convert("RGB"); im.thumbnail((W - 4, H))
        sh.paste(im, (x + 2, y + 22))
        d.text((x + 4, y + 4), f"{i} {Image.open(p).size}", fill="black")
    except Exception as e:
        d.text((x + 4, y + 4), f"{i} ERR", fill="red")
sh.save(f"{B}/sheets/{name}.jpg", quality=80); print(name, sh.size)
