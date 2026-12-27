  // ---------- the living map (M8 slice 4): day and night ----------
  // Raven, 4 Dec: "a day/night cycle that default a much slower animation that isnt dependent on
  // the date and time. daynight cycles when game play is pressed, and paused on pause".
  // Thesis: the sun follows the calendar, a day a day. Counter: a day passes in a blink at any
  // speed worth playing, and a map that flickers dark and light draws the eye to nothing
  // (Raven, 4 Dec: "uninteresting things shouldn't draw attention to themselves"). Synthesis
  // (the design gate A approved): the sun circles the sphere only while the clock runs, a day
  // every few minutes of play whatever the speed, and holds still on pause. The night side
  // darkens in dithered steps (each tile evenly, once a tile is big enough that a dither of
  // tiles would read as a chequerboard), never to black, with a warm band at dusk. The sun stands as
  // high as the month puts it, so a pole's summer stays light. On the dark side lights show
  // where people live: as many as the region's people on its land, the seat's as bright as its
  // tools a head. Only a world of the Ground has a sphere to light; an old flat map keeps none.
  // (`dayMin`, kept with the other settings in 04-data.js: minutes of play a day, 0 for no
  // night, a setting for anyone who finds the dark side hard to read)
  const NIGHT = { phase: null, placed: false, cv: null, img: null, pos: null, hs: null, land: null, lit: null, seats: null, built: 0, path: null, pathKey: "", dith: null, lamp: null, lampImg: null, pools: 0 };
  const NIGHT_DITHER = 6;   // CSS pixels a tile below which the dark is dithered
  const nightOn = () => LOOP && dayMin > 0 && !!GR;
  // a new world: nothing kept from the last one; noon over the middle of the map, so the night
  // starts on the far side and comes round as the clock runs
  // (found when the night is first drawn, not when the world is read: the page is ready sooner)
  function nightReset() {
    Object.assign(NIGHT, { phase: null, placed: false, cv: null, img: null, pos: null, hs: null, land: null, lit: null, seats: null, built: 0, path: null, pathKey: "", dith: null, lamp: null, lampImg: null, pools: 0 });
  }
  // where each tile lies on the sphere (from the engine, once), a hash a tile for where lights
  // fall, and each region's land
  function nightPos() {
    if (NIGHT.pos) return NIGHT.pos;
    X.ground_layer(9); const P = NIGHT.pos = new Int8Array(unb64(outText()).buffer);
    const N = W * H; NIGHT.hs = new Float32Array(N); NIGHT.land = new Float32Array(world.regions.length);
    for (let i = 0; i < N; i++) { NIGHT.hs[i] = ghash(i, 13); const r = world.region[i]; if (r >= 0) NIGHT.land[r]++; }
    if (NIGHT.phase === null) NIGHT.phase = noonAt(P, ((H / 2) | 0) * W + (W / 2 | 0));
    return P;
  }
  // the sun's direction: round the pole (the sphere's first axis) by the day's turn, as high
  // over the equator as the month puts it (lowest in the north at the turn of the year)
  function sunDir() {
    const yr = ((F ? F.mo : 0) + (F && F.d ? F.d / DAYS : 0) + 0.33) / 12, de = -0.41 * Math.cos(2 * Math.PI * yr), ph = NIGHT.phase * 2 * Math.PI;
    return [Math.sin(de), Math.cos(de) * Math.cos(ph), Math.cos(de) * Math.sin(ph)];
  }
  // noon over the middle of the view when a game begins, so a seat is first seen by day
  const noonAt = (P, c) => (Math.atan2(P[3 * c + 2], P[3 * c + 1]) / (2 * Math.PI) + 1) % 1;
  function nightBuild() {
    const P = nightPos(), N = W * H;
    if (started && !NIGHT.placed) { NIGHT.placed = true; const c = planeCell(mapBW / 2, mapBH / 2); if (c >= 0) NIGHT.phase = noonAt(P, c); }
    const s = sunDir();
    if (!NIGHT.cv) { NIGHT.cv = document.createElement("canvas"); NIGHT.cv.width = W; NIGHT.cv.height = H; NIGHT.img = NIGHT.cv.getContext("2d").createImageData(W, H); }
    // dithered while a tile is a few pixels; nearer, a dither of whole tiles reads as a
    // chequerboard laid over the land, so each tile takes its own even shade
    const D = NIGHT.img.data, lit = [], hs = NIGHT.hs, dith = NIGHT.dith = cw < NIGHT_DITHER;
    // a share of each region's land lit, as its people are many on it, more on its fertile ground
    // (and famine thins them, item 63: of what would be lit, as many go dark as its hunger is
    // deep, half again over: a region in want at 0.4 keeps 40% of its lights, at 0.6 a tenth)
    const share = world.regions.map((g, r) => F && F.r[r] ? Math.min(0.2, 0.004 * F.r[r][2] / Math.max(1, NIGHT.land[r])) * (1 - Math.min(0.9, 1.5 * Math.max(0, F.r[r][15]))) : 0);
    for (let i = 0; i < N; i++) {
      const d = (P[3 * i] * s[0] + P[3 * i + 1] * s[1] + P[3 * i + 2] * s[2]) / 127, o = 4 * i;
      const a = gsmooth(0.1, -0.12, d) * 0.55, x = i % W, y = (i / W) | 0, q = dith ? Math.floor(a * 4 + GBAYER[(y & 3) * 4 + (x & 3)]) / 4 : a;
      // dusk and dawn: the edge of the dark warms, fading out both ways (a line one tile wide read as a road)
      const dusk = Math.max(0, 1 - Math.abs(d + 0.02) / 0.09), wq = dith ? Math.floor(dusk * 3 + GBAYER[(y & 3) * 4 + (x & 3)]) / 3 : dusk;
      D[o] = 6 + 150 * wq; D[o + 1] = 10 + 66 * wq; D[o + 2] = 26 + 6 * wq; D[o + 3] = Math.max(q * 255, wq * 30);
      if (d < -0.04) { const r = world.region[i]; if (r >= 0 && hs[i] < share[r] * (0.4 + 1.2 * GR.fert[i] / 255)) lit.push(i); }
    }
    NIGHT.cv.getContext("2d").putImageData(NIGHT.img, 0, 0);
    // the seats on the dark side, each as bright as its region's tools a head
    NIGHT.seats = world.regions.map((g, r) => { const i = g.cap[1] * W + g.cap[0], d = (P[3 * i] * s[0] + P[3 * i + 1] * s[1] + P[3 * i + 2] * s[2]) / 127; return d < -0.04 ? [g.cap[0], g.cap[1], F && F.r[r] ? Math.min(1, 0.45 + F.r[r][3] / 25) : 0.6] : null; }).filter(Boolean);
    NIGHT.lit = lit; NIGHT.built++;
    lampBuild(s);
  }
  // The lamps (item 681): what the light pass reads of the night, a pixel a tile. Green is how
  // dark the tile is, blue the dusk, red the lamplight: a little at every lit tile, a pool round
  // each town as wide as its houses are many (the seat's wider, by its tools a head), a fire at
  // each mine and fuel works. Hunger thins a region's pools as it thins its lights. Only the
  // night side has any.
  function lampBuild(s) {
    const P = NIGHT.pos, N = W * H;
    if (!NIGHT.lamp) { NIGHT.lamp = document.createElement("canvas"); NIGHT.lamp.width = W; NIGHT.lamp.height = H; NIGHT.lampImg = NIGHT.lamp.getContext("2d").createImageData(W, H); }
    const D = NIGHT.lampImg.data, g = NIGHT.lamp.getContext("2d"), dot = i => (P[3 * i] * s[0] + P[3 * i + 1] * s[1] + P[3 * i + 2] * s[2]) / 127;
    for (let i = 0, o = 0; i < N; i++, o += 4) {
      const d = dot(i);
      D[o] = 0; D[o + 1] = 255 * gsmooth(0.1, -0.12, d); D[o + 2] = 255 * Math.max(0, 1 - Math.abs(d + 0.02) / 0.09); D[o + 3] = 255;
    }
    for (const i of NIGHT.lit) D[4 * i] = 70;
    g.putImageData(NIGHT.lampImg, 0, 0);
    NIGHT.pools = 0;
    if (!started || !F || !GR) return;
    livingNow();
    g.save(); g.globalCompositeOperation = "lighter";
    const pool = (i, rad, a) => {
      const d = dot(i); if (d > -0.02 || a <= 0.02) return;
      const x = i % W + 0.5, y = ((i / W) | 0) + 0.5, k = Math.min(1, (-0.02 - d) / 0.1) * a, gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, "rgba(255,0,0," + k.toFixed(3) + ")"); gr.addColorStop(0.35, "rgba(255,0,0," + (k * 0.45).toFixed(3) + ")"); gr.addColorStop(1, "rgba(255,0,0,0)");
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, 2 * rad, 2 * rad); NIGHT.pools++;
    };
    const fed = r => F.r[r] ? 1 - Math.min(0.9, 1.5 * Math.max(0, F.r[r][15])) : 0;
    for (const [i, houses, mode, seat] of LIV.towns) {
      const r = world.region[i]; if (mode === 4) continue;   // (ruins keep no lamps)
      const tools = F.r[r] ? Math.min(1, 0.45 + F.r[r][3] / 25) : 0.6;
      pool(i, (seat ? 2.2 : 1.3) + 0.35 * houses + (seat ? 1.5 * tools : 0), (seat ? 0.55 + 0.4 * tools : 0.35 + 0.07 * houses) * fed(r));
    }
    if (F.lv) { const marks = markSites(); world.regions.forEach((_, r) => { const l = F.lv[r]; if (!l || !F.r[r]) return; for (let k = 0; k < 2; k++) { const n = Math.min(marks[r][k].length, Math.ceil(l[1 + k] / MARK_PER)); for (let j = 0; j < n; j++) pool(marks[r][k][j], 1.4, 0.5); } }); }
    g.restore();
  }
  function lampLayer() {
    if (!nightOn()) return null;
    if (!NIGHT.lamp || started && !NIGHT.placed) nightBuild();
    return NIGHT.lamp;
  }
  // laid over the ground in each copy (groundDraw), one pixel a tile, scaled with the ground
  function nightLayer() {
    if (!nightOn()) return null;
    if (!NIGHT.cv || started && !NIGHT.placed || NIGHT.dith !== cw < NIGHT_DITHER) nightBuild();
    return NIGHT.cv;
  }
  // the lights, drawn on the map over every copy, in tile units, as squares a few pixels wide
  // (item 894: the seats' lamps alone, for the card's list; the small lights it reads from a sheet of one dot a tile, `litSheet`)
  const nightPx = c => Math.max(1.5, Math.min(4, c / 4));
  function nightSeats(ctx) {
    if (!nightOn() || !NIGHT.lit) return;
    const px = nightPx(cw); ctx.fillStyle = "rgba(250,189,47,0.6)";
    for (const [x, y, b] of NIGHT.seats) { const X = (x + 0.5) * cw, Y = (y + 0.5) * chh; ctx.globalAlpha = 0.35 * b; ctx.fillRect(X - 1.5 * px, Y - 1.5 * px, 3 * px, 3 * px); ctx.globalAlpha = b; ctx.fillRect(X - px, Y - px, 2 * px, 2 * px); }
    ctx.globalAlpha = 1;
  }
  function litSheet() { const D = new Uint8Array(W * H); for (const i of NIGHT.lit) D[i] = 255; return D; }
  function nightLights(ctx) {
    if (!nightOn() || !NIGHT.lit) return;
    const px = nightPx(cw), z = px / cw, key = NIGHT.built + "|" + z;
    if (NIGHT.pathKey !== key) {
      const p = new SumPath();
      for (const i of NIGHT.lit) p.rect(i % W + 0.5 - z / 2, ((i / W) | 0) + 0.5 - z / 2, z, z);
      NIGHT.path = p; NIGHT.pathKey = key;
    }
    ctx.save(); ctx.scale(cw, chh);
    ctx.fillStyle = "rgba(250,189,47,0.6)"; ctx.fill(NIGHT.path);
    for (const [x, y, b] of NIGHT.seats) {
      ctx.globalAlpha = 0.35 * b; ctx.fillRect(x + 0.5 - 1.5 * z, y + 0.5 - 1.5 * z, 3 * z, 3 * z);
      ctx.globalAlpha = b; ctx.fillRect(x + 0.5 - z, y + 0.5 - z, 2 * z, 2 * z);
    }
    ctx.restore();
  }
  // the day turns only while the clock runs: a few times a second the sun moves on by the time
  // that passed, and the map is drawn again; paused, nothing moves and nothing is drawn
  let nightAt = 0;
  setInterval(() => {
    const now = performance.now(), dt = nightAt ? now - nightAt : 0; nightAt = now;
    if (!timer || !nightOn() || !F || document.hidden) return;
    NIGHT.phase = (NIGHT.phase + dt / (dayMin * 60000)) % 1;
    nightBuild(); mapWithBeat();
  }, 400);
  // ?bench: the night's cost and where the sun stands, for tools/page/night.js
  if (BENCH) BENCH.nightTo = ph => { nightPos(); NIGHT.phase = ph; nightBuild(); drawMap(); };
  if (BENCH) BENCH.night = () => ({ on: nightOn(), phase: NIGHT.phase, built: NIGHT.built, lit: NIGHT.lit ? NIGHT.lit.length : 0, pools: NIGHT.pools, seats: NIGHT.seats ? NIGHT.seats.length : 0, dayMin, dith: NIGHT.dith, mid: NIGHT.img ? NIGHT.img.data[4 * planeCell(mapBW / 2, mapBH / 2) + 3] : -1, midLat: NIGHT.pos ? Math.round(Math.asin(NIGHT.pos[3 * planeCell(mapBW / 2, mapBH / 2)] / 127) * 180 / Math.PI) : null });

  // ---------- the seasons on the ground (item 684) ----------
  // Raven, 22 Dec, on the night's lamplight: "oh! seasons!", and "at top speed itll just look like
  // climate change time lapse". Thesis: the land shows the month, snow down from the cold ends and
  // the heights, green in spring, straw in a dry summer, leaves turning. Counter: at speed 5 a
  // year is two seconds, and a map that whitens and greens twice a second is a strobe (rule 388).
  // Synthesis: the picture is drawn from the engine's own climate (each tile's mean and how far
  // its warmest and coldest months stand from it, a cosine between them as land.rs takes the
  // year; south of the equator six months on), and the shown season follows the calendar no
  // faster than the eye can: the year's turn is smoothed over a second and a half of play, so a
  // slow clock shows every season in full and the fastest shows a soft breathing about the
  // year's mean. No rule reads any of it.
  const SEASON = { s: null, at: null, px: null, built: 0, of: null, leaf: null, turn: 0 };
  const SEASON_LEAF = { 8: 1, 9: 0.5, 15: 0.45, 7: 0.15 }, SEASON_STRAW = { 10: 1, 11: 0.6, 14: 0.8, 6: 0.45 }, SEASON_FRESH = { 8: 1, 9: 0.7, 10: 1, 6: 0.6, 14: 0.7, 17: 0.6, 11: 0.4, 7: 0.3 };
  let seasonDate = null;   // ?bench: a month (0 to 12) to show the seasons at, in place of the clock's
  const seasonNow = () => { const m = seasonDate !== null ? seasonDate : F ? F.mo + (F.d || 0) / DAYS : 0, a = 2 * Math.PI * m / 12; return [Math.cos(a), Math.sin(a)]; };
  // the shown season moves toward the calendar's, by the play time that passed
  function seasonTurn(ms) {
    const u = seasonNow(); if (!SEASON.s || seasonDate !== null) { SEASON.s = u; return; }
    const k = 1 - Math.exp(-Math.min(500, ms) / 1500); SEASON.s[0] += (u[0] - SEASON.s[0]) * k; SEASON.s[1] += (u[1] - SEASON.s[1]) * k;
  }
  function seasonBuild() {
    const N = W * H, P = nightPos(); glayers([4, 5, 10]); const tm = GR.lay[4], rain = GR.lay[5], amp = GR.lay[10], D = SEASON.px = SEASON.px && SEASON.of === GR ? SEASON.px : new Uint8Array(4 * N);
    const s = SEASON.s, dir = m => { const a = 2 * Math.PI * m / 12; return s[0] * Math.cos(a) + s[1] * Math.sin(a); };
    // how far the north stands toward its warmest month (mid July), its spring, its dry late summer and its autumn
    const warm = dir(6.5), spring = dir(4), dry = dir(7.8), fall = dir(9.7), up = x => Math.max(0, x) ** 1.5;
    // (item 852: a tile is north or south and nothing between, so each of the three takes two values
    // over the whole world; they were worked out again, a power each, for every tile of the land)
    const upFall = [up(-fall), up(fall)], upDry = [up(-dry), up(dry)], upSpring = [up(-spring), up(spring)];
    for (let i = 0, o = 0; i < N; i++, o += 4) {
      const north = P[3 * i] >= 0 ? 1 : -1, a = amp[i], t = tm[i] + a * warm * north, b = GR.g21[i], land = GR.h8[i] > 0, some = Math.min(1, a / 8);
      let sn = 0, tint = 0, kind = 0, fresh = 0;
      if (land && !GR.lake[i]) {
        // snow where the month's mean is under a degree or two, thin where little falls
        sn = Math.max(0, Math.min(1, (1.5 - t) / 5)) * Math.min(1, 0.35 + rain[i] / 400);
        const h = north > 0 ? 1 : 0, lf = (SEASON_LEAF[b] || 0) * upFall[h], st = (SEASON_STRAW[b] || 0) * upDry[h];
        if (lf >= st) { tint = lf * some; kind = 1; } else tint = st * some;
        fresh = (SEASON_FRESH[b] || 0) * upSpring[h] * some;
      } else sn = Math.max(0, Math.min(1, (-2.5 - t) / 5));
      D[o] = 255 * sn; D[o + 1] = 255 * Math.min(1, tint); D[o + 2] = 255 * kind; D[o + 3] = 255 * Math.min(1, fresh);
    }
    SEASON.of = GR; SEASON.at = s.slice(); SEASON.built++; SEASON.turn = performance.now();
  }
  // built again when the shown season has moved a little (about four days of a slow year), a few times a second at most
  function seasonLayer() {
    if (!SEASON.s) SEASON.s = seasonNow();
    if (!timer || seasonDate !== null) SEASON.s = seasonNow();   // (stopped, the map shows the date it stands on)
    const moved = !SEASON.at || SEASON.of !== GR ? 9 : Math.hypot(SEASON.s[0] - SEASON.at[0], SEASON.s[1] - SEASON.at[1]);
    if (moved > 0.03 && (moved > 1 || performance.now() - SEASON.turn > 200)) seasonBuild();
    return SEASON;
  }
  if (BENCH) BENCH.seasonTo = m => { seasonDate = m; SEASON.at = null; drawMap(); };
  if (BENCH) BENCH.season = () => { const D = SEASON.px; let snow = 0, tint = 0, fresh = 0; if (D) for (let o = 0; o < D.length; o += 4) { if (D[o] > 127) snow++; if (D[o + 1] > 60) tint++; if (D[o + 3] > 60) fresh++; } return { built: SEASON.built, s: SEASON.s, snow, tint, fresh }; };
  // ---------- the living map (M8 slice 4): weather (item 75) ----------
  // Raven, 4 Dec: "I want more dynamic weather events". Thesis (the ground prototype): clouds
  // drifting over the map, for atmosphere. Counter (her rule: motion follows change, and
  // "uninteresting things shouldn't draw attention to themselves"): a cloud that does nothing is
  // decoration that draws the eye. Synthesis (gate A's design): the map draws only the engine's
  // weather (`weather.rs`), each system where the engine has it on each day of the week and
  // between the engine's days as the clock runs, so what moves over a region is what is taking
  // its harvest or shutting its roads. Droughts pale the ground and floods widen the rivers; they
  // build over a season and do not move. The layer is a pixel a tile, laid over each copy under
  // the night, and drawn again a few times a second while the clock runs; paused, it holds (rule
  // 388). At the two fast speeds a storm lives a fraction of a second, a flicker that is
  // attention without information, so the moving systems are left out there; the droughts and
  // floods, which last a season, stay. A setting hides it all.
  const WX = { at: -2, j: null, cv: null, img: null, cells: null, cellAt: null, painted: null, np: 0, built: 0, key: "" };
  const WX_COL = [[235, 219, 178], [213, 196, 161], [189, 174, 147], [226, 172, 98], [251, 241, 199]];   // dust a lighter ochre than the desert under it
  const WX_PALE = [222, 200, 140], WX_FLOOD = [69, 133, 136];
  // the sphere's radius in km, as the engine sends it (generator 4's world is larger)
  let R_KM = 6371;
  const WX_FAST = 4;   // the speed from which moving systems are not drawn
  // (item 903, Raven: "weather could move a bit slower and smoother i'd say; at least
  // cosmetically") The systems are shown on a clock of their own, WX.td, that never runs faster
  // than WX_PACE days a second. At the first speed that is the engine's own pace, and the map
  // shows each system where it is. Faster than that the map cannot keep up, so it shows the
  // engine's weather a week at a time, slowed: it plays the week it has (WX.ej) through at that
  // pace, then takes up the week the engine has reached, each fading in and out. What the weather
  // does to harvests, roads and quays is the engine's and is not touched.
  const WX_PACE = 0.9, WX_FADE = 0.7;
  const WXG = 24;      // cells a side of the grid the sphere's tiles are sorted into
  // (item 978: over the height, the warmth or the rock a storm's flecks read as one more figure of the view, so it is shown over the land itself alone)
  const wxOnNow = () => LOOP && wxOn && !!GR && GL === "terrain";
  function wxReset() { WX.ej = null; WX.sky = null; WX.skyOn = false; WX.nsky = 0; Object.assign(WX, { at: -2, j: null, cv: null, img: null, cells: null, cellAt: null, painted: null, np: 0, built: 0, key: "" }); }
  // the engine's week, read again only when it has moved on
  function wxPull() {
    const at = X.weather_at();
    if (at === WX.at) return false;
    WX.at = at; X.weather_json(); WX.j = at < 0 ? null : JSON.parse(outText());
    if (WX.j && WX.j.R) R_KM = WX.j.R;
    return true;
  }
  // the tiles sorted into cells of a grid over the sphere, so the tiles near a point are found
  // without walking the map
  function wxCells() {
    if (WX.cells) return;
    const P = nightPos(), N = W * H, G = WXG, at = new Int32Array(N), count = new Int32Array(G * G * G + 1);
    const cell = v => Math.min(G - 1, Math.max(0, Math.floor((v / 127 + 1) / 2 * G)));
    for (let i = 0; i < N; i++) { const k = (cell(P[3 * i]) * G + cell(P[3 * i + 1])) * G + cell(P[3 * i + 2]); at[i] = k; count[k + 1]++; }
    for (let k = 0; k < G * G * G; k++) count[k + 1] += count[k];
    const fill = count.slice(0, G * G * G), tiles = new Int32Array(N);
    for (let i = 0; i < N; i++) tiles[fill[at[i]]++] = i;
    WX.cells = tiles; WX.cellAt = count;
  }
  // every tile within `chord` of p on the sphere, as f(tile, x, y, z)
  function wxNear(p, chord, f) {
    const G = WXG, P = NIGHT.pos, c2 = chord * chord, lo = v => Math.max(0, Math.floor((v - chord + 1) / 2 * G)), hi = v => Math.min(G - 1, Math.floor((v + chord + 1) / 2 * G));
    for (let a = lo(p[0]); a <= hi(p[0]); a++) for (let b = lo(p[1]); b <= hi(p[1]); b++) for (let c = lo(p[2]); c <= hi(p[2]); c++) {
      const k = (a * G + b) * G + c;
      for (let j = WX.cellAt[k]; j < WX.cellAt[k + 1]; j++) {
        const i = WX.cells[j], x = P[3 * i] / 127, y = P[3 * i + 1] / 127, z = P[3 * i + 2] / 127, dx = x - p[0], dy = y - p[1], dz = z - p[2];
        if (dx * dx + dy * dy + dz * dz <= c2) f(i, x, y, z);
      }
    }
  }
  // value noise, for the texture of a storm (its shape is the engine's; its grain is the page's)
  const wxh = (x, y, z, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 1440662683) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  function wxNoise(x, y, z, s) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), sm = t => t * t * (3 - 2 * t), fx = sm(x - xi), fy = sm(y - yi), fz = sm(z - zi);
    const l = (a, b, t) => a + (b - a) * t, c = (dx, dy, dz) => wxh(xi + dx, yi + dy, zi + dz, s);
    return l(l(l(c(0, 0, 0), c(1, 0, 0), fx), l(c(0, 1, 0), c(1, 1, 0), fx), fy), l(l(c(0, 0, 1), c(1, 0, 1), fx), l(c(0, 1, 1), c(1, 1, 1), fx), fy), fz);
  }
  // the day now, counted as the engine counts it, with the part of the next day the clock has run
  const wxDay = () => ((F.y + 1) * 12 + F.mo) * DAYS + (F.d || 0) + (timer ? Math.max(0, Math.min(0.999, dayDue)) : 0);
  function wxBuild() {
    const j = WX.j; wxCells();
    if (!WX.cv) { WX.cv = document.createElement("canvas"); WX.cv.width = W; WX.cv.height = H; WX.img = WX.cv.getContext("2d").createImageData(W, H); WX.painted = new Int32Array(W * H); }
    const D = WX.img.data, dith = cw < NIGHT_DITHER;
    if (!WX.ej || Math.abs(wxDay() - WX.td) > 60) wxEpisode();
    const T = WX.td, ej = WX.ej, fadeEp = WX.slow ? Math.max(0, Math.min(1, (T - WX.td0) / WX_FADE, (ej.first + ej.days - T) / WX_FADE)) : 1;
    for (let k = 0; k < WX.np; k++) D[4 * WX.painted[k] + 3] = 0;
    WX.np = 0;
    // (item 685) where the ground is lit on the graphics card the moving systems are not painted
    // a flat tile each: their thickness is handed to the light pass (cloud in red, dust in green,
    // blizzard in blue), which draws them as lit cloud with rain, blown dust and driven snow
    const sky = WX.skyOn = GL === "terrain" && SL[0] && !!seaGL();
    if (sky && !WX.sky) { WX.sky = new Uint8Array(4 * W * H); WX.skyAt = new Int32Array(W * H); WX.nsky = 0; }
    if (WX.sky) { for (let k = 0; k < WX.nsky; k++) { const o = 4 * WX.skyAt[k]; WX.sky[o] = WX.sky[o + 1] = WX.sky[o + 2] = WX.sky[o + 3] = 0; } WX.nsky = 0; }
    // far off, a dither of tiles; near, each tile its own even shade (as the night)
    const put = (i, col, a) => {
      if (dith) a = a > GBAYER[(((i / W) | 0) & 3) * 4 + ((i % W) & 3)] * 255 ? Math.max(a, 150) : 0;
      if (a <= 0) return;
      const o = 4 * i; if (D[o + 3] === 0) WX.painted[WX.np++] = i;
      if (a > D[o + 3]) { D[o] = col[0]; D[o + 1] = col[1]; D[o + 2] = col[2]; D[o + 3] = Math.min(255, a); }
    };
    // droughts pale the ground, floods widen the rivers
    for (const [kind, x, y, z, km, depth, now] of j.sp) {
      const p = [x, y, z], chord = 2 * Math.sin(km / R_KM / 2), str = Math.min(1, now * depth / 0.4);
      wxNear(p, chord, (i, qx, qy, qz) => {
        if (world.region[i] < 0) return;
        const d2 = ((qx - p[0]) ** 2 + (qy - p[1]) ** 2 + (qz - p[2]) ** 2) / (chord * chord), fall = 1 - d2;
        if (kind === 5) { put(i, WX_PALE, 120 * str * fall); return; }
        const wet = (GR.riv[i] & 3) >= 1 || GR.lake[i] ? 1 : [0, 1, 2, 3].some(dd => (GR.riv[gnb(i, dd)] & 3) >= 2) ? 0.6 : 0;
        if (wet) put(i, WX_FLOOD, 230 * str * fall * wet);
      });
    }
    // the systems, where the engine has them today and tomorrow, as far between as the day has run
    const before = WX.np;
    if (speed < WX_FAST) for (const [kind, born, life, sev, spin, seed, tr] of ej.s) {
      if (T < born || T >= born + life) continue;
      const t = Math.max(0, Math.min(ej.days, T - ej.first)), k = Math.min(ej.days - 1, Math.floor(t)), f = t - k;
      let p = [0, 1, 2].map(c => tr[3 * k + c] + (tr[3 * k + 3 + c] - tr[3 * k + c]) * f);
      const l = Math.hypot(...p); p = p.map(c => c / l);
      const R = ej.reach[kind], chord = 2 * Math.sin(R / R_KM / 2), cl = Math.hypot(p[1], p[2]) || 1e-6;
      const e = [0, -p[2] / cl, p[1] / cl], n = [p[1] * e[2] - p[2] * e[1], p[2] * e[0] - p[0] * e[2], p[0] * e[1] - p[1] * e[0]];
      const age = T - born, col = WX_COL[kind], str = (0.55 + 0.45 * sev) * Math.min(1, age / 0.8, (born + life - T) / 0.8) * fadeEp;
      wxNear(p, chord, (i, qx, qy, qz) => {
        const ex = (qx * e[0] + qy * e[1] + qz * e[2]) * R_KM, ny = (qx * n[0] + qy * n[1] + qz * n[2]) * R_KM, d = Math.hypot(ex, ny) / R;
        if (d >= 1) return;
        let dens;
        // a cyclone's arms turn about its eye; a front is a long, bent band; the rest are ragged patches
        if (kind === 0) { const arm = Math.sin(Math.atan2(ny, ex) * spin * 2 - Math.log(d + 0.05) * 3.2 - age * 1.5); dens = d < 0.08 ? 0 : (0.55 + 0.45 * arm) * (1 - d) * 1.7; }
        else if (kind === 1) { const along = ny / R, across = ex / R - 0.25 * along * along; dens = Math.exp(-((across / 0.14) ** 2)) * (1 - Math.abs(along)) * (0.5 + 0.8 * wxNoise(ex / 120, ny / 120, age * 0.5, seed)); }
        else dens = (1 - d) * 1.5 * wxNoise(ex / 90, ny / 90, age * 0.6, seed);
        dens *= str;
        if (sky) { if (dens > 0.04) { const o = 4 * i, v = Math.min(255, dens * 190); if (!WX.sky[o + 3]) { WX.sky[o + 3] = 255; WX.skyAt[WX.nsky++] = i; } const c = o + (kind === 3 ? 1 : kind === 4 ? 2 : 0); if (v > WX.sky[c]) WX.sky[c] = v; } }
        else if (dens > 0.12) put(i, col, Math.min(1, (dens - 0.12) / 0.5) * 190 + 30);
      });
    }
    WX.moving = WX.np - before + (sky ? WX.nsky : 0);
    WX.cv.getContext("2d").putImageData(WX.img, 0, 0);
    WX.built++; WX.key = WX.at + "|" + dith + "|" + (speed < WX_FAST) + "|" + sky;
  }
  // take up the week the engine has reached: from its first day when it is to be played slowed, from today otherwise
  function wxEpisode() { WX.ej = WX.j; WX.td = WX.td0 = WX.slow ? WX.j.first : Math.max(WX.j.first, Math.min(WX.j.first + WX.j.days, wxDay())); WX.tl = 0; WX.eps = (WX.eps || 0) + 1; }
  // move the systems' own clock on by the time that has passed, never faster than WX_PACE
  function wxClock(now) {
    const real = DAYS * 1000 / SPEEDS[speed - 1], dt = WX.tl ? Math.min(0.5, (now - WX.tl) / 1000) : 0; WX.tl = now;
    WX.slow = real > WX_PACE * 1.05;
    if (!WX.ej) { wxEpisode(); return; }
    if (!WX.slow) { const T = wxDay(); if (T >= WX.ej.first + WX.ej.days || T < WX.ej.first) wxEpisode(); else WX.td = T; return; }
    WX.td += WX_PACE * dt;
    if (WX.td >= WX.ej.first + WX.ej.days) wxEpisode();
  }
  // laid over the ground in each copy (groundDraw), one pixel a tile, under the night
  function weatherLayer() {
    if (!wxOnNow() || !F) return null;
    const pulled = wxPull();
    if (!WX.j) return null;
    if (pulled || WX.key !== WX.at + "|" + (cw < NIGHT_DITHER) + "|" + (speed < WX_FAST) + "|" + (GL === "terrain" && SL[0] && !!seaGL())) wxBuild();
    return WX.np ? WX.cv : null;
  }
  // the moving systems' thickness for the light pass, or null where they are painted flat or hidden
  const skyLayer = () => wxOnNow() && F && WX.j && WX.skyOn && WX.sky ? WX.sky : null;
  // while the clock runs, the weather moves on a few times a second; paused, nothing is drawn
  setInterval(() => {
    if (!timer || !wxOnNow() || !F || document.hidden) return;
    wxPull(); if (!WX.j) return;
    if (speed >= WX_FAST && WX.key.startsWith(WX.at + "|" + (cw < NIGHT_DITHER) + "|false")) return;
    wxClock(performance.now()); wxBuild(); mapWithBeat();
  }, 150);
  // what the weather has cost a region's harvest in its year, and what it does to its roads and
  // its quays this week, for the ground box of the region's page; nothing when it has cost little
  const WX_NAMES = ["cyclones", "fronts", "storm cells", "dust", "blizzards", "drought", "floods"];
  function weatherLine(r) {
    if (!wxOnNow() || !F) return "";
    wxPull(); const j = WX.j;
    if (!j || !j.lost[r]) return "";
    const l = j.lost[r], all = l.reduce((a, b) => a + b, 0), pc = x => Math.round(x * 100) + "%";
    const parts = l.map((x, k) => [x, k]).filter(([x]) => x >= 0.005).sort((a, b) => b[0] - a[0]).map(([x, k]) => WX_NAMES[k] + " " + pc(x));
    const shut = [[j.rd[r], "roads"], [j.ln[r], "sea lanes"]].filter(([x]) => x < 0.8).map(([x, w]) => "its " + w + " " + pc(1 - x) + " shut");
    if (all < 0.005 && !shut.length) return "";
    return '<div class="muted wxline">' + (all >= 0.005 ? "This year the weather has cost <b>" + pc(all) + "</b> of the harvest: " + parts.join(", ") + "." : "") + (shut.length ? " This week " + shut.join(" and ") + "." : "") + "</div>";
  }
  // ?bench: open a region's page
  if (BENCH) BENCH.selectRegion = r => { sel = r; X.frame_json(sel); F.sel = read().sel; subSel.region = "overview"; showTab("region"); };
  // ?bench: the tile under each system living now, as [kind, tile]
  if (BENCH) BENCH.weatherTiles = () => {
    const j = WX.j, T = wxDay(), P = nightPos(), out = [];
    if (!j) return out;
    for (const [kind, born, life, , , , tr] of j.s) {
      if (T < born || T >= born + life) continue;
      const k = Math.min(j.days, Math.floor(Math.max(0, T - j.first))), q = [tr[3 * k], tr[3 * k + 1], tr[3 * k + 2]];
      let best = -2, bi = 0; for (let i = 0; i < W * H; i++) { const d = P[3 * i] * q[0] + P[3 * i + 1] * q[1] + P[3 * i + 2] * q[2]; if (d > best) { best = d; bi = i; } }
      out.push([kind, bi]);
    }
    return out;
  };
  // ?bench: what the weather holds and has drawn, for tools/page/weather.js
  if (BENCH) BENCH.weather = () => { if (wxOnNow() && F) wxPull(); const j = WX.j; return { td: WX.td, day: F ? wxDay() : 0, slow: !!WX.slow, eps: WX.eps || 0, on: wxOnNow(), at: WX.at, systems: j ? j.s.length : 0, kinds: j ? j.s.map(s => s[0]) : [], spells: j ? j.sp.map(s => [s[0], s[6]]) : [], built: WX.built, painted: WX.np, moving: WX.moving || 0, lost: j ? j.lost : null, grain: j ? j.gr : null, day: F ? wxDay() : 0, first: j ? j.first : 0 }; };

  // ---------- the living map (M8 slice 4): towns and armies (items 398, 399) ----------
  // Raven, 4 Dec: "more visual detail on zoom, visual representations of standing armies".
  // Thesis: draw what the engine counts, where it stands: a town wherever people live, a banner
  // wherever a realm keeps its arms. Counter: the engine keeps a region's people as one number
  // and a realm's arms as another; it places no town and moves no regiment, and a map that drew
  // towns and columns the engine does not have would tell the player something false (and a
  // field of banners at every zoom drowns the borders). Synthesis (the zoom table gate A
  // approved): the places are the ground's, the counts are the engine's. Each region keeps its
  // best-placed tiles, by fertile soil, a river and the coast, spaced apart, found once a world;
  // it shows a town for every TOWN_PEOPLE of its people, each smaller than the last as towns
  // are, so a region that grows gains towns and one that starves loses them. A realm's strength
  // stands at its seat in peace and goes to its fronts in war, split among them; it is shown,
  // never ordered (the player declares wars and makes peace, and does not move units), and it
  // moves only when the engine's war moves it. Nothing shows when the map is drawn whole: towns
  // and banners come in as the map is zoomed, houses and the strength in pips nearer still.
  const LIV = { sites: null, F: null, towns: null, armies: null, drawn: [0, 0, 0, 0] };   // drawn: towns, banners, seats' towns, buildings (for the page test)
  const TOWN_APART = 0.052;    // chord on the unit sphere between two towns of a region: about 330 km
  const TOWN_MAX = 10;         // places kept a region
  const TOWN_PEOPLE = 3000;    // a town for every so many of a region's people
  const TOWN_HOUSE = 600;      // a house drawn for each doubling of a town's people past this
  const ARMY_PIP = 5000;       // the strength in arms a pip stands for (a realm holds from about 1,000 to 130,000)
  const ARMY_PIPS = 20;        // pips a banner shows at most, in rows of five
  const ARMY_FRONTS = 4;       // fronts a realm's strength is shown at, at most
  // CSS pixels a tile at which each comes in: towns as blocks, houses, banners, a banner's pips
  const TOWN_NEAR = 4, HOUSES_NEAR = 14, ARMY_NEAR = 3, PIPS_NEAR = 8;
  // each order's roofs, from the prototype; walls of the land's own clay and timber
  // The map's pictures take their colours from the pack (the art direction's note on 0.129: a
  // colour baked in cannot be repainted by another palette). `spPal()` mixes them from the
  // pack's own once a theme, and empties the kept pictures when the theme changes.
  var ROOF, WALL, SPAL, SPAL_LIFT, SIGN_PAL, INK, INKS, LIT, FIRE, spTheme = null;
  function spPal() {
    if (spTheme === theme) return; spTheme = theme;
    const pk = n => hex(C(n)), mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
    const fg = pk("fg"), dim = pk("dim"), line = pk("line"), line2 = pk("line2"), panel = pk("panel"), gray = pk("gray"), faint = pk("faint");
    WALL = mix(fg, dim, 0.35); INK = pk("bg"); INKS = "rgb(" + INK.join(",") + ")"; LIT = pk("yellow"); FIRE = pk("orange");
    ROOF = [mix(pk("orange"), line, 0.5), mix(pk("blue"), line, 0.4), mix(pk("red"), line, 0.5), mix(pk("purple"), line, 0.5), mix(gray, line, 0.4)];
    const stone = mix(gray, dim, 0.5);
    SPAL = { W: WALL, D: line, G: stone, O: FIRE, K: panel, E: mix(pk("orange"), line, 0.7), F: mix(pk("yellow"), line, 0.35), C: pk("blue"), P: pk("red") };
    SPAL_LIFT = { D: mix(line, dim, 0.45), K: mix(panel, dim, 0.4), E: mix(SPAL.E, dim, 0.35) };
    SIGN_PAL = { S: dim, D: line, r: pk("red"), C: line2, M: faint, P: fg, F: pk("red"), R: ROOF[2], W: WALL, T: ROOF[3], G: stone };
    WAY.sprites.clear();
  }
  function livingReset() { SEASON.s = null; SEASON.at = null; nightReset(); wayReset(); wxReset(); tradeReset(); movesReset(); Object.assign(LIV, { sites: null, F: null, towns: null, armies: null }); }
  const chord = (P, a, b) => Math.hypot(P[3 * a] - P[3 * b], P[3 * a + 1] - P[3 * b + 1], P[3 * a + 2] - P[3 * b + 2]) / 127;
  // each region's places, best first: its seat, then the land a town would grow on
  function townSites() {
    if (LIV.sites) return LIV.sites;
    const P = nightPos(), N = W * H, by = world.regions.map(() => []);
    for (let i = 0; i < N; i++) {
      const r = world.region[i]; if (r < 0 || GR.lake[i] || GR.h8[i] <= 0) continue;
      let coast = 0; for (let d = 0; d < 4; d++) if (GR.h8[gnb(i, d)] <= 0) coast = 1;
      const h = GR.h8[i] / 120, s = GR.fert[i] / 255 + 0.15 * Math.min(2, GR.riv[i] & 3) + 0.25 * coast - 0.8 * Math.max(0, h - 0.35) + 0.15 * ghash(i, 17);
      by[r].push([s, i]);
    }
    return (LIV.sites = by.map((list, r) => {
      const [cx, cy] = world.regions[r].cap, out = [cy * W + cx];
      list.sort((a, b) => b[0] - a[0]);
      for (const [, i] of list) { if (out.length >= TOWN_MAX) break; if (out.every(t => chord(P, t, i) > TOWN_APART)) out.push(i); }
      return out;
    }));
  }
  // the towns and banners of this frame: [tile, houses, order, seat] and [tile, strength, polity]
  function livingNow() {
    if (LIV.F === F) return;
    // the ways are found while the page is idle, before the map is zoomed far enough to need them
    // (about a tenth of a second, once a world)
    if (!WAY.trees && !WAY.idle && LOOP) { WAY.idle = 1; (window.requestIdleCallback || setTimeout)(() => { WAY.idle = 0; if (GR && started) wayFind(); }); }
    LIV.F = F; const sites = townSites(), P = NIGHT.pos;
    LIV.towns = [];
    world.regions.forEach((g, r) => {
      const s = F.r[r]; if (!s) return;
      const pop = s[2], n = Math.max(1, Math.min(sites[r].length, Math.round(pop / TOWN_PEOPLE)));
      // a region's towns as towns are, each smaller than the one before (the k-th about 1/k of the first)
      let hn = 0; for (let k = 1; k <= n; k++) hn += 1 / k;
      for (let k = 0; k < n; k++) {
        const people = pop / hn / (k + 1), houses = Math.max(1, Math.min(6, Math.round(Math.log2(1 + people / TOWN_HOUSE))));
        LIV.towns.push([sites[r][k], houses, s[0], k === 0]);
      }
    });
    // each realm's fronts: its own regions on a war's line, each with the enemy region it faces
    const fronts = new Map();
    for (const w of F.wars || []) for (const [ra, rb] of w.fronts || []) for (const [m, t] of [[ra, rb], [rb, ra]]) {
      const p = F.r[m] && F.r[m][1]; if (p == null || p < 0) continue;
      let f = fronts.get(p); if (!f) fronts.set(p, f = new Map());
      if (!f.has(m)) f.set(m, t);
    }
    LIV.armies = [];
    (F.mil || []).forEach((m, p) => {
      const seat = (F.pseat || [])[p]; if (!(m > 0) || seat == null || seat < 0) return;
      const f = [...(fronts.get(p) || new Map()).entries()].slice(0, ARMY_FRONTS);
      if (!f.length) { LIV.armies.push([sites[seat][0], m, p]); return; }
      // at a front, the region's place nearest the enemy's seat
      for (const [mine, theirs] of f) {
        const [tx, ty] = world.regions[theirs].cap, aim = ty * W + tx;
        let best = sites[mine][0], bd = 9;
        for (const i of sites[mine]) { const d = chord(P, i, aim); if (d < bd) { bd = d; best = i; } }
        LIV.armies.push([best, m / f.length, p]);
      }
    });
  }
  // how far into the night a tile lies (below 0 is night), or 1 with no night drawn
  function livingDark(sun, i) { const P = NIGHT.pos; return sun && P ? (P[3 * i] * sun[0] + P[3 * i + 1] * sun[1] + P[3 * i + 2] * sun[2]) / 127 : 1; }
  const rgbs = (c, k) => "rgb(" + Math.round(c[0] * k) + "," + Math.round(c[1] * k) + "," + Math.round(c[2] * k) + ")";
  // a drawing unit as the works' signs take it (10-map.js workMarks), so a town stands beside a
  // mine at the same scale
  const livUnit = () => Math.max(1, Math.round(markCell() / 3.2));
  // where a town's houses stand round its middle, in units, and how far the town reaches up
  const TOWN_UP = 3;
  // how far the town standing on a tile reaches from its middle as it was last drawn, in units:
  // up and to each side (what stands over or beside a town keeps clear of it)
  const townUp = i => Math.max(TOWN_UP, ((LIV.reach && LIV.reach.get(i)) || [0, 0, 0])[2]);
  const townSide = i => Math.max(TOWN_UP, ...((LIV.reach && LIV.reach.get(i)) || [0, 0]).slice(0, 2));
  const townDown = i => Math.max(4, ((LIV.reach && LIV.reach.get(i)) || [0, 0, 0, 0])[3]);
  // the towns, under the borders: a few houses, as many as the town's people, under each
  // order's roofs; the seat's town only once its houses can be told apart (before that the
  // seat's own mark stands there), with the order's mark among them: the lords' keep, capital's
  // stack, the councils' hall, the Directorate's tower. By night the walls darken and a window
  // shows in each house.
  // Crowded towns (art slice 8, item 465; Raven, 9 Dec: buildings "cluster on the map and z-fight
  // a little, or ... look a little busy"). Every picture in a town stands on a cell of one 2:1
  // lattice, one picture a cell, and the town is drawn from its back row to its front, so nothing
  // is drawn over what stands in front of it. A town's works grow up, not out: each kind is one
  // block, a wall course taller for each more mark of it (three at most). Zoomed out a town shows
  // only its biggest works (or one house), and its houses come in as the zoom rises.
  //
  // Blocks and lanes (item 732; Raven, 22 Dec: "you see how the buildings kinda clump together and
  // z fight? make them play nicer isometrically"). The lattice's cells were smaller than the
  // pictures standing on them (a house is a cell and a third wide, a works two and two thirds), so
  // neighbours shared ground and each drew over part of the next; two towns close together, and a
  // mine beside a town, were drawn whole one after the other whatever stood in front. Now every
  // picture has ground of its own, as wide and as deep as it is drawn: a town is rows of buildings
  // along the pictures' own near edge, a lane between neighbours in a row and a lane between rows.
  // A row fills from its middle outward, right then left, and the rows fill in turn, so a town
  // that gains a house keeps every building where it stood. And everything built (every town's
  // pictures and the mines and fuel works on the land) is drawn in one pass from the back of the
  // screen to the front, by where the middle of its ground lies.
  //
  // Whose ground (the same item, Raven on the first pictures: "its a lot better spaced out like
  // that, but if you look close, two buildings are still fighting"). Rows kept a town's own
  // buildings apart, but two towns of neighbouring regions can stand a tile or two apart, and a
  // mine can stand beside a town, and each was laid out as if alone. So all of it is laid out
  // together on one sheet, in the pixels each picture is drawn with (so it holds at every size):
  // the works on the land first, then the seats' towns, then the rest. A picture whose ground is
  // taken, or closer than half a lane to ground that is, leaves that place empty and takes the
  // next of its town's; one with nowhere left is not drawn. The sheet is made once for a frame of
  // the engine at a zoom, whatever part of the map is in view, so nothing moves under a drag.
  // (The sheet is the flat map's. On the globe a town far from the middle is drawn closer to its
  // neighbour than the sheet has it.)
  const TOWN_ROWS = [0, 1, -1, 0, 1, -1, 0, 2, -2, 1, -1, 2, -2, 0, 1, -1, 2, -2];   // the row each picture in turn joins
  const TOWN_LANE = 1.4, TOWN_ROW = 4;   // in units: the lane between two neighbours in a row, and from one row's near edge to the next
  const TOWN_TRIES = 10;                 // places a picture tries before it is left out
  // a picture's ground as it is drawn, from its near left corner: along the near edge (across w,
  // down w / 2) and back (across d, up d / 2)
  const picGround = pc => [pc.fw, pc.width - pc.fw - 2];
  // the sheet: ground taken, as [a0, a1, b0, b1] along the two ground axes (a point x, y on the
  // screen lies at a = y + x / 2, b = y - x / 2), kept by squares so a look-up reads its neighbours only
  function sheetNew() { return { m: new Map(), n: 0 }; }
  const SHEET_SQ = 64;
  function sheetEach(R, f) { for (let qa = Math.floor(R[0] / SHEET_SQ) - 1; qa <= Math.floor(R[1] / SHEET_SQ) + 1; qa++) for (let qb = Math.floor(R[2] / SHEET_SQ) - 1; qb <= Math.floor(R[3] / SHEET_SQ) + 1; qb++) if (f(qa + ":" + qb)) return true; return false; }
  const sheetFree = (S, R, gap) => !sheetEach(R, k => (S.m.get(k) || []).some(o => R[0] < o[1] + gap && o[0] < R[1] + gap && R[2] < o[3] + gap && o[2] < R[3] + gap));
  function sheetTake(S, R) { S.n++; sheetEach(R, k => { let l = S.m.get(k); if (!l) S.m.set(k, l = []); l.push(R); return false; }); }
  // the ground of a picture whose near left corner stands at x, y on the sheet
  const groundAt = (x, y, [w, d]) => [y + x / 2, y + x / 2 + w, y - x / 2 - d, y - x / 2];
  // a town's pictures in their rows: each [item, x, y, row, place along the row] from the town's
  // middle, in pixels (lane and row: the lane between neighbours and the step from row to row;
  // up: how far below the town's middle its middle row's near edge lies). A row fills from its middle outward, right then left, and the rows fill in
  // turn (TOWN_ROWS), so a picture added last moves none before it. `free` says whether ground
  // may be taken: a place that may not stays empty, and the picture tries the next.
  function townPlan(list, lane, row, up, free) {
    const rows = new Map(), out = []; let j = 0;
    for (const it of list) {
      const [w] = it.g;
      for (let t = 0; t < TOWN_TRIES; t++, j++) {
        const r = TOWN_ROWS[j % TOWN_ROWS.length];
        let R = rows.get(r), a;
        if (!R) { rows.set(r, R = { lo: -(w >> 1), hi: -(w >> 1) + w, n: 0 }); a = R.lo; }
        else if (R.n % 2) { a = R.hi + lane; R.hi = a + w; } else { a = R.lo - lane - w; R.lo = a; }
        R.n++;
        const x = a - r * row, y = Math.round(a / 2 + r * row / 2) + up;
        if (!free || free(x, y, it.g, it)) { out.push([it, x, y, r, a]); j++; break; }
      }
    }
    return out;
  }
  // everything built, laid out on the sheet: for each town its pictures, and the works on the land
  function builtPlan(near, works) {
    livingNow();
    // (item 901: a turned copy of the plane lays its towns out turned, as it is seen on the flat map.
    // On a projected map every mark is righted wherever its copy lies, and which copy a town is
    // drawn from changes as the view moves, so there one layout serves every copy and a town
    // keeps its buildings where they stand.)
    const mc = markCell(), turned = FLIP && !pjOn(), shops = works ? shopsNow() : null, fwd = turned ? -1 : 1;
    const u = livUnit(), p = Math.max(1, Math.round(u / 2)), pl = Math.max(1, p - 1), lane = Math.max(2, Math.round(TOWN_LANE * u)), row = Math.round(TOWN_ROW * u), gap = Math.max(1, lane >> 1);
    const key = [near, works, turned, u, mc, WAY.shopKey, works ? F.lv.map(l => l ? l[1] + "." + l[2] : "").join(",") : ""].join("|");
    // (item 851: the plan was kept for one reading of the world only, and the world is read again at
    // every beat, so every town was laid out again five times a second at the top speed. It is kept
    // now for as long as what it is laid out from stands: the works ordered, the towns with their
    // houses and orders, and each region's order.)
    const sig = (F.wk || []).map(w => w[0] + ":" + w[1]).join(",") + "|" + LIV.towns.map(t => t.join(":")).join(",") + "|" + F.r.map(r => r ? r[0] : "-").join("");
    if (LIV.lay && LIV.lay.w === world && LIV.lay.sig === sig && LIV.lay.key === key) { LIV.lay.F = F; LIV.kept = (LIV.kept || 0) + 1; return LIV.lay; }
    const S = sheetNew(), at = i => [fwd * (i % W + 0.5) * mc, fwd * (((i / W) | 0) + 0.5) * mc];
    let passed = 0;   // places left empty because the ground was another's
    const take = (X, Y) => (x, y, g) => { const R = groundAt(X + x, Y + y, g); if (!sheetFree(S, R, gap)) { passed++; return false; } sheetTake(S, R); return true; };
    // first the realms' works going up or standing (10-map.js workMarks: the signs of what was
    // ordered built, each at its own cell), since those say where a thing is; then the works on
    // the land, each at its tile; one whose ground is another's stands a little along
    // (a picture's size is the same by day and by night, so the day's is measured)
    const land = [], signs = [], spx = Math.max(1, Math.round(mc / 6.4));
    (F.wk || []).forEach((w, n) => {
      if (!WORK_SIGN[w[1]]) return;
      const c = workSprite(w[1], 5, false, spx, false), g = picGround(c), [X, Y] = at(w[0]), free = take(X, Y);
      for (const [da, db] of [[0, 0], [g[0] + lane, 0], [-g[0] - lane, 0], [0, g[1] + lane], [0, -g[1] - lane], [g[0] + lane, g[1] + lane], [-g[0] - lane, -g[1] - lane]]) { const lx = da - db - Math.round(c.fw / 2), ly = Math.round((da + db) / 2) + Math.round(2.5 * spx); if (free(lx, ly, g)) { signs.push([n, lx, ly]); break; } }
    });
    if (works) { const marks = markSites(), c = sprite(1, pl, 0, false), g = picGround(c), SHIFT = [[0, 0], [g[0] + lane, 0], [-g[0] - lane, 0], [0, g[1] + lane], [0, -g[1] - lane]]; world.regions.forEach((_, r) => {
      const l = F.lv[r]; if (!l || !F.r[r]) return;
      for (let k = 0; k < 2; k++) { const n = Math.min(marks[r][k].length, Math.ceil(l[1 + k] / MARK_PER)); for (let j = 0; j < n; j++) {
        const i = marks[r][k][j], [X, Y] = at(i), free = take(X, Y);
        // (drawn with the middle of its picture over the tile's: its near left corner stands left of and below that)
        for (const [da, db] of SHIFT) { const dx = da - db, dy = Math.round((da + db) / 2), lx = dx - Math.round(c.width / 2) + c.ax, ly = dy + Math.round(0.5 * u) - c.height + c.ay; if (free(lx, ly, g)) { land.push([i, 1 + k, F.r[r][0], lx, ly, !!(da || db)]); break; } }
      } }
    }); }
    // the towns: the seats' first, then the rest in their own order
    const towns = LIV.towns.map(() => null), order = LIV.towns.map((t, n) => n).sort((a, b) => LIV.towns[b][3] - LIV.towns[a][3] || a - b);
    for (const n of order) {
      const [i, houses, mode, seat] = LIV.towns[n]; if (seat && !near) continue;
      // this town's works, one block a kind, in the kinds' own order (so a works that grows keeps its place)
      const kinds = new Map(); if (shops) for (const k of shops[n]) kinds.set(k, (kinds.get(k) || 0) + 1);
      const blocks = [...kinds.entries()].sort((a, b) => a[0] - b[0]);
      // what stands, in the order it takes its ground: the seat's mark in the middle, the works
      // round it, then the houses, so a town that gains a house only adds one at its edge
      const pics = [];
      const hg = picGround(housePic(mode, u, false)), wg = (k, c) => picGround(shopPic(k, p, mode, false, c));
      if (seat && mode < 4) pics.push({ q: ["sign"], g: picGround(signPic(mode, u, 1, false)) });
      if (near) { for (const [k, c] of blocks) pics.push({ q: ["works", k, c], g: wg(k, c) }); for (let h = 0; h < Math.min(6, houses); h++) pics.push({ q: ["house"], g: hg }); }
      else if (blocks.length) { const top = blocks.slice().sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]; pics.push({ q: ["works", top[0], top[1]], g: wg(top[0], top[1]) }); }
      else pics.push({ q: ["house"], g: hg });
      // (item 900; Raven, 23 Dec: "some of my city's buildings appear on the sea". A place whose
      // ground's middle lies on water, the sea's or a lake's, is not taken: the picture tries the
      // town's next place, as it does where the ground is another's. The seat's own mark stays.)
      const [X, Y] = at(i), free = take(X, Y), inv = pjOn() ? pjMarkTiles(i) : (mx, my) => [fwd * mx / cw, fwd * my / chh], x0 = i % W + 0.5, y0 = ((i / W) | 0) + 0.5;
      const dry = (x, y, g, it) => { if (!inv || it.q[0] === "sign") return true; const t = inv(x + (g[0] + g[1]) / 2, y + (g[0] - g[1]) / 4), j = planeTile(x0 + t[0], y0 + t[1]); return GR.h8[j] > 0 && !GR.lake[j]; };
      towns[n] = townPlan(pics, lane, row, u, (x, y, g, it) => dry(x, y, g, it) && free(x, y, g));
    }
    LIV.laid = (LIV.laid || 0) + 1;
    return (LIV.lay = { F, w: world, sig, key, towns, land, signs, spx, taken: S.n, passed });
  }
  // everything built is queued here and drawn in one pass, back to front (livingWorks ends it)
  const builtPut = (key, cx, cy, pad, draw, what) => LIV.queue.push([key, LIV.queue.length, cx, cy, pad, draw, what]);
  function builtDraw(ctx) {
    const q = LIV.queue || []; LIV.queue = [];
    q.sort((A, B) => A[0] - B[0] || A[1] - B[1]);
    if (BENCH) LIV.passed = q.map(x => [x[0], x[6] || ""]);
    for (const [, , cx, cy, pad, draw] of q) upright(ctx, cx, cy, draw, pad);
  }
  function livingTowns(ctx) {
    LIV.queue = []; LIV.plan = [];
    // (how far each town reaches is kept until the first town of a new drawing: on a projected map the names are lettered before the towns are stamped, and keep off the reach they had)
    if (LIV.reachOld || !LIV.reach) { LIV.reach = new Map(); LIV.reachOld = false; }
    if (markCell() < TOWN_NEAR || !GR) return;
    const u = livUnit(), near = markCell() >= HOUSES_NEAR, works = markCell() >= BUILD_NEAR && !!F.lv, p = Math.max(1, Math.round(u / 2));
    const lay = builtPlan(near, works), sun = nightOn() && NIGHT.phase !== null ? sunDir() : null, fwd = FLIP ? -1 : 1;
    LIV.towns.forEach(([i, houses, mode, seat], n) => {
      const plan = lay.towns[n]; if (!plan) return;
      const x = i % W, y = (i / W) | 0, cx = x * cw + cw / 2, cy = y * chh + chh / 2;
      if (!BENCH && !seen(cx, cy, 24 * u)) return;
      const night = livingDark(sun, i) < -0.04, k = night ? 0.42 : 1;
      const set = plan.map(([it, xu, yu, r, a]) => { const q = it.q, pc = q[0] === "sign" ? signPic(mode, u, k, night) : q[0] === "house" ? housePic(mode, u, night) : shopPic(q[1], p, mode, night, q[2]); return [q, pc, xu, yu, r, a]; });
      // the trodden ground of each row, under everything: the row's own length and depth and half
      // a lane round it, so the lanes between rows and between neighbours read as lanes
      if (near && set.length > 1) {
        const rows = new Map(), e = Math.round(TOWN_LANE * u / 2), step = Math.round(TOWN_ROW * u);
        for (const [, pc, lx, , r] of set) { const g = picGround(pc), a0 = lx + r * step, R = rows.get(r) || [a0, a0, 0]; R[0] = Math.min(R[0], a0); R[1] = Math.max(R[1], a0 + g[0]); R[2] = Math.max(R[2], g[1]); rows.set(r, R); }
        const at = (a, b) => [Math.round(a - b), Math.round((a + b) / 2) + u];
        builtPut(-1e9, cx, cy, 24 * u, () => {
          ctx.fillStyle = night ? "rgba(20,18,16,0.4)" : "rgba(58,46,34,0.42)";
          for (const [r, [lo, hi, d]] of rows) {
            const b0 = r * step + e, b1 = r * step - d - e; ctx.beginPath();
            [[lo - e, b0], [hi + e, b0], [hi + e, b1], [lo - e, b1]].forEach(([a, b], m) => { const [X, Y] = at(a, b); m ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); });
            ctx.closePath(); ctx.fill();
          }
        });
      }
      let first = true;
      for (const [q, pc, lx, ly, r, a] of set) {
        const g = picGround(pc), mx = lx + (g[0] + g[1]) / 2, my = ly + (g[0] - g[1]) / 4;
        if (near) { const R = LIV.reach.get(i) || [0, 0, 0, 0]; R[0] = Math.max(R[0], -lx / u); R[1] = Math.max(R[1], (lx + pc.width) / u); R[2] = Math.max(R[2], (pc.ay - ly) / u); R[3] = Math.max(R[3], (ly + pc.height - pc.ay) / u); LIV.reach.set(i, R); }
        const ruin = mode === 4 && q[0] === "house", head = first; first = false;
        const one = c2 => {
          if (ruin) { c2.fillStyle = rgbs(SPAL.G, k * 0.6); c2.fillRect(lx, ly - Math.round(u / 2), Math.round(1.4 * u), Math.round(u / 2)); return; }
          c2.drawImage(pc, lx - pc.ax, ly - pc.ay);
        };
        // each picture kept with where it stands, so what passes behind it can be covered
        picPut(cx, cy, picBox(pc, lx, ly), my, one);
        // (?bench: the ground as drawn: its near left corner on the screen, its width and depth)
        if (BENCH) LIV.plan.push([n, q[0], r, a, g[0], g[1], fwd * cx + lx, fwd * cy + ly, i]);
        builtPut(fwd * cy + my, cx, cy, 24 * u, () => { if (head) { LIV.drawn[0]++; if (seat) LIV.drawn[2]++; } if (q[0] === "works") LIV.drawn[3]++; one(ctx); }, "town");
      }
    });
    // the realms' works going up or standing, in the same pass (a work going up rises out of its
    // scaffold, a row of its sign for every fifth of its months done: item 63)
    for (const [n, lx, ly] of lay.signs) {
      const [cell, kind, built, reg, done] = F.wk[n], cx = (cell % W + 0.5) * cw, cy = (((cell / W) | 0) + 0.5) * chh; if (!BENCH && !seen(cx, cy, 24 * u)) continue;
      const mine = !!(F.r[reg] && F.r[reg][14]), k = built ? 5 : Math.min(4, Math.floor((done || 0) * 5)), pic = workSprite(kind, k, mine, lay.spx, !!sun && livingDark(sun, cell) < -0.04), g = picGround(pic), my = ly + (g[0] - g[1]) / 4;
      const one = c2 => { c2.globalAlpha = built ? (mine ? 1 : 0.75) : 0.8; c2.drawImage(pic, lx - pic.ax, ly - pic.ay); c2.globalAlpha = 1; };
      picPut(cx, cy, picBox(pic, lx, ly), my, one);
      if (BENCH) LIV.plan.push([-2, "sign", 0, 0, g[0], g[1], fwd * cx + lx, fwd * cy + ly, cell]);
      builtPut(fwd * cy + my, cx, cy, 24 * u, () => one(ctx), "sign");
    }
  }
  // Carts, people, pickets, the houses of debate and the banners are drawn on the layers over the
  // map, so on their own they would show over a building they stand behind (art slice 8's gap for
  // the carts, item 733 for the rest). Thesis: one order for everything that stands, so all of it
  // belongs in the buildings' own pass. Counter: the buildings are drawn when the map changes and
  // the people twenty times a second, and one pass for both would draw every town at the people's
  // pace. Synthesis: the pass stays, and keeps where each of its pictures stands. Whatever is
  // drawn over it is sorted by its foot, and each picture that stands in front of something it
  // overlaps is drawn again in its turn (with the pictures in front of that one, so a town never
  // comes out of its own order).
  // A box is as the copy is seen, from the foot's own tile: left, top, right, bottom.
  const picBox = (pc, lx, ly) => [lx - pc.ax, ly - pc.ay, lx - pc.ax + pc.width, ly - pc.ay + pc.height];
  const standing = (cx, cy, b, foot, draw) => { const k = FLIP ? -1 : 1; return { x0: k * cx + b[0], y0: k * cy + b[1], x1: k * cx + b[2], y1: k * cy + b[3], foot: k * cy + foot, draw }; };
  // the pictures kept: one list for the upright copies of the world and one for the turned
  // (`picSum` tells one drawing's pictures from another's: the movers are drawn anew when the map under them has changed, paused or not)
  function picsNew() { LIV.pics = [[], []]; LIV.picSum = sel | 0; for (const l of LIV.pics) { l.has = new Set(); l.sq = new Map(); } LIV.reachOld = true; }
  const PIC_SQ = 96;
  function picSquares(q, f) { for (let x = Math.floor(q.x0 / PIC_SQ); x <= Math.floor(q.x1 / PIC_SQ); x++) for (let y = Math.floor(q.y0 / PIC_SQ); y <= Math.floor(q.y1 / PIC_SQ); y++) f(x * 100003 + y); }
  // (`flat`: a mark that is laid on the map and not stood up on it. A seat's mark and a cause's are kept
  // with a foot in front of everything: a town drawn again must not hide the news over it.)
  const PIC_NEWS = 1e9;
  function picPut(cx, cy, box, foot, draw, flat) {
    const l = LIV.pics[FLIP ? 1 : 0], q = standing(cx, cy, box, foot, flat ? draw : c => upright(c, cx, cy, () => draw(c), 400)), key = [q.x0, q.y0, q.x1, q.y1, foot].join();
    if (l.has.has(key)) return;   // (seen in two copies of the world, it is still one picture)
    l.has.add(key); q.n = l.length; l.push(q); LIV.picSum = Math.imul(LIV.picSum ^ Math.round(q.x0 * 8), 16777619) ^ Math.round(q.foot * 8);
    picSquares(q, k => { const a = l.sq.get(k); if (a) a.push(q); else l.sq.set(k, [q]); });
  }
  // `things` (from `standing`) drawn back to front, behind every picture that stands in front of them
  function standDraw(ctx, things, what) {
    if (BENCH) (LIV.stood = LIV.stood || {})[what] = [];
    if (!things.length) return;
    const l = LIV.pics && LIV.pics[FLIP ? 1 : 0], hit = new Set();
    const cover = t => picSquares(t, k => { for (const q of l.sq.get(k) || []) if ((q.foot > t.foot || q.foot === t.foot && q.n > t.n) && !hit.has(q) && q.x0 < t.x1 && q.x1 > t.x0 && q.y0 < t.y1 && q.y1 > t.y0) hit.add(q); });
    if (l && l.length) { things.forEach(cover); hit.forEach(cover); }   // (a set walked while it grows walks what is added)
    const all = things.concat([...hit]).sort((A, B) => A.foot - B.foot || (A.n === undefined ? -1 : A.n) - (B.n === undefined ? -1 : B.n));
    if (BENCH) LIV.stood[what] = all.map(q => [q.n === undefined ? q.what || what : "", q.foot, q.x0, q.y0, q.x1, q.y1]);
    for (const q of all) q.draw(ctx);
  }
  // a town's works of one kind as one block, a wall course taller for each mark more (three at most)
  function shopPic(kind, p, mode, night, count) {
    const extra = Math.min(3, Math.max(0, (count || 1) - 1)), key = "shop|" + kind + "|" + p + "|" + mode + "|" + night + "|" + extra; let c = WAY.sprites.get(key); if (c) return c;
    const S8 = SPRITE[kind], rows = S8.slice(0, -1).concat(Array(extra).fill(S8[S8.length - 2]), [S8[S8.length - 1]]), k = night ? 0.42 : 1, roof = ROOF[mode] || ROOF[4];
    const kk = c3 => c3.map(v => Math.round(v * k));
    c = isoPic(rows, ch => ch === "N" ? (night ? LIT : kk(SPAL.D)) : ch === "O" ? FIRE : kk(ch === "R" ? roof : SPAL[ch]), p, 3);
    WAY.sprites.set(key, c); return c;
  }
  // a house as a block: the order's roof over the land's ivory walls, a lit window by night
  function housePic(mode, u, night) {
    const p = Math.max(1, Math.round(2 * u / 3)), key = "house|" + mode + "|" + p + "|" + night; let c = WAY.sprites.get(key); if (c) return c;
    const k = night ? 0.42 : 1, roof = ROOF[mode] || ROOF[4], kk = c3 => c3.map(v => Math.round(v * k));
    c = isoPic(["RRR", "WWW", "WNW"], ch => ch === "R" ? kk(roof) : ch === "N" && night ? LIT : kk(WALL), p, 2);
    WAY.sprites.set(key, c); return c;
  }
  // each order's mark as a block, the same way (item 450)
  const SIGN = [
    ["S.S.", "SSSS", "SDSS", "SSNS", "SSSS", "SSSS"],                                   // the lords' keep, crenelled
    ["...r", "...C", "...C", "...C", "MMMM", "MMNM", "MMMM", "MMMM"],                    // capital's mill and its chimney
    ["....PFF.", "....PFF.", "....P...", "....P...", "RRRRRRRR", "WWWNWWWW", "WWWWWWWW"], // the councils' hall under its flag
    ["TTT", "GGG", "GGG", "GNG", "GGG", "GGG", "GGG", "GGG"],                             // the Directorate's tower
  ];
  function signPic(mode, u, k, night) {
    const p = Math.max(1, Math.round(u / 2)), key = "sign|" + mode + "|" + p + "|" + night; let c = WAY.sprites.get(key);
    if (!c) { const rows = SIGN[mode], wall = rows[rows.length - 1][0]; c = isoPic(rows, ch => ch === "N" ? (night ? LIT : SIGN_PAL[wall].map(v => Math.round(v * k))) : SIGN_PAL[ch].map(v => Math.round(v * k)), p, 2); WAY.sprites.set(key, c); }
    return c;
  }
  // the banners, over the works: a pole in the land's ivory and a flag in the realm's own
  // order's colour, your own with a gilt finial (a pale flag would read as a white one), and
  // near, a pip for every ARMY_PIP of its strength under the flag, in rows of five
  // where the towns and the armies' flags stand on the sheet, for the names to keep off (item 979)
  const armyOff = (i, pw, wide) => Math.max(cw / 2, (townSide(i) + 0.6) * livUnit()) + pw + 2 + wide;
  function mapThings() {
    // each as it is seen, from its tile's middle: left, top, right, bottom (a turned copy's sheet is turned with it)
    const out = [], u = livUnit(), k = FLIP ? -1 : 1, put = (i, l, t, r, b) => { const x = (i % W + 0.5) * cw, y = (((i / W) | 0) + 0.5) * chh; if (seen(x, y, 300)) out.push([x + Math.min(k * l, k * r), y + Math.min(k * t, k * b), x + Math.max(k * l, k * r), y + Math.max(k * t, k * b)]); };
    if (markCell() >= HOUSES_NEAR && LIV.reach) for (const [i, R] of LIV.reach) put(i, -R[0] * u, -R[2] * u, R[1] * u, R[3] * u);
    if (cw >= ARMY_NEAR && LIV.armies) {
      const b = Math.max(1.5, cw / 4), pips = cw >= PIPS_NEAR, st = Math.max(2, Math.round(b * 0.6)) + 3, pw = Math.max(1, Math.round(b / 2)), wide = Math.max(3 * b, pips ? 5 * st : 0);
      for (const [i] of LIV.armies) { const off = armyOff(i, pw, wide); put(i, -off - 2, -5 * b - 2, -off + wide + pw, 0); }
    }
    if (debatesOn()) for (const b of F.bl) { const i = debateTown(b[0]), cy = houseUp(i); put(i, -4 * u, -cy - 2.6 * u, 4 * u, -cy + 2.5 * u); }
    if (picketsOn()) F.r.forEach((_, r) => { const n = picketCount(r); if (!n) return; const i = picketTown(r); if (i >= 0) { const y0 = (townDown(i) + 0.5) * u; put(i, -n * u, y0 - 2.6 * u, n * u + u, y0 + 2 * u); } });
    return out;
  }
  function livingArmies(ctx) {
    if (cw < ARMY_NEAR || !GR) return;
    livingNow();
    const mine = F.seat && !F.seat.over ? F.seat.polity : -1, pips = cw >= PIPS_NEAR, b = Math.max(1.5, cw / 4);
    // the pole stands left of the tile as the copy is seen, and left of a town drawn there, so
    // the seat's mark and its town stay clear
    const q = Math.max(2, Math.round(b * 0.6)), st = q + 3, pw = Math.max(1, Math.round(b / 2));
    const banners = [];
    for (const [i, m, p] of LIV.armies) {
      const wide = Math.max(3 * b, pips ? 5 * st : 0), off = armyOff(i, pw, wide);
      const x = i % W, y = (i / W) | 0, col = MODE_COL[polMode(p)] || C("fg");
      const X0 = Math.round((x + 0.5) * cw + (FLIP ? off : -off)), Y0 = Math.round(y * chh + chh / 2), draw = ctx => {
        LIV.drawn[1]++;
        const ph = Math.round(5 * b), fw = Math.round(3 * b), fh = Math.round(2 * b);
        ctx.fillStyle = "#1d2021"; ctx.fillRect(-1, -ph - 1, pw + 2, ph + 2); ctx.fillRect(-1, -ph - 1, pw + fw + 2, fh + 2);
        ctx.fillStyle = "#ebdbb2"; ctx.fillRect(0, -ph, pw, ph);
        ctx.fillStyle = col; ctx.fillRect(pw, -ph, fw, fh);
        if (p === mine) { ctx.fillStyle = "#1d2021"; ctx.fillRect(-2, -ph - pw - 3, pw + 4, pw + 3); ctx.fillStyle = C("orange"); ctx.fillRect(-1, -ph - pw - 2, pw + 2, pw + 2); }
        if (!pips) return;
        const n = Math.max(1, Math.min(ARMY_PIPS, Math.round(m / ARMY_PIP)));
        for (let k = 0; k < n; k++) {
          const px = pw + 1 + (k % 5) * st, py = -ph + fh + 2 + ((k / 5) | 0) * st;
          ctx.fillStyle = "#1d2021"; ctx.fillRect(px - 1, py - 1, q + 2, q + 2);
          ctx.fillStyle = col; ctx.fillRect(px, py, q, q);
        }
      };
      banners.push([X0, Y0, [-2, -5 * b - pw - 3, wide + pw + 1, 2], 0, draw]);
    }
    standDraw(ctx, banners.map(([x, y, box, foot, draw]) => standing(x, y, box, foot, c => upright(c, x, y, () => draw(c), 40 + 8 * b))), "banner");
    for (const q of banners) picPut(...q);   // (and what passes behind a banner passes behind it too)
  }
  // ?bench: what the living map holds, for tools/page/living.js
  if (BENCH) BENCH.worksPx = () => LIV.worksPx || null;
  // ?bench: every town picture as it stands: [town, kind, row, place along the row, width, depth, screen x, screen y]
  // (bench: on the flat map, how many of the towns' pictures other than a seat's mark stand with their ground's middle on water, of how many)
  if (BENCH) BENCH.townsWet = () => { if (pjOn() || !LIV.lay) return [-1, 0]; let wet = 0, all = 0; const f = LIV.lay.key.split("|")[2] === "true" ? -1 : 1; LIV.towns.forEach(([i], n) => (LIV.lay.towns[n] || []).forEach(([it, x, y]) => { if (it.q[0] === "sign") return; all++; const g = it.g, j = planeTile(i % W + 0.5 + f * (x + (g[0] + g[1]) / 2) / cw, ((i / W) | 0) + 0.5 + f * (y + (g[0] - g[1]) / 4) / chh); if (!(GR.h8[j] > 0 && !GR.lake[j])) wet++; })); return [wet, all]; };
  if (BENCH) BENCH.townRows = sizes => townPlan(sizes.map(g => ({ g })), 10, 28, 7).map(x => x.slice(1));
  if (BENCH) BENCH.builtLeft = () => { const l = LIV.lay; if (!l) return null; let got = 0; LIV.towns.forEach((t, n) => { if (!l.towns[n]) return; got += l.towns[n].length; }); return { taken: l.taken, towns: got, land: l.land.length, moved: l.land.filter(x => x[5]).length, passed: l.passed }; };
  if (BENCH) BENCH.builtPass = () => { drawMap(); return (LIV.passed || []).slice(); };
  // (?bench: what was last drawn over the map with the pictures drawn again among it, in order: [what it is, nothing for a picture, foot, box], and every picture kept)
  if (BENCH) BENCH.stood = () => ({ drawn: LIV.stood || {}, pics: (LIV.pics || []).map(l => l.map(q => [q.foot, q.x0, q.y0, q.x1, q.y1])) });
  if (BENCH) BENCH.townStep = () => [TOWN_LANE, TOWN_ROW, livUnit()];
  if (BENCH) BENCH.townPlan = () => { drawMap(); return (LIV.plan || []).slice(); };
  if (BENCH) BENCH.living = () => {
    if (!GR || !F) return null;
    livingNow();
    const per = world.regions.map(() => 0); for (const t of LIV.towns) per[world.region[t[0]]]++;
    return { per, towns: LIV.towns.length, seats: LIV.towns.filter(t => t[3]).length, houses: LIV.towns.reduce((a, t) => a + t[1], 0), armies: LIV.armies.map(a => [a[0], +a[1].toFixed(2), a[2]]), sites: LIV.sites.map(s => s.length), pop: F.r.map(r => r[2]), mil: F.mil, pseat: F.pseat, wars: (F.wars || []).length, cw, mine: F.seat ? F.seat.polity : -1 };
  };
  // ?bench: what one drawing of the map shows: [towns, banners, seats' towns, buildings]
  if (BENCH) BENCH.livingDrawn = () => { LIV.drawn = [0, 0, 0, 0]; drawMap(); return LIV.drawn.slice(); };
  // ?bench: a tile's region, each realm's regions on a war's line, and the tile of your seat
  if (BENCH) BENCH.regionOf = i => world.region[i];
  if (BENCH) BENCH.fronts = () => { const out = {}; for (const w of F.wars || []) for (const [ra, rb] of w.fronts || []) for (const m of [ra, rb]) (out[F.r[m][1]] = out[F.r[m][1]] || []).push(m); return out; };
  if (BENCH) BENCH.seatTile = () => { const [x, y] = world.regions[F.seat ? F.seat.region : 0].cap; return y * W + x; };
  if (BENCH) BENCH.capTile = r => { const [x, y] = world.regions[r].cap; return y * W + x; };
  // ?bench: look at a tile at a zoom (as the wheel would bring it to the middle of the box)
  if (BENCH) BENCH.look = (i, z) => { vx = i % W + 0.5; vy = ((i / W) | 0) + 0.5; zoom = Math.max(1, Math.min(zoomMax(), z)); reView(); };

  // ---------- the living map (M8 slice 4): fields, roads and buildings (items 229, 400, 398) ----------
  // Raven, 4 Dec: "visual representations of ... constructed buildings, and aesthetic flavor
  // based on the realm's qualities, like vic3". Thesis: draw every building where it works.
  // Counter: the engine counts a region's buildings as levels of a trade, not as sites on a
  // tile, and a region of forty farms and sixty fuel works drawn mark by mark buries its own
  // towns. Synthesis: each kind of building goes where the ground puts its work, in a number
  // that follows its levels. A farm level is FIELD_TILES tiles of field, laid outward from the
  // region's towns over land fertile enough to plough, in its order's pattern (the prototype gate
  // A approved): the lords' open strips, capital's hedged enclosures, the councils' small plots,
  // the Directorate's one great field, a ruin's fallow. Mines stand on the region's richest
  // metal and iron, fuel works on its coal and timber, one mark for every MARK_PER levels; mills,
  // forges, arsenals, ateliers and archives stand in its towns, the seat's first, one for every
  // SHOP_PER levels. Every town has a track to its seat and every seat one to the seats beside
  // it; where the region has built a road (a work, as the engine counts them) the tracks are
  // made roads, and railways once its tools a head reach ROAD_RAIL. Fields and roads lie in the
  // ground, under the night; the buildings stand with the towns. All of it only as the map is
  // zoomed in, and none of it ordered from the map: the Buildings page orders, the map shows.
  const FIELD_TILES = 3;        // tiles of field a farm level
  const FIELD_FERT = 40;        // fertility (of 255) below which no field is laid
  const MARK_PER = 3, MARK_MAX = 6;   // levels a mine's or fuel works' mark stands for, and most a region
  const SHOP_PER = 4, SHOP_MAX = 4;   // levels a mill's (forge's...) mark stands for, and most a kind a region
  const ROAD_RAIL = 12;         // tools a head from which a made road is a railway
  const FIELDS_NEAR = 4, ROADS_NEAR = 5, BUILD_NEAR = 8;   // CSS pixels a tile at which each comes in
  const WAY = { trees: null, links: null, roadKey: "", roads: null, order: null, fieldKey: "", fields: null, pats: null, marks: null, shops: null, shopKey: "", sprites: new Map(), icons: new Map() };
  function wayReset() { Object.assign(WAY, { idle: 0, trees: null, links: null, roadKey: "", roads: null, order: null, fieldKey: "", fields: null, pats: null, marks: null, shops: null, shopKey: "" }); WAY.sprites.clear(); }
  // the cheapest way over land, round the lakes, dearer up a slope and across a great river
  // (item 980: a search is an object that can be left and taken up again, so a long one can be made in short turns; its
  // book is the three tables below, and a search left half made keeps a book of its own)
  let WBOOK = null;
  const wayBook = () => ({ D: new Float64Array(W * H), P: new Int32Array(W * H), S: new Int32Array(W * H), stamp: 0 });   // (in float64: a cost rounded to float32 on the way in compared unequal on the way out, and the search churned)
  const wayCost = (i, j, diag) => (diag ? 1.41 : 1) * (1 + 10 * Math.abs(GR.h8[j] - GR.h8[i]) / 120 + 2 * Math.max(0, GR.h8[j] / 120 - 0.3)) + ((GR.riv[j] & 3) >= 2 ? 0.8 : 0);
  function wayOpen(book, src, ok, stop, cost) {
    const st = ++book.stamp; book.D[src] = 0; book.P[src] = -1; book.S[src] = st;
    return { book, st, ok, stop, cost, hc: [0], hi: [src] };
  }
  // carries a search on for about `ms`, or to its end if none is given; true when it is done
  function wayRun(w, ms) {
    const { ok, stop, cost, hc, hi, st } = w, { D, P, S } = w.book, till = ms ? performance.now() + ms : 0;
    for (let n = 1; hc.length; n++) {
      if (till && !(n & 127) && performance.now() > till) return false;
      // the cheapest tile off the heap
      const d = hc[0], i = hi[0], lc = hc.pop(), li = hi.pop(), len = hc.length;
      if (len) { let k = 0; for (;;) { const a = 2 * k + 1, b = a + 1; let m = k, c = lc; if (a < len && hc[a] < c) { m = a; c = hc[a]; } if (b < len && hc[b] < c) m = b; if (m === k) break; hc[k] = hc[m]; hi[k] = hi[m]; k = m; } hc[k] = lc; hi[k] = li; }
      if (d > D[i]) continue; if (i === stop) break;
      for (let q = 0; q < 8; q++) {
        const j = gnb(i, q); if (!ok(j)) continue;
        const nd = d + cost(i, j, q >= 4);
        if (S[j] !== st || nd < D[j]) {
          S[j] = st; D[j] = nd; P[j] = i;
          let k = hc.length; hc.push(nd); hi.push(j);
          while (k > 0) { const p = (k - 1) >> 1; if (hc[p] <= nd) break; hc[k] = hc[p]; hi[k] = hi[p]; k = p; }
          hc[k] = nd; hi[k] = j;
        }
      }
    }
    return true;
  }
  function wayTree(src, ok, stop, cost = wayCost) {
    if (!WBOOK || WBOOK.D.length !== W * H) WBOOK = wayBook();
    const w = wayOpen(WBOOK, src, ok, stop, cost); wayRun(w); return w;
  }
  // the way back from a tile to the tree's root, or null if the tree never reached it
  function wayBack(w, from) { const { S, P } = w.book; if (S[from] !== w.st) return null; const out = []; for (let i = from, n = 0; i >= 0 && n < 4000; i = P[i], n++) out.push(i); return Int32Array.from(out); }
  const landOf = (j, a, b) => GR.h8[j] > 0 && !GR.lake[j] && (world.region[j] === a || world.region[j] === b);
  // found once a world: each region's ways from its places to its seat, and from each seat to the
  // seats of the regions beside it
  function wayFind() {
    if (WAY.trees) return;
    const sites = townSites();
    WAY.trees = sites.map((list, r) => { const st = wayTree(list[0], j => landOf(j, r, r), -1); return list.map((t, k) => k === 0 ? null : wayBack(st, t)); });
    const e = gedges(), seen = new Set(); WAY.links = [];
    for (let k = 0; k < e.length; k += 6) {
      const a = Math.min(e[k], e[k + 1]), b = Math.max(e[k], e[k + 1]), key = a * 64 + b; if (seen.has(key)) continue; seen.add(key);
      const st = wayTree(sites[a][0], j => landOf(j, a, b), sites[b][0]), p = wayBack(st, sites[b][0]);
      if (p) WAY.links.push([a, b, p]);
    }
  }
  // each region's roads: 0 tracks, 1 made roads (a road work built there), 2 railways (and tools
  // a head of ROAD_RAIL or more)
  function wayGrades() {
    const built = world.regions.map(() => 0);
    for (const [, kind, b, reg] of F.wk || []) if (kind === 1 && b) built[reg]++;
    return world.regions.map((g, r) => built[r] ? (F.r[r] && F.r[r][3] >= ROAD_RAIL ? 2 : 1) : 0);
  }
  // (item 904) Raven's reports, 23 Dec 2026: the first drawing of the map after a game opens held
  // the page 350 to 520 ms. Profiled, most of it is three tables that hang on the world alone and
  // were made inside that first drawing: every tile's place on the sphere with the weather's cells
  // over it, each region's places, and the ways between them. Thesis: make them when first wanted.
  // Counter: they are first wanted all at once, in the frame the player is watching for. Synthesis:
  // they are made one at a time while the page is idle, as soon as a world stands (the start
  // screen, or the moments after a saved game opens), and the first drawing finds them ready. The
  // same tables, made by the same calls: nothing drawn changes.
  const WARM = { of: null, step: 0, n: 0 };
  const warmIdle = f => window.requestIdleCallback ? requestIdleCallback(f, { timeout: 1200 }) : setTimeout(f, 60);
  function livingWarm() {
    if (!GR || !world || !LOOP || WARM.of === GR) return;
    const of = WARM.of = GR; WARM.step = 0;
    const steps = [() => nightPos(), () => wxCells(), () => townSites(), () => wayFind(), () => gstreams()];
    const next = () => { if (GR !== of || WARM.step >= steps.length) return; try { steps[WARM.step++](); WARM.n++; } catch (e) { return; } warmIdle(next); };
    warmIdle(next);
  }
  setInterval(livingWarm, 500);
  if (BENCH) BENCH.warm = () => ({ steps: WARM.n, done: WARM.of === GR && WARM.step >= 4, night: !!NIGHT.pos, cells: !!WX.cells, ways: !!WAY.trees });
  // the roads as three paths in tile units, one a grade, kept until the towns or grades change
  function wayPaths() {
    wayFind(); livingNow();
    const gr = wayGrades(), shown = world.regions.map(() => 0);
    for (const t of LIV.towns) shown[world.region[t[0]]]++;
    const key = gr.join("") + "|" + shown.join(",");
    if (WAY.roadKey === key) return WAY.roads;
    const P = [new Path2D(), new Path2D(), new Path2D()];
    const line = (p, path) => { for (let k = 0; k < path.length; k++) { const i = path[k], x = i % W + 0.5, y = ((i / W) | 0) + 0.5; if (k && (Math.abs(x - (path[k - 1] % W + 0.5)) > 1.5 || Math.abs(y - (((path[k - 1] / W) | 0) + 0.5)) > 1.5)) p.moveTo(x, y); else if (k) p.lineTo(x, y); else p.moveTo(x, y); } };
    WAY.trees.forEach((ways, r) => { for (let k = 1; k < shown[r] && k < ways.length; k++) if (ways[k]) line(P[gr[r]], ways[k]); });
    for (const [a, b, p] of WAY.links) line(P[Math.min(gr[a], gr[b])], p);
    WAY.roadKey = key; WAY.counts = [0, 1, 2].map(g => gr.filter(x => x === g).length);
    return (WAY.roads = P);
  }
  // The harvest sweep (item 63). Thesis: the fields show the year, green as the crop grows, gold
  // as it ripens, reaped from the towns outward. Counter: a field's colour that follows the
  // calendar and nothing else is a clock painted on the land. Synthesis: the engine's own grain
  // calendar (goods::HARVEST, the share of the year's grain each month brings in) decides it:
  // the months it brings in more than its share (Aug, Sep, Oct) are the reaping, and through them
  // the fields are reaped nearest the towns first, as much of them as the reaping's grain has
  // come in; the months before it the crop grows and then ripens; after it the stubble stands
  // and in winter the earth is bare. South of the equator all of it six months later, as in the
  // engine. And as much of a region's fields as its year has lost to the weather (what the
  // engine records for the chronicle) stands blighted, from the far end in.
  const HARVEST = [0.55, 0.55, 0.6, 0.7, 0.8, 0.9, 1.0, 1.5, 2.1, 1.7, 0.9, 0.7];   // goods::HARVEST
  const REAPING = [7, 8, 9], REAP_ALL = REAPING.reduce((a, m) => a + HARVEST[m], 0);
  let fieldDate = null;   // ?bench: a date to show the fields at, in place of the clock's
  // a region's fields at a date: the stage of those not yet reaped (0 growing, 1 ripe, 2 stubble,
  // 3 bare), how many of nf are reaped, and how many stand blighted (stage 4)
  function fieldSeason(r, mo, d, nf) {
    const P = nightPos(), [cx, cy] = world.regions[r].cap, south = P[3 * (cy * W + cx)] < 0;
    const t = (mo + (south ? 6 : 0)) % 12 + d / DAYS, m = Math.floor(t), f = t - m;
    let base, reaped = 0;
    if (m >= REAPING[0] && m <= REAPING[REAPING.length - 1]) {
      let got = HARVEST[m] * f; for (const q of REAPING) if (q < m) got += HARVEST[q];
      base = 1; reaped = Math.round(nf * got / REAP_ALL);
    } else base = m >= 3 && m <= 5 ? 0 : m === 6 ? 1 : m >= 10 ? 2 : 3;
    const j = WX.j, lost = j && j.lost && j.lost[r] ? Math.min(1, j.lost[r].reduce((a, b) => a + b, 0)) : 0;
    return { base, reaped, blight: base === 3 ? 0 : Math.min(nf - reaped, Math.round(nf * lost)) };
  }
  // the fields: a region's farm levels as tiles of field, nearest its towns first
  function fieldPaths() {
    livingNow();
    if (wxOnNow()) wxPull();
    const lv = F.lv || [], shown = world.regions.map(() => []);
    for (const t of LIV.towns) shown[world.region[t[0]]].push(t[0]);
    const want = r => Math.min(FIELD_TILES * (lv[r] ? lv[r][0] : 0), WAY.order && WAY.order[r] ? WAY.order[r].tiles.length : 1e9);
    const [mo, day] = fieldDate || [F.mo, F.d || 0];
    const seasons = world.regions.map((g, r) => { const s = fieldSeason(r, mo, day, want(r)); return s.base + "." + s.reaped + "." + s.blight; });
    const key = world.regions.map((g, r) => (lv[r] ? lv[r][0] : 0) + ":" + shown[r].length + ":" + (F.r[r] ? F.r[r][0] : 4) + ":" + seasons[r]).join(",");
    if (WAY.fieldKey === key) return WAY.fields;
    if (!WAY.order) WAY.order = world.regions.map(() => null);
    const cls = new Uint8Array(W * H);   // 0 none; 1 + pattern + 6 x stage
    let count = 0;
    world.regions.forEach((g, r) => {
      const want = FIELD_TILES * (lv[r] ? lv[r][0] : 0); if (!want) return;
      let o = WAY.order[r];
      if (!o || o.n !== shown[r].length) {
        // breadth first from the towns over the region's ploughable land
        const seen = new Set(shown[r]), q = shown[r].slice(), out = [];
        for (let h = 0; h < q.length; h++) {
          const i = q[h]; if (GR.fert[i] >= FIELD_FERT) out.push(i);
          for (let d = 0; d < 8; d++) { const j = gnb(i, d); if (!seen.has(j) && world.region[j] === r && GR.h8[j] > 0 && !GR.lake[j]) { seen.add(j); q.push(j); } }
        }
        o = WAY.order[r] = { n: shown[r].length, tiles: out };
      }
      const mode = F.r[r] ? F.r[r][0] : 4, nf = Math.min(want, o.tiles.length), sea = fieldSeason(r, mo, day, nf);
      for (let k = 0; k < nf; k++) {
        const i = o.tiles[k], stage = k < sea.reaped ? 2 : k >= nf - sea.blight ? 4 : sea.base;
        cls[i] = 1 + (mode === 0 ? (ghash(i, 21) < 0.5 ? 0 : 5) : mode) + 6 * stage; count++;
      }
    });
    // runs along each row, one path a pattern and stage
    const P = Array.from({ length: 30 }, () => new Path2D());
    for (let y = 0; y < H; y++) for (let x = 0; x < W;) {
      const c = cls[y * W + x]; if (!c) { x++; continue; }
      let e = x + 1; while (e < W && cls[y * W + e] === c) e++;
      P[c - 1].rect(x, y, e - x, 1); x = e;
    }
    WAY.fieldKey = key; WAY.fieldCount = count; WAY.fieldCls = cls;
    return (WAY.fields = P);
  }
  // the six field patterns, four pixels a tile: strips (two ways), enclosures, small plots, one
  // great field, fallow; each in the five stages of the year (the crop green, then gold, the
  // stubble pale, the earth bare, a blight's grey-brown), the pattern in its light
  const FIELD_INK = [[104, 140, 60, 170], [176, 156, 80, 170], [196, 178, 132, 150], [116, 92, 64, 120], [104, 92, 78, 170]];
  function fieldPats(g) {
    if (WAY.pats) return WAY.pats;
    const shade = [(x, y) => [0.9, 1.1, 0.98, 1.04][y], (x, y) => (x & 1) === 0 && (y & 1) === 0 ? 0.78 : 0.97 + 0.1 * ghash(x * 7 + (y >> 1), 2), (x, y) => 0.9 + 0.22 * ghash(x * 4 + y, 4),
      (x, y) => x === 0 || y === 0 ? 0.8 : 1.06, (x, y) => { const h = ghash(x * 4 + y, 5); return h < 0.2 ? 0.75 : h > 0.9 ? 1.2 : 1; }, (x, y) => [0.9, 1.1, 0.98, 1.04][x]];
    WAY.pats = FIELD_INK.flatMap(ink => shade.map((f, k) => {
      const c = document.createElement("canvas"); c.width = c.height = 4; const cx = c.getContext("2d"), im = cx.createImageData(4, 4);
      for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const m = 1 + 1.8 * (f(x, y) - 1), o = 4 * (y * 4 + x); im.data[o] = ink[0] * m; im.data[o + 1] = ink[1] * m; im.data[o + 2] = ink[2] * m; im.data[o + 3] = k === 4 ? Math.round(ink[3] * 0.53) : ink[3]; }
      cx.putImageData(im, 0, 0); (WAY.patPics = WAY.patPics || []).push(c);
      const p = g.createPattern(c, "repeat"); p.setTransform(new DOMMatrix().scale(0.25)); return p;
    }));
    return WAY.pats;
  }
  // laid in the ground in each copy (groundDraw), before the night: s ground pixels a tile, the
  // copy drawn at k of them a device pixel
  // ---------- the sea's surface (0.105.1) ----------
  // Raven, 5 Dec 3:50 PM PT: "the ocean used to be prettier, pixel art waves on the surface. i
  // liked that. kinda a final fantasy vibe." Thesis (the atlas map until 0.96): small wave crests
  // drifting over the sea, drawn in the screen's own pixels. Counter (her rule, 4 Dec: motion
  // follows change, and "uninteresting things shouldn't draw attention to themselves"): a sea that
  // churns for nothing pulls the eye off the land. Synthesis: the crests come back as pixel art at
  // one size on the screen whatever the zoom, more of them over deep water and none on the surf
  // line; each lives a few steps, drifting east a pixel a step, and they step only while the clock
  // runs. Paused, the sea holds still (rule 388).
  const WAVE = { step: 0 };
  const WAVE_GLYPH = [[1, 0], [2, 0], [0, 1], [3, 1], [4, 1]];   // a crest: two pixels over a trough and its tail
  function seaWaves(g, s, k, X, Y, ww, hh, fl) {
    if (!GR) return;
    const dpr = mapDpr(), want = s * k, P = Math.max(2, Math.round(1.5 * dpr)), u = P / k;
    let S = 1; while (S * want < 26 * dpr && S < 64) S *= 2;
    // the tiles of this copy that land on the box
    const t0 = fl ? (X + ww - shc.width) / want : -X / want, t1 = fl ? (X + ww) / want : (shc.width - X) / want;
    const r0 = fl ? (Y + hh - shc.height) / want : -Y / want, r1 = fl ? (Y + hh) / want : (shc.height - Y) / want;
    const ax0 = Math.max(0, Math.floor(t0 / S) * S), ax1 = Math.min(W, Math.ceil(t1)), ay0 = Math.max(0, Math.floor(r0 / S) * S), ay1 = Math.min(H, Math.ceil(r1));
    const crest = new Path2D(), sea = i => GR.h8[i] <= 0 && !GR.lake[i];
    for (let ay = ay0; ay < ay1; ay += S) for (let ax = ax0; ax < ax1; ax += S) {
      const h1 = ghash(ax * 977 + ay, 41), h2 = ghash(ax, ay * 131 + 7), h3 = ghash(ay * 29 + ax * 3, 59);
      const x = Math.min(W - 1, ax + Math.floor(h1 * S)), y = Math.min(H - 1, ay + Math.floor(h2 * S)), i = y * W + x;
      if (!sea(i) || !sea(gnb(i, 0)) || !sea(gnb(i, 1)) || !sea(gnb(i, 2)) || !sea(gnb(i, 3))) continue;
      const deep = Math.min(1, -GR.h8[i] / 60);
      if (h3 > 0.3 + 0.55 * deep) continue;
      // its life: four steps seen, drifting a pixel east each, then two unseen
      const age = (WAVE.step + Math.floor(h1 * 97)) % 6; if (age > 3) continue;
      const bx = x * s + ((h1 * 7919) % 1) * s, by = y * s + ((h2 * 104729) % 1) * s;
      for (const [gx, gy] of WAVE_GLYPH) crest.rect(bx + (gx + age) * u, by + gy * u, u, u);
    }
    g.fillStyle = "rgba(168,206,198,0.5)"; g.fill(crest);
  }
  setInterval(() => { if (timer && F && LOOP && !document.hidden && GL === "terrain") { WAVE.step++; mapWithBeat(); } }, 700);
  if (BENCH) BENCH.waves = () => WAVE.step;

  function livingGround(g, s, k) {
    if (!started || !GR || chartOn() || cw < FIELDS_NEAR || !F || !F.lv) return;
    const dev = s * k;   // device pixels a tile
    g.save(); g.scale(s, s);
    const pats = fieldPats(g), fields = fieldPaths();
    if (SL[1]) for (let c = 0; c < 30; c++) { g.fillStyle = pats[c]; g.fill(fields[c]); }
    if (cw >= ROADS_NEAR && SL[2]) livingRoads(g, dev);
    g.restore();
  }
  // (the roads alone, in tiles, `dev` device pixels each: also what 37-squares.js sends the card)
  function livingRoads(g, dev) {
    const [track, road, rail] = wayPaths(), px = v => v / dev;
    g.lineCap = "round"; g.lineJoin = "round";
    g.setLineDash([px(Math.max(2, dev / 6)), px(Math.max(2.5, dev / 5))]); g.strokeStyle = "rgba(226,208,166,0.8)"; g.lineWidth = px(Math.max(1.3, dev / 14)); g.stroke(track); g.setLineDash([]);
    g.strokeStyle = "rgba(40,36,32,0.6)"; g.lineWidth = px(Math.max(3.4, dev / 4)); g.stroke(road);
    g.strokeStyle = "rgba(214,198,164,1)"; g.lineWidth = px(Math.max(2, dev / 7)); g.stroke(road);
    g.strokeStyle = "rgba(29,32,33,0.95)"; g.lineWidth = px(Math.max(2, dev / 6)); g.stroke(rail);
    // (item 976: with round ends each sleeper came out a ball and the line a string of beads)
    g.lineCap = "butt"; g.setLineDash([px(Math.max(1, dev / 18)), px(Math.max(2, dev / 7))]); g.strokeStyle = "rgba(146,131,116,1)"; g.lineWidth = px(Math.max(3, dev / 4)); g.stroke(rail); g.setLineDash([]);
  }
  // Item 450 (Raven's QA note, 6 Dec 10:56 AM PT): "the icons on map shouldn't have soft drop
  // shadows, and the standard view for icons should be isometric". Thesis: a flat picture with a
  // dark half-clear edge reads on any ground. Counter: the half-clear edge is a soft shadow, and a
  // flat face is a sign, not a building standing on the land. Synthesis: every picture on the map
  // is raised as a block in the pixel artist's isometric (two across for one down): its picture
  // on the near face, its depth on the right in shade and on top in light, and a hard edge of ink
  // one pixel round it. Kept as a canvas, so drawing it costs one copy.
  function isoPic(rows, col, p, D) {
    const n = rows[0].length, m = rows.length, Wf = n * p, Dp = D * p, off = Math.floor(Dp / 2) + 1;
    const cwid = Wf + Dp + 2, chgt = off + m * p + Math.floor(Wf / 2) + 2;
    const c = document.createElement("canvas"); c.width = cwid; c.height = chgt;
    // (item 864: these pictures are also read back as image addresses for the pages, which on a
    // graphics card waits on the card; `READ` has the browser keep them in memory. Same pixels.)
    const x = c.getContext("2d", READ), im = x.createImageData(cwid, chgt), d = im.data;
    const put = (X, Y, rgb) => { if (X < 0 || Y < 0 || X >= cwid || Y >= chgt) return; const o = (Y * cwid + X) * 4; d[o] = rgb[0]; d[o + 1] = rgb[1]; d[o + 2] = rgb[2]; d[o + 3] = 255; };
    const sh = (rgb, f) => rgb.map(v => Math.min(255, Math.round(v * f)));
    const fy = X => off + Math.floor(X / 2);   // the near face's top, at column X: it falls toward the near corner
    for (let q = 0; q < n; q++) {   // the tops: each column's highest dot, swept back
      let r = 0; while (r < m && rows[r][q] === ".") r++; if (r === m) continue;
      const t = sh(col(rows[r][q]), 1.15);
      for (let i = 0; i < p; i++) { const X = q * p + i; for (let k = 0; k < Dp; k++) put(1 + X + k, fy(X) + r * p - 1 - Math.floor(k / 2), t); }
    }
    for (let r = 0; r < m; r++) {   // the right sides: each row's last dot, swept back
      let q = n - 1; while (q >= 0 && rows[r][q] === ".") q--; if (q < 0) continue;
      const sd = sh(col(rows[r][q]), 0.66), X0 = (q + 1) * p;
      for (let k = 0; k < Dp; k++) for (let j = 0; j < p; j++) put(1 + X0 + k, fy(X0) + r * p + j - Math.floor((k + 1) / 2), sd);
    }
    for (let r = 0; r < m; r++) for (let q = 0; q < n; q++) {   // the near face: the picture itself
      const ch = rows[r][q]; if (ch === ".") continue; const f = col(ch);
      for (let i = 0; i < p; i++) for (let j = 0; j < p; j++) put(1 + q * p + i, fy(q * p + i) + r * p + j, f);
    }
    const edge = [];   // a hard edge of ink, one pixel round the whole
    for (let Y = 0; Y < chgt; Y++) for (let X = 0; X < cwid; X++) {
      if (d[(Y * cwid + X) * 4 + 3]) continue;
      const on = (a, b) => a >= 0 && b >= 0 && a < cwid && b < chgt && d[(b * cwid + a) * 4 + 3] === 255;
      if (on(X - 1, Y) || on(X + 1, Y) || on(X, Y - 1) || on(X, Y + 1)) edge.push([X, Y]);
    }
    for (const [X, Y] of edge) { const o = (Y * cwid + X) * 4; d[o] = INK[0]; d[o + 1] = INK[1]; d[o + 2] = INK[2]; d[o + 3] = 254; }
    x.putImageData(im, 0, 0); c.ax = 1; c.ay = off + m * p; c.fw = Wf; return c;
  }
  // the buildings as small pictures, eight across and five high, in the land's colours (R takes
  // the order's roofs, N is a window: dark by day, lit by night)
  const SPRITE = [
    ["..RR....", ".RRRR...", "RRRRRR..", ".WWWW.FF", ".WDDW.FF"],   // farm: a barn by its crop
    ["D.......", "D.......", "D...KK..", "D..KKKK.", "EEKKKKKK"],   // fuel works: a stack and a coal tip
    ["...D....", "..D.D...", ".D.D.D..", "D..D..D.", "EEEEGGG."],   // mine: a headframe over its spoil
    ["R..R..R.", "RR.RR.RR", "RRRRRRRR", "WNWNWNWN", "WWWWWWWW"],   // weaving mill: a sawtooth roof
    ["......D.", "......D.", "RRRRRRD.", "WWOWWWW.", "WWOWWDW."],   // forge: a furnace's glow and stack
    ["..P.....", "..D.....", "GGGGGGG.", "GNGGGNG.", "GGGDGGG."],   // arsenal: a bunker under its flag
    ["..CCCC..", ".CCCCCC.", ".WWWWWW.", ".WNWWNW.", ".WWDDWW."],   // atelier: a glass dome
    ["...D....", "..DDD...", "...D....", "GGGGGGG.", "GNGNGNG."],   // archive: a mast over a store
  ];
  const WORKS_LAMP = { 1: [[4, 0], [0, 0]], 2: [[4, 1], [0, 3]] };
  // one picture at p pixels a dot, kept: a dark edge round it so it reads on any ground
  // (on a page's dark panel the coal and iron would vanish: a picture for the page lifts them)
  function sprite(kind, p, mode, night, lift) {
    const key = kind + "|" + p + "|" + mode + "|" + night + "|" + !!lift; let c = WAY.sprites.get(key); if (c) return c;
    // (item 744: by night a fuel works and a mine show a lamp at the shed door and one on the stack or the headframe; by day those dots are as drawn)
    const lamps = night ? WORKS_LAMP[kind] : null, S8 = lamps ? SPRITE[kind].map((row, r) => [...row].map((ch, q) => lamps.some(l => l[0] === r && l[1] === q) ? "N" : ch).join("")) : SPRITE[kind];
    const k = night ? 0.42 : 1, roof = ROOF[mode] || ROOF[4], pal = lift ? Object.assign({}, SPAL, SPAL_LIFT) : SPAL;
    const kk = c3 => c3.map(v => Math.round(v * k));
    c = isoPic(S8, ch => ch === "N" ? (night ? LIT : kk(pal.D)) : ch === "O" ? FIRE : kk(ch === "R" ? roof : pal[ch]), p, 3);
    WAY.sprites.set(key, c); return c;
  }
  // the works yard's picture of a building (art slice 7, item 464): taller by its levels, a wall
  // course more for every three doublings, three at most (a works grows up, not out)
  function worksPic(kind, p, mode, lv) {
    const extra = Math.min(3, Math.floor(Math.log2(Math.max(1, lv || 1)) / 1.6));
    const key = "yard|" + kind + "|" + p + "|" + mode + "|" + extra; let c = WAY.sprites.get(key); if (c) return c;
    const S8 = SPRITE[kind], rows = S8.slice(0, -1).concat(Array(extra).fill(S8[S8.length - 2]), [S8[S8.length - 1]]), roof = ROOF[mode] || ROOF[4], pal = Object.assign({}, SPAL, SPAL_LIFT);
    c = isoPic(rows, ch => ch === "N" ? pal.D : ch === "O" ? FIRE : ch === "R" ? roof : pal[ch], p, 3);
    WAY.sprites.set(key, c); return c;
  }
  // the Buildings page's picture of each building, in the order's roofs (item 229)
  function buildingIcon(g, mode) {
    const key = g + "|" + mode; let u = WAY.icons.get(key);
    if (!u) { u = sprite(g, 3, mode, false, true).toDataURL(); WAY.icons.set(key, u); }
    return '<img class="bico" src="' + u + '" alt="">';
  }
  // where the mines and fuel works stand: the region's richest tiles of their deposits (a hill
  // for a mine, a wood for fuel where the region has none), apart from its towns and each other
  function markSites() {
    if (WAY.marks) return WAY.marks;
    glayers([7, 8]); const res = GR.lay[7], rich = GR.lay[8], sites = townSites(), N = W * H;
    const towns = new Set(sites.flat()), want = [[2, 7], [0, 1]], by = world.regions.map(() => [[], []]);
    for (let i = 0; i < N; i++) {
      const r = world.region[i]; if (r < 0 || GR.h8[i] <= 0 || GR.lake[i] || towns.has(i)) continue;
      for (let k = 0; k < 2; k++) {
        const hit = want[k].includes(res[i]), fall = k === 1 ? GR.h8[i] / 120 > 0.3 : [7, 8, 9, 15, 16].includes(GR.g21[i]);
        if (hit || fall) by[r][k].push([(hit ? 2 : 0) + rich[i] / 255 + 0.2 * ghash(i, 23), i]);
      }
    }
    return (WAY.marks = by.map(two => two.map(list => {
      list.sort((a, b) => b[0] - a[0]); const out = [];
      for (const [, i] of list) { if (out.length >= MARK_MAX) break; if (out.every(t => Math.abs(t % W - i % W) + Math.abs(((t / W) | 0) - ((i / W) | 0)) > 3)) out.push(i); }
      return out;
    })));
  }
  // each town's shops this frame: the kinds of building it shows, the seat's first
  function shopsNow() {
    livingNow();
    const lv = F.lv || [], key = (F.lv || []).map(l => l.slice(3).join(".")).join(",") + "|" + LIV.towns.length;
    if (WAY.shopKey === key) return WAY.shops;
    const byReg = world.regions.map(() => []);
    LIV.towns.forEach((t, n) => byReg[world.region[t[0]]].push(n));
    WAY.shops = LIV.towns.map(() => []);
    byReg.forEach((towns, r) => {
      if (!towns.length || !lv[r]) return;
      let j = 0;
      for (let g = 3; g < 8; g++) for (let c = Math.min(SHOP_MAX, Math.ceil(lv[r][g] / SHOP_PER)); c > 0; c--, j++) WAY.shops[towns[j % towns.length]].push(g);
    });
    WAY.shopKey = key; return WAY.shops;
  }
  // the mines and fuel works, and the shops beside the towns, drawn with the towns
  function livingWorks(ctx) {
    if (markCell() < BUILD_NEAR || !GR || !F.lv) { builtDraw(ctx); return; }
    // (item 743: a mine or a fuel works out on the land is drawn a step smaller than a town's
    // blocks. At the towns' own unit one works stood as large as the town beside it, since a town
    // at the middle zooms is a single block; the movers were scaled down for the same reason.)
    const u = livUnit(), pt = Math.max(1, Math.round(u / 2)), p = Math.max(1, pt - 1), sun = nightOn() && NIGHT.phase !== null ? sunDir() : null, marks = markSites();
    LIV.worksPx = [pt, p];
    const fwd = FLIP ? -1 : 1, lay = builtPlan(markCell() >= HOUSES_NEAR, true);
    // (each stands with the middle of its picture over its tile's middle, half a unit down, or a
    // little along where that ground was another's: builtPlan)
    for (const [i, kind, mode, lx, ly] of lay.land) {
      const cx = (i % W + 0.5) * cw, cy = (((i / W) | 0) + 0.5) * chh; if (!BENCH && !seen(cx, cy, 16 * u)) continue;
      const night = livingDark(sun, i) < -0.04, c = sprite(kind, p, mode, night), g = picGround(c);
      const one = c2 => c2.drawImage(c, lx - c.ax, ly - c.ay), my = ly + (g[0] - g[1]) / 4;
      picPut(cx, cy, picBox(c, lx, ly), my, one);
      if (BENCH) LIV.plan.push([-1, "land", 0, 0, g[0], g[1], fwd * cx + lx, fwd * cy + ly, i]);
      builtPut(fwd * cy + my, cx, cy, 16 * u, () => { LIV.drawn[3]++; one(ctx); }, "land");
    }
    builtDraw(ctx);
    // (a town's own works stand in its rows, queued with its houses: livingTowns)
  }
  // ?bench: the ground's share of the living map, for tools/page/living.js
  if (BENCH) BENCH.ways = () => { if (!GR || !F || !F.lv) return null; wayPaths(); fieldPaths(); const m = markSites(), s = shopsNow(); return { fields: WAY.fieldCount, grades: WAY.counts, links: WAY.links.length, trees: WAY.trees.map(t => t.filter(Boolean).length), marks: m.map(x => x.map(y => y.length)), shops: s.reduce((a, x) => a + x.length, 0), lv: F.lv, gr: wayGrades(), roadsBuilt: (F.wk || []).filter(w => w[1] === 1 && w[2]).map(w => w[3]), tools: F.r.map(r => r[3]) }; };

  // ---------- goods on the map (item 91): caravans, ships and the Trade chart ----------
  // Thesis (the backlog's item 91): a caravan on the road carries the good the market actually
  // moved, so the map shows trade as it is, not as a pattern. Counter: the engine trades by the
  // week as sums between regions, not as loads on a road, and a map of carts that move for
  // nothing pulls the eye off the land (Raven, 4 Dec: "uninteresting things shouldn't draw
  // attention to themselves"). Synthesis: each open lane's last week, read from the engine,
  // decides how many go and with what: a cart for every CAR_LOAD of goods a month (at their price
  // where they were bought), a ship for every SHIP_LOAD, CAR_MAX at most, each carrying a good in its share of the lane's
  // value, the way that good went. Carts take the road between the two seats (a train once both
  // regions have railways), ships the sea; they move only while the clock runs (rule 388), at a
  // calm pace whatever the speed, and only as near as the roads are drawn.
  // (at year 80 a lane carries 15 a month at the tenth, 47 at the middle, 130 at the ninetieth
  // and up to 470: the middle lane sends one caravan, a busy one three)
  const CAR_LOAD = 50;         // goods a month (valued at the price where they were bought) a caravan stands for
  const CAR_MIN = 8;           // a lane carrying less than this a month sends none
  const CAR_MAX = 3;           // caravans on one lane at most
  const SHIP_LOAD = 100;       // ...and a ship (the sea carries in bulk: a busy sea would fill with sails)
  const CAR_PACE = { track: 0.55, road: 0.9, rail: 2, sea: 1.3 };   // tiles a second at speed 3
  const CAR_SPEED = [0.5, 0.75, 1, 1.4, 1.8];                         // ...and at each speed against that
  // each good's colour, from the pack's palette: grain's gold, fuel's soot, ore's iron, cloth,
  // tools, arms, luxuries, data
  const GOOD_INK = ["yellow", "gray", "blue", "aqua", "orange", "red", "purple", "green"];
  const TRADE = { key: "", j: null, t: 0, g: 0, at: [], land: null, sea: new Map(), seaIdle: 0, seaBook: null, turns: 0, cars: null, carsKey: "", drawn: 0 };
  // (?bench: the sea ways found so far in short turns, how many are still wanted, and how many of
  // those found differ from the same search made in one go)
  if (BENCH) BENCH.seaWays = check => {
    const say = w => w && [...w.xs].join() + "|" + [...w.ys].join(), book = check ? wayBook() : null; let off = 0;
    if (check) for (const [k, way] of TRADE.sea) { const a = Math.floor(k / 1000), b = k % 1000, w = seaOpen(book, a, b); wayRun(w); if (say(seaPath(w, b)) !== say(way)) off++; }
    return { found: TRADE.sea.size, sailed: [...TRADE.sea.values()].filter(Boolean).length, left: TRADE.j ? TRADE.j.l.filter(l => l[2] && !TRADE.sea.has(l[0] * 1000 + l[1])).length : -1, turns: TRADE.turns, off };
  };
  function tradeReset() { Object.assign(TRADE, { key: "", j: null, land: null, cars: null, carsKey: "", seaIdle: 0, seaBook: null }); TRADE.sea.clear(); }
  // the engine's last market, read again only when a week has passed
  function tradePull() {
    if (!F) return null;
    const key = F.y + ":" + F.mo + ":" + Math.min(4, ((F.d || 0) / 7) | 0);
    if (key !== TRADE.key) { TRADE.key = key; X.trade_json(); const j = JSON.parse(outText()); TRADE.j = j && j.l ? j : null; }
    return TRADE.j;
  }
  // a lane's goods by what they are worth, most first: [good, worth, from the first region to the second]
  function laneGoods(l, j) {
    const [a, b, , q] = l, out = [];
    for (let g = 0; g < q.length; g++) if (q[g]) out.push([g, Math.abs(q[g]) * (q[g] > 0 ? j.p[a][g] : j.p[b][g]), q[g] > 0]);
    return out.sort((x, y) => y[1] - x[1]);
  }
  // a way as points in tile units, the east-west seam unwrapped (a step across the pole, where the
  // land comes back turned round half a world over, is no step at all), with the distance walked
  // to each point
  function carPath(tiles) {
    const n = tiles.length, xs = new Float32Array(n), ys = new Float32Array(n), at = new Float32Array(n);
    for (let k = 0; k < n; k++) {
      let x = tiles[k] % W + 0.5; const y = ((tiles[k] / W) | 0) + 0.5;
      if (k) { const dx = x - xs[k - 1]; if (dx > W / 2) x -= W; else if (dx < -W / 2) x += W; }
      xs[k] = x; ys[k] = y;
      at[k] = k ? at[k - 1] + (Math.abs(y - ys[k - 1]) > 1.5 || Math.abs(x - xs[k - 1]) > 1.5 ? 0 : Math.hypot(x - xs[k - 1], y - ys[k - 1])) : 0;
    }
    return { xs, ys, at, len: at[n - 1] || 1 };
  }
  // the ways between seats by land (found with the roads), and by sea, found when first wanted:
  // the cheapest way from seat to seat over the region's own land and the open sea
  const seaWet = j => GR.h8[j] <= 0 && !GR.lake[j];
  function seaOpen(book, a, b) {
    const sites = townSites(), cost = (i, j, diag) => (diag ? 1.41 : 1) * (seaWet(j) ? 0.5 : wayCost(i, j, false));
    return wayOpen(book, sites[a][0], q => seaWet(q) || landOf(q, a, b), sites[b][0], cost);
  }
  // a ship sails from shore to shore: the legs over land to the seats are left to the carts
  function seaPath(w, b) {
    const p = wayBack(w, townSites()[b][0]); let k0 = -1, k1 = -1;
    if (p) for (let k = 0; k < p.length; k++) if (seaWet(p[k])) { if (k0 < 0) k0 = k; k1 = k; }
    return k1 - k0 >= 2 ? carPath(p.slice(Math.max(0, k0 - 1), k1 + 2)) : null;
  }
  function seaWays(j) {
    const want = j.l.filter(l => l[2] && !TRADE.sea.has(l[0] * 1000 + l[1]));
    TRADE.seaJ = j;
    if (!want.length || TRADE.seaIdle) return;
    // (items 933 and 980. All the ways wanted were found in one idle task, and one frame just after a game opened took
    // 1933 ms; then one way a task, each still a search over the world's waters of 60 to 120 ms, two or three times that
    // on a slow machine, and a game's first half minute held one every quarter second. Now a search is carried on for
    // SEA_TURN ms at a time and left where it stands. The same ways, found in the same order.)
    const run = TRADE.seaIdle = { of: GR }, [a, b] = want[0];
    const soon = f => window.requestIdleCallback ? requestIdleCallback(f, { timeout: 250 }) : setTimeout(f, 30);
    let w = null;
    const turn = () => {
      if (TRADE.seaIdle !== run) return;
      if (GR !== run.of || !started) { TRADE.seaIdle = 0; TRADE.seaBook = null; return; }
      if (!w) w = seaOpen(TRADE.seaBook || (TRADE.seaBook = wayBook()), a, b);
      TRADE.turns++; if (!wayRun(w, SEA_TURN)) { soon(turn); return; }
      TRADE.sea.set(a * 1000 + b, seaPath(w, b));
      TRADE.seaIdle = 0;
      // (the ships set out when the last of the ways is found; until then the next search follows at once)
      if (want.length > 1 && TRADE.seaJ) seaWays(TRADE.seaJ); else { TRADE.cars = null; TRADE.seaBook = null; }
    };
    soon(turn);
  }
  const SEA_TURN = 5;   // ms
  // the caravans of this week: [way, good, forward, phase, kind, tiles a second, lane] (kind: 0
  // cart, 1 train, 2 ship)
  function tradeCars() {
    const j = tradePull(); if (!j || !WAY.links) return [];
    if (!TRADE.land) { TRADE.land = new Map(); for (const [a, b, p] of WAY.links) TRADE.land.set(a * 1000 + b, carPath(p)); }
    seaWays(j);
    const gr = wayGrades(), key = TRADE.key + "|" + TRADE.sea.size + "|" + gr.join("");
    if (TRADE.cars && TRADE.carsKey === key) return TRADE.cars;
    const cars = [];
    j.l.forEach((l, li) => {
      const [a, b, sea] = l, way = (sea ? TRADE.sea : TRADE.land).get(a * 1000 + b); if (!way) return;
      const goods = laneGoods(l, j), worth = goods.reduce((s, x) => s + x[1], 0); if (worth < CAR_MIN) return;
      const n = Math.min(CAR_MAX, Math.ceil(worth / (sea ? SHIP_LOAD : CAR_LOAD))), kind = sea ? 2 : Math.min(gr[a], gr[b]) === 2 ? 1 : 0;
      const pace = sea ? CAR_PACE.sea : kind === 1 ? CAR_PACE.rail : Math.min(gr[a], gr[b]) === 1 ? CAR_PACE.road : CAR_PACE.track;
      // each caravan takes the good whose share of the lane's worth its place falls in; its
      // phase is its own (a caravan added does not move the others)
      for (let k = 0; k < n; k++) {
        let c = 0, pick = goods[0]; for (const x of goods) { c += x[1]; if (c >= (k + 0.5) / n * worth) { pick = x; break; } }
        cars.push([way, pick[0], pick[2], ghash(a * 977 + b * 13 + k, 61), kind, pace, li, Math.max(1, Math.round(worth / n / (sea ? SHIP_LOAD : CAR_LOAD)))]);   // (the last: the loads this one stands for, its file's length)
      }
    });
    TRADE.carsKey = key; return (TRADE.cars = cars);
  }
  // the pictures (art slice 8, item 465; Raven, 9 Dec: the vehicles and boats "look wacky cartoony
  // next to the distinguished isometric buildings"): low blocks drawn the way the buildings are,
  // with the same ink edge and the pack's own colours. C is the load, its good's ink mixed halfway
  // to the cut line, so a load reads without shouting. [rows, depth in dots]
  const CAR_ART = [
    [[".CCC.", "CCCCC", "EEEEE"], 2],                    // cart: a covered load on its bed
    [["KK.CCC", "KKKCCC", "KKKCCC"], 3],                 // train: an engine and a wagon
    [["..D...", ".CCC..", ".CCC..", "EEEEEE"], 4],       // ship: a sail in its load's colour over the hull
  ];
  // the end of a vehicle, for a way that runs up or down the screen: each course's own stuff,
  // as wide as the vehicle was deep, and as deep as it was long
  const carEnd = rows => rows.map(r => { const t = {}; let best = ".", n = 0; for (const ch of r) if (ch !== "." && (t[ch] = (t[ch] || 0) + 1) > n) { n = t[ch]; best = ch; } return best; });
  function carSprite(kind, p, col, night, end) {
    const key = "car|" + kind + "|" + p + "|" + col + "|" + night + "|" + !!end; let c = WAY.sprites.get(key); if (c) return c;
    const [A, D] = CAR_ART[kind], k = night ? 0.5 : 1, l2 = hex(C("line2")), load = hex(col).map((v, i) => Math.round((v + l2[i]) / 2));
    const kk = c3 => c3.map(v => Math.round(v * k)), pal = ch => kk(ch === "C" ? load : SPAL[ch]);
    c = end ? isoPic(carEnd(A).map(ch => ch.repeat(D)), pal, p, A[0].length) : isoPic(A, pal, p, D);
    WAY.sprites.set(key, c); return c;
  }
  // whether the caravans are on the map now: on the living map's ground, as near as its roads
  const tradeCarsOn = () => LOOP && started && !!GR && !!F && GL === "terrain" && !chartOn() && !!SL[2] && cw >= ROADS_NEAR;
  // How large a mover stands (item 730; Raven, 22 Dec 2026, of the people and vehicles on the
  // map: "they are too large in scale for their representation on the map, even if we're not
  // shooting for 1:1, it doesnt have verisimilitude yet. and i'd like it to"). Thesis: a cart is
  // drawn the way the buildings are, at the buildings' own unit, so it reads at any zoom. Counter:
  // a cart then stands as large as a works and a walker as tall as a town, and a busy road looks
  // like a quiet one with bigger toys on it. Synthesis: what a mover is drawn as follows the zoom,
  // and it is always smaller than the buildings. Far out there is no single cart or person: a
  // caravan is a few grains moving along the road. Nearer, it is a file of small wagons, a wagon
  // for every CAR_LOAD it carries, so a busy road is a long file and not a large cart. Only at the
  // closest zoom is each drawn as a thing, at half the buildings' unit. People are counted the
  // same way: grains, then a knot of small figures, then the counted figure. Each keeps to the
  // road's line, casts a small shadow, carries a lamp by night, and a ship leaves a wake.
  const MOVER_MID = 10, MOVER_NEAR = 18;   // CSS pixels a tile at which movers become convoys, then single things
  const moverTier = () => cw < MOVER_MID ? 0 : cw < MOVER_NEAR ? 1 : 2;
  const FILE_MOST = 5;                     // wagons in one file at most
  // where a way stands `d` tiles along it: [x, y, the way it runs there]
  function wayAt(way, d) {
    d = Math.max(0, Math.min(way.len, d));
    const A = way.at; let lo = 0, hi = A.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (A[m] <= d) lo = m; else hi = m; }
    const f = A[hi] > A[lo] ? (d - A[lo]) / (A[hi] - A[lo]) : 0;
    return [way.xs[lo] + (way.xs[hi] - way.xs[lo]) * f, way.ys[lo] + (way.ys[hi] - way.ys[lo]) * f, way.xs[hi] - way.xs[lo], way.ys[hi] - way.ys[lo]];
  }
  const wetAt = (x, y) => { const i = Math.min(H - 1, Math.max(0, y | 0)) * W + ((((x | 0) % W) + W) % W); return !!GR && GR.h8[i] <= 0 && !GR.lake[i]; };
  // drawn on the sparks' canvas, which is drawn again a frame at a time: the map beneath is not
  // (the carts, the people, the pickets and the houses of debate each add themselves to `out`, and `livingMovers` draws them)
  function tradeCaravans(out) {
    if (!tradeCarsOn()) return;
    const cars = tradeCars(); if (!cars.length) return;
    const tier = moverTier(), u = livUnit(), p = Math.max(1, Math.round(u / 4)), sun = nightOn() && NIGHT.phase !== null ? sunDir() : null;
    const g1 = Math.max(2, Math.round(cw / 4)), q = Math.max(1, Math.round(cw / 7)), lamp = "rgb(" + LIT.join(",") + ")";
    for (const [way, g, fwd, ph, kind, pace, , file] of cars) {
      let s = (TRADE.t * pace / way.len + ph) % 1; if (fwd) s = 1 - s;   // (each way runs from the second seat to the first)
      const d = s * way.len, dir = fwd ? -1 : 1;
      const [x0, y, wdx, wdy] = wayAt(way, d), x = ((x0 % W) + W) % W;
      const sx = x * cw, sy = y * chh; if (!seen(sx, sy, 24)) continue;
      const i = Math.min(H - 1, y | 0) * W + (x | 0), night = livingDark(sun, i) < -0.04, col = C(GOOD_INK[g]);
      TRADE.drawn++; if (BENCH) TRADE.at.push(Math.round(sx) + "," + Math.round(sy));
      if (tier < 2) {
        // a file behind the leader, each a grain (far) or a small wagon (nearer), on the road's own line
        const n = kind === 2 ? 1 : Math.max(1, Math.min(FILE_MOST, file || 1)), gap = (tier ? 3 * q + 1 : g1 + 1) / cw;
        for (let k = 0; k < n; k++) {
          const [fx0, fy] = wayAt(way, d - dir * k * gap), fx = Math.round((((fx0 % W) + W) % W) * cw), py = Math.round(fy * chh), g2 = tier ? 2 * q + 1 : g1;
          out.push(standing(fx, py, [-g2, -g2, g2, g2], 0, ctx => {
          if (!tier) {
            ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fillRect(fx - (g1 >> 1), py - (g1 >> 1) + 1, g1, g1);
            ctx.fillStyle = night && !k ? lamp : kind === 2 ? C("fg") : col; ctx.fillRect(fx - (g1 >> 1), py - (g1 >> 1), g1, g1);
          } else if (kind === 2) {
            // a small hull under one sail in its load's ink, and the wake behind it
            const L = Math.hypot(wdx * cw, wdy * chh) || 1, bx = -dir * wdx * cw / L, by = -dir * wdy * chh / L;
            ctx.fillStyle = "rgba(255,255,255,0.35)"; for (let w = 1; w <= 3; w++) ctx.fillRect(Math.round(fx + bx * w * 2 * q), Math.round(py + by * w * 2 * q), q, q);
            ctx.fillStyle = INKS; ctx.fillRect(fx - 2 * q, py, 4 * q, q);
            ctx.fillStyle = night ? rgbs(hex(col), 0.5) : col; ctx.fillRect(fx - q, py - 2 * q, 2 * q, 2 * q);
          } else {
            ctx.fillStyle = "rgba(0,0,0,0.45)"; ctx.fillRect(fx - q, py + 1, 2 * q + 1, q);                     // its shadow on the road
            ctx.fillStyle = INKS; ctx.fillRect(fx - q, py, 2 * q, 1);                                           // the bed
            ctx.fillStyle = night ? rgbs(hex(col), 0.5) : kind === 1 && !k ? "rgb(" + SPAL.K.join(",") + ")" : col; ctx.fillRect(fx - q, py - q, 2 * q, q);   // the load (a train's engine leads)
            if (night && !k) { ctx.fillStyle = lamp; ctx.fillRect(fx, py - q, 1, 1); }
          }
          }));
        }
        continue;
      }
      // the closest zoom: the vehicle itself, at half the buildings' unit
      // turned to its lane: side on along a way that runs across the screen, end on along one that
      // runs up or down it (four headings: each pair is one picture and its mirror)
      const ddx = wdx * dir, ddy = wdy * dir, end = Math.abs(ddy) > Math.abs(ddx) * 1.2;
      const east = end ? ddy >= 0 : ddx >= 0, turn = east === FLIP;
      const c = carSprite(kind, p, col, night, end);
      const X0 = Math.round(sx), Y0 = Math.round(sy), half = Math.round(c.width / 2);
      out.push(standing(X0, Y0, [-half, p - c.ay, half + 1, p - c.ay + c.height], 0, ctx => upright(ctx, X0, Y0, () => {
        if (kind === 2) { const L = Math.hypot(ddx * cw, ddy * chh) || 1; ctx.fillStyle = "rgba(255,255,255,0.3)"; for (let w = 1; w <= 4; w++) ctx.fillRect(Math.round(-ddx * cw / L * (c.width / 2 + w * 2 * p)) * (FLIP ? -1 : 1), Math.round(-ddy * chh / L * (c.width / 2 + w * 2 * p)) * (FLIP ? -1 : 1), p, p); }
        else { ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(-Math.round(c.width / 2) + p, p, c.width - p, p); }
        if (turn) ctx.scale(-1, 1); ctx.drawImage(c, -Math.round(c.width / 2), -c.ay + p);
        if (night) { ctx.fillStyle = lamp; ctx.fillRect(Math.round(c.width / 2) - p, -p, p, p); }
      }, 24)));
    }
  }
  // the clock of the caravans: it runs while the game's clock runs, and holds still when paused
  function tradeTick(ms) { if (timer && !document.hidden && !still) TRADE.t += Math.min(0.2, ms / 1000) * CAR_SPEED[speed - 1]; }

  // ---------- people on the road (item 418, release 3) ----------
  // Thesis (the migration design): the people the engine moved last year should be seen on the
  // road, as the caravans are, so a famine or a war reads as a road filling. Counter: a walker
  // for every head is a crowd that hides the land, and walkers that drift about when no one moved
  // are motion for its own sake (the motion rule). Synthesis: each flow of last year (the engine's
  // `moves`) sends a walker for every WALK_LOAD people, WALK_MAX at most, from the seat of the
  // region they left to the seat of the one they reached, by the road where there is one and
  // straight over where there is not (a sea crossing, a track). Those fleeing a war wear war's
  // red; the rest wear the realm view's ink, the colour of the order they left (yours where they
  // left your realm). They walk on the caravans' clock, so only while the game runs (rule 388),
  // and only as near as the roads are drawn; they are relations between places, and peel with
  // that stratum.
  const WALK_LOAD = 40;      // people a walker stands for
  const WALK_MIN = 10;       // a flow of fewer people than this sends none
  const WALK_MAX = 4;        // walkers on one flow at most
  const WALK_PACE = 0.4;     // tiles a second at speed 3 (slower than a cart)
  const WHY_WORDS = ["hunger", "work", "land", "wages", "war"];
  const MOVES = { key: "", j: [], walkers: null, wkey: "", drawn: 0 };
  function movesReset() { Object.assign(MOVES, { key: "", j: [], walkers: null, wkey: "" }); }
  // the engine's last year of moves, read again only when the year has turned
  function movesPull() {
    if (!F) return [];
    const key = String(F.y);
    if (key !== MOVES.key) { MOVES.key = key; X.moves_json(); const j = JSON.parse(outText()); MOVES.j = Array.isArray(j) ? j : []; MOVES.walkers = null; }
    return MOVES.j;
  }
  // a straight way between two seats, the east-west seam unwrapped, for a flow with no road
  function seatLine(a, b) {
    const [x1, y1] = world.regions[a].cap, [x2, y2] = world.regions[b].cap;
    let dx = x2 - x1; if (dx > W / 2) dx -= W; else if (dx < -W / 2) dx += W;
    const dy = y2 - y1, n = Math.max(2, Math.ceil(Math.hypot(dx, dy))), xs = new Float32Array(n), ys = new Float32Array(n), at = new Float32Array(n);
    for (let k = 0; k < n; k++) { const f = k / (n - 1); xs[k] = x1 + 0.5 + dx * f; ys[k] = y1 + 0.5 + dy * f; at[k] = f * Math.hypot(dx, dy); }
    return { xs, ys, at, len: at[n - 1] || 1 };
  }
  // this year's walkers: [way, backwards along it, phase, colour key]
  function moveWalkers() {
    const j = movesPull(); if (!j.length || !WAY.links) return [];
    if (!TRADE.land) { TRADE.land = new Map(); for (const [a, b, p] of WAY.links) TRADE.land.set(a * 1000 + b, carPath(p)); }
    if (MOVES.walkers && MOVES.wkey === MOVES.key) return MOVES.walkers;
    const out = [];
    for (const [from, to, n, why] of j) {
      if (n < WALK_MIN || !world.regions[from] || !world.regions[to]) continue;
      // a road's way runs from its second seat to its first
      let way = TRADE.land.get(from * 1000 + to), back = true;
      if (!way) { way = TRADE.land.get(to * 1000 + from); back = false; }
      if (!way || Math.abs(way.ys[0] - way.ys[way.ys.length - 1]) > 90) { way = seatLine(from, to); back = false; }
      const k = Math.min(WALK_MAX, Math.ceil(n / WALK_LOAD)), ink = why === 4 ? "war" : F.r[from] && F.r[from][14] ? "own" : "mode" + (F.r[from] ? F.r[from][0] : 4);
      for (let q = 0; q < k; q++) out.push([way, back, ghash(from * 977 + to * 13 + q * 7 + why, 67), ink, Math.max(2, Math.min(6, Math.round(n / k / 8)))]);   // (the last: how many figures stand for it when drawn as a knot)
    }
    MOVES.wkey = MOVES.key; return (MOVES.walkers = out);
  }
  const walkInk = k => k === "war" ? C("red") : k === "own" ? S("own") : MODE_COL[+k.slice(4)] || C("gray");
  // a walker is the counted figure (item 459, art slice 4) on the road: the same bare-headed
  // glyph the region card counts people with, in the ink of why they left, its legs in one of
  // two steps. One glyph for people wherever they are counted or seen.
  // (the second step only: the first is the figure's own legs, read when drawn, as the figures load after this part)
  const WALK_STEP = ["..X.X..", "..XX...", "..XX..."];
  function walkSprite(step, p, col, night) {
    const key = "walk|" + step + "|" + p + "|" + col + "|" + night; let c = WAY.sprites.get(key); if (c) return c;
    const A = CF_HEAD.bare.concat(CF_BODY.slice(0, -3), step ? WALK_STEP : CF_BODY.slice(-3)).slice(2), h = A.length, w = A[0].length, k = night ? 0.5 : 1;
    const q = Math.max(1, Math.round(p * 0.6)), coat = [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16));
    c = document.createElement("canvas"); c.width = w * q + 2; c.height = h * q + 2; const x = c.getContext("2d");
    x.fillStyle = INKS;
    for (let r = 0; r < h; r++) for (let j = 0; j < w; j++) if (A[r][j] === "X") x.fillRect(j * q, r * q, q + 2, q + 2);
    x.fillStyle = rgbs(coat, k);
    for (let r = 0; r < h; r++) for (let j = 0; j < w; j++) if (A[r][j] === "X") x.fillRect(1 + j * q, 1 + r * q, q, q);
    WAY.sprites.set(key, c); return c;
  }
  const walkersOn = () => LOOP && started && !!GR && !!F && GL === "terrain" && !chartOn() && !!SL[2] && cw >= ROADS_NEAR && movesPull().length > 0;
  function livingWalkers(out) {
    if (!walkersOn()) return;
    const ws = moveWalkers(); if (!ws.length) return;
    const tier = moverTier(), sun = nightOn() && NIGHT.phase !== null ? sunDir() : null, step = Math.floor(TRADE.t * 3) % 2;
    const g1 = Math.max(1, Math.round(cw / 5)), q = Math.max(1, Math.round(cw / 9)), p = cw >= 30 ? 3 : 2;   // (the figure's unit at the closest zoom: `walkSprite` draws at six tenths of it)
    for (const [way, back, ph, ink, knot] of ws) {
      let s = (TRADE.t * WALK_PACE / way.len + ph) % 1; if (back) s = 1 - s;
      const [x0, y, wdx] = wayAt(way, s * way.len), x = ((x0 % W) + W) % W;
      const sx = x * cw, sy = y * chh; if (!seen(sx, sy, 24)) continue;
      const i = Math.min(H - 1, y | 0) * W + (x | 0), night = livingDark(sun, i) < -0.04, col = walkInk(ink), X0 = Math.round(sx), Y0 = Math.round(sy);
      MOVES.drawn++;
      // over open water they are a boat's load, not people standing on the sea
      if (wetAt(x, y)) {
        const b = tier ? q : g1;
        out.push(standing(X0, Y0, [-2 * b, -b, 2 * b, b], 0, ctx => {
          ctx.fillStyle = INKS; ctx.fillRect(X0 - 2 * b, Y0, 4 * b, b);
          ctx.fillStyle = night ? rgbs(hex(col), 0.5) : col; ctx.fillRect(X0 - b, Y0 - b, 2 * b, b);
        }));
        continue;
      }
      if (tier < 2) {
        // a knot of people: grains far out, small figures nearer, a figure for so many heads
        const n = tier ? knot || 3 : Math.min(3, knot || 2), w = tier ? q : g1, h = tier ? 2 * q : g1;
        for (let k = 0; k < n; k++) {
          const ox = Math.round((ghash(k * 31 + 5, (ph * 1000) | 0) - 0.5) * (tier ? 5 * q : 3 * g1)), oy = Math.round((ghash(k * 17 + 3, (ph * 977) | 0) - 0.5) * (tier ? 3 * q : 2 * g1));
          // (each figure of a knot keeps its own step, a pixel's bob on the caravans' clock, so a crowd walks and does not slide)
          const bob = tier && (Math.floor(TRADE.t * 3 + k * 0.37 + ph * 7) & 1) ? 1 : 0;
          out.push(standing(X0 + ox, Y0 + oy, [-w, -h - 1, w + 1, h + 1], 0, ctx => {
            ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(X0 + ox, Y0 + oy - h + 1, w + 1, h);
            ctx.fillStyle = night ? rgbs(hex(col), 0.5) : col; ctx.fillRect(X0 + ox, Y0 + oy - h - bob, w, h);
          }));
        }
        continue;
      }
      const east = wdx * (back ? -1 : 1) >= 0, turn = east === FLIP;
      const c = walkSprite(step, p, col, night), half = Math.round(c.width / 2);
      out.push(standing(X0, Y0, [-half, 1 - c.height, half + 1, 1], 0, ctx => upright(ctx, X0, Y0, () => { ctx.fillStyle = "rgba(0,0,0,0.35)"; ctx.fillRect(-Math.round(c.width / 2) + 1, 0, c.width - 1, 1); if (turn) ctx.scale(-1, 1); ctx.drawImage(c, -half, -c.height + 1); }, 24)));
    }
  }
  // who came and went last year, by reason: [came, went, came by reason, went by reason]
  function movesOf(r) {
    const came = [0, 0, 0, 0, 0], went = [0, 0, 0, 0, 0];
    for (const [a, b, n, why] of movesPull()) { if (b === r) came[why] += n; if (a === r) went[why] += n; }
    return [came.reduce((x, y) => x + y, 0), went.reduce((x, y) => x + y, 0), came, went];
  }
  const whyList = v => v.map((n, k) => [n, k]).filter(x => x[0] >= 0.5).sort((x, y) => y[0] - x[0]).slice(0, 2).map(([n, k]) => WHY_WORDS[k] + " " + Math.round(n).toLocaleString()).join(", ");
  // a region's line in the map's tooltip
  function movesLine(r) {
    if (!started) return "";
    const [c, w, cv, wv] = movesOf(r); if (c < 0.5 && w < 0.5) return "";
    return '<span class="wk">Last year ' + (c >= 0.5 ? Math.round(c).toLocaleString() + " came (" + whyList(cv) + ")" : "") + (c >= 0.5 && w >= 0.5 ? " · " : "") + (w >= 0.5 ? Math.round(w).toLocaleString() + " went (" + whyList(wv) + ")" : "") + "</span>";
  }
  // the region card's row: who came, who went, and the reason most of them had
  function movesRow(r) {
    if (!started) return "";
    const [c, w, cv, wv] = movesOf(r); if (c < 0.5 && w < 0.5) return "";
    // counted figures (item 459): who came and who went on one unit, the reason most had after
    const why = v => esc(whyList(v));
    return '<div class="moves"><span class="lbl">' + tt("migration", "last year") + "</span>" + cfRows([
      { html: "came", n: c, head: "bare", tone: "var(--growth)", note: why(cv), title: "People who arrived here from other regions in the last year" },
      { html: "went", n: w, head: "bare", tone: "var(--loss)", note: why(wv), title: "People who left here for other regions in the last year" },
    ], { room: 16 }) + "</div>";
  }
  // the region card's enclosure badges (item 439): how much of the lords' land is hedged into
  // farms, whether the hedges are going up, and how many tenancies were bought out
  function enclosureRow(r) {
    const e = F.sel && F.sel.enc; if (!e || !F.r[r] || F.r[r][0] !== 0 || (e[0] < 0.005 && e[1] <= 0)) return "";
    return '<div class="badges enclosure"><span class="lbl">' + tt("enclosure", "enclosed") + "</span> " + badge(pct(e[0]) + " of the land", e[0] >= 0.3 ? "orange" : "", "The commons and open strips taken into the lords' own farms. Past 30% a crisis that would have the lords give ground turns them landlords") +
      (e[1] > 0.0005 ? badge("hedges going up", e[1] >= 0.009 ? "orange" : "", "Enclosed last year: " + (e[1] * 100).toFixed(1) + " points") : e[1] < -0.0005 ? badge("commons coming back", "aqua", "Given back last year: " + (-e[1] * 100).toFixed(1) + " points") : "") +
      (e[2] > 0.005 ? badge(pct(e[2]) + " bought out", "aqua", "Enclosed land whose tenants the treasury bought out: they keep a farm") : "") + "</div>";
  }
  // the region card's know-how badges (item 440): what partners' better tools teach, and the
  // foreign engineers' years
  function learnRow(r) {
    const l = F.sel && F.sel.learn; if (!l || !F.r[r] || (l[0] < 1.005 && l[2] <= 0)) return "";
    return '<div class="badges learn"><span class="lbl">' + tt("know-how", "know-how") + "</span> " + (l[0] >= 1.005 ? badge("investment buys +" + Math.round((l[0] - 1) * 100) + "%", "aqua", "What partners' better tools teach: each unit invested in tools here buys this much more. Partners work with " + l[1].toFixed(2) + " tools a head") : "") +
      (l[2] > 0 ? badge("engineers " + l[2] + (l[2] === 1 ? " year" : " years"), "yellow", "Foreign engineers on contract here: the region learns from its best partner at twice its reach") : "") + "</div>";
  }
  // ?bench: the moves as the page holds them, for tools/page/migration.js
  if (BENCH) BENCH.moves = () => { const j = movesPull(); const ws = moveWalkers(); const big = j.slice().sort((a, b) => b[2] - a[2])[0], cap = big ? world.regions[big[0]].cap : null; return { j, load: [WALK_LOAD, WALK_MIN, WALK_MAX], at: cap ? cap[1] * W + cap[0] : -1, to: big ? big[1] : -1, line: big ? movesLine(big[1]) : "", row: big ? movesRow(big[1]) : "", flows: j.length, people: j.reduce((s, f) => s + f[2], 0), walkers: ws.length, war: ws.filter(w => w[3] === "war").length, drawn: MOVES.drawn, on: walkersOn(), t: TRADE.t, key: MOVES.key }; };

  // The Trade chart (items 91 and 133): the realms view of one good. Each region's stain is how
  // its price stands against the world's middle price of that good: dear warm, cheap cool, and
  // red where people go without. The lanes that carried it last week are rays between the seats,
  // wider as more went, a head pointing the way it went, dashed by sea. Drawn as the causes
  // chart is: dark ground, stains, rays and nodes.
  function tradeMid(j, g) { const v = j.p.map(p => p[g]).sort((a, b) => a - b); return v[v.length >> 1] || 1; }
  function tradeStain(r) {
    const j = tradePull(); if (!j || !j.p[r]) return [C("faint"), 0.1];
    const g = TRADE.g, sh = j.s[r][g], lr = Math.log2(j.p[r][g] / tradeMid(j, g));
    if (sh >= 0.05) return [C("red"), Math.min(1, 0.45 + 1.5 * sh)];
    return [lr >= 0 ? C("orange") : C("aqua"), Math.min(1, 0.22 + 1.2 * Math.abs(lr))];
  }
  function tradeChart(ctx) {
    const j = tradePull(); if (!j) return;
    const g = TRADE.g, top = Math.max(1e-6, ...j.l.map(l => Math.abs(l[3][g])));
    const at = r => { const [x, y] = world.regions[r].cap; return [x + 0.5, y + 0.5]; };
    ctx.lineCap = "round";
    for (const l of j.l) {
      const [a, b, sea, q] = l; let [x1, y1] = at(a), [x2, y2] = at(b);
      if (x2 - x1 > W / 2) x2 -= W; else if (x1 - x2 > W / 2) x2 += W;
      if (Math.abs(y2 - y1) > 90 || Math.abs(x2 - x1) > 90) continue;   // (a lane across the pole is not drawn: its seats lie half a world apart on the plane)
      if (q[g] < 0) [x1, y1, x2, y2] = [x2, y2, x1, y1];
      const X1 = x1 * cw, Y1 = y1 * chh, X2 = x2 * cw, Y2 = y2 * chh, v = Math.abs(q[g]) / top;
      ctx.setLineDash(sea ? [5, 4] : []);
      if (v < 0.06) continue;   // (a lane that carried next to none of it is left out: the chart shows where it went)
      const w = 0.8 + 2.6 * Math.sqrt(v), col = C("fg");
      for (const [lw, a] of [[w + 4, 0.13], [w, 0.95]]) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.globalAlpha = a; ctx.beginPath(); ctx.moveTo(X1, Y1); ctx.lineTo(X2, Y2); ctx.stroke(); }
      ctx.setLineDash([]);
      // (a still head two thirds of the way along stands only where no motion is wanted: the
      // travelling marks of item 641 say the direction otherwise)
      if (!still) continue;
      const L = Math.hypot(X2 - X1, Y2 - Y1) || 1, ux = (X2 - X1) / L, uy = (Y2 - Y1) / L, mx = X1 + (X2 - X1) * 0.66, my = Y1 + (Y2 - Y1) * 0.66, hs = 2.5 + 0.9 * w;
      ctx.globalAlpha = 1; ctx.fillStyle = C(GOOD_INK[g]); ctx.strokeStyle = C("deep"); ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(mx + ux * hs, my + uy * hs); ctx.lineTo(mx - ux * hs * 0.7 - uy * hs * 0.7, my - uy * hs * 0.7 + ux * hs * 0.7); ctx.lineTo(mx - ux * hs * 0.7 + uy * hs * 0.7, my - uy * hs * 0.7 - ux * hs * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.setLineDash([]); ctx.globalAlpha = 1; ctx.lineCap = "butt";
  }
  // The goods on the move (item 641; Raven, 17 Dec 2026: the map displays "don't really move or
  // visually indicate gameplay or trends of systems"). Thesis: a ray with one head says where a
  // good went. Counter: nothing on the chart moves, so a lane that carries the realm's bread reads
  // like one that carries a cartload, and the eye has to find each head to learn the direction.
  // Synthesis: along every ray drawn, marks in the good's ink travel from the seat that sold to
  // the seat that bought, larger on a lane that carried more. They run on the caravans' clock, so
  // they move while the game's clock runs and stand still when it is paused.
  const FLOW_GAP = 24, FLOW_PACE = 16;
  const tradeFlowOn = () => started && !!F && overlay === "trade" && chartOn() && !!SL[2];
  function tradeFlow(ctx) {
    if (!tradeFlowOn()) return;
    const j = tradePull(); if (!j) return;
    const g = TRADE.g, top = Math.max(1e-6, ...j.l.map(l => Math.abs(l[3][g])));
    const at = r => { const [x, y] = world.regions[r].cap; return [x + 0.5, y + 0.5]; };
    ctx.save(); ctx.fillStyle = C(GOOD_INK[g]); ctx.strokeStyle = C("deep"); ctx.lineWidth = 1;
    for (const l of j.l) {
      const [a, b, , q] = l; let [x1, y1] = at(a), [x2, y2] = at(b);
      if (x2 - x1 > W / 2) x2 -= W; else if (x1 - x2 > W / 2) x2 += W;
      if (Math.abs(y2 - y1) > 90 || Math.abs(x2 - x1) > 90) continue;
      if (q[g] < 0) [x1, y1, x2, y2] = [x2, y2, x1, y1];
      const v = Math.abs(q[g]) / top; if (v < 0.06) continue;
      const X1 = x1 * cw, Y1 = y1 * chh, X2 = x2 * cw, Y2 = y2 * chh, L = Math.hypot(X2 - X1, Y2 - Y1); if (L < FLOW_GAP) continue;
      const ux = (X2 - X1) / L, uy = (Y2 - Y1) / L, hs = 3.5 + 3 * Math.sqrt(v);
      // (each lane's marks keep their own place in the step, so the chart does not pulse as one)
      for (let d = (TRADE.t * FLOW_PACE + ghash(a * 31 + b, 7) * FLOW_GAP) % FLOW_GAP; d < L; d += FLOW_GAP) {
        const mx = X1 + ux * d, my = Y1 + uy * d;
        if (!seen(mx, my, 8)) continue;
        ctx.beginPath(); ctx.moveTo(mx + ux * hs, my + uy * hs); ctx.lineTo(mx - ux * hs * 0.7 - uy * hs * 0.7, my - uy * hs * 0.7 + ux * hs * 0.7); ctx.lineTo(mx - ux * hs * 0.7 + uy * hs * 0.7, my - uy * hs * 0.7 - ux * hs * 0.7); ctx.closePath(); ctx.fill(); ctx.stroke();
        TRADE.flow++;
      }
    }
    ctx.restore();
  }
  // the chart's key: the good it shows, picked from the row, and what its colours say
  function tradeKey() {
    // (each good is its sign alone, but the one shown, which carries its name: the key is one line)
    const pick = (world.goods || []).map((n, g) => '<button type="button" class="badge" data-tradeg="' + g + '" aria-pressed="' + (g === TRADE.g) + '" aria-label="' + esc(n) + '" title="' + esc(n) + '" style="--b:var(--' + GOOD_INK[g] + ')">' + GOOD_GLYPH[g] + (g === TRADE.g ? " " + esc(n) : "") + "</button>").join("");
    return '<span class="tgoods">' + pick + "</span> " + [["red", "short"], ["orange", "dear"], ["aqua", "cheap"]].map(([c, l]) => '<span><i style="background:var(--' + c + ')"></i>' + l + "</span>").join(" ");
  }
  $("key").addEventListener("click", e => { const b = e.target.closest("[data-tradeg]"); if (!b) return; TRADE.g = +b.dataset.tradeg; drawMap(); });
  // a region's line in the map's tooltip, in the Trade chart
  function tradeLine(r) {
    const j = tradePull(); if (!j || !j.p[r] || !world.goods) return "";
    const g = TRADE.g, p = j.p[r][g], mid = tradeMid(j, g), sh = j.s[r][g];
    let net = 0; for (const [a, b, , q] of j.l) { if (a === r) net -= q[g]; else if (b === r) net += q[g]; }
    return '<span class="wk">' + esc(world.goods[g]) + " " + p.toFixed(2) + " (the world's middle " + mid.toFixed(2) + ")" + (sh >= 0.05 ? " · " + pct(sh) + " short" : "") + (Math.abs(net) >= 0.5 ? " · " + (net > 0 ? "brought in " : "sent out ") + Math.round(Math.abs(net)).toLocaleString() + " a month" : "") + "</span>";
  }
  // ?bench: the trade as the page holds it, for tools/page/trade.js
  if (BENCH) BENCH.trade = () => { const j = tradePull(); const cars = tradeCars(); return { lanes: j ? j.l.length : 0, sea: j ? j.l.filter(l => l[2]).length : 0, worth: j ? j.l.map(l => laneGoods(l, j).reduce((s, x) => s + x[1], 0)) : [], cars: cars.length, kinds: [0, 1, 2].map(k => cars.filter(c => c[4] === k).length), goods: cars.map(c => c[1]), each: cars.map(c => [c[6], c[1], c[2] ? 1 : 0, c[4]]), l: j ? j.l : [], load: [CAR_LOAD, SHIP_LOAD, CAR_MIN, CAR_MAX], land: TRADE.land ? TRADE.land.size : 0, seaWays: [...TRADE.sea.values()].filter(Boolean).length, seaTried: TRADE.sea.size, t: TRADE.t, drawn: TRADE.drawn, on: tradeCarsOn(), g: TRADE.g, at: TRADE.at.join(" ") }; };

  // ---------- strike pickets (item 63) ----------
  // Thesis (the backlog): a strike or a rising shows on the land where it is, as people out in
  // the street. Counter: the map already marks every cause beside its seat, and figures that
  // stand for nothing are crowd decoration (a cause's strength, how many it could turn out, sits
  // at its ceiling in most strikes, so it cannot be the count). Synthesis: a picket line at one
  // of the region's towns, a figure for every twentieth of its hands out of work (the share the
  // engine empties its buildings by), ten at most: placards in a strike's orange, flags in a
  // rising's red. The placards rise and fall in turn while the clock runs and hold still when
  // paused (rule 388); a petition, which puts no one out, draws none. Drawn with the caravans,
  // as near as the towns.
  const PICKET_SHARE = 0.05, PICKET_MAX = 10;
  const PICKETS = { drawn: 0 };
  const picketCount = r => { const out = F.r[r] ? F.r[r][18] || 0 : 0; return out > 0.004 ? Math.min(PICKET_MAX, Math.ceil(out / PICKET_SHARE - 1e-9)) : 0; };
  const picketsOn = () => LOOP && started && !!GR && !!F && !chartOn() && !!SL[4] && markCell() >= TOWN_NEAR && F.r.some((s, r) => picketCount(r) > 0);
  // where a region's pickets stand: its largest town but the seat's, or the seat's where it has
  // only the one
  function picketTown(r) {
    livingNow(); let seat = -1;
    for (const [i, , , isSeat] of LIV.towns) if (world.region[i] === r) { if (!isSeat) return i; if (seat < 0) seat = i; }
    return seat;
  }
  function livingPickets(out) {
    if (!picketsOn()) return;
    const u = livUnit(), step = Math.floor(TRADE.t * 2), risen = new Set((F.cz || []).filter(c => c[2] === 2).map(c => c[0]));
    F.r.forEach((s, r) => {
      const n = picketCount(r), i = n ? picketTown(r) : -1; if (i < 0) return;
      const flag = risen.has(r), col = C(flag ? "red" : "orange");
      const X0 = Math.round((i % W + 0.5) * cw), Y0 = Math.round((((i / W) | 0) + 0.5) * chh), x0 = -Math.round(n * u * 0.9), y0 = Math.round((townDown(i) + 0.5) * u);
      out.push(standing(X0, Y0, [x0 - 1, y0 - Math.round(2.5 * u) - 2, x0 + Math.round(n * 1.8 * u) + 2 * u, y0 + 2 * u + 1], y0 + 2 * u, ctx => upright(ctx, X0, Y0, () => {
        PICKETS.drawn++;
        for (let f = 0; f < n; f++) {
          const fx = x0 + Math.round(f * 1.8 * u), up = (f + step) % 2 ? 0 : -Math.max(1, Math.round(u / 2));
          ctx.fillStyle = INKS; ctx.fillRect(fx - 1, y0 - 1, u + 2, 2 * u + 2);
          ctx.fillStyle = C("line"); ctx.fillRect(fx, y0 + Math.round(u * 0.6), u, Math.round(1.4 * u));   // a body
          ctx.fillStyle = rgbs(WALL, 1); ctx.fillRect(fx, y0, u, Math.round(u * 0.6));                         // a head
          // a placard on its stick (a strike), a flag on its pole (a rising)
          const sy = y0 - 2 * u + up;
          ctx.fillStyle = C("dim"); ctx.fillRect(fx + u - 1, sy, 1, 2 * u);
          ctx.fillStyle = INKS; ctx.fillRect(fx - 1 + (flag ? u : 0), sy - 1, 2 * u + 2, u + 2);
          ctx.fillStyle = col; ctx.fillRect(fx + (flag ? u : 0), sy, 2 * u, u);
        }
      }, 40 + 20 * u)));
    });
  }
  // The debates at the seat (item 63). Thesis: a bill on a realm's table is fought over, and the
  // map can show the house it is fought in, its benches filling for and against. Counter: a crowd
  // drawn at every seat is a decoration, and one that waves its arms whether or not anything
  // moves is noise. Synthesis: a house sits over a realm's seat only while a bill is on its table
  // (the engine's `bl`), nine benches for the bill's whole road from defeat (-0.5) to law (1): as
  // many sit for it, in aqua, as it has come, a sixth of the way a bench, the rest against it in
  // red; the side the year's backing (and the ruler's push) favours stands and shouts while the
  // clock runs, and no one stands where the bill has stalled; a pushed bill has the ruler's own
  // speaker, in gold, at the front. It is the superstructure, and peels with it.
  const DEBATE_BENCHES = 9, DEBATE_STALL = 0.02;
  const DEBATES = { drawn: 0 };
  const debateAyes = b => Math.max(0, Math.min(DEBATE_BENCHES, Math.round(DEBATE_BENCHES * (b[1] + 0.5) / 1.5)));
  const debatesOn = () => LOOP && started && !!GR && !!F && !chartOn() && !!SL[3] && markCell() >= TOWN_NEAR && (F.bl || []).length > 0;
  // where a seat's house stands: its seat's town, or its seat where the town is not drawn
  function debateTown(r) {
    livingNow();
    for (const [i, , , isSeat] of LIV.towns) if (isSeat && world.region[i] === r) return i;
    const [x, y] = world.regions[r].cap; return y * W + x;
  }
  // how far over its tile the house's floor stands: clear of its town, and near, clear of the seat's own mark over the town
  const houseUp = i => Math.round(townUp(i) * livUnit() + Math.max(2 * livUnit(), markCell() >= HOUSES_NEAR ? 1.1 * (LIV.seatFs || 0) + 2.4 * livUnit() + 2 : 0));
  function livingDebates(out) {
    if (!debatesOn()) return;
    const u = livUnit(), step = Math.floor(TRADE.t * 2), aye = C("aqua"), no = C("red"), gold = C("yellow");
    for (const b of F.bl) {
      const i = debateTown(b[0]), ayes = debateAyes(b), side = Math.abs(b[2]) < DEBATE_STALL ? 0 : Math.sign(b[2]);
      // the house: an arc of benches over the town, the bill's friends on the left as a
      // chamber is drawn, the floor between them
      const X0 = Math.round((i % W + 0.5) * cw), Y0 = Math.round((((i / W) | 0) + 0.5) * chh), cy = -houseUp(i), rx = 3.4 * u, ry = 2 * u;
      out.push(standing(X0, Y0, [-4 * u - 1, cy - Math.round(2.6 * u) - 1, 4 * u + 1, cy + Math.round(2.4 * u) + 1], cy + 2 * u, ctx => upright(ctx, X0, Y0, () => {
        DEBATES.drawn++;
        for (let f = 0; f < DEBATE_BENCHES; f++) {
          const a = Math.PI * (1 - f / (DEBATE_BENCHES - 1)), fx = Math.round(Math.cos(a) * rx - u / 2), forIt = f < ayes;
          const up = side !== 0 && (side > 0) === forIt && (f + step) % 2 ? -Math.max(1, Math.round(u / 2)) : 0, fy = Math.round(cy - Math.sin(a) * ry) + up;
          ctx.fillStyle = INKS; ctx.fillRect(fx - 1, fy - 1, u + 2, 2 * u + 2);
          ctx.fillStyle = forIt ? aye : no; ctx.fillRect(fx, fy + Math.round(u * 0.6), u, Math.round(1.4 * u));   // a coat in its side's colour
          ctx.fillStyle = rgbs(WALL, 1); ctx.fillRect(fx, fy, u, Math.round(u * 0.6));                              // a head
        }
        if (b[3]) {   // the ruler's speaker, pushing it, at the front of the floor
          const sx = -Math.round(u / 2), sy = cy + Math.round(u * 0.4);
          ctx.fillStyle = INKS; ctx.fillRect(sx - 1, sy - 1, u + 2, 2 * u + 2);
          ctx.fillStyle = gold; ctx.fillRect(sx, sy + Math.round(u * 0.6), u, Math.round(1.4 * u));
          ctx.fillStyle = rgbs(WALL, 1); ctx.fillRect(sx, sy, u, Math.round(u * 0.6));
        }
      }, 40 + 20 * u)));
    }
  }
  // everything that moves on the land, in one order with what is built on it (item 733)
  function livingMovers(ctx) {
    const out = [];
    for (const [what, add] of [["cart", tradeCaravans], ["walker", livingWalkers], ["picket", livingPickets], ["house", livingDebates]]) { const n = out.length; add(out); if (BENCH) for (let k = n; k < out.length; k++) out[k].what = what; }
    standDraw(ctx, out, "mover");
  }
  // what is on a seat's table, for the map's tooltip
  function debateLine(r) {
    const b = (F.bl || []).find(x => x[0] === r); if (!b) return "";
    const way = Math.round(100 * (b[1] + 0.5) / 1.5), pace = Math.abs(b[2]) < DEBATE_STALL ? "stalled" : b[2] > 0 ? "gaining" : "losing ground";
    return '<span class="wk">On the table: ' + (b[4] ? "to strike " : "") + esc(b[5]) + " · " + debateAyes(b) + " of " + DEBATE_BENCHES + " benches for it (" + way + "% of the way), " + pace + (b[3] ? ", pushed" : "") + "</span>";
  }
  // Figures thrown up from the map (item 375). Thesis: when a region's month goes badly or well,
  // the number should leap off the map where it happened, as damage numbers do, so the eye finds
  // the change before the panel. Counter: numbers flying off every region every month are noise,
  // and a number that flies and vanishes leaves nothing to read once you look (rule candidate
  // 366: no motion for its own sake). Synthesis: at each new month, each region whose people,
  // hunger or unrest moved past a threshold (FLOAT_STEP) throws up its one or two largest
  // changes beside its seat, in the colour of their meaning (worse warm, better cool); they rise
  // on the caravans' clock, so only while the game runs, and settle there, keeping their number,
  // until the next month's. Your own regions show from the realms' zoom, others only from the
  // towns'. Most months move nothing past the line, but the year's turn moves nearly every region
  // at once, so beyond your own realm only the FLOAT_REGIONS hardest hit or most relieved are
  // thrown up. They are events, and peel with that stratum.
  const FLOAT_STEP = { unrest: 0.03, hunger: 0.03, people: 0.02 }, FLOAT_RISE = 1.2, FLOAT_MAX = 2, FLOAT_REGIONS = 6;
  const FLOAT = { key: null, prev: null, was: null, list: [], t0: 0, drawn: 0 };
  // a month's changes against the month before: [region, words, colour, weight]
  function floatChanges(prev, now) {
    const out = [], mine = r => !!(F.r[r] && F.r[r][14]);
    now.forEach((s, r) => {
      const p = prev[r]; if (!s || !p || p[1] !== s[1]) return;   // (a region that changed hands starts afresh)
      const got = [], du = s[4] - p[4], dh = s[15] - p[15], dp = p[2] > 0 ? (s[2] - p[2]) / p[2] : 0;
      const pts = x => (x > 0 ? "+" : "\u2212") + Math.round(Math.abs(x) * 100);
      if (Math.abs(du) >= FLOAT_STEP.unrest) got.push([pts(du) + " unrest", du > 0 ? "red" : "green", Math.abs(du) / FLOAT_STEP.unrest]);
      if (Math.abs(dh) >= FLOAT_STEP.hunger) got.push([pts(dh) + "% want", dh > 0 ? "orange" : "aqua", Math.abs(dh) / FLOAT_STEP.hunger]);
      if (Math.abs(dp) >= FLOAT_STEP.people) got.push([(dp > 0 ? "+" : "\u2212") + Math.round(Math.abs(s[2] - p[2])).toLocaleString() + " people", dp > 0 ? "aqua" : "orange", Math.abs(dp) / FLOAT_STEP.people]);
      got.sort((a, b) => b[2] - a[2]).slice(0, FLOAT_MAX).forEach(g => out.push([r, g[0], g[1], g[2]]));
    });
    // beyond your realm, the regions moved most (by each one's largest change)
    const top = new Map(); for (const [r, , , w] of out) if (!mine(r)) top.set(r, Math.max(top.get(r) || 0, w));
    const keep = new Set([...top.entries()].sort((a, b) => b[1] - a[1]).slice(0, FLOAT_REGIONS).map(x => x[0]));
    return out.filter(([r]) => mine(r) || keep.has(r));
  }
  // read once a beat: a new month throws up its changes; a jump (a load, a new game) starts afresh
  function floatPull() {
    if (!F || !F.r) return;
    const key = F.y * 12 + F.mo; if (key === FLOAT.key) return;
    const snap = F.r.map(s => [s[0], s[1], s[2], 0, s[4], 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, s[15]]);
    // (at the top speed a month passes in a few frames: numbers flying that fast say nothing)
    FLOAT.list = FLOAT.prev && FLOAT.key != null && key > FLOAT.key && key - FLOAT.key <= 2 && !(timer && speed >= 5) ? floatChanges(FLOAT.prev, snap) : [];
    FLOAT.key = key; FLOAT.was = FLOAT.prev; FLOAT.prev = snap; FLOAT.t0 = TRADE.t;
  }
  const floatsOn = () => LOOP && started && !!GR && !!F && !chartOn() && !!SL[4] && cw >= ARMY_NEAR && (floatPull(), FLOAT.list.length > 0);
  function livingFloats(ctx) {
    if (!floatsOn()) return;
    const age = still ? FLOAT_RISE : Math.min(FLOAT_RISE, Math.max(0, TRADE.t - FLOAT.t0)), k = age / FLOAT_RISE, ease = 1 - (1 - k) * (1 - k);
    const px = markCell() >= TOWN_NEAR * 2 ? 16 : 12, font = px + "px " + C("font-display"), u = livUnit();
    const n = new Map();
    for (const [r, words, col] of FLOAT.list) {
      if (!(F.r[r] && F.r[r][14]) && markCell() < TOWN_NEAR) continue;
      const line = n.get(r) || 0; n.set(r, line + 1);
      const [x, y] = world.regions[r].cap;
      upright(ctx, Math.round((x + 0.5) * cw), Math.round((y + 0.5) * chh), () => {
        FLOAT.drawn++;
        const ox = Math.round(Math.max(cw / 2, (townSide(y * W + x) + 0.6) * u) + 4), oy = Math.round(-line * (px + 2) - 6 - 14 * ease);
        ctx.font = font; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
        // rising it is full and bright; settled it is a mark, still and a little dimmer
        ctx.globalAlpha = k < 1 ? 1 : 0.85;
        ctx.lineWidth = 3; ctx.strokeStyle = "rgba(20,22,23,0.9)"; ctx.strokeText(words, ox, oy);
        ctx.fillStyle = C(col); ctx.fillText(words, ox, oy);
        ctx.globalAlpha = 1;
      }, 120);
    }
  }
  // ?bench: the figures thrown up this month, for tools/page/living.js
  if (BENCH) BENCH.floats = () => { floatPull(); return { on: floatsOn(), drawn: FLOAT.drawn, list: FLOAT.list, key: FLOAT.key, was: FLOAT.was ? FLOAT.was.map(s => [s[1], s[2], s[4], s[15]]) : null, now: F.r.map(s => [s[1], s[2], s[4], s[15]]), mine: F.r.map(s => s[14] ? 1 : 0), cap: world.regions.map(g => g.cap[1] * W + g.cap[0]), age: TRADE.t - FLOAT.t0, rise: FLOAT_RISE }; };
  // ?bench: the debates, for tools/page/living.js
  if (BENCH) BENCH.debates = () => ({ on: debatesOn(), drawn: DEBATES.drawn, bl: F.bl || [], ayes: (F.bl || []).map(debateAyes), at: (F.bl || []).map(b => debateTown(b[0])), step: Math.floor(TRADE.t * 2), line: (F.bl || []).map(b => debateLine(b[0])) });
  // ?bench: the picket lines, for tools/page/living.js
  if (BENCH) BENCH.pickets = () => ({ on: picketsOn(), drawn: PICKETS.drawn, out: F.r.map(s => s[18] || 0), counts: F.r.map((s, r) => picketCount(r)), at: F.r.map((s, r) => picketCount(r) ? picketTown(r) : -1), step: Math.floor(TRADE.t * 2) });
  // ?bench: the works standing or going up, [cell, kind, built, region, share of its months done]
  if (BENCH) BENCH.wk = () => F.wk;
  // ?bench: the fields' stages at a date (0 growing, 1 ripe, 2 reaped or stubble, 3 bare, 4 blighted), for tools/page/living.js
  if (BENCH) BENCH.harvestAt = (mo, d, south) => { const P = nightPos(), out = [0, 0, 0, 0, 0], bases = new Set(); let reaped = 0, all = 0, regions = 0; world.regions.forEach((g, r) => { if ((P[3 * (g.cap[1] * W + g.cap[0])] < 0) !== south) return; const nf = Math.min(FIELD_TILES * (F.lv && F.lv[r] ? F.lv[r][0] : 0), WAY.order && WAY.order[r] ? WAY.order[r].tiles.length : 1e9); if (!nf) return; const s = fieldSeason(r, mo, d, nf); bases.add(s.base); regions++; out[2] += s.reaped; out[4] += s.blight; out[s.base] += nf - s.reaped - s.blight; if (s.base === 1) { reaped += s.reaped; all += nf; } }); return { stages: out, bases: [...bases].sort().join(), regions, reapedShare: all ? reaped / all : 0 }; };
  if (BENCH) BENCH.fieldsAt = (mo, d) => { fieldDate = mo == null ? null : [mo, d || 0]; mapSoon(); let best = -1, n = 0; (WAY.order || []).forEach((o, r) => { const k = o ? Math.min(o.tiles.length, FIELD_TILES * (F.lv[r] ? F.lv[r][0] : 0)) : 0; if (k > n) { n = k; best = r; } }); return best < 0 ? -1 : WAY.order[best].tiles[0]; };
  // ?bench: what a region's movements say on the map's hover, and the creeds' words, for tools/page/creeds.js
  if (BENCH) BENCH.causeWords = r => causeWords(r);
  if (BENCH) BENCH.creedw = () => world.creedw || [];
  // ?bench: the world's region and realm names, for tools/page/figures.js
  if (BENCH) BENCH.names = () => [...world.regions.map(g => g.name), ...(F.pn || [])].filter(n => n.length > 2);

  // ---------- view options (item 428) ----------
  // Raven, 5 Dec 7:13 PM PT: "some gamers will likely reject us for the way the daynight cyckle
  // and/or the authagraphic map projection look on screen. I like it remaining a baffling default
  // to make us distinguished, but the theme options menu should also add some options for
  // customizing map projection style to more conventional modes, or perhaps even a (charmingly
  // retro) globe projection. as well as finer tuning options for ui to user taste." The defaults
  // stay as defaults. The play map can be drawn as a globe, a plain rectangle or a Mercator
  // (24-projection.js, Raven 12 Dec: a preview alone was "kinda useless"); the night can be
  // softer; and the interface takes a text size, a denser layout and a calm mode with less
  // motion. Kept on this device.
  var VIEW = { soft: 0, uis: 1, dense: 0, calm: 0, proj: "", geo: 1, lamp: 1, corona: 2, res: 4, old: 0, cb: 0 };
  try { Object.assign(VIEW, JSON.parse(localStorage.getItem("strata-view") || "{}")); } catch (e) {}
  // (item 1112: a system set to reduce motion gets Calm until the player picks for themselves)
  if (!VIEW.calmPick && !VIEW.calm && matchMedia("(prefers-reduced-motion: reduce)").matches) VIEW.calm = 1;
  function viewApply() {
    snug();
    document.body.classList.toggle("dense", !!VIEW.dense); document.body.classList.toggle("calm", !!VIEW.calm);
    try { localStorage.setItem("strata-view", JSON.stringify(VIEW)); } catch (e) {}
  }
  viewApply(); oldMapSet(OLDMAP_ASKED || VIEW.old);
  const PROJS = [["", "The play map's own"], ["globe", "Globe"], ["plain", "Plain rectangle"], ["mercator", "Mercator"]];
  function projPick(k) { VIEW.proj = k; viewApply(); pjSet(VIEW.proj); }
  // Interface size (item 1091), in place of the four sizes of text the card had: they already set
  // everything but the map, so the slider is the same setting with every step between. The page is
  // set anew when the slider is let go, not under the hand, since the slider grows with the page.
  const sizeSaid = v => Math.round(v * 100) + "%";
  const sizeRow = () => '<div class="row vslide"><span class="muted">' + esc("Interface size") + '</span><input type="range" id="vw-uis" min="80" max="' + Math.round(uiMost() * 100) + '" step="5" value="' + Math.round(uiSize() * 100) + '" aria-label="' + esc("Interface size") + '" aria-valuetext="' + sizeSaid(uiSize()) + '"><output for="vw-uis">' + sizeSaid(uiSize()) + '</output><button id="vw-uis0"' + (+VIEW.uis === 1 ? " hidden" : "") + ">Reset</button></div>";
  function sizeWire() {
    const i = $("vw-uis"), b = $("vw-uis0"), say = v => { i.nextElementSibling.textContent = sizeSaid(v); i.setAttribute("aria-valuetext", sizeSaid(v)); };
    const set = v => { VIEW.uis = v; viewApply(); fit(); render(); drawMap(); i.value = Math.round(uiSize() * 100); say(uiSize()); b.hidden = v === 1; i.scrollIntoView({ block: "nearest" }); };
    i.oninput = () => say(i.value / 100); i.onchange = () => set(i.value / 100); b.onclick = () => { set(1); i.focus(); };
  }
  function viewCard() {
    pause();   // (a card over the game stops its clock: item 516)
    const c = $("card"); c.hidden = false; c.classList.remove("start");
    const opt = (id, v, t) => '<button data-vw="' + id + '" data-v="' + v + '" aria-pressed="' + (String(VIEW[id]) === String(v)) + '">' + t + "</button>";
    // (Raven, 22 Dec: "there's no map projection/globe options in view even tho they're
    // advertised". The row was left out wherever no world of the Ground stood, and the title
    // menu's Settings (item 700) opens this card before any world is made. It is always here now:
    // picked with no world, the choice waits on the device and pjFrame takes it up when a world is
    // laid out. Only an old save's flat map, which has no sphere under it, greys the row.)
    const flat = !blank && !!W && !LOOP, noGL = !!(PJ && PJ.fail), dysNow = document.body.classList.contains("dysfont");
    const row = (name, set, tip) => '<div class="row"><span class="muted"' + (tip ? ' title="' + esc(tip) + '"' : "") + ">" + esc(name) + "</span>" + set + "</div>";
    c.innerHTML = '<div><h2>View</h2>' +
      // (item 1110. Raven, 26 Dec 2026: "there doesn't need to be all this damn subtitling! leave much
      // more to the imagination". A row is its name and its settings. The one line left says why a
      // row is greyed. Item 1111: what makes the game easier to see, read and sit with stands together
      // and first, so it is in sight however large the page has been made; then the map.)
      '<h3>Comfort</h3><div id="vw-comfort">' + sizeRow() +
      row("Dyslexia font", '<button data-dys="0" aria-pressed="' + !dysNow + '">Off</button><button data-dys="1" aria-pressed="' + dysNow + '">On</button>') +
      row("Colour-blind safe", opt("cb", 0, "Off") + opt("cb", 1, "On")) +
      row("Layout", opt("dense", 0, "Roomy") + opt("dense", 1, "Dense")) +
      row("Motion", opt("calm", 0, "As made") + opt("calm", 1, "Calm")) + "</div>" +
      "<h3>Map</h3>" + resRow() +
      '<div class="row" id="vw-proj"><span class="muted">Projection</span>' + PROJS.map(([k, t]) => '<button data-proj="' + k + '" aria-pressed="' + ((VIEW.proj || "") === k) + '"' + (flat || noGL ? " disabled" : "") + ">" + t + "</button>").join("") + "</div>" +
      (noGL || flat ? '<div class="muted small">' + esc(noGL ? "This browser cannot draw the other projections (it lacks WebGL 2)." : "This save is from before the world was round. Its map stays flat.") + "</div>" : "") +
      row("Globe's corona", opt("corona", 0, "Off") + opt("corona", 1, "Faint") + opt("corona", 2, "As made") + opt("corona", 3, "Blazing") + opt("corona", 4, "Aether")) +
      row("Globe's drawing", opt("old", 0, "New") + opt("old", 1, "Old"), "If the globe looks wrong or runs slowly, try the other.") +
      (world && world.geo ? row("Names", opt("geo", 1, "Realms, seas, ranges and rivers") + opt("geo", 0, "Realms only")) : "") +
      (LOOP || !W ? '<div class="row"><label class="muted vlab" for="m-day">Day and night</label><select id="m-day">' + [[0, "off"], [2, "a day in 2 min"], [4, "a day in 4 min"], [8, "a day in 8 min"]].map(([v, t]) => '<option value="' + v + '"' + (v === dayMin ? " selected" : "") + ">" + t + "</option>").join("") + "</select></div>" : "") +
      row("Night", opt("soft", 0, "Full dark") + opt("soft", 1, "Softer")) +
      row("Pointer light", opt("lamp", 1, "On") + opt("lamp", 0, "Off")) +
      (LOOP || !W ? '<div class="row"><label class="muted"><input type="checkbox" id="m-wx" ' + (wxOn ? "checked" : "") + "> weather</label></div>" : "") +
      '<div class="row"><button id="vw-back" aria-pressed="true">' + (started ? "Back to the game" : "Back") + "</button></div></div>";
    c.querySelectorAll("[data-vw]").forEach(b => b.onclick = () => { const k = b.dataset.vw; VIEW[k] = +b.dataset.v; if (k === "calm") VIEW.calmPick = 1; viewApply(); if (k === "cb") { applyTheme(theme); recolour(); borderCells = null; shDirty = true; } if (k === "old") oldMapSet(VIEW.old); fit(); render(); drawMap(); viewCard(); });
    c.querySelectorAll("[data-proj]").forEach(b => b.onclick = () => { projPick(b.dataset.proj); viewCard(); });
    c.querySelectorAll("[data-dys]").forEach(b => b.onclick = () => { if (dysNow !== (b.dataset.dys === "1")) $("dys").click(); viewCard(); });
    if ($("m-day")) $("m-day").onchange = e => { dayMin = +e.target.value; save(); if (W && nightOn()) nightBuild(); if (W) drawMap(); };
    if ($("m-wx")) $("m-wx").onchange = e => { wxOn = e.target.checked; save(); WX.key = ""; if (W) drawMap(); };
    sizeWire(); resWire();
    $("vw-back").onclick = () => { if (started) c.hidden = true; else startCard(); };
  }
  if (BENCH) BENCH.view428 = () => ({ ...VIEW });
