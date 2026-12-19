#!/usr/bin/env python3
"""Vérifie sur l'API publique que chaque produit sert ses nouvelles images (HTTP 200) et que rien d'autre n'a bougé."""
import json, os, sys, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); API = "https://api.hkodgroup.com/api/v1/esper/public"
def get(u, tok=None):
    r = urllib.request.Request(u, headers={"Authorization": "Bearer " + tok} if tok else {})
    return json.loads(urllib.request.urlopen(r, timeout=60).read())
def status(u):
    try: return urllib.request.urlopen(urllib.request.Request(u, method="HEAD"), timeout=60).status
    except Exception as e: return str(e)
up = json.load(open(HERE + "/uploads.json")); mine = set(up.values()); bad = 0; urls = set()
before = {p["slug"]: p for p in json.load(open(HERE + "/products.before.json"))["items"]}
for slug, b in sorted(before.items()):
    d = get(f"{API}/products/{slug}")
    imgs = d["images"]; photo = [u in mine for u in imgs]; urls.update(imgs); urls.update(x for x in (d.get("imageUrl"), d.get("hoverImageUrl")) if x)
    exp = sorted(v for k, v in up.items() if k.rsplit("-", 1)[0] == slug)
    ok = sorted(imgs) == exp if exp else imgs == [i["url"] for i in b["images"]]
    price = d["priceCents"] == b["priceCents"] and d["compareAtPriceCents"] == b["compareAtPriceCents"]
    bad += not (ok and price)
    print(("OK " if ok and price else "KO "), slug, f"{sum(photo)} photo(s)" if exp else "illustration conservée", sorted({v["colorName"] for v in d["variants"]}))
s = get(f"{API}/shop"); print("réglages publics :", {k: (v in mine) for k, v in s.items() if k.endswith("ImageUrl")}); urls.update(v for k, v in s.items() if k.endswith("ImageUrl") and v)
t = get(f"{API}/site")["texts"]; print("textes de site :", {k: (v in mine) for k, v in t.items() if k.endswith("image")}); urls.update(v for k, v in t.items() if k.endswith("image") and v)
urls.update(mine)
st = {u: status(u) for u in sorted(urls)}; ko = {u: c for u, c in st.items() if c != 200}
print(len(st), "URL vérifiées,", len(ko), "en échec", ko or ""); print("produits en écart :", bad)
