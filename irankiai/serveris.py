#!/usr/bin/env python3
"""Vietinis serveris HTML redaktoriui.

Paleidimas iš ButoPlanai/ šaknies:  python3 irankiai/serveris.py [prievadas]
Tada naršyklėje: http://localhost:8123/

Klauso tik 127.0.0.1.

Išsaugojimas (POST /api/planas/<projektas>): naujas plan.json įrašomas kaip nauja versija –
duomenys/versijos/plan-vN.json – ir kartu tampa duomenys/plan.json, kurį skaito Blender. Jei taisytos sienos, taip pat
įrašomi walls-vN.json ir walls.json (originalios sienos – walls-v1.json). Senos versijos neperrašomos;
prieš pirmą išsaugojimą originalas nukopijuojamas kaip v1.

BUTO_PROJEKTAI – kitas projektų aplankas (bandymams su kopija).
"""
import base64
import json
import mimetypes
import os
import re
import sys
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlparse

SAKNIS = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(Path(__file__).resolve().parent))
REDAKTORIUS = SAKNIS / "irankiai" / "redaktorius"
PROJEKTAI = Path(os.environ.get("BUTO_PROJEKTAI") or SAKNIS / "projektai").resolve()
MAX_DYDIS = 5 * 1024 * 1024
MAX_BREZINYS = 30 * 1024 * 1024      # naujo projekto užklausa su brėžiniu (base64)
VARDAS = re.compile(r"^[a-z0-9][a-z0-9-]{1,40}$")
ŽENKLAI = {".png": [b"\x89PNG"], ".jpg": [b"\xff\xd8"], ".jpeg": [b"\xff\xd8"], ".webp": [b"RIFF"]}
SAVI = re.compile(r"^(localhost|127\.0\.0\.1)(:\d+)?$")
PAVEIKSLAI = {".png", ".jpg", ".jpeg", ".webp"}


def saugus(bazė: Path, rel: str):
    """Kelias bazės viduje arba None (jokių ../ už ribų)."""
    p = (bazė / rel).resolve()
    return p if p == bazė.resolve() or bazė.resolve() in p.parents else None


def projektai():
    return sorted(d.name for d in PROJEKTAI.iterdir() if (d / "duomenys" / "plan.json").is_file())


def versijos(d: Path):
    """Esamų versijų numeriai (duomenys/versijos/plan-vN.json)."""
    out = []
    for f in (d / "duomenys" / "versijos").glob("plan-v*.json"):
        m = re.fullmatch(r"plan-v(\d+)\.json", f.name)
        if m:
            out.append(int(m.group(1)))
    return sorted(out)


def rašyti(kelias: Path, tekstas: str):
    """Rašo per laikiną failą, kad nutrūkus neliktų pusės failo."""
    tmp = kelias.with_name(kelias.name + ".tmp")
    tmp.write_text(tekstas, encoding="utf-8")
    os.replace(tmp, kelias)


def išsaugoti(d: Path, planas: dict, sienos: dict = None):
    f = d / "duomenys" / "plan.json"
    vdir = d / "duomenys" / "versijos"
    vdir.mkdir(exist_ok=True)
    esamos = versijos(d)
    if not esamos:  # originalas, koks buvo iki redaktoriaus
        (vdir / "plan-v1.json").write_bytes(f.read_bytes())
        esamos = [1]
    n = esamos[-1] + 1
    planas["_versija"] = n
    planas["_redaguota"] = time.strftime("%Y-%m-%d %H:%M:%S")
    tekstas = json.dumps(planas, indent=1, ensure_ascii=False)
    naujas = vdir / f"plan-v{n}.json"
    if naujas.exists():
        raise FileExistsError(naujas.name)
    if sienos is not None:  # sienos keistos – ta pati versija ir walls.json
        wf = d / "duomenys" / "walls.json"
        if wf.is_file() and not list(vdir.glob("walls-v*.json")):
            (vdir / "walls-v1.json").write_bytes(wf.read_bytes())  # originalios sienos
        wt = json.dumps(sienos, indent=1, ensure_ascii=False)
        rašyti(vdir / f"walls-v{n}.json", wt)
        rašyti(wf, wt)
    rašyti(naujas, tekstas)
    rašyti(f, tekstas)
    return {"versija": n, "laikas": planas["_redaguota"], "failas": f"duomenys/versijos/{naujas.name}"}


def naujas_projektas(k: dict):
    """Sukuria projektai/<vardas>/ su brėžiniu ir tuščiais duomenimis. Esamo projekto neliečia."""
    vardas, failas = str(k.get("vardas", "")), str(k.get("failas", ""))
    if not VARDAS.match(vardas):
        raise ValueError("Pavadinimas: mažosios raidės a–z, skaitmenys ir brūkšnelis (2–41 ženklas)")
    plėtinys = Path(failas).suffix.lower()
    if plėtinys not in PAVEIKSLAI:
        raise ValueError("Brėžinys turi būti PNG, JPG arba WEBP paveikslas")
    d = PROJEKTAI / vardas
    if d.exists():
        raise ValueError("Toks projektas jau yra")
    turinys = base64.b64decode(k.get("duomenys", ""), validate=True)
    if not any(turinys.startswith(ž) for ž in ŽENKLAI[plėtinys]):
        raise ValueError("Failo turinys neatitinka paveikslo tipo")
    w, h = int(k.get("plotis", 0)), int(k.get("aukstis", 0))
    if not (0 < w <= 20000 and 0 < h <= 20000):
        raise ValueError("Netinkami paveikslo matmenys")
    for a in ("01-planas", "duomenys", "02-2d", "03-3d", "04-video", "darbiniai"):
        (d / a).mkdir(parents=True)
    (d / "01-planas" / f"plan{plėtinys}").write_bytes(turinys)
    data = time.strftime("%Y-%m-%d")
    sienos = {"px_per_m": 50.0, "mastelis_tikras": False, "image": f"01-planas/plan{plėtinys}", "image_size": [w, h],
              "walls": [], "outline": [], "floor": []}
    planas = {"_about": f"{vardas}: sukurta redaktoriuje {data}. Metrai, x į dešinę, y žemyn.",
              "height": 2.65, "door_head": 2.1, "window_head": 2.45,
              "rooms": [], "zones": [], "openings": [], "windows": [], "sliding": [], "piers": [], "columns": [],
              "facade": [], "furniture": [], "klausimai": [], "patvirtinta": {}}
    rašyti(d / "duomenys" / "walls.json", json.dumps(sienos, indent=1, ensure_ascii=False))
    rašyti(d / "duomenys" / "plan.json", json.dumps(planas, indent=1, ensure_ascii=False))
    rašyti(d / "projektas.md", f"""# {vardas}

Šaltinis: `01-planas/plan{plėtinys}` (įkelta per redaktorių {data}, originalus failo vardas „{Path(failas).name}“).

| Etapas | Būsena |
|---|---|
| 1. Planas | įkeltas {data} |
| 2. 2D su indeksais | nepradėta – mastelis nenustatytas, sienos neatsektos |
| 3. 3D iš 4 pusių | – |
| 4. Vaizdo klipas | – |

## Patvirtinti sprendimai

(dar nėra)
""")
    return {"projektas": vardas}


def vaizdai(d: Path):
    """Redaktoriuje išsaugoti 3D vaizdai (03-3d/vaizdas-NN-*.png), keliai nuo projekto šaknies."""
    return sorted(f"03-3d/{f.name}" for f in (d / "03-3d").glob("vaizdas-*.png"))


def išsaugoti_vaizdą(d: Path, k: dict):
    """PNG iš redaktoriaus 3D lango → 03-3d/vaizdas-NN-<žyma>.png; numeris vis kitas, niekas neperrašoma."""
    baitai = base64.b64decode(k.get("duomenys") or "", validate=True)
    if not baitai.startswith(b"\x89PNG"):
        raise ValueError("tai ne PNG")
    žyma = re.sub(r"[^a-z0-9-]", "", str(k.get("zyma") or "").lower())[:30]
    adir = d / "03-3d"
    adir.mkdir(exist_ok=True)
    nr = [int(m.group(1)) for f in adir.glob("vaizdas-*.png") if (m := re.match(r"vaizdas-(\d+)", f.name))]
    f = adir / f"vaizdas-{max(nr, default=0) + 1:02d}{'-' + žyma if žyma else ''}.png"
    with open(f, "xb") as out:
        out.write(baitai)
    return {"failas": f"03-3d/{f.name}", "vaizdai": vaizdai(d)}


class Tvarkyklė(BaseHTTPRequestHandler):
    def _siųsti(self, kodas, turinys: bytes, tipas="application/json; charset=utf-8"):
        self.send_response(kodas)
        self.send_header("Content-Type", tipas)
        self.send_header("Content-Length", str(len(turinys)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(turinys)

    def _json(self, duomenys, kodas=200):
        self._siųsti(kodas, json.dumps(duomenys, ensure_ascii=False).encode("utf-8"))

    def _failas(self, kelias: Path):
        if kelias is None or not kelias.is_file():
            return self._json({"klaida": "nerasta"}, 404)
        tipas = mimetypes.guess_type(kelias.name)[0] or "application/octet-stream"
        if kelias.suffix in (".js", ".mjs"):
            tipas = "text/javascript; charset=utf-8"
        elif kelias.suffix in (".html", ".css"):
            tipas += "; charset=utf-8"
        self._siųsti(200, kelias.read_bytes(), tipas)

    def do_GET(self):
        kelias = unquote(urlparse(self.path).path)
        if kelias == "/":
            self.send_response(302)
            self.send_header("Location", "/redaktorius/")
            self.end_headers()
            return
        if kelias == "/api/projektai":
            return self._json(projektai())
        if kelias.startswith("/api/planas/"):
            vardas = kelias[len("/api/planas/"):]
            d = saugus(PROJEKTAI, vardas)
            if d is None or not (d / "duomenys" / "plan.json").is_file():
                return self._json({"klaida": "tokio projekto nėra"}, 404)
            planas = json.loads((d / "duomenys" / "plan.json").read_text(encoding="utf-8"))
            sienos_f = d / "duomenys" / "walls.json"
            sienos = json.loads(sienos_f.read_text(encoding="utf-8")) if sienos_f.is_file() else {}
            return self._json({"projektas": vardas, "plan": planas, "walls": sienos,
                               "versija": planas.get("_versija", 1), "versijos": versijos(d), "vaizdai": vaizdai(d)})
        if kelias.startswith("/failai/"):
            f = saugus(PROJEKTAI, kelias[len("/failai/"):])
            if f is not None and f.suffix.lower() not in PAVEIKSLAI:
                f = None
            return self._failas(f)
        if kelias.startswith("/redaktorius/"):
            rel = kelias[len("/redaktorius/"):] or "index.html"
            return self._failas(saugus(REDAKTORIUS, rel))
        self._json({"klaida": "nerasta"}, 404)

    def do_POST(self):
        kelias = unquote(urlparse(self.path).path)
        # Tik iš paties redaktoriaus: kita svetainė naršyklėje neturi galėti rašyti į projektus.
        savas = SAVI.match(self.headers.get("Host", "")) and self.headers.get("X-ButoPlanai") == "1"
        kilmė = self.headers.get("Origin")
        if kilmė and not SAVI.match(urlparse(kilmė).netloc):
            savas = False
        if not savas:
            return self._json({"klaida": "neleidžiama"}, 403)
        if kelias == "/api/naujas":
            try:
                ilgis = int(self.headers.get("Content-Length", "0"))
                if not 0 < ilgis <= MAX_BREZINYS:
                    return self._json({"klaida": "brėžinys per didelis (iki ~20 MB)"}, 400)
                return self._json(naujas_projektas(json.loads(self.rfile.read(ilgis).decode("utf-8"))))
            except (ValueError, OSError) as e:
                return self._json({"klaida": str(e)}, 400)
        if kelias.startswith("/api/vaizdas/"):
            d = saugus(PROJEKTAI, kelias[len("/api/vaizdas/"):])
            if d is None or d == PROJEKTAI or not (d / "duomenys" / "plan.json").is_file():
                return self._json({"klaida": "tokio projekto nėra"}, 404)
            try:
                ilgis = int(self.headers.get("Content-Length", "0"))
                if not 0 < ilgis <= MAX_BREZINYS:
                    return self._json({"klaida": "vaizdas per didelis"}, 400)
                return self._json(išsaugoti_vaizdą(d, json.loads(self.rfile.read(ilgis).decode("utf-8"))))
            except (ValueError, OSError) as e:
                return self._json({"klaida": str(e)}, 400)
        if kelias.startswith("/api/istiesinti/"):
            d = saugus(PROJEKTAI, kelias[len("/api/istiesinti/"):])
            if d is None or d == PROJEKTAI or not (d / "duomenys" / "plan.json").is_file():
                return self._json({"klaida": "tokio projekto nėra"}, 404)
            try:
                try:
                    import atsekimas
                except ImportError as e:
                    return self._json({"klaida": f"trūksta bibliotekos ({e.name}): pip3 install opencv-python"}, 500)
                planas, sienos, kiek = atsekimas.istiesinti_projekta(d)
                return self._json({**išsaugoti(d, planas, sienos), **kiek})
            except (ValueError, OSError, KeyError) as e:
                return self._json({"klaida": str(e)}, 400)
        if kelias.startswith("/api/atsekti/"):
            d = saugus(PROJEKTAI, kelias[len("/api/atsekti/"):])
            if d is None or d == PROJEKTAI or not (d / "duomenys" / "plan.json").is_file():
                return self._json({"klaida": "tokio projekto nėra"}, 404)
            try:
                try:
                    import atsekimas          # reikia opencv-python ir numpy
                except ImportError as e:
                    return self._json({"klaida": f"automatiniam atsekimui trūksta bibliotekos ({e.name}): pip3 install opencv-python"}, 500)
                planas, sienos, kiek = atsekimas.pritaikyti(d)
                return self._json({**išsaugoti(d, planas, sienos), **kiek})
            except (ValueError, OSError, KeyError) as e:
                return self._json({"klaida": str(e)}, 400)
        if not kelias.startswith("/api/planas/"):
            return self._json({"klaida": "nerasta"}, 404)
        d = saugus(PROJEKTAI, kelias[len("/api/planas/"):])
        if d is None or d == PROJEKTAI or not (d / "duomenys" / "plan.json").is_file():
            return self._json({"klaida": "tokio projekto nėra"}, 404)
        try:
            ilgis = int(self.headers.get("Content-Length", "0"))
            if not 0 < ilgis <= MAX_DYDIS:
                return self._json({"klaida": "netinkamas dydis"}, 400)
            kūnas = json.loads(self.rfile.read(ilgis).decode("utf-8"))
            planas, sienos = kūnas.get("plan"), kūnas.get("walls")
            if not isinstance(planas, dict) or not isinstance(planas.get("rooms"), list):
                return self._json({"klaida": "tai ne plan.json"}, 400)
            if sienos is not None and not (isinstance(sienos, dict) and isinstance(sienos.get("walls"), list)):
                return self._json({"klaida": "tai ne walls.json"}, 400)
            return self._json(išsaugoti(d, planas, sienos))
        except (ValueError, OSError) as e:
            return self._json({"klaida": str(e)}, 500)

    def log_message(self, fmt, *args):
        sys.stderr.write("%s %s\n" % (self.log_date_time_string(), fmt % args))


if __name__ == "__main__":
    prievadas = int(sys.argv[1]) if len(sys.argv) > 1 else 8123
    print(f"ButoPlanai redaktorius: http://localhost:{prievadas}/  (projektai: {', '.join(projektai())})", flush=True)
    ThreadingHTTPServer(("127.0.0.1", prievadas), Tvarkyklė).serve_forever()
