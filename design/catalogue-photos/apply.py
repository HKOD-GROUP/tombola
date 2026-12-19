#!/usr/bin/env python3
"""Remplace les illustrations ESPER par les photos de photos/ via l'API d'admin.

Rejouable : les URL téléversées sont gardées dans uploads.json. Seuls changent les images des produits
listés, le nom/teinte d'une couleur quand RECOLOR le demande, les quatre visuels des réglages et les
textes de site de type image. Prix, stocks (omis donc conservés), concours : intacts. Rien n'est supprimé.
Usage : ESPER_ADMIN_PASSWORD=... python3 apply.py [--dry]
"""
import json, os, subprocess, sys, urllib.request, urllib.error
from build import SPEC

HERE = os.path.dirname(os.path.abspath(__file__))
API = os.environ.get("ESPER_API", "https://api.hkodgroup.com/api/v1/esper")
PASSWORD = os.environ.get("ESPER_ADMIN_PASSWORD", "esper")
DRY = "--dry" in sys.argv
CACHE = os.path.join(HERE, "uploads.json")
TOKEN = None
# Couleur dont la photo s'écarte nettement : (slug, ancien nom) -> (nouveau nom, teinte)
RECOLOR = {("veste-matelassee", "Émeraude"): ("Vert sauge", "#C5CBBB")}
SETTINGS = {"heroImageUrl": "campagne-accueil", "menImageUrl": "univers-homme", "womenImageUrl": "univers-femme", "kidsImageUrl": "univers-enfant"}
TEXTS = {"story.image": "histoire-1", "story.secondary.image": "histoire-2", "seo.image": "partage"}
PLACES = set(SETTINGS.values()) | set(TEXTS.values())


def call(method, path, body=None):
    req = urllib.request.Request(API + path, method=method, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Content-Type": "application/json", **({"Authorization": "Bearer " + TOKEN} if TOKEN else {})})
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            return json.loads(r.read() or b"null")
    except urllib.error.HTTPError as e:
        raise SystemExit(f"{method} {path} -> {e.code} {e.read().decode()[:500]}")


def upload(name, cache):
    if name in cache:
        return cache[name]
    r = subprocess.run(["curl", "-sS", "-f", "-X", "POST", API + "/admin-console/uploads", "-H", "Authorization: Bearer " + TOKEN,
                        "-F", f"file=@{os.path.join(HERE, 'photos', name + '.jpg')};type=image/jpeg"], capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(f"upload {name}: {r.stderr} {r.stdout}")
    cache[name] = json.loads(r.stdout)["url"]
    json.dump(cache, open(CACHE, "w"), indent=1)
    return cache[name]


def main():
    global TOKEN
    TOKEN = call("POST", "/admin-console/session", {"password": PASSWORD})["token"]
    cache = json.load(open(CACHE)) if os.path.exists(CACHE) else {}
    by_slug = {}
    for name in SPEC:
        if name not in PLACES:
            by_slug.setdefault(name.rsplit("-", 1)[0], []).append(name)
    products = {p["slug"]: p for p in call("GET", "/admin-console/products?page=0&pageSize=100")["items"]}
    for slug, names in sorted(by_slug.items()):
        p = call("GET", "/admin-console/products/" + products[slug]["id"])
        if DRY:
            print("à mettre à jour :", slug, names); continue
        images = [{"url": upload(n, cache), "position": i} for i, n in enumerate(sorted(names))]
        variants = []
        for v in p["variants"]:
            name, hexa = RECOLOR.get((slug, v["colorName"]), (v["colorName"], v["colorHex"]))
            variants.append({"sku": v["sku"], "size": v["size"], "colorName": name, "colorHex": hexa, "active": v["active"]})
        body = {k: p[k] for k in ("slug", "name", "description", "universe", "categoryId", "priceCents", "compareAtPriceCents",
                                  "sizeGuide", "active", "featured", "isNew")}
        body.update(images=images, variants=variants)
        r = call("PUT", "/admin-console/products/" + p["id"], body)
        assert r["priceCents"] == p["priceCents"] and [v["stock"] for v in r["variants"]] == [v["stock"] for v in p["variants"]], slug
        print("produit :", slug, len(r["images"]), "photo(s)")
    print("restent en illustration :", sorted(set(products) - set(by_slug)))
    if DRY:
        return
    s = call("GET", "/admin-console/settings")
    for field, name in SETTINGS.items():
        s[field] = upload(name, cache)
    call("PUT", "/admin-console/settings", s)
    call("PUT", "/admin-console/site-texts", {"values": {k: upload(n, cache) for k, n in TEXTS.items()}})
    print("réglages et textes de site : visuels mis à jour ;", len(cache), "fichiers téléversés")


if __name__ == "__main__":
    main()
