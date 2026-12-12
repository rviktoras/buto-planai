// Plano taisymas: sienos, kolonos, durys, langai, fasado ir stumdomų durų atkarpos.
// Duomenų formatas lieka tas pats, kurį skaito Blender (scena3d.py):
//   walls.json → walls [{x0,y0,x1,y1}];  plan.json → openings (stačiakampis + kind + axis + leaf), piers, columns, facade, sliding.
// Raktai: w:i siena, p:i pilonas, o:i anga (durys / langas), c:i kolona, f:i fasado atkarpa, s:i stumdomos durys.

const r3 = v => Math.round(v * 1000) / 1000;
const r2 = v => Math.round(v * 100) / 100;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const clone = o => JSON.parse(JSON.stringify(o));

export const axisOf = o => o.axis || (o.x1 - o.x0 > o.y1 - o.y0 ? 'x' : 'y');   // kryptis, kuria matuojamas angos plotis
const names = ax => (ax === 'y' ? { a0: 'y0', a1: 'y1', b0: 'x0', b1: 'x1', i: 1, j: 0 } : { a0: 'x0', a1: 'x1', b0: 'y0', b1: 'y1', i: 0, j: 1 });
const longAxis = w => (w.x1 - w.x0 >= w.y1 - w.y0 ? 'x' : 'y');

export function find(plan, walls, key) {
  const [k, n] = key.split(':');
  const list = { w: walls.walls, p: plan.piers, o: plan.openings, c: plan.columns, f: plan.facade, s: plan.sliding, r: plan.rooms }[k];
  return { k, i: +n, list, ref: list && list[+n] };
}

// Viskas, ką galima pažymėti taisymo režime – paprastos figūros 2D planui.
export function entities(plan, walls) {
  const out = [];
  // patalpos pirmos – jos imamos tik už kontūro, kad netrukdytų sienoms ir stumdymui
  (plan.rooms || []).forEach((r, i) => out.push({ key: `r:${i}`, kind: 'room', poly: r.poly, handles: r.poly.map((p, k) => ({ id: `v${k}`, x: p[0], y: p[1], cur: 'move' })) }));
  const rect = (key, kind, r, handles) => out.push({ key, kind, rect: { x0: r.x0, y0: r.y0, x1: r.x1, y1: r.y1 }, handles });
  const sides = r => {
    const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
    return [{ id: 'x0', x: r.x0, y: cy, cur: 'ew-resize' }, { id: 'x1', x: r.x1, y: cy, cur: 'ew-resize' },
      { id: 'y0', x: cx, y: r.y0, cur: 'ns-resize' }, { id: 'y1', x: cx, y: r.y1, cur: 'ns-resize' }];
  };
  walls.walls.forEach((w, i) => rect(`w:${i}`, 'wall', w, sides(w)));
  (plan.piers || []).forEach((w, i) => rect(`p:${i}`, 'wall', w, sides(w)));
  (plan.openings || []).forEach((o, i) => {
    const ax = axisOf(o), cx = (o.x0 + o.x1) / 2, cy = (o.y0 + o.y1) / 2;
    const h = ax === 'y'
      ? [{ id: 'lo', x: cx, y: o.y0, cur: 'ns-resize' }, { id: 'hi', x: cx, y: o.y1, cur: 'ns-resize' }]
      : [{ id: 'lo', x: o.x0, y: cy, cur: 'ew-resize' }, { id: 'hi', x: o.x1, y: cy, cur: 'ew-resize' }];
    rect(`o:${i}`, o.kind === 'window' ? 'window' : 'door', o, h);
  });
  (plan.columns || []).forEach((c, i) => out.push({ key: `c:${i}`, kind: 'column', circ: { at: c.at, r: c.r }, handles: [] }));
  const seg = (key, s) => out.push({ key, kind: 'seg', seg: { a: s.a, b: s.b },
    handles: [{ id: 'a', x: s.a[0], y: s.a[1], cur: 'move' }, { id: 'b', x: s.b[0], y: s.b[1], cur: 'move' }] });
  (plan.facade || []).forEach((s, i) => seg(`f:${i}`, s));
  (plan.sliding || []).forEach((s, i) => seg(`s:${i}`, s));
  return out;
}

// Prilipimo linijos: kitų sienų ir angų kraštai.
export function snapLines(plan, walls, except) {
  const xs = [], ys = [];
  for (const r of [...walls.walls, ...(plan.piers || []), ...(plan.openings || [])]) {
    if (r === except) continue;
    xs.push(r.x0, r.x1); ys.push(r.y0, r.y1);
  }
  return { xs, ys };
}
function snapDelta(vals, arr, tol = 0.08) {
  let best = 0, bd = tol;
  for (const v of vals) for (const a of arr) { const d = a - v; if (Math.abs(d) < bd) { bd = Math.abs(d); best = d; } }
  return best;
}

function moveRect(ref, s, dx, dy, lines) {
  const w = s.x1 - s.x0, h = s.y1 - s.y0;
  let x = s.x0 + dx, y = s.y0 + dy;
  x += snapDelta([x, x + w], lines.xs); y += snapDelta([y, y + h], lines.ys);
  ref.x0 = r3(x); ref.x1 = r3(x + w); ref.y0 = r3(y); ref.y1 = r3(y + h);
}
function dragSide(ref, s, side, dx, dy, lines) {
  const horiz = side[0] === 'x';
  let v = s[side] + (horiz ? dx : dy);
  v += snapDelta([v], horiz ? lines.xs : lines.ys);
  const min = 0.03;
  if (side === 'x0') v = Math.min(v, ref.x1 - min);
  if (side === 'x1') v = Math.max(v, ref.x0 + min);
  if (side === 'y0') v = Math.min(v, ref.y1 - min);
  if (side === 'y1') v = Math.max(v, ref.y0 + min);
  ref[side] = r3(v);
}

// Sienos, kurios baigiasi ties angos kraštais – jos ilgėja ir trumpėja kartu su anga.
export function attached(o, plan, walls) {
  const ax = axisOf(o), n = names(ax);
  const rects = [...walls.walls, ...(plan.piers || [])];
  const ov = w => Math.min(w[n.b1], o[n.b1]) - Math.max(w[n.b0], o[n.b0]) > 0.02;
  return { ax, lo: rects.filter(w => ov(w) && Math.abs(w[n.a1] - o[n.a0]) < 0.03), hi: rects.filter(w => ov(w) && Math.abs(w[n.a0] - o[n.a1]) < 0.03) };
}

// Anga stumiama išilgai sienos (handle = null) arba tempiamas vienas jos kraštas ('lo' / 'hi').
export function slideOpening(o, s, att, d, handle) {
  const n = names(att.ax), minW = 0.4;
  let lo = s[n.a0], hi = s[n.a1];
  const loLim = att.lo.length ? Math.max(...att.lo.map(w => w[n.a0])) + 0.05 : -Infinity;
  const hiLim = att.hi.length ? Math.min(...att.hi.map(w => w[n.a1])) - 0.05 : Infinity;
  if (!handle) { d = clamp(d, loLim - lo, hiLim - hi); lo += d; hi += d; }
  else if (handle === 'lo') lo = clamp(lo + d, loLim, hi - minW);
  else hi = clamp(hi + d, lo + minW, hiLim);
  o[n.a0] = r3(lo); o[n.a1] = r3(hi);
  for (const w of att.lo) w[n.a1] = o[n.a0];
  for (const w of att.hi) w[n.a0] = o[n.a1];
  if (s.leaf) {
    const sh = s.leaf.hinge, st = s.leaf.to, k = (hi - lo) / (s[n.a1] - s[n.a0]);
    const nearLo = Math.abs(sh[n.i] - s[n.a0]) <= Math.abs(sh[n.i] - s[n.a1]);
    const h = [...sh];
    h[n.i] = nearLo ? lo + (sh[n.i] - s[n.a0]) : hi + (sh[n.i] - s[n.a1]);
    o.leaf = { hinge: h.map(r3), to: [r3(h[0] + (st[0] - sh[0]) * k), r3(h[1] + (st[1] - sh[1]) * k)] };
  }
  if (o.kind !== 'window' || o.plotis !== undefined) o.plotis = r2(hi - lo);
}

export function flipHinge(o) {          // vyriai – kitame angos krašte
  if (!o.leaf) return;
  const n = names(axisOf(o)), c = o[n.a0] + o[n.a1];
  o.leaf.hinge[n.i] = r3(c - o.leaf.hinge[n.i]); o.leaf.to[n.i] = r3(c - o.leaf.to[n.i]);
}
export function flipSwing(o) {          // varstoma į kitą sienos pusę
  if (!o.leaf) return;
  const n = names(axisOf(o)), c = o[n.b0] + o[n.b1];
  o.leaf.hinge[n.j] = r3(c - o.leaf.hinge[n.j]); o.leaf.to[n.j] = r3(c - o.leaf.to[n.j]);
}

export function applyDrag(e, st, handle, dx, dy) {
  const { k, ref } = e, s = st.s;
  if (k === 'w' || k === 'p') { if (handle) dragSide(ref, s, handle, dx, dy, st.lines); else moveRect(ref, s, dx, dy, st.lines); }
  else if (k === 'o') slideOpening(ref, s, st.att, st.att.ax === 'y' ? dy : dx, handle);
  else if (k === 'c') ref.at = [r3(s.at[0] + dx), r3(s.at[1] + dy)];
  else if (k === 'r') {
    if (handle) {
      const i = +handle.slice(1), x = s.poly[i][0] + dx, y = s.poly[i][1] + dy;
      ref.poly[i] = [r3(x + snapDelta([x], st.lines.xs)), r3(y + snapDelta([y], st.lines.ys))];
    } else {
      ref.poly = s.poly.map(p => [r3(p[0] + dx), r3(p[1] + dy)]);
      if (s.label) ref.label = [r3(s.label[0] + dx), r3(s.label[1] + dy)];
    }
    roomAuto(ref);
  }
  else {
    for (const p of ['a', 'b']) if (!handle || handle === p) ref[p] = [r3(s[p][0] + dx), r3(s[p][1] + dy)];
    if (s.at) { const f = handle ? 0.5 : 1; ref.at = [r3(s.at[0] + dx * f), r3(s.at[1] + dy * f)]; }
  }
}

export function sizeOf(e) {
  const r = e.ref;
  if (e.k === 'w' || e.k === 'p') { const w = r.x1 - r.x0, h = r.y1 - r.y0; return [Math.max(w, h), Math.min(w, h)]; }
  if (e.k === 'o') { const n = names(axisOf(r)); return [r[n.a1] - r[n.a0]]; }
  if (e.k === 'c') return [r.r];
  if (e.k === 's') return [Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1])];
  return [];
}
export function setWallSize(r, len, thick) {
  const ax = longAxis(r), cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
  const w = ax === 'x' ? len : thick, h = ax === 'x' ? thick : len;
  r.x0 = r3(cx - w / 2); r.x1 = r3(cx + w / 2); r.y0 = r3(cy - h / 2); r.y1 = r3(cy + h / 2);
}
export function rotateWall(r) {
  const cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2, w = r.x1 - r.x0, h = r.y1 - r.y0;
  r.x0 = r3(cx - h / 2); r.x1 = r3(cx + h / 2); r.y0 = r3(cy - w / 2); r.y1 = r3(cy + w / 2);
}

export function polyArea(poly) {
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
  return Math.abs(a) / 2;
}
// Redaktoriuje nubraižytos patalpos plotas ir užrašo vieta skaičiuojami iš kontūro (kol plotas neįrašytas ranka).
export function roomAuto(r) {
  if (!r.plotas_auto) return;
  r.plotas = r2(polyArea(r.poly));
  r.label = [r3(r.poly.reduce((s, p) => s + p[0], 0) / r.poly.length), r3(r.poly.reduce((s, p) => s + p[1], 0) / r.poly.length)];
}
export function addRoom(plan, x, y) {
  let n = 0;
  for (const r of plan.rooms) { const m = /^K(\d+)$/.exec(r.id || ''); if (m) n = Math.max(n, +m[1]); }
  const r = { id: 'K' + (n + 1), pavadinimas: '?', funkcija: '', tikra: false, plotas_auto: true,
    poly: [[r3(x - 1.5), r3(y - 1.5)], [r3(x + 1.5), r3(y - 1.5)], [r3(x + 1.5), r3(y + 1.5)], [r3(x - 1.5), r3(y + 1.5)]] };
  roomAuto(r);
  plan.rooms.push(r);
  return `r:${plan.rooms.length - 1}`;
}
// Naujas kontūro taškas ilgiausios kraštinės viduryje
export function addRoomPoint(r) {
  let best = 0, bl = -1;
  for (let i = 0; i < r.poly.length; i++) {
    const a = r.poly[i], b = r.poly[(i + 1) % r.poly.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l > bl) { bl = l; best = i; }
  }
  const a = r.poly[best], b = r.poly[(best + 1) % r.poly.length];
  r.poly.splice(best + 1, 0, [r3((a[0] + b[0]) / 2), r3((a[1] + b[1]) / 2)]);
}

export function nextIdx(plan, prefix) {
  let n = 0;
  for (const x of [...(plan.openings || []), ...(plan.sliding || []), ...(plan.windows || [])]) {
    const m = new RegExp(`^${prefix}(\\d+)$`).exec(x.id || '');
    if (m) n = Math.max(n, +m[1]);
  }
  return prefix + (n + 1);
}

// Durys arba langas įterpiami į sienos vidurį: siena padalijama į dvi dalis.
export function insertOpening(plan, walls, wi, kind) {
  const w = walls.walls[wi], ax = longAxis(w), n = names(ax);
  const len = w[n.a1] - w[n.a0], width = Math.min(kind === 'door' ? 0.9 : 1.2, len - 0.2);
  if (width < 0.5) return null;
  const c = (w[n.a0] + w[n.a1]) / 2, lo = r3(c - width / 2), hi = r3(c + width / 2);
  const o = { x0: w.x0, y0: w.y0, x1: w.x1, y1: w.y1 };
  o[n.a0] = lo; o[n.a1] = hi; o.kind = kind; o.axis = ax;
  const w2 = { ...w }; w2[n.a0] = hi; w[n.a1] = lo;
  walls.walls.splice(wi + 1, 0, w2);
  if (kind === 'door') {
    const h = [0, 0]; h[n.i] = lo + 0.05; h[n.j] = w[n.b1] + 0.026;
    const t = [...h]; t[n.j] = h[n.j] + width - 0.06;
    Object.assign(o, { leaf: { hinge: h.map(r3), to: t.map(r3) }, id: nextIdx(plan, 'D'), aprasas: 'Durys', tipas: 'varstomos', plotis: r2(width) });
  } else Object.assign(o, { sill: 0.9, id: nextIdx(plan, 'L'), aprasas: 'Langas', plotis: r2(width) });
  o.tikra = true;
  plan.openings.push(o);
  return `o:${plan.openings.length - 1}`;
}

// ---- durų tipo keitimas: stumdomos ↔ varstomos
const segAxis = s => (Math.abs(s.b[0] - s.a[0]) >= Math.abs(s.b[1] - s.a[1]) ? 'x' : 'y');
// Sienos, kurios baigiasi ties stumdomų durų galais (lo – ties mažesne koordinate, hi – ties didesne).
function segWalls(s, plan, walls) {
  const n = names(segAxis(s)), lo = Math.min(s.a[n.i], s.b[n.i]), hi = Math.max(s.a[n.i], s.b[n.i]), c = (s.a[n.j] + s.b[n.j]) / 2;
  const rects = [...walls.walls, ...(plan.piers || [])].filter(w => w[n.b0] <= c + 0.02 && w[n.b1] >= c - 0.02);
  const los = rects.filter(w => Math.abs(w[n.a1] - lo) < 0.05), his = rects.filter(w => Math.abs(w[n.a0] - hi) < 0.05);
  const near = [...los, ...his];
  return { n, lo, hi, c, los, his, b0: near.length ? Math.min(...near.map(w => w[n.b0])) : c - 0.06, b1: near.length ? Math.max(...near.map(w => w[n.b1])) : c + 0.06 };
}
// Tuščia vieta, atsiradusi susiaurinus duris, užpildoma: gretima siena pailginama, o jei jos nėra – pridedamas sienos gabalas.
function fillTo(g, walls, v) {
  const { n } = g;
  if (g.his.length) for (const w of g.his) w[n.a0] = r3(v);
  else if (g.hi - v > 0.03) { const w = {}; w[n.a0] = r3(v); w[n.a1] = r3(g.hi); w[n.b0] = r3(g.b0); w[n.b1] = r3(g.b1); walls.walls.push({ x0: w.x0, y0: w.y0, x1: w.x1, y1: w.y1 }); }
}

// Stumdomų durų plotis: pirmasis galas lieka vietoje, kitas artėja arba tolsta; siena už jo seka kartu.
export function setSlidingWidth(plan, walls, s, len) {
  const g = segWalls(s, plan, walls), { n } = g;
  const max = g.his.length ? Math.min(...g.his.map(w => w[n.a1])) - 0.05 - g.lo : Math.max(g.hi - g.lo, len);
  const v = g.lo + clamp(len, 0.4, max);
  fillTo(g, walls, v);
  const p = k => { const q = [0, 0]; q[n.i] = r3(k); q[n.j] = r3(g.c); return q; };
  const flip = s.a[n.i] > s.b[n.i];
  s.a = p(flip ? v : g.lo); s.b = p(flip ? g.lo : v);
  if (s.at) s.at[n.i] = r3((g.lo + v) / 2);
  s.plotis = r2(v - g.lo);
}

// Stumdomos → varstomos: anga per sienos storį, plotis ne didesnis kaip 0,9 m, vyriai ties pirmuoju galu; likusi dalis – siena.
export function slidingToDoor(plan, walls, si) {
  const s = plan.sliding[si], g = segWalls(s, plan, walls), { n } = g;
  const width = Math.min(0.9, g.hi - g.lo), v = g.lo + width;
  fillTo(g, walls, v);
  const o = {}; o[n.a0] = r3(g.lo); o[n.a1] = r3(v); o[n.b0] = r3(g.b0); o[n.b1] = r3(g.b1);
  const h = [0, 0]; h[n.i] = g.lo + 0.05; h[n.j] = g.b1 + 0.026;
  const t = [...h]; t[n.j] = h[n.j] + width - 0.06;
  const door = { x0: o.x0, y0: o.y0, x1: o.x1, y1: o.y1, kind: 'door', axis: segAxis(s), id: s.id || nextIdx(plan, 'D'),
    aprasas: 'Durys', tipas: 'varstomos', plotis: r2(width), tikra: true, leaf: { hinge: h.map(r3), to: t.map(r3) } };
  if (s.patalpa) door.patalpa = s.patalpa;
  plan.sliding.splice(si, 1);
  plan.openings.push(door);
  return `o:${plan.openings.length - 1}`;
}

// Varstomos → stumdomos: anga lieka tokio paties pločio, varčia pakeičiama bėgeliu sienos ašyje.
export function doorToSliding(plan, oi) {
  const o = plan.openings[oi], n = names(axisOf(o)), c = (o[n.b0] + o[n.b1]) / 2;
  const p = k => { const q = [0, 0]; q[n.i] = r3(k); q[n.j] = r3(c); return q; };
  const at = p((o[n.a0] + o[n.a1]) / 2); at[n.j] = r3(c + 0.34);
  const s = { id: o.id || nextIdx(plan, 'D'), a: p(o[n.a0]), b: p(o[n.a1]), at, plotis: r2(o[n.a1] - o[n.a0]), aprasas: 'Stumdomos durys', tikra: true };
  if (o.patalpa) s.patalpa = o.patalpa;
  plan.openings.splice(oi, 1);
  plan.sliding.push(s);
  return `s:${plan.sliding.length - 1}`;
}

// Pašalinta anga užpildoma siena.
export function removeOpening(plan, walls, i) {
  const [o] = plan.openings.splice(i, 1);
  walls.walls.push({ x0: o.x0, y0: o.y0, x1: o.x1, y1: o.y1 });
}

export function addWall(walls, x, y) {
  walls.walls.push({ x0: r3(x - 1), y0: r3(y - 0.075), x1: r3(x + 1), y1: r3(y + 0.075) });
  return `w:${walls.walls.length - 1}`;
}
