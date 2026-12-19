#!/usr/bin/env python3
"""Catalogue de démonstration ESPER : téléverse les visuels et crée les produits par l'API d'admin.

Rejouable : les URL déjà téléversées sont gardées dans uploads.json, un produit dont le slug
existe déjà n'est pas recréé, et les réglages ne sont modifiés que pour les visuels encore vides
(ou déjà posés par ce script). Rien n'est supprimé.
Usage : ESPER_ADMIN_PASSWORD=... python3 seed.py [--dry]
"""
import hashlib, json, os, subprocess, sys, urllib.request, urllib.error

HERE = os.path.dirname(os.path.abspath(__file__))
API = os.environ.get("ESPER_API", "https://api.hkodgroup.com/api/v1/esper")
PASSWORD = os.environ.get("ESPER_ADMIN_PASSWORD", "esper")
DRY = "--dry" in sys.argv
OUT = os.path.join(HERE, "out")
CACHE = os.path.join(HERE, "uploads.json")
TOKEN = None


def call(method, path, body=None):
    req = urllib.request.Request(API + path, method=method,
                                 data=json.dumps(body).encode() if body is not None else None,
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
                        "-F", f"file=@{os.path.join(OUT, name)};type=image/jpeg"], capture_output=True, text=True)
    if r.returncode:
        raise SystemExit(f"upload {name}: {r.stderr} {r.stdout}")
    cache[name] = json.loads(r.stdout)["url"]
    json.dump(cache, open(CACHE, "w"), indent=1)
    return cache[name]


C = {"Blanc": "#FFFFFF", "Noir": "#171717", "Émeraude": "#025532", "Écru": "#EDE6D6", "Sable": "#CDB99A",
     "Gris chiné": "#B9BABC", "Marine": "#1F2A44"}
ADULT = ["XS", "S", "M", "L", "XL", "XXL"]
WOMEN = ["XS", "S", "M", "L", "XL"]
KIDS = ["4 ans", "6 ans", "8 ans", "10 ans", "12 ans"]
ENGAGEMENT = "10 % du chiffre d'affaires ESPER sont reversés à des associations : la chance des uns fait le bonheur des autres."

GUIDE_HAUT = """Mesures du vêtement à plat, en cm (largeur poitrine / longueur).

| Taille | Poitrine | Longueur |
|---|---|---|
| XS | 48 | 66 |
| S | 50 | 68 |
| M | 53 | 70 |
| L | 56 | 72 |
| XL | 59 | 74 |
| XXL | 62 | 76 |

Entre deux tailles, prenez la plus grande pour un tombé plus ample."""
GUIDE_BAS_H = """Tour de taille et longueur d'entrejambe, en cm.

| Taille | Tour de taille | Entrejambe |
|---|---|---|
| 38 | 76 | 80 |
| 40 | 80 | 81 |
| 42 | 84 | 82 |
| 44 | 88 | 82 |
| 46 | 92 | 83 |
| 48 | 96 | 83 |"""
GUIDE_BAS_F = """Tour de taille et tour de hanches, en cm.

| Taille | Tour de taille | Hanches |
|---|---|---|
| 34 | 62 | 88 |
| 36 | 66 | 92 |
| 38 | 70 | 96 |
| 40 | 74 | 100 |
| 42 | 78 | 104 |
| 44 | 82 | 108 |"""
GUIDE_JOG = """Tour de taille élastiqué, en cm.

| Taille | Tour de taille | Entrejambe |
|---|---|---|
| XS | 60-66 | 74 |
| S | 64-70 | 75 |
| M | 68-76 | 76 |
| L | 74-82 | 77 |
| XL | 80-88 | 78 |"""
GUIDE_ENFANT = """Choisissez la taille d'après la stature de l'enfant.

| Taille | Stature | Poitrine |
|---|---|---|
| 4 ans | 99-104 cm | 56 cm |
| 6 ans | 111-116 cm | 60 cm |
| 8 ans | 123-128 cm | 64 cm |
| 10 ans | 135-140 cm | 70 cm |
| 12 ans | 147-152 cm | 76 cm |"""
GUIDE_CHAUSSURES = "Nos baskets chaussent normalement. Entre deux pointures, prenez la pointure au-dessus. Longueur du pied : 40 = 25,4 cm ; 41 = 26 cm ; 42 = 26,7 cm ; 43 = 27,3 cm ; 44 = 28 cm ; 45 = 28,6 cm."
GUIDE_CHAUSSURES_F = "Nos baskets chaussent normalement. Entre deux pointures, prenez la pointure au-dessus. Longueur du pied : 36 = 22,8 cm ; 37 = 23,5 cm ; 38 = 24,1 cm ; 39 = 24,8 cm ; 40 = 25,4 cm ; 41 = 26 cm."


def d(*paras):
    return "\n\n".join(paras + (ENGAGEMENT,))


# slug, code SKU, nom, univers, catégorie, prix, prix barré, couleurs (ordre des visuels), tailles, guide, featured, isNew, nb visuels, description
PRODUCTS = [
    ("t-shirt-trefle-homme", "TSH", "T-shirt Trèfle brodé", "MEN", "t-shirts", 4500, None, ["Blanc", "Émeraude", "Noir"], ADULT, GUIDE_HAUT, True, False, "tshirt-trefle-homme", 3,
     d("Le t-shirt signature ESPER. Jersey de coton biologique peigné 190 g/m², main dense et douce, trèfle celtique brodé ton sur ton côté cœur et rappel discret sous la nuque.",
       "Coupe droite, épaules ajustées, col rond côtelé qui ne se déforme pas.",
       "Entretien : lavage à 30 °C sur l'envers, pas de sèche-linge, repassage doux hors broderie.")),
    ("polo-pique-heritage", "POL", "Polo piqué Héritage", "MEN", "t-shirts", 6900, None, ["Marine", "Blanc", "Émeraude"], ADULT, GUIDE_HAUT, False, False, "polo-pique-homme", 2,
     d("Un polo en maille piquée de coton à longues fibres 220 g/m², col et bas de manches soulignés d'un liseré contrasté, patte deux boutons en nacre.",
       "Coupe ajustée sans être près du corps, fentes côtés pour l'aisance.",
       "Entretien : lavage à 30 °C, séchage à plat, repassage à basse température.")),
    ("sweat-cercle-col-rond", "SWC", "Sweat Cercle col rond", "MEN", "pulls", 8900, None, ["Gris chiné", "Émeraude", "Noir"], ADULT, GUIDE_HAUT, True, True, "sweat-cercle-homme", 2,
     d("Molleton bouclette 380 g/m² en coton biologique, intérieur non gratté pour une tenue impeccable lavage après lavage. Trèfle ESPER brodé sur la poitrine.",
       "Coupe décontractée, épaules légèrement tombantes, bords-côtes épais au col, aux poignets et à la taille.",
       "Entretien : lavage à 30 °C sur l'envers, séchage à l'air libre.")),
    ("pull-merinos-maille-fine", "PMH", "Pull mérinos maille fine", "MEN", "pulls", 12900, 14900, ["Écru", "Marine"], ADULT, GUIDE_HAUT, False, False, "pull-merinos-homme", 2,
     d("100 % laine mérinos extra-fine, tricotée en point texturé. Chaud, léger, naturellement respirant, il se porte seul ou sous un manteau.",
       "Coupe droite, col rond, finitions côtelées.",
       "Entretien : lavage à la main ou programme laine à froid, séchage à plat. Ne pas suspendre.")),
    ("surchemise-atelier", "SUR", "Surchemise Atelier", "MEN", "vestes-et-manteaux", 14900, None, ["Sable", "Marine"], ADULT, GUIDE_HAUT, False, True, "surchemise-atelier-homme", 2,
     d("Une veste de travail revisitée en sergé de coton épais 320 g/m², trois poches plaquées surpiquées, boutons en corozo, trèfle brodé sur la poche poitrine.",
       "Coupe droite et légèrement ample, pensée pour se superposer à un pull.",
       "Entretien : lavage à 30 °C, repassage à température moyenne. La toile se patine avec le temps.")),
    ("manteau-laine-long", "MLH", "Manteau long en laine", "MEN", "vestes-et-manteaux", 28900, 32900, ["Noir", "Sable"], ADULT[1:], GUIDE_HAUT, True, False, "manteau-laine-homme", 2,
     d("Drap de laine vierge et cachemire (90/10) tissé en Italie, entièrement doublé. Col cranté, boutonnage simple, deux poches à rabat et une poche intérieure.",
       "Coupe droite, longueur sous le genou, épaule construite.",
       "Entretien : nettoyage à sec uniquement. Brosser et aérer entre deux ports.")),
    ("chino-coupe-droite", "CHI", "Chino coupe droite", "MEN", "pantalons", 9900, None, ["Sable", "Marine", "Noir"], ["38", "40", "42", "44", "46", "48"], GUIDE_BAS_H, False, False, "chino-homme", 2,
     d("Twill de coton stretch (98 % coton, 2 % élasthanne) 280 g/m², teinture pièce pour une couleur profonde. Poches italiennes, deux poches passepoilées au dos.",
       "Coupe droite, taille mi-haute, jambe nette qui tombe sur la chaussure.",
       "Entretien : lavage à 30 °C sur l'envers, repassage à température moyenne.")),
    ("baskets-cuir-minimal", "BKH", "Baskets cuir Minimal", "MEN", "chaussures", 15900, None, ["Blanc", "Noir"], ["40", "41", "42", "43", "44", "45"], GUIDE_CHAUSSURES, True, False, "baskets-cuir-homme", 2,
     d("Cuir pleine fleur tanné sans chrome, doublure cuir, semelle cousue en caoutchouc naturel. Trèfle embossé sur le quartier, contrefort contrasté.",
       "Forme basse et épurée, chaussant normal.",
       "Entretien : chiffon humide et lait pour cuir lisse. Ne pas passer en machine.")),
    ("casquette-trefle", "CAS", "Casquette Trèfle", "MEN", "accessoires", 3900, None, ["Émeraude", "Écru", "Noir"], ["TU"], None, False, False, "casquette-trefle", 2,
     d("Casquette six panneaux en sergé de coton brossé, grand trèfle brodé en relief, œillets brodés et visière surpiquée.",
       "Taille unique, serrage réglable au dos par boucle métal.",
       "Entretien : nettoyage à la main à l'eau tiède, séchage à l'air libre.")),
    ("t-shirt-trefle-femme", "TSF", "T-shirt Trèfle brodé", "WOMEN", "t-shirts", 4500, None, ["Écru", "Émeraude", "Blanc"], WOMEN, GUIDE_HAUT, False, True, "tshirt-trefle-femme", 2,
     d("Jersey de coton biologique peigné 180 g/m², toucher doux et tombé fluide. Trèfle celtique brodé côté cœur.",
       "Coupe droite légèrement raccourcie, manches courtes, col rond côtelé.",
       "Entretien : lavage à 30 °C sur l'envers, pas de sèche-linge.")),
    ("pull-col-montant-maille", "PCF", "Pull col montant en maille", "WOMEN", "pulls", 13900, None, ["Écru", "Émeraude"], WOMEN, GUIDE_HAUT, True, False, "pull-col-montant-femme", 2,
     d("Maille texturée en laine mérinos et cachemire (85/15), col montant côtelé, poignets à revers. Une pièce enveloppante et lumineuse.",
       "Coupe ample, épaules tombantes, longueur aux hanches.",
       "Entretien : lavage à la main à froid, séchage à plat sur une serviette.")),
    ("manteau-ceinture-laine", "MCF", "Manteau ceinturé en laine", "WOMEN", "vestes-et-manteaux", 29900, None, ["Sable", "Noir"], WOMEN, GUIDE_HAUT, True, True, "manteau-ceinture-femme", 2,
     d("Drap de laine double face (80 % laine vierge, 20 % polyamide recyclé), col cranté, ceinture à boucle dorée, deux poches à rabat.",
       "Coupe longue et fluide, taille marquée par la ceinture, se porte ouvert ou fermé.",
       "Entretien : nettoyage à sec uniquement.")),
    ("veste-matelassee", "VMF", "Veste matelassée", "WOMEN", "vestes-et-manteaux", 17900, 21900, ["Émeraude", "Noir"], WOMEN, GUIDE_HAUT, False, False, "veste-matelassee-femme", 2,
     d("Veste légère matelassée losanges, extérieur en polyamide recyclé déperlant, garnissage en ouate recyclée, pressions dorées gravées.",
       "Coupe droite, col rond gansé, deux poches passepoilées.",
       "Entretien : lavage à 30 °C programme délicat, séchage à plat.")),
    ("pantalon-large-taille-haute", "PLF", "Pantalon large taille haute", "WOMEN", "pantalons", 11900, None, ["Noir", "Écru"], ["34", "36", "38", "40", "42", "44"], GUIDE_BAS_F, False, False, "pantalon-large-femme", 2,
     d("Crêpe de laine mélangée au tombé lourd, taille haute à pinces, pli marqué devant. Une ligne longue et nette.",
       "Jambe large, se porte avec des baskets ou un talon.",
       "Entretien : nettoyage à sec, repassage sur l'envers à basse température.")),
    ("jogging-premium-femme", "JOF", "Jogging premium", "WOMEN", "pantalons", 8900, None, ["Gris chiné", "Émeraude"], WOMEN, GUIDE_JOG, False, True, "jogging-femme", 2,
     d("Molleton bouclette 350 g/m² en coton biologique, taille élastiquée côtelée avec cordon, chevilles resserrées, trèfle brodé sur la cuisse.",
       "Coupe fuselée et confortable, deux poches côtés.",
       "Entretien : lavage à 30 °C sur l'envers, séchage à l'air libre.")),
    ("baskets-cuir-femme", "BKF", "Baskets cuir Lumière", "WOMEN", "chaussures", 14900, None, ["Blanc", "Émeraude"], ["36", "37", "38", "39", "40", "41"], GUIDE_CHAUSSURES_F, False, False, "baskets-femme", 2,
     d("Cuir pleine fleur souple, doublure cuir, semelle cousue en caoutchouc naturel. Contrefort contrasté et trèfle embossé.",
       "Forme basse et fine, chaussant normal.",
       "Entretien : chiffon humide et lait pour cuir lisse.")),
    ("tote-bag-trefle", "TOT", "Tote bag Trèfle", "WOMEN", "accessoires", 2900, None, ["Écru", "Noir"], ["TU"], None, False, False, "tote-bag", 2,
     d("Cabas en toile de coton biologique épaisse 400 g/m², anses renforcées par couture en croix, grand trèfle sérigraphié et poche intérieure.",
       "Dimensions : 38 × 42 cm, soufflet 10 cm. Anses longues pour un porté épaule.",
       "Entretien : lavage à 30 °C, séchage à l'air libre.")),
    ("echarpe-laine-cachemire", "ECH", "Écharpe laine et cachemire", "WOMEN", "accessoires", 6900, 7900, ["Émeraude", "Gris chiné", "Sable"], ["TU"], None, False, False, "echarpe-laine", 2,
     d("Écharpe tricotée en laine mérinos et cachemire (90/10), double rayure aux extrémités, franges et écusson trèfle cousu.",
       "Dimensions : 30 × 190 cm. Pièce mixte.",
       "Entretien : lavage à la main à froid, séchage à plat.")),
    ("t-shirt-trefle-enfant", "TSK", "T-shirt Trèfle enfant", "KIDS", "t-shirts", 2500, None, ["Blanc", "Émeraude", "Marine"], KIDS, GUIDE_ENFANT, True, False, "tshirt-trefle-enfant", 2,
     d("Le t-shirt signature en version enfant : jersey de coton biologique 170 g/m² certifié sans substances nocives, trèfle brodé côté cœur.",
       "Coupe droite confortable, col rond côtelé renforcé.",
       "Entretien : lavage à 40 °C, résiste aux lavages fréquents.")),
    ("sweat-capuche-enfant", "SCK", "Sweat à capuche enfant", "KIDS", "pulls", 5900, None, ["Émeraude", "Gris chiné"], KIDS, GUIDE_ENFANT, False, True, "sweat-capuche-enfant", 2,
     d("Molleton gratté tout doux en coton biologique 320 g/m², capuche doublée, poche kangourou, trèfle brodé.",
       "Coupe ample pour bouger librement, bords-côtes aux poignets et à la taille.",
       "Entretien : lavage à 30 °C sur l'envers, séchage à l'air libre.")),
    ("jogging-enfant", "JOK", "Jogging molleton enfant", "KIDS", "pantalons", 4500, None, ["Marine", "Gris chiné"], KIDS, GUIDE_ENFANT, False, False, "jogging-enfant", 2,
     d("Molleton bouclette en coton biologique 300 g/m², taille élastiquée avec cordon, genoux renforcés à l'intérieur, chevilles côtelées.",
       "Coupe fuselée, deux poches côtés.",
       "Entretien : lavage à 40 °C sur l'envers.")),
    ("doudoune-legere-enfant", "DOK", "Doudoune légère à capuche", "KIDS", "vestes-et-manteaux", 9900, 11900, ["Émeraude", "Marine"], KIDS, GUIDE_ENFANT, True, False, "doudoune-enfant", 2,
     d("Doudoune légère et chaude, extérieur déperlant en polyamide recyclé, garnissage en ouate recyclée, capuche fixe et zip protégé au menton.",
       "Coupe droite, poignets et bas côtelés pour garder la chaleur.",
       "Entretien : lavage à 30 °C programme délicat, séchage à plat.")),
    ("bonnet-cotele-enfant", "BOK", "Bonnet côtelé enfant", "KIDS", "accessoires", 2200, None, ["Émeraude", "Écru"], ["2-6 ans", "6-12 ans"], None, False, True, "bonnet-enfant", 2,
     d("Bonnet en maille côtelée de laine mérinos et coton (50/50), doux et qui ne gratte pas, revers avec écusson trèfle.",
       "Deux tailles : 2-6 ans (tour de tête 50-52 cm) et 6-12 ans (53-55 cm).",
       "Entretien : lavage à la main à froid, séchage à plat.")),
]

CODE = {"Blanc": "BLA", "Noir": "NOI", "Émeraude": "EME", "Écru": "ECR", "Sable": "SAB", "Gris chiné": "GRI", "Marine": "MAR"}


def stock(sku):
    """Stock déterministe : ~10 % en rupture, ~14 % bas (1 à 3), le reste entre 5 et 28."""
    h = int(hashlib.md5(sku.encode()).hexdigest(), 16)
    r = h % 100
    if r < 10:
        return 0
    if r < 24:
        return 1 + h // 100 % 3
    return 5 + h // 100 % 24


def main():
    global TOKEN
    TOKEN = call("POST", "/admin-console/session", {"password": PASSWORD})["token"]
    cache = json.load(open(CACHE)) if os.path.exists(CACHE) else {}
    cats = {c["slug"]: c["id"] for c in call("GET", "/admin-console/categories")}
    existing, page = {}, 0
    while True:
        r = call("GET", f"/admin-console/products?page={page}&pageSize=100")
        existing.update({p["slug"]: p for p in r["items"]})
        page += 1
        if page >= r["totalPages"]:
            break
    created = variants = images = 0
    for (slug, code, name, universe, cat, price, compare, colors, sizes, guide, featured, is_new, img, nimg, desc) in PRODUCTS:
        if slug in existing:
            print("déjà présent :", slug)
            continue
        vs = []
        for col in colors:
            for size in sizes:
                sku = f"ESP-{code}-{CODE[col]}-{size.replace(' ', '').upper()}"
                vs.append({"sku": sku, "size": size, "colorName": col, "colorHex": C[col], "stock": stock(sku), "active": True})
        if DRY:
            print("à créer :", slug, len(vs), "variantes")
            continue
        imgs = [{"url": upload(f"{img}-{i}.jpg", cache), "position": i - 1} for i in range(1, nimg + 1)]
        body = {"slug": slug, "name": name, "description": desc, "universe": universe, "categoryId": cats[cat], "priceCents": price,
                "compareAtPriceCents": compare, "sizeGuide": guide, "images": imgs, "variants": vs, "active": True,
                "featured": featured, "isNew": is_new}
        p = call("POST", "/admin-console/products", body)
        created += 1; variants += len(p["variants"]); images += len(p["images"])
        print("créé :", p["slug"], len(p["variants"]), "variantes", len(p["images"]), "images")
    # Réglages : objet complet relu, seuls les visuels changent.
    if not DRY:
        s = call("GET", "/admin-console/settings")
        mine = set(cache.values())
        changed = False
        for field, name in (("heroImageUrl", "campagne-accueil.jpg"), ("menImageUrl", "univers-homme.jpg"),
                            ("womenImageUrl", "univers-femme.jpg"), ("kidsImageUrl", "univers-enfant.jpg")):
            if not s.get(field) or s[field] in mine:
                url = upload(name, cache)
                if s.get(field) != url:
                    s[field] = url; changed = True
            else:
                print("réglage conservé (déjà renseigné par ailleurs) :", field)
        if changed:
            call("PUT", "/admin-console/settings", s)
            print("réglages : visuels mis à jour")
    print(f"total : {created} produits, {variants} variantes, {images} images produit ; {len(cache)} fichiers téléversés")


if __name__ == "__main__":
    main()
