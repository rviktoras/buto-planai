#!/usr/bin/env python3
"""Automatinis brėžinio atsekimas: sienos, angos ir patalpos iš plano paveikslėlio (OpenCV).

Skirta linijiniams (kadastriniams) ir užpildytų sienų planams. Idėja – pirma patalpos, tada sienos:
  1. visos tamsios linijos – užtvaros; baltos uždaros sritys – patalpos, sienų vidus arba smulkmenos;
  2. didelės ir „storos“ sritys = patalpos (su visu, kas jų viduje: užrašais, santechnika, kolonomis);
  3. kas lieka tarp patalpų ir nėra lauke = sienos; plonos linijos ir užrašai nuvalomi;
  4. sienos atkarpa, kurios šonuose nėra storos linijos, = anga (durys viduje, langas prie lauko);
  5. sienos suskaidomos ašiniais stačiakampiais, patalpos – daugiakampiais.

Rezultatas – spėjimas: viskas žymima "tikra": false, patalpos pavadinimu „?“. Paskirtį, durų varstymą,
kas priklauso butui, o kas kaimynui ar laiptinei, sprendžia žmogus arba Claude (žr. wiki/procesas.md).

Naudojimas (iš ButoPlanai/ šaknies):
  python3 irankiai/atsekimas.py projektai/<pavadinimas>            # tik darbiniai/atsekimas_dbg.png ir suvestinė
  python3 irankiai/atsekimas.py projektai/<pavadinimas> --json     # rezultatas į stdout
"""
import json
import sys
from pathlib import Path

import cv2
import numpy as np


def _staciakampiai(mask, min_px):
    """Dvejetainė kaukė → ašiniai stačiakampiai (x0, y0, x1, y1) pikseliais: didžiausias stačiakampis kartojant."""
    m = (mask > 0).astype(np.uint8)
    out = []
    h, w = m.shape
    for _ in range(600):
        if m.sum() < min_px * min_px:
            break
        # didžiausias vienetų stačiakampis: stulpelių aukščių histograma + dėklas (vektorizuota per eilutes neįmanoma – H ~ 1000, pakanka)
        heights = np.zeros(w, dtype=np.int32)
        best = (0, 0, 0, 0, 0)
        for y in range(h):
            row = m[y]
            heights = np.where(row > 0, heights + 1, 0)
            if not row.any():
                continue
            stack = []
            hs = heights.tolist() + [0]
            for x, hv in enumerate(hs):
                start = x
                while stack and stack[-1][1] >= hv:
                    sx, sh = stack.pop()
                    a = sh * (x - sx)
                    if a > best[0] and min(sh, x - sx) >= min_px:
                        best = (a, sx, y - sh + 1, x, y + 1)
                    start = sx
                stack.append((start, hv))
        if best[0] == 0:
            break
        _, x0, y0, x1, y1 = best
        out.append((x0, y0, x1, y1))
        m[y0:y1, x0:x1] = 0
    return out


def _asinis(poly, tol):
    """Daugiakampio kraštinės, beveik lygiagrečios ašims, ištiesinamos (viršūnės sulygiuojamos)."""
    p = [list(map(float, q)) for q in poly]
    n = len(p)
    for _ in range(2):
        for i in range(n):
            a, b = p[i], p[(i + 1) % n]
            if abs(a[0] - b[0]) <= tol < abs(a[1] - b[1]):
                a[0] = b[0] = (a[0] + b[0]) / 2
            elif abs(a[1] - b[1]) <= tol < abs(a[0] - b[0]):
                a[1] = b[1] = (a[1] + b[1]) / 2
    out = []
    for q in p:  # sutampančių taškų šalinimas
        if not out or abs(q[0] - out[-1][0]) + abs(q[1] - out[-1][1]) > 0.5:
            out.append(q)
    if len(out) > 1 and abs(out[0][0] - out[-1][0]) + abs(out[0][1] - out[-1][1]) <= 0.5:
        out.pop()
    return out


def atsekti(kelias, px_per_m, dbg=None):
    """Bando kelis kontrasto lygius (ryškus skenas ↔ blyški nuotrauka) ir palieka tą, kuris randa daugiausia
    patalpų ploto ir durų."""
    geriausias, taskai = None, -1.0
    for stiprumas in (155.0, 175.0, 195.0):
        r = _atsekti(kelias, px_per_m, stiprumas)
        t = sum(rm["plotas"] for rm in r["rooms"] if not rm["prie_krasto"]) + 3 * sum(o["kind"] == "door" for o in r["openings"])
        if t > taskai * 1.05:                    # stipresnis kontrastas tik jei aiškiai geriau
            geriausias, taskai = stiprumas, t
    return _atsekti(kelias, px_per_m, geriausias, dbg)


def _atsekti(kelias, px_per_m, stiprumas=155.0, dbg=None):
    im = cv2.imread(str(kelias))
    if im is None:
        raise ValueError("brėžinio nepavyko perskaityti")
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    H, W = g.shape
    # apšvietimo išlyginimas (nuotraukoms, pilkam popieriui): fonas = stipriai išlieta šviesiausia aplinka, popierius → 255
    kf = max(15, int(round(1.2 * px_per_m)) | 1)
    fonas = cv2.GaussianBlur(cv2.morphologyEx(g, cv2.MORPH_CLOSE, np.ones((kf, kf), np.uint8)), (0, 0), kf / 2)
    g = np.clip(g.astype(np.float32) / np.maximum(fonas.astype(np.float32), 1) * 255, 0, 255).astype(np.uint8)
    # kontrastas suvienodinamas, kad slenksčiai tiktų ir blyškiai nuotraukai, ir ryškiam skenui
    t = float(np.percentile(g, 1))
    if abs(t - (255 - stiprumas)) > 8:                       # slenksčiai derinti brėžiniui, kurio 1 % tamsiausių taškų ≈ 100
        g = np.clip(255 - (255 - g.astype(np.float32)) * (stiprumas / max(255 - t, 1)), 0, 255).astype(np.uint8)
    k = float(px_per_m)
    m2 = k * k
    tamsu = (g < 150).astype(np.uint8)                       # visos linijos
    # stora linija: „rašalo“ kiekis 3×3 lange (stora 2 px linija duoda ~2× daugiau nei plona 1 px), tada tik ilgi dariniai
    rasalas = cv2.boxFilter((255 - g).astype(np.float32), -1, (3, 3), normalize=False)
    stora = (rasalas > 560).astype(np.uint8)
    ns, ls, ss, _ = cv2.connectedComponentsWithStats(stora, connectivity=8)
    stora = np.isin(ls, [i for i in range(1, ns) if max(ss[i][2], ss[i][3]) >= 0.5 * k]).astype(np.uint8)

    # 1–2. baltos sritys; patalpa = didelė ir pakankamai „stora“
    # užtvara: ir blyškios plonos linijos (durų slenksčiai), 1 px praplėsta, kad užsidarytų pikselio pločio tarpai
    linijos = (g < 205).astype(np.uint8)
    nt, lt_, st_, _ = cv2.connectedComponentsWithStats(linijos, connectivity=8)       # užrašai ir smulkūs ženklai – lauk
    linijos = np.isin(lt_, [i for i in range(1, nt) if max(st_[i][2], st_[i][3]) >= 0.45 * k]).astype(np.uint8)
    uztvara = cv2.dilate(linijos, np.ones((3, 3), np.uint8))
    n, lab, stats, _ = cv2.connectedComponentsWithStats((1 - uztvara).astype(np.uint8), connectivity=4)
    dist = cv2.distanceTransform((1 - uztvara).astype(np.uint8), cv2.DIST_L2, 3)
    laukas = np.zeros((H, W), np.uint8)
    patalpos = []                                            # (kaukė su užpildytu vidumi, plotas m²)
    viskas = np.zeros((H, W), np.uint8)
    for i in range(1, n):
        x, y, w, h, a = stats[i]
        reg = lab == i
        prie_krasto = x == 0 or y == 0 or x + w >= W or y + h >= H
        storis = float(dist[reg].max()) * 2 / k              # plačiausia vieta, m
        if a / m2 >= 0.9 and storis >= 0.6:
            if prie_krasto and a / m2 > 0.25 * H * W / m2:   # didžiulė sritis prie krašto – lapo fonas
                laukas[reg] = 1
                continue
            cnts, _ = cv2.findContours(reg.astype(np.uint8), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            pilna = np.zeros((H, W), np.uint8)
            cv2.drawContours(pilna, cnts, -1, 1, -1)
            patalpos.append({"kauke": pilna, "kontūras": max(cnts, key=cv2.contourArea), "krastas": bool(prie_krasto)})
            viskas |= pilna
        elif prie_krasto:
            laukas[reg] = 1
    # 3. sienos kūnas: tarpas tarp dviejų storų linijų (iki ~0,42 m) užpildomas uždarymu; durų tarpai (platesni) lieka atviri
    k3 = np.ones((3, 3), np.uint8)
    min_s = max(3, int(round(0.07 * k)))                     # ploniausia siena ~7 cm
    kw = max(5, int(round(0.42 * k)))
    pad = kw + 2
    W0 = cv2.morphologyEx(cv2.copyMakeBorder(stora, pad, pad, pad, pad, cv2.BORDER_CONSTANT, value=0), cv2.MORPH_CLOSE,
                          np.ones((kw, kw), np.uint8))[pad:-pad, pad:-pad]
    W0 = cv2.morphologyEx(W0, cv2.MORPH_OPEN, np.ones((min_s, min_s), np.uint8))
    # pertvaros, nubraižytos viena stora linija (≥ 2 px storio, ≥ 1 m ilgio), irgi yra sienos
    viena = cv2.morphologyEx(stora, cv2.MORPH_OPEN, np.ones((2, 2), np.uint8))
    nv, lv, sv, _ = cv2.connectedComponentsWithStats(viena, connectivity=8)
    W0 = (W0 | np.isin(lv, [i for i in range(1, nv) if max(sv[i][2], sv[i][3]) >= 1.0 * k]).astype(np.uint8)).astype(np.uint8)
    W0d = cv2.dilate(W0, k3)
    kand = ((cv2.dilate(viskas, k3) == 0) & (cv2.dilate(laukas, k3) == 0)).astype(np.uint8)
    # 3a. stori likučiai, kurie nėra siena: patalpos, kurių vidų suskaidė užrašai ar santechnika.
    #     Jei nuo gretimos patalpos neskiria siena (vonia, dušas) – prijungiama prie jos; kitaip – nauja patalpa.
    ks = max(5, int(round(0.5 * k)))
    stori = cv2.morphologyEx((kand & (1 - W0d)).astype(np.uint8), cv2.MORPH_OPEN, np.ones((ks, ks), np.uint8))
    nb, lb, sb_, _ = cv2.connectedComponentsWithStats(stori, connectivity=8)
    k9 = np.ones((9, 9), np.uint8)
    for i in range(1, nb):
        blob = (lb == i).astype(np.uint8)
        if sb_[i][4] / m2 < 0.4:
            continue
        zona = cv2.dilate(blob, k9)
        geriausia, dalis = None, 0.0
        for p_ in patalpos:
            riba = zona & cv2.dilate(p_["kauke"], k9)
            nr = int(riba.sum())
            if nr < 0.3 * k * 9:
                continue
            atvira = 1 - float((riba & W0d).sum()) / nr              # kiek ribos be sienos
            if atvira > dalis:
                geriausia, dalis = p_, atvira
        if geriausia is not None and dalis > 0.7:
            sujungta = cv2.morphologyEx(geriausia["kauke"] | blob, cv2.MORPH_CLOSE, k9) & (1 - W0)
            cn, _ = cv2.findContours(sujungta, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            geriausia["kauke"] = np.zeros((H, W), np.uint8)
            cv2.drawContours(geriausia["kauke"], [max(cn, key=cv2.contourArea)], -1, 1, -1)
        elif sb_[i][4] / m2 >= 0.9:
            x, y, w, h, _a = sb_[i]
            cn, _ = cv2.findContours(cv2.dilate(blob, k3), cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
            pilna = np.zeros((H, W), np.uint8)
            cv2.drawContours(pilna, cn, -1, 1, -1)
            patalpos.append({"kauke": pilna, "krastas": bool(x == 0 or y == 0 or x + w >= W or y + h >= H)})
    viskas = np.zeros((H, W), np.uint8)
    for p_ in patalpos:
        viskas |= p_["kauke"]
    # 3b. tik sienos, kurios ribojasi su patalpa (kitaip – legendos, rėmeliai toli nuo patalpų)
    arti = cv2.dilate(viskas, k3, iterations=4)
    n2, lab2 = cv2.connectedComponents(W0, connectivity=8)
    gyvi = np.unique(lab2[(arti > 0) & (W0 > 0)])
    kieta = (np.isin(lab2, gyvi[gyvi > 0]) & (viskas == 0)).astype(np.uint8)
    # 4. angos: siauri plyšiai tarp patalpų (arba patalpos ir lauko), kurie nėra nei patalpa, nei siena
    kand = ((cv2.dilate(viskas, k3) == 0) & (cv2.dilate(laukas, k3) == 0) & (kieta == 0)).astype(np.uint8)
    tarpai0 = cv2.morphologyEx(kand, cv2.MORPH_OPEN, np.ones((min_s, min_s), np.uint8))
    tarpai = np.zeros((H, W), np.uint8)
    r = max(3, int(round(0.2 * k)))
    n3, lab3, st3, _ = cv2.connectedComponentsWithStats(tarpai0, connectivity=8)
    kd = cv2.dilate(kieta, k3, iterations=2)
    for i in range(1, n3):
        x, y, w, h, a = st3[i]
        if max(w, h) < 0.5 * k or a < 0.6 * w * h or min(w, h) > 0.6 * k:
            continue
        if not kd[y:y + h, x:x + w].any():                           # anga turi liestis su siena
            continue
        tarpai[y:y + h, x:x + w] = 1
    kieta = (kieta & (1 - tarpai)).astype(np.uint8)

    walls = [dict(zip(("x0", "y0", "x1", "y1"), [round(v / k, 3) for v in rc])) for rc in _staciakampiai(kieta, 2)
             if (rc[2] - rc[0]) * (rc[3] - rc[1]) >= (0.12 * k) ** 2]

    rooms = []
    idmap = np.zeros((H, W), np.int32)
    for j, p in enumerate(sorted(patalpos, key=lambda q: -int(q["kauke"].sum())), 1):
        # kontūras iki sienos krašto: patalpos sritis baigiasi prieš liniją, todėl praplečiama 1 px
        pl = cv2.dilate(p["kauke"], np.ones((5, 5), np.uint8))
        cnt = max(cv2.findContours(pl, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[0], key=cv2.contourArea)
        poly = cv2.approxPolyDP(cnt, max(1.5, 0.04 * k), True).reshape(-1, 2)
        poly = _asinis(poly, max(2.0, 0.08 * k))
        if len(poly) < 3:
            continue
        plotas = abs(sum(poly[i][0] * poly[(i + 1) % len(poly)][1] - poly[(i + 1) % len(poly)][0] * poly[i][1] for i in range(len(poly)))) / 2 / m2
        M = cv2.moments(p["kauke"], binaryImage=True)
        d = cv2.distanceTransform(p["kauke"], cv2.DIST_L2, 3)
        _, _, _, mx = cv2.minMaxLoc(d)                       # užrašo vieta – giliausias patalpos taškas
        idmap[p["kauke"] > 0] = j
        rooms.append({"id": f"K{j}", "pavadinimas": "?", "funkcija": "", "tikra": False, "plotas_auto": True,
                      "plotas": round(plotas, 2), "poly": [[round(x / k, 3), round(y / k, 3)] for x, y in poly],
                      "label": [round(mx[0] / k, 3), round(mx[1] / k, 3)], "prie_krasto": p["krastas"]})

    # angos → stačiakampiai; ašis ir tipas pagal tai, kas abiejose pusėse
    openings = []
    n3, lab3, st3, _ = cv2.connectedComponentsWithStats(tarpai, connectivity=8)
    nd = nl = 0
    for i in range(1, n3):
        x, y, w, h, a = st3[i]
        ilgis, storis = max(w, h) / k, min(w, h) / k
        if not (0.55 <= ilgis <= 12 and storis <= 0.8 and a >= 0.6 * w * h):
            continue
        axis = "x" if w >= h else "y"                        # ašis, išilgai kurios eina siena
        # patalpos abipus angos
        if axis == "x":
            sa = idmap[max(0, y - r):y, x:x + w]; sb = idmap[y + h:min(H, y + h + r), x:x + w]
        else:
            sa = idmap[y:y + h, max(0, x - r):x]; sb = idmap[y:y + h, x + w:min(W, x + w + r)]
        ida = int(np.bincount(sa[sa > 0]).argmax()) if (sa > 0).any() else 0
        idb = int(np.bincount(sb[sb > 0]).argmax()) if (sb > 0).any() else 0
        if not ida and not idb:
            continue
        o = {"x0": round(x / k, 3), "y0": round(y / k, 3), "x1": round((x + w) / k, 3), "y1": round((y + h) / k, 3),
             "axis": "y" if axis == "y" else "x", "tikra": False, "plotis": round(ilgis, 2),
             "patalpa": " / ".join(f"K{v}" for v in (ida, idb) if v)}
        if ida and idb and ida != idb and ilgis <= 2.2:
            nd += 1
            # varčia – spėjimas (kaip redaktoriaus „＋ Durys“): vyriai angos pradžioje, veriasi į b pusę
            if o["axis"] == "x":
                hx, hy = o["x0"] + 0.05, o["y1"] + 0.026
                leaf = {"hinge": [round(hx, 3), round(hy, 3)], "to": [round(hx, 3), round(hy + ilgis - 0.06, 3)]}
            else:
                hx, hy = o["x1"] + 0.026, o["y0"] + 0.05
                leaf = {"hinge": [round(hx, 3), round(hy, 3)], "to": [round(hx + ilgis - 0.06, 3), round(hy, 3)]}
            o.update(kind="door", id=f"D{nd}", aprasas="Durys?", tipas="varstomos?", leaf=leaf)
        else:
            nl += 1; o.update(kind="window", id=f"L{nl}", aprasas="Langas?", sill=0.9)
        openings.append(o)

    if dbg:
        v = im.copy()
        v[kieta > 0] = (0.45 * v[kieta > 0] + 0.55 * np.array([40, 40, 220])).astype(np.uint8)
        v[tarpai > 0] = (0.4 * v[tarpai > 0] + 0.6 * np.array([0, 160, 255])).astype(np.uint8)
        for rm in rooms:
            pts = (np.array(rm["poly"]) * k).astype(np.int32)
            cv2.polylines(v, [pts], True, (200, 120, 0), 1)
            cv2.putText(v, rm["id"], (int(rm["label"][0] * k) - 8, int(rm["label"][1] * k) + 16), cv2.FONT_HERSHEY_SIMPLEX, 0.45, (200, 60, 0), 1)
        for w_ in walls:
            cv2.rectangle(v, (int(w_["x0"] * k), int(w_["y0"] * k)), (int(w_["x1"] * k) - 1, int(w_["y1"] * k) - 1), (0, 0, 120), 1)
        cv2.imwrite(str(dbg), v)
        cv2.imwrite(str(dbg).replace('.png', '_storos.png'), (1 - stora) * 255)
    return {"walls": walls, "rooms": rooms, "openings": openings}


def _normalizuoti(g, px_per_m):
    """Apšvietimo išlyginimas: popierius → 255."""
    kf = max(15, int(round(1.2 * px_per_m)) | 1)
    fonas = cv2.GaussianBlur(cv2.morphologyEx(g, cv2.MORPH_CLOSE, np.ones((kf, kf), np.uint8)), (0, 0), kf / 2)
    return np.clip(g.astype(np.float32) / np.maximum(fonas.astype(np.float32), 1) * 255, 0, 255).astype(np.uint8)


def _tiese(reiksmes, vietos, svoriai):
    """Svertinė tiesė reikšmė = p + q·vieta su atsparumu išskirtims; q = 0, jei duomenų per mažai."""
    v, x, w = np.array(reiksmes), np.array(vietos), np.array(svoriai)
    p, q = float(np.average(v, weights=w)), 0.0
    if len(v) >= 6 and (x.max() - x.min()) > 0:
        for _ in range(3):
            A = np.stack([np.ones_like(x), x], 1) * w[:, None]
            p, q = [float(t) for t in np.linalg.lstsq(A, v * w, rcond=None)[0]]
            lik = np.abs(v - (p + q * x))
            ok = lik <= max(0.01, 2 * np.median(lik))
            if ok.sum() < 6:
                break
            v, x, w = v[ok], x[ok], w[ok]
    return p, q


def istiesinti(kelias, isvestis, px_per_m=40.0):
    """Nuotraukos ištiesinimas: pagal ilgas beveik vertikalias ir beveik horizontalias linijas įvertinamas lapo posūkis
    ir perspektyva (linijų polinkis kinta per lapą), tada vaizdas perlenkiamas taip, kad sienos būtų lygiagrečios kraštams.
    Grąžina suvestinę; jei linijų per mažai ar brėžinys jau tiesus – {"keista": False}."""
    im = cv2.imread(str(kelias))
    if im is None:
        raise ValueError("brėžinio nepavyko perskaityti")
    g = _normalizuoti(cv2.cvtColor(im, cv2.COLOR_BGR2GRAY), px_per_m)
    H, W = g.shape
    tamsu = (g < 170).astype(np.uint8) * 255
    L = max(30, int(0.12 * min(H, W)))
    seg = cv2.HoughLinesP(tamsu, 1, np.pi / 720, threshold=L // 2, minLineLength=L, maxLineGap=4)
    if seg is None:
        return {"keista": False, "priezastis": "nerasta ilgų linijų"}
    vert, hor = [], []                    # (polinkis, vieta, ilgis)
    for x1, y1, x2, y2 in seg.reshape(-1, 4).astype(float):
        dx, dy = x2 - x1, y2 - y1
        ilg = float(np.hypot(dx, dy))
        if abs(dx) < abs(dy) * 0.22:      # iki ~12° nuo vertikalės: x = a·y + b
            a = dx / dy
            vert.append((a, (x1 + x2) / 2 - a * ((y1 + y2) / 2 - H / 2), ilg))
        elif abs(dy) < abs(dx) * 0.22:    # y = c·x + d
            c = dy / dx
            hor.append((c, (y1 + y2) / 2 - c * ((x1 + x2) / 2 - W / 2), ilg))
    if len(vert) < 3 or len(hor) < 3:
        return {"keista": False, "priezastis": "per mažai vertikalių arba horizontalių linijų"}
    pv, qv = _tiese([t[0] for t in vert], [t[1] for t in vert], [t[2] for t in vert])
    ph, qh = _tiese([t[0] for t in hor], [t[1] for t in hor], [t[2] for t in hor])
    xl, xr, yt, yb = 0.15 * W, 0.85 * W, 0.15 * H, 0.85 * H
    al, ar, ct, cb = pv + qv * xl, pv + qv * xr, ph + qh * yt, ph + qh * yb
    did = max(abs(al), abs(ar), abs(ct), abs(cb))
    if did < 0.004:                       # < ~0,25° – jau tiesus
        return {"keista": False, "priezastis": "brėžinys jau tiesus"}

    def sankirta(a, bx, c, by):           # x = a·(y − H/2) + bx ;  y = c·(x − W/2) + by
        y = (c * (bx - a * H / 2 - W / 2) + by) / (1 - a * c)
        return [a * (y - H / 2) + bx, y]

    src = np.float32([sankirta(al, xl, ct, yt), sankirta(ar, xr, ct, yt), sankirta(ar, xr, cb, yb), sankirta(al, xl, cb, yb)])
    wv = (np.linalg.norm(src[1] - src[0]) + np.linalg.norm(src[2] - src[3])) / 2
    hv = (np.linalg.norm(src[3] - src[0]) + np.linalg.norm(src[2] - src[1])) / 2
    cx, cy = src[:, 0].mean(), src[:, 1].mean()
    dst = np.float32([[cx - wv / 2, cy - hv / 2], [cx + wv / 2, cy - hv / 2], [cx + wv / 2, cy + hv / 2], [cx - wv / 2, cy + hv / 2]])
    Mx = cv2.getPerspectiveTransform(src, dst)
    krastas = [int(v) for v in np.percentile(im.reshape(-1, 3), 90, axis=0)]
    out = cv2.warpPerspective(im, Mx, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=krastas)
    Path(isvestis).parent.mkdir(parents=True, exist_ok=True)
    cv2.imwrite(str(isvestis), out)
    laipsn = lambda t: round(float(np.degrees(np.arctan(t))), 2)
    return {"keista": True, "vertikales": [laipsn(al), laipsn(ar)], "horizontales": [laipsn(ct), laipsn(cb)],
            "liniju": [len(vert), len(hor)], "dydis": [W, H]}


def istiesinti_projekta(d: Path):
    """Ištiesina projekto brėžinį. Originalas 01-planas/ nekeičiamas – ištiesinta kopija dedama į duomenys/ ir tampa
    darbiniu brėžiniu (walls.json → image). Mastelį po to reikia nustatyti iš naujo. Grąžina (plan, walls, suvestinė)."""
    walls = json.loads((d / "duomenys" / "walls.json").read_text(encoding="utf-8"))
    plan = json.loads((d / "duomenys" / "plan.json").read_text(encoding="utf-8"))
    if walls.get("walls") or plan.get("rooms") or plan.get("openings") or plan.get("furniture"):
        raise ValueError("ištiesinti galima tik tuščią planą (kol nėra sienų, patalpų ir baldų)")
    saltinis = walls.get("image_originalas") or walls["image"]
    n = 1
    while (d / "duomenys" / f"brezinys-istiesintas-{n}.png").exists():
        n += 1
    rel = f"duomenys/brezinys-istiesintas-{n}.png"
    r = istiesinti(d / saltinis, d / rel, walls.get("px_per_m") or 40.0)
    if not r["keista"]:
        raise ValueError(r["priezastis"])
    walls["image_originalas"] = saltinis
    walls["image"] = rel
    walls["image_size"] = r["dydis"]
    walls["mastelis_tikras"] = False
    return plan, walls, {"brezinys": rel, "vertikales": r["vertikales"], "horizontales": r["horizontales"]}


def pritaikyti(d: Path):
    """Atseka projekto brėžinį ir grąžina (plan, walls) su pakeistomis sienomis, patalpomis ir angomis.
    Baldai, virtuvė ir kiti duomenys paliekami. Nieko nerašo – įrašo kvietėjas (serveris, kaip naują versiją)."""
    walls = json.loads((d / "duomenys" / "walls.json").read_text(encoding="utf-8"))
    plan = json.loads((d / "duomenys" / "plan.json").read_text(encoding="utf-8"))
    if walls.get("mastelis_tikras") is False:
        raise ValueError("pirma nustatykite mastelį (2 žingsnis)")
    (d / "darbiniai").mkdir(exist_ok=True)
    r = atsekti(d / walls["image"], walls["px_per_m"], d / "darbiniai" / "atsekimas_dbg.png")
    for rm in r["rooms"]:
        if rm.pop("prie_krasto"):
            rm["pastaba"] = "prie brėžinio krašto – gali būti ne šio buto patalpa"
    walls["walls"] = r["walls"]
    walls["atsekta_automatiskai"] = True
    plan["rooms"], plan["openings"] = r["rooms"], r["openings"]
    plan["zones"], plan["windows"] = [], []
    kl = [q for q in plan.get("klausimai", []) if not str(q).startswith("Automatinis atsekimas")]
    kl.append(f"Automatinis atsekimas: {len(r['rooms'])} patalpos, {len(r['walls'])} sienų dalys, {len(r['openings'])} angos – "
              "patikrinti, kurios patalpos priklauso butui, patalpų paskirtį, durų varstymą, langus ir fasadą.")
    plan["klausimai"] = kl
    return plan, walls, {"patalpos": len(r["rooms"]), "sienos": len(r["walls"]), "angos": len(r["openings"])}


if __name__ == "__main__":
    d = Path(sys.argv[1])
    w = json.loads((d / "duomenys" / "walls.json").read_text(encoding="utf-8"))
    (d / "darbiniai").mkdir(exist_ok=True)
    r = atsekti(d / w["image"], w["px_per_m"], d / "darbiniai" / "atsekimas_dbg.png")
    if "--json" in sys.argv:
        print(json.dumps(r, ensure_ascii=False))
    else:
        print(f"sienų: {len(r['walls'])}, patalpų: {len(r['rooms'])}, angų: {len(r['openings'])}")
        for rm in r["rooms"]:
            print(f"  {rm['id']}: {rm['plotas']} m²{' (prie lapo krašto)' if rm['prie_krasto'] else ''}")
        for o in r["openings"]:
            print(f"  {o['id']} {o['kind']} {o['plotis']} m  {o['patalpa']}")
