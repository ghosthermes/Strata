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
  // flat barycentric to their equal-area place (the generator's warp), and back
  function pjWarp(bc) {
    const tb = pjTables(), m = bc[0] <= bc[1] && bc[0] <= bc[2] ? 0 : bc[1] <= bc[2] ? 1 : 2, t = 1 - 3 * bc[m];
    if (t < 1e-9) return bc;
    const o = [(m + 1) % 3, (m + 2) % 3], e = [1 / 3 + (bc[o[0]] - 1 / 3) / t, 1 / 3 + (bc[o[1]] - 1 / 3) / t], near = e[0] >= e[1] ? 0 : 1;
    const al = Math.max(0, Math.min(1, 2 * e[1 - near])), al2 = pjInv(tb.m, 0, PJ_NA, al), row = Math.min(PJ_NA - 1, Math.floor(al2 * PJ_NA)) * (PJ_NT + 1);
    const t2 = pjInv(tb.c, row, PJ_NT, t * t), ef = 1 - al2 / 2, en = al2 / 2, out = [0, 0, 0];
    out[m] = 1 / 3 - t2 / 3; out[o[near]] = 1 / 3 + (ef - 1 / 3) * t2; out[o[1 - near]] = 1 / 3 + (en - 1 / 3) * t2;
    return out;
  }
  function pjUnwarp(bw) {
    const tb = pjTables(), m = bw[0] <= bw[1] && bw[0] <= bw[2] ? 0 : bw[1] <= bw[2] ? 1 : 2, t2 = 1 - 3 * bw[m];
    if (t2 < 1e-9) return bw;
    const o = [(m + 1) % 3, (m + 2) % 3], e = [1 / 3 + (bw[o[0]] - 1 / 3) / t2, 1 / 3 + (bw[o[1]] - 1 / 3) / t2], near = e[0] >= e[1] ? 0 : 1;
    const al2 = Math.max(0, Math.min(1, 2 * e[1 - near])), row = Math.min(PJ_NA - 1, Math.floor(al2 * PJ_NA)) * (PJ_NT + 1);
    const al = pjAt(tb.m, 0, PJ_NA, al2), t = Math.sqrt(Math.max(0, pjAt(tb.c, row, PJ_NT, t2))), out = [0, 0, 0], E = [0, 0];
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
  function pjSmin() { return PJ.mode === 0 ? 0.46 * Math.min(PJ.sw, PJ.sh) : Math.max(PJ.sw / (2 * Math.PI), PJ.mode === 1 ? PJ.sh / Math.PI : 0) * 0.98; }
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
  const PJ_STEP = 16;
  function pjView() {
    const a = pjTileAngle(), dpr = window.devicePixelRatio || 1;
    if (!PJ.set || PJ.set[0] !== vx || PJ.set[1] !== vy || PJ.set[2] !== zoom) {
      if (Number.isNaN(vx) || Number.isNaN(vy)) { vx = W / 2; vy = H / 2; }
      const [lo, la] = pjPlaneLL(vx, vy); PJ.lon0 = lo; PJ.lat0 = la; PJ.ref = [vx, vy];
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
    x0 = Math.floor((x0 - 4) / PJ_STEP) * PJ_STEP; y0 = Math.floor((y0 - 4) / PJ_STEP) * PJ_STEP; x1 = Math.ceil((x1 + 4) / PJ_STEP) * PJ_STEP; y1 = Math.ceil((y1 + 4) / PJ_STEP) * PJ_STEP;
    // the plane's pixels a tile: as fine as the screen needs at the centre, held so PB fits a texture
    const stretch = PJ.mode === 2 ? Math.min(4, 1 / Math.max(0.2, Math.cos(PJ.lat0))) : 1, cap = Math.min(PJ.maxTex || 4096, 4096) / dpr;
    let cwP = Math.max(0.5, PJ.S * a * stretch);
    cwP = Math.min(cwP, cap / (x1 - x0), cap / (y1 - y0));
    cwP = Math.max(1 / PJ_STEP, Math.floor(cwP * PJ_STEP) / PJ_STEP);
    zoom = cwP / cw0; cw = cwP; chh = cw;
    vx = (x0 + x1) / 2; vy = (y0 + y1) / 2;
    const ref = [PJ.ref[0] - vx, PJ.ref[1] - vy];   // the reference, from the box's middle
    wrapView(); PJ.uRef = [vx + ref[0], vy + ref[1]]; PJ.ref = PJ.uRef.slice();
    PJ.pbw = Math.ceil((x1 - x0) * cw); PJ.pbh = Math.ceil((y1 - y0) * cw);
    mapBW = PJ.pbw; mapBH = PJ.pbh;
    ox = mapBW / 2 - vx * cw; oy = mapBH / 2 - vy * chh;
    const mw = Math.round(mapBW * dpr), mh = Math.round(mapBH * dpr);
    if (map.width !== mw || map.height !== mh) { map.width = mw; map.height = mh; }
    mctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    PJ.set = [vx, vy, zoom];
    // (the layers are drawn for the new box on the next frame: until then the old picture stays)
    const bk = [cw, ox, oy, mw, mh].join("|"); if (bk !== PJ.boxKey) { PJ.boxKey = bk; PJ.stale = performance.now(); PJ.boxes = (PJ.boxes || 0) + 1; }
    document.body.classList.toggle("zoomed", PJ.S > pjSmin() * 1.001);
    PJ.dirty = 15;
  }

  // pan and zoom on the projection: a drag turns the world under the pointer, the wheel scales
  function pjPan(dx, dy) {
    if (PJ.mode === 0) { PJ.lon0 -= dx / (PJ.S * Math.max(0.2, Math.cos(PJ.lat0))); PJ.lat0 += dy / PJ.S; }
    else if (PJ.mode === 1) { PJ.lon0 -= dx / PJ.S; PJ.lat0 += dy / PJ.S; }
    else { PJ.lon0 -= dx / PJ.S; PJ.lat0 = pjMercInv(Math.max(-pjMerc(PJ_TOP), Math.min(pjMerc(PJ_TOP), pjMerc(PJ.lat0) + dy / PJ.S))); }
    pjClamp();
  }
  function pjZoom(f, px, py) {
    const S0 = PJ.S; PJ.S *= f; pjClamp(); if (PJ.S === S0 || px == null || PJ.mode === 0) return;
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
  int row = min(NA - 1, int(floor(al2 * float(NA))));
  float al = tab(NA, NA, al2), t = sqrt(max(0.0, tab(row, NT, t2)));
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
uniform sampler2D tShade, tSea, tMap, tSpark, tUV; uniform int uSeaOn; uniform float uDim; uniform vec3 uBg, uRim;
out vec4 o;
vec4 over(vec4 a, vec4 b) { return vec4(mix(a.rgb, b.rgb, b.a), 1.0); }
void main() {
  vec4 e = floor(texelFetch(tUV, ivec2(gl_FragCoord.xy), 0) * 255.0 + 0.5);
  float u = e.r * 256.0 + e.g, v = e.b * 256.0 + e.a;
  if (u > 65534.5) { o = vec4(v > 65534.5 ? uRim : uBg, 1.0); return; }
  vec2 uv = vec2(u, v) / 65534.0;
  vec4 g = texture(tShade, uv);
  if (uSeaOn == 1) g = over(g, texture(tSea, uv));
  if (uDim > 0.0) { float l = dot(g.rgb, vec3(0.299, 0.587, 0.114)); g.rgb = mix(vec3(l), g.rgb, 0.2) * 0.25; g.rgb = (g.rgb - 0.5) * 1.15 + 0.5; }
  g = over(g, texture(tMap, uv)); g = over(g, texture(tSpark, uv));
  o = g;
}`;
  function pjGL() {
    if (PJ.gl) return PJ.gl;
    const cv = document.createElement("canvas"); cv.id = "proj"; cv.setAttribute("aria-hidden", "true");
    const gl = cv.getContext("webgl2", { antialias: false, alpha: false, preserveDrawingBuffer: true });
    if (!gl) return null;
    const sh = (t, src) => { const o2 = gl.createShader(t); gl.shaderSource(o2, src); gl.compileShader(o2); if (!gl.getShaderParameter(o2, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o2)); return o2; };
    const prog = fs => { const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, PJ_VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.bindAttribLocation(pr, 0, "p"); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr)); return pr; };
    const pA = prog(PJ_FS), pB = prog(PJ_FS2);
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = (unit, filter) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; };
    // units: 0..3 the layers, 4 the area tables, 5 the kept places
    const T = [0, 1, 2, 3, 4, 5].map(k => tex(k, gl.NEAREST));
    const tb = pjTables(), D = new Float32Array((PJ_NT + 1) * (PJ_NA + 1));
    for (let i = 0; i < PJ_NA * (PJ_NT + 1); i++) D[i] = tb.c[i];
    for (let i = 0; i <= PJ_NA; i++) D[PJ_NA * (PJ_NT + 1) + i] = tb.m[i];
    gl.activeTexture(gl.TEXTURE4); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, PJ_NT + 1, PJ_NA + 1, 0, gl.RED, gl.FLOAT, D);
    for (let k = 0; k < 4; k++) { gl.activeTexture(gl.TEXTURE0 + k); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }
    gl.useProgram(pA); const uA = n => gl.getUniformLocation(pA, n);
    gl.uniform1i(uA("tTab"), 4);
    gl.uniform3fv(uA("uTV[0]"), PJ_TV.flat()); gl.uniform1iv(uA("uMiss[0]"), PJ_MISS);
    gl.uniformMatrix3fv(uA("uMinv[0]"), false, PJ_MINV.flatMap(M => M.flat())); gl.uniform2fv(uA("uPV[0]"), PJ_FACES.flatMap(F2 => F2.pv.flat()));
    gl.uniform1f(uA("uHT"), PJ_HT);
    gl.useProgram(pB); const uB = n => gl.getUniformLocation(pB, n);
    ["tShade", "tSea", "tMap", "tSpark"].forEach((n, k) => gl.uniform1i(uB(n), k)); gl.uniform1i(uB("tUV"), 5);
    const fb = gl.createFramebuffer();
    map.parentNode.insertBefore(cv, $("sparks").nextSibling);
    PJ.maxTex = gl.getParameter(gl.MAX_TEXTURE_SIZE);
    PJ.gl = { gl, cv, pA, pB, uA, uB, T, fb, key: "" };
    return PJ.gl;
  }
  // lay the layers that changed in again, and draw; the places are reckoned again only when
  // the view moved
  function pjPaint() {
    const G = PJ.gl; if (!G || !PJ.on) return;
    const tp0 = BENCH ? performance.now() : 0, dirty0 = PJ.dirty;
    const gl = G.gl, cv = G.cv, dpr = window.devicePixelRatio || 1, w = Math.round(PJ.sw * dpr), h = Math.round(PJ.sh * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    gl.viewport(0, 0, w, h);
    const key = [w, h, PJ.mode, PJ.lon0, PJ.lat0, PJ.S, ox, oy, cw, PJ.pbw, PJ.pbh, PJ.uRef[0], PJ.uRef[1], W, H].join("|");
    if (key !== G.key) {
      G.key = key; gl.useProgram(G.pA); const u = G.uA;
      gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, G.T[5]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, G.T[5], 0);
      gl.uniform1i(u("uMode"), PJ.mode); gl.uniform1f(u("uLon0"), PJ.lon0); gl.uniform1f(u("uLat0"), PJ.lat0); gl.uniform1f(u("uS"), PJ.S); gl.uniform1f(u("uDpr"), dpr); gl.uniform1f(u("uCw"), cw);
      gl.uniform2f(u("uBox"), PJ.sw, PJ.sh); gl.uniform2f(u("uPB"), PJ.pbw, PJ.pbh); gl.uniform2f(u("uO"), ox, oy); gl.uniform2f(u("uRef"), PJ.uRef[0], PJ.uRef[1]); gl.uniform2f(u("uWH"), W, H);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      PJ.places = (PJ.places || 0) + 1;
    }
    const sea = SEA_GL && SEA_GL.cv && SEA_GL.cv.style.display !== "none" && SEA_GL.cv.width > 1;
    const src = [shc, sea ? SEA_GL.cv : null, map, $("sparks")];
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    src.forEach((c, k) => { if (!c || !(PJ.dirty & (1 << k)) || !c.width) return; gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, G.T[k]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); });
    PJ.dirty = 0;
    gl.useProgram(G.pB); const u = G.uB, c3 = n => hex(C(n)).map(v => v / 255);
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, G.T[5]);
    gl.uniform1i(u("uSeaOn"), sea ? 1 : 0);
    gl.uniform1f(u("uDim"), document.body.classList.contains("choosing") && !document.body.classList.contains("plate") || document.body.classList.contains("wire") ? 1 : 0);
    gl.uniform3fv(u("uBg"), c3("deep")); gl.uniform3fv(u("uRim"), c3("line2"));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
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
  function pjSigns() {
    let cv = PJ.signCv;
    if (!cv) { cv = PJ.signCv = document.createElement("canvas"); cv.id = "projsign"; cv.setAttribute("aria-hidden", "true"); PJ.gl.cv.after(cv); }
    const dpr = window.devicePixelRatio || 1, w = Math.round(PJ.sw * dpr), h = Math.round(PJ.sh * dpr);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const g = cv.getContext("2d"); g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, PJ.sw, PJ.sh);
    g.textAlign = "left"; g.textBaseline = "middle"; g.lineJoin = "round";
    const placed = [], hit = (q, b) => q[0] < b[2] && b[0] < q[2] && q[1] < b[3] && b[1] < q[3], shown = [];
    for (const s of (PJ.signs || []).values()) {
      const at = pjLLScreen(s.lon, s.lat); if (!at) continue;
      let fade = 1;
      if (PJ.mode === 0) { const r = Math.hypot(at[0] - PJ.sw / 2, at[1] - PJ.sh / 2) / PJ.S; if (r > PJ_RIM) continue; fade = Math.min(1, (PJ_RIM - r) / PJ_FADE); }
      if (at[0] < -40 || at[1] < -40 || at[0] > PJ.sw + 40 || at[1] > PJ.sh + 40) continue;
      const o = s.o, X = Math.round(at[0]);
      if (o.block) { placed.push([X - o.block, at[1] - o.block, X + o.block, at[1] + o.block]); continue; }
      g.font = o.font; if ("letterSpacing" in g) g.letterSpacing = o.space;
      const ws = s.parts.map(p => g.measureText(p[0]).width), tw = ws.reduce((a, b) => a + b, 0), hh = o.hh || 11, box = y => [X - tw / 2 - 7, y - hh, X + tw / 2 + 7, y + hh];
      let Y = s.dys.map(d => Math.round(at[1] + d)).find(y => !placed.some(q => hit(q, box(y))));
      if (Y == null) { if (!o.must) continue; Y = Math.round(at[1] + s.dys[Math.min(1, s.dys.length - 1)]); }
      // (a name whose end would hang past the globe's edge, over the dark, is left out)
      if (PJ.mode === 0 && !o.must && Math.max(Math.hypot(X - tw / 2 - PJ.sw / 2, Y - PJ.sh / 2), Math.hypot(X + tw / 2 - PJ.sw / 2, Y - PJ.sh / 2)) > PJ.S * 0.99) continue;
      placed.push(box(Y)); shown.push([s.parts[0][0], X, Y, tw, fade]);
      g.globalAlpha = (o.alpha == null ? 1 : o.alpha) * fade; g.strokeStyle = "rgba(0,0,0," + (o.sa || 0.8) + ")"; g.lineWidth = o.lw || 3;
      let x = X - tw / 2;
      s.parts.forEach((p, i) => { g.strokeText(p[0], x, Y); g.fillStyle = p[1]; g.fillText(p[0], x, Y); x += ws[i]; });
    }
    g.globalAlpha = 1; PJ.shown = shown;
  }
  // (each name shown: its words, where its middle stands in the box, its width and how far it has faded)
  if (BENCH) BENCH.signs = () => (PJ && PJ.shown || []).map(s => s.slice());
  // (the chosen projection follows the world: on once a world of the Ground is laid out, off for
  // an old save's flat map, which has no sphere under it)
  function pjFrame() {
    requestAnimationFrame(pjFrame);
    const want = LOOP && W && VIEW.proj && !(PJ && PJ.fail) ? VIEW.proj : "";
    if (want && (!pjOn() || PJ_MODES[want] !== PJ.mode) && map.parentElement && map.parentElement.clientWidth > 8) { if (!pjSet(want)) { PJ = PJ || {}; PJ.fail = true; } }
    else if (!want && pjOn()) pjSet("");
    if (pjOn() && PJ.dirty && !(PJ.stale && performance.now() - PJ.stale < 300)) pjPaint();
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
    if (!PJ || PJ.mode === undefined) PJ = { on: false, mode: 0, lon0: 0, lat0: 0, S: 100, sw: mapBW, sh: mapBH, dirty: 0 };
    try { if (!pjGL()) return false; } catch (e) { console.warn("projection off:", e.message); return false; }
    const was = PJ.on; PJ.mode = mode;
    if (!was) { PJ.on = true; PJ.set = null; PJ.ref = null; PJ.sw = map.parentElement.clientWidth; PJ.sh = map.parentElement.clientHeight; }
    document.body.classList.add("proj");
    sizeMap(); reView();
    return true;
  }
  if (BENCH) BENCH.proj = () => PJ ? { on: PJ.on, mode: PJ.mode, lon0: PJ.lon0, lat0: PJ.lat0, S: PJ.S, pb: [PJ.pbw, PJ.pbh], frames: PJ.frames || 0, boxes: PJ.boxes || 0, ox, oy, places: PJ.places || 0, ms: PJ.ms || 0, ups: PJ.up || 0, cw, vx, vy, ref: PJ.uRef } : { on: false };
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
    const sx = at(X + e, Y), sy = at(X, Y + e); if (!sx || !sy) return false;
    const k = e * cw, a = (sx[0] - s0[0]) / k, b = (sx[1] - s0[1]) / k, c = (sy[0] - s0[0]) / k, d = (sy[1] - s0[1]) / k, det = a * d - b * c;
    // (where the projection squeezes the plane hard, at the globe's rim, a mark is left out: drawn
    // through so strong an inverse it would smear across the plane)
    const T = a * a + b * b + c * c + d * d, smin = Math.sqrt(Math.max(0, (T - Math.sqrt(Math.max(0, T * T - 4 * det * det))) / 2));
    if (!(smin > 0.5) || Math.abs(det) > 1e4) return false;
    const f = fl ? -1 : 1;
    ctx.transform(f * d / det, f * -b / det, f * -c / det, f * a / det, 0, 0);
    return true;
  }
  if (BENCH) BENCH.seats = () => world.regions.map((g, r) => [r, g.cap[1] * W + g.cap[0]]);
  if (BENCH) BENCH.sel = () => sel;
