"""pavyzdinis: planas sudarytas iš brėžinyje užrašytų matmenų (ne iš pikselių) ir įrašomas per redaktoriaus serverį
kaip nauja versija. Paleidimas iš projekto šaknies:  python3 projektai/pavyzdinis/darbiniai/sudaryti_plana.py

Vietinės koordinatės (u į dešinę, v žemyn, metrai): pradžia – 5-3 patalpos vidinis viršutinis kairys kampas.
Ištiesinta nuotrauka buvo suspausta vertikaliai (4,84 m = 219,5 px, o 6,38 m = 262,5 px), todėl pabrėžiui daroma
ištempta kopija brezinys-istiesintas-2.png, kad mastelis abiem kryptimis būtų tas pats.
"""
import json
import urllib.request
from pathlib import Path

import cv2

D = Path(__file__).resolve().parents[1]
PXM = 219.5 / 4.84            # px/m horizontaliai (5-1 plotis 4,84 m)
FY = PXM / (262.5 / 6.38)     # vertikalus ištempimas (5-1 aukštis 6,38 m)
A = 138.5 / PXM               # 5-3/5-1 vidinė kairė siena brėžinyje, m
B = 176.5 * FY / PXM - 0.12 - 2.70   # 5-3 vidinis viršus, m (5-1 viršus – 0,12 pertvara – 2,70)

EXT, TOP, RW = 0.49, 0.50, 0.26      # išorinė kairė siena, viršutinė siena, dešinė (tarpbutinė) – iš brėžinio, apytiksliai
P = 2.82                             # 5-1 viršus (2,70 + 0,12 pertvara)


def r(u0, v0, u1, v1, **kw):
    return dict(x0=round(A + u0, 3), y0=round(B + v0, 3), x1=round(A + u1, 3), y1=round(B + v1, 3), **kw)


def pt(u, v):
    return [round(A + u, 3), round(B + v, 3)]


walls = [
    r(-EXT, -TOP, 0, 3.37), r(-EXT, 5.78, 0, 6.75), r(-EXT, 8.37, 0, 9.60),      # kairė išorinė siena su tarpais langams
    r(0, -TOP, 1.51, 0), r(3.86, -TOP, 4.84 + RW, 0),                             # viršutinė siena
    r(4.23, 0, 4.84, 1.13),                                                       # ventiliacijos šachtos iškyša 0,60 × 1,13
    r(4.84, 0, 4.84 + RW, 9.55),                                                  # dešinė siena
    r(0, 2.70, 1.65, P), r(3.23, 2.70, 4.84, P),                                  # pertvara 5-3 / 5-1
    r(0, 9.20, 2.03, 9.60), r(2.03, 9.12, 3.78, 9.60),                            # apatinė siena (laiptinės pusė)
    r(3.78, 9.12, 3.86, 9.55), r(4.76, 9.12, 4.84, 9.55),                         # įėjimo durų staktos zona
    r(2.03, 7.04, 2.15, 9.20), r(2.15, 7.04, 3.78, 7.16),                         # san. mazgo pertvaros 0,12
    r(3.66, 7.16, 3.78, 7.80), r(3.66, 8.50, 3.78, 9.12),
]

rooms = [
    dict(id="K1", nr="5-1", plotas=27.20, funkcija="bendra", pavadinimas="Svetainė su virtuve", tikra=True, label=pt(2.3, 5.0),
         poly=[pt(0, P), pt(4.84, P), pt(4.84, 9.12), pt(3.78, 9.12), pt(3.78, 7.04), pt(2.03, 7.04), pt(2.03, 9.20), pt(0, 9.20)]),
    dict(id="K2", nr="5-2", plotas=2.96, funkcija="sanmazgas", pavadinimas="San. mazgas", tikra=True, label=pt(2.9, 8.2),
         poly=[pt(2.15, 7.16), pt(3.66, 7.16), pt(3.66, 9.12), pt(2.15, 9.12)]),
    dict(id="K3", nr="5-3", plotas=12.36, funkcija="miegamasis", pavadinimas="Miegamasis", tikra=True, label=pt(2.1, 1.4),
         poly=[pt(0, 0), pt(4.23, 0), pt(4.23, 1.13), pt(4.84, 1.13), pt(4.84, 2.70), pt(0, 2.70)]),
    dict(id="K4", plotas=2.28, funkcija="terasa", pavadinimas="Balkonas", tikra=True, label=pt(-EXT - 0.5, 4.55),
         poly=[pt(-EXT - 0.89, 3.27), pt(-EXT, 3.27), pt(-EXT, 5.83), pt(-EXT - 0.89, 5.83)]),
]

openings = [
    r(3.86, 9.12, 4.76, 9.55, kind="entrance", axis="x", id="D1", aprasas="Įėjimo durys iš laiptinės", patalpa="K1 / laiptinė",
      tipas="varstomos į butą, vyriai prie dešinės sienos", varstymas="į butą", plotis=0.90, tikra=True,
      leaf=dict(hinge=pt(4.76, 9.10), to=pt(4.76, 8.22))),
    r(3.66, 7.80, 3.78, 8.50, kind="door", axis="y", id="D2", aprasas="San. mazgo durys", patalpa="K2", tipas="varstomos į išorę (į nišą)",
      varstymas="į išorę", plotis=0.70, tikra=True, leaf=dict(hinge=pt(3.80, 8.50), to=pt(4.44, 8.50))),
    r(1.51, -TOP, 3.86, 0, kind="window", axis="x", id="L1", aprasas="Langas 2,35 m", patalpa="K3", sill=0.9, tikra=True),
    r(-EXT, 3.37, 0, 4.17, kind="door", axis="y", id="D4", aprasas="Balkono durys (stiklinės), viršutinė L2 dalis",
      patalpa="K1 / K4", tipas="varstomos į kambarį", varstymas="į K1", plotis=0.80, tikra=True, leaf=dict(hinge=pt(0.02, 3.37), to=pt(0.76, 3.37))),
    r(-EXT, 4.17, 0, 5.78, kind="window", axis="y", id="L2", aprasas="Langas 1,61 m į balkoną", patalpa="K1", sill=0.9, tikra=True),
    r(-EXT, 6.75, 0, 8.37, kind="window", axis="y", id="L3", aprasas="Langas 1,62 m", patalpa="K1", sill=0.9, tikra=True),
]

furniture = [
    r(2.15, 7.16, 2.85, 7.86, type="shower", glass="y1", id="B1", pavadinimas="Dušas (plane)", tikra=True),
    dict(type="toilet", at=pt(3.27, 8.80), face="-y", id="B2", pavadinimas="Klozetas (plane)", tikra=True),
    r(2.30, 8.72, 2.85, 9.12, type="vanity", face="-y", id="B3", pavadinimas="Praustuvas (plane)", tikra=True),
    r(1.38, 7.95, 2.03, 8.55, type="glb", glb="kitchenFridge", face="-x", h=1.85, id="B5",
      pavadinimas="Šaldytuvas prie san. mazgo sienos", tikra=True),
    # --- baldai, sutarti 2026-12-07 (3 klausimų ratas) ---
    r(0, 0.55, 2.0, 2.15, type="bed", head="-x", id="B6", pavadinimas="Lova 1,6 m", tikra=True),
    dict(type="nightstand", at=pt(0.24, 0.30), tikra=True), dict(type="nightstand", at=pt(0.24, 2.40), tikra=True),
    r(4.24, 1.13, 4.84, 2.70, type="wardrobe", id="B7", pavadinimas="Spinta 1,57 m (K3)", tikra=True),
    r(3.94, 3.40, 4.84, 5.60, type="sofa", face="-x", id="B8", pavadinimas="Sofa 2,2 m", tikra=True),
    r(2.30, 3.50, 3.95, 5.50, type="rug", material="teddy", tikra=True),
    dict(type="coffee_table", at=pt(3.15, 4.50), r=0.35, h=0.38, tikra=True),
    r(0, 5.80, 0.35, 6.73, type="console", h=0.5, id="B9", pavadinimas="TV konsolė tarp L2 ir L3", tikra=True),
    r(0.10, 7.00, 1.30, 7.80, type="dining_table", id="B10", pavadinimas="Valgomojo stalas 1,2 × 0,8 m", tikra=True),
    dict(type="chair", at=pt(0.60, 6.76), face="+y", tikra=True), dict(type="chair", at=pt(1.05, 6.76), face="+y", tikra=True),
    dict(type="chair", at=pt(0.60, 8.04), face="-y", tikra=True), dict(type="chair", at=pt(1.05, 8.04), face="-y", tikra=True),
    r(4.24, 5.95, 4.84, 6.95, type="wardrobe", id="B11", pavadinimas="Spinta prie įėjimo 1,0 m", tikra=True),
    dict(type="washer", at=pt(2.45, 8.27), id="B12", pavadinimas="Skalbimo mašina", tikra=True),
    dict(type="plant", model="potted_plant_02", at=pt(0.30, 3.08), size=1.1, tikra=True),
    dict(type="plant", model="potted_plant_02", at=pt(4.52, 3.10), size=0.9, tikra=True),
    dict(type="plant", model="potted_plant_02", at=pt(4.00, 0.30), size=1.0, tikra=True),
]

sliding = [dict(id="D3", a=pt(1.65, 2.76), b=pt(3.23, 2.76), at=pt(2.44, 3.10), plotis=1.58,
                aprasas="Stumdomos durys", patalpa="K1 ↔ K3", tikra=True)]

kitchen = dict(run=[round(A, 3), round(A + 2.03, 3), round(B + 8.60, 3), round(B + 9.20, 3)], back="y1", sink=round(A + 1.55, 3),
               id="B4", pavadinimas="Virtuvės baldai 2,03 m prie apatinės K1 sienos", tikra=True)

balcony = dict(poly=[pt(-EXT - 1.0, 3.20), pt(-EXT, 3.20), pt(-EXT, 5.90), pt(-EXT - 1.0, 5.90)],
               rail=[pt(-EXT, 3.22), pt(-EXT - 0.98, 3.22), pt(-EXT - 0.98, 5.88), pt(-EXT, 5.88)],
               id="K4", pavadinimas="Balkonas 0,89 × 2,56 m")

outline = [pt(-EXT, -TOP), pt(4.84 + RW, -TOP), pt(4.84 + RW, 9.55), pt(3.78, 9.55), pt(3.78, 9.60), pt(-EXT, 9.60)]

klausimai = [
    "Aukštas, lubų aukštis, vaizdas pro langus, palangių aukštis?",
]


def main():
    src = cv2.imread(str(D / "duomenys" / "brezinys-istiesintas-1.png"))
    h, w = src.shape[:2]
    out = D / "duomenys" / "brezinys-istiesintas-2.png"
    if not out.exists():
        cv2.imwrite(str(out), cv2.resize(src, (w, round(h * FY)), interpolation=cv2.INTER_CUBIC))
    W = json.loads((D / "duomenys" / "walls.json").read_text(encoding="utf-8"))
    Pl = json.loads((D / "duomenys" / "plan.json").read_text(encoding="utf-8"))
    W.update(px_per_m=round(PXM, 3), mastelis_tikras=True, image="duomenys/brezinys-istiesintas-2.png",
             image_size=[w, round(h * FY)], walls=walls, outline=outline,
             mastelio_saltinis="brėžinio matmenys: 4,84 m (K1 plotis) ir 6,38 m (K1 ilgis)")
    Pl.update(rooms=rooms, openings=openings, furniture=furniture, balcony=balcony, klausimai=klausimai,
              sliding=sliding, kitchen=kitchen, floors=[r(2.15, 7.16, 3.66, 9.12, name="bath", material="marble")], patvirtinta={"2026-12-07": ["K1 – svetainė su virtuve, K3 – miegamasis", "D3 – stumdomos durys 1,58 m", "Balkono durys – viršutinėje L2 dalyje (D4)", "Virtuvė – linija 2,03 m kaip plane", "D1 – į butą, vyriai prie dešinės sienos", "D2 – į išorę, į nišą", "D4 – į kambarį K1", "Šaldytuvas B5 – prie san. mazgo sienos K1 pusėje", "K3: lova 1,6 m prie kairės sienos (B6), spinta dešinėje (B7)", "K1: sofa prie dešinės sienos (B8), TV tarp L2 ir L3 (B9), stalas 1,2 × 0,8 su 4 kėdėmis prie L3 (B10)", "Spinta prie įėjimo (B11), skalbimo mašina K2 (B12), augalai"]},
              zones=[], windows=[], centre=pt(2.3, 4.5),
              _about="pavyzdinis: sudaryta pokalbyje iš brėžinio matmenų 2026-12-07. Metrai, x į dešinę, y žemyn.")
    req = urllib.request.Request("http://localhost:8123/api/planas/pavyzdinis",
                                 data=json.dumps({"plan": Pl, "walls": W}).encode("utf-8"), method="POST",
                                 headers={"Content-Type": "application/json", "X-ButoPlanai": "1", "Origin": "http://localhost:8123"})
    print(urllib.request.urlopen(req).read().decode("utf-8"))
    print("px/m", round(PXM, 3), "fy", round(FY, 4), "A", round(A, 3), "B", round(B, 3))


if __name__ == "__main__":
    main()
