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
  const HATCH = { a: 0.6, d: 1, lb: 1, ls: 0.65 };   // (item 747, while its strength is being chosen)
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
    if (pjOn()) { PJ.set = null; PJ.ref = null; }   // (a new world: the projection takes its view afresh)
    // the ground's modes need a world of the Ground; an old save's flat map keeps Terrain alone
    document.querySelectorAll("#overlay option[data-ground]").forEach(o => { o.hidden = o.disabled = !LOOP; });
    if (!LOOP) return;
    const g21 = unb64(world.g21), h8 = new Int8Array(unb64(world.h8).buffer), riv = unb64(world.riv), reg = unb64(world.reg8), fert = unb64(world.fert8), lake = unb64(world.lake8), N = W * H;
    // (item 976) heights come in 120ths of a unit, so land under about twenty metres came as 0, which
    // the page reads as sea: a realm's border ran out in the water with a drowned strip inside it.
    // What the engine calls land (every kind after the five waters) stands at least one step up.
    for (let i = 0; i < N; i++) if (h8[i] <= 0 && g21[i] > 4) h8[i] = 1;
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
  // (item 976) how far a river's tile takes the river's colour: far out the tile is the river; close
  // in the drawn line is, and a tile washed blue under it read as a square puddle
  let RTINT = 0.6;
  // (item 976) Thesis: draw every stream the engine finds. Counter: on an even slope the water
  // leaves by many small ways side by side, all at one slant, and drawn whole they were a ruled
  // blue hatching over the woods. Synthesis: as an atlas does, about half of the smallest streams
  // are lettered in, each from its spring to where it joins (chosen by the spring's tile, so they
  // never change); a tile's card still names every one. Each tile's bend is a little off its
  // middle, so a stream wanders where it ran by the ruler.
  function gstreams() {
    if (GR.streams) return GR.streams;
    const N = W * H, on = new Uint8Array(N), fed = new Uint8Array(N), rv = i => GR.riv[i] & 3, to = i => gnb(i, GR.riv[i] >> 2);
    for (let i = 0; i < N; i++) if (rv(i)) { if (rv(i) > 1) on[i] = 1; fed[to(i)] = 1; }
    for (let i = 0; i < N; i++) if (rv(i) === 1 && !fed[i] && ghash(i, 31) < 0.45) for (let j = i, k = 0; k < 400 && rv(j) === 1 && !on[j]; k++, j = to(j)) on[j] = 1;
    return (GR.streams = on);
  }
  // ?bench: land of a region that the page would draw as water (none, item 976), and how many of the smallest streams are drawn
  if (BENCH) BENCH.shore = () => { let wet = 0, all = 0, drawn = 0; const on = gstreams(); for (let i = 0; i < W * H; i++) { if (world.region[i] >= 0 && GR.h8[i] <= 0) wet++; if ((GR.riv[i] & 3) === 1) { all++; drawn += on[i]; } } return { wet, all, drawn }; };
  const gbend = (i, k) => (ghash(i, k) - 0.5) * 0.62;
  // (item 975) The sea floor as it is drawn. The generator's shelf ends along its plates, in places
  // by a ruler: the shallows stopped at a straight wall of dark water. For the drawing alone each
  // water tile takes its depth from a spot moved a few tiles by a slow noise, then the depths are
  // evened over their neighbours, so the edge wanders and shelves. Found once a world.
  function gfloor() {
    if (GR.floor) return GR.floor;
    const N = W * H, nc = Math.round(W / 7), cs = W / nc, lat = (a, b, k) => ghash(((a % nc) + nc) % nc + b * nc, k);
    const nz = (x, y, k) => { const u = x / cs, v = y / cs, a = Math.floor(u), b = Math.floor(v), f = u - a, g = v - b, p = f * f * (3 - 2 * f), q = g * g * (3 - 2 * g); return (lat(a, b, k) * (1 - p) + lat(a + 1, b, k) * p) * (1 - q) + (lat(a, b + 1, k) * (1 - p) + lat(a + 1, b + 1, k) * p) * q - 0.5; };
    let A = new Float32Array(N), B = new Float32Array(N); const wet = i => GR.h8[i] <= 0, near = coastDist()[0];
    for (let y = 0; y < H; y++) { const m = 9 * Math.min(1, Math.min(y, H - 1 - y) / 6); for (let x = 0; x < W; x++) {
      const i = y * W + x; if (!wet(i)) continue;
      const j = Math.max(0, Math.min(H - 1, Math.round(y + nz(x, y, 43) * m))) * W + ((Math.round(x + nz(x, y, 41) * m) % W) + W) % W;
      // (the shore keeps its own shallows: the moving comes in over the first tiles out)
      const f = Math.max(0, Math.min(1, (near[i] - 1) / 4)); A[i] = wet(j) ? GR.h8[i] + (GR.h8[j] - GR.h8[i]) * f : GR.h8[i];
    } }
    for (let r = 0; r < 3; r++) {
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x; if (!wet(i)) continue; let t = 2 * A[i], n = 2;
        const add = j => { if (wet(j)) { t += A[j]; n++; } };
        if (x && x < W - 1 && y && y < H - 1) { add(i + 1); add(i - 1); add(i + W); add(i - W); } else for (let d = 0; d < 4; d++) add(gnb(i, d));
        B[i] = t / n;
      }
      const t = A; A = B; B = t;
    }
    return (GR.floor = A);
  }
  // the colour of one tile, before light
  function gcolour(i) {
    const b = GR.g21[i], h = GR.h8[i] > 0 ? GR.h8[i] / 120 : gfloor()[i] / 120;
    if (h <= 0) return b === 2 ? [150, 162, 158] : h > -0.06 ? gramp([[52, 98, 98], [40, 80, 86]], -h / 0.06) : gramp(GSEA, -h / 0.9);
    if (GR.lake[i]) return GR.lake[i] === 2 ? [126, 158, 146] : [58, 104, 112];
    const c = GB[b], hi = gsmooth(0.22, 0.6, h), v = 0.94 + 0.12 * ghash(i, 3), rock = [150, 140, 126];
    let o = [0, 1, 2].map(k => (c[k] + (rock[k] - c[k]) * hi * 0.6) * v);
    if ((GR.riv[i] & 3) >= 2) o = o.map((x, k) => x + (GRIVER[k] - x) * RTINT);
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
      case "rock": { const c = GROCK[L[2][i]] || GROCK[0]; return land ? c : GROCK[0].map((v, k) => (v * 0.75 + c[k] * 0.25) * 0.5); }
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
    return "<b>" + esc(r >= 0 ? world.regions[r].name : land ? "No one's land" : "Open sea") + '</b><dl class="tile">' + viewRows(rows.filter(Boolean)).map(([a, b, on]) => "<dt" + (on ? ' class="on"' : "") + ">" + a + "</dt><dd" + (on ? ' class="on"' : "") + ">" + esc(b) + "</dd>").join("") + "</dl>";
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
  const VIS = [0, 0, 0, 0], CUR_COPY = [0, 0, false];
  // (item 892: what the card's stamps are made from, 36-stamps.js; while a list is being made, `seen` asks the sphere)
  // (item 894: three lists, laid at three heights: the movers over all, the towns and works under the borders, the seats and arms over them. STAMP is the one in hand)
  const STAMPS = [0, 1, 2].map(of => ({ of, on: false, n: 0, at: 0, drawn: 0, room: 0, slots: new Map(), words: new Map(), sx: 1, sy: 1, sh: 0, full: false, view: null }));
  let STAMP = STAMPS[0];
  const seen = (x, y, pad) => STAMP.on ? stampSeen(x, y) : x > VIS[0] - pad && x < VIS[2] + pad && y > VIS[1] - pad && y < VIS[3] + pad;
  function forCopies(ctx, bw, bh, draw) {
    for (const [tx, ty, fl] of copies(bw, bh)) {
      if (fl) { const ex = tx + W * cw, ey = ty + H * chh; VIS[0] = ex - bw; VIS[1] = ey - bh; VIS[2] = ex; VIS[3] = ey; }
      else { VIS[0] = -tx; VIS[1] = -ty; VIS[2] = bw - tx; VIS[3] = bh - ty; }
      ctx.save(); FLIP = fl; CUR_COPY[0] = tx; CUR_COPY[1] = ty; CUR_COPY[2] = fl;
      if (fl) ctx.transform(-1, 0, 0, -1, tx + W * cw, ty + H * chh); else ctx.translate(tx, ty);
      draw(fl);
      ctx.restore();
    }
    FLIP = false;
  }
  // set things upright at (x, y) of the copy: text and signs read the same in every copy
  // (nothing is drawn for a mark more than `pad` pixels off the box)
  // (on a projected play map the mark is drawn through the inverse of how the projection bends
  // the plane there, so on screen it stands upright and at its own size: item 428)
  function upright(ctx, x, y, draw, pad = 160) {
    if (ctx.stand) { ctx.stand(x, y, draw); return; }   // (stamped by the card: item 892)
    if (!seen(x, y, pad)) return; ctx.save(); ctx.translate(x, y);
    if (pjOn()) { ctx.restore(); pjStand(ctx, x, y, draw); return; } else if (FLIP) ctx.rotate(Math.PI);
    draw(); ctx.restore();
  }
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
  const CH = 256, CHUNKS_MIN = 120, LADDER = [1, 2, 3, 4, 6, 8, 12, 16, 24, 32];
  let CHUNKS_MAX = CHUNKS_MIN;
  function gchunk(s, fl, ci, cj) {
    const key = GL + "|" + s + "|" + fl + "|" + ci + "|" + cj, m = GR.chunks;
    let c = m.get(key);
    if (c) { m.delete(key); m.set(key, c); return c; }
    const tb = performance.now(); c = gbuild(s, fl, ci, cj); m.set(key, c);
    if (BENCH) { const d = performance.now() - tb; GB_STAT.built++; GB_STAT.buildMs += d; GB_STAT.worstBuild = Math.max(GB_STAT.worstBuild, d); }
    if (m.size > CHUNKS_MAX) m.delete(m.keys().next().value);
    return c;
  }
  // Item 689 (Raven, 22 Dec: "increase the fine detail on the zoomed in views ... maybe little
  // misc diverse nature elements, that would mainly only be visible on the zoomed in max"). At
  // the two closest steps each land tile carries a few small things of its kind of ground: trees
  // in the woods (broad crowns or firs by the forest), bushes, grass tufts and the odd flower on
  // the grassland, stones and scree on the heights, a thorn or a stone in the desert, reeds and
  // standing water in the marsh. Which, how many and where come from the tile's number, so they
  // never move; they are drawn into the ground's kept squares, so a frame costs nothing more.
  // Their colours are the tile's own, darker and lighter, so they follow the pack.
  const NATURE = {
    broad: [".LL.", "LLLD", "LLDD", ".TT."], fir: [".L.", ".LD", "LLD", "LDD", ".T."], bush: [".L.", "LLD"], tuft: ["L.L", ".L."],
    flower: ["F"], stone: [".S.", "SSD"], scree: ["S.", ".D"], thorn: ["D.D", ".D.", ".D."], reed: ["F.", "D.", "D."], pool: ["WWW"],
  };
  function gnature(D, pw, s, fl, x0, y0, nx, ny) {
    const u = s >= 32 ? 2 : 1, sh = (c, f) => c.map(v => Math.max(0, Math.min(255, Math.round(v * f))));
    for (let cy = 0; cy < ny; cy++) for (let cx = 0; cx < nx; cx++) {
      const i = (y0 + cy) * W + x0 + cx; if (!(GR.h8[i] > 0) || GR.lake[i]) continue;
      const b = GR.g21[i], c = gcolour(i), high = b === 19 || (GR.h8[i] > 48 && b !== 5);
      // what grows here, the likeliest first, and how many
      let kinds, n;
      if (high) { kinds = ["stone", "scree", "scree", "stone"]; n = 3; }
      else if (b === 15 || b === 16 || b === 18) { kinds = ["fir", "fir", "fir", "bush"]; n = 5; }
      else if (b === 7 || b === 8 || b === 9) { kinds = ["broad", "broad", "bush", "broad"]; n = 5; }
      else if (b === 17) { kinds = ["reed", "reed", "pool", "tuft"]; n = 5; }
      else if (b === 13 || b === 12 || b === 20) { kinds = ["stone", "thorn", "scree", "scree"]; n = 2; }
      else if (b === 10 || b === 11 || b === 14 || b === 6) { kinds = ["tuft", "tuft", "flower", "bush"]; n = 4; }
      else if (b === 2 || b === 5) continue;
      else { kinds = ["tuft", "stone", "scree", "tuft"]; n = 2; }
      n = Math.round(n * (0.4 + 1.2 * ghash(i, 21)));
      const ink = { L: sh(c, 1.28), D: sh(c, 0.62), T: sh(c, 0.45), S: sh(c, 1.35), W: sh([c[0] * 0.6, c[1] * 0.85, c[2] * 1.1], 0.9), F: ghash(i, 23) < 0.5 ? sh([c[0] * 1.5 + 40, c[1] * 1.4 + 30, c[2] * 0.8], 1) : sh([c[0] + 70, c[1] + 60, c[2] + 55], 1) };
      for (let k = 0; k < n; k++) {
        const pic = NATURE[kinds[(ghash(i * 8 + k, 25) * 4) | 0]], h = pic.length, w = pic[0].length;
        const px = cx * s + Math.round(ghash(i * 8 + k, 27) * (s - w * u)), py = cy * s + Math.round(ghash(i * 8 + k, 29) * (s - h * u));
        // (a turned copy of the world is drawn upside down, so its marks are made upside down to stand upright)
        for (let r = 0; r < h; r++) for (let q = 0; q < w; q++) { const ch = pic[fl ? h - 1 - r : r][fl ? w - 1 - q : q]; if (ch === ".") continue; const c3 = ink[ch]; for (let a = 0; a < u; a++) for (let e = 0; e < u; e++) { const o = ((py + r * u + a) * pw + px + q * u + e) * 4; D[o] = c3[0]; D[o + 1] = c3[1]; D[o + 2] = c3[2]; } }
      }
    }
  }
  function gbuild(s, fl, ci, cj) { RTINT = s >= 6 ? 0.16 : s >= 4 ? 0.35 : 0.6; try { return gbuildIn(s, fl, ci, cj); } finally { RTINT = 0.6; } }
  const seaQ = new Int32Array(64);
  function gbuildIn(s, fl, ci, cj) {
    const n = Math.ceil(CH / s), x0 = ci * n, y0 = cj * n, nx = Math.min(n, W - x0), ny = Math.min(n, H - y0);
    const can = document.createElement("canvas"); can.width = nx * s; can.height = ny * s;
    const g = can.getContext("2d"), img = g.createImageData(nx * s, ny * s), D = img.data, D32 = new Int32Array(D.buffer), pw = nx * s;
    // light from the screen's upper left whichever way the copy stands
    const ML = GMODES[GL].light, lx = (fl ? 1 : -1) * ML, ly = (fl ? 1 : -1) * ML, sub = s >= 4 && GL === "terrain", fine = s >= 6, mm = new Float32Array(16); const pk = new Uint8Array(16), nb = [null, null, null, null, null];
    // (item 689: close in, a tile's sixteen sub-squares are each split in four again, so the marks stay fine as the tile grows)
    const close = s >= 16 && GL === "terrain", m8 = new Float32Array(64), p8 = new Uint8Array(64), wood = b => b === 7 || b === 8 || b === 9 || b === 15 || b === 16 || b === 18;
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
        // (item 683) land does not change kind along a ruled line: a sub-square on the tile's edge
        // takes the colour of the land next door about two times in five, so two kinds of ground
        // meet in a ragged line and a plain of one kind is mottled, not a board of squares
        let pick = 0;
        if (sx === 0 || sx === 3 || sy === 0 || sy === 3) {
          const hq = ghash(i * 16 + sx * 4 + sy, 11);
          if (hq < 0.4) { const side = sy === 0 ? 1 : sy === 3 ? 3 : 0, flank = sx === 3 ? 2 : sx === 0 ? 4 : 0; pick = side && flank ? (hq < 0.2 ? side : flank) : side || flank; }
        }
        pk[sy * 4 + sx] = pick;
      }
      if (marks && close) for (let fy = 0; fy < 8; fy++) for (let fx = 0; fx < 8; fx++) {
        const h = ghash(i * 64 + fy * 8 + fx, 13), par = (fy >> 1) * 4 + (fx >> 1), rim = fx === 0 || fx === 7 || fy === 0 || fy === 7;
        let m = mm[par] * (1 + (h - 0.5) * 0.09), pick = pk[par];
        if (wood(b)) m *= h < 0.16 ? 0.8 : h > 0.9 ? 1.1 : 1;                                   // leaf shadow and lit leaves
        else if (b === 10 || b === 11 || b === 14 || b === 6) m *= h < 0.07 ? 1.1 : h > 0.95 ? 0.9 : 1;   // blades
        // the ragged edge, finer: a neighbour's patch is bitten into, and single grains cross over
        const h2 = ghash(i * 64 + fy * 8 + fx, 17);
        if (pick && h2 < (rim ? 0.25 : 0.5)) pick = 0;
        else if (!pick && rim && h2 < 0.16) pick = fy === 0 ? 1 : fy === 7 ? 3 : fx === 7 ? 2 : 4;
        m8[fy * 8 + fx] = m; p8[fy * 8 + fx] = pick;
      }
      // (item 975: close in, each tile of the sea was one flat square of its depth; the colour now runs from tile to tile in small steps)
      const deep = s >= 12 && GL === "terrain" && GR.h8[i] <= 0 && b !== 2; let q8 = null;
      if (deep) {
        const at = (dx, dy) => { const X = x0 + cx + dx, Y = y0 + cy + dy; if (Y < 0 || Y >= H) return c; const j = Y * W + ((X % W) + W) % W; return GR.h8[j] <= 0 && GR.g21[j] !== 2 ? gcolour(j) : c; };
        const N9 = []; let far = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const e = dx || dy ? at(dx, dy) : c; N9.push(e); far = Math.max(far, Math.abs(e[1] - c[1])); }
        if (far > 2.5) q8 = seaQ;   // (the open sea, all one depth, stays one flat fill)
        if (q8)
        for (let fy = 0; fy < 8; fy++) for (let fx = 0; fx < 8; fx++) {
          const u = (fx + 0.5) / 8 - 0.5, v = (fy + 0.5) / 8 - 0.5, sx = u < 0 ? -1 : 1, sy = v < 0 ? -1 : 1, a = Math.abs(u), e = Math.abs(v), p1 = N9[4 + sx], p2 = N9[4 + 3 * sy], p3 = N9[4 + sx + 3 * sy], o = fy * 8 + fx;
          const w0 = (1 - a) * (1 - e), w1 = a * (1 - e), w2 = (1 - a) * e, w3 = a * e;
          q8[o] = (c[0] * w0 + p1[0] * w1 + p2[0] * w2 + p3[0] * w3 + 0.5) | ((c[1] * w0 + p1[1] * w1 + p2[1] * w2 + p3[1] * w3 + 0.5) | 0) << 8 | ((c[2] * w0 + p1[2] * w1 + p2[2] * w2 + p3[2] * w3 + 0.5) | 0) << 16 | 255 << 24;
        }
      }
      if (marks) { nb[0] = c; for (let d = 0; d < 4; d++) { const j = gnb(i, d); nb[d + 1] = GR.h8[j] > 0 && !GR.lake[j] ? lcolour(j) : c; } }
      // (water takes no slope and no marks, so it is filled a run at a time and not pixel by pixel)
      if (!marks && sh === 1) {
        const v = Math.round(c[0]) | Math.round(c[1]) << 8 | Math.round(c[2]) << 16 | 255 << 24;
        for (let py = 0; py < s; py++) {
          const o = (cy * s + py) * pw + cx * s;
          if (!q8) { D32.fill(v, o, o + s); continue; }
          const sy8 = ((py * 8 / s) | 0) * 8; let from = 0; for (let fx = 0; fx < 8; fx++) { const to = Math.ceil((fx + 1) * s / 8); D32.fill(q8[sy8 + fx], o + from, o + to); from = to; }
        }
        continue;
      }
      // light in three steps, dithered: the map stays a field of pixels at every zoom
      const up = sh > 1 ? 1.14 : 0.84, th = sh > 1 ? (sh - 1) * 2.2 : (1 - sh) * 2.2;
      for (let py = 0; py < s; py++) {
        const Y = cy * s + py, rowB = (Y & 3) * 4, sy4 = ((py * 4 / s) | 0) * 4, sy8 = ((py * 8 / s) | 0) * 8;
        let o = (Y * pw + cx * s) * 4;
        for (let px = 0; px < s; px++, o += 4) {
          let m = GBAYER[rowB + ((cx * s + px) & 3)] < th ? up : 1;
          let q = c;
          if (marks && close) { const k = sy8 + ((px * 8 / s) | 0); m *= m8[k]; q = nb[p8[k]]; }
          else if (marks) { const k = sy4 + ((px * 4 / s) | 0); m *= mm[k]; q = nb[pk[k]]; }
          D[o] = q[0] * m; D[o + 1] = q[1] * m; D[o + 2] = q[2] * m; D[o + 3] = 255;
        }
      }
    }
    if (s >= 24 && GL === "terrain") gnature(D, pw, s, fl, x0, y0, nx, ny);
    g.putImageData(img, 0, 0);
    // rivers and the coast, as lines
    if (s >= 2) {
      const coast = new Path2D(), riv = [null, new Path2D(), new Path2D(), new Path2D()], minRiver = s <= 2 ? 2 : 1, streams = gstreams();
      const edge = (cx, cy, d) => { const a = cx * s, b2 = cy * s; if (d === 0) { coast.moveTo(a, b2); coast.lineTo(a + s, b2); } else if (d === 1) { coast.moveTo(a + s, b2); coast.lineTo(a + s, b2 + s); } else if (d === 2) { coast.moveTo(a, b2 + s); coast.lineTo(a + s, b2 + s); } else { coast.moveTo(a, b2); coast.lineTo(a, b2 + s); } };
      for (let cy = 0; cy < ny; cy++) for (let cx = 0; cx < nx; cx++) {
        const i = (y0 + cy) * W + x0 + cx, land = GR.h8[i] > 0 && !GR.lake[i];
        if (land) for (let d = 0; d < 4; d++) { const j = gnb(i, d); if (!(GR.h8[j] > 0 && !GR.lake[j])) edge(cx, cy, d); }
      }
      // (one tile round the square is walked too, so a river that crosses from square to square has no gap at the join)
      if (GL !== "plates") for (let cy = -1; cy <= ny; cy++) for (let cx = -1; cx <= nx; cx++) {
        const wy = y0 + cy; if (wy < 0 || wy >= H) continue;
        const i = wy * W + (((x0 + cx) % W) + W) % W, rv = GR.riv[i] & 3; if (rv < minRiver || !streams[i] || !(GR.h8[i] > 0) || GR.lake[i]) continue;
        const dv = GR.riv[i] >> 2, dd = GDIRS[dv], j = gnb(i, dv), sea = !(GR.h8[j] > 0) || GR.lake[j], turned = wy + dd[1] < 0 || wy + dd[1] >= H ? -1 : 1;
        const bx = gbend(i, 33), by = gbend(i, 35), mx = (cx + 0.5 + bx) * s, my = (cy + 0.5 + by) * s;
        riv[rv].moveTo(mx, my);
        // (a mouth ends at the shore, where it ran on half a tile into the sea as a tick)
        if (sea) riv[rv].lineTo((cx + 0.5 + dd[0] * 0.55 + bx * (dd[0] ? 0.3 : 1)) * s, (cy + 0.5 + dd[1] * 0.55 + by * (dd[1] ? 0.3 : 1)) * s);
        else {
          const ex = (cx + 0.5 + dd[0] + turned * gbend(j, 33)) * s, ey = (cy + 0.5 + dd[1] + turned * gbend(j, 35)) * s, w = gbend(i, 37) * 0.5;
          if (s >= 6) riv[rv].quadraticCurveTo((mx + ex) / 2 - (ey - my) * w, (my + ey) / 2 + (ex - mx) * w, ex, ey); else riv[rv].lineTo(ex, ey);
        }
      }
      g.lineCap = "round"; g.strokeStyle = "rgb(" + GRIVER + ")";
      const rw = Math.max(1, s / 7);
      for (let k = 1; k <= 3; k++) { g.globalAlpha = k === 1 ? 0.7 : 1; g.lineWidth = [0, 0.8, 1.7, 2.6][k] * rw * (s <= 2 ? 0.8 : 1); g.stroke(riv[k]); }
      g.globalAlpha = 1;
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
  let gPending = 0, gLate = false, gPlate = false;
  const GB_STAT = { built: 0, buildMs: 0, worstBuild: 0, holes: 0, draws: 0, drawMs: 0, worstDraw: 0 };
  // ?bench: where the view stands and what the ground has cost, for tools/page/perf.js
  if (BENCH) BENCH.view = () => ({ loops: LOOP, W, H, vx, vy, zoom, cw, ox, oy, chunks: GR ? GR.chunks.size : 0, ...GB_STAT });
  // what the ground's sheet is laid from, as one line (item 854). Each thing kept between drawings
  // is named by itself (`gsId`: a new one is another name), and what is redrawn in place by its own count.
  // (item 856) where each tile stands on the sphere. It hangs on the sheet's width and height
  // alone, never on the world, and was worked out twice for every world made (a third of a
  // second each: once for the start sheet's meridians, once for the sea's swell). Kept by size.
  const TSPH = { key: "", at: null, made: 0 };
  function tileSphere() {
    const key = W + "x" + H + "x" + PJ_HT; if (TSPH.key === key) return TSPH.at;
    const N = W * H, at = new Float64Array(3 * N);
    for (let i = 0; i < N; i++) { const sp = pjToSphere((i % W + 0.5) / W * 2, (((i / W) | 0) + 0.5) / H * PJ_HT); at[3 * i] = sp[0]; at[3 * i + 1] = sp[1]; at[3 * i + 2] = sp[2]; }
    TSPH.key = key; TSPH.at = at; TSPH.made++; return at;
  }
  if (BENCH) BENCH.tileSphere = () => TSPH.made;
  const GSAME = { key: null, lit: false, kept: 0, laid: 0, ids: new WeakMap(), n: 0, off: false };
  const gsId = o => { if (!o) return 0; let i = GSAME.ids.get(o); if (!i) GSAME.ids.set(o, i = ++GSAME.n); return i; };
  // (the weather's ground is drawn again at every week the engine sends, and at the top speed that is
  // every beat, though a drought stands a season: it is known by its picture, summed when it was redrawn)
  function wxSame() {
    if (GSAME.wxAt !== WX.built) { const d = WX.img.data; let h = 2166136261; for (let i = 0; i < d.length; i++) { h ^= d[i]; h = Math.imul(h, 16777619); } GSAME.wxAt = WX.built; GSAME.wxSum = h >>> 0; }
    return GSAME.wxSum;
  }
  function sheetKey(bw, bh, dpr) {
    if (GSAME.off) return null;
    const lit = GL === "terrain" && SL[0] && !!seaGL(), terr = GL === "terrain";
    // (each is asked as the drawing asks it, since asking is also what builds it)
    const tint0 = started ? gtint() : null, wx0 = started ? weatherLayer() : null, night0 = nightLayer();
    const tiles = SL[3] ? tint0 : null, wx = SL[0] ? wx0 : null, night = terr && SL[0] && !lit ? night0 : null;
    const living = terr && started && !chartOn() && cw >= FIELDS_NEAR && F && F.lv;
    return [gsId(GR), gsId(GR.chunks), shc.width, shc.height, bw, bh, dpr, ox, oy, cw, chh, GL, started, SL.join(""), lit, theme, FLIP, copies(bw, bh).join(";"),
      tiles ? gsId(tiles) + ":" + GR.tintKey : "", wx ? gsId(wx) + ":" + wxSame() : "", night ? gsId(night) + ":" + NIGHT.built + ":" + VIEW.soft : "",
      terr && SL[0] && !lit ? "w" + WAVE.step : "", SL[0] ? "" : C("deep"),
      living ? "f" + (SL[1] ? gsId(fieldPaths()) : "") + ":" + (cw >= ROADS_NEAR && SL[2] ? gsId(wayPaths()) : "") : ""].join("|");
  }
  if (BENCH) { BENCH.groundSame = () => ({ kept: GSAME.kept, laid: GSAME.laid, off: GSAME.off }); BENCH.groundSameOff = v => { GSAME.off = !!v; GSAME.key = null; }; BENCH.redraw = () => drawMap(); BENCH.groundKey = () => sheetKey(mapBW, mapBH, window.devicePixelRatio || 1); }
  function groundDraw() {
    if (!LOOP || !GR) return;
    const bw = mapBW, bh = mapBH, dpr = window.devicePixelRatio || 1;
    if (bw < 8) return;
    if (shc.width !== Math.round(bw * dpr) || shc.height !== Math.round(bh * dpr)) { shc.width = Math.round(bw * dpr); shc.height = Math.round(bh * dpr); GSAME.key = null; }
    GL = groundMode() ? overlay : "terrain"; glayers(GMODES[GL].need);
    const g = shx;
    const plate = GL === "terrain" && plateOn(); document.body.classList.toggle("plate", plate);
    // (item 846: the sheet is painted a frame later, so until it is a projected map's new box is not whole)
    gPlate = plate;
    // (item 854) Thesis: the ground is laid again at every drawing of the map, so it is never stale.
    // Counter (Ghosthermes's frame meter, 23 Dec, an RTX 4060, the globe at speed 5): the map under a
    // globe was 2,862 by 3,180 pixels, and at every beat the ground was laid over all of it again and
    // sent to the card whole with its smaller copies, though between two beats the ground itself
    // had seldom changed: the land does not move, and the sun, the seasons and the weather's sky
    // are laid by the light pass. One frame in twenty took over 216 ms. Synthesis: the ground is
    // known by what it is laid from (the view, the squares, the tint, the fields and roads, the
    // weather's ground, the waves and the night where the light pass does not lay them); while
    // all of that stands, the sheet is left as it is, nothing is laid and nothing sent. The light
    // pass still paints, since the sun has moved.
    // (item 893: on a projected map the card lays the ground from the squares it keeps, 37-squares.js)
    const card = !plate && squaresOn(), sameKey = plate ? null : sheetKey(bw, bh, dpr) + (card ? "|card" : ""); if (!card) SQ.plan = null;
    if (sameKey && !GSAME.off && sameKey === GSAME.key && !gLate) {
      GSAME.kept++;
      if (GSAME.lit) seaPaint(); if (SEA_GL.cv) SEA_GL.cv.style.display = GSAME.lit ? "" : "none";
      return;
    }
    GSAME.key = sameKey; GSAME.laid++;
    if (pjOn()) { PJ.dirty |= 1; pjStamp(0); }
    g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = false;
    if (!card) { g.fillStyle = "#1d2021"; g.fillRect(0, 0, shc.width, shc.height); }
    if (plate) { plateSoon(); SEA_GL.cv.style.display = ""; return; }
    const want = cw * dpr, s = LADDER.reduce((a, b) => Math.abs(b - want) < Math.abs(a - want) ? b : a, 1), n = Math.ceil(CH / s), k = want / s;
    const ncx = Math.ceil(W / n), ncy = Math.ceil(H / n), t0 = performance.now();
    let late = false, need = 0, spent = 0;
    // (a globe's new box is not shown until its ground is whole, so its squares are built faster: item 844)
    const budget = pjOn() && PJ.pend ? 14 : 6;
    const tiles = started ? gtint() : null, base = gbase(), night = nightLayer(), wx = started ? weatherLayer() : null, cps = copies(bw, bh);
    const lit = GL === "terrain" && SL[0] && seaGL(); GSAME.lit = !!lit;
    if (card) late = squaresPlan(shc.width, shc.height, want, s, n, k, cps, dpr, budget);
    else for (const [tx, ty, fl] of cps) {
      const X = tx * dpr, Y = ty * dpr, ww = W * cw * dpr, hh = H * chh * dpr;
      if (fl) g.setTransform(-k, 0, 0, -k, X + ww, Y + hh); else g.setTransform(k, 0, 0, k, X, Y);
      for (let cj = 0; cj < ncy; cj++) for (let ci = 0; ci < ncx; ci++) {
        // where the square lands in device pixels, to leave out the ones off the box
        const ax = ci * n * want, ay = cj * n * want, sx0 = fl ? X + ww - ax - n * want : X + ax, sy0 = fl ? Y + hh - ay - n * want : Y + ay;
        if (sx0 > shc.width || sy0 > shc.height || sx0 + n * want < 0 || sy0 + n * want < 0) continue;
        const key = GL + "|" + s + "|" + fl + "|" + ci + "|" + cj;
        // (item 844: a globe's box on a large window needs more squares than were kept, so the ground
        // never came whole: it built some, dropped others it needed and showed those coarse, each frame
        // in turn. As many are kept as one drawing needs, and a quarter more.)
        if (++need * 1.25 > CHUNKS_MAX) CHUNKS_MAX = Math.min(480, Math.ceil(need * 1.25));
        if (!GR.chunks.has(key) && spent > budget) {
          late = true; if (BENCH) GB_STAT.holes++;
          const x0 = ci * n, y0 = cj * n, nx = Math.min(n, W - x0), ny = Math.min(n, H - y0);
          g.drawImage(base, x0, y0, nx, ny, x0 * s, y0 * s, nx * s, ny * s);
          continue;
        }
        // (the time is counted over the building alone: counted from the drawing's start, a large
        // sheet used it all up laying the squares it had, and never built the ones it lacked)
        if (!GR.chunks.has(key)) { const tb = performance.now(); gchunk(s, fl, ci, cj); spent += performance.now() - tb; }
        g.drawImage(gchunk(s, fl, ci, cj), ci * n * s, cj * n * s);
      }
      // (the ground peeled away, item 364: the dark of a borehole wall where the land was)
      if (!SL[0]) { g.fillStyle = C("deep"); g.fillRect(0, 0, W * s, H * s); }
      if (tiles && SL[3]) { g.globalAlpha = 0.85; g.drawImage(tiles, 0, 0, W, H, 0, 0, W * s, H * s); g.globalAlpha = 1; }
      // the fields and roads, in the ground and under the night (the living map, 0.102.0)
      if (GL === "terrain") { if (SL[0] && !lit) seaWaves(g, s, k, X, Y, ww, hh, fl); livingGround(g, s, k); }
      // the weather, under the night (0.103.0)
      if (wx && SL[0]) g.drawImage(wx, 0, 0, W, H, 0, 0, W * s, H * s);
      // (a softer night, item 428: the dark at half strength, the lights as they are)
      // (where the ground is lit on the graphics card the dark is laid there, so a lamp can push it back: item 681)
      // (item 978: nor over a view of the ground's own figures, whose colours must be the key's)
      if (night && SL[0] && !lit && GL === "terrain") { g.globalAlpha = VIEW.soft ? 0.5 : 1; g.drawImage(night, 0, 0, W, H, 0, 0, W * s, H * s); g.globalAlpha = 1; }
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    // the lit ground over the drawn one (item 455), or the drawn one alone
    if (lit) seaPaint(); if (SEA_GL.cv) SEA_GL.cv.style.display = lit ? "" : "none";
    gLate = late; if (!card) CHUNKS_MAX = Math.max(CHUNKS_MIN, Math.min(480, Math.ceil(need * 1.25)));
    if (late && !gPending) gPending = requestAnimationFrame(() => { gPending = 0; groundDraw(); if (PJ && !gLate && !viewDue) pjReady(); });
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
    const E = gedges(), pe = [], re = [];
    // (the coast is drawn with the ground, so only borders between regions are kept here)
    for (let k = 0; k < E.length; k += 6) (F.r[E[k]][1] !== F.r[E[k + 1]][1] ? pe : re).push(E[k + 2], E[k + 3], E[k + 4], E[k + 5]);
    GR.paths = { pe: gline(pe), re: gline(re, true) }; GR.pathKey = key;
    return GR.paths;
  }
  // (item 977) Thesis: a border is drawn where it runs, along the sides of the tiles. Counter: a
  // border that runs aslant came out as a flight of stairs, the loudest line on the map and one no
  // atlas draws. Synthesis: where a line turns a lone corner on dry land it is cut across from the
  // middle of one side to the middle of the next, so a slant reads as a slant. Where three lands
  // meet, and along the water, whose edge is the tiles' own, it keeps the corner. E: sides of
  // tiles, four numbers each; dashes: only the middle half of every piece, for a province line.
  function gline(E, dashes, joined) {
    const VW = W + 1, at = new Uint8Array(VW * (H + 1)), p = new Path2D(), dirOf = (x1, y1, x2, y2) => x2 > x1 ? 1 : x2 < x1 ? 4 : y2 > y1 ? 2 : 8;
    for (let k = 0; k < E.length; k += 4) { const d = dirOf(E[k], E[k + 1], E[k + 2], E[k + 3]); at[E[k + 1] * VW + E[k]] |= d; at[E[k + 3] * VW + E[k + 2]] |= d === 1 ? 4 : d === 2 ? 8 : d === 4 ? 1 : 2; }
    const dry = (x, y) => { for (let q = 0; q < 4; q++) { const yy = y - (q >> 1); if (yy < 0 || yy >= H) return false; const i = yy * W + (((x - (q & 1)) % W) + W) % W; if (GR.h8[i] <= 0 || GR.lake[i]) return false; } return true; };
    // a lone corner: two ways out, at right angles
    const turn = (x, y) => { const m = at[y * VW + x]; return (m === 3 || m === 6 || m === 12 || m === 9) && (joined || dry(x, y)); };
    const seg = (x1, y1, x2, y2) => { if (dashes) { const qx = (x2 - x1) / 4, qy = (y2 - y1) / 4; x1 += qx; y1 += qy; x2 -= qx; y2 -= qy; } if (joined) { S.push([x1, y1, x2, y2]); return; } p.moveTo(x1, y1); p.lineTo(x2, y2); }, S = [];
    for (let k = 0; k < E.length; k += 4) {
      let [x1, y1, x2, y2] = [E[k], E[k + 1], E[k + 2], E[k + 3]]; const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, a = turn(x1, y1), b = turn(x2, y2);
      if (a && b) continue; if (a) { x1 = mx; y1 = my; } if (b) { x2 = mx; y2 = my; } seg(x1, y1, x2, y2);
    }
    for (let y = 0, o = 0; y <= H; y++) for (let x = 0; x < VW; x++, o++) if (at[o] && turn(x, y)) { const m = at[o]; seg(x + (m & 1 ? 0.5 : -0.5), y, x, y + (m & 2 ? 0.5 : -0.5)); }
    if (!joined) return p;
    // (an outline is laid end to end, so a dash runs on from piece to piece)
    const ends = new Map(), key = (x, y) => 2 * y * (4 * W) + 2 * x, put = (k, n) => { const l = ends.get(k); if (l) l.push(n); else ends.set(k, [n]); }, used = new Uint8Array(S.length);
    S.forEach((q, n) => { put(key(q[0], q[1]), n); put(key(q[2], q[3]), n); });
    for (let n = 0; n < S.length; n++) {
      if (used[n]) continue; used[n] = 1; const [ax, ay] = S[n]; let [, , x, y] = S[n]; p.moveTo(ax, ay); p.lineTo(x, y);
      for (;;) { const m = (ends.get(key(x, y)) || []).find(k => !used[k]); if (m === undefined) break; used[m] = 1; const q = S[m]; if (q[0] === x && q[1] === y) { x = q[2]; y = q[3]; } else { x = q[0]; y = q[1]; } if (x === ax && y === ay) { p.closePath(); break; } p.lineTo(x, y); }
    }
    return p;
  }
  // the outline of the lands `inside` picks, along the water too (there its corners are cut as well:
  // on the globe, where the tiles lie aslant, a stair of a line round your land read as a saw's edge)
  function goutline(inside) {
    const E = [];
    for (let i = 0; i < W * H; i++) {
      if (!inside(world.region[i])) continue;
      const x = i % W, y = (i / W) | 0;
      if (!inside(world.region[gnb(i, 1)])) E.push(x + 1, y, x + 1, y + 1);
      if (!inside(world.region[gnb(i, 3)])) E.push(x, y, x, y + 1);
      if (!inside(world.region[gnb(i, 2)])) E.push(x, y + 1, x + 1, y + 1);
      if (!inside(world.region[gnb(i, 0)])) E.push(x, y, x + 1, y);
    }
    return gline(E, false, true);
  }
  function gselPath() {
    if (GR.selPath && GR.selKey === sel) return GR.selPath;
    GR.selPath = goutline(r => r === sel); GR.selKey = sel;
    return GR.selPath;
  }
  // your own realm's outline, kept until its lands change (null when every land is another's)
  function gownPath() {
    const key = F.r.map((s, r) => s[14] ? r : "").join(",");
    if (GR.ownKey !== key) { GR.ownKey = key; GR.ownN = F.r.filter(s => s[14]).length; GR.ownPath = GR.ownN ? goutline(r => r >= 0 && !!F.r[r][14]) : null; }
    return GR.ownPath;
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
  // ---------- the sea and the land, lit (item 455) ----------
  // Raven's QA note (6 Dec 10:56 AM PT): "I don't want little wave squiggles, I want a beautiful
  // retro pixel art shader thing to make the ocean and land gorgeous with dynamic lighting
  // variance." Thesis: light the ground on the graphics card, as a game's water shader does.
  // Counter: a smooth shader reads as a modern render, not pixel art, and a sea that never stops
  // moving draws the eye when nothing is happening (rule 388; "motion follows change"). Synthesis:
  // the light is reckoned in blocks of screen pixels and stepped through a few levels with an
  // ordered dither, as a sixteen-bit sea was, over the ground already drawn: swells that run
  // with the wind, sun glints on their faces, the darker blue of deep water, foam that breaks on
  // the shallows, and on land the sun coming and going under drifting cloud. It moves only while
  // the clock runs; paused, it holds. Without WebGL the ground is drawn as before.
  const SEA_GL = { gl: null, cv: null, mat: null, matKey: null, sentMat: null, sentLamp: null, sentLampOf: null, prog: null, tx: [], t: 0, last: 0, raf: 0, ok: null };
  const SEA_VS = "attribute vec2 p; varying vec2 v; void main(){ v = vec2(p.x * 0.5 + 0.5, 0.5 - p.y * 0.5); gl_Position = vec4(p, 0.0, 1.0); }";
  // Light (items 680 to 682; Raven, 22 Dec: "the mouse pointer cause a dynamic light", "the
  // day/night cycle causing very visually interesting cheap shader lighting"). Thesis: lay the
  // night, the lamps and a lantern under the pointer in the same pass as the sea. Counter: a
  // smooth glow is a modern render, and a light that wanders on its own draws the eye to nothing
  // (rule 388). Synthesis: the pass reads a second texture a tile a pixel (lamps in red, the dark
  // in green, dusk in blue: 19-living.js lampBuild), lights the land's slopes from the sun as it
  // crosses, and steps every light through a few levels; the lantern moves only when the pointer
  // does, the sun only while the clock runs.
  const SEA_FS = `precision mediump float;
uniform sampler2D uM, uN, uS, uY, uW, uG; uniform vec2 uRes, uOff, uP, uWH; uniform vec3 uPs; uniform float uT, uCell, uDay, uSoft, uPR, uHa, uHd, uSph; uniform vec3 uSwell, uGlint, uShade, uL, uLamp, uDusk, uK;
varying vec2 v;
float b2(vec2 a){ return fract(a.x * 0.5 + a.y * a.y * 0.75); }
float bay(vec2 q){ q = mod(floor(q), 4.0); return b2(mod(q, 2.0)) + b2(floor(q / 2.0)) * 0.25 + 0.03; }
float hsh(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
float vno(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(hsh(i), hsh(i + vec2(1.0, 0.0)), f.x), mix(hsh(i + vec2(0.0, 1.0)), hsh(i + vec2(1.0, 1.0)), f.x), f.y); }
// where a plane point (in tiles) lies in the world's one texture: the plane is tiled with copies,
// every second row turned half round and moved half a world along (18-ground.js copies)
float odd = 0.0;
vec2 tl(vec2 q){ float j = floor(q.y / uWH.y); odd = mod(j, 2.0); float k = (j + odd) * 0.5, lx = mod(q.x + k * uWH.x * 0.5, uWH.x), ly = q.y - j * uWH.y; return (odd > 0.5 ? uWH - vec2(lx, ly) : vec2(lx, ly)) / uWH; }
vec4 over(vec4 t, vec4 u){ float a = t.a + u.a * (1.0 - t.a); return a > 0.001 ? vec4((t.rgb * t.a + u.rgb * u.a * (1.0 - t.a)) / a, a) : vec4(0.0); }
// (item 747) tone by layered hatching, as an engraver lays it: a first set of lines, a second
// across it, a third level, each fading in through the dither as the tone t deepens
float lay(vec2 b, float t, float d){
  float k = 0.0;
  if (uHd > 0.5) { t -= 0.1; if (mod(b.x - 2.0 * b.y, 7.0) < 3.0) return 0.0; }
  if (mod(b.x + b.y, 5.0) < 1.0 && (t - 0.12) * 4.0 > d) k = 1.0;
  if (mod(b.x - b.y, 5.0) < 1.0 && (t - 0.42) * 4.0 > d) k = 1.0;
  if (mod(b.y, 4.0) < 1.0 && (t - 0.72) * 4.0 > d) k = 1.0;
  return k;
}
float ie0(vec2 w){ return vno(w * 0.22 + 7.0) * 0.7 + vno(w * 0.6) * 0.3; }
void main(){
  vec2 bp = floor(v * uRes), c = bp + 0.5, w = (c - uOff) / uCell, uv = tl(w); vec4 m = texture2D(uM, uv), nt = texture2D(uN, uv);
  // (the dither and the hatching are counted from the land, not the screen, so they ride with the map when the view moves and do not crawl over it)
  vec2 ba = bp - floor(uOff); float d = bay(ba), dark = nt.g, day = uDay * (1.0 - dark); vec4 o = vec4(0.0);
  // the lantern under the pointer: how near, in four steps, and the way to it
  vec2 pv = uP - c;
#ifdef SPH
  // (on a projected map the way to the lantern is measured over the sphere, so its pool stays round where the unfolding bends: item 880)
  if (uSph > 0.0 && dot(pv, pv) < 16.0 * uPR * uPR) pv *= length(uPs - texture2D(uG, (uv * uWH + 1.0) / (uWH + 2.0)).xyz) * uCell / (length(pv) + 0.001);
#endif
  float pn = clamp(1.0 - length(pv) / uPR, 0.0, 1.0), pl = floor(pn * pn * (3.0 - 2.0 * pn) * 4.0 + d * 0.8) / 4.0;
  float glow = floor(clamp(nt.r * 1.25, 0.0, 1.0) * 5.0 + d * 0.7) / 5.0, lift = 0.0, warm = 0.0;
  // (item 976: the sheet is read smoothly, so near deep water the reading ran up to half a tile inland
  // and the surf broke on the woods; whether a spot is water is asked of its own tile)
  // (the coast's distance is read once here for all three kinds of ground, and only a spot by the shore asks twice)
  vec4 sl = texture2D(uS, (uv * uWH + 1.0) / (uWH + 2.0));
  bool water = m.r > 0.03;
  if (water && sl.b < 0.055) water = texture2D(uM, (floor(uv * uWH) + 0.5) / uWH).r > 0.03;
  // the season (seasonBuild): snow and sea ice in red, how far the leaves have turned or the grass dried in green, which of the two in blue, spring's green in alpha
  vec4 se = texture2D(uY, uv); float snow = se.r > 0.04 && se.r < 0.97 ? se.r + (vno(w * 2.3) - 0.5) * 0.4 + (vno(w * 0.6 + 3.7) - 0.5) * 0.5 + (d - 0.5) * 0.22 : se.r, foam = 0.0;
  // The weather (item 685): the engine's systems, their thickness a tile from wxBuild, drawn as
  // cloud in three steps (a shaded skirt, a body, a lit top) with a grain that drifts, rain
  // slanting under the thick of it, dust blown in streaks and a blizzard's driven snow. All of it
  // moves on the pass's clock, so it holds when the game is paused.
  vec4 sk = texture2D(uW, uv), wl = vec4(0.0);
  if (sk.r + sk.g + sk.b > 0.02) {
    float gn = vno(w * 0.9 + vec2(uT * 0.11, uT * 0.04)) * 0.6 + vno(w * 2.6 - vec2(uT * 0.07, uT * 0.13)) * 0.4;
    float c = sk.r * (0.55 + 0.9 * gn) + (d - 0.5) * 0.06;
    if (c > 0.14) wl = c > 0.5 ? vec4(0.92, 0.86, 0.7, 0.9) : c > 0.28 ? vec4(0.74, 0.68, 0.58, 0.82) : vec4(uShade, 0.42);
    if (sk.r > 0.3) { vec2 rq = vec2(w.x * 5.0 + w.y * 2.2, w.y * 1.6 - uT * 5.0); if (fract(rq.x) < 0.16 && hsh(floor(rq)) > 0.72) wl = over(vec4(0.55, 0.7, 0.78, 0.5), wl); }
    float du = sk.g * (0.3 + 1.2 * vno(vec2(w.x * 0.35 - uT * 0.5, w.y * 1.9))) + (d - 0.5) * 0.08;
    if (du > 0.22) wl = over(vec4(0.89, 0.67, 0.38, du > 0.48 ? 0.7 : 0.4), wl);
    float bz = sk.b * (0.5 + 0.9 * gn) + (d - 0.5) * 0.08;
    if (bz > 0.2) wl = over(vec4(0.95, 0.96, 0.96, bz > 0.45 ? 0.78 : 0.45), wl);
    if (sk.b > 0.12 && hsh(floor(w * 5.0 + vec2(uT * 4.0, -uT * 2.5))) > 0.93) wl = over(vec4(1.0, 1.0, 1.0, 0.85), wl);
  }
  if (water && m.b < 0.9) {
    float dep = clamp((m.r - 0.03) * 1.6, 0.0, 1.0);
    vec2 d1 = vec2(0.94, 0.34), d2 = vec2(-0.37, 0.93), d3 = vec2(0.71, -0.71), gr, ws = w;
    float a1, a2, a3, near = smoothstep(6.0, 14.0, uCell);
    // (item 975: far out a wave is narrower than two blocks and beat against the dither in rows; each train fades as it nears that)
    float k1 = uK.x, k2 = uK.y, k3 = uK.z;
#ifdef SPH
    // Item 860 (Raven, 23 Dec, of the globe: "the ocean wave texture seems to tile with the authagraph instead of the
    // globe meridians"). The swell was counted across the flat map, which lies on the sphere in folded faces, so on a
    // projected map the wave lines turned a corner at every fold. There each train is now counted across the sphere
    // itself (uG: every tile's place on it, in tiles), three sets of rings about three axes, and runs over the folds
    // unbroken. Which way a wave faces the light is reckoned by the sphere's own east and north, which no fold turns.
    if (uSph > 0.0) {
      vec3 P = texture2D(uG, (uv * uWH + 1.0) / (uWH + 2.0)).xyz, ea = vec3(0.0, -P.z, P.y) * inversesqrt(P.y * P.y + P.z * P.z + 1e-4), no = cross(P * uSph, ea);
      vec3 D1 = vec3(0.80, 0.29, 0.52), D2 = vec3(-0.31, 0.78, -0.54), D3 = vec3(0.42, -0.56, -0.71);
      a1 = dot(P, D1) * 1.9 - uT * 0.9; a2 = dot(P, D2) * 3.1 - uT * 1.3 + 1.7; a3 = dot(P, D3) * 5.3 - uT * 2.1 + 4.1;
      vec3 G = D1 * cos(a1) * 0.9 * k1 + D2 * cos(a2) * 0.55 * k2 + D3 * cos(a3) * 0.3 * k3;
      if (near > 0.0) { vec3 D4 = vec3(0.27, 0.53, -0.80), D5 = vec3(-0.80, 0.27, 0.53); G += (D4 * cos(dot(P, D4) * 13.0 - uT * 2.7 + 2.0) * 0.5 + D5 * cos(dot(P, D5) * 21.0 - uT * 3.3) * 0.35) * near; }
      gr = vec2(dot(G, ea), -dot(G, no));
      ws = vec2(dot(P, vec3(0.58, 0.58, 0.58)), dot(P, vec3(-0.71, 0.71, 0.0)));
    } else
#endif
    {
      a1 = dot(w, d1) * 1.9 - uT * 0.9; a2 = dot(w, d2) * 3.1 - uT * 1.3 + 1.7; a3 = dot(w, d3) * 5.3 - uT * 2.1 + 4.1;
      gr = d1 * cos(a1) * 0.9 * k1 + d2 * cos(a2) * 0.55 * k2 + d3 * cos(a3) * 0.3 * k3;
      // (item 689: close in, the swell alone left the water in large soft shapes; a finer chop rides on it there)
      if (near > 0.0) { vec2 d4 = vec2(0.5, 0.87), d5 = vec2(-0.87, 0.5); gr += (d4 * cos(dot(w, d4) * 13.0 - uT * 2.7 + 2.0) * 0.5 + d5 * cos(dot(w, d5) * 21.0 - uT * 3.3) * 0.35) * near; }
    }
    gr += (vec2(vno(ws * 0.8 + uT * 0.07), vno(ws * 0.8 - uT * 0.05 + 9.0)) - 0.5) * 1.2;
    vec3 n = normalize(vec3(-gr * (0.18 + 0.22 * dep), 1.0)), L = uL;
    float band = floor(dep * 3.0 + d * 0.9) / 3.0;   // deep water in three stepped bands, dithered at their edges
    float lit = (dot(n, L) - 0.7) * 6.0, sp2 = pow(max(0.0, dot(reflect(-L, n), vec3(0.0, 0.0, 1.0))), 40.0);
    float lv = floor(clamp(lit * 0.5 + 0.5, 0.0, 1.0) * 3.0 + d) / 3.0;
    // (item 975: over deep water the lit faces were a pale wash and the rest near black, with nothing
    // between, so by day the open sea was a camouflage of blots. The deep now holds one tone with the
    // swell a shade either side of it, and only the crests in full light are paler.)
    float lq = mix(lv, 0.5, 0.3 * band), f = (0.8 + 0.42 * lq) * (1.0 - 0.18 * dep), sa = 1.0 - f + 0.2 * band;
    o = sa > 0.0 ? vec4(uShade, min(0.9, sa)) : vec4(uSwell, -sa * 0.9 * (0.5 + 0.5 * day));
    if (band > 0.5 && lit * 0.5 + d * 0.4 > 1.05) o = vec4(mix(uSwell, uShade, 0.5), 0.2);
    if (sp2 * day + d * 0.25 > 0.62) o = vec4(uGlint, 0.6 * day);
    float sh = 1.0 - smoothstep(0.02, 0.07, dep);
    if (sh > 0.05 && sin(dep * 40.0 - uT * 1.6 + vno(w * 2.0) * 3.0) + d * 0.6 > 1.15 - sh * 0.5) { foam = 0.35 + 0.35 * sh; o = vec4(uGlint, foam * (0.4 + 0.6 * day)); }
    // (item 687, from the plate before a game: lines standing off the coast at widening gaps, each
    // fainter, broken by the dither; they are the map's, so they hold still while the swell moves)
    float cd = sl.b * 255.0 / 24.0, cl = min(min(abs(cd - 1.1), abs(cd - 2.1) * 1.3), abs(cd - 3.5) * 1.8);
    if (cd > 0.3 && cl < 0.55 / uCell + 0.05 && d > 0.15 && foam == 0.0) o = over(vec4(uGlint, (0.44 - 0.09 * cd) * (0.35 + 0.65 * day)), o);
    // (item 747: the deep is hatched darker, layer on layer, the lines the map's own so they hold still)
    float zf = smoothstep(2.0, 4.0, uCell);
    if (foam == 0.0 && zf > 0.0 && lay(ba, dep * 1.15 - 0.2, d) > 0.5) o = over(vec4(uShade, 0.3 * uHa * zf), o);
    // (item 749) floes drifted off the edge of the pack, thinning to open water within two tiles
    float ie = (sl.a * 255.0 - 128.0) / 24.0; ie += ie > -5.0 ? (vno(w * 0.3 + 7.0) - 0.6) * 3.0 : 0.0;
    if (ie > -2.6 && vno(w * 1.3) * 0.55 + vno(w * 3.7 + 5.0) * 0.45 + d * 0.1 < 0.5 + 0.17 * ie) { o = vec4(mix(vec3(0.74, 0.8, 0.85), vec3(0.88, 0.91, 0.93), step(0.5, vno(w * 5.0) + d * 0.3)), 0.88); foam = 0.0; }
    // winter's ice on the water, ragged at its edge
    if (snow > 0.5) { o = vec4(0.86, 0.9, 0.92, 0.78); foam = 0.0; }
    // dusk lies warm on the swells that face it; the dark comes over all of it
    // (item 749: far out, where a tile is a pixel or two, the warm band read as a brown stain across the sea; it fades there)
    if (nt.b > 0.02 && lv > 0.5) o = over(vec4(uDusk, 0.17 * nt.b * (0.2 + 0.8 * smoothstep(2.5, 7.0, uCell))), o);
    o = over(wl, o);
    o = over(vec4(0.024, 0.039, 0.102, dark * 0.62 * uSoft * (1.0 - 0.45 * pl)), o);
    if (dark > 0.05 && zf > 0.0 && lay(ba + 2.0, dark * (1.0 - 0.6 * pl), d) > 0.5) o = over(vec4(0.012, 0.02, 0.06, 0.34 * uHa * zf * uSoft), o);
    // (the surf still shows white in the dark, dimmer: the night is laid over it and it is drawn again faint)
    if (foam > 0.0) o = over(vec4(uGlint, foam * 0.45 * dark), o);
    // on the dark water, the lamps of the shore and the lantern, caught on the wave faces
    float face = sp2 + 0.45 * lv + d * 0.3;
    if (dark > 0.3 && nt.r * 1.6 + face * 0.5 > 1.0 + 0.5 * (1.0 - nt.r)) o = vec4(uLamp, 0.7 * dark);
    if (pl > 0.0 && face * (0.4 + pl) > 0.9) o = over(vec4(mix(uGlint, uLamp, dark), 0.5 * pl), o);
  } else if (!water) {
    float cl = vno(w * 0.22 + vec2(uT * 0.045, uT * 0.018)) * 0.65 + vno(w * 0.6 + vec2(uT * 0.09, -uT * 0.03)) * 0.35;
    float s = smoothstep(0.5, 0.75, cl), b = smoothstep(0.32, 0.18, cl);
    // (no dither on land: a lone dot a few blocks apart reads as a grid)
    float amt = ((s > 0.5 ? -0.16 : 0.0) + (b > 0.5 ? 0.07 : 0.0)) * day;
    // the slope of the land (seaSlope, smoothed over its neighbours) and how it faces the sun
    vec2 gd = (sl.rg - 0.5) * (odd > 0.5 ? -0.5 : 0.5);
    vec3 n = normalize(vec3(-gd * 30.0, 1.0));
    float hs = (dot(n, uL) - uL.z) * (1.0 + 1.5 * nt.b);
    amt += floor(clamp(hs * 0.7, -0.3, 0.2) * 12.0 + d) / 12.0 * (0.3 + 0.7 * (1.0 - dark));   // (in fine dithered steps: two hard steps drew ovals on gentle ground up close)
    // (item 687: the faces turned from the sun hatched, as on the plate)
    float hat = hs < -0.22 && mod(ba.x + ba.y, 3.0) < 1.0 ? min(0.3, (-hs - 0.16) * 1.8) * (1.0 - dark) * smoothstep(2.0, 4.0, uCell) : 0.0;
    // the lantern lights the slopes that face the pointer
    // (by its share of the slope alone, so flat ground takes the lantern evenly, and smoothly: a
    // stepped edge here drew ovals round the pointer on gentle ground)
    float ph = dot(n.xy, pv / (length(pv) + 0.15 * uPR));
    amt += pl * (0.04 + 0.07 * (1.0 - dark) + clamp(ph * 0.5, -0.14, 0.16));
    // the season under the light: spring's green, straw or turned leaves, then the snow (a dusting, then cover)
    o = vec4(0.42, 0.62, 0.3, 0.3 * se.a);
    o = over(vec4(mix(vec3(0.77, 0.66, 0.36), vec3(0.74, 0.4, 0.17), se.b), 0.5 * se.g), o);
    // (item 749: the snow lay by a hard line of height and showed as white strips. It now lies
    // deeper on the faces turned from the sun and thinner on those toward it, and gives out in
    // three ragged steps: cover, patches, a dusting)
    float sn = snow > 0.0 ? snow - clamp(hs, -0.3, 0.3) * 0.7 : 0.0;
    if (sn > 0.56) o = vec4(0.91, 0.93, 0.93, 0.86); else if (sn > 0.4 && d > 0.3) o = over(vec4(0.91, 0.93, 0.93, 0.66), o); else if (sn > 0.24 && d > 0.62) o = over(vec4(0.91, 0.93, 0.93, 0.5), o);
    if (m.b > 0.5) {
      // (item 749) the ice sheet was one flat pale tone: now drifted in long bands, lighter on
      // their crests and blue in their hollows, with a few crevasses
      float bn = vno(w * vec2(0.22, 0.55) + 4.0) * 0.7 + vno(w * vec2(0.6, 1.4)) * 0.3;
      if (bn + d * 0.22 > 0.68) o = over(vec4(0.97, 0.98, 0.99, 0.5), o); else if (bn + d * 0.22 < 0.42) o = over(vec4(0.5, 0.63, 0.76, 0.26), o);
      if (uCell > 2.0 && d > 0.2 && abs(vno(w * 0.75 + 9.0) - 0.5) < 0.014) o = over(vec4(0.3, 0.45, 0.62, 0.5 * smoothstep(2.0, 4.0, uCell)), o);
    }
    o = over(amt > 0.0 ? vec4(uGlint, amt) : vec4(uShade, -amt), o);
    if (hat > 0.0) o = over(vec4(uShade, hat), o);
    o = over(vec4(uDusk, 0.2 * nt.b * (0.3 + 0.7 * smoothstep(2.5, 7.0, uCell))), o);
    // where a lamp or the lantern reaches, the dark gives way and the ground warms
    lift = clamp(glow + 0.7 * pl, 0.0, 1.0); warm = lift * dark;
    o = over(wl, o);
    o = over(vec4(0.024, 0.039, 0.102, dark * 0.62 * uSoft * (1.0 - 0.9 * lift)), o);
    // (item 747: the night is hatched over the land too, and thins to nothing where a lamp reaches)
    float zn = smoothstep(2.0, 4.0, uCell);
    if (dark > 0.05 && zn > 0.0 && lay(ba + 2.0, dark * (1.0 - lift), d) > 0.5) o = over(vec4(0.012, 0.02, 0.06, 0.34 * uHa * zn * uSoft), o);
    o = over(vec4(uLamp, 0.34 * warm), o);
  } else {
    // (item 749) the sea ice was one flat grey sheet with a hard rim, a lens on the far map.
    // Now its edge breaks into floes with dark leads of open water between, and the pack
    // behind it is drifted in bands, with pressure ridges and the odd lead far in.
    // (item 975: from far off it was still a grey lens, so its rim now goes in and out by several
    // tiles, and wide fields of old white ice and thin blue lie across it)
    float ie = (sl.a * 255.0 - 128.0) / 24.0 + (ie0(w) - 0.62) * 7.0, flo = vno(w * 1.3) * 0.55 + vno(w * 3.7 + 5.0) * 0.45;
    float bn = vno(w * vec2(0.3, 0.7) + 2.0) * 0.45 + flo * 0.2 + vno(w * vec2(0.07, 0.12) + 5.0) * 0.35;
    o = vec4(0.0);
    if (bn + d * 0.22 > 0.64) o = vec4(0.93, 0.95, 0.96, 0.5); else if (bn + d * 0.22 < 0.4) o = vec4(0.5, 0.6, 0.7, 0.3);
    if (uCell > 2.0 && d > 0.2 && abs(vno(w * 0.9 + 11.0) - 0.5) < 0.016) o = over(vec4(0.36, 0.46, 0.58, 0.55 * smoothstep(2.0, 4.0, uCell)), o);
    if (flo + d * 0.1 > 0.5 + 0.17 * ie || (flo > 0.74 && vno(w * 0.4 + 3.0) > 0.6)) o = vec4(mix(uShade, vec3(0.05, 0.15, 0.24), 0.6), 0.9);
    o = over(wl, o);
    o = over(vec4(0.024, 0.039, 0.102, dark * 0.62 * uSoft), o);
  }
  gl_FragColor = o;
}`;
  // (item 905) where a pass's settings live in its program is asked of the card once and kept:
  // the light pass asked for about 25 by name at every painting, the projection for about 30
  const ULOC = new WeakMap();
  function uniformsOf(gl, prog) {
    let m = ULOC.get(prog); if (!m) ULOC.set(prog, m = new Map());
    return n => { let l = m.get(n); if (l === undefined) m.set(n, l = gl.getUniformLocation(prog, n)); return l; };
  }
  // (item 891) What is handed to the card, in bytes: each picture or sheet laid into a texture is
  // counted as it is laid, whichever pass does it. `CARD_SENT.of` is the running sum, by which of the
  // two contexts took it (0 the flat map's light, 1 the projection's). An empty texture sends nothing.
  const CARD_SENT = { of: [0, 0], n: 0 };
  function cardCount(gl, i) {
    const add = v => { if (v) { CARD_SENT.of[i] += v; CARD_SENT.n++; } }, tex = gl.texImage2D, sub = gl.texSubImage2D, buf = gl.bufferData, bsub = gl.bufferSubData;
    const size = a => { const px = a[a.length - 1]; return (px.width || 0) * (px.height || 0) * 4; };
    gl.texImage2D = function () { const a = arguments; add(a.length > 6 ? (a[8] == null ? 0 : a[8].byteLength !== undefined ? a[8].byteLength : a[3] * a[4] * 4) : size(a)); return tex.apply(gl, a); };
    gl.texSubImage2D = function () { const a = arguments; add(a.length > 7 ? a[4] * a[5] * 4 : size(a)); return sub.apply(gl, a); };
    if (gl.texSubImage3D) { const s3 = gl.texSubImage3D; gl.texSubImage3D = function () { const a = arguments; add(a[5] * a[6] * a[7] * 4); return s3.apply(gl, a); }; }
    gl.bufferData = function (t, d) { add(d && d.byteLength || 0); return buf.apply(gl, arguments); };
    gl.bufferSubData = function (t, o, d, so, n) { add(n ? n * d.BYTES_PER_ELEMENT : d.byteLength); return bsub.apply(gl, arguments); };
    return gl;
  }
  if (BENCH) BENCH.cardBytes = () => CARD_SENT.of.slice();
  // The light's program and its six sheets, made in the context handed over. `at` is the first of
  // the texture units it takes, `down` lays the first row of the picture at the texture's start (as
  // a canvas copied into a texture lies), for a pass painted into a texture and not onto a canvas.
  function lightMake(gl, at, down) {
    const two = typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext;
    const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, down ? SEA_VS.replace("0.5 - p.y * 0.5", "0.5 + p.y * 0.5") : SEA_VS));
    // (item 860: the swell is counted across the sphere where the machine can hold every tile's place on it)
    const sph = !!((two || gl.getExtension("OES_texture_float")) && gl.getExtension("OES_texture_float_linear"));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, (sph ? "#define SPH 1\n" : "") + SEA_FS)); gl.bindAttribLocation(pr, 0, "p"); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr);
    const tx = [0, 1, 2, 3, 4, 5].map(u => { const t = gl.createTexture(), f = u ? gl.LINEAR : gl.NEAREST; gl.activeTexture(gl.TEXTURE0 + at + u); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; });
    ["uM", "uN", "uS", "uY", "uW", "uG"].forEach((n, k) => gl.uniform1i(gl.getUniformLocation(pr, n), at + k));
    return { gl, prog: pr, tx, sph, two, at };
  }
  function seaGL() {
    if (SEA_GL.ok === false) return null;
    if (SEA_GL.gl) return SEA_GL;
    try {
      const cv = document.createElement("canvas"); cv.id = "glground"; cv.setAttribute("aria-hidden", "true");
      const gl = cv.getContext("webgl", { premultipliedAlpha: false, alpha: true, antialias: false, preserveDrawingBuffer: true });
      if (!gl) { SEA_GL.ok = false; return null; }
      const L = lightMake(cardCount(gl, 0), 1, false), b = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      cv.addEventListener("webglcontextlost", cardLost);   // (item 994, 24-projection.js)
      shc.after(cv); Object.assign(SEA_GL, L, { cv, ok: true });
      return SEA_GL;
    } catch (e) { SEA_GL.ok = false; console.warn("sea shader off:", e.message); return null; }
  }
  // what the light needs of each tile: water's depth (red), the land's height (green), ice (blue)
  function seaMat() {
    if (SEA_GL.matKey === GR) return SEA_GL.mat;
    const c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d"), im = x.createImageData(W, H), D = im.data;
    for (let i = 0; i < W * H; i++) {
      const h = GR.h8[i] > 0 ? GR.h8[i] : gfloor()[i], lk = GR.lake[i] > 0, b = GR.g21[i], o = i * 4, water = h <= 0 || lk;
      D[o] = water ? (lk ? 20 : Math.min(255, 12 + Math.round(-h * 2.2))) : 0; D[o + 1] = water ? 0 : Math.min(255, 1 + h * 2);
      D[o + 2] = b === 2 || b === 5 ? 255 : 0; D[o + 3] = 255;
    }
    x.putImageData(im, 0, 0); SEA_GL.mat = c; SEA_GL.matKey = GR; return c;
  }
  // the land's slope, a pixel a tile: how the height changes east (red) and south (green) about
  // the middle grey, 4 steps a height unit, evened over the tile's neighbours so a range is
  // shaded as one body and not tile by tile; the sea counts as flat at 0
  function seaSlope() {
    const N = W * H, hAt = (x, y) => { if (y < 0) { y = -y - 1; x = W - 1 - x; } else if (y >= H) { y = 2 * H - 1 - y; x = W / 2 - 1 - x; } const i = y * W + ((x % W) + W) % W; return GR.lake[i] ? 0 : Math.max(0, GR.h8[i]); };
    const sx = new Float32Array(N), sy = new Float32Array(N), out = new Uint8Array(4 * N); let sea = coastDist()[0];
    // (item 975: the distances are counted in whole steps and diagonals, which left level shelves where a coast line ended in a pad; evened twice, the lines run on)
    for (let r = 0; r < 2; r++) { const t = Float32Array.from(sea); for (let i = W; i < N - W; i++) { const x = i % W; if (sea[i] > 0 && sea[i] < 90) t[i] = (4 * sea[i] + sea[i - W] + sea[i + W] + sea[x ? i - 1 : i + W - 1] + sea[x < W - 1 ? i + 1 : i - W + 1]) / 8; } sea = t; }
    // (item 749) how far each water tile stands inside the sea ice, or off its edge, for the floes at its rim
    const icy = i => GR.g21[i] === 2 && (GR.h8[i] <= 0 || GR.lake[i] > 0), iceIn = plateDist(i => !icy(i)), iceOut = plateDist(icy);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = y * W + x; sx[i] = (hAt(x + 1, y) - hAt(x - 1, y)) / 2; sy[i] = (hAt(x, y + 1) - hAt(x, y - 1)) / 2; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let ax = 0, ay = 0, n = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const yy = y + dy; if (yy < 0 || yy >= H) continue; const j = yy * W + (x + dx + W) % W, wgt = dx || dy ? 1 : 2; ax += sx[j] * wgt; ay += sy[j] * wgt; n += wgt; }
      const o = 4 * (y * W + x); out[o] = Math.max(1, Math.min(255, 128 + 4 * ax / n)); out[o + 1] = Math.max(1, Math.min(255, 128 + 4 * ay / n)); out[o + 2] = Math.min(255, Math.round(24 * sea[y * W + x])); { const i = y * W + x; out[o + 3] = Math.max(0, Math.min(255, Math.round(128 + 24 * (icy(i) ? iceIn[i] - 0.5 : 0.5 - iceOut[i])))); }
    }
    return out;
  }
  // (item 975) with a tile's margin all round, read from the copy beyond the edge: where two copies of
  // the world meet the smooth reading stopped at its last tile, and a coast line was cut there. The
  // copy over a pole stands turned round, so its slopes run the other way.
  function seaEdged(px) {
    const S = new Uint32Array(px.buffer), out = new Uint8Array(4 * (W + 2) * (H + 2)), O = new Uint32Array(out.buffer), w = W + 2;
    for (let y = 0; y < H; y++) { O.set(S.subarray(y * W, y * W + W), (y + 1) * w + 1); O[(y + 1) * w] = S[gnb(y * W, 3)]; O[(y + 1) * w + W + 1] = S[gnb(y * W + W - 1, 1)]; }
    for (let x = 0; x < w; x++) for (const [row, y, d] of [[0, 0, 0], [H + 1, H - 1, 2]]) {
      const o = 4 * (row * w + x); O[row * w + x] = S[gnb(y * W + (x - 1 + W) % W, d)]; out[o] = Math.min(255, 256 - out[o]); out[o + 1] = Math.min(255, 256 - out[o + 1]);
    }
    return out;
  }
  // (the light is reckoned once a block of P device pixels, so its canvas is P times smaller; the
  // pass finds each block's tile itself, so nothing is laid or sent again when the view moves)
  const seaP = () => Math.max(2, Math.round(2 * (window.devicePixelRatio || 1))) * sharpK();   // (item 896: twice as many at half sharpness)
  // draw the lit ground: the world's material is sent once a world, the lamps and the dark when
  // the night is built again
  // (item 857) Raven's second report: the light pass takes 6 ms, and now and then 60 to 175, on a
  // machine whose card should never notice it. None of that is script (9 ms at most where there
  // is no card at all), so it is a wait on the card inside one of the pass's own calls. With the
  // frame meter on, the pass is timed in its three parts: a new size for its canvas, the small
  // sheets sent up from memory, and the drawing itself.
  let seaTm = null;
  // (item 859) Raven's report with that timing, full screen on the globe: the wait is the canvas
  // being made again at a new size, up to 196 ms, 68 times over 30 ms in 92 new sizes; "it occurs
  // reasonably, like when zooming in on a new spot. or the same spot over and over". On a projected
  // map the plane's box changes size at every zoom and at each turn's start and end, and the light's
  // canvas was remade to fit it each time. Thesis: keep it at the size asked. Counter: the card
  // remakes its whole drawing surface, and the page waits while it does. Synthesis: on a projected
  // map, where the canvas is never shown itself, it only ever grows (in steps of SEA_ROOM), the pass
  // draws into the top left part of it that the box needs, and the projection takes that part
  // alone. The picture is the same pixel for pixel. On the flat map the canvas is the screen's
  // size, which a zoom does not change, and it is fitted exactly as before.
  const SEA_ROOM = 256;
  function lightSize(mw, mh, P) {
    const S = SEA_GL, cv = S.cv; let sized = false;
    if (pjOn() && !S.exact) { const w = Math.max(cv.width, Math.ceil(mw / SEA_ROOM) * SEA_ROOM), h = Math.max(cv.height, Math.ceil(mh / SEA_ROOM) * SEA_ROOM); if (cv.width !== w) { cv.width = w; sized = true; } if (cv.height !== h) { cv.height = h; sized = true; } }
    else { if (cv.width !== mw) { cv.width = mw; sized = true; } if (cv.height !== mh) { cv.height = mh; sized = true; } }
    if (sized) S.sized = (S.sized || 0) + 1;
    // (item 896: at half a dot is four pixels, so on the flat map the canvas is shown at its dots' own size and not stretched to the box's)
    const wide = !pjOn() && sharpK() > 1 ? [mw * P / (window.devicePixelRatio || 1) + "px", mh * P / (window.devicePixelRatio || 1) + "px"] : ["", ""];
    if (cv.style.width !== wide[0]) cv.style.width = wide[0]; if (cv.style.height !== wide[1]) cv.style.height = wide[1];
    S.uw = mw; S.uh = mh; S.gl.viewport(0, cv.height - mh, mw, mh);
    return sized;
  }
  if (BENCH) { BENCH.lightRoom = () => ({ canvas: [SEA_GL.cv ? SEA_GL.cv.width : 0, SEA_GL.cv ? SEA_GL.cv.height : 0], used: [SEA_GL.uw || 0, SEA_GL.uh || 0], sized: SEA_GL.sized || 0, exact: !!SEA_GL.exact }); BENCH.lightExact = v => { SEA_GL.exact = !!v; }; }
  // Item 890 (the speed design's second phase, first step). Thesis: the light has a canvas of its
  // own, and a projected map copies that canvas's picture at every painting, about thirty times a
  // second. Counter: the picture is the card's own work already; it is carried from one of the
  // card's drawings to another only because they live in two contexts, and the canvas must be
  // remade as boxes grow. Synthesis: on a projected map the same pass, at the same size, runs in
  // the projection's own context and paints straight into the texture the projection reads
  // (`lightHome`, pjPaint). It is asked for here and painted once with the frame, however many
  // times it was asked. The flat map keeps its canvas until step 896; `?oldmap` keeps the old way,
  // and a machine that cannot make the pass there falls back to it. The plate before a game is a
  // still, painted once, and stays on the canvas.
  // (the switch covers every layer moved by the second phase: tools/page/compare.js draws both ways)
  const OLDMAP = { all: /[?&]oldmap\b/.test(location.search) };
  // (the View card's row "Globe's drawing" turns it too, for a card the new drawing does not suit)
  const OLDMAP_ASKED = OLDMAP.all;
  function oldMapSet(v) { v = !!v; if (OLDMAP.all === v) return; OLDMAP.all = v; if (!started) return; sparkStill = ""; GSAME.key = null; if (pjOn()) { PJ.dirty |= 31; mapSoon(); } }
  if (BENCH) BENCH.oldMap = v => { oldMapSet(!v); oldMapSet(v); };
  function lightHome() {
    const G = PJ && PJ.on && PJ.gl; if (!G || OLDMAP.all || G.light === null) return null;
    if (!G.light) try { G.light = Object.assign(lightMake(G.gl, 11, true), { fb: G.gl.createFramebuffer(), tw: 0, th: 0 }); } catch (e) { G.light = null; console.warn("light on its own canvas:", e.message); }
    return started ? G.light : null;   // (made on the start screen, so a game does not open with the wait for it)
  }
  function seaPaint() {
    const S = SEA_GL; if (!S.ok || !S.gl || !GR) return;
    if (pjOn()) { PJ.dirty |= 2; pjStamp(1); }
    PLATE.was = null;
    if (!lightHome()) lightPass(S);
  }
  // the pass itself, in the context of `C`: SEA_GL onto its canvas, or the projection's light into the projection's texture
  function lightPass(C1) {
    const tm = seaTm, t0 = tm ? performance.now() : 0, S = SEA_GL, own = C1 === S;
    const gl = C1.gl, U = gl.TEXTURE0 + C1.at, dpr = window.devicePixelRatio || 1;
    const P = seaP(), mw = Math.ceil(shc.width / P), mh = Math.ceil(shc.height / P);
    if (own) { if (lightSize(mw, mh, P) && tm) tm.sized++; }
    else {
      const T = PJ.gl.T[1]; gl.bindFramebuffer(gl.FRAMEBUFFER, C1.fb);
      if (C1.tw !== mw || C1.th !== mh) { C1.tw = mw; C1.th = mh; if (tm) tm.sized++; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, T); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, mw, mh, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T, 0); }
      gl.viewport(0, 0, mw, mh); gl.useProgram(C1.prog); C1.n = (C1.n || 0) + 1;
    }
    const t1 = tm ? performance.now() : 0;
    if (C1.sentMat !== GR) { C1.sentMat = GR; gl.activeTexture(U); gl.bindTexture(gl.TEXTURE_2D, C1.tx[0]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, seaMat()); }
    if (C1.sentSlope !== GR) { C1.sentSlope = GR; gl.activeTexture(U + 2); gl.bindTexture(gl.TEXTURE_2D, C1.tx[2]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W + 2, H + 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, seaEdged(seaSlope())); }
    const ys = seasonLayer();
    if (C1.sentYear !== ys.built || C1.sentYearOf !== GR) { C1.sentYear = ys.built; C1.sentYearOf = GR; gl.activeTexture(U + 3); gl.bindTexture(gl.TEXTURE_2D, C1.tx[3]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, ys.px); }
    const sky = skyLayer(), sk = sky ? WX.built : -1;
    if (C1.sentSky !== sk || C1.sentSkyOf !== sky) {
      C1.sentSky = sk; C1.sentSkyOf = sky; gl.activeTexture(U + 4); gl.bindTexture(gl.TEXTURE_2D, C1.tx[4]);
      if (sky) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, sky); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    }
    const lamp = lampLayer(), lk = lamp ? NIGHT.built : -1;
    if (C1.sentLamp !== lk || C1.sentLampOf !== lamp) {
      C1.sentLamp = lk; C1.sentLampOf = lamp; gl.activeTexture(U + 1); gl.bindTexture(gl.TEXTURE_2D, C1.tx[1]);
      if (lamp) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, lamp); else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    }
    // (item 860: every tile's place on the sphere, in tiles, once a world, and only when a projected map first asks for it)
    const sph = C1.sph && pjOn();
    if (sph && C1.sentSph !== GR) {
      // (with a tile's margin all round, read from the copies beyond the edge, so the count runs on unbroken where the plane's copies meet)
      const ts = performance.now();
      C1.sentSph = GR; const TS = tileSphere(), D = new Float32Array((W + 2) * (H + 2) * 4), R = Math.sqrt(W * H / (4 * Math.PI));
      for (let y = -1, i = 0; y <= H; y++) for (let x = -1; x <= W; x++, i += 4) { const q = y < 0 || y >= H || x < 0 || x >= W ? pjLL(...pjPlaneLL(x + 0.5, y + 0.5)) : TS.subarray(3 * (y * W + x), 3 * (y * W + x) + 3); D[i] = q[0] * R; D[i + 1] = q[1] * R; D[i + 2] = q[2] * R; }
      gl.activeTexture(U + 5); gl.bindTexture(gl.TEXTURE_2D, C1.tx[5]); gl.texImage2D(gl.TEXTURE_2D, 0, C1.two ? gl.RGBA32F : gl.RGBA, W + 2, H + 2, 0, gl.RGBA, gl.FLOAT, D);
      S.sphMs = performance.now() - ts;
    }
    const t2 = tm ? performance.now() : 0;
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const u = uniformsOf(gl, C1.prog), sun = nightOn() && NIGHT.phase !== null ? sunDir() : null;
    gl.uniform2f(u("uRes"), mw, mh); gl.uniform2f(u("uWH"), W, H); gl.uniform1f(u("uT"), S.t); gl.uniform1f(u("uSph"), sph ? 1 / Math.sqrt(W * H / (4 * Math.PI)) : 0);   // (0 on the flat map; on a projected one, one over the sphere's radius in tiles)
    // (item 844: on a projected map the plane is counted from where its first copy's corner now lies,
    // however far the turning has carried the box round the world. The tiles fold to the same place
    // from any copy, and the swell, the cloud and the hatching, which do not fold, keep their pattern
    // when the box steps to the next copy.)
    { const sh = pjOn() && PJ.shift ? PJ.shift : [0, 0]; gl.uniform2f(u("uOff"), (ox + sh[0] * cw) * dpr / P, (oy + sh[1] * chh) * dpr / P); }
    // (its colours from the pack: the swell is the pack's blue lifted toward its ink, the glint and foam its ink, the shade its deepest ground)
    const c3 = n => hex(C(n)).map(v => v / 255), mx = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), fgc = c3("fg");
    gl.uniform3fv(u("uSwell"), mx(c3("blue"), fgc, 0.25)); gl.uniform3fv(u("uGlint"), fgc); gl.uniform3fv(u("uShade"), c3("deep"));
    gl.uniform1f(u("uCell"), cw * dpr / P); gl.uniform1f(u("uDay"), sun ? 0.5 : 1); gl.uniform1f(u("uSoft"), VIEW.soft ? 0.5 : 1); gl.uniform1f(u("uHa"), HATCH.a); gl.uniform1f(u("uHd"), HATCH.d);
    { const c = cw * dpr / P; gl.uniform3f(u("uK"), gsmooth(0.9, 2.4, c), gsmooth(1.4, 3.6, c), gsmooth(2.4, 6, c)); }   // (item 975: far out a wave is narrower than two blocks and beat against the dither in rows; each train fades as it nears that)
    gl.uniform3fv(u("uLamp"), mx(c3("yellow"), c3("orange"), 0.4)); gl.uniform3fv(u("uDusk"), mx(c3("orange"), c3("red"), 0.25));
    // the lantern: where the pointer stands over the map, in the pass's blocks (far off when it is not over it)
    const lp = lanternAt(); gl.uniform3fv(u("uPs"), lp && lp[2] || [0, 0, 0]); gl.uniform2f(u("uP"), lp ? lp[0] * dpr / P : -1e5, lp ? lp[1] * dpr / P : -1e5); gl.uniform1f(u("uPR"), LANTERN.r * dpr / P);
    // the light comes from where the sun stands over the middle of the view: from the east in the
    // morning, high at noon, low from the west at evening, lower in the winter months; with day and
    // night off it leans a few degrees back and forth as the clock runs (Raven: "dynamic lighting
    // variance"), so a long reign is not lit by one lamp
    let L;
    if (sun && NIGHT.pos) {
      // (on a projected map the middle of the view is the tile under the screen's middle, not the middle of the plane's box)
      const mid = pjOn() ? pjCell(PJ.sw / 2, PJ.sh / 2) : -1;
      const c = mid >= 0 ? mid : Math.min(H - 1, Math.max(0, vy | 0)) * W + Math.min(W - 1, Math.max(0, vx | 0)), h = 2 * Math.PI * (NIGHT.phase - noonAt(NIGHT.pos, c)), lo = 0.3 + 0.25 * Math.abs(sun[0]);
      L = [-0.85 * Math.sin(h), -lo, Math.max(0.3, Math.cos(h))];
    } else { const a = -2.25 + 0.22 * Math.sin(S.t * 0.04); L = [0.7 * Math.cos(a), 0.7 * Math.sin(a), 0.7]; }
    // (item 844: with the clock stopped a turning globe is lit as it was when the turn began. Its
    // layers are drawn only when its box changes, and a light reckoned afresh at each change made
    // the whole sea change tone at once, about once a second. It is reckoned again when the turn rests.)
    if (pjOn() && PJ.keep && PJ.keep.roomy && !timer && S.heldL) L = S.heldL; else S.heldL = L;
    const ll = Math.hypot(...L); gl.uniform3f(u("uL"), L[0] / ll, L[1] / ll, L[2] / ll);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); if (!own) gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    if (tm) { const t3 = performance.now(), d = [t1 - t0, t2 - t1, t3 - t2]; tm.n++; d.forEach((v, i) => { tm.ms[i] += v; if (v > tm.max[i]) tm.max[i] = v; if (v > 30) tm.long[i]++; }); }
  }
  // ---- The plate (item 686; Raven, 22 Dec: "the pick a country map is mostly surface level,
  // maybe we can optimize it on the one hand; and on the other hand, we can deeply beautify it
  // since it is a still, not a living sim image"). Before a game the map is one still sheet of an
  // atlas: the land shaded by its slopes, the coast inked with depth lines standing off it, each
  // realm washed in its order's colour and darker at its edge, as a hand-coloured border is.
  // Thesis: bake it to a picture once a world. Counter: the picker zooms and pans, and a picture
  // big enough to stay sharp close in costs more to make than it saves. Synthesis: what never
  // changes (the coast's distance, each realm's edge) is found once a world and kept as two
  // textures; one pass draws the sheet from them, and only when the view, the pick or the hover
  // changes. No ground squares are made, no night, no light pass, nothing moves.
  const PLATE = { prog: null, ok: null, key: "", of: null, tx: [], hover: -1, raf: 0, n: 0, ms: 0, boil: 0, still: false, moved: 0, boiled: 0, view: "" };
  const PLATE_FS = `precision highp float;
uniform sampler2D uM, uS, uB, uR, uQ, uG; uniform vec2 uRes, uOff, uWH; uniform float uCell, uPick, uHover, uBoil; uniform vec3 uMode[5], uInk, uDeep, uSeaA, uSeaB, uLine;
varying vec2 v;
float hsh(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
float b2(vec2 a){ return fract(a.x * 0.5 + a.y * a.y * 0.75); }
float bay(vec2 q){ q = mod(floor(q), 4.0); return b2(mod(q, 2.0)) + b2(floor(q / 2.0)) * 0.25 + 0.03; }
float vno(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(hsh(i), hsh(i + vec2(1.0, 0.0)), f.x), mix(hsh(i + vec2(0.0, 1.0)), hsh(i + vec2(1.0, 1.0)), f.x), f.y); }
float odd = 0.0;
vec2 tl(vec2 q){ float j = floor(q.y / uWH.y); odd = mod(j, 2.0); float k = (j + odd) * 0.5, lx = mod(q.x + k * uWH.x * 0.5, uWH.x), ly = q.y - j * uWH.y; return (odd > 0.5 ? uWH - vec2(lx, ly) : vec2(lx, ly)) / uWH; }
// a brush: noise drawn out long along one way, so paint lies in strokes
float brush(vec2 q, float a){ vec2 r = vec2(q.x * cos(a) + q.y * sin(a), q.y * cos(a) - q.x * sin(a)); return vno(r * vec2(0.16, 1.5)) * 0.6 + vno(r * vec2(0.45, 3.4) + 5.0) * 0.4; }
bool same(float a, float b){ return abs(a - b) < 0.002; }
void main(){
  // (Raven, 22 Dec, on the first plate: "it's lacking character ... my core influences aren't just
  // victoria 3, but also disco elysium, and songs of syx". So the sheet is painted and not ruled:
  // every line wavers as a hand does, the washes lie in brush strokes that run a different way in
  // each realm and shift warm and cool, shaded slopes are hatched, the sea is laid in banded
  // strokes, and the whole is set in the game's coarse pixels with its ordered dither.)
  vec2 c = floor(v * uRes) + 0.5, w0 = (c - uOff) / uCell;
  vec2 w = w0 + (vec2(vno(w0 * 0.31), vno(w0 * 0.31 + 7.3)) - 0.5) * 0.9 + (vec2(vno(w0 * 1.3 + 2.1 + uBoil * 13.7), vno(w0 * 1.3 + 9.4 - uBoil * 7.9)) - 0.5) * 0.22;
  vec2 q = w - 0.5, f = fract(q), i0 = floor(q) + 0.5;
  vec4 own = texture2D(uR, tl(floor(w) + 0.5)), ob = texture2D(uB, tl(floor(w) + 0.5));
  // (the dither, hatching, stipple and grain are counted from the land, not the screen, so they ride with the map when the view moves)
  vec2 ca = floor(c) - floor(uOff); float px = 1.0 / uCell, d = bay(ca);
  // the four tiles about this point, each weighed by how near it is: the coast's distance, the
  // height, the slope, the land's colour, and how much of the four is this point's own realm and region
  float sd = 0.0, ht = 0.0, ice = 0.0, vp = 0.0, vr = 0.0, ed = 0.0, lw = 0.0; vec2 sl = vec2(0.0); vec3 base = vec3(0.0);
  for (int k = 0; k < 4; k++) {
    vec2 o = vec2(mod(float(k), 2.0), floor(float(k) / 2.0)), uv = tl(i0 + o); float wt = (o.x > 0.5 ? f.x : 1.0 - f.x) * (o.y > 0.5 ? f.y : 1.0 - f.y), sg = odd > 0.5 ? -1.0 : 1.0;
    vec4 r = texture2D(uR, uv), m = texture2D(uM, uv), b = texture2D(uB, uv);
    sd += wt * (r.b * 255.0 - 128.0) / 16.0; ht += wt * m.g; ice += wt * m.b; sl += wt * (texture2D(uS, (uv * uWH + 1.0) / (uWH + 2.0)).rg - 0.5) * sg;
    if (same(r.r, own.r)) { vp += wt; ed += wt * r.a * 255.0 / 32.0; if (same(r.g, own.g)) vr += wt; }
    if (m.r < 0.03) { lw += wt; base += wt * b.rgb; }
  }
  // how far inside its realm this point stands, in tiles: by the four tiles' shares near the
  // edge, by the kept distance further in
  float e = vp < 0.999 ? vp - 0.5 : ed / max(vp, 0.001) - 0.5;
  bool owned = own.r < 0.99;
  vec3 col;
  if (sd < 0.0) {
    col = base / max(lw, 0.001);
    // higher ground a little paler, then the slopes: lit from the upper left, as an atlas is
    col = mix(col, uInk, 0.1 * smoothstep(0.3, 0.9, ht));
    vec3 n = normalize(vec3(-sl * 15.0, 1.0)); float hs = dot(n, normalize(vec3(-0.44, -0.55, 0.7))) - 0.7;
    float sh = floor(clamp(hs * 1.3, -0.4, 0.22) * 6.0 + d) / 6.0;
    col = sh > 0.0 ? mix(col, uInk, sh * 0.45) : mix(col, uDeep, -sh);
    // the shaded faces hatched, as an engraver cuts a hill
    if (hs < -0.13 && mod(ca.x + ca.y + floor(hsh(vec2(floor(uBoil / 4.0), 1.0)) * 3.0), 3.0) < 1.0) col = mix(col, uDeep, min(0.55, (-hs - 0.08) * 2.6) * smoothstep(1.3, 2.6, uCell));
    // the paint itself: strokes laid one way, lighter and darker, the land's own colour showing through
    float lb = brush(w0, 0.5) + (brush(w0 * 5.0, 0.5) - 0.5) * 0.4 * smoothstep(5.0, 12.0, uCell); col *= 0.86 + 0.28 * floor(lb * 4.0 + d) / 4.0;
    col = mix(col, vec3(0.9, 0.92, 0.93), 0.75 * smoothstep(0.4, 0.6, ice));
    if (owned) {
      float mo = floor((floor(ob.a * 255.0 + 0.5) - 128.0) / 8.0); vec3 pc = mo < 0.5 ? uMode[0] : mo < 1.5 ? uMode[1] : mo < 2.5 ? uMode[2] : mo < 3.5 ? uMode[3] : uMode[4];
      // the wash, heavier in a band along the realm's edge and inked dark at the edge itself
      float band = 1.0 - smoothstep(0.0, 1.7, e), hi = same(own.r, uPick) ? 1.0 : same(own.r, uHover) ? 0.5 : 0.0;
      col = mix(col, vec3(dot(col, vec3(0.3, 0.55, 0.15))), 0.5);
      // (each realm brushed its own way; thin where the brush ran dry, pooled at the edge, warmer and cooler by the stroke)
      // Raven, 22 Dec: "since the polities arent identical to each other even when the same mode,
      // we can visually indicate that in myriad ways, mostly sublte". Each realm is painted by
      // its own figures (plateTex): its culture sets which way the strokes run and their kind
      // (long strokes, short dabs or crossed ones), so kin are brushed alike; hunger thins the
      // paint until the ground shows; unrest makes the hand nervous, short and scratched; tools a
      // head lay the paint thick and set a fine regular stipple in it, the mark of the machine.
      vec4 ch = texture2D(uQ, vec2((own.r * 255.0 + 0.5) / 256.0, 0.5)); float hun = ch.r, unr = ch.g, rich = ch.b, cul = floor(ch.a * 255.0 + 0.5);
      float ang = hsh(vec2(cul, 3.0)) * 3.14 + (hsh(vec2(own.r * 255.0, 5.0)) - 0.5) * 0.35, kind = mod(cul, 3.0);
      vec2 bq = w0 * (1.0 + 1.6 * unr) * (kind > 0.5 && kind < 1.5 ? vec2(2.6, 1.0) : vec2(1.0));
      float bs = brush(bq, ang); if (kind > 1.5) bs = 0.5 * bs + 0.5 * brush(bq, ang + 1.3);
      // (close in, the bristles show: a finer stroke rides on the broad one)
      bs += (brush(bq * 5.0, ang) - 0.5) * 0.45 * smoothstep(5.0, 12.0, uCell);
      float dry = floor(bs * 4.0 + d * 0.9) / 4.0;
      pc = clamp(pc + (vno(w0 * 0.21 + own.r * 91.0) - 0.5) * vec3(0.16, 0.03, -0.14), 0.0, 1.0);
      col = mix(col, pc, clamp(0.24 - 0.2 * hun + 0.12 * rich + (0.3 + 0.3 * hun) * dry + 0.36 * band * band + 0.08 * hi, 0.0, 0.92));
      if (rich > 0.45 && mod(ca.x, 3.0) < 1.0 && mod(ca.y, 3.0) < 1.0) col = mix(col, uDeep, 0.5 * (rich - 0.45) * smoothstep(1.3, 2.6, uCell));
      if (unr > 0.25 && hsh(floor(vec2(ca.x + ca.y, ca.x - ca.y) / vec2(1.0, 5.0))) < (unr - 0.25) * 0.5) col = mix(col, uDeep, 0.45 * smoothstep(1.3, 2.6, uCell));
      // the lines between one realm's regions, dotted
      if (uCell > 2.4 && vp > 0.999 && abs(vr - 0.5) < min(0.3, 0.7 * px) && mod(ca.x + ca.y, 5.0) < 2.0) col = mix(col, uDeep, 0.5 * smoothstep(2.4, 3.4, uCell));
      col = mix(col, mix(pc, uDeep, 0.62), (1.0 - smoothstep(0.6 * px, 1.4 * px, e)) * 0.9);
      // the realm picked, and the one under the pointer: lifted, a bright line just inside the edge
      if (hi > 0.0) {
        col = mix(col, uInk, 0.3 * hi * (1.0 - smoothstep(0.0, 1.3, e)));
        float lo = 1.4 * px, up = lo + (hi > 0.9 ? 2.2 : 1.3) * px;
        col = mix(col, uInk, smoothstep(lo - 0.5 * px, lo, e) * (1.0 - smoothstep(up, up + 0.5 * px, e)) * (0.55 + 0.45 * hi));
      }
    }
    // the coast, inked
    col = mix(col, uDeep, 0.85 * (1.0 - smoothstep(0.7 * px, 1.5 * px, -sd)));
  } else {
    // the sea: deeper further out, with lines standing off the coast at widening gaps, each fainter
    // (laid in long strokes, banded, the dither between the bands)
    float sb = brush(w0, 0.12) + (brush(w0 * 5.0, 0.12) - 0.5) * 0.4 * smoothstep(5.0, 12.0, uCell), dp = smoothstep(0.0, 7.0, sd) + (sb - 0.5) * 0.55;
    col = mix(uSeaA, uSeaB, clamp(floor(dp * 5.0 + d) / 5.0, 0.0, 1.0));
    col += (vno(w0 * 0.17 + 40.0) - 0.5) * vec3(-0.03, 0.02, 0.05);
    float g = 0.0;
    g = max(g, 0.6 * (1.0 - smoothstep(0.45 * px, 0.95 * px, abs(sd - 0.6))));
    g = max(g, 0.42 * (1.0 - smoothstep(0.45 * px, 0.95 * px, abs(sd - 1.5))));
    g = max(g, 0.28 * (1.0 - smoothstep(0.45 * px, 0.95 * px, abs(sd - 2.8))));
    g = max(g, 0.16 * (1.0 - smoothstep(0.45 * px, 0.95 * px, abs(sd - 4.6))));
    col = mix(col, uLine, min(1.0, g * 1.3) * smoothstep(1.2, 2.4, uCell) * step(0.22, vno(w0 * 1.1 + 3.0)));
    // the pack ice: pale, drifted in soft bands, a line at its edge
    if (ice > 0.35) {
      float ib = hsh(floor(w * 0.5)) * 0.5 + hsh(floor(w * 1.7 + 3.0)) * 0.5;
      vec3 ic = mix(uSeaA, vec3(0.86, 0.9, 0.92), 0.62 + 0.14 * floor(ib * 3.0 + d * 0.6) / 3.0);
      col = mix(col, ic, smoothstep(0.42, 0.5, ice));
      col = mix(col, uLine, 0.8 * (1.0 - smoothstep(0.0, 1.2 * px, abs(ice - 0.5) * 1.0)));
    }
  }
  // the sheet itself: the world's own meridians and parallels every fifteen degrees, a little
  // grain, darker toward its edges. (Raven, 22 Dec: the flat map's ruled lines "don't become globe
  // meridians on the globe". They were a square grid on the unfolded sheet; now each point reads
  // where it stands on the sphere, so the lines bend on the flat map as its unfolding bends them
  // and run true on the globe.)
  vec3 gs = texture2D(uG, tl(w)).rgb * 2.0 - 1.0; gs /= max(0.001, length(gs));
  float gla = asin(clamp(gs.x, -1.0, 1.0)), glo = atan(gs.z, gs.y), gst = 0.2617994;
  float gq = min(abs(fract(gla / gst + 0.5) - 0.5) * gst, abs(fract(glo / gst + 0.5) - 0.5) * gst * cos(gla));
  if (gq < 0.55 * px * 6.2832 / uWH.x && abs(gla) < 1.4) col = mix(col, uInk, 0.08);
  col *= 0.96 + 0.06 * hsh(ca) + 0.02 * hsh(ca + uBoil * 3.0);
  col = floor(col * 28.0 + d) / 28.0;
  // (the paint stops short of the sheet's edge, raggedly)
  vec2 ev = min(c, uRes - c) / (0.16 * min(uRes.x, uRes.y)); float vg = clamp(min(ev.x, ev.y) + (brush(c * 0.05, 0.3) - 0.5) * 0.5, 0.0, 1.0);
  col *= 0.82 + 0.18 * (1.0 - (1.0 - vg) * (1.0 - vg));
  gl_FragColor = vec4(col, 1.0);
}`;
  // the plate is drawn before a game, on the terrain, where the graphics card answers
  const plateOn = () => !started && LOOP && !!GR && !!F && PLATE.ok !== false && !!seaGL() && plateGL();
  function plateGL() {
    if (PLATE.ok !== null) return PLATE.ok;
    try {
      const gl = SEA_GL.gl, sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, SEA_VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, PLATE_FS));
      gl.bindAttribLocation(pr, gl.getAttribLocation(SEA_GL.prog, "p"), "p"); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      // (two textures of its own, on the units the light leaves free: the land's colours and the realms)
      PLATE.tx = [0, 6, 7, 8].map(u => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + u); gl.bindTexture(gl.TEXTURE_2D, t); for (const [k, val] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, val); return t; });
      gl.useProgram(pr); gl.uniform1i(gl.getUniformLocation(pr, "uM"), 1); gl.uniform1i(gl.getUniformLocation(pr, "uS"), 3); gl.uniform1i(gl.getUniformLocation(pr, "uB"), 0); gl.uniform1i(gl.getUniformLocation(pr, "uR"), 6); gl.uniform1i(gl.getUniformLocation(pr, "uQ"), 7); gl.uniform1i(gl.getUniformLocation(pr, "uG"), 8);
      gl.activeTexture(gl.TEXTURE8); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.useProgram(SEA_GL.prog); PLATE.prog = pr; PLATE.ok = true;
    } catch (e) { PLATE.ok = false; console.warn("plate off:", e.message); }
    return PLATE.ok;
  }
  // how far each tile stands from the nearest tile that `from` marks, in tiles, across the seams;
  // straight steps 1, slant steps 1.41, swept there and back twice
  function plateDist(from) {
    const N = W * H, D = new Float32Array(N), cost = [1, 1, 1, 1, 1.414, 1.414, 1.414, 1.414];
    for (let i = 0; i < N; i++) D[i] = from(i) ? 0 : 99;
    const relax = (i, ds) => { let b = D[i]; if (b === 0) return; const x = i % W, y = (i / W) | 0, inner = x > 0 && x < W - 1 && y > 0 && y < H - 1; for (const k of ds) { const j = inner ? i + GDIRS[k][0] + GDIRS[k][1] * W : gnb(i, k), t = D[j] + cost[k]; if (t < b) b = t; } D[i] = b; };
    for (let pass = 0; pass < 2; pass++) { for (let i = 0; i < N; i++) relax(i, [0, 3, 4, 7]); for (let i = N - 1; i >= 0; i--) relax(i, [1, 2, 5, 6]); }
    return D;
  }
  // (the coast's distance, found once a world: over the water to the nearest land, over the land to the nearest water)
  function coastDist() {
    if (GR.coastD) return GR.coastD;
    const water = i => GR.h8[i] <= 0 || GR.lake[i] > 0;
    return GR.coastD = [plateDist(i => !water(i)), plateDist(water)];
  }
  // the two textures, made when the world or its realms change. The realms: whose tile (red),
  // which region (green), the coast's distance, minus on land (blue), the distance to the realm's
  // edge (alpha). The land: its colour, and in alpha the region's order and the river.
  function plateTex() {
    const key = F.r.map(x => x[1] + "." + x[0]).join(",") + "|" + theme;
    if (PLATE.of === GR && PLATE.key === key) return;
    const gl = SEA_GL.gl, N = W * H, R = new Uint8Array(4 * N), B = new Uint8Array(4 * N);
    const water = i => GR.h8[i] <= 0 || GR.lake[i] > 0, pol = i => { const r = world.region[i]; return r >= 0 && F.r[r] && !water(i) ? F.r[r][1] : 255; };
    if (PLATE.of !== GR) { const cd = coastDist(); PLATE.sea = cd[0]; PLATE.land = cd[1]; }
    const P = new Uint8Array(N); for (let i = 0; i < N; i++) P[i] = pol(i);
    // (a tile's distance to its realm's edge: from the tiles that touch another realm, the sea or no one's land)
    const edge = plateDist(i => { if (P[i] === 255) return true; for (let k = 0; k < 4; k++) if (P[gnb(i, k)] !== P[i]) return true; return false; });
    const save = GL; GL = "terrain";
    for (let i = 0; i < N; i++) {
      const o = 4 * i, r = world.region[i], wtr = water(i), c = lcolour(i);
      R[o] = P[i]; R[o + 1] = r >= 0 ? r % 251 : 255;
      R[o + 2] = Math.max(0, Math.min(255, Math.round(128 + 16 * (wtr ? PLATE.sea[i] - 0.5 : 0.5 - PLATE.land[i]))));
      R[o + 3] = P[i] === 255 ? 0 : Math.min(255, Math.round(32 * (edge[i] + 1)));
      B[o] = c[0]; B[o + 1] = c[1]; B[o + 2] = c[2]; B[o + 3] = 128 + 8 * (r >= 0 && F.r[r] ? F.r[r][0] : 4);
    }
    GL = save;
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, PLATE.tx[1]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, R);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, PLATE.tx[0]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, B);
    // where each tile stands on the sphere, for the sheet's meridians and parallels
    if (PLATE.sphere !== GR) { PLATE.sphere = GR; const S = new Uint8Array(4 * N), TS = tileSphere();
      for (let i = 0; i < N; i++) { for (let k = 0; k < 3; k++) S[4 * i + k] = Math.round((TS[3 * i + k] * 0.5 + 0.5) * 255); S[4 * i + 3] = 255; }
      gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, PLATE.tx[3]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W, H, 0, gl.RGBA, gl.UNSIGNED_BYTE, S); }
    // each realm's character, a pixel a realm: hunger (red), unrest (green), tools a head against
    // the richest realm's (blue), all weighed by people; the culture most of its people live in (alpha)
    const Q = new Uint8Array(4 * 256), sum = [];
    F.r.forEach((x, r) => { const p = x[1]; if (p == null || p < 0 || p > 254) return; const e = sum[p] || (sum[p] = { n: 0, h: 0, u: 0, t: 0, c: {} }), n = x[2] || 0; e.n += n; e.h += n * x[15]; e.u += n * x[4]; e.t += n * x[3]; const cu = world.regions[r].cul || 0; e.c[cu] = (e.c[cu] || 0) + n; });
    const top = Math.max(1e-6, ...sum.filter(Boolean).map(e => e.t / (e.n || 1)));
    sum.forEach((e, p) => { if (!e) return; const n = e.n || 1, o = 4 * p, b = v => Math.max(0, Math.min(255, Math.round(255 * v))); Q[o] = b(e.h / n * 1.6); Q[o + 1] = b(e.u / n * 1.4); Q[o + 2] = b(e.t / n / top); Q[o + 3] = +Object.keys(e.c).sort((a, c) => e.c[c] - e.c[a])[0] % 255; });
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, PLATE.tx[2]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, Q);
    PLATE.of = GR; PLATE.key = key; PLATE.char = sum;
  }
  // (asked for by every drawing of the map; painted once a frame at most, and not at all when the
  // view, the sheet's size, the pick, the hover, the realms and the pack are as they were painted)
  function plateSoon() { if (!PLATE.raf) PLATE.raf = requestAnimationFrame(() => { PLATE.raf = 0; if (plateOn() && GL === "terrain") { platePaint(); if (gPlate) { gPlate = false; if (PJ && !viewDue) pjReady(); } } }); }
  function platePaint() {
    const S = SEA_GL, gl = S.gl, cv = S.cv, dpr = window.devicePixelRatio || 1, t0 = BENCH ? performance.now() : 0;
    const was = [ox, oy, cw, shc.width, shc.height, F.seat ? F.seat.polity : -1, PLATE.hover, PLATE.boil, theme, F.r.map(x => x[1] + "." + x[0]).join(",")].join("|");
    if (PLATE.was === was && PLATE.wasOf === GR) return;
    PLATE.was = was; PLATE.wasOf = GR;
    const vk = ox + "|" + oy + "|" + cw; if (vk !== PLATE.view) { PLATE.view = vk; PLATE.moved = performance.now(); }
    if (pjOn()) { PJ.dirty |= 2; pjStamp(1); }
    // (set in blocks of two screen pixels, the game's coarse grain, which is also a quarter of the work)
    const PB = Math.max(1, Math.round(2 * dpr)) * sharpK(), pw = Math.ceil(shc.width / PB), ph = Math.ceil(shc.height / PB);
    lightSize(pw, ph, PB);
    if (S.sentMat !== GR) { S.sentMat = GR; gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, S.tx[0]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, seaMat()); }
    if (S.sentSlope !== GR) { S.sentSlope = GR; gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, S.tx[2]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, W + 2, H + 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, seaEdged(seaSlope())); }
    plateTex();
    gl.useProgram(PLATE.prog);
    const u = uniformsOf(gl, PLATE.prog), c3 = n => hex(C(n)).map(x => x / 255), mx = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
    gl.uniform2f(u("uRes"), pw, ph); gl.uniform2f(u("uWH"), W, H); gl.uniform2f(u("uOff"), ox * dpr / PB, oy * dpr / PB); gl.uniform1f(u("uCell"), cw * dpr / PB);
    gl.uniform1f(u("uBoil"), PLATE.boil % 64); gl.uniform1f(u("uPick"), (F.seat ? F.seat.polity : 254) / 255); gl.uniform1f(u("uHover"), (PLATE.hover >= 0 ? PLATE.hover : 254) / 255);
    gl.uniform3fv(u("uMode"), [].concat(...MODE_COL.map(c => hex(c).map(x => x / 255))));
    const ink = c3("fg"), deep = c3("deep"), blue = c3("blue");
    gl.uniform3fv(u("uInk"), ink); gl.uniform3fv(u("uDeep"), deep); gl.uniform3fv(u("uSeaA"), mx(mx(blue, ink, 0.12), deep, 0.56)); gl.uniform3fv(u("uSeaB"), mx(blue, deep, 0.84)); gl.uniform3fv(u("uLine"), mx(blue, ink, 0.35));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.useProgram(S.prog);
    PLATE.n++; if (BENCH) { const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); PLATE.ms = performance.now() - t0; }
  }
  // the rivers on the plate: thin lines in the sea's ink from each river tile to the next, three
  // weights, the paths kept a world (the map's own canvas draws them, 10-map.js)
  function plateRivers(ctx) {
    if (!GR.plateRiv) {
      GR.plateRiv = [null, new Path2D(), new Path2D(), new Path2D()];
      for (let i = 0; i < W * H; i++) { const rv = GR.riv[i] & 3; if (!rv || !gstreams()[i] || GR.h8[i] <= 0 || GR.lake[i]) continue; const dd = GDIRS[GR.riv[i] >> 2], x = i % W + 0.5, y = ((i / W) | 0) + 0.5; GR.plateRiv[rv].moveTo(x, y); GR.plateRiv[rv].lineTo(x + dd[0], y + dd[1]); }
    }
    const c = hex(C("blue")), d = hex(C("deep")), f = hex(C("fg")), m = i => Math.round(c[i] * 0.62 + d[i] * 0.2 + f[i] * 0.18);
    ctx.save(); ctx.scale(cw, chh); ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "rgb(" + m(0) + "," + m(1) + "," + m(2) + ")";
    for (let k = cw < 2.4 ? 3 : cw < 4.5 ? 2 : 1; k <= 3; k++) { ctx.lineWidth = Math.min(0.42, [0, 0.9, 1.3, 1.9][k] * Math.max(1, cw / 9) / cw); ctx.stroke(GR.plateRiv[k]); }
    ctx.restore();
  }
  // the realm under the pointer lights with the one picked (11-shader.js mapTip tells it)
  function plateHover(p) {
    if (p === PLATE.hover) return; PLATE.hover = p;
    if (!started) plateSoon();
  }
  // The boil (Raven, 22 Dec, on the grain and hatching: "if it kinda subtly moves is one of my
  // favorite artistic choices"). Her word sets this sheet apart from the rule that an open page
  // holds still: the fine waver of the lines and a little of the grain are drawn afresh, as a
  // hand-drawn film's lines boil. Nothing else moves, calm motion (View) and the system's
  // reduced motion stop it, and so does a hidden page.
  // Her verdict the same evening: "the animation speed on the cross hatch ambience should be
  // slowed. it gets a little distracting when moving the camera, or while zoomed out." So it
  // boils once in PLATE_BOIL_MS and not thrice a second; the hatching shifts only every fourth
  // boil; it waits PLATE_REST_MS after the view last moved, so nothing boils under a moving
  // camera; and seen from further off than PLATE_BOIL_NEAR it does not boil at all.
  const PLATE_BOIL_MS = 1300, PLATE_REST_MS = 1500, PLATE_BOIL_NEAR = 3;   // (the last: CSS pixels a tile)
  setInterval(() => {
    if (started || PLATE.still || !document.body.classList.contains("plate") || VIEW.calm || document.hidden || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const now = performance.now(); if (cw < PLATE_BOIL_NEAR || now - PLATE.moved < PLATE_REST_MS || now - PLATE.boiled < PLATE_BOIL_MS) return;
    PLATE.boiled = now; PLATE.boil++; plateSoon();
  }, 250);
  if (BENCH) BENCH.plateStill = v => { PLATE.still = !!v; };
  if (BENCH) BENCH.plateChar = () => (PLATE.char || []).map((e, p) => e ? [p, e.h / (e.n || 1), e.u / (e.n || 1), e.t / (e.n || 1)] : null).filter(Boolean);
  if (BENCH) BENCH.plate = () => ({ on: document.body.classList.contains("plate"), painted: PLATE.n, ms: PLATE.ms, hover: PLATE.hover });
  // The lantern (item 680): the pointer's place over the map, in the box's CSS pixels. It is
  // painted again only when the pointer moves, once a frame at most; paused and still, nothing is
  // drawn. A setting turns it off (View), and so does calm motion.
  const LANTERN = { xy: null, r: 150, raf: 0, n: 0 };
  function lanternAt() {
    if (!LANTERN.xy || !VIEW.lamp || VIEW.calm) return null;
    if (!pjOn()) return LANTERN.xy;
    const ll = pjScreenLL(LANTERN.xy[0], LANTERN.xy[1]); if (!ll || !PJ.ref) return null;
    const t = pjTile(pjLL(ll[0], ll[1])), q = pjNear(t[0], t[1], PJ.ref[0], PJ.ref[1]);
    const R = Math.sqrt(W * H / (4 * Math.PI)), P = pjLL(ll[0], ll[1]);
    return [ox + q[0] * cw, oy + q[1] * chh, [P[0] * R, P[1] * R, P[2] * R]];
  }
  function lanternMove(xy) {
    LANTERN.xy = xy;
    if (document.body.classList.contains("plate")) return;   // (the plate before a game is a still: no lantern on it)
    if (pjOn() && PJ.rest) return;   // (a projected map being turned: the light is laid again when the turn rests, item 843)
    if (LANTERN.raf || !SEA_GL.ok || !SEA_GL.cv || SEA_GL.cv.style.display === "none" || !VIEW.lamp || VIEW.calm) return;
    LANTERN.raf = requestAnimationFrame(() => { LANTERN.raf = 0; LANTERN.n++; seaPaint(); });
  }
  map.addEventListener("pointermove", ev => { if (ev.pointerType !== "mouse") return; const r = map.getBoundingClientRect(); lanternMove([ev.clientX - r.left, ev.clientY - r.top]); }, { passive: true });
  map.addEventListener("pointerleave", () => { if (LANTERN.xy) lanternMove(null); });
  if (BENCH) BENCH.lantern = () => ({ at: lanternAt(), painted: LANTERN.n, on: !!VIEW.lamp });
  if (BENCH) BENCH.lanternSet = v => { VIEW.lamp = v; };
  // the light moves only while the clock runs, about twenty times a second
  function seaTick(now) {
    SEA_GL.raf = 0;
    if (!SEA_GL.ok || !timer || document.hidden || !LOOP || GL !== "terrain") { SEA_GL.last = 0; return; }
    if (SEA_GL.last) SEA_GL.t += Math.min(0.25, (now - SEA_GL.last) / 1000);
    seasonTurn(SEA_GL.last ? now - SEA_GL.last : 0); SEA_GL.last = now; seaPaint();
    // (item 981) Thesis: the light is painted thirty times a second, whatever the machine. Counter:
    // where the browser has no graphics card to draw with, each painting costs more than a frame, and
    // the light alone held the whole page to half its frames: the pointer, the pages and the drag with
    // it. Synthesis: the two frames after a painting are timed, and where they run long, painting after
    // painting, the next one waits longer, `most` ms at the longest. The swell and the sun keep
    // their own pace, only shown in fewer steps; where frames come on time nothing changes.
    const at = performance.now();
    SEA_GL.raf = requestAnimationFrame(t1 => {
      requestAnimationFrame(t2 => seaRested(performance.now() - at, t2 - t1));
      setTimeout(() => seaTick(performance.now()), SEA_REST.wait);
    });
  }
  // two: what two frames after a painting take, eased, a single hold counting for no more than
  // `top`; beats: the last gaps between frames, whose least is the screen's own beat, so a screen
  // (or a laptop saving its battery) that shows thirty frames a second is not taken for a slow one
  const SEA_REST = { two: 33, beats: [], wait: 30, least: 30, most: 120, top: 120, ease: 0.1 };
  function seaRested(two, beat) {
    const R = SEA_REST; R.two += (Math.min(R.top, two) - R.two) * R.ease;
    R.beats.push(beat); if (R.beats.length > 30) R.beats.shift();
    const over = R.two - 2.2 * Math.max(16.7, Math.min(...R.beats));
    R.wait = Math.max(R.least, Math.min(R.most, R.least + over * 10));
  }
  if (BENCH) BENCH.seaRest = (two, beat, n = 1) => { if (two) for (let i = 0; i < n; i++) seaRested(two, beat); return { two: SEA_REST.two, beat: Math.min(...SEA_REST.beats), wait: SEA_REST.wait }; };
  setInterval(() => { if (SEA_GL.ok && timer && !SEA_GL.raf && LOOP && GL === "terrain") SEA_GL.raf = requestAnimationFrame(seaTick); }, 500);
  if (BENCH) BENCH.sea = () => ({ ok: SEA_GL.ok, t: SEA_GL.t });
  // (what one painting of the light costs, in milliseconds, a pixel read back so each is finished)
  if (BENCH) BENCH.sphMs = () => SEA_GL.sphMs;   // (ms the sphere's texture took to lay out, once a world: item 860)
  if (BENCH) BENCH.seaMs = (n = 20) => { if (!SEA_GL.ok) return null; const px = new Uint8Array(4), t0 = performance.now(); const L = lightHome() || SEA_GL, gl = L.gl; for (let i = 0; i < n; i++) { lightPass(L); if (L.fb) gl.bindFramebuffer(gl.FRAMEBUFFER, L.fb); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (L.fb) gl.bindFramebuffer(gl.FRAMEBUFFER, null); } return (performance.now() - t0) / n; };
