"""Kelių aukštų namas Blender'yje.

Kiekvieną aukštą stato scena3d.py (tas pats kodas kaip butui) iš `duomenys/aukstai/<id>/plan.json` + `walls.json`;
čia aukštai sudedami pagal `duomenys/aukstai.json` atžymas, perdangose išpjaunamos laiptų angos, statomi laiptai,
aikštelės ir terasos, mansardos sienos nupjaunamos pagal nuožulnias lubas (`plan.slopes`). Stogo ir fasadų nėra.
3D prielaidos, kurių plane nėra (palangės, laiptų atžymos, angos perdangoje) – projekto `duomenys/trimatis.json`.

  blender -b --factory-startup -P irankiai/namas3d.py -- projektai/<namas> [kadrai…] --samples 48 --res 1600x1100

Kadrai: sudeta_1_pv, sudeta_2_pr, sudeta_3_sr, sudeta_4_sv (aukštai vienas ant kito), isskleista_1_pv … _4_sv (aukštai greta,
viename lygyje), virsus_<aukšto id> (vienas aukštas iš viršaus, šiaurė viršuje), aukstas_<aukšto id>_1_pv … _4_sv (vienas aukštas
iš 4 pusių). Be kadrų sąrašo – visi.
Paveikslėliai: `03-3d/render_<kadras>.png`. `--blend` išsaugo sceną `03-3d/namas.blend`.
"""
import json
import math
import os
import sys
import tempfile

import bmesh
import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
POS, OPTS = [], {}
i = 0
while i < len(argv):
    if argv[i].startswith("--"):
        if i + 1 < len(argv) and not argv[i + 1].startswith("--"):
            OPTS[argv[i][2:]] = argv[i + 1]
            i += 2
        else:
            OPTS[argv[i][2:]] = True
            i += 1
    else:
        POS.append(argv[i])
        i += 1
PROJ = os.path.abspath(POS[0] if POS else (os.environ.get("BUTO_PROJEKTAS") or sys.exit("Nurodykite projektą: -- projektai/<namas>")))
SAMPLES = int(OPTS.get("samples", 48))
RES = tuple(map(int, str(OPTS.get("res", "1600x1100")).split("x")))
OUT = os.path.abspath(OPTS["out"]) if OPTS.get("out") else os.path.join(PROJ, "03-3d")  # --out <aplankas>: bandymams ir naujos versijos kadrams
os.makedirs(OUT, exist_ok=True)

AUK = json.load(open(os.path.join(PROJ, "duomenys", "aukstai.json")))["aukstai"]
_t = os.path.join(PROJ, "duomenys", "trimatis.json")
T = json.load(open(_t)) if os.path.exists(_t) else {}
SLAB = T.get("perdanga", 0.3)
# baldai – iš redaktoriaus dalių (baldu_dalys.py); „--baldai seni“ grąžina ankstesnes paprastas formas
DALYS = OPTS.get("baldai", "dalys") != "seni"
if DALYS:
    os.environ["BUTO_BALDAI"] = "dalys"
else:
    os.environ.pop("BUTO_BALDAI", None)
PUSES = {"1_pv": 225, "2_pr": 315, "3_sr": 45, "4_sv": 135}
SHOTS = POS[1:] or ([f"sudeta_{k}" for k in PUSES] + [f"isskleista_{k}" for k in PUSES] + [f"virsus_{a['id']}" for a in AUK]
                    + [f"aukstas_{a['id']}_{k}" for a in AUK for k in PUSES])


def load(a):
    d = os.path.join(PROJ, "duomenys", "aukstai", a["id"])
    return json.load(open(os.path.join(d, "plan.json"))), json.load(open(os.path.join(d, "walls.json")))


DATA = [load(a) for a in AUK]
# bendras centras ir gabaritai visiems aukštams (kontūrai, laiptai, terasos)
_pts = [p for _, w in DATA for p in w["outline"]]
_pts += [(s[k], s[m]) for pl, _ in DATA for s in pl.get("stairs", []) for k, m in (("x0", "y0"), ("x1", "y1"))]
_pts += [(t[k], t[m]) for t in T.get("terasos", []) for k, m in (("x0", "y0"), ("x1", "y1"))]
BX0, BX1 = min(p[0] for p in _pts), max(p[0] for p in _pts)
BY0, BY1 = min(p[1] for p in _pts), max(p[1] for p in _pts)
CENTRE = [round((BX0 + BX1) / 2, 3), round((BY0 + BY1) / 2, 3)]


def inside(poly, x, y):
    r, j = False, len(poly) - 1
    for k in range(len(poly)):
        (xi, yi), (xj, yj) = poly[k], poly[j]
        if (yi > y) != (yj > y) and x < (xj - xi) * (y - yi) / (yj - yi) + xi:
            r = not r
        j = k
    return r


def room_rects(poly):
    """Stačiakampiais kraštais apribotas daugiakampis (L forma) – stačiakampių gardelė."""
    xs, ys = sorted({round(p[0], 3) for p in poly}), sorted({round(p[1], 3) for p in poly})
    return [dict(x0=a, x1=b, y0=c, y1=d) for a, b in zip(xs, xs[1:]) for c, d in zip(ys, ys[1:]) if inside(poly, (a + b) / 2, (c + d) / 2)]


def derive(n):
    """Aukšto planas su tuo, ko reikia tik 3D: centras, aukštis iki perdangos, palangės, grindų dangos, kėdžių kryptys."""
    a, (plan, walls) = AUK[n], DATA[n]
    plan = json.loads(json.dumps(plan))
    plan["centre"] = CENTRE
    if n + 1 < len(AUK):
        plan["height"] = round(min(plan["height"], AUK[n + 1]["z"] - a["z"] - SLAB), 3)
    pal = T.get("palanges", {}).get(a["id"], {})
    for o in plan["openings"]:
        if o["kind"] == "window":
            o.setdefault("sill", pal.get("sill", 0.85))
            if pal.get("head"):
                o.setdefault("head", pal["head"])
        if o.get("id") in T.get("duru_apacia", {}):
            o["z0"] = T["duru_apacia"][o["id"]]
    gr = T.get("grindys", {}).get(a["id"], {})
    fl = list(plan.get("floors", []))
    for r in plan["rooms"]:
        m = gr.get(r.get("funkcija"), gr.get("*"))
        if m and r.get("funkcija") != "terasa" and r.get("poly"):
            fl += [dict(rc, name=r["id"], material=m) for rc in room_rects(r["poly"])]
    plan["floors"] = fl
    tables = [f for f in plan["furniture"] if f["type"] == "dining_table"]
    for f in plan["furniture"]:
        if f["type"] == "chair" and "face" not in f and tables:
            x, y = f["at"]
            t = min(tables, key=lambda t: ((t["x0"] + t["x1"]) / 2 - x) ** 2 + ((t["y0"] + t["y1"]) / 2 - y) ** 2)
            dx, dy = (t["x0"] + t["x1"]) / 2 - x, (t["y0"] + t["y1"]) / 2 - y
            f["face"] = ("+x" if dx > 0 else "-x") if abs(dx) > abs(dy) else ("+y" if dy > 0 else "-y")
    bm_ = T.get("baldu_medziagos", {})
    for f in plan["furniture"]:  # „console“ nuo 0,88 m scena3d.py piešia kaip virtuvės salą su kaitlente – čia tai spintelės ir įrenginiai
        if f["type"] == "console" and f.get("h", 0.75) >= 0.88 and not DALYS:
            f["type"] = "cabinet"
        if f.get("id") in bm_ and not DALYS:
            f["material"] = bm_[f["id"]]
    for f in plan["furniture"]:  # baldas be nurodytos krypties žiūri į savo patalpos vidurį
        if "face" in f or "head" in f or "x0" not in f or f["type"] in ("chair", "glb") or DALYS:  # dalys pačios randa artimiausią sieną
            continue
        x, y = (f["x0"] + f["x1"]) / 2, (f["y0"] + f["y1"]) / 2
        rm = next((r for r in plan["rooms"] if r.get("poly") and inside(r["poly"], x, y)), None)
        if rm:
            dx = sum(p[0] for p in rm["poly"]) / len(rm["poly"]) - x
            dy = sum(p[1] for p in rm["poly"]) / len(rm["poly"]) - y
            f["face"] = ("+x" if dx > 0 else "-x") if abs(dx) > abs(dy) else ("+y" if dy > 0 else "-y")
    return plan, walls


# ---------------------------------------------------------------- aukštai: kiekvieną stato scena3d.py
for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)
os.environ["BUTO_PROJEKTAS"] = PROJ
os.environ["BUTO_NAMAS"] = "1"
TMP = tempfile.mkdtemp(prefix="namas3d_")
SRC = os.path.join(HERE, "scena3d.py")
CODE = compile(open(SRC, encoding="utf-8").read(), SRC, "exec")
ARGV0 = sys.argv[:sys.argv.index("--")] if "--" in sys.argv else sys.argv[:]
FL = []
for n, a in enumerate(AUK):
    plan, walls = derive(n)
    d = os.path.join(TMP, a["id"])
    os.makedirs(d)
    json.dump(plan, open(os.path.join(d, "plan.json"), "w"))
    json.dump(walls, open(os.path.join(d, "walls.json"), "w"))
    os.environ["BUTO_DUOMENYS"] = d
    sys.argv = ARGV0 + ["--", "--samples", str(SAMPLES), "--res", f"{RES[0]}x{RES[1]}"]
    ns = {"__name__": "__main__", "__file__": SRC}
    exec(CODE, ns)
    FL.append(dict(a=a, ns=ns, plan=plan))
    print(f"aukštas {a['id']}: z={a['z']}, h={plan['height']}")
L = FL[-1]["ns"]  # šviesa, fonas ir kameros – paskutinio aukšto vardų erdvės
for f in FL[:-1]:
    for o in (f["ns"]["ground"], f["ns"]["so"]):
        bpy.data.objects.remove(o, do_unlink=True)
GROUND, SUN = L["ground"], L["so"]


def floor_of(aid):
    return next(f for f in FL if f["a"]["id"] == aid)


def parts(f):
    return [o for o, _ in f["ns"]["PARTS"] if _alive(o) and o not in (GROUND, SUN)]


def named(f, name):
    return [o for o, _ in f["ns"]["PARTS"] if _alive(o) and o.name.split(".")[0] == name]


def _alive(o):
    try:
        return o.name is not None
    except ReferenceError:
        return False


def cut_box(f, objs, x0, x1, y0, y1, z0, z1):
    """Išpjauna stačiakampę angą (plano koordinatės, z nuo aukšto grindų) iš objektų."""
    ns = f["ns"]
    cutter = ns["box"]("cutter", x0, x1, y0, y1, z0, z1, ns["M"]["slab"], bevel=0.0)
    for o in objs:
        mod = o.modifiers.new("anga", "BOOLEAN")
        mod.operation = "DIFFERENCE"
        mod.object = cutter
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
        o.modifiers.remove(mod)
        o.data = me
    bpy.data.objects.remove(cutter, do_unlink=True)


def cut_plane(objs, co, no):
    """Nupjauna viską, kas yra plokštumos (taškas co, normalė no; pasaulio koordinatės) išorėje, ir uždengia pjūvį.
    Tinka tik iškiliems kūnams (dėžės, cilindrai) – sulietos sienos prieš tai perstatomos po vieną dėžę."""
    bpy.context.view_layer.update()
    for o in objs:
        if o.type != "MESH":
            continue
        mw = o.matrix_world
        ds = [(mw @ Vector(b) - co).dot(no) for b in o.bound_box]
        if max(ds) <= 1e-4:
            continue
        if min(ds) >= -1e-4:
            bpy.data.objects.remove(o, do_unlink=True)
            continue
        lco, lno = mw.inverted() @ co, (mw.to_3x3().transposed() @ no).normalized()
        bm = bmesh.new()
        bm.from_mesh(o.data)
        r = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-5, plane_co=lco, plane_no=lno, clear_outer=True)
        edges = [e for e in r["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
        old = set(bm.faces)
        if edges:
            bmesh.ops.contextual_create(bm, geom=edges)
        for fc in bm.faces:
            if fc not in old:
                fc.material_index = 1 if len(o.data.materials) > 1 else 0
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
        bm.to_mesh(o.data)
        bm.free()


def stairs(f, s, z0, z1, mat, solid=False):
    """Pakopos nuo z0 (apačia) iki z1 (viršus), z – nuo aukšto grindų; kyla kryptimi s['up']."""
    ns, n = f["ns"], s["steps"]
    ax, sg = s["up"][1], (1 if s["up"][0] == "+" else -1)
    a0, a1 = (s["x0"], s["x1"]) if ax == "x" else (s["y0"], s["y1"])
    lo, hi = (a0, a1) if sg > 0 else (a1, a0)
    r, t = (z1 - z0) / n, (hi - lo) / n
    for k in range(n):
        p0, p1 = lo + k * t, lo + (k + 1) * t
        zt = z0 + (k + 1) * r
        zb = z0 if solid else max(z0, zt - 2 * r)
        if ax == "x":
            ns["box"]("stair", p0, p1, s["y0"], s["y1"], zb, zt, ns["M"][mat], bevel=0.004)
        else:
            ns["box"]("stair", s["x0"], s["x1"], p0, p1, zb, zt, ns["M"][mat], bevel=0.004)


# ---------------------------------------------------------------- perdangų angos, pusaukščio durys
for aid, holes in T.get("angos_perdangoje", {}).items():
    f = floor_of(aid)
    for h in holes:
        cut_box(f, named(f, "floor"), h["x0"], h["x1"], h["y0"], h["y1"], -SLAB - 0.05, 0.05)
for n, f in enumerate(FL):
    for o in f["plan"]["openings"]:
        if o.get("z0", 0.0) < 0:  # durys žemiau grindų: anga per perdangą ir per apatinio aukšto sienos viršų
            m = 0.02
            x0, x1, y0, y1 = o["x0"] - (0.3 if o["axis"] == "y" else -m), o["x1"] + (0.3 if o["axis"] == "y" else -m), o["y0"] - (0.3 if o["axis"] == "x" else -m), o["y1"] + (0.3 if o["axis"] == "x" else -m)
            cut_box(f, named(f, "floor"), x0, x1, y0, y1, o["z0"], 0.05)
            if n:
                g, dz = FL[n - 1], f["a"]["z"] - FL[n - 1]["a"]["z"]
                cut_box(g, named(g, "walls"), x0, x1, y0, y1, o["z0"] + dz, dz)

# ---------------------------------------------------------------- nuožulnios lubos (plan.slopes: [{y, h}], po dvi linijas kiekvienam šlaitui)
for f in FL:
    sl = sorted(f["plan"].get("slopes", []), key=lambda s: s["y"])
    P = f["ns"]["P"]
    if sl:  # sulietos sienos -> po vieną dėžę kiekvienai sienos daliai, kad jas būtų galima nupjauti
        ns = f["ns"]
        for o in named(f, "walls"):
            bpy.data.objects.remove(o, do_unlink=True)
        for w in ns["WALLS"]["walls"]:
            ns["box"]("walls", w["x0"], w["x1"], w["y0"], w["y1"], 0.0, f["plan"]["height"], ns["M"]["wall"], bevel=0.0, cap=ns["M"]["cap"])
    for a, b in zip(sl[::2], sl[1::2]):
        if abs(a["h"] - b["h"]) < 1e-3:
            continue
        pa, pb = Vector((0, P(0, a["y"]).y, a["h"])), Vector((0, P(0, b["y"]).y, b["h"]))
        d = pb - pa
        no = Vector((0, -d.z, d.y))
        if no.z < 0:
            no = -no
        cut_plane(parts(f), pa, no.normalized())

# ---------------------------------------------------------------- apžiūros duobės (baldas „pit“): anga grindyse, sienelės ir dugnas žemiau
for f in FL:
    ns = f["ns"]
    for it in f["plan"].get("furniture", []):
        if it.get("type") != "pit":
            continue
        dp, t = it.get("depth", 1.2), 0.1
        x0, x1, y0, y1 = it["x0"], it["x1"], it["y0"], it["y1"]
        for o in named(f, "pit_cover"):
            bpy.data.objects.remove(o, do_unlink=True)
        grindys = [o for o, _ in ns["PARTS"] if _alive(o) and o.name.startswith("floor")]
        cut_box(f, grindys, x0, x1, y0, y1, -dp, 0.05)
        if f is FL[0] and _alive(GROUND):  # šešėlių plokštuma yra po grindimis – kitaip ji uždengtų duobę
            cut_box(f, [GROUND], x0 - t, x1 + t, y0 - t, y1 + t, -dp - 1.0, 0.05)
        c = ns["M"]["concrete"]
        ns["box"]("pit_bottom", x0 - t, x1 + t, y0 - t, y1 + t, -dp - t, -dp, c, bevel=0.0)
        for a0, a1, b0, b1 in ((x0 - t, x0, y0 - t, y1 + t), (x1, x1 + t, y0 - t, y1 + t), (x0, x1, y0 - t, y0), (x0, x1, y1, y1 + t)):
            ns["box"]("pit_wall", a0, a1, b0, b1, -dp, -0.3, c, bevel=0.0)

# ---------------------------------------------------------------- laiptai, aikštelės, terasos
ST = {s["id"]: s for pl, _ in DATA for s in pl.get("stairs", [])}
for sid, s in ST.items():
    c = T.get("laiptai", {}).get(sid, "?")
    if c is None:
        continue  # tie patys laiptai jau pastatyti kito aukšto plane
    if c == "?":
        print(f"DĖMESIO: laiptams {sid} nėra atžymų trimatis.json – praleidžiu")
        continue
    f = floor_of(c["aukstas"])
    z = f["a"]["z"]
    stairs(f, s, c["z0"] - z, c["z1"] - z, c.get("medziaga", "concrete"), c.get("pilnaviduriai", False))
for p in T.get("aiksteles", []):
    f = floor_of(p["aukstas"])
    z = p["z"] - f["a"]["z"]
    f["ns"]["box"]("landing", p["x0"], p["x1"], p["y0"], p["y1"], z - 0.15, z, f["ns"]["M"]["concrete"], bevel=0.004)
for p in T.get("terasos", []):
    f = floor_of(p["aukstas"])
    ns, z = f["ns"], p["z"] - f["a"]["z"]
    ns["box"]("terrace", p["x0"], p["x1"], p["y0"], p["y1"], z - 0.25, z, ns["M"]["deck"], bevel=0.004, cap=None)
    for line in p.get("tureklai", []):
        for a, b in zip(line, line[1:]):
            ns["seg_box"]("rail_top", a, b, 0.05, z + 1.0, z + 1.04, ns["M"]["steel"], bevel=0.004)
            ln = math.hypot(b[0] - a[0], b[1] - a[1])
            for k in range(int(ln / 1.2) + 2):
                q = ns["lerp2"](a, b, min(1.0, k * 1.2 / ln))
                ns["box"]("rail_post", q[0] - 0.02, q[0] + 0.02, q[1] - 0.02, q[1] + 0.02, z, z + 1.0, ns["M"]["steel"], bevel=0.003)

# ---------------------------------------------------------------- aukštų grupės
for f in FL:
    f["objs"] = parts(f)
    e = bpy.data.objects.new("aukstas_" + f["a"]["id"], None)
    bpy.context.scene.collection.objects.link(e)
    for o in f["objs"]:
        if o.parent is None:
            o.parent = e
    f["group"] = e
W = BX1 - BX0


scene = bpy.context.scene
PC = L["P"]((BX0 + BX1) / 2, (BY0 + BY1) / 2)
ZTOP = max(f["a"]["z"] + f["plan"]["height"] for f in FL)
DEPTH = BY1 - BY0


def layout(right=None):
    """right=None – aukštai vienas ant kito savo atžymose; kitaip – greta vienas kito išilgai vektoriaus right, visi viename lygyje."""
    for n, f in enumerate(FL):
        if right is None:
            f["group"].location = (0.0, 0.0, f["a"]["z"])
        else:
            step = W * abs(right.x) + DEPTH * abs(right.y) + 1.5
            f["group"].location = right * ((n - (len(FL) - 1) / 2) * step)
    bpy.context.view_layer.update()


def show(only=None):
    for f in FL:
        for o in f["objs"]:
            o.hide_render = only is not None and f is not only


def points():
    ps = []
    for f in FL:
        for o in f["objs"]:
            if o.hide_render:
                continue
            if o.type == "MESH":
                ps += [o.matrix_world @ Vector(b) for b in o.bound_box]
            else:
                ps.append(o.matrix_world.translation.copy())
    return ps


def fit_camera(name, az, el, res, lens=46, margin=1.05):
    """Kamera kryptimi (az, el), atitraukta tiek, kad visi rodomi objektai tilptų į kadrą."""
    ps = points()
    GROUND.location.z = min(p.z for p in ps) - 0.05
    a_, e_ = math.radians(az), math.radians(el)
    d = Vector((math.cos(e_) * math.cos(a_), math.cos(e_) * math.sin(a_), math.sin(e_)))
    v = -d
    r = v.cross(Vector((0, 0, 1))).normalized()
    u = r.cross(v)
    th = 18 / lens * min(1.0, res[0] / res[1])
    tv = th * res[1] / res[0]
    tgt = sum(ps, Vector()) / len(ps)
    for _ in range(4):
        q = [((p - tgt).dot(r), (p - tgt).dot(u), (p - tgt).dot(v)) for p in ps]
        dist = max(max(abs(x) / th - z, abs(y) / tv - z) for x, y, z in q) * margin
        px, py = [x / (dist + z) for x, y, z in q], [y / (dist + z) for x, y, z in q]
        tgt = tgt + r * ((max(px) + min(px)) / 2 * dist) + u * ((max(py) + min(py)) / 2 * dist)
    if OPTS.get("debug"):
        big = sorted(((round(max((o.matrix_world @ Vector(b)).length for b in o.bound_box), 1), o.name, f["a"]["id"]) for f in FL for o in f["objs"] if o.type == "MESH" and not o.hide_render), reverse=True)[:6]
        print("FIT", name, "dist", round(dist, 2), "tgt", tuple(round(c, 2) for c in tgt), "n", len(ps), "toliausi", big)
    scene.render.resolution_x, scene.render.resolution_y = res
    return L["camera"](name, tgt + d * dist, tgt, lens)


def iso(az, spread, el=48, only=None):
    a_ = math.radians(az)
    layout(Vector((-math.sin(a_), math.cos(a_), 0.0)) if spread else None)
    show(only)
    L["studio_light"]()
    res = (RES[0], int(RES[0] * 0.36)) if spread else RES
    return fit_camera("cam_" + ("isskleista" if spread else "sudeta"), az, el, res)


def top(f):
    layout()
    show(f)
    L["studio_light"]()
    L["aim_sun"](228, 80)
    GROUND.hide_render = True  # žemė toli apačioje – šešėlis nukristų šalia
    w, h = W + 1.0, DEPTH + 1.0
    rx = 1000
    ry = int(round(rx * h / w))
    scene.render.resolution_x, scene.render.resolution_y = rx, ry
    return L["camera"]("cam_virsus", (PC.x, PC.y, ZTOP + 30), (PC.x, PC.y, 0), 50, ortho=max(w, h))


if OPTS.get("blend"):
    layout()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(OUT, "namas.blend"))
import time
for s in SHOTS:
    kind, _, rest = s.partition("_")
    if kind == "virsus":
        cam = top(floor_of(rest))
    elif kind == "aukstas":
        cam = iso(PUSES[rest[-4:]], False, only=floor_of(rest[:-5]))
    else:
        cam = iso(PUSES[rest], kind == "isskleista")
    scene.camera = cam
    scene.render.filepath = os.path.join(OUT, f"render_{s}.png")
    t1 = time.time()
    bpy.ops.render.render(write_still=True)
    print(f"rendered {s} in {time.time() - t1:.1f} s -> {scene.render.filepath}")
