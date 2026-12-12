  // ---------- woodcut vignettes (item 460, art slice 5) ----------
  // Raven's card, 8 Dec 6:29 PM PT: woodcuts on event cards, "three scenes first" (strike,
  // harvest, overturning). Thesis: a picture at the top of a card is what makes a window an
  // event, and what a stranger remembers and shares. Counter: generic generated scenes are the
  // weightless fluff she banned, and a hand-made picture is a texture, which the game does not
  // have. Synthesis (the art direction doc): a pixel woodcut cut from code, each shape set by the
  // event's own figures (the crowd by how many are out, the chimneys by the works' level, bare
  // furrows by the hunger, the new order's banner in its colour), two inks and at most one
  // pigment from the theme pack, seeded by the event so a replayed save draws the same picture.
  // A scene with no figures behind it is not drawn.
  //
  // How it is cut: each scene is a field that gives, for every pixel, a tone (0 solid ink, 1 bare
  // paper), the angle the gouge runs at, and whether the pigment is laid there. Lines are carved
  // across the field at that angle; where the line's value falls under the tone the paper shows.
  const WC_W = 240, WC_H = 104, WC_KEEP = new Map();
  // a fixed hash of a string, for the seed: the same event always cuts the same block
  function wcSeed(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) % 2147483646 + 1; }
  function wcRand(seed) { let x = seed; return () => (x = (x * 16807) % 2147483647) / 2147483647; }
  const wcHex = h => { h = String(h).trim(); if (/^#[0-9a-f]{3}$/i.test(h)) h = "#" + h.slice(1).split("").map(c => c + c).join(""); return /^#[0-9a-f]{6}/i.test(h) ? [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) : [128, 128, 128]; };
  // A crowd of `n` heads between x0 and x1, in two ranks standing on y: each a round head and a
  // body with shoulders, set far enough apart that every head is counted by eye.
  function wcCrowd(n, x0, x1, y, rnd) {
    const per = Math.ceil(n / 2), gap = (x1 - x0) / per;
    return Array.from({ length: n }, (_, k) => [x0 + (k % per) * gap + (k >= per ? gap / 2 : 0) + rnd() * Math.min(2, gap / 4), y - (k >= per ? 7 : 0) + rnd() * 2]);
  }
  function wcPerson(x, y, hx, hy) {
    const dx = x - hx, dy = y - hy;
    if (dx * dx + dy * dy < 5) return [0, 0, 0];                                   // the head
    if (dy > 2 && dy < 13 && Math.abs(dx) < (dy < 5 ? 3.5 : 2.6)) return [0.05, 0, 0];   // shoulders and body
    return null;
  }
  // The scenes. Each takes the event's figures (d) and a seeded random, and returns the field.
  const WC_SCENES = {
    // A strike: the crowd before the works. d.out strikers, d.head people a head drawn, d.level
    // the works' largest level (its chimneys), d.lit the share of hands still at work (lit
    // windows), d.risen when it has become a rising (smoke from a fire, the banner raised high).
    strike(d, rnd) {
      const horizon = 70, heads = Math.max(2, Math.min(30, Math.round(d.out / d.head)));
      const chim = Array.from({ length: Math.max(1, Math.min(6, d.level)) }, (_, k) => [142 + k * 15 + Math.round(rnd() * 3), 14 + Math.round(rnd() * 16)]);
      const millL = 134, millR = Math.min(234, 150 + chim.length * 15 + 10), crowd = wcCrowd(heads, 8, 128, 86, rnd);
      const winN = Math.floor((millR - millL - 6) / 10), lit = new Set(Array.from({ length: winN }, (_, k) => k).filter(() => rnd() < d.lit));
      const bTop = d.risen ? 48 : 60, bL = 34 + Math.round(rnd() * 20), bR = bL + 34;
      return (x, y) => {
        if (x > bL && x < bR && y > bTop && y < bTop + 16) return [0, 0, 1];                     // the banner
        if ((x === bL || x === bR) && y >= bTop && y < 104) return [0, 0, 0];                     // its poles
        for (const [hx, hy] of crowd) { const f = wcPerson(x, y, hx, hy); if (f) return f; }
        if (x > millL && x < millR && y > 40 && y < horizon + 4) {                               // the works
          if (y > 50 && y < 60 && (x - millL - 4) % 10 < 4 && lit.has(Math.floor((x - millL - 4) / 10))) return [0.88, 0, 0];
          return [0.12, 1.57, 0];
        }
        for (const [cx, top] of chim) if (x > cx && x < cx + 6 && y > top && y < 42) return [0.05, 1.57, 0];
        if (d.risen) for (const [cx, top] of chim) { const dx = x - cx - 3 + (top - y) * 0.7, dy = y - top + 9; if (y < top && dx * dx / 36 + dy * dy / 26 < 1.5) return [0.1, 0.5, 0]; }
        if (y < horizon) { const a = Math.atan2(y - horizon, x - 90), ray = Math.floor((a + Math.PI) * 9) % 2; return [0.55 + 0.35 * (1 - y / horizon) * (ray ? 1 : 0.55), 0, 0]; }
        return [0.3 + 0.2 * ((y - horizon) / (WC_H - horizon)), 0.5, 0];                          // trodden ground
      };
    },
    // A harvest: the field and what stands in it. d.hunger the share of the realm going hungry
    // (that share of the furrows bare), d.months the grain in store (a stook a month, up to
    // fourteen), d.idle the people with nothing to bring in (a head for every d.head).
    harvest(d, rnd) {
      const horizon = 38, bare = Math.max(0, Math.min(1, d.hunger)), stooks = Math.max(0, Math.min(14, Math.round(d.months)));
      const sx = Array.from({ length: stooks }, (_, k) => [20 + (k % 7) * 30 + rnd() * 6, k < 7 ? 66 : 88]);
      const idle = Math.max(0, Math.min(14, Math.round(d.idle / d.head))), ix = Array.from({ length: idle }, (_, k) => [228 - k * 8 - rnd() * 2, horizon - 9 + (k % 2) * 2]);
      const cut = WC_W * (1 - bare);                                                             // furrows past here are bare
      return (x, y) => {
        for (const [hx, hy] of ix) { const f = wcPerson(x, y, hx, hy); if (f) return f; }
        for (const [cx, cy] of sx) { const dx = x - cx, dy = cy - y; if (dy >= 0 && dy < 16 && Math.abs(dx) < 1 + (16 - dy) * 0.45) return [dy < 3 ? 0.1 : 0.35, 1.2 + (dx < 0 ? -0.5 : 0.5), 1]; }
        if (y < horizon) { const r = Math.hypot(x - 200, y - horizon); return r < 12 ? [0.95, 0, 0] : [0.5 + 0.4 * (1 - y / horizon) * (Math.floor(Math.atan2(y - horizon, x - 200) * 10) % 2 ? 1 : 0.6), 0, 0]; }
        const depth = (y - horizon) / (WC_H - horizon), lane = Math.sin((x - 120) / (0.4 + depth) * 0.35) > 0.6;
        if (x > cut) return [lane ? 0.05 : 0.18 + 0.1 * depth, 2.4, 0];                            // bare, cracked
        return [lane ? 0.2 : 0.55 - 0.2 * depth, 0.25 + depth * 0.3, 0];                          // tilled and growing
      };
    },
    // An overturning: the crowd at the seat, the old order's statue down, the new order's banner
    // over the gate in its own colour. d.crowd the people risen, d.head people a head drawn.
    overturn(d, rnd) {
      const horizon = 72, heads = Math.max(3, Math.min(30, Math.round(d.crowd / d.head)));
      const crowd = wcCrowd(heads, 8, 230, 86, rnd);
      const cols = 5 + Math.round(rnd() * 2), gL = 70, gR = 170, pitch = (gR - gL) / cols;
      return (x, y) => {
        for (const [hx, hy] of crowd) { const f = wcPerson(x, y, hx, hy); if (f) return f; }
        if (x > 108 && x < 132 && y > 8 && y < 24) return [0, 0, 1];                               // the new banner
        if (x === 108 && y >= 6 && y < 34) return [0, 0, 0];
        if (y > 28 && y < 36 && x > gL - 6 && x < gR + 6 && Math.abs(x - 120) < 56 - (36 - y) * 2.2) return [0.1, 0, 0];  // the pediment
        if (y >= 36 && y < horizon && x > gL && x < gR) return (x - gL) % pitch < pitch * 0.45 ? [0.75, 1.57, 0] : [0.1, 1.57, 0];   // columns and their shade
        if (y > 74 && y < 82 && x > 186 && x < 226) return [0.15, 0, 0];                           // the statue, fallen
        if (y > 70 && y < 80 && x > 222 && x < 232) return [0.1, 0, 0];
        if (y >= 66 && y < horizon + 12 && x > 196 && x < 214 && y > 66) return y < 70 ? [0.2, 0, 0] : [0.45, 1.57, 0];  // its empty plinth
        if (y < horizon) return [0.6 + 0.3 * (1 - y / horizon), 0, 0];
        return [0.32 + 0.18 * ((y - horizon) / (WC_H - horizon)), 0.4, 0];
      };
    },
  };
  // Cut a scene and give it as an <img>. ink, paper and pigment come from the theme pack; key
  // seeds it. Kept by scene, figures, theme and key, so a card redrawn each month cuts once.
  function woodcut(name, d, key, alt) {
    if (!WC_SCENES[name] || !d) return "";
    const pig = d.pigment || C("red"), k = name + "|" + JSON.stringify(d) + "|" + theme + "|" + key;
    let url = WC_KEEP.get(k);
    if (!url) {
      const cv = document.createElement("canvas"); cv.width = WC_W; cv.height = WC_H;
      const g = cv.getContext("2d"), img = g.createImageData(WC_W, WC_H), px = img.data;
      const INK = wcHex(C("deep")), PAPER = wcHex(C("fg")), PIG = wcHex(pig), field = WC_SCENES[name](d, wcRand(wcSeed(key)));
      for (let y = 0; y < WC_H; y++) for (let x = 0; x < WC_W; x++) {
        const [t, ang, p] = field(x, y), u = x * Math.sin(ang) + y * Math.cos(ang);
        const carve = 0.5 + 0.5 * Math.sin(u * 2.1 + Math.sin(x * 0.07 + y * 0.05) * 1.3);
        const col = p ? (carve > 0.82 ? INK : PIG) : carve < t ? PAPER : INK, o = (y * WC_W + x) * 4;
        px[o] = col[0]; px[o + 1] = col[1]; px[o + 2] = col[2]; px[o + 3] = 255;
      }
      // a cut block has a border line, as a printed block does
      g.putImageData(img, 0, 0); g.strokeStyle = C("deep"); g.lineWidth = 2; g.strokeRect(1, 1, WC_W - 2, WC_H - 2);
      url = cv.toDataURL();
      WC_KEEP.set(k, url); if (WC_KEEP.size > 24) WC_KEEP.delete(WC_KEEP.keys().next().value);
    }
    return '<figure class="woodcut"><img src="' + url + '" width="' + WC_W + '" height="' + WC_H + '" alt="' + esc(alt) + '">' + (d.say ? "<figcaption>" + esc(d.say) + "</figcaption>" : "") + "</figure>";
  }
  // ---- the figures behind each scene, read from the frame ----
  // a strike or rising: the cause's people (its region's people by its strength), the works'
  // largest level there and the share of its hands still at work
  function wcStrike(c, key) {
    const reg = c[2], r = F.r[reg]; if (!r || c[5] < 1) return "";
    const out = r[2] * c[6]; if (out < 1) return "";
    const plant = F.sel && F.sel.i === reg && F.sel.plant ? F.sel.plant : null, rows = plant ? plant[0] : [];
    const level = rows.length ? Math.max(1, ...rows.map(x => x[0] || 0)) : Math.max(1, Math.round(r[3] / 2)), struck = plant ? plant[3] || 0 : c[5] >= 1 ? 0.5 : 0;
    const head = cfUnit(out, 24), risen = c[5] >= 2;
    return woodcut("strike", { out: Math.round(out), head, level: Math.min(6, Math.round(level)), lit: Math.max(0, Math.min(1, 1 - struck)), risen, say: "Each head is " + cfNum(head) + " of the " + cfNum(out) + " out." },
      key, (risen ? "A rising" : "A strike") + " in " + world.regions[reg].name + ": a crowd of " + cfNum(out) + " before the works");
  }
  // the harvest of the realm: hunger, months of grain in store, the hungry
  function wcHarvest(hunger, months, hungry, key) {
    if (!(months >= 0) || !(hunger >= 0)) return "";
    const head = cfUnit(Math.max(1, hungry), 12);
    return woodcut("harvest", { hunger: +hunger.toFixed(2), months: +months.toFixed(1), idle: Math.round(hungry), head, pigment: C("yellow"), say: (months >= 1 ? "A stook for each month of grain in store" : "No month of grain in store") + (hunger >= 0.01 ? "; bare furrows for the " + pct(hunger) + " going hungry" : "") + (hungry >= head ? "; a head for each " + cfNum(head) + " with nothing to bring in." : ".") },
      key, "The harvest: " + months.toFixed(1) + " months of grain in store, " + pct(hunger) + " going hungry");
  }
  // an order overturned: the region's people risen (its people by its unrest), the new order's colour
  function wcOverturn(reg, key) {
    const r = F.r[reg]; if (!r) return "";
    const crowd = r[2] * Math.max(0.05, r[4]), head = cfUnit(crowd, 26);
    return woodcut("overturn", { crowd: Math.round(crowd), head, pigment: C(["yellow", "blue", "red", "purple", "gray"][r[0]] || "red"), say: "The banner of " + ["the lords", "capital", "the councils", "the Directorate", "no one"][r[0]] + "; each head is " + cfNum(head) + " of the " + cfNum(crowd) + " in the streets." },
      key, "The order overturned in " + world.regions[reg].name + ": the statue down, a new banner over the gate");
  }
  // for the page tests (tools/page/counted.js, share.js): cut a scene, draw a row, read the link
  if (BENCH) BENCH.woodcut = (name, d, key) => woodcut(name, d, key, name);
  if (BENCH) BENCH.cfRow = (n, unit, o) => cfRow(n, unit, o || {});
  if (BENCH) BENCH.share = () => ({ link: worldLink(), reign: reignText(), seed, era, seat: bootSeat, sel, gen: bootGen });
