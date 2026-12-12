"""2 etapas: 2D planas su indeksais tvirtinimui.

Ant išblukinto originalaus plano uždeda patalpas (K), zonas, duris (D), langus (L) ir baldus (B) su indeksais, šalia –
legendą ir klausimus. Tai, kas nuskaityta iš plano, rašoma paprastai; tai, kas pasiūlyta (spėjimas), žymima „?".

Run: python3 irankiai/planas2d.py projektai/<pavadinimas> [versija, pvz. v1] [--aukstas <id>]
Rašo projektai/<pavadinimas>/02-2d/planas-2d-<versija>.png
Su --aukstas (kelių aukštų namas) skaito duomenys/aukstai/<id>/plan.json + walls.json ir rašo planas-2d-<id>-<versija>.png.
"""
import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

ARGS = sys.argv[1:]
AUKSTAS = None
if "--aukstas" in ARGS:
    i = ARGS.index("--aukstas")
    AUKSTAS = ARGS[i + 1]
    del ARGS[i:i + 2]
PROJ = os.path.abspath(ARGS[0])
VER = ARGS[1] if len(ARGS) > 1 else "v1"
DATA = os.path.join(PROJ, "duomenys", "aukstai", AUKSTAS) if AUKSTAS else os.path.join(PROJ, "duomenys")
PLAN = json.load(open(os.path.join(DATA, "plan.json"), encoding="utf-8"))
WALLS = json.load(open(os.path.join(DATA, "walls.json"), encoding="utf-8"))
S = WALLS["px_per_m"]
K = WALLS.get("lapo_didinimas", 3)  # output pixels per plan-image pixel (1 – kai pabrėžis jau didelės raiškos)
FD = "/System/Library/Fonts/Supplemental/"


def font(size, bold=False):
    try:
        return ImageFont.truetype(FD + ("Arial Bold.ttf" if bold else "Arial.ttf"), size)
    except OSError:
        return ImageFont.load_default()


COL = {"bendra": (246, 226, 170), "svetaine": (250, 206, 120), "valgomasis": (246, 226, 150), "virtuve": (240, 160, 110),
       "miegamasis": (160, 190, 235), "vaiku": (170, 220, 170), "sanmazgas": (150, 215, 220), "sandelis": (205, 205, 205),
       "koridorius": (232, 222, 205), "kabinetas": (215, 190, 230), "terasa": (214, 190, 165),
       "garazas": (190, 195, 205), "technine": (235, 180, 170), "laiptine": (225, 225, 190), "pirtis": (225, 185, 140)}
STAIR = (130, 60, 160)
DOOR, WIN, FURN, FIXED_C, WALL = (225, 120, 20), (30, 110, 220), (40, 130, 60), (90, 90, 90), (55, 55, 60)


def dashed(dr, a, b, col, width=3, dash=18, gap=12):
    n = max(1, int(((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** 0.5 / (dash + gap)))
    for i in range(n):
        t0, t1 = i / n, (i + dash / (dash + gap)) / n
        dr.line([(a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0), (a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1)],
                fill=col, width=width)


def px(p):
    return (p[0] * S * K, p[1] * S * K)


src = Image.open(os.path.join(PROJ, WALLS["image"])).convert("RGB")
base = src.resize((src.width * K, src.height * K), Image.LANCZOS)
base = Image.blend(base, Image.new("RGB", base.size, "white"), 0.62).convert("RGBA")
ov = Image.new("RGBA", base.size, (0, 0, 0, 0))
d = ImageDraw.Draw(ov)

for r in PLAN["rooms"]:
    d.polygon([px(p) for p in r["poly"]], fill=(*COL[r["funkcija"]], 150))
for z in PLAN.get("zones", []):
    d.rectangle([*px((z["x0"] if "x0" in z else z["rect"]["x0"], z["rect"]["y0"])), *px((z["rect"]["x1"], z["rect"]["y1"]))],
                fill=(*COL[z["funkcija"]], 120), outline=(120, 100, 60, 200), width=2)
for w in WALLS["walls"]:
    d.rectangle([*px((w["x0"], w["y0"])), *px((w["x1"], w["y1"]))], fill=(*WALL, 255))
for fs in PLAN.get("facade", []):
    if fs["kind"] == "wall":
        d.line([px(fs["a"]), px(fs["b"])], fill=(*WALL, 255), width=int(fs["thick"] * S * K))
for c in PLAN.get("columns", []):
    x, y = px(c["at"])
    rr = c["r"] * S * K
    d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(*WALL, 255))

# laiptai (plan.json -> stairs): kontūras, pakopos, rodyklė kilimo kryptimi
for st in PLAN.get("stairs", []):
    (sx0, sy0), (sx1, sy1) = px((st["x0"], st["y0"])), px((st["x1"], st["y1"]))
    d.rectangle([sx0, sy0, sx1, sy1], fill=(255, 255, 255, 235), outline=(*STAIR, 255), width=3)
    n = st.get("steps", 10)
    for i in range(1, n):
        if st["axis"] == "y":
            yy = sy0 + (sy1 - sy0) * i / n
            d.line([(sx0, yy), (sx1, yy)], fill=(*STAIR, 200), width=2)
        else:
            xx = sx0 + (sx1 - sx0) * i / n
            d.line([(xx, sy0), (xx, sy1)], fill=(*STAIR, 200), width=2)
    cx_, cy_ = (sx0 + sx1) / 2, (sy0 + sy1) / 2
    m = 0.12 * S * K
    a_, b_ = {"+y": ((cx_, sy0 + m), (cx_, sy1 - m)), "-y": ((cx_, sy1 - m), (cx_, sy0 + m)),
              "+x": ((sx0 + m, cy_), (sx1 - m, cy_)), "-x": ((sx1 - m, cy_), (sx0 + m, cy_))}[st["up"]]
    d.line([a_, b_], fill=(*STAIR, 255), width=5)
    ux, uy = (b_[0] - a_[0]), (b_[1] - a_[1])
    ln_ = (ux * ux + uy * uy) ** 0.5 or 1
    ux, uy = ux / ln_, uy / ln_
    h_ = 0.22 * S * K
    d.polygon([b_, (b_[0] - ux * h_ - uy * h_ * 0.5, b_[1] - uy * h_ + ux * h_ * 0.5),
               (b_[0] - ux * h_ + uy * h_ * 0.5, b_[1] - uy * h_ - ux * h_ * 0.5)], fill=(*STAIR, 255))
    d.ellipse([a_[0] - 7, a_[1] - 7, a_[0] + 7, a_[1] + 7], fill=(*STAIR, 255))
# nuožulnių lubų ribos (plan.json -> slopes): punktyras per visą aukštą
for sl in PLAN.get("slopes", []):
    xs_ = [p[0] for r in PLAN["rooms"] for p in r["poly"]]
    dashed(d, px((min(xs_), sl["y"])), px((max(xs_), sl["y"])), (120, 120, 120, 255))

# furniture: proposed pieces green, pieces drawn on the plan grey; small ones (chairs, lamps, plants) thin and unnumbered
items = []
for f in PLAN["furniture"]:
    col = FIXED_C if f.get("tikra") else FURN
    if "x0" in f:
        box = [*px((f["x0"], f["y0"])), *px((f["x1"], f["y1"]))]
        if f["type"] == "rug":
            d.rectangle(box, outline=(*FURN, 120), width=1)
            continue
        d.rectangle(box, fill=(*col, 60) if "id" in f else None, outline=(*col, 255), width=3 if "id" in f else 1)
        c = ((box[0] + box[2]) / 2, (box[1] + box[3]) / 2)
        if f["type"] == "bed":  # the headboard end
            hd = f["head"]
            x0, y0, x1, y1 = box
            t = 0.12 * S * K
            hb = {"-x": [x0, y0, x0 + t, y1], "+x": [x1 - t, y0, x1, y1], "-y": [x0, y0, x1, y0 + t], "+y": [x0, y1 - t, x1, y1]}[hd]
            d.rectangle(hb, fill=(*col, 255))
    else:
        x, y = px(f["at"])
        rr = (0.3 if f["type"] in ("toilet", "washer") else 0.2) * S * K
        if f["type"] == "pendant":
            continue
        d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=(*col, 60) if "id" in f else None, outline=(*col, 255), width=3 if "id" in f else 1)
        c = (x, y)
    if "id" in f:
        items.append((f["id"], c, col, f))
kt = PLAN.get("kitchen")
if kt:
    x0, x1, y0, y1 = kt["run"]
    box = [*px((x0, y0)), *px((x1, y1))]
    d.rectangle(box, fill=(*FURN, 60), outline=(*FURN, 255), width=3)
    items.append((kt.get("id", "B"), ((box[0] + box[2]) / 2, (box[1] + box[3]) / 2), FURN, kt))

for o in PLAN["openings"]:
    box = [*px((o["x0"], o["y0"])), *px((o["x1"], o["y1"]))]
    if o["kind"] in ("door", "entrance"):
        d.rectangle(box, fill=(*DOOR, 255))
if PLAN.get("rodyti_varstyma"):  # durų varčia (leaf) ir jos lankas – tik kai planas to prašo; seni lapai nesikeičia
    import math
    for o in PLAN["openings"]:
        lf = o.get("leaf")
        if not lf or o["kind"] == "window":
            continue
        h_, t_ = px(lf["hinge"]), px(lf["to"])
        far = (o["x1"] if abs(lf["hinge"][0] - o["x0"]) < abs(lf["hinge"][0] - o["x1"]) else o["x0"], lf["hinge"][1]) \
            if o.get("axis") == "x" else (lf["hinge"][0], o["y1"] if abs(lf["hinge"][1] - o["y0"]) < abs(lf["hinge"][1] - o["y1"]) else o["y0"])
        c_ = px(far)
        d.line([h_, t_], fill=(*DOOR, 255), width=5)
        a0 = math.atan2(t_[1] - h_[1], t_[0] - h_[0])
        a1 = math.atan2(c_[1] - h_[1], c_[0] - h_[0])
        da = (a1 - a0 + math.pi) % (2 * math.pi) - math.pi
        rad = math.hypot(t_[0] - h_[0], t_[1] - h_[1])
        pts = [(h_[0] + rad * math.cos(a0 + da * i / 16), h_[1] + rad * math.sin(a0 + da * i / 16)) for i in range(17)]
        d.line(pts, fill=(*DOOR, 200), width=2)
for o in PLAN["openings"]:  # langai, įrašyti kaip angos (redaktoriaus ir automatinio atsekimo formatas)
    if o.get("kind") == "window":
        cx_, cy_ = (o["x0"] + o["x1"]) / 2, (o["y0"] + o["y1"]) / 2
        ab = [(o["x0"], cy_), (o["x1"], cy_)] if o["x1"] - o["x0"] >= o["y1"] - o["y0"] else [(cx_, o["y0"]), (cx_, o["y1"])]
        d.line([px(ab[0]), px(ab[1])], fill=(*WIN, 255), width=9)
for w in PLAN.get("windows", []):
    d.line([px(w["a"]), px(w["b"])], fill=(*WIN, 255), width=9)
for sd in PLAN.get("sliding", []):  # stumdomos durys: stora oranžinė linija su rodyklės brūkšniais galuose
    a, b = px(sd["a"]), px(sd["b"])
    d.line([a, b], fill=(*DOOR, 255), width=12)
    for e in (a, b):
        d.line([(e[0], e[1] - 14), (e[0], e[1] + 14)] if abs(a[1] - b[1]) < abs(a[0] - b[0]) else [(e[0] - 14, e[1]), (e[0] + 14, e[1])],
               fill=(*DOOR, 255), width=5)

img = Image.alpha_composite(base, ov)
d = ImageDraw.Draw(img)
F_ROOM, F_SUB, F_TAG, F_SMALL = font(46, True), font(24), font(22, True), font(20)


def tag(xy, text, col, r=20):
    x, y = xy
    w = d.textlength(text, font=F_TAG)
    hw = max(r, w / 2 + 8)
    d.rounded_rectangle([x - hw, y - r, x + hw, y + r], radius=r, fill="white", outline=col, width=3)
    d.text((x, y), text, font=F_TAG, fill=col, anchor="mm")


def q(item):
    return "" if item.get("tikra") else " ?"


for r in PLAN["rooms"]:
    x, y = px(r["label"])
    d.text((x, y), r["id"], font=F_ROOM, fill=(20, 20, 20), anchor="mm")
    if (r["plotas"] or 99) >= 5:  # small rooms: the name is in the legend only
        d.text((x, y + 38), r["pavadinimas"] + q(r), font=F_SUB, fill=(20, 20, 20), anchor="mm")
for z in PLAN.get("zones", []):
    x, y = px(z["label"])
    d.text((x, y), z["id"] + "  " + z["pavadinimas"] + q(z), font=font(24, True), fill=(110, 60, 10), anchor="mm")
for bid, c, col, _ in items:
    tag(c, bid, col, r=17)
for o in PLAN["openings"]:
    if "id" in o:
        cx, cy = px(((o["x0"] + o["x1"]) / 2, (o["y0"] + o["y1"]) / 2))
        off = 34
        pos = (cx - off, cy) if o.get("axis") == "y" else (cx, cy - off)
        if o["kind"] == "entrance":
            pos = (cx - off - 6, cy)
        tag(pos, o["id"], WIN if o["kind"] == "window" else DOOR)
for sd in PLAN.get("sliding", []):
    tag(px(sd["at"]), sd["id"], DOOR)
for st in PLAN.get("stairs", []):
    tag(px(((st["x0"] + st["x1"]) / 2, (st["y0"] + st["y1"]) / 2)), st["id"], STAIR)
for sl in PLAN.get("slopes", []):
    xs_ = [p[0] for r in PLAN["rooms"] for p in r["poly"]]
    xy = px((min(xs_) + 0.9, sl["y"]))
    d.text((xy[0], xy[1] - 14), f'h={sl["h"]:.2f}'.replace(".", ","), font=F_SMALL, fill=(90, 90, 90), anchor="mm")
for w in PLAN.get("windows", []):
    tag(px(w["at"]), w["id"], WIN)

# crop to the flat itself (rooms and terrace) with a margin
xs = [p[0] for r in PLAN["rooms"] for p in r["poly"]] + [st[k] for st in PLAN.get("stairs", []) for k in ("x0", "x1")]
ys = [p[1] for r in PLAN["rooms"] for p in r["poly"]] + [st[k] for st in PLAN.get("stairs", []) for k in ("y0", "y1")]
mg = 1.3
img = img.crop((max(0, int((min(xs) - mg) * S * K)), max(0, int((min(ys) - mg) * S * K)),
                min(img.width, int((max(xs) + mg) * S * K)), min(img.height, int((max(ys) + mg) * S * K))))

# ---------------------------------------------------------------- legend panel
PW = 1050
sheet = Image.new("RGB", (img.width + PW, max(img.height, 2600)), "white")
sheet.paste(img.convert("RGB"), (0, 0))
d = ImageDraw.Draw(sheet)
x0, y = img.width + 30, 30
FH, FB, FT = font(34, True), font(25, True), font(23)


def line(text, f=FT, col=(30, 30, 30), dy=31, indent=0):
    global y
    d.text((x0 + indent, y), text, font=f, fill=col)
    y += dy


def wrap(text, f, width):
    out, cur = [], ""
    for wd in text.split():
        if d.textlength((cur + " " + wd).strip(), font=f) > width:
            out.append(cur)
            cur = wd
        else:
            cur = (cur + " " + wd).strip()
    return out + [cur]


KLAUS = PLAN.get("klausimai", [])          # be klausimų lapas nebevadinamas „tvirtinimui“
FLOOR_NAME = (", " + PLAN.get("aukstas", {}).get("pavadinimas", AUKSTAS)) if AUKSTAS else ""
line(f"2D planas{' tvirtinimui' if KLAUS else ''} – {os.path.basename(PROJ)}{FLOOR_NAME} ({VER})", FH, dy=44)
line(f"Mastelis {S} px/m." + (" „?“ – pasiūlymas, dar nepatvirtinta." if KLAUS else " Klausimų nebėra."), FT, (120, 60, 10), dy=40)
line("PATALPOS (K)", FB, dy=34)
for r in PLAN["rooms"]:
    area = f'{r["plotas"]:.2f} m²'.replace(".", ",") if r["plotas"] else ""
    d.rectangle([x0, y + 4, x0 + 22, y + 24], fill=COL[r["funkcija"]], outline=(90, 90, 90))
    line(f'{r["id"]}   {r.get("nr", "–"):<5} {area:>9}   {r["pavadinimas"]}{q(r)}', indent=32)
    if r["id"] == "K1":
        for z in PLAN.get("zones", []):
            d.rectangle([x0 + 32, y + 4, x0 + 54, y + 24], fill=COL[z["funkcija"]], outline=(90, 90, 90))
            line(f'{z["id"]}   {z["pavadinimas"]}{q(z)}', indent=64)
y += 12
line("DURYS (D)", FB, DOOR, dy=34)
for o in PLAN["openings"]:
    if "id" in o and o.get("kind") != "window":
        pl = o.get("plotis") or round(max(o["x1"] - o["x0"], o["y1"] - o["y0"]), 2)
        line(f'{o["id"]}   {str(pl).replace(".", ",")} m   {o.get("aprasas", "Durys")}, {o.get("tipas", "?")} → {o.get("patalpa", "?")}')
for sd in PLAN.get("sliding", []):
    line(f'{sd["id"]}   {str(sd["plotis"]).replace(".", ",")} m   {sd["aprasas"]} → {sd["patalpa"]}')
if PLAN.get("duru_pastaba"):
    line(PLAN["duru_pastaba"], FT, (120, 60, 10))
y += 12
if PLAN.get("stairs"):
    line("LAIPTAI (S)   rodyklė – kilimo kryptis", FB, STAIR, dy=34)
    for st in PLAN["stairs"]:
        for j, ln_ in enumerate(wrap(f'{st["id"]}   {st["pavadinimas"]}{q(st)}', FT, PW - 70)):
            line(("" if j == 0 else "         ") + ln_)
    y += 12
line("LANGAI (L)", FB, WIN, dy=34)
for o in PLAN["openings"]:  # langai, įrašyti kaip angos (redaktoriaus ir automatinio atsekimo formatas)
    if "id" in o and o.get("kind") == "window":
        ln = max(o["x1"] - o["x0"], o["y1"] - o["y0"])
        line(f'{o["id"]}   {ln:.1f} m   {o.get("aprasas", "Langas")} ({o.get("patalpa", "?")})'.replace(".", ",", 1))
for w in PLAN.get("windows", []):
    ln = ((w["a"][0] - w["b"][0]) ** 2 + (w["a"][1] - w["b"][1]) ** 2) ** 0.5
    line(f'{w["id"]}   {ln:.1f} m   {w["aprasas"]} ({w["patalpa"]})'.replace(".", ",", 1))
y += 12
line("BALDAI (B)   žali – pasiūlyti, pilki – plane arba patvirtinti", FB, FURN, dy=34)
for bid, c, col, f in items:
    line(f'{bid}   {f["pavadinimas"]}{q(f)}', col=col)
line("Kėdės, spintelės, augalai, kilimai – be indeksų.", FT, (110, 110, 110))
y += 12
if KLAUS:
    line("KLAUSIMAI", FB, (170, 30, 30), dy=34)
for i, t in enumerate(KLAUS, 1):
    for j, ln_ in enumerate(wrap(t, FT, PW - 90)):
        line((f"{i}. " if j == 0 else "    ") + ln_)

sheet = sheet.crop((0, 0, sheet.width, max(img.height, y + 30)))
out = os.path.join(PROJ, "02-2d", f"planas-2d-{AUKSTAS + '-' if AUKSTAS else ''}{VER}.png")
os.makedirs(os.path.dirname(out), exist_ok=True)
sheet.save(out)
print("wrote", out, sheet.size)
