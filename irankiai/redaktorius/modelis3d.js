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
  const FIN = { concrete: 'garazas', tile: 'sanmazgas', sauna: 'pirtis' };   // trimatis.json grindų danga → tekstūra
  const floorTex = fn => {
    if (fn === 'sanmazgas') return canvasTex('tile', 1.2, 256, (g, px) => {
      g.fillStyle = '#e6e3dd'; g.fillRect(0, 0, px, px);
      for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? '#e9e6e0' : '#e2dfd8'; g.fillRect(i * px / 2 + 2, j * px / 2 + 2, px / 2 - 4, px / 2 - 4); }
      g.strokeStyle = '#bdb9b1'; g.lineWidth = 3;
      for (const v of [0, px / 2]) { g.strokeRect(v, -5, 0.01, px + 10); g.strokeRect(-5, v, px + 10, 0.01); }
    });
    if (fn === 'garazas' || fn === 'technine' || fn === 'sandelis') return canvasTex('concrete', 2, 256, (g, px) => {
      g.fillStyle = '#c9c7c1'; g.fillRect(0, 0, px, px);
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rnd() > 0.5 ? 255 : 90},${rnd() > 0.5 ? 255 : 90},${rnd() > 0.5 ? 250 : 85},.05)`; g.fillRect(rnd() * px, rnd() * px, 2 + rnd() * 5, 2 + rnd() * 5); }
    });
    if (fn === 'pirtis') return canvasTex('sauna', 1.4, 512, (g, px) => planks(g, px, 10, [222, 190, 142], '#b99a6c'));
    if (fn === 'terasa') return canvasTex('deck', 1.4, 512, (g, px) => planks(g, px, 10, [168, 138, 104], '#6f5a44'));
    // parketas „eglute“: lentelės 1×4 langelių, laiptuotas raštas; plytelė kartojasi kas 16 langelių, pasukta 45°
    const t = canvasTex('wood', 1.5, 1024, (g, px) => {
      const N = 16, n = 4, c = px / N, md = (a, b) => ((a % b) + b) % b;
      const id = (x, y) => { const d = md(x - y, 2 * n); return d < n ? `h${md(y, N)}_${md(x - d, N)}` : `v${md(x, N)}_${md(y - (2 * n - 1 - d), N)}`; };
      const tint = k => { let h = 0; for (const ch of k) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return ((h % 1000) / 1000 - 0.5) * 30; };
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        const k = tint(id(x, y));
        g.fillStyle = `rgb(${205 + k | 0},${163 + k | 0},${112 + k * 0.8 | 0})`;
        g.fillRect(x * c, y * c, c + 0.5, c + 0.5);
      }
      g.fillStyle = 'rgba(120,84,48,.55)';
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
        if (id(x, y) !== id(x + 1, y)) g.fillRect((x + 1) * c - 0.8, y * c, 1.6, c);
        if (id(x, y) !== id(x, y + 1)) g.fillRect(x * c, (y + 1) * c - 0.8, c, 1.6);
      }
    });
    t.rotation = Math.PI / 4;
    return t;
  };
  // baldų spalvos pagal tipą (spalvotame stiliuje)
  const FURN_COL = {
    pit: 0x77756f, sofa: 0x7f95a6, chair: 0x59616b, bed: 0xe4dccf, rug: 0xcdbfa8, dining_table: 0xb0845a, coffee_table: 0xa67c52,
    console: 0xb0845a, nightstand: 0xb0845a, wardrobe: 0xd8cfc0, vanity: 0xf2f0ec, bathtub: 0xfbfbfa, shower: 0xfbfbfa,
    toilet: 0xfbfbfa, washer: 0xe9e9e7, plant: 0x5f8f5a, pendant: 0x2e2e2e, kitchen: 0x6d7f74,
  };
  // baldo dalių spalvos pagal raktą (dalies laukas c) – šviesi mediena, lininė patalynė, žalsvi užtiesalai
  const PART_COL = {
    wood: 0xcfae80, woodD: 0xa98860, woodDk: 0x5e4a3a, pine: 0xdfc38e, cab: 0xd9c4a0, white: 0xf5f2ec, linen: 0xfaf7f0, pillow: 0xf0ebe0, blanket: 0xb3c0a3, rose: 0xd9a999,
    fabric: 0xe7e0d3, fabricD: 0xd3cabb, dark: 0x30302e, metal: 0xc3c6c6, ceramic: 0xfdfdfb, water: 0xdce8e8, stone: 0x8e8b85, green: 0x6f9a66,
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

  // Angos grindyse: laiptų angos perdangoje (trimatis.json) ir apžiūros duobės (baldas „pit“)
  const inPoly = (x, y, poly) => {
    let c = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i], [xj, yj] = poly[j];
      if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const floorHoles = () => [...(M.holes || []), ...(M.furniture || []).filter(f => f.type === 'pit' && f.x0 !== undefined)];
  function shapeWithHoles(poly) {
    const sh = shapeOf(poly);
    const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]), e = 0.012;
    for (const h of floorHoles()) {   // anga apkarpoma iki kontūro ribų; įdedama, jei visi kampai kontūro viduje
      const x0 = Math.max(h.x0, Math.min(...xs) + e), x1 = Math.min(h.x1, Math.max(...xs) - e);
      const y0 = Math.max(h.y0, Math.min(...ys) + e), y1 = Math.min(h.y1, Math.max(...ys) - e);
      if (x1 - x0 < 0.05 || y1 - y0 < 0.05) continue;
      if (![[x0, y0], [x1, y0], [x1, y1], [x0, y1]].every(p => inPoly(p[0], p[1], poly))) continue;
      sh.holes.push(new THREE.Path([[x0, y0], [x0, y1], [x1, y1], [x1, y0]].map(p => new THREE.Vector2(p[0], p[1]))));
    }
    return sh;
  }
  // Perdanga ir grindys
  const roomMeshes = new Map();
  const floorGroup = new THREE.Group();
  root.add(floorGroup);
  function buildFloors() {
  floorGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); });
  floorGroup.clear(); roomMeshes.clear();
  if (M.outline.length) {
    const g = new THREE.ExtrudeGeometry(shapeWithHoles(M.outline), { depth: 0.18, bevelEnabled: false });
    g.rotateX(Math.PI / 2);
    const slab = new THREE.Mesh(g, mat.slab);
    slab.position.y = -0.004;
    slab.add(edges(g, mat.lineSoft));
    floorGroup.add(slab);
  }
  for (const r of M.rooms) {
    const terrace = r.funkcija === 'terasa';
    let g;
    if (terrace) { g = new THREE.ExtrudeGeometry(shapeOf(r.poly), { depth: 0.14, bevelEnabled: false }); }
    else g = new THREE.ShapeGeometry(shapeWithHoles(r.poly));
    g.rotateX(Math.PI / 2);
    const m = new THREE.Mesh(g, terrace && !colour() ? mat.terrace.clone() : new THREE.MeshLambertMaterial({ color: 0xffffff, side: THREE.DoubleSide, ...off, map: colour() ? floorTex(FIN[(M.finishes || {})[r.funkcija] ?? (M.finishes || {})['*']] || r.funkcija) : null }));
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

  // Laiptai ir aikštelės (atžymos – nuo šio aukšto grindų; dalis gali būti žemiau grindų, matoma pro angą)
  const stairGroup = new THREE.Group();
  root.add(stairGroup);
  const stairMat = { oak: new THREE.MeshLambertMaterial({ color: 0xc9a06a, ...off }), concrete: new THREE.MeshLambertMaterial({ color: 0xb9b9b4, ...off }) };
  function buildStairs() {
    stairGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    stairGroup.clear();
    const add = (x0, x1, y0, y1, z0, z1, kind) => {
      const g = new THREE.BoxGeometry(Math.abs(x1 - x0), Math.max(z1 - z0, 0.002), Math.abs(y1 - y0));
      const m = new THREE.Mesh(g, colour() ? stairMat[kind] || stairMat.concrete : mat.furn);
      m.position.set((x0 + x1) / 2, (z0 + z1) / 2, (y0 + y1) / 2);
      m.castShadow = m.receiveShadow = true;
      m.add(edges(g, mat.lineSoft));
      stairGroup.add(m);
    };
    for (const s of M.stairs3d || []) {
      const n = s.steps || 10, up = s.up || '+y', ax = up[1], sg = up[0] === '+' ? 1 : -1;
      const [a0, a1] = ax === 'x' ? [s.x0, s.x1] : [s.y0, s.y1];
      const lo = sg > 0 ? a0 : a1, hi = sg > 0 ? a1 : a0, r = (s.z1 - s.z0) / n, t = (hi - lo) / n;
      for (let k = 0; k < n; k++) {
        const p0 = lo + k * t, p1 = lo + (k + 1) * t, zt = s.z0 + (k + 1) * r, zb = s.pilnaviduriai ? s.z0 : Math.max(s.z0, zt - 2 * r);
        if (ax === 'x') add(p0, p1, s.y0, s.y1, zb, zt, s.medziaga); else add(s.x0, s.x1, p0, p1, zb, zt, s.medziaga);
      }
    }
    for (const p of M.landings || []) add(p.x0, p.x1, p.y0, p.y1, p.z - 0.15, p.z, 'concrete');
  }
  buildStairs();

  // Nuožulnios lubos (M.slopes: po dvi linijas {y, h} kiekvienam šlaitui): lubų aukštis ties plano y
  const slopePairs = () => {
    const out = [];
    for (let i = 0; i + 1 < M.slopes.length; i += 2) {
      const a = M.slopes[i], b = M.slopes[i + 1];
      if (Math.abs(a.h - b.h) > 1e-3) out.push({ y: a.y, h: a.h, k: (b.h - a.h) / (b.y - a.y) });
    }
    return out;
  };
  const ceilAt = y => { let h = Infinity; for (const p of slopePairs()) h = Math.min(h, p.h + (y - p.y) * p.k); return Math.max(h, 0); };
  const underSlope = arr => { if (!M.slopes.length) return arr; for (let i = 0; i < arr.length; i += 3) arr[i + 1] = Math.min(arr[i + 1], ceilAt(arr[i + 2])); return arr; };

  // Sienos (perstatomos, kai keičiasi pjūvio aukščiai)
  const wallGroup = new THREE.Group();
  root.add(wallGroup);
  function rebuildWalls(cuts) {
    for (const c of [...wallGroup.children]) { c.geometry.dispose(); wallGroup.remove(c); }
    const r = meshSolids(M.solids, cls => cuts[cls.key] ?? M.H, M.slopes.map(s => s.y));
    underSlope(r.sides); underSlope(r.tops); underSlope(r.lines);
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
      const h = Math.min(d.z1, cuts[d.key] ?? M.H, M.slopes.length ? ceilAt(d.mesh.position.z) : Infinity) - d.z0;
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
  let bulk = false;
  function buildFurn(it) {
    let gi = furnMap.get(it.key);
    if (!gi) { gi = new THREE.Group(); furnMap.set(it.key, gi); furnGroup.add(gi); }
    clearGroup(gi);
    furnItems.set(it.key, it);
    if (it.src && it.src.type === 'pit' && !bulk) { buildFloors(); paintRooms(); }   // duobė pastumta – anga grindyse kartu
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
      const own = !sel && colour() && p.c && PART_COL[p.c] !== undefined ? colMat(PART_COL[p.c]) : null;   // dalies spalva pagal raktą
      if (p.t === 'box') {
        const w = p.x1 - p.x0, d = p.y1 - p.y0, h = Math.max(p.z1 - p.z0, 0.002), r = Math.min(p.rr || 0, w / 2 - 0.002, d / 2 - 0.002);
        if (r > 0.004) {     // suapvalinta dalis (pagalvė, čiužinys, vonia): apvalintas kontūras, ištemptas į aukštį su nuožula
          const sh = new THREE.Shape(), bv = Math.min(0.02, h / 3, r * 0.6);
          const a = w / 2 - bv, b = d / 2 - bv, rr = Math.max(r - bv, 0.002);
          sh.moveTo(-a + rr, -b); sh.lineTo(a - rr, -b); sh.absarc(a - rr, -b + rr, rr, -Math.PI / 2, 0);
          sh.lineTo(a, b - rr); sh.absarc(a - rr, b - rr, rr, 0, Math.PI / 2);
          sh.lineTo(-a + rr, b); sh.absarc(-a + rr, b - rr, rr, Math.PI / 2, Math.PI);
          sh.lineTo(-a, -b + rr); sh.absarc(-a + rr, -b + rr, rr, Math.PI, Math.PI * 1.5);
          g = new THREE.ExtrudeGeometry(sh, { depth: h - 2 * bv, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 2, curveSegments: 6 });
          g.rotateX(-Math.PI / 2); g.translate(0, -h / 2 + bv, 0);
        } else g = new THREE.BoxGeometry(w, h, d);
        m = new THREE.Mesh(g, p.glass ? mat.glass : own || (p.flat || p.inner ? soft : solid));
        m.position.set((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2, (p.y0 + p.y1) / 2);
        if (!p.inner && !(p.soft && colour())) m.add(edges(g, p.glass || p.flat || colour() ? mat.lineSoft : mat.line, r > 0.004 ? 50 : 30));
      } else if (p.t === 'cyl') {
        g = new THREE.CylinderGeometry(p.r, p.r, p.z1 - p.z0, 28);
        m = new THREE.Mesh(g, own || solid);
        m.position.set(p.x, (p.z0 + p.z1) / 2, p.y);
        m.add(edges(g, mat.line, 40));
      } else {
        g = new THREE.IcosahedronGeometry(p.r, 1);
        m = new THREE.Mesh(g, own || solid);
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
    bulk = true;
    for (const it of items) buildFurn(it);
    bulk = false;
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
  const COL = { wall: 0xf6f2ea, top: 0xe9e4d9, line: 0x8c8477, lineSoft: 0xb5ad9f, slab: 0xd8d2c6, furn: 0xe8e2d8, rug: 0xddd6c8, bg: 0xdfe7dc };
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
    buildFloors(); paintRooms(); buildStairs();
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
    rebuildStructure() { buildFloors(); buildStairs(); buildDyn(); rebuildWalls(cuts); applyDyn(cuts); paintRooms(); calcFit(); placeSun(); dirty = true; },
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
