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
  // Someone standing, from a head at (x, y) of radius s down to feet 8.6 s below. turn 0: seen from
  // behind; -1 or 1: seen from the side, facing that way. o.arms: "bag", "book", "fold".
  function wcStand(B, x, y, s, k, lx = -1, turn = 0, o = {}) {
    const w = (turn ? 1.45 : 1.9) * s * k.build, hem = k.hat === "scarf" || k.hat === "bun" ? 7.6 : 5.6, foot = y + 8.6 * s, hx = x + turn * 0.25 * s + (turn ? 0 : k.lean * s * 0.4);
    const lamb = (u, v) => u * lx * 0.75 - v * 0.5, cloth = px => wcClamp(k.coat + 0.75 * Math.max(0, (px - x) / w * lx - 0.2), 0, 1);
    // legs, or a skirt's hem
    B.begin(); for (const d of [-1, 1]) B.line(x + d * 0.5 * s, y + 5 * s, x + d * (turn ? 0.8 : 0.6) * s, foot, Math.max(1.6, 0.85 * s), 0.05, "flat").line(x + d * (turn ? 0.8 : 0.6) * s - 0.3 * s, foot, x + d * (turn ? 0.8 : 0.6) * s + (turn || d) * 0.8 * s, foot, Math.max(1, 0.4 * s), 0);
    B.edge(lx, -0.3, s > 4 ? 1 : null, 0);
    B.begin().poly([[x - 0.5 * s, y + 0.8 * s], [x + 0.5 * s, y + 0.8 * s], [x + w * 0.8, y + 1.5 * s], [x + w, y + 2.3 * s], [x + w * 0.86, y + 4 * s], [x + w * (hem > 6 ? 1.15 : 0.98), y + hem * s], [x - w * (hem > 6 ? 1.15 : 0.98), y + hem * s], [x - w * 0.86, y + 4 * s], [x - w, y + 2.3 * s], [x - w * 0.8, y + 1.5 * s]], cloth, k.rule).edge(lx, -0.6).halo(0);
    if (turn) {
      const ex = x + turn * (o.arms === "bag" ? 0.2 : 0.5) * s, ey = y + 3.7 * s, hx2 = x + turn * (o.arms === "bag" ? 0.3 : 1.7) * s, hy = y + (o.arms === "bag" ? 5.2 : 3.4) * s;
      B.line(x - turn * 0.1 * s, y + 2 * s, ex, ey, Math.max(1, 0.2 * s), 1).line(ex, ey, hx2, hy, Math.max(1, 0.2 * s), 1);
      if (o.arms === "book") B.begin().rect(hx2 - 0.5 * s, hy - 1.1 * s, hx2 + 0.6 * s, hy + 0.3 * s, 1).edge(0, 0, 0, 0);
      if (o.arms === "bag") B.begin().ell(hx2, hy + 1.2 * s, 1.05 * s, 1.15 * s, (px, py, u, v) => 0.55 + 0.5 * lamb(u, v), "d").edge(0, 0, 0, 0);
    } else if (s > 4) B.line(x, y + 2 * s, x, y + hem * s, 1, k.coat > 0.3 ? 0 : 0.35);
    B.begin();
    if (turn) {
      B.ell(hx, y, s * 0.88, s, 1).poly([[hx + turn * 0.6 * s, y - 0.2 * s], [hx + turn * 1.25 * s, y + 0.25 * s], [hx + turn * 0.6 * s, y + 0.45 * s]], 1);
      if (lx !== turn) B.ell(hx, y, s * 0.88, s, (px, py, u) => u * turn > 0.1 ? 0.6 : 0.3, "h");
      if (k.hat === "scarf") B.ell(hx - turn * 0.25 * s, y - 0.05 * s, s * 0.95, s * 1.1, (px, py, u, v) => u * turn > 0.55 && v > -0.4 ? 1 : 0.62 + 0.45 * lamb(u, v), "u").poly([[hx - 0.6 * s, y + 0.7 * s], [hx + 0.6 * s, y + 0.8 * s], [hx - turn * 0.9 * s, y + 2 * s]], 0.6, "u");
      else B.ell(hx - turn * 0.3 * s, y - 0.25 * s, s * 0.8, s * 0.85, 0.03);
    } else if (k.hat === "scarf") B.ell(hx, y + 0.1 * s, s * 1.02, s * 1.12, (px, py, u, v) => 0.62 + 0.45 * lamb(u, v), "u").poly([[hx - 0.75 * s, y + 0.7 * s], [hx + 0.75 * s, y + 0.7 * s], [hx, y + 1.9 * s]], 0.6, "u");
    else B.ell(hx, y, s * 0.9, s, (px, py, u, v) => v > 0.62 ? 0.8 : 0.02, "flat");
    if (k.hat === "bun") B.ell(hx - turn * 0.8 * s, y - 0.5 * s, s * 0.45, s * 0.45, 0.03);
    if (k.hat === "cap") { B.ell(hx - turn * 0.1 * s, y - 0.5 * s, s * 1.1, s * 0.58, (px, py, u, v) => 0.28 + 0.9 * lamb(u, v), "h"); if (turn) B.rect(turn > 0 ? hx + 0.4 * s : hx - 1.5 * s, y - 0.35 * s, turn > 0 ? hx + 1.5 * s : hx - 0.4 * s, y - 0.35 * s + Math.max(1, 0.25 * s), 0); }
    if (k.hat === "brim") B.rect(hx - 1.5 * s, y - 0.4 * s, hx + 1.5 * s, y - 0.4 * s + Math.max(1.4, s * 0.25), 0.03).poly([[hx - 0.85 * s, y - 0.35 * s], [hx - 0.75 * s, y - 1.2 * s], [hx + 0.75 * s, y - 1.2 * s], [hx + 0.85 * s, y - 0.35 * s]], px => 0.12 + 0.6 * Math.max(0, (px - hx) / s * lx), "v");
    B.edge(lx, -0.7).halo(0);
  }
  // the shadow someone standing throws on the ground
  const wcShade = (B, x, foot, s, lx) => B.wash(x - 9 * s, foot - 1.2 * s, x + 9 * s, foot + 1.2 * s, (t, px, py) => { const u = (px - x) * -lx / s, v = (py - foot) / s - u * 0.05; return u > -1.2 && u < 7 && Math.abs(v) < 0.75 - u * 0.05 ? t * 0.35 : t; });
  // n people between x0 and x1 in as many ranks as it takes for every head to be seen; the last
  // rank stands at y. Gives [x, y, s, look], back ranks first.
  function wcRanks(n, x0, x1, y, s, rnd) {
    const fit = Math.max(1, Math.floor((x1 - x0) / (3.5 * s))), ranks = Math.min(3, Math.ceil(n / fit)), out = []; let left = n;
    for (let r = 0; r < ranks; r++) { const m = Math.ceil(left / (ranks - r)), q = s * (1 - 0.1 * (ranks - 1 - r)), step = Math.min((x1 - x0) / m, 6 * s); left -= m; const from = (x0 + x1) / 2 - step * (m - 1) / 2; for (let j = 0; j < m; j++) out.push([from + (j + (r % 2 ? 0.25 : -0.25) * (ranks > 1 ? 1 : 0)) * step + (rnd() - 0.5) * step * 0.18, y - (ranks - 1 - r) * 2.7 * s + (rnd() - 0.5) * s * 0.5, q, wcLook(rnd)]); }
    return out;
  }
  // ---- sky, smoke, works ----
  // A ruled sky down to y1, `top` its tone overhead and `low` at the skyline; clouds [x, y, w] are
  // left as paper above and shaded below; a sun [x, y, r] throws rays
  function wcSky(B, y1, top, low, o = {}) {
    const sun = o.sun, rays = o.rays || 0, ph = o.ph || 0;
    B.begin().rect(0, 0, WB_W, y1, (x, y) => { let t = top + (low - top) * Math.pow(y / y1, 1.3); if (sun) { const a = Math.atan2(y - sun[1], x - sun[0]), r = Math.hypot(x - sun[0], y - sun[1]); t += rays * Math.sin(a * 22 + ph) * wcClamp((r - sun[2]) / 40, 0, 1) + 0.5 * Math.exp(-(r - sun[2]) / 26); } return wcClamp(t, 0, 1); }, o.rule || "hh");
    if (sun) B.begin().ell(sun[0], sun[1], sun[2], sun[2], 1);
    for (const [cx, cy, w] of o.clouds || []) {
      const lobes = [[-0.7, 0.05, 0.34, 0.5], [-0.3, -0.25, 0.4, 0.85], [0.15, -0.4, 0.42, 1], [0.55, -0.08, 0.36, 0.65], [0.9, 0.12, 0.25, 0.35]];
      B.begin(); B.clip = (x, y) => y < cy + 1;
      for (const [a, b, r, h] of lobes) B.ell(cx + a * w, cy + b * w * 0.22, r * w, h * w * 0.26, (x, y, u, v) => wcClamp(1.02 - 0.55 * Math.max(0, v + 0.35) - 0.25 * Math.max(0, u * -(o.lx || -1)), o.dim || 0.3, 1), "h");
      B.clip = null;
    }
  }
  // smoke from (x, y), drifting `dx` a puff and swelling from r
  function wcSmoke(B, x, y, n, dx, dy, r, grow, rnd, lx = -1, deep = 0) {
    const puffs = Array.from({ length: n }, (_, k) => [x + dx * k + (rnd() - 0.5) * r, y + dy * k * (1 - k / n * 0.4) + (rnd() - 0.5) * r * 0.8, r + grow * k]);
    for (const [px, py, q] of puffs.reverse()) B.begin().ell(px, py, q, q * 0.8, (a, b, u, v) => wcClamp(0.5 - deep + 0.6 * (u * lx * 0.6 - v * 0.75), 0, 1), "d").edge(lx, -1, 1, null);
  }
  // a chimney standing on y1, its mouth at y0
  const wcChimney = (B, x, y0, y1, w, lx = -1, base = 0.12) => B.begin().poly([[x - w * 0.4, y0], [x + w * 0.4, y0], [x + w * 0.5, y1], [x - w * 0.5, y1]], (px, py) => wcClamp(base + 0.75 * Math.max(0, (px - x) / w * 2 * lx - 0.1) - ((py - y0) % 14 < 1 ? 0.2 : 0), 0, 1), "h").rect(x - w * 0.55, y0 - 1, x + w * 0.55, y0 + 2, 0.1).edge(lx, 0, 1, 0);
  // Someone standing and facing us, drawn on the body seen from behind: a face, a collar, an apron
  function wcStandFacing(B, x, y, s, k, lx = -1, o = {}) {
    wcStand(B, x, y, s, k, lx, 0);
    const hx = x + k.lean * s * 0.4;
    if (o.apron) B.begin().poly([[x - 0.75 * s, y + 2.5 * s], [x + 0.75 * s, y + 2.5 * s], [x + 1.1 * s, y + 5.9 * s], [x - 1.1 * s, y + 5.9 * s]], 0.92, "v").edge(0, 0, 0, 0);
    B.poly([[x - 0.5 * s, y + 0.95 * s], [x + 0.5 * s, y + 0.95 * s], [x, y + 2.1 * s]], 1);
    B.ell(hx, y + 0.12 * s, s * 0.7, s * 0.82, (px, py, u) => u * lx > -0.45 ? 1 : 0.35, "h");
    if (k.hat === "bare" || k.hat === "bun") B.ell(hx, y - 0.68 * s, s * 0.8, s * 0.4, 0);
    else if (k.hat !== "scarf") B.rect(hx - s, y - 0.42 * s, hx + s, y - 0.12 * s, 0);
    if (s >= 4) { const e = Math.max(1, Math.round(0.3 * s)); B.dot(Math.round(hx) - e, Math.round(y + 0.12 * s), 0, 1, 0); B.dot(Math.round(hx) + e, Math.round(y + 0.12 * s), 0, 1, 0); if (s > 5) B.line(hx - 0.2 * s, y + 0.6 * s, hx + 0.2 * s, y + 0.6 * s, 1, 0); }
    if (o.apron) B.line(x - 1.3 * s, y + 2.6 * s, x - 0.1 * s, y + 3.5 * s, Math.max(1, 0.5 * s), 0).line(x + 1.3 * s, y + 2.6 * s, x + 0.1 * s, y + 3.5 * s, Math.max(1, 0.5 * s), 0).line(x - 0.7 * s, y + 3.35 * s, x + 0.7 * s, y + 3.45 * s, 1, 0.9);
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
    // A bank run (item 660, recut as 941): the queue at the shut doors. d.owed what the works owe,
    // in years of their product (a column on the bank for each tenth or part of one, two to
    // twelve), d.people the region's people and d.head people a head drawn (the queue), d.level
    // the works' level (chimneys, cold: no window lit, no smoke). A low sky, and no sun.
    run(B, d, rnd) {
      const cols = Math.max(2, Math.min(12, Math.ceil(d.owed * 10 - 1e-9))), heads = Math.max(2, Math.min(26, Math.round(d.people / d.head)));
      const pitch = cols > 9 ? 17 : 20, bw = cols * pitch + 28, bL = 14, bR = bL + bw, near = Math.ceil(cols / 2), mid = bL + 14 + near * pitch, crown = (bL + bR) / 2, gy = 118, cap = 44, rise = wcClamp(bw / 6.5, 12, 26);
      wcSky(B, 122, 0.12, 0.72, { rule: "h", clouds: [[330, 34, 62], [214, 22, 44], [400, 56, 40]], dim: 0.35 });
      // the works across the square, cold
      const wx = Math.max(bR + 16, 252), ch = Math.max(1, Math.min(6, d.level)), step = Math.min(26, (408 - wx - 16) / ch);
      for (let k = 0; k < ch; k++) wcChimney(B, wx + 14 + k * step, 44 + Math.round(rnd() * 14), 104, 8, -1, 0.05);
      for (let x = wx; x < 412; x += 30) B.begin().poly([[x, 98], [x, 84], [x + 26, 96], [x + 30, 96], [x + 30, 118], [x, 118]], 0).edge(-1, -1, 1, 0);
      B.begin().rect(wx - 2, 97, 420, 119, (x, y) => 0.66, "hh").edge(-1, -1, 1, 0); for (let x = wx + 5; x < 414; x += 11) B.rect(x, 102, x + 6, 110, 0).line(x + 2, 104, x + 4, 102, 1, 1);
      // the square: setts, lighter where the open sky falls on them
      B.begin().rect(0, 118, WB_W, WB_H, (x, y) => wcClamp(0.5 + 0.42 * (y - 118) / 62 - 0.12 * Math.abs(x - 230) / 200, 0, 1), "h");
      for (let k = 0, y = 122; y < WB_H; k++, y += 3 + k * 1.1) { const g = 7 + k * 2.6; for (let x = (k % 2) * g / 2 - 5; x < WB_W; x += g) B.line(x + (y - 118) * (x - 210) / 260, y, x + (y - 116 + k) * (x - 210) / 260, y + 2 + k * 0.7, 1, 0); }
      // the bank: its shaded porch, the doors, a column for each tenth owed
      B.begin().rect(bL + 2, cap, bR - 2, gy, 0.02);
      B.begin().rect(mid - 11, gy - 48, mid + 11, gy, 0.95, "v", 1).edge(0, 0, 0, 0).line(mid, gy - 48, mid, gy, 1, 0);
      for (const s of [-1, 1]) for (const y of [gy - 43, gy - 20]) B.rect(mid + s * 5.5 - 3.5, y, mid + s * 5.5 + 3.5, y + 15, 0.55, "v", 1);
      B.begin().rect(mid - 14, gy - 26, mid + 14, gy - 22, 1).edge(0, 0, 0, 0).begin().rect(mid - 5, gy - 38, mid + 5, gy - 29, 1).edge(0, 0, 0, 0).line(mid - 3, gy - 35, mid + 3, gy - 35, 1, 0).line(mid - 3, gy - 33, mid + 2, gy - 33, 1, 0);
      for (let k = 0; k < cols; k++) {
        const x = bL + 5 + (k + 0.5) * pitch + (k < near ? 0 : 18), w = 4.6;
        B.begin().poly([[x - w * 0.86, cap + 5], [x + w * 0.86, cap + 5], [x + w, gy - 3], [x - w, gy - 3]], px => { const u = (px + 0.5 - x) / w; return u < -0.75 ? 0.6 : u < 0.05 ? 1 : 0.75 - u * 0.75; }, "vv").edge(0, 0, 0, 0);
        B.begin().rect(x - w - 2, cap, x + w + 2, cap + 5, (px, py) => py < cap + 2 ? 1 : px < x ? 0.8 : 0.3, "h").rect(x - w - 1.5, gy - 3, x + w + 1.5, gy, px => px < x ? 1 : 0.4, "h").edge(1, 1, 0, 0);
      }
      B.begin().rect(bL - 3, cap - 9, bR + 3, cap, (x, y) => y < cap - 6 ? 1 : 0.62, "h").edge(1, 1, 0, 0);
      B.begin().poly([[bL - 7, cap - 9], [bR + 7, cap - 9], [crown, cap - 9 - rise]], 1).edge(0, 0, 0, 0);
      B.begin().poly([[bL + 7, cap - 11.5], [bR - 7, cap - 11.5], [crown, cap - 5.5 - rise]], x => x < crown ? 0.42 : 0.2, "d");
      B.begin().ell(crown, cap - 11 - rise * 0.32, rise * 0.24, rise * 0.24, 1).edge(0, 0, 0, 0);
      for (let k = 0; k < 4; k++) B.begin().rect(bL - 4 - k * 3, gy + k * 3, bR + 4 + k * 3, gy + 3 + k * 3, (x, y) => (y - gy) % 3 < 1.5 ? 1 : 0.25, "h");
      // the queue, from the doors out across the square and toward us; each one is `head` people
      const line = []; let x = mid + 4; const grow = 1 / Math.max(9, heads - 1), room = 402 - x; let need = 0;
      for (let k = 0; k < heads; k++) need += 3.1 * (3.7 + 3.5 * Math.pow(k * grow, 1.2)); const sq = Math.min(1.25, room / need);
      for (let k = 0; k < heads; k++) { const s = 3.7 + 3.5 * Math.pow(k * grow, 1.2); x += 3.1 * s * sq / 2; line.push([x, 130 + 44 * Math.pow((x - mid) / room, 1.1) - 8.6 * s + (rnd() - 0.5) * 2, s]); x += 3.1 * s * sq / 2; }
      const looks = line.map(() => [wcLook(rnd), ["bag", "book", "fold", "book"][Math.floor(rnd() * 4)]]);
      for (const [px, py, s] of line) wcShade(B, px, py + 8.7 * s, s, -1);
      line.forEach(([px, py, s], k) => wcStand(B, px, py, s, looks[k][0], -1, -1, { arms: looks[k][1] }));
    },
    // A trust (item 661, recut as 942): ten works on the skyline, d.conc of them (in tenths) under
    // one house's roof, laid in the pigment and joined wall to wall, lit and smoking; the rest
    // stand apart under their own, dark. Before them, behind the house's railing, the season's
    // flour in sacks under the same mark, and outside it a head for every d.head of the d.hungry.
    trust(B, d, rnd) {
      const held = Math.max(1, Math.min(10, Math.round(d.conc * 10))), heads = Math.max(0, Math.min(24, Math.round(d.hungry / d.head)));
      const x0 = 10, pitch = 40, top = 56, gy = 96, hx = x0 + held * pitch;
      wcSky(B, 98, 0.3, 0.95, { rule: "h", clouds: [[330, 26, 46]] });
      // the smoke of the works the house holds, one drift over the town
      for (let k = held - 1; k >= 0; k--) wcSmoke(B, x0 + k * pitch + 30, 24 + (k % 3) * 4, 7, 11, -3.4, 3, 1.5, rnd, -1, 0.12);
      for (let k = 0; k < 10; k++) {
        const x = x0 + k * pitch, mine = k < held, h = mine ? 0 : Math.round(rnd() * 6);
        wcChimney(B, x + 30, mine ? 26 + (k % 3) * 4 : 44 + h, 80, mine ? 7 : 5, -1, mine ? 0.1 : 0.2);
        if (mine) continue;
        B.begin().rect(x + 5, 74 + h, x + 35, gy, 0.6, "hh").edge(-1, -1, 1, 0);
        B.begin().poly([[x + 2, 74 + h], [x + 20, 62 + h], [x + 38, 74 + h]], px => px < x + 20 ? 0.45 : 0.1, "d").edge(-1, -1, 1, 0);
        for (const w of [9, 18, 27]) B.rect(x + w, 79 + h, x + w + 5, 86 + h, 0).line(x + w, 79 + h, x + w + 4, 85 + h, 1, 1).line(x + w + 4, 79 + h, x + w, 85 + h, 1, 1);   // boarded
      }
      B.begin().rect(x0, 70, hx, gy, 0);
      for (let x = x0 + 4; x < hx - 6; x += 10) B.rect(x, 75, x + 7, 86, 1).rect(x + 1, 74, x + 6, 75, 1).line(x, 79, x + 6, 79, 1, 0).line(x + 3, 74, x + 3, 85, 1, 0).line(x, 90, x + 6, 90, 1, 0.6, "h");
      for (let k = 0; k < held; k++) { const x = x0 + k * pitch; for (const q of [0, 20]) B.begin().poly([[x + q, 66], [x + q, 54], [x + q + 20, 66]], (px, py) => wcClamp(1.5 - (px - x - q) / 20, 0.5, 1.5), "z", 1).edge(-1, -1, 0, 0); }
      B.begin().rect(x0 - 3, 65, hx + 3, 72, (x, y) => y < 67 ? 2 : 0.85, "h", 1).edge(0, 0, 0, 0);
      // the ground, running back
      B.begin().rect(0, gy, WB_W, WB_H, (x, y) => wcClamp(0.95 - 0.42 * (y - gy) / 84, 0, 1), "h");
      for (const [x, y, w] of [[150, 104, 60], [260, 110, 90], [60, 107, 40], [370, 104, 40]]) B.line(x, y, x + w, y, 1, 0.2);
      // the flour: sacks in courses, each with the house's band
      const sack = (x, y, s) => { B.begin().poly([[x - 0.35 * s, y - 1.55 * s], [x + 0.35 * s, y - 1.55 * s], [x + 0.25 * s, y - 1.1 * s], [x - 0.25 * s, y - 1.1 * s]], 0.8).ell(x, y, s * 1.08, s * 1.15, (px, py, u, v) => wcClamp(1.05 - 0.62 * Math.max(0, u + 0.15) - 0.42 * Math.max(0, v), 0, 1), "s").rect(x - 1.05 * s, y - 0.12 * s, x + 1.05 * s, y + 0.42 * s, (px) => { const u = (px - x) / s; return Math.abs(u) > Math.sqrt(1.1) ? 0 : 1.25 - 0.6 * Math.max(0, u); }, "s", 1).edge(-1, -1, 1, 0).halo(0).line(x - 0.45 * s, y - 1.12 * s, x + 0.45 * s, y - 1.12 * s, 1, 0); };
      wcShade(B, 118, 160, 9, -1);
      for (const [n, y, s] of [[3, 122, 8.6], [4, 137, 9.2], [5, 153, 10]]) for (let k = 0; k < n; k++) sack(74 + (k - (n - 1) / 2) * s * 2.15 + (rnd() - 0.5), y, s);
      // the hungry, outside
      const crowd = wcRanks(heads, 168, 414, 146, heads > 12 ? 6.4 : 7.6, rnd);
      for (const [x, y, s] of crowd) wcShade(B, x, y + 8.7 * s, s, -1);
      for (const [x, y, s, k] of crowd) wcStand(B, x, y, s, k, -1, rnd() < 0.3 ? -1 : 0, { arms: "bag" });
      // the railing between them
      for (let x = 8; x < 152; x += 12) B.begin().line(x, 145, x, 178, 1.8, 0).poly([[x - 2.5, 146], [x, 138], [x + 2.5, 146]], 0).halo(1);
      B.begin().rect(0, 150, 158, 152, 0).rect(0, 170, 158, 172, 0).rect(153, 130, 161, 180, 0.05).rect(151, 126, 163, 131, 0.05).edge(-1, -1, null, 0).halo(1);
    },
    // A strike (item 460, recut as 943): the crowd before the works, seen from its back ranks.
    // d.out strikers, d.head people a head drawn, d.level the works' largest level (its
    // chimneys), d.lit the share of hands still at work (lit windows, smoking chimneys). d.risen
    // when it has become a rising: night, the works on fire, the banner raised high.
    strike(B, d, rnd) {
      const heads = Math.max(2, Math.min(30, Math.round(d.out / d.head))), n = Math.max(1, Math.min(6, d.level)), up = d.risen, lx = up ? 1 : -1;
      const wl = 408 - Math.max(150, 96 + n * 27), wr = 408, top = 66, gy = 116, cx = Array.from({ length: n }, (_, k) => wl + 24 + k * ((wr - wl - 44) / Math.max(1, n - 1 || 1))), ct = cx.map(() => 18 + Math.round(rnd() * 14));
      if (up) {
        const fx = (wl + wr) / 2;                                                                 // the glow the fire throws on a black sky
        B.begin().rect(0, 0, WB_W, gy, (x, y) => wcClamp(1.15 - Math.hypot((x - fx) / 1.7, y - 74) / 92 + 0.1 * Math.sin(Math.atan2(y - 80, x - fx) * 26), 0, 1), "u2");
        for (let k = 0; k < 26; k++) { const x = rnd() * 190, y = 4 + rnd() * 84; B.dot(Math.round(x), Math.round(y), 1, 1, 0); if (k % 6 === 0) B.line(x - 1, y, x + 1, y, 1, 1).line(x, y - 1, x, y + 1, 1, 1); }
        wcSmoke(B, wl + 30, 52, 9, 6, -5, 9, 2.6, rnd, 1, 0.28); wcSmoke(B, wr - 60, 50, 7, 8, -6, 8, 2.4, rnd, -1, 0.28);
      } else wcSky(B, gy, 0.34, 0.8, { rule: "h", sun: [wl - 34, 92, 15], rays: 0.16, clouds: [[70, 30, 52], [168, 18, 34]] });
      // the town, low on the skyline
      B.begin(); for (let x = 0; x < wl; ) { const w = 12 + rnd() * 16, h = 7 + rnd() * 11; B.poly([[x, gy], [x, gy - h], [x + w / 2, gy - h - 5], [x + w, gy - h], [x + w, gy]], up ? 0 : 0.42, "v"); x += w; } B.edge(lx, -1, up ? null : 1, 0);
      // the works
      cx.forEach((x, k) => { if (!up && (k + 0.5) / n < d.lit) wcSmoke(B, x, ct[k] - 3, 6, 9, -2.6, 3.5, 1.5, rnd, -1, 0); });
      cx.forEach((x, k) => wcChimney(B, x, ct[k], 80, 11, lx, up ? 0 : 0.06));
      const bays = Math.round((wr - wl) / 26), bay = (wr - wl) / bays, win = [];
      for (let k = 0; k < bays; k++) B.begin().poly([[wl + k * bay, top + 1], [wl + k * bay, top - 11], [wl + (k + 1) * bay, top + 1]], up ? 0 : x => 0.55 - 0.4 * ((x - wl) % bay) / bay, "z").edge(lx, -1, 1, 0);
      B.begin().rect(wl, top, wr, gy, 0).edge(lx, -1, 1, 0).rect(wl, 90, wr, 92, up ? 0.4 : 0.75, "h");
      for (const y of [72, 97]) for (let k = 0; k < bays; k++) for (const q of [0.14, 0.56]) win.push([wl + (k + q) * bay, y]);
      const order = win.map((_, k) => [rnd(), k]).sort((a, b) => a[0] - b[0]), on = Math.round(win.length * d.lit), lit = new Set(order.slice(0, on).map(o => o[1]));
      win.forEach(([x, y], k) => { const w = bay * 0.3, fire = up && y < 90 && !lit.has(k) && (k * 7) % 3 > 0; B.begin().rect(x, y, x + w, y + 13, lit.has(k) ? 1 : 0).rect(x + 1, y - 1, x + w - 1, y, lit.has(k) ? 1 : 0); if (lit.has(k)) B.line(x + w / 2, y, x + w / 2, y + 12, 1, 0).line(x, y + 5, x + w, y + 5, 1, 0); else if (!fire) B.line(x, y - 1, x + w, y - 1, 1, up ? 0.35 : 0.8, "h"); if (fire) B.begin().poly([[x - 1, y + 13], [x - 2, y + 3], [x + 1, y + 5], [x + w / 2, y - 14 - rnd() * 7], [x + w * 0.8, y + 2], [x + w + 3, y - 3], [x + w + 1, y + 13]], (px, py) => py > y + 5 ? 2 : 1.35, "s", 1).edge(0, 0, 0, 0); });
      if (up) for (const [x, w, h] of [[wl + 38, 20, 40], [(wl + wr) / 2 + 12, 26, 48], [wr - 44, 18, 34]]) {   // and through its roof
        const lean = 5, flame = (q, t) => B.poly([[x - w * q, 68], [x - w * 0.95 * q, 68 - h * 0.35 * q], [x - w * 0.55 * q, 68 - h * 0.28 * q], [x - w * 0.35 * q + lean, 68 - h * 0.8 * q], [x + lean, 68 - h * 0.5 * q], [x + w * 0.2 * q + lean * 2, 68 - h * q], [x + w * 0.55 * q + lean, 68 - h * 0.45 * q], [x + w * 0.9 * q + lean, 68 - h * 0.6 * q], [x + w * q, 68]], t, "z", 1);
        B.begin(); flame(1, (px, py) => 0.55 + 0.6 * (py - 68 + h) / h); B.edge(0, 0, 0, 0); flame(0.62, 1.6); flame(0.34, 2);
      }
      // the yard, lit from the works' side in a rising
      B.begin().rect(0, gy, WB_W, WB_H, (x, y) => up ? wcClamp(0.75 - Math.abs(x - 290) / 380 - (y - gy) / 130, 0, 1) : wcClamp(0.92 - (y - gy) / 110, 0, 1), up ? "u2" : "h");
      // the crowd, and the banner two of them carry
      const crowd = wcRanks(heads, 6, 414, heads > 20 ? 158 : heads > 10 ? 154 : 145, heads > 20 ? 7 : heads > 10 ? 8 : 9.5, rnd), front = crowd[0][1], bL = 34, bR = 142, bT = up ? 26 : 48;
      for (const px of [bL, bR]) B.begin().line(px, bT - 5, px + (px < 80 ? 4 : -4), 172, 3, 0.95).halo(0);
      wcCloth(B, bL + 1, bT, bR, bT + 34, { sag: 5, wave: up ? 3 : 1.5, folds: 4, ph: rnd() * 6, hem: 0.8 });
      const all = crowd.map(p => p.slice(0, 3));
      for (const p of crowd) {
        if (up && rnd() < 0.6 || !up && rnd() < 0.18) wcArmClear(B, p, all, p[3], rnd, lx);
        wcBack(B, p[0], p[1], p[2], p[3], lx, 6);
      }
    },
    // An overturning (item 460, recut as 944): the crowd at the seat, the old order's statue
    // pulled off its plinth, the new order's banner down the front of the gate in its own colour.
    // d.crowd the people risen, d.head people a head drawn.
    overturn(B, d, rnd) {
      const heads = Math.max(3, Math.min(30, Math.round(d.crowd / d.head))), gy = 112, vx = 168;
      wcSky(B, gy, 0.42, 0.62, { rule: "hh", sun: [vx, 66, 30], rays: 0.3, ph: rnd() * 6 });
      // the seat of the realm: a dome, a porch, two wings
      const wing = (a, b) => { B.begin().rect(a, 66, b, gy, (x, y) => x < vx ? 0.72 : 0.62, "hh").rect(a - 2, 63, b + 2, 67, 1).edge(-1, -1, 1, 0); for (let x = a + 6; x < b - 6; x += 13) for (const y of [73, 92]) B.begin().rect(x, y, x + 6, y + 11, 0).halo(1).line(x + 3, y, x + 3, y + 10, 1, 0.5, "h"); };
      wing(52, 118); wing(218, 284);
      B.begin().rect(136, 36, 200, 50, x => 0.95 - 0.7 * (x - 136) / 64, "vv").edge(-1, -1, 1, 0);
      for (let x = 141; x < 198; x += 8) B.rect(x, 39, x + 3, 48, 0);
      B.begin(); B.clip = (x, y) => y < 37; B.ell(vx, 37, 30, 25, (x, y, u, v) => wcClamp(0.62 - 0.75 * u - 0.25 * (v + 0.5) + 0.16 * Math.sin(Math.asin(wcClamp(u / Math.sqrt(1.001 - v * v), -1, 1)) * 9), 0.05, 1), "z").edge(-1, -1, 1, 0); B.clip = null;
      B.begin().rect(164, 7, 172, 14, 0.8, "vv").poly([[163, 8], [168, 1], [173, 8]], 0).edge(-1, -1, 1, 0);
      B.begin().rect(116, 58, 220, gy, 0);
      for (let k = 0; k < 6; k++) { const x = 124 + k * 17.6, w = 4.5; B.begin().rect(x - w, 64, x + w, gy - 3, px => { const u = (px + 0.5 - x) / w; return u < 0.1 ? 1 : 0.7 - u * 0.7; }, "vv").rect(x - w - 1.5, 60, x + w + 1.5, 64, 0.85).edge(0, 0, 0, 0); }
      B.begin().rect(112, 54, 224, 60, (x, y) => y < 56 ? 1 : 0.6, "h").edge(0, 0, 0, 0).begin().poly([[108, 54], [228, 54], [vx, 34]], 1).edge(0, 0, 0, 0).begin().poly([[122, 51.5], [214, 51.5], [vx, 38]], x => x < vx ? 0.5 : 0.22, "d");
      for (let k = 0; k < 3; k++) B.begin().rect(110 - k * 5, gy - 2 + k * 3, 226 + k * 5, gy + 1 + k * 3, (x, y) => (y - gy + 2) % 3 < 2 ? 1 : 0, "h");
      // the square
      B.begin().rect(0, gy + 7, WB_W, WB_H, (x, y) => wcClamp(0.98 - (y - gy) / 100 - Math.abs(x - vx) / 900, 0, 1), "h"); B.rect(0, gy, 98, gy + 7, 0.8, "h").rect(238, gy, WB_W, gy + 7, 0.8, "h");
      // the new banner, down the front of the gate
      B.begin(); for (let x = 146; x < 190; x++) { const f = Math.sin((x - 146) * 0.42) * 0.45 + Math.sin((x - 146) * 0.17 + 1) * 0.25, end = 101 + (x < vx ? 1 : -1) * ((x - vx) / 3) + 5; for (let y = 47; y < end; y++) B.dot(x, y, wcClamp(1.08 + f - 0.1 * (y - 47) / 50, 0.3, 1.7), WC_RID.indexOf("s"), 1); }
      B.edge(0, 0, 0, 0).begin().rect(142, 45, 194, 48, 1).edge(0, 0, 0, 0);
      B.begin().poly([[168, 60], [179, 79], [157, 79]], 2, "flat", 1).edge(0, 0, 0, 0); B.poly([[168, 66.5], [173.5, 76], [162.5, 76]], 1, "flat", 1);
      // the plinth, and the statue coming off it on two ropes
      B.begin().rect(322, 92, 366, 128, x => x < 334 ? 1 : 0.5 - 0.3 * (x - 334) / 32, "vv").rect(317, 87, 371, 93, x => x < 340 ? 1 : 0.5, "h").rect(314, 126, 374, 132, x => x < 340 ? 1 : 0.4, "h").edge(-1, -1, 1, 0).halo(0);
      wcShade(B, 350, 134, 8, -1);
      const a = -0.72, ox = 330, oy = 87, at = (x, y) => [ox + x * Math.cos(a) - y * Math.sin(a), oy + x * Math.sin(a) + y * Math.cos(a)], body = (pts, t, r = "s") => B.poly(pts.map(p => at(...p)), t, r), stone = (x, y) => wcClamp(1.12 - (x - ox + (y - oy) * 0.95 + 40) / 34, 0.12, 1);
      B.begin(); body([[-4, 0], [22, 0], [21, -5], [-3, -5]], 0.9);
      body([[-3, -5], [21, -5], [17, -26], [19, -46], [11, -51], [5, -51], [-1, -46], [2, -26]], stone); body([[17, -44], [21, -46], [30, -62], [27, -65]], 0.7); body([[0, -45], [-6, -30], [-1, -22], [3, -26], [0, -31], [4, -40]], 0.95);
      const h = at(8, -58); B.ell(h[0], h[1], 6, 6.6, (x, y, u) => u < 0.1 ? 1 : 0.4, "d"); body([[2, -62], [14, -62], [16, -70], [11.5, -66], [8, -71], [4.5, -66], [0, -70]], 0.95); B.edge(-1, -0.6, 1, 0).halo(0);
      B.line(...at(6, -28), ...at(12, -8), 1, 0).line(...at(10, -40), ...at(8, -14), 1, 0).line(...at(14, -36), ...at(17, -10), 1, 0);
      const crowd = wcRanks(heads, 8, 412, heads > 20 ? 159 : heads > 10 ? 156 : 150, heads > 20 ? 7 : heads > 10 ? 8 : 9, rnd), all = crowd.map(p => p.slice(0, 3));
      const neck = at(8, -50), pull = [[214, 142], [246, 150]]; for (const [px, py] of pull) for (const q of [-1, 0, 1]) { let bx = neck[0], by = neck[1]; for (let k = 1; k <= 12; k++) { const u = k / 12, x = neck[0] + (px - neck[0]) * u, y = neck[1] + (py - neck[1]) * u + 10 * u * (1 - u); B.line(bx, by + q, x, y + q, 1, q ? 0 : 1); bx = x; by = y; } }
      for (const p of crowd) { if (rnd() < 0.4) wcArmClear(B, p, all, p[3], rnd, -1); wcBack(B, p[0], p[1], p[2], p[3], -1, 6); }
    },
    // A harvest (item 460, recut as 945): the field and what stands in it. d.hunger the share of
    // the realm going hungry (that share of the field, from the right, lies bare), d.months the
    // grain in store (a stook a month, up to fourteen), d.idle the people with nothing to bring in
    // (a head for every d.head).
    harvest(B, d, rnd) {
      const hz = 62, vx = 168, bare = wcClamp(d.hunger, 0, 1), stooks = Math.max(0, Math.min(14, Math.round(d.months))), idle = Math.max(0, Math.min(14, Math.round(d.idle / d.head)));
      wcSky(B, hz, 0.5, 0.92, { rule: "hh", sun: [96, 50, 17], rays: 0.2, clouds: [[300, 24, 62], [214, 14, 34], [392, 40, 36]] });
      // hills, a wood, the barn
      B.begin().poly([[0, hz + 2], [0, 52], [40, 48], [92, 57], [150, 51], [220, 58], [300, 47], [360, 54], [WB_W, 46], [WB_W, hz + 2]], (x, y) => 0.62 - 0.02 * (y - 46), "d2").edge(-1, -1, null, 0);
      B.begin(); for (let k = 0; k < 14; k++) B.ell(244 + k * 7 + rnd() * 3, 57 - (k % 3), 5 + rnd() * 2, 5 + rnd() * 3, (x, y, u, v) => 0.2 - 0.35 * u - 0.25 * v, "u"); B.edge(-1, -1, 1, null);
      // the field: rows running to the skyline, stubble to the left, bare cracked earth to the right
      const at = (u, y) => vx + (u - 0.5) * 620 * (y - hz + 9) / (WB_H - hz + 9), span = y => [Math.max(0, at(0, y)), Math.min(WB_W, at(1, y))], edge = y => { const [a, b] = span(y); return a + (b - a) * (1 - bare); };
      B.begin().rect(0, hz, WB_W, WB_H, (x, y) => { const dep = (y - hz) / (WB_H - hz), u = (x - vx) / (y - hz + 9); if (bare > 0 && x > edge(y) + Math.sin(y * 0.6) * 1.5) return wcClamp(0.44 + 0.2 * Math.sin(u * 17), 0, 1); const row = Math.sin(u * (dep > 0.45 ? 26 : 13)); return row > 0.55 ? 0.22 : wcClamp(0.98 - 0.22 * dep + 0.1 * row, 0, 1); }, "h");
      if (bare > 0) {                                                                             // the cracks, and a dead thorn or two
        for (let k = 0; k < 30 * bare + 5; k++) { const y = hz + 10 + rnd() * 104, x = edge(y) + 8 + rnd() * (WB_W - edge(y)), q = (y - hz) / 60; let px = x, py = y; for (let j = 0; j < 4; j++) { const nx = px + (rnd() - 0.4) * 12 * q, ny = py + (rnd() - 0.35) * 5 * q; if (px > edge(py) + 3 && nx > edge(ny) + 3) B.line(px, py, nx, ny, 1, j % 2 ? 0 : 0.95).line(px, py + 1, nx, ny + 1, 1, 0); px = nx; py = ny; } }
        for (let y = hz + 6, k = 0; y < WB_H; y += 5 + k * 0.9, k++) { const x = edge(y), h = 4 + k * 0.8; B.line(x, y, x, y - h, k > 7 ? 2 : 1, 0); }   // the pegs along the edge of it
      }
      // the barn
      B.begin().rect(190, 45, 214, 62, 0.85, "vv").poly([[187, 46], [193, 36], [211, 36], [217, 46]], 0.12).edge(-1, -1, 1, 0).rect(199, 52, 206, 62, 0);
      // the stooks: sheaves leaned together, tied at the neck, the ears above
      const stook = (x, y, s) => {
        wcShade(B, x + s * 0.4, y, s * 0.62, -1);
        B.begin(); for (const [a, b] of [[-1, -0.5], [-0.45, -0.2], [0.5, 0.25], [1, 0.55], [0, 0]]) B.poly([[x + (a - 0.36) * s, y], [x + (a + 0.36) * s, y], [x + (b + 0.26) * s, y - 1.7 * s], [x + (b - 0.22) * s, y - 1.7 * s]], (px, py) => wcClamp(1.62 - 0.72 * ((px - x) / s + 0.75) * 0.8 - (Math.abs(((px - x) / (y - py + 2 * s) * 26) % 2) < 0.7 ? 0.45 : 0), 0.12, 1.9), b < 0 ? "z" : "s", 1);
        for (const [b, h] of [[-0.62, 2.35], [-0.3, 2.7], [0.02, 2.55], [0.34, 2.75], [0.66, 2.3]]) B.poly([[x + b * 0.7 * s - 0.2 * s, y - 1.65 * s], [x + b * 0.7 * s + 0.2 * s, y - 1.65 * s], [x + b * 1.35 * s + 0.28 * s, y - h * s], [x + b * 1.35 * s - 0.24 * s, y - h * s - 0.2 * s]], b < 0 ? 1.6 : 0.8, "u", 1);
        B.edge(-1, -0.6, 2, 0).halo(0).line(x - 0.72 * s, y - 1.62 * s, x + 0.74 * s, y - 1.62 * s, s > 8 ? 2 : 1, 0);
      };
      const rows = [[90, 6], [118, 9], [160, 13.5]], per = stooks <= 3 ? [0, stooks, 0] : stooks <= 7 ? [0, Math.ceil(stooks / 2), Math.floor(stooks / 2)] : [stooks - 9 > 0 ? stooks - 9 : 0, Math.min(5, stooks - 4), 4];
      rows.forEach(([y, s], r) => { const m = per[r], room = Math.max(edge(y) - 16, m * s * 2.4), step = Math.min(room / Math.max(1, m), s * 7); for (let k = 0; k < m; k++) stook(14 + (k + 0.5 + (r % 2 ? 0.1 : -0.05)) * step + (rnd() - 0.5) * s * 0.5, y + (rnd() - 0.5) * 3, s); });
      // those with nothing to bring in, along the far edge of the bare ground
      const crowd = wcRanks(idle, Math.min(250, Math.max(200, edge(100))), 412, 86, 5.2, rnd);
      for (const [x, y, s] of crowd) wcShade(B, x, y + 8.7 * s, s, -1);
      for (const [x, y, s, k] of crowd) wcStand(B, x, y, s, k, -1, rnd() < 0.4 ? -1 : 0, { arms: "fold" });
    },
    // The strong farms buy out the ruined (item 663, recut as 946): the land in ten strips for the
    // ten tenths of those who work their own, each as wide as its tenth lives (d.t the poorest
    // tenth, the middle and the richest, in what a person needs to live). The poorest strip lies
    // bare with a sale board on it; the richest is laid in the pigment, its house the largest.
    sold(B, d, rnd) {
      const hz = 60, w = [d.t[0]].concat(Array(8).fill(d.t[1]), [d.t[2]]).map(v => Math.max(v, 0.02)), sum = w.reduce((a, b) => a + b, 0), most = Math.max(...w), wide = 412;
      let ws = w.map(v => Math.max(9, v / sum * wide)); const fit = wide / ws.reduce((a, b) => a + b, 0); ws = ws.map(v => v * fit);
      const edge = [4]; for (const v of ws) edge.push(edge[edge.length - 1] + v);
      const near = y => 0.6 + 0.4 * (y - hz) / 120, px = (u, y) => 210 + (u - 210) * near(y);
      wcSky(B, hz, 0.4, 0.9, { rule: "h", clouds: [[90, 26, 58], [196, 16, 40], [330, 30, 66]] });
      B.begin().poly([[0, hz], [0, 48], [70, 44], [150, 53], [250, 45], [330, 51], [WB_W, 42], [WB_W, hz]], 0.6, "d2").edge(0, -1, 0, null);
      B.begin().rect(0, hz, WB_W, WB_H, 0.3, "u2");                                               // other people's land
      // the strips: each neighbour's worked its own way, the bought-up land in one hand
      const CROP = [null, ["h", 0.86], ["u2", 0.62], ["vv", 0.8], ["d2", 0.7], ["h", 0.6], ["v", 0.6], ["u2", 0.82], ["hh", 0.68]];
      for (let k = 0; k < 10; k++) {
        const a = edge[k], b = edge[k + 1], U = (x, y) => 210 + (x - 210) / near(y);
          B.begin(); const f = k === 0 ? (x, y) => { const q = Math.sin(U(x, y) * 0.5 + y * 0.9) + Math.sin(U(x, y) * 1.1 - y * 0.33); return q > 1.2 ? 0.5 : 0.1; } : k === 9 ? (x, y) => { const row = ((U(x, y) - a) / 9) % 1; return row < 0.3 ? 0.35 : row < 0.62 ? 1.7 - (y - hz) / 240 : 1.05; } : (x, y) => wcClamp(CROP[k][1] + 0.12 * Math.sin((U(x, y) - a) * 0.9) + 0.1 - 0.2 * (y - hz) / 120, 0, 1);
        const r = WC_RID.indexOf(k === 0 ? "u" : k === 9 ? "z" : CROP[k][0]);
        for (let y = hz; y < WB_H; y++) B.run(y, px(a, y), px(b, y), f, r, k === 9 ? 1 : 0);
      }
      // the hedges between, thickening toward us
      for (let k = 0; k <= 10; k++) { B.begin(); for (let y = hz + 1; y < WB_H; y += 1 + (y - hz) / 46) { const s = 0.9 + (y - hz) / 62; B.ell(px(edge[k], y) + (rnd() - 0.5) * s, y, s, s * 0.9, 0.05); } B.edge(-1, 0, 0.9, null); }
      // a house to each strip, on the skyline; the ruined one has lost its roof
      for (let k = 0; k < 10; k++) {
        const c = px((edge[k] + edge[k + 1]) / 2, hz), hw = wcClamp(ws[k] * near(hz) * 0.27, 4, 21), hh = wcClamp(6 + 15 * w[k] / most, 7, 21), y = hz + 1;
        if (k === 0) { B.begin().poly([[c - hw, y], [c - hw, y - hh], [c - hw * 0.4, y - hh + 3], [c, y - hh * 0.4], [c + hw * 0.5, y - hh * 0.7], [c + hw, y - hh * 0.3], [c + hw, y]], 0.75, "h").edge(0, 0, 0, 0).line(c - hw, y - hh, c + 1, y - hh - 5, 1, 0).line(c + hw * 0.6, y - 3, c + 2, y - hh - 4, 1, 0); continue; }
        const roof = Math.max(5, hw * 0.75);
        if (k === 9) { for (const q of [-0.55, 0.5]) { wcSmoke(B, c + q * hw, y - hh - roof - 6, 6, 4, -3.4, 2.2, 1.1, rnd, -1, -0.15); wcChimney(B, c + q * hw, y - hh - roof - 4, y - hh, 4, -1, 0.2); } }
        B.begin().rect(c - hw, y - hh, c + hw, y, x => x < c + hw * 0.3 ? 1 : 0.5, "vv").poly([[c - hw - 2, y - hh], [c - hw * 0.55, y - hh - roof], [c + hw * 0.55, y - hh - roof], [c + hw + 2, y - hh]], x => x < c ? 0.4 : 0.12, "d").edge(-1, -1, 1, 0).halo(0);
        B.rect(c - 1, y - Math.min(6, hh * 0.6), c + 2, y, 0); if (hw > 7) for (const q of [-0.62, 0.5]) B.rect(c + q * hw - 1, y - hh + 3, c + q * hw + 2, y - hh + 7, 0); if (k === 9 && hh > 14) for (const q of [-0.62, 0.5]) B.rect(c + q * hw - 1, y - 7, c + q * hw + 2, y - 3, 0);
      }
      // the sale board on the bare strip
      const bx = Math.max(33, px((edge[0] + edge[1]) / 2, 160));
      wcShade(B, bx, 168, 5, -1);
      B.begin().rect(bx - 22, 100, bx - 18, 168, x => x < bx - 20 ? 0.9 : 0.1).rect(bx + 18, 100, bx + 22, 170, x => x < bx + 20 ? 0.9 : 0.1).rect(bx - 28, 104, bx + 28, 138, 1).edge(0, 0, 0, 0).halo(0);
      // (no word on it: ruled lines, and the hammer it will go under)
      B.line(bx - 22, 110, bx + 22, 110, 2, 0).line(bx - 22, 131, bx + 8, 131, 1, 0).line(bx - 22, 134, bx + 14, 134, 1, 0);
      B.begin().line(bx - 10, 127, bx + 5, 118, 2, 0).line(bx + 1, 113.5, bx + 9, 124, 6, 0);
    },
    // A class apart from itself (item 662, recut as 947): ten heads for its ten tenths, each
    // standing as high as it lives, on masonry of that height. d.t the poorest tenth, the middle
    // and the richest tenth, in what a person needs to live; the richest tenth's own banner over
    // it. Behind them the works they all go to, d.level its chimneys.
    apart(B, d, rnd) {
      const base = 172, most = Math.max(d.t[2], d.t[1], d.t[0], 0.01), h = d.t.map(v => Math.max(4, Math.round(80 * v / most))), s = 5.6;
      wcSky(B, 140, 0.42, 0.92, { rule: "hh", sun: [92, 104, 20], rays: 0.24, clouds: [[262, 28, 40]] });
      // the works, pale with distance
      const n = Math.max(1, Math.min(6, d.level || 1)); for (let k = 0; k < n; k++) { const x = 206 + k * 19; wcSmoke(B, x, 84, 5, 7, -2.4, 2.5, 1.1, rnd, -1, -0.2); B.begin().poly([[x - 2, 88], [x + 2, 88], [x + 3, 130], [x - 3, 130]], 0.42, "v").edge(-1, 0, 1, null); }
      B.begin(); for (let x = 150; x < 330; x += 18) B.poly([[x, 128], [x, 114], [x + 18, 124], [x + 18, 140], [x, 140]], 0.46, "v"); B.edge(0, -1, null, 0);
      B.begin().rect(0, 138, WB_W, WB_H, (x, y) => wcClamp(0.96 - (y - 138) / 90, 0, 1), "h");
      // masonry in courses, lit on the left; a step's top is a slab
      const block = (l, r, hh) => {
        const y0 = base - hh; B.wash(r, y0 + 4, r + hh * 0.5, base, (t, x, y) => x - r < (y - y0) * 0.5 ? t * 0.4 : t);
        B.begin().rect(l, y0, r, base, (x) => wcClamp(0.72 - 0.5 * (x - l) / (r - l), 0, 1), "h");
        for (let y = y0 + 5, k = 0; y < base; y += 8, k++) { B.line(l, y, r - 1, y, 1, 0); for (let x = l + (k % 2 ? 9 : 18); x < r - 2; x += 18) B.line(x, y, x, Math.min(base - 1, y + 7), 1, 0).line(x + 1, y + 1, x + 1, Math.min(base - 1, y + 6), 1, 0.9); }
        B.edge(-1, 0, 1, 0).begin().rect(l - 3, y0 - 1, r + 3, y0 + 4, (x, y) => y < y0 + 2 ? 1 : 0.4, "h").edge(0, 0, 0, 0);
      };
      // the banner of the richest tenth
      const top = base - h[2], bx = 388, bt = Math.max(9, top - 84);
      B.begin().line(bx, bt - 5, bx, top, 3, 0.9).ell(bx, bt - 6, 2.6, 2.6, 1).halo(0);
      wcCloth(B, bx - 52, bt, bx - 1, bt + 21, { wave: -2.5, folds: 2.2, ph: 2 + rnd(), hem: 0.8 });
      block(12, 56, h[0]); block(78, 318, h[1]); block(346, 404, h[2]);
      const stand = (x, k, o) => wcStandFacing(B, x, base - h[k] - 1 - 8.9 * s, s, Object.assign(wcLook(rnd), o.look), -1, o);
      stand(34, 0, { look: { hat: "cap", coat: 0.5, lean: 0.5 } });
      for (let j = 0; j < 8; j++) stand(98 + j * 28.4 + (rnd() - 0.5) * 3, 1, { apron: rnd() < 0.3, look: {} });
      stand(370, 2, { apron: true, look: { hat: "brim", coat: 0.02, lean: 0 } });
    },
    // The ring (item 781, recut as 948): night. The commune's hall under its banner behind a low
    // wall, its windows lit; a camp on the hills for each owning realm on the border (d.camps, six
    // at most), each with its fire; and across the foreground, on our side of the commune, a line
    // of stakes, d.set of its ten lengths driven in and the rest only marked: the ring in tenths.
    ring(B, d, rnd) {
      const hz = 104, vx = 210, hill = x => hz - 4 - 32 * Math.exp(-((x - 40) ** 2) / 7000) - 34 * Math.exp(-((x - 384) ** 2) / 6400) - 2.5 * Math.sin(x * 0.05);
      const camps = Array.from({ length: d.camps }, (_, k) => { const left = k % 2 === 0, j = k >> 1; return [left ? 26 + j * 46 : 394 - j * 46, j === 1 ? 6 : 0]; });
      // the sky: a moon, thin cloud across it, stars
      B.begin().rect(0, 0, WB_W, hz + 4, (x, y) => wcClamp(0.03 + 0.95 * Math.exp(-(Math.hypot(x - 292, y - 28) - 13) / 26) + 0.34 * Math.exp(-(((x - vx) / 100) ** 2 + ((y - 92) / 34) ** 2)), 0, 1), "hh");
      for (let k = 0; k < 46; k++) { const x = Math.round(4 + rnd() * 412), y = Math.round(4 + rnd() * 58); if (Math.hypot(x - 292, y - 28) > 42) { B.dot(x, y, 1, 1, 0); if (k % 7 === 0) B.line(x - 1, y, x + 1, y, 1, 1).line(x, y - 1, x, y + 1, 1, 1); } }
      B.begin().ell(292, 28, 12, 12, (x, y, u, v) => (u + 0.35) ** 2 * 6 + (v - 0.2) ** 2 * 9 < 0.5 || (u - 0.4) ** 2 * 12 + (v + 0.35) ** 2 * 12 < 0.5 ? 0.75 : 1, "dot");
      for (const [y, a, b] of [[33, 262, 330], [36, 276, 352], [25, 300, 338]]) B.line(a, y, b, y, 1, 0);
      // the hills, and the ground between
      const land = Array.from({ length: 43 }, (_, k) => [k * 10, hill(k * 10)]);
      B.begin().poly([...land, [WB_W, WB_H], [0, WB_H]], (x, y) => wcClamp(0.05 + 0.33 * Math.max(0, 1 - (y - hill(x)) / 9), 0, 1), "u2").edge(0, -1, 1, null);
      B.begin().poly([[0, WB_H], [0, 116], [90, 106], [vx, 103], [330, 106], [WB_W, 116], [WB_W, WB_H]], (x, y) => wcClamp(0.7 - Math.hypot((x - vx) / 190, (y - 104) / 64) * 0.52, 0, 1), "h");
      B.poly([[202, 108], [218, 108], [262, WB_H], [176, WB_H]], (x, y) => 0.95 - (y - 108) / 130, "h");          // the road
      // the camps: tents round a fire
      for (const [cx, dy] of camps) {
        const to = cx < vx ? 1 : -1, fx = cx + to * 19, y = hill(cx) + 9 + dy, tent = (x, q) => B.begin().poly([[x - 13 * q, y], [x, y - 17 * q], [x + 13 * q, y]], (px, py) => (cx < vx ? px > x : px < x) ? 1 : 0.3, "z").edge(0, -1, 1, 0).halo(0).line(x, y - 15 * q, x, y, 1, 0).poly([[x + to * 1.5 * q, y], [x + to * 1.5 * q, y - 9 * q], [x + to * 6 * q, y]], 0);
        wcSmoke(B, fx, y - 12, 7, to * -1.6, -6.4, 1.8, 0.9, rnd, to, -0.05);
        B.wash(fx - 18, y - 10, fx + 18, y + 7, (t, px, py) => Math.min(1, t + 0.75 * Math.exp(-(((px - fx) / 9) ** 2 + ((py - y) / 5) ** 2))));
        tent(cx - to * 11, 0.8); tent(cx, 1);
        B.begin().poly([[fx - 3.5, y + 1], [fx - 3, y - 4], [fx - 0.5, y - 10], [fx + 1, y - 5], [fx + 3, y - 7], [fx + 3.5, y + 1]], 1).edge(0, 0, 0, 0);
      }
      // the commune: houses about the hall, every window lit, the banner over it
      const lit = (x, y, w, h) => B.rect(x, y, x + w, y + h, 1).line(x + w / 2, y, x + w / 2, y + h - 1, 1, 0);
      for (const [x, w, h] of [[146, 20, 13], [168, 17, 16], [236, 18, 15], [256, 21, 12]]) { B.begin().rect(x, hz - h, x + w, hz + 3, 0.05).poly([[x - 2, hz - h], [x + w / 2, hz - h - 9], [x + w + 2, hz - h]], 0.32, "h").edge(0, -1, 1, 0).halo(0); lit(x + 4, hz - h + 4, 4, 5); if (w > 17) lit(x + w - 8, hz - h + 4, 4, 5); }
      B.begin().line(vx, 28, vx, 64, 2.4, 1).halo(0); wcCloth(B, vx + 1, 30, vx + 44, 49, { wave: 2.4, folds: 2, ph: 1 + rnd(), hem: 0.7 });
      B.begin().rect(vx - 23, 76, vx + 23, hz + 4, 0).poly([[vx - 28, 77], [vx - 14, 61], [vx + 14, 61], [vx + 28, 77]], (x, y) => 0.5 - 0.25 * (x - vx) / 28, "h").edge(0, -1, 1, 0).halo(0);
      for (const q of [-19, -10, 4, 13]) lit(vx + q, 82, 6, 9); B.begin().rect(vx - 4, 92, vx + 4, hz + 4, 1).edge(0, 0, 0, 0);
      B.begin().rect(134, hz + 2, 199, hz + 10, 0.8, "h").rect(221, hz + 2, 288, hz + 10, 0.8, "h"); for (let x = 134; x < 288; x += 7) if (x < 197 || x > 220) B.rect(x, hz, x + 4, hz + 3, 0.95); for (let x = 138; x < 288; x += 9) if (x < 197 || x > 222) B.line(x, hz + 5, x + 4, hz + 5, 1, 0); B.edge(0, 1, 0, null);
      // the ring: ten lengths of stakes
      const L = 40, y1 = 176;
      for (let k = 0; k < 10; k++) {
        const x0 = 10 + k * L;
        if (k >= d.set) { B.begin().line(x0 + 4, y1 - 8, x0 + 4, y1, 2, 1).halo(0); B.line(x0 + 4, y1 - 7, x0 + 4 + L, y1 - 7 + (k < 9 ? 0 : 1), 1, 1); for (const q of [10, 20, 30]) B.begin().ell(x0 + q + 2, y1 - 1, 3.4, 1.8, 0).edge(0, 1, 1, null); continue; }
        const posts = [0, 1, 2, 3].map(j => [x0 + 5 + j * 9.6 + (rnd() - 0.5) * 1.5, 128 + rnd() * 6 + (j % 2) * 3]);
        B.begin().rect(x0, 146, x0 + L + 1, 150, (x, y) => y < 148 ? 0.85 : 0.1, "h").rect(x0, 163, x0 + L + 1, 167, (x, y) => y < 165 ? 0.85 : 0.1, "h").edge(0, 0, 0, 0);
        for (const [x, t] of posts) { B.begin().poly([[x - 4.2, t + 9], [x + 0.3, t], [x + 4.2, t + 9], [x + 4.2, y1 + 6], [x - 4.2, y1 + 6]], (px, py) => { const u = (px + 0.5 - x) / 4.2, f = k < 5 ? u : -u; return py < t + 9 ? (f > -0.2 ? 1 : 0.4) : f > 0.05 ? 1 : f > -0.4 ? 0.45 : 0; }, "v").edge(k < 5 ? 1 : -1, -0.4, 1, 0).halo(0); for (const y of [147, 164]) B.line(x - 3, y, x + 3, y + 2, 1, 1); }
      }
    },
    // ---- more of the questions (item 949) ----
    // The granary: night, and the villages at its doors with torches. d.months the grain in store
    // (a bay behind the slats full for each, twelve at most), d.hungry the region's people going
    // hungry and d.head people a head drawn.
    granary(B, d, rnd) {
      const heads = Math.max(2, Math.min(26, Math.round(d.hungry / d.head))), full = Math.max(0, Math.min(12, Math.round(d.months))), gy = 118, l = 118, r = 302, mid = 210;
      B.begin().rect(0, 0, WB_W, gy, (x, y) => wcClamp(0.62 - Math.hypot((x - mid) / 220, (y - gy) / 105) * 0.62, 0, 1), "u2");
      for (let k = 0; k < 40; k++) { const x = Math.round(rnd() * 418), y = Math.round(3 + rnd() * 60); if (Math.hypot((x - mid) / 220, (y - gy) / 105) > 0.8) B.dot(x, y, 1, 1, 0); }
      B.begin().poly([[0, gy], [0, 104], [50, 98], [108, 106], [320, 106], [372, 96], [WB_W, 103], [WB_W, gy]], 0.1).edge(0, -1, 0.9, null);
      for (const x of [22, 44, 352, 380, 402]) B.begin().rect(x - 7, 96, x + 7, 108, 0).poly([[x - 10, 97], [x, 86], [x + 10, 97]], 0.3, "d").edge(x < mid ? 1 : -1, -0.6, 1, 0);
      // the ground, lit by the torches
      B.begin().rect(0, gy, WB_W, WB_H, (x, y) => wcClamp(0.9 - Math.abs(x - mid) / 330 - (y - gy) / 190, 0, 1), "h");
      // the granary on its stone feet, its roof, and the bays behind the slats
      for (let x = l + 8; x < r; x += 28) if (Math.abs(x + 6 - mid) > 20) B.begin().poly([[x, gy + 2], [x + 2, 108], [x + 12, 108], [x + 14, gy + 2]], (px) => px < x + 7 ? 1 : 0.5, "h").edge(0, 0, 0, 0);
      B.begin().rect(l, 48, r, 109, 0.62, "hh").edge(0, 1, 0, 0);
      B.begin().poly([[l - 14, 52], [l + 22, 14], [r - 22, 14], [r + 14, 52]], (x, y) => 0.42 + 0.26 * ((y - 14) % 7 < 2 ? -1 : 0.4) - 0.1 * Math.abs(x - mid) / 100, "s").edge(0, 1, 1, 0).line(l + 21, 13, r - 22, 13, 2, 0.95);
      B.begin().rect(mid - 9, 22, mid + 9, 40, 0).poly([[mid - 13, 24], [mid, 12], [mid + 13, 24]], 0.8, "d").edge(0, 0, 0, 0).halo(1).line(mid, 28, mid, 40, 1, 1).rect(mid - 3, 38, mid + 4, 42, 1);
      for (let k = 0; k < 12; k++) {
        const c = k % 6, w = 23, x = l + 5 + c * 25.6 + (c > 2 ? 20 : 0), y = k < 6 ? 83 : 57, on = k < full;
        B.begin().rect(x, y, x + w, y + 21, 0).edge(0, 0, 0, 0).halo(0.95);
        if (on) B.begin().rect(x + 1, y + 2, x + w - 1, y + 20, (px, py) => wcClamp(1.5 - (px - x) / w * 0.9 + 0.35 * Math.sin(px * 0.9 + py), 0.2, 1.9), "z", 1);
        for (let q = 5; q < w; q += 5) B.line(x + q, y, x + q, y + 20, 2, 0); B.line(x, y + 10, x + w - 1, y + 10, 1, 0.9);
      }
      B.begin().rect(mid - 13, 62, mid + 13, gy, (x, y) => (x - mid + 13) % 5 < 1 ? 0 : 0.85, "v").edge(0, 0, 0, 0).halo(1).line(mid, 62, mid, gy, 1, 0);
      for (const y of [74, 98]) B.begin().rect(mid - 18, y, mid + 18, y + 5, (x, py) => py < y + 2 ? 1 : 0.45, "h").edge(0, 0, 0, 0);
      for (let k = 0; k < 3; k++) B.begin().rect(mid - 20 - k * 4, gy + k * 3, mid + 20 + k * 4, gy + 3 + k * 3, (x, y) => (y - gy) % 3 < 2 ? 1 : 0);
      // the villages, some with torches
      const s0 = heads > 20 ? 7 : heads > 10 ? 8 : 9, crowd = wcRanks(heads, 8, 412, heads > 20 ? 159 : 155, s0, rnd), all = crowd.map(p => p.slice(0, 3));
      crowd.forEach((p, k) => {
        const [x, y, s, look] = p, lx = x < mid ? 1 : -1;
        if (k % 4 === 1) {
          const side = x < mid ? -1 : 1, hx = x + side * 2.1 * s, clear = !all.some(([ax, ay]) => ax !== x && Math.abs(ax - hx) < s * 1.35 && ay < y + 2 * s && ay > y - 5 * s), tx = clear ? hx : x + side * 1.5 * s, ty = y - 3.4 * s;
          B.wash(tx - 26, ty - 22, tx + 26, ty + 20, (t, px, py) => Math.min(1, t + 0.55 * Math.exp(-(((px - tx) / 12) ** 2 + ((py - ty) / 10) ** 2))));
          B.begin().line(x + side * 1.5 * s, y + 2.2 * s, tx, y - 0.6 * s, 1.1 * s, look.coat, look.rule, 0, 0.9 * s).edge(lx, -0.5).halo(0);
          B.begin().line(tx, y, tx, ty + 2, 2, 1).halo(0).begin().ell(tx, y - 0.9 * s, 0.6 * s, 0.6 * s, 1).edge(0, 0, 0, 0);
          B.begin().poly([[tx - 3.6, ty + 3], [tx - 4.4, ty - 3], [tx - 1.5, ty - 6], [tx - 0.6, ty - 13], [tx + 2.4, ty - 6], [tx + 4.6, ty - 7], [tx + 3.8, ty + 3]], (px, py) => py > ty - 3 ? 2 : 1.2, "s", 1).edge(0, 0, 0, 0);
        }
        wcBack(B, x, y, s, look, lx, 6);
      });
    },
    // The front, from the graves behind it: a cross for every d.head of the d.dead on the realm's
    // side. The trench, the wire, what was a wood, and shells bursting on the line.
    front(B, d, rnd) {
      const n = Math.max(1, Math.min(26, Math.round(d.dead / d.head))), hz = 84;
      wcSky(B, hz + 2, 0.16, 0.86, { rule: "h", clouds: [[80, 30, 60], [200, 18, 50]], dim: 0.25 });
      B.begin().ell(318, 74, 17, 17, (x, y) => 1.35 - (y - 57) / 60, "h", 1).edge(0, 0, null, null);
      // shells on the line
      for (const [x, h, w] of [[120, 44, 17], [232, 30, 12], [384, 38, 15]]) { B.begin(); for (let k = -4; k <= 4; k++) B.poly([[x + k * 1.2 - 2, hz + 3], [x + k * w / 3.2 - 2 + rnd() * 2, hz - h * (1 - Math.abs(k) / 6) * (0.75 + rnd() * 0.3)], [x + k * 1.2 + 3, hz + 3]], (px, py) => (px - x) < 0 ? 0.35 : 0, "z"); for (let k = 0; k < 12; k++) { const a = -0.4 - rnd() * 2.3, q = h * (0.7 + rnd() * 0.5); B.rect(x + Math.cos(a) * q * 0.7, hz + Math.sin(a) * q, x + Math.cos(a) * q * 0.7 + 1 + rnd() * 2, hz + Math.sin(a) * q + 1 + rnd() * 2, 0); } wcSmoke(B, x + w * 0.4, hz - 6, 3, 6, -3, 5, 2, rnd, 1, 0); }
      // what was a wood
      for (const [x, h] of [[24, 40], [44, 28], [62, 48], [172, 26], [270, 32], [350, 24], [408, 44]]) { B.begin().poly([[x - 2.4, hz + 6], [x - 1, hz - h], [x + 0.6, hz - h + 5], [x + 1.6, hz - h + 2], [x + 2.6, hz + 6]], 0).line(x, hz - h * 0.6, x + 8, hz - h * 0.85, 2, 0, "flat", 0, 0.8).line(x, hz - h * 0.4, x - 7, hz - h * 0.62, 2, 0, "flat", 0, 0.8).edge(x < 318 ? 1 : -1, 0, 0.9, null); }
      // the ground, torn; the trench with its bags; the wire before it
      B.begin().poly([[0, WB_H], [0, 88], [40, 84], [110, 89], [180, 85], [260, 90], [330, 85], [WB_W, 89], [WB_W, WB_H]], (x, y) => wcClamp(0.36 + 0.42 * (y - hz) / 90 + 0.16 * Math.sin(x * 0.07 + y * 0.31) * Math.sin(x * 0.031 - y * 0.12), 0, 1), "u2").edge(0, -1, 0, null);
      B.begin().poly([[0, 116], [0, 107], [90, 103], [170, 107], [250, 103], [340, 108], [WB_W, 104], [WB_W, 113]], 0);
      for (let k = 0; k < 2; k++) for (let x = -4 + k * 5; x < WB_W; x += 10.5) { const y = 104 - k * 4 + 2 * Math.sin(x * 0.037 + 1.4); B.begin().ell(x + 5, y, 5.6, 2.9, (px, py, u, v) => wcClamp(0.8 - 0.5 * v + 0.3 * u, 0.1, 1), "h").edge(0, 0, 0, 0); }
      for (let x = 8; x < WB_W; x += 34) { B.line(x, 98, x + 7, 86, 1, 0).line(x + 7, 98, x, 86, 1, 0); for (const q of [87, 92, 96]) for (let u = 0; u < 34; u++) { const y = Math.round(q + 1.5 * Math.sin(u * 0.19)); B.dot(x + 4 + u, y, 0, 1, 0); if (u % 6 === 0) { B.dot(x + 4 + u, y - 1, 0, 1, 0); B.dot(x + 5 + u, y + 1, 0, 1, 0); } } }
      // the graves
      const cols = n <= 7 ? [n] : n <= 16 ? [Math.ceil(n * 0.56), Math.floor(n * 0.44)] : [Math.ceil(n * 0.4), Math.ceil(n * 0.33), n - Math.ceil(n * 0.4) - Math.ceil(n * 0.33)], ys = [[158], [138, 170], [128, 147, 172]][cols.length - 1], ss = [[13], [9, 13], [7, 9, 12]][cols.length - 1];
      cols.forEach((m, r) => { const s = ss[r], y = ys[r], step = Math.min(404 / m, s * 5.4), from = 210 - step * (m - 1) / 2; for (let k = 0; k < m; k++) {
        const x = from + (k + (cols.length > 1 ? (r % 2 ? 0.2 : -0.2) : 0)) * step + (rnd() - 0.5) * 3, t = (rnd() - 0.5) * 0.24, w = Math.max(2, s * 0.32), at = (a, b) => [x + a * Math.cos(t) - b * Math.sin(t), y + a * Math.sin(t) + b * Math.cos(t)];
        B.wash(x - s * 3.2, y - 1, x + s, y + s * 0.6, (v, px, py) => { const u = (x - px) / s, q = (py - y) / s - u * 0.12; return u > 0 && u < 3 && Math.abs(q) < 0.14 ? 0 : v; });
        B.begin().ell(x, y + s * 0.1, s * 1.15, s * 0.36, (px, py, u, v) => wcClamp(0.85 + 0.3 * u - 0.5 * v, 0.1, 1), "h").edge(0, 0, 0, 0);
        B.begin().line(...at(0, s * 0.1), ...at(0, -s * 2.1), w, 1).line(...at(-s * 0.8, -s * 1.4), ...at(s * 0.8, -s * 1.4), w, 1).edge(1, -0.5, 1, 0).halo(0);
        if (rnd() < 0.36) { const [cx, cy] = at(0, -s * 1.95), q = Math.max(3.4, s * 0.62); B.begin(); B.clip = (px, py) => py <= cy; B.ell(cx, cy + 0.5, q, q * 0.95, (px, py, u) => u > 0.05 ? 1 : 0.35, "h"); B.clip = null; B.rect(cx - q * 1.4, cy, cx + q * 1.4, cy + Math.max(2, s * 0.2), (px) => px > cx ? 1 : 0.4, "h").edge(0, 0, 0, 0).halo(0); }   // his helmet on it
      } });
    },
    // Arrivals at the gates: the town's wall and its shut gate, and before it those who have come,
    // a head for every d.head of the d.came last year, with what they could carry.
    arrivals(B, d, rnd) {
      const heads = Math.max(2, Math.min(24, Math.round(d.came / d.head))), gy = 116;
      wcSky(B, gy, 0.38, 0.95, { rule: "hh", sun: [58, 88, 14], rays: 0.18, clouds: [[150, 28, 54], [96, 48, 30]] });
      B.begin().poly([[0, gy], [0, 100], [46, 95], [120, 104], [200, 100], [200, gy]], 0.55, "d2").edge(0, -1, 0, null);
      // roofs over the wall, and the wall in courses with its two towers
      for (const [x, h, w] of [[252, 40, 18], [276, 30, 20], [366, 34, 20], [392, 42, 20]]) B.begin().rect(x - w / 2 + 2, h + 10, x + w / 2 - 2, 70, 0.6, "h").poly([[x - w / 2 - 1, h + 12], [x, h - 2], [x + w / 2 + 1, h + 12]], px => px < x ? 0.45 : 0.1, "d").edge(-1, -1, 1, 0);
      const stone = (l, t, r, b, tone, deep) => { B.begin().rect(l, t, r, b, (x, y) => wcClamp(tone - deep * (x - l) / (r - l), 0, 1), "h"); for (let x = l; x < r - 2; x += 11) B.rect(x, t - 5, x + 6, t, tone, "h"); B.edge(-1, -1, 1, 0); for (let y = t + 6, k = 0; y < b; y += 7, k++) for (let x = l + 4 + (k % 2) * 8; x < r - 6; x += 16) if ((x * 7 + y * 3) % 5 > 1) B.line(x, y, x + 6, y, 1, 0).line(x + 7, y, x + 7, y + 3, 1, 0); };
      stone(196, 62, 420, gy + 4, 0.82, 0.3); stone(270, 34, 300, gy + 6, 0.95, 0.75); stone(344, 34, 374, gy + 6, 0.95, 0.75); stone(298, 52, 346, gy + 4, 0.7, 0.2);
      for (const x of [285, 359]) B.begin().rect(x - 2, 50, x + 2, 62, 0).halo(1);
      B.begin().rect(305, 80, 339, gy + 5, 0).ell(322, 80, 17, 15, 0).halo(1);
      B.begin(); B.clip = (x, y) => y > 80 || ((x + 0.5 - 322) / 15) ** 2 + ((y - 80) / 13) ** 2 < 1; B.rect(307, 66, 337, gy + 5, (x, y) => (x - 307) % 6 < 1 ? 0 : 1.1 - 0.5 * (x - 307) / 30, "vv", 1); B.clip = null;
      for (const y of [86, 100]) B.line(307, y, 336, y, 2, 0); B.line(322, 67, 322, gy + 4, 1, 0).line(321, 67, 321, gy + 4, 1, 0);
      // the road and the open ground
      B.begin().rect(0, gy, WB_W, WB_H, (x, y) => wcClamp(0.86 - (y - gy) / 150 - (x > 200 ? 0.12 : 0), 0, 1), "h").poly([[304, gy + 5], [340, gy + 5], [300, WB_H], [170, WB_H]], 0.98);
      B.line(303, gy + 5, 168, WB_H, 1, 0).line(341, gy + 5, 302, WB_H, 1, 0);
      // canvas thrown over poles, and a handcart
      const tent = (x, y, q) => { wcShade(B, x + 10 * q, y, 4 * q, -1); B.begin().poly([[x - 22 * q, y], [x - 6 * q, y - 23 * q], [x + 6 * q, y - 1]], 0.97).poly([[x - 6 * q, y - 23 * q], [x + 14 * q, y - 25 * q], [x + 27 * q, y - 4 * q], [x + 6 * q, y - 1]], (px, py) => 0.62 - 0.3 * ((px - x) / 27 / q) + 0.18 * Math.sin((px - py) * 0.3), "s").edge(-1, -1, 1, 0).halo(0).poly([[x - 12 * q, y - 1], [x - 6 * q, y - 16 * q], [x - 1 * q, y - 1]], 0); };
      tent(64, 128, 0.95); tent(138, 124, 0.75);
      const crowd = wcRanks(heads, 14, 408, heads > 12 ? 134 : 128, heads > 12 ? 5.2 : 6, rnd);
      for (const [x, y, s] of crowd) wcShade(B, x, y + 8.7 * s, s, -1);
      crowd.forEach(([x, y, s, k], j) => {
        wcStand(B, x, y, s, k, -1, 1, { arms: ["bag", "fold", "bag", "book"][Math.floor(rnd() * 3)] });
        if (j % 3 === 0) B.begin().ell(x - 1.6 * s, y + 2.3 * s, 1.5 * s, 1.35 * s, (px, py, u, v) => wcClamp(0.75 - 0.5 * u - 0.4 * v, 0.1, 1), "d").edge(-1, -1, 1, 0).halo(0).line(x - 1.6 * s, y + 1.2 * s, x + 0.4 * s, y + 2.4 * s, 1, 0);   // a bundle on the back
      });
    },
    // Warehouses full: a store seen down its length, twenty bays of racking, d.full of them
    // stacked, and at the far end the open doors with nobody at them.
    glut(B, d, rnd) {
      const vx = 210, vy = 74, full = Math.max(0, Math.min(20, d.full));
      B.begin().rect(0, 0, WB_W, WB_H, 0);
      const P = (side, z, v) => { const q = 1 / z; return [vx + side * 250 * q * 0.62, vy + v * q]; };   // a point on the face of a rack, z deep, v below the eye
      // the floor and the roof run to the far doors
      B.begin().poly([[176, 104], [244, 104], [440, WB_H], [-20, WB_H]], (x, y) => { const u = (x - vx) / (y - vy); return wcClamp(1.02 - Math.abs(u) * 0.42 - (y - 104) / 170, 0, 1); }, "h");
      for (const u of [-1.55, -0.95, -0.4, 0.4, 0.95, 1.55]) B.line(vx + u * 31, 105, vx + u * 106, WB_H, 1, 0);
      B.begin().poly([[176, 46], [244, 46], [470, -60], [-50, -60]], 0.16, "u2"); for (const z of [1.15, 1.6, 2.4, 3.6]) { const y = vy - 92 / z; B.rect(0, y - 2, WB_W, y + 1, (x) => 0.75 - Math.abs(x - vx) / 330, "h"); }
      for (const [x, y, r] of [[vx, 8, 9], [vx, 33, 5]]) { B.wash(x - 60, y - 6, x + 60, y + 40, (t, px, py) => Math.min(1, t + 0.6 * Math.exp(-Math.hypot((px - x) / r / 2, (py - y - 4) / r / 1.5)))); B.begin().poly([[x - r, y + 4], [x - 2, y - 1], [x + 2, y - 1], [x + r, y + 4]], 0.1).edge(0, -1, 1, 0).line(x, 0, x, y, 1, 1).ell(x, y + 5, r * 0.4, r * 0.35, 1); }
      // the far end: daylight, an empty yard, a cart with nothing on it
      B.begin().rect(176, 46, 244, 105, 0.4, "v").edge(0, 0, 0, 0).begin().rect(186, 56, 234, 105, 1).edge(0, 0, 0, 0);
      B.rect(187, 57, 233, 82, (x, y) => 0.6 + (y - 57) / 70, "hh"); for (const [x, h] of [[190, 12], [200, 17], [216, 10], [226, 15]]) B.rect(x, 86 - h, x + 8, 88, 0.45, "v");
      B.begin().rect(200, 92, 220, 95, 0).line(220, 93, 229, 90, 1, 0); B.begin().ell(209, 97, 3.6, 3.6, 0).ell(209, 97, 1.4, 1.4, 1);
      // the racks: five bays deep, two high, both sides; filled from the far end toward us
      const Z = [0.76, 1.08, 1.55, 2.25, 3.25, 4.6], bays = [];
      for (let k = 4; k >= 0; k--) for (const h of [0, 1]) for (const side of [-1, 1]) bays.push([side, k, h]);
      bays.forEach(([side, k, h], j) => {
        const z0 = Z[k], z1 = Z[k + 1], lo = h ? 8 : 96, hi = h ? -78 : 14, a = P(side, z0, hi), b = P(side, z1, hi), c = P(side, z1, lo), e = P(side, z0, lo);
        B.begin().poly([a, b, c, e], 0.05);
        if (j < full) for (let row = 0; row < 3; row++) for (let col = 0; col < 2; col++) {
          const v0 = lo - (row + 1) * (lo - hi - 10) / 3, v1 = lo - row * (lo - hi - 10) / 3 - 1.5, y0 = 1 / z0 + (1 / z1 - 1 / z0) * (col * 0.5 + 0.02), y1 = 1 / z0 + (1 / z1 - 1 / z0) * (col * 0.5 + 0.48), Q = (q, v) => [vx + side * 155 * q, vy + v * q];
          const quad = [Q(y0, v0), Q(y1, v0), Q(y1, v1), Q(y0, v1)], tone = wcClamp(0.92 - k * 0.07 + (rnd() - 0.5) * 0.3 - (side > 0 ? 0.14 : 0), 0.3, 1);
          B.begin().poly(quad, tone, side < 0 ? "d2" : "u2").edge(0, -1, 1, 0);
          const X = (u, v) => { const q = y0 + (y1 - y0) * u; return Q(q, v0 + (v1 - v0) * v); };
          if (k < 4) { B.line(...X(0.08, 0.5), ...X(0.92, 0.5), 1, 0); if ((row + col + k) % 2 === 0) B.poly([X(0.34, 0.16), X(0.66, 0.16), X(0.66, 0.42), X(0.34, 0.42)], 1, "flat", 1); }
        }
        // the uprights and the shelf
        B.begin().line(...a, ...e, Math.max(2, 5 / z0), side < 0 ? 0.9 : 0.6, "h").halo(0); B.begin().line(...P(side, z0, lo), ...P(side, z1, lo), Math.max(1.5, 4 / z0), 1).edge(0, 1, 0, null);
      });
    },
  };
