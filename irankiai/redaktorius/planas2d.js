// 2D planas SVG'e. Piešiama centimetrais (S = 100), kad teksto dydžiai nebūtų mažesni už 1.
import { allFurniture, partsBBox } from './baldai.js';

const S = 100;
const NS = 'http://www.w3.org/2000/svg';

function el(name, attrs, parent) {
  const e = document.createElementNS(NS, name);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
const P = pts => pts.map(p => `${(p[0] * S).toFixed(1)},${(p[1] * S).toFixed(1)}`).join(' ');
const lt = n => String(n).replace('.', ',');

export function createPlan2D(svg, M, projektas, cb = {}) {
  svg.innerHTML = '';
  const m = 0.9, mTop = 1.3, mBot = 2.0; // viršuje ir apačioje – vieta valdikliams
  const vb0 = { x: (M.bbox.x0 - m) * S, y: (M.bbox.y0 - mTop) * S, w: (M.bbox.x1 - M.bbox.x0 + 2 * m) * S, h: (M.bbox.y1 - M.bbox.y0 + mTop + mBot) * S };
  let vb = { ...vb0 };
  let editOn = false, editItems = [], editSel = null, gEdit = null;
  const applyVB = () => { svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`); if (editOn) drawEdit(); cb.onView && cb.onView(); };
  applyVB();
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

  const g = name => el('g', { class: name }, svg);
  const gUnder = g('underlay'), gFloor = g('floors'), gFurn = g('furniture'), gWalls = g('walls'),
    gOpen = g('openings'), gLabels = g('labels'), gIdx = g('indices'), gDim = g('dims');

  // Originalus brėžinys po apačia
  let underlay = null;
  if (M.image) {
    underlay = el('image', { href: `/failai/${projektas}/${M.image.src}`, x: 0, y: 0, width: M.image.w * S, height: M.image.h * S, opacity: 0 }, gUnder);
  }

  // Grindys: terasa, tada patalpos (perpiešiama, kai taisomi patalpų kontūrai)
  const roomEls = new Map();
  function drawFloors() {
    gFloor.innerHTML = ''; roomEls.clear();
    for (const r of M.rooms) {
      const terrace = r.funkcija === 'terasa';
      const p = el('polygon', { points: P(r.poly), class: terrace ? 'room terrace' : 'room', 'data-id': r.id }, gFloor);
      roomEls.set(r.id, p);
      p.addEventListener('pointerenter', () => cb.onHover && cb.onHover(r.id));
      p.addEventListener('pointerleave', () => cb.onHover && cb.onHover(null));
    }
  }
  drawFloors();

  // Baldai – dalių kontūrai. Kiekvienas baldas – atskira <g>, kurią galima perpiešti jį pastūmus.
  const gFurnIdx = el('g', { class: 'furn-indices' }, gIdx);
  const furnEls = new Map();   // key → { g, label }
  function drawFurn(it) {
    let e = furnEls.get(it.key);
    if (!e) {
      e = { g: el('g', {}, gFurn), label: el('text', { class: 'idx furn-idx' }, gFurnIdx) };
      furnEls.set(it.key, e);
    }
    const gi = e.g, keep = gi.getAttribute('class') || '';
    gi.innerHTML = '';
    const isRug = it.parts.length === 1 && it.parts[0].flat;
    gi.setAttribute('class', 'furn' + (it.kitchen ? ' fixed' : '') + (isRug ? ' rugitem' : '') + (keep.includes('selected') ? ' selected' : '') + (it.clash ? ' clash' : ''));
    gi.setAttribute('data-key', it.key);
    if (!it.parts.length) { e.label.textContent = ''; return; }
    const b = partsBBox(it.parts);
    for (const p of it.parts) {
      if (p.minor) continue;
      if (p.t === 'box') {
        const cls = p.flat ? 'rug' : p.glass ? 'fglass' : p.inner ? 'inner' : '';
        el('rect', { x: p.x0 * S, y: p.y0 * S, width: (p.x1 - p.x0) * S, height: (p.y1 - p.y0) * S, class: cls, rx: p.inner ? 12 : 0 }, gi);
        if (p.cross) {
          el('line', { x1: p.x0 * S, y1: p.y0 * S, x2: p.x1 * S, y2: p.y1 * S, class: 'thin' }, gi);
          el('line', { x1: p.x1 * S, y1: p.y0 * S, x2: p.x0 * S, y2: p.y1 * S, class: 'thin' }, gi);
        }
      } else el('circle', { cx: p.x * S, cy: p.y * S, r: p.r * S }, gi);
    }
    // nematomas plotas, už kurio baldą galima paimti (ir smulkų, pvz. kėdę)
    const pad = 4;
    el('rect', { x: b.x0 * S - pad, y: b.y0 * S - pad, width: (b.x1 - b.x0) * S + 2 * pad, height: (b.y1 - b.y0) * S + 2 * pad, class: 'hit' }, gi);
    e.label.setAttribute('x', ((b.x0 + b.x1) / 2) * S);
    e.label.setAttribute('y', ((b.y0 + b.y1) / 2) * S + 5);
    e.label.textContent = it.id || '';
  }
  function setFurnitureItems(items) {
    gFurn.innerHTML = ''; gFurnIdx.innerHTML = ''; furnEls.clear();
    for (const it of items) drawFurn(it);
  }
  setFurnitureItems(allFurniture(M));

  // Sienos, langai, durys – perpiešiama, kai planas taisomas
  const gSIdx = el('g', {}, gIdx);
  function drawStructure() {
  gWalls.innerHTML = ''; gOpen.innerHTML = ''; gSIdx.innerHTML = '';
  for (const s of M.solids) if (s.wall) el('rect', { x: s.x0 * S, y: s.y0 * S, width: (s.x1 - s.x0) * S, height: (s.y1 - s.y0) * S }, gWalls);
  for (const s of M.slanted) {
    if (s.head) continue;
    const dx = s.b[0] - s.a[0], dy = s.b[1] - s.a[1], l = Math.hypot(dx, dy), nx = (-dy / l) * s.thick / 2, ny = (dx / l) * s.thick / 2;
    el('polygon', { points: P([[s.a[0] + nx, s.a[1] + ny], [s.b[0] + nx, s.b[1] + ny], [s.b[0] - nx, s.b[1] - ny], [s.a[0] - nx, s.a[1] - ny]]) }, gWalls);
  }
  for (const c of M.columns) el('circle', { cx: c.at[0] * S, cy: c.at[1] * S, r: c.r * S }, gWalls);

  // Langai ir stiklai
  for (const o of M.openings2d) {
    if (o.kind !== 'window') continue;
    const r = o.rect;
    el('rect', { x: r.x0 * S, y: r.y0 * S, width: (r.x1 - r.x0) * S, height: (r.y1 - r.y0) * S, class: 'win' }, gOpen);
    if (o.id) el('text', { x: ((r.x0 + r.x1) / 2) * S, y: ((r.y0 + r.y1) / 2) * S + 5, class: 'idx win-idx' }, gSIdx).textContent = o.id;
  }
  for (const gl of M.glass) el('line', { x1: gl.a[0] * S, y1: gl.a[1] * S, x2: gl.b[0] * S, y2: gl.b[1] * S, class: gl.sliding ? 'sliding' : 'glass' }, gOpen);

  // Durys: varčia ir lankas
  for (const o of M.openings2d) {
    if (o.kind !== 'door') continue;
    const r = o.rect, cx = (r.x0 + r.x1) / 2, cy = (r.y0 + r.y1) / 2;
    const alongY = o.axis ? o.axis === 'y' : r.y1 - r.y0 > r.x1 - r.x0;
    if (o.leaf) {
      const h = o.leaf.hinge, t = o.leaf.to, rad = Math.hypot(t[0] - h[0], t[1] - h[1]);
      const c = alongY ? [h[0], h[1] + Math.sign(cy - h[1]) * rad] : [h[0] + Math.sign(cx - h[0]) * rad, h[1]];
      const cross = (t[0] - h[0]) * (c[1] - h[1]) - (t[1] - h[1]) * (c[0] - h[0]);
      el('path', { d: `M ${t[0] * S} ${t[1] * S} A ${rad * S} ${rad * S} 0 0 ${cross > 0 ? 1 : 0} ${c[0] * S} ${c[1] * S}`, class: 'arc' }, gOpen);
      el('line', { x1: h[0] * S, y1: h[1] * S, x2: t[0] * S, y2: t[1] * S, class: 'leaf' }, gOpen);
    } else if (o.entrance) {
      // įėjimo durys be varčios duomenų: slenkstis
      if (alongY) el('line', { x1: cx * S, y1: r.y0 * S, x2: cx * S, y2: r.y1 * S, class: 'leaf' }, gOpen);
      else el('line', { x1: r.x0 * S, y1: cy * S, x2: r.x1 * S, y2: cy * S, class: 'leaf' }, gOpen);
    }
    if (o.id) {
      const t = el('text', { x: cx * S, y: cy * S + 5, class: 'idx door-idx' }, gSIdx);
      t.textContent = o.id;
    }
  }
  for (const w of M.windows) if (w.id && w.at) { const t = el('text', { x: w.at[0] * S, y: w.at[1] * S + 5, class: 'idx win-idx' }, gSIdx); t.textContent = w.id; }
  for (const s of M.sliding) if (s.id && s.at) { const t = el('text', { x: s.at[0] * S, y: s.at[1] * S + 5, class: 'idx door-idx' }, gSIdx); t.textContent = s.id; }
  }
  drawStructure();

  // Patalpų ir zonų užrašai
  const labelEls = new Map(), zoneEls = new Map(), idEls = new Map(), areaEls = new Map();
  const unknown = name => !name || name.includes('?');
  function drawLabels() {
  gLabels.innerHTML = ''; for (const m of [labelEls, zoneEls, idEls, areaEls]) m.clear();
  for (const z of M.zones) {
    const t = el('text', { x: z.label[0] * S, y: z.label[1] * S, class: 'zone', 'data-id': z.id }, gLabels);
    t.textContent = z.pavadinimas || '?';
    t.classList.toggle('unknown', unknown(z.pavadinimas));
    zoneEls.set(z.id, t);
  }
  for (const r of M.rooms) {
    const t = el('text', { x: r.label[0] * S, y: r.label[1] * S, class: 'room-label' }, gLabels);
    const rid = el('tspan', { class: 'rid', x: r.label[0] * S, dy: 0 }, t);
    rid.textContent = r.id;
    const nm = el('tspan', { class: 'rname', x: r.label[0] * S, dy: 24 }, t);
    nm.textContent = r.pavadinimas || '?';
    nm.classList.toggle('unknown', unknown(r.pavadinimas));
    const ar = el('tspan', { class: 'rarea', x: r.label[0] * S, dy: 22 }, t);
    ar.textContent = r.plotas ? `${lt(r.plotas)} m²` : '';
    labelEls.set(r.id, nm); idEls.set(r.id, rid); areaEls.set(r.id, ar);
  }
  }
  drawLabels();

  // Šiaurės rodyklė ir mastelis
  const gN = g('north');
  const mid = (M.bbox.x0 + M.bbox.x1) / 2;
  const nx = (mid + 2.0) * S, ny = (M.bbox.y1 + 0.42) * S;
  el('path', { d: `M ${nx} ${ny + 30} L ${nx} ${ny - 25} M ${nx - 10} ${ny - 8} L ${nx} ${ny - 25} L ${nx + 10} ${ny - 8}`, class: 'arrow' }, gN);
  el('text', { x: nx, y: ny - 34, class: 'ntext' }, gN).textContent = 'Š';
  const sx = (mid - 1.5) * S, sy = (M.bbox.y1 + 0.5) * S;
  el('path', { d: `M ${sx} ${sy - 6} L ${sx} ${sy} L ${sx + 200} ${sy} L ${sx + 200} ${sy - 6} M ${sx + 100} ${sy} L ${sx + 100} ${sy - 4}`, class: 'arrow' }, gN);
  el('text', { x: sx + 100, y: sy + 22, class: 'ntext' }, gN).textContent = '2 m';

  // Taisymo sluoksnis: pažymimos figūros ir rankenėlės
  gEdit = g('edit');
  function drawEdit() {
    gEdit.innerHTML = '';
    if (!editOn) return;
    const r = svg.getBoundingClientRect(), k = Math.max(vb.w / r.width, vb.h / r.height) || 1, hs = 5 * k;
    for (const it of editItems) {
      const a = { class: `ent ${it.kind}${it.key === editSel ? ' selected' : ''}`, 'data-ek': it.key };
      if (it.rect) el('rect', { x: it.rect.x0 * S, y: it.rect.y0 * S, width: (it.rect.x1 - it.rect.x0) * S, height: (it.rect.y1 - it.rect.y0) * S, ...a }, gEdit);
      else if (it.poly) el('polygon', { points: P(it.poly), ...a }, gEdit);
      else if (it.seg) el('line', { x1: it.seg.a[0] * S, y1: it.seg.a[1] * S, x2: it.seg.b[0] * S, y2: it.seg.b[1] * S, ...a }, gEdit);
      else el('circle', { cx: it.circ.at[0] * S, cy: it.circ.at[1] * S, r: it.circ.r * S, ...a }, gEdit);
    }
    const sel = editItems.find(it => it.key === editSel);
    if (sel && sel.rect) {            // plonos sienos storio rankenėlės atitraukiamos į išorę, kad nesusilietų
      const tx = (sel.rect.x1 - sel.rect.x0) * S < 5 * hs, ty = (sel.rect.y1 - sel.rect.y0) * S < 5 * hs;
      sel.handles = sel.handles.map(h => ({ ...h,
        x: h.x + (tx ? (h.id === 'x0' ? -1.5 : h.id === 'x1' ? 1.5 : 0) * hs / S : 0),
        y: h.y + (ty ? (h.id === 'y0' ? -1.5 : h.id === 'y1' ? 1.5 : 0) * hs / S : 0) }));
    }
    if (sel) for (const h of sel.handles) el('rect', { x: h.x * S - hs, y: h.y * S - hs, width: 2 * hs, height: 2 * hs, class: 'handle', 'data-h': h.id, style: `cursor:${h.cur}` }, gEdit);
  }

  // Stumdymas ir mastelis
  let drag = null, moved = false, picking = null;
  const toSvg = ev => {
    const r = svg.getBoundingClientRect(), k = Math.max(vb.w / r.width, vb.h / r.height);
    return { k, x: vb.x + vb.w / 2 + (ev.clientX - r.left - r.width / 2) * k, y: vb.y + vb.h / 2 + (ev.clientY - r.top - r.height / 2) * k };
  };
  svg.addEventListener('pointerdown', ev => {
    const f = ev.target.closest && ev.target.closest('.furn:not(.fixed)');
    drag = { x: ev.clientX, y: ev.clientY, vb: { ...vb }, furn: f ? f.getAttribute('data-key') : null };
    moved = false; svg.setPointerCapture(ev.pointerId);
    if (editOn) {
      const h = !picking && ev.target.closest && ev.target.closest('[data-h]'), e = !picking && ev.target.closest && ev.target.closest('[data-ek]');
      drag.furn = null;
      drag.edit = h ? editSel : e ? e.getAttribute('data-ek') : null;
      drag.handle = h ? h.getAttribute('data-h') : null;
      if (drag.edit) { drag.p0 = toSvg(ev); cb.onEditDown && cb.onEditDown(drag.edit, drag.handle); }
      return;
    }
    if (drag.furn) { drag.p0 = toSvg(ev); cb.onFurnDown && cb.onFurnDown(drag.furn); }
  });
  svg.addEventListener('pointermove', ev => {
    if (!drag) return;
    const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
    if (!moved) return;
    if (drag.edit) {
      const p = toSvg(ev);
      cb.onEditDrag && cb.onEditDrag(drag.edit, drag.handle, (p.x - drag.p0.x) / S, (p.y - drag.p0.y) / S);
      return;
    }
    if (drag.furn) {
      const p = toSvg(ev);
      cb.onFurnDrag && cb.onFurnDrag(drag.furn, (p.x - drag.p0.x) / S, (p.y - drag.p0.y) / S);
      return;
    }
    const k = toSvg(ev).k;
    vb.x = drag.vb.x - dx * k; vb.y = drag.vb.y - dy * k; applyVB();
  });
  svg.addEventListener('pointerup', ev => {
    const wasDrag = moved, furn = drag && drag.furn, edit = drag && drag.edit; drag = null;
    if (picking && !wasDrag) {
      const p = toSvg(ev);
      picking.pts.push([p.x / S, p.y / S]);
      el('circle', { cx: p.x, cy: p.y, r: 6 * p.k, class: 'pick' }, gEdit);
      if (picking.pts.length >= picking.n) { const pk = picking; picking = null; svg.classList.remove('picking'); pk.done(pk.pts); }
      setTimeout(() => { moved = false; }, 0);
      return;
    }
    if (editOn) {
      if (edit) cb.onEditUp && cb.onEditUp(edit, wasDrag);
      else if (!wasDrag) cb.onEditDown && cb.onEditDown(null, null);
      setTimeout(() => { moved = false; }, 0);
      return;
    }
    if (furn) { cb.onFurnUp && cb.onFurnUp(furn, wasDrag); setTimeout(() => { moved = false; }, 0); return; }
    if (!wasDrag) {
      const t = document.elementFromPoint(ev.clientX, ev.clientY);
      const zone = t && t.closest && t.closest('.zone');
      if (zone) cb.onZone && cb.onZone(zone.getAttribute('data-id'));
      else {
        const id = t && t.closest && t.closest('.room') ? t.closest('.room').getAttribute('data-id') : null;
        cb.onSelect && cb.onSelect(id);
      }
    }
    setTimeout(() => { moved = false; }, 0);
  });
  svg.addEventListener('wheel', ev => {
    ev.preventDefault();
    const p = toSvg(ev), f = Math.exp(ev.deltaY * 0.0015), w = Math.min(vb0.w * 3, Math.max(vb0.w / 12, vb.w * f)), s = w / vb.w;
    vb = { x: p.x - (p.x - vb.x) * s, y: p.y - (p.y - vb.y) * s, w, h: vb.h * s }; applyVB();
  }, { passive: false });

  return {
    setUnderlay(op) { if (underlay) underlay.setAttribute('opacity', op); svg.classList.toggle('with-underlay', op > 0.02); },
    setIndices(on) { gIdx.style.display = on ? '' : 'none'; },
    setFurnitureItems, drawFurn, drawStructure,
    drawRooms() { drawFloors(); drawLabels(); },
    // kiti n spustelėjimų plane grąžinami kaip taškai metrais (mastelio nustatymui)
    pickPoints(n, done) { picking = { n, pts: [], done }; svg.classList.add('picking'); drawEdit(); },
    cancelPick() { picking = null; svg.classList.remove('picking'); drawEdit(); },
    setEdit(on) { editOn = on; svg.classList.toggle('editing', on); drawEdit(); },
    setEditItems(items, sel) { editItems = items; editSel = sel; drawEdit(); },
    // Pažymėto baldo matmenys: atstumai iki sienų (linija su brūkšneliais galuose ir užrašu) ir paties baldo dydis.
    setDims(d) {
      gDim.innerHTML = '';
      if (!d) return;
      for (const q of d.gaps) {
        const [ax, ay] = q.a.map(v => v * S), [bx, by] = q.b.map(v => v * S), hor = Math.abs(bx - ax) >= Math.abs(by - ay), k = 5;
        el('line', { x1: ax, y1: ay, x2: bx, y2: by, class: 'dim-line' }, gDim);
        for (const [x, y] of [[ax, ay], [bx, by]]) el('line', hor ? { x1: x, y1: y - k, x2: x, y2: y + k, class: 'dim-line' } : { x1: x - k, y1: y, x2: x + k, y2: y, class: 'dim-line' }, gDim);
        const tx = el('text', hor ? { x: (ax + bx) / 2, y: ay - 6, 'text-anchor': 'middle', class: 'dim-text' } : { x: ax + 7, y: (ay + by) / 2 + 4, class: 'dim-text' }, gDim);
        tx.textContent = q.label;
      }
      if (d.size) {
        const tx = el('text', { x: (d.box.x0 + d.box.x1) / 2 * S, y: (d.box.y0 + d.box.y1) / 2 * S + 22, 'text-anchor': 'middle', class: 'dim-text dim-size' }, gDim);
        tx.textContent = d.size;
      }
    },
    setSelectedFurn(key) { for (const [k, e] of furnEls) e.g.classList.toggle('selected', k === key); },
    viewCentre() { return [(vb.x + vb.w / 2) / S, (vb.y + vb.h / 2) / S]; },
    setFurniture(on) { gFurn.style.display = on ? '' : 'none'; svg.classList.toggle('no-furn', !on); },
    setHover(id) { for (const [k, e] of roomEls) e.classList.toggle('hover', k === id); },
    setSelected(id) { for (const [k, e] of roomEls) e.classList.toggle('selected', k === id); },
    setSelectedZone(id) { for (const [k, e] of zoneEls) e.classList.toggle('selected', k === id); },
    setRoomName(id, name) { const e = labelEls.get(id); if (e) { e.textContent = name || '?'; e.classList.toggle('unknown', unknown(name)); } },
    setRoomArea(id, plotas) { const e = areaEls.get(id); if (e) e.textContent = plotas ? `${lt(plotas)} m²` : ''; },
    // indekso keitimas: perkelia visus šios patalpos ar zonos elementus prie naujo rakto
    renameId(kind, oldId, newId) {
      const maps = kind === 'room' ? [roomEls, labelEls, idEls, areaEls] : [zoneEls];
      for (const m of maps) { const e = m.get(oldId); if (e) { m.delete(oldId); m.set(newId, e); } }
      const main = (kind === 'room' ? roomEls : zoneEls).get(newId);
      if (main) main.setAttribute('data-id', newId);
      if (kind === 'room' && idEls.get(newId)) idEls.get(newId).textContent = newId;
    },
    setZoneName(id, name) { const e = zoneEls.get(id); if (e) { e.textContent = name || '?'; e.classList.toggle('unknown', unknown(name)); } },
    // plano taškas (metrais) → padėtis lange, skaičiuojant nuo svg kairio viršutinio kampo
    screenPos(x, y) {
      const r = svg.getBoundingClientRect(), k = Math.max(vb.w / r.width, vb.h / r.height);
      return { x: r.width / 2 + (x * S - vb.x - vb.w / 2) / k, y: r.height / 2 + (y * S - vb.y - vb.h / 2) / k };
    },
    fit() { vb = { ...vb0 }; applyVB(); },
  };
}
