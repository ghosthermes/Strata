  // ---------- the shader: each region is a dark gem cut from its own land ----------
  // Layers, all from the simulation's numbers: relief and contour lines from the terrain,
  // facets, a stipple of lights that thickens with people and tools near the capital,
  // red flicker where there is unrest, a slow sheen, and ripples from each capital that
  // move only while time does.
  const PK = 3, PKY = 4, shc = $("shade"), shx = shc.getContext("2d");
  let PW = 0, PH = 0, sh = null, shT = 0, shLast = 0, shDirty = true, regRGB = null, regDens = null, regUn = null, regAct = null, regSeed = null, bioRGB = null, regPat = null, regDis = null, regOcc = null, regOccD = null, regOccRGB = null;
  const hash = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  // (item 977: an ink read back from the page comes as rgb(...), which was read as black: your own land
  // was laid under a dark wash where its light one was meant)
  const hex = c => { if (c[0] === "r") return c.match(/\d+/g).slice(0, 3).map(Number); const n = parseInt(c.replace("#", ""), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  // smooth noise from a small random tile, for mottling and for clouds
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => v / 16);
  const SEA = [[38, 74, 78], [30, 62, 70], [23, 50, 60], [18, 40, 52], [13, 30, 42]];
  const NT = 64, ntile = new Float32Array(NT * NT); for (let i = 0; i < NT * NT; i++) ntile[i] = hash(i % NT + 911, (i / NT | 0) + 133);
  const vn = (x, y) => { const x0 = Math.floor(x), y0 = Math.floor(y), ax = x - x0, ay = y - y0, sx = ax * ax * (3 - 2 * ax), sy = ay * ay * (3 - 2 * ay), i0 = (x0 & 63), i1 = ((x0 + 1) & 63), j0 = (y0 & 63) * NT, j1 = ((y0 + 1) & 63) * NT; return (ntile[j0 + i0] * (1 - sx) + ntile[j0 + i1] * sx) * (1 - sy) + (ntile[j1 + i0] * (1 - sx) + ntile[j1 + i1] * sx) * sy; };
  // how each kind of land takes the light: [grain, mottle, facet, gloss]
  //               ocean       shallows    beach            desert           steppe           grassland         forest           jungle           wetland          tundra           mountain        snow
  const SURF = [[0, 0, 0, 0], [0, 0, 0, 0], [.10, .05, 0, .2], [.16, .10, 0, .1], [.14, .12, 0, .1], [.05, .10, 0, .5], [.10, .26, 0, .2], [.12, .30, 0, .3], [.04, .14, 0, 1], [.12, .08, .1, .4], [.10, .06, .34, .7], [.03, .04, .22, 1]];
  function shadeBuild() {
    PW = W * PK; PH = H * PKY;
    const N = PW * PH, reg = new Int16Array(N), hill = new Float32Array(N), dcap = new Float32Array(N), rnd = new Float32Array(N), depth = new Float32Array(N),
      gloss = new Float32Array(N), rough = new Float32Array(N).fill(1), gx = new Float32Array(N), gy = new Float32Array(N), wet = new Float32Array(N), cold = new Uint8Array(N), gem = new Float32Array(N), bio = new Uint8Array(N), riv = new Uint8Array(N);
    const cl = (x, y) => Math.max(0, Math.min(H - 1, y)) * W + Math.max(0, Math.min(W - 1, x));
    const bil = (A, fx, fy) => { const x0 = Math.floor(fx), y0 = Math.floor(fy), ax = fx - x0, ay = fy - y0; return (A[cl(x0, y0)] * (1 - ax) + A[cl(x0 + 1, y0)] * ax) * (1 - ay) + (A[cl(x0, y0 + 1)] * (1 - ax) + A[cl(x0 + 1, y0 + 1)] * ax) * ay; };
    const band = new Int16Array(N);
    for (let py = 0; py < PH; py++) for (let px = 0; px < PW; px++) {
      const i = py * PW + px, cx = (px / PK) | 0, cy = (py / PKY) | 0, ci = cy * W + cx, r = world.region[ci];
      reg[i] = r; rnd[i] = hash(px, py);
      const fx = px / PK - 0.5, fy = py / PKY - 0.5, e = bil(world.elev, fx, fy);
      depth[i] = e; band[i] = Math.floor(e * 7);
      if (r < 0) continue;
      const b = world.biome[ci], S = SURF[b] || SURF[5]; bio[i] = b;
      const dx = bil(world.elev, fx + 0.6, fy) - bil(world.elev, fx - 0.6, fy), dy = bil(world.elev, fx, fy + 0.6) - bil(world.elev, fx, fy - 0.6);
      gx[i] = dx; gy[i] = dy;                                                         // the slope, for the light to fall on
      let v = 1;
      v *= 1 + S[0] * (rnd[i] - 0.5) * 2;                                             // grain: rough ground
      v *= 1 + S[1] * (vn(px * 0.45 + b * 9, py * 0.45) - 0.5) * 2;                    // mottle: canopy, scrub, dunes
      const min = world.minerals ? world.minerals[ci] : 0, fc = S[2] + Math.max(0, min - 0.45) * 0.5;
      if (fc > 0) { const f = 5 + (hash(r, 3) * 4 | 0), fa = Math.floor((px + py * 0.55) / f), fb = Math.floor((px - py * 0.8) / f); v *= 1 + fc * (hash(fa + r * 31, fb) - 0.5) * 2; } // facets: rock and ore
      // terrain marks, drawn pixel by pixel: canopy, peaks, dunes, reeds
      let dm = 1;
      if (b === 6 || b === 7) { const cw2 = b === 7 ? 3 : 4, ax = px % cw2, ay = py % 3, hx = hash((px / cw2 | 0) + 50, (py / 3 | 0)); if (hx < 0.7) { const ox2 = (hx * 40 | 0) % (cw2 - 1), oy2 = (hx * 90 | 0) % 2; if (ax === ox2 && ay === oy2) dm = 0.66; else if (ax === ox2 + 1 && ay === oy2) dm = 1.16; } }
      else if (b === 10 || b === 11) { const ax = px % 6, ay = py % 5, hx = hash((px / 6 | 0) + 9, (py / 5 | 0) + 4); if (hx < 0.55) { if ((ax === 2 && ay === 1) || (ax === 1 && ay === 2) || (ax === 0 && ay === 3)) dm = 1.3; else if ((ax === 3 && ay === 2) || (ax === 4 && ay === 3) || (ax === 3 && ay === 3)) dm = 0.68; } }
      else if (b === 3) { const hr = hash(7, py); if (py % 3 === 0 && (px + (hr * 20 | 0)) % 8 < 3) dm = 1.12; }
      else if (b === 8) { if (py % 3 === 1 && (px + (hash(3, py) * 12 | 0)) % 6 < 2) dm = 0.8; }
      else if (b === 4 || b === 5 || b === 9) { if (rnd[i] < 0.05) dm = 1.16; else if (rnd[i] > 0.96) dm = 0.86; }
      hill[i] = dm; rough[i] = v; gloss[i] = S[3];
      gem[i] = (min > 0.55 && rnd[i] > 0.985) || (b >= 10 && rnd[i] > 0.992) ? 1 : 0;
      wet[i] = world.rain ? bil(world.rain, fx, fy) : 0.5; cold[i] = b === 9 || b === 11 || (b === 10 && e > 0.5) ? 1 : 0;
      riv[i] = world.river[ci] === "1" && ((px % PK === 1 && (py % PKY === 1 || py % PKY === 2)) || (px % PK === 1 && world.river[cl(cx, cy + (py % PKY < 1 ? -1 : 1))] === "1") || ((py % PKY === 1) && world.river[cl(cx + (px % PK < 1 ? -1 : 1), cy)] === "1")) ? 1 : 0;
      const cap = world.regions[r].cap; dcap[i] = Math.hypot(px / PK - cap[0], (py / PKY - cap[1]) * 1.5);
    }
    // contour lines one pixel thin, where the height band changes
    for (let py = 1; py < PH; py++) for (let px = 1; px < PW; px++) { const i = py * PW + px; if (reg[i] >= 0 && (band[i] !== band[i - 1] || band[i] !== band[i - PW])) hill[i] *= 0.84; }
    // the shoreline: sea pixels that touch land
    const shore = new Uint8Array(N);
    for (let py = 1; py < PH - 1; py++) for (let px = 1; px < PW - 1; px++) { const i = py * PW + px; if (reg[i] < 0 && (reg[i - 1] >= 0 || reg[i + 1] >= 0 || reg[i - PW] >= 0 || reg[i + PW] >= 0)) shore[i] = 1; else if (reg[i] < 0 && (reg[i - 2] >= 0 || reg[i + 2] >= 0 || reg[i - 2 * PW] >= 0 || reg[Math.min(N - 1, i + 2 * PW)] >= 0)) shore[i] = 2; }
    let wmax = 0.001; for (let i = 0; i < N; i++) if (wet[i] > wmax) wmax = wet[i];
    for (let i = 0; i < N; i++) wet[i] /= wmax;
    sh = { reg, hill, rough, gx, gy, shore, dcap, rnd, depth, gloss, wet, cold, gem, bio, riv, img: shx.createImageData(PW, PH) };
    shc.width = PW; shc.height = PH;
    regSeed = world.regions.map((g, r) => hash(r, 7) * 6.283);
    bioRGB = BIOME_COL.map(hex);
  }
  function shadeColors() {
    if (!F || !world) return;
    const n = world.regions.length, base = [18, 21, 22];
    regRGB = new Float32Array(n * 3); regDens = new Float32Array(n); regUn = new Float32Array(n); regAct = new Float32Array(n); regPat = new Uint8Array(n); regDis = new Float32Array(n);
    for (let r = 0; r < n; r++) {
      const t = tint(r), s = F.r[r], c = t ? hex(t[0]) : hex(BIOME_COL[5]), a = t ? Math.min(0.9, t[1] * 1.5 + 0.12) : 0.4;
      if (overlay === "realm" && !s[14]) for (let k = 0; k < 3; k++) c[k] = c[k] * 0.4 + 105 * 0.6;   // only your own land is gold in this view
      const mx = Math.max(c[0], c[1], c[2]), mn = (c[0] + c[1] + c[2]) / 3;
      for (let k = 0; k < 3; k++) { const sat = Math.max(0, mn + (c[k] - mn) * 1.35) * (mx > 190 ? 0.8 : 0.95); regRGB[r * 3 + k] = base[k] * (1 - a) + sat * a; }
      const tiles = world.regions[r].tiles || 200;
      regDens[r] = Math.min(0.5, 0.03 + (s[2] / tiles) / 900 + Math.min(12, s[3]) * 0.02);
      regUn[r] = s[4]; regPat[r] = s[0] >= 4 ? 12 : s[0] * 3 + (s[3] < 4 ? 0 : s[3] < 9 ? 1 : 2);
      regDis[r] = s[0] >= 4 ? 1 : Math.max(0, Math.min(1, Math.max(s[15] / 0.5, s[4] / 0.6, s[13] / 2.5) * 1.15 - 0.2)); regAct[r] = Math.max(0.35, Math.min(1, s[2] / 25000));
    }
    // wars: the losing side's border region is overrun from the enemy's side, as far as the score says
    regOcc = new Float32Array(n); regOccD = new Float32Array(n * 4); regOccRGB = new Float32Array(n * 3);
    let any = false;
    for (const w of F.wars || []) for (const [ra, rb] of w.fronts) {
      const lose = w.score > 0 ? rb : ra, win = w.score > 0 ? ra : rb, f = Math.min(0.95, Math.abs(w.score));
      if (f < 0.03 || regOcc[lose] >= f) continue;
      regOcc[lose] = f; const ec = world.regions[win].cap, col = hex(MODE_COL[F.r[win][0]]); any = true;
      regOccD[lose * 4] = ec[0]; regOccD[lose * 4 + 1] = ec[1]; regOccD[lose * 4 + 2] = 1e9; regOccD[lose * 4 + 3] = 0;
      for (let k = 0; k < 3; k++) regOccRGB[lose * 3 + k] = col[k] * 0.75;
    }
    if (any && sh) for (let py = 0, i = 0; py < PH; py++) for (let px = 0; px < PW; px++, i++) {
      const r = sh.reg[i]; if (r < 0 || !regOcc[r]) continue;
      const dd = Math.hypot(px / PK - regOccD[r * 4], (py / PKY - regOccD[r * 4 + 1]) * 1.5);
      if (dd < regOccD[r * 4 + 2]) regOccD[r * 4 + 2] = dd; if (dd > regOccD[r * 4 + 3]) regOccD[r * 4 + 3] = dd;
    }
    shDirty = true;
  }
  let shCost = 0;   // how long one painting of the weather takes on this device, smoothed
  function shadeFrame(now) {
    requestAnimationFrame(shadeFrame);
    if (!F || !world) return;
    // a looping world's ground is laid from kept squares when the view or the overlay changes
    // (groundDraw, from drawMap), not painted pixel by pixel each frame
    if (LOOP) return;
    if (!sh || sh.reg.length !== W * PK * H * PKY) { shadeBuild(); shadeColors(); }
    const running = !!timer && !still, gap = now - shLast;
    // The weather is painted pixel by pixel, which is dear on a phone. So: nothing is painted
    // while nothing moves (paused, or the map folded away); and while the clock runs the
    // painting takes at most about a quarter of the device's time, however slow the device,
    // so the clock and the player's taps always come first.
    if (!shc.offsetParent) return;
    if (!shDirty && (!running || gap < Math.max(80, shCost * 4))) return;
    if (shDirty && running && gap < Math.max(40, shCost * 3)) return;
    const shT0 = performance.now();
    if (running) shT += Math.min(0.2, gap / 1000) * (0.6 + speed * 0.25);
    shLast = now; shDirty = false;
    const d = sh.img.data, t = shT, fall = Math.floor(t * 9);
    // the light: a low sun that swings through the year, warmer when low; grain in the air;
    // and now and then lightning inside the heaviest cloud
    const sunA = -2.36 + 0.7 * Math.sin(t * 0.11), lx = Math.cos(sunA), ly = Math.sin(sunA), warm = 0.5 + 0.5 * Math.sin(t * 0.11 + 1.3);
    const lr = 1 + 0.05 * warm, lb = 1 - 0.07 * warm, grainOff = (Math.floor(t * 8) * 7919) % (PW * PH);
    const bolt = hash(Math.floor(t * 3), 77) < 0.10 ? Math.floor(t * 3) : -1, bx = bolt < 0 ? -1 : (hash(bolt, 5) * PW) | 0, by = bolt < 0 ? -1 : (hash(bolt, 9) * PH) | 0, bfade = 1 - (t * 3 % 1);
    for (let py = 0, i = 0; py < PH; py++) for (let px = 0; px < PW; px++, i++) {
      const r = sh.reg[i], o = i * 4; let R, G, B;
      // weather: cloud banks drift east; their shadow falls on land and sea alike
      const cloud = vn(px * 0.035 - t * 0.22, py * 0.045 + t * 0.05) * 0.65 + vn(px * 0.11 - t * 0.35, py * 0.12) * 0.35;
      const bay = BAYER[(px & 3) + ((py & 3) << 2)], shade = cloud > 0.5 ? Math.min(0.3, Math.floor((cloud - 0.5) * 9 + bay) * 0.1) : 0;   // hard-edged, dithered
      if (r < 0) {
        // the sea in flat bands of depth, dithered where they meet, with small drifting wave marks
        const dep = Math.min(0.999, Math.max(0, -sh.depth[i] * 2.2)), lv = Math.min(4, Math.floor(dep * 4 + bay)), c = SEA[lv], k = 1 - shade * 1.6;
        R = c[0] * k; G = c[1] * k; B = c[2] * k;
        const row = py >> 2, hr = hash(row, 21);
        if ((py & 3) === (hr * 4 | 0) && ((px + Math.floor(t * (1 + hr * 2)) + (hr * 97 | 0)) % 19) < 2 + lv % 2 && hash(px >> 4, row) < 0.5) { R += 22; G += 34; B += 34; }
        if (sh.shore[i] === 1) { const f = ((px + py + Math.floor(t * 2)) & 3) < 2 ? 1 : 0.45; R += 60 * f; G += 78 * f; B += 74 * f; }
        else if (sh.shore[i] === 2 && ((px + py * 3 + Math.floor(t * 2)) % 7) < 2) { R += 26; G += 36; B += 36; }
      } else {
        const dc = sh.dcap[i], gl = sh.gloss[i], bc = bioRGB[sh.bio[i]];
        // how the society has worked the land: one pattern for each way of producing, finer
        // with better tools. Distress breaks the pattern up and the bare rock shows through.
        const dis = regDis[r], q0 = sh.rnd[i]; let pat = 0, urb = 0;
        switch (regPat[r]) {
          case 0: pat = py % 5 === 0 && q0 > 0.35 ? -1 : 0; break;                                                      // lords, poor: broken furrows
          case 1: { const bx = (px / 9 | 0), by = (py / 8 | 0), o = (bx + by) & 1; pat = (o ? px % 3 === 0 : py % 3 === 0) ? -1 : px % 9 === 0 || py % 8 === 0 ? 0.6 : 0; break; } // strip fields
          case 2: { const bx = (px / 12 | 0), by = (py / 10 | 0), o = (bx * 3 + by) % 3; pat = px % 12 === 0 || py % 10 === 0 ? 1 : (o === 0 ? py % 2 === 0 : o === 1 ? px % 2 === 0 : (px + py) % 3 === 0) ? -0.8 : 0; break; } // hedged estates
          case 3: case 4: case 5: {                                                                                     // capital: towns as grey blots, roads as grey threads between them, like a night photograph from orbit
            const tier = regPat[r] - 3, sx = regSeed[r] * 9, blot = vn(px * 0.21 + sx, py * 0.21 - sx) * 0.7 + vn(px * 0.6 + sx, py * 0.6) * 0.3, th = 0.7 - tier * 0.055;
            const road = Math.abs(vn(px * 0.06 + sx, py * 0.06) - 0.5) < 0.011 + tier * 0.003 || Math.abs(vn(px * 0.045 - sx, py * 0.07 + sx) - 0.5) < 0.008;
            if (blot > th) { urb = Math.min(0.75, 0.35 + (blot - th) * 5); if (tier > 0 && q0 > 0.9 - tier * 0.04 && Math.sin(t * 1.5 + q0 * 300) > -0.3) pat = 3; }
            else if (road) urb = 0.42;
            break; }
          case 6: pat = Math.sin(dc * 1.6) > 0.75 ? -1 : 0; break;                                                         // councils, early: rings of commons
          case 7: pat = (px + py) % 6 === 0 || (px - py + 600) % 6 === 0 ? -0.9 : 0; break;                                // woven
          case 8: { const a = (px + py) % 8 === 0 || (px - py + 600) % 8 === 0; pat = a ? -0.8 : Math.sin(dc * 1.2 - t * 0.6) > 0.9 ? 1.2 : 0; break; } // woven, with a slow pulse from the centre
          case 9: pat = (px + py * 2) % 6 === 0 ? -1 : 0; break;                                                           // Directorate, early: one hatch
          case 10: pat = (px + Math.abs((py % 10) - 5) * 2) % 7 === 0 ? -1 : 0; break;                                     // chevrons
          case 11: pat = px % 3 === 0 ? -1 : py % 12 === 0 ? 1.2 : 0; break;                                               // ranks
        }
        if (q0 < dis * 0.85) { pat = 0; urb *= 0.4; }
        const lit = 0.86 + Math.max(-0.36, Math.min(0.44, (sh.gx[i] * lx + sh.gy[i] * ly) * 3.4));
        let v = lit * sh.hill[i] * (1 + (sh.rough[i] - 1) * (0.18 + 0.82 * dis)) * (1 + pat * 0.11) * (1 + 0.1 * (1 - dis)) + 0.05 * regAct[r] * Math.sin(dc * 0.9 - t * 2.4) * Math.exp(-dc * 0.07);
        v *= 1 - shade;
        // the land's own colour shows through the polity's
        R = (regRGB[r * 3] * 0.84 + bc[0] * 0.16 * 0.6) * v; G = (regRGB[r * 3 + 1] * 0.84 + bc[1] * 0.16 * 0.6) * v; B = (regRGB[r * 3 + 2] * 0.84 + bc[2] * 0.16 * 0.6) * v;
        if (regOcc[r] > 0) {
          const dd = Math.hypot(px / PK - regOccD[r * 4], (py / PKY - regOccD[r * 4 + 1]) * 1.5), thr = regOccD[r * 4 + 2] + regOcc[r] * (regOccD[r * 4 + 3] - regOccD[r * 4 + 2]) + Math.sin(px * 0.5 + py * 0.3) * 0.6;
          if (dd < thr - 0.5) { const k = (px + py) % 3 === 0 ? 0.75 : 0.5; R += (regOccRGB[r * 3] * v - R) * k; G += (regOccRGB[r * 3 + 1] * v - G) * k; B += (regOccRGB[r * 3 + 2] * v - B) * k; }
          else if (dd < thr + 0.5) { const fl = 0.6 + 0.4 * Math.sin(t * 9 + px * 1.3 + py * 0.7); R += (254 - R) * fl; G += (128 - G) * fl; B += (25 - B) * fl; }
        }
        if (urb) { const gv = 96 * v; R += (gv * 1.02 - R) * urb; G += (gv - G) * urb; B += (gv * 0.95 - B) * urb; }
        // unrest is heat under the surface: a slow ember glow, brighter the angrier the region
        if (regUn[r] > 0.2) { const e = vn(px * 0.09 + regSeed[r], py * 0.09 - t * 0.25), g = (regUn[r] - 0.2) * 1.25 * Math.max(0, e - 0.45) * (0.8 + 0.2 * Math.sin(t * 2 + e * 20)); R += 150 * g; G += 38 * g; B += 10 * g; }
        // sheen only where the surface is smooth enough to hold it
        if (gl > 0.15) { const sheen = Math.pow(Math.max(0, Math.sin((px + py * 0.6) * 0.03 + regSeed[r] + t * 0.3)), 22) * 0.2 * gl * (1 - shade * 3); if (sheen > 0) { R += sheen * 60; G += sheen * 72; B += sheen * 78; } }
        const q = sh.rnd[i];
        if (sh.riv[i]) { const gw = 0.5 + 0.5 * Math.sin(py * 0.9 + px * 0.4 - t * 3); R = R * 0.55 + 20; G = G * 0.55 + 46 + gw * 14; B = B * 0.55 + 54 + gw * 16; }
        if (sh.gem[i]) { const tw = Math.max(0, Math.sin(t * 2.2 + q * 900)); R += 150 * tw * tw; G += 170 * tw * tw; B += 165 * tw * tw; }
        if (q < regDens[r] * Math.exp(-dc * 0.16)) { const tw = 0.55 + 0.45 * Math.sin(t * 3 + q * 400); R += (235 - R) * 0.5 * tw; G += (219 - G) * 0.5 * tw; B += (178 - B) * 0.5 * tw; }
        else if (shade > 0.12 && sh.wet[i] > 0.35) {
          // rain under the heavy cloud where the land is wet, snow where it is cold
          const h2 = hash(px + (sh.cold[i] ? (fall >> 2) : 0), py - fall);
          if (h2 < (shade - 0.1) * 0.5 * sh.wet[i]) { if (sh.cold[i]) { R += 90; G += 90; B += 85; } else { R = R * 0.6 + 40; G = G * 0.6 + 62; B = B * 0.6 + 70; } }
        }
      }
      if (bolt >= 0 && shade > 0.14) { const dd = (px - bx) * (px - bx) + (py - by) * (py - by) * 1.6; if (dd < 1800) { const f = bfade * (1 - dd / 1800) * shade * 3; R += 120 * f; G += 130 * f; B += 150 * f; } }
      const gr = 1 + (sh.rnd[(i + grainOff) % (PW * PH)] - 0.5) * 0.03;
      // everything lands on a small ladder of tones, dithered between the rungs
      const QS = 26, qb = bay - 0.5;
      d[o] = Math.round(R * lr * gr / QS + qb) * QS; d[o + 1] = Math.round(G * gr / QS + qb) * QS; d[o + 2] = Math.round(B * lb * gr / QS + qb) * QS; d[o + 3] = 255;
    }
    // moving things that stand for the economy: caravans on the roads between capitals,
    // more of them where there are more tools; none across a war. Smoke over the works.
    if (!borderCells) borders();
    if (!sh.links) {
      sh.links = [];
      for (const [k, cells] of borderCells) { const [a, b] = k.split(":").map(Number); if (a < b) { const m = cells[cells.length >> 1], ca = world.regions[a].cap, cb = world.regions[b].cap; sh.links.push([a, b, ca[0] * PK + 1, ca[1] * PKY + 2, m[0] * PK + 1, m[1] * PKY + 2, cb[0] * PK + 1, cb[1] * PKY + 2, hash(a, b)]); } }
    }
    const put = (x, y, R, G, B, al) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= PW || y >= PH) return; const o = (y * PW + x) * 4; d[o] += (R - d[o]) * al; d[o + 1] += (G - d[o + 1]) * al; d[o + 2] += (B - d[o + 2]) * al; };
    const foes = new Set((F.wars || []).map(w => Math.min(w.a, w.b) + ":" + Math.max(w.a, w.b)));
    for (const L of sh.links) {
      const ra = F.r[L[0]], rb = F.r[L[1]], pa = ra[1], pb = rb[1];
      if (ra[0] === 4 || rb[0] === 4 || foes.has(Math.min(pa, pb) + ":" + Math.max(pa, pb))) continue;
      const trade = Math.min(ra[3], rb[3]), n = Math.min(4, Math.floor((pa === pb ? 1 : 0.4) + trade / 4));
      for (let k = 0; k < n; k++) {
        let u = (t * (0.035 + L[8] * 0.02) + L[8] * 7 + k / n) % 1; if (k & 1) u = 1 - u;
        const x = u < 0.5 ? L[2] + (L[4] - L[2]) * u * 2 : L[4] + (L[6] - L[4]) * (u - 0.5) * 2, y = u < 0.5 ? L[3] + (L[5] - L[3]) * u * 2 : L[5] + (L[7] - L[5]) * (u - 0.5) * 2;
        if (sh.reg[(y | 0) * PW + (x | 0)] < 0) { put(x, y, 131, 165, 152, 0.9); continue; }   // over water it is a ship
        put(x, y, 251, 241, 199, 0.95); put(x - Math.sign(L[6] - L[2]) * (k & 1 ? -1 : 1), y, 251, 241, 199, 0.35);
      }
    }
    for (let r = 0; r < world.regions.length; r++) {
      const s = F.r[r]; if ((s[0] !== 1 && s[0] !== 3) || s[3] < 4) continue;      // capital and the Directorate burn fuel
      const cap = world.regions[r].cap, n = Math.min(10, 3 + (s[3] | 0) / 2);
      for (let k = 0; k < n; k++) { const u = (t * 0.5 + k / n + regSeed[r]) % 1, x = cap[0] * PK + 1 + u * 7 + Math.sin(u * 9 + k) * 1.2, y = cap[1] * PKY - u * 9; put(x, y, 168, 153, 132, 0.55 * (1 - u)); }
    }
    shx.putImageData(sh.img, 0, 0);
    shCost = shCost * 0.6 + (performance.now() - shT0) * 0.4;
    placeShade();
  }
  // place the image where the map's cells are
  function placeShade() { if (LOOP) { shc.style.inset = "0"; shc.style.left = shc.style.top = "0"; if (pjOn() || sharpK() === 1) shc.style.width = shc.style.height = "100%"; return; } shc.style.inset = "auto"; shc.style.left = ox + "px"; shc.style.top = oy + "px"; shc.style.width = cw * W + "px"; shc.style.height = chh * H + "px"; }
  requestAnimationFrame(shadeFrame);

  function cellAt(ev) {
    const r = map.getBoundingClientRect();
    if (pjOn()) return pjCell(ev.clientX - r.left, ev.clientY - r.top);
    return planeCell(ev.clientX - r.left, ev.clientY - r.top);
  }
  // With a mouse, the map answers before you click: the region under the pointer, who holds
  // it, its people, hunger and unrest, and any work standing on that very spot.
  // Before a game: the realm under the pointer set beside the one picked, so a neighbour can be
  // weighed without giving up the pick (item 493, C2 of the outside review of 16 Dec). Only what
  // the world's frame holds for every realm: its regions, people, tools, hunger and unrest.
  function realmSums(p) {
    const ix = F.r.map((x, k) => x[1] === p ? k : -1).filter(k => k >= 0), pop = ix.reduce((a, k) => a + F.r[k][2], 0) || 1, avg = c => ix.reduce((a, k) => a + F.r[k][c] * F.r[k][2], 0) / pop;
    return { n: ix.length, pop, tools: avg(3), hunger: avg(15), unrest: avg(4) };
  }
  function pickBeside(p) {
    const mine = F.seat ? F.seat.polity : -1; if (mine < 0 || p === mine || p == null || p < 0) return "";
    const a = realmSums(p), b = realmSums(mine), n0 = x => Math.round(x).toLocaleString();
    // (the better of each pair is marked: more land, people and tools; less hunger and unrest)
    const row = (name, x, y, f, lessIsGood) => { const better = x === y ? 0 : (x > y) !== !!lessIsGood ? 1 : -1; return "<tr><th>" + name + '</th><td class="' + (better > 0 ? "good" : "") + '">' + f(x) + '</td><td class="' + (better < 0 ? "good" : "") + '">' + f(y) + "</td></tr>"; };
    return '<table class="beside"><tr><th></th><th>this realm</th><th>your pick</th></tr>' + row("regions", a.n, b.n, n0) + row("people", a.pop, b.pop, n0) + row("tools a head", a.tools, b.tools, x => x.toFixed(2)) + row("want", a.hunger, b.hunger, pct, true) + row("unrest", a.unrest, b.unrest, pct, true) + "</table>";
  }
  let tipCell = -2;
  function mapTip(ev) {
    const t = $("maptip"), i = ev && matchMedia("(hover: hover)").matches ? cellAt(ev) : -1, r = i < 0 ? -1 : world.region[i];
    // in a ground mode the tooltip is the tile card, over the sea as over the land
    const card = i >= 0 && groundMode();
    if (!started && F) plateHover(r >= 0 && F.r[r] ? F.r[r][1] : -1);
    if (!F || (r < 0 && !card) || (r >= 0 && !F.r[r])) { t.hidden = true; tipCell = -2; return; }
    const at = i + "|" + overlay;   // (the box is the view's: a new view over the same tile writes it again)
    if (at !== tipCell && card) { tipCell = at; t.innerHTML = tileCard(i, r); }
    else if (at !== tipCell) {
      tipCell = at;
      const s = F.r[r], here = started ? (F.wk || []).filter(w => { const dx = (w[0] % W) - (i % W), dy = Math.floor(w[0] / W) - Math.floor(i / W); return Math.abs(dx) <= 1 && Math.abs(dy) <= 1; }) : [];
      t.innerHTML = "<b>" + esc(world.regions[r].name) + '</b><span><i style="background:' + MODE_COL[s[0]] + '"></i>' + esc(F.pn[s[1]]) + (s[14] ? " · yours" : "") + "</span>" + viewLine(r) + "<span>" + Math.round(s[2]).toLocaleString() + " people · want " + pct(s[15]) + " · unrest " + pct(s[4]) + "</span>" +
        [...new Set(here.map(w => world.works[w[1]][0] + (w[2] ? "" : ", going up")))].map(n => '<span class="wk">' + esc(n) + "</span>").join("") +
        (started && overlay === "trade" ? tradeLine(r) : "") + (started ? causeWords(r) + debateLine(r) + movesLine(r) : pickBeside(s[1])) + (LOOP ? groundLine(i) : "");
    }
    t.hidden = false;
    const b = map.parentNode.getBoundingClientRect(), x = ev.clientX - b.left, y = ev.clientY - b.top, w = t.offsetWidth, h = t.offsetHeight;
    t.style.left = Math.max(2, Math.min(b.width - w - 2, x + 14)) + "px";
    t.style.top = (y + 18 + h > b.height ? Math.max(2, y - h - 10) : y + 18) + "px";
  }
  map.addEventListener("mousemove", ev => { if (!drag || !drag.moved) mapTip(ev); });
  map.addEventListener("mouseleave", () => mapTip(null));
  // the wheel zooms about the pointer; a drag pans (a drag is not a click); two fingers pinch
  let drag = null, dragged = 0;
  const touches = new Map();
  map.addEventListener("wheel", ev => {
    ev.preventDefault();
    const r = map.getBoundingClientRect(), d = ev.deltaMode === 1 ? ev.deltaY * 33 : ev.deltaY;
    zoomBy(Math.pow(1.0018, -Math.max(-240, Math.min(240, d))), ev.clientX - r.left, ev.clientY - r.top);
  }, { passive: false });
  map.addEventListener("pointerdown", ev => {
    if (ev.pointerType === "mouse" && ev.button === 1) return;   // the middle button locks tooltips
    touches.set(ev.pointerId, [ev.clientX, ev.clientY]);
    if (touches.size === 2) { const [a, b] = [...touches.values()]; drag = { pinch: Math.hypot(a[0] - b[0], a[1] - b[1]), moved: true }; return; }
    if (ev.pointerType !== "mouse" && zoom <= 1.001 && !LOOP) return;      // a finger on a whole flat map taps; it does not pan
    drag = { x: ev.clientX, y: ev.clientY, moved: false, id: ev.pointerId };
  });
  window.addEventListener("pointermove", ev => {
    if (!touches.has(ev.pointerId) || !drag) return;
    touches.set(ev.pointerId, [ev.clientX, ev.clientY]);
    if (drag.pinch && touches.size === 2) {
      const [a, b] = [...touches.values()], dist = Math.hypot(a[0] - b[0], a[1] - b[1]), r = map.getBoundingClientRect();
      zoomBy(dist / drag.pinch, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top); drag.pinch = dist; return;
    }
    if (drag.id !== ev.pointerId) return;
    const dx = ev.clientX - drag.x, dy = ev.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 5) return;
    if (!drag.moved) { drag.moved = true; document.body.classList.add("panning"); mapTip(null); }
    drag.x = ev.clientX; drag.y = ev.clientY; panBy(dx, dy);
  });
  const dragEnd = ev => {
    touches.delete(ev.pointerId);
    if (drag && (drag.id === ev.pointerId || drag.pinch)) { if (drag.moved) dragged = performance.now(); if (!touches.size || drag.pinch) drag = null; document.body.classList.remove("panning"); }
  };
  window.addEventListener("pointerup", dragEnd); window.addEventListener("pointercancel", dragEnd);
  $("mapzoom").addEventListener("click", ev => {
    const z = +((ev.target.closest("button") || {}).dataset || {}).z; if (isNaN(z)) return;
    if (z === 0 && pjOn()) { PJ.S = 0; PJ.lat0 = 0; reView(); }
    else if (z === 0) { zoom = 1; vx = W / 2; vy = H / 2; reView(); } else zoomBy(z > 0 ? 1.5 : 1 / 1.5);
  });
  // WASD and the arrows pan while held, at a pace set by the box, not by the zoom
  // (on the globe far out the box is much wider than the globe, and that pace spun it: there the
  // pace is set by the globe's own size, 1.4 of its radius to the box's one, whichever is less: item 885)
  const held = new Set(), PAN_KEYS = { w: [0, 1], a: [1, 0], s: [0, -1], d: [-1, 0], arrowup: [0, 1], arrowleft: [1, 0], arrowdown: [0, -1], arrowright: [-1, 0] };
  let panLast = 0;
  const panPace = () => 0.9 * (pjOn() ? Math.min(Math.max(PJ.sw, PJ.sh), PJ.mode === 0 ? 1.4 * PJ.S : Infinity) : Math.max(mapBW, mapBH));
  if (BENCH) BENCH.panPace = () => panPace();
  function panLoop(t) {
    if (!held.size) { panLast = 0; return; }
    const dt = panLast ? Math.min(0.05, (t - panLast) / 1000) : 0.016; panLast = t;
    let dx = 0, dy = 0; held.forEach(k => { dx += PAN_KEYS[k][0]; dy += PAN_KEYS[k][1]; });
    const v = panPace() * dt;
    if (dx || dy) panBy(dx * v, dy * v);
    requestAnimationFrame(panLoop);
  }
  document.addEventListener("keydown", e => {
    const k = e.key.toLowerCase();
    if (!PAN_KEYS[k] || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.target.isContentEditable) return;
    if (k.startsWith("arrow") && e.target !== document.body && e.target !== map) return;   // arrows still scroll a focused panel
    if (!map.offsetParent) return;
    e.preventDefault();
    if (!held.size) requestAnimationFrame(panLoop);
    held.add(k);
  });
  document.addEventListener("keyup", e => held.delete(e.key.toLowerCase()));
  window.addEventListener("blur", () => held.clear());
  map.addEventListener("click", ev => {
    if (performance.now() - dragged < 250) return;
    const i = cellAt(ev); if (i < 0 || world.region[i] < 0) return;
    sel = world.region[i];
    if (!started) { reseat(sel); startCard(); }
    else { X.frame_json(sel); const f = read(); events.push(...f.ev); figures.push(...f.figs); F = f; showTab("region"); }
    render();
  });

