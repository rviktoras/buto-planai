// 3D modelis naršyklėje (three.js): baltas maketas su juodomis briaunomis ir nupjautomis sienomis.
import { meshSolids } from './sienos.js';
import { allFurniture } from './baldai.js';

const DEG = Math.PI / 180;
export const VIEWS = {
  PV: { az: -45 * DEG, el: 38 * DEG }, PR: { az: 45 * DEG, el: 38 * DEG },
  ŠR: { az: 135 * DEG, el: 38 * DEG }, ŠV: { az: -135 * DEG, el: 38 * DEG },
  Viršus: { az: 0, el: 89.9 * DEG },
};

export function createModel3D(THREE, canvas, M, cb = {}, opts = {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf4f4f2);
  const root = new THREE.Group();
  root.position.set(-M.centre[0], 0, -M.centre[1]);
  scene.add(root);

  const hemi = new THREE.HemisphereLight(0xffffff, 0xd8d8d8, 1.9);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffffff, 1.5);
  sun.position.set(-6, 10, 4);
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.03;
  scene.add(sun); scene.add(sun.target);

  // ---- stilius: 'maketas' (baltas su juodomis briaunomis) arba 'spalvotas' (grindys, baldai, šešėliai)
  let style = 'maketas';
  const colour = () => style === 'spalvotas';
  const tex = {};
  function canvasTex(key, sizeM, px, draw) {
    if (tex[key]) return tex[key];
    const c = document.createElement('canvas'); c.width = c.height = px;
    draw(c.getContext('2d'), px);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1 / sizeM, 1 / sizeM);      // grindų UV = metrai
    t.anisotropy = 8;
    return (tex[key] = t);
  }
  const rnd = (i => () => { i = (i * 1664525 + 1013904223) >>> 0; return i / 4294967296; })(7);
  function planks(g, px, n, base, seam) {      // lentos išilgai x, n eilių per plytelę
    const h = px / n;
    for (let r = 0; r < n; r++) {
      let x = -rnd() * px * 0.5;
      while (x < px) {
        const len = px * (0.45 + rnd() * 0.35), k = (rnd() - 0.5) * 22;
        g.fillStyle = `rgb(${base[0] + k | 0},${base[1] + k | 0},${base[2] + k * 0.8 | 0})`;
        g.fillRect(x, r * h, len, h);
        g.fillStyle = seam; g.fillRect(x + len - 1, r * h, 1.5, h);
        x += len;
      }
      g.fillStyle = seam; g.fillRect(0, r * h, px, 1.2);
    }
  }
  const floorTex = fn => {
    if (fn === 'sanmazgas') return canvasTex('tile', 1.2, 256, (g, px) => {
      g.fillStyle = '#e6e3dd'; g.fillRect(0, 0, px, px);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#e9e6e0' : '#e2dfd8'; g.fillRect(i * px / 2 + 2, j * px / 2 + 2, px / 2 - 4, px / 2 - 4); }
      g.strokeStyle = '#bdb9b1'; g.lineWidth = 3;
      for (const v of [0, px / 2]) { g.strokeRect(v, -5, 0.01, px + 10); g.strokeRect(-5, v, px + 10, 0.01); }
    });
    if (fn === 'terasa') return canvasTex('deck', 1.4, 512, (g, px) => planks(g, px, 10, [168, 138, 104], '#6f5a44'));
    return canvasTex('wood', 2.4, 1024, (g, px) => planks(g, px, 14, [206, 170, 126], '#a8875f'));
  };
  // baldų spalvos pagal tipą (spalvotame stiliuje)
  const FURN_COL = {
    sofa: 0x7f95a6, chair: 0x59616b, bed: 0xe4dccf, rug: 0xcdbfa8, dining_table: 0xb0845a, coffee_table: 0xa67c52,
    console: 0xb0845a, nightstand: 0xb0845a, wardrobe: 0xd8cfc0, vanity: 0xf2f0ec, bathtub: 0xfbfbfa, shower: 0xfbfbfa,
    toilet: 0xfbfbfa, washer: 0xe9e9e7, plant: 0x5f8f5a, pendant: 0x2e2e2e, kitchen: 0x6d7f74,
  };
  const colMats = new Map();
  const colMat = hex => {
    if (!colMats.has(hex)) colMats.set(hex, new THREE.MeshLambertMaterial({ color: hex, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
    return colMats.get(hex);
  };
  const lighter = hex => { const c = new THREE.Color(hex).lerp(new THREE.Color(0xffffff), 0.35); return c.getHex(); };

  const off = { polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 };
  const mat = {
    wall: new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide, ...off }),
    top: new THREE.MeshBasicMaterial({ color: 0x2b2b2b, side: THREE.DoubleSide, ...off }),
    line: new THREE.LineBasicMaterial({ color: 0x141414 }),
    lineSoft: new THREE.LineBasicMaterial({ color: 0x555555 }),
    slab: new THREE.MeshLambertMaterial({ color: 0xdcdcd8, side: THREE.DoubleSide, ...off }),
    terrace: new THREE.MeshLambertMaterial({ color: 0xe6e6e2, side: THREE.DoubleSide, ...off }),
    furn: new THREE.MeshLambertMaterial({ color: 0xf6f6f4, side: THREE.DoubleSide, ...off }),
    rug: new THREE.MeshLambertMaterial({ color: 0xe9e9e6, side: THREE.DoubleSide, ...off }),
    glass: new THREE.MeshBasicMaterial({ color: 0x8fa3b3, transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false }),
  };

  const shapeOf = poly => new THREE.Shape(poly.map(p => new THREE.Vector2(p[0], p[1])));
  const edges = (geo, m = mat.line, angle = 30) => new THREE.LineSegments(new THREE.EdgesGeometry(geo, angle), m);

  // Perdanga ir grindys
  if (M.outline.length) {
    const g = new THREE.ExtrudeGeometry(shapeOf(M.outline), { depth: 0.18, bevelEnabled: false });
    g.rotateX(Math.PI / 2);
    const slab = new THREE.Mesh(g, mat.slab);
    slab.position.y = -0.004;
    slab.add(edges(g, mat.lineSoft));
    root.add(slab);
  }
  const roomMeshes = new Map();
  const floorGroup = new THREE.Group();
  root.add(floorGroup);
  function buildFloors() {
  floorGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  floorGroup.clear(); roomMeshes.clear();
  for (const r of M.rooms) {
    const terrace = r.funkcija === 'terasa';
    let g;
    if (terrace) { g = new THREE.ExtrudeGeometry(shapeOf(r.poly), { depth: 0.14, bevelEnabled: false }); }
    else g = new THREE.ShapeGeometry(shapeOf(r.poly));
    g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, terrace && !colour() ? mat.terrace.clone() : new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide, ...off, map: colour() ? floorTex(r.funkcija) : null }));
    m.position.y = terrace ? -0.04 : 0.001;
    if (terrace) m.add(edges(g, mat.lineSoft));
    m.userData = { roomId: r.id, base: m.material.color.getHex(), terrace };
    floorGroup.add(m);
    roomMeshes.set(r.id, m);
  }
  }
  buildFloors();
  if (M.balcony && M.balcony.rail) {
    const pts = [];
    const rail = M.balcony.rail;
    for (let i = 0; i < rail.length - 1; i++) {
      const a = rail[i], b = rail[i + 1];
      for (const h of [-0.04, 1.05]) pts.push(a[0], h, a[1], b[0], h, b[1]);
      pts.push(a[0], -0.04, a[1], a[0], 1.05, a[1], b[0], -0.04, b[1], b[0], 1.05, b[1]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    root.add(new THREE.LineSegments(g, mat.lineSoft));
  }

  // Sienos (perstatomos, kai keičiasi pjūvio aukščiai)
  const wallGroup = new THREE.Group();
  root.add(wallGroup);
  function rebuildWalls(cuts) {
    for (const c of [...wallGroup.children]) { c.geometry.dispose(); wallGroup.remove(c); }
    const r = meshSolids(M.solids, cls => cuts[cls.key] ?? M.H);
    const mk = (arr, material) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(arr, 3));
      g.computeVertexNormals();
      wallGroup.add(new THREE.Mesh(g, material));
    };
    if (r.sides.length) mk(r.sides, mat.wall);
    if (r.tops.length) mk(r.tops, mat.top);
    if (r.lines.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(r.lines, 3));
      wallGroup.add(new THREE.LineSegments(g, mat.line));
    }
  }

  // Dalys, kurių aukštis keičiamas masteliu: įstrižos sienos, stiklai, varčios, kolonos
  const dyn = [];
  const dynGroup = new THREE.Group();
  root.add(dynGroup);
  const segMesh = (a, b, thick, material, lineMat) => {
    const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
    const g = new THREE.BoxGeometry(len, 1, thick);
    g.translate(0, 0.5, 0);
    const m = new THREE.Mesh(g, material);
    m.position.set((a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2);
    m.rotation.y = -Math.atan2(dy, dx);
    if (lineMat) m.add(edges(g, lineMat));
    dynGroup.add(m);
    return m;
  };
  function buildDyn() {
  dynGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  dynGroup.clear(); dyn.length = 0;
  for (const s of M.slanted) dyn.push({ mesh: segMesh(s.a, s.b, s.thick, mat.wall, mat.line), z0: s.z0, z1: s.z1, key: s.cls.key, darkTop: !s.head });
  for (const g of M.glass) dyn.push({ mesh: segMesh(g.a, g.b, 0.03, mat.glass, mat.lineSoft), z0: g.z0, z1: g.z1, key: g.cls.key });
  for (const l of M.leaves) dyn.push({ mesh: segMesh(l.a, l.b, 0.04, mat.furn, mat.line), z0: l.z0, z1: l.z1, key: l.cls.key });
  for (const c of M.columns) {
    const g = new THREE.CylinderGeometry(c.r, c.r, 1, 32);
    g.translate(0, 0.5, 0);
    const m = new THREE.Mesh(g, mat.wall);
    m.position.set(c.at[0], 0, c.at[1]);
    m.add(edges(g, mat.line, 40));
    const cap = new THREE.Mesh(new THREE.CircleGeometry(c.r, 32).rotateX(-Math.PI / 2).translate(0, 1.0005, 0), mat.top);
    m.add(cap);
    dynGroup.add(m);
    dyn.push({ mesh: m, z0: c.z0, z1: c.z1, key: c.cls.key });
  }
  for (const d of dyn) {
    if (!d.darkTop) continue;
    const p = d.mesh.geometry.parameters;
    const cap = new THREE.Mesh(new THREE.PlaneGeometry(p.width, p.depth).rotateX(-Math.PI / 2).translate(0, 1.0005, 0), mat.top);
    d.mesh.add(cap);
  }
  }
  buildDyn();
  function applyDyn(cuts) {
    for (const d of dyn) {
      const h = Math.min(d.z1, cuts[d.key] ?? M.H) - d.z0;
      d.mesh.visible = h > 0.03;
      d.mesh.position.y = d.z0;
      d.mesh.scale.y = Math.max(h, 0.001);
    }
  }

  let dirty = true;
  // Baldai: kiekvienas – atskira grupė, kad pastūmus būtų perstatomas tik jis
  const furnGroup = new THREE.Group();
  root.add(furnGroup);
  const furnMap = new Map(), furnItems = new Map();
  let selFurn = null;
  const matSel = new THREE.MeshLambertMaterial({ color: 0xc9dcee, side: THREE.DoubleSide, ...off });
  function clearGroup(g) {
    g.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); });
    g.clear();
  }
  // GLB modeliai (vendor/): kraunami vieną kartą, geometrija bendra visoms kopijoms
  const glbCache = new Map();     // vardas → { meshes:[{geo, edges, matrix, glass}] } | Promise | null (nepavyko)
  const FACE_ANG = { '+y': 0, '+x': Math.PI / 2, '-y': Math.PI, '-x': -Math.PI / 2 };
  function loadGlb(name) {
    if (glbCache.has(name)) return glbCache.get(name);
    if (!opts.GLTFLoader || !opts.modelIndex || !opts.modelIndex[name]) { glbCache.set(name, null); return null; }
    const p = new Promise(res => new opts.GLTFLoader().load(`${opts.modelBase}${encodeURIComponent(name)}.glb`, res, undefined, () => res(null)))
      .then(gltf => {
        if (!gltf) { glbCache.set(name, null); return null; }
        gltf.scene.updateMatrixWorld(true);
        const meshes = [];
        gltf.scene.traverse(o => {
          if (!o.isMesh) return;
          o.geometry.userData.shared = true;
          const eg = new THREE.EdgesGeometry(o.geometry, 30); eg.userData.shared = true;
          const m0 = Array.isArray(o.material) ? o.material[0] : o.material;
          meshes.push({ geo: o.geometry, edges: eg, matrix: o.matrixWorld.clone(), col: m0 && m0.color ? m0.color.getHex() : 0xdddddd, glass: !!m0 && (m0.transparent || /glass/i.test(m0.name || '')) });
        });
        const rec = { meshes };
        glbCache.set(name, rec);
        return rec;
      });
    glbCache.set(name, p);
    return p;
  }
  function glbObject(f, rec, sel) {
    const b = opts.modelIndex[f.glb], face = f.face || '+y', side = face === '+x' || face === '-x';
    const W = side ? f.y1 - f.y0 : f.x1 - f.x0, D = side ? f.x1 - f.x0 : f.y1 - f.y0;
    const g = new THREE.Group();
    g.position.set((f.x0 + f.x1) / 2, 0, (f.y0 + f.y1) / 2);
    g.rotation.y = FACE_ANG[face] ?? 0;
    g.scale.set(W / Math.max(b.w, 1e-3), (f.h ?? 0.8) / Math.max(b.h, 1e-3), D / Math.max(b.d, 1e-3));
    const inner = new THREE.Group();
    inner.position.set(-(b.min[0] + b.max[0]) / 2, -b.min[1], -(b.min[2] + b.max[2]) / 2);
    g.add(inner);
    for (const m of rec.meshes) {
      const mesh = new THREE.Mesh(m.geo, m.glass ? mat.glass : sel ? matSel : colour() ? colMat(m.col) : mat.furn);
      mesh.matrixAutoUpdate = false; mesh.matrix.copy(m.matrix);
      mesh.add(new THREE.LineSegments(m.edges, m.glass ? mat.lineSoft : mat.line));
      inner.add(mesh);
    }
    return g;
  }
  function buildFurn(it) {
    let gi = furnMap.get(it.key);
    if (!gi) { gi = new THREE.Group(); furnMap.set(it.key, gi); furnGroup.add(gi); }
    clearGroup(gi);
    furnItems.set(it.key, it);
    const sel = it.key === selFurn;
    if (it.src && it.src.type === 'glb') {
      const rec = loadGlb(it.src.glb);
      if (rec && rec.then) rec.then(() => { if (furnItems.get(it.key) === it) buildFurn(it); });
      else if (rec) { gi.add(glbObject(it.src, rec, sel)); dirty = true; return; }
    }
    for (const p of it.parts) {
      if (p.mark) continue;
      let g, m;
      const base = colour() ? FURN_COL[it.kitchen ? 'kitchen' : it.src && it.src.type] ?? 0xd9d4cb : null;
      const solid = sel ? matSel : base !== null ? colMat(base) : mat.furn;
      const soft = sel ? matSel : base !== null ? colMat(it.src && it.src.type === 'rug' ? base : lighter(base)) : mat.rug;
      if (p.t === 'box') {
        g = new THREE.BoxGeometry(p.x1 - p.x0, Math.max(p.z1 - p.z0, 0.002), p.y1 - p.y0);
        m = new THREE.Mesh(g, p.glass ? mat.glass : p.flat || p.inner ? soft : solid);
        m.position.set((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, (p.y0 + p.y1) / 2);
        if (!p.inner) m.add(edges(g, p.glass || p.flat ? mat.lineSoft : mat.line));
      } else if (p.t === 'cyl') {
        g = new THREE.CylinderGeometry(p.r, p.r, p.z1 - p.z0, 28);
        m = new THREE.Mesh(g, solid);
        m.position.set(p.x, (p.z0 + p.z1) / 2, p.y);
        m.add(edges(g, mat.line, 40));
      } else {
        g = new THREE.IcosahedronGeometry(p.r, 1);
        m = new THREE.Mesh(g, solid);
        m.position.set(p.x, p.z, p.y);
        m.add(edges(g, mat.lineSoft, 1));
      }
      gi.add(m);
    }
    dirty = true;
  }
  function setFurnitureItems(items) {
    for (const g of furnMap.values()) { clearGroup(g); furnGroup.remove(g); }
    furnMap.clear(); furnItems.clear();
    for (const it of items) buildFurn(it);
  }

  setFurnitureItems(allFurniture(M));

  // Kamera
  // Kai buto kontūro dar nėra (naujas projektas), M.bbox yra visas brėžinio lapas –
  // tada vaizdas taikomas pagal jau nubraižytas patalpas ir sienas.
  let fitZoom = 1;
  const fitTarget = new THREE.Vector3(0, 0.6, 0);
  function calcFit() {
    let b = M.bbox;
    if (!M.outline.length) {
      const pts = [...M.rooms.flatMap(r => r.poly || []),
        ...M.solids.filter(w => w.x0 !== undefined).flatMap(w => [[w.x0, w.y0], [w.x1, w.y1]])];
      if (pts.length) {
        const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
        b = { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
      }
    }
    fitZoom = Math.max(2, Math.hypot(b.x1 - b.x0, b.y1 - b.y0) * 0.5);
    fitTarget.set((b.x0 + b.x1) / 2 - M.centre[0], 0.6, (b.y0 + b.y1) / 2 - M.centre[1]);
  }
  calcFit();
  const BASE = { wall: 0xffffff, top: 0x2b2b2b, line: 0x141414, lineSoft: 0x555555, slab: 0xdcdcd8, furn: 0xf6f6f4, rug: 0xe9e9e6, bg: 0xf4f4f2 };
  const COL = { wall: 0xf4efe6, top: 0x5a534c, line: 0x4a443e, lineSoft: 0x8d867d, slab: 0xc9c2b6, furn: 0xe8e2d8, rug: 0xd9cfbf, bg: 0xeef1f3 };
  function placeSun() {
    const r = fitZoom * 1.5;
    sun.target.position.copy(fitTarget);
    // spalvotame stiliuje šviesa seka kamerą (iš kairės viršaus), kad į žiūrovą atsuktos sienos neliktų šešėlyje
    const az = colour() ? st.az - 0.95 : -0.94;
    sun.position.set(fitTarget.x + Math.sin(az) * r, r * 1.5 + 4, fitTarget.z + Math.cos(az) * r);
    const c = sun.shadow.camera;
    c.left = -r; c.right = r; c.top = r; c.bottom = -r; c.near = 0.5; c.far = r * 5 + 20;
    c.updateProjectionMatrix();
  }
  function setStyle(sName) {
    style = sName === 'spalvotas' ? 'spalvotas' : 'maketas';
    const P = colour() ? COL : BASE;
    for (const k of ['wall', 'top', 'line', 'lineSoft', 'slab', 'furn', 'rug']) mat[k].color.setHex(P[k]);
    scene.background.setHex(P.bg);
    sun.castShadow = colour();
    hemi.intensity = colour() ? 1.55 : 1.9; sun.intensity = colour() ? 2.3 : 1.5;
    placeSun();
    buildFloors(); paintRooms();
    setFurnitureItems([...furnItems.values()]);
    dirty = true;
  }
  const st = { az: VIEWS.PV.az, el: VIEWS.PV.el, zoom: fitZoom, target: fitTarget.clone(), walls: 'auto', cutH: 1.2 };
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 400);
  let W = 1, Hh = 1;

  function placeCamera() {
    const ce = Math.cos(st.el);
    camera.position.set(st.target.x + Math.sin(st.az) * ce * 120, st.target.y + Math.sin(st.el) * 120, st.target.z + Math.cos(st.az) * ce * 120);
    camera.up.set(0, 1, 0);
    camera.lookAt(st.target);
    const asp = W / Hh;
    // telpa ir siaurame lange
    const z = asp >= 1 ? st.zoom : st.zoom / asp;
    camera.left = -z * asp; camera.right = z * asp; camera.top = z; camera.bottom = -z;
    camera.updateProjectionMatrix();
  }

  // Pjūvio aukščiai kiekvienai sienų klasei
  function targetCuts() {
    const t = {};
    const d = [Math.sin(st.az), Math.cos(st.az)];
    for (const c of M.classes) {
      let h = M.H;
      if (st.walls === 'cut') h = st.cutH;
      else if (st.walls === 'auto') {
        if (c.n) h = st.el < 72 * DEG && c.n[0] * d[0] + c.n[1] * d[1] > 0.2 ? 0.1 : M.H;
        else h = st.cutH;
      }
      t[c.key] = h;
    }
    return t;
  }
  let cuts = targetCuts();
  rebuildWalls(cuts); applyDyn(cuts);

  function stepCuts() {
    const t = targetCuts();
    let changed = false, settling = false;
    for (const k in t) {
      const cur = cuts[k] ?? M.H, diff = t[k] - cur;
      if (Math.abs(diff) < 0.004) { if (cur !== t[k]) { cuts[k] = t[k]; changed = true; } }
      else { cuts[k] = cur + diff * 0.28; changed = true; settling = true; }
    }
    if (changed) { rebuildWalls(cuts); applyDyn(cuts); }
    return settling;
  }

  // Sklandus perėjimas tarp vaizdų
  let anim = null;
  function goView(name) {
    const v = VIEWS[name];
    if (!v) return;
    let daz = v.az - st.az;
    daz = ((daz + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
    anim = { t0: performance.now(), dur: 650, az0: st.az, az1: st.az + daz, el0: st.el, el1: v.el, z0: st.zoom, tx: st.target.clone() };
    dirty = true;
  }

  function frame() {
    requestAnimationFrame(frame);
    if (anim) {
      const u = Math.min(1, (performance.now() - anim.t0) / anim.dur), e = u * u * (3 - 2 * u);
      st.az = anim.az0 + (anim.az1 - anim.az0) * e;
      st.el = anim.el0 + (anim.el1 - anim.el0) * e;
      st.zoom = anim.z0 + (fitZoom - anim.z0) * e;
      st.target.lerpVectors(anim.tx, fitTarget, e);
      if (u >= 1) anim = null;
      dirty = true;
    }
    if (!dirty) return;
    dirty = false;
    if (stepCuts()) dirty = true;
    draw();
  }

  function draw() {
    if (colour()) placeSun();
    if (colour()) root.traverse(o => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = !o.material.transparent && !o.userData.roomId; } });
    placeCamera();
    renderer.render(scene, camera);
  }
  // Esamas kadras kaip PNG (data URL), ilgoji kraštinė ~px taškų; pažymėjimai turi būti nuimti kvietėjo.
  function snapshot(px = 2400) {
    const pr = renderer.getPixelRatio();
    renderer.setPixelRatio(Math.min(4, Math.max(1, px / Math.max(W, Hh))));
    renderer.setSize(W, Hh, false);
    draw();
    const url = canvas.toDataURL('image/png');
    renderer.setPixelRatio(pr); renderer.setSize(W, Hh, false);
    dirty = true;
    return url;
  }

  function resize() {
    const r = canvas.parentElement.getBoundingClientRect();
    W = Math.max(50, Math.floor(r.width)); Hh = Math.max(50, Math.floor(r.height));
    renderer.setSize(W, Hh, false);
    canvas.style.width = W + 'px'; canvas.style.height = Hh + 'px';
    dirty = true;
  }
  new ResizeObserver(resize).observe(canvas.parentElement);
  resize();

  // Valdymas pele: tempti – sukti; Shift arba dešinys – stumti; ratukas – mastelis
  let drag = null, moved = false;
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  canvas.addEventListener('pointerdown', ev => {
    drag = { x: ev.clientX, y: ev.clientY, pan: ev.shiftKey || ev.button === 2 };
    moved = false; anim = null;
    canvas.setPointerCapture(ev.pointerId);
  });
  canvas.addEventListener('pointermove', ev => {
    if (!drag) { hover(ev); return; }
    const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 3) moved = true;
    drag.x = ev.clientX; drag.y = ev.clientY;
    if (drag.pan) {
      const k = (camera.top - camera.bottom) / Hh;
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
      st.target.addScaledVector(right, -dx * k).addScaledVector(up, dy * k);
    } else {
      st.az -= dx * 0.008;
      st.el = Math.min(89.9 * DEG, Math.max(8 * DEG, st.el + dy * 0.006));
    }
    dirty = true;
  });
  canvas.addEventListener('pointerup', ev => {
    if (drag && !moved) { const id = pick(ev); cb.onSelect && cb.onSelect(id); }
    drag = null;
  });
  canvas.addEventListener('pointerleave', () => cb.onHover && cb.onHover(null));
  canvas.addEventListener('wheel', ev => {
    ev.preventDefault();
    st.zoom = Math.min(fitZoom * 3, Math.max(fitZoom / 10, st.zoom * Math.exp(ev.deltaY * 0.0015)));
    dirty = true;
  }, { passive: false });

  const ray = new THREE.Raycaster();
  function pick(ev) {
    const r = canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), camera);
    const hits = ray.intersectObjects(floorGroup.children, false);
    // terasa – tik jei nepataikyta į kambarį
    const room = hits.find(h => roomMeshes.get(h.object.userData.roomId) && !h.object.userData.terrace);
    return room ? room.object.userData.roomId : null;
  }
  let lastHover = null;
  function hover(ev) {
    const id = pick(ev);
    if (id !== lastHover) { lastHover = id; cb.onHover && cb.onHover(id); }
  }

  let hoverId = null, selId = null;
  function paintRooms() {
    for (const [id, m] of roomMeshes) m.material.color.setHex(id === selId ? 0xc9dcee : id === hoverId ? 0xe6eef6 : m.userData.base);
    dirty = true;
  }

  frame();
  return {
    goView,
    setWalls(mode) { st.walls = mode; dirty = true; },
    setCutHeight(h) { st.cutH = h; dirty = true; },
    setStyle, snapshot, get style() { return style; },
    setFurniture(on) { furnGroup.visible = on; dirty = true; },
    // planas pataisytas (M atnaujintas vietoje): perstatomos sienos, stiklai, varčios, kolonos
    rebuildStructure() { buildFloors(); buildDyn(); rebuildWalls(cuts); applyDyn(cuts); paintRooms(); calcFit(); placeSun(); dirty = true; },
    setFurnitureItems, updateFurn: buildFurn,
    setSelectedFurn(key) {
      const prev = selFurn; selFurn = key;
      for (const k of new Set([prev, key])) if (furnItems.has(k)) buildFurn(furnItems.get(k));
      dirty = true;
    },
    setHover(id) { hoverId = id; paintRooms(); },
    setSelected(id) { selId = id; paintRooms(); },
    renameRoom(oldId, newId) {
      const m = roomMeshes.get(oldId);
      if (!m) return;
      roomMeshes.delete(oldId); roomMeshes.set(newId, m); m.userData.roomId = newId;
      if (selId === oldId) selId = newId;
      if (hoverId === oldId) hoverId = newId;
    },
    fit() { anim = { t0: performance.now(), dur: 400, az0: st.az, az1: st.az, el0: st.el, el1: st.el, z0: st.zoom, tx: st.target.clone() }; },
    state: st,
  };
}
