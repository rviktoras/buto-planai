"""Pristatymo lapas: švarus 2D planas be indeksų – tamsiai žalios sienos, nuspalvintos patalpos, baldai tokie pat kaip
redaktoriuje (baldu_dalys.py), dešinėje patalpų sąrašas su plotais. Tai tas pats vaizdas, kurį redaktoriuje įjungia „Pristatymas“.

  python3 irankiai/pristatymo_lapas.py projektai/<butas> [v1]
  python3 irankiai/pristatymo_lapas.py projektai/<namas> --aukstas aukstas-1 [v1]     (be --aukstas – visi namo aukštai)
  … --out <aplankas> – rašyti kitur (bandymams)

Rašo 02-2d/pristatymas-<ver>.png arba 02-2d/pristatymas-<aukštas>-<ver>.png. Esamo failo neperrašo.
Tvirtinimui skirtas lapas su indeksais lieka planas2d.py – šis lapas daromas tik iš patvirtinto plano.
"""
import json
import math
import os
import sys

from PIL import Image, ImageDraw, ImageFont

import baldu_dalys

ARGS = sys.argv[1:]
ONLY = None
if "--aukstas" in ARGS:
    i = ARGS.index("--aukstas")
    ONLY = ARGS[i + 1]
    del ARGS[i:i + 2]
OUTDIR = None
if "--out" in ARGS:  # bandymams: kitas išvesties aplankas
    i = ARGS.index("--out")
    OUTDIR = ARGS[i + 1]
    del ARGS[i:i + 2]
PROJ = os.path.abspath(ARGS[0])
VER = ARGS[1] if len(ARGS) > 1 else "v1"
FD = "/System/Library/Fonts/Supplemental/"
SS = 2            # piešiama dvigubai didesniu masteliu ir sumažinama – lygesni kraštai
PXM = 150 * SS    # taškų metre

WALL, INK, MUTE = (36, 64, 47), (36, 64, 47), (110, 118, 112)
ROOM = {None: 0xf1eee8, "svetaine": 0xefe3d0, "virtuve": 0xefe3d0, "bendra": 0xefe3d0, "koridorius": 0xe3e9de, "laiptine": 0xe3e9de,
        "holas": 0xe3e9de, "sanmazgas": 0xf8f6f1, "pirtis": 0xf8f6f1, "garazas": 0xebe9e4, "technine": 0xebe9e4, "sandelis": 0xebe9e4,
        "terasa": 0xe6d3b8}
# dalies spalvos raktas → (užpildas, kontūras); kaip redaktoriaus „svg.present“ stiliuje
PART = {None: (0xfbf8f0, 0xc4baa4), "wood": (0xdccbad, 0xbfae8f), "cab": (0xdccbad, 0xbfae8f), "woodD": (0xc7ae88, 0xc4baa4),
        "woodDk": (0x7a6654, 0x5e4a3a), "pine": (0xe6d2a8, 0xc9b384), "blanket": (0xaebb9f, 0x9aa88b), "rose": (0xdcb1a2, 0xc69a8b),
        "pillow": (0xf6f2e8, 0xc4baa4), "linen": (0xf6f2e8, 0xc4baa4), "white": (0xfdfcf8, 0xc4baa4), "fabric": (0xece5d7, 0xc4baa4),
        "fabricD": (0xece5d7, 0xc4baa4), "dark": (0x3a3a38, 0x3a3a38), "stone": (0x55554f, 0x8e8b85), "metal": (0xdfe2e2, 0xa9adad),
        "ceramic": (0xffffff, 0xb9b3a6), "water": (0xdfeaea, 0xb7c9c9), "green": (0x9cb992, 0x7f9f76)}


def rgb(h):
    return ((h >> 16) & 255, (h >> 8) & 255, h & 255)


def font(size, bold=False, serif=False):
    name = ("Georgia Bold.ttf" if bold else "Georgia.ttf") if serif else ("Arial Bold.ttf" if bold else "Arial.ttf")
    try:
        return ImageFont.truetype(FD + name, size * SS)
    except OSError:
        return ImageFont.load_default()


def lt(x, n=2):
    return f"{x:.{n}f}".replace(".", ",")


def dashed(d, a, b, col, width, dash=14, gap=10):
    L = math.hypot(b[0] - a[0], b[1] - a[1])
    n = max(1, int(L / ((dash + gap) * SS)))
    for i in range(n):
        t0, t1 = i / n, (i + dash / (dash + gap)) / n
        d.line([(a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0), (a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1)], fill=col, width=width)


def sheet(data, title, sub, out):
    plan = json.load(open(os.path.join(data, "plan.json"), encoding="utf-8"))
    walls = json.load(open(os.path.join(data, "walls.json"), encoding="utf-8"))
    wr = walls.get("walls", []) + plan.get("piers", [])
    baldu_dalys.set_walls(wr)
    xs = [w[k] for w in wr for k in ("x0", "x1")] + [p[0] for r in plan["rooms"] for p in r.get("poly", [])]
    ys = [w[k] for w in wr for k in ("y0", "y1")] + [p[1] for r in plan["rooms"] for p in r.get("poly", [])]
    for s in plan.get("stairs", []):
        xs += [s["x0"], s["x1"]]
        ys += [s["y0"], s["y1"]]
    bx0, bx1, by0, by1 = min(xs), max(xs), min(ys), max(ys)
    ml, mt, mr, mb = 0.7, 1.55, 5.6, 1.5      # paraštės metrais: kairė, viršus (antraštė), dešinė (sąrašas), apačia
    W, H = round((bx1 - bx0 + ml + mr) * PXM), round((by1 - by0 + mt + mb) * PXM)
    im = Image.new("RGB", (W, H), (255, 255, 255))
    d = ImageDraw.Draw(im)
    X = lambda x: (x - bx0 + ml) * PXM  # noqa: E731
    Y = lambda y: (y - by0 + mt) * PXM  # noqa: E731
    Pt = lambda p: (X(p[0]), Y(p[1]))   # noqa: E731
    lw = lambda px_: max(1, round(px_ * SS))  # noqa: E731

    if len(walls.get("outline", [])) > 2:  # vietos be patalpos daugiakampio (laiptų aikštelės) – neutralios, ne baltos
        d.polygon([Pt(p) for p in walls["outline"]], fill=rgb(ROOM[None]))
    # patalpos
    for r in plan["rooms"]:
        if not r.get("poly"):
            continue
        fn = r.get("funkcija")
        d.polygon([Pt(p) for p in r["poly"]], fill=rgb(ROOM.get(fn, ROOM[None])))
        if fn == "terasa":
            d.line([Pt(p) for p in r["poly"]] + [Pt(r["poly"][0])], fill=rgb(0xcdb898), width=lw(1.5))
    # laiptai
    for st in plan.get("stairs", []):
        x0, y0, x1, y1 = X(st["x0"]), Y(st["y0"]), X(st["x1"]), Y(st["y1"])
        d.rectangle([x0, y0, x1, y1], fill=rgb(0xf6f1e6), outline=rgb(0xa58b62), width=lw(1.5))
        n = st.get("steps", 10)
        for i in range(1, n):
            if st["axis"] == "y":
                yy = y0 + (y1 - y0) * i / n
                d.line([(x0, yy), (x1, yy)], fill=rgb(0xc9b592), width=lw(1))
            else:
                xx = x0 + (x1 - x0) * i / n
                d.line([(xx, y0), (xx, y1)], fill=rgb(0xc9b592), width=lw(1))
        cx, cy, m = (x0 + x1) / 2, (y0 + y1) / 2, 0.15 * PXM
        a, b = {"+y": ((cx, y0 + m), (cx, y1 - m)), "-y": ((cx, y1 - m), (cx, y0 + m)),
                "+x": ((x0 + m, cy), (x1 - m, cy)), "-x": ((x1 - m, cy), (x0 + m, cy))}[st.get("up", "+y")]
        d.line([a, b], fill=rgb(0xa58b62), width=lw(2))
        ux, uy = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(ux, uy) or 1
        ux, uy, hh = ux / ln, uy / ln, 0.16 * PXM
        d.polygon([b, (b[0] - ux * hh - uy * hh * 0.5, b[1] - uy * hh + ux * hh * 0.5), (b[0] - ux * hh + uy * hh * 0.5, b[1] - uy * hh - ux * hh * 0.5)],
                  fill=rgb(0xa58b62))
    # baldai: dalys nuo žemiausios iki aukščiausios, smulkios (kojos, atramos) nepiešiamos
    parts = []
    for f in plan["furniture"]:
        if f["type"] == "pendant":
            continue
        if f["type"] == "pit":
            parts.append((-1, {"t": "box", "x0": f["x0"], "y0": f["y0"], "x1": f["x1"], "y1": f["y1"], "pit": True}))
            continue
        for p in baldu_dalys.furniture_parts(f):
            if not p.get("minor") and p["t"] in ("box", "cyl"):
                parts.append((p.get("z1", 0), p))
    kt = plan.get("kitchen")
    if kt and kt.get("run"):
        x0, x1, y0, y1 = kt["run"]
        parts.append((0.9, {"t": "box", "x0": x0, "y0": y0, "x1": x1, "y1": y1, "c": "white"}))
    for _, p in sorted(parts, key=lambda t: t[0]):
        if p.get("pit"):
            fill, line = rgb(0xdcdad3), rgb(0x8f8c84)
        elif p.get("flat"):
            fill, line = rgb(0xe9e2d4), None
        else:
            fill, line = map(rgb, PART.get(p.get("c"), PART[None]))
        if p["t"] == "cyl":
            d.ellipse([X(p["x"] - p["r"]), Y(p["y"] - p["r"]), X(p["x"] + p["r"]), Y(p["y"] + p["r"])], fill=fill, outline=line, width=lw(1.5))
        else:
            box = [X(p["x0"]), Y(p["y0"]), X(p["x1"]), Y(p["y1"])]
            if box[2] - box[0] < 2 or box[3] - box[1] < 2:
                continue
            r = min(p.get("rr", 0) * PXM, (box[2] - box[0]) / 2 - 1, (box[3] - box[1]) / 2 - 1)
            if r > 2:
                d.rounded_rectangle(box, radius=r, fill=fill, outline=line, width=lw(1.5))
            else:
                d.rectangle(box, fill=fill, outline=line, width=lw(1.5))
            if p.get("pit"):
                dashed(d, (box[0], box[1]), (box[2], box[3]), line, lw(1))
                dashed(d, (box[2], box[1]), (box[0], box[3]), line, lw(1))
    # nuožulnių lubų ribos
    for sl in plan.get("slopes", []):
        dashed(d, (X(bx0), Y(sl["y"])), (X(bx1), Y(sl["y"])), rgb(0x9aa59d), lw(1.2))
    # sienos
    for w in wr:
        d.rectangle([X(w["x0"]), Y(w["y0"]), X(w["x1"]), Y(w["y1"])], fill=WALL)
    for fs in plan.get("facade", []):
        if fs.get("kind") == "wall":
            d.line([Pt(fs["a"]), Pt(fs["b"])], fill=WALL, width=round(fs["thick"] * PXM))
    for c in plan.get("columns", []):
        d.ellipse([X(c["at"][0] - c["r"]), Y(c["at"][1] - c["r"]), X(c["at"][0] + c["r"]), Y(c["at"][1] + c["r"])], fill=WALL)
    # angos: durys – tarpas sienoje, varčia ir lankas; langai – šviesiai melsvi
    for o in plan["openings"]:
        box = [X(o["x0"]), Y(o["y0"]), X(o["x1"]), Y(o["y1"])]
        if o["kind"] == "window":
            d.rectangle(box, fill=rgb(0xcfe3e6), outline=rgb(0x7fb0b8), width=lw(2))
        else:
            d.rectangle(box, fill=rgb(ROOM[None]))
    for o in plan["openings"]:
        lf = o.get("leaf")
        if not lf or o["kind"] == "window":
            continue
        h_, t_ = Pt(lf["hinge"]), Pt(lf["to"])
        far = (o["x1"] if abs(lf["hinge"][0] - o["x0"]) < abs(lf["hinge"][0] - o["x1"]) else o["x0"], lf["hinge"][1]) \
            if o.get("axis") == "x" else (lf["hinge"][0], o["y1"] if abs(lf["hinge"][1] - o["y0"]) < abs(lf["hinge"][1] - o["y1"]) else o["y0"])
        c_ = Pt(far)
        d.line([h_, t_], fill=rgb(0x8f9a91), width=lw(2))
        a0, a1 = math.atan2(t_[1] - h_[1], t_[0] - h_[0]), math.atan2(c_[1] - h_[1], c_[0] - h_[0])
        da = (a1 - a0 + math.pi) % (2 * math.pi) - math.pi
        rad = math.hypot(t_[0] - h_[0], t_[1] - h_[1])
        pts = [(h_[0] + rad * math.cos(a0 + da * i / 24), h_[1] + rad * math.sin(a0 + da * i / 24)) for i in range(25)]
        for i in range(0, 24, 2):
            d.line([pts[i], pts[i + 1]], fill=rgb(0x9aa59d), width=lw(1.2))
    for w in plan.get("windows", []):
        d.line([Pt(w["a"]), Pt(w["b"])], fill=rgb(0x7fb0b8), width=lw(5))
    for sd in plan.get("sliding", []):
        d.line([Pt(sd["a"]), Pt(sd["b"])], fill=rgb(0x7fb0b8), width=lw(4))
    # patalpų žymos: indeksas ir plotas
    f_id, f_ar = font(17, True), font(14)
    for r in plan["rooms"]:
        if not r.get("label"):
            continue
        x, y = Pt(r["label"])
        d.text((x, y - 9 * SS), r["id"], font=f_id, fill=INK, anchor="mm")
        if r.get("plotas"):
            d.text((x, y + 10 * SS), f"{lt(r['plotas'])} m²", font=f_ar, fill=(61, 74, 65), anchor="mm")
    # antraštė
    d.text((X(bx0), Y(by0) - 1.08 * PXM), sub, font=font(15, True), fill=MUTE)
    d.text((X(bx0), Y(by0) - 0.86 * PXM), title, font=font(40, serif=True), fill=INK)
    # sąrašas dešinėje
    rooms = [r for r in plan["rooms"] if r.get("plotas")]
    lx, y = X(bx1) + 0.9 * PXM, Y(by0) + 0.1 * PXM
    step = min(0.44 * PXM, ((by1 - by0) * PXM - 1.1 * PXM) / max(len(rooms), 1))
    f_nm, f_a2 = font(18, True), font(16)
    for r in rooms:
        d.text((lx, y), f"{r['id']}   {r.get('pavadinimas', '')}"[:46], font=f_nm, fill=INK)
        d.text((lx, y + min(0.18 * PXM, step * 0.45)), f"{lt(r['plotas'])} m²", font=f_a2, fill=MUTE)
        y += step
    total = sum(r["plotas"] for r in rooms if r.get("funkcija") != "terasa")
    d.line([(lx, y + 0.08 * PXM), (lx + 3.6 * PXM, y + 0.08 * PXM)], fill=rgb(0xc4baa4), width=lw(1))
    d.text((lx, y + 0.2 * PXM), "Patalpų plotas", font=font(16), fill=MUTE)
    d.text((lx, y + 0.4 * PXM), f"{lt(total, 1)} m²", font=font(30, True), fill=INK)
    # šiaurė, mastelis, pastaba
    yb = Y(by1) + 0.55 * PXM
    sx = X(bx0)
    d.line([(sx, yb - 5 * SS), (sx, yb), (sx + 2 * PXM, yb), (sx + 2 * PXM, yb - 5 * SS)], fill=INK, width=lw(1.5))
    d.line([(sx + PXM, yb), (sx + PXM, yb - 4 * SS)], fill=INK, width=lw(1.5))
    d.text((sx + PXM, yb + 14 * SS), "2 m", font=font(14), fill=INK, anchor="mm")
    nx = sx + 3.2 * PXM
    d.line([(nx, yb + 16 * SS), (nx, yb - 30 * SS)], fill=INK, width=lw(1.5))
    d.line([(nx - 8 * SS, yb - 16 * SS), (nx, yb - 30 * SS), (nx + 8 * SS, yb - 16 * SS)], fill=INK, width=lw(1.5))
    d.text((nx + 16 * SS, yb - 22 * SS), "Š", font=font(15, True), fill=INK, anchor="mm")
    d.text((sx, Y(by1) + 1.1 * PXM), "Matmenys apytiksliai – modelis nėra brėžinys.", font=font(14), fill=MUTE)

    im = im.resize((W // SS, H // SS), Image.LANCZOS)
    if os.path.exists(out):
        print(f"{out} jau yra – neperrašau (kitai versijai nurodykite kitą numerį)")
        return
    os.makedirs(os.path.dirname(out), exist_ok=True)
    im.save(out)
    print("wrote", out, im.size)


name = os.path.basename(PROJ)
fl = os.path.join(PROJ, "duomenys", "aukstai.json")
if os.path.exists(fl):
    for a in json.load(open(fl, encoding="utf-8"))["aukstai"]:
        if ONLY and a["id"] != ONLY:
            continue
        sheet(os.path.join(PROJ, "duomenys", "aukstai", a["id"]), a.get("pavadinimas", a["id"]), f"{name} / {VER}".upper(),
              os.path.join(OUTDIR or os.path.join(PROJ, "02-2d"), f"pristatymas-{a['id']}-{VER}.png"))
else:
    sheet(os.path.join(PROJ, "duomenys"), name, f"BUTOPLANAI / {VER}".upper(), os.path.join(OUTDIR or os.path.join(PROJ, "02-2d"), f"pristatymas-{VER}.png"))
