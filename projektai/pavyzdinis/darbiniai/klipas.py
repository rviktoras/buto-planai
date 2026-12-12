"""pavyzdinis klipas: scenarijus A (planas → statyba → nėrimas į K1 → ėjimas į miegamąjį K3), 16:9, be garso.
Sutarta 2026-12-09. Paleidus: paruošia darbiniai/plan_film.png ir įrašo plan["film"] kaip naują plano versiją."""
import json, pathlib, urllib.request
import cv2, numpy as np
D = pathlib.Path(__file__).resolve().parents[1]
src = cv2.imread(str(D / "duomenys/brezinys-istiesintas-2.png"), cv2.IMREAD_GRAYSCALE)
big = cv2.resize(src, None, fx=3, fy=3, interpolation=cv2.INTER_CUBIC)
lo, hi = np.percentile(big, 2), np.percentile(big, 80)
g = np.clip((big.astype(np.float32) - lo) / max(1, hi - lo), 0, 1) ** 1.6      # popierius – baltas, linijos – tamsesnės
g8 = (g * 255).astype(np.uint8)
cv2.imwrite(str(D / "darbiniai/plan_film.png"), cv2.merge([g8, g8, g8, np.full_like(g8, 255)]))

film = {
    "scenarijus": "A – planas, statyba, nėrimas į K1, ėjimas per svetainę į miegamąjį K3",
    "formatas": "16:9", "duration": 28.0, "times": [2.0, 5.0, 11.0, 13.6, 14.0, 26.5], "build": [0.4, 0.55, 0.6],
    "orbit": {"target": [5.36, 6.02], "dist": 27.0, "az": [270.0, 248.0, 222.0]},
    # ėjimas: nusileidimas K1 už spintos B11 (įėjimo nišoje tarp B11 ir san. mazgo kampo tik 0,46 m – kamerai per ankšta)
    # pro D3 einama kairėje angos pusėje (x ≈ 5,06): dešinę pusę užima stiklo varčios, laisva tik 4,70–5,41 m
    "walk": [[6.2, 7.9], [5.5, 7.3], [4.95, 6.4], [5.0, 5.3], [5.06, 4.23], [5.3, 3.8], [5.6, 3.5]],
    "speeds": [1.0, 0.8, 0.8, 1.0, 1.0, 0.7],
    "dive_from": [-3.0, 0.3], "first_look": [4.9, 6.2], "end_look": [3.6, 2.7, 0.8],   # pabaiga – 1,25 m nuo lovos kojūgalio, žvilgsnis į lovą
    "glances": [[0.5, [3.7, 9.0], 0.7, 0.7], [2.1, [7.4, 6.0], 0.5, 0.5]],          # į valgomąjį stalą, trumpai į sofą
    "rise": False, "exposure": 1.3, "aplinka": {"aukstis": 13.0, "pastatai": 260, "medziai": 160},
    "tekstai": [[0.4, 4.6, "Butas 42,52 m²"], [14.4, 18.5, "Svetainė su virtuve 27,20 m²"], [22.5, 27.6, "Miegamasis 12,36 m²"]],
    "garsas": "be garso", "aukstas": 5,
}
Pl = json.loads((D / "duomenys/plan.json").read_text(encoding="utf-8"))
W = json.loads((D / "duomenys/walls.json").read_text(encoding="utf-8"))
if Pl.get("film") != film:
    Pl["film"] = film
    req = urllib.request.Request("http://localhost:8123/api/planas/pavyzdinis", data=json.dumps({"plan": Pl, "walls": W}).encode("utf-8"),
                                 method="POST", headers={"Content-Type": "application/json", "X-ButoPlanai": "1", "Origin": "http://localhost:8123"})
    print(urllib.request.urlopen(req).read().decode("utf-8"))
else:
    print("film nepakito")
