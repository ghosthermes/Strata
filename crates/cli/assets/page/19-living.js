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
  const NIGHT = { phase: null, placed: false, cv: null, img: null, pos: null, hs: null, land: null, lit: null, seats: null, built: 0, path: null, pathKey: "", dith: null };
  const NIGHT_DITHER = 6;   // CSS pixels a tile below which the dark is dithered
  const nightOn = () => LOOP && dayMin > 0 && !!GR;
  // a new world: nothing kept from the last one; noon over the middle of the map, so the night
  // starts on the far side and comes round as the clock runs
  // (found when the night is first drawn, not when the world is read: the page is ready sooner)
  function nightReset() {
    Object.assign(NIGHT, { phase: null, placed: false, cv: null, img: null, pos: null, hs: null, land: null, lit: null, seats: null, built: 0, path: null, pathKey: "", dith: null });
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
    const share = world.regions.map((g, r) => F && F.r[r] ? Math.min(0.2, 0.004 * F.r[r][2] / Math.max(1, NIGHT.land[r])) : 0);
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
  }
  // laid over the ground in each copy (groundDraw), one pixel a tile, scaled with the ground
  function nightLayer() {
    if (!nightOn()) return null;
    if (!NIGHT.cv || started && !NIGHT.placed || NIGHT.dith !== cw < NIGHT_DITHER) nightBuild();
    return NIGHT.cv;
  }
  // the lights, drawn on the map over every copy, in tile units, as squares a few pixels wide
  function nightLights(ctx) {
    if (!nightOn() || !NIGHT.lit) return;
    const px = Math.max(1.5, Math.min(4, cw / 4)), z = px / cw, key = NIGHT.built + "|" + z;
    if (NIGHT.pathKey !== key) {
      const p = new Path2D();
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
    nightBuild(); mapSoon();
  }, 400);
  // ?bench: the night's cost and where the sun stands, for tools/page/night.js
  if (BENCH) BENCH.nightTo = ph => { nightPos(); NIGHT.phase = ph; nightBuild(); drawMap(); };
  if (BENCH) BENCH.night = () => ({ on: nightOn(), phase: NIGHT.phase, built: NIGHT.built, lit: NIGHT.lit ? NIGHT.lit.length : 0, seats: NIGHT.seats ? NIGHT.seats.length : 0, dayMin, dith: NIGHT.dith, mid: NIGHT.img ? NIGHT.img.data[4 * planeCell(mapBW / 2, mapBH / 2) + 3] : -1, midLat: NIGHT.pos ? Math.round(Math.asin(NIGHT.pos[3 * planeCell(mapBW / 2, mapBH / 2)] / 127) * 180 / Math.PI) : null });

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
  const LIV = { sites: null, F: null, towns: null, armies: null, drawn: [0, 0, 0] };   // drawn: towns, banners, seats' towns (for the page test)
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
  const ROOF = [[150, 96, 52], [92, 106, 120], [150, 62, 50], [112, 92, 120], [102, 92, 84]], WALL = [213, 196, 161];
  function livingReset() { nightReset(); Object.assign(LIV, { sites: null, F: null, towns: null, armies: null }); }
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
  const livUnit = () => Math.max(1, Math.round(Math.min(cw, chh) / 3.2));
  // where a town's houses stand round its middle, in units, and how far the town reaches up
  const HOUSE_AT = [[0, 0], [2.3, 0.4], [-2.3, 0.5], [1.1, -1.8], [-1.2, -1.7], [0.2, 2.1]], TOWN_UP = 3;
  // the towns, under the borders: a few houses, as many as the town's people, under each
  // order's roofs; the seat's town only once its houses can be told apart (before that the
  // seat's own mark stands there), with the order's mark among them: the lords' keep, capital's
  // stack, the councils' hall, the Directorate's tower. By night the walls darken and a window
  // shows in each house.
  function livingTowns(ctx) {
    if (cw < TOWN_NEAR || !GR) return;
    livingNow();
    const u = livUnit(), near = cw >= HOUSES_NEAR, sun = nightOn() && NIGHT.phase !== null ? sunDir() : null;
    for (const [i, houses, mode, seat] of LIV.towns) {
      if (seat && !near) continue;
      const x = i % W, y = (i / W) | 0, night = livingDark(sun, i) < -0.04, k = night ? 0.42 : 1, roof = ROOF[mode] || ROOF[4], o = (ghash(i, 4) * 6) | 0;
      upright(ctx, x * cw + cw / 2, y * chh + chh / 2, () => {
        LIV.drawn[0]++; if (seat) LIV.drawn[2]++;
        for (let h = seat ? 1 : 0; h < houses + (seat ? 1 : 0) && h < 6; h++) {
          const [a, b] = HOUSE_AT[h === 0 ? 0 : 1 + (h - 1 + o) % 5], hx = Math.round((a - 1) * u), hy = Math.round((b - 1) * u), w = 2 * u, t = Math.max(1, Math.round(0.7 * u));
          if (mode === 4) { ctx.fillStyle = rgbs([80, 73, 69], k); ctx.fillRect(hx, hy + u, w * 0.7, u); continue; }   // ruins
          ctx.fillStyle = "rgba(0,0,0,0.5)"; ctx.fillRect(hx - 1, hy - 1, w + 2, 2 * u + 2);
          ctx.fillStyle = rgbs(WALL, k); ctx.fillRect(hx, hy, w, 2 * u);
          ctx.fillStyle = rgbs(roof, k); ctx.fillRect(hx, hy, w, t);
          if (night) { ctx.fillStyle = "rgba(250,189,47,0.95)"; ctx.fillRect(hx + Math.floor(u * 0.7), hy + t + Math.floor(u * 0.4), Math.max(1, Math.round(u * 0.5)), Math.max(1, Math.round(u * 0.5))); }
        }
        if (seat && mode < 4) seatSign(ctx, mode, u, k, night);
      }, 8 * u);
    }
  }
  // each order's mark in the middle of its seat's town
  function seatSign(ctx, mode, u, k, night) {
    const dk = "rgba(0,0,0,0.5)", lit = "rgba(250,189,47,0.95)";
    if (mode === 0) {   // the lords' keep: a square tower, crenelled
      ctx.fillStyle = dk; ctx.fillRect(-u - 1, -2 * u - 1, 2 * u + 2, 3 * u + 2);
      ctx.fillStyle = rgbs([168, 153, 132], k); ctx.fillRect(-u, -2 * u, 2 * u, 3 * u);
      ctx.fillStyle = rgbs([60, 56, 54], k); ctx.fillRect(-Math.round(u / 3), -2 * u, Math.max(1, Math.round(u / 2)), Math.max(1, Math.round(u / 2)));
    } else if (mode === 1) {   // capital's stack: a mill and its chimney
      ctx.fillStyle = dk; ctx.fillRect(-u - 1, -u - 1, 2 * u + 2, 2 * u + 2); ctx.fillRect(Math.round(u / 2) - 1, -3 * u - 1, Math.max(1, Math.round(u / 2)) + 2, 2 * u + 2);
      ctx.fillStyle = rgbs([124, 111, 100], k); ctx.fillRect(-u, -u, 2 * u, 2 * u);
      ctx.fillStyle = rgbs([80, 73, 69], k); ctx.fillRect(Math.round(u / 2), -3 * u, Math.max(1, Math.round(u / 2)), 2 * u);
      ctx.fillStyle = rgbs([204, 36, 29], k); ctx.fillRect(Math.round(u / 2), -3 * u, Math.max(1, Math.round(u / 2)), Math.max(1, Math.round(u / 3)));
    } else if (mode === 2) {   // the councils' hall: long and low, its flag over it
      ctx.fillStyle = dk; ctx.fillRect(-2 * u - 1, -Math.round(u / 2) - 1, 4 * u + 2, 1.5 * u + 2);
      ctx.fillStyle = rgbs(WALL, k); ctx.fillRect(-2 * u, -Math.round(u / 2), 4 * u, 1.5 * u);
      ctx.fillStyle = rgbs([150, 62, 50], k); ctx.fillRect(-2 * u, -Math.round(u / 2), 4 * u, Math.max(1, Math.round(u / 2)));
      ctx.fillStyle = rgbs([235, 219, 178], k); ctx.fillRect(0, -2 * u, 1, 1.5 * u);
      ctx.fillStyle = rgbs([204, 36, 29], k); ctx.fillRect(1, -2 * u, u, Math.max(1, Math.round(u * 0.6)));
    } else if (mode === 3) {   // the Directorate's tower: tall and plain
      ctx.fillStyle = dk; ctx.fillRect(-Math.round(u * 0.6) - 1, -3 * u - 1, Math.round(1.2 * u) + 2, 4 * u + 2);
      ctx.fillStyle = rgbs([146, 140, 130], k); ctx.fillRect(-Math.round(u * 0.6), -3 * u, Math.round(1.2 * u), 4 * u);
      ctx.fillStyle = rgbs([112, 92, 120], k); ctx.fillRect(-Math.round(u * 0.6), -3 * u, Math.round(1.2 * u), Math.max(1, Math.round(u / 3)));
    }
    if (night) { ctx.fillStyle = lit; ctx.fillRect(0, -u, Math.max(1, Math.round(u / 2)), Math.max(1, Math.round(u / 2))); }
  }
  // the banners, over the works: a pole in the land's ivory and a flag in the realm's own
  // order's colour, your own with a gilt finial (a pale flag would read as a white one), and
  // near, a pip for every ARMY_PIP of its strength under the flag, in rows of five
  function livingArmies(ctx) {
    if (cw < ARMY_NEAR || !GR) return;
    livingNow();
    const mine = F.seat && !F.seat.over ? F.seat.polity : -1, pips = cw >= PIPS_NEAR, b = Math.max(1.5, cw / 4);
    // the pole stands left of the tile as the copy is seen, and left of a town drawn there, so
    // the seat's mark and its town stay clear
    const q = Math.max(2, Math.round(b * 0.6)), st = q + 3, pw = Math.max(1, Math.round(b / 2)), off = Math.max(cw / 2, (TOWN_UP + 0.6) * livUnit()) + pw + 2 + Math.max(3 * b, pips ? 5 * st : 0);
    for (const [i, m, p] of LIV.armies) {
      const x = i % W, y = (i / W) | 0, col = MODE_COL[polMode(p)] || C("fg");
      upright(ctx, Math.round((x + 0.5) * cw + (FLIP ? off : -off)), Math.round(y * chh + chh / 2), () => {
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
      }, 40 + 8 * b);
    }
  }
  // ?bench: what the living map holds, for tools/page/living.js
  if (BENCH) BENCH.living = () => {
    if (!GR || !F) return null;
    livingNow();
    const per = world.regions.map(() => 0); for (const t of LIV.towns) per[world.region[t[0]]]++;
    return { per, towns: LIV.towns.length, seats: LIV.towns.filter(t => t[3]).length, houses: LIV.towns.reduce((a, t) => a + t[1], 0), armies: LIV.armies.map(a => [a[0], +a[1].toFixed(2), a[2]]), sites: LIV.sites.map(s => s.length), pop: F.r.map(r => r[2]), mil: F.mil, pseat: F.pseat, wars: (F.wars || []).length, cw, mine: F.seat ? F.seat.polity : -1 };
  };
  // ?bench: what one drawing of the map shows: [towns, banners, seats' towns]
  if (BENCH) BENCH.livingDrawn = () => { LIV.drawn = [0, 0, 0]; drawMap(); return LIV.drawn.slice(); };
  // ?bench: a tile's region, each realm's regions on a war's line, and the tile of your seat
  if (BENCH) BENCH.regionOf = i => world.region[i];
  if (BENCH) BENCH.fronts = () => { const out = {}; for (const w of F.wars || []) for (const [ra, rb] of w.fronts || []) for (const m of [ra, rb]) (out[F.r[m][1]] = out[F.r[m][1]] || []).push(m); return out; };
  if (BENCH) BENCH.seatTile = () => { const [x, y] = world.regions[F.seat ? F.seat.region : 0].cap; return y * W + x; };
  // ?bench: look at a tile at a zoom (as the wheel would bring it to the middle of the box)
  if (BENCH) BENCH.look = (i, z) => { vx = i % W + 0.5; vy = ((i / W) | 0) + 0.5; zoom = Math.max(1, Math.min(zoomMax(), z)); reView(); };
