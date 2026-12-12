#!/usr/bin/env python3
"""Patikra: ar šiame kompiuteryje yra viskas, ko reikia ButoPlanai.

Paleidimas iš ButoPlanai šaknies:  python3 irankiai/patikra.py
Nieko nediegia ir nekeičia – tik parodo, ko trūksta. Kaip įdiegti – DIEGIMAS.md.
"""
import importlib
import json
import os
import platform
import subprocess
import sys
from pathlib import Path

SAKNIS = Path(__file__).resolve().parent.parent
BLENDER = Path(os.environ.get("BLENDER", "/Applications/Blender.app/Contents/MacOS/Blender"))
SKILL = Path.home() / ".claude" / "skills" / "blueprint"
ASSETS = Path(os.environ.get("BLUEPRINT_ASSETS", Path.home() / ".blueprint" / "polyhaven"))

rez = []


def eil(ok, kas, pastaba=""):
    rez.append(ok)
    print(("  ✓ " if ok else "  ✗ ") + kas + (" – " + pastaba if pastaba else ""))


print("ButoPlanai patikra\n")

eil(platform.system() == "Darwin", "macOS", platform.platform() if platform.system() == "Darwin"
    else "įrankis išbandytas tik Mac kompiuteryje")
eil(sys.version_info >= (3, 9), "Python 3.9 ar naujesnis", sys.version.split()[0])

for modulis, paketas in (("PIL", "pillow"), ("cv2", "opencv-python"), ("numpy", "numpy"),
                         ("imageio_ffmpeg", "imageio-ffmpeg")):
    try:
        importlib.import_module(modulis)
        eil(True, "Python paketas " + paketas)
    except Exception:
        eil(False, "Python paketas " + paketas, "trūksta: python3 -m pip install --user " + paketas)

try:
    import imageio_ffmpeg
    eil(Path(imageio_ffmpeg.get_ffmpeg_exe()).exists(), "ffmpeg (iš imageio-ffmpeg)")
except Exception:
    eil(False, "ffmpeg", "atsiras įdiegus imageio-ffmpeg")

if BLENDER.exists():
    try:
        v = subprocess.run([str(BLENDER), "--version"], capture_output=True, text=True, timeout=60).stdout.splitlines()[0]
    except Exception as e:
        v = "nepavyko paleisti: %s" % e
    eil(True, "Blender", v)
else:
    eil(False, "Blender", "nerasta %s – atsisiųskite iš blender.org ir įtempkite į Applications" % BLENDER)

eil((SKILL / "SKILL.md").exists(), "Blueprint skill'as", str(SKILL))

aj = ASSETS / "assets.json"
if aj.exists():
    try:
        n = len(json.load(open(aj)))
        eil(True, "Poly Haven medžiagos", "%s (%d įrašų)" % (ASSETS, n))
    except Exception:
        eil(False, "Poly Haven medžiagos", "assets.json sugadintas – atsisiųskite iš naujo")
else:
    eil(False, "Poly Haven medžiagos", "nėra %s" % aj)

eil((SAKNIS / "irankiai" / "serveris.py").exists() and (SAKNIS / "wiki" / "procesas.md").exists(),
    "ButoPlanai aplankas", str(SAKNIS))
eil((SAKNIS / "projektai").is_dir(), "projektai/ aplankas")

print()
if all(rez):
    print("Viskas paruošta. Galima pradėti: įkelkite buto planą ir parašykite, kad norite 2D, 3D ir klipo.")
else:
    print("Trūksta %d dalykų. Žr. DIEGIMAS.md." % rez.count(False))
    sys.exit(1)
