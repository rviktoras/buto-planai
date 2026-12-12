"""pavyzdinis: baldai pakeičiami prekėmis iš irankiai/redaktorius/katalogas-prekes.json (sutarta 2026-12-09).
Paleidus įrašoma nauja plano versija per redaktoriaus serverį (localhost:8123). Indeksai nekeičiami."""
import json, pathlib, sys, urllib.request
D = pathlib.Path(__file__).resolve().parents[1]
K = json.loads((D.parents[1] / "irankiai/redaktorius/katalogas-prekes.json").read_text(encoding="utf-8"))
ART = {x["article"]: x for x in K["prekes"]}
def preke(a):
    x = ART[a]
    return {k: x[k] for k in ("brand", "name", "desc", "article", "price", "url", "w", "d", "h")} | {"tikrinta": K["tikrinta"]}
def box(x0, y0, x1, y1, **kw):
    return dict(x0=round(x0, 3), y0=round(y0, 3), x1=round(x1, 3), y1=round(y1, 3), tikra=True, **kw)

Pl = json.loads((D / "duomenys/plan.json").read_text(encoding="utf-8"))
W = json.loads((D / "duomenys/walls.json").read_text(encoding="utf-8"))
X0, XR = 3.054, 7.894           # K1/K3 kairės ir dešinės sienos vidus
nauji = {
    "B6": box(X0, 1.945, X0 + 2.10, 3.695, type="bed", head="-x", id="B6", pavadinimas="MALM lova 160×200", preke=preke("204.048.06")),
    "B7": box(XR - 0.58, 2.67, XR, 4.17, type="wardrobe", h=2.36, id="B7", pavadinimas="PAX spinta 150 (K3)", preke=preke("492.278.70")),
    "B8": box(XR - 0.95, 4.87, XR, 7.15, type="sofa", face="-x", id="B8", pavadinimas="KIVIK trivietė sofa", preke=preke("494.405.97")),
    "B9": box(X0, 7.285, X0 + 0.36, 8.185, type="console", h=0.45, id="B9", pavadinimas="LACK TV staliukas tarp L2 ir L3", preke=preke("006.255.21")),
    "B10": box(X0 + 0.05, 8.47, X0 + 1.35, 9.27, type="dining_table", id="B10", pavadinimas="DANDERYD valgomojo stalas 130×80", preke=preke("405.687.26")),
    "B11": box(XR - 0.60, 7.42, XR, 8.42, type="wardrobe", h=2.36, id="B11", pavadinimas="PAX/BERGSBO spinta 100 prie įėjimo", preke=preke("391.277.10")),
}
naktiniai = [box(X0, 1.47, X0 + 0.35, 1.93, type="console", h=0.70, pavadinimas="HEMNES naktinis staliukas", preke=preke("506.107.39")),
             box(X0, 3.71, X0 + 0.35, 4.17, type="console", h=0.70, pavadinimas="HEMNES naktinis staliukas", preke=preke("506.107.39"))]
kavos = box(5.875, 5.56, 6.425, 6.46, type="console", h=0.45, pavadinimas="LACK kavos staliukas 90×55", preke=preke("904.499.05"))
kedes = [dict(type="chair", at=[x, y], face=f, tikra=True, pavadinimas="STEFAN kėdė", preke=preke("805.120.87"))
         for x, y, f in ((3.66, 8.23, "+y"), (4.12, 8.23, "+y"), (3.66, 9.51, "-y"), (4.12, 9.51, "-y"))]   # pastumtos dešinėn, kad viršutinė nekliudytų TV staliuko B9
out, nk, ke = [], iter(naktiniai), iter(kedes)
for f in Pl["furniture"]:
    if f.get("id") in nauji: out.append(nauji[f["id"]])
    elif f["type"] == "nightstand" or (f.get("preke", {}).get("article") == "506.107.39"): out.append(next(nk))
    elif f["type"] == "coffee_table" or (f.get("preke", {}).get("article") == "904.499.05"): out.append(kavos)
    elif f["type"] == "chair": out.append(next(ke))
    else: out.append(f)
Pl["furniture"] = out
Pl.setdefault("patvirtinta", {})["2026-12-09"] = [
    "Baldai keičiami IKEA prekėmis: B6 – MALM 160×200, B7 – PAX 150, B8 – KIVIK trivietė, B9 – LACK TV staliukas 90×36, "
    "B10 – DANDERYD 130×80 su 4 STEFAN kėdėmis, B11 – PAX/BERGSBO 100; naktiniai – HEMNES ×2, kavos staliukas – LACK 90×55"]
if "--tik-tikrinti" in sys.argv:
    print(json.dumps(out, ensure_ascii=False)); sys.exit()
req = urllib.request.Request("http://localhost:8123/api/planas/pavyzdinis", data=json.dumps({"plan": Pl, "walls": W}).encode("utf-8"),
                             method="POST", headers={"Content-Type": "application/json", "X-ButoPlanai": "1", "Origin": "http://localhost:8123"})
print(urllib.request.urlopen(req).read().decode("utf-8"))
