// Baldai → paprastos dalys (dėžės, cilindrai, rutuliai). Tas pačias dalis piešia ir 2D (kontūrai), ir 3D (tūriai).
// Dalis: {t:'box',x0,y0,x1,y1,z0,z1} | {t:'cyl',x,y,r,z0,z1} | {t:'ball',x,y,z,r}
// Žymos: minor – 2D nepiešiama (kojos); glass – stiklas; flat – kilimas; c – spalvos raktas (mediena, audinys…),
// rr – kampų apvalinimas metrais, soft – minkšta dalis (be briaunų linijų spalvotame 3D).

const FRONT = { '+x': [1, 0], '-x': [-1, 0], '+y': [0, 1], '-y': [0, -1] };

const box = (x0, y0, x1, y1, z0, z1, extra) =>
  ({ t: 'box', x0: Math.min(x0, x1), y0: Math.min(y0, y1), x1: Math.max(x0, x1), y1: Math.max(y0, y1), z0, z1, ...extra });

// Dėžė vietinėse koordinatėse: u – į šoną, v – pirmyn (kur žiūri baldas), centras – at.
function lbox(at, face, u0, v0, u1, v1, z0, z1, extra) {
  const f = FRONT[face] || FRONT['+y'];
  const r = [-f[1], f[0]];
  const p = (u, v) => [at[0] + u * r[0] + v * f[0], at[1] + u * r[1] + v * f[1]];
  const a = p(u0, v0), b = p(u1, v1);
  return box(a[0], a[1], b[0], b[1], z0, z1, extra);
}

function legs(x0, y0, x1, y1, h, t = 0.05, inset = 0.05) {
  const out = [];
  for (const [x, y] of [[x0 + inset, y0 + inset], [x1 - inset - t, y0 + inset], [x0 + inset, y1 - inset - t], [x1 - inset - t, y1 - inset - t]])
    out.push(box(x, y, x + t, y + t, 0, h, { minor: true }));
  return out;
}

// Korpusas, padalytas į ~0,5 m pločio sekcijas (durelės / stalčiai) – tarp jų lieka siūlė.
function modules(x0, y0, x1, y1, z0, z1, extra, step = 0.5) {
  const alongX = x1 - x0 >= y1 - y0, L = alongX ? x1 - x0 : y1 - y0, n = Math.max(1, Math.round(L / step)), g = 0.004, out = [];
  for (let i = 0; i < n; i++) {
    const a = (L * i) / n + (i ? g : 0), b = (L * (i + 1)) / n - (i < n - 1 ? g : 0);
    out.push(alongX ? box(x0 + a, y0, x0 + b, y1, z0, z1, extra) : box(x0, y0 + a, x1, y0 + b, z0, z1, extra));
  }
  return out;
}
const WOOD = { c: 'wood' }, CER = { c: 'ceramic' };

// Sienos (stačiakampiai) – kad baldas žinotų, kuria puse jis stovi prie sienos: klozeto bakelis, praustuvo maišytuvas,
// televizoriaus ekranas ir pirties viršutinis suolas dedami prie artimiausios sienos. Nustato app.js po buildModel.
let WALLS = [];
export function setWallContext(rects) { WALLS = rects || []; }
// Pusė ('-x', '+x', '-y', '+y'), kurioje siena arčiausiai (iki 0,35 m); tik – leidžiamos pusės. Nėra – null.
function wallSide(x0, y0, x1, y1, only = ['-x', '+x', '-y', '+y']) {
  let best = null, bg = 0.35;
  for (const w of WALLS) {
    const oy = Math.min(y1, w.y1) - Math.max(y0, w.y0) > 0.03, ox = Math.min(x1, w.x1) - Math.max(x0, w.x0) > 0.03;
    for (const [side, ok, gap] of [['-x', oy, x0 - w.x1], ['+x', oy, w.x0 - x1], ['-y', ox, y0 - w.y1], ['+y', ox, w.y0 - y1]])
      if (ok && only.includes(side) && gap > -0.12 && gap < bg) { bg = gap; best = side; }
  }
  return best;
}
const OPP = { '-x': '+x', '+x': '-x', '-y': '+y', '+y': '-y' };

export function furnitureParts(f) {
  const { x0, y0, x1, y1 } = f;
  const hasRect = x0 !== undefined;
  switch (f.type) {
    case 'dining_table':
      return [box(x0, y0, x1, y1, 0.72, 0.76, { c: 'wood', rr: 0.03 }), ...legs(x0, y0, x1, y1, 0.72, 0.06, 0.06).map(p => ({ ...p, c: 'woodD' }))];
    case 'chair': {
      const a = f.at, fc = f.face || '+y';
      return [
        lbox(a, fc, -0.22, -0.21, 0.22, 0.22, 0.42, 0.48, { c: 'fabric', rr: 0.07, soft: true }),
        lbox(a, fc, -0.22, -0.23, 0.22, -0.17, 0.44, 0.88, { c: 'fabric', rr: 0.03, soft: true }),
        lbox(a, fc, -0.2, -0.2, -0.16, -0.16, 0, 0.42, { minor: true, c: 'woodD' }),
        lbox(a, fc, 0.16, -0.2, 0.2, -0.16, 0, 0.42, { minor: true, c: 'woodD' }),
        lbox(a, fc, -0.2, 0.16, -0.16, 0.2, 0, 0.42, { minor: true, c: 'woodD' }),
        lbox(a, fc, 0.16, 0.16, 0.2, 0.2, 0, 0.42, { minor: true, c: 'woodD' }),
      ];
    }
    case 'sofa': {       // pagrindas, atlošas, porankiai, sėdynės ir atlošo pagalvės, dekoratyvinė pagalvėlė
      const fc = f.face || '+y', alongX = fc === '+y' || fc === '-y';
      const at = [(x0 + x1) / 2, (y0 + y1) / 2], hw = (alongX ? x1 - x0 : y1 - y0) / 2, hd = (alongX ? y1 - y0 : x1 - x0) / 2;
      const bk = Math.min(0.2, hd * 0.5), arm = Math.min(0.14, hw * 0.3), out = [];
      const F = { c: 'fabric', rr: 0.06, soft: true };
      out.push(lbox(at, fc, -hw, -hd, hw, hd, 0.05, 0.3, { c: 'fabricD', rr: 0.05 }));
      out.push(lbox(at, fc, -hw, -hd, hw, -hd + bk, 0.3, 0.78, F));
      out.push(lbox(at, fc, -hw, -hd + bk, -hw + arm, hd, 0.3, 0.6, F), lbox(at, fc, hw - arm, -hd + bk, hw, hd, 0.3, 0.6, F));
      const n = Math.max(1, Math.round((2 * hw - 2 * arm) / 0.72)), w = (2 * hw - 2 * arm) / n, g = 0.012;
      for (let i = 0; i < n; i++) {
        const u0 = -hw + arm + i * w + g, u1 = -hw + arm + (i + 1) * w - g;
        out.push(lbox(at, fc, u0, -hd + bk, u1, hd - 0.02, 0.3, 0.47, F));
        out.push(lbox(at, fc, u0 + 0.02, -hd + bk - 0.02, u1 - 0.02, -hd + bk + 0.15, 0.47, 0.76, { c: 'pillow', rr: 0.06, soft: true, minor: true }));
      }
      if (hw > 0.6) out.push(lbox(at, fc, hw - arm - 0.4, -hd + bk + 0.14, hw - arm - 0.04, -hd + bk + 0.26, 0.47, 0.74, { c: 'blanket', rr: 0.05, soft: true }));
      return out;
    }
    case 'rug':
      return [box(x0, y0, x1, y1, 0, 0.012, { flat: true })];
    case 'coffee_table': {
      const r = f.r ?? 0.35, h = f.h ?? 0.4;
      return [{ t: 'cyl', x: f.at[0], y: f.at[1], r, z0: h - 0.04, z1: h, c: 'wood' }, { t: 'cyl', x: f.at[0], y: f.at[1], r: r * 0.3, z0: 0, z1: h - 0.04, minor: true, c: 'woodD' }];
    }
    case 'console': {     // pagal pavadinimą: stalas / suolas, lentyna, kabykla, pirties suolai, buitinė technika; kita – korpusas su siūlėmis
      const h = f.h ?? 0.75, nm = (f.pavadinimas || '').toLowerCase(), w = x1 - x0, d = y1 - y0, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
      const W = { c: /tams|juod/.test(nm) ? 'woodDk' : /pušin|pusin/.test(nm) ? 'pine' : 'wood' };
      if (/kabykl/.test(nm)) {   // pastatoma kabykla: pagrindas, stovas, kabliukų žiedas
        const r = Math.min(w, d) / 2;
        return [{ t: 'cyl', x: cx, y: cy, r, z0: 0, z1: 0.03, c: 'dark' }, { t: 'cyl', x: cx, y: cy, r: 0.025, z0: 0.03, z1: h, c: 'dark', minor: true },
          { t: 'cyl', x: cx, y: cy, r: r * 0.9, z0: h - 0.12, z1: h - 0.09, c: 'dark', minor: true }];
      }
      if (/pirties suol/.test(nm)) {   // du aukštai: viršutinis suolas prie sienos, apatinis – priekyje
        const alongX = w >= d, back = wallSide(x0, y0, x1, y1, alongX ? ['-y', '+y'] : ['-x', '+x']) || (alongX ? '-y' : '-x'), k = 0.52;
        const hi = alongX ? (back === '-y' ? box(x0, y0, x1, y0 + d * k, 0.82, 0.9, W) : box(x0, y1 - d * k, x1, y1, 0.82, 0.9, W))
          : (back === '-x' ? box(x0, y0, x0 + w * k, y1, 0.82, 0.9, W) : box(x1 - w * k, y0, x1, y1, 0.82, 0.9, W));
        const lo = alongX ? (back === '-y' ? box(x0, y0 + d * k, x1, y1, 0.4, 0.46, W) : box(x0, y0, x1, y1 - d * k, 0.4, 0.46, W))
          : (back === '-x' ? box(x0 + w * k, y0, x1, y1, 0.4, 0.46, W) : box(x0, y0, x1 - w * k, y1, 0.4, 0.46, W));
        return [hi, lo, { ...hi, z0: 0, z1: 0.82, c: 'woodD', minor: true }, { ...lo, z0: 0, z1: 0.4, c: 'woodD', minor: true }];
      }
      if (/lentyn/.test(nm) && !/stal/.test(nm)) {   // atvira lentyna: šonai ir lentynos kas ~0,38 m
        const out = [box(x0, y0, x1, y1, h - 0.03, h, W)], n = Math.max(2, Math.round(h / 0.38)), alongX = w >= d, t = 0.03;
        for (let i = 0; i < n; i++) out.push(box(x0, y0, x1, y1, 0.06 + ((h - 0.09) * i) / n, 0.09 + ((h - 0.09) * i) / n, { ...W, minor: true }));
        const m = Math.max(1, Math.round((alongX ? w : d) / 0.9));
        for (let i = 0; i <= m; i++) {
          const p = (alongX ? x0 : y0) + ((alongX ? w : d) - t) * (i / m);
          out.push(alongX ? box(p, y0, p + t, y1, 0, h, { c: 'woodD', minor: true }) : box(x0, p, x1, p + t, 0, h, { c: 'woodD', minor: true }));
        }
        return out;
      }
      if (/stal|suol/.test(nm) && !/spintel/.test(nm)) {
        if (/apval/.test(nm)) {   // apvalus staliukas (stiklinis – stiklo stalviršis)
          const r = Math.min(w, d) / 2, gl = /stikl/.test(nm);
          return [{ t: 'cyl', x: cx, y: cy, r, z0: h - 0.03, z1: h, c: gl ? 'water' : W.c }, { t: 'cyl', x: cx, y: cy, r: r * 0.55, z0: 0.12, z1: 0.14, c: 'woodD', minor: true },
            ...legs(cx - r * 0.6, cy - r * 0.6, cx + r * 0.6, cy + r * 0.6, h - 0.03, 0.04, 0).map(p => ({ ...p, c: 'woodD' }))];
        }
        const out = [box(x0, y0, x1, y1, h - 0.04, h, { ...W, rr: 0.02 }), ...legs(x0, y0, x1, y1, h - 0.04, 0.05, 0.04).map(p => ({ ...p, c: 'woodD' }))];
        if (/lentyn/.test(nm)) out.push(box(x0 + 0.03, y0 + 0.03, x1 - 0.03, y1 - 0.03, 0.2, 0.23, { c: 'woodD', minor: true }));   // darbastalio apatinė lentyna
        return out;
      }
      if (/boiler|katil|hidrofor/.test(nm)) return [{ t: 'cyl', x: cx, y: cy, r: Math.min(w, d) / 2, z0: 0.05, z1: h, c: 'metal' }];
      if (/indaplov/.test(nm)) return [box(x0, y0, x1, y1, 0, h, { c: 'white' }), box(x0 + 0.03, y0 + 0.03, x1 - 0.03, y1 - 0.03, h, h + 0.004, { c: 'metal', inner: true, soft: true })];
      if (h < 0.88) return [box(x0 + 0.03, y0 + 0.03, x1 - 0.03, y1 - 0.03, 0, 0.08, { minor: true, c: 'woodD' }), ...modules(x0, y0, x1, y1, 0.08, h, W)];
      return modules(x0, y0, x1, y1, 0, h, W);
    }
    case 'tv_console': {  // spintelė ir ekranas; ekranas – prie sienos (arba priešingoje pusėje nei „face“)
      const fc = f.face || OPP[wallSide(x0, y0, x1, y1)] || '+y', alongX = fc === '+y' || fc === '-y';
      const at = [(x0 + x1) / 2, (y0 + y1) / 2], hw = (alongX ? x1 - x0 : y1 - y0) / 2, hd = (alongX ? y1 - y0 : x1 - x0) / 2, sw = Math.min(hw - 0.05, 0.6);
      return [...modules(x0, y0, x1, y1, 0.06, 0.45, WOOD), lbox(at, fc, -sw, -hd * 0.5, sw, -hd * 0.5 + 0.03, 0.5, 0.5 + sw * 1.15, { c: 'dark', minor: true }),
        lbox(at, fc, -0.12, -hd * 0.5 - 0.06, 0.12, -hd * 0.5 + 0.09, 0.45, 0.5, { c: 'dark', minor: true })];
    }
    case 'vanity':
      return [box(x0, y0, x1, y1, 0, 0.85, { c: 'white' })];
    case 'bath':
    case 'bathtub': {     // ovali vonia: išorė ir šviesus vidus
      const t = 0.07, r = Math.min(x1 - x0, y1 - y0) * 0.32;
      return [box(x0, y0, x1, y1, 0, 0.56, { ...CER, rr: r }), box(x0 + t, y0 + t, x1 - t, y1 - t, 0.56, 0.563, { c: 'water', rr: Math.max(r - t, 0.02), inner: true, soft: true })];
    }
    case 'sink': {        // plautuvė su spintele; praustuvas / kriauklė – pakabinamas dubuo; bidė – žemas dubuo
      const w = x1 - x0, d = y1 - y0, nm = (f.pavadinimas || '').toLowerCase(), t = Math.min(0.05, Math.min(w, d) * 0.14), rr = Math.min(w, d) * 0.28;
      const back = wallSide(x0, y0, x1, y1) || (w >= d ? '-y' : '-x');
      const tapAt = back === '-x' ? [x0 + t * 1.3, (y0 + y1) / 2] : back === '+x' ? [x1 - t * 1.3, (y0 + y1) / 2] : back === '-y' ? [(x0 + x1) / 2, y0 + t * 1.3] : [(x0 + x1) / 2, y1 - t * 1.3];
      const tap = z => ({ t: 'cyl', x: tapAt[0], y: tapAt[1], r: 0.018, z0: z, z1: z + 0.12, c: 'metal' });
      if (/bid/.test(nm)) return [box(x0, y0, x1, y1, 0, 0.4, { ...CER, rr: Math.min(w, d) * 0.42 }), box(x0 + t, y0 + t, x1 - t, y1 - t, 0.4, 0.403, { c: 'water', rr: Math.min(w, d) * 0.36, inner: true, soft: true }), tap(0.4)];
      if (/spintel|plautuv/.test(nm))
        return [box(x0, y0, x1, y1, 0, 0.82, { c: 'white' }), box(x0, y0, x1, y1, 0.82, 0.86, { c: 'wood', minor: true }),
          box(x0 + 2 * t, y0 + 2 * t, x1 - 2 * t, y1 - 2 * t, 0.86, 0.863, { c: 'metal', rr: 0.04, inner: true, soft: true }), tap(0.86)];
      return [box(x0, y0, x1, y1, 0.68, 0.86, { ...CER, rr }), box(x0 + t, y0 + t, x1 - t, y1 - t, 0.86, 0.863, { c: 'water', rr: Math.max(rr - t, 0.02), inner: true, soft: true }),
        { t: 'cyl', x: (x0 + x1) / 2, y: (y0 + y1) / 2, r: Math.min(w, d) * 0.18, z0: 0, z1: 0.68, c: 'ceramic', minor: true }, tap(0.86)];
    }
    case 'toilet_box': {  // klozetas iš stačiakampio: bakelis prie sienos (ar priešingoje pusėje nei „face“), apvalus dubuo
      const alongX = x1 - x0 > y1 - y0, L = alongX ? x1 - x0 : y1 - y0, W = alongX ? y1 - y0 : x1 - x0, tk = Math.min(0.18, L * 0.3);
      const back = f.face ? OPP[f.face] : wallSide(x0, y0, x1, y1, alongX ? ['-x', '+x'] : ['-y', '+y']);
      const end = back === '+x' || back === '+y';
      const P = (a, b, z0, z1, ex) => (alongX ? box(x0 + a, y0, x0 + b, y1, z0, z1, ex) : box(x0, y0 + a, x1, y0 + b, z0, z1, ex));
      const bowl = { ...CER, rr: W * 0.45 }, lid = { c: 'white', rr: W * 0.38, inner: true, soft: true };
      return end ? [P(L - tk, L, 0, 0.78, CER), P(0, L - tk, 0, 0.4, bowl), P(0.03, L - tk - 0.03, 0.4, 0.42, lid)]
        : [P(0, tk, 0, 0.78, CER), P(tk, L, 0, 0.4, bowl), P(tk + 0.03, L - 0.03, 0.4, 0.42, lid)];
    }
    case 'hob': {         // kaitlentė: tamsi plokštė ir keturi degikliai
      const z = f.z ?? 0.9, w = x1 - x0, d = y1 - y0, r = Math.min(w, d) * 0.15, out = [box(x0, y0, x1, y1, 0, z, { c: 'white' }), box(x0 + 0.02, y0 + 0.02, x1 - 0.02, y1 - 0.02, z, z + 0.012, { c: 'dark', rr: 0.02 })];
      for (const [i, j] of [[0.28, 0.28], [0.72, 0.28], [0.28, 0.72], [0.72, 0.72]]) out.push({ t: 'cyl', x: x0 + w * i, y: y0 + d * j, r, z0: z + 0.012, z1: z + 0.02, c: 'stone' });
      return out;
    }
    case 'boiler':
      return [{ t: 'cyl', x: (x0 + x1) / 2, y: (y0 + y1) / 2, r: Math.min(x1 - x0, y1 - y0) / 2, z0: 0, z1: f.h ?? 1.2, c: 'metal' }];
    case 'stove':
      return [box(x0, y0, x1, y1, 0, 0.75, { c: 'dark' }), box(x0 + 0.04, y0 + 0.04, x1 - 0.04, y1 - 0.04, 0.75, 0.86, { c: 'stone', rr: 0.05, soft: true })];
    case 'shower': {
      const out = [box(x0, y0, x1, y1, 0, 0.06, { cross: true })], g = 0.02;
      const side = f.glass;
      if (side === 'y0') out.push(box(x0, y0, x1, y0 + g, 0.06, 2.0, { glass: true }));
      if (side === 'y1') out.push(box(x0, y1 - g, x1, y1, 0.06, 2.0, { glass: true }));
      if (side === 'x0') out.push(box(x0, y0, x0 + g, y1, 0.06, 2.0, { glass: true }));
      if (side === 'x1') out.push(box(x1 - g, y0, x1, y1, 0.06, 2.0, { glass: true }));
      return out;
    }
    case 'toilet': {
      const a = f.at, fc = f.face || '+y';
      return [lbox(a, fc, -0.18, -0.05, 0.18, 0.31, 0, 0.4, { ...CER, rr: 0.16 }), lbox(a, fc, -0.19, -0.31, 0.19, -0.05, 0, 0.78, CER)];
    }
    case 'bed': {
      // head – kur galvūgalis: '+y', '-y', '+x', '-x'. Vietinės koordinatės: u – skersai, v – išilgai (v = L prie galvūgalio).
      const head = f.head || '+y', alongY = head === '+y' || head === '-y';
      const W = alongY ? x1 - x0 : y1 - y0, L = alongY ? y1 - y0 : x1 - x0;
      const ob = (u0, v0, u1, v1, z0, z1, extra) => {
        const mv = v => (head === '+y' ? y0 + v : head === '-y' ? y1 - v : head === '+x' ? x0 + v : x1 - v);
        return alongY ? box(x0 + u0, mv(v0), x0 + u1, mv(v1), z0, z1, extra) : box(mv(v0), y0 + u0, mv(v1), y0 + u1, z0, z1, extra);
      };
      // rėmas, galvūgalis, čiužinys, antklodė, užtiesalas kojūgalyje, pagalvės
      const m = 0.035, hb = 0.07, out = [
        ob(0, 0, W, L, 0.06, 0.3, WOOD), ob(0, L - hb, W, L, 0, 0.95, WOOD),
        ob(m, m, W - m, L - hb - 0.01, 0.3, 0.5, { c: 'white', rr: 0.07, soft: true }),
        ob(m - 0.01, m - 0.01, W - m + 0.01, L * 0.7, 0.5, 0.56, { c: 'linen', rr: 0.06, soft: true }),
        ob(m - 0.015, L * 0.1, W - m + 0.015, L * 0.36, 0.56, 0.59, { c: f.spalva || (f.id && +String(f.id).replace(/\D/g, '') % 3 === 1 ? 'rose' : 'blanket'), rr: 0.03, soft: true }),
      ];
      const n = W > 1.3 ? 2 : 1, pw = Math.min(0.62, (W - 0.16) / n - 0.06), pd = 0.38;
      for (let i = 0; i < n; i++) {
        const cu = (W * (i + 0.5)) / n;
        out.push(ob(cu - pw / 2, L - hb - 0.06 - pd, cu + pw / 2, L - hb - 0.06, 0.5, 0.63, { c: 'pillow', rr: 0.09, soft: true }));
      }
      return out;
    }
    case 'wardrobe':
      return modules(x0, y0, x1, y1, 0, f.h ?? 2.2, { tall: true, c: 'cab' });
    case 'nightstand':
      return [box(f.at[0] - 0.22, f.at[1] - 0.2, f.at[0] + 0.22, f.at[1] + 0.2, 0, 0.5, WOOD)];
    case 'washer':
      return [box(f.at[0] - 0.3, f.at[1] - 0.3, f.at[0] + 0.3, f.at[1] + 0.3, 0, 0.85)];
    case 'plant': {
      const s = f.size ?? 1, [x, y] = f.at;
      return [{ t: 'cyl', x, y, r: 0.16 * s, z0: 0, z1: 0.32 * s, c: 'white' }, { t: 'ball', x, y, z: 0.62 * s, r: 0.3 * s, minor: true, c: 'green' }];
    }
    case 'pendant':
      return [];
    case 'pit': {            // apžiūros duobė: dugnas ir sienelės žemiau grindų; grindyse 3D lange išpjaunama anga
      const d = f.depth ?? 1.2, t = 0.03;
      return [box(x0, y0, x1, y1, -d - 0.02, -d, { flat: true, pit: true }),
        box(x0 - t, y0, x0, y1, -d, 0, { inner: true, minor: true }), box(x1, y0, x1 + t, y1, -d, 0, { inner: true, minor: true }),
        box(x0, y0 - t, x1, y0, -d, 0, { inner: true, minor: true }), box(x0, y1, x1, y1 + t, -d, 0, { inner: true, minor: true })];
    }
    case 'glb': {            // modelis iš vendor/ (pvz. Kenney): 2D – kontūras su nugarėlės žyma, 3D – pats modelis
      const h = f.h ?? 0.8, fc = f.face || '+y';
      if (h < 0.05) return [box(x0, y0, x1, y1, 0, h, { flat: true })];
      const t = 0.12;
      const back = fc === '+y' ? box(x0, y0, x1, y0 + (y1 - y0) * t, 0, h) : fc === '-y' ? box(x0, y1 - (y1 - y0) * t, x1, y1, 0, h)
        : fc === '+x' ? box(x0, y0, x0 + (x1 - x0) * t, y1, 0, h) : box(x1 - (x1 - x0) * t, y0, x1, y1, 0, h);
      return [box(x0, y0, x1, y1, 0, h), { ...back, mark: true }];
    }
    default:
      if (hasRect) return [box(x0, y0, x1, y1, 0, f.h ?? 0.8)];
      if (f.at) return [box(f.at[0] - 0.25, f.at[1] - 0.25, f.at[0] + 0.25, f.at[1] + 0.25, 0, f.h ?? 0.8)];
      return [];
  }
}

// Virtuvė: spintelių eilė prie sienos; šaldytuvas – aukšta dėžė eilės viduje.
export function kitchenParts(k) {
  if (!k || !k.run) return [];
  const [x0, x1, y0, y1] = k.run;
  const alongY = k.back === 'x0' || k.back === 'x1';
  const out = [];
  const seg = (a, b, z1, extra) => out.push(alongY ? box(x0, a, x1, b, 0, z1, extra) : box(a, y0, b, y1, 0, z1, extra));
  const s0 = alongY ? y0 : x0, s1 = alongY ? y1 : x1;
  if (k.fridge) {
    const [f0, f1] = k.fridge;
    if (f0 - s0 > 0.05) seg(s0, f0, 0.9);
    seg(f0, f1, 2.1, { tall: true, cross: true });
    if (s1 - f1 > 0.05) seg(f1, s1, 0.9);
  } else seg(s0, s1, 0.9);
  return out;
}

// key – baldo vieta plan.furniture masyve (tekstu); virtuvė – 'k'
export function makeItem(f, i) {
  return { key: String(i), src: f, id: f.id || null, name: f.pavadinimas || f.type, parts: furnitureParts(f), index: i };
}

export function allFurniture(M) {
  const items = M.furniture.map((f, i) => makeItem(f, i));
  if (M.kitchen) items.push({ key: 'k', src: M.kitchen, id: M.kitchen.id || null, name: M.kitchen.pavadinimas || 'Virtuvė', parts: kitchenParts(M.kitchen), kitchen: true });
  return items;
}

export function partsBBox(parts) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of parts) {
    if (p.t === 'box') { x0 = Math.min(x0, p.x0); y0 = Math.min(y0, p.y0); x1 = Math.max(x1, p.x1); y1 = Math.max(y1, p.y1); }
    else { x0 = Math.min(x0, p.x - p.r); y0 = Math.min(y0, p.y - p.r); x1 = Math.max(x1, p.x + p.r); y1 = Math.max(y1, p.y + p.r); }
  }
  return { x0, y0, x1, y1 };
}
