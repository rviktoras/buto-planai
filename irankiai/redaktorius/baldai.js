// Baldai → paprastos dalys (dėžės, cilindrai, rutuliai). Tas pačias dalis piešia ir 2D (kontūrai), ir 3D (tūriai).
// Dalis: {t:'box',x0,y0,x1,y1,z0,z1} | {t:'cyl',x,y,r,z0,z1} | {t:'ball',x,y,z,r}
// Žymos: minor – 2D nepiešiama (kojos); glass – stiklas; flat – kilimas.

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

export function furnitureParts(f) {
  const { x0, y0, x1, y1 } = f;
  const hasRect = x0 !== undefined;
  switch (f.type) {
    case 'dining_table':
      return [box(x0, y0, x1, y1, 0.72, 0.76), ...legs(x0, y0, x1, y1, 0.72, 0.06, 0.06)];
    case 'chair': {
      const a = f.at, fc = f.face || '+y';
      return [
        lbox(a, fc, -0.21, -0.21, 0.21, 0.21, 0.42, 0.46),
        lbox(a, fc, -0.21, -0.21, 0.21, -0.17, 0.46, 0.86, { minor: true }),
        lbox(a, fc, -0.21, -0.21, -0.17, -0.17, 0, 0.42, { minor: true }),
        lbox(a, fc, 0.17, -0.21, 0.21, -0.17, 0, 0.42, { minor: true }),
        lbox(a, fc, -0.21, 0.17, -0.17, 0.21, 0, 0.42, { minor: true }),
        lbox(a, fc, 0.17, 0.17, 0.21, 0.21, 0, 0.42, { minor: true }),
      ];
    }
    case 'sofa': {
      const fc = f.face || '+y', b = 0.22, arm = 0.15, out = [];
      if (fc === '+x' || fc === '-x') {
        const bx0 = fc === '+x' ? x0 : x1 - b, bx1 = fc === '+x' ? x0 + b : x1;
        const sx0 = fc === '+x' ? x0 + b : x0, sx1 = fc === '+x' ? x1 : x1 - b;
        out.push(box(bx0, y0, bx1, y1, 0, 0.82));
        out.push(box(sx0, y0, sx1, y0 + arm, 0, 0.62), box(sx0, y1 - arm, sx1, y1, 0, 0.62));
        out.push(box(sx0, y0 + arm, sx1, y1 - arm, 0, 0.42));
      } else {
        const by0 = fc === '+y' ? y0 : y1 - b, by1 = fc === '+y' ? y0 + b : y1;
        const sy0 = fc === '+y' ? y0 + b : y0, sy1 = fc === '+y' ? y1 : y1 - b;
        out.push(box(x0, by0, x1, by1, 0, 0.82));
        out.push(box(x0, sy0, x0 + arm, sy1, 0, 0.62), box(x1 - arm, sy0, x1, sy1, 0, 0.62));
        out.push(box(x0 + arm, sy0, x1 - arm, sy1, 0, 0.42));
      }
      return out;
    }
    case 'rug':
      return [box(x0, y0, x1, y1, 0, 0.012, { flat: true })];
    case 'coffee_table': {
      const r = f.r ?? 0.35, h = f.h ?? 0.4;
      return [{ t: 'cyl', x: f.at[0], y: f.at[1], r, z0: h - 0.04, z1: h }, { t: 'cyl', x: f.at[0], y: f.at[1], r: r * 0.3, z0: 0, z1: h - 0.04, minor: true }];
    }
    case 'console': {
      const h = f.h ?? 0.75;
      if (h >= 0.88) return [box(x0, y0, x1, y1, 0, h)];
      return [box(x0, y0, x1, y1, h - 0.04, h), ...legs(x0, y0, x1, y1, h - 0.04, 0.05, 0.04)];
    }
    case 'vanity':
      return [box(x0, y0, x1, y1, 0, 0.85)];
    case 'bathtub': {
      const t = 0.07;
      return [
        box(x0, y0, x1, y1, 0, 0.16),
        box(x0, y0, x1, y0 + t, 0.16, 0.56, { minor: true }), box(x0, y1 - t, x1, y1, 0.16, 0.56, { minor: true }),
        box(x0, y0 + t, x0 + t, y1 - t, 0.16, 0.56, { minor: true }), box(x1 - t, y0 + t, x1, y1 - t, 0.16, 0.56, { minor: true }),
        box(x0 + t, y0 + t, x1 - t, y1 - t, 0.16, 0.161, { inner: true }),
      ];
    }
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
      return [lbox(a, fc, -0.18, -0.05, 0.18, 0.31, 0, 0.4), lbox(a, fc, -0.19, -0.31, 0.19, -0.05, 0, 0.78)];
    }
    case 'bed': {
      // head – kur galvūgalis: '+y', '-y', '+x', '-x'. Vietinės koordinatės: u – skersai, v – išilgai (v = L prie galvūgalio).
      const head = f.head || '+y', alongY = head === '+y' || head === '-y';
      const W = alongY ? x1 - x0 : y1 - y0, L = alongY ? y1 - y0 : x1 - x0;
      const ob = (u0, v0, u1, v1, z0, z1, extra) => {
        const mv = v => (head === '+y' ? y0 + v : head === '-y' ? y1 - v : head === '+x' ? x0 + v : x1 - v);
        return alongY ? box(x0 + u0, mv(v0), x0 + u1, mv(v1), z0, z1, extra) : box(mv(v0), y0 + u0, mv(v1), y0 + u1, z0, z1, extra);
      };
      const m = 0.03, out = [ob(0, 0, W, L, 0, 0.28), ob(m, m, W - m, L - m, 0.28, 0.5, { minor: true }), ob(0, L - 0.06, W, L, 0, 1.0)];
      const n = W > 1.3 ? 2 : 1, pw = Math.min(0.6, (W - 0.2) / n - 0.06), pd = 0.36;
      for (let i = 0; i < n; i++) {
        const cu = (W * (i + 0.5)) / n;
        out.push(ob(cu - pw / 2, L - 0.14 - pd, cu + pw / 2, L - 0.14, 0.5, 0.6));
      }
      return out;
    }
    case 'wardrobe':
      return [box(x0, y0, x1, y1, 0, f.h ?? 2.2, { tall: true })];
    case 'nightstand':
      return [box(f.at[0] - 0.22, f.at[1] - 0.2, f.at[0] + 0.22, f.at[1] + 0.2, 0, 0.5)];
    case 'washer':
      return [box(f.at[0] - 0.3, f.at[1] - 0.3, f.at[0] + 0.3, f.at[1] + 0.3, 0, 0.85)];
    case 'plant': {
      const s = f.size ?? 1, [x, y] = f.at;
      return [{ t: 'cyl', x, y, r: 0.16 * s, z0: 0, z1: 0.32 * s }, { t: 'ball', x, y, z: 0.62 * s, r: 0.3 * s, minor: true }];
    }
    case 'pendant':
      return [];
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
