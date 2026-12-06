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
    LOOP = !!world.loops; ASP = LOOP ? 1 : 1.5; GR = null; FLIP = false; livingReset();
    // the ground's modes need a world of the Ground; an old save's flat map keeps Terrain alone
    document.querySelectorAll("#overlay option[data-ground]").forEach(o => { o.hidden = o.disabled = !LOOP; });
    if (!LOOP) return;
    const g21 = unb64(world.g21), h8 = new Int8Array(unb64(world.h8).buffer), riv = unb64(world.riv), reg = unb64(world.reg8), fert = unb64(world.fert8), lake = unb64(world.lake8), N = W * H;
    const region = new Int16Array(N); for (let i = 0; i < N; i++) region[i] = reg[i] - 1;
    world.region = region;
    // the slope for the light: height east less west, south less north (the sea takes none)
    const gx = new Float32Array(N), gy = new Float32Array(N), h = i => Math.max(0, h8[i]) / 120;
    for (let i = 0; i < N; i++) if (h8[i] > 0) { gx[i] = h(gnb(i, 1)) - h(gnb(i, 3)); gy[i] = h(gnb(i, 2)) - h(gnb(i, 0)); }
    GR = { g21, h8, riv, fert, lake, gx, gy, chunks: new Map(), bases: {}, lay: {}, plateEdge: null, edges: null, regs: null, tint: null, tintKey: "", paths: null, pathKey: "", selPath: null, selKey: "", atlas: null, atlasKey: "" };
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
  // ---- the ground's modes (M8 slice 2) ----
  // Thesis: the map shows who rules. Counter: the ground is half of what history is made from,
  // and a player who cannot see the rain or the rock cannot read why one region feeds its people
  // and the next does not. Synthesis: the picker beside the map holds the realms' modes and the
  // ground's; a ground mode draws the ground itself in that layer's colours, under the same
  // borders, and the tile card under the pointer names what the colours mean (the prototype
  // approved at design gate A). Each mode: the engine's layers it needs (sent the first time it
  // is opened), how hard the light falls, and its key.
  const GTEMP = [[69, 133, 136], [131, 165, 152], [189, 174, 147], [215, 153, 33], [214, 93, 14], [204, 36, 29]];
  const GRAINS = [[190, 150, 88], [168, 153, 80], [104, 157, 106], [69, 133, 136], [52, 90, 120]];
  const GHYPS = [[96, 120, 70], [152, 151, 26], [190, 160, 90], [168, 128, 96], [146, 131, 116], [235, 219, 178]];
  const GFERT = [[50, 48, 47], [102, 92, 84], [121, 116, 14], [152, 151, 26], [184, 187, 38]];
  const GPLATE = [[69, 133, 136], [177, 98, 134], [152, 151, 26], [215, 153, 33], [104, 157, 106], [214, 93, 14], [131, 165, 152], [211, 134, 155], [189, 174, 147], [124, 111, 100]];
  const GROCK = [[44, 58, 66], [150, 70, 58], [142, 104, 140], [120, 112, 98], [176, 150, 98], [196, 186, 150], [110, 140, 90], [226, 216, 196]];
  const GROCK_NAME = ["sea-floor basalt", "volcanic", "metamorphic", "shield", "sedimentary", "limestone", "alluvium", "evaporite"];
  const GRES = [[250, 189, 47], [204, 110, 70], [110, 104, 96], [40, 36, 34], [236, 228, 210], [170, 160, 150], [214, 140, 90], [120, 150, 60], [131, 165, 152]];
  const GRES_NAME = ["metals", "iron", "coal", "oil", "salt", "stone", "clay", "timber", "fish"];
  const GMEET = [251, 73, 52], GPART = [142, 192, 124], GSLIDE = [250, 189, 47];
  const GMODES = {
    terrain: { need: [], light: 1, key: [] },
    plates: { need: [0, 1], light: 0.5, key: [[GMEET, "plates meet"], [GPART, "plates part"], [GSLIDE, "plates slide"]] },
    height: { need: [], light: 1, key: [[GHYPS[0], "lowland"], [GHYPS[2], "1,500 m"], [GHYPS[4], "2,800 m"], [GHYPS[5], "3,500 m and up"], [GSEA[4], "deep sea"]] },
    warmth: { need: [4], light: 0.5, key: [[GTEMP[0], "-25 °C"], [GTEMP[2], "2 °C"], [GTEMP[3], "13 °C"], [GTEMP[5], "30 °C"]] },
    rain: { need: [5], light: 0.5, key: [[GRAINS[0], "60 mm"], [GRAINS[2], "500 mm"], [GRAINS[4], "4,000 mm"]] },
    water: { need: [3, 6], light: 0.5, key: [[[131, 165, 152], "river"], [[69, 133, 136], "fresh lake"], [[214, 222, 210], "salt lake"], [[235, 228, 210], "salt flat"], [[177, 98, 134], "brackish"], [[104, 157, 106], "good wells"], [[60, 56, 54], "dry"]] },
    rock: { need: [2], light: 0.5, key: GROCK.map((c, k) => [c, GROCK_NAME[k]]) },
    fertility: { need: [], light: 0.5, key: [[GFERT[0], "barren"], [GFERT[2], "middling"], [GFERT[4], "rich"]] },
    deposits: { need: [7, 8], light: 0.5, key: GRES.map((c, k) => [c, GRES_NAME[k]]) },
  };
  // the mode the ground is drawn in now: a realms' mode draws the ground as it lies
  let GL = "terrain";
  const groundMode = () => LOOP && !!GMODES[overlay];
  const outText = () => new TextDecoder().decode(new Uint8Array(X.memory.buffer, X.out_ptr(), X.out_len()));
  function glayers(need) {
    for (const k of need) if (!GR.lay[k]) {
      X.ground_layer(k);
      const raw = unb64(outText());
      GR.lay[k] = k === 4 ? new Int8Array(raw.buffer) : k === 5 ? new Uint16Array(raw.buffer) : raw;
    }
  }
  // tiles on the edge of their plate, found once
  function gplateEdge() {
    if (GR.plateEdge) return GR.plateEdge;
    const p = GR.lay[0], e = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) for (let d = 0; d < 4; d++) if (p[gnb(i, d)] !== p[i]) { e[i] = 1; break; }
    return (GR.plateEdge = e);
  }
  const gdim = (c, m) => [c[0] * m, c[1] * m, c[2] * m];
  // the colour of one tile in the mode in hand, before light
  function lcolour(i) {
    if (GL === "terrain") return gcolour(i);
    const h = GR.h8[i] / 120, land = h > 0, lk = GR.lake[i] > 0, L = GR.lay;
    switch (GL) {
      case "plates": {
        if (gplateEdge()[i]) { const st = L[1][i]; return st === 4 || st === 5 ? GPART : (st >= 1 && st <= 3) || st === 6 ? GMEET : GSLIDE; }
        return gdim(GPLATE[L[0][i] % GPLATE.length], land ? 0.85 : 0.45);
      }
      case "height": return land ? (lk ? [58, 104, 112] : gramp(GHYPS, h / 0.7)) : gramp(GSEA, -h / 0.9);
      case "warmth": return gdim(gramp(GTEMP, (L[4][i] + 25) / 55), land ? 1 : 0.55);
      case "rain": return gdim(gramp(GRAINS, Math.log(Math.max(60, L[5][i]) / 60) / Math.log(4000 / 60)), land ? 1 : 0.5);
      case "water": {
        const wt = L[3][i];
        return wt === 7 ? [30, 40, 46] : wt === 4 ? [214, 222, 210] : wt === 6 ? [235, 228, 210] : wt === 3 ? [69, 133, 136] : wt === 2 ? [131, 165, 152] : wt === 5 ? [177, 98, 134] : wt === 1 ? gramp([[80, 73, 69], [104, 157, 106]], L[6][i] / 255) : [60, 56, 54];
      }
      case "rock": return gdim(GROCK[L[2][i]] || GROCK[0], land ? 1 : 0.7);
      case "fertility": return land ? (lk ? [40, 50, 56] : gramp(GFERT, GR.fert[i] / 255)) : [30, 38, 44];
      case "deposits": {
        const c = land ? (lk ? [40, 50, 56] : [62, 57, 54]) : [30, 38, 44], r = L[7][i], a = L[8][i] / 255;
        if (r === 255 || a <= 0.05) return c;
        const q = GRES[r], t = 0.45 + 0.55 * a;
        return [c[0] + (q[0] - c[0]) * t, c[1] + (q[1] - c[1]) * t, c[2] + (q[2] - c[2]) * t];
      }
    }
    return gcolour(i);
  }
  // the key beside the picker for a ground mode: what it shows, then its colours
  function groundKey(mode) {
    const rgb = c => "rgb(" + c.map(Math.round).join(",") + ")";
    return tt("ground-" + mode, GMODE_LABEL[mode]) + " " + GMODES[mode].key.map(([c, l]) => '<span><i style="background:' + rgb(c) + '"></i>' + esc(l) + "</span>").join(" ");
  }
  const GMODE_LABEL = { terrain: "Terrain", plates: "Plates", height: "Height", warmth: "Warmth", rain: "Rain", water: "Water", rock: "Rock", fertility: "Fertility", deposits: "Deposits" };
  // the tile card: what the ground knows about the tile under the pointer
  function tileCard(i, r) {
    X.tile_json(i); const t = JSON.parse(outText()); if (!t) return "";
    const land = t.m > 0, f0 = x => Math.round(x).toLocaleString();
    const rows = [
      ["Where", Math.abs(t.lat).toFixed(1) + "°" + (t.lat >= 0 ? "N" : "S") + " " + Math.abs(t.lon).toFixed(1) + "°" + (t.lon >= 0 ? "E" : "W")],
      [land ? "Height" : "Depth", f0(Math.abs(t.m)) + " m"],
      ["Ground", t.biome + (t.river ? ", " + ["", "a stream", "a river", "a great river"][t.river] : "")],
      ["Months", f0(t.cold) + " to " + f0(t.warm) + " °C, mean " + f0(t.mean)],
      // (over the sea the generator keeps the air's wetness there, not rain that falls on ground)
      land && ["Rain", f0(t.rain) + " mm a year; the sun could take " + f0(t.pet)],
      ["Water", t.water + (land && (t.water === "none" || t.water === "groundwater" || t.water === "river") ? ", wells " + f0(t.wells) + "%" : "")],
      ["Rock", t.rock],
      ["Plate", t.setting + (t.land >= 0.5 ? ", on a plate mostly of land" : ", on a plate mostly under the sea")],
      ["Fertility", land ? f0(t.fert) + " of 100" : "none"],
      ["Deposits", t.deposits.length ? t.deposits.join(", ") : "none"],
    ];
    return "<b>" + esc(r >= 0 ? world.regions[r].name : land ? "No one's land" : "Open sea") + '</b><dl class="tile">' + rows.filter(Boolean).map(([a, b]) => "<dt>" + a + "</dt><dd>" + esc(b) + "</dd>").join("") + "</dl>";
  }
  // one line of the ground for the realms' tooltip
  function groundLine(i) {
    X.tile_json(i); const t = JSON.parse(outText()); if (!t) return "";
    return '<span class="gl">' + esc(t.biome + (t.river ? ", " + ["", "a stream", "a river", "a great river"][t.river] : "") + " · " + Math.round(t.m).toLocaleString() + " m · " + Math.round(t.cold) + " to " + Math.round(t.warm) + " °C") + "</span>";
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
  // VIS is the part of the copy in hand that the box shows, in the copy's own CSS pixels, so a
  // copy half off the box draws only its marks that can be seen
  const VIS = [0, 0, 0, 0];
  const seen = (x, y, pad) => x > VIS[0] - pad && x < VIS[2] + pad && y > VIS[1] - pad && y < VIS[3] + pad;
  function forCopies(ctx, bw, bh, draw) {
    for (const [tx, ty, fl] of copies(bw, bh)) {
      if (fl) { const ex = tx + W * cw, ey = ty + H * chh; VIS[0] = ex - bw; VIS[1] = ey - bh; VIS[2] = ex; VIS[3] = ey; }
      else { VIS[0] = -tx; VIS[1] = -ty; VIS[2] = bw - tx; VIS[3] = bh - ty; }
      ctx.save(); FLIP = fl;
      if (fl) ctx.transform(-1, 0, 0, -1, tx + W * cw, ty + H * chh); else ctx.translate(tx, ty);
      draw(fl);
      ctx.restore();
    }
    FLIP = false;
  }
  // set things upright at (x, y) of the copy: text and signs read the same in every copy
  // (nothing is drawn for a mark more than `pad` pixels off the box)
  function upright(ctx, x, y, draw, pad = 160) { if (!seen(x, y, pad)) return; ctx.save(); ctx.translate(x, y); if (FLIP) ctx.rotate(Math.PI); draw(); ctx.restore(); }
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
    const key = GL + "|" + s + "|" + fl + "|" + ci + "|" + cj, m = GR.chunks;
    let c = m.get(key);
    if (c) { m.delete(key); m.set(key, c); return c; }
    const tb = performance.now(); c = gbuild(s, fl, ci, cj); m.set(key, c);
    if (BENCH) { const d = performance.now() - tb; GB_STAT.built++; GB_STAT.buildMs += d; GB_STAT.worstBuild = Math.max(GB_STAT.worstBuild, d); }
    if (m.size > CHUNKS_MAX) m.delete(m.keys().next().value);
    return c;
  }
  function gbuild(s, fl, ci, cj) {
    const n = Math.ceil(CH / s), x0 = ci * n, y0 = cj * n, nx = Math.min(n, W - x0), ny = Math.min(n, H - y0);
    const can = document.createElement("canvas"); can.width = nx * s; can.height = ny * s;
    const g = can.getContext("2d"), img = g.createImageData(nx * s, ny * s), D = img.data, pw = nx * s;
    // light from the screen's upper left whichever way the copy stands
    const ML = GMODES[GL].light, lx = (fl ? 1 : -1) * ML, ly = (fl ? 1 : -1) * ML, sub = s >= 4 && GL === "terrain", fine = s >= 6, mm = new Float32Array(16);
    for (let cy = 0; cy < ny; cy++) for (let cx = 0; cx < nx; cx++) {
      const i = (y0 + cy) * W + x0 + cx, c = lcolour(i), land = GR.h8[i] > 0 && !GR.lake[i], b = GR.g21[i], rr = (ghash(i, 9) * 16) | 0;
      const sh = Math.max(0.55, Math.min(1.45, 1 + 5.5 * (lx * GR.gx[i] + ly * GR.gy[i])));
      // a tile's marks are worked out once for each of its sixteen sub-squares, not for every
      // pixel: at the closest zoom a tile is a thousand pixels and sixteen marks
      const marks = sub && land;
      if (marks) for (let sy = 0; sy < 4; sy++) for (let sx = 0; sx < 4; sx++) {
        const hs = ghash(i * 16 + sx * 4 + sy, 5);
        let m = 1 + (hs - 0.5) * 0.08;
        if (fine) {
          if (b === 7 || b === 8 || b === 9 || b === 15 || b === 16 || b === 18) { const t = (sx + sy * 3 + rr) % 5; m *= t === 0 ? 0.72 : t === 1 ? 1.14 : 1; }          // canopy
          else if (b === 19 || (GR.h8[i] > 48 && b !== 5)) { const k = (sx + rr) & 3; m *= (sy === 3 - k || sy === 2 - k) ? (sx < 2 ? 1.22 : 0.74) : 1; } // peaks
          else if (b === 13 || b === 12 || b === 20) m *= sy === ((sx + rr) & 3) ? 1.1 : 1;                                                                     // dunes and crust
          else if (b === 17) m *= (sx & 1) === 0 && sy >= 2 ? 0.8 : 1;                                                                                           // reeds
          else if (b === 10 || b === 11 || b === 14 || b === 6) m *= hs < 0.12 ? 1.12 : hs > 0.94 ? 0.86 : 1;                                                    // grass and scrub
        }
        mm[sy * 4 + sx] = m;
      }
      // light in three steps, dithered: the map stays a field of pixels at every zoom
      const up = sh > 1 ? 1.14 : 0.84, th = sh > 1 ? (sh - 1) * 2.2 : (1 - sh) * 2.2;
      for (let py = 0; py < s; py++) {
        const Y = cy * s + py, rowB = (Y & 3) * 4, sy4 = ((py * 4 / s) | 0) * 4;
        let o = (Y * pw + cx * s) * 4;
        for (let px = 0; px < s; px++, o += 4) {
          let m = GBAYER[rowB + ((cx * s + px) & 3)] < th ? up : 1;
          if (marks) m *= mm[sy4 + ((px * 4 / s) | 0)];
          D[o] = c[0] * m; D[o + 1] = c[1] * m; D[o + 2] = c[2] * m; D[o + 3] = 255;
        }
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
        const rv = GL === "plates" ? 0 : GR.riv[i] & 3;
        if (rv >= minRiver) { const dd = GDIRS[GR.riv[i] >> 2], mx = cx * s + s / 2, my = cy * s + s / 2; riv[rv].moveTo(mx, my); riv[rv].lineTo(mx + dd[0] * s, my + dd[1] * s); }
      }
      g.lineCap = "round"; g.strokeStyle = "rgb(" + GRIVER + ")";
      const rw = Math.max(1, s / 7);
      for (let k = 1; k <= 3; k++) { g.lineWidth = [0, 1, 1.6, 2.4][k] * rw * (s <= 2 ? 0.8 : 1); g.stroke(riv[k]); }
      g.lineCap = "butt"; g.strokeStyle = "rgba(20,22,24,0.7)"; g.lineWidth = s >= 6 ? 1.5 : 1; g.stroke(coast);
    }
    return can;
  }
  // the whole world at one pixel a tile, made once: laid under any square still to be made, so a
  // zoom or a fast pan shows the ground a moment coarser instead of a hole (0.97.0 left holes of
  // the background colour for a frame or two, which read as a jump)
  function gbase() {
    if (GR.bases[GL]) return GR.bases[GL];
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const g = cv.getContext("2d"), img = g.createImageData(W, H), D = img.data;
    for (let i = 0; i < W * H; i++) { const c = lcolour(i), o = i * 4; D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = 255; }
    g.putImageData(img, 0, 0); GR.bases[GL] = cv;
    return cv;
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
  // squares a frame (6, so a frame with new squares still fits in one screen refresh), the rest
  // the next frame, with the coarse world under them meanwhile
  let gPending = 0;
  const GB_STAT = { built: 0, buildMs: 0, worstBuild: 0, holes: 0, draws: 0, drawMs: 0, worstDraw: 0 };
  // ?bench: where the view stands and what the ground has cost, for tools/page/perf.js
  if (BENCH) BENCH.view = () => ({ loops: LOOP, W, H, vx, vy, zoom, cw, ox, oy, chunks: GR ? GR.chunks.size : 0, ...GB_STAT });
  function groundDraw() {
    if (!LOOP || !GR) return;
    const bw = mapBW, bh = mapBH, dpr = window.devicePixelRatio || 1;
    if (bw < 8) return;
    if (shc.width !== Math.round(bw * dpr) || shc.height !== Math.round(bh * dpr)) { shc.width = Math.round(bw * dpr); shc.height = Math.round(bh * dpr); }
    GL = groundMode() ? overlay : "terrain"; glayers(GMODES[GL].need);
    const g = shx; g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    g.fillStyle = "#1d2021"; g.fillRect(0, 0, shc.width, shc.height);
    const want = cw * dpr, s = LADDER.reduce((a, b) => Math.abs(b - want) < Math.abs(a - want) ? b : a, 1), n = Math.ceil(CH / s), k = want / s;
    const ncx = Math.ceil(W / n), ncy = Math.ceil(H / n), t0 = performance.now();
    let late = false;
    const tiles = started ? gtint() : null, base = gbase(), night = nightLayer(), wx = started ? weatherLayer() : null;
    for (const [tx, ty, fl] of copies(bw, bh)) {
      const X = tx * dpr, Y = ty * dpr, ww = W * cw * dpr, hh = H * chh * dpr;
      if (fl) g.setTransform(-k, 0, 0, -k, X + ww, Y + hh); else g.setTransform(k, 0, 0, k, X, Y);
      for (let cj = 0; cj < ncy; cj++) for (let ci = 0; ci < ncx; ci++) {
        // where the square lands in device pixels, to leave out the ones off the box
        const ax = ci * n * want, ay = cj * n * want, sx0 = fl ? X + ww - ax - n * want : X + ax, sy0 = fl ? Y + hh - ay - n * want : Y + ay;
        if (sx0 > shc.width || sy0 > shc.height || sx0 + n * want < 0 || sy0 + n * want < 0) continue;
        const key = GL + "|" + s + "|" + fl + "|" + ci + "|" + cj;
        if (!GR.chunks.has(key) && performance.now() - t0 > 6) {
          late = true; if (BENCH) GB_STAT.holes++;
          const x0 = ci * n, y0 = cj * n, nx = Math.min(n, W - x0), ny = Math.min(n, H - y0);
          g.drawImage(base, x0, y0, nx, ny, x0 * s, y0 * s, nx * s, ny * s);
          continue;
        }
        g.drawImage(gchunk(s, fl, ci, cj), ci * n * s, cj * n * s);
      }
      // (the ground peeled away, item 364: the dark of a borehole wall where the land was)
      if (!SL[0]) { g.fillStyle = "#141617"; g.fillRect(0, 0, W * s, H * s); }
      if (tiles && SL[3]) { g.globalAlpha = 0.85; g.drawImage(tiles, 0, 0, W, H, 0, 0, W * s, H * s); g.globalAlpha = 1; }
      // the fields and roads, in the ground and under the night (the living map, 0.102.0)
      if (GL === "terrain") { if (SL[0]) seaWaves(g, s, k, X, Y, ww, hh, fl); livingGround(g, s, k); }
      // the weather, under the night (0.103.0)
      if (wx && SL[0]) g.drawImage(wx, 0, 0, W, H, 0, 0, W * s, H * s);
      if (night && SL[0]) g.drawImage(night, 0, 0, W, H, 0, 0, W * s, H * s);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (late && !gPending) gPending = requestAnimationFrame(() => { gPending = 0; groundDraw(); });
  }
  // the borders of every region, in tile units, kept until the realms change: a realm's border
  // and the coast as one path, the lines between regions of one realm as another. The sides
  // between two regions never move, so they are found once; a change of realms only sorts them
  // (walking every tile again on each conquest stalled a frame while the clock ran).
  function gedges() {
    if (GR.edges) return GR.edges;
    const e = [], side = (a, b, x1, y1, x2, y2) => { if (b !== a && b >= 0) e.push(a, b, x1, y1, x2, y2); };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, a = world.region[i]; if (a < 0) continue;
      side(a, world.region[gnb(i, 1)], x + 1, y, x + 1, y + 1);
      side(a, world.region[gnb(i, 2)], x, y + 1, x + 1, y + 1);
      if (x === 0) side(a, world.region[gnb(i, 3)], 0, y, 0, y + 1);
      if (y === 0) side(a, world.region[gnb(i, 0)], x, 0, x + 1, 0);
    }
    return (GR.edges = Int32Array.from(e));
  }
  function gpaths() {
    const key = F.r.map(s => s[1]).join(",");
    if (GR.paths && GR.pathKey === key) return GR.paths;
    const pe = new Path2D(), re = new Path2D(), E = gedges();
    // (the coast is drawn with the ground, so only borders between regions are kept here)
    for (let k = 0; k < E.length; k += 6) {
      const a = E[k], b = E[k + 1], x1 = E[k + 2], y1 = E[k + 3], x2 = E[k + 4], y2 = E[k + 5];
      if (F.r[a][1] !== F.r[b][1]) { pe.moveTo(x1, y1); pe.lineTo(x2, y2); continue; }
      const qx = (x2 - x1) / 4, qy = (y2 - y1) / 4; re.moveTo(x1 + qx, y1 + qy); re.lineTo(x2 - qx, y2 - qy);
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
  // a realm can straddle the seam, so each region is counted from the realm's first region, the
  // shorter way round. Each region's own sums are found once (from its first tile, the shorter
  // way round), and a change of realms only adds them up.
  function gregs() {
    if (GR.regs) return GR.regs;
    const n = world.regions.length, R = Array.from({ length: n }, () => ({ sx: 0, sy: 0, n: 0, pts: [], x0: -1 }));
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const r = world.region[y * W + x]; if (r < 0) continue;
      const e = R[r]; if (e.x0 < 0) e.x0 = x;
      const ux = e.x0 + ((((x - e.x0) % W) + W + W / 2) % W) - W / 2;
      e.sx += ux; e.sy += y; e.n++; if ((x + y) % 3 === 0 || e.n < 40) e.pts.push(ux, y);
    }
    return (GR.regs = R);
  }
  function gatlas() {
    const key = F.r.map(s => s[1]).join(",");
    if (GR.atlas && GR.atlasKey === key) return GR.atlas;
    const by = new Map(), R = gregs();
    R.forEach((g, r) => {
      if (!g.n) return;
      const p = F.r[r][1]; if (p == null || p < 0) return;
      let e = by.get(p); if (!e) by.set(p, e = { sx: 0, sy: 0, n: 0, pts: [], mode: F.r[r][0], x0: g.sx / g.n });
      // this region moved by whole worlds to lie nearest the realm's first region
      const shift = Math.round((e.x0 - g.sx / g.n) / W) * W;
      e.sx += g.sx + shift * g.n; e.sy += g.sy; e.n += g.n;
      for (let k = 0; k < g.pts.length; k += 2) e.pts.push(g.pts[k] + shift, g.pts[k + 1]);
    });
    // the name's spot: the realm's tile nearest its centre, found once per change of realms
    for (const e of by.values()) {
      const cx = e.sx / e.n, cy = e.sy / e.n; let bd = 1e9;
      for (let k = 0; k < e.pts.length; k += 2) { const d = (e.pts[k] - cx) ** 2 + (e.pts[k + 1] - cy) ** 2; if (d < bd) { bd = d; e.lx = e.pts[k]; e.ly = e.pts[k + 1]; } }
    }
    GR.atlas = by; GR.atlasKey = key;
    return by;
  }
