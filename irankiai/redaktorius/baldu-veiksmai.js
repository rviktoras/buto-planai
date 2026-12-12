// Veiksmai su baldu: perkelti, pasukti, pakeisti dydį, katalogas naujiems.
// Duomenų formatas lieka toks, kokį skaito Blender (scena3d.py): stačiakampis x0..y1 arba taškas `at` su `face`.
import { furnitureParts, partsBBox } from './baldai.js';

const r3 = v => Math.round(v * 1000) / 1000;
const CW = { '+x': '+y', '+y': '-x', '-x': '-y', '-y': '+x' };      // 90° pagal laikrodžio rodyklę (y – žemyn)
const SIDE_CW = { y0: 'x1', x1: 'y1', y1: 'x0', x0: 'y0' };
const FACED = new Set(['chair', 'toilet', 'sofa', 'vanity']);

export const isRect = f => f.x0 !== undefined;

export function bboxOf(f) {
  if (isRect(f)) return { x0: f.x0, y0: f.y0, x1: f.x1, y1: f.y1 };
  const parts = furnitureParts(f);
  return parts.length ? partsBBox(parts) : { x0: f.at[0] - 0.2, y0: f.at[1] - 0.2, x1: f.at[0] + 0.2, y1: f.at[1] + 0.2 };
}

export function moveTo(f, start, dx, dy) {
  if (isRect(f)) { f.x0 = r3(start.x0 + dx); f.x1 = r3(start.x1 + dx); f.y0 = r3(start.y0 + dy); f.y1 = r3(start.y1 + dy); }
  else f.at = [r3(start.at[0] + dx), r3(start.at[1] + dy)];
}
export const posOf = f => (isRect(f) ? { x0: f.x0, y0: f.y0, x1: f.x1, y1: f.y1 } : { at: [...f.at] });

export function rotateCW(f) {
  if (isRect(f)) {
    const cx = (f.x0 + f.x1) / 2, cy = (f.y0 + f.y1) / 2, w = f.x1 - f.x0, h = f.y1 - f.y0;
    f.x0 = r3(cx - h / 2); f.x1 = r3(cx + h / 2); f.y0 = r3(cy - w / 2); f.y1 = r3(cy + w / 2);
  }
  if (f.face || FACED.has(f.type)) f.face = CW[f.face || '+y'];
  if (f.head || f.type === 'bed') f.head = CW[f.head || '+y'];
  if (f.glass) f.glass = SIDE_CW[f.glass] || f.glass;
}

export function resize(f, w, d) {
  if (!isRect(f)) return;
  const cx = (f.x0 + f.x1) / 2, cy = (f.y0 + f.y1) / 2;
  f.x0 = r3(cx - w / 2); f.x1 = r3(cx + w / 2); f.y0 = r3(cy - d / 2); f.y1 = r3(cy + d / 2);
}

// Prilipimas prie sienų: jei baldo kraštas arčiau nei `tol` nuo sienos plokštumos, pristumiamas tiksliai prie jos.
export function snapToWalls(b, walls, tol = 0.12) {
  let sx = 0, sy = 0, bx = tol, by = tol;
  for (const w of walls) {
    if (w.y0 < b.y1 && w.y1 > b.y0) {
      for (const d of [w.x1 - b.x0, w.x0 - b.x1]) if (Math.abs(d) < bx) { bx = Math.abs(d); sx = d; }
    }
    if (w.x0 < b.x1 && w.x1 > b.x0) {
      for (const d of [w.y1 - b.y0, w.y0 - b.y1]) if (Math.abs(d) < by) { by = Math.abs(d); sy = d; }
    }
  }
  return [sx, sy];
}

export function clashes(b, walls, eps = 0.015) {
  return walls.some(w => w.x0 < b.x1 - eps && w.x1 > b.x0 + eps && w.y0 < b.y1 - eps && w.y1 > b.y0 + eps);
}

const rect = (type, w, d, extra) => (x, y) => ({ x0: r3(x - w / 2), y0: r3(y - d / 2), x1: r3(x + w / 2), y1: r3(y + d / 2), type, ...extra });
const point = (type, extra) => (x, y) => ({ type, at: [r3(x), r3(y)], ...extra });

export const KATALOGAS = [
  { label: 'Lova 1,6 m', make: rect('bed', 1.6, 2.0, { head: '-y' }) },
  { label: 'Lova 0,9 m', make: rect('bed', 0.9, 2.0, { head: '-y' }) },
  { label: 'Naktinis staliukas', make: point('nightstand') },
  { label: 'Spinta 1,8 m', make: rect('wardrobe', 1.8, 0.6) },
  { label: 'Sofa 2,2 m', make: rect('sofa', 2.2, 0.95, { face: '+y' }) },
  { label: 'Kavos staliukas', make: point('coffee_table', { r: 0.35, h: 0.38 }) },
  { label: 'Valgomojo stalas 1,6 m', make: rect('dining_table', 1.6, 0.9) },
  { label: 'Kėdė', make: point('chair', { face: '+y' }) },
  { label: 'Rašomasis stalas 1,4 m', make: rect('console', 1.4, 0.65, { h: 0.75 }) },
  { label: 'Komoda 1,2 m', make: rect('console', 1.2, 0.45, { h: 0.9 }) },
  { label: 'Kilimas 2 × 1,4 m', make: rect('rug', 2.0, 1.4) },
  { label: 'Vonia 1,7 m', make: rect('bathtub', 1.7, 0.75) },
  { label: 'Dušas 0,9 m', make: rect('shower', 0.9, 0.9, { glass: 'y1' }) },
  { label: 'Klozetas', make: point('toilet', { face: '+y' }) },
  { label: 'Praustuvas su spintele', make: rect('vanity', 0.8, 0.5, { face: '+y' }) },
  { label: 'Skalbyklė', make: point('washer') },
];

// Kenney Furniture Kit (CC0) modeliai: [failas, pavadinimas, {w, d, h} – tikri matmenys metrais, jei netinka dvigubas mastelis]
export const KENNEY = [
  ['bedDouble', 'Lova dvigulė', { w: 1.8, d: 2.1 }], ['bedSingle', 'Lova viengulė', { w: 0.95, d: 2.05 }], ['bedBunk', 'Dviaukštė lova', { w: 0.95, d: 2.05 }],
  ['cabinetBed', 'Naktinė spintelė'], ['cabinetBedDrawerTable', 'Naktinė spintelė su stalčiumi'],
  ['loungeSofa', 'Sofa'], ['loungeSofaLong', 'Sofa ilga'], ['loungeSofaCorner', 'Kampinė sofa'], ['loungeDesignSofa', 'Sofa (dizaino)'],
  ['loungeChair', 'Fotelis'], ['loungeChairRelax', 'Poilsio krėslas'], ['loungeSofaOttoman', 'Pufas'],
  ['tableCoffee', 'Kavos staliukas'], ['tableCoffeeGlass', 'Kavos staliukas stiklinis'], ['sideTable', 'Šoninis staliukas'],
  ['table', 'Stalas'], ['tableRound', 'Apvalus stalas'], ['tableCross', 'Stalas kryžminėmis kojomis'],
  ['chair', 'Kėdė'], ['chairCushion', 'Kėdė minkšta'], ['chairModernCushion', 'Kėdė moderni'], ['chairDesk', 'Biuro kėdė'], ['stoolBar', 'Baro kėdė'],
  ['desk', 'Rašomasis stalas'], ['deskCorner', 'Kampinis stalas'],
  ['bookcaseOpen', 'Lentyna atvira'], ['bookcaseClosedWide', 'Spinta plati', { h: 2.1 }], ['bookcaseClosedDoors', 'Spinta su durimis', { h: 2.1 }],
  ['cabinetTelevision', 'TV spintelė'], ['televisionModern', 'Televizorius'],
  ['kitchenCabinet', 'Virtuvės spintelė', { w: 0.6, d: 0.6, h: 0.9 }], ['kitchenCabinetDrawer', 'Virtuvės spintelė su stalčiais', { w: 0.6, d: 0.6, h: 0.9 }],
  ['kitchenSink', 'Plautuvė', { w: 0.8, d: 0.6, h: 0.9 }], ['kitchenStoveElectric', 'Viryklė', { w: 0.6, d: 0.6, h: 0.9 }],
  ['kitchenFridge', 'Šaldytuvas', { w: 0.6, d: 0.65, h: 1.85 }], ['kitchenFridgeLarge', 'Šaldytuvas didelis', { w: 0.9, d: 0.7, h: 1.85 }], ['kitchenBar', 'Baro stalviršis'],
  ['bathtub', 'Vonia', { w: 1.7, d: 0.75, h: 0.58 }], ['shower', 'Dušas', { w: 0.9, d: 0.9, h: 2.0 }], ['showerRound', 'Dušas apvalus', { w: 0.9, d: 0.9, h: 2.0 }],
  ['toilet', 'Klozetas', { w: 0.38, d: 0.62, h: 0.78 }], ['toiletSquare', 'Klozetas kampuotas', { w: 0.38, d: 0.62, h: 0.78 }],
  ['bathroomSink', 'Praustuvas', { w: 0.6, d: 0.48, h: 0.9 }], ['bathroomCabinetDrawer', 'Vonios spintelė', { w: 0.6, d: 0.48, h: 0.9 }],
  ['washer', 'Skalbyklė', { w: 0.6, d: 0.6, h: 0.85 }], ['dryer', 'Džiovyklė', { w: 0.6, d: 0.6, h: 0.85 }], ['washerDryerStacked', 'Skalbyklė su džiovykle', { w: 0.6, d: 0.6, h: 1.7 }],
  ['lampRoundFloor', 'Toršeras'], ['pottedPlant', 'Augalas vazone'], ['coatRackStanding', 'Kabykla'], ['trashcan', 'Šiukšliadėžė'],
  ['rugRectangle', 'Kilimas stačiakampis'], ['rugRound', 'Kilimas apvalus'],
];
// Katalogo įrašai iš vendor/kenney-furniture/index.json (modelio gabaritai × 2 ≈ tikras dydis)
export function kenneyCatalog(index) {
  const out = [];
  for (const [name, label, o = {}] of KENNEY) {
    const b = index[name];
    if (!b) continue;
    const k = o.w ? o.w / b.w : 2;
    const w = o.w ?? b.w * 2, d = o.d ?? b.d * k, h = o.h ?? Math.max(b.h * k, 0.01);
    out.push({ label, make: rect('glb', r3(w), r3(d), { glb: name, face: '+y', h: r3(h) }) });
  }
  return out;
}

export function nextId(plan) {
  let n = 0;
  for (const f of [...(plan.furniture || []), plan.kitchen || {}]) {
    const m = /^B(\d+)$/.exec(f.id || '');
    if (m) n = Math.max(n, +m[1]);
  }
  return 'B' + (n + 1);
}
