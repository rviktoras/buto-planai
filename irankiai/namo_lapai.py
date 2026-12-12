"""Kelių aukštų namo 3 etapo lapai iš namas3d.py kadrų (03-3d/render_*.png).

  python3 irankiai/namo_lapai.py projektai/<namas> v1

Sukuria 03-3d/3d-sudeta-<ver>.png (4 pusės, aukštai vienas ant kito), 3d-isskleista-<ver>.png (4 pusės, aukštai greta)
kiekvienam aukštui 3d-aukstas-<id>-<ver>.png (vienas aukštas iš 4 pusių)
ir 3d-virsus-ir-planas-<id>-<ver>.png (naujausias 2D lapas greta vaizdo iš viršaus).
Esamų failų neperrašo (praleidžia).
"""
import glob
import json
import os
import re
import sys

from PIL import Image, ImageDraw, ImageFont

PROJ, VER = sys.argv[1], sys.argv[2]
D3, D2 = os.path.join(PROJ, "03-3d"), os.path.join(PROJ, "02-2d")
KD = sys.argv[3] if len(sys.argv) > 3 else D3  # kadrų aplankas (namas3d.py --out); lapai visada rašomi į 03-3d
AUK = json.load(open(os.path.join(PROJ, "duomenys", "aukstai.json")))["aukstai"]
FD = "/System/Library/Fonts/Supplemental/"
PUSES = [("1_pv", "1 – iš pietvakarių (PV)"), ("2_pr", "2 – iš pietryčių (PR)"), ("3_sr", "3 – iš šiaurės rytų (ŠR)"), ("4_sv", "4 – iš šiaurės vakarų (ŠV)")]
INK, BG = (40, 40, 45), (255, 255, 255)


def font(size, bold=False):
    try:
        return ImageFont.truetype(FD + ("Arial Bold.ttf" if bold else "Arial.ttf"), size)
    except OSError:
        return ImageFont.load_default()


def save(im, name):
    p = os.path.join(D3, name)
    if os.path.exists(p):
        print(f"{p} jau yra – neperrašau (kitai versijai nurodykite kitą numerį)")
        return
    im.save(p)
    print("wrote", p, im.size)


def sheet(title, note, tiles, cols, tw, name, under=None):
    """tiles: [(paveikslėlis, užrašas)]; visi sumažinami iki pločio tw."""
    ims = [(Image.open(p).convert("RGB"), c) for p, c in tiles]
    ims = [(im.resize((tw, round(im.height * tw / im.width)), Image.LANCZOS), c) for im, c in ims]
    th = max(im.height for im, _ in ims)
    rows = (len(ims) + cols - 1) // cols
    pad, cap, head = 30, 54 + (40 if under else 0), 130
    W, H = cols * tw + (cols + 1) * pad, head + rows * (th + cap + pad) + pad
    sh = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(sh)
    d.text((pad, 28), title, font=font(44, True), fill=INK)
    d.text((pad, 86), note, font=font(24), fill=(110, 110, 115))
    for k, (im, c) in enumerate(ims):
        x, y = pad + (k % cols) * (tw + pad), head + (k // cols) * (th + cap + pad)
        sh.paste(im, (x, y))
        d.text((x + 4, y + im.height + 12), c, font=font(30, True), fill=INK)
        if under:
            for n, u in enumerate(under):
                d.text((x + (n + 0.5) * tw / len(under), y + im.height + 62), u, font=font(26), fill=(110, 110, 115), anchor="mm")
    save(sh, name)


pav = os.path.basename(os.path.abspath(PROJ))
note = "Be stogo ir lubų; matmenys apytiksliai – modelis nėra brėžinys."
sheet(f"{pav} – 3D, aukštai vienas ant kito ({VER})", note,
      [(os.path.join(KD, f"render_sudeta_{k}.png"), c) for k, c in PUSES], 2, 1500, f"3d-sudeta-{VER}.png")
sheet(f"{pav} – 3D, aukštai greta ({VER})", note + " Aukštai sudėti į vieną lygį: kairėje žemiausias, dešinėje aukščiausias.",
      [(os.path.join(KD, f"render_isskleista_{k}.png"), c) for k, c in PUSES], 1, 2400, f"3d-isskleista-{VER}.png",
      under=[a["pavadinimas"] for a in AUK])
for a in AUK:
    tiles = [(os.path.join(KD, f"render_aukstas_{a['id']}_{k}.png"), c) for k, c in PUSES]
    if all(os.path.exists(p) for p, _ in tiles):
        sheet(f"{pav} – {a['pavadinimas']}, 3D iš 4 pusių ({VER})", note, tiles, 2, 1500, f"3d-aukstas-{a['id']}-{VER}.png")
for a in AUK:
    sheets = glob.glob(os.path.join(D2, f"planas-2d-{a['id']}-v*.png"))
    if not sheets:
        continue
    p2 = max(sheets, key=lambda p: int(re.search(r"-v(\d+)\.png$", p).group(1)))
    left, right = Image.open(p2).convert("RGB"), Image.open(os.path.join(KD, f"render_virsus_{a['id']}.png")).convert("RGB")
    h = 1700
    left = left.resize((round(left.width * h / left.height), h), Image.LANCZOS)
    right = right.resize((round(right.width * h / right.height), h), Image.LANCZOS)
    pad, head = 30, 110
    sh = Image.new("RGB", (left.width + right.width + 3 * pad, h + head + pad), BG)
    d = ImageDraw.Draw(sh)
    d.text((pad, 30), f"{pav} – {a['pavadinimas']}: 2D lapas ({os.path.basename(p2)}) ir 3D vaizdas iš viršaus ({VER})", font=font(40, True), fill=INK)
    sh.paste(left, (pad, head))
    sh.paste(right, (left.width + 2 * pad, head))
    save(sh, f"3d-virsus-ir-planas-{a['id']}-{VER}.png")
