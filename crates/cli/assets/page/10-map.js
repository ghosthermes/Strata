  // ---------- map ----------
  const map = $("map"), mctx = map.getContext("2d");
  let cw = 6, chh = 9, ox = 0, oy = 0;
  // Pan and zoom, as in Victoria 3 and Crusader Kings 3 (Raven, 4 Dec: "I instinctively
  // started trying to use wasd and my scroll wheel"). The view is a zoom and the cell at the
  // centre of the box; every layer draws through cw, chh, ox and oy, so they all follow.
  // (the centre is NaN until the first world is shown: a looping map pans to any x, so a
  // negative number is a place, not a mark of "not set"; 0.97.0 snapped west of the seam to
  // the map's middle, Raven's report 5 Dec)
  let cw0 = 6, zoom = 1, vx = NaN, vy = NaN;
  // The box's size, kept from the last resize: read from the page each frame while the clock
  // ran, it made the browser lay out the whole page again first (the panes had just changed).
  let mapBW = 0, mapBH = 0;
  // a looping world is wider and finer, so it zooms further in
  const zoomMax = () => LOOP ? 16 : 6;
  function sizeMap() {
    if (!W) return;
    const box = map.parentElement, bw = box.clientWidth, bh = box.clientHeight, dpr = mapDpr();
    mapBW = bw; mapBH = bh;
    if (pjOn()) { PJ.sw = bw; PJ.sh = bh; }   // (the projected play map: the box is the screen, the plane is drawn larger)
    if (bw < 8 || bh < 8) return;   // folded away
    // on a phone the seat card starts exactly where the map ends
    const fr = $("frame"); $("card").style.setProperty("--maprow", Math.round(box.getBoundingClientRect().bottom - fr.getBoundingClientRect().top - fr.clientTop) + "px");
    cw0 = Math.min(bw / W, bh / (H * ASP)); view(bw, bh);
    if (fitDue) fitRealm();
    dotsFit(map, mapBW, mapBH);
    mctx.setTransform(dpr, 0, 0, dpr, 0, 0); MREC.key = "";
  }
  // place the map for the current zoom and centre, held so no edge of the land comes past the
  // box's edge (a map smaller than the box sits in the middle)
  function view(bw, bh) {
    if (pjOn()) { pjView(); return; }
    if (Number.isNaN(vx) || Number.isNaN(vy)) { vx = W / 2; vy = H / 2; }
    cw = cw0 * zoom; chh = cw * ASP;
    // a looping world has no edge to hold: the centre stays in one period of the plane
    if (LOOP) { wrapView(); ox = bw / 2 - vx * cw; oy = bh / 2 - vy * chh; document.body.classList.toggle("zoomed", zoom > 1.001); return; }
    const fitTo = (o, span, box) => span <= box ? (box - span) / 2 : Math.min(0, Math.max(box - span, o));
    ox = fitTo(bw / 2 - vx * cw, cw * W, bw); oy = fitTo(bh / 2 - vy * chh, chh * H, bh);
    vx = (bw / 2 - ox) / cw; vy = (bh / 2 - oy) / chh;
    document.body.classList.toggle("zoomed", zoom > 1.001);
  }
  // Thesis: draw the map as soon as the view moves. Counter: a wheel, a trackpad or a fast mouse
  // sends several moves a frame, and each full drawing of every copy then lands on one screen
  // refresh, so the pan stutters. Synthesis: the view itself moves at once (taps and the next
  // move read it), and the drawing waits for the next frame, once however many moves came.
  let viewDue = 0;
  const mapSoon = () => { if (!viewDue) viewDue = requestAnimationFrame(() => { viewDue = 0; drawMap(); placeShade();
    // (a projected map's new box is shown when its ground is whole; at once, coarse squares and all, when the box before it
    // no longer covers the screen, as after a zoom outward; and never before the start sheet is painted for it: items 844, 846)
    if (PJ && !gPlate && (!gLate || !pjCovered())) pjReady(); }); };
  // Thesis: the sun, the weather and the waves each move on their own clock, and each asks for
  // the map when it has moved. Counter: at speeds 4 and 5 the page already draws the map at every
  // beat, five times a second, and the three clocks beside it brought that to ten: half the
  // drawings showed a sun a hair further on and nothing else. Synthesis (item 851): while the
  // beats are coming that fast, what the clocks moved is shown by the next beat's drawing, at
  // most a fifth of a second on; at speeds 1 to 3, where beats are days apart, they ask as before.
  let beatDrew = 0;
  const mapWithBeat = () => { if (timer && speed >= 4 && performance.now() - beatDrew < 450) { MAPN.rode++; return; } mapSoon(); };
  const MAPN = { drawn: 0, rode: 0 };
  if (BENCH) BENCH.mapDraws = () => ({ drawn: MAPN.drawn, rode: MAPN.rode, laid: LIV.laid || 0, kept: LIV.kept || 0 });
  function reView() {
    const bw = mapBW, bh = mapBH; if (!W || bw < 8) return;
    view(bw, bh); lastSpark = 0; tipCell = -2;
    // (item 843: a projected map turning inside its kept box draws nothing; the layers are drawn
    // again a moment after the turning rests, which sets the marks upright for the new angle)
    // (the rest is counted in frames, so a slow machine, which gains most, is not drawing again mid-turn)
    if (pjOn() && PJ.kept) { PJ.rest = PJ_REST; if (STAMPS[2].n && stampsOn() && stampFar(2)) mapSoon(); return; }
    if (PJ) PJ.rest = 0;
    mapSoon();
  }
  // zoom by a factor, keeping the spot under (px, py) in the box where it was
  function zoomBy(f, px, py) {
    if (pjOn()) { pjZoom(f, px, py); reView(); return; }
    const bw = mapBW, bh = mapBH;
    if (px == null) { px = bw / 2; py = bh / 2; }
    const z = Math.max(1, Math.min(zoomMax(), zoom * f)); if (z === zoom) return;
    const fx = (px - ox) / cw, fy = (py - oy) / chh;
    zoom = z; const ncw = cw0 * z, nch = ncw * ASP;
    vx = (bw / 2 - (px - fx * ncw)) / ncw; vy = (bh / 2 - (py - fy * nch)) / nch;
    reView();
  }
  function panBy(dx, dy) { if (pjOn()) { pjPan(dx, dy); reView(); return; } vx -= dx / cw; vy -= dy / chh; reView(); }
  // Item 451 (Raven's QA note, 6 Dec 10:56 AM PT): taking a seat shows the whole realm, "so the
  // player isn't confused at start". Thesis: centre on the seat at the widest view, as before.
  // Counter: on a looping world the widest view is a tenth of the plane and a large realm runs
  // off it, while a small one is a speck. Synthesis: frame the realm's own squares, with a
  // margin, zoomed no closer than the map allows; on a looping world the realm is measured the
  // short way round the seam. A box not yet laid out keeps the wish until it is.
  let fitDue = false;
  function fitRealm() {
    if (!W || !F || !F.r || !world.region) return;
    const bw = pjOn() ? PJ.sw : mapBW, bh = pjOn() ? PJ.sh : mapBH;
    if (bw < 8 || bh < 8) { fitDue = true; return; }
    fitDue = false;
    const mine = F.r.map(r => !!r[14]), cols = new Uint8Array(W);
    let y0 = H, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const a = world.region[y * W + x];
      if (a >= 0 && mine[a]) { cols[x] = 1; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (y1 < 0) return;
    // the widest run of empty columns, counted round the seam on a looping world, is where the
    // realm is not; it starts at the first column after that run
    let x0 = 0, span = W;
    if (LOOP) {
      let best = 0, bestEnd = -1, run = 0;
      for (let k = 0; k < 2 * W; k++) { if (cols[k % W]) run = 0; else if (++run > best && run <= W) { best = run; bestEnd = k; } }
      if (best > 0) { x0 = (bestEnd + 1) % W; span = W - best; }
    } else {
      let a = W, b = -1; for (let x = 0; x < W; x++) if (cols[x]) { if (x < a) a = x; if (x > b) b = x; }
      x0 = a; span = b - a + 1;
    }
    const c0 = Math.min(bw / W, bh / (H * ASP)), ys = y1 - y0 + 1;
    zoom = Math.max(1, Math.min(zoomMax(), 0.85 * Math.min(bw / (span * c0), bh / (ys * c0 * ASP))));
    vx = x0 + span / 2; vy = y0 + ys / 2;
    if (LOOP) vx = ((vx % W) + W) % W;
    reView();
  }
  function tint(reg) {
    if (reg < 0 || chartOn()) return null;
    const s = F.r[reg];
    switch (overlay) {
      case "realm": return s[14] ? [S("own"), 0.2] : [MODE_COL[s[0]], 0.16];
      case "mode": return [MODE_COL[s[0]], 0.42];
      case "polity": return [POL_COL[s[1] % POL_COL.length], 0.42];
      case "unrest": return [S("instab-unrest"), Math.min(0.85, s[4] * 1.1)];
      case "hunger": return [S("instab-hunger"), Math.min(0.85, s[15] * 1.3)];
      case "strain": return [S("instab-strain"), Math.min(0.85, s[13] / 3)];
      case "concentration": return [C("yellow"), Math.min(0.85, (s[24] || 0) * 1.5)];
      case "strength": { const top = Math.max(1e-6, ...(F.mil || [1])); return [S("conflict"), 0.08 + 0.75 * ((F.mil || [])[s[1]] || 0) / top]; }
      case "principal": return [ROT_COL[s[5]], 0.45];
      case "culture": return [culCol(world.regions[reg].cul), 0.42];
      default: return null;
    }
  }
  // The overlay style rule (item 133, Raven 29 Nov: "this is the style i'd like most overlays to
  // take"). Thesis: the realms' views draw as the causes chart does, the terrain faint beneath,
  // a dithered stain at each seat driven by the real figure, and the borders as sharp rays
  // between nodes. Counter: the home view is where the land itself is read (its towns, roads,
  // fields and caravans), and a chart over it hides all of that. Synthesis: every realms' view
  // but "Your realm" is a chart; the stains carry the view's figure and the rays carry who holds
  // what (each region's order), so a figure is always read against the map of power. Each entry:
  // the stain's colour, its weight (0 to 1), the rays' colour, whether unrest eats holes.
  const CHARTS = {
    mode: () => [r => MODE_COL[F.r[r][0]], chartWeight(), r => MODE_COL[F.r[r][0]], true],
    polity: () => { const c = r => POL_COL[F.r[r][1] % POL_COL.length]; return [c, chartWeight(), c, false]; },
    unrest: () => [() => S("instab-unrest"), r => Math.min(1, 0.06 + 1.1 * F.r[r][4]), r => MODE_COL[F.r[r][0]], false],
    hunger: () => [() => S("instab-hunger"), r => Math.min(1, 0.06 + 1.3 * F.r[r][15]), r => MODE_COL[F.r[r][0]], false],
    strain: () => [() => S("instab-strain"), r => Math.min(1, 0.06 + F.r[r][13] / 3), r => MODE_COL[F.r[r][0]], false],
    strength: () => { const top = Math.max(1e-6, ...(F.mil || [1])); return [() => S("conflict"), r => 0.06 + 0.8 * ((F.mil || [])[F.r[r][1]] || 0) / top, r => MODE_COL[F.r[r][0]], false]; },
    principal: () => [r => ROT_COL[F.r[r][5]], chartWeight(), r => MODE_COL[F.r[r][0]], false],
    culture: () => { const c = r => culCol(world.regions[r].cul); return [c, chartWeight(), c, false]; },
    hegemony: () => [r => hegStain(r)[0], r => hegStain(r)[1], r => MODE_COL[F.r[r][0]], false],
    // (item 514: how much of the plant a few houses hold; the cartel forms at a half)
    concentration: () => [() => C("yellow"), r => Math.min(1, 0.06 + 1.5 * (F.r[r][24] || 0)), r => MODE_COL[F.r[r][0]], false],
  };
  const chartOn = () => started && (overlay === "causes" || overlay === "trade" || !!CHARTS[overlay]);
  // The five strata (item 364, from the look concept Raven approved, 4 Dec: "the screen is a
  // cross-section"). Thesis: the map is drawn the way the engine thinks, the ground at the bottom,
  // the base (people, fields, works and the figures they make), relations (roads, trade, whose
  // example a cause followed), the superstructure (borders, names, seats, arms) and events (war,
  // causes, strikes) on top; each can be peeled away. Counter: five switches beside a menu of
  // views is two controls for one question, and a view peeled wrong hides what it is for.
  // Synthesis: a view is a preset of the five (the concept's: a figure's chart keeps the ground,
  // its stains and the borders; the trade chart adds relations; the ground's views keep only the
  // ground and the borders), and the column on the map peels any of them from there until the
  // view changes again.
  const STRATA = [["Ground", "terrain, sea, weather, day and night"], ["Base", "people, fields, works, and a chart's stains"], ["Relations", "roads, caravans, trade lanes, whose example a cause followed"], ["Superstructure", "borders, names, seats, armies"], ["Events", "war, causes, strikes"]];
  const SL = [1, 1, 1, 1, 1];
  let slFor = "";
  function strataPreset() {
    if (!started || overlay === "realm" || overlay === "causes" || overlay === "terrain") return [1, 1, 1, 1, 1];
    if (overlay === "trade") return [1, 1, 1, 1, 0];
    if (CHARTS[overlay]) return [1, 1, 0, 1, 0];
    if (GMODES[overlay]) return [1, 0, 0, 1, 0];
    return [1, 1, 1, 1, 1];
  }
  // a new view takes its preset (read where the map is drawn, so every way a view is changed is heard)
  function strataSync() {
    const at = overlay + "|" + started; if (at === slFor) return;
    slFor = at; strataPreset().forEach((v, k) => SL[k] = v); strataLook();
  }
  function strataLook() {
    const el = $("strata"); if (!el) return;
    el.hidden = !started;
    el.innerHTML = STRATA.map((s, k) => [s, k]).reverse().map(([[nm, what], k]) => '<button type="button" class="st' + k + '" data-stratum="' + k + '" aria-pressed="' + !!SL[k] + '" title="' + esc(nm + ": " + what + (SL[k] ? ". Click to peel it away." : ". Click to lay it back.")) + '">' + nm + "</button>").join("");
  }
  $("strata").addEventListener("click", e => { const b = e.target.closest("[data-stratum]"); if (!b) return; const k = +b.dataset.stratum; SL[k] = SL[k] ? 0 : 1; strataLook(); drawMap(); });
  let lastKey = "";
  function drawMap() {
    MAPN.drawn++;
    spPal();
    if (!F) return;
    // (item 894: on a projected map the layer's drawings are told to a stand-in first, 38-maplayer.js, and drawn and sent only where they differ)
    const rec = mrecOn(); if (!rec) MREC.key = "";
    if (pjOn()) { PJ.dirty |= rec ? 16 : 4; pjStamp(2); PJ.signs = new Map(); }   // (the names are handed over afresh: item 766)
    strataSync();
    const tdm = BENCH ? performance.now() : 0;
    const ctx = rec ? mrecBegin() : mctx, bw = mapBW, bh = mapBH, apart = namesApart(bw, bh), lwd = (w, dots) => apart ? Math.max(w, dots * sharpK()) : w;   // (with larger dots the names keep the screen's own, and a border is never so thin that a dot only half takes its colour: item 1092)
    ctx.clearRect(0, 0, bw, bh);
    shadeColors();
    if (LOOP) groundDraw();
    const line = (x1, y1, x2, y2, c, w, a) => { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.globalAlpha = a; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.globalAlpha = 1; };
    const wire = chartOn();
    document.body.classList.toggle("wire", wire);
    // what stands over the lines: the seats, the works' signs, each realm's arms, the causes
    const marks = ctx => {
      if (MREC.bare) return;
      const fs = Math.max(8, Math.min(chh, cw0 * 1.5 * 1.8) * 0.95);
      ctx.font = "600 " + fs + "px " + C("mono");
      // each realm's strength in arms, at its seat or its fronts (the living map, 0.101.0), before the
      // marks: a building drawn again in front of a banner is still under the seat's own mark
      if (LOOP && started && !wire && SL[3]) livingArmies(ctx);
      const seatFont = ctx.font; LIV.seatFs = fs;
      if (SL[3]) world.regions.forEach((g, r) => {
        const [x, y] = g.cap, seatHere = F.seat && F.seat.region === r;
        if (!seen(x * cw, y * chh, 24)) return;
        // near enough that the seat's own town is drawn in its tile, the mark stands over the town
        // (over as the copy is seen: a turned copy's top is its bottom)
        const over = LOOP && started && markCell() >= HOUSES_NEAR, up = over ? townUp(y * W + x) * livUnit() + fs * 0.6 : 0, my = (y + 0.5) * chh + (FLIP ? up : -up);
        if (over) {
          ctx.fillStyle = C("deep"); upright(ctx, x * cw + cw / 2, my, () => ctx.fillRect(-fs / 2 - 1, -fs / 2 - 1, fs + 2, fs + 2));
          const ink = seatHere ? C("orange") : r === sel ? S("sel") : C("fg"), half = fs / 2 + 1;
          picPut(x * cw + cw / 2, my, [-half, -half, half, half], PIC_NEWS, c => { c.save(); c.fillStyle = C("deep"); c.fillRect(-half, -half, fs + 2, fs + 2); c.font = seatFont; c.textAlign = "center"; c.textBaseline = "middle"; c.fillStyle = ink; c.fillText(seatHere ? "♛" : "◆", 0, 1); c.restore(); });
        }
        else if (started) { ctx.fillStyle = C("deep"); ctx.fillRect(x * cw - 1, y * chh, cw + 2, chh); }
        ctx.fillStyle = seatHere ? C("orange") : r === sel ? S("sel") : C("fg");
        // (item 505: before a game, seen from far off, every region's seat at full ink is white
        // speckle over the whole world; they stand back until the view is close)
        if (!started && zoom < 1.3 && !seatHere) ctx.globalAlpha = 0.4;
        upright(ctx, x * cw + cw / 2, my, () => ctx.fillText(seatHere ? "♛" : "◆", 0, 1));
        ctx.globalAlpha = 1;
      });
      if (started && !wire && SL[1]) workMarks(ctx);
      if (started) causeMarks(ctx, wire && overlay === "causes");
    };
    // (item 894: on a projected map the towns, the works and these marks are lists the card stamps, 36-stamps.js, and
    // the lamps of the dark side a sheet it reads. A chart keeps its marks among its lines.)
    const card = rec && stampsOn();
    picsNew();
    // every copy of the world the box shows (one, on a flat map)
    forCopies(ctx, bw, bh, () => {
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    // The graticule: a faint dotted line every 8 cells across and 5 down (near square, as the
    // cells stand half again as tall as wide), over land and sea alike. A reference grid, the
    // map's one texture of its own.
    if (!LOOP) { ctx.save(); ctx.strokeStyle = C("fg"); ctx.globalAlpha = 0.12; ctx.lineWidth = 1; ctx.setLineDash([1, 3]); ctx.beginPath();
    for (let gx = 8; gx < W; gx += 8) { const X = Math.round(gx * cw) + 0.5; ctx.moveTo(X, 0); ctx.lineTo(X, H * chh); }
    for (let gy = 5; gy < H; gy += 5) { const Y = Math.round(gy * chh) + 0.5; ctx.moveTo(0, Y); ctx.lineTo(W * cw, Y); }
    ctx.stroke(); ctx.restore(); }
    // the lights on the night side, under the borders (the living map, 0.100.0)
    if (LOOP && SL[1] && GL === "terrain" && !card) nightLights(ctx);
    // the towns, under the borders (the living map, 0.101.0)
    if (LOOP && started && !wire && SL[1] && !card && !MREC.bare) { livingTowns(ctx); livingWorks(ctx); }
    // Before a game the map is the ground itself with each order's colour washed flat over its
    // land (item 489; Raven's card, 15 Dec: "Colour wash over terrain"; the outside review of 16 Dec
    // took the dither chart for "a placeholder texture" and missed the geography under it). The
    // chart keeps its dither for the overlays in play.
    if (!started) drawWire(ctx, r => MODE_COL[F.r[r][0]], () => 1, "seat", true, undefined, true);
    // the causes chart: each region glows by how angry and hungry it is, whatever its rulers call themselves
    else if (wire && CHARTS[overlay]) { const [col, wt, ray, holes] = CHARTS[overlay](); drawWire(ctx, col, wt, overlay, holes, ray); }
    else if (wire && overlay === "trade") { tradePull(); drawWire(ctx, r => tradeStain(r)[0], r => tradeStain(r)[1], "trade:" + TRADE.g + ":" + TRADE.key, false); if (SL[2]) tradeChart(ctx); }
    // (item 978: the stain is one quiet ink, how sore the land is; in the orders' inks a tributary land read as a petition by the key, and a communal one as a rising)
    else if (wire) drawWire(ctx, () => C("dim"), r => Math.min(1, 0.12 + 1.1 * Math.max(F.r[r][4], F.r[r][15])), "causes", false, r => MODE_COL[F.r[r][0]]);
    else if (SL[3]) {
      // Atlas borders (slice 4, memo section 3: "Distinct territorial boundaries"): a realm's
      // border and the coast are a bright line on a dark casing; the line between two regions
      // of one realm is a run of short dashes, as a province line is drawn under a frontier.
      if (LOOP) {
        // kept in tile units and drawn at the copy's scale (a looping map's tiles are square)
        const { pe, re } = gpaths(); ctx.save(); ctx.scale(cw, chh); ctx.lineCap = "round";
        ctx.globalAlpha = 0.9; ctx.lineWidth = 1 / cw; ctx.strokeStyle = C("line2"); ctx.stroke(re);
        ctx.globalAlpha = 0.55; ctx.lineWidth = lwd(3.4, 2) / cw; ctx.strokeStyle = "#000"; ctx.stroke(pe);
        ctx.globalAlpha = 0.8; ctx.lineWidth = lwd(1.3, 0.8) / cw; ctx.strokeStyle = C("fg"); ctx.stroke(pe);
        ctx.restore();
      } else {
      const pe = new Path2D(), re = new Path2D();
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const i = y * W + x, a = world.region[i];
        if (a < 0) continue;
        const edge = (b, x1, y1, x2, y2) => {
          if (b === a) return;
          if (b < 0 || F.r[a][1] !== F.r[b][1]) { pe.moveTo(x1, y1); pe.lineTo(x2, y2); return; }
          const qx = (x2 - x1) / 4, qy = (y2 - y1) / 4; re.moveTo(x1 + qx, y1 + qy); re.lineTo(x2 - qx, y2 - qy);
        };
        if (x + 1 < W) edge(world.region[i + 1], (x + 1) * cw, y * chh, (x + 1) * cw, (y + 1) * chh);
        if (y + 1 < H) edge(world.region[i + W], x * cw, (y + 1) * chh, (x + 1) * cw, (y + 1) * chh);
      }
      ctx.lineCap = "square";
      ctx.globalAlpha = 0.9; ctx.lineWidth = 1; ctx.strokeStyle = C("line2"); ctx.stroke(re);
      ctx.globalAlpha = 0.55; ctx.lineWidth = 3.4; ctx.strokeStyle = "#000"; ctx.stroke(pe);
      ctx.globalAlpha = 0.8; ctx.lineWidth = 1.3; ctx.strokeStyle = C("fg"); ctx.stroke(pe);
      ctx.globalAlpha = 1; ctx.lineCap = "butt";
      }
    }
    if (started && !wire) warMarks(ctx);
    // (item 977: with another land picked nothing showed which was yours, since the one bright line
    // went round the pick. Yours keeps its solid line; a pick that is not the whole of it is dashed.)
    if (started && !wire && LOOP) {
      const own = gownPath(), picked = sel >= 0 && !(own && GR.ownN === 1 && F.r[sel] && F.r[sel][14]);
      ctx.save(); ctx.scale(cw, chh); ctx.lineCap = "round"; ctx.lineJoin = "round";
      if (own) { ctx.globalAlpha = 0.6; ctx.strokeStyle = "#000"; ctx.lineWidth = lwd(4, 2.6) / cw; ctx.stroke(own); ctx.globalAlpha = 1; ctx.strokeStyle = S("own"); ctx.lineWidth = lwd(2, 1.4) / cw; ctx.stroke(own); }
      if (picked) { const p = gselPath(); ctx.lineCap = "butt"; ctx.globalAlpha = 0.75; ctx.strokeStyle = "#000"; ctx.lineWidth = lwd(3.4, 2.4) / cw; ctx.stroke(p); ctx.globalAlpha = 1; ctx.setLineDash([6 / cw, 5 / cw]); ctx.strokeStyle = S("sel"); ctx.lineWidth = lwd(2, 1.4) / cw; ctx.stroke(p); }
      ctx.restore();
    }
    else if (started && !wire) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x; if (world.region[i] !== sel) continue;
      const o = (j, ok) => ok && world.region[j] === sel;
      if (!o(i + 1, x + 1 < W)) line((x + 1) * cw, y * chh, (x + 1) * cw, (y + 1) * chh, S("sel"), 2, 1);
      if (!o(i - 1, x > 0)) line(x * cw, y * chh, x * cw, (y + 1) * chh, S("sel"), 2, 1);
      if (!o(i + W, y + 1 < H)) line(x * cw, (y + 1) * chh, (x + 1) * cw, (y + 1) * chh, S("sel"), 2, 1);
      if (!o(i - W, y > 0)) line(x * cw, y * chh, (x + 1) * cw, y * chh, S("sel"), 2, 1);
    }
    if (!card || wire) marks(ctx);
    if (SL[3] && !apart) atlasNames(ctx);
    });
    if (apart && SL[3]) forCopies(apart, bw, bh, () => atlasNames(apart));
    if (rec && mrecEnd()) PJ.dirty |= 4;
    if (card) {
      stampLayer(1, SL[1] ? c => { if (GL === "terrain") nightSeats(c); if (LOOP && started && !wire && !MREC.bare) { livingTowns(c); livingWorks(c); } } : null);
      stampLayer(2, wire ? null : c => { c.textAlign = "center"; c.textBaseline = "middle"; marks(c); });
    }
    // (item 886, Raven: "some of the map modes have explainer text that might be superfluous
    // claudeslop") the key is swatches with a word or two; what a view means is in its tooltip.
    // A figure's chart shows the two ends of its scale, faint and full.
    let items; const faint = c => "color-mix(in srgb, " + c + " 30%, transparent)", ends = (c, lo, hi) => [[faint(c), lo], [c, hi]];
    if (overlay === "realm") items = [[S("own"), "your realm"]];
    else if (overlay === "causes") items = [[C("yellow"), "petition"], [C("orange"), "strike"], [C("red"), "rising"]];
    else if (overlay === "mode") items = OUTSIDE.map((m, i) => [MODE_COL[i], m]);
    else if (overlay === "principal") items = world.rotors.map((m, i) => [ROT_COL[i], m]);
    else if (overlay === "unrest") items = ends(S("instab-unrest"), "quiet", "near rising");
    else if (overlay === "hunger") items = ends(S("instab-hunger"), "provided for", "destitute");
    else if (overlay === "strain") items = ends(S("instab-strain"), "slack", "near breaking");
    else if (overlay === "hegemony") items = MODES.slice(0, 4).map((m, i) => [MODE_COL[i], "reads " + m]).concat([[C("orange"), "organic crisis"]]);
    else if (overlay === "concentration") items = ends(C("yellow"), "many houses", "cartel ground");
    else if (overlay === "strength") items = ends(S("conflict"), "weak", "strong");
    else if (overlay === "culture") items = world.cultures.map((n, c) => [culCol(c), n]);
    else items = [];
    if (overlay === "trade") items = null;
    const keyHTML = groundMode() && overlay !== "terrain" ? groundKey(overlay) : !items ? tradeKey() : items.map(([c, l], i) => '<span><i style="background:' + c + '"></i>' + (overlay === "mode" ? tt(MODE_TT[i], l) : esc(l)) + "</span>").join(" ") + (overlay === "realm" ? " <span>◆ seat</span> <span>♛ your seat</span> " + (wire ? "" : '<span class="wkkey">' + tt("works", "works") + "</span>") : "");
    // (the key is written only when it changes: a write each frame of a pan made the page
    // work out its styles again before the next frame's colours could be read)
    if (keyHTML !== lastKey) { lastKey = keyHTML; $("key").innerHTML = keyHTML; }
    modeSync();
    if (BENCH) { const d = performance.now() - tdm; GB_STAT.draws++; GB_STAT.drawMs += d; GB_STAT.worstDraw = Math.max(GB_STAT.worstDraw, d); }
  }
  // ---------- atlas lettering (slice 4, memo section 3) ----------
  // Each realm's name in spaced pixel capitals at the heart of its land, as a political atlas
  // sets a state's name, in its order's colour (yours in ivory). Its title (Planning
  // Commission of...) is left to the colour. Zoomed in, region names join them under each seat.
  // Your realm and the larger realms are placed first; a name that would land on another is
  // left out, so the map never fills with lettering.
  // A realm's own ruling order, read from its name: the engine names every realm by the order its
  // seat lives under (tests/realms.rs holds it to that), so a lord's protectorate inside a Combine
  // is still the Combine's, and the Combine is still capital however feudal its provinces.
  // (item 1146: "Planning Commission of Yotiok": a title of its order, and the realm's own word)
  const titleOrder = t => world.titles.findIndex(m => m.includes(t));
  const polTitle = n => String(n || "").split(" of ").reduce((a, _, i, all) => { const t = all.slice(0, i + 1).join(" of "); return titleOrder(t) >= 0 ? t : a; }, "");
  const polOwnWord = n => { const t = polTitle(n); return t ? String(n).slice(t.length + 4) : String(n || ""); };
  const polMode = p => titleOrder(polTitle(F.pn[p]));
  let geoDrawn = 0; if (BENCH) BENCH.geo = () => ({ geo: world.geo, drawn: geoDrawn, zoom });
  // (item 979: an order's ink is mixed for a dark window; set over daylit grass or snow the blue and the
  // red sank into it. Over the ground a realm's name takes some of the page's own light, enough to
  // read, and keeps its hue. A land lettered in a view's own ink stood on a stain of the same ink, and sank likewise)
  const nameInk = c => /^#[0-9a-f]{6}$/i.test(c) && /^#[0-9a-f]{6}$/i.test(C("fg")) ? mixh(c, C("fg"), 0.42) : c;
  // ?bench: the realms' and regions' names in the last drawing, and how many had no clear room (item 979)
  const NAMED = [0, 0, 0]; if (BENCH) BENCH.lettered = () => { NAMED.fill(0); drawMap(); return NAMED.slice(); };
  if (BENCH) BENCH.ownLine = () => { drawMap(); return { lands: GR.ownN, line: !!GR.ownPath }; };
  if (BENCH) BENCH.inkOf = c => hex(c);
  function atlasNames(ctx) {
    let by;
    if (LOOP) by = gatlas();
    else {
      by = new Map();
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const r = world.region[y * W + x]; if (r < 0) continue;
        const p = F.r[r][1]; if (p == null || p < 0) continue;
        let e = by.get(p); if (!e) by.set(p, e = { sx: 0, sy: 0, n: 0, pts: [], mode: F.r[r][0] });
        e.sx += x; e.sy += y; e.n++; e.pts.push(x, y);
      }
    }
    const mine = F.seat && !F.seat.over ? F.seat.polity : -1, placed = [];   // (before a game, the realm picked: always named, in the selection ink)
    const span = LOOP ? W * cw : 0, hit = (q, b, dx) => q[0] + dx < b[2] && b[0] < q[2] + dx && q[1] < b[3] && b[1] < q[3];
    const over = (l, b) => { for (const q of l) if (q[1] < b[3] && b[1] < q[3] && (hit(q, b, 0) || (span && (hit(q, b, span) || hit(q, b, -span))))) return true; return false; }, free = b => !over(placed, b);
    // (item 979: only the seat's own mark was kept clear, so a name could be struck through by its town
    // or by an army's flag. Those are kept clear too wherever there is room; where there is none the
    // name stands as it did, since a name partly covered still beats a realm with none)
    // (and a name far out of view is not placed at all: the search is made for those that can be seen)
    const things = LOOP && started && !pjOn() && !chartOn() ? mapThings() : [], spot = (at, l) => l.find(y => free(at(y)) && !over(things, at(y))) ?? l.find(y => free(at(y)));
    ctx.save(); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
    ctx.font = "16px " + C("font-display");
    let spaced = "0px";
    const letter = s => { spaced = s; if ("letterSpacing" in ctx) ctx.letterSpacing = s; };
    // On a projected map (item 766; Raven, 22 Dec: "odd map text distortion on globe mode ...
    // perhaps making the labels 2d signposts") no name is lettered on the plane, where the
    // projection would bend a long word over the sphere. Each is handed to the projection as a
    // signpost: its place on the world, its words and inks, and where it may stand. The
    // projection sets them flat on the screen and keeps them off one another (pjSigns).
    const pj = pjOn(), sign = (tx, ty, dys, parts, o) => pjSign(tx, ty, dys, parts, Object.assign({ font: ctx.font, space: spaced }, o));
    // the seats' own marks are not to be covered
    world.regions.forEach((g, r) => { placed.push([g.cap[0] * cw - 1, g.cap[1] * chh, (g.cap[0] + 1) * cw + 1, (g.cap[1] + 1) * chh]); if (pj) pjSign(g.cap[0] + 0.5, g.cap[1] + 0.5, [0], [["seat " + r, ""]], { block: 8 }); });
    const order = [...by.entries()].sort((a, b) => (b[0] === mine) - (a[0] === mine) || b[1].n - a[1].n);
    letter("2px");
    // In a view that forms lands of its own (item 520) the lands are lettered, each in its colour,
    // and the realms' names stand down: the view's question is the one the lettering answers.
    const lands = viewBlobs();
    if (lands) viewTrendMarks(ctx, cw, chh, (x, y, draw) => upright(ctx, Math.round(((LOOP ? ((x % W) + W) % W : x) + 0.5) * cw), Math.round((y + 0.5) * chh), draw));
    if (lands) for (const b of lands) {
      const ink = nameInk(b.col);
      const tw = b.trend ? ctx.measureText(" " + b.trend.said).width : 0;
      if (pj) { sign((((b.x % W) + W) % W) + 0.5, b.y + 0.5, [21, -21, 42], b.trend ? [[b.name, ink], [" " + b.trend.said, b.trend.up ? C("red") : C("green")]] : [[b.name, ink]], { lw: 4, sa: 0.82 }); continue; }
      const bx = LOOP ? ((b.x % W) + W) % W : b.x, X = Math.round((bx + 0.5) * cw), Y0 = Math.round((b.y + 0.5) * chh), w = ctx.measureText(b.name).width + tw + 16, at = y => [X - w / 2, y - 11, X + w / 2, y + 11];
      const Y = [Y0 + 21, Y0 - 21, Y0 + 42].find(y => free(at(y))); if (Y == null) continue;
      placed.push(at(Y));
      upright(ctx, X, Y, () => {
        ctx.strokeStyle = "rgba(0,0,0,0.82)"; ctx.lineWidth = 4; ctx.strokeText(b.name, -tw / 2, 0); ctx.fillStyle = ink; ctx.fillText(b.name, -tw / 2, 0);
        // the land's change over the year, in the alarm ink when it rose and the calm one when it fell (item 531)
        if (b.trend) { const nw = ctx.measureText(b.name).width, al = ctx.textAlign; ctx.textAlign = "left"; const x0 = al === "center" ? nw / 2 - tw / 2 : nw - tw / 2; ctx.strokeText(" " + b.trend.said, x0, 0); ctx.fillStyle = b.trend.up ? C("red") : C("green"); ctx.fillText(" " + b.trend.said, x0, 0); ctx.textAlign = al; }
      });
    }
    else for (const [p, e] of order) {
      const name = polOwnWord(F.pn[p]).toUpperCase(); if (!name) continue;
      let bx = e.lx, bY = e.ly;
      if (bx === undefined) {
        const cx = e.sx / e.n, cy = e.sy / e.n; let bd = 1e9;
        for (let k = 0; k < e.pts.length; k += 2) { const d = (e.pts[k] - cx) ** 2 + ((e.pts[k + 1] - cy) * ASP) ** 2; if (d < bd) { bd = d; bx = e.pts[k]; bY = e.pts[k + 1]; } }
      }
      if (LOOP) bx = ((bx % W) + W) % W;
      if (pj) { sign(bx + 0.5, bY + 0.5, [0, 21, -21], [[name, p === mine ? S("own") : nameInk(MODE_COL[polMode(p)] || MODE_COL[e.mode] || C("fg"))]], { lw: 4, sa: 0.82, must: p === mine }); continue; }
      // at the heart of the land, else just below or above it (a one-region realm's heart is its
      // seat's mark); your own realm is always named
      const X = Math.round((bx + 0.5) * cw), Y0 = Math.round((bY + 0.5) * chh), w = ctx.measureText(name).width + 16, at = y => [X - w / 2, y - 11, X + w / 2, y + 11];
      if (!seen(X, Y0, 300)) continue;
      let Y = spot(at, [Y0, Y0 + 21, Y0 - 21, Y0 + 42, Y0 - 42, Y0 + 63, Y0 - 63]);
      if (Y == null) { if (p !== mine) continue; Y = Y0 + 21; }
      NAMED[0]++; if (BENCH && over(things, at(Y))) NAMED[2]++;
      placed.push(at(Y));
      upright(ctx, X, Y, () => {
        ctx.strokeStyle = "rgba(0,0,0,0.82)"; ctx.lineWidth = 4; ctx.strokeText(name, 0, 0);
        ctx.fillStyle = p === mine ? S("own") : nameInk(MODE_COL[polMode(p)] || MODE_COL[e.mode] || C("fg")); ctx.fillText(name, 0, 0);
      });
    }
    // Named geography (item 492, C4 of the outside review of 16 Dec: "ranges, rivers and seas
    // lettered on the map as an atlas does"). The engine finds and names them from the ground
    // (crates/web/src/geo.rs); here they are lettered only where nothing else stands, after the
    // realms and before the regions, in the map's own quiet ink: no hue, since no figure stands
    // behind a name. Seas at every zoom, ranges and lakes a step in, rivers a step further.
    const GEO = world.geo; geoDrawn = 0;
    if (GEO && VIEW.geo !== 0) {   // (it can be put away in View)
      // (on the plate before a game, item 686, water is lettered as an atlas letters it: in the book face's italic, in the sea's own ink)
      const plate = document.body.classList.contains("plate"), wet = plate ? "#" + hex(C("blue")).map((v, i) => Math.round(v * 0.45 + hex(C("fg"))[i] * 0.55).toString(16).padStart(2, "0")).join("") : C("fg");
      const put = (x, y, words, size, space, ink, alpha, water) => {
        ctx.font = water && plate ? "italic " + (size + 2) + "px " + C("font-editorial") : size + "px " + C("font-display"); letter(space);
        if (pj) { geoDrawn++; sign(x + 0.5, y + 0.5, [0], [[words, ink]], { alpha, hh: size * 0.5 + 4 }); return; }
        const X = Math.round((x + 0.5) * cw), Y = Math.round((y + 0.5) * chh), w = ctx.measureText(words).width + 14, hh = size * 0.5 + 4, box = [X - w / 2, Y - hh, X + w / 2, Y + hh];
        if (!free(box)) return; placed.push(box); geoDrawn++;
        upright(ctx, X, Y, () => { ctx.globalAlpha = alpha; ctx.strokeStyle = "rgba(0,0,0,0.8)"; ctx.lineWidth = 3; ctx.strokeText(words, 0, 0); ctx.fillStyle = ink; ctx.fillText(words, 0, 0); ctx.globalAlpha = 1; });
      };
      GEO.seas.forEach(([x, y, nm, reach], k) => put(x, y, (nm + (k < 2 && reach >= 14 ? " Ocean" : " Sea")).toUpperCase(), 13, "5px", wet, plate ? 0.85 : 0.6, true));
      if (zoom >= 1.3) {
        GEO.ranges.forEach(([x, y, nm]) => put(x, y, (nm + " Range").toUpperCase(), 11, "3px", C("fg"), 0.8));
        GEO.lakes.forEach(([x, y, nm]) => put(x, y + 1.6, "Lake " + nm, 12, "1px", wet, 0.8, true));
      }
      if (zoom >= 1.7) GEO.rivers.forEach(([x, y, nm]) => put(x, y - 1.4, nm + " River", 12, "1px", wet, 0.8, true));
      ctx.font = "16px " + C("font-display");
    }
    if (zoom >= 2.2) {
      letter("0px");
      world.regions.forEach((g, r) => {
        // (below the seat's town and its buildings once they are drawn, 0.102.0)
        const X = Math.round((g.cap[0] + 0.5) * cw), Yb = Math.round(LOOP && started && markCell() >= HOUSES_NEAR ? (g.cap[1] + 0.5) * chh + (townDown(g.cap[1] * W + g.cap[0]) + 1.2) * livUnit() + 9 : (g.cap[1] + 1) * chh + 9), w = ctx.measureText(g.name).width + 12, at = y => [X - w / 2, y - 10, X + w / 2, y + 10];
        if (pj) { sign(g.cap[0] + 0.5, g.cap[1] + 0.5, [Yb - (g.cap[1] + 0.5) * chh], [[g.name, r === sel ? S("sel") : C("dim")]], { sa: 0.78, hh: 10 }); return; }
        if (!seen(X, Yb, 300)) return;
        const Y = spot(at, [Yb, Yb + 11, Yb + 22]); if (Y == null) return; placed.push(at(Y)); NAMED[1]++;
        upright(ctx, X, Y, () => {
          ctx.strokeStyle = "rgba(0,0,0,0.78)"; ctx.lineWidth = 3; ctx.strokeText(g.name, 0, 0);
          ctx.fillStyle = r === sel ? S("sel") : C("dim"); ctx.fillText(g.name, 0, 0);
        });
      });
    }
    ctx.restore();
  }
  // ---------- the chart: the house style for overlays ----------
  // Three layers. At the bottom the terrain, very faint. Over it a dithered splotch for each
  // region, as apparent as the weight of what lies beneath (the caller says how heavy).
  // On top, the borders as a wire chart: a node wherever three or more regions meet, more nodes
  // where a border turns, and straight sharp rays between them in each side's colour.
  let chartGeo = null;
  function chartBuild() {
    // on a looping map the cells past an edge are the ones across the seam
    const cell = LOOP ? (x, y) => { if (y < 0) { y = -y - 1; x = W - 1 - x; } else if (y >= H) { y = 2 * H - 1 - y; x = W / 2 - 1 - x; } return world.region[y * W + ((x % W) + W) % W]; }
      : (x, y) => x < 0 || y < 0 || x >= W || y >= H ? -1 : world.region[y * W + x];
    // (item 977: on a looping map a border was cut at the seam and each half straightened by itself, so the
    // two missed each other there; now it is walked across, and its places run on past the edge)
    const col = LOOP ? x => ((x % W) + W) % W : x => x;
    const VW = W + 1, hE = (x, y) => cell(x, y - 1) !== cell(x, y), vE = (x, y) => cell(x - 1, y) !== cell(x, y);
    // the four ways out of a corner: east, south, west, north
    const out = (x, y, d) => d === 0 ? (LOOP || x < W) && hE(x, y) : d === 1 ? y < H && vE(x, y) : d === 2 ? (LOOP || x > 0) && hE(x - 1, y) : y > 0 && vE(x, y - 1);
    const DX = [1, 0, -1, 0], DY = [0, 1, 0, -1];
    const deg = (x, y) => out(x, y, 0) + out(x, y, 1) + out(x, y, 2) + out(x, y, 3);
    const seenH = new Uint8Array(VW * (H + 1)), seenV = new Uint8Array(VW * (H + 1));
    const mark = (x, y, d) => { const a = d === 0 ? [seenH, x, y] : d === 1 ? [seenV, x, y] : d === 2 ? [seenH, x - 1, y] : [seenV, x, y - 1]; const k = a[2] * VW + col(a[1]), was = a[0][k]; a[0][k] = 1; return was; };
    // which region lies on the side the normal (-dy, dx) points to, and which on the other
    const sides = (x, y, d) => d === 0 ? [cell(x, y), cell(x, y - 1)] : d === 1 ? [cell(x - 1, y), cell(x, y)] : d === 2 ? [cell(x - 1, y - 1), cell(x - 1, y)] : [cell(x, y - 1), cell(x - 1, y - 1)];
    const chains = [], nodes = [];
    const walk = (x, y, d) => {
      const [n, o] = sides(x, y, d), pts = [[x, y]];
      for (;;) {
        mark(x, y, d); x += DX[d]; y += DY[d]; pts.push([x, y]);
        if (deg(x, y) !== 2 || (x === pts[0][0] && y === pts[0][1])) break;
        let nd = -1; for (let k = 0; k < 4; k++) if (k !== (d + 2) % 4 && out(x, y, k)) nd = k;
        d = nd;
      }
      chains.push({ pts, n, o });
    };
    for (let y = 0; y <= H; y++) for (let x = 0; x < (LOOP ? W : W + 1); x++) {
      const g = deg(x, y); if (g < 3) continue;
      const around = new Set([cell(x, y), cell(x - 1, y), cell(x, y - 1), cell(x - 1, y - 1)]);
      nodes.push([x, y, around.size]);
      for (let d = 0; d < 4; d++) if (out(x, y, d)) { const a = d === 0 ? seenH[y * VW + x] : d === 1 ? seenV[y * VW + x] : d === 2 ? seenH[y * VW + col(x - 1)] : seenV[(y - 1) * VW + x]; if (!a) walk(x, y, d); }
    }
    // rings that touch no junction: islands, and regions wholly inside another
    for (let y = 0; y <= H; y++) for (let x = 0; x < W; x++) if (hE(x, y) && !seenH[y * VW + x]) walk(x, y, 0);
    // straighten: keep only the corners a ray could not skip (Douglas-Peucker, in screen proportions)
    const EPS = 1.7;
    const far = (pts, a, b) => { const [ax, ay] = pts[a], [bx, by] = pts[b], dx = bx - ax, dy = (by - ay) * ASP, L = Math.hypot(dx, dy) || 1; let best = -1, bd = 0; for (let k = a + 1; k < b; k++) { const px = pts[k][0] - ax, py = (pts[k][1] - ay) * ASP, dd = L > 1e-6 && (dx || dy) ? Math.abs(px * dy - py * dx) / L : Math.hypot(px, py); if (dd > bd) { bd = dd; best = k; } } return [best, bd]; };
    for (const c of chains) {
      const p = c.pts, last = p.length - 1, keep = new Uint8Array(p.length); keep[0] = keep[last] = 1;
      const ring = p[0][0] === p[last][0] && p[0][1] === p[last][1];
      const stack = [];
      if (ring && last > 2) { let m = 1, md = 0; for (let k = 1; k < last; k++) { const d = Math.hypot(p[k][0] - p[0][0], (p[k][1] - p[0][1]) * ASP); if (d > md) { md = d; m = k; } } keep[m] = 1; stack.push([0, m], [m, last]); }
      else stack.push([0, last]);
      while (stack.length) { const [a, b] = stack.pop(); if (b - a < 2) continue; const [k, d] = far(p, a, b); if (k > 0 && d > EPS) { keep[k] = 1; stack.push([a, k], [k, b]); } }
      c.ray = p.filter((_, k) => keep[k]);
      // a ring too small to keep three corners would collapse to a line: it keeps its own shape (item
      // 977: it was given a diamond, which on the causes view is the mark of a petition), and one
      // that would be a speck on the screen is left out when it is drawn
      if (ring && c.ray.length < 4) c.ray = p;
      if (ring) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } c.wide = Math.sqrt((x1 - x0) * (y1 - y0)); }
    }
    // (a border that runs over the edge is laid from the next copy too, for when its own is off the box)
    if (LOOP) for (const c of chains.slice()) { let x0 = 1e9, x1 = -1e9; for (const [x] of c.ray) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); } if (x1 > W) chains.push(Object.assign({}, c, { ray: c.ray.map(([x, y]) => [x - W, y]), again: 1 })); else if (x0 < 0) chains.push(Object.assign({}, c, { ray: c.ray.map(([x, y]) => [x + W, y]), again: 1 })); }
    chartGeo = { chains, nodes };
  }
  // Works on the map: each stands on the cell it was built on. A five by five pixel sign for
  // each kind, light when finished, a dim outline while the site is still going up.
  const WORK_SIGN = [
    ["..#..", ".###.", "#####", "#.#.#", "#####"],   // granary: a roofed store
    [".....", "#.#.#", ".....", "#.#.#", "....."],   // road: a dashed way
    ["..#..", ".###.", "..#..", "#.#.#", ".###."],   // port: an anchor
    ["#....", "#.#.#", "#####", "#####", "#####"],   // workshop: sawtooth roof and stack
    [".....", "##.##", "##.##", "##.##", "....."],   // school: an open book
    ["#.#.#", "#####", "#####", "##.##", "##.##"],   // fort: battlements and a gate
    ["..#..", ".###.", "#####", "#####", ".###."],   // waterworks: a drop
  ];
  // Each sign is drawn once into a small picture and laid down from there: drawn square by
  // square, the works of a whole world cost tens of thousands of fills a frame across the copies
  // of a looping map. Item 450 (Raven's QA notes, 6 Dec: "the icons on map shouldn't have soft
  // drop shadows, and the standard view for icons should be isometric"): each sign is a small
  // block in the iso projection the towns use (isoPic), with the same hard ink edge and no dark
  // plate behind it. Bone when it is yours, ash when it is another realm's.
  const workSprites = new Map();
  // k: courses of the sign standing (5 when finished); the rest is scaffold, every other dot
  function workSprite(kind, k, mine, px, night) {
    const key = kind + "|" + k + "|" + mine + "|" + px + "|" + theme + "|" + !!night;
    let c = workSprites.get(key); if (c) return c;
    if (workSprites.size > 240) workSprites.clear();
    // (item 744: on the night side a work stands dark as the houses do, with one lamp burning in it once it is finished)
    const sg = WORK_SIGN[kind], dimk = night ? 0.42 : 1, ink = hex(C(mine ? "fg" : "dim")).map(v => Math.round(v * dimk)), sc = hex(C("faint")).map(v => Math.round(v * dimk)), lit = hex(C("yellow"));
    let lamp = null; if (night && k === 5) { let bd = 99; sg.forEach((r, j) => [...r].forEach((ch, i) => { const d = Math.abs(j - 3) + Math.abs(i - 2); if (ch === "#" && d < bd) { bd = d; lamp = [j, i]; } })); }
    const rows = sg.map((r, j) => [...r].map((ch, i) => ch !== "#" ? "." : lamp && lamp[0] === j && lamp[1] === i ? "L" : j >= 5 - k ? "W" : (i + j) % 2 === 0 ? "S" : ".").join(""));
    c = isoPic(rows, ch => ch === "L" ? lit : ch === "W" ? ink : sc, px, 2);
    workSprites.set(key, c);
    return c;
  }
  function workMarks(ctx) {
    // (with the living map's towns drawn, these stand among them on ground of their own and are
    // drawn in the towns' own pass, back to front: 19-living.js builtPlan, item 732)
    if (LOOP && GR && markCell() >= TOWN_NEAR) return;
    const px = Math.max(1, Math.round(markCell() / 6.4)), sun = LOOP && nightOn() && NIGHT.phase !== null ? sunDir() : null;
    for (const [cell, kind, built, reg, done] of F.wk || []) {
      const x = cell % W, y = Math.floor(cell / W); if (!WORK_SIGN[kind]) continue;
      // a work going up rises out of its scaffold, a row of its sign for every fifth of its
      // months done (item 63: what is drawn is how far the builders have got)
      const mine = !!(F.r[reg] && F.r[reg][14]), k = built ? 5 : Math.min(4, Math.floor((done || 0) * 5)), pic = workSprite(kind, k, mine, px, !!sun && livingDark(sun, cell) < -0.04);
      upright(ctx, Math.round(x * cw + cw / 2), Math.round(y * chh + chh / 2), () => {
        ctx.globalAlpha = built ? (mine ? 1 : 0.75) : 0.8;
        ctx.drawImage(pic, -Math.round(pic.fw / 2) - pic.ax, Math.round(2.5 * px) - pic.ay);
      }, 8 * px);
    }
    ctx.globalAlpha = 1;
  }
  // Every cause in the world, marked beside its region's capital: a diamond in the colour of
  // its rung, bigger as it gains strength, solid once it has risen. On the causes chart a ray
  // joins each cause to the region whose example it followed.
  function causeMarks(ctx, full) {
    const cz = F.cz || [], seen = {};
    const at = r => { const [x, y] = world.regions[r].cap; return [x * cw + cw / 2, y * chh + chh / 2]; };
    if (full && SL[2]) for (const [r, kind, rung, from] of cz) {
      if (from < 0) continue;
      const [x1, y1] = at(from), [x2, y2] = at(r), col = C(RUNG_COL[rung]);
      ctx.lineCap = "round";
      for (const [w, a] of [[4.5, 0.12], [1.1, 0.9]]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.globalAlpha = a; ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }
      // an arrowhead two thirds of the way along, so the direction reads
      const L = Math.hypot(x2 - x1, y2 - y1) || 1, ux = (x2 - x1) / L, uy = (y2 - y1) / L, mx = x1 + (x2 - x1) * 0.66, my = y1 + (y2 - y1) * 0.66;
      ctx.globalAlpha = 1; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(mx + ux * 4, my + uy * 4); ctx.lineTo(mx - ux * 3 - uy * 3, my - uy * 3 + ux * 3); ctx.lineTo(mx - ux * 3 + uy * 3, my - uy * 3 - ux * 3); ctx.closePath(); ctx.fill();
      ctx.lineCap = "butt";
    }
    if (SL[4]) for (const [r, kind, rung, from, str, face] of cz) {
      if (!full && rung === 0 && !F.r[r][14]) continue;      // off the chart, other realms' petitions are not news
      const k = seen[r] = (seen[r] || 0) + 1, [cx, cy] = at(r), px = cx + (full ? 0 : cw * 1.6) + (k - 1) * 9, py = cy - (full ? 0 : chh * 0.9), rad = (full ? 3.5 : 2.6) + 3 * str, col = C(RUNG_COL[rung]);
      const one = c => {
        c.globalAlpha = 1; c.fillStyle = rung === 2 ? col : C("deep"); c.strokeStyle = col; c.lineWidth = 1.4;
        c.beginPath(); c.moveTo(px, py - rad); c.lineTo(px + rad, py); c.lineTo(px, py + rad); c.lineTo(px - rad, py); c.closePath(); c.fill(); c.stroke();
        if (face === 1) { c.fillStyle = C("purple"); c.fillRect(px - 1.2, py - 1.2, 2.4, 2.4); }
        else if (face === 2) { c.fillStyle = C("aqua"); c.fillRect(px - 1.2, py - 1.2, 2.4, 2.4); }
      };
      one(ctx);
      const hx = (px - cx) * (FLIP ? -1 : 1), hy = (py - cy) * (FLIP ? -1 : 1), hr = rad + 1;
      if (LOOP && started && !full) picPut(cx, cy, [hx - hr, hy - hr, hx + hr, hy + hr], PIC_NEWS, one, true);
    }
    ctx.globalAlpha = 1;
  }
  // how heavy each region is, 0 to 1: people times tools, against the heaviest in the world
  function chartWeight() {
    const m = F.r.map(s => s[2] * (1 + s[3])), top = Math.max(1, ...m);
    return r => 0.18 + 0.82 * Math.sqrt(m[r] / top);
  }
  const vnoise = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy), h = (a, b) => { let n = (a * 374761393 + b * 668265263) | 0; n = (n ^ (n >>> 13)) * 1274126177 | 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }; return (h(xi, yi) * (1 - u) + h(xi + 1, yi) * u) * (1 - v) + (h(xi, yi + 1) * (1 - u) + h(xi + 1, yi + 1) * u) * v; };
  let startTint = null;
  // ---------- the stains (item 1049) ----------
  // Raven, 24 Dec 2026, of the squares: "make the colored squares thing into a finer pixel dither in
  // the similar style. the vector stuff looks cool as hell but the implementation does look dated".
  // Thesis: the stain is dithered once at the whole map's size and stretched, so a zoom costs
  // nothing. Counter: stretched, its grain is squares as large as a town. Synthesis: what does not
  // change (how far each spot lies from its seat and from its region's edge) is worked out once, a
  // few spots a tile; the grain is laid at the screen's own size over the part in view, so it is as
  // fine near as far. It is counted from the land's corner, so it moves with the land.
  const STAIN_PX = 2, STAIN_TURNED = 4, STAIN_FINE = 4, STAIN_RIM = 1.1;   // CSS pixels a grain, on the flat map and on a projected one (its sheet is turned and shrunk on the way to the screen, where a finer grain beats into bands); spots a tile; tiles over which a stain thins at its region's edge
  const STAIN_DITH = (() => { const b = [0]; let n = 1; const m = [[0, 2], [3, 1]]; let a = b; while (n < 8) { const o = new Array(4 * n * n); for (let y = 0; y < 2 * n; y++) for (let x = 0; x < 2 * n; x++) o[y * 2 * n + x] = 4 * a[(y % n) * n + (x % n)] + m[y / n | 0][x / n | 0]; a = o; n *= 2; } return Uint8Array.from(a, v => Math.round((v + 0.5) * 255 / 64)); })();
  const STAIN_PAST = 48, STAIN_REST = 140;   // grains a sheet is laid past the view; milliseconds a zoom must rest
  let stainLand = null, stainSheets = [], stainAt = 0, stainMoved = -1e9, stainDue = 0;
  function stainBuild() {
    const N = STAIN_FINE, FW = W * N, FH = H * N, reg = new Int16Array(FW * FH), far = new Uint8Array(FW * FH), rim = new Uint8Array(FW * FH), R = world.region;
    const tiles = new Float64Array(world.regions.length); for (let i = 0; i < W * H; i++) if (R[i] >= 0) tiles[R[i]]++;
    const at = (x, y) => { if (LOOP) { if (y < 0) { y = -1 - y; x = W - 1 - x; } else if (y >= H) { y = 2 * H - 1 - y; x = W / 2 - 1 - x; } return R[y * W + ((x % W) + W) % W]; } return x < 0 || y < 0 || x >= W || y >= H ? -1 : R[y * W + x]; };
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
      const r = R[ty * W + tx], near = [];
      if (r >= 0) for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if ((dx || dy) && at(tx + dx, ty + dy) !== r) near.push(dx, dy);
      const cap = r >= 0 ? world.regions[r].cap : null, size = r >= 0 ? Math.sqrt(tiles[r]) : 1;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const o = (ty * N + j) * FW + tx * N + i; if (r < 0) { reg[o] = -1; continue; }
        const px = (i + 0.5) / N, py = (j + 0.5) / N, fx = tx + px, fy = ty + py;
        let e = STAIN_RIM * STAIN_RIM; for (let k = 0; k < near.length; k += 2) { const ex = Math.max(near[k] - px, px - near[k] - 1, 0), ey = Math.max(near[k + 1] - py, py - near[k + 1] - 1, 0) * ASP, d = ex * ex + ey * ey; if (d < e) e = d; }
        let ax = Math.abs(fx - cap[0] - 0.5); if (LOOP && ax > W / 2) ax = W - ax;   // (a land across the seam is one lump)
        const wob = 0.75 + 0.5 * vnoise(fx * 0.23 + r * 7.1, fy * 0.34 - r * 3.3);
        reg[o] = r; far[o] = Math.min(255, Math.hypot(ax, (fy - cap[1] - 0.5) * ASP) / (size * wob) * 170); rim[o] = 255 * Math.sqrt(e) / STAIN_RIM;
      }
    }
    // a small sheet of noise: it breaks up the steps between spots, and it is what unrest eats by
    const grit = new Uint8Array(4096); for (let k = 0; k < 4096; k++) grit[k] = hash(k & 63, (k >> 6) + 31) * 256;
    stainLand = { of: world, FW, FH, reg, far, rim, grit };
  }
  const inkInt = (c, a) => { const [r, g, b] = hex(c); return ((Math.round(a * 255) << 24) | (b << 16) | (g << 8) | r) >>> 0; };
  function stainDraw(ctx, cols, wt, holes) {
    if (!stainLand || stainLand.of !== world) { stainBuild(); stainSheets = []; }
    const dpr = mapDpr(), D = Math.max(1, Math.round((pjOn() ? STAIN_TURNED : STAIN_PX) * dpr)), g = D / dpr, NR = wt.length;
    // the part of this copy in view, in grains counted from the land's corner
    const GX = Math.ceil(W * cw / g), GY = Math.ceil(H * chh / g), a0 = Math.max(0, Math.floor(VIS[0] / g)), b0 = Math.max(0, Math.floor(VIS[1] / g)), a1 = Math.min(GX, Math.ceil(VIS[2] / g)), b1 = Math.min(GY, Math.ceil(VIS[3] / g));
    if (a1 <= a0 || b1 <= b0) return;
    const key = [D, cols.join(""), wt.map(w => Math.round(w * 50)).join("."), holes ? F.r.map(s => s[4].toFixed(2)).join(",") : ""].join("|"), now = performance.now();
    // a sheet is laid a little past the view, so a pan slides over it; and while a zoom is under way
    // the sheet at hand is stretched, and laid afresh when the zoom rests
    let sh = stainSheets.find(q => q.key === key && q.cw === cw && q.x <= a0 && q.y <= b0 && q.x + q.nx >= a1 && q.y + q.ny >= b1);
    if (!sh && stainAt !== cw) { stainAt = cw; stainMoved = now; }
    if (!sh && now - stainMoved < STAIN_REST) {
      sh = stainSheets.find(q => { const f = q.cw / cw; return q.key === key && f > 0.6 && f < 1.7 && q.x <= Math.floor(a0 * f) && q.y <= Math.floor(b0 * f) && (q.x + q.nx >= Math.ceil(a1 * f) || q.x + q.nx >= q.GX) && (q.y + q.ny >= Math.ceil(b1 * f) || q.y + q.ny >= q.GY); });
      if (sh && !stainDue) stainDue = setTimeout(() => { stainDue = 0; if (stainAt === cw) stainMoved = -1e9; mapSoon(); }, STAIN_REST);
    }
    if (!sh) {
      const x0 = Math.max(0, a0 - STAIN_PAST), y0 = Math.max(0, b0 - STAIN_PAST), nx = Math.min(GX, a1 + STAIN_PAST) - x0, ny = Math.min(GY, b1 + STAIN_PAST) - y0;
      sh = stainSheets.length >= 12 ? stainSheets.pop() : { cv: document.createElement("canvas") }; Object.assign(sh, { key, D, cw, x: x0, y: y0, nx, ny, GX, GY });
      const cv = sh.cv; if (cv.width !== nx || cv.height !== ny) { cv.width = nx; cv.height = ny; }
      const c2 = cv.getContext("2d"), img = c2.createImageData(nx, ny), out = new Uint32Array(img.data.buffer), { FW, FH, reg, far, rim, grit } = stainLand;
      // each region's stain by how far off the seat, and its two inks: the grain, and the heart where it is thick
      const lv = new Uint8Array(NR * 256), ink = new Uint32Array(NR), core = new Uint32Array(NR), eat = new Float32Array(NR), hot = inkInt(C("red"), 0.9);
      for (let r = 0; r < NR; r++) {
        const w = wt[r], reach = 0.55 + 0.75 * w, un = holes ? F.r[r][4] : 0;
        for (let k = 0; k < 256; k++) lv[r * 256 + k] = 255 * Math.min(1, w * Math.max(0, 1 - k / 170 / reach) ** 0.7 * 0.95);
        ink[r] = inkInt(cols[r], 0.42 + 0.38 * w); core[r] = inkInt(cols[r], Math.min(1, 0.6 + 0.4 * w)); eat[r] = Math.max(0, un - 0.15) * 0.75 * 256;
      }
      const sx = g / cw * STAIN_FINE, sy = g / chh * STAIN_FINE;
      for (let y = 0, o = 0; y < ny; y++) {
        const gy = y + y0, fy = (gy + 0.5) * sy, dy = (gy & 7) << 3, ny6 = (gy & 63) << 6;
        for (let x = 0; x < nx; x++, o++) {
          const gx = x + x0, q = grit[ny6 | (gx & 63)], q2 = grit[((gx + 23 & 63) << 6) | (gy & 63)];
          let ix = (gx + 0.5) * sx + q / 256 - 0.5 | 0, iy = fy + q2 / 256 - 0.5 | 0; if (ix >= FW) ix = FW - 1; if (iy >= FH) iy = FH - 1;
          const i = iy * FW + ix, r = reg[i]; if (r < 0) continue;
          const v = lv[r << 8 | far[i]] * rim[i] >> 8, t = STAIN_DITH[dy | gx & 7]; if (v <= t) continue;
          // unrest eats holes in the lump; a region close to breaking shows a few hot grains
          if (q < eat[r]) { if (F.r[r][4] > 0.6 && q < 13) out[o] = hot; continue; }
          out[o] = v - t > 96 ? core[r] : ink[r];
        }
      }
      c2.putImageData(img, 0, 0); cv.ver = (cv.ver || 0) + 1;   // (drawn afresh in place: item 894)
    } else stainSheets.splice(stainSheets.indexOf(sh), 1);
    stainSheets.unshift(sh);
    const q = g * cw / sh.cw; ctx.imageSmoothingEnabled = false; ctx.drawImage(sh.cv, sh.x * q, sh.y * q, sh.nx * q, sh.ny * q);
  }
  // ?bench, for tools/page/concview.js: the grain on the screen in CSS pixels, and how much of the sheets it covers
  if (BENCH) BENCH.stain = () => { const now = stainSheets.filter(q => q.cw === cw); let n = 0, all = 0; for (const q of now) { const d = q.cv.getContext("2d").getImageData(0, 0, q.nx, q.ny).data; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; all += q.nx * q.ny; } return now.length ? { grain: now[0].D / (window.devicePixelRatio || 1), part: n / all } : null; };
  function drawWire(ctx, colOf, weightOf, tag, holes, rayOf = colOf, wash = false) {
    if (!(cw > 0)) return;
    if (!chartGeo) chartBuild();
    const cols = world.regions.map((_, r) => colOf(r));
    const sm = ctx.imageSmoothingEnabled;
    // (where the plate is drawn, item 686, the wash, the realms' edges and the pick are in it)
    if (wash && document.body.classList.contains("plate")) { plateRivers(ctx); return; }
    if (wash) {
      // one pixel a tile; the realm picked is laid on heavier than the rest (item 486)
      const pol = F.seat ? F.seat.polity : -1, k = cols.join("") + pol + F.r.map(x => x[1]).join(",");
      if (!startTint || startTint.key !== k || startTint.w !== world) {
        const cv = (startTint && startTint.cv) || document.createElement("canvas"); cv.width = W; cv.height = H;
        const g = cv.getContext("2d"), img = g.createImageData(W, H), D = img.data, rgb = cols.map(c => hex(c));
        for (let i = 0; i < W * H; i++) { const r = world.region[i]; if (r < 0) continue; const o = i * 4, c = rgb[r]; D[o] = c[0]; D[o + 1] = c[1]; D[o + 2] = c[2]; D[o + 3] = F.r[r][1] === pol ? 128 : 92; }
        g.putImageData(img, 0, 0); startTint = { cv, key: k, w: world };
      }
      ctx.imageSmoothingEnabled = false; if (SL[1]) ctx.drawImage(startTint.cv, 0, 0, W * cw, H * chh);
    } else if (SL[1]) stainDraw(ctx, cols, world.regions.map((_, r) => weightOf(r)), holes);
    ctx.imageSmoothingEnabled = sm;
    if (!SL[3]) return;
    // ---- rays
    const P = ([x, y]) => [x * cw, y * chh];
    // (item 977: each piece was moved aside by its own square and drawn alone, so where a border
    // turned the pieces gaped or crossed. Each corner is moved once, along the middle of its two
    // pieces' squares, and the whole is one line; a ring closes on itself.)
    const ray = (pts, off, col, w, a) => {
      const Q = pts.map(P).filter((q, k, l) => !k || q[0] !== l[k - 1][0] || q[1] !== l[k - 1][1]), n = Q.length; if (n < 2) return;
      const ring = n > 3 && Q[0][0] === Q[n - 1][0] && Q[0][1] === Q[n - 1][1], N = [];
      for (let k = 0; k + 1 < n; k++) { const dx = Q[k + 1][0] - Q[k][0], dy = Q[k + 1][1] - Q[k][1], L = Math.hypot(dx, dy); N.push([-dy / L, dx / L]); }
      ctx.strokeStyle = col; ctx.lineWidth = w; ctx.globalAlpha = a; ctx.beginPath();
      for (let k = 0; k < (ring ? n - 1 : n); k++) {
        const p = N[k ? k - 1 : ring ? n - 2 : 0], q = N[k < n - 1 ? k : n - 2], d = Math.min(1.8, 1 / Math.max(0.3, (1 + p[0] * q[0] + p[1] * q[1]) / 2)) * off / 2, x = Q[k][0] + (p[0] + q[0]) * d, y = Q[k][1] + (p[1] + q[1]) * d;
        if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      if (ring) ctx.closePath(); ctx.stroke(); ctx.globalAlpha = 1;
    };
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    const beam = (pts, off, col, strong) => { if (strong) ray(pts, off, col, 4.5, 0.13); ray(pts, off, col, strong ? 1.15 : 0.8, strong ? 1 : 0.3); };
    const pick = [];
    for (const c of chartGeo.chains) {
      const n = c.n, o = c.o; if (c.wide * cw < 6) continue;
      const strong = n < 0 || o < 0 || F.r[n][1] !== F.r[o][1] || F.r[n][0] !== F.r[o][0];
      if (!strong) { beam(c.ray, 0, rayOf(n), false); }
      else { if (n >= 0) beam(c.ray, o < 0 ? 0 : 1.4, rayOf(n), true); if (o >= 0) beam(c.ray, n < 0 ? 0 : -1.4, rayOf(o), true); }
      // the realm you would play: every region of it, traced as one outline
      const inPick = r => r >= 0 && (tag === "seat" ? !!F.r[r][14] : r === sel), mn = inPick(n), mo = inPick(o);
      if (mn !== mo) pick.push([c.ray, mn ? 3.4 : -3.4]);
      // the corners a border turns on are small nodes of their own
      ctx.fillStyle = rayOf(n >= 0 ? n : o); ctx.globalAlpha = strong ? 0.95 : 0.4;
      // (item 505: seen from far off before a game the corners crowd into white speckle, so the
      // start map leaves them out until the view is close enough to tell them apart)
      if (!(wash && zoom < 1.3) && !(c.wide * cw < 30)) for (let k = 1; k + 1 < c.ray.length; k++) { const [x, y] = P(c.ray[k]); ctx.fillRect(x - 1.25, y - 1.25, 2.5, 2.5); }
      ctx.globalAlpha = 1;
    }
    // the seat you are looking at, traced once more just inside its own border
    // (item 505: from far off the pick is a small shape among thirty, so its outline is drawn
    // heavier there, with a wider glow)
    const far = wash && zoom < 1.3;
    for (const [pts, off] of pick) { ray(pts, off, "#fbf1c7", far ? 11 : 6, far ? 0.22 : 0.16); ray(pts, off, "#fbf1c7", far ? 2.6 : 1.5, 1); }
    // ---- junction nodes: where three or more meet
    for (const [x, y, k] of chartGeo.nodes) {
      const [px, py] = P([x, y]), rad = (k >= 4 ? 3.4 : k === 3 ? 2.7 : 2.1) * (wash && zoom < 1.3 ? 0.7 : 1);
      ctx.fillStyle = C("deep"); ctx.strokeStyle = C("fg"); ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(px, py - rad); ctx.lineTo(px + rad, py); ctx.lineTo(px, py + rad); ctx.lineTo(px - rad, py); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    ctx.lineCap = "butt";
  }
  // ---------- sparks: war drawn as pixels flaring along the contested border, in each side's colour ----------
  const sp = $("sparks"), sctx = sp.getContext("2d");
  let borderCells = null, bursts = [], sparks = [], lastSpark = 0, sparkStill = "";
  let moverAt = 0, sparkDue = 0;   // when the movers' clock was last read, and the time the sparks are owed
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function borders() {
    borderCells = new Map();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, a = world.region[i]; if (a < 0) continue;
      [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([dx, dy]) => {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) return;
        const b = world.region[ny * W + nx]; if (b < 0 || b === a) return;
        const k = a + ":" + b; if (!borderCells.has(k)) borderCells.set(k, []);
        borderCells.get(k).push([x, y]);
      });
    }
  }
  // War on the map (war slice W2, item 469). Thesis: a war is sparks over its borders. Counter:
  // a war now has lines that move and land that is held; sparks say neither. Synthesis, as the
  // art direction drew it: land held by an enemy army carries its own sparse diagonal ticks in
  // the occupier's pigment (never the order weaves, which mean a mode of production), and each
  // line is a bone trench along the border of the side being pushed back, with teeth toward
  // the enemy, deeper the further the line has moved.
  const CELLS = new Map();
  const cellsOf = r => { let c = CELLS.get(r); if (!c) { c = regionCells(r); CELLS.set(r, c); } return c; };
  const pigmentOf = p => { const at = (F.pseat || [])[p]; return at >= 0 && F.r[at] ? MODE_COL[F.r[at][0]] : C("fg"); };
  // The line that moves (item 532; Raven, 17 Dec 2026: the fronts "don't really move or visually
  // indicate gameplay or trends of systems. its just fuzzy smoke"). Thesis: the front is drawn on
  // the border, and smoke rises along it for as long as the war lasts. Counter: the engine moves
  // the line every month and the map shows none of it; the smoke moves all the time and means
  // nothing. Synthesis: the line stands where the engine has it. The ground the stronger side has
  // crossed, up to FRONT_DEEP cells into the other's land at a full push, is hatched in the
  // taker's ink with both camps' lines on its far edge, and steps with the month. Ground that
  // changes hands flares once in the colour of whoever took it. Smoke is left to battles alone.
  const FRONT_DEEP = 6;
  let frontDepth = { key: "", of: new Map() }, frontWas = new Map();
  // how far each cell of `back`'s land lies behind its border with `fore`, to FRONT_DEEP cells
  function depthBehind(back, fore) {
    const key = F.r.map(x => x[1]).join(",");
    if (frontDepth.key !== key) frontDepth = { key, of: new Map() };
    const k = back + ":" + fore; let d = frontDepth.of.get(k); if (d) return d;
    d = new Map(); let ring = lineCells(back, fore);
    ring.forEach(([x, y]) => d.set(y * W + x, 0));
    for (let n = 1; n < FRONT_DEEP && ring.length; n++) {
      const next = [];
      ring.forEach(([x, y]) => [[1, 0], [0, 1], [-1, 0], [0, -1]].forEach(([dx, dy]) => {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) return;
        const i = ny * W + nx, r = world.region[i]; if (r < 0 || d.has(i) || !F.r[r] || F.r[r][1] !== back) return;
        d.set(i, n); next.push([nx, ny]);
      }));
      ring = next;
    }
    frontDepth.of.set(k, d); return d;
  }
  // each line as it stands this month: [the side pushing, the side pushed, cells deep, the depth map]
  function frontBands() {
    const out = [];
    (F.wars || []).forEach(w => (w.lines || []).forEach(([p, q, x]) => {
      const [fore, back] = x >= 0 ? [p, q] : [q, p], deep = Math.round(Math.abs(x) * FRONT_DEEP);
      out.push([fore, back, deep, deep ? depthBehind(back, fore) : null, p, q]);
    }));
    return out;
  }
  // ground that changed hands since the line was last read flares once, in the taker's colour
  function frontSteps() {
    if (!F || !world || !F.wars) return;
    const now = new Map();
    frontBands().forEach(([fore, back, deep, d, p, q]) => {
      const k = p + ":" + q, signed = fore === p ? deep : -deep; now.set(k, signed);
      if (!frontWas.has(k) || frontWas.get(k) === signed) return;
      const was = frontWas.get(k), lo = Math.min(was, signed), hi = Math.max(was, signed), taker = signed > was ? p : q;
      const cells = [];
      // (cells between the old line and the new, on whichever side of the border they lie)
      [[q, p, 1], [p, q, -1]].forEach(([bk, fr, sign]) => { const dm = depthBehind(bk, fr); dm.forEach((n, i) => { const at = sign * (n + 1); if (sign > 0 ? at > lo && at <= hi : at >= lo && at < hi) cells.push([i % W, (i / W) | 0]); }); });
      if (cells.length) bursts.push({ cells, col: taker === (F.seat && !F.seat.over ? F.seat.polity : -1) ? C("fg") : pigmentOf(taker), left: 10, pure: true });
    });
    frontWas = now;
    // where each line stood, month by month, for its pace (item 640)
    const mo = F.y * 12 + (F.mo || 0), live = new Set();
    (F.wars || []).forEach(w => (w.lines || []).forEach(([p, q, x]) => {
      const k = p + ":" + q; live.add(k); let h = frontPast.get(k); if (!h) frontPast.set(k, h = []);
      if (h.length && h[h.length - 1][0] > mo) h.length = 0;   // (a game loaded from an earlier day)
      if (h.length && h[h.length - 1][0] === mo) h[h.length - 1][1] = x; else h.push([mo, x]);
      if (h.length > PACE_MONTHS + 1) h.splice(0, h.length - PACE_MONTHS - 1);
    }));
    for (const k of frontPast.keys()) if (!live.has(k)) frontPast.delete(k);
  }
  // How fast a line is going (item 640). Thesis: one arrow at the middle of a moved line, longer the
  // further it stands from the border. Counter: the crossed ground already says where the line
  // stands; what the map does not say is whether it is still going, and which way. A line pushed
  // deep and now being rolled back carried an arrow pointing the wrong way. Synthesis: the arrows
  // read the line's change over the last PACE_MONTHS months. Heads stand along the line pointing
  // the way it has been moving, one to three deep by how fast, in the ink of the side advancing.
  // A line that has not moved carries none.
  const PACE_MONTHS = 3, PACE_STEPS = [0.03, 0.08, 0.16];
  const frontPast = new Map();
  // a line's change over the last months: positive when the first realm of the pair is advancing; null with no month behind it
  function frontPace(p, q) {
    const h = frontPast.get(p + ":" + q); if (!h || h.length < 2) return null;
    return h[h.length - 1][1] - h[0][1];
  }
  const paceSize = d => { const a = Math.abs(d); return a >= PACE_STEPS[2] ? 3 : a >= PACE_STEPS[1] ? 2 : a >= PACE_STEPS[0] ? 1 : 0; };
  function warMarks(ctx) {
    const hb = F.held_by || [];
    ctx.save(); ctx.lineWidth = Math.max(1, cw / 6); ctx.globalAlpha = 0.85;
    hb.forEach((h, r) => {
      if (h < 0) return;
      ctx.strokeStyle = pigmentOf(h); ctx.beginPath();
      cellsOf(r).forEach(([x, y]) => { if ((x + 2 * y) % 3) return; ctx.moveTo(x * cw + cw * 0.2, (y + 0.8) * chh); ctx.lineTo(x * cw + cw * 0.8, (y + 0.2) * chh); });
      ctx.stroke();
    });
    if (!borderCells) borders();
    // The front as a drawn thing (item 523; Raven, 17 Dec 2026: "war borders could look cooler").
    // Thesis: the trench alone marks a front, in bone, on the side pushed back. Counter: over
    // terrain and under the smoke it is a faint comb, and nothing says whose line faces whose.
    // Synthesis, inside the look's rules (flat inks, no glow, nothing moving that the engine did
    // not move): the ground either side of a front is scorched to a stipple that deepens with the
    // war's age; each camp's line runs along its own side of the border in its own ink, on a dark
    // casing as the atlas borders are; the trench and its teeth stay on the side pushed back.
    const mineP = F.seat && !F.seat.over ? F.seat.polity : -1, inkOf = p => p === mineP ? C("fg") : pigmentOf(p);   // (your own line in bone: your land is already washed in your colour)
    // the ground crossed, and the line on its far edge (item 532)
    const movedLine = new Set();
    frontBands().forEach(([fore, back, deep, d, p, q]) => {
      if (!deep) return;
      movedLine.add(p + ":" + q);
      const hatch = new SumPath(), eF = new SumPath(), eB = new SumPath(), in_ = 0.3;
      d.forEach((n, i) => {
        if (n >= deep) return;
        const cx = i % W, cy = (i / W) | 0;
        hatch.moveTo(cx * cw, (cy + 1) * chh); hatch.lineTo((cx + 1) * cw, cy * chh);
        // an edge of the crossed ground that faces land the pushed side still holds
        const held = (dx, dy) => { const nx = cx + dx, ny = cy + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) return false; const j = ny * W + nx, r = world.region[j]; return r >= 0 && F.r[r] && F.r[r][1] === back && !(d.has(j) && d.get(j) < deep); };
        if (held(1, 0)) { eF.moveTo((cx + 1 - in_) * cw, cy * chh); eF.lineTo((cx + 1 - in_) * cw, (cy + 1) * chh); eB.moveTo((cx + 1 + in_) * cw, cy * chh); eB.lineTo((cx + 1 + in_) * cw, (cy + 1) * chh); }
        if (held(-1, 0)) { eF.moveTo((cx + in_) * cw, cy * chh); eF.lineTo((cx + in_) * cw, (cy + 1) * chh); eB.moveTo((cx - in_) * cw, cy * chh); eB.lineTo((cx - in_) * cw, (cy + 1) * chh); }
        if (held(0, 1)) { eF.moveTo(cx * cw, (cy + 1 - in_) * chh); eF.lineTo((cx + 1) * cw, (cy + 1 - in_) * chh); eB.moveTo(cx * cw, (cy + 1 + in_) * chh); eB.lineTo((cx + 1) * cw, (cy + 1 + in_) * chh); }
        if (held(0, -1)) { eF.moveTo(cx * cw, (cy + in_) * chh); eF.lineTo((cx + 1) * cw, (cy + in_) * chh); eB.moveTo(cx * cw, (cy - in_) * chh); eB.lineTo((cx + 1) * cw, (cy - in_) * chh); }
      });
      const lw = Math.max(2, cw / 3);
      ctx.globalAlpha = 0.6; ctx.strokeStyle = "#000"; ctx.lineWidth = Math.max(2, cw / 4) + 2; ctx.stroke(hatch);
      ctx.globalAlpha = 0.9; ctx.strokeStyle = inkOf(fore); ctx.lineWidth = Math.max(1, cw / 4); ctx.stroke(hatch);
      ctx.lineCap = "square";
      ctx.globalAlpha = 0.75; ctx.strokeStyle = "#000"; ctx.lineWidth = lw + 3; ctx.stroke(eF); ctx.stroke(eB);
      ctx.globalAlpha = 0.95; ctx.lineWidth = lw; ctx.strokeStyle = inkOf(fore); ctx.stroke(eF); ctx.strokeStyle = inkOf(back); ctx.stroke(eB);
      ctx.lineCap = "butt";
    });
    (F.wars || []).forEach(w => (w.lines || []).forEach(([p, q]) => {
      // (item 894: in steps of a hundredth, under one shade, so a front that only grew a few days older is the same drawing)
      const scorch = Math.round(100 * Math.min(0.75, 0.35 + 0.13 * (w.age || 0))) / 100, dot = Math.max(1, Math.round(cw / 3));
      const edges = [new SumPath(), new SumPath()];
      [[p, q, 0], [q, p, 1]].forEach(([me, foe, k]) => F.r.forEach((rr, a) => { if (rr[1] !== me) return; F.r.forEach((ss, b) => { if (ss[1] !== foe) return;
        (borderCells.get(a + ":" + b) || []).forEach(([cx, cy]) => {
          // scorched ground: a checker of ash on the cell
          ctx.globalAlpha = scorch; ctx.fillStyle = C("deep");
          for (let j = 0; j < 4; j++) if ((cx + cy + j) % 2 === 0) ctx.fillRect(Math.round(cx * cw + (j % 2) * cw / 2), Math.round(cy * chh + (j >> 1) * chh / 2), dot, dot);
          // this camp's line, a little inside its own side of each edge it shares with the enemy
          const at = (dx, dy) => { const nx = cx + dx, ny = cy + dy; return nx >= 0 && ny >= 0 && nx < W && ny < H && world.region[ny * W + nx] === b; }, in_ = 0.3;
          if (at(1, 0)) { edges[k].moveTo((cx + 1 - in_) * cw, cy * chh); edges[k].lineTo((cx + 1 - in_) * cw, (cy + 1) * chh); }
          if (at(-1, 0)) { edges[k].moveTo((cx + in_) * cw, cy * chh); edges[k].lineTo((cx + in_) * cw, (cy + 1) * chh); }
          if (at(0, 1)) { edges[k].moveTo(cx * cw, (cy + 1 - in_) * chh); edges[k].lineTo((cx + 1) * cw, (cy + 1 - in_) * chh); }
          if (at(0, -1)) { edges[k].moveTo(cx * cw, (cy + in_) * chh); edges[k].lineTo((cx + 1) * cw, (cy + in_) * chh); }
        }); }); }));
      if (movedLine.has(p + ":" + q)) return;   // (the line has left the border: only the scorch stays there)
      const lw = Math.max(2, cw / 3);
      ctx.lineCap = "square";
      ctx.globalAlpha = 0.75; ctx.strokeStyle = "#000"; ctx.lineWidth = lw + 3; ctx.stroke(edges[0]); ctx.stroke(edges[1]);
      ctx.globalAlpha = 0.95; ctx.lineWidth = lw; ctx.strokeStyle = inkOf(p); ctx.stroke(edges[0]); ctx.strokeStyle = inkOf(q); ctx.stroke(edges[1]);
      ctx.lineCap = "butt";
    }));
    ctx.lineWidth = Math.max(1, cw / 6);
    ctx.strokeStyle = C("fg"); ctx.globalAlpha = 0.95;
    (F.wars || []).forEach(w => (w.lines || []).forEach(([p, q, x]) => {
      // the side pushed back digs in on its own border: its cells facing the other's
      if (movedLine.has(p + ":" + q)) return;
      const [back, fore] = x >= 0 ? [q, p] : [p, q], deep = 0.15 + 0.35 * Math.abs(x);
      ctx.beginPath();
      F.r.forEach((rr, a) => { if (rr[1] !== back) return; F.r.forEach((ss, b) => { if (ss[1] !== fore) return;
        const cells = borderCells.get(a + ":" + b); if (!cells) return;
        // (the teeth point from this region's seat toward the enemy's)
        const [ax, ay] = world.regions[a].cap, [bx, by] = world.regions[b].cap, d = Math.hypot(bx - ax, by - ay) || 1, ux = (bx - ax) / d, uy = (by - ay) / d;
        cells.forEach(([cx, cy], k) => {
          const mx = (cx + 0.5) * cw, my = (cy + 0.5) * chh;
          ctx.moveTo(mx - uy * cw * 0.5, my + ux * chh * 0.5); ctx.lineTo(mx + uy * cw * 0.5, my - ux * chh * 0.5);
          if (k % 2 === 0) { ctx.moveTo(mx, my); ctx.lineTo(mx + ux * deep * cw, my + uy * deep * chh); }
        }); }); });
      ctx.stroke();
    }));
    ctx.restore();
    graveMarks(ctx); pushArrows(ctx);
  }
  // The war's marks after the shooting (W1 look, item 468). Thesis: a battle is a flare over the
  // line, gone in a second. Counter: the dead stay where they fell, and a map that forgets them
  // tells the player that war costs nothing she can see. Synthesis: each battle bursts once in ash
  // smoke and bone crackle, and each hundred dead on a line leave an ash cross on it (the dead
  // are tallied by the line, since most battles kill fewer than a hundred), a single pixel when the map is zoomed out, fading over twenty years. Each
  // line that has moved carries an arrow the way it is being pushed, longer the further it has gone.
  const GRAVE_DEAD = 100, GRAVE_MOST = 12, GRAVE_YEARS = 20, GRAVES_KEPT = 900;
  let graves = [], seenBattles = new Set(), lineDead = new Map();
  // the cells of p's land on its border with q
  function lineCells(p, q) {
    if (!borderCells) borders();
    const out = [];
    F.r.forEach((rr, a) => { if (rr[1] !== p) return; F.r.forEach((ss, b) => { if (ss[1] === q) (borderCells.get(a + ":" + b) || []).forEach(c => out.push(c)); }); });
    return out;
  }
  function battleMarks() {
    if (!F || !world || !F.wars) return;
    const now = new Set();
    F.wars.forEach(w => (w.battles || []).forEach(([y, p, q, aw, da, db]) => {
      const key = y + ":" + p + ":" + q + ":" + da + ":" + db; now.add(key);
      if (seenBattles.has(key)) return;
      const cells = lineCells(p, q).concat(lineCells(q, p));
      if (!cells.length) return;
      bursts.push({ cells, col: C("fg"), left: 12 });
      const lk = Math.min(p, q) + ":" + Math.max(p, q), tally = (lineDead.get(lk) || 0) + da + db, n = Math.min(GRAVE_MOST, Math.floor(tally / GRAVE_DEAD));
      lineDead.set(lk, tally - n * GRAVE_DEAD);
      for (let k = 0; k < n; k++) {
        // (placed by a hash of the battle, so a replay digs the same graves)
        const c = cells[Math.floor(hash(y * 31 + p * 7 + k, q * 13 + k) * cells.length)];
        graves.push({ x: c[0] + 0.2 + 0.6 * hash(c[0] + k, c[1]), y: c[1] + 0.2 + 0.6 * hash(c[1] + k, c[0]), year: F.y });
      }
    }));
    seenBattles = now;
    graves = graves.filter(g => F.y - g.year < GRAVE_YEARS).slice(-GRAVES_KEPT);
  }
  function graveMarks(ctx) {
    if (!graves.length) return;
    const one = cw < 4;
    ctx.save(); ctx.fillStyle = C("gray");
    graves.forEach(g => {
      ctx.globalAlpha = 0.85 * (1 - (F.y - g.year) / GRAVE_YEARS);
      const x = Math.round(g.x * cw), y = Math.round(g.y * chh);
      if (one) ctx.fillRect(x, y, 1, 1);
      else { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); }
    });
    ctx.restore();
  }
  function pushArrows(ctx) {
    const mineP = F.seat && !F.seat.over ? F.seat.polity : -1;
    ctx.save(); ctx.lineJoin = "miter"; ctx.lineCap = "butt";
    frontBands().forEach(([fore, back, deep, d, p, q]) => {
      const pace = frontPace(p, q), k = pace === null ? 0 : paceSize(pace); if (!k) return;
      const [adv, ret] = pace > 0 ? [p, q] : [q, p];
      const sa = (F.pseat || [])[adv], sr = (F.pseat || [])[ret];
      if (!(sa >= 0) || !(sr >= 0) || !world.regions[sa] || !world.regions[sr]) return;
      // (the heads stand on the line as it is drawn: the far edge of the crossed ground, or the border)
      let cells = deep ? [...d.entries()].filter(e => e[1] === deep - 1).map(e => [e[0] % W, (e[0] / W) | 0]) : lineCells(back, fore);
      cells = cells.filter(([cx, cy]) => (cx * 7 + cy * 13) % 5 === 0);
      if (!cells.length) return;
      const [ax, ay] = world.regions[sa].cap, [rx, ry] = world.regions[sr].cap, dd = Math.hypot(rx - ax, (ry - ay)) || 1, ux = (rx - ax) / dd, uy = (ry - ay) / dd;
      const u = Math.max(4, cw * 0.9), ink = adv === mineP ? C("fg") : pigmentOf(adv);
      cells.forEach(([cx, cy]) => {
        const x0 = (cx + 0.5) * cw, y0 = (cy + 0.5) * chh;
        for (let n = 0; n < k; n++) {
          const tx = x0 + ux * (n * u * 0.8 + u * 0.6), ty = y0 + uy * (n * u * 0.8 + u * 0.6);
          ctx.beginPath(); ctx.moveTo(tx - ux * u * 0.7 - uy * u * 0.7, ty - uy * u * 0.7 + ux * u * 0.7); ctx.lineTo(tx, ty); ctx.lineTo(tx - ux * u * 0.7 + uy * u * 0.7, ty - uy * u * 0.7 - ux * u * 0.7);
          ctx.globalAlpha = 0.85; ctx.strokeStyle = "#000"; ctx.lineWidth = Math.max(3, cw / 3) + 2; ctx.stroke();
          ctx.globalAlpha = 1; ctx.strokeStyle = ink; ctx.lineWidth = Math.max(1.5, cw / 4); ctx.stroke();
        }
      });
    });
    ctx.restore();
  }
  function regionCells(r) { const out = []; for (let i = 0; i < W * H; i++) if (world.region[i] === r) out.push([i % W, (i / W) | 0]); return out; }
  // What a front looks like from above: mostly smoke, churned mud and blood, with the amber
  // crackle of weapons through it. A share stays in the side's own colour so the map still says
  // who is fighting; a rare tuft of white is a shell bursting.
  // (W1 look, item 468: every war colour reads from the theme pack, never a literal. The smoke is
  // ash, the crackle bone: ochre is the tributary order's ink and madder is hunger's, so neither
  // stands for gunfire or blood. The fallen are the pack's deepest ground.)
  const SMOKE = () => [C("gray"), C("faint"), C("line2")], MUD = () => [C("line"), C("line2")], FALLEN = () => [C("deep"), C("line")], CRACKLE = () => [C("fg"), C("dim"), C("faint")];
  const any = a => a[(Math.random() * a.length) | 0];
  function spawn(cells, col, n, life, pure) {
    for (let k = 0; k < n && cells.length; k++) {
      const c = cells[(Math.random() * cells.length) | 0], u = Math.random();
      const s = { x: c[0] + Math.random(), y: c[1] + Math.random(), vx: (Math.random() - 0.5) * 0.05, vy: -Math.random() * 0.06, col, life, age: 0, kind: 0, size: 1, peak: 1 };
      if (pure) { s.vx = 0; s.vy = 0; s.life = 10 + ((Math.random() * 10) | 0); s.size = 1.4; }   // ground changing hands: flat marks in the taker's colour, where they are
      else if (u < 0.36) { s.kind = 1; s.col = any(SMOKE()); s.life = life * 2; s.vy = -0.02 - Math.random() * 0.05; s.vx = 0.01 + Math.random() * 0.03; s.size = 1.3; s.peak = 0.55; }       // smoke drifts up and downwind
      else if (u < 0.52) { s.kind = 2; s.col = any(MUD()); s.vy = (Math.random() - 0.7) * 0.05; s.peak = 0.8; }                                                                    // mud thrown up
      else if (u < 0.64) { s.kind = 3; s.col = any(FALLEN()); s.vx *= 0.3; s.vy = Math.random() * 0.01; s.life = life * 1.5; s.peak = 0.85; }                                         // blood stays where it fell
      else if (u < 0.82) { s.kind = 4; s.life = 4 + ((Math.random() * 5) | 0); s.vx *= 2.4; s.vy = (Math.random() - 0.5) * 0.12; s.size = 0.75; }                                   // weapons crackle
      else if (u < 0.845) { s.kind = 5; s.col = C("fg"); s.life = 6; s.vx = 0; s.vy = -0.01; s.size = 1.2; s.peak = 0.9; }                                                       // a shell bursts
      sparks.push(s);
    }
  }
  function sparkFrame(t) {
    requestAnimationFrame(sparkFrame);
    if (!F || !world || t - lastSpark < 50) return;
    // The movers' clock reads the time that passed, never the frames drawn (item 731; Raven,
    // 22 Dec 2026: "if you move the map around, while it is moving, the pops and vehicles on screen
    // move in increased speed"). A move of the view sets `lastSpark` to nothing so the layer is
    // drawn again at once; the clock read the same mark, took each such frame for a fifth of a
    // second, and ran at about twice its pace under a drag. The sparks aged a step a frame, so they
    // burned out three times as fast. Both now keep their own mark of when they last moved.
    const dt = moverAt ? Math.min(200, t - moverAt) : 50; moverAt = t; lastSpark = t;
    tradeTick(dt);
    sparkDue = Math.min(200, sparkDue + dt); const sparkSteps = Math.floor(sparkDue / 50); sparkDue -= sparkSteps * 50;
    const dpr = mapDpr(), bw = mapBW, bh = mapBH;
    if (!borderCells) borders();
    if (!SL[4]) { sparks = []; bursts = []; }
    // (item 859: a war with no battle bursting and no spark alight draws nothing here since the
    // standing smoke went (item 532), yet while any war stood in the world the layer was painted,
    // and on a projected map sent to the card, twenty times a second, paused or not. It is the
    // bursts that keep it moving. With reduced motion the fronts' steady pixels are drawn as before.)
    const fighting = SL[4] && (bursts.length || (still && F.wars.length)), cars = tradeFlowOn() || tradeCarsOn() || picketsOn() || debatesOn() || floatsOn() || walkersOn();
    // (item 892: on a projected map the same drawings make a list the card stamps, and this canvas is not touched)
    const rec = stampsOn(), draws = [], over = f => rec ? draws.push(f) : forCopies(sctx, bw, bh, () => f(sctx));
    // the caravans alone, paused and with the view where it was, are left as they were drawn: an
    // open page holds still, and its canvas need not be painted again
    // (item 843: the same holds with no caravan at all. An empty layer was painted, and on a projected
    // map sent to the card, twenty times a second. And while a projected map is being turned the
    // layer waits: it is drawn for the new angle when the turn rests.)
    const hold = !fighting && !sparks.length ? [pjOn() ? (rec ? "card" : "") + (PJ.rest ? "turning" + (rec && stampFar() ? STAMP.at : "") : PJ.lon0 + ":" + PJ.lat0 + ":" + PJ.S) : "", cars, LIV.picSum, TRADE.t, TRADE.g, SL[2], vx, vy, zoom, bw, bh, dpr, theme, TRADE.key, MOVES.key, overlay, NIGHT.phase, F.r.map(s => s[18] || 0).join(","), (F.cz || []).filter(c => c[2] === 2).map(c => c[0]).join(","), (F.bl || []).map(b => b.slice(0, 4).join(":")).join(","), FLOAT.key, Math.min(FLOAT_RISE, TRADE.t - FLOAT.t0) >= FLOAT_RISE, SL.join("")].join("|") : "";
    if (hold && hold === sparkStill) return;
    sparkStill = hold;
    if (pjOn() && !rec) { PJ.dirty |= 8; pjStamp(3); }
    if (!rec) {
    dotsFit(sp, bw, bh);
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0); sctx.clearRect(0, 0, bw, bh);
    }
    // the caravans (item 91), the walkers (item 418), the picket lines and the debates at the seats (item 63), under the fronts' smoke
    TRADE.drawn = 0; TRADE.flow = 0; TRADE.at = []; PICKETS.drawn = 0; DEBATES.drawn = 0; FLOAT.drawn = 0; MOVES.drawn = 0; if (cars) over(c => { tradeFlow(c); livingMovers(c); livingFloats(c); });
    if (!fighting && !sparks.length) { if (rec) stampList(draws); return; }
    // each front: the cells on one side of the border flare in that side's colour
    F.wars.forEach(w => w.fronts.forEach(([ra, rb]) => {
      // (no standing smoke since item 532: a front that the engine has not moved holds still. Battles
      // burst from `battleMarks`, ground that changes hands from `frontSteps`.)
    }));
    for (let n = 0; n < sparkSteps; n++) {
      bursts = bursts.filter(b => b.left-- > 0);
      bursts.forEach(b => spawn(b.cells, b.col, still ? 0 : b.pure ? Math.min(40, 4 + b.cells.length / 3) : 6, 18, b.pure));
      sparks = sparks.filter(s => s.age++ < s.life);
      sparks.forEach(s => { s.x += s.vx; s.y += s.vy; });
    }
    const px = Math.max(2.5, cw * 0.7);
    over(c => {
    if (still) { // no motion: mark the fronts with steady pixels instead
      F.wars.forEach(w => w.fronts.forEach(([ra, rb]) => [[ra, rb], [rb, ra]].forEach(([p, q]) => { c.fillStyle = MODE_COL[F.r[p][0]]; (borderCells.get(p + ":" + q) || []).forEach(([x, y], k) => { if (k % 2 === 0) c.fillRect(x * cw + cw / 4, y * chh + chh / 4, px, px); }); })));
    }
    sparks.forEach(s => {
      if (!seen(s.x * cw, s.y * chh, 8)) return;
      const a = (1 - s.age / s.life) * s.peak, q = px * s.size;
      c.globalAlpha = s.kind === 4 && s.age % 2 ? a * 0.5 : a;
      c.fillStyle = s.kind === 4 ? CRACKLE()[Math.min(2, (s.age / s.life * 3) | 0)] : s.col;
      c.fillRect(Math.round(s.x * cw), Math.round(s.y * chh), q, q);
    });
    c.globalAlpha = 1;
    });
    if (rec) stampList(draws);
  }
  requestAnimationFrame(sparkFrame);
  // conquests elsewhere in the world flare once, in the conqueror's colour
  function burstFor(evs) { battleMarks(); frontSteps(); warLog(); evs.forEach(e => { if (e[2] === 13 && e[1] >= 0 && e[0] === F.y) bursts.push({ cells: regionCells(e[1]), col: MODE_COL[F.r[e[1]][0]], left: 40 }); }); }

