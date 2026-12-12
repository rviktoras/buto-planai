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


AUKSTAS = re.compile(r"^[a-z0-9][a-z0-9-]{0,40}$")


def aukstai(d: Path):
    """Kelių aukštų projekto aukštų id (duomenys/aukstai.json tvarka), kuriems yra plan.json."""
    f = d / "duomenys" / "aukstai.json"
    if not f.is_file():
        return []
    try:
        ids = [str(a.get("id", "")) for a in json.loads(f.read_text(encoding="utf-8")).get("aukstai", [])]
    except (ValueError, AttributeError):
        return []
    return [i for i in ids if AUKSTAS.match(i) and (d / "duomenys" / "aukstai" / i / "plan.json").is_file()]


def projektai():
    """Butai – „vardas“, kelių aukštų namo aukštai – „vardas@aukštas“."""
    out = []
    for d in sorted(PROJEKTAI.iterdir()):
        if (d / "duomenys" / "plan.json").is_file():
            out.append(d.name)
        elif d.is_dir():
            out += [f"{d.name}@{a}" for a in aukstai(d)]
    return out


def rasti(vardas: str):
    """„butas“ arba „namas@aukštas“ → (projekto aplankas, duomenų aplankas su plan.json, aukšto id arba None); nėra – None."""
    pv, _, auk = vardas.partition("@")
    d = saugus(PROJEKTAI, pv)
    if d is None or d == PROJEKTAI or (auk and not AUKSTAS.match(auk)):
        return None
    dd = d / "duomenys" / "aukstai" / auk if auk else d / "duomenys"
    return (d, dd, auk or None) if (dd / "plan.json").is_file() else None


def lapai(d: Path, auk):
    """Naujausi 2D ir 3D lapai atsisiuntimui (keliai nuo projekto šaknies): to aukšto ir viso namo."""
    def naujausias(aplankas, pradžia):
        rasta = [(int(m.group(1)), f) for f in (d / aplankas).glob(pradžia + "-v*.png")
                 if (m := re.fullmatch(re.escape(pradžia) + r"-v(\d+)\.png", f.name))]
        return f"{aplankas}/{max(rasta)[1].name}" if rasta else None
    g = f"-{auk}" if auk else ""
    eilės = [("2D planas su indeksais", naujausias("02-2d", "planas-2d" + g)),
             ("2D pristatymo lapas (be indeksų)", naujausias("02-2d", "pristatymas" + g)),
             ("3D – aukštas iš 4 pusių" if auk else "3D – 4 pusės", naujausias("03-3d", "3d-aukstas" + g if auk else "3d-4-puses")),
             ("3D iš viršaus greta 2D", naujausias("03-3d", "3d-virsus-ir-planas" + g))]
    if auk:
        f = d / "03-3d" / f"render_virsus_{auk}.png"
        kv = [(int(m.group(1)), k) for k in (d / "03-3d").glob("kadrai-v*") if (m := re.fullmatch(r"kadrai-v(\d+)", k.name))
              and (k / f.name).is_file()]   # naujesnių versijų kadrai – atskiruose aplankuose (namas3d.py --out)
        if kv:
            f = max(kv)[1] / f.name
        eilės += [("3D – aukštas iš viršaus (vienas kadras)", str(f.relative_to(d)) if f.is_file() else None),
                  ("3D – visas namas, 4 pusės", naujausias("03-3d", "3d-sudeta")),
                  ("3D – visi aukštai greta, 4 pusės", naujausias("03-3d", "3d-isskleista"))]
    return [{"pavadinimas": t, "failas": f} for t, f in eilės if f]


def trimatis(d: Path, auk):
    """Redaktoriaus 3D langui: aukšto laiptai su atžymomis (z nuo to aukšto grindų), aikštelės ir angos perdangoje.
    Šaltinis – duomenys/trimatis.json ir aukstai.json (tie patys, kuriuos skaito namas3d.py). Butui – None."""
    if not auk:
        return None
    try:
        T = json.loads((d / "duomenys" / "trimatis.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        T = {}
    A = {a["id"]: a for a in json.loads((d / "duomenys" / "aukstai.json").read_text(encoding="utf-8"))["aukstai"]}
    z = A[auk].get("z", 0.0)
    planai = {i: json.loads((d / "duomenys" / "aukstai" / i / "plan.json").read_text(encoding="utf-8")) for i in aukstai(d)}
    visi = {s["id"]: s for p in planai.values() for s in p.get("stairs", []) if "id" in s}
    savi = planai[auk].get("stairs", [])
    L = T.get("laiptai", {})
    kertasi = lambda a, b: min(a["x1"], b["x1"]) - max(a["x0"], b["x0"]) > 0.05 and min(a["y1"], b["y1"]) - max(a["y0"], b["y0"]) > 0.05
    lauk = []
    for sid, c in L.items():
        s = visi.get(sid)
        if not s or not isinstance(c, dict):
            continue
        # savo plano laiptai arba tie patys laiptai, kito aukšto plane nubraižyti kitu indeksu (trimatis: null)
        if any(t.get("id") == sid or (t.get("id") in L and L[t["id"]] is None and kertasi(s, t)) for t in savi):
            lauk.append({**{k: s[k] for k in ("id", "x0", "y0", "x1", "y1", "up", "steps")}, "z0": round(c["z0"] - z, 3),
                         "z1": round(c["z1"] - z, 3), "medziaga": c.get("medziaga", "concrete"), "pilnaviduriai": bool(c.get("pilnaviduriai"))})
    for t in savi:  # laiptai be atžymų – per visą aukšto aukštį
        if t.get("id") not in L:
            lauk.append({**{k: t[k] for k in ("id", "x0", "y0", "x1", "y1", "up", "steps")}, "z0": 0.0,
                         "z1": planai[auk].get("height", 2.65), "medziaga": "concrete", "pilnaviduriai": False})
    angos = [{k: h[k] for k in ("x0", "y0", "x1", "y1")} for h in T.get("angos_perdangoje", {}).get(auk, [])]
    aikšt = [{**{k: p[k] for k in ("x0", "y0", "x1", "y1")}, "z": round(p["z"] - z, 3)} for p in T.get("aiksteles", [])
             if p.get("aukstas") == auk or any(kertasi(p, h) for h in angos)]
    return {"laiptai": lauk, "aiksteles": aikšt, "angos": angos, "grindys": T.get("grindys", {}).get(auk, {})}


def versijos(dd: Path):
    """Esamų versijų numeriai (<duomenų aplankas>/versijos/plan-vN.json)."""
    out = []
    for f in (dd / "versijos").glob("plan-v*.json"):
        m = re.fullmatch(r"plan-v(\d+)\.json", f.name)
        if m:
            out.append(int(m.group(1)))
    return sorted(out)


def rašyti(kelias: Path, tekstas: str):
    """Rašo per laikiną failą, kad nutrūkus neliktų pusės failo."""
    tmp = kelias.with_name(kelias.name + ".tmp")
    tmp.write_text(tekstas, encoding="utf-8")
    os.replace(tmp, kelias)


def išsaugoti(d: Path, planas: dict, sienos: dict = None, dd: Path = None):
    """dd – duomenų aplankas (namo aukštui duomenys/aukstai/<id>); nenurodžius – d/duomenys."""
    dd = dd or d / "duomenys"
    f = dd / "plan.json"
    vdir = dd / "versijos"
    vdir.mkdir(exist_ok=True)
    esamos = versijos(dd)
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
        wf = dd / "walls.json"
        if wf.is_file() and not list(vdir.glob("walls-v*.json")):
            (vdir / "walls-v1.json").write_bytes(wf.read_bytes())  # originalios sienos
        wt = json.dumps(sienos, indent=1, ensure_ascii=False)
        rašyti(vdir / f"walls-v{n}.json", wt)
        rašyti(wf, wt)
    rašyti(naujas, tekstas)
    rašyti(f, tekstas)
    return {"versija": n, "laikas": planas["_redaguota"], "failas": str(naujas.relative_to(d))}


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
    def _siųsti(self, kodas, turinys: bytes, tipas="application/json; charset=utf-8", priedas=None):
        self.send_response(kodas)
        self.send_header("Content-Type", tipas)
        if priedas:
            self.send_header("Content-Disposition", f'attachment; filename="{priedas}"')
        self.send_header("Content-Length", str(len(turinys)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(turinys)

    def _json(self, duomenys, kodas=200):
        self._siųsti(kodas, json.dumps(duomenys, ensure_ascii=False).encode("utf-8"))

    def _failas(self, kelias: Path, atsisiųsti=False):
        if kelias is None or not kelias.is_file():
            return self._json({"klaida": "nerasta"}, 404)
        tipas = mimetypes.guess_type(kelias.name)[0] or "application/octet-stream"
        if kelias.suffix in (".js", ".mjs"):
            tipas = "text/javascript; charset=utf-8"
        elif kelias.suffix in (".html", ".css"):
            tipas += "; charset=utf-8"
        self._siųsti(200, kelias.read_bytes(), tipas, re.sub(r"[^A-Za-z0-9._-]", "_", kelias.name) if atsisiųsti else None)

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
            r = rasti(vardas)
            if r is None:
                return self._json({"klaida": "tokio projekto nėra"}, 404)
            d, dd, auk = r
            planas = json.loads((dd / "plan.json").read_text(encoding="utf-8"))
            sienos_f = dd / "walls.json"
            sienos = json.loads(sienos_f.read_text(encoding="utf-8")) if sienos_f.is_file() else {}
            pav = None
            if auk:
                pav = next((a.get("pavadinimas") for a in json.loads((d / "duomenys" / "aukstai.json").read_text(encoding="utf-8"))["aukstai"]
                            if a.get("id") == auk), None)
            return self._json({"projektas": vardas, "saknis": d.name, "aukstas": auk, "aukstoPavadinimas": pav, "plan": planas, "walls": sienos,
                               "versija": planas.get("_versija", 1), "versijos": versijos(dd), "vaizdai": vaizdai(d),
                               "lapai": lapai(d, auk), "trimatis": trimatis(d, auk)})
        if kelias.startswith("/failai/"):
            f = saugus(PROJEKTAI, kelias[len("/failai/"):])
            if f is not None and f.suffix.lower() not in PAVEIKSLAI:
                f = None
            return self._failas(f, atsisiųsti="atsisiusti" in urlparse(self.path).query)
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
            r = rasti(kelias[len("/api/vaizdas/"):])
            if r is None:
                return self._json({"klaida": "tokio projekto nėra"}, 404)
            d = r[0]
            try:
                ilgis = int(self.headers.get("Content-Length", "0"))
                if not 0 < ilgis <= MAX_BREZINYS:
                    return self._json({"klaida": "vaizdas per didelis"}, 400)
                return self._json(išsaugoti_vaizdą(d, json.loads(self.rfile.read(ilgis).decode("utf-8"))))
            except (ValueError, OSError) as e:
                return self._json({"klaida": str(e)}, 400)
        if kelias.startswith("/api/istiesinti/"):
            r = rasti(kelias[len("/api/istiesinti/"):])
            if r is None:
                return self._json({"klaida": "tokio projekto nėra"}, 404)
            if r[2]:
                return self._json({"klaida": "kelių aukštų projekte šis veiksmas dar neveikia"}, 400)
            d = r[0]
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
            r = rasti(kelias[len("/api/atsekti/"):])
            if r is None:
                return self._json({"klaida": "tokio projekto nėra"}, 404)
            if r[2]:
                return self._json({"klaida": "kelių aukštų projekte šis veiksmas dar neveikia"}, 400)
            d = r[0]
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
        r = rasti(kelias[len("/api/planas/"):])
        if r is None:
            return self._json({"klaida": "tokio projekto nėra"}, 404)
        d, dd, _ = r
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
            return self._json(išsaugoti(d, planas, sienos, dd))
        except (ValueError, OSError) as e:
            return self._json({"klaida": str(e)}, 500)

    def log_message(self, fmt, *args):
        sys.stderr.write("%s %s\n" % (self.log_date_time_string(), fmt % args))


if __name__ == "__main__":
    prievadas = int(sys.argv[1]) if len(sys.argv) > 1 else 8123
    print(f"ButoPlanai redaktorius: http://localhost:{prievadas}/  (projektai: {', '.join(projektai())})", flush=True)
    ThreadingHTTPServer(("127.0.0.1", prievadas), Tvarkyklė).serve_forever()
