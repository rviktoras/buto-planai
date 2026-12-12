// Sienų tinklas iš stačiakampių dalių.
// Visos dalys sudedamos į suspaustą 3D gardelę (x, y, z lūžio taškai), todėl susiliečiančios sienos, sąramos ir
// palangės susilieja į vieną tūrį: linijos brėžiamos tik ten, kur tikrai yra briauna, be siūlių tarp gabalų.
// cutOf(cls) – iki kokio aukščio tos klasės sienos rodomos (pjūvis).

const r3 = v => Math.round(v * 1000);

function axis(vals) {
  const u = [...new Set(vals.map(r3))].sort((a, b) => a - b);
  return { v: u.map(x => x / 1000), idx: new Map(u.map((x, i) => [x, i])) };
}

export function meshSolids(solids, cutOf, extraY = []) {
  const clipped = [];
  for (const s of solids) {
    const cut = cutOf(s.cls);
    const z = [];
    for (const [a, b] of s.z) {
      const b2 = Math.min(b, cut);
      if (b2 > a + 0.002) z.push([a, b2]);
    }
    if (z.length) clipped.push({ s, z });
  }
  const X = axis(clipped.flatMap(c => [c.s.x0, c.s.x1]));
  const Y = axis([...clipped.flatMap(c => [c.s.y0, c.s.y1]), ...extraY]);
  const Z = axis([0, ...clipped.flatMap(c => c.z.flat())]);
  const nx = X.v.length - 1, ny = Y.v.length - 1, nz = Z.v.length - 1;
  const sides = [], tops = [], lines = [];
  if (nx < 1 || ny < 1 || nz < 1) return { sides, tops, lines };

  const grid = new Uint8Array(nx * ny * nz);
  for (const { s, z } of clipped) {
    const i0 = X.idx.get(r3(s.x0)), i1 = X.idx.get(r3(s.x1));
    const j0 = Y.idx.get(r3(s.y0)), j1 = Y.idx.get(r3(s.y1));
    for (const [a, b] of z) {
      const k0 = Z.idx.get(r3(a)), k1 = Z.idx.get(r3(b));
      for (let k = k0; k < k1; k++) for (let j = j0; j < j1; j++) grid.fill(1, (k * ny + j) * nx + i0, (k * ny + j) * nx + i1);
    }
  }
  const S = (i, j, k) => (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? 0 : grid[(k * ny + j) * nx + i]);

  // three.js koordinatės: (x, aukštis, y)
  const quad = (arr, a, b, c, d) => arr.push(...a, ...b, ...c, ...a, ...c, ...d);
  const x = X.v, y = Y.v, z = Z.v;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    if (!grid[(k * ny + j) * nx + i]) continue;
    const x0 = x[i], x1 = x[i + 1], y0 = y[j], y1 = y[j + 1], z0 = z[k], z1 = z[k + 1];
    if (!S(i - 1, j, k)) quad(sides, [x0, z0, y0], [x0, z0, y1], [x0, z1, y1], [x0, z1, y0]);
    if (!S(i + 1, j, k)) quad(sides, [x1, z0, y0], [x1, z1, y0], [x1, z1, y1], [x1, z0, y1]);
    if (!S(i, j - 1, k)) quad(sides, [x0, z0, y0], [x0, z1, y0], [x1, z1, y0], [x1, z0, y0]);
    if (!S(i, j + 1, k)) quad(sides, [x0, z0, y1], [x1, z0, y1], [x1, z1, y1], [x0, z1, y1]);
    if (!S(i, j, k + 1)) quad(tops, [x0, z1, y0], [x0, z1, y1], [x1, z1, y1], [x1, z1, y0]);
    if (!S(i, j, k - 1) && k > 0) quad(sides, [x0, z0, y0], [x1, z0, y0], [x1, z0, y1], [x0, z0, y1]);
  }

  // Briauna – ten, kur aplink gardelės kraštinę esančių 4 langelių užpildymas nėra „plokščias“.
  const crease = (a, b, c, d) => {
    const n = a + b + c + d;
    return n === 1 || n === 3 || (n === 2 && ((a && d) || (b && c)));
  };
  for (let k = 0; k < nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++)
    if (crease(S(i - 1, j - 1, k), S(i, j - 1, k), S(i - 1, j, k), S(i, j, k))) lines.push(x[i], z[k], y[j], x[i], z[k + 1], y[j]);
  for (let k = 0; k <= nz; k++) for (let j = 0; j <= ny; j++) for (let i = 0; i < nx; i++)
    if (crease(S(i, j - 1, k - 1), S(i, j, k - 1), S(i, j - 1, k), S(i, j, k))) lines.push(x[i], z[k], y[j], x[i + 1], z[k], y[j]);
  for (let k = 0; k <= nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i <= nx; i++)
    if (crease(S(i - 1, j, k - 1), S(i, j, k - 1), S(i - 1, j, k), S(i, j, k))) lines.push(x[i], z[k], y[j], x[i], z[k], y[j + 1]);

  return { sides, tops, lines };
}
