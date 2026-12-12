"""Baldai → paprastos dalys (dėžės, cilindrai, rutuliai). Tas pats, ką redaktoriuje daro redaktorius/baldai.js –
kad Blender renderis (scena3d.py, BUTO_BALDAI=dalys) ir pristatymo lapas (pristatymo_lapas.py) rodytų tas pačias formas.

Dalis: {"t": "box", x0, y0, x1, y1, z0, z1} | {"t": "cyl", x, y, r, z0, z1} | {"t": "ball", x, y, z, r}
Žymos: minor – 2D nepiešiama; c – spalvos raktas (SPALVOS); rr – kampų apvalinimas metrais; soft – minkšta dalis;
inner – įdubos vidus; flat – plokščia (kilimas); pit – duobės dugnas.

PAKEITUS baldai.js – pakeisk ir čia (ir atvirkščiai), tada palygink abiejų rezultatus tiems patiems baldams
(kaip – wiki/irankiai.md, „Baldų dalys Python'e“). Skiriasi tyčia: apžiūros duobė ir glb modeliai čia nestatomi.
"""
import json
import math
import os
import re
import sys

FRONT = {"+x": (1, 0), "-x": (-1, 0), "+y": (0, 1), "-y": (0, -1)}
OPP = {"-x": "+x", "+x": "-x", "-y": "+y", "+y": "-y"}
# spalvų raktai → sRGB (tokie pat kaip redaktoriaus 3D lange, modelis3d.js PART_COL)
SPALVOS = {"wood": 0xcfae80, "woodD": 0xa98860, "woodDk": 0x5e4a3a, "pine": 0xdfc38e, "cab": 0xd9c4a0, "white": 0xf5f2ec,
           "linen": 0xfaf7f0, "pillow": 0xf0ebe0, "blanket": 0xb3c0a3, "rose": 0xd9a999, "fabric": 0xe7e0d3, "fabricD": 0xd3cabb,
           "dark": 0x30302e, "metal": 0xc3c6c6, "ceramic": 0xfdfdfb, "water": 0xdce8e8, "stone": 0x8e8b85, "green": 0x6f9a66}
# tipai, kuriuos moka šis failas (kiti lieka scena3d.py senosioms funkcijoms)
TIPAI = {"dining_table", "chair", "sofa", "coffee_table", "console", "cabinet", "tv_console", "vanity", "bath", "bathtub", "sink",
         "toilet_box", "hob", "boiler", "stove", "toilet", "bed", "wardrobe", "nightstand"}

WALLS = []


def set_walls(rects):
    """Sienų stačiakampiai ({x0,y0,x1,y1}) – kad baldas žinotų, kurioje pusėje siena."""
    global WALLS
    WALLS = list(rects or [])


def jr(x):  # JavaScript Math.round
    return math.floor(x + 0.5)


def box(x0, y0, x1, y1, z0, z1, **extra):
    return {"t": "box", "x0": min(x0, x1), "y0": min(y0, y1), "x1": max(x0, x1), "y1": max(y0, y1), "z0": z0, "z1": z1, **extra}


def cyl(x, y, r, z0, z1, **extra):
    return {"t": "cyl", "x": x, "y": y, "r": r, "z0": z0, "z1": z1, **extra}


def lbox(at, face, u0, v0, u1, v1, z0, z1, **extra):
    """Dėžė vietinėse koordinatėse: u – į šoną, v – pirmyn (kur žiūri baldas), centras – at."""
    f = FRONT.get(face, FRONT["+y"])
    r = (-f[1], f[0])
    a = (at[0] + u0 * r[0] + v0 * f[0], at[1] + u0 * r[1] + v0 * f[1])
    b = (at[0] + u1 * r[0] + v1 * f[0], at[1] + u1 * r[1] + v1 * f[1])
    return box(a[0], a[1], b[0], b[1], z0, z1, **extra)


def legs(x0, y0, x1, y1, h, t=0.05, inset=0.05, **extra):
    ex = {"minor": True, **extra}
    return [box(x, y, x + t, y + t, 0, h, **ex) for x, y in
            ((x0 + inset, y0 + inset), (x1 - inset - t, y0 + inset), (x0 + inset, y1 - inset - t), (x1 - inset - t, y1 - inset - t))]


def modules(x0, y0, x1, y1, z0, z1, step=0.5, **extra):
    """Korpusas, padalytas į ~0,5 m pločio sekcijas – tarp jų lieka siūlė."""
    along_x = x1 - x0 >= y1 - y0
    L = (x1 - x0) if along_x else (y1 - y0)
    n, g, out = max(1, jr(L / step)), 0.004, []
    for i in range(n):
        a, b = L * i / n + (g if i else 0), L * (i + 1) / n - (g if i < n - 1 else 0)
        out.append(box(x0 + a, y0, x0 + b, y1, z0, z1, **extra) if along_x else box(x0, y0 + a, x1, y0 + b, z0, z1, **extra))
    return out


def wall_side(x0, y0, x1, y1, only=("-x", "+x", "-y", "+y")):
    """Pusė, kurioje siena arčiausiai (iki 0,35 m); nėra – None."""
    best, bg = None, 0.35
    for w in WALLS:
        oy = min(y1, w["y1"]) - max(y0, w["y0"]) > 0.03
        ox = min(x1, w["x1"]) - max(x0, w["x0"]) > 0.03
        for side, ok, gap in (("-x", oy, x0 - w["x1"]), ("+x", oy, w["x0"] - x1), ("-y", ox, y0 - w["y1"]), ("+y", ox, w["y0"] - y1)):
            if ok and side in only and -0.12 < gap < bg:
                bg, best = gap, side
    return best


def furniture_parts(f):
    x0, y0, x1, y1 = (f.get(k) for k in ("x0", "y0", "x1", "y1"))
    t = f["type"]
    nm = (f.get("pavadinimas") or "").lower()
    has = lambda pat: re.search(pat, nm) is not None  # noqa: E731
    if t == "dining_table":
        return [box(x0, y0, x1, y1, 0.72, 0.76, c="wood", rr=0.03)] + legs(x0, y0, x1, y1, 0.72, 0.06, 0.06, c="woodD")
    if t == "chair":
        a, fc = f["at"], f.get("face", "+y")
        L = dict(minor=True, c="woodD")
        return [lbox(a, fc, -0.22, -0.21, 0.22, 0.22, 0.42, 0.48, c="fabric", rr=0.07, soft=True),
                lbox(a, fc, -0.22, -0.23, 0.22, -0.17, 0.44, 0.88, c="fabric", rr=0.03, soft=True),
                lbox(a, fc, -0.2, -0.2, -0.16, -0.16, 0, 0.42, **L), lbox(a, fc, 0.16, -0.2, 0.2, -0.16, 0, 0.42, **L),
                lbox(a, fc, -0.2, 0.16, -0.16, 0.2, 0, 0.42, **L), lbox(a, fc, 0.16, 0.16, 0.2, 0.2, 0, 0.42, **L)]
    if t == "sofa":
        fc = f.get("face", "+y")
        along_x = fc in ("+y", "-y")
        at = ((x0 + x1) / 2, (y0 + y1) / 2)
        hw, hd = ((x1 - x0) if along_x else (y1 - y0)) / 2, ((y1 - y0) if along_x else (x1 - x0)) / 2
        bk, arm = min(0.2, hd * 0.5), min(0.14, hw * 0.3)
        F = dict(c="fabric", rr=0.06, soft=True)
        out = [lbox(at, fc, -hw, -hd, hw, hd, 0.05, 0.3, c="fabricD", rr=0.05),
               lbox(at, fc, -hw, -hd, hw, -hd + bk, 0.3, 0.78, **F),
               lbox(at, fc, -hw, -hd + bk, -hw + arm, hd, 0.3, 0.6, **F), lbox(at, fc, hw - arm, -hd + bk, hw, hd, 0.3, 0.6, **F)]
        n = max(1, jr((2 * hw - 2 * arm) / 0.72))
        w, g = (2 * hw - 2 * arm) / n, 0.012
        for i in range(n):
            u0, u1 = -hw + arm + i * w + g, -hw + arm + (i + 1) * w - g
            out.append(lbox(at, fc, u0, -hd + bk, u1, hd - 0.02, 0.3, 0.47, **F))
            out.append(lbox(at, fc, u0 + 0.02, -hd + bk - 0.02, u1 - 0.02, -hd + bk + 0.15, 0.47, 0.76, c="pillow", rr=0.06, soft=True, minor=True))
        if hw > 0.6:
            out.append(lbox(at, fc, hw - arm - 0.4, -hd + bk + 0.14, hw - arm - 0.04, -hd + bk + 0.26, 0.47, 0.74, c="blanket", rr=0.05, soft=True))
        return out
    if t == "coffee_table":
        r, h = f.get("r", 0.35), f.get("h", 0.4)
        return [cyl(f["at"][0], f["at"][1], r, h - 0.04, h, c="wood"), cyl(f["at"][0], f["at"][1], r * 0.3, 0, h - 0.04, minor=True, c="woodD")]
    if t in ("console", "cabinet"):
        h = f.get("h", 0.75 if t == "console" else 0.9)
        w, d, cx, cy = x1 - x0, y1 - y0, (x0 + x1) / 2, (y0 + y1) / 2
        W = "woodDk" if has(r"tams|juod") else "pine" if has(r"pušin|pusin") else "wood"
        if has(r"kabykl"):
            r = min(w, d) / 2
            return [cyl(cx, cy, r, 0, 0.03, c="dark"), cyl(cx, cy, 0.025, 0.03, h, c="dark", minor=True),
                    cyl(cx, cy, r * 0.9, h - 0.12, h - 0.09, c="dark", minor=True)]
        if has(r"pirties suol"):
            along_x = w >= d
            back = wall_side(x0, y0, x1, y1, ("-y", "+y") if along_x else ("-x", "+x")) or ("-y" if along_x else "-x")
            k = 0.52
            if along_x:
                hi = box(x0, y0, x1, y0 + d * k, 0.82, 0.9, c=W) if back == "-y" else box(x0, y1 - d * k, x1, y1, 0.82, 0.9, c=W)
                lo = box(x0, y0 + d * k, x1, y1, 0.4, 0.46, c=W) if back == "-y" else box(x0, y0, x1, y1 - d * k, 0.4, 0.46, c=W)
            else:
                hi = box(x0, y0, x0 + w * k, y1, 0.82, 0.9, c=W) if back == "-x" else box(x1 - w * k, y0, x1, y1, 0.82, 0.9, c=W)
                lo = box(x0 + w * k, y0, x1, y1, 0.4, 0.46, c=W) if back == "-x" else box(x0, y0, x1 - w * k, y1, 0.4, 0.46, c=W)
            return [hi, lo, {**hi, "z0": 0, "z1": 0.82, "c": "woodD", "minor": True}, {**lo, "z0": 0, "z1": 0.4, "c": "woodD", "minor": True}]
        if has(r"lentyn") and not has(r"stal"):
            out, n, along_x, tt = [box(x0, y0, x1, y1, h - 0.03, h, c=W)], max(2, jr(h / 0.38)), w >= d, 0.03
            for i in range(n):
                out.append(box(x0, y0, x1, y1, 0.06 + (h - 0.09) * i / n, 0.09 + (h - 0.09) * i / n, c=W, minor=True))
            m = max(1, jr((w if along_x else d) / 0.9))
            for i in range(m + 1):
                p = (x0 if along_x else y0) + ((w if along_x else d) - tt) * (i / m)
                out.append(box(p, y0, p + tt, y1, 0, h, c="woodD", minor=True) if along_x else box(x0, p, x1, p + tt, 0, h, c="woodD", minor=True))
            return out
        if has(r"stal|suol") and not has(r"spintel"):
            if has(r"apval"):
                r = min(w, d) / 2
                return [cyl(cx, cy, r, h - 0.03, h, c="water" if has(r"stikl") else W), cyl(cx, cy, r * 0.55, 0.12, 0.14, c="woodD", minor=True)] \
                    + legs(cx - r * 0.6, cy - r * 0.6, cx + r * 0.6, cy + r * 0.6, h - 0.03, 0.04, 0, c="woodD")
            out = [box(x0, y0, x1, y1, h - 0.04, h, c=W, rr=0.02)] + legs(x0, y0, x1, y1, h - 0.04, 0.05, 0.04, c="woodD")
            if has(r"lentyn"):
                out.append(box(x0 + 0.03, y0 + 0.03, x1 - 0.03, y1 - 0.03, 0.2, 0.23, c="woodD", minor=True))
            return out
        if has(r"boiler|katil|hidrofor"):
            return [cyl(cx, cy, min(w, d) / 2, 0.05, h, c="metal")]
        if has(r"indaplov"):
            return [box(x0, y0, x1, y1, 0, h, c="white"), box(x0 + 0.03, y0 + 0.03, x1 - 0.03, y1 - 0.03, h, h + 0.004, c="metal", inner=True, soft=True)]
        if h < 0.88:
            return [box(x0 + 0.03, y0 + 0.03, x1 - 0.03, y1 - 0.03, 0, 0.08, minor=True, c="woodD")] + modules(x0, y0, x1, y1, 0.08, h, c=W)
        return modules(x0, y0, x1, y1, 0, h, c=W)
    if t == "tv_console":
        fc = f.get("face") or OPP.get(wall_side(x0, y0, x1, y1)) or "+y"
        along_x = fc in ("+y", "-y")
        at = ((x0 + x1) / 2, (y0 + y1) / 2)
        hw, hd = ((x1 - x0) if along_x else (y1 - y0)) / 2, ((y1 - y0) if along_x else (x1 - x0)) / 2
        sw = min(hw - 0.05, 0.6)
        return modules(x0, y0, x1, y1, 0.06, 0.45, c="wood") + [
            lbox(at, fc, -sw, -hd * 0.5, sw, -hd * 0.5 + 0.03, 0.5, 0.5 + sw * 1.15, c="dark", minor=True),
            lbox(at, fc, -0.12, -hd * 0.5 - 0.06, 0.12, -hd * 0.5 + 0.09, 0.45, 0.5, c="dark", minor=True)]
    if t == "vanity":
        return [box(x0, y0, x1, y1, 0, 0.85, c="white")]
    if t in ("bath", "bathtub"):
        tt, r = 0.07, min(x1 - x0, y1 - y0) * 0.32
        return [box(x0, y0, x1, y1, 0, 0.56, c="ceramic", rr=r),
                box(x0 + tt, y0 + tt, x1 - tt, y1 - tt, 0.56, 0.563, c="water", rr=max(r - tt, 0.02), inner=True, soft=True)]
    if t == "sink":
        w, d = x1 - x0, y1 - y0
        tt, rr = min(0.05, min(w, d) * 0.14), min(w, d) * 0.28
        back = wall_side(x0, y0, x1, y1) or ("-y" if w >= d else "-x")
        tap_at = {"-x": (x0 + tt * 1.3, (y0 + y1) / 2), "+x": (x1 - tt * 1.3, (y0 + y1) / 2),
                  "-y": ((x0 + x1) / 2, y0 + tt * 1.3), "+y": ((x0 + x1) / 2, y1 - tt * 1.3)}[back]
        tap = lambda z: cyl(tap_at[0], tap_at[1], 0.018, z, z + 0.12, c="metal")  # noqa: E731
        if has(r"bid"):
            return [box(x0, y0, x1, y1, 0, 0.4, c="ceramic", rr=min(w, d) * 0.42),
                    box(x0 + tt, y0 + tt, x1 - tt, y1 - tt, 0.4, 0.403, c="water", rr=min(w, d) * 0.36, inner=True, soft=True), tap(0.4)]
        if has(r"spintel|plautuv"):
            return [box(x0, y0, x1, y1, 0, 0.82, c="white"), box(x0, y0, x1, y1, 0.82, 0.86, c="wood", minor=True),
                    box(x0 + 2 * tt, y0 + 2 * tt, x1 - 2 * tt, y1 - 2 * tt, 0.86, 0.863, c="metal", rr=0.04, inner=True, soft=True), tap(0.86)]
        return [box(x0, y0, x1, y1, 0.68, 0.86, c="ceramic", rr=rr),
                box(x0 + tt, y0 + tt, x1 - tt, y1 - tt, 0.86, 0.863, c="water", rr=max(rr - tt, 0.02), inner=True, soft=True),
                cyl((x0 + x1) / 2, (y0 + y1) / 2, min(w, d) * 0.18, 0, 0.68, c="ceramic", minor=True), tap(0.86)]
    if t == "toilet_box":
        along_x = x1 - x0 > y1 - y0
        L, W = ((x1 - x0), (y1 - y0)) if along_x else ((y1 - y0), (x1 - x0))
        tk = min(0.18, L * 0.3)
        back = OPP[f["face"]] if f.get("face") else wall_side(x0, y0, x1, y1, ("-x", "+x") if along_x else ("-y", "+y"))
        P = (lambda a, b, z0, z1, **ex: box(x0 + a, y0, x0 + b, y1, z0, z1, **ex)) if along_x else \
            (lambda a, b, z0, z1, **ex: box(x0, y0 + a, x1, y0 + b, z0, z1, **ex))
        bowl, lid = dict(c="ceramic", rr=W * 0.45), dict(c="white", rr=W * 0.38, inner=True, soft=True)
        if back in ("+x", "+y"):
            return [P(L - tk, L, 0, 0.78, c="ceramic"), P(0, L - tk, 0, 0.4, **bowl), P(0.03, L - tk - 0.03, 0.4, 0.42, **lid)]
        return [P(0, tk, 0, 0.78, c="ceramic"), P(tk, L, 0, 0.4, **bowl), P(tk + 0.03, L - 0.03, 0.4, 0.42, **lid)]
    if t == "hob":
        z, w, d = f.get("z", 0.9), x1 - x0, y1 - y0
        r = min(w, d) * 0.15
        out = [box(x0, y0, x1, y1, 0, z, c="white"), box(x0 + 0.02, y0 + 0.02, x1 - 0.02, y1 - 0.02, z, z + 0.012, c="dark", rr=0.02)]
        for i, j in ((0.28, 0.28), (0.72, 0.28), (0.28, 0.72), (0.72, 0.72)):
            out.append(cyl(x0 + w * i, y0 + d * j, r, z + 0.012, z + 0.02, c="stone"))
        return out
    if t == "boiler":
        return [cyl((x0 + x1) / 2, (y0 + y1) / 2, min(x1 - x0, y1 - y0) / 2, 0, f.get("h", 1.2), c="metal")]
    if t == "stove":
        return [box(x0, y0, x1, y1, 0, 0.75, c="dark"), box(x0 + 0.04, y0 + 0.04, x1 - 0.04, y1 - 0.04, 0.75, 0.86, c="stone", rr=0.05, soft=True)]
    if t == "toilet":
        a, fc = f["at"], f.get("face", "+y")
        return [lbox(a, fc, -0.18, -0.05, 0.18, 0.31, 0, 0.4, c="ceramic", rr=0.16), lbox(a, fc, -0.19, -0.31, 0.19, -0.05, 0, 0.78, c="ceramic")]
    if t == "bed":
        head = f.get("head", "+y")
        along_y = head in ("+y", "-y")
        W, L = ((x1 - x0), (y1 - y0)) if along_y else ((y1 - y0), (x1 - x0))
        mv = {"+y": lambda v: y0 + v, "-y": lambda v: y1 - v, "+x": lambda v: x0 + v, "-x": lambda v: x1 - v}[head]

        def ob(u0, v0, u1, v1, z0, z1, **ex):
            return box(x0 + u0, mv(v0), x0 + u1, mv(v1), z0, z1, **ex) if along_y else box(mv(v0), y0 + u0, mv(v1), y0 + u1, z0, z1, **ex)
        num = re.sub(r"\D", "", str(f.get("id") or ""))
        throw = f.get("spalva") or ("rose" if num and int(num) % 3 == 1 else "blanket")
        m, hb = 0.035, 0.07
        out = [ob(0, 0, W, L, 0.06, 0.3, c="wood"), ob(0, L - hb, W, L, 0, 0.95, c="wood"),
               ob(m, m, W - m, L - hb - 0.01, 0.3, 0.5, c="white", rr=0.07, soft=True),
               ob(m - 0.01, m - 0.01, W - m + 0.01, L * 0.7, 0.5, 0.56, c="linen", rr=0.06, soft=True),
               ob(m - 0.015, L * 0.1, W - m + 0.015, L * 0.36, 0.56, 0.59, c=throw, rr=0.03, soft=True)]
        n = 2 if W > 1.3 else 1
        pw, pd = min(0.62, (W - 0.16) / n - 0.06), 0.38
        for i in range(n):
            cu = W * (i + 0.5) / n
            out.append(ob(cu - pw / 2, L - hb - 0.06 - pd, cu + pw / 2, L - hb - 0.06, 0.5, 0.63, c="pillow", rr=0.09, soft=True))
        return out
    if t == "wardrobe":
        return modules(x0, y0, x1, y1, 0, f.get("h", 2.2), tall=True, c="cab")
    if t == "nightstand":
        return [box(f["at"][0] - 0.22, f["at"][1] - 0.2, f["at"][0] + 0.22, f["at"][1] + 0.2, 0, 0.5, c="wood")]
    if t == "rug":
        return [box(x0, y0, x1, y1, 0, 0.012, flat=True)]
    if t == "pit":
        return [box(x0, y0, x1, y1, 0, 0.004, flat=True, pit=True)]
    if t == "plant":
        s, (x, y) = f.get("size", 1), f["at"]
        return [cyl(x, y, 0.16 * s, 0, 0.32 * s, c="white"), {"t": "ball", "x": x, "y": y, "z": 0.62 * s, "r": 0.3 * s, "minor": True, "c": "green"}]
    if t == "pendant":
        return []
    if x0 is not None:
        return [box(x0, y0, x1, y1, 0, f.get("h", 0.8))]
    if f.get("at"):
        return [box(f["at"][0] - 0.25, f["at"][1] - 0.25, f["at"][0] + 0.25, f["at"][1] + 0.25, 0, f.get("h", 0.8))]
    return []


if __name__ == "__main__":  # python3 irankiai/baldu_dalys.py <duomenų aplankas> – dalys JSON pavidalu (palyginimui su redaktoriumi)
    D = sys.argv[1]
    plan = json.load(open(os.path.join(D, "plan.json"), encoding="utf-8"))
    walls = json.load(open(os.path.join(D, "walls.json"), encoding="utf-8"))
    set_walls(walls.get("walls", []) + plan.get("piers", []))
    json.dump([furniture_parts(f) for f in plan["furniture"]], sys.stdout)
