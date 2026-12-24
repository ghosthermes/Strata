  // ---------- the cutting tools (item 940) ----------
  // Ghosthermes, 24 Dec: the woodcuts "could be done in way better graceful pixel art dither and
  // cross hatching and more". Thesis: more scenes. Counter: every scene was one even ruling at
  // one pitch, 240 dots wide and stretched by 1.8 on a common card, so the rows came out uneven
  // and shimmered, and anything standing before them was a black clump. Synthesis: a block cut at
  // the size it is shown (420 by 180, a dot a pixel), painted back to front in tones, and only
  // then ruled. The ruling is whole-number slopes, so every line steps evenly; a line thickens
  // and thins with the tone, breaks into dashes between two thicknesses, and takes a second line
  // across it in the dark. Shapes have a lit side: an edge that faces the light is left as paper
  // and the others as ink, which is what parts one dark coat from the next.
  const WB_W = 420, WB_H = 180, WB_N = WB_W * WB_H;
  // The rulings: [a, b, pitch, the ruling that crosses it]. A line is where a*x + b*y repeats.
  const WC_RULE = { h: [0, 1, 4, "u2"], v: [1, 0, 4, "d2"], d: [1, 1, 5, "u"], u: [1, -1, 5, "d"], d2: [1, 2, 8, "u"], u2: [1, -2, 8, "d"], s: [2, 1, 8, "u"], z: [2, -1, 8, "d"], d3: [1, 3, 11, "z"], u3: [1, -3, 11, "s"], hh: [0, 1, 3, "u"], vv: [1, 0, 3, "u2"] };
  const WC_RID = ["dot", "flat"].concat(Object.keys(WC_RULE)), WC_R = WC_RID.map(k => WC_RULE[k] || null);
  // in a ruling of pitch p, the order its dots go dark in: outward from the middle of the line
  const wcOrder = p => { const o = new Array(p); let c = p >> 1; for (let k = 0; k < p; k++) { c += k % 2 ? k : -k; o[((c % p) + p) % p] = k; } return o; };
  // a tone near a whole number of dots is cut clean; only between two thicknesses does a line break into dashes
  const wcSnap = (d, p) => { const n = Math.floor(d * p), f = d * p - n; return (n + (f < 0.28 ? 0 : f > 0.72 ? 1 : (f - 0.28) / 0.44)) / p; };
  const WC_ORD = WC_R.map(r => r && wcOrder(r[2])), WC_JIT = [0, 0.5, 0.75, 0.25];
  const WC_BAYER = (() => { let m = [[0]]; for (let n = 1; n < 8; n *= 2) { const q = []; for (let y = 0; y < n * 2; y++) { q.push([]); for (let x = 0; x < n * 2; x++) q[y].push(4 * m[y % n][x % n] + (y < n ? (x < n ? 0 : 2) : (x < n ? 3 : 1))); } m = q; } return m.map(r => r.map(v => (v + 0.5) / 64)); })();
  const wcMod = (a, n) => ((a % n) + n) % n, wcClamp = (v, a, b) => v < a ? a : v > b ? b : v;
  // is the dot (x, y) ink, where d in 1 of the ruling r should be?
  function wcInked(r, x, y, d) {
    const R = WC_R[r]; if (!R) return r ? d > 0.5 : d > WC_BAYER[y & 7][x & 7];
    const n = R[0] * x + R[1] * y, p = R[2], line = Math.floor(n / p), along = R[1] ? x : y;
    return (WC_ORD[r][wcMod(n, p)] + WC_JIT[wcMod(along + 2 * line, 4)]) / p < wcSnap(d, p) - 1e-9;
  }
  // A block to paint on. Every tool takes a tone (0 ink, 1 paper; over the pigment, 0 ink, 1 the
  // pigment, 2 paper) or a function of the dot giving one, a ruling by name, and pig = 1 for the pigment.
  class WcBlock {
    constructor() { this.t = new Float32Array(WB_N).fill(1); this.r = new Uint8Array(WB_N); this.p = new Uint8Array(WB_N); this.id = new Uint16Array(WB_N); this.at = 0; this.box = [WB_W, WB_H, 0, 0]; this.clip = null; }
    dot(x, y, t, r, p) {
      if (x < 0 || y < 0 || x >= WB_W || y >= WB_H || (this.clip && !this.clip(x, y))) return;
      const o = y * WB_W + x, b = this.box; this.t[o] = t; this.r[o] = r; this.p[o] = p; this.id[o] = this.at;
      if (x < b[0]) b[0] = x; if (y < b[1]) b[1] = y; if (x > b[2]) b[2] = x; if (y > b[3]) b[3] = y;
    }
    run(y, x0, x1, tone, r, p) { const f = typeof tone === "function"; for (let x = Math.max(0, Math.ceil(x0 - 0.5)); x < x1 - 0.5 + 1e-6 && x < WB_W; x++) this.dot(x, y, f ? tone(x, y) : tone, r, p); }
    // the shape begun here is one thing: edge() below knows its dots from its neighbours'
    begin() { this.at++; this.box = [WB_W, WB_H, 0, 0]; return this; }
    rect(x0, y0, x1, y1, tone, rule = "flat", p = 0) { const r = WC_RID.indexOf(rule); for (let y = Math.max(0, Math.round(y0)); y < Math.min(WB_H, Math.round(y1)); y++) this.run(y, x0, x1, tone, r, p); return this; }
    poly(pts, tone, rule = "flat", p = 0) {
      const r = WC_RID.indexOf(rule), ys = pts.map(q => q[1]);
      for (let y = Math.max(0, Math.floor(Math.min(...ys))); y <= Math.min(WB_H - 1, Math.ceil(Math.max(...ys))); y++) {
        const cy = y + 0.5, xs = [];
        for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length]; if ((ay <= cy) !== (by <= cy)) xs.push(ax + (cy - ay) / (by - ay) * (bx - ax)); }
        xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) this.run(y, xs[k], xs[k + 1], tone, r, p);
      }
      return this;
    }
    // an ellipse; a tone function here is also given where the dot is on it, -1 to 1 each way
    ell(cx, cy, rx, ry, tone, rule = "flat", p = 0) {
      const r = WC_RID.indexOf(rule), f = typeof tone === "function";
      for (let y = Math.max(0, Math.floor(cy - ry)); y <= Math.min(WB_H - 1, cy + ry); y++) for (let x = Math.max(0, Math.floor(cx - rx)); x <= Math.min(WB_W - 1, cx + rx); x++) {
        const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry; if (u * u + v * v <= 1) this.dot(x, y, f ? tone(x, y, u, v) : tone, r, p);
      }
      return this;
    }
    // a line w thick, tapering to w1
    line(x0, y0, x1, y1, w = 1, tone = 0, rule = "flat", p = 0, w1 = w) {
      if (w <= 1 && w1 <= 1) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))), r = WC_RID.indexOf(rule); for (let k = 0; k <= n; k++) { const x = Math.round(x0 + (x1 - x0) * k / n), y = Math.round(y0 + (y1 - y0) * k / n); this.dot(x, y, typeof tone === "function" ? tone(x, y) : tone, r, p); } return this; }
      const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / l / 2, ny = (x1 - x0) / l / 2;
      return this.poly([[x0 + nx * w, y0 + ny * w], [x1 + nx * w1, y1 + ny * w1], [x1 - nx * w1, y1 - ny * w1], [x0 - nx * w, y0 - ny * w]], tone, rule, p);
    }
    // change the tones already there: f(tone, x, y) gives the new one
    wash(x0, y0, x1, y1, f) { for (let y = Math.max(0, y0 | 0); y < Math.min(WB_H, y1); y++) for (let x = Math.max(0, x0 | 0); x < Math.min(WB_W, x1); x++) { const o = y * WB_W + x; if (this.clip && !this.clip(x, y)) continue; this.t[o] = f(this.t[o], x, y); } return this; }
    // cut round the shape just drawn: where its edge faces the light (lx, ly) it takes the tone
    // `lit`, elsewhere `dark`; null leaves the edge as it is
    edge(lx, ly, lit = 1, dark = 0) {
      const [x0, y0, x1, y1] = this.box, me = this.at, id = this.id, set = [];
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const o = y * WB_W + x; if (id[o] !== me) continue;
        const l = x > 0 && id[o - 1] !== me, r = x < WB_W - 1 && id[o + 1] !== me, u = y > 0 && id[o - WB_W] !== me, d = y < WB_H - 1 && id[o + WB_W] !== me;
        if (!(l || r || u || d)) continue;
        const face = ((r ? 1 : 0) - (l ? 1 : 0)) * lx + ((d ? 1 : 0) - (u ? 1 : 0)) * ly, v = face > 0.3 ? lit : dark; if (v !== null) set.push(o, v);
      }
      for (let k = 0; k < set.length; k += 2) { this.t[set[k]] = set[k + 1]; this.r[set[k]] = 1; if (set[k + 1] === 1) this.p[set[k]] = 0; }
      return this;
    }
    // leave a line of paper (or cut one of ink) just outside the shape
    halo(tone = 1, w = 1) {
      const [x0, y0, x1, y1] = this.box, me = this.at;
      for (let k = 0; k < w; k++) { const set = []; for (let y = Math.max(0, y0 - w); y <= Math.min(WB_H - 1, y1 + w); y++) for (let x = Math.max(0, x0 - w); x <= Math.min(WB_W - 1, x1 + w); x++) { const o = y * WB_W + x, id = this.id; if (id[o] === me) continue; if ((x > 0 && id[o - 1] === me) || (x < WB_W - 1 && id[o + 1] === me) || (y > 0 && id[o - WB_W] === me) || (y < WB_H - 1 && id[o + WB_W] === me)) set.push(o); } for (const o of set) { this.t[o] = tone; this.r[o] = 1; this.p[o] = 0; if (w > 1) this.id[o] = me; } }
      return this;
    }
    // rule the block: which dots are ink, which paper, which pigment (0, 1, 2)
    print() {
      const out = new Uint8Array(WB_N);
      for (let y = 0, o = 0; y < WB_H; y++) for (let x = 0; x < WB_W; x++, o++) {
        let t = this.t[o], over = 1; const r = this.r[o];
        if (this.p[o]) { over = 2; if (t > 1) { out[o] = wcInked(r, x, y, 2 - t) ? 2 : 1; continue; } }
        const d = 1 - t; let ink;
        if (d <= 0.02) ink = false; else if (d >= (r < 2 ? 0.97 : 0.88)) ink = true;
        else if (r < 2 || d <= 0.5) ink = wcInked(r, x, y, d);
        else ink = wcInked(r, x, y, 0.5 + (d - 0.5) * 0.35) || wcInked(WC_RID.indexOf(WC_R[r][3]), x, y, 1 - (1 - d) / (0.5 - (d - 0.5) * 0.35));
        out[o] = ink ? 0 : over;
      }
      return out;
    }
  }
  // ---- figures ----
  // Everyone is drawn at a head's radius s, from the head's middle (x, y). `lx` is the side the
  // light comes from (-1 left, 1 right). Coats, hats and builds are dealt by the seed.
  const WC_HATS = ["cap", "bare", "scarf", "brim", "bun", "bare", "cap"];
  const wcLook = rnd => ({ hat: WC_HATS[Math.floor(rnd() * WC_HATS.length)], coat: rnd() < 0.25 ? 0.5 : rnd() * 0.1, build: 0.92 + rnd() * 0.18, lean: (rnd() - 0.5) * 0.5, rule: rnd() < 0.5 ? "z" : "s" });
  // head and shoulders from behind, down to `drop` radii below the head
  function wcBack(B, x, y, s, k, lx = -1, drop = 4.5) {
    const w = 2.1 * s * k.build, hx = x + k.lean * s * 0.5, lamb = (u, v) => u * lx * 0.75 - v * 0.55;
    B.begin().poly([[x - 0.55 * s, y + 0.75 * s], [x + 0.55 * s, y + 0.75 * s], [x + 0.62 * s, y + 1.25 * s], [x + w * 0.75, y + 1.6 * s], [x + w * 0.96, y + 2.3 * s], [x + w * 1.02, y + drop * s], [x - w * 1.02, y + drop * s], [x - w * 0.96, y + 2.3 * s], [x - w * 0.75, y + 1.6 * s], [x - 0.62 * s, y + 1.25 * s]],
      px => wcClamp(k.coat + 0.6 * Math.max(0, (px - x) / w * lx - 0.25), 0, 1), k.rule).edge(lx, -0.7).halo(0);
    // the coat's middle seam
    if (s > 6) B.line(x, y + 1.7 * s, x, y + drop * s, 1, 0);
    B.begin();
    if (k.hat === "scarf") B.ell(hx, y + 0.1 * s, s * 1.02, s * 1.12, (px, py, u, v) => 0.62 + 0.45 * lamb(u, v), "u").poly([[hx - 0.75 * s, y + 0.7 * s], [hx + 0.75 * s, y + 0.7 * s], [hx + 0.2 * s, y + 1.7 * s], [hx - 0.3 * s, y + 1.6 * s]], 0.6, "u");
    else B.ell(hx, y, s * 0.9, s, (px, py, u, v) => v > 0.62 ? 0.75 : 0.02 + 0.4 * Math.max(0, lamb(u, v) - 0.35), "d");
    if (k.hat === "bun") B.ell(hx, y - 0.75 * s, s * 0.45, s * 0.42, 0.05);
    if (k.hat === "cap") B.ell(hx, y - 0.42 * s, s * 1.12, s * 0.62, (px, py, u, v) => 0.28 + 0.9 * lamb(u, v), "h");
    if (k.hat === "brim") B.rect(hx - 1.5 * s, y - 0.35 * s, hx + 1.5 * s, y - 0.35 * s + Math.max(1.5, s * 0.25), 0.05).poly([[hx - 0.85 * s, y - 0.3 * s], [hx - 0.75 * s, y - 1.15 * s], [hx + 0.75 * s, y - 1.15 * s], [hx + 0.85 * s, y - 0.3 * s]], px => 0.15 + 0.5 * Math.max(0, (px - hx) / s * lx), "v");
    B.edge(lx, -0.7).halo(0);
  }
  // an arm put up from the shoulder on side d (-1 left, 1 right), the hand open at the top
  function wcArm(B, x, y, s, d, k, lx = -1, up = 1, out = 1.55) {
    const sx = x + d * out * s * k.build, sy = y + 2 * s, ex = sx + d * 0.35 * s, ey = y - 0.4 * s * up, hx = ex - d * (0.1 + 0.5 * k.lean) * s, hy = y - 2.9 * s * up;
    B.begin().line(sx, sy, ex, ey, 1.25 * s, k.coat, k.rule, 0, 1 * s).line(ex, ey + 0.3 * s, hx, hy, 1 * s, k.coat, k.rule, 0, 0.8 * s).edge(lx, -0.5).halo(0);
    B.begin().line(hx, hy + 0.2 * s, hx, hy - 0.35 * s, 0.75 * s, 0.95).ell(hx, hy - 0.75 * s, Math.max(1.5, 0.52 * s), Math.max(1.8, 0.7 * s), 1);
    if (s > 5) { B.line(hx + d * 0.4 * s, hy - 0.5 * s, hx + d * 0.75 * s, hy - 1 * s, 1.5, 1); for (const f of [-0.34, -0.1, 0.14, 0.36]) B.line(hx + f * s, hy - 0.8 * s, hx + f * s * 1.15, hy - (1.75 - Math.abs(f)) * s, 1, 1); }
    B.halo(0);
  }
  // the arm of the person at `p` ([x, y, s]) put up where it hides none of the `heads`
  function wcArmClear(B, p, heads, k, rnd, lx = -1) {
    const [x, y, s] = p, side = rnd() < 0.5 ? -1 : 1, reach = 0.8 + rnd() * 0.25; let best = null, least = 1e9;
    for (const up of [reach, 0.7, 0.55]) for (const d of [side, -side]) for (const out of [1.55, 1.25, 1.85]) {
      const ax = x + d * (out * k.build + 0.25) * s, top = y - (2.9 * up + 1.6) * s;
      let hit = 0; for (const [hx, hy, hs] of heads) if (hy + hs > top && hy - hs < y + 2 * s && !(hx === x && hy === y)) hit += Math.max(0, hs + 0.75 * s - Math.abs(hx - ax));
      if (hit < least) { least = hit; best = [d, up, out]; } if (!hit) break;
    }
    wcArm(B, x, y, s, best[0], k, lx, best[1], best[2]);
  }
  // someone seated and facing us: head, hair or hat, collar, coat; cut off below by the table
  function wcFacing(B, x, y, s, k, lx = -1, drop = 4) {
    const w = 2 * s * k.build, hx = x + k.lean * s * 0.4;
    B.begin().poly([[x - 0.6 * s, y + 0.9 * s], [x + 0.6 * s, y + 0.9 * s], [x + w * 0.8, y + 1.55 * s], [x + w, y + 2.4 * s], [x + w * 1.05, y + drop * s], [x - w * 1.05, y + drop * s], [x - w, y + 2.4 * s], [x - w * 0.8, y + 1.55 * s]], px => wcClamp(k.coat + 0.35 * Math.max(0, (px - x) / w * lx), 0, 1), k.rule).edge(lx, -0.6);
    B.poly([[x - 0.5 * s, y + 0.95 * s], [x + 0.5 * s, y + 0.95 * s], [x, y + 2.3 * s]], 1).line(x, y + 1.3 * s, x, y + 2.2 * s, 1, 0);
    B.begin().ell(hx, y, s * 0.82, s, (px, py, u) => u * lx > -0.55 ? 1 : 0.3, "h").edge(lx, -0.4, null, 0);
    if (k.hat === "scarf") B.ell(hx, y - 0.45 * s, s * 0.95, s * 0.6, 0.6, "u");
    else if (k.hat === "cap" || k.hat === "brim") B.ell(hx, y - 0.62 * s, s * 0.95, s * 0.5, 0.12).rect(hx - s, y - 0.45 * s, hx + s, y - 0.2 * s, 0);
    else B.ell(hx, y - 0.72 * s, s * 0.9, s * 0.42, 0.04).line(hx - s * 0.8, y - 0.6 * s, hx - s * 0.8, y + (k.hat === "bun" ? 0.6 : 0) * s, 1, 0).line(hx + s * 0.75, y - 0.6 * s, hx + s * 0.75, y + (k.hat === "bun" ? 0.6 : 0) * s, 1, 0);
    if (s >= 4) { const e = Math.max(1, Math.round(0.32 * s)); B.dot(Math.round(hx) - e, Math.round(y + 0.1 * s), 0, 1, 0); B.dot(Math.round(hx) + e, Math.round(y + 0.1 * s), 0, 1, 0); B.line(hx - 0.25 * s, y + 0.55 * s, hx + 0.25 * s, y + 0.55 * s, 1, 0); }
  }
  // cloth hung or flown between two poles' tops: a strip of the pigment with folds cut in it
  function wcCloth(B, x0, y0, x1, y1, o = {}) {
    const sag = o.sag || 0, wave = o.wave || 0, n = o.folds || 5, ph = o.ph || 0, top = x => { const u = (x - x0) / (x1 - x0); return y0 + sag * 4 * u * (1 - u) + wave * Math.sin(u * 6.3 + ph) * u; };
    B.begin();
    for (let x = Math.round(x0); x < x1; x++) { const a = Math.round(top(x)), h = (y1 - y0) + (o.hem ? Math.sin(x * 0.45) * o.hem : 0), u = (x - x0) / (x1 - x0), f = Math.sin(u * n * 6.283 + ph) * 0.5 + Math.sin(u * n * 2.6 + ph * 2) * 0.35; for (let y = a; y < a + h; y++) B.dot(x, y, wcClamp(1 + f * 0.62 - 0.25 * (y - a) / h * (f < 0 ? 1.4 : 0.2), 0.25, 1.75), WC_RID.indexOf(o.rule || "s"), 1); }
    return B.edge(0, 1, 0, 0);
  }
  // ---- the scenes ----
  // Each takes the block, the event's figures (d) and a seeded random, and paints back to front.
  const WC_CUTS = {
    // The hall (item 781, recut as item 940): a congress seen from the back benches. Of twenty
    // heads, d.bench sit on the benches (the assemblies' weight), either side of the aisle, and
    // d.table at the table on the dais (the caste's). d.up: the benches' hands are raised, where
    // the assemblies would carry a crisis. The councils' banner hangs over the table, and the
    // light from the tall windows falls on the floor of the hall, kept clear for you.
    hall(B, d, rnd) {
      const vx = 210, vy = 66, bl = 96, br = 324, ceil = 14, fl = 104;
      // the back wall, darker toward the corners, and the boards of the floor running to it
      B.rect(0, 0, WB_W, WB_H, 0.3, "v");
      B.rect(bl, ceil, br, fl, (x, y) => 0.6 - 0.32 * Math.pow(Math.abs(x - vx) / 114, 1.6) - 0.16 * (1 - (y - ceil) / 90), "hh");
      B.poly([[bl, fl], [br, fl], [560, WB_H], [-140, WB_H]], (x, y) => { const u = (x - vx) / (y - vy), pool = Math.exp(-u * u * 7); return wcClamp(0.76 - 0.13 * Math.abs(u) + 0.4 * pool, 0, 1); }, "h");
      for (const u of [-1.9, -1.1, -0.42, 0.42, 1.1, 1.9]) B.line(vx + u * (fl - vy), fl, vx + u * (WB_H - vy), WB_H, 1, 0);
      // the side walls: the left with its tall windows, the right taking their light
      const wall = (side, f, rule) => B.poly(side < 0 ? [[0, -70], [bl, ceil], [bl, fl], [0, 156]] : [[WB_W, -70], [br, ceil], [br, fl], [WB_W, 156]], f, rule);
      wall(-1, (x, y) => 0.1 + 0.16 * (x / bl), "s"); wall(1, (x, y) => 0.5 - 0.22 * (x - br) / 96, "z");
      const at = (x, v) => { const q = (vx - x) / (vx - bl); return vy + v * q; };             // a height on the left wall
      for (const [a, b] of [[4, 30], [42, 60], [69, 82]]) {
        B.begin().poly([[a, at(a, -44)], [(a + b) / 2, at((a + b) / 2, -50)], [b, at(b, -44)], [b, at(b, 6)], [a, at(a, 6)]], 1).edge(1, 1, 0, 0);
        for (const v of [-34, -22, -10]) B.line(a, at(a, v), b, at(b, v), 1, 0);
        B.line((a + b) / 2, at((a + b) / 2, -50), (a + b) / 2, at((a + b) / 2, 6), 1, 0);
      }
      for (const [a, b] of [[338, 351], [360, 378], [390, 416]]) { const m = x => vy + (x - vx) / (br - vx); B.poly([[a, vy + (a - vx) / 114 * -44], [b, vy + (b - vx) / 114 * -44], [b, vy + (b - vx) / 114 * 6], [a, vy + (a - vx) / 114 * 6]], 0.3, "vv"); }
      // the roof: beams coming toward us
      B.poly([[bl, ceil], [br, ceil], [560, -60], [-140, -60]], 0.1, "h");
      for (const y of [1, 7]) B.rect(0, y, WB_W, y + 2, 0.55, "h");
      B.rect(bl, ceil - 1, br, ceil + 1, 0); B.line(bl, ceil, bl, fl, 1, 0); B.line(br, ceil, br, fl, 1, 0);
      // the light falling from the windows across the wall and floor
      B.clip = (x, y) => x > 34;
      B.wash(34, 14, 330, 150, (t, x, y) => { let g = 0; for (const c of [22, 66, 104]) { const u = (x - c - (y - 10) * 1.25); if (u > 0 && u < 24) g = Math.max(g, 0.42 * (1 - (x - 34) / 400) * Math.min(1, u / 3, (24 - u) / 3)); } return Math.min(1, t + g); });
      B.clip = null;
      // the banner over the table
      B.line(134, 21, 286, 21, 2, 0); wcCloth(B, 138, 22, 282, 47, { sag: 2, folds: 6, hem: 1.2, ph: 0.6 });
      B.begin().poly([[210, 28], [219, 43], [201, 43]], 2, "flat", 1).edge(0, 0, 0, 0); B.poly([[210, 33], [214.5, 40.5], [205.5, 40.5]], 1, "flat", 1);
      // the dais, those at the table, the table with its cloth and papers
      B.begin().poly([[118, 96], [302, 96], [318, 110], [102, 110]], 0.75, "h").rect(102, 110, 318, 116, 0.12, "vv").edge(0, -1);
      const n = d.table, gap = Math.min(24, 160 / n), sit = Array.from({ length: n }, (_, k) => vx + (k - (n - 1) / 2) * gap);
      for (const x of sit) { B.begin().rect(x - 5, 77, x + 5, 96, 0.05).edge(-1, -1, 0.9, 0); wcFacing(B, x, 74, 5, Object.assign(wcLook(rnd), { coat: 0.04 }), -1, 4.6); }
      const tl = vx - Math.max(46, n * gap / 2 + 14), tr = 2 * vx - tl;
      B.begin().poly([[tl + 4, 90], [tr - 4, 90], [tr, 95], [tl, 95]], 1).rect(tl, 95, tr, 109, (x, y) => 0.12 + 0.3 * Math.pow(Math.abs(Math.sin((x - tl) * 0.17)), 2), "vv").edge(-1, -1, 1, 0);
      for (const x of sit) B.poly([[x - 6, 91], [x + 3, 91], [x + 4, 94], [x - 6, 94]], 1).line(x - 6, 94, x + 4, 94, 1, 0).line(x + 5, 91, x + 5, 94, 1, 0);
      // the benches: the far row and the near one, filled from the aisle outward
      const far = Math.ceil(d.bench / 2), rows = [[far, 117, 5.4, 25, 0], [d.bench - far, 149, 8.2, 37, 0.35]];
      const seated = rows.map(([m, y, s, ais, off]) => {
        const left = Math.ceil(m / 2), out = [];
        for (const side of [-1, 1]) { const c = side < 0 ? left : m - left, step = Math.min(s * 5.6, (208 - ais - s * 2) / Math.max(1, c)); for (let k = 0; k < c; k++) out.push([vx + side * (ais + s * 2.3 + (k + off) * step + (rnd() - 0.5) * s * 0.6), y + (rnd() - 0.5) * s * 0.6, s, wcLook(rnd)]); }
        return out;
      }), all = seated.flat();
      for (const [j, [, y, s, ais]] of rows.entries()) {
        if (d.up) for (const p of seated[j]) wcArmClear(B, p, all, p[3], rnd);
        for (const [x, yy, , look] of seated[j]) wcBack(B, x, yy, s, look);
        // the bench's back, which they sit before
        for (const side of [-1, 1]) { const a = vx + side * ais, b = side < 0 ? -2 : WB_W + 2, top = y + s * 2.7; B.begin().rect(Math.min(a, b), top, Math.max(a, b), top + s * 0.5, 0.9).rect(Math.min(a, b), top + s * 0.5, Math.max(a, b), top + s * 1.7, 0.03).rect(a - (side < 0 ? s * 0.5 : 0), top - 1, a + (side < 0 ? 0 : s * 0.5), top + s * 2.4, 0.1).edge(-1, -1, 1, 0); }
      }
    },
  };
