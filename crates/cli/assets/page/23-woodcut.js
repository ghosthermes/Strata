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
    // ---- Wuliuan's questions (items 660 to 663): credit, the trust, the gap inside a class ----
    // A bank run: the queue at the shut doors. d.owed what the works owe, in years of their
    // product (a column on the bank for each tenth or part of one, two to twelve), d.people the region's people
    // and d.head people a head drawn (the queue), d.level the works' level (chimneys, cold: no
    // window lit, no smoke). The sky is ruled flat and darkens upward: no sun on this one.
    run(d, rnd) {
      const horizon = 72, cols = Math.max(2, Math.min(12, Math.ceil(d.owed * 10 - 1e-9))), heads = Math.max(2, Math.min(26, Math.round(d.people / d.head)));
      const bL = 10, pitch = 9, bR = bL + cols * pitch + 4, mid = Math.round((bL + bR) / 2), top = 30, rise = Math.max(10, Math.min(20, Math.round((bR - bL) / 5)));
      const gap = Math.min(8, (232 - mid - 6) / heads), queue = Array.from({ length: heads }, (_, k) => [mid + 6 + k * gap + rnd(), 82 + (k % 2) * 2 + rnd() * 2]);
      const chim = Array.from({ length: Math.max(1, Math.min(6, d.level)) }, (_, k) => [158 + k * 12 + Math.round(rnd() * 3), 22 + Math.round(rnd() * 12)]);
      return (x, y) => {
        for (const [hx, hy] of queue) { const f = wcPerson(x, y, hx, hy); if (f) return f; }
        if (Math.abs(x - mid) < 8 && y > horizon - 29 && y <= horizon) return Math.abs(x - mid) < 1 || Math.abs(x - mid) > 6 || y < horizon - 27 || (y > horizon - 15 && y < horizon - 12) ? [0, 0, 0] : [0, 0, 1];   // the doors, shut and barred
        if (y > top - rise && y <= top) { const half = ((bR - bL) / 2 + 6) * (1 - (top - y) / rise); if (Math.abs(x - mid) < half) return y > top - 3 || half - Math.abs(x - mid) < 3 ? [0.02, 0, 0] : [0.72, 0, 0]; }   // the pediment
        if (y > top && y <= top + 5 && x > bL - 4 && x < bR + 4) return y === top + 3 ? [0.8, 0, 0] : [0.05, 0, 0];   // the beam the columns carry
        if (y > top + 5 && y < horizon && x >= bL && x < bR) return (x - bL) % pitch < 5 ? [0.78, 1.57, 0] : [0.06, 1.57, 0];   // a column for each tenth owed
        if (y >= horizon && y < horizon + 5 && x > bL - 7 - (y - horizon) && x < bR + 7 + (y - horizon)) return [(y - horizon) % 2 ? 0.7 : 0.1, 0, 0];   // the steps
        for (const [cx, ct] of chim) if (x > cx && x < cx + 5 && y > ct && y < 48) return [0.1, 1.57, 0];
        if (x > 150 && x < 234 && y >= 46 && y < horizon) return y > 53 && y < 61 && (x - 152) % 9 < 4 ? [0.03, 0, 0] : [0.24, 1.57, 0];   // the works, dark
        if (y < horizon) return [0.3 + 0.5 * (y / horizon), 0, 0];
        return [0.3 + 0.2 * ((y - horizon) / (WC_H - horizon)), 0.5, 0];
      };
    },
    // A trust: ten works on the skyline, d.conc of them (in tenths) under one house's roof, laid
    // in the pigment and joined wall to wall; the rest stand apart under their own. Before them
    // the season's flour in sacks under the same mark, and a head for every d.head of the d.hungry.
    trust(d, rnd) {
      const horizon = 58, held = Math.max(1, Math.min(10, Math.round(d.conc * 10))), heads = Math.max(0, Math.min(24, Math.round(d.hungry / d.head)));
      const pitch = 22.6, x0 = 8, crowd = heads ? wcCrowd(heads, 108, 232, 86, rnd) : [], chim = Array.from({ length: 10 }, () => 8 + Math.round(rnd() * 8));
      const sacks = []; for (let r = 2; r >= 0; r--) for (let j = 0; j < 4 - r; j++) sacks.push([20 + r * 10 + j * 20 + rnd() * 2, 92 - r * 10]);
      return (x, y) => {
        for (const [hx, hy] of crowd) { const f = wcPerson(x, y, hx, hy); if (f) return f; }
        if (x > 6 && x < 96 && y > 62) for (const [sx, sy] of sacks) {                           // the flour, stacked under the house's mark
          const q = (x - sx) * (x - sx) / 100 + (y - sy) * (y - sy) / 30; if (q < 1) return q > 0.7 ? [0.03, 0, 0] : Math.abs(x - sx) < 2 ? [0, 0, 1] : [0.9, 1.57, 0];
        }
        const k = Math.floor((x - x0) / pitch), u = x - x0 - k * pitch, mine = k >= 0 && k < held;
        if (k >= 0 && k < 10 && y < horizon + 2) {
          if (u > 11 && u < 15 && y > chim[k] && y < 30) return [0.08, 1.57, 0];                  // its chimney
          const roof = y >= 24 && y < 34 && u < 18 && Math.abs(u - 9) < (y - 23) * 0.95;
          if (mine && y >= 30 && y < 34 && (k < held - 1 || u < 18)) return [0, 0, 1];           // one roof over all the house holds
          if (roof) return mine ? [0, 0, 1] : [0.04, 0, 0];
          if (y >= 34 && (u < 18 || (mine && k < held - 1))) {
            if (u > 5 && u < 12 && y > 40 && y < 48) return mine ? [0.9, 0, 0] : [0.04, 0, 0];   // lit under the trust, dark outside it
            return mine ? [0.1, 1.57, 0] : [0.45, 1.57, 0];
          }
        }
        if (y < horizon) return [0.58 + 0.3 * (1 - y / horizon), 0, 0];
        return [0.32 + 0.18 * ((y - horizon) / (WC_H - horizon)), 0.5, 0];
      };
    },
    // A class apart from itself: ten heads for its ten tenths, each standing as high as it
    // lives. d.t the poorest tenth, the middle and the richest tenth, in what a person needs to
    // live; the richest tenth's own banner over it. Nothing stands behind them but the sky.
    apart(d, rnd) {
      const horizon = 84, base = 95, most = Math.max(d.t[2], d.t[1], d.t[0], 0.01), h = d.t.map(v => Math.max(2, Math.round(52 * v / most)));
      const steps = [[8, 34, h[0]], [40, 170, h[1]], [176, 206, h[2]]];
      const heads = [[21, base - h[0] - 13]].concat(Array.from({ length: 8 }, (_, k) => [48 + k * 16.3 + rnd() * 2, base - h[1] - 13 + rnd()]), [[191, base - h[2] - 13]]);
      const bT = Math.max(4, base - h[2] - 40);
      return (x, y) => {
        for (const [hx, hy] of heads) { const f = wcPerson(x, y, hx, hy); if (f) return f; }
        if (x > 207 && x < 233 && y > bT && y < bT + 14) return [0, 0, 1];                         // the richest tenth's own banner
        if (x === 207 && y >= bT - 1 && y < base - h[2]) return [0, 0, 0];
        for (const [l, r, hh] of steps) if (x >= l && x <= r && y >= base - hh && y < base) return y < base - hh + 2 || x === l || x === r ? [0.02, 0, 0] : [0.16, 1.57, 0];   // the steps
        if (y < horizon) { const a = Math.atan2(y - horizon, x - 120), ray = Math.floor((a + Math.PI) * 9) % 2; return [0.6 + 0.32 * (1 - y / horizon) * (ray ? 1 : 0.6), 0, 0]; }
        return [0.3 + 0.2 * ((y - horizon) / (WC_H - horizon)), 0.5, 0];
      };
    },
    // The strong farms buy out the ruined: the land in ten strips for the ten tenths of those
    // who work their own, each as wide as its tenth lives (d.t as above). The poorest strip lies
    // bare with a sale board on it; the richest is laid in the pigment, its house the largest.
    sold(d, rnd) {
      const horizon = 42, w = [d.t[0]].concat(Array(8).fill(d.t[1]), [d.t[2]]).map(v => Math.max(v, 0.02)), sum = w.reduce((a, b) => a + b, 0);
      const edge = [3]; for (const v of w) edge.push(edge[edge.length - 1] + Math.max(6, v / sum * 234));
      const fit = 234 / (edge[10] - 3); for (let k = 1; k <= 10; k++) edge[k] = 3 + (edge[k] - 3) * fit;
      // the land runs back to the skyline and narrows as it goes
      const near = dep => 0.5 + 0.5 * dep, at = (u, dep) => 120 + (u - 120) * near(dep), most = Math.max(...w);
      const house = w.map((v, k) => { const hw = Math.max(1.6, Math.min(11, (edge[k + 1] - edge[k]) * 0.2)); return [at((edge[k] + edge[k + 1]) / 2, 0), hw, Math.max(4, Math.min(15, 4 + 9 * v / most))]; });
      const px = at((edge[0] + edge[1]) / 2, 0.55) + 2;
      return (x, y) => {
        if (Math.abs(x - px) < 9 && y > 58 && y < 72) return Math.abs(x - px) > 7 || y < 60 || y > 70 ? [0, 0, 0] : [(y === 63 || y === 66) && Math.abs(x - px) < 5 ? 0.05 : 0.97, 0, 0];   // the sale board
        if (Math.abs(x - px) < 1.5 && y >= 72 && y < 90) return [0, 0, 0];
        for (let k = 0; k < 10; k++) {                                                             // a house to each strip, on the skyline
          const [c, hw, hh] = house[k], dx = Math.abs(x - c), eave = horizon - hh, ridge = eave - Math.max(3, hw * 0.8);
          if (k > 0 && y >= ridge && y < eave && dx < (hw + 1.5) * (y - ridge + 1) / (eave - ridge)) return [0.02, 0, 0];   // its roof (the ruined house has none)
          if (dx < hw && y >= eave && y <= horizon) return k === 0 ? [y < eave + 2 + (Math.round(x) % 3) ? 0.9 : 0.3, 1.57, 0] : dx < Math.max(1, hw * 0.3) && y > horizon - hh * 0.55 ? [0.92, 0, 0] : [0.1, 1.57, 0];
        }
        if (y < horizon) { const r = Math.hypot(x - 206, y - horizon); return r < 10 ? [0.95, 0, 0] : [0.52 + 0.38 * (1 - y / horizon) * (Math.floor(Math.atan2(y - horizon, x - 206) * 10) % 2 ? 1 : 0.6), 0, 0]; }
        const dep = (y - horizon) / (WC_H - horizon), u = 120 + (x - 120) / near(dep);
        if (u < edge[0] || u > edge[10]) return [0.22, 0, 0];                                       // other people's land
        let k = 0; while (k < 9 && u > edge[k + 1]) k++;
        if ((u - edge[k]) * near(dep) < 1.7 || (edge[10] - u) * near(dep) < 1.7 || y < horizon + 2) return [0.02, 0, 0];   // the hedge between holdings
        if (k === 0) return [0.05, 2.4, 0];                                                        // sold up: bare
        if (k === 9) return [0, 0, 1];                                                             // the buyer's
        return k % 2 ? [0.86, 0, 0] : [0.5, 0, 0];
      };
    },
    // The hall (item 781): the assemblies on their benches before the table where the cadre sits.
    // Of twenty heads, d.bench sit on the benches (the assemblies' weight) and d.table at the
    // table (the caste's). d.up: the benches' hands are raised, where the assemblies would carry
    // a crisis. The banner on the wall is the councils' pigment.
    hall(d, rnd) {
      const floor = 74, bench = wcCrowd(d.bench, 86, 232, 90, rnd), per = Math.ceil(d.table / 2), tgap = 84 / Math.max(1, per);
      const table = Array.from({ length: d.table }, (_, k) => [12 + (k % per) * tgap + (k >= per ? tgap / 2 : 0) + rnd(), (k >= per ? 43 : 51) + rnd()]);
      const hands = d.up ? bench.map(([hx, hy]) => [hx + (rnd() < 0.5 ? -4 : 4), hy - 9 - Math.round(rnd() * 3)]) : [];
      return (x, y) => {
        for (const [hx, hy] of bench) { const f = wcPerson(x, y, hx, hy); if (f) return f; }
        for (const [ax, ay] of hands) if (Math.abs(x - ax) < 1.2 && y > ay && y < ay + 12) return [0, 0, 0];           // an arm raised
        if (x > 4 && x < 102 && y > 62 && y < 68) return [0.95, 0, 0];                                                    // the table's top
        if (x > 6 && x < 100 && y >= 68 && y < 86) return (x - 6) % 24 < 2 ? [0, 0, 0] : [0.2, 1.57, 0];            // its panelled front
        if (y < 64) for (const [hx, hy] of table) { const f = wcPerson(x, y, hx, hy); if (f) return f; }
        if (x > 128 && x < 214 && y > 10 && y < 30) return y > 26 && (x - 128) % 8 < 4 ? [0.7, 0, 0] : [0, 0, 1];      // the banner on the wall
        if (y < floor) {
          if (y > floor - 3) return [0.05, 0, 0];                                                                     // the skirting
          return [0.72, 1.57, 0];                                                                                      // the wall, boarded
        }
        return [(Math.floor((y - floor) / 6) + Math.floor((x + (y - floor) * 0.8) / 30)) % 2 ? 0.9 : 0.78, 0, 0];     // the floor
      };
    },
    // The ring (item 781): the commune's hall under its banner behind a low wall, a camp on the
    // hills for each owning realm on the border (d.camps, six at most), and across the foreground
    // a line of stakes, d.set of its ten lengths driven in: the ring in tenths.
    ring(d, rnd) {
      const horizon = 62, camps = Array.from({ length: d.camps }, (_, k) => { const left = k % 2 === 0, j = Math.floor(k / 2); return [left ? 18 + j * 30 + rnd() * 4 : 222 - j * 30 - rnd() * 4, 44 - j * 3 + rnd() * 3]; });
      const hill = x => horizon - 14 * Math.exp(-((x - 30) * (x - 30)) / 2600) - 14 * Math.exp(-((x - 212) * (x - 212)) / 2600);
      return (x, y) => {
        if (y > 84 && y < 100 && x >= 12 && x < 228) { const k = Math.floor((x - 12) / 21.6), u = (x - 12) % 7.2; if (k < d.set) { if (u < 2.4 && y > 86 - (u < 1.2 ? 2 : 0)) return [0, 0, 0]; if (y > 91 && y < 93) return [0.05, 0, 0]; } }   // the stakes
        if (x > 127 && x < 129 && y > 18 && y < 40) return [0, 0, 0];                                                 // the flagstaff
        if (x >= 129 && x < 147 && y > 19 && y < 30) return [0, 0, 1];                                                 // the councils' banner
        if (y >= 40 && y < 48 && Math.abs(x - 120) < (y - 38) * 2.4) return [0.03, 0, 0];                              // the hall's roof
        if (x > 100 && x < 140 && y >= 48 && y <= horizon) return y > 51 && y < 58 && (x - 102) % 9 < 4 ? [0.92, 0, 0] : [0.14, 1.57, 0];   // the hall, lit
        if (x > 84 && x < 156 && y > horizon - 4 && y <= horizon + 3) return (x % 6 < 1 || y === horizon - 3) ? [0, 0, 0] : [0.75, 0, 0];     // the wall round it
        for (const [cx, cy] of camps) {
          const top = Math.min(cy, hill(cx) - 12);
          if (y >= top && y < top + 11 && Math.abs(x - cx) < (y - top) * 0.75) return Math.abs(x - cx) < 1 && y > top + 5 ? [0.9, 0, 0] : [0.04, 0, 0];   // a tent
          const fx = cx + (cx < 120 ? 12 : -12), q = (x - fx) * (x - fx) / 5 + (y - top - 6) * (y - top - 6) / 14; if (q < 1) return [0.95, 0, 0];           // its fire
          if (Math.abs(x - fx) < 1.5 && y < top + 2 && y > top - 12 + ((x + y) % 3)) return [0.15, 0.6, 0];                                                  // and smoke
        }
        if (y < hill(x)) return [0.5 + 0.35 * (1 - y / horizon), 0, 0];                                                // sky
        if (y <= horizon) return [0.2, 0.9, 0];                                                                        // the hills
        return [0.34 + 0.2 * ((y - horizon) / (WC_H - horizon)), 0.5, 0];                                              // the ground between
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
      const g = cv.getContext("2d", READ), img = g.createImageData(WC_W, WC_H), px = img.data;   // (item 864: read back below, so kept in memory)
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
  // ---- Wuliuan's questions: each question card that has figures behind it opens on its cut.
  // (The frame gives a question no id, so the scene is found by the question's title. Where the
  // frame has no such figure, on a build before the credit triangle, nothing is drawn.) ----
  // The one pigment has to stand off both the paper and the ink in every pack (in Cyanotype the
  // blue is nearly the paper's own): the first of the named inks that does, else the first named.
  const wcFar = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  function wcInk(...names) { const paper = wcHex(C("fg")), ink = wcHex(C("deep")); return C(names.find(n => { const c = wcHex(C(n)); return wcFar(c, paper) > 150 && wcFar(c, ink) > 110; }) || names[0]); }
  const wcWorks = r => Math.max(1, Math.min(6, Math.round(r[3] / 2)));
  // the bank run: what the works of the region owe against a year of their product, its people
  function wcRun(reg, key) {
    const r = F.r[reg]; if (!r || !(r[20] > 0) || !(r[2] >= 1)) return "";
    const head = cfUnit(r[2], 24);
    return woodcut("run", { owed: +r[20].toFixed(2), people: Math.round(r[2]), head, level: wcWorks(r), pigment: wcInk("blue", "red", "orange"), say: "The works owe " + Math.round(r[20] * 100) + " in 100 of a year's product: a column for each tenth or part of one" + (r[20] > 1.2 ? ", twelve at the most" : r[20] <= 0.1 ? ", two at the least" : "") + ". Each head is " + cfNum(head) + " of the " + cfNum(r[2]) + " who live here." },
      key, "A bank run in " + world.regions[reg].name + ": a queue at the shut doors of the bank, the works cold behind");
  }
  // the trust: how much of the plant a few houses hold, and the hungry of the region
  function wcTrust(reg, key) {
    const r = F.r[reg]; if (!r || !(r[24] > 0)) return "";
    const hungry = r[15] * r[2], head = cfUnit(Math.max(1, hungry), 22), held = Math.max(1, Math.min(10, Math.round(r[24] * 10)));
    return woodcut("trust", { conc: +r[24].toFixed(2), hungry: Math.round(hungry), head, pigment: wcInk("blue", "red", "orange"), say: "Of ten works, " + held + " under one roof: a few houses hold " + pct(r[24]) + " of the plant between them." + (hungry >= head / 2 ? " Each head is " + cfNum(head) + " of the " + cfNum(hungry) + " going hungry." : "") },
      key, "A trust in " + world.regions[reg].name + ": most of the works under one roof, the flour behind a railing, the hungry outside");
  }
  // a class apart from itself: its poorest tenth, middle and richest tenth (F.cls, item 544)
  function wcTenths(kinds) { const c = (F.cls || []).find(c => kinds.includes(c[0]) && c[9] && c[9][0] > 0 && c[9][2] > 0); return c ? c[9] : null; }
  function wcApart(reg, key) {
    const t = wcTenths([5]), r = F.r[reg]; if (!t || !r) return "";
    return woodcut("apart", { t: t.map(v => +v.toFixed(2)), level: wcWorks(r), pigment: wcInk("orange", "red", "yellow"), say: "Ten heads for the ten tenths of the proletariat, each standing as high as its tenth lives: the poorest at " + t[0].toFixed(2) + ", the middle eight at " + t[1].toFixed(2) + " and the richest at " + t[2].toFixed(2) + " times what a person needs." },
      key, "The proletariat apart from itself: its richest tenth stands above the rest under a banner of its own");
  }
  function wcSold(reg, key) {
    const t = wcTenths([4]) || wcTenths([2, 1, 7]); if (!t) return "";
    return woodcut("sold", { t: t.map(v => +v.toFixed(2)), pigment: wcInk("yellow", "orange", "green"), say: "Ten strips for the ten tenths of those who work their own, each as wide as its tenth lives: the poorest " + t[0].toFixed(2) + ", the middle eight " + t[1].toFixed(2) + " and the richest " + t[2].toFixed(2) + " times what a person needs. The bare strip, the poorest, is for sale." },
      key, "Holdings in " + world.regions[reg].name + ": the poorest strip bare and for sale, the richest the widest");
  }
  // ---- the councils' questions (item 781) ----
  // the hall: the assemblies' weight against the caste's, read from the region's balance of the
  // councils (F.risks row, column 11), as twenty heads
  function wcHall(reg, key) {
    const R = (F.risks || []).find(x => x[0] === reg), cw = R && R[11]; if (!cw || !(cw[0] + cw[1] > 0)) return "";
    const table = Math.max(1, Math.min(10, Math.round(20 * cw[1] / (cw[0] + cw[1])))), bench = 20 - table, up = cw[3] <= 1;
    return woodcut("hall", { bench, table, up, pigment: wcInk("red", "orange", "yellow"), say: "Of twenty heads, " + bench + " on the benches for the assemblies' weight (" + cw[0].toFixed(2) + ") and " + table + " at the table for the caste's (" + cw[1].toFixed(2) + "). " + (up ? "Hands up: the assemblies would carry a crisis here." : "No hand is up: a crisis here would go against the assemblies.") },
      key, "The hall in " + world.regions[reg].name + ": the assemblies on their benches before the cadre's table");
  }
  // the ring: the owning realms on the border and how far the ring has closed
  function wcRing(reg, key) {
    const r = F.r[reg], own = (F.near || []).filter(n => n[1] === 0 || n[1] === 1 || n[1] === 3).length; if (!r || !own || !(r[17] > 0)) return "";
    const camps = Math.min(6, own), set = Math.max(1, Math.min(10, Math.round(r[17] * 10)));
    return woodcut("ring", { camps, set, pigment: wcInk("red", "orange", "yellow"), say: (own === 1 ? "One camp, for the one owning realm on the border" : "A camp for each of the " + own + " owning realms on the border") + (own > 6 ? ", six at the most" : "") + ". The ring stands at " + pct(r[17]) + ": " + set + " of ten lengths of stakes are set." },
      key, "The commune of " + world.regions[reg].name + " ringed: its hall under the banner, camps on the hills, stakes across the fields");
  }
  const WC_ASK = { "The assembly against the cadre": wcHall, "The assemblies want the plan": wcHall, "The congress asks you to the floor": wcHall, "The assemblies have rewritten the plan": wcHall, "Ringed by enemies": wcRing,
    "The banks call in their loans": wcRun, "A trust corners the market": wcTrust, "The skilled trades want a union of their own": wcApart, "The strong farms buy out the ruined": wcSold };
  // the cut at the head of a question card (09-danger.js dilHTML): none where no scene is drawn for it
  function wcAsk(p) { const f = WC_ASK[p.title]; try { return f ? f(p.region, "ask:" + p.title + "/" + p.region + "|" + F.y) : ""; } catch (e) { return ""; } }
  // for the page tests (tools/page/counted.js, share.js): cut a scene, draw a row, read the link
  if (BENCH) BENCH.woodcut = (name, d, key) => woodcut(name, d, key, name);
  if (BENCH) BENCH.wcAsk = (title, reg) => wcAsk({ title, region: reg });
  if (BENCH) BENCH.wcInk = (...n) => wcInk(...n);
  if (BENCH) BENCH.cfRow = (n, unit, o) => cfRow(n, unit, o || {});
  if (BENCH) BENCH.share = () => ({ link: worldLink(), reign: reignText(), seed, era, seat: bootSeat, sel, gen: bootGen });
