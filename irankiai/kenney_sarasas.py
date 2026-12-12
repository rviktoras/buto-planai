#!/usr/bin/env python3
"""Sudaro irankiai/redaktorius/vendor/kenney-furniture/index.json: kiekvieno GLB modelio gabaritai (modelio vienetais).

Paleidimas iš ButoPlanai/ šaknies:  python3 irankiai/kenney_sarasas.py
Modeliai – Kenney Furniture Kit 2.0 (CC0, kenney.nl). Ašys kaip glTF: x – į šoną, y – aukštyn, z – gylis.
"""
import json
import struct
from pathlib import Path

DIR = Path(__file__).resolve().parent / "redaktorius" / "vendor" / "kenney-furniture"


def mat_mul(a, b):
    return [[sum(a[i][k] * b[k][j] for k in range(4)) for j in range(4)] for i in range(4)]


def node_matrix(n):
    if "matrix" in n:
        m = n["matrix"]
        return [[m[c * 4 + r] for c in range(4)] for r in range(4)]
    t = n.get("translation", [0, 0, 0])
    x, y, z, w = n.get("rotation", [0, 0, 0, 1])
    s = n.get("scale", [1, 1, 1])
    r = [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
         [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
         [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]
    return [[r[i][0] * s[0], r[i][1] * s[1], r[i][2] * s[2], t[i]] for i in range(3)] + [[0, 0, 0, 1]]


def bbox(path):
    data = path.read_bytes()
    n = struct.unpack_from("<I", data, 12)[0]
    g = json.loads(data[20:20 + n])
    lo, hi = [1e9] * 3, [-1e9] * 3

    def walk(i, m):
        nd = g["nodes"][i]
        m = mat_mul(m, node_matrix(nd))
        if "mesh" in nd:
            for p in g["meshes"][nd["mesh"]]["primitives"]:
                a = g["accessors"][p["attributes"]["POSITION"]]
                for cx in (a["min"][0], a["max"][0]):
                    for cy in (a["min"][1], a["max"][1]):
                        for cz in (a["min"][2], a["max"][2]):
                            v = [m[r][0] * cx + m[r][1] * cy + m[r][2] * cz + m[r][3] for r in range(3)]
                            for k in range(3):
                                lo[k], hi[k] = min(lo[k], v[k]), max(hi[k], v[k])
        for c in nd.get("children", []):
            walk(c, m)

    ident = [[1 if i == j else 0 for j in range(4)] for i in range(4)]
    for r in g["scenes"][g.get("scene", 0)]["nodes"]:
        walk(r, ident)
    return [round(v, 4) for v in lo], [round(v, 4) for v in hi], bool(g.get("images"))


out = {}
for f in sorted(DIR.glob("*.glb")):
    lo, hi, tex = bbox(f)
    out[f.stem] = {"min": lo, "max": hi, "w": round(hi[0] - lo[0], 3), "h": round(hi[1] - lo[1], 3), "d": round(hi[2] - lo[2], 3)}
(DIR / "index.json").write_text(json.dumps(out, indent=0), encoding="utf-8")
print(len(out), "modelių")
for k in ("bedDouble", "bedSingle", "chair", "loungeSofa", "table", "toilet", "kitchenFridge", "wardrobe", "bathtub", "doorway", "desk", "washer", "kitchenCabinet", "bookcaseOpen", "rugRectangle", "televisionModern", "lampRoundFloor"):
    if k in out:
        print(k, out[k])
