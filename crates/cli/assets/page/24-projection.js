  // ---------- the play map in another projection (item 428, Raven 12 Dec) ----------
  // Raven, 12 Dec 10:34 AM PT: "i just wish the main map interface could also be made to reflect
  // the map view mode selected in the view options. its kinda useless if its just a preview".
  // Thesis: redraw every layer (ground, towns, roads, borders, names, carts, fronts) through the
  // chosen projection. Counter: each of those is placed on the generator's plane, in a dozen
  // files, and two ways of placing everything would drift apart. Synthesis: the play map is
  // drawn as it always is, onto the plane, only over a box large enough to hold all the world
  // the screen shows; one shader then reads each screen pixel's place on the sphere, finds that
  // place on the plane (the generator's own unfolding, run backwards) and takes the plane's
  // colour there. Every layer follows by itself, and a tap is found the same way back.
  //
  // The unfolding (crates/sim/src/ground.rs, to_sphere): the rectangle u in [0, 2), v in [0, HT]
  // holds four triangles of a tetrahedron; each point's flat place on its face is moved by two
  // tables until each tile holds the same share of the sphere. Here it is run both ways.
  const PJ_SQ3 = Math.sqrt(3), PJ_HT = PJ_SQ3 / 2, PJ_NA = 128, PJ_NT = 512;
  const PJ_TV = (() => { const s = 1 / PJ_SQ3; return [[s, s, s], [s, -s, -s], [-s, s, -s], [-s, -s, s]]; })();
  const PJ_FACES = [
    { pv: [[0, 0], [1, 0], [0.5, PJ_HT]], tv: [0, 1, 2] },
    { pv: [[0.5, PJ_HT], [1.5, PJ_HT], [1, 0]], tv: [2, 3, 1] },
    { pv: [[1, 0], [2, 0], [1.5, PJ_HT]], tv: [1, 0, 3] },
    { pv: [[1.5, PJ_HT], [2.5, PJ_HT], [2, 0]], tv: [3, 2, 0] },
  ];
  let PJ_TAB = null;
  const SKY = { w: 1024, h: 768, key: "", px: null, n: 0 };
  // the area tables, as the generator builds them (the same sums in the same order)
  function pjTables() {
    if (PJ_TAB) return PJ_TAB;
    const v0 = PJ_FACES[0].tv.map(k => PJ_TV[k]), m = new Float64Array(PJ_NA + 1), c = new Float64Array(PJ_NA * (PJ_NT + 1)), S = 4;
    for (let a = 0; a < PJ_NA; a++) {
      let row = 0; c[a * (PJ_NT + 1)] = 0;
      for (let k = 0; k < PJ_NT; k++) {
        let w = 0;
        for (let sa = 0; sa < S; sa++) for (let st = 0; st < S; st++) {
          const al = (a + (sa + 0.5) / S) / PJ_NA, t = (k + (st + 0.5) / S) / PJ_NT, e1 = al / 2, e0 = 1 - e1;
          const bb = [1 / 3 + (e0 - 1 / 3) * t, 1 / 3 + (e1 - 1 / 3) * t, 1 / 3 - t / 3];
          const q = [0, 1, 2].map(j => bb[0] * v0[0][j] + bb[1] * v0[1][j] + bb[2] * v0[2][j]), r = Math.hypot(q[0], q[1], q[2]);
          w += t / (r * r * r);
        }
        row += w; c[a * (PJ_NT + 1) + k + 1] = row;
      }
      for (let k = 0; k <= PJ_NT; k++) c[a * (PJ_NT + 1) + k] /= row;
      m[a + 1] = m[a] + row;
    }
    const total = m[PJ_NA]; for (let i = 0; i <= PJ_NA; i++) m[i] /= total;
    return (PJ_TAB = { m, c });
  }
  // x at which the monotone table reaches y (the generator's tab_inv), and the table read at x
  function pjInv(t, off, n, y) {
    let lo = 0, hi = n;
    while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (t[off + mid] < y) lo = mid; else hi = mid; }
    const y0 = t[off + lo], y1 = t[off + hi];
    return (lo + (y1 > y0 ? (y - y0) / (y1 - y0) : 0)) / n;
  }
  function pjAt(t, off, n, x) { const f = Math.max(0, Math.min(n, x * n)), i = Math.min(n - 1, Math.floor(f)); return t[off + i] + (t[off + i + 1] - t[off + i]) * (f - i); }
  // Item 849 (Raven, 23 Dec, with a picture of leaning towers on the globe: "isometric graphics seem to be getting skewed
  // instead of being signpost 2ds in globe mode"). The tables hold 128 wedges a sector, each with its own run from the
  // face's middle outward, and a point was read from the one wedge it fell in. Neighbouring wedges differ a little, so
  // at a close zoom the ground lay in strips a few pixels out of step: borders ran in stairs, and a building drawn
  // across several strips was sliced into a lean. A point is now read from the two wedges nearest it, each by its
  // share (pjRows), here and in the shader, so the ground is whole. The generator's own sums are untouched: the
  // difference is a small part of a tile.
  function pjRows(al2) { const fr = al2 * PJ_NA - 0.5, i0 = Math.max(0, Math.min(PJ_NA - 1, Math.floor(fr))), i1 = Math.min(PJ_NA - 1, i0 + 1); return [i0 * (PJ_NT + 1), i1 * (PJ_NT + 1), Math.max(0, Math.min(1, fr - i0))]; }
  function pjRun(tb, R, t2) { const a = pjAt(tb.c, R[0], PJ_NT, t2); return R[2] > 0 ? a + (pjAt(tb.c, R[1], PJ_NT, t2) - a) * R[2] : a; }
  // flat barycentric to their equal-area place (the generator's warp), and back
  function pjWarp(bc) {
    const tb = pjTables(), m = bc[0] <= bc[1] && bc[0] <= bc[2] ? 0 : bc[1] <= bc[2] ? 1 : 2, t = 1 - 3 * bc[m];
    if (t < 1e-9) return bc;
    const o = [(m + 1) % 3, (m + 2) % 3], e = [1 / 3 + (bc[o[0]] - 1 / 3) / t, 1 / 3 + (bc[o[1]] - 1 / 3) / t], near = e[0] >= e[1] ? 0 : 1;
    const al = Math.max(0, Math.min(1, 2 * e[1 - near])), al2 = pjInv(tb.m, 0, PJ_NA, al), R = pjRows(al2);
    // (the run of two wedges blended has no table of its own to read backward: it rises all the way, so it is halved to)
    let lo = 0, hi = 1; const want = t * t; for (let i = 0; i < 34; i++) { const mid = (lo + hi) / 2; if (pjRun(tb, R, mid) < want) lo = mid; else hi = mid; }
    const t2 = (lo + hi) / 2, ef = 1 - al2 / 2, en = al2 / 2, out = [0, 0, 0];
    out[m] = 1 / 3 - t2 / 3; out[o[near]] = 1 / 3 + (ef - 1 / 3) * t2; out[o[1 - near]] = 1 / 3 + (en - 1 / 3) * t2;
    return out;
  }
  function pjUnwarp(bw) {
    const tb = pjTables(), m = bw[0] <= bw[1] && bw[0] <= bw[2] ? 0 : bw[1] <= bw[2] ? 1 : 2, t2 = 1 - 3 * bw[m];
    if (t2 < 1e-9) return bw;
    const o = [(m + 1) % 3, (m + 2) % 3], e = [1 / 3 + (bw[o[0]] - 1 / 3) / t2, 1 / 3 + (bw[o[1]] - 1 / 3) / t2], near = e[0] >= e[1] ? 0 : 1;
    const al2 = Math.max(0, Math.min(1, 2 * e[1 - near]));
    const al = pjAt(tb.m, 0, PJ_NA, al2), t = Math.sqrt(Math.max(0, pjRun(tb, pjRows(al2), t2))), out = [0, 0, 0], E = [0, 0];
    E[near] = 1 - al / 2; E[1 - near] = al / 2;
    out[m] = (1 - t) / 3; out[o[0]] = 1 / 3 + (E[0] - 1 / 3) * t; out[o[1]] = 1 / 3 + (E[1] - 1 / 3) * t;
    return out;
  }
  // the rectangle's point (u, v) on the unit sphere, [pole axis, then the two of the equator]
  function pjToSphere(u, v) {
    const t = v / PJ_HT; let f, uu = u;
    if (Math.abs(u - 0.5) <= 0.5 * (1 - t)) f = 0; else if (Math.abs(u - 1.5) <= 0.5 * (1 - t)) f = 2; else if (u >= 0.5 && u <= 1.5) f = 1; else { f = 3; if (u < 0.5) uu = u + 2; }
    const F2 = PJ_FACES[f], [a, b, c] = F2.pv;
    const v0x = b[0] - a[0], v0y = b[1] - a[1], v1x = c[0] - a[0], v1y = c[1] - a[1], v2x = uu - a[0], v2y = v - a[1];
    const d00 = v0x * v0x + v0y * v0y, d01 = v0x * v1x + v0y * v1y, d11 = v1x * v1x + v1y * v1y, d20 = v2x * v0x + v2y * v0y, d21 = v2x * v1x + v2y * v1y, den = d00 * d11 - d01 * d01;
    const b1 = (d11 * d20 - d01 * d21) / den, b2 = (d00 * d21 - d01 * d20) / den;
    let bc = [1 - b1 - b2, b1, b2].map(x => Math.max(0, x)); const sb = bc[0] + bc[1] + bc[2]; bc = pjWarp(bc.map(x => x / sb));
    const q = [0, 1, 2].map(j => bc[0] * PJ_TV[F2.tv[0]][j] + bc[1] * PJ_TV[F2.tv[1]][j] + bc[2] * PJ_TV[F2.tv[2]][j]), r = Math.hypot(q[0], q[1], q[2]);
    return [q[0] / r, q[1] / r, q[2] / r];
  }
  // each face's own vertices inverted once: a point's weights on the face are M^-1 p
  const PJ_MINV = PJ_FACES.map(F2 => {
    const [A, B, Cc] = F2.tv.map(k => PJ_TV[k]);   // columns
    const det = A[0] * (B[1] * Cc[2] - B[2] * Cc[1]) - B[0] * (A[1] * Cc[2] - A[2] * Cc[1]) + Cc[0] * (A[1] * B[2] - A[2] * B[1]);
    // rows of the inverse are the cross products of the other two columns, over the determinant
    const cr = (x, y) => [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
    return [cr(B, Cc), cr(Cc, A), cr(A, B)].map(r => r.map(x => x / det));
  });
  // the face a sphere point lies over: the one whose missing vertex is farthest from it
  const PJ_MISS = [3, 0, 2, 1];
  // a sphere point's place on the rectangle, u in [0, 2), v in [0, HT]
  function pjFromSphere(p) {
    let f = 0, best = Infinity;
    for (let k = 0; k < 4; k++) { const tv = PJ_TV[PJ_MISS[k]], d = p[0] * tv[0] + p[1] * tv[1] + p[2] * tv[2]; if (d < best) { best = d; f = k; } }
    const Mi = PJ_MINV[f]; let w = Mi.map(r => r[0] * p[0] + r[1] * p[1] + r[2] * p[2]); const s = w[0] + w[1] + w[2]; w = w.map(x => Math.max(0, x / s));
    const s2 = w[0] + w[1] + w[2], bc = pjUnwarp(w.map(x => x / s2)), pv = PJ_FACES[f].pv;
    let u = bc[0] * pv[0][0] + bc[1] * pv[1][0] + bc[2] * pv[2][0]; const v = bc[0] * pv[0][1] + bc[1] * pv[1][1] + bc[2] * pv[2][1];
    u = ((u % 2) + 2) % 2;
    return [u, Math.max(0, Math.min(PJ_HT, v))];
  }
  // a sphere point to its place in tiles, (0..W, 0..H), and a latitude and longitude to a sphere point
  const pjTile = p => { const [u, v] = pjFromSphere(p); return [u / 2 * W, v / PJ_HT * H]; };
  const pjLL = (lon, lat) => [Math.sin(lat), Math.cos(lat) * Math.cos(lon), Math.cos(lat) * Math.sin(lon)];
  if (BENCH) BENCH.pjCheck = () => {
    // the generator's own tile points (to 1/127) against this unfolding, and there and back
    const P = nightPos(); let worst = 0, back = 0;
    for (let n = 0; n < 4000; n++) {
      const i = Math.floor((n * 7919) % (W * H)), x = i % W, y = (i / W) | 0, q = pjToSphere((x + 0.5) / W * 2, (y + 0.5) / H * PJ_HT);
      worst = Math.max(worst, Math.abs(q[0] - P[3 * i] / 127), Math.abs(q[1] - P[3 * i + 1] / 127), Math.abs(q[2] - P[3 * i + 2] / 127));
      const [tx, ty] = pjTile(q); let dx = Math.abs(tx - (x + 0.5)); dx = Math.min(dx, W - dx); back = Math.max(back, Math.hypot(dx, ty - (y + 0.5)));
    }
    return { worst, back };
  };

  // ---- the projected play map ----
  // PJ.mode: 0 globe, 1 plain rectangle, 2 Mercator (VIEW.proj names it, "" for the play map's
  // own). The view is a centre (lon0, lat0) and a scale S, screen pixels to a radian at the centre
  // (on the globe, its radius). The plane under it is drawn over a box PB, centred near the plane
  // point of the view's centre, as large as the screen's part of the world needs.
  var PJ = null;
  const PJ_MODES = { globe: 0, plain: 1, mercator: 2 };
  const PJ_TOP = 85 * Math.PI / 180;
  function pjOn() { return !!(PJ && PJ.on); }
  const pjMerc = la => Math.log(Math.tan(Math.PI / 4 + la / 2)), pjMercInv = m => 2 * Math.atan(Math.exp(m)) - Math.PI / 2;
  const pjTileAngle = () => Math.sqrt(4 * Math.PI / (W * H));
  // the screen spot (CSS pixels in the box) to a latitude and longitude, or null off the world
  function pjScreenLL(px, py) {
    const X = (px - PJ.sw / 2) / PJ.S, Y = (PJ.sh / 2 - py) / PJ.S;
    if (PJ.mode === 0) {
      const r2 = X * X + Y * Y; if (r2 > 1) return null;
      const Z = Math.sqrt(1 - r2), s0 = Math.sin(PJ.lat0), c0 = Math.cos(PJ.lat0);
      return [PJ.lon0 + Math.atan2(X, Z * c0 - Y * s0), Math.asin(Math.max(-1, Math.min(1, Z * s0 + Y * c0)))];
    }
    if (PJ.mode === 1) { const la = PJ.lat0 + Y; return Math.abs(la) > Math.PI / 2 ? null : [PJ.lon0 + X, la]; }
    const m = pjMerc(PJ.lat0) + Y; if (Math.abs(m) > pjMerc(PJ_TOP)) return null;
    return [PJ.lon0 + X, pjMercInv(m)];
  }
  // a canonical plane place (0..W, 0..H) in the copy of the plane nearest (rx, ry)
  function pjNear(X, Y, rx, ry) {
    let best = null, bd = Infinity;
    const j0 = Math.floor(ry / H);
    for (let j = j0 - 1; j <= j0 + 1; j++) {
      const k = j % 2 === 0 ? j / 2 : (j + 1) / 2, odd = (j & 1) !== 0;
      let x = (odd ? W - X : X) - k * W / 2; const y = j * H + (odd ? H - Y : Y);
      x += Math.round((rx - x) / W) * W;
      const d = (x - rx) * (x - rx) + (y - ry) * (y - ry); if (d < bd) { bd = d; best = [x, y]; }
    }
    return best;
  }
  // the tile under a screen spot, or -1
  function pjCell(px, py) {
    const ll = pjScreenLL(px, py); if (!ll) return -1;
    const [X, Y] = pjTile(pjLL(ll[0], ll[1]));
    return Math.min(H - 1, Math.max(0, Math.floor(Y))) * W + Math.min(W - 1, Math.max(0, Math.floor(X)));
  }
  // a plane point (any copy) to its latitude and longitude
  function pjPlaneLL(x, y) {
    const j = Math.floor(y / H), k = j % 2 === 0 ? j / 2 : (j + 1) / 2;
    let lx = (((x + k * W / 2) % W) + W) % W, ly = y - j * H;
    if (j & 1) { lx = W - lx; ly = H - ly; }
    const p = pjToSphere(lx / W * 2, Math.max(0, Math.min(H, ly)) / H * PJ_HT);
    return [Math.atan2(p[2], p[1]), Math.asin(Math.max(-1, Math.min(1, p[0])))];
  }
  // the scale's bounds: the whole world in the box, and as near as the play map zooms
  // The pixels a tile that marks are sized and laid out by. Mercator draws its plane finer the
  // farther north or south the view stands, so there the plane's own pixels a tile change as the
  // view moves: towns were laid out again and their buildings grew, shrank and changed places on a
  // pan, and stood too large for the land nearer the equator, out over the sea (items 900, 901).
  // There marks go by the pixels a tile at the equator, which only the zoom changes.
  function markCell() { return PJ && PJ.on && PJ.mode === 2 && PJ.cell ? Math.min(PJ.cell, cw) : Math.min(cw, chh); }
  // the tile under a plane point of any copy
  function planeTile(X, Y) {
    const j = Math.floor(Y / H), k = j % 2 === 0 ? j / 2 : (j + 1) / 2;
    let lx = (((X + k * W / 2) % W) + W) % W, ly = Y - j * H;
    if (j & 1) { lx = W - lx; ly = H - ly; }
    return Math.max(0, Math.min(H - 1, Math.floor(ly))) * W + Math.min(W - 1, Math.floor(lx));
  }
  // On a projected map a mark is drawn upright in the screen's pixels round its tile. This gives,
  // for tile i, the way from such an offset (pixels right and down of the tile's middle) to tiles
  // of the plane, so a layout can ask what ground a picture would stand on (item 900). It reads
  // the projection as it lies with north up at that tile, which Mercator and the plain map always
  // are and the globe is at the middle of the view. Null where it cannot be told.
  function pjMarkTiles(i) {
    const x = i % W + 0.5, y = ((i / W) | 0) + 0.5, e = 0.35, wr = v => v - 2 * Math.PI * Math.round(v / (2 * Math.PI));
    const o = pjPlaneLL(x, y), p1 = pjPlaneLL(x + e, y), p0 = pjPlaneLL(x - e, y), q1 = pjPlaneLL(x, y + e), q0 = pjPlaneLL(x, y - e);
    const cl = Math.max(0.05, Math.cos(o[1])), kx = PJ.mode === 0 ? cl : 1, ky = PJ.mode === 2 ? 1 / cl : 1, S = PJ.S / (2 * e);
    const a = S * kx * wr(p1[0] - p0[0]), b = -S * ky * (p1[1] - p0[1]), c = S * kx * wr(q1[0] - q0[0]), d = -S * ky * (q1[1] - q0[1]), det = a * d - b * c;
    if (!(Math.abs(det) > 1e-6)) return null;
    return (mx, my) => [(d * mx - c * my) / det, (a * my - b * mx) / det];
  }
  function pjSmin() { return PJ.mode === 0 ? 0.38 * Math.min(PJ.sw, PJ.sh) : Math.max(PJ.sw / (2 * Math.PI), PJ.mode === 1 ? PJ.sh / Math.PI : 0) * 0.98; }
  const pjSmax = () => cw0 * zoomMax() / pjTileAngle();
  function pjClamp() {
    PJ.S = Math.max(pjSmin(), Math.min(pjSmax(), PJ.S));
    PJ.lon0 = Math.atan2(Math.sin(PJ.lon0), Math.cos(PJ.lon0));
    const lim = PJ.mode === 2 ? PJ_TOP - 0.05 : PJ.mode === 1 ? Math.max(0, Math.PI / 2 - PJ.sh / 2 / PJ.S) : 1.45;
    PJ.lat0 = Math.max(-lim, Math.min(lim, PJ.lat0));
  }
  // Lay the play map's own view (vx, vy, zoom, cw, ox, oy and the box PB) under the projection.
  // A centre or zoom set from outside (a seat taken, a realm framed, a region tapped in the
  // viewer) is taken as the projection's new centre and scale first.
  const PJ_ZOOM = [0.5, 2];   // (item 932: how far the screen's scale may run from its box's before a new box is cut mid-zoom)
  const PJ_STEP = 16, PJ_ROOM = 0.15, PJ_ROOMY = 0.6, PJ_FREE = 2600, PJ_LEAD = 0.35, PJ_REST = 14;
  let PJ_WAIT = 1500;
  function pjView() {
    const a = pjTileAngle(), dpr = window.devicePixelRatio || 1;
    if (!PJ.set || PJ.set[0] !== vx || PJ.set[1] !== vy || PJ.set[2] !== zoom) {
      if (Number.isNaN(vx) || Number.isNaN(vy)) { vx = W / 2; vy = H / 2; }
      const [lo, la] = pjPlaneLL(vx, vy); PJ.lon0 = lo; PJ.lat0 = la; PJ.ref = [vx, vy]; PJ.keep = null; PJ.shift = [0, 0];
      PJ.S = cw0 * zoom / a;
    }
    pjClamp();
    // the plane point of the centre, in the copy nearest the last one
    const c = pjTile(pjLL(PJ.lon0, PJ.lat0)); PJ.ref = pjNear(c[0], c[1], PJ.ref ? PJ.ref[0] : W / 2, PJ.ref ? PJ.ref[1] : H / 2);
    // how far the screen's world spreads on the plane, from a grid of spots and the box's edge
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    const NX = 40, NY = 26, take = (px, py) => { if (px < -1 || py < -1 || px > PJ.sw + 1 || py > PJ.sh + 1) return; const ll = pjScreenLL(px, py); if (!ll) return; const t = pjTile(pjLL(ll[0], ll[1])), q = pjNear(t[0], t[1], PJ.ref[0], PJ.ref[1]); if (q[0] < x0) x0 = q[0]; if (q[0] > x1) x1 = q[0]; if (q[1] < y0) y0 = q[1]; if (q[1] > y1) y1 = q[1]; };
    for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) take(i / NX * PJ.sw, j / NY * PJ.sh);
    if (PJ.mode === 0) for (let k = 0; k < 96; k++) { const t = k / 96 * 2 * Math.PI; take(PJ.sw / 2 + Math.cos(t) * PJ.S * 0.999, PJ.sh / 2 + Math.sin(t) * PJ.S * 0.999); }
    if (!(x1 >= x0)) { x0 = x1 = PJ.ref[0]; y0 = y1 = PJ.ref[1]; }
    // (item 767; Raven, 22 Dec: "the globe rotation flickers so badly! the warp wrap ripples!"
    // The box followed the turning world tile by tile, so every frame the plane was drawn at a
    // new fraction of a pixel: each tile's edges fell on other pixels than the frame before, and
    // the ground's grain and hatching crawled. And for a frame the projection read the layers at
    // the new place while they still held the old drawing. So the box now moves only in steps of
    // PJ_STEP tiles and a tile is a whole number of PJ_STEPths of a pixel: a tile is drawn on the
    // same pixels of the plane wherever the box stands, and most frames of a turn move nothing.)
    // (item 843; Raven, 22 Dec, on a real graphics card: "map rotation ... is still very fucky on
    // globe view, even zoomed in. up and down." Every step of a turn still drew every layer of
    // the plane again and sent it to the card, and a turn north or south moved the box every few
    // steps, each move a wait and then a leap. So the box is now cut with room to spare on every
    // side and kept for as long as the screen's world lies inside it: while it is kept nothing is
    // drawn or sent, the card only reads the same plane at a new angle. reView draws the layers
    // again when the turning rests, to set the marks upright.)
    const stretch = PJ.mode === 2 ? Math.min(4, 1 / Math.max(0.2, Math.cos(PJ.lat0))) : 1, cap = Math.min(PJ.maxTex || 4096, 4096) / dpr * (PJ.capK || 1);   // (PJ.capK: the meter's trial draws the plane smaller, item 931)
    const v0 = x0 - 4, w0 = y0 - 4, v1 = x1 + 4, w1 = y1 + 4, K = PJ.keep, seen = [x0, y0, x1, y1];
    // (item 844; Raven, 23 Dec: "the globe still extreme flickers if you move it for more than like
    // a couple seconds with wasd. it flickers on mouse drag too". On held keys the kept box ran
    // out six or seven times a second, and each time a frame stood still and every layer was drawn
    // and sent again. So a turn now cuts its box with far more room (PJ_ROOMY of the span on every
    // side, where a texture can hold it), cuts the next one before the screen reaches the edge
    // (PJ_LEAD of the room), and the card goes on reading the old box until the new one is drawn
    // whole: pjPaint, PJ.show. When the turning rests the box is cut close again, so a tick of the
    // clock draws no more than it must.)
    const panned = PJ.panned, tight = PJ.cut; PJ.panned = PJ.cut = 0;
    // (item 932: a zoom stays in its box while the screen's world lies inside it and the scale is within PJ_ZOOM of the
    // box's own. Each notch of the wheel cut a new box, drew every layer again and remade seven surfaces: on Ghosthermes'
    // card a hold of a tenth to four tenths of a second a notch. The card reads the same plane larger or smaller meanwhile,
    // and the box is cut once, to the pixel, when the zoom rests.)
    const sameS = !!K && (K.S === PJ.S || (!PJ.exact && PJ.S >= K.S * PJ_ZOOM[0] && PJ.S <= K.S * PJ_ZOOM[1]));
    let kept = !tight && !!K && sameS && K.mode === PJ.mode && K.sw === PJ.sw && K.sh === PJ.sh && K.dpr === dpr && v0 >= K.x0 && w0 >= K.y0 && v1 <= K.x1 && w1 <= K.y1;
    if (kept && panned && !PJ.pend && (!K.roomy || v0 - K.lx < K.x0 || w0 - K.ly < K.y0 || v1 + K.lx > K.x1 || w1 + K.ly > K.y1)) kept = false;
    const roomy = !tight && !!panned && !!K;
    PJ.cell = Math.max(1 / PJ_STEP, Math.floor(Math.max(0.5, PJ.S * a) * PJ_STEP) / PJ_STEP);   // (a tile's pixels where the projection is true to scale: markCell)
    let cwP;
    let pw = 0, ph = 0;
    if (kept) { x0 = K.x0; y0 = K.y0; x1 = K.x1; y1 = K.y1; cwP = K.cw; pw = K.pw || 0; ph = K.ph || 0; }
    else {
      cwP = Math.max(0.5, PJ.S * a * stretch * (PJ.capK || 1));
      // (room to spare: up to PJ_ROOM of the span on each side, and never so much that the plane must be drawn coarser to fit)
      // (a turn's box takes PJ_ROOMY of the span, or where the plane is small on the screen as much as PJ_FREE pixels hold: far out that is the whole world and more)
      const room = (lo, hi) => Math.max(0, Math.min(roomy ? Math.max(PJ_ROOMY * (hi - lo), (PJ_FREE / dpr / cwP - (hi - lo)) / 2) : PJ_ROOM * (hi - lo), (cap / cwP - (hi - lo)) / 2 - PJ_STEP)), mx = room(v0, v1), my = room(w0, w1);
      PJ.lead = roomy ? [mx * PJ_LEAD, my * PJ_LEAD] : [0, 0];
      x0 = Math.floor((v0 - mx) / PJ_STEP) * PJ_STEP; y0 = Math.floor((w0 - my) / PJ_STEP) * PJ_STEP; x1 = Math.ceil((v1 + mx) / PJ_STEP) * PJ_STEP; y1 = Math.ceil((w1 + my) / PJ_STEP) * PJ_STEP;
      // the plane's pixels a tile: as fine as the screen needs at the centre, held so PB fits a texture
      cwP = Math.min(cwP, cap / (x1 - x0), cap / (y1 - y0));
      cwP = Math.max(1 / PJ_STEP, Math.floor(cwP * PJ_STEP) / PJ_STEP);
      // (item 932: how often the plane takes a new size in pixels is counted, for the meter)
      { const dw = Math.round(Math.ceil((x1 - x0) * cwP) * dpr), dh = Math.round(Math.ceil((y1 - y0) * cwP) * dpr); if (dw !== PJ.devW || dh !== PJ.devH) PJ.sizes = (PJ.sizes || 0) + 1; PJ.devW = dw; PJ.devH = dh; }
    }
    zoom = cwP / cw0; cw = cwP; chh = cw;
    vx = (x0 + x1) / 2; vy = (y0 + y1) / 2;
    if (kept) PJ.uRef = PJ.ref.slice();   // (a kept box stays where it is on the plane: the reference alone moves)
    else {
      const ref = [PJ.ref[0] - vx, PJ.ref[1] - vy], bx = vx, by = vy;   // the reference, from the box's middle
      wrapView(); PJ.uRef = [vx + ref[0], vy + ref[1]]; PJ.ref = PJ.uRef.slice();
      // (the box the card still reads is now seen from a plane that may have stepped a whole copy along)
      if (PJ.show) { PJ.show.dx -= vx - bx; PJ.show.dy -= vy - by; }
      seen[0] += vx - bx; seen[2] += vx - bx; seen[1] += vy - by; seen[3] += vy - by;
      PJ.shift = PJ.shift || [0, 0]; PJ.shift[0] -= vx - bx; PJ.shift[1] -= vy - by;   // (where the first plane's corner now lies)
      PJ.keep = { x0: x0 + vx - bx, y0: y0 + vy - by, x1: x1 + vx - bx, y1: y1 + vy - by, cw: cwP, pw, ph, S: PJ.S, mode: PJ.mode, sw: PJ.sw, sh: PJ.sh, dpr, roomy, lx: PJ.lead[0], ly: PJ.lead[1] };
    }
    PJ.kept = kept; PJ.seen = seen;
    PJ.pbw = pw || Math.ceil((x1 - x0) * cw); PJ.pbh = ph || Math.ceil((y1 - y0) * cw);
    mapBW = PJ.pbw; mapBH = PJ.pbh;
    ox = mapBW / 2 - vx * cw; oy = mapBH / 2 - vy * chh;
    const mw = Math.round(mapBW * dpr), mh = Math.round(mapBH * dpr);
    if (map.width !== mw || map.height !== mh) { map.width = mw; map.height = mh; MREC.key = ""; }
    mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    PJ.set = [vx, vy, zoom];
    // (the layers are drawn for the new box on the next frame: until then the old picture stays)
    // (the layers are drawn for the new box over the next frames: until they are whole the card reads the old ones)
    const bk = [cw, ox, oy, mw, mh, PJ.uRef[0] - PJ.ref[0]].join("|") + (kept ? "" : "|" + (PJ.cuts = (PJ.cuts || 0) + 1));
    if (!kept) { PJ.boxKey = bk; if (!PJ.pend) PJ.pend = performance.now(); PJ.boxAt = performance.now(); PJ.boxes = (PJ.boxes || 0) + 1; }   // (the first box too: nothing is painted until its layers are whole)
    document.body.classList.toggle("zoomed", PJ.S > pjSmin() * 1.001);
    PJ.dirty = kept ? (PJ.dirty | 16) : 31;   // (bit 16: paint, with no layer to send)
  }

  // pan and zoom on the projection: a drag turns the world under the pointer, the wheel scales
  function pjPan(dx, dy) {
    PJ.panned = 1;
    if (PJ.mode === 0) { PJ.lon0 -= dx / (PJ.S * Math.max(0.2, Math.cos(PJ.lat0))); PJ.lat0 += dy / PJ.S; }
    else if (PJ.mode === 1) { PJ.lon0 -= dx / PJ.S; PJ.lat0 += dy / PJ.S; }
    else { PJ.lon0 -= dx / PJ.S; PJ.lat0 = pjMercInv(Math.max(-pjMerc(PJ_TOP), Math.min(pjMerc(PJ_TOP), pjMerc(PJ.lat0) + dy / PJ.S))); }
    pjClamp();
  }
  // the new box's layers are whole: the card takes them all at the next paint
  // does the box the card still reads hold all the screen shows?
  function pjCovered() {
    const B = PJ && PJ.show, s = PJ && PJ.seen; if (!B || !s) return false;
    return (-B.ox) / B.cw - B.dx <= s[0] && (-B.oy) / B.cw - B.dy <= s[1] && (B.pbw - B.ox) / B.cw - B.dx >= s[2] && (B.pbh - B.oy) / B.cw - B.dy >= s[3];
  }
  // (each layer says which box it was drawn for: item 846)
  function pjStamp(k) { if (PJ && PJ.at) PJ.at[k] = ox + "|" + oy + "|" + cw; }
  // (and only when every layer in sight was drawn for the box that now stands: a second box cut while the first was being
  // drawn, as when zooming through a turn, must not be shown with the first one's layers. `force` is the fallback's.)
  function pjReady(force) {
    if (!PJ || !PJ.pend) return;
    const k = ox + "|" + oy + "|" + cw, sea = SEA_GL && SEA_GL.cv && SEA_GL.cv.style.display !== "none";
    if (!force && PJ.at && [0, 1, 2].some(i => (i !== 1 || sea) && PJ.at[i] && PJ.at[i] !== k)) return;
    PJ.pend = 0; PJ.dirty = 31;
  }
  function pjZoom(f, px, py) {
    const S0 = PJ.S; PJ.S *= f; pjClamp(); if (PJ.S !== S0 && !PJ.exact) PJ.panned = 1;   // (a zoom is a move: its box is cut with room, and close again at rest)
    if (PJ.S === S0 || px == null || PJ.mode === 0) return;
    // (on a flat projection the spot under the pointer stays under it)
    const X = (px - PJ.sw / 2), Y = (PJ.sh / 2 - py);
    PJ.lon0 += X / S0 - X / PJ.S;
    if (PJ.mode === 1) PJ.lat0 += Y / S0 - Y / PJ.S; else PJ.lat0 = pjMercInv(pjMerc(PJ.lat0) + Y / S0 - Y / PJ.S);
    pjClamp();
  }

  // ---- the shader that lays the plane's layers onto the projection ----
  const PJ_VS = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`;
  const PJ_FS = `#version 300 es
precision highp float; precision highp int;
uniform highp sampler2D tTab;
uniform int uMode; uniform float uLon0, uLat0, uS, uDpr, uCw, uHT;
uniform vec2 uBox, uPB, uO, uRef, uWH;
uniform vec3 uTV[4]; uniform mat3 uMinv[4]; uniform vec2 uPV[12]; uniform int uMiss[4];
out vec4 o;
const int NA = ${PJ_NA}, NT = ${PJ_NT};
float tab(int row, int n, float x) {
  float f = clamp(x * float(n), 0.0, float(n)); int i = min(n - 1, int(floor(f)));
  float a = texelFetch(tTab, ivec2(i, row), 0).r, b = texelFetch(tTab, ivec2(i + 1, row), 0).r;
  return a + (b - a) * (f - float(i));
}
vec3 unwarp(vec3 w) {
  int m = (w.x <= w.y && w.x <= w.z) ? 0 : (w.y <= w.z ? 1 : 2);
  float t2 = 1.0 - 3.0 * w[m]; if (t2 < 1e-7) return w;
  int o0 = (m + 1) - ((m + 1) / 3) * 3, o1 = (m + 2) - ((m + 2) / 3) * 3;
  float e0 = 1.0 / 3.0 + (w[o0] - 1.0 / 3.0) / t2, e1 = 1.0 / 3.0 + (w[o1] - 1.0 / 3.0) / t2;
  int near = e0 >= e1 ? 0 : 1;
  float al2 = clamp(2.0 * (near == 0 ? e1 : e0), 0.0, 1.0);
  // (read from the two wedges nearest, each by its share, so neighbouring wedges meet: item 849)
  float fr = al2 * float(NA) - 0.5; int r0 = clamp(int(floor(fr)), 0, NA - 1), r1 = min(NA - 1, r0 + 1);
  float al = tab(NA, NA, al2), t = sqrt(max(0.0, mix(tab(r0, NT, t2), tab(r1, NT, t2), clamp(fr - float(r0), 0.0, 1.0))));
  float E0 = near == 0 ? 1.0 - al / 2.0 : al / 2.0, E1 = 1.0 - E0;
  vec3 r; r[m] = (1.0 - t) / 3.0; r[o0] = 1.0 / 3.0 + (E0 - 1.0 / 3.0) * t; r[o1] = 1.0 / 3.0 + (E1 - 1.0 / 3.0) * t;
  return r;
}
void main() {
  vec2 px = vec2(gl_FragCoord.x, uBox.y * uDpr - gl_FragCoord.y) / uDpr;
  float X = (px.x - uBox.x / 2.0) / uS, Y = (uBox.y / 2.0 - px.y) / uS, lon, lat;
  if (uMode == 0) {
    float r2 = X * X + Y * Y;
    if (r2 > 1.0) { float d = (sqrt(r2) - 1.0) * uS; o = d < 2.0 ? vec4(1.0) : vec4(1.0, 1.0, 0.0, 0.0); return; }
    float Z = sqrt(1.0 - r2), s0 = sin(uLat0), c0 = cos(uLat0);
    lon = uLon0 + atan(X, Z * c0 - Y * s0); lat = asin(clamp(Z * s0 + Y * c0, -1.0, 1.0));
  } else if (uMode == 1) {
    lat = uLat0 + Y; lon = uLon0 + X; if (abs(lat) > 1.5707963) { o = vec4(1.0, 1.0, 0.0, 0.0); return; }
  } else {
    float m = log(tan(0.78539816 + uLat0 / 2.0)) + Y; if (abs(m) > ${pjMerc(PJ_TOP).toFixed(6)}) { o = vec4(1.0, 1.0, 0.0, 0.0); return; }
    lon = uLon0 + X; lat = 2.0 * atan(exp(m)) - 1.5707963;
  }
  vec3 p = vec3(sin(lat), cos(lat) * cos(lon), cos(lat) * sin(lon));
  int f = 0; float best = 1e9;
  for (int k = 0; k < 4; k++) { float d = dot(p, uTV[uMiss[k]]); if (d < best) { best = d; f = k; } }
  vec3 w = p * uMinv[f]; w = max(w / (w.x + w.y + w.z), 0.0); w /= (w.x + w.y + w.z);
  vec3 bc = unwarp(w);
  vec2 a = uPV[3 * f], b = uPV[3 * f + 1], c = uPV[3 * f + 2];
  float u = mod(bc.x * a.x + bc.y * b.x + bc.z * c.x, 2.0), v = clamp(bc.x * a.y + bc.y * b.y + bc.z * c.y, 0.0, uHT);
  float TX = u / 2.0 * uWH.x, TY = v / uHT * uWH.y;
  // the copy of the plane nearest the reference
  vec2 q = vec2(0.0); float bd = 1e30; int j0 = int(floor(uRef.y / uWH.y));
  for (int jj = 0; jj < 15; jj++) {
    int j = j0 - 2 + jj / 3; float di = float(jj - (jj / 3) * 3 - 1);
    bool odd = (j - (j / 2) * 2) != 0; float k = odd ? float(j + 1) / 2.0 : float(j) / 2.0;
    float x = (odd ? uWH.x - TX : TX) - k * uWH.x / 2.0, y = float(j) * uWH.y + (odd ? uWH.y - TY : TY);
    x += (floor((uRef.x - x) / uWH.x + 0.5) + di) * uWH.x;
    vec2 uvk = (uO + vec2(x, y) * uCw) / uPB;
    // (a copy inside the drawn box always wins over one outside it)
    float d = (x - uRef.x) * (x - uRef.x) + (y - uRef.y) * (y - uRef.y) + (all(greaterThanEqual(uvk, vec2(0.0))) && all(lessThanEqual(uvk, vec2(1.0))) ? 0.0 : 1e20);
    if (d < bd) { bd = d; q = vec2(x, y); }
  }
  // the plane's place, kept in sixteen bits a coordinate (65535 across marks the world's outside)
  vec2 uv = clamp((uO + q * uCw) / uPB, 0.0, 1.0) * 65534.0;
  vec2 hi = floor(uv / 256.0), lo = floor(uv - hi * 256.0);
  o = vec4(hi.x, lo.x, hi.y, lo.y) / 255.0;
}`;
  // the second pass, every time a layer changes: each screen pixel reads its kept place and the
  // layers' colours there
  const PJ_FS2 = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D tShade, tSea, tMap, tSpark, tUV, tLit; uniform int uMapOn, uLitOn; uniform vec2 uLO, uLWH; uniform vec3 uLC; uniform int uSeaOn; uniform float uDim; uniform vec3 uBg, uRim;
uniform sampler2D tSky, tSkyB, tSkyL, tSkyN; uniform int uSky; uniform vec2 uSkyO[6]; uniform float uSkyPx, uH; uniform vec4 uMet; uniform float uMetT; uniform vec3 uInk; uniform vec3 uGlobe; uniform float uLb, uLs; uniform vec3 uHalo, uHalo2, uAe1, uAe2; uniform vec2 uSun; uniform float uTm; uniform vec4 uCor; uniform sampler2D tAe; uniform float uAt; uniform vec3 uAe3;
float vn1(float x){ float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(fract(sin(i * 127.1) * 43758.5453), fract(sin((i + 1.0) * 127.1) * 43758.5453), f); }
const float BAY[16] = float[16](0.0, 8.0, 2.0, 10.0, 12.0, 4.0, 14.0, 6.0, 3.0, 11.0, 1.0, 9.0, 15.0, 7.0, 13.0, 5.0);
out vec4 o;
ivec2 skt(vec2 q) { ivec2 t = ivec2(q); t.x = t.x - (t.x / ${SKY.w}) * ${SKY.w}; if (t.x < 0) t.x += ${SKY.w}; t.y = clamp(t.y, 0, ${SKY.h - 1}); return t; }
vec4 over(vec4 a, vec4 b) { return vec4(mix(a.rgb, b.rgb, b.a), 1.0); }
void main() {
  vec4 e = floor(texelFetch(tUV, ivec2(gl_FragCoord.xy), 0) * 255.0 + 0.5);
  float u = e.r * 256.0 + e.g, v = e.b * 256.0 + e.a;
  if (u > 65534.5) {
    // (item 889: with a corona on, the rim's own line is left out, so the air's glow meets the sky's with no drawn edge)
    if (uSky == 0 || (v > 65534.5 && uCor.y <= 0.0)) { o = vec4(v > 65534.5 ? uRim : uBg, 1.0); return; }
    // the sky: fat pixels, turning with the globe and meeting itself round its width
    // (item 748: "a simple pixel shader for atmospheric lensing ... a little corona of aether?
    // stylistic not realistic") close to the rim the sky is read from a little nearer the globe,
    // so the stars behind the air stand pushed outward, and over it lies a halo in stepped bands
    vec2 fq = vec2(gl_FragCoord.x, uH - gl_FragCoord.y), gd = fq - uGlobe.xy; float gr = length(gd) / uGlobe.z, air = max(0.0, gr - 1.0);
    vec2 sp0 = floor((fq - gd / max(1.0, length(gd)) * 14.0 * min(1.0, uCor.y) * (1.0 + 2.0 * uCor.w) * uSkyPx * exp(-air * 16.0 / (1.0 + uCor.w))) / uSkyPx);
    // four sheets at four depths; the clouds' three inks are laid a little out of register, and
    // the register drifts as the globe turns
    vec3 sk = texelFetch(tSky, skt(sp0 + uSkyO[0]), 0).rgb;
    sk += vec3(texelFetch(tSkyB, skt(sp0 + uSkyO[1]), 0).r, texelFetch(tSkyB, skt(sp0 + uSkyO[2]), 0).g, texelFetch(tSkyB, skt(sp0 + uSkyO[3]), 0).b);
    sk = max(sk, texelFetch(tSkyL, skt(sp0 + uSkyO[4]), 0).rgb);
    sk = max(sk, texelFetch(tSkyN, skt(sp0 + uSkyO[5]), 0).rgb);
    if (uMetT > 0.0) { // a falling star: a short streak of fat pixels, bright at its head
      vec2 sp = sp0 - uMet.xy, dr = normalize(uMet.zw);
      float al = dot(sp, dr), ac = abs(sp.x * dr.y - sp.y * dr.x), hd = uMetT * length(uMet.zw), tl = 26.0;
      if (ac < 0.71 && al <= hd && al > hd - tl) sk = max(sk, uInk * (0.2 + 0.75 * pow(1.0 - (hd - al) / tl, 2.0)) * (1.0 - smoothstep(0.7, 1.0, uMetT)));
    }
    if (uCor.y > 0.0) { // (Raven, of the halo: "like pollenated fire") a warm corona in stepped bands, licking
      // out unevenly round the rim, and breaking into golden motes that drift away from it. uCor
      // is the setting: how far it reaches, how bright, how many motes, and the aether (below).
      vec2 hp = floor(fq / uSkyPx), dn = gd / max(1.0, length(gd)); float hd = (BAY[int(mod(hp.x, 4.0)) + 4 * int(mod(hp.y, 4.0))] + 0.5) / 16.0;
      float side = 0.45 + 0.55 * max(0.0, dot(dn, uSun)), an = atan(dn.y, dn.x);
      float lick = 0.35 + 1.5 * vn1(an * 9.0 + uTm * 0.21) * vn1(an * 23.0 - uTm * 0.33 + 4.0);
      float hl = floor(exp(-air * 20.0 / ((side * lick + 0.08) * uCor.x)) * 5.0 * (0.55 + 0.45 * side) + hd) / 5.0;
      vec3 hot = uHalo, warm = uHalo2;
      if (uCor.w > 0.0) {
        // The aether (Raven: "dynamic corona radiata", "like the colors of an event horizon,
        // mixed with art nouveau"; then "i wanted it to actually be a simple physical sim, the
        // ejecta being plasma strands not particles", and that it should merge into the planet's
        // halo). The plasma is simulated on the page (aeStep) and painted into a small sheet as
        // glow (red) and hot cores (green). Here it is ONE field with the halo: the two are
        // summed before the bands are cut, so the air's glow runs up into the streamers.
        // (Raven: "get those chunky shapes to be expressed as pseudo particle pixel plasma
        // clouds") the field is not filled in. It is the chance that a fine pixel is alight: near
        // the cores nearly all are, white-hot; toward the edges they thin to a scatter of red
        // ones. The pixels sit on two grids that slide outward at two speeds, so the cloud streams.
        vec4 ae = texture(tAe, fq / uSkyPx / vec2(textureSize(tAe, 0)));
        float base = exp(-air * 20.0 / ((side * lick + 0.08) * uCor.x)) * (0.55 + 0.45 * side);
        float ray = 0.62 + 0.76 * vn1(an * 70.0 + air * 2.0) * (0.6 + 0.8 * vn1(an * 23.0 - air * 5.0));
        float tt = min(1.3, base + ae.r * 1.5 * ray * (0.7 + 0.3 * side));
        vec2 fp = fq / (uSkyPx * 0.5), c1 = floor(fp - dn * uAt * 15.0), c2 = floor(fp - dn * uAt * 34.0 + 41.0);
        float h1 = fract(sin(dot(c1, vec2(12.9898, 78.233))) * 43758.5453), h2 = fract(sin(dot(c2, vec2(39.346, 11.135))) * 24634.6345);
        float pr = tt * tt * 0.6 + tt * 0.5;
        sk += uAe1 * 0.3 * tt * tt;
        float fl = min(1.0, ae.b * 3.0);
        if (h1 < pr * 0.75 || h2 < pr * 0.55 || fract(h1 * 5.0 + h2) < fl * 0.5) {
          float lv = tt * (0.6 + 0.8 * fract(h1 * 7.0 + h2 * 3.0));
          sk = lv < 0.5 ? mix(uAe1 * 0.45, uAe1, lv / 0.5) : lv < 0.95 ? mix(uAe1, uHalo2, (lv - 0.5) / 0.45) : mix(uHalo2, uHalo * 1.2, min(1.0, (lv - 0.95) / 0.35));
          // (Raven: "a little more color flair occasionally, like the cosmos or the ui theme") now
          // and then a streamer or a ribbon flushes into the nebula's inks as it goes out
          if (fl > h2 * 0.8 + 0.05) sk = mix(sk, (fract(h1 * 13.0) < 0.5 ? uAe2 : uAe3) * (0.8 + 0.5 * lv), 0.85);
        }
        if (ae.g * 1.4 > 0.15 + h2) sk = max(sk, mix(uHalo2, uHalo * 1.25, min(1.0, ae.g * 1.5 + h1 * 0.3)));
        warm = mix(uHalo2, uAe1, 0.4); hl = 0.0;
      }
      sk += mix(warm, hot, hl) * hl * 0.7 * uCor.y;
      vec2 mq = floor(hp - dn * (uTm * 2.2 + 30.0 * vn1(an * 40.0)));
      float mh = fract(sin(dot(mq, vec2(12.9898, 78.233))) * 43758.5453);
      if (air > 0.006 && mh > 1.0 - 0.1 * uCor.z * exp(-air * 6.0 / sqrt(uCor.x)) * side * (0.5 + lick * 0.5)) sk = max(sk, mix(warm, hot, mh > 0.995 ? 1.0 : 0.3) * (0.35 + 0.6 * exp(-air * 5.0 / sqrt(uCor.x))));
    }
    o = vec4(sk, 1.0); return;
  }
  vec2 uv = vec2(u, v) / 65534.0;
  // (item 767: where the projection squeezes the plane, toward the globe's rim, each screen pixel
  // covers several of the plane's, and reading only the nearest made the grain jump as the world
  // turned. There the ground and the light are read from a smaller, averaged copy. Where a pixel
  // covers about one, at the middle, the nearest is still read and the pixels stay sharp. A jump
  // of many pixels is the seam between two copies of the plane, not a squeeze.)
  vec2 sz = vec2(textureSize(tShade, 0)); float sq = max(length(dFdx(uv) * sz), length(dFdy(uv) * sz));
  float lod = sq < 1.35 || sq > 8.0 ? 0.0 : log2(sq);
  vec4 g = textureLod(tShade, uv, lod);
  if (uSeaOn == 1) g = over(g, textureLod(tSea, uv, lod));
  if (uDim > 0.0) { float l = dot(g.rgb, vec3(0.299, 0.587, 0.114)); g.rgb = mix(vec3(l), g.rgb, 0.2) * 0.25; g.rgb = (g.rgb - 0.5) * 1.15 + 0.5; }
  if (uSky == 1) {
    // (item 747) the globe's edge falls into shade, and the shade is hatched in layers: it
    // belongs to the ball, not the land, so it stays where it is while the world turns under it
    vec2 fc = vec2(gl_FragCoord.x, uH - gl_FragCoord.y), hb = floor(fc / uLb);
    float rr = length(fc - uGlobe.xy) / uGlobe.z, t = smoothstep(0.62, 1.0, rr) * 0.95, dd = (BAY[int(mod(hb.x, 4.0)) + 4 * int(mod(hb.y, 4.0))] + 0.5) / 16.0, k = 0.0;
    if (mod(hb.x + hb.y, 4.0) < 1.0 && (t - 0.1) * 4.0 > dd) k = 1.0;
    if (mod(hb.x - hb.y, 4.0) < 1.0 && (t - 0.4) * 4.0 > dd) k = 1.0;
    if (mod(hb.y, 3.0) < 1.0 && (t - 0.7) * 4.0 > dd) k = 1.0;
    g.rgb = mix(g.rgb, uBg, (0.22 * t + 0.34 * k) * uLs);
    // (item 748) the air seen edge on, inside the rim on the sun's side. (Item 889, Raven: the
    // band was "so sharp it looks like a mistake".) It is a dither now: thickest at the very
    // edge, thinning inward to scattered pixels, with no line where it ends.
    float lit = max(0.0, dot((fc - uGlobe.xy) / max(1.0, length(fc - uGlobe.xy)), uSun));
    float ed = clamp((rr - 0.92) / 0.08, 0.0, 1.0); vec2 fb = floor(fc / (uLb * 0.5));
    float d2 = (BAY[int(mod(fb.x, 4.0)) + 4 * int(mod(fb.y, 4.0))] + 0.5) / 16.0;
    if (ed > 0.0 && lit * ed * ed * 0.6 > d2) g.rgb = mix(g.rgb, uHalo, (0.35 + 0.4 * ed) * min(1.0, uCor.y));
  }
  // (item 894) the lamps of the dark side: a square in the middle of each lit tile, as wide as uLC.z tiles, laid over a dot of
  // the plane by as much of the dot as it covers, as a canvas would lay it
  if (uLitOn == 1) {
    vec2 t = ((floor(uv * vec2(textureSize(tShade, 0))) + 0.5) / uLC.y - uLO) / uLC.x; float j = floor(t.y / uLWH.y), od = mod(j, 2.0), k = od > 0.5 ? (j + 1.0) * 0.5 : j * 0.5;
    t = vec2(mod(t.x + k * uLWH.x * 0.5, uLWH.x), t.y - j * uLWH.y); if (od > 0.5) t = uLWH - t;
    float h = 0.5 / (uLC.x * uLC.y), a = 0.0; ivec2 c = ivec2(floor(t));
    for (int q = 0; q < 9; q++) {
      ivec2 n = c + ivec2(q % 3 - 1, q / 3 - 1); vec2 m = vec2(n) + 0.5, w = clamp(min(t + h, m + uLC.z * 0.5) - max(t - h, m - uLC.z * 0.5), 0.0, 2.0 * h) / (2.0 * h);
      if (w.x * w.y <= 0.0 || n.y < 0 || n.y >= int(uLWH.y)) continue;
      n.x = (n.x + int(uLWH.x)) % int(uLWH.x); if (texelFetch(tLit, n, 0).r > 0.5) a += w.x * w.y;
    }
    g.rgb = mix(g.rgb, vec3(250.0, 189.0, 47.0) / 255.0, 0.6 * min(1.0, a));
  }
  if (uMapOn == 1) { g = over(g, texture(tMap, uv)); g = over(g, texture(tSpark, uv)); }
  o = g;
}`;
  // (item 894: the map's lines alone, over the towns the card has stamped)
  const PJ_FS3 = `#version 300 es
precision highp float; precision highp int;
uniform sampler2D tMap, tUV; out vec4 o;
void main() {
  vec4 e = floor(texelFetch(tUV, ivec2(gl_FragCoord.xy), 0) * 255.0 + 0.5); float u = e.r * 256.0 + e.g, v = e.b * 256.0 + e.a;
  if (u > 65534.5) discard;
  o = texture(tMap, vec2(u, v) / 65534.0);
}`;
  // The sky behind the globe (item 745). An engraved plate of the heavens in the theme's own
  // inks, drawn once for a world and kept: a ground with grain, a river of small stars, clouds
  // of stipple with hatching in their thick parts, a spiral cloud, a comet, a shower of
  // meteors, a ringed wanderer, and dotted figures between the bright stars. It turns with the
  // globe, slowly, and nothing in it is brighter than the lit land.
  function skyBuild() {
    const inks = "deep fg yellow aqua purple blue red orange line2".split(" ").map(n => hex(C(n)));
    const key = seed + "|" + inks.join();
    if (SKY.key === key && SKY.px) return false;
    SKY.key = key; SKY.n++; const t0 = performance.now();
    const w = SKY.w, h = SKY.h, [deep, fg, yel, aqu, pur, blu, red, ora, ln] = inks;
    let a = (seed * 9973 + 77) | 0;
    const R = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const hs = (x, y, k) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(k + seed, 1274126177); n = Math.imul(n ^ (n >>> 13), 1103515245); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
    // noise that meets itself round the sky's width
    const vn = (x, y, s, k) => { const P = w / s, fx = x / s, fy = y / s, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty), x0 = ((ix % P) + P) % P, x1 = (x0 + 1) % P;
      const p = hs(x0, iy, k), q = hs(x1, iy, k), r = hs(x0, iy + 1, k), t = hs(x1, iy + 1, k); return p + (q - p) * sx + (r - p) * sy + (p - q - r + t) * sx * sy; };
    const fbm = (x, y, k) => vn(x, y, 128, k) * 0.5 + vn(x, y, 64, k + 1) * 0.27 + vn(x, y, 32, k + 2) * 0.15 + vn(x, y, 16, k + 3) * 0.08;
    // four sheets: the far stars, the clouds' stipple, the clouds' drawn lines, and the near bodies
    const LF = new Float32Array(w * h * 3), LB = new Float32Array(w * h * 3), LL = new Float32Array(w * h * 3), LN = new Float32Array(w * h * 3);
    let L = LF;
    const put = (x, y, c, v) => { x = Math.round(x); y = Math.round(y); if (y < 0 || y >= h) return; x = ((x % w) + w) % w; const i = (y * w + x) * 3; for (let k = 0; k < 3; k++) { const q = c[k] * v; if (q > L[i + k]) L[i + k] = q; } };
    const wrapD = d => d - w * Math.round(d / w);
    const BAY = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    const TAU = Math.PI * 2;
    // the clouds: where each lies, how wide, and its ink
    const hues = [pur, aqu, red, blu, ora, pur, aqu];
    const clouds = hues.map((c, k) => ({ x: R() * w, y: h * (0.14 + 0.72 * R()), rx: 60 + R() * 110, ry: 36 + R() * 70, c, k: 10 + k * 7, hd: R() < 0.5 ? 1 : -1 }));
    const ph = R() * TAU, bw = h * 0.085;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const th = (BAY[(x & 3) + (y & 3) * 4] + 0.5) / 16;
      // the river of stars: a band that wanders across the sky, with dark rifts in it
      const yb = h * 0.5 + Math.sin(x / w * TAU + ph) * h * 0.2 + Math.sin(x / w * TAU * 2 + ph * 1.7) * h * 0.05;
      const d = (y - yb) / bw, e = d * d < 3.6 ? Math.exp(-d * d) : 0;
      const dens = e ? e * Math.min(1, Math.max(0, (fbm(x, y, 50) - 0.3) * 2.4)) * (fbm(x * 1.6, y * 1.6 + 300, 90) < 0.42 ? 0.15 : 1) : 0;
      if (dens > 0.03) {
        const r = hs(x, y, 3);
        if (r < dens * 0.2) put(x, y, fg, 0.2 + 0.45 * hs(x, y, 4) * hs(x, y, 5));
        else if (((x - y) & 3) === 0 && dens * 1.5 > th + 0.3) put(x, y, blu, 0.2); else if (((x + y) % 5) === 0 && dens * 1.5 > th + 0.75) put(x, y, blu, 0.26);
      }
      let bi = 0, bc = null;
      for (const q of clouds) {
        const dx = wrapD(x - q.x) / q.rx, dy = (y - q.y) / q.ry, g = dx * dx + dy * dy;
        if (g > 3) continue;
        const n = fbm(x + q.k * 31, y, q.k), eg = Math.exp(-g * 1.5) * Math.min(1, Math.max(0, (n - 0.3) * 2.6)); if (eg * 1.2 <= bi) continue;
        const rd = 1 - Math.abs(2 * fbm(x * 2 + q.k * 17, y * 2, q.k + 40) - 1), I = eg * (0.25 + 0.95 * rd * rd * rd);
        if (I > bi) { bi = I; bc = q; }
      }
      if (bc && bi > 0.04) {
        // Tone the way an engraver builds it, ink or no ink: one set of drawn lines, then a
        // closer set, then lines laid across them at other angles, each set fading in raggedly
        // as the light thickens. The first sets lie on one sheet and the crossing sets on
        // another, so they slide over each other when the globe turns.
        const hd = bc.hd, c = bc.c, on = thr => (bi - thr) * 6 > th, md = (q, m) => ((q % m) + m) % m === 0;
        let v = 0.05 * Math.min(1, bi * 3);
        if (md(x + hd * y, 6) && on(0.04)) v = 0.26 + 0.2 * bi;
        if (md(x + hd * y, 3) && on(0.28)) v = 0.3 + 0.3 * bi;
        L = LB; put(x, y, c, v); L = LL; v = 0;
        if (md(x - hd * y, 4) && on(0.16)) v = 0.26 + 0.3 * bi;
        if (md(2 * x + hd * y, 5) && on(0.4)) v = 0.36 + 0.36 * bi;
        if (md(y, 3) && on(0.6)) v = 0.48 + 0.4 * bi;
        const ct = bi > 0.24 ? fbm(x * 1.3 + bc.k * 9, y * 1.3, bc.k + 70) * 15 : 0; // and a few lines that run with the cloud's own grain
        if (bi > 0.24 && ct - Math.floor(ct) < 0.07 + 0.1 * bi && ((x + y) & 7) !== 0) v = Math.max(v, 0.3 + 0.42 * bi);
        if (v > 0) put(x, y, c, v);
        L = LF;
      }
      // the dark itself is worked: faint hatching that comes and goes across the ground
      if (((x + 2 * y) % 7) === 0) { const f = vn(x, y, 128, 300); if (f > 0.52 && (f - 0.52) * 9 > th) put(x, y, ln, 0.3); }
      if (((3 * x - y + 4096) % 9) === 0) { const f2 = vn(x + 500, y, 64, 310); if (f2 > 0.6 && (f2 - 0.6) * 9 > th) put(x, y, ln, 0.36); }
    }
    // a dotted great circle with its ticks, as on a star chart
    const ph2 = R() * TAU;
    for (let x = 0; x < w; x++) {
      const y = h * 0.5 + Math.sin(x / w * TAU + ph2) * h * 0.33;
      if (x % 5 === 0) put(x, y, ln, 0.5);
      if (x % 64 === 0) for (let k = -3; k <= 3; k++) put(x, y + k, ln, 0.55);
    }
    for (let x = 0; x < w; x++) { const y = h * 0.5 - Math.sin(x / w * TAU + ph2 + 1.3) * h * 0.24; if (x % 9 === 0) put(x, y, ln, 0.4); }
    // the stars: a great many faint, some with arms, a few with the long engraved rays
    const tintOf = r => r < 0.6 ? fg : r < 0.75 ? yel : r < 0.87 ? aqu : r < 0.95 ? ora : red;
    for (let k = 0; k < 2600; k++) { const b = R(); put(R() * w, R() * h, tintOf(R()), 0.16 + 0.6 * b * b * b); }
    const bright = [];
    for (let k = 0; k < 110; k++) {
      const x = Math.floor(R() * w), y = Math.floor(R() * h), c = tintOf(R()), v = 0.7 + R() * 0.25;
      put(x, y, c, v); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) put(x + dx, y + dy, c, v * 0.42);
      bright.push([x, y]);
    }
    for (let k = 0; k < 16; k++) {
      const x = Math.floor(R() * w), y = Math.floor(h * (0.06 + 0.88 * R())), c = tintOf(R()), n = 4 + Math.floor(R() * 5);
      put(x, y, fg, 1);
      for (let j = 1; j <= n; j++) { const v = 0.8 * (1 - j / (n + 1)); put(x + j, y, c, v); put(x - j, y, c, v); put(x, y + j, c, v); put(x, y - j, c, v); }
      for (let j = 1; j <= (n >> 1); j++) { const v = 0.45 * (1 - j / (n / 2 + 1)); put(x + j, y + j, c, v); put(x - j, y - j, c, v); put(x + j, y - j, c, v); put(x - j, y + j, c, v); }
      bright.push([x, y]); bright.push([x, y]);
    }
    // dotted figures from bright star to bright star
    const line = (x0, y0, x1, y1, c, v, gap) => { const dx = wrapD(x1 - x0), dy = y1 - y0, n = Math.max(Math.abs(dx), Math.abs(dy)) | 0; for (let j = 3; j < n - 2; j++) if (!gap || j % gap === 0) put(x0 + dx * j / n, y0 + dy * j / n, c, v); };
    for (let f = 0; f < 11; f++) {
      let cur = bright[Math.floor(R() * bright.length)]; const seen = [cur];
      for (let s = 0; s < 3 + Math.floor(R() * 3); s++) {
        let best = null, bd = 1e9;
        for (const q of bright) { if (seen.includes(q)) continue; const dd = Math.hypot(wrapD(q[0] - cur[0]), q[1] - cur[1]); if (dd > 18 && dd < bd && dd < 90) { bd = dd; best = q; } }
        if (!best) break; line(cur[0], cur[1], best[0], best[1], ln, 0.62, 3); seen.push(best); cur = best;
      }
    }
    // a spiral cloud, stippled, seen aslant
    { const cx = R() * w, cy = h * (0.2 + 0.6 * R()), rot = R() * TAU, sq = 0.45 + R() * 0.25, c = yel;
      for (let arm = 0; arm < 2; arm++) for (let j = 0; j < 520; j++) {
        const t = R() * 3.4 * Math.PI, r = 2 + t * 4.2 + (R() - 0.5) * (2 + t), an = t + arm * Math.PI, ex = Math.cos(an) * r, ey = Math.sin(an) * r * sq;
        put(cx + ex * Math.cos(rot) - ey * Math.sin(rot), cy + ex * Math.sin(rot) + ey * Math.cos(rot), R() < 0.3 ? fg : c, 0.25 + 0.45 * Math.exp(-t / 5) * R());
      }
      for (let j = 0; j < 40; j++) { const an = R() * TAU, r = R() * 4; put(cx + Math.cos(an) * r, cy + Math.sin(an) * r * sq, fg, 0.5); }
      put(cx, cy, fg, 0.75);
    }
    // tight swarms of stars, and a pair of doubles
    for (let k = 0; k < 6; k++) { const cx = R() * w, cy = h * (0.1 + 0.8 * R()), rr = 5 + R() * 9, c = tintOf(R());
      for (let j = 0; j < 90; j++) { const an = R() * TAU, r = rr * Math.pow(R(), 1.8); put(cx + Math.cos(an) * r, cy + Math.sin(an) * r, R() < 0.5 ? fg : c, 0.25 + 0.6 * Math.exp(-r / rr * 2.5)); } }
    // a horned moon with two small companions
    L = LN;
    { const cx = Math.floor(R() * w), cy = Math.floor(h * (0.25 + 0.5 * R())), r = 5;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const dd = dx * dx + dy * dy; if (dd > r * r + 1) continue; const cut = (dx - 2.4) * (dx - 2.4) + (dy + 1) * (dy + 1) < r * r; put(cx + dx, cy + dy, fg, cut ? (((dx + dy) & 3) === 0 ? 0.2 : 0.07) : 0.72); }
      put(cx + 12, cy - 3, fg, 0.6); put(cx - 15, cy + 5, yel, 0.5); for (let t = 0; t < 60; t++) if (t % 3 === 0) put(cx + Math.cos(t / 60 * TAU) * 15.5, cy + Math.sin(t / 60 * TAU) * 6, ln, 0.5); }
    // the comet: a bright head, a fan of drawn lines for the tail, the long ones curving
    const comet = (cx, cy, an, len, c) => {
      for (let k = -6; k <= 6; k++) {
        let x = cx, y = cy, dir = an + k * 0.045; const ll = len * (1 - Math.abs(k) / 9) * (0.7 + R() * 0.3);
        for (let j = 0; j < ll; j++) { x += Math.cos(dir); y += Math.sin(dir); dir += 0.0016 + k * 0.00025; if (j > 2 && ((j + k * 3) % (k % 2 ? 5 : 7)) !== 0) put(x, y, k % 3 ? c : fg, 0.75 * Math.pow(1 - j / ll, 1.4) + 0.08); }
      }
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) { const dd = Math.abs(dx) + Math.abs(dy); if (dd <= 2) put(cx + dx, cy + dy, fg, dd === 0 ? 1 : dd === 1 ? 0.85 : 0.5); }
    };
    comet(R() * w, h * (0.18 + 0.2 * R()), 0.5 + R() * 0.5, 150 + R() * 60, aqu);
    comet(R() * w, h * (0.68 + 0.18 * R()), Math.PI + 0.4 + R() * 0.4, 60 + R() * 30, ora);
    // meteors falling out of one point of the sky
    for (let s = 0; s < 2; s++) { const rx = R() * w, ry = h * (0.15 + 0.7 * R());
      for (let k = 0; k < 20; k++) { const an = R() * TAU, r0 = 14 + R() * 80, ll = 5 + R() * 16 + r0 * 0.12;
        for (let j = 0; j < ll; j++) put(rx + Math.cos(an) * (r0 + j), ry + Math.sin(an) * (r0 + j) * 0.8, j > ll - 2 ? fg : yel, 0.15 + 0.6 * Math.pow(j / ll, 2)); } }
    // a ringed wanderer, lit from one side, its dark limb hatched
    { const cx = Math.floor(R() * w), cy = Math.floor(h * (0.2 + 0.6 * R())), r = 6, c = ora;
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (dx * dx + dy * dy > r * r + 2) continue; const lit = (-dx - dy * 0.6) / r; put(cx + dx, cy + dy, c, lit > 0.25 ? 0.55 : lit > -0.3 ? (((dx + dy) & 1) ? 0.45 : 0.3) : (((dx - dy) & 3) === 0 ? 0.3 : 0.12)); if (dy === -2 || dy === 2) put(cx + dx, cy + dy, c, 0.22); }
      for (let t = 0; t < 400; t++) { const an = t / 400 * TAU, ex = Math.cos(an) * 14, ey = Math.sin(an) * 3.6, x = ex * 0.94 - ey * 0.34, y = ex * 0.34 + ey * 0.94; if (Math.sin(an) < 0 && Math.abs(ex) < r - 1) continue; put(cx + x, cy + y, yel, 0.5); put(cx + x * 0.84, cy + y * 0.84, yel, 0.28); }
    }
    // the far sheet onto the ground: the pack's deep, darkened, with a paper's grain
    const sheet = (S, ground) => { const px = new Uint8Array(w * h * 4);
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        const g = ground ? 0.62 + 0.1 * vn(x, y, 64, 200) + (hs(x, y, 9) - 0.5) * 0.12 + ((x + y * 3) % 7 === 0 ? 0.03 : 0) : 0;
        for (let k = 0; k < 3; k++) px[i * 4 + k] = Math.min(255, deep[k] * g + S[i * 3 + k] * 0.85);
        px[i * 4 + 3] = 255;
      }
      return px; };
    SKY.px = [sheet(LF, true), sheet(LB), sheet(LL), sheet(LN)];
    SKY.ms = performance.now() - t0;
    return true;
  }
  function pjGL() {
    if (PJ.gl) return PJ.gl;
    const cv = document.createElement("canvas"); cv.id = "proj"; cv.setAttribute("aria-hidden", "true");
    const gl = cv.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: true });
    if (!gl) return null;
    const sh = (t, src) => { const o2 = gl.createShader(t); gl.shaderSource(o2, src); gl.compileShader(o2); if (!gl.getShaderParameter(o2, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o2)); return o2; };
    const prog = fs => { const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, PJ_VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(pr, 0, "p"); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr)); return pr; };
    cardCount(gl, 1);
    const pA = prog(PJ_FS), pB = prog(PJ_FS2), pC = prog(PJ_FS3);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = (unit, filter) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    // units: 0..3 the layers, 4 the area tables, 5 the kept places
    const T = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(k => tex(k, gl.NEAREST));
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); // 10: the aether's sheet, read smoothly
    // (the ground and the light keep smaller copies of themselves for the squeezed parts: item 767)
    for (let k = 0; k < 2; k++) { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, T[k]); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
    const tb = pjTables(), D = new Float32Array((PJ_NT + 1) * (PJ_NA + 1));
    for (let i = 0; i < PJ_NA * (PJ_NT + 1); i++) D[i] = tb.c[i];
    for (let i = 0; i <= PJ_NA; i++) D[PJ_NA * (PJ_NT + 1) + i] = tb.m[i];
    gl.activeTexture(gl.TEXTURE4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, PJ_NT + 1, PJ_NA + 1, 0, gl.RED, gl.FLOAT, D);
    for (let k = 0; k < 4; k++) { gl.activeTexture(gl.TEXTURE0 + k); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
    gl.useProgram(pA); const uA = uniformsOf(gl, pA);
    gl.uniform1i(uA("tTab"), 4);
    gl.uniform3fv(uA("uTV[0]"), PJ_TV.flat()); gl.uniform1iv(uA("uMiss[0]"), PJ_MISS);
    gl.uniformMatrix3fv(uA("uMinv[0]"), false, PJ_MINV.flatMap(M => M.flat())); gl.uniform2fv(uA("uPV[0]"), PJ_FACES.flatMap(F2 => F2.pv.flat()));
    gl.uniform1f(uA("uHT"), PJ_HT);
    gl.useProgram(pB); const uB = uniformsOf(gl, pB);
    ["tShade", "tSea", "tMap", "tSpark"].forEach((n, k) => gl.uniform1i(uB(n), k)); gl.uniform1i(uB("tUV"), 5); ["tSky", "tSkyB", "tSkyL", "tSkyN"].forEach((n, k) => gl.uniform1i(uB(n), 6 + k)); gl.uniform1i(uB("tAe"), 10);
    gl.uniform1i(uB("tLit"), 27);
    gl.useProgram(pC); { const uC = uniformsOf(gl, pC); gl.uniform1i(uC("tMap"), 2); gl.uniform1i(uC("tUV"), 5); }
    const lit = gl.createTexture(); gl.activeTexture(gl.TEXTURE27); gl.bindTexture(gl.TEXTURE_2D, lit); for (const [q, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, q, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, 1, 1, 0, gl.RED, gl.UNSIGNED_BYTE, new Uint8Array(4));
    const fb = gl.createFramebuffer();
    cv.addEventListener("webglcontextlost", cardLost);
    map.parentNode.insertBefore(cv, $("sparks").nextSibling);
    PJ.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    PJ.gl = { gl, cv, pA, pB, pC, lit, uA, uB, T, fb, key: "" };
    return PJ.gl;
  }
  // lay the layers that changed in again, and draw; the places are reckoned again only when
  // the view moved
  function pjPaint() {
    const G = PJ.gl; if (!G || !PJ.on) return;
    const tp0 = BENCH ? performance.now() : 0, dirty0 = PJ.pend ? 0 : PJ.dirty;   // (?bench: while a new box is drawn no layer is sent, so none is counted)
    const gl = G.gl, cv = G.cv, real = window.devicePixelRatio || 1, dpr = real / sharpK(), w = Math.round(PJ.sw * dpr), h = Math.round(PJ.sh * dpr);   // (item 896: at half sharpness the picture has half the dots each way; the plane it reads is unchanged)
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h);
    // (the box whose pictures the card holds: the one being drawn, or while that is not yet whole the one before it)
    const B = PJ.pend && PJ.show ? PJ.show : { ox, oy, cw, pbw: PJ.pbw, pbh: PJ.pbh, dx: 0, dy: 0 }, rx = PJ.uRef[0] + B.dx, ry = PJ.uRef[1] + B.dy;
    const key = [w, h, PJ.mode, PJ.lon0, PJ.lat0, PJ.S, B.ox, B.oy, B.cw, B.pbw, B.pbh, rx, ry, W, H].join("|");
    if (key !== G.key) {
      G.key = key; gl.useProgram(G.pA); const u = G.uA;
      // (item 859: the sheet of places is the screen's size. It was made anew for every frame of a turn or a zoom; it is made when that size changes, and drawn over whole otherwise)
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, G.T[5]);
      gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb);
      if (G.tw !== w || G.th !== h) { G.tw = w; G.th = h; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, G.T[5], 0); }
      gl.uniform1i(u("uMode"), PJ.mode); gl.uniform1f(u("uLon0"), PJ.lon0); gl.uniform1f(u("uLat0"), PJ.lat0); gl.uniform1f(u("uS"), PJ.S); gl.uniform1f(u("uDpr"), dpr); gl.uniform1f(u("uCw"), B.cw);
      gl.uniform2f(u("uBox"), PJ.sw, PJ.sh); gl.uniform2f(u("uPB"), B.pbw, B.pbh); gl.uniform2f(u("uO"), B.ox, B.oy); gl.uniform2f(u("uRef"), rx, ry); gl.uniform2f(u("uWH"), W, H);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      PJ.places = (PJ.places || 0) + 1;
    }
    const sea = SEA_GL && SEA_GL.cv && SEA_GL.cv.style.display !== "none" && SEA_GL.cv.width > 1;
    // (item 890: the light is painted here, straight into its texture, where the machine can)
    const home = sea ? lightHome() : null, src = [shc, sea ? SEA_GL.cv : null, map, stampsOn() ? null : $("sparks")];
    if (!src[3] && !G.noSpark) { G.noSpark = true; PJ.has[3] = null; gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, G.T[3]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); } else if (src[3]) G.noSpark = false;   // (item 892: the movers are stamped after the picture, and their old layer is empty)
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    if (!PJ.pend) src.forEach((c, k) => { if (!c || !(PJ.dirty & (1 << k)) || !c.width || (PJ.hold & (1 << k))) return; if (k === 0 && SQ.plan && G.sq) { squaresPaint(); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, G.T[0]); gl.generateMipmap(gl.TEXTURE_2D); PJ.has[0] = PJ.at[0]; gl.viewport(0, 0, w, h); return; } if (k === 0 && G.sq) G.sq.tw = 0;   /* (PJ.hold: the meter's trial keeps a layer back, item 931) */ if (k === 1 && home) { lightPass(home); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, G.T[1]); gl.generateMipmap(gl.TEXTURE_2D); PJ.has[1] = PJ.at[1]; gl.viewport(0, 0, w, h); return; } if (k === 1 && G.light) G.light.tw = 0; gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, G.T[k]); /* (item 859: the light's canvas may be larger than the box; its top left part is taken) */ if (k === 1 && SEA_GL.uw && (c.width !== SEA_GL.uw || c.height !== SEA_GL.uh)) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SEA_GL.uw, SEA_GL.uh, 0, gl.RGBA, gl.UNSIGNED_BYTE, c); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); if (k < 2) gl.generateMipmap(gl.TEXTURE_2D); PJ.has[k] = PJ.at[k]; PJ.sent = PJ.sent || [0, 0, 0, 0]; PJ.sent[k]++; });
    // (?bench: a layer the card holds that was drawn for another box than the one this frame is placed by shows the
    // wrong lands for a frame: items 844, 846. Counted per layer, and none may ever be counted.)
    if (BENCH) { const bk = B.ox + "|" + B.oy + "|" + B.cw; PJ.off = PJ.off || [0, 0, 0, 0]; src.forEach((c, k) => { if (c && PJ.has[k] && PJ.has[k] !== bk) { PJ.off[k]++; PJ.early = (PJ.early || 0) + 1; } }); }
    if (PJ.pend) PJ.dirty &= 15; else { PJ.dirty = 0; PJ.show = B; }   // (layers that wait for their box stay owed)
    gl.useProgram(G.pB); const u = G.uB, c3 = n => hex(C(n)).map(v => v / 255);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, G.T[5]);
    gl.uniform1i(u("uSeaOn"), sea ? 1 : 0);
    gl.uniform1f(u("uDim"), document.body.classList.contains("choosing") && !document.body.classList.contains("plate") || document.body.classList.contains("wire") ? 1 : 0);
    gl.uniform3fv(u("uBg"), c3("deep")); gl.uniform3fv(u("uRim"), c3("line2"));
    const sky = PJ.mode === 0 && VIEW.sky !== false;
    if (sky) {
      if (skyBuild() || G.skyN !== SKY.n) { G.skyN = SKY.n; SKY.px.forEach((px, k) => { gl.activeTexture(gl.TEXTURE6 + k); gl.bindTexture(gl.TEXTURE_2D, G.T[6 + k]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, SKY.w, SKY.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, px); }); }
      const sp = 2 * dpr, lo = PJ.lon0 / (2 * Math.PI) * SKY.w, la = PJ.lat0, cx = SKY.w / 2 - w / sp / 2, cy = (SKY.h - h / sp) / 2;
      // how far each sheet slides for the turn: the far stars least, the near bodies most; in
      // calm motion the whole sky moves as one sheet
      const one = VIEW.calm || matchMedia("(prefers-reduced-motion: reduce)").matches, at = (k, dx, dy) => [Math.round(cx + lo * (one ? 1 : k) + (one ? 0 : dx)), Math.round(cy - la * 50 * (one ? 1 : k) + (one ? 0 : dy))];
      const ph = PJ.lon0 * 3, pv = PJ.lat0 * 5;
      const O = [at(1, 0, 0), at(2, Math.sin(ph) * 5, Math.cos(pv) * 3), at(2, Math.sin(ph + 2.1) * 5, Math.cos(pv + 2.1) * 3), at(2, Math.sin(ph + 4.2) * 5, Math.cos(pv + 4.2) * 3), at(2, Math.sin(ph * 0.7 + 1) * 9, Math.sin(pv * 0.8) * 6), at(3, 0, 0)];
      gl.uniform1f(u("uSkyPx"), sp); gl.uniform1f(u("uH"), h); gl.uniform3f(u("uGlobe"), w / 2, h / 2, PJ.S * dpr); gl.uniform1f(u("uLb"), HATCH.lb * dpr); gl.uniform1f(u("uLs"), HATCH.ls);
      // where the sun stands on the screen, for the halo's bright side (upper left when the night is off)
      let sx = -0.6, sy = -0.8;
      if (nightOn() && NIGHT.phase !== null) { const sn = sunDir(), ls = Math.asin(Math.max(-1, Math.min(1, sn[0]))), dl = Math.atan2(sn[2], sn[1]) - PJ.lon0, c = Math.cos(ls), X = c * Math.sin(dl), Y = Math.cos(PJ.lat0) * Math.sin(ls) - Math.sin(PJ.lat0) * c * Math.cos(dl), n = Math.hypot(X, Y); if (n > 0.05) { sx = X / n; sy = -Y / n; } }
      gl.uniform2f(u("uSun"), sx, sy); gl.uniform3fv(u("uHalo"), c3("yellow").map((v, k) => v * 0.7 + c3("fg")[k] * 0.3)); gl.uniform3fv(u("uHalo2"), c3("orange")); gl.uniform3fv(u("uAe1"), c3("red").map(v => v * 0.85)); gl.uniform3fv(u("uAe2"), c3("purple"));
      gl.uniform4fv(u("uCor"), CORONA[VIEW.corona === undefined ? 2 : VIEW.corona] || CORONA[2]);
      gl.uniform1f(u("uAt"), AE.t % 1000); gl.uniform3fv(u("uAe3"), c3("aqua"));
      if (VIEW.corona === 4) { const aw = Math.ceil(w / sp), ah = Math.ceil(h / sp); if (aeDraw(aw, ah, w / 2 / sp, h / 2 / sp, PJ.S * dpr / sp) || G.aeN !== AE.n) { G.aeN = AE.n; gl.activeTexture(gl.TEXTURE10); gl.bindTexture(gl.TEXTURE_2D, G.T[10]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, AE.cv); } }
      SKY.tm = skyQuiet() ? 0 : 0.25 + Math.floor(performance.now() / 250) * 0.25 % 4000; gl.uniform1f(u("uTm"), SKY.tm);
      gl.uniform2fv(u("uSkyO[0]"), O.flat());
    }
    gl.uniform1i(u("uSky"), sky ? 1 : 0);
    const mt = sky && SKY.met ? Math.min(1, (performance.now() - SKY.met.t0) / SKY.met.ms) : 0;
    gl.uniform1f(u("uMetT"), mt > 0 && mt < 1 ? Math.ceil(mt * 14) / 14 : 0);
    if (mt > 0 && mt < 1) { gl.uniform4f(u("uMet"), SKY.met.x, SKY.met.y, SKY.met.dx, SKY.met.dy); gl.uniform3fv(u("uInk"), c3("fg")); }
    // (item 894: with the towns on the card the picture is made in heights: the ground, its light and the lamps; the towns;
    // the map's lines; the seats and the arms; and the movers over all)
    const marks = src[3] === null && mrecOn(), lamps = marks && LOOP && SL[1] && GL === "terrain" && nightOn() && NIGHT.lit ? 1 : 0, split = marks && STAMPS[1].n > 0;
    gl.uniform1i(u("uMapOn"), split ? 0 : 1); gl.uniform1i(u("uLitOn"), lamps);
    if (lamps) {
      if (G.litAt !== NIGHT.built || G.litOf !== NIGHT.lit) { G.litAt = NIGHT.built; G.litOf = NIGHT.lit; gl.activeTexture(gl.TEXTURE27); gl.bindTexture(gl.TEXTURE_2D, G.lit); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, W, H, 0, gl.RED, gl.UNSIGNED_BYTE, litSheet()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); }
      gl.uniform2f(u("uLO"), B.ox, B.oy); gl.uniform2f(u("uLWH"), W, H); gl.uniform3f(u("uLC"), B.cw, real, nightPx(B.cw) / B.cw);
    }
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    if (split) { stampPaint(1); gl.useProgram(G.pC); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.disable(gl.BLEND); }
    if (marks) stampPaint(2);
    stampPaint();
    PJ.frames = (PJ.frames || 0) + 1;
    pjSigns();
    if (BENCH) { gl.finish(); const dt = performance.now() - tp0; PJ.ms = (PJ.ms || 0) + dt; PJ.up = (PJ.up || 0) + (dirty0 & 4 ? 1 : 0); }
  }
  // ---- signposts: the map's names on a projected map (item 766) ----
  // Raven, 22 Dec: "theres odd map text distortion on globe mode. find a fix, perhaps making the
  // labels 2d signposts". A name lettered on the plane was set through the inverse of the
  // projection's bend at its middle, which holds for a mark a few pixels wide and not for a word:
  // its ends curled over the sphere. So the names are not on the plane at all here. atlasNames
  // hands each one over (pjSign) and they are lettered flat on a canvas over the projection, each
  // pinned to its place on the world: none behind the globe, fading toward its rim, and none over
  // another, in the order handed over (your realm, the larger realms, the waters, the regions).
  function pjSign(tx, ty, dys, parts, o) {
    if (!PJ.signs) PJ.signs = new Map();
    const key = parts[0][0] + "|" + Math.round(tx * 4) + "|" + Math.round(ty * 4); if (PJ.signs.has(key)) return;
    const ll = pjPlaneLL(tx, ty);
    PJ.signs.set(key, { lon: ll[0], lat: ll[1], dys, parts, o });
  }
  const PJ_RIM = 0.97, PJ_FADE = 0.14;   // (of the globe's radius: past the first no name, the second is how wide the fade is)
  // Item 847 (Raven, 23 Dec: "the 2d map name signposts flicker and reposition during map movements too eagerly. the
  // repositioning is good but should happen less frequently"). Every paint used to settle every name afresh: which of
  // its spots was free, and whether it had one at all, so through a turn names hopped and blinked as their neighbours
  // slid by. Now each name remembers its spot (PJ.signMem). While the view moves it rides with its place and keeps the
  // spot it has; it takes another only when it would plainly lie over a name before it, and a name that had no room
  // waits. When the view has rested (PJ_SETTLE) all are settled again, each trying its own spot first. A name that
  // does change spot slides there, and one that comes or goes fades (PJ_EASE), so none blinks.
  const PJ_SETTLE = 450, PJ_EASE = 220, PJ_LAP = 6;   // (ms after the last move; ms a slide or fade takes; px two names may lie over one another mid-move)
  let PJ_STICK = true;
  function pjSigns() {
    let cv = PJ.signCv;
    if (!cv) { cv = PJ.signCv = document.createElement("canvas"); cv.id = "projsign"; cv.setAttribute("aria-hidden", "true"); PJ.gl.cv.after(cv); }
    const dpr = window.devicePixelRatio || 1, w = Math.round(PJ.sw * dpr), h = Math.round(PJ.sh * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, PJ.sw, PJ.sh);
    g.textAlign = "left"; g.textBaseline = "middle"; g.lineJoin = "round";
    const now = performance.now(), vk = PJ.mode + "|" + PJ.lon0 + "|" + PJ.lat0 + "|" + PJ.S + "|" + PJ.sw + "|" + PJ.sh;
    if (vk !== PJ.signView) { PJ.signView = vk; PJ.signMoved = now; }
    const moving = PJ_STICK && now - (PJ.signMoved || 0) < PJ_SETTLE, dt = Math.min(100, now - (PJ.signAt || now)), step = PJ_STICK ? dt / PJ_EASE : 1; PJ.signAt = now;
    const mem = PJ.signMem || (PJ.signMem = new Map()), st = PJ.signStat || (PJ.signStat = { moves: 0, flips: 0, jumps: 0 });
    const placed = [], hit = (q, b, lap) => q[0] + lap < b[2] && b[0] + lap < q[2] && q[1] + lap < b[3] && b[1] + lap < q[3], shown = [], met = new Set();
    let easing = false;
    for (const s of (PJ.signs || []).values()) {
      const o = s.o;
      if (o.block) { const at = pjLLScreen(s.lon, s.lat); if (at) { const X = Math.round(at[0]); placed.push([X - o.block, at[1] - o.block, X + o.block, at[1] + o.block]); } continue; }
      let name = s.parts[0][0]; while (met.has(name)) name += "#"; met.add(name);
      let m = mem.get(name); if (!m) mem.set(name, m = { lon: s.lon, lat: s.lat, dy: null, a: 0, ex: 0, ey: 0, on: false });
      // (the name's place on the world is found afresh at each drawing of the map; mid-move it keeps the one it has)
      if (!moving || !m.on) {
        if (m.on && m.dy != null && (m.lon !== s.lon || m.lat !== s.lat)) { const p0 = pjLLScreen(m.lon, m.lat), p1 = pjLLScreen(s.lon, s.lat); if (p0 && p1 && Math.hypot(p0[0] - p1[0], p0[1] - p1[1]) > 2) st.jumps++; if (p0 && p1 && Math.hypot(p0[0] - p1[0], p0[1] - p1[1]) < 240) { m.ex += p0[0] - p1[0]; m.ey += p0[1] - p1[1]; } }
        m.lon = s.lon; m.lat = s.lat;
      }
      const at = pjLLScreen(m.lon, m.lat);
      let fade = 1, off = !at;
      if (at && PJ.mode === 0) { const r = Math.hypot(at[0] - PJ.sw / 2, at[1] - PJ.sh / 2) / PJ.S; if (r > PJ_RIM) off = true; else fade = Math.min(1, (PJ_RIM - r) / PJ_FADE); }
      if (at && (at[0] < -40 || at[1] < -40 || at[0] > PJ.sw + 40 || at[1] > PJ.sh + 40)) off = true;
      // (out of sight it forgets its spot, and is settled as a new name when it comes back)
      if (off) { m.on = false; m.dy = null; m.a = 0; m.ex = m.ey = 0; continue; }
      const X = Math.round(at[0]);
      g.font = o.font; if ("letterSpacing" in g) g.letterSpacing = o.space;
      const ws = s.parts.map(p => g.measureText(p[0]).width), tw = ws.reduce((a, b) => a + b, 0), hh = o.hh || 11, box = d => { const y = Math.round(at[1] + d); return [X - tw / 2 - 7, y - hh, X + tw / 2 + 7, y + hh]; };
      const free = (d, lap) => !placed.some(q => hit(q, box(d), lap));
      // (a name whose end would hang past the globe's edge, over the dark, is left out)
      const hangs = d => PJ.mode === 0 && !o.must && Math.max(Math.hypot(X - tw / 2 - PJ.sw / 2, at[1] + d - PJ.sh / 2), Math.hypot(X + tw / 2 - PJ.sw / 2, at[1] + d - PJ.sh / 2)) > PJ.S * (moving && m.on && m.dy != null ? 1.04 : 0.99);   // (mid-move a name already standing may reach a little past: it is fading there anyway)
      const was = m.dy, first = !m.on; let dy = null;
      if (moving && m.on) {
        // (mid-move: the spot it has, unless it now plainly lies over a name before it; one that had no room waits)
        if (was != null) dy = free(was, PJ_LAP) ? was : s.dys.find(d => free(d, 0));
      } else {
        dy = was != null && s.dys.includes(was) && free(was, 0) ? was : s.dys.find(d => free(d, 0));
      }
      if (dy == null && o.must) dy = was != null ? was : s.dys[Math.min(1, s.dys.length - 1)];
      if (dy != null && hangs(dy)) dy = null;
      if (!first) { if ((was == null) !== (dy == null)) st.flips++; else if (was != null && was !== dy) st.moves++; }
      if (dy != null && was != null && dy !== was) m.ey += was - dy;   // (it slides to the new spot from the old)
      if (dy != null) { m.dy = dy; placed.push(box(dy)); } else m.dy = null;   // (one that lost its spot mid-move waits for the rest: it does not try again each frame)
      const want = dy != null ? 1 : 0;
      // (a name seen for the first time, as when the map opens or it turns into sight at the rim, is simply there)
      if (first) { m.a = want; m.ex = m.ey = 0; } else m.a = want > m.a ? Math.min(want, m.a + step) : Math.max(want, m.a - step);
      m.on = true; m.last = dy != null ? dy : m.last;
      const k = Math.max(0, 1 - step * 1.2); m.ex *= k; m.ey *= k; if (Math.abs(m.ex) < 0.5) m.ex = 0; if (Math.abs(m.ey) < 0.5) m.ey = 0;
      if (m.a !== want || m.ex || m.ey) easing = true;
      if (m.a <= 0 || m.last == null) continue;
      const DX = Math.round(X + m.ex), Y = Math.round(at[1] + m.last + m.ey);
      if (dy != null) shown.push([s.parts[0][0], DX, Y, tw, fade]);
      g.globalAlpha = (o.alpha == null ? 1 : o.alpha) * fade * m.a; g.strokeStyle = "rgba(0,0,0," + (o.sa || 0.8) + ")"; g.lineWidth = o.lw || 3;
      let x = DX - tw / 2;
      s.parts.forEach((p, i) => { g.strokeText(p[0], x, Y); g.fillStyle = p[1]; g.fillText(p[0], x, Y); x += ws[i]; });
    }
    for (const [n, m] of mem) if (!met.has(n)) mem.delete(n);
    g.globalAlpha = 1; PJ.shown = shown;
    // (a paint is owed while a name slides or fades, and until the view has rested and the names are settled again)
    if (easing || moving) PJ.dirty |= 16;
  }
  // (?bench: the farthest two plane points a hundredth of a tile apart land from one another on the sphere, in tiles: near a
  // hundredth where the ground is whole, a quarter of a tile where wedges did not meet: item 849)
  if (BENCH) BENCH.tear = (n = 6000) => { let s = 7, worst = 0; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296, ta = pjTileAngle(), v = (x, y) => { const l = pjPlaneLL(x, y); return pjLL(l[0], l[1]); };
    for (let i = 0; i < n; i++) { const x = rnd() * W, y = 1 + rnd() * (H - 2), a = rnd() * 6.283, p = v(x, y), q = v(x + 0.01 * Math.cos(a), y + 0.01 * Math.sin(a)); worst = Math.max(worst, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) / ta); } return worst; };
  if (BENCH) BENCH.signStat = () => Object.assign({}, PJ && PJ.signStat || { moves: 0, flips: 0 });
  if (BENCH) BENCH.signStick = v => { PJ_STICK = !!v; };
  // (each name shown: its words, where its middle stands in the box, its width and how far it has faded)
  if (BENCH) BENCH.signs = () => (PJ && PJ.shown || []).map(s => s.slice());
  // (the chosen projection follows the world: on once a world of the Ground is laid out, off for
  // an old save's flat map, which has no sphere under it)
  // The sky's one live touch: now and then a star falls, outside the globe, and is gone in under
  // a second. None while the page is calm, hidden or set to no effects, or asks for less motion.
  // the corona's settings (View): off, faint, as made, blazing, aether; each is how far it
  // reaches, how bright, how many motes, and whether the aether's plasma is on
  const CORONA = [[0, 0, 0, 0], [0.55, 0.6, 0.4, 0], [1, 1, 1, 0], [2.4, 1.25, 2.4, 0], [1.3, 1, 0.6, 1]];
  function skyQuiet() { return !PJ || PJ.mode !== 0 || VIEW.sky === false || VIEW.calm || SKY.still || document.hidden || (typeof JU !== "undefined" && JU.lvl === 0) || matchMedia("(prefers-reduced-motion: reduce)").matches; }
  function skyFall() {
    // it starts outside the globe's disc, somewhere in the box
    const sw = PJ.sw / 2, sh = PJ.sh / 2;
    for (let k = 0; k < 30; k++) {
      const x = Math.random() * sw, y = Math.random() * sh * 0.8, an = 0.5 + Math.random() * 0.7, len = 50 + Math.random() * 50, dx = Math.cos(an) * len * (Math.random() < 0.5 ? -1 : 1), dy = Math.sin(an) * len;
      const out = (px, py) => Math.hypot(px * 2 - sw, py * 2 - sh) > PJ.S + 12;
      if (out(x, y) && out(x + dx, y + dy) && out(x + dx / 2, y + dy / 2)) { SKY.met = { x: Math.round(x), y: Math.round(y), dx, dy, t0: performance.now(), ms: 650 + len * 4 }; SKY.falls = (SKY.falls || 0) + 1; return true; }
    }
    return false;
  }
  // THE AETHER'S PLASMA (item 750). A simple physical sim, not a drawing: every streamer and
  // arch is a chain of points. Each point is pulled back toward its place in the structure's
  // resting shape (the field's tension, strong at the feet and weak far out), keeps its distance
  // from its neighbours, and is pushed by a slow wind that swirls and blows outward. Arches
  // stand with both feet in the planet's air and swell as they age; a ripe one tears a foot
  // free, whips, lets go with the other and is carried off as a ribbon that stretches thin and
  // fades, and a new arch grows somewhere else. Lengths are in globe radii round the centre.
  const AE = { N: 12, S: [], cv: null, n: 0, t: 0, last: 0, torn: 0, dirty: true };
  function aeRnd() { AE.seed = (Math.imul(AE.seed || 9173, 1103515245) + 12345) | 0; return ((AE.seed >>> 8) & 0xffff) / 65536; }
  function aeNew(kind, s) {
    const N = AE.N; s = s || { p: new Float32Array(2 * N), q: new Float32Array(2 * N), r: new Float32Array(2 * N) };
    s.kind = kind; s.hue = aeRnd() < 0.3 ? 0.5 + 0.5 * aeRnd() : 0; s.a = aeRnd() * 2 * Math.PI; s.age = 0; s.grow = 0; s.torn = -1; s.fade = 1;
    if (kind === 0) { s.len = 0.4 + 1.2 * aeRnd() * aeRnd(); s.bend = (aeRnd() - 0.5) * 0.9; s.w = 0.05 + 0.09 * aeRnd(); s.life = 1e9; }
    else { s.span = 0.14 + 0.34 * aeRnd(); s.h = 0.07 + 0.16 * aeRnd(); s.w = 0.022 + 0.03 * aeRnd(); s.life = 40 + 100 * aeRnd(); s.lean = (aeRnd() - 0.5) * 0.5; }
    aeRest(s); s.p.set(s.r); s.q.set(s.r); return s;
  }
  // where each point would rest: a streamer stands out and leans; an arch is a loop between two feet
  function aeRest(s) {
    const N = AE.N, g = s.grow;
    for (let i = 0; i < N; i++) { const u = i / (N - 1); let r, a;
      if (s.kind === 0) { r = 0.985 + s.len * g * u; a = s.a + s.bend * u * u; }
      else { const sw = 1 + 0.9 * Math.min(1, s.age / s.life); r = 0.985 + s.h * g * sw * Math.pow(Math.sin(Math.PI * u), 0.7); a = s.a + s.span * (u - 0.5) * (1 + 0.25 * g * Math.sin(Math.PI * u)) + s.lean * s.h * g * Math.sin(Math.PI * u); }
      s.r[2 * i] = r * Math.cos(a); s.r[2 * i + 1] = r * Math.sin(a); }
  }
  // the wind: a slow swirl (the curl of a drifting stream function, so it neither piles up nor thins) and a push outward
  function aeWind(x, y, t, o) {
    const a = 2.3 * x + 0.27 * t, b = 1.9 * y - 0.21 * t, c = 4.1 * y + 1.3 * x + 0.33 * t, d = 3.7 * x - 1.1 * y - 0.29 * t;
    const r = Math.hypot(x, y) || 1, push = 0.35 * Math.max(0, r - 1);
    o[0] = -1.9 * Math.sin(a) * Math.sin(b) + 0.5 * 4.1 * Math.cos(c) - 0.4 * -1.1 * Math.cos(d) + push * x / r;
    o[1] = -2.3 * Math.cos(a) * Math.cos(b) - 0.5 * 1.3 * Math.cos(c) - 0.4 * 3.7 * Math.cos(d) + push * y / r;
  }
  function aeStep(dt) {
    const N = AE.N, W = [0, 0]; AE.t += dt;
    if (!AE.S.length) { for (let k = 0; k < 14; k++) AE.S.push(aeNew(0)); for (let k = 0; k < 9; k++) { const s = aeNew(1); s.age = aeRnd() * s.life * 0.8; AE.S.push(s); } }
    for (const s of AE.S) {
      s.age += dt; s.grow = Math.min(1, s.grow + dt / 5);
      if (s.kind === 1 && s.torn < 0 && s.age > s.life) { s.torn = 0; AE.torn++; }
      if (s.torn >= 0) { s.torn += dt; s.fade = Math.max(0, 1 - s.torn / 5.5); if (s.fade <= 0) { aeNew(1, s); continue; } }
      else aeRest(s);
      const free0 = s.torn >= 0, free1 = s.torn > 0.7, i0 = free0 ? 0 : 1, i1 = s.kind === 0 || free1 ? N : N - 1;
      for (let i = i0; i < i1; i++) {
        const u = i / (N - 1), x = s.p[2 * i], y = s.p[2 * i + 1]; aeWind(x, y, AE.t, W);
        const r = Math.hypot(x, y) || 1;
        // tension toward the resting shape; none once torn, when the plasma is thrown outward instead
        const k = free0 ? 0 : s.kind === 0 ? 9 * (1 - 0.8 * u) : 7, gain = s.kind === 0 ? 0.05 + 0.5 * u : 0.22;
        let fx = k * (s.r[2 * i] - x) + W[0] * gain, fy = k * (s.r[2 * i + 1] - y) + W[1] * gain;
        if (free0) { const out = 0.5 + 0.5 * Math.min(1, s.torn); fx += out * x / r; fy += out * y / r; }
        if (r < 0.985) { fx += (0.985 - r) * 60 * x / r; fy += (0.985 - r) * 60 * y / r; }
        const vx = (x - s.q[2 * i]) * 0.965, vy = (y - s.q[2 * i + 1]) * 0.965;
        s.q[2 * i] = x; s.q[2 * i + 1] = y; s.p[2 * i] = x + vx + fx * dt * dt; s.p[2 * i + 1] = y + vy + fy * dt * dt;
      }
      // neighbours keep their distance (a torn ribbon's lengths grow: it stretches as it goes)
      const st = free0 ? 1 + 0.35 * s.torn : 1;
      for (let it = 0; it < 2; it++) for (let i = 0; i < N - 1; i++) {
        const ax = s.p[2 * i], ay = s.p[2 * i + 1], bx = s.p[2 * i + 2], by = s.p[2 * i + 3], L = Math.hypot(s.r[2 * i + 2] - s.r[2 * i], s.r[2 * i + 3] - s.r[2 * i + 1]) * st;
        const d = Math.hypot(bx - ax, by - ay) || 1e-6, e = (d - L) / d * 0.5, fa = i < i0 ? 0 : 1, fb = i + 1 >= i1 ? 0 : 1, sum = fa + fb; if (!sum) continue;
        s.p[2 * i] += (bx - ax) * e * 2 * fa / sum; s.p[2 * i + 1] += (by - ay) * e * 2 * fa / sum; s.p[2 * i + 2] -= (bx - ax) * e * 2 * fb / sum; s.p[2 * i + 3] -= (by - ay) * e * 2 * fb / sum;
      }
    }
    AE.dirty = true;
  }
  // paint the plasma into its sheet, in the sky's fat pixels: soft glow in red, hot cores in green
  function aeDraw(w, h, cx, cy, R) {
    if (!AE.S.length) { for (let k = 0; k < 240; k++) aeStep(1 / 24); }
    const key = w + ":" + h + ":" + cx + ":" + cy + ":" + R; if (!AE.dirty && AE.key === key) return false; AE.key = key; AE.dirty = false; AE.n++;
    if (!AE.cv) AE.cv = document.createElement("canvas"); const cv = AE.cv; if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const x = cv.getContext("2d"), N = AE.N; x.globalCompositeOperation = "source-over"; x.globalAlpha = 1; x.fillStyle = "#000"; x.fillRect(0, 0, w, h); x.globalCompositeOperation = "lighter";
    const P = new Float32Array(2 * N), W = [0, 0];
    // a body of glow round the chain: wd(u) is its half width along the way, laid three times, narrower and stronger
    const body = (s, wd, a0, ch, far, flat) => {
      const gr = x.createRadialGradient(cx, cy, R * 0.98, cx, cy, R * far), c = ch === 2 ? "0,0,255" : ch ? "0,255,0" : "255,0,0";
      if (ch === 2) { gr.addColorStop(0, "rgba(" + c + ",0)"); gr.addColorStop(0.25, "rgba(" + c + "," + a0 * (flat ? 1 : 0.5) + ")"); gr.addColorStop(1, "rgba(" + c + "," + a0 + ")"); x.fillStyle = gr; } else {
      gr.addColorStop(0, "rgba(" + c + "," + a0 + ")"); gr.addColorStop(0.3, "rgba(" + c + "," + a0 * (flat ? 1 : 0.55) + ")"); gr.addColorStop(0.65, "rgba(" + c + "," + a0 * (flat ? 1 : 0.22) + ")"); gr.addColorStop(1, "rgba(" + c + ",0)");
      x.fillStyle = gr; }
      x.beginPath();
      for (let side = 0; side < 2; side++) for (let k = 0; k < N; k++) { const i = side ? N - 1 - k : k, a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1);
        let nx = -(P[2 * b + 1] - P[2 * a + 1]), ny = P[2 * b] - P[2 * a]; const l = Math.hypot(nx, ny) || 1, hw = wd(i / (N - 1)) * (side ? -1 : 1); nx = nx / l * hw; ny = ny / l * hw;
        if (!side && !k) x.moveTo(P[2 * i] + nx, P[2 * i + 1] + ny); else x.lineTo(P[2 * i] + nx, P[2 * i + 1] + ny); }
      x.closePath(); x.fill();
    };
    for (const s of AE.S) {
      for (let i = 0; i < N; i++) { P[2 * i] = cx + s.p[2 * i] * R; P[2 * i + 1] = cy + s.p[2 * i + 1] * R; }
      if (s.torn >= 0) for (let it = 0; it < 2; it++) { let px = P[0], py = P[1]; for (let i = 1; i < N - 1; i++) { const ox = P[2 * i], oy = P[2 * i + 1]; P[2 * i] = (px + 2 * ox + P[2 * i + 2]) / 4; P[2 * i + 1] = (py + 2 * oy + P[2 * i + 3]) / 4; px = ox; py = oy; } } // a torn ribbon is drawn smooth
      const g = s.grow * s.fade;
      if (s.kind === 0) { const far = 1 + s.len * 1.05, w0 = s.w * R * s.grow;
        body(s, u => Math.max(0.6, w0 * Math.pow(1 - u, 1.3)), 0.26 * g, 0, far); body(s, u => Math.max(0.5, w0 * 0.5 * Math.pow(1 - u, 1.6)), 0.3 * g, 0, far); body(s, u => Math.max(0.5, w0 * 0.12 * (1 - u)), 0.4 * g, 1, 1 + s.len * 0.6);
        if (s.hue) body(s, u => Math.max(0.6, w0 * 0.8 * Math.pow(1 - u, 1.3)), 0.5 * g * s.hue, 2, far);
      } else { const thin = s.torn >= 0 ? Math.max(0.25, 1 - s.torn / 4) : 1, w0 = s.w * R * thin, tn = s.torn >= 0, far = tn ? 6 : 1 + s.h * 2.6, foot = u => 0.55 + 0.9 * Math.pow(Math.abs(Math.cos(Math.PI * u)), 2);
        if (s.torn < 0) { x.fillStyle = "rgba(255,0,0," + 0.06 * g + ")"; x.beginPath(); for (let i = 0; i < N; i++) (i ? x.lineTo : x.moveTo).call(x, P[2 * i], P[2 * i + 1]); x.closePath(); x.fill(); }
        body(s, u => Math.max(0.7, w0 * 1.9 * foot(u)), 0.26 * g, 0, far, tn); body(s, u => Math.max(0.6, w0 * 0.8 * foot(u)), 0.42 * g, 0, far, tn); body(s, u => Math.max(0.5, w0 * 0.25 * foot(u)), 0.8 * g, 1, far, tn);
        if (s.hue) body(s, u => Math.max(0.7, w0 * 1.6 * foot(u)), (tn ? Math.min(1, s.torn / 2) : 0.35) * g * s.hue, 2, far, tn);
      }
    }
    // the fine rays at the base, dense all round the rim: each leans with the wind where it stands
    x.lineWidth = 1; x.strokeStyle = "rgba(255,0,0,0.16)"; x.beginPath();
    for (let k = 0; k < 150; k++) { const a = k / 150 * 2 * Math.PI + Math.sin(k * 12.9898) * 0.02, ca = Math.cos(a), sa = Math.sin(a); aeWind(ca, sa, AE.t, W);
      const ln = 0.035 + 0.075 * Math.abs(Math.sin(k * 78.233)), tn = (W[0] * -sa + W[1] * ca) * 0.012;
      x.moveTo(cx + ca * R * 0.99, cy + sa * R * 0.99); x.lineTo(cx + (ca * (1 + ln) - sa * tn) * R, cy + (sa * (1 + ln) + ca * tn) * R); }
    x.stroke();
    return true;
  }
  // tear the ripest arch now (a burst is otherwise left to the arches' own ages)
  function skyEject() { if (!AE.S.length) aeStep(1 / 24); let best = null; for (const s of AE.S) if (s.kind === 1 && s.torn < 0 && (!best || s.age / s.life > best.age / best.life)) best = s; if (best) { best.grow = 1; best.age = best.life; } return !!best; }
  function skyLive() {
    const now = performance.now();
    if (SKY.met) { PJ.dirty |= 16; if (now - SKY.met.t0 > SKY.met.ms) SKY.met = null; return; }
    if (skyQuiet()) { SKY.next = 0; AE.last = 0; return; }
    // the aether's plasma moves on its own clock, twenty-four steps a second, and only while it shows
    if (VIEW.corona === 4) { if (!AE.last || now - AE.last > 500) AE.last = now - 42; let n = 0; while (now - AE.last >= 41.6 && n < 3) { aeStep(1 / 24); AE.last += 41.6667; n++; } if (n) PJ.dirty |= 16; }
    const tk = VIEW.corona === 0 ? 0 : Math.floor(now / 250); if (tk !== SKY.tick) { SKY.tick = tk; PJ.dirty |= 16; }
    if (!SKY.next) SKY.next = now + 9000 + Math.random() * 30000;
    if (now >= SKY.next) { SKY.next = 0; skyFall(); }
  }
  if (BENCH) BENCH.hatch = o => { Object.assign(HATCH, o); drawMap(); if (PJ) PJ.dirty = 15; };
  if (BENCH) BENCH.corona = v => { if (v !== undefined) { VIEW.corona = v; if (PJ) PJ.dirty |= 16; } return VIEW.corona; };
  if (BENCH) BENCH.skyEject = () => skyEject();
  if (BENCH) BENCH.aeAdvance = n => { for (let k = 0; k < (n || 1); k++) aeStep(1 / 24); if (PJ) PJ.dirty |= 16; return AE.t; };
  if (BENCH) BENCH.aether = () => ({ t: AE.t, n: AE.n, torn: AE.torn, flying: AE.S.filter(s => s.torn >= 0).length, pts: AE.S.length ? Array.from(AE.S[0].p) : [] });
  if (BENCH) BENCH.skyFall = () => skyFall();
  if (BENCH) BENCH.skyState = () => ({ n: SKY.n, ms: SKY.ms || 0, ejects: AE.torn, ejecting: AE.S.some(s => s.torn >= 0), tm: skyQuiet() ? 0 : SKY.tm || 0, falls: SKY.falls || 0, falling: !!SKY.met, quiet: skyQuiet(), frames: PJ && PJ.frames || 0 });
  if (BENCH) BENCH.skyStill = v => { SKY.still = !!v; };
  if (BENCH) BENCH.skyCalm = v => { VIEW.calm = v ? 1 : 0; };
  function pjFrame() {
    requestAnimationFrame(pjFrame);
    const want = LOOP && W && VIEW.proj && !(PJ && PJ.fail) ? VIEW.proj : "";
    if (want && (!pjOn() || PJ_MODES[want] !== PJ.mode) && map.parentElement && map.parentElement.clientWidth > 8) { if (!pjSet(want)) { PJ = PJ || {}; PJ.fail = true; } }
    else if (!want && pjOn()) pjSet("");
    if (pjOn()) skyLive();
    // (the turning has rested: the layers are drawn for the new angle, item 843, in a box cut close again if the turn's was a roomy one)
    if (pjOn() && PJ.rest && --PJ.rest === 0) { if (PJ.keep && (PJ.keep.roomy || PJ.keep.S !== PJ.S)) { PJ.cut = 1; reView(); } else mapSoon(); }
    if (pjOn() && PJ.pend && performance.now() - PJ.pend > PJ_WAIT) pjReady(performance.now() - PJ.boxAt > Math.min(PJ_WAIT, 400));   // (a box that will not come whole is shown as it stands)
    // (while a new box is drawn the old one is read at the new angle and scale; where it no longer holds all the
    // screen shows, as after a zoom outward, the picture is left as it stands for the frame or two the new one takes)
    if (pjOn() && (PJ.pend ? PJ.dirty & 16 && pjCovered() : PJ.dirty)) pjPaint();
  }
  requestAnimationFrame(pjFrame);
  // Turn the projection on (globe, plain, mercator) or off (""): the view carries over, the
  // centre and the scale read from one to the other
  function pjSet(name) {
    const mode = PJ_MODES[name];
    if (mode === undefined || !LOOP) {
      if (pjOn()) {
        PJ.on = false; document.body.classList.remove("proj");
        if (PJ.ref) { vx = PJ.ref[0]; vy = PJ.ref[1]; }
        zoom = Math.max(1, Math.min(zoomMax(), PJ.S * pjTileAngle() / cw0));
        sizeMap(); reView();
      }
      return true;
    }
    if (!PJ || PJ.mode === undefined) PJ = { on: false, mode: 0, lon0: 0, lat0: 0, S: 100, sw: mapBW, sh: mapBH, dirty: 0, at: [], has: [] };
    try { if (!pjGL()) return false; } catch (e) { console.warn("projection off:", e.message); return false; }
    const was = PJ.on; PJ.mode = mode;
    if (!was) { PJ.on = true; PJ.set = null; PJ.ref = null; PJ.sw = map.parentElement.clientWidth; PJ.sh = map.parentElement.clientHeight; }
    document.body.classList.add("proj");
    sizeMap(); reView();
    return true;
  }
  // (is every drawing of the map that was asked for done, and is what the screen shows made of it? tools/page/compare.js)
  if (BENCH) BENCH.idle = () => !viewDue && !gPending && !gLate && !PLATE.raf && !(pjOn() && (PJ.pend || PJ.dirty || PJ.rest));
  // ---- a graphics card that lets go (item 994, third part) ----
  // A laptop waking, a driver updating itself or another program crashing the card takes every
  // drawing surface on it away. The game played on, but the globe was black, names and all on
  // nothing, until the page was loaded again, and the flat map lost its light. So both surfaces
  // are made anew on fresh canvases and everything is sent to them again. The card may need a
  // moment, so it is asked a few times, further apart; if it never answers, the flat map, which
  // needs no card, is shown.
  const CARD = { t: 0, n: 0, sea: false, pj: false, back: 0, waits: [250, 1000, 3000, 8000] };
  function cardLost(ev) {
    ev.preventDefault();
    if (SEA_GL.gl && SEA_GL.gl.isContextLost()) CARD.sea = true;
    if (PJ && PJ.gl && PJ.gl.gl.isContextLost()) CARD.pj = true;
    if (!CARD.t) { CARD.n = 0; CARD.t = setTimeout(cardBack, CARD.waits[0]); }
  }
  function cardBack() {
    CARD.t = 0;
    if (CARD.sea) {
      if (SEA_GL.cv) SEA_GL.cv.remove();
      Object.assign(SEA_GL, { gl: null, cv: null, prog: null, tx: [], ok: null, sentMat: null, sentSlope: null, sentYear: null, sentYearOf: null, sentSky: null, sentSkyOf: null, sentLamp: null, sentLampOf: null, sentSph: null });
      Object.assign(PLATE, { prog: null, ok: null, tx: [], of: null, key: "", was: null, sphere: null });
      CARD.sea = !seaGL() || SEA_GL.gl.isContextLost();
    }
    if (CARD.pj) {
      if (PJ.gl) PJ.gl.cv.remove();
      PJ.gl = null; PJ.has = [];
      try { CARD.pj = !pjGL() || PJ.gl.gl.isContextLost(); } catch (e) { CARD.pj = true; }
    }
    if ((CARD.sea || CARD.pj) && ++CARD.n < CARD.waits.length) { CARD.t = setTimeout(cardBack, CARD.waits[CARD.n]); return; }
    if (CARD.pj) { CARD.pj = false; pjSet(""); }
    CARD.sea = false; CARD.back++;
    cardPaint(); setTimeout(cardPaint, 1500);   // (twice: the plain canvases may come back a little after)
  }
  // The browser may keep the plain canvases on the card as well, so a real crash also wiped every
  // picture kept for the map (the ground's squares, the buildings, the lamps, the weather) and the
  // logo. All of them are let go here and painted again when next asked for.
  function cardPaint() {
    drawLogo(); workSprites.clear(); wayReset(); chartSplot = null; startTint = null;
    SEA_GL.matKey = null; SEA_GL.sentMat = null; SEA_GL.sentLamp = null; SEA_GL.sentSky = null;
    NIGHT.cv = null; NIGHT.lamp = null; WX.key = "";
    if (GR) { GR.chunks.clear(); GR.bases = {}; GR.tint = null; GR.tintKey = ""; }
    GSAME.key = null; PLATE.was = null; if (PJ) PJ.dirty = 31;
    stampsForget(); MREC.key = "";   // (items 892 and 894: the stamped pictures and the map's own layer; the squares of 893 are let go with their context)
    if (started && F) render();
    reView();
  }
  if (BENCH) BENCH.card = () => ({ back: CARD.back, asking: !!CARD.t });
  if (BENCH) BENCH.projWait = ms => { PJ_WAIT = ms; };
  if (BENCH) BENCH.proj = () => PJ ? { on: PJ.on, mode: PJ.mode, lon0: PJ.lon0, lat0: PJ.lat0, S: PJ.S, pb: [PJ.pbw, PJ.pbh], frames: PJ.frames || 0, kept: !!PJ.kept, early: PJ.early || 0, off: (PJ.off || [0, 0, 0, 0]).slice(), pend: !!PJ.pend, roomy: !!(PJ.keep && PJ.keep.roomy), sent: (PJ.sent || [0, 0, 0, 0]).slice(), rest: PJ.rest || 0, boxes: PJ.boxes || 0, sizes: PJ.sizes || 0, exact: !!PJ.exact, ox, oy, places: PJ.places || 0, lit: PJ.gl && PJ.gl.light ? PJ.gl.light.n || 0 : 0, dirty: PJ.dirty, ms: PJ.ms || 0, ups: PJ.up || 0, cw, vx, vy, ref: PJ.uRef, shift: (PJ.shift || [0, 0]).slice() } : { on: false };
  if (BENCH) BENCH.sky = () => { skyBuild(); const c = document.createElement("canvas"); c.width = SKY.w; c.height = SKY.h; const o = new Uint8ClampedArray(SKY.w * SKY.h * 4), [f, bd, ll, nn] = SKY.px; for (let i = 0; i < o.length; i++) o[i] = (i & 3) === 3 ? 255 : Math.max(Math.min(255, f[i] + bd[i]), ll[i], nn[i]); c.getContext("2d").putImageData(new ImageData(o, SKY.w, SKY.h), 0, 0); return c.toDataURL(); };
  if (BENCH) BENCH.projExact = v => { PJ.exact = !!v; PJ.devW = PJ.devH = 0; };
  if (BENCH) BENCH.projSet = n => { VIEW.proj = n; return pjSet(n); };
  // a tile's centre on the screen (CSS pixels in the box), or null
  if (BENCH) BENCH.projAt = i => { if (!pjOn()) return null; const p = pjToSphere((i % W + 0.5) / W * 2, (((i / W) | 0) + 0.5) / H * PJ_HT); return pjLLScreen(Math.atan2(p[2], p[1]), Math.asin(p[0])); };
  if (BENCH) BENCH.projCell = (px, py) => pjOn() ? pjCell(px, py) : planeCell(px, py);
  // a latitude and longitude to the screen (CSS pixels in the box), or null where it cannot be seen
  function pjLLScreen(lon, lat) {
    let dl = lon - PJ.lon0; dl = Math.atan2(Math.sin(dl), Math.cos(dl));
    if (PJ.mode === 0) {
      const c = Math.cos(lat), s0 = Math.sin(PJ.lat0), c0 = Math.cos(PJ.lat0), z = s0 * Math.sin(lat) + c0 * c * Math.cos(dl); if (z < 0.02) return null;
      return [PJ.sw / 2 + PJ.S * c * Math.sin(dl), PJ.sh / 2 - PJ.S * (c0 * Math.sin(lat) - s0 * c * Math.cos(dl))];
    }
    if (PJ.mode === 1) return [PJ.sw / 2 + PJ.S * dl, PJ.sh / 2 - PJ.S * (lat - PJ.lat0)];
    if (Math.abs(lat) > PJ_TOP) return null;
    return [PJ.sw / 2 + PJ.S * dl, PJ.sh / 2 - PJ.S * (pjMerc(lat) - pjMerc(PJ.lat0))];
  }
  // A mark set upright at (x, y) of the copy in hand: the context is given the inverse of the
  // projection's local bend there (read from two nearby points), so the mark comes out upright
  // and at its own size on screen. False where it would not be seen (the globe's far side, its
  // very edge, off the screen).
  function pjUpright(ctx, x, y) {
    const [tx, ty, fl] = CUR_COPY, bx = fl ? tx + W * cw - x : tx + x, by = fl ? ty + H * chh - y : ty + y;
    const X = (bx - ox) / cw, Y = (by - oy) / chh, e = 0.35;
    const at = (a, b) => { const ll = pjPlaneLL(a, b); return pjLLScreen(ll[0], ll[1]); };
    const s0 = at(X, Y); if (!s0 || s0[0] < -200 || s0[1] < -200 || s0[0] > PJ.sw + 200 || s0[1] > PJ.sh + 200) return false;
    // (read on both sides of the mark, so one standing on a crease between two sectors is righted by the mean of them)
    const sx = at(X + e, Y), sy = at(X, Y + e), tx0 = at(X - e, Y), ty0 = at(X, Y - e); if (!sx || !sy || !tx0 || !ty0) return false;
    const k = 2 * e * cw, a = (sx[0] - tx0[0]) / k, b = (sx[1] - tx0[1]) / k, c = (sy[0] - ty0[0]) / k, d = (sy[1] - ty0[1]) / k, det = a * d - b * c;
    // (where the projection squeezes the plane hard, at the globe's rim, a mark is left out: drawn
    // through so strong an inverse it would smear across the plane)
    const T = a * a + b * b + c * c + d * d, smin = Math.sqrt(Math.max(0, (T - Math.sqrt(Math.max(0, T * T - 4 * det * det))) / 2));
    if (!(smin > 0.5) || Math.abs(det) > 1e4) return false;
    const f = fl ? -1 : 1;
    ctx.transform(f * d / det, f * -b / det, f * -c / det, f * a / det, 0, 0);
    return true;
  }
  // The unfolding bends sharply along straight lines of the plane: each face's edges, and the lines
  // from each corner through the face's middle. The nearest of them to a plane point (in tiles):
  // its normal and how far along that normal the point stands from it.
  function pjCrease(X, Y) {
    const u = 2 * X / W, v = Y * PJ_HT / H; let best = null;
    for (let i = 0; i < 6; i++) {
      const th = (i < 3 ? 90 + 60 * i : 60 * (i - 3)) * Math.PI / 180, sp = i < 3 ? PJ_HT : 0.5, nx = Math.cos(th), ny = Math.sin(th);
      const t = (u * nx + v * ny) / sp, dd = (t - Math.round(t)) * sp * W / 2;
      if (!best || Math.abs(dd) < Math.abs(best[2])) best = [nx, ny, dd];
    }
    return best;
  }
  // A mark stood upright at (x, y) of the copy in hand and drawn. One standing across such a line
  // is drawn in two parts, each through the inverse of the bend on its own side of the line, so
  // the whole of it stands upright and neither half leans (item 880).
  function pjStand(ctx, x, y, draw) {
    const [tx, ty, fl] = CUR_COPY, bx = fl ? tx + W * cw - x : tx + x, by = fl ? ty + H * chh - y : ty + y;
    const X = (bx - ox) / cw, Y = (by - oy) / chh, cr = pjCrease(X, Y), e = 0.35;
    const at = (a, b) => { const ll = pjPlaneLL(a, b); return pjLLScreen(ll[0], ll[1]); };
    const whole = () => { ctx.save(); ctx.translate(x, y); if (pjUpright(ctx, x, y)) draw(); ctx.restore(); };
    if (!PJ_SPLIT || Math.abs(cr[2]) > Math.min(6, 64 / cw + 0.5)) return whole();
    const s0 = at(X, Y); if (!s0 || s0[0] < -200 || s0[1] < -200 || s0[0] > PJ.sw + 200 || s0[1] > PJ.sh + 200) return;
    const [nx, ny, dd] = cr, fx = X - dd * nx, fy = Y - dd * ny, qx = -ny, qy = nx, sf = at(fx, fy); if (!sf) return whole();
    const side = sg => {
      const gx = fx + sg * 0.45 * nx, gy = fy + sg * 0.45 * ny;
      const p1 = at(gx + e * qx, gy + e * qy), p0 = at(gx - e * qx, gy - e * qy), n1 = at(gx + e * nx, gy + e * ny), n0 = at(gx - e * nx, gy - e * ny); if (!p1 || !p0 || !n1 || !n0) return null;
      const k = 2 * e * cw, t0 = (p1[0] - p0[0]) / k, t1 = (p1[1] - p0[1]) / k, m0 = (n1[0] - n0[0]) / k, m1 = (n1[1] - n0[1]) / k;
      const a = t0 * qx + m0 * nx, b = t1 * qx + m1 * nx, c = t0 * qy + m0 * ny, d = t1 * qy + m1 * ny, det = a * d - b * c;
      const T = a * a + b * b + c * c + d * d, smin = Math.sqrt(Math.max(0, (T - Math.sqrt(Math.max(0, T * T - 4 * det * det))) / 2));
      return !(smin > 0.5) || Math.abs(det) > 1e4 ? null : [a, b, c, d, det];
    };
    const A = side(1), B = side(-1); if (!A || !B) return whole();
    // (where the two sides bend alike there is no line to mind)
    if (Math.max(Math.abs(A[0] - B[0]), Math.abs(A[1] - B[1]), Math.abs(A[2] - B[2]), Math.abs(A[3] - B[3])) < 0.04 * Math.sqrt(Math.abs(A[4]))) return whole();
    const loc = (px, py) => fl ? [tx + W * cw - px, ty + H * chh - py] : [px - tx, py - ty], f = fl ? -1 : 1, L = 4000;
    const Fx = ox + fx * cw, Fy = oy + fy * chh, dx = s0[0] - sf[0], dy = s0[1] - sf[1];
    for (const sg of [1, -1]) {
      const [a, b, c, d, det] = sg > 0 ? A : B, hx = Fx - sg * 0.5 * nx, hy = Fy - sg * 0.5 * ny;
      const o = loc(Fx + (d * dx - c * dy) / det, Fy + (a * dy - b * dx) / det);
      ctx.save(); ctx.beginPath();
      [[hx + L * qx, hy + L * qy], [hx - L * qx, hy - L * qy], [hx - L * qx + sg * L * nx, hy - L * qy + sg * L * ny], [hx + L * qx + sg * L * nx, hy + L * qy + sg * L * ny]].forEach((q, i) => { const l = loc(q[0], q[1]); if (i) ctx.lineTo(l[0], l[1]); else ctx.moveTo(l[0], l[1]); });
      ctx.clip(); ctx.translate(o[0], o[1]); ctx.transform(f * d / det, f * -b / det, f * -c / det, f * a / det, 0, 0); draw(); ctx.restore();
    }
    PJ.splits = (PJ.splits || 0) + 1;
  }
  let PJ_SPLIT = true;
  // (bench: how sharply the plane turns on the sphere across the bend line nearest a plane point, in radians, and how far off that line is)
  if (BENCH) BENCH.kink = (X, Y) => { const [nx, ny, dd] = pjCrease(X, Y), fx = X - dd * nx, fy = Y - dd * ny, v = t => { const l = pjPlaneLL(fx + t * nx, fy + t * ny); return pjLL(l[0], l[1]); }, df = (a, b) => { const p = v(a), q = v(b), d = [p[0] - q[0], p[1] - q[1], p[2] - q[2]], n = Math.hypot(d[0], d[1], d[2]); return d.map(x => x / n); }, a = df(0.8, 0.1), b = df(-0.1, -0.8); return [Math.acos(Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])), Math.abs(dd)]; };
  if (BENCH) BENCH.standSplit = v => { if (v !== undefined) { PJ_SPLIT = !!v; drawMap(); PJ.dirty = 15; } return PJ && PJ.splits || 0; };
  if (BENCH) BENCH.seats = () => world.regions.map((g, r) => [r, g.cap[1] * W + g.cap[0]]);
  if (BENCH) BENCH.sel = () => sel;
