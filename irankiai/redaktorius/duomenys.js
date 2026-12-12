// plan.json + walls.json → vienas modelis, kurį skaito ir 2D, ir 3D.
// Vienetai – metrai; x į dešinę (rytai), y žemyn (pietūs); aukštis – z.

const EPS = 0.04;
const INT = { key: 'int', n: null };

function ext(nx, ny) {
  const l = Math.hypot(nx, ny) || 1;
  const n = [Math.round((nx / l) * 100) / 100, Math.round((ny / l) * 100) / 100];
  return { key: `ext:${n[0]},${n[1]}`, n };
}

function pointInPoly(p, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Ar stačiakampis yra išorinė siena: kuri jo kraštinė guli ant buto kontūro.
function classify(r, outline, centre) {
  if (!outline.length) return INT;
  const w = r.x1 - r.x0, h = r.y1 - r.y0;
  const sides = [
    { horiz: true, c: r.y0, a: r.x0, b: r.x1, n: [0, -1] },
    { horiz: true, c: r.y1, a: r.x0, b: r.x1, n: [0, 1] },
    { horiz: false, c: r.x0, a: r.y0, b: r.y1, n: [-1, 0] },
    { horiz: false, c: r.x1, a: r.y0, b: r.y1, n: [1, 0] },
  ];
  let best = null;
  for (let i = 0; i < outline.length; i++) {
    const p = outline[i], q = outline[(i + 1) % outline.length];
    const eh = Math.abs(p[1] - q[1]) < EPS, ev = Math.abs(p[0] - q[0]) < EPS;
    if (!eh && !ev) continue;
    for (const s of sides) {
      if (s.horiz !== eh) continue;
      const ec = eh ? p[1] : p[0];
      if (Math.abs(ec - s.c) > EPS) continue;
      const e0 = Math.min(eh ? p[0] : p[1], eh ? q[0] : q[1]);
      const e1 = Math.max(eh ? p[0] : p[1], eh ? q[0] : q[1]);
      const ov = Math.min(e1, s.b) - Math.max(e0, s.a);
      if (ov > 0 && (!best || ov > best.ov)) best = { ov, n: s.n };
    }
  }
  if (best && best.ov >= 0.6 * Math.max(w, h)) return ext(best.n[0], best.n[1]);
  const c = [(r.x0 + r.x1) / 2, (r.y0 + r.y1) / 2];
  if (!pointInPoly(c, outline) && !best) {
    const dx = c[0] - centre[0], dy = c[1] - centre[1];
    return Math.abs(dx) > Math.abs(dy) ? ext(Math.sign(dx), 0) : ext(0, Math.sign(dy));
  }
  return INT;
}

function extSeg(a, b, centre) {
  let nx = b[1] - a[1], ny = -(b[0] - a[0]);
  const mx = (a[0] + b[0]) / 2 - centre[0], my = (a[1] + b[1]) / 2 - centre[1];
  if (nx * mx + ny * my < 0) { nx = -nx; ny = -ny; }
  return ext(nx, ny);
}

function centreLine(o) {
  const alongX = o.axis ? o.axis === 'x' : o.x1 - o.x0 > o.y1 - o.y0;
  const xm = (o.x0 + o.x1) / 2, ym = (o.y0 + o.y1) / 2;
  return alongX ? { a: [o.x0, ym], b: [o.x1, ym] } : { a: [xm, o.y0], b: [xm, o.y1] };
}

export function buildModel(plan, walls, tri = null) {
  const H = plan.height ?? 2.65, DH = plan.door_head ?? 2.1, WH = plan.window_head ?? 2.45;
  const outline = walls.outline || [];
  const image = walls.image ? { src: walls.image, w: walls.image_size[0] / walls.px_per_m, h: walls.image_size[1] / walls.px_per_m } : null;
  // ribos: buto kontūras ir terasa; jei jų dar nėra – patalpos ir sienos; jei nėra nieko – brėžinio lapas
  const stairs = plan.stairs || [];
  let pts = [...outline, ...((plan.balcony && plan.balcony.poly) || [])];
  if (pts.length) for (const s of stairs) pts.push([s.x0, s.y0], [s.x1, s.y1]);
  if (!pts.length) {
    pts = [...(plan.rooms || []).flatMap(r => r.poly || []), ...(walls.walls || []).flatMap(w => [[w.x0, w.y0], [w.x1, w.y1]])];
    if (image) pts.push([0, 0], [image.w, image.h]);
    if (!pts.length) pts = [[0, 0], [10, 10]];
  }
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const bbox = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  const centre = plan.centre || [(bbox.x0 + bbox.x1) / 2, (bbox.y0 + bbox.y1) / 2];
  const cls = r => classify(r, outline, centre);
  const R = r => ({ x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1 });

  const solids = [];   // ašims lygiagrečios sienų dalys: {x0,y0,x1,y1, z:[[nuo,iki]], cls}
  const slanted = [];  // įstrižos sienos: {a,b,thick,z0,z1,cls}
  const glass = [];    // stiklai: {a,b,z0,z1,cls}
  const leaves = [];   // durų varčios: {a (vyris), b (galas), z0,z1, cls, id}
  const openings2d = [];

  for (const w of walls.walls || []) solids.push({ ...R(w), z: [[0, H]], cls: cls(w), wall: true });
  for (const p of plan.piers || []) solids.push({ ...R(p), z: [[0, H]], cls: cls(p), wall: true });

  for (const o of plan.openings || []) {
    const c = cls(o);
    if (o.kind === 'door' || o.kind === 'entrance') {
      solids.push({ ...R(o), z: [[DH, H]], cls: c });
      if (o.leaf) leaves.push({ a: o.leaf.hinge, b: o.leaf.to, z0: 0, z1: DH - 0.05, cls: c, id: o.id });
      openings2d.push({ kind: 'door', rect: R(o), axis: o.axis, leaf: o.leaf, id: o.id, entrance: o.kind === 'entrance' });
    } else {
      const sill = o.sill ?? 0.9;
      const z = [];
      if (sill > 0.01) z.push([0, sill]);
      z.push([WH, H]);
      solids.push({ ...R(o), z, cls: c });
      glass.push({ ...centreLine(o), z0: sill, z1: WH, cls: c });
      openings2d.push({ kind: 'window', rect: R(o), axis: o.axis });
    }
  }
  for (const f of plan.facade || []) {
    const c = extSeg(f.a, f.b, centre);
    if (f.kind === 'wall') slanted.push({ a: f.a, b: f.b, thick: f.thick ?? 0.3, z0: 0, z1: H, cls: c });
    else {
      glass.push({ a: f.a, b: f.b, z0: 0, z1: WH, cls: c });
      slanted.push({ a: f.a, b: f.b, thick: 0.18, z0: WH, z1: H, cls: c, head: true });
    }
  }
  for (const s of plan.sliding || []) glass.push({ a: s.a, b: s.b, z0: 0, z1: DH, cls: INT, sliding: true, id: s.id });

  const columns = (plan.columns || []).map(c => ({ at: c.at, r: c.r, z0: 0, z1: H, cls: INT }));

  const classes = new Map();
  for (const x of [...solids, ...slanted, ...glass, ...leaves, ...columns]) classes.set(x.cls.key, x.cls);

  return {
    H, DH, WH, centre, outline, bbox,
    solids, slanted, glass, leaves, columns, openings2d,
    classes: [...classes.values()],
    rooms: plan.rooms || [], zones: plan.zones || [],
    furniture: plan.furniture || [], kitchen: plan.kitchen || null,
    balcony: plan.balcony || null,
    windows: plan.windows || [], sliding: plan.sliding || [],
    image,
    // laiptai (2D – iš plano; 3D – su atžymomis iš trimatis.json, jei serveris jas davė) ir nuožulnios lubos
    stairs, slopes: [...(plan.slopes || [])].sort((a, b) => a.y - b.y),
    stairs3d: tri ? tri.laiptai : stairs.map(s => ({ ...s, z0: 0, z1: H, medziaga: 'concrete' })),
    landings: tri ? tri.aiksteles : [], holes: tri ? tri.angos : [], finishes: (tri && tri.grindys) || {},
  };
}
