import { buildModel } from './duomenys.js';
import { createPlan2D } from './planas2d.js';
import { createModel3D, VIEWS } from './modelis3d.js';
import { allFurniture, makeItem, setWallContext } from './baldai.js';
import * as PV from './plano-veiksmai.js';
import { isRect, bboxOf, posOf, moveTo, rotateCW, resize, snapToWalls, clashes, KATALOGAS, kenneyCatalog, nextId } from './baldu-veiksmai.js';

const $ = id => document.getElementById(id);
const lt = n => String(n).replace('.', ',');

// Paskirtys – tie patys raktai, kuriuos naudoja irankiai/planas2d.py (spalvos) ir duomenys/planas.py.
const FUNKCIJOS = {
  bendra: 'Bendra erdvė', svetaine: 'Svetainė', valgomasis: 'Valgomasis', virtuve: 'Virtuvė',
  miegamasis: 'Miegamasis', vaiku: 'Vaikų kambarys', kabinetas: 'Kabinetas', sanmazgas: 'Sanitarinis mazgas',
  koridorius: 'Koridorius', sandelis: 'Sandėliukas', terasa: 'Terasa / balkonas',
};

// three.js 0.162 ir GLB krovėjas – vietinė kopija vendor/three/ (veikia be interneto); adresą „three“ nustato importmap index.html faile (abu turi naudoti tą pačią kopiją).
const loadThree = () => import('three');
const loadGLTF = () => import('three/addons/loaders/GLTFLoader.js').then(m => m.GLTFLoader).catch(() => null);
const MODELIAI = './vendor/kenney-furniture/';

// Naujas projektas: brėžinys nusiunčiamas serveriui, kuris sukuria projektai/<vardas>/ su tuščiais duomenimis.
function setupNewProject() {
  const dlg = $('newDlg'), msg = $('newMsg');
  $('newBtn').onclick = () => { msg.textContent = ''; dlg.showModal(); };
  $('newCancel').onclick = () => dlg.close();
  $('newOk').onclick = async () => {
    const vardas = $('newName').value.trim(), f = $('newFile').files[0];
    if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(vardas)) { msg.textContent = 'Pavadinimas: mažosios raidės a–z, skaitmenys ir brūkšnelis.'; return; }
    if (!f) { msg.textContent = 'Pasirinkite brėžinio failą.'; return; }
    msg.textContent = 'Keliama…';
    try {
      const url = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('paveikslo nepavyko perskaityti')); i.src = url; });
      const r = await fetch('/api/naujas', { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-ButoPlanai': '1' },
        body: JSON.stringify({ vardas, failas: f.name, plotis: img.naturalWidth, aukstis: img.naturalHeight, duomenys: url.slice(url.indexOf(',') + 1) }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j.klaida || r.status);
      location.href = `?p=${encodeURIComponent(j.projektas)}`;
    } catch (e) { msg.textContent = 'Nepavyko: ' + e.message; }
  };
}

function showError(msg) { const e = $('err'); e.textContent = msg; e.style.display = 'flex'; }

async function main() {
  const projects = await (await fetch('/api/projektai')).json();
  setupNewProject();
  const url = new URL(location.href);
  const current = projects.includes(url.searchParams.get('p')) ? url.searchParams.get('p') : projects[0];
  const sel = $('proj');
  for (const p of projects) { const o = document.createElement('option'); o.value = p; o.textContent = p.replace('@', ' · '); sel.appendChild(o); }
  sel.value = current;
  if (!current) return showError('Projektų dar nėra – spauskite „＋ Naujas“ viršuje.');

  const data = await (await fetch(`/api/planas/${encodeURIComponent(current)}`)).json();
  const root = data.saknis || current;          // projekto aplankas (namo aukštui „namas@aukštas“ – tik „namas“)
  // Atsisiuntimas: naujausi šio aukšto ir viso namo 2D bei 3D lapai (juos sudaro planas2d.py ir Blender)
  const dl = $('dl');
  for (const l of data.lapai || []) { const o = document.createElement('option'); o.value = l.failas; o.textContent = `${l.pavadinimas} – ${l.failas.split('/').pop()}`; dl.appendChild(o); }
  dl.hidden = !(data.lapai || []).length;
  dl.onchange = () => {
    if (!dl.value) return;
    const a = document.createElement('a');
    a.href = `/failai/${encodeURIComponent(root)}/${dl.value}?atsisiusti=1`;
    a.download = `${root}-${dl.value.split('/').pop()}`;
    document.body.appendChild(a); a.click(); a.remove();
    dl.value = '';
  };
  const plan = data.plan;                       // tas pats objektas, kuris bus išsaugotas
  const wallsData = data.walls;                 // walls.json – išsaugomas tik jei sienos taisytos
  wallsData.walls = wallsData.walls || [];
  for (const k of ['furniture', 'openings', 'piers', 'columns', 'facade', 'sliding', 'rooms', 'zones']) plan[k] = plan[k] || [];
  let wallsDirty = false;
  const M = buildModel(plan, wallsData, data.trimatis);
  setWallContext(M.solids.filter(s => s.wall));
  function showTotals() {
    const rooms = M.rooms.filter(r => r.funkcija !== 'terasa');
    const total = rooms.reduce((s, r) => s + (r.plotas || 0), 0);
    $('sub').textContent = `${rooms.length} patalpos · ${lt(total.toFixed(2))} m² · lubos ${lt(M.H)} m`;
  }
  showTotals();

  // ---- būsena: versija ir neišsaugoti pakeitimai
  let version = data.versija || 1, dirty = false, saving = false;
  let step = 0, seen3d = false, vaizdai = data.vaizdai || [], shotMsg = '', renderSteps = () => {};
  function showVersion(extra) {
    $('ver').textContent = dirty ? `v${version} · yra neišsaugotų pakeitimų` : `v${version}${extra ? ' · ' + extra : ''}`;
    $('ver').classList.toggle('dirty', dirty);
    $('save').disabled = !dirty || saving;
    renderSteps();
  }
  function markDirty() { dirty = true; showVersion(); }
  showVersion(plan._redaguota ? `išsaugota ${plan._redaguota}` : 'originalas');
  window.addEventListener('beforeunload', e => { if (dirty) { e.preventDefault(); e.returnValue = ''; } });
  sel.onchange = () => { url.searchParams.set('p', sel.value); location.href = url.toString(); };

  async function save() {
    if (!dirty || saving) return;
    saving = true; showVersion();
    try {
      const r = await fetch(`/api/planas/${encodeURIComponent(current)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-ButoPlanai': '1' }, body: JSON.stringify(wallsDirty ? { plan, walls: wallsData } : { plan }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.klaida || r.status);
      version = j.versija; plan._versija = j.versija; plan._redaguota = j.laikas;
      dirty = false; saving = false; wallsDirty = false;
      showVersion(`išsaugota ${j.laikas} (${j.failas})`);
    } catch (e) {
      saving = false; showVersion();
      $('ver').textContent = `Nepavyko išsaugoti: ${e.message}`;
    }
  }
  $('save').onclick = save;
  window.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key === 's') { e.preventDefault(); closePop(); save(); } });

  // ---- pažymėjimas ir pavadinimo langelis
  let p2d, m3d, selected = null;        // selected: {kind:'room'|'zone', item}
  const pop = $('pop'), popName = $('popName'), popFn = $('popFn'), popId = $('popId'), popArea = $('popArea'), popMsg = $('popMsg');
  for (const k in FUNKCIJOS) { const o = document.createElement('option'); o.value = k; o.textContent = FUNKCIJOS[k]; popFn.appendChild(o); }

  function unknownCount() {
    return [...M.rooms, ...M.zones].filter(x => !x.pavadinimas || x.pavadinimas.includes('?')).length;
  }
  function showInfo() {
    const it = selected && selected.item, q = unknownCount();
    const tail = q ? ` <span style="color:#c22">· nepavadinta: ${q}</span>` : '';
    $('info').innerHTML = it
      ? `<b>${it.id}</b> · ${it.pavadinimas || '?'}${it.plotas ? ` · ${lt(it.plotas)} m²` : ''}${it.nr ? ` · plane ${it.nr}` : ''}${selected.kind === 'zone' ? ' · zona' : ''}${tail}`
      : !M.rooms.length
        ? (wallsData.mastelis_tikras === false
          ? 'Naujas projektas: 2 žingsnyje nustatykite <b>mastelį</b>, tada paprašykite Claude atsekti sienas ir patalpas.'
          : 'Patalpų dar nėra: paprašykite Claude atsekti brėžinį arba braižykite patys (3 žingsnis: ＋ Patalpa, ＋ Siena).')
        : `Spustelėkite patalpą arba zonos užrašą – galėsite pakeisti pavadinimą.${tail}`;
    renderSteps();
  }
  function placePop() {
    if (!selected || pop.hidden) return;
    const it = selected.item, p = p2d.screenPos(it.label[0], it.label[1]);
    const w = $('pane2d').clientWidth, h = $('pane2d').clientHeight, half = pop.offsetWidth / 2 + 8;
    pop.style.left = Math.min(w - half, Math.max(half, p.x)) + 'px';
    pop.style.top = Math.min(h - 70, Math.max(30, p.y + (selected.kind === 'room' ? 44 : 4))) + 'px';
  }
  function closePop() { pop.hidden = true; }
  function select(kind, item) {
    selected = item ? { kind, item } : null;
    p2d.setSelected(kind === 'room' && item ? item.id : null);
    p2d.setSelectedZone(kind === 'zone' && item ? item.id : null);
    m3d && m3d.setSelected(kind === 'room' && item ? item.id : null);
    if (item) {
      popId.value = item.id; popId.classList.remove('bad'); popArea.classList.remove('bad'); popMsg.textContent = '';
      $('popAreaWrap').style.display = kind === 'room' ? '' : 'none';
      popArea.value = item.plotas ? lt(item.plotas) : '';
      popName.value = item.pavadinimas || '';
      if (!FUNKCIJOS[item.funkcija] && item.funkcija) { const o = document.createElement('option'); o.value = o.textContent = item.funkcija; popFn.appendChild(o); }
      popFn.value = item.funkcija || '';
      pop.hidden = false; placePop();
      popName.focus({ preventScroll: true }); popName.select();
    } else closePop();
    showInfo();
  }
  popName.oninput = () => {
    if (!selected) return;
    const it = selected.item;
    it.pavadinimas = popName.value.trim();
    it.tikra = true;                                   // pavadino vartotojas – nebe spėjimas
    (selected.kind === 'room' ? p2d.setRoomName : p2d.setZoneName)(it.id, it.pavadinimas);
    markDirty(); showInfo();
  };
  // Plotas: skaičius su kableliu arba tašku; tuščias – ploto nėra
  popArea.oninput = () => {
    if (!selected || selected.kind !== 'room') return;
    const raw = popArea.value.trim().replace(',', '.');
    const v = raw === '' ? null : Number(raw);
    const bad = v !== null && !(Number.isFinite(v) && v > 0 && v < 10000);
    popArea.classList.toggle('bad', bad);
    if (bad) return;
    selected.item.plotas = v === null ? null : Math.round(v * 100) / 100;
    p2d.setRoomArea(selected.item.id, selected.item.plotas);
    markDirty(); showTotals(); showInfo();
  };

  // Indeksas: keičiamas baigus rašyti (Enter arba išėjus iš laukelio), turi būti vienintelis toks.
  // Kartu pervadinamos šios patalpos zonos (K1a → K9a) ir nuorodos durų bei langų aprašuose.
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  function replaceRefs(oldId, newId) {
    const re = new RegExp(`(^|[^\\p{L}\\p{N}])${esc(oldId)}(?![\\p{L}\\p{N}])`, 'gu');
    for (const list of [plan.openings, plan.windows, plan.sliding])
      for (const o of list || []) if (typeof o.patalpa === 'string') o.patalpa = o.patalpa.replace(re, `$1${newId}`);
  }
  function commitId() {
    if (!selected) return true;
    const it = selected.item, kind = selected.kind, oldId = it.id, newId = popId.value.trim();
    if (newId === oldId) { popId.classList.remove('bad'); popMsg.textContent = ''; return true; }
    let msg = '';
    if (!/^[\p{L}\p{N}][\p{L}\p{N}._-]{0,7}$/u.test(newId)) msg = 'Indeksas: 1–8 raidės ar skaitmenys, be tarpų.';
    else if ([...M.rooms, ...M.zones].some(x => x !== it && x.id === newId)) msg = `Indeksas ${newId} jau naudojamas.`;
    popId.classList.toggle('bad', !!msg); popMsg.textContent = msg;
    if (msg) return false;
    it.id = newId;
    p2d.renameId(kind, oldId, newId);
    replaceRefs(oldId, newId);
    if (kind === 'room') {
      m3d && m3d.renameRoom(oldId, newId);
      for (const z of M.zones) {
        const m = z.id.startsWith(oldId) && /^\p{Ll}+$/u.test(z.id.slice(oldId.length)) ? newId + z.id.slice(oldId.length) : null;
        if (m && ![...M.rooms, ...M.zones].some(x => x !== z && x.id === m)) { const zo = z.id; z.id = m; p2d.renameId('zone', zo, m); replaceRefs(zo, m); }
      }
    }
    if ((plan.patvirtinta && Object.keys(plan.patvirtinta).length)) popMsg.textContent = 'Dėmesio: šis planas jau patvirtintas – senas indeksas gali būti likęs sprendimų apraše.';
    markDirty(); showInfo();
    return true;
  }
  popId.onchange = commitId;
  for (const inp of [popId, popArea]) inp.onkeydown = e => {
    if (e.key === 'Escape') { e.preventDefault(); closePop(); }
    if (e.key === 'Enter') { e.preventDefault(); if (inp !== popId || commitId()) closePop(); }
  };

  popFn.onchange = () => { if (selected) { selected.item.funkcija = popFn.value; selected.item.tikra = true; markDirty(); } };
  popName.onkeydown = e => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); closePop(); } };
  $('popOk').onclick = closePop;
  for (const ev of ['pointerdown', 'pointerup', 'wheel', 'click']) pop.addEventListener(ev, e => e.stopPropagation());

  // ---- baldai: pažymėti, tempti, sukti, keisti dydį, pridėti iš katalogo, šalinti, atšaukti
  let walls = M.solids.filter(s => s.wall);
  const fbar = $('fbar'), fId = $('fId'), fName = $('fName'), fW = $('fW'), fD = $('fD');
  let selF = null, dragStart = null;
  const undo = [];
  const fOf = key => plan.furniture[+key];
  const clashOf = f => f.type !== 'rug' && !(f.type === 'glb' && (f.h ?? 1) < 0.05) && clashes(bboxOf(f), walls);
  function items() { const a = allFurniture(M); for (const it of a) if (!it.kitchen) it.clash = clashOf(it.src); return a; }
  function refreshAll() {
    const a = items();
    p2d.setFurnitureItems(a); p2d.setSelectedFurn(selF);
    if (m3d) { m3d.setFurnitureItems(a); m3d.setSelectedFurn(selF); }
    renderSteps();
    renderShop();
  }
  function refreshOne(key) {
    const it = makeItem(fOf(key), +key); it.clash = clashOf(it.src);
    p2d.drawFurn(it); m3d && m3d.updateFurn(it);
  }
  const UK = ['furniture', 'openings', 'piers', 'columns', 'facade', 'sliding', 'rooms'];
  function snap() {
    undo.push(JSON.stringify({ p: Object.fromEntries(UK.map(k => [k, plan[k]])), w: wallsData.walls }));
    if (undo.length > 60) undo.shift();
  }
  function undoLast() {
    if (!undo.length) return;
    const s = JSON.parse(undo.pop());
    for (const k of UK) plan[k] = s.p[k];
    if (JSON.stringify(wallsData.walls) !== JSON.stringify(s.w)) wallsDirty = true;
    wallsData.walls = s.w;
    selF = null; selE = null;
    refreshStructure(); refreshAll(); showFbar(); showEbar(); markDirty();
  }

  // ---- plano taisymas: sienos, kolonos, durys, langai, fasado atkarpos
  let editOn = false, selE = null, dragE = null, raf3d = false;
  const ebar = $('ebar'), eId = $('eId'), eA = $('eA'), eB = $('eB');
  const ent = key => PV.find(plan, wallsData, key);
  function refreshStructure() {
    Object.assign(M, buildModel(plan, wallsData, data.trimatis)); setWallContext(M.solids.filter(s => s.wall));
    walls = M.solids.filter(s => s.wall);
    p2d.drawStructure(); p2d.drawRooms(); showTotals(); showInfo();
    p2d.setEditItems(editOn ? PV.entities(plan, wallsData) : [], selE);
    if (m3d && !raf3d) { raf3d = true; requestAnimationFrame(() => { raf3d = false; m3d.rebuildStructure(); }); }
  }
  const KINDS = { w: 'Siena', p: 'Pilonas', c: 'Kolona', f: 'Fasadas', s: 'Stumdomos durys', r: 'Patalpa' };
  function showEbar() {
    const e = editOn && selE ? ent(selE) : null;
    ebar.hidden = !e || !e.ref;
    if (ebar.hidden) return;
    const r = e.ref, k = e.k, door = k === 'o' && r.kind !== 'window', wall = k === 'w' || k === 'p';
    $('eKind').textContent = k === 'o' ? (door ? (r.kind === 'entrance' ? 'Įėjimo durys' : 'Durys') : 'Langas') : KINDS[k] + (k === 'f' ? (r.kind === 'wall' ? ' (siena)' : ' (stiklas)') : k === 'r' ? ` ${r.id} · ${lt(PV.polyArea(r.poly).toFixed(2))} m²` : '');
    for (const i of [eId, eA, eB]) i.classList.remove('bad');
    eId.hidden = k !== 'o'; eId.value = r.id || '';
    const sz = PV.sizeOf(e);
    $('eSize').hidden = !sz.length; $('eBw').hidden = sz.length < 2;
    $('eAl').textContent = wall ? 'ilgis' : k === 'c' ? 'spindulys' : 'plotis'; $('eBl').textContent = 'storis';
    if (sz.length) eA.value = lt(+sz[0].toFixed(2));
    if (sz.length > 1) eB.value = lt(+sz[1].toFixed(2));
    $('eDoor').hidden = $('eWin').hidden = k !== 'w';
    $('ePt').hidden = k !== 'r';
    $('eHinge').hidden = $('eSwing').hidden = !(door && r.leaf);
    $('eToDoor').hidden = k !== 's'; $('eToSlide').hidden = !(door && r.kind === 'door');
    $('eRot').hidden = !wall;
    $('eDel').hidden = k === 'f' || k === 's';
  }
  function selectEnt(key) { selE = key; p2d.setEditItems(PV.entities(plan, wallsData), selE); showEbar(); }
  function editAct(fn) {                    // vienas atšaukiamas plano pakeitimas; fn gali grąžinti naują pažymėjimą
    snap();
    const r = fn(selE ? ent(selE) : null);
    if (r !== undefined) selE = r;
    wallsDirty = true;
    refreshStructure(); refreshAll(); showEbar(); markDirty();
  }
  function removeEnt() {
    if (!selE) return;
    const e = ent(selE);
    if (e.k === 'f' || e.k === 's') return;
    if (e.k === 'r' && !confirm(`Pašalinti patalpą ${e.ref.id}?`)) return;
    editAct(() => { if (e.k === 'o') PV.removeOpening(plan, wallsData, e.i); else e.list.splice(e.i, 1); return null; });
  }
  function nudgeEnt(dx, dy) {
    editAct(e => {
      const st = { s: PV.clone(e.ref), lines: { xs: [], ys: [] }, att: e.k === 'o' ? PV.attached(e.ref, plan, wallsData) : null };
      PV.applyDrag(e, st, null, dx, dy);
    });
  }
  $('edit').onchange = ev => {
    editOn = ev.target.checked;
    if (editOn) {
      selectFurn(null); if (selected) select(null, null);
      if (+$('under').value < 0.05) { $('under').value = 0.45; p2d.setUnderlay(0.45); }
    } else selE = null;
    $('addWall').hidden = $('addRoom').hidden = $('scaleBtn').hidden = !editOn; $('addFurn').hidden = editOn;
    if (!editOn) endScale();
    p2d.setEdit(editOn);
    p2d.setEditItems(editOn ? PV.entities(plan, wallsData) : [], selE);
    showEbar();
  };
  $('addWall').onclick = () => { const [x, y] = p2d.viewCentre(); editAct(() => PV.addWall(wallsData, x, y)); };
  $('addRoom').onclick = () => { const [x, y] = p2d.viewCentre(); editAct(() => PV.addRoom(plan, x, y)); };
  $('ePt').onclick = () => editAct(e => { PV.addRoomPoint(e.ref); });

  // Mastelis: du taškai brėžinyje ir tikras atstumas tarp jų. Leidžiama tik kol planas tuščias – vėliau sienos nebeatitiktų.
  let scalePts = null;
  const hasGeometry = () => wallsData.walls.length || plan.rooms.length || plan.openings.length || plan.furniture.length || plan.columns.length || plan.facade.length;
  function endScale() { scalePts = null; $('sbar').hidden = true; p2d.cancelPick(); }
  $('scaleBtn').onclick = () => {
    $('sbar').hidden = false; $('sIn').hidden = true;
    if (hasGeometry()) { $('sMsg').textContent = 'Mastelį galima keisti tik tuščiame plane (kol nėra sienų, patalpų ir baldų).'; return; }
    selectEnt(null);
    $('sMsg').textContent = 'Spustelėkite du taškus brėžinyje, tarp kurių atstumą žinote (pvz. sienos galus su užrašytu matmeniu).';
    p2d.pickPoints(2, pts => { scalePts = pts; $('sMsg').textContent = 'Taškai pažymėti.'; $('sIn').hidden = false; $('sDist').value = ''; $('sDist').focus(); });
  };
  $('sCancel').onclick = endScale;
  $('sOk').onclick = async () => {
    const real = Number($('sDist').value.trim().replace(',', '.'));
    if (!scalePts || !(real > 0.05 && real < 200)) { $('sDist').style.borderColor = '#c22'; return; }
    const px = Math.hypot(scalePts[1][0] - scalePts[0][0], scalePts[1][1] - scalePts[0][1]) * wallsData.px_per_m;
    if (px < 5) { $('sMsg').textContent = 'Taškai per arti vienas kito – pažymėkite iš naujo.'; return; }
    wallsData.px_per_m = Math.round((px / real) * 1000) / 1000;
    wallsData.mastelis_tikras = true;
    wallsDirty = true; dirty = true;
    await save();
    if (!dirty) location.reload();           // brėžinio dydis metrais pasikeitė – planas perkraunamas
  };

  $('eDoor').onclick = () => editAct(e => PV.insertOpening(plan, wallsData, e.i, 'door') || undefined);
  $('eWin').onclick = () => editAct(e => PV.insertOpening(plan, wallsData, e.i, 'window') || undefined);
  $('eHinge').onclick = () => editAct(e => { PV.flipHinge(e.ref); });
  $('eSwing').onclick = () => editAct(e => { PV.flipSwing(e.ref); });
  $('eToDoor').onclick = () => editAct(e => PV.slidingToDoor(plan, wallsData, e.i));
  $('eToSlide').onclick = () => editAct(e => PV.doorToSliding(plan, e.i));
  $('eRot').onclick = () => editAct(e => { PV.rotateWall(e.ref); });
  $('eDel').onclick = removeEnt;
  eId.onchange = () => {
    if (!selE) return;
    const r = ent(selE).ref, v = eId.value.trim();
    const taken = v && [...plan.openings, ...plan.sliding, ...(plan.windows || [])].some(x => x !== r && x.id === v);
    const bad = (v && !/^[\p{L}\p{N}][\p{L}\p{N}._-]{0,7}$/u.test(v)) || taken;
    eId.classList.toggle('bad', !!bad); eId.title = taken ? `Indeksas ${v} jau naudojamas` : 'Indeksas';
    if (!bad) editAct(e => { if (v) e.ref.id = v; else delete e.ref.id; });
  };
  for (const inp of [eA, eB]) inp.onchange = () => {
    if (!selE) return;
    const num = i => Number(i.value.trim().replace(',', '.'));
    const e0 = ent(selE), a = num(eA), b = num(eB), two = e0.k === 'w' || e0.k === 'p';
    const okA = Number.isFinite(a) && a >= 0.03 && a <= 30, okB = !two || (Number.isFinite(b) && b >= 0.03 && b <= 30);
    eA.classList.toggle('bad', !okA); eB.classList.toggle('bad', !okB);
    if (!okA || !okB) return;
    editAct(e => {
      if (two) PV.setWallSize(e.ref, Math.max(a, b), Math.min(a, b));
      else if (e.k === 'c') e.ref.r = Math.round(a * 1000) / 1000;
      else if (e.k === 's') PV.setSlidingWidth(plan, wallsData, e.ref, a);
      else { const att = PV.attached(e.ref, plan, wallsData), s = PV.clone(e.ref); PV.slideOpening(e.ref, s, att, a - PV.sizeOf(e)[0], 'hi'); }
    });
  };
  for (const inp of [eId, eA, eB]) inp.onkeydown = e => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); inp.blur(); } };
  // Atstumai nuo baldo kraštų iki artimiausios sienos kiekviena kryptimi (tik sienos, kurios yra priešais baldo kraštą).
  const fmtLen = v => (v * 100 < 99.5 ? `${Math.round(v * 100)} cm` : `${lt(v.toFixed(2))} m`);
  function gapsOf(b) {
    const eps = 0.02, g = { L: null, R: null, T: null, B: null };
    const mid = (a0, a1, c0, c1) => {                      // kur brėžti liniją: per baldo vidurį, jei siena ten yra
      const lo = Math.max(a0, c0), hi = Math.min(a1, c1), c = (a0 + a1) / 2;
      return hi - lo < 0.03 ? null : (c >= lo && c <= hi ? c : (lo + hi) / 2);
    };
    const put = (k, d, a, bb) => { if (d > -eps && (!g[k] || d < g[k].d)) g[k] = { d: Math.max(0, d), a, b: bb }; };
    for (const w of [...walls, ...plan.openings.filter(o => o.kind === 'window')]) {   // langas – irgi siena
      const cy = mid(b.y0, b.y1, w.y0, w.y1), cx = mid(b.x0, b.x1, w.x0, w.x1);
      if (cy !== null) { put('L', b.x0 - w.x1, [w.x1, cy], [b.x0, cy]); put('R', w.x0 - b.x1, [b.x1, cy], [w.x0, cy]); }
      if (cx !== null) { put('T', b.y0 - w.y1, [cx, w.y1], [cx, b.y0]); put('B', w.y0 - b.y1, [cx, b.y1], [cx, w.y0]); }
    }
    return g;
  }
  const GAPS = { L: $('gL'), R: $('gR'), T: $('gT'), B: $('gB') };
  function showDims() {
    const f = selF !== null && !editOn ? fOf(selF) : null;
    if (!f) { p2d && p2d.setDims(null); return; }
    const b = bboxOf(f), g = gapsOf(b);
    for (const k in GAPS) { GAPS[k].disabled = !g[k]; GAPS[k].classList.remove('bad'); if (document.activeElement !== GAPS[k]) GAPS[k].value = g[k] ? Math.round(g[k].d * 100) : ''; }
    p2d.setDims({ box: b, size: `${fmtLen(b.x1 - b.x0)} × ${fmtLen(b.y1 - b.y0)}`,
      gaps: Object.values(g).filter(q => q && q.d > 0.004).map(q => ({ a: q.a, b: q.b, label: fmtLen(q.d) })) });
  }
  const eurF = v => lt((+v).toFixed(2)).replace(',00', '') + ' €';
  function prekeOk(f) {                    // ar baldo matmenys tebeatitinka prekės (bet kuria kryptimi)
    const p = f.preke; if (!p || !isRect(f)) return true;
    const w = f.x1 - f.x0, d = f.y1 - f.y0, eq = (a, b) => Math.abs(a - b) < 0.006;
    return ((eq(w, p.w) && eq(d, p.d)) || (eq(w, p.d) && eq(d, p.w))) && (f.h === undefined || !p.h || eq(f.h, p.h));
  }
  function showPreke(f) {
    const el = $('fPreke'), p = f && f.preke;
    el.hidden = !p; if (!p) return;
    el.replaceChildren();
    const b = document.createElement('b'); b.textContent = `${p.brand} ${p.name}`;
    const a = document.createElement('a'); a.href = p.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'parduotuvėje ↗';
    el.append(b, ` · ${p.desc} · kodas ${p.article} · ${eurF(p.price)} · `, a);
    if (!prekeOk(f)) { const w = document.createElement('span'); w.className = 'warn'; w.textContent = ` ⚠ matmenys pakeisti (prekės: ${Math.round(p.w * 100)} × ${Math.round(p.d * 100)}${p.h ? ' × ' + Math.round(p.h * 100) : ''} cm)`; el.append(w); }
    el.title = `Kaina ir matmenys tikrinti ${p.tikrinta || ''}; gali keistis.`;
  }
  function renderShop() {                  // pirkinių sąrašas: prekės iš plano, sugrupuotos pagal kodą
    const g = new Map();
    for (const f of plan.furniture) if (f.preke) { const q = g.get(f.preke.article) || { p: f.preke, n: 0, ids: [] }; q.n++; if (f.id) q.ids.push(f.id); g.set(f.preke.article, q); }
    const n = [...g.values()].reduce((s, q) => s + q.n, 0);
    $('shopBtn').textContent = `Pirkiniai (${n})`; $('shopBtn').dataset.n = n;
    $('shopBtn').hidden = step !== 4 || !n;
    if (!n) $('shop').hidden = true;
    if ($('shop').hidden) return;
    const tb = $('shopRows'); tb.replaceChildren();
    let sum = 0;
    for (const q of g.values()) {
      const tr = document.createElement('tr'), td = t => { const c = document.createElement('td'); c.textContent = t; tr.appendChild(c); return c; };
      sum += q.n * q.p.price;
      td(q.ids.join(', '));
      const c = td(''); const b = document.createElement('b'); b.textContent = q.p.name; const sm = document.createElement('small');
      sm.textContent = `${Math.round(q.p.w * 100)} × ${Math.round(q.p.d * 100)}${q.p.h ? ' × ' + Math.round(q.p.h * 100) : ''} cm · kodas ${q.p.article}`;
      c.append(b, ' ' + q.p.desc, document.createElement('br'), sm);
      td(`${q.n} × ${eurF(q.p.price)}`).className = 'num'; td(eurF(q.n * q.p.price)).className = 'num';
      const l = td(''); const a = document.createElement('a'); a.href = q.p.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = 'Žiūrėti ↗'; l.appendChild(a);
      tb.appendChild(tr);
    }
    $('shopSum').textContent = eurF(sum);
    const d = [...g.values()].map(q => q.p.tikrinta).filter(Boolean).sort()[0];
    $('shopNote').textContent = `Kainos ir matmenys tikrinti ${d || '–'} ikea.com/lt; kainos ir asortimentas keičiasi – prieš perkant patikrinkite nuorodoje. Pristatymas, čiužiniai ir priedai neįskaičiuoti. Nesame susiję su IKEA.`;
    $('shop').dataset.text = [...g.values()].map(q => `${q.n} × ${q.p.brand} ${q.p.name} ${q.p.desc} (${q.p.article}) – ${eurF(q.n * q.p.price)} – ${q.p.url}`).join('\n') + `\nIš viso: ${eurF(sum)}`;
  }
  $('shopBtn').onclick = () => { $('shop').hidden = !$('shop').hidden; renderShop(); };
  $('shopClose').onclick = () => { $('shop').hidden = true; };
  $('shopCopy').onclick = async () => { try { await navigator.clipboard.writeText($('shop').dataset.text || ''); $('shopCopy').textContent = 'Nukopijuota'; } catch { $('shopCopy').textContent = 'Nepavyko'; } setTimeout(() => { $('shopCopy').textContent = 'Kopijuoti sąrašą'; }, 1500); };
  for (const ev of ['pointerdown', 'pointerup', 'wheel', 'click']) $('shop').addEventListener(ev, e => e.stopPropagation());
  function showFbar() {
    const f = selF !== null ? fOf(selF) : null;
    fbar.hidden = !f;
    showDims();
    if (!f) return;
    $('fHW').style.display = f.h !== undefined ? '' : 'none';
    if (f.h !== undefined) { $('fH').classList.remove('bad'); $('fH').value = lt(+(+f.h).toFixed(2)); }
    for (const i of [fId, fW, fD]) i.classList.remove('bad');
    fId.value = f.id || ''; fName.value = f.pavadinimas || '';
    showPreke(f);
    $('fSize').style.display = isRect(f) ? '' : 'none';
    if (isRect(f)) { fW.value = lt(+(f.x1 - f.x0).toFixed(2)); fD.value = lt(+(f.y1 - f.y0).toFixed(2)); }
  }
  function selectFurn(key) {
    if (key !== null && selected) select(null, null);
    selF = key;
    p2d.setSelectedFurn(key); m3d && m3d.setSelectedFurn(key);
    showFbar();
  }
  function act(fn) {                       // vienas atšaukiamas veiksmas su pažymėtu baldu
    if (selF === null) return;
    snap(); fn(fOf(selF)); refreshOne(selF); showFbar(); markDirty();
  }
  function removeSel() {
    if (selF === null) return;
    snap(); plan.furniture.splice(+selF, 1); selF = null; refreshAll(); showFbar(); markDirty();
  }
  function addFurn(f) {
    snap(); plan.furniture.push(f); selF = String(plan.furniture.length - 1);
    if (selected) select(null, null);
    refreshAll(); showFbar(); markDirty();
  }
  function duplicateSel() {
    if (selF === null) return;
    const src = fOf(selF), f = JSON.parse(JSON.stringify(src));
    moveTo(f, posOf(src), 0.3, 0.3);
    if (src.id) f.id = nextId(plan);
    addFurn(f);
  }
  $('fRot').onclick = () => act(rotateCW);
  $('fDup').onclick = duplicateSel;
  $('fDel').onclick = removeSel;
  fName.onfocus = () => { if (selF !== null) snap(); };
  fName.oninput = () => { if (selF === null) return; fOf(selF).pavadinimas = fName.value.trim(); fOf(selF).tikra = true; markDirty(); };
  fId.onchange = () => {
    if (selF === null) return;
    const f = fOf(selF), v = fId.value.trim();
    const taken = v && [...plan.furniture, plan.kitchen || {}].some(x => x !== f && x.id === v);
    const bad = (v && !/^[\p{L}\p{N}][\p{L}\p{N}._-]{0,7}$/u.test(v)) || taken;
    fId.classList.toggle('bad', !!bad); fId.title = taken ? `Indeksas ${v} jau naudojamas` : 'Indeksas';
    if (bad) return;
    act(x => { if (v) x.id = v; else delete x.id; });
  };
  for (const inp of [fW, fD]) inp.onchange = () => {
    if (selF === null) return;
    const num = i => Number(i.value.trim().replace(',', '.'));
    const w = num(fW), d = num(fD), ok = v => Number.isFinite(v) && v >= 0.05 && v <= 12;
    fW.classList.toggle('bad', !ok(w)); fD.classList.toggle('bad', !ok(d));
    if (ok(w) && ok(d)) act(f => resize(f, w, d));
  };
  $('fH').onchange = () => {
    if (selF === null) return;
    const h = Number($('fH').value.trim().replace(',', '.')), ok = Number.isFinite(h) && h >= 0.01 && h <= 4;
    $('fH').classList.toggle('bad', !ok);
    if (ok) act(f => { f.h = Math.round(h * 1000) / 1000; });
  };
  for (const k in GAPS) GAPS[k].onchange = () => {         // įrašytas atstumas → baldas pastumiamas tiksliai tiek nuo sienos
    if (selF === null) return;
    const v = Number(GAPS[k].value.trim().replace(',', '.')) / 100, cur = gapsOf(bboxOf(fOf(selF)))[k];
    const ok = cur && Number.isFinite(v) && v >= 0 && v <= 30;
    GAPS[k].classList.toggle('bad', !ok);
    if (!ok) return;
    const dd = v - cur.d, [dx, dy] = { L: [dd, 0], R: [-dd, 0], T: [0, dd], B: [0, -dd] }[k];
    GAPS[k].blur();
    act(f => moveTo(f, posOf(f), dx, dy));
  };
  for (const inp of [fId, fName, fW, fD, $('fH'), ...Object.values(GAPS)]) inp.onkeydown = e => { if (e.key === 'Enter' || e.key === 'Escape') { e.preventDefault(); inp.blur(); } };
  const addSel = $('addFurn');
  const modelIndex = await fetch(MODELIAI + 'index.json').then(r => (r.ok ? r.json() : {})).catch(() => ({}));
  // prekių katalogas: tikri gaminių matmenys, kodai, kainos ir nuorodos (katalogas-prekes.json)
  const PK = await fetch('katalogas-prekes.json').then(r => (r.ok ? r.json() : null)).catch(() => null) || { prekes: [] };
  const r3p = v => Math.round(v * 1000) / 1000, cm = v => Math.round(v * 100);
  const eur = v => lt(v.toFixed(2)).replace(',00', '') + ' €';
  const prekes = PK.prekes.map(p => ({
    label: `${p.name} – ${p.desc} · ${cm(p.w)} × ${cm(p.d)}${p.h ? ' × ' + cm(p.h) : ''} cm · ${eur(p.price)}`,
    pavadinimas: `${p.name} ${p.desc.split(',')[0].toLowerCase()}`,
    make: (x, y) => {
      const preke = { brand: p.brand, name: p.name, desc: p.desc, article: p.article, price: p.price, url: p.url, w: p.w, d: p.d, h: p.h, tikrinta: PK.tikrinta };
      if (p.type === 'chair') return { type: 'chair', at: [r3p(x), r3p(y)], ...p.extra, preke };
      const f = { x0: r3p(x - p.w / 2), y0: r3p(y - p.d / 2), x1: r3p(x + p.w / 2), y1: r3p(y + p.d / 2), type: p.type, ...p.extra, preke };
      if (p.h && (p.type === 'console' || p.type === 'wardrobe')) f.h = p.h;
      return f;
    },
  }));
  const katalogas = [...KATALOGAS, ...prekes, ...kenneyCatalog(modelIndex)];
  const grp = (label, from, to) => {
    if (to <= from) return;
    const g = document.createElement('optgroup'); g.label = label;
    for (let i = from; i < to; i++) { const o = document.createElement('option'); o.value = i; o.textContent = katalogas[i].label; g.appendChild(o); }
    addSel.appendChild(g);
  };
  const nP = KATALOGAS.length + prekes.length;
  grp('Paprasti tūriai', 0, KATALOGAS.length); grp(`IKEA prekės (tikrinta ${PK.tikrinta || '–'})`, KATALOGAS.length, nP); grp('Modeliai (Kenney, CC0)', nP, katalogas.length);
  addSel.onchange = () => {
    const k = katalogas[+addSel.value]; addSel.value = '';
    if (!k) return;
    const [x, y] = p2d.viewCentre(), f = k.make(x, y);
    f.id = nextId(plan); f.pavadinimas = k.pavadinimas || k.label; f.tikra = true;
    addFurn(f); addSel.blur();
  };
  window.addEventListener('keydown', e => {
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    const mod = e.metaKey || e.ctrlKey;
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); undoLast(); return; }
    if (editOn) {
      if (!selE) return;
      const st = e.shiftKey ? 0.01 : 0.05;
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
      if (d) { e.preventDefault(); nudgeEnt(d[0] * st, d[1] * st); }
      else if (!mod && e.key.toLowerCase() === 'r' && /^[wp]/.test(selE)) { e.preventDefault(); editAct(x => { PV.rotateWall(x.ref); }); }
      else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeEnt(); }
      else if (e.key === 'Escape') selectEnt(null);
      return;
    }
    if (selF === null) return;
    const step = e.shiftKey ? 0.01 : 0.05;
    const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (dir) { e.preventDefault(); act(f => moveTo(f, posOf(f), dir[0] * step, dir[1] * step)); }
    else if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); duplicateSel(); }
    else if (!mod && e.key.toLowerCase() === 'r') { e.preventDefault(); act(rotateCW); }
    else if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeSel(); }
    else if (e.key === 'Escape') selectFurn(null);
  });

  const cb = {
    onHover: id => { p2d && p2d.setHover(id); m3d && m3d.setHover(id); },
    onEditDown: key => { if (key !== selE) selectEnt(key); dragE = null; },
    onEditDrag: (key, handle, dx, dy) => {
      const e = ent(key);
      if (!dragE) {
        snap();
        dragE = { s: PV.clone(e.ref), lines: PV.snapLines(plan, wallsData, e.ref), att: e.k === 'o' ? PV.attached(e.ref, plan, wallsData) : null };
      }
      PV.applyDrag(e, dragE, handle, dx, dy);
      wallsDirty = true;
      refreshStructure(); showEbar();
    },
    onEditUp: (key, moved) => { if (moved && dragE) { refreshAll(); markDirty(); } dragE = null; },
    onFurnDown: key => { if (selF !== key) selectFurn(key); dragStart = null; },
    onFurnDrag: (key, dx, dy) => {
      const f = fOf(key);
      if (!dragStart) { snap(); dragStart = { pos: posOf(f), bb: bboxOf(f) }; }
      const b = dragStart.bb;
      const [sx, sy] = snapToWalls({ x0: b.x0 + dx, y0: b.y0 + dy, x1: b.x1 + dx, y1: b.y1 + dy }, walls);
      moveTo(f, dragStart.pos, dx + sx, dy + sy);
      refreshOne(key); showDims();
    },
    onFurnUp: (key, moved) => { if (moved && dragStart) markDirty(); dragStart = null; },
    onSelect: id => {
      if (selF !== null) { selectFurn(null); return; }      // spustelėjus šalia – tik nuimamas baldo pažymėjimas
      const same = selected && selected.kind === 'room' && selected.item.id === id && !pop.hidden;
      select('room', id && !same ? M.rooms.find(x => x.id === id) : null);
    },
    onZone: id => { if (selF !== null) selectFurn(null); select('zone', M.zones.find(x => x.id === id)); },
    onView: placePop,
  };

  p2d = createPlan2D($('p2d'), M, root, cb);
  // kol buto kontūras neatsektas (planas dar braižomas), brėžinys rodomas po apačia
  if (!M.outline.length && M.image) { $('under').value = 0.8; p2d.setUnderlay(0.8); }
  p2d.setFurnitureItems(items());
  new ResizeObserver(placePop).observe($('pane2d'));
  $('idx').onchange = e => p2d.setIndices(e.target.checked);
  // Pristatymo vaizdas ir 2D atsisiuntimas
  const presentInfo = () => ({ title: data.aukstoPavadinimas || root, sub: (data.aukstoPavadinimas ? root : 'ButoPlanai').toUpperCase() + ` / v${version}` });
  $('present').onchange = e => p2d.setPresent(e.target.checked, presentInfo());
  $('p2dPng').onclick = () => p2d.exportPng(`${current.replace('@', '-')}-${$('present').checked ? 'pristatymas' : 'planas'}-v${version}.png`).catch(err => showError(err.message));
  $('under').oninput = e => p2d.setUnderlay(+e.target.value);
  $('fit2d').onclick = () => p2d.fit();
  showInfo();

  let THREE;
  try { THREE = await loadThree(); }
  catch (e) { return showError('Nepavyko įkelti three.js (nėra vietinės kopijos ir interneto).'); }
  const GLTFLoader = await loadGLTF();
  try { m3d = createModel3D(THREE, $('p3d'), M, cb, { GLTFLoader, modelIndex, modelBase: MODELIAI }); }
  catch (e) { console.error(e); return showError('3D modelio klaida: ' + e.message); }
  m3d.setFurnitureItems(items());

  const views = $('views');
  for (const name of Object.keys(VIEWS)) {
    const b = document.createElement('button');
    b.textContent = name; b.title = name === 'Viršus' ? 'Iš viršaus' : `Žiūrėti iš ${name} kampo`;
    b.onclick = () => { m3d.goView(name); for (const x of views.children) x.classList.toggle('on', x === b); };
    if (name === 'PV') b.classList.add('on');
    views.appendChild(b);
  }
  for (const b of $('walls').children) b.onclick = () => {
    m3d.setWalls(b.dataset.m);
    for (const x of $('walls').children) x.classList.toggle('on', x === b);
  };
  $('cut').oninput = e => { m3d.setCutHeight(+e.target.value); $('cutv').textContent = lt((+e.target.value).toFixed(2)) + ' m'; };
  $('furn').onchange = e => { m3d.setFurniture(e.target.checked); p2d.setFurniture(e.target.checked); };
  $('fit3d').onclick = () => m3d.fit();

  // ---- stilius ir 3D kadro išsaugojimas į projekto 03-3d/
  function setStyleUI(name) {
    m3d.setStyle(name);
    for (const b of $('style').children) b.classList.toggle('on', b.dataset.s === m3d.style);
  }
  for (const b of $('style').children) b.onclick = () => setStyleUI(b.dataset.s);
  let shooting = false;
  async function saveShot() {
    if (shooting) return;
    shooting = true; shotMsg = 'Saugoma…'; renderSteps();
    try {
      selectFurn(null); if (selected) select(null, null); m3d.setHover(null);
      const url = m3d.snapshot();
      const r = await fetch(`/api/vaizdas/${encodeURIComponent(current)}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'X-ButoPlanai': '1' },
        body: JSON.stringify({ zyma: `${data.aukstas ? data.aukstas + '-' : ''}${m3d.style}-v${version}`, duomenys: url.slice(url.indexOf(',') + 1) }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.klaida || r.status);
      vaizdai = j.vaizdai;
      // tas pats kadras iškart ir atsisiunčiamas (kaip 2D „⤓ PNG“) – projekto aplanke lieka kopija
      const dla = document.createElement('a');
      const burl = URL.createObjectURL(await (await fetch(url)).blob());   // blob, ne data: adresas – dideliam PNG patikimiau
      dla.href = burl; dla.download = `${root}-${j.failas.split('/').pop()}`;
      document.body.appendChild(dla); dla.click(); dla.remove();
      setTimeout(() => URL.revokeObjectURL(burl), 10000);
      shotMsg = `Atsisiųsta ir išsaugota projekte: <a href="/failai/${encodeURIComponent(root)}/${j.failas}" target="_blank">${j.failas}</a>${dirty ? ' <span class="warn">(kadre – dar neišsaugoti plano pakeitimai)</span>' : ''}`;
    } catch (e) { shotMsg = `<span class="warn">Vaizdo išsaugoti nepavyko: ${e.message}</span>`; }
    shooting = false; renderSteps();
  }
  $('shot').onclick = saveShot;

  // ---- žingsnių juosta: nuo brėžinio iki išsaugoto spalvoto 3D vaizdo
  const nOpen = () => plan.openings.length + plan.sliding.length;
  const STEPS = [
    { t: 'Brėžinys', done: () => !!M.image,
      hint: () => (M.image ? 'Brėžinys įkeltas ir rodomas po planu (slankiklis „Brėžinys“ apačioje).' : 'Šis projektas neturi brėžinio paveikslėlio.')
        + (wallsData.image_originalas ? ' <b>Nuotrauka ištiesinta</b> (originalas liko 01-planas/).' : '')
        + (M.image && !hasGeometry() ? ' Jei tai nuotrauka ir sienos pasvirusios – ištiesinkite prieš nustatydami mastelį.<button data-a="tiesinti" class="sec">Ištiesinti nuotrauką</button>' : '')
        + (traceMsg ? ` ${traceMsg}` : '')
        + '<button class="sec" data-a="naujas">＋ Naujas butas</button>' },
    { t: 'Mastelis', done: () => wallsData.mastelis_tikras !== false,
      hint: () => wallsData.mastelis_tikras === false
        ? (afterStraighten && traceMsg ? traceMsg + ' ' : '') + '<span class="warn">Mastelis dar nenustatytas.</span> Spauskite <b>Mastelis</b> ir pažymėkite brėžinyje du taškus, tarp kurių atstumą žinote.<button data-a="mastelis">Mastelis</button>'
        : `Mastelis: ${lt(wallsData.px_per_m)} brėžinio taškų viename metre.` + (hasGeometry() ? ' Keisti galima tik tuščiame plane.' : '<button class="sec" data-a="mastelis">Keisti</button>') },
    { t: 'Sienos ir patalpos', done: () => wallsData.walls.length > 0 && plan.rooms.length > 0,
      hint: () => `Sienų: <b>${wallsData.walls.length}</b>, patalpų: <b>${plan.rooms.length}</b>, durų ir langų: <b>${nOpen()}</b>. ` + (wallsData.walls.length && plan.rooms.length
        ? 'Taisykite ant brėžinio: tempkite sienas, patalpų kampus, duris ir langus; pažymėjus sieną – ＋ Durys, ＋ Langas.'
        : 'Spauskite <b>Atsekti automatiškai</b> – programa pati suras sienas, duris ir patalpas; tada pataisykite, kas ne taip (arba braižykite patys: ＋ Patalpa, ＋ Siena).')
        + `<button class="${wallsData.walls.length && plan.rooms.length ? 'sec' : ''}" data-a="atsekti">Atsekti automatiškai</button>` + (traceMsg ? ` ${traceMsg}` : '') },
    { t: 'Pavadinimai', done: () => plan.rooms.length > 0 && unknownCount() === 0,
      hint: () => !plan.rooms.length ? 'Patalpų dar nėra – grįžkite į 3 žingsnį.'
        : 'Spustelėkite patalpą plane ir įrašykite pavadinimą bei paskirtį (nuo paskirties priklauso grindų danga 3D vaizde).' + (unknownCount() ? ` <span class="warn">Nepavadinta: ${unknownCount()}</span>` : ' Visos patalpos pavadintos.') },
    { t: 'Baldai', done: () => plan.furniture.length > 0 || !!plan.kitchen,
      hint: () => `Baldų: <b>${plan.furniture.length}</b>. Pridėkite iš sąrašo <b>＋ Baldas…</b>, tempkite plane, R – sukti, Delete – šalinti. Šis žingsnis neprivalomas.` },
    { t: '3D vaizdas', done: () => plan.rooms.length > 0 && (seen3d || vaizdai.length > 0),
      hint: () => 'Sukite modelį pele, rinkitės kampą (PV, PR, ŠR, ŠV, Viršus) ir sienų pjūvį. Stilius – <b>Maketas</b> arba <b>Spalvotas</b>.<button data-a="shot">⤓ Išsaugoti šį vaizdą</button>' + (shotMsg ? ` ${shotMsg}` : '') },
    { t: 'Išsaugoti', done: () => !dirty && vaizdai.length > 0,
      hint: () => (dirty ? '<span class="warn">Plane yra neišsaugotų pakeitimų.</span><button data-a="save">Išsaugoti planą</button>' : `Planas išsaugotas (v${version}).`)
        + '<button class="' + (dirty ? 'sec' : '') + '" data-a="shot">⤓ Išsaugoti 3D vaizdą</button>'
        + (shotMsg ? ` ${shotMsg}` : '')
        + (vaizdai.length ? ` · Vaizdai (${vaizdai.length}): ` + vaizdai.slice(-4).map(f => `<a href="/failai/${encodeURIComponent(root)}/${f}" target="_blank">${f.replace('03-3d/', '')}</a>`).join(', ') : ' · Vaizdų dar nėra.') },
  ];
  let traceMsg = '';
  async function autoTrace() {
    if (wallsData.mastelis_tikras === false) { traceMsg = '<span class="warn">Pirma nustatykite mastelį (2 žingsnis).</span>'; return renderSteps(); }
    if (dirty) { traceMsg = '<span class="warn">Pirma išsaugokite pakeitimus.</span>'; return renderSteps(); }
    if (hasGeometry() && !confirm('Automatinis atsekimas pakeis dabartines sienas, patalpas, duris ir langus (baldai liks). Dabartinė versija lieka versijų aplanke. Tęsti?')) return;
    traceMsg = 'Atsekama…'; renderSteps();
    try {
      const r = await fetch(`/api/atsekti/${encodeURIComponent(current)}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-ButoPlanai': '1' }, body: '{}' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.klaida || r.status);
      sessionStorage.setItem('atsekta', `Atsekta: patalpų ${j.patalpos}, sienų dalių ${j.sienos}, durų ir langų ${j.angos} (v${j.versija}). Patikrinkite ir pataisykite – tai spėjimas.`);
      location.reload();
    } catch (e) { traceMsg = `<span class="warn">Atsekti nepavyko: ${e.message}</span>`; renderSteps(); }
  }
  async function straighten() {
    if (dirty) { traceMsg = '<span class="warn">Pirma išsaugokite pakeitimus.</span>'; return renderSteps(); }
    traceMsg = 'Tiesinama…'; renderSteps();
    try {
      const r = await fetch(`/api/istiesinti/${encodeURIComponent(current)}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-ButoPlanai': '1' }, body: '{}' });
      const j = await r.json();
      if (!r.ok) throw new Error(j.klaida || r.status);
      sessionStorage.setItem('istiesinta', `Ištiesinta (kraštinės buvo pasvirusios ${j.vertikales.map(v => lt(v) + '°').join(' ir ')}). Dabar iš naujo nustatykite mastelį.`);
      location.reload();
    } catch (e) { traceMsg = `<span class="warn">Ištiesinti nepavyko: ${e.message}</span>`; renderSteps(); }
  }
  let afterStraighten = false;
  if (sessionStorage.getItem('istiesinta')) { traceMsg = sessionStorage.getItem('istiesinta'); sessionStorage.removeItem('istiesinta'); afterStraighten = true; }
  if (sessionStorage.getItem('atsekta')) { traceMsg = sessionStorage.getItem('atsekta'); sessionStorage.removeItem('atsekta'); }
  const ACTS = { atsekti: autoTrace, tiesinti: straighten, naujas: () => $('newBtn').click(), mastelis: () => $('scaleBtn').click(), save, shot: saveShot, next: () => setStep(step + 1) };
  const nav = $('steps'), hintEl = $('stepHint');
  STEPS.forEach((st, i) => {
    if (i) { const a = document.createElement('span'); a.className = 'arr'; a.textContent = '›'; nav.appendChild(a); }
    const b = document.createElement('button');
    b.innerHTML = `<span class="n">${i + 1}</span>${st.t}`;
    b.onclick = () => setStep(i);
    nav.appendChild(b); st.el = b;
  });
  renderSteps = () => {
    STEPS.forEach((st, i) => {
      const d = st.done();
      st.el.className = (i === step ? 'on ' : '') + (d ? 'done' : i < step ? 'todo' : '');
      st.el.firstChild.textContent = d ? '✓' : i + 1;
      st.el.title = d ? 'Padaryta' : 'Dar nepadaryta';
    });
    hintEl.innerHTML = `<b>${step + 1}. ${STEPS[step].t}.</b> <span>${STEPS[step].hint()}</span>` + (step < STEPS.length - 1 ? '<button class="sec" data-a="next" style="margin-left:auto">Toliau ›</button>' : '');
    for (const b of hintEl.querySelectorAll('button[data-a]')) b.onclick = ACTS[b.dataset.a];
  };
  function setStep(n) {
    step = Math.max(0, Math.min(STEPS.length - 1, n));
    const ed = step === 1 || step === 2;         // mastelis ir plano taisymas vyksta taisymo režime
    if ($('edit').checked !== ed) { $('edit').checked = ed; $('edit').onchange({ target: $('edit') }); }
    $('scaleBtn').hidden = step !== 1;
    $('addRoom').hidden = $('addWall').hidden = step !== 2;
    $('addFurn').hidden = step !== 4;
    $('shopBtn').hidden = step !== 4 || !+($('shopBtn').dataset.n || 0); if (step !== 4) $('shop').hidden = true;
    $('shot').hidden = step < 5;
    if (step !== 1) endScale();
    if (step >= 5 && !seen3d) { seen3d = true; setStyleUI('spalvotas'); }
    renderSteps();
    STEPS[step].el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  const first = STEPS.slice(0, 5).findIndex(x => !x.done());
  setStep(afterStraighten ? 1 : traceMsg ? 2 : first < 0 ? 5 : first);
}

main().catch(e => { console.error(e); showError('Klaida: ' + e.message); });
