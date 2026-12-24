  // ---------- living gauges (items 735 to 739) ----------
  // Raven, 22 Dec 2026: "the colors system you have is great. but there could be reactive shine
  // wipes, fluid dynamic tubes pumping 2 tone (but the same hue) fluids with animation thats more
  // or less active or more or less full dynamic to what they represent. might be better for some
  // things than others. others can use spark and flame and combustion and plasma motifs". Of the
  // first bench: "prototypical. I wanted the fluids to be elegantly dynamic." Then: "think about
  // the how and why in how these juices could enter the game, or how they would have a hard time
  // entering the game". Of the plasma: "it can reset flat or idle weirdly". Of the fire in a
  // works: "a dark cavity the flame sits within and reacts against".
  // Thesis: every bar in the game becomes a living thing.
  // Counter: the game's bars are five pixels tall and fill from the left, so no surface can
  // ripple there; an open page must hold still (rule 388); the top bar was just calmed (item
  // 740); and a fire in view all game long stops meaning anything.
  // Synthesis: each motif enters only where the engine already keeps the figures it shows.
  //   fluid   where there is a store or a course and a flow: a good's supply (made, brought in,
  //           used), a lever on its way to a new setting, want. In a 5 px bar the liquid is the
  //           streaks, which stream at the speed of the flow, and the bar's end, a meniscus on a
  //           spring that runs to its new place, overshoots a little and settles.
  //   flame   unrest only, inside its bar's own height (the trend's well sits right above it),
  //           and out under 8%.
  //   plasma  one place, the risk of rupture: a triangle beside the gauge, a still seed under
  //           the line, tendrils and bolts to its three corners past it. One charge that eases.
  //   wipe    once, on a completion: a year closing, a works' level raised. Never over a figure.
  //   fire    inside the icons thread's works pictures, where they draw a mouth (item 726).
  //   glass   the one place a liquid has a surface: the treasury on Budget, in a slot 92 px tall
  //           that the layout thread keeps for it.
  // They run on the game's clock: a paused game is a still page. They read the page and the
  // frame and write nothing back. Effects Off or the system's reduced-motion setting removes
  // every one and the page's own bars show as before; Soft halves them.
  // Each placement is one row of GA_PLACES. Remove the row and that placement is gone; nothing
  // else knows of it. The bars belong to the layout thread: nothing of theirs is edited, a canvas
  // is laid over the bar and the bar's own fill hidden under it only while the gauge is on.
  const GA = { feed: [], feedAt: -1, tre: null, st: new Map(), raf: 0, last: 0, acc: 0, off: new Set(), n: { frames: 0, wipes: 0 }, seen: {}, want: null, lv: new Map(), lvW: null };
  const GA_BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
  const gaHash = (x, y) => { let n = (x * 374761393 + y * 668265263) | 0; n = (n ^ (n >>> 13)) * 1274126177 | 0; return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  function gaNoise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    const a = gaHash(xi, yi), b = gaHash(xi + 1, yi), c = gaHash(xi, yi + 1), d = gaHash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  // one hue, four tones: deep, body, light, glint ("2 tone (but the same hue)", with a dark to seat it and a glint for the edge)
  const gaRgb = c => { const m = String(c).match(/[\d.]+/g); if (m && m.length >= 3 && !/^#/.test(c)) return m.slice(0, 3).map(Number); const h = String(c).replace("#", ""); return h.length >= 6 ? [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16)) : [200, 160, 80]; };
  const gaMix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  // (a hue that ends in "!" asks for a harder step between the tones: the thin bars of the box of
  // contradictions, where the two tones of one liquid must still be told apart at a glance)
  const gaRamp = c => { const h = gaRgb(c), hi = String(c).endsWith("!"); return hi ? [gaMix(h, [18, 14, 13], 0.72), gaMix(h, [18, 14, 13], 0.34), gaMix(h, [240, 228, 204], 0.42), gaMix(h, [255, 248, 226], 0.82)] : [gaMix(h, [18, 14, 13], 0.62), gaMix(h, [18, 14, 13], 0.22), gaMix(h, [233, 220, 194], 0.28), gaMix(h, [255, 246, 220], 0.62)]; };
  // The streaks of a liquid, worked out once: 512 columns by 32 rows, the last columns eased into
  // the first so the strip can run round. A liquid reads its streak by a look-up, not by noise.
  let gaStrip = null; const GA_SP = 512, GA_SR = 32;
  function gaStreaks() { if (gaStrip) return gaStrip; gaStrip = new Float32Array(GA_SP * GA_SR);
    const n = (x, y) => gaNoise(x * 0.07, y * 0.6) * 0.7 + gaNoise(x * 0.19 + 5, y * 0.9) * 0.3;
    for (let y = 0; y < GA_SR; y++) for (let x = 0; x < GA_SP; x++) { const w = x > GA_SP - 48 ? (x - (GA_SP - 48)) / 48 : 0; gaStrip[y * GA_SP + x] = n(x, y) * (1 - w) + n(x - GA_SP, y) * w; }
    return gaStrip; }
  const gaWell = c => gaMix(gaRgb(c), [11, 8, 7], 0.88);

  // the liquid in a bar: streaks and a sprung end
  function gaLine() {
    let W = 0, H = 0, pos = null, vel = 0, off = 0, pump = 0, img = null, T = null, well = null, hue = "", was = "";
    return { smooth: 1,
      size(w, h) { if (w !== W || h !== H) { W = w; H = h; img = null; } },
      step(lv, rt, k, dt, c) {
        if (c !== hue) { hue = c; T = gaRamp(c); well = gaWell(c); }
        const tg = lv * W; if (pos == null || Math.abs(tg - pos) > W * 0.6) { pos = tg; vel = 0; }
        vel += ((tg - pos) * 60 - vel * 9) * dt; pos += vel * dt;
        if (Math.abs(vel) < 0.05 && Math.abs(tg - pos) < 0.05) { pos = tg; vel = 0; }      // (at rest is at rest: no creeping)
        off += rt * k * dt * 30; pump += Math.abs(rt) * k * dt * 1.3;
      },
      draw(g, lv, rt, k) {
        if (!T || !W) return; if (!img) { img = g.createImageData(W, H); was = ""; }
        const D = img.data, a = Math.abs(rt) * k, end = Math.max(0, Math.min(W, (pos == null ? lv * W : pos) + (a > 0.05 ? Math.sin(pump * 6.283) * 0.9 * a : 0)));
        const now = end.toFixed(2) + "|" + off.toFixed(2) + "|" + hue; if (now === was) return; was = now;   // (a liquid at rest is not painted again)
        const strip = gaStreaks();
        for (let y = 0; y < H; y++) { const round = H > 3 && (y === 0 || y === H - 1) ? 1 : 0;
          for (let x = 0; x < W; x++) { const p = (y * W + x) * 4, e = end - round; let c;
            if (x >= e) c = well;
            else if (x >= e - 1.5 && end < W - 0.5) c = T[3];
            else { const sx = Math.floor(x - off * (round ? 0.5 : 1)), f = strip[(y & 31) * GA_SP + (((sx % GA_SP) + GA_SP) % GA_SP)] + (GA_BAYER[(y & 3) * 4 + (x & 3)] - 0.5) * 0.18; c = y === H - 1 && H > 3 ? T[0] : f > 0.56 ? T[2] : T[1]; }
            D[p] = c[0]; D[p + 1] = c[1]; D[p + 2] = c[2]; D[p + 3] = 255; } }
        g.putImageData(img, 0, 0);
      } };
  }
  // Plasma along a bar (the worst strain, in the box of contradictions). The bar's length is the
  // page's own (the strain itself). Its charge is how near the worst region stands to where a
  // crisis can break, the same nearness the triangle beside the rupture gauge shows. Under that
  // line the fill is still. At it and past it a filament runs the length of the fill, wandering
  // wider and brighter the further past, with a second strand from one and a half. One charge
  // that eases, on a clock that stops with the game's and holds its picture there.
  function gaArc() {
    let W = 0, H = 0, img = null, T = null, well = null, hue = "", e = null, t = 0, pos = null, was = "", near = 0, base = null;
    return { smooth: 1,
      size(w, h) { if (w !== W || h !== H) { W = w; H = h; img = null; base = null; } },
      step(lv, rt, k, dt, c) {
        if (c !== hue) { hue = c; T = gaRamp(c); well = gaWell(c); }
        if (rt > 0) near = rt;   // (rt carries the nearness while the clock runs; a stopped clock sends 0 and the last one holds)
        const run = rt > 0 ? 1 : 0, tg = near < 1 ? 0 : Math.min(1, 0.35 + (near - 1) * 0.65);
        if (e == null) e = tg; e += (tg - e) * Math.min(1, dt * 1.5); if (Math.abs(tg - e) < 0.004) e = tg;
        if (pos == null || Math.abs(lv * W - pos) > W * 0.6) pos = lv * W; pos += (lv * W - pos) * Math.min(1, dt * 4); if (Math.abs(lv * W - pos) < 0.05) pos = lv * W;
        t += dt * run * k * (0.5 + 1.5 * e);
      },
      draw(g, lv) {
        if (!T || !W) return; if (!img) { img = g.createImageData(W, H); was = ""; }
        const D = img.data, end = pos == null ? lv * W : pos, mid = (H - 1) / 2, on = e > 0.02;
        const now = end.toFixed(2) + "|" + t.toFixed(3) + "|" + e.toFixed(3) + "|" + hue; if (now === was) return; was = now;
        if (!base) { base = new Uint8Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) base[y * W + x] = gaNoise(x * 0.09, y * 0.7 + 4) + (GA_BAYER[(y & 3) * 4 + (x & 3)] - 0.5) * 0.2 > 0.6 ? 1 : 0; }
        for (let x = 0; x < W; x++) {
          const f1 = on ? mid + ((gaNoise(x * 0.06 - t * 1.7, 2.3) - 0.5) * 2 * (mid - 0.5) + (gaNoise(x * 0.21 + t * 3.1, 7.7) - 0.5) * 1.6) * e : -9;
          const f2 = e > 0.67 ? mid - ((gaNoise(x * 0.05 + t * 1.3, 5.1) - 0.5) * 2 * (mid - 0.5)) * e : -9, pulse = on ? gaNoise(x * 0.035 - t * 2.6, 11) : 0;
          for (let y = 0; y < H; y++) { const p = (y * W + x) * 4, b = GA_BAYER[(y & 3) * 4 + (x & 3)]; let c;
            if (x >= end) c = well;
            else if (x >= end - 1 && end < W - 0.5) c = T[3];
            else { const d1 = Math.abs(y - f1), d2 = Math.abs(y - f2);
              c = d1 < 0.6 ? (pulse > 0.36 ? T[3] : T[2]) : d2 < 0.6 ? T[2] : (d1 < 1.7 && b < e * 0.8) ? T[2] : y === H - 1 && H > 3 ? T[0] : base[y * W + x] ? (on ? T[0] : T[2]) : T[1]; }
            D[p] = c[0]; D[p + 1] = c[1]; D[p + 2] = c[2]; D[p + 3] = 255; } }
        g.putImageData(img, 0, 0);
      } };
  }
  // Clarity (the exploited's, in the box of contradictions): a light along the bar. Low, it is a
  // wide dim haze with no edge. As clarity rises the haze draws in to a hard bright beam with a
  // dark margin either side. A faint shimmer runs along it only while the figure is moving.
  function gaLight() {
    let W = 0, H = 0, img = null, T = null, well = null, hue = "", pos = null, off = 0, was = "";
    return { smooth: 1,
      size(w, h) { if (w !== W || h !== H) { W = w; H = h; img = null; } },
      step(lv, rt, k, dt, c) { if (c !== hue) { hue = c; T = gaRamp(c); well = gaWell(c); }
        if (pos == null || Math.abs(lv * W - pos) > W * 0.6) pos = lv * W; pos += (lv * W - pos) * Math.min(1, dt * 4); if (Math.abs(lv * W - pos) < 0.05) pos = lv * W;
        off += rt * k * dt * 26; },
      draw(g, lv) {
        if (!T || !W) return; if (!img) { img = g.createImageData(W, H); was = ""; }
        const end = pos == null ? lv * W : pos, now = end.toFixed(2) + "|" + off.toFixed(1) + "|" + hue; if (now === was) return; was = now;
        const D = img.data, mid = (H - 1) / 2, sharp = Math.max(0, Math.min(1, lv)), core = 0.16 + 0.2 * (1 - sharp), spread = 0.04 + 0.95 * (1 - sharp) * (1 - sharp);
        for (let y = 0; y < H; y++) { const d = Math.abs(y - mid) / Math.max(1, mid), fall = d <= core ? 1 : Math.max(0, 1 - (d - core) / spread);
          for (let x = 0; x < W; x++) { const p = (y * W + x) * 4, b = GA_BAYER[(y & 3) * 4 + (x & 3)]; let c;
            if (x >= end) c = well;
            else if (x >= end - 1 && end < W - 0.5) c = T[3];
            else { const v = fall * (0.55 + 0.45 * sharp) * (0.88 + 0.12 * Math.sin((x - off) * 0.21)); c = v > 0.78 ? T[3] : v > 0.34 + b * 0.3 ? T[2] : v > 0.06 + b * 0.22 ? T[1] : T[0]; }
            D[p] = c[0]; D[p + 1] = c[1]; D[p + 2] = c[2]; D[p + 3] = 255; } }
        g.putImageData(img, 0, 0);
      } };
  }
  // Organisation (the exploited's): cells. Low, they are few and lie where they fell, out of line.
  // As organisation rises more of them stand, and they close up into even ranks and files. They
  // shuffle only while the figure is moving.
  function gaCells() {
    let W = 0, H = 0, T = null, well = null, hue = "", pos = null, off = 0, was = "";
    const css = a => "rgb(" + a.join(",") + ")";
    return { smooth: 1,
      size(w, h) { if (w !== W || h !== H) { W = w; H = h; was = ""; } },
      step(lv, rt, k, dt, c) { if (c !== hue) { hue = c; T = gaRamp(c); well = gaWell(c); }
        if (pos == null || Math.abs(lv * W - pos) > W * 0.6) pos = lv * W; pos += (lv * W - pos) * Math.min(1, dt * 4); if (Math.abs(lv * W - pos) < 0.05) pos = lv * W;
        off += Math.abs(rt) * k * dt * 5; },
      draw(g, lv) {
        if (!T || !W) return; const end = Math.round(pos == null ? lv * W : pos), beat = Math.floor(off), now = end + "|" + beat + "|" + hue + "|" + lv.toFixed(3); if (now === was) return; was = now;
        const order = Math.max(0, Math.min(1, lv)), loose = (1 - order) * (1 - order), S = H >= 12 ? 4 : 3, rows = Math.max(1, Math.floor((H - 1) / (S + 1))), y0 = Math.round((H - rows * (S + 1) + 1) / 2);
        g.fillStyle = css(well); g.fillRect(0, 0, W, H); g.fillStyle = css(T[0]); g.fillRect(0, 0, end, H);
        for (let cx = 0; cx * (S + 1) + 1 < end; cx++) for (let r = 0; r < rows; r++) {
          const h1 = gaHash(cx, r * 7 + 1), h2 = gaHash(cx + 91, r * 13 + beat), h3 = gaHash(cx * 3 + 17, r + beat * 5);
          if (h1 > 0.3 + 0.7 * order) continue;                                                  // (fewer stand where there is less of it)
          const x = cx * (S + 1) + 1 + Math.round((h2 - 0.5) * 2 * (S + 1) * loose), y = y0 + r * (S + 1) + Math.round((h3 - 0.5) * 2 * S * loose);
          if (x + S > end || x < 0) continue;
          g.fillStyle = css(T[2]); g.fillRect(x, y, S, S); g.fillStyle = css(T[3]); g.fillRect(x, y, S, 1); g.fillStyle = css(T[1]); g.fillRect(x, y + S - 1, S, 1); }
        if (end > 1 && end < W) { g.fillStyle = css(T[3]); g.fillRect(end - 1, 0, 1, H); }
      } };
  }
  // The tall glass: where a page has given it room (the layout thread's .jglass slot on Budget),
  // the liquid has a real surface. A row of heights joined by springs, so a stroke of the pump
  // travels along it, reflects off the far fitting and dies away, and a change of level arrives
  // as a swell from the inlet, not a jump. Inside, the lighter tone is carried in streaks that
  // run fastest mid-stream and drag along the glass. Two-pixel cells.
  function gaGlass() {
    let W = 0, H = 0, pad = 7, top = 6, ih = 0, n = 0, hs = null, vs = null, img = null, lvl = null, off = 0, tt = 0, pump = 0, T = null, glass = null, hue = ""; const bub = [];
    return { smooth: 1,
      size(w, h) { if (w === W && h === H) return; W = w; H = h; ih = H - top * 2; n = W - pad * 2; hs = new Float32Array(n); vs = new Float32Array(n); img = null; bub.length = 0; },
      step(lv, rt, k, dt, c) {
        if (c !== hue) { hue = c; T = gaRamp(c); glass = gaMix(gaRgb(c), [18, 14, 13], 0.9); }
        if (lvl == null) lvl = lv;
        const d = lv - lvl, a = Math.abs(rt) * k, inlet = rt >= 0 ? 0 : n - 1, dir = rt >= 0 ? 1 : -1; lvl += d * Math.min(1, dt * 2.5); if (Math.abs(lv - lvl) < 0.0005) lvl = lv;
        tt += dt * (a > 0 ? 1 : 0); off += rt * k * dt * 34; pump += a * dt * (0.5 + 1.1 * a);
        const push = (Math.sin(pump * 6.283) * a * 26 + (lv - lvl) * ih * 30) * dt;
        for (let i = 0; i < 5; i++) vs[inlet + dir * i] += push * (1 - i / 5);
        let moving = 0;
        const sub = Math.max(2, Math.ceil(dt / 0.012)); for (let s = 0; s < sub; s++) { const h2 = dt / sub;   // (short steps, so a slow frame cannot shake the surface apart)
          for (let i = 0; i < n; i++) { const l = hs[i ? i - 1 : 0], r = hs[i < n - 1 ? i + 1 : n - 1]; vs[i] += (150 * (l + r - 2 * hs[i]) - 5 * hs[i]) * h2; vs[i] *= 1 - 1.1 * h2; }
          for (let i = 0; i < n; i++) { hs[i] = Math.max(-3.5, Math.min(3.5, hs[i] + vs[i] * h2 * 6)); moving = Math.max(moving, Math.abs(hs[i]), Math.abs(vs[i])); } }
        if (!a && moving < 0.04) { hs.fill(0); vs.fill(0); }                                   // (at rest is at rest)
        if (lvl > 0.2 && bub.length < 10 && Math.random() < a * a * dt * 5) bub.push({ x: inlet + dir * 3, y: top + ih - 2 - Math.random() * lvl * ih * 0.5, r: Math.random() });
        for (let i = bub.length; i--;) { const b = bub[i]; if (!a) continue; b.x += dir * (10 + 26 * a) * dt; b.y -= (5 + 4 * b.r) * dt; const xi = Math.round(b.x);
          if (xi < 1 || xi > n - 2) { bub.splice(i, 1); continue; }
          if (b.y <= top + ih - lvl * ih - hs[xi] + 1) { vs[xi] -= 1.5; bub.splice(i, 1); } }
      },
      draw(g, lv, rt, k) {
        if (!T || n < 8) return; if (!img) img = g.createImageData(n, ih);
        const D = img.data, L = lvl == null ? lv : lvl, a = Math.abs(rt) * k, bands = 0.16 * a;
        for (let i = 0; i < n; i++) { const surf = L <= 0.004 ? ih + 1 : ih - L * ih - (hs[i ? i - 1 : 0] + 2 * hs[i] + hs[i < n - 1 ? i + 1 : n - 1]) / 4;
          for (let y = 0; y < ih; y++) { const p = (y * n + i) * 4, u = y / (ih - 1); let c;
            if (y < surf) c = glass;
            else { const dep = y - surf, pr = 1 - (2 * u - 1) * (2 * u - 1), sx = i - off * (0.3 + 0.7 * pr);
              const f = gaNoise(sx * 0.028, y * 0.17 + 3) * 0.62 + gaNoise(sx * 0.075 + 9, y * 0.36 + tt * 0.07 * a) * 0.38 + bands * Math.sin(sx * 0.11), b = GA_BAYER[(y & 3) * 4 + (i & 3)], val = f + (b - 0.5) * 0.2;
              c = dep < 1 ? T[3] : dep < 2.2 ? T[2] : val > 0.57 ? T[2] : u > 0.8 && b > 1.9 - u * 1.6 ? T[0] : T[1]; }
            let r = c[0], gg = c[1], bl = c[2];
            if (y === 1) { r += (255 - r) * 0.1; gg += (255 - gg) * 0.1; bl += (255 - bl) * 0.1; }
            if (y >= ih - 2) { r *= 0.72; gg *= 0.72; bl *= 0.72; }
            D[p] = r; D[p + 1] = gg; D[p + 2] = bl; D[p + 3] = 255; } }
        for (const b of bub) { const x = Math.round(b.x), y = Math.round(b.y - top); if (x > 0 && x < n - 1 && y > 1 && y < ih - 1) { const p = (y * n + x) * 4; D[p] = T[3][0]; D[p + 1] = T[3][1]; D[p + 2] = T[3][2]; } }
        g.clearRect(0, 0, W, H); g.putImageData(img, pad, top);
        const box = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
        box(pad - 1, top - 1, n + 2, 1, "#0b0807"); box(pad - 1, top + ih, n + 2, 1, "#0b0807");
        for (const x of [0, W - pad]) { box(x, top - 4, pad, ih + 8, "#5a4f47"); box(x + 1, top - 4, 1, ih + 8, "#8a8078"); box(x + pad - 1, top - 4, 1, ih + 8, "#2a2320"); box(x + 2, top - 5, 3, ih + 10, "#8a8078"); box(x + 2, top - 5, 1, ih + 10, "#b8ac9c"); }
        for (let q = 1; q < 4; q++) box(pad + Math.round(n * q / 4), top + ih + 1, 1, q === 2 ? 4 : 2, "#4a3f38");
      } };
  }
  // a bar that burns, inside its own height: the fire stands on the filled part, taller with the figure
  function gaBurn() {
    let W = 0, H = 0, heat = null, T = null, hue = "", lit = 0;
    return {
      size(w, h) { if (w !== W || h !== H) { W = w; H = h; heat = new Float32Array(W * (H + 2)); } },
      step(lv, rt, k, dt, c) {
        if (c !== hue) { hue = c; T = gaRamp(c); }
        const end = Math.round(lv * W), hot = lv < 0.08 ? 0 : lv; lit = hot;
        for (let x = 0; x < W; x++) heat[(H + 1) * W + x] = heat[H * W + x] = x < end && hot ? (Math.random() < 0.5 ? 0.7 + 0.3 * Math.random() : 0.2 * Math.random()) : 0;
        const cool = 0.05 / Math.max(0.1, hot) / k * Math.min(1, 7 / H);   // (a taller bar lets its flame stand taller)
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const b = (y + 1) * W, v = (heat[b + Math.max(0, x - 1)] + heat[b + x] + heat[b + Math.min(W - 1, x + 1)] + heat[b + W + x]) / 4 - cool * Math.random() * 1.6; heat[y * W + x] = v > 0 ? v : 0; }
      },
      draw(g, lv, rt, k) {
        if (!T || !W) return; const end = Math.round(lv * W), css = a => "rgb(" + a.join(",") + ")";
        g.clearRect(0, 0, W, H); g.fillStyle = css(gaWell(hue)); g.fillRect(0, 0, W, H); g.fillStyle = css(T[1]); g.fillRect(0, 0, end, H); g.fillStyle = css(T[0]); g.fillRect(0, H - 1, end, 1);
        if (lit) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const v = heat[y * W + x]; if (v > 0.3) { g.fillStyle = css(v > 0.66 ? T[3] : T[2]); g.fillRect(x, y, 1, 1); } }
        if (end > 1) { g.fillStyle = css(T[3]); g.fillRect(end - 1, 0, 1, H); }
      } };
  }
  // The plasma in the triangle. One charge that only ever eases: a still seed as large as the
  // strain; from 0.45 it gathers into a core; past the line it throws tendrils that stream out
  // and bolts that jump to the three corners. Its clock never resets, and a paused game slows it
  // to a stop where it is. It is held under white, so the field keeps its structure at full charge.
  function gaTri() {
    const W = 46, H = 40, cx = 23, cy = 25, V = [[23, 4], [41, 35], [5, 35]], bolts = [null, null, null], node = [0, 0, 0];
    let t = 0, e = 0, spin = 1, img = null, T = null, well = null, hue = "";
    const inside = (x, y) => { const u = (y - 3) / (H - 7); return u >= 0 && u <= 1 && Math.abs(x - W / 2) <= u * (W / 2 - 3); };
    const ease = (a, b, x) => { const q = Math.max(0, Math.min(1, (x - a) / (b - a))); return q * q * (3 - 2 * q); };
    return { smooth: 1, w: W, h: H, charge: () => e,
      size() {},
      step(s, run, k, dt, c) {
        if (c !== hue) { hue = c; T = gaRamp(c); well = gaMix(gaRgb(c), [11, 8, 7], 0.86); }
        const tg = (s < 1 ? ease(0.45, 1, s) * 0.45 : 0.45 + 0.55 * Math.min(1, (s - 1) / 0.45)) * (k < 1 ? 0.7 : 1);
        e += (tg - e) * Math.min(1, dt / (tg > e ? 0.8 : 1.8)); if (Math.abs(tg - e) < 0.002) e = tg;
        spin += ((run ? 1 : 0) - spin) * Math.min(1, dt * 2.5); if (!run && spin < 0.02) spin = 0;
        t += dt * (0.2 + 1.5 * e) * spin * (e > 0.01 ? 1 : 0);
        for (let i = 0; i < 3; i++) {
          node[i] = Math.max(0, node[i] - dt * 3 * spin);
          if (bolts[i] && (bolts[i].life -= dt * spin) <= 0) bolts[i] = null;
          if (!bolts[i] && e > 0.5 && spin > 0.6 && Math.random() < dt * (e - 0.45) * 4.5) {
            const pts = [], n = 7; for (let q = 0; q <= n; q++) { const f = q / n, j = Math.sin(f * Math.PI) * 4; pts.push([cx + (V[i][0] - cx) * f + (Math.random() - 0.5) * j, cy + (V[i][1] - cy) * f + (Math.random() - 0.5) * j]); }
            bolts[i] = { pts, life: 0.1 + 0.12 * Math.random() }; node[i] = 1;
          }
        }
      },
      draw(g, s) {
        if (!T) return; if (!img) img = g.createImageData(W, H);
        const D = img.data, seed = 2 + 5 * Math.min(1, s), cr = 3 + 5 * e, reach = 6 + 13 * e;
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const p = (y * W + x) * 4; if (!inside(x, y)) { D[p + 3] = 0; continue; }
          const dx = x - cx, dy = (y - cy) * 1.12, r = Math.hypot(dx, dy), ca = r ? dx / r : 0, sa = r ? dy / r : 0;
          const rest = 0.3 * Math.exp(-r * r / (2 * seed * seed));
          const n1 = gaNoise(ca * 2.5 + 11 + gaNoise(r * 0.2 - t, ca * 2) * 0.9, sa * 2.5 + r * 0.2 - t * 1.3), n2 = gaNoise(ca * 5 - 7, sa * 5 + r * 0.33 - t * 2.1);
          const ridge = Math.pow(1 - Math.abs(2 * n1 - 1), 5) * 1.5 + Math.pow(1 - Math.abs(2 * n2 - 1), 7) * 0.7;
          const raw = e * (1.1 * Math.exp(-r * r / (2 * cr * cr)) + ridge * Math.exp(-r / reach) * 1.15) + rest * (1 - e), v = Math.max(rest, raw / (1 + 0.75 * raw) * 1.25);
          const q = v * 3.6 + (GA_BAYER[(y & 3) * 4 + (x & 3)] - 0.5) * 0.9, c = q >= 3.3 ? T[3] : q >= 2.3 ? T[2] : q >= 1.3 ? T[1] : q >= 0.45 ? T[0] : well;
          const rim = !inside(x - 1, y) || !inside(x + 1, y) || !inside(x, y + 1) || !inside(x, y - 1);
          if (rim) { const lit = Math.min(1, e * 0.9 + v * 0.5), rc = lit > 0.75 ? T[2] : lit > 0.4 ? T[1] : lit > 0.15 ? T[0] : [74, 63, 56]; D[p] = rc[0]; D[p + 1] = rc[1]; D[p + 2] = rc[2]; }
          else { D[p] = c[0]; D[p + 1] = c[1]; D[p + 2] = c[2]; }
          D[p + 3] = 255; }
        const dot = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= W || y >= H || !inside(x, y)) return; const p = (y * W + x) * 4; D[p] = c[0]; D[p + 1] = c[1]; D[p + 2] = c[2]; D[p + 3] = 255; };
        for (let i = 0; i < 3; i++) { const b = bolts[i];
          if (b) for (let q = 0; q < b.pts.length - 1; q++) for (let f = 0; f < 1; f += 0.25) dot(b.pts[q][0] + (b.pts[q + 1][0] - b.pts[q][0]) * f, b.pts[q][1] + (b.pts[q + 1][1] - b.pts[q][1]) * f, T[3]);
          if (node[i] > 0.1) for (const [ox, oy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) dot(V[i][0] + ox, V[i][1] + oy, node[i] > 0.5 ? T[3] : T[2]); }
        g.putImageData(img, 0, 0);
      } };
  }
  // A works' firebox: a mouth with a back wall set behind it, the fire on a bed of coals inside,
  // lighting the walls from within and rolling out under the lintel when it reaches the top.
  // Drawn into the opening the icons thread's picture already has, at whatever size that is.
  function gaFire() {
    let W = 0, H = 0, heat = null, coal = null, lit = 0, T = null, hue = "";
    return {
      size(w, h) { if (w !== W || h !== H) { W = w; H = h; heat = new Float32Array(W * (H + 2)); coal = new Float32Array(W); } },
      step(lv, rt, k, dt, c) {
        if (c !== hue) { hue = c; T = gaRamp(c); }
        for (let x = 0; x < W; x++) { const edge = Math.min(1, Math.min(x, W - 1 - x) / 1.5); coal[x] = edge <= 0 ? 0 : edge * (lv > 0.03 ? (Math.random() < 0.3 + 0.5 * lv ? 0.55 + 0.45 * Math.random() : 0.25 * Math.random()) : 0.12 * Math.random()); heat[(H + 1) * W + x] = heat[H * W + x] = coal[x] * Math.min(1, 0.35 + lv); }
        const cool = 0.6 / H * 0.9 / Math.max(0.12, lv) / k;
        for (let y = H - 1; y >= 1; y--) for (let x = 0; x < W; x++) { const b = (y + 1) * W, v = (heat[b + Math.max(0, x - 1)] + heat[b + x] + heat[b + Math.min(W - 1, x + 1)] + heat[b + W + x]) / 4 - cool * Math.random() * 1.6; heat[y * W + x] = v > 0 ? v : 0; }
        for (let x = 0; x < W; x++) { let v = 0; for (let d = -2; d <= 2; d++) v += heat[W + Math.max(0, Math.min(W - 1, x + d))] * (3 - Math.abs(d)); heat[x] = Math.max(0, v / 9 - cool * 0.3 * Math.random()); }
        let sum = 0; for (let i = 0; i < W * H; i++) sum += heat[i]; lit = lit * 0.7 + 0.3 * Math.min(1, sum / (W * H * 0.32));
      },
      draw(g) {
        if (!T || !W) return; const css = a => "rgb(" + a.join(",") + ")";
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const side = x === 0 || x === W - 1, near = lit * (0.35 + 0.65 * y / H) + heat[Math.min(H - 1, y + 1) * W + x] * 0.5, b = GA_BAYER[(y & 3) * 4 + (x & 3)], v = heat[y * W + x];
          g.fillStyle = v > 0.2 ? css(v > 0.7 ? T[3] : v > 0.45 ? T[2] : T[1]) : side ? (near > 0.12 + b * 0.4 ? css(T[0]) : "#17110f") : y === 0 && heat[x] < 0.22 ? "#050303" : near > 0.3 + b * 0.5 ? css(T[0]) : "#0a0706";
          g.fillRect(x, y, 1, 1); }
      } };
  }

  // ---------- the placements ----------
  // Each returns what it found on the page now: { key, el (the bar, or what the canvas lies in),
  // lv, rt, hue } and may add: box (where in el, in CSS px), hide (an element whose own picture
  // the canvas stands in for), scale (CSS px to a cell).
  const gaPct = i => i ? Math.max(0, Math.min(1, parseFloat(i.style.width) / 100 || 0)) : 0;
  const gaSgn = (x, full) => Math.max(-1, Math.min(1, x / full));
  const gaFill = (i, fb) => { const c = i ? getComputedStyle(i).backgroundColor : ""; return c && !/rgba\(0, 0, 0, 0\)|transparent/.test(c) ? c : fb; };
  // The box of contradictions on Realm ("The contradictions you are feeding", item 883). Each of
  // its bars is read once a frame: which figure it is (the term its name explains), how full, the
  // hue the page gave it, and the way it has moved over the last year (the page's own --dir and
  // --dur). A figure under 2% is quiet and carries nothing.
  function gaFeed(pick) {   // (GA.force: the bench's stand-in levels, to look at a motif the realm in hand does not show)
    if (GA.feedAt !== GA.n.frames) { GA.feedAt = GA.n.frames; GA.feed = [];
      for (const m of document.querySelectorAll("#pane-realm .feeding .meter.juicy")) { const bar = m.querySelector(".bar"), i = bar && bar.firstElementChild, t = m.querySelector(".tt[data-t]"); if (!i || !t || !bar.clientWidth) continue;
        const term = t.dataset.t, kind = term === "hunger" ? "want" : term === "unrest" ? "unrest" : term === "strain" ? "strain" : m.querySelector('.tt[data-t="clarity"]') ? "clarity" : m.querySelector('.tt[data-t="organisation"]') ? "organisation" : "rest";
        const lv = GA.force && GA.force[kind] != null ? GA.force[kind] : GA.force && GA.force[term] != null ? GA.force[term] : gaPct(i); if (lv < 0.02) continue;
        const dir = +m.style.getPropertyValue("--dir") || 0, dur = parseFloat(m.style.getPropertyValue("--dur")) || 1.6;
        GA.feed.push({ kind, f: { key: "fd:" + m.dataset.k, el: bar, hide: i, quiet: m, lv, rt: dir * (0.25 + 0.75 * Math.max(0, Math.min(1, (1.6 - dur) / 1.2))), hue: (m.style.getPropertyValue("--col").trim() || C("orange")) + "!" } }); } }
    return GA.feed.filter(x => x.kind === pick).map(x => x.f);
  }
  const GA_PLACES = [
    // want, in the top bar: the liquid rises as want does
    { id: "want", make: gaLine, find() { const bar = document.querySelector('#ticker .res[data-fig="hunger"] > .bar'); if (!bar) return [];
        return [{ key: "want", el: bar, hide: bar.firstElementChild, quiet: bar.parentNode, lv: gaPct(bar.firstElementChild), rt: GA.want ? gaSgn(GA.want[1] - GA.want[0], 0.04) : 0, hue: gaFill(bar.firstElementChild, C("orange")) }]; } },
    // unrest, in the top bar: the bar burns, inside its own height
    { id: "unrest", make: gaBurn, find() { const bar = document.querySelector('#ticker .res[data-fig="unrest"] > .bar'); if (!bar) return [];
        return [{ key: "unrest", el: bar, hide: bar.firstElementChild, quiet: bar.parentNode, lv: gaPct(bar.firstElementChild), rt: 0, hue: C("red") }]; } },
    // the box of contradictions: want is a liquid that streams the way it has moved this year,
    { id: "feed-want", make: gaLine, find: () => gaFeed("want") },
    // unrest burns,
    { id: "feed-unrest", make: gaBurn, find: () => gaFeed("unrest") },
    // the worst strain carries plasma once its region stands at the line where a crisis can break,
    { id: "feed-strain", make: gaArc, find() { const fs = gaFeed("strain"); if (!fs.length) return fs; const R = GA.force && GA.force.near != null ? { near: GA.force.near } : strainAt(); for (const f of fs) f.rt = Math.max(0.001, R ? R.near : 0); return fs; } },
    // the exploited's clarity is a light that sharpens as it rises,
    { id: "feed-clarity", make: gaLight, find: () => gaFeed("clarity") },
    // their organisation is cells that close into ranks,
    { id: "feed-organisation", make: gaCells, find: () => gaFeed("organisation") },
    // and the rest (encirclement, caste, unsold goods, reeling) are a calm liquid that stands still
    // until the figure moves
    { id: "feed-rest", make: gaLine, find: () => gaFeed("rest") },
    // the market: a good's supply bar, as full as need is met, streaming by what is left over or short
    { id: "market", make: gaLine, find() { const s = F.seat, mk = s && s.market; if (!mk) return [];
        return [...document.querySelectorAll("#pane-realm table.goods td > .gbar")].map((bar, g) => { const m = mk[g]; if (!m || !bar.offsetParent) return null;
          return { key: "mk" + g, el: bar, hide: bar.firstElementChild, lv: gaPct(bar.firstElementChild), rt: gaSgn(m[0] + m[4] - m[1], Math.max(1, m[1]) * 0.25), hue: gaFill(bar.firstElementChild, C("aqua")) }; }).filter(Boolean); } },
    // a lever on its way: the stretch it has still to travel, streaming toward the new setting
    { id: "lever", make: gaLine, find() { return [...document.querySelectorAll(".lever[data-lever] .lvtrack")].map(tr => { const b = tr.querySelector("b"), i = tr.querySelector("i"); if (!b || !i || !tr.offsetParent || !(parseFloat(b.style.width) > 0.5)) return null;
          const l = parseFloat(b.style.left) / 100, w = parseFloat(b.style.width) / 100, fwd = Math.abs(parseFloat(i.style.left) / 100 - l) < 0.01;
          return { key: "lv:" + tr.closest(".lever").dataset.lever, el: tr, hide: b, box: [l, w], lv: 1, rt: fwd ? 0.7 : -0.7, hue: juGold() }; }).filter(Boolean); } },
    // the risk of rupture: the triangle beside its gauge
    { id: "plasma", make: gaTri, find() { const head = document.querySelector("#pane-realm .risk > .riskhead"); if (!head || !head.offsetParent) return [];
        const bar = head.querySelector(".meter .bar i"), r = (F.risks || []).find(x => F.seat && x[0] === F.seat.region), near = gaPct(bar);
        return [{ key: "tri", el: head, mark: 1, lv: r && isFinite(r[1]) ? Math.max(near, Math.min(1.5, r[1])) : near, rt: 0, hue: C("purple") }]; } },
    // the treasury's glass on Budget, in the slot the layout thread keeps for it (.jglass, with the
    // treasury in data-v and the hoard line in data-cap): as full as the treasury against that line,
    // pumped by what came in less what went out this month
    { id: "glass", make: gaGlass, find() { const slot = document.querySelector('#pane-realm .jglass[data-glass="treasury"]'); if (!slot || !slot.parentNode.offsetParent) return [];
        const v = parseFloat(slot.dataset.v), cap = parseFloat(slot.dataset.cap), cs = getComputedStyle(slot.parentNode), w = slot.parentNode.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0); if (!isFinite(v) || !(cap > 0) || w < 80) return [];
        return [{ key: "glass", el: slot, block: [Math.floor(w / 2), 46, 2], lv: Math.max(0, Math.min(1, v / cap)), rt: GA.tre ? gaSgn(GA.tre[1] - GA.tre[0], Math.max(5, cap * 0.02)) : 0, hue: juGold() }]; } },
    // (only a works that stands: the tile names its good in data-yard. A site still being built has
    // no fire to show, so a picture outside such a tile stays dark.)
    // a works with a mouth in its picture (the icons thread's data-fire, item 726): its fire burns as it makes
    { id: "fire", make: gaFire, find() { const mk = F.seat && F.seat.market; if (!mk) return [];
        return [...document.querySelectorAll("svg.pl[data-fire]")].map((svg, n) => { const r = svg.getBoundingClientRect(); if (r.width < 38) return null;   // (hidden pictures measure 0)
          const f = svg.dataset.fire.split(/\s+/).map(Number), u = r.width / 19, host = svg.parentNode, hr = host.getBoundingClientRect(), tile = svg.closest("[data-yard]"); if (!tile) return null; const g = +tile.dataset.yard, m = mk[g];
          const fuel = mk[1] ? Math.min(1, (mk[1][0] + Math.max(0, mk[1][4])) / Math.max(1, mk[1][1])) : 1, top = m ? (GA.seen["o" + g] = Math.max(GA.seen["o" + g] || 1, m[0])) : 1;
          return { key: "fire" + n + ":" + g, el: host, px: [r.left - hr.left + f[0] * u, r.top - hr.top + f[1] * u, f[2] * u, f[3] * u], scale: Math.max(1, Math.round(u / 2)), lv: (m ? (m[0] > 0 ? Math.min(1, 0.25 + 0.75 * m[0] / top) : 0) : 0.5) * fuel, rt: 0, hue: C("orange") }; }).filter(Boolean); } },
  ];

  // ---------- one loop for all of them ----------
  function gaClear(st) { if (st.cv.parentNode) st.cv.parentNode.removeChild(st.cv); for (const e of st.marked) e.classList.remove("jug-on", "jug-hide", "jug-quiet"); st.marked = []; }
  function gaFrame(now) {
    GA.raf = 0;
    const k = juK(), on = k > 0 && !still && !document.hidden && started && F && F.seat && !F.seat.over;
    if (!on) { for (const st of GA.st.values()) gaClear(st); GA.st.clear(); if (k > 0 && !still) GA.raf = requestAnimationFrame(gaFrame); return; }
    const dt = Math.min(0.1, (now - (GA.last || now)) / 1000); GA.last = now; GA.acc += dt; GA.n.frames++;
    let steps = 0; while (GA.acc >= 1 / 12 && steps < 3) { GA.acc -= 1 / 12; steps++; }
    const run = !!timer, live = new Set();
    // want's flow: this month's figure against last month's
    if (tickNow) { const key = F.y * 12 + F.mo; if (!GA.want || GA.want[3] !== world) GA.want = [tickNow.hunger, tickNow.hunger, key, world]; else if (GA.want[2] !== key) GA.want = [GA.want[1], tickNow.hunger, key, world]; }
    if (F.seat) { const key = F.y * 12 + F.mo, t = F.seat.treasury; if (!GA.tre || GA.tre[3] !== world) GA.tre = [t, t, key, world]; else if (GA.tre[2] !== key) GA.tre = [GA.tre[1], t, key, world]; }
    for (const pl of GA_PLACES) { if (GA.off.has(pl.id)) continue; let found; try { found = pl.find(); } catch (e) { found = []; }
      for (const f of found) { live.add(f.key);
        let st = GA.st.get(f.key); if (!st) { const cv = document.createElement("canvas"); cv.className = "jug"; cv.setAttribute("aria-hidden", "true"); st = { cv, g: cv.getContext("2d"), m: pl.make(), marked: [], id: pl.id }; GA.st.set(f.key, st); }
        const cv = st.cv, m = st.m;
        if (cv.parentNode !== f.el) { for (const e of st.marked) e.classList.remove("jug-on", "jug-hide", "jug-quiet"); st.marked = [f.el]; f.el.classList.add("jug-on"); if (f.hide) { f.hide.classList.add("jug-hide"); st.marked.push(f.hide); } if (f.quiet) { f.quiet.classList.add("jug-quiet"); st.marked.push(f.quiet); }
          if (f.mark) { cv.classList.add("jug-mark"); f.el.insertBefore(cv, f.el.firstChild); } else { if (f.block) cv.classList.add("jug-block"); f.el.appendChild(cv); } }
        let w, h;
        if (f.mark) { w = m.w; h = m.h; }
        else if (f.block) { w = f.block[0]; h = f.block[1]; cv.style.width = w * f.block[2] + "px"; cv.style.height = h * f.block[2] + "px"; }
        else if (f.px) { const sc = f.scale || 1; w = Math.max(2, Math.round(f.px[2] / sc)); h = Math.max(2, Math.round(f.px[3] / sc)); cv.style.cssText = "left:" + f.px[0].toFixed(1) + "px;top:" + f.px[1].toFixed(1) + "px;width:" + f.px[2].toFixed(1) + "px;height:" + f.px[3].toFixed(1) + "px;right:auto;bottom:auto"; }
        else { const cw = f.el.clientWidth, ch = f.el.clientHeight, cell = f.cell || 1; w = Math.max(2, Math.round(cw * (f.box ? f.box[1] : 1) / cell)); h = Math.max(2, Math.round(ch / cell)); cv.style.left = f.box ? (f.box[0] * 100).toFixed(2) + "%" : "0"; cv.style.width = f.box ? (f.box[1] * 100).toFixed(2) + "%" : "100%"; }
        if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
        m.size(w, h);
        const rt = run ? f.rt : 0;
        if (pl.make === gaTri) { m.step(f.lv, run, k, dt, f.hue); m.draw(st.g, f.lv); }
        else if (m.smooth) { m.step(f.lv, rt, k, dt, f.hue); m.draw(st.g, f.lv, rt, k); }
        else { if (run) for (let i = 0; i < steps; i++) m.step(f.lv, rt, k, dt, f.hue); if (steps || !st.drawn) { if (!st.drawn && !run) m.step(f.lv, 0, k, dt, f.hue); m.draw(st.g, f.lv, rt, k); st.drawn = true; } }
      } }
    for (const [key, st] of GA.st) if (!live.has(key)) { gaClear(st); GA.st.delete(key); }
    gaLevels();
    GA.raf = requestAnimationFrame(gaFrame);
  }
  const gaRun = () => { if (!GA.raf) GA.raf = requestAnimationFrame(gaFrame); };

  // ---------- the shine wipe: once, on a completion ----------
  // A band of light crosses a plate one time and is gone. Wider and a little brighter for more.
  // It is laid on plates and tiles, never across a figure someone is reading, and never on hover.
  function gaWipe(el, mag) {
    const k = juK(); if (!el || !k || still || !el.animate || el.querySelector(":scope > .jug-shine")) return false;
    mag = Math.max(0.25, Math.min(1, mag));
    const s = document.createElement("i"); s.className = "jug-shine"; s.setAttribute("aria-hidden", "true"); s.style.width = Math.round(16 + 26 * mag) + "%";
    el.classList.add("jug-wipe"); el.appendChild(s); GA.n.wipes++;
    const a = s.animate([{ transform: "translateX(-140%) skewX(-20deg)", opacity: 0.42 * mag * k }, { transform: "translateX(700%) skewX(-20deg)", opacity: 0.42 * mag * k }], { duration: Math.round(560 + 420 * mag), easing: "cubic-bezier(.3,.1,.3,1)" });
    const done = () => { s.remove(); el.classList.remove("jug-wipe"); }; a.onfinish = done; a.oncancel = done;
    return true;
  }
  // a year closes: the card's title plate, by how far the product moved
  const gaShowYear = showYear; showYear = function (a, b, rec) { gaShowYear(a, b, rec); try { if (!GA.off.has("year")) gaWipe($("lvup").querySelector(".plate"), Math.abs(b.output - a.output) / Math.max(1, Math.abs(a.output)) / 0.1); } catch (e) {} };
  // a works raised: its Build tile, when the level it shows has risen since it was last seen
  function gaLevels() {
    if (GA.off.has("works")) return;
    if (GA.lvW !== world) { GA.lvW = world; GA.lv.clear(); }
    for (const t of document.querySelectorAll(".ytile[data-yard]")) { if (!t.offsetParent) continue; const y = t.querySelector(".ylv"), n = y ? parseInt(y.textContent, 10) : NaN; if (!isFinite(n)) continue;
      const was = GA.lv.get(t.dataset.yard); GA.lv.set(t.dataset.yard, n); if (was != null && n > was) gaWipe(t, 0.5 + 0.25 * (n - was)); }
  }
  // (the loop starts with the game and with the Effects row, and stops itself when Effects is Off)
  const gaRender = render; render = function () { const r = gaRender.apply(this, arguments); try { gaRun(); } catch (e) {} return r; };
  const gaView = viewCard; viewCard = function () { const r = gaView.apply(this, arguments); try { gaRun(); } catch (e) {} return r; };
  window.__strata.gauges = () => ({ live: [...GA.st].map(([key, st]) => ({ key, id: st.id, w: st.cv.width, h: st.cv.height, on: !!st.cv.parentNode })), off: [...GA.off], running: !!GA.raf, charge: GA.st.get("tri") ? GA.st.get("tri").m.charge() : null, ...GA.n });
  window.__strata.gaugesSet = (id, on) => { if (on) GA.off.delete(id); else GA.off.add(id); gaRun(); };
  if (BENCH) window.__strata.gaugesForce = o => { GA.force = o || null; };
  // (item 1090) for the page tests: the interface at a size, and a top bar as full as a reign can make it
  if (BENCH) window.__strata.uiSize = u => { VIEW.uis = u; viewApply(); fit(); };
  if (BENCH) window.__strata.topGreat = () => {
    const own = realmTotals;
    realmTotals = () => Object.assign(own(), { treasury: 1284300, line: 1482211, output: 12486627, pop: 11126359, hunger: 1, unrest: 0.98, tools: 1338.35, food: 118.4, regions: 38 });
    F.wars = [{ mine: 1, a: [0], b: [1], score: 0, sup: [[50, []], [50, []]], dead: [0, 0], fronts: [], lines: [], allies: [], friends: [], age: 1, since: 81 }].concat(F.wars || []); F.upkeep = 1212;
    renderTicker();
  };
  if (BENCH) window.__strata.gaugeWipe = (sel, mag) => gaWipe(document.querySelector(sel), mag);
