  // ---------- the Ground (M8): a map that loops ----------
  // Generator 2's world is a sphere laid on a tetrahedron and unfolded into one rectangle that
  // tiles the plane. Copies side by side are the same world moved along; the copy above or
  // below is the world turned half round, as if you had walked over a pole (Raven chose true
  // tiling, 5 December). Thesis: draw the world once and move it. Counter: a world of 113,664
  // tiles drawn pixel by pixel every frame stalls the page. Synthesis (the prototype the design
  // gate approved): the ground is drawn into squares once per zoom step and kept; each frame
  // only lays the kept squares where the copies fall, and the borders, seats and names are
  // drawn over every copy, upright whichever way the copy stands.
  // Generator 1's worlds (old saves) keep the flat map: one copy, cells half again as tall.
  let LOOP = false, ASP = 1.5, FLIP = false;
  const GB = [[24, 46, 56], [40, 78, 84], [168, 178, 170], [58, 104, 112], [120, 150, 140], [222, 214, 190], [126, 120, 100], [64, 84, 58], [98, 114, 52], [58, 94, 66], [150, 138, 72],
    [150, 122, 74], [140, 124, 104], [190, 150, 88], [164, 146, 60], [116, 122, 46], [52, 98, 50], [84, 104, 84], [64, 96, 76], [130, 118, 104], [214, 202, 178]];
  const GB_NAME = ["deep ocean", "shelf sea", "sea ice", "fresh lake", "salt lake", "ice sheet", "tundra", "taiga", "temperate forest", "temperate rainforest", "steppe", "dry scrub", "cold desert", "hot desert", "savanna", "tropical dry forest", "tropical rainforest", "wetland", "mangrove", "alpine", "salt flat"];
  const GSEA = [[44, 86, 90], [36, 72, 80], [28, 58, 68], [22, 46, 58], [17, 36, 48]], GRIVER = [96, 150, 150];
  const GDIRS = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]];
  const GBAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
  const ghash = (a, b) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const unb64 = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; };
  let GR = null;   // the decoded ground and what is kept from it
  // the neighbour of tile i in direction d, across the seams (as the generator joins them)
  function gnb(i, d) {
    let x = i % W + GDIRS[d][0], y = ((i / W) | 0) + GDIRS[d][1];
    if (y < 0) { y = -y - 1; x = W - 1 - x; } else if (y >= H) { y = 2 * H - 1 - y; x = W / 2 - 1 - x; }
    return y * W + ((x % W) + W) % W;
  }
  // called when a world is read: generator 2 sends its layers as bytes
  function groundLoad() {
    LOOP = !!world.loops; ASP = LOOP ? 1 : 1.5; GR = null; FLIP = false;
    if (!LOOP) return;
    const g21 = unb64(world.g21), h8 = new Int8Array(unb64(world.h8).buffer), riv = unb64(world.riv), reg = unb64(world.reg8), fert = unb64(world.fert8), lake = unb64(world.lake8), N = W * H;
    const region = new Int16Array(N); for (let i = 0; i < N; i++) region[i] = reg[i] - 1;
    world.region = region;
    // the slope for the light: height east less west, south less north (the sea takes none)
    const gx = new Float32Array(N), gy = new Float32Array(N), h = i => Math.max(0, h8[i]) / 120;
    for (let i = 0; i < N; i++) if (h8[i] > 0) { gx[i] = h(gnb(i, 1)) - h(gnb(i, 3)); gy[i] = h(gnb(i, 2)) - h(gnb(i, 0)); }
    GR = { g21, h8, riv, fert, lake, gx, gy, chunks: new Map(), tint: null, tintKey: "", paths: null, pathKey: "", selPath: null, selKey: "", atlas: null, atlasKey: "" };
    for (const k of ["g21", "h8", "riv", "reg8", "fert8", "lake8"]) delete world[k];
  }
  const gsmooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const gramp = (stops, x) => { x = Math.max(0, Math.min(1, x)) * (stops.length - 1); const k = Math.min(stops.length - 2, Math.floor(x)), a = x - k; return [0, 1, 2].map(c => stops[k][c] + (stops[k + 1][c] - stops[k][c]) * a); };
  // the colour of one tile, before light
  function gcolour(i) {
    const b = GR.g21[i], h = GR.h8[i] / 120;
    if (h <= 0) return b === 2 ? [150, 162, 158] : h > -0.06 ? gramp([[52, 98, 98], [40, 80, 86]], -h / 0.06) : gramp(GSEA, -h / 0.9);
    if (GR.lake[i]) return GR.lake[i] === 2 ? [126, 158, 146] : [58, 104, 112];
    const c = GB[b], hi = gsmooth(0.22, 0.6, h), v = 0.94 + 0.12 * ghash(i, 3), rock = [150, 140, 126];
    let o = [0, 1, 2].map(k => (c[k] + (rock[k] - c[k]) * hi * 0.6) * v);
    if ((GR.riv[i] & 3) >= 2) o = o.map((x, k) => x * 0.4 + GRIVER[k] * 0.6);
    return o;
  }
  // ---- the copies of the world that the box shows ----
  // Row j of the plane holds copies turned half round when j is odd; every second row is moved
  // half a world along, which is how the bottom seam joins (x, H) to (W/2 - 1 - x, H - 1).
  const rowK = j => (j % 2 === 0) ? j / 2 : (j + 1) / 2;
  function copies(bw, bh) {
    if (!LOOP) return [[ox, oy, false]];
    const out = [], X0 = -ox / cw, X1 = (bw - ox) / cw, Y0 = -oy / chh, Y1 = (bh - oy) / chh;
    for (let j = Math.floor(Y0 / H); j <= Math.floor(Y1 / H); j++) {
      const rx = -rowK(j) * W / 2;
      for (let i = Math.floor((X0 - rx) / W); i <= Math.floor((X1 - rx) / W); i++) out.push([ox + (rx + i * W) * cw, oy + j * H * chh, (j & 1) !== 0]);
    }
    return out;
  }
  // draw with the context set to each copy in turn, in the copy's own CSS pixels (cell x at x*cw);
  // a turned copy is drawn through a half-turn, so FLIP says which way up text must be set
  function forCopies(ctx, bw, bh, draw) {
    for (const [tx, ty, fl] of copies(bw, bh)) {
      ctx.save(); FLIP = fl;
      if (fl) ctx.transform(-1, 0, 0, -1, tx + W * cw, ty + H * chh); else ctx.translate(tx, ty);
      draw(fl);
      ctx.restore();
    }
    FLIP = false;
  }
  // set things upright at (x, y) of the copy: text and signs read the same in every copy
  function upright(ctx, x, y, draw) { ctx.save(); ctx.translate(x, y); if (FLIP) ctx.rotate(Math.PI); draw(); ctx.restore(); }
  // the plane point under a spot in the box, as a tile (or -1)
  function planeCell(px, py) {
    const X = (px - ox) / cw, Y = (py - oy) / chh;
    if (!LOOP) { const x = Math.floor(X), y = Math.floor(Y); return x >= 0 && y >= 0 && x < W && y < H ? y * W + x : -1; }
    const j = Math.floor(Y / H), rx = -rowK(j) * W / 2;
    let lx = (((X - rx) % W) + W) % W, ly = Y - j * H;
    if (j & 1) { lx = W - lx; ly = H - ly; }
    const x = Math.min(W - 1, Math.floor(lx)), y = Math.max(0, Math.min(H - 1, Math.floor(ly)));
    return y * W + x;
  }
  // keep the view's centre in one period of the plane: (W, 0) and (W/2, 2H) move to the same place
  function wrapView() {
    while (vy >= 2 * H) { vy -= 2 * H; vx += W / 2; }
    while (vy < 0) { vy += 2 * H; vx -= W / 2; }
    vx = ((vx % W) + W) % W;
  }
  // ---- the ground, in kept squares ----
  const CH = 256, CHUNKS_MAX = 120, LADDER = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32];
  function gchunk(s, fl, ci, cj) {
    const key = s + "|" + fl + "|" + ci + "|" + cj, m = GR.chunks;
    let c = m.get(key);
    if (c) { m.delete(key); m.set(key, c); return c; }
    c = gbuild(s, fl, ci, cj); m.set(key, c);
    if (m.size > CHUNKS_MAX) m.delete(m.keys().next().value);
    return c;
  }
  function gbuild(s, fl, ci, cj) {
    const n = Math.ceil(CH / s), x0 = ci * n, y0 = cj * n, nx = Math.min(n, W - x0), ny = Math.min(n, H - y0);
    const can = document.createElement("canvas"); can.width = nx * s; can.height = ny * s;
    const g = can.getContext("2d"), img = g.createImageData(nx * s, ny * s), D = img.data, pw = nx * s;
    // light from the screen's upper left whichever way the copy stands
    const lx = fl ? 1 : -1, ly = fl ? 1 : -1, sub = s >= 4, fine = s >= 6;
    for (let cy = 0; cy < ny; cy++) for (let cx = 0; cx < nx; cx++) {
      const i = (y0 + cy) * W + x0 + cx, c = gcolour(i), land = GR.h8[i] > 0 && !GR.lake[i], b = GR.g21[i], rr = (ghash(i, 9) * 16) | 0;
      const sh = Math.max(0.55, Math.min(1.45, 1 + 5.5 * (lx * GR.gx[i] + ly * GR.gy[i])));
      for (let py = 0; py < s; py++) for (let px = 0; px < s; px++) {
        const X = cx * s + px, Y = cy * s + py, bay = GBAYER[(Y & 3) * 4 + (X & 3)];
        // light in three steps, dithered: the map stays a field of pixels at every zoom
        let m = sh > 1 ? (bay < (sh - 1) * 2.2 ? 1.14 : 1) : (bay < (1 - sh) * 2.2 ? 0.84 : 1);
        if (sub && land) {
          const sx = (px * 4 / s) | 0, sy = (py * 4 / s) | 0, hs = ghash(i * 16 + sx * 4 + sy, 5);
          m *= 1 + (hs - 0.5) * 0.08;
          if (fine) {
            if (b === 7 || b === 8 || b === 9 || b === 15 || b === 16 || b === 18) { const t = (sx + sy * 3 + rr) % 5; m *= t === 0 ? 0.72 : t === 1 ? 1.14 : 1; }          // canopy
            else if (b === 19 || (GR.h8[i] > 48 && b !== 5)) { const k = (sx + rr) & 3; m *= (sy === 3 - k || sy === 2 - k) ? (sx < 2 ? 1.22 : 0.74) : 1; } // peaks
            else if (b === 13 || b === 12 || b === 20) m *= sy === ((sx + rr) & 3) ? 1.1 : 1;                                                                     // dunes and crust
            else if (b === 17) m *= (sx & 1) === 0 && sy >= 2 ? 0.8 : 1;                                                                                           // reeds
            else if (b === 10 || b === 11 || b === 14 || b === 6) m *= hs < 0.12 ? 1.12 : hs > 0.94 ? 0.86 : 1;                                                    // grass and scrub
          }
        }
        const o = (Y * pw + X) * 4; D[o] = c[0] * m; D[o + 1] = c[1] * m; D[o + 2] = c[2] * m; D[o + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    // rivers and the coast, as lines
    if (s >= 2) {
      const coast = new Path2D(), riv = [null, new Path2D(), new Path2D(), new Path2D()], minRiver = s <= 2 ? 2 : 1;
      const edge = (cx, cy, d) => { const a = cx * s, b2 = cy * s; if (d === 0) { coast.moveTo(a, b2); coast.lineTo(a + s, b2); } else if (d === 1) { coast.moveTo(a + s, b2); coast.lineTo(a + s, b2 + s); } else if (d === 2) { coast.moveTo(a, b2 + s); coast.lineTo(a + s, b2 + s); } else { coast.moveTo(a, b2); coast.lineTo(a, b2 + s); } };
      for (let cy = 0; cy < ny; cy++) for (let cx = 0; cx < nx; cx++) {
        const i = (y0 + cy) * W + x0 + cx, land = GR.h8[i] > 0 && !GR.lake[i];
        if (land) for (let d = 0; d < 4; d++) { const j = gnb(i, d); if (!(GR.h8[j] > 0 && !GR.lake[j])) edge(cx, cy, d); }
        const rv = GR.riv[i] & 3;
        if (rv >= minRiver) { const dd = GDIRS[GR.riv[i] >> 2], mx = cx * s + s / 2, my = cy * s + s / 2; riv[rv].moveTo(mx, my); riv[rv].lineTo(mx + dd[0] * s, my + dd[1] * s); }
      }
      g.lineCap = "round"; g.strokeStyle = "rgb(" + GRIVER + ")";
      const rw = Math.max(1, s / 7);
      for (let k = 1; k <= 3; k++) { g.lineWidth = [0, 1, 1.6, 2.4][k] * rw * (s <= 2 ? 0.8 : 1); g.stroke(riv[k]); }
      g.lineCap = "butt"; g.strokeStyle = "rgba(20,22,24,0.7)"; g.lineWidth = s >= 6 ? 1.5 : 1; g.stroke(coast);
    }
    return can;
  }
  // the regions' colours for the overlay in hand, one pixel a tile, made again only when they change
  function gtint() {
    const cols = world.regions.map((_, r) => tint(r)), key = cols.map(c => c ? c[0] + c[1].toFixed(2) : "-").join(",");
    if (GR.tint && GR.tintKey === key) return GR.tint;
    const cv = GR.tint || document.createElement("canvas"); cv.width = W; cv.height = H;
    const g = cv.getContext("2d"), img = g.createImageData(W, H), D = img.data;
    const rgb = cols.map(c => c ? [...hex(c[0]), Math.round(255 * Math.min(0.85, c[1]))] : null);
    for (let i = 0; i < W * H; i++) { const r = world.region[i], c = r >= 0 ? rgb[r] : null; if (!c) continue; const o = i * 4; D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = c[3]; }
    g.putImageData(img, 0, 0); GR.tint = cv; GR.tintKey = key;
    return cv;
  }
  // lay the ground into the shade canvas, which now spans the box; a few milliseconds of new
  // squares a frame, the rest the next frame
  let gPending = 0;
  function groundDraw() {
    if (!LOOP || !GR) return;
    const bw = map.clientWidth, bh = map.clientHeight, dpr = window.devicePixelRatio || 1;
    if (bw < 8) return;
    if (shc.width !== Math.round(bw * dpr) || shc.height !== Math.round(bh * dpr)) { shc.width = Math.round(bw * dpr); shc.height = Math.round(bh * dpr); }
    const g = shx; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    g.fillStyle = "#1d2021"; g.fillRect(0, 0, shc.width, shc.height);
    const want = cw * dpr, s = LADDER.reduce((a, b) => Math.abs(b - want) < Math.abs(a - want) ? b : a, 1), n = Math.ceil(CH / s), k = want / s;
    const ncx = Math.ceil(W / n), ncy = Math.ceil(H / n), t0 = performance.now();
    let late = false;
    const tiles = started ? gtint() : null;
    for (const [tx, ty, fl] of copies(bw, bh)) {
      const X = tx * dpr, Y = ty * dpr, ww = W * cw * dpr, hh = H * chh * dpr;
      if (fl) g.setTransform(-k, 0, 0, -k, X + ww, Y + hh); else g.setTransform(k, 0, 0, k, X, Y);
      for (let cj = 0; cj < ncy; cj++) for (let ci = 0; ci < ncx; ci++) {
        // where the square lands in device pixels, to leave out the ones off the box
        const ax = ci * n * want, ay = cj * n * want, sx0 = fl ? X + ww - ax - n * want : X + ax, sy0 = fl ? Y + hh - ay - n * want : Y + ay;
        if (sx0 > shc.width || sy0 > shc.height || sx0 + n * want < 0 || sy0 + n * want < 0) continue;
        const key = s + "|" + fl + "|" + ci + "|" + cj;
        if (!GR.chunks.has(key) && performance.now() - t0 > 12) { late = true; continue; }
        g.drawImage(gchunk(s, fl, ci, cj), ci * n * s, cj * n * s);
      }
      if (tiles) { g.globalAlpha = 0.85; g.drawImage(tiles, 0, 0, W, H, 0, 0, W * s, H * s); g.globalAlpha = 1; }
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (late && !gPending) gPending = requestAnimationFrame(() => { gPending = 0; groundDraw(); });
  }
  // the borders of every region, in tile units, kept until the realms change: a realm's border
  // and the coast as one path, the lines between regions of one realm as another
  function gpaths() {
    const key = F.r.map(s => s[1]).join(",");
    if (GR.paths && GR.pathKey === key) return GR.paths;
    const pe = new Path2D(), re = new Path2D();
    // (the coast is drawn with the ground, so only borders between regions are kept here)
    const edge = (a, b, x1, y1, x2, y2) => {
      if (b === a || b < 0) return;
      if (F.r[a][1] !== F.r[b][1]) { pe.moveTo(x1, y1); pe.lineTo(x2, y2); return; }
      const qx = (x2 - x1) / 4, qy = (y2 - y1) / 4; re.moveTo(x1 + qx, y1 + qy); re.lineTo(x2 - qx, y2 - qy);
    };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, a = world.region[i]; if (a < 0) continue;
      edge(a, world.region[gnb(i, 1)], x + 1, y, x + 1, y + 1);
      edge(a, world.region[gnb(i, 2)], x, y + 1, x + 1, y + 1);
      if (x === 0) edge(a, world.region[gnb(i, 3)], 0, y, 0, y + 1);
      if (y === 0) edge(a, world.region[gnb(i, 0)], x, 0, x + 1, 0);
    }
    GR.paths = { pe, re }; GR.pathKey = key;
    return GR.paths;
  }
  function gselPath() {
    if (GR.selPath && GR.selKey === sel) return GR.selPath;
    const p = new Path2D();
    for (let i = 0; i < W * H; i++) {
      if (world.region[i] !== sel) continue;
      const x = i % W, y = (i / W) | 0;
      if (world.region[gnb(i, 1)] !== sel) { p.moveTo(x + 1, y); p.lineTo(x + 1, y + 1); }
      if (world.region[gnb(i, 3)] !== sel) { p.moveTo(x, y); p.lineTo(x, y + 1); }
      if (world.region[gnb(i, 2)] !== sel) { p.moveTo(x, y + 1); p.lineTo(x + 1, y + 1); }
      if (world.region[gnb(i, 0)] !== sel) { p.moveTo(x, y); p.lineTo(x + 1, y); }
    }
    GR.selPath = p; GR.selKey = sel;
    return p;
  }
  // each realm's tiles, gathered once per change of realms: where its name goes. On a looping map
  // a realm can straddle the seam, so each tile is counted from the realm's first tile, the
  // shorter way round.
  function gatlas() {
    const key = F.r.map(s => s[1]).join(",");
    if (GR.atlas && GR.atlasKey === key) return GR.atlas;
    const by = new Map();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const r = world.region[y * W + x]; if (r < 0) continue;
      const p = F.r[r][1]; if (p == null || p < 0) continue;
      let e = by.get(p); if (!e) by.set(p, e = { sx: 0, sy: 0, n: 0, pts: [], mode: F.r[r][0], x0: x });
      const ux = e.x0 + ((((x - e.x0) % W) + W + W / 2) % W) - W / 2;
      e.sx += ux; e.sy += y; e.n++; if ((x + y) % 3 === 0 || e.n < 40) e.pts.push(ux, y);
    }
    GR.atlas = by; GR.atlasKey = key;
    return by;
  }
