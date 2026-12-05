  // ---------- the living map (M8 slice 4): day and night ----------
  // Raven, 4 Dec: "a day/night cycle that default a much slower animation that isnt dependent on
  // the date and time. daynight cycles when game play is pressed, and paused on pause".
  // Thesis: the sun follows the calendar, a day a day. Counter: a day passes in a blink at any
  // speed worth playing, and a map that flickers dark and light draws the eye to nothing
  // (Raven, 4 Dec: "uninteresting things shouldn't draw attention to themselves"). Synthesis
  // (the design gate A approved): the sun circles the sphere only while the clock runs, a day
  // every few minutes of play whatever the speed, and holds still on pause. The night side
  // darkens in dithered steps, never to black, with a warm band at dusk. The sun stands as
  // high as the month puts it, so a pole's summer stays light. On the dark side lights show
  // where people live: as many as the region's people on its land, the seat's as bright as its
  // tools a head. Only a world of the Ground has a sphere to light; an old flat map keeps none.
  // (`dayMin`, kept with the other settings in 04-data.js: minutes of play a day, 0 for no
  // night, a setting for anyone who finds the dark side hard to read)
  const NIGHT = { phase: null, placed: false, cv: null, img: null, pos: null, hs: null, land: null, lit: null, seats: null, built: 0, path: null, pathKey: "" };
  const nightOn = () => LOOP && dayMin > 0 && !!GR;
  // a new world: nothing kept from the last one; noon over the middle of the map, so the night
  // starts on the far side and comes round as the clock runs
  // (found when the night is first drawn, not when the world is read: the page is ready sooner)
  function nightReset() {
    Object.assign(NIGHT, { phase: null, placed: false, cv: null, img: null, pos: null, hs: null, land: null, lit: null, seats: null, built: 0, path: null, pathKey: "" });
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
    const D = NIGHT.img.data, lit = [], hs = NIGHT.hs;
    // a share of each region's land lit, as its people are many on it, more on its fertile ground
    const share = world.regions.map((g, r) => F && F.r[r] ? Math.min(0.2, 0.004 * F.r[r][2] / Math.max(1, NIGHT.land[r])) : 0);
    for (let i = 0; i < N; i++) {
      const d = (P[3 * i] * s[0] + P[3 * i + 1] * s[1] + P[3 * i + 2] * s[2]) / 127, o = 4 * i;
      const a = gsmooth(0.1, -0.12, d) * 0.55, x = i % W, y = (i / W) | 0, q = Math.floor(a * 4 + GBAYER[(y & 3) * 4 + (x & 3)]) / 4;
      // dusk and dawn: the edge of the dark warms, fading out both ways (a line one tile wide read as a road)
      const dusk = Math.max(0, 1 - Math.abs(d + 0.02) / 0.09), wq = Math.floor(dusk * 3 + GBAYER[(y & 3) * 4 + (x & 3)]) / 3;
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
    if (!NIGHT.cv || started && !NIGHT.placed) nightBuild();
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
  if (BENCH) BENCH.night = () => ({ on: nightOn(), phase: NIGHT.phase, built: NIGHT.built, lit: NIGHT.lit ? NIGHT.lit.length : 0, seats: NIGHT.seats ? NIGHT.seats.length : 0, dayMin, mid: NIGHT.img ? NIGHT.img.data[4 * planeCell(mapBW / 2, mapBH / 2) + 3] : -1, midLat: NIGHT.pos ? Math.round(Math.asin(NIGHT.pos[3 * planeCell(mapBW / 2, mapBH / 2)] / 127) * 180 / Math.PI) : null });
