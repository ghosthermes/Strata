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
  // A fluted column standing on x (its left dot), w dots wide, from y0 down to y1, with a capital
  // and a base. Every dot is set, none is ruled: a ruling falls differently on each column of a row
  // and makes no two of them alike (item 1096).
  const WC_FLUTE = { 9: "111011010", 12: "111101101010" };
  function wcColumn(B, x, y0, y1, w) {
    const f = WC_FLUTE[w], on = (a, b, y, h) => B.begin().rect(a, y, b, y + h, 1);
    B.begin().rect(x - 3, y0, x + w + 3, y1, 0);
    B.begin().rect(x, y0 + 5, x + w, y1 - 4, px => +f[px - x]);
    on(x - 2, x + w + 2, y0, 2); on(x - 1, x + w + 1, y0 + 3, 1);
    on(x - 1, x + w + 1, y1 - 4, 1); on(x - 2, x + w + 2, y1 - 2, 2);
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
      // the colonnade: one gap all along it; the doors fill the middle gap, or, where a column stands
      // in the middle, the gap on either side of it, so the front is the same both ways
      const pitch = [0, 0, 34, 32, 28, 28, 24, 22, 22, 22, 20, 19, 18][cols], cw = 9, bL = 14, c0 = bL + 10, bR = c0 + (cols - 1) * pitch + cw + 10, crown = (bL + bR) / 2, gap = pitch - cw;
      const bays = cols % 2 ? [(cols - 3) / 2, (cols - 1) / 2] : [cols / 2 - 1], mid = c0 + bays[bays.length - 1] * pitch + cw + gap / 2, gy = 118, cap = 44, rise = Math.round(wcClamp((bR - bL) / 6.5, 12, 26));
      wcSky(B, 122, 0.12, 0.72, { rule: "h", clouds: [[330, 34, 62], [214, 22, 44], [400, 56, 40]], dim: 0.35 });
      // the works across the square, cold
      const wx = Math.max(bR + 16, 252), ch = Math.max(1, Math.min(6, d.level)), step = Math.min(26, (408 - wx - 16) / ch);
      for (let k = 0; k < ch; k++) wcChimney(B, wx + 14 + k * step, 44 + Math.round(rnd() * 14), 104, 8, -1, 0.05);
      for (let x = wx; x < 412; x += 30) B.begin().poly([[x, 98], [x, 84], [x + 26, 96], [x + 30, 96], [x + 30, 118], [x, 118]], 0).edge(-1, -1, 1, 0);
      B.begin().rect(wx - 2, 97, 420, 119, (x, y) => 0.66, "hh").edge(-1, -1, 1, 0); for (let x = wx + 5; x < 414; x += 11) B.rect(x, 102, x + 6, 110, 0).line(x + 2, 104, x + 4, 102, 1, 1);
      // the square: setts, lighter where the open sky falls on them
      B.begin().rect(0, 118, WB_W, WB_H, (x, y) => wcClamp(0.5 + 0.42 * (y - 118) / 62 - 0.12 * Math.abs(x - 230) / 200, 0, 1), "h");
      for (let k = 0, y = 122; y < WB_H; k++, y += 3 + k * 1.1) { const g = 7 + k * 2.6; for (let x = (k % 2) * g / 2 - 5; x < WB_W; x += g) B.line(x + (y - 118) * (x - 210) / 260, y, x + (y - 116 + k) * (x - 210) / 260, y + 2 + k * 0.7, 1, 0); }
      // the bank: its shaded porch, the doors barred, a column for each tenth owed
      B.begin().rect(bL + 2, cap, bR - 2, gy, 0);
      for (const q of bays) {
        const in1 = gap > 12 ? 2 : 1, x0 = c0 + q * pitch + cw + in1, x1 = x0 + gap - 2 * in1, m = (x0 + x1) / 2;
        B.begin().rect(x0, gy - 50, x1, gy, 1, "flat", 1); for (const y of [gy - 45, gy - 33, gy - 14]) B.rect(x0 + 1, y, x1 - 1, y + 1, 0); B.rect(Math.floor(m), gy - 50, Math.ceil(m + 0.5), gy, 0);
        B.begin().rect(x0, gy - 26, x1, gy - 22, 1);
      }
      for (let k = 0; k < cols; k++) wcColumn(B, c0 + k * pitch, cap, gy, cw);
      // the beam, a tooth over each half gap, and the gable
      B.begin().rect(bL - 3, cap - 9, bR + 3, cap, 1).rect(bL - 3, cap - 1, bR + 3, cap, 0).rect(bL - 3, cap - 6, bR + 3, cap - 5, 0); for (let q = 0; crown - q - 1 >= bL - 1; q++) if (q % 4 < 2) B.rect(crown - q - 1, cap - 5, crown - q, cap - 3, 0).rect(crown + q, cap - 5, crown + q + 1, cap - 3, 0);
      B.begin().poly([[bL - 7, cap - 9], [bR + 7, cap - 9], [crown, cap - 9 - rise]], 1).edge(0, 0, 0, 0);
      B.begin().poly([[bL + 9, cap - 11], [bR - 9, cap - 11], [crown, cap - 5 - rise]], 0); B.begin().poly([[bL + 16, cap - 12], [bR - 16, cap - 12], [crown, cap - 3 - rise]], x => x < crown ? 0.5 : 0.25, "d");
      B.begin().ell(crown, Math.floor(cap - 11 - rise * 0.32) + 0.5, rise * 0.24, rise * 0.24, 1).edge(0, 0, 0, 0);
      // the steps: a lit tread, a dark riser
      for (let k = 0; k < 3; k++) B.begin().rect(bL - 4 - k * 3, gy + k * 4, bR + 4 + k * 3, gy + 3 + k * 4, 1).rect(bL - 4 - k * 3, gy + 3 + k * 4, bR + 4 + k * 3, gy + 4 + k * 4, 0);
      // the queue, from the doors out across the square and toward us; each one is `head` people
      const line = []; let x = mid + gap / 2 + 1; const grow = 1 / Math.max(9, heads - 1), room = 402 - x; let need = 0;
      for (let k = 0; k < heads; k++) need += 3.1 * (3.7 + 3.5 * Math.pow(k * grow, 1.2)); const sq = Math.min(1.25, room / need);
      for (let k = 0; k < heads; k++) { const s = 3.7 + 3.5 * Math.pow(k * grow, 1.2); x += 3.1 * s * sq / 2; line.push([x, 130 + 44 * Math.pow((x - mid) / room, 1.1) - 8.6 * s + (rnd() - 0.5) * 2, s]); x += 3.1 * s * sq / 2; }
      const looks = line.map(() => [wcLook(rnd), ["bag", "book", "fold", "book"][Math.floor(rnd() * 4)]]);
      for (const [px, py, s] of line) wcShade(B, px, py + 8.7 * s, s, -1);
      line.forEach(([px, py, s], k) => wcStand(B, px, py, s, looks[k][0], -1, -1, { arms: looks[k][1] }));
    },
    // The bill in the capital (item 1017): two clubs across a street past midnight, twenty windows
    // between them, d.lit of them lit (how far the bill has come from thrown out to law).
    clubs(B, d, rnd) {
      const gy = 124;
      // the sky, and the assembly's dome at the end of the street
      B.begin().rect(0, 0, WB_W, gy, (x, y) => wcClamp(0.04 + 0.5 * Math.exp(-(((x - 210) / 62) ** 2 + ((y - 96) / 58) ** 2)), 0, 1), "hh");
      for (let k = 0; k < 34; k++) B.dot(Math.round(130 + rnd() * 160), Math.round(3 + rnd() * 50), 1, 1, 0);
      B.begin().rect(180, 76, 240, 112, 0).edge(-1, -1, 1, 0).halo(0); for (let x = 184; x < 236; x += 8) B.rect(x, 84, x + 4, 108, 1).rect(x - 1, 81, x + 5, 83, 1).rect(x - 1, 109, x + 5, 111, 1);
      B.begin().poly([[176, 78], [210, 64], [244, 78]], 0.7, "h").edge(-1, -1, 1, 0); B.begin(); B.clip = (x, y) => y < 66; B.ell(210, 66, 19, 24, (x, y, u) => wcClamp(0.7 - 0.6 * u, 0, 1), "vv").edge(-1, -1, 1, 0).halo(0); B.clip = null; B.begin().rect(207, 34, 213, 43, 0.9).poly([[206, 35], [210, 27], [214, 35]], 0.9).edge(0, 0, 0, 0);
      // the street, wet: it gives the lights back
      B.begin().rect(0, gy - 14, WB_W, WB_H, (x, y) => wcClamp(0.5 + 0.4 * Math.exp(-(((x - 210) / 60) ** 2)) - (y - gy) / 260 - Math.abs(x - 210) / 900, 0, 1), "h").edge(0, -1, 0, null);
      // the two clubs: two storeys and a row under the roof, five across
      const order = [6, 12, 3, 15, 9, 18, 0, 13, 7, 16, 4, 19, 1, 10, 14, 5, 17, 2, 11, 8], on = new Set(order.slice(0, d.lit));
      const house = (l, r, lx, id, gable) => {
        B.begin().rect(l, 22, r, gy + 2, (x) => wcClamp(0.2 + 0.24 * (lx > 0 ? (x - l) : (r - x)) / (r - l), 0, 1), "h").edge(lx, 0, 1, 0);
        B.begin().rect(l - 4, 18, r + 4, 23, (x, y) => y < 20 ? 0.95 : 0.3, "h").rect(l - 3, 66, r + 3, 70, (x, y) => y < 68 ? 0.9 : 0.2, "h").edge(0, 1, 0, 0);
        if (gable) B.begin().poly([[l + 10, 18], [(l + r) / 2, 3], [r - 10, 18]], 0.45, "d").edge(lx, -1, 1, 0); else { B.begin().rect(l + 2, 10, r - 2, 18, (x) => (x - l) % 6 < 3 ? 0.8 : 0).edge(0, -1, 1, 0); }
        for (let k = 0; k < 10; k++) {
          const w = (r - l - 14) / 5, x = l + 7 + (k % 5) * w, y = k < 5 ? 29 : 76, h = k < 5 ? 28 : 30, lit = on.has(id + k), a = x + w * 0.2, b = x + w * 0.8;
          B.begin().rect(a, y, b, y + h, lit ? (px, py) => 1.5 - (py - y) / h * 0.5 : 0.02, lit ? "s" : "flat", lit ? 1 : 0).edge(0, 0, 0, 0).halo(lit ? 1 : 0.75);
          if (k < 5) B.begin().poly([[a - 3, y - 2], [(a + b) / 2, y - 6], [b + 3, y - 2]], 0.9).edge(0, 1, 0, 0);
          if (lit) { const m = Math.round((a + b) / 2); if ((id + k) % 3 !== 1) { const p = m - 3 + (k % 2) * 5; B.ell(p, y + h - 13, 3, 3.6, 0).poly([[p - 6, y + h], [p - 5, y + h - 8], [p + 5, y + h - 8], [p + 6, y + h]], 0); if (k % 3 === 0) B.line(p + 4, y + h - 7, p + 7, y + h - 15, 2, 0); } }
          B.line((a + b) / 2, y, (a + b) / 2, y + h - 1, 1, 0).line(a, y + 10, b, y + 10, 1, 0);
        }
      };
      house(4, 168, 1, 0, true); house(252, 416, -1, 10, false);
      // a sign hung out from each
      for (const [x, s] of [[168, 1], [252, -1]]) { B.begin().line(x, 72, x + s * 18, 72, 1.6, 1).halo(0); B.begin().rect(Math.min(x + s * 3, x + s * 17), 74, Math.max(x + s * 3, x + s * 17), 88, 0.95).edge(0, 0, 0, 0).halo(0); if (s > 0) B.ell(x + 10, 81, 4, 4, 0).ell(x + 10, 81, 2, 2, 1); else B.rect(x - 13, 78, x - 7, 85, 0).rect(x - 7, 79, x - 5, 83, 0); }
      for (const q of order.slice(0, d.lit)) { const left = q < 10, k = q % 10, x = (left ? 11 : 259) + (k % 5 + 0.5) * 30; B.wash(x - 9, gy + 2, x + 9, WB_H, (t, px, py) => Math.min(1, t + (py % 4 < 2 ? 0.3 : 0.1) * (1 - (py - gy) / 70))); }
      // the lamps, and under them the street arguing
      for (const x of [186, 234]) { B.wash(x - 34, 78, x + 34, 150, (t, px, py) => Math.min(1, t + 0.5 * Math.exp(-(((px - x) / 15) ** 2 + ((py - 88) / 17) ** 2)))); B.begin().line(x, 94, x, 146, 2, 0.95).rect(x - 4, 144, x + 4, 148, 0.8).halo(0); B.begin().poly([[x - 5, 82], [x + 5, 82], [x + 3.5, 94], [x - 3.5, 94]], 1).poly([[x - 7, 82], [x, 75], [x + 7, 82]], 0.1).edge(0, 0, 0, 0).halo(0.9); }
      const folk = [[36, 122, 5.6, 1, "fold"], [58, 121, 5.8, -1, "book"], [104, 125, 6, 1, "book"], [127, 124, 5.8, -1, "fold"], [146, 126, 6, -1, "fold"], [198, 121, 6.1, 1, "book"], [222, 121, 6.1, -1, "fold"], [274, 125, 6, 1, "fold"], [298, 124, 5.8, -1, "book"], [350, 122, 5.8, 1, "book"], [372, 123, 5.7, -1, "fold"], [394, 124, 5.9, -1, "fold"]];
      for (const [x, y, s, t, a] of folk) { const lx = x < 186 ? 1 : x > 234 ? -1 : -t, k = wcLook(rnd); wcStand(B, x, y, s, k, lx, t, { arms: a }); if (a === "fold" && x % 4 < 3) B.begin().line(x + t * 0.9 * s, y + 2.4 * s, x + t * 2.3 * s, y + 0.6 * s, 1.1 * s, k.coat, k.rule, 0, 0.8 * s).edge(lx, -1, 1, 0).begin().ell(x + t * 2.5 * s, y + 0.3 * s, 0.5 * s, 0.5 * s, 1).edge(0, 0, 0, 0); }
    },
    // The flats by the river (item 1018): the delegates' new block and the old rows on the near
    // bank, each a storey for every d.step of living: d.high storeys against d.low.
    flats(B, d, rnd) {
      const water = 112;
      wcSky(B, water, 0.22, 0.94, { rule: "hh", clouds: [[64, 24, 56], [350, 40, 50], [170, 12, 30]], sun: [120, 78, 15], rays: 0.12 });
      B.begin().poly([[0, water], [0, 98], [60, 94], [130, 99], [220, 94], [WB_W, 98], [WB_W, water]], 0.42, "h").edge(0, -1, 0, 0); for (const [x, h] of [[18, 14], [32, 18], [48, 12], [156, 14], [170, 19], [186, 13], [404, 20]]) B.begin().ell(x, 98 - h / 2, 7, h / 2 + 3, (px, py, u, v) => wcClamp(0.42 - 0.45 * u - 0.35 * v, 0, 1), "d").edge(-1, -1, 1, 0);
      // the new block, on its quay: a window for each room, balconies, a terrace
      const n = Math.max(1, Math.min(9, d.high)), sh = 10, bl = 226, br = 380, top = 104 - n * sh;
      B.begin().rect(bl, top, 338, 106, 0.98).rect(338, top, br, 106, 0.3, "v").edge(0, 0, 0, 0).halo(1).begin().rect(bl - 3, top - 4, br + 3, top, (x) => x < 338 ? 0.9 : 0.2, "h").edge(0, 0, 0, 0); B.begin().rect(262, top - 13, 296, top - 4, (x) => x < 284 ? 0.95 : 0.3, "h").edge(-1, -1, 0, 0);
      for (let f = 0; f < n; f++) { const y = top + f * sh + 2; for (let k = 0; k < 7; k++) { const x = bl + 5 + k * 15.4; B.begin().rect(x, y, x + 10, y + 6, 1.15, "s", 1).edge(0, 0, 0, 0).line(x + 5, y, x + 5, y + 5, 1, 0); if ((k + f) % 3 === 0) B.begin().rect(x - 2, y + 5, x + 12, y + 8, (px) => (px - x) % 2 ? 0 : 1).edge(0, 0, 0, 0); } for (let k = 0; k < 3; k++) B.rect(342 + k * 13, y, 349 + k * 13, y + 6, 0.95, "flat", 1).rect(345 + k * 13, y, 346 + k * 13, y + 6, 0); B.line(338, y + 7, br - 1, y + 7, 1, 0); }
      B.begin().rect(212, 104, 398, water + 2, (x, y) => y < 106 ? 1 : 0.55, "h").edge(0, 0, 0, 0); for (let x = 220; x < 396; x += 12) B.line(x, 107, x, water, 1, 0);
      { const x = 394; B.begin().line(x, 104, x, 80, 1.6, 0).ell(x, 80, 4.5, 9, 0.2, "vv").edge(-1, -1, 1, 0); }
      // the river, giving back the block and the sky
      B.begin().rect(0, water, WB_W, 150, (x, y) => wcClamp(0.72 - (y - water) / 90 + 0.2 * Math.sin(y * 1.7 + Math.sin(x * 0.05) * 1.5), 0, 1), "h");
      B.wash(bl, water + 2, br, 150, (t, x, y) => { const q = Math.sin(y * 1.9 + x * 0.02) > -0.2; return q ? (x < 338 ? Math.min(1, t + 0.3) : t * 0.5) : t * 0.6; });
      for (let k = 0; k < 26; k++) { const x = bl + rnd() * (br - bl - 12), y = water + 4 + rnd() * 26; B.line(x, y, x + 5 + rnd() * 6, y, 1, 1, "flat", 1); }
      for (let k = 0; k < 26; k++) { const x = rnd() * 400, y = water + 3 + rnd() * 34; B.line(x, y, x + 6 + rnd() * 16, y, 1, k % 2); }
      // the near bank: the old rows, washing between them, those who live there looking across
      B.begin().poly([[0, WB_H], [0, 143], [110, 139], [230, 147], [WB_W, 142], [WB_W, WB_H]], (x, y) => wcClamp(0.72 - (y - 140) / 90, 0, 1), "u3").edge(0, -1, 1, 0).halo(0);
      const m = Math.max(1, Math.min(9, d.low)), t2 = 166 - m * 13;
      B.wash(128, 150, 176, 176, (t, x, y) => x - 128 < (y - 146) * 1.4 ? t * 0.4 : t);
      B.begin().rect(8, t2, 98, 168, 0.7, "h").rect(98, t2, 128, 168, 0.2, "h").edge(-1, 0, 1, 0).halo(0); B.begin().poly([[2, t2 + 1], [16, t2 - 14], [104, t2 - 14], [98, t2 + 1]], (x, y) => 0.4 + ((y - t2) % 4 === 0 ? -0.4 : 0), "z").poly([[104, t2 - 14], [134, t2 + 1], [98, t2 + 1]], 0.1, "d").edge(-1, -1, 1, 0).halo(0);
      for (const x of [30, 74]) { B.begin().rect(x, t2 - 23, x + 9, t2 - 10, (px) => px < x + 4 ? 0.9 : 0.2, "h").edge(-1, -1, 1, 0).halo(0); wcSmoke(B, x + 5, t2 - 27, 5, 5, -4, 2.4, 1, rnd, -1, 0.1); }
      for (let f = 0; f < m; f++) for (let k = 0; k < 5; k++) { const x = 14 + k * 17, y = t2 + 3 + f * 13; B.begin().rect(x, y, x + 8, y + 8, 0).edge(0, 0, 0, 0).halo(1); if ((k * 3 + f) % 4 === 0) B.line(x, y, x + 7, y + 7, 1, 1); else B.line(x + 4, y, x + 4, y + 7, 1, 1); }
      B.line(128, 138, 206, 134, 1, 0); B.begin().rect(205, 130, 208, 172, 0.1).edge(-1, 0, 1, 0).halo(0); for (const [x, w, h, p] of [[134, 13, 15, 0], [150, 9, 19, 0], [162, 15, 12, 0], [181, 9, 17, 0], [193, 9, 13, 0]]) B.begin().poly([[x, 137.6 - (x - 128) / 20], [x + w, 137 - (x + w - 128) / 20], [x + w - 1, 137 + h], [x + 1, 138 + h]], (px) => (px - x) % 5 < 1 ? 0.4 : 1, "v", p).edge(0, 0, 0, 0).halo(0);
      for (const [x, y, s] of [[240, 151, 7.2], [274, 154, 7.6], [306, 150, 7.1], [348, 155, 7.8], [392, 152, 7.4]]) wcBack(B, x + (rnd() - 0.5) * 6, y, s, wcLook(rnd), -1, 6);
    },
    // The scissors (item 1019): the village's scale, a plough in one pan and in the other the
    // d.sacks of grain that now fetch what ten did when both stood at their own cost.
    scales(B, d, rnd) {
      const vx = 210, n = Math.max(1, Math.min(24, d.sacks)), tilt = wcClamp((n - 10) / 60, -0.12, 0.14);
      wcSky(B, 112, 0.3, 0.97, { rule: "h", sun: [330, 86, 20], rays: 0.16, clouds: [[80, 30, 60], [236, 18, 36]], lx: 1 });
      // fields in strips to the skyline, the town's stacks on it to the right, the village to the left
      B.begin().rect(0, 100, WB_W, WB_H, 0.9).edge(0, 0, null, null);
      for (let k = -9; k < 9; k++) B.begin().poly([[vx + k * 24, 104], [vx + (k + 1) * 24, 104], [vx + (k + 1) * 78, WB_H], [vx + k * 78, WB_H]], (x, y) => wcClamp((k & 1 ? 0.92 : 0.6) - (y - 104) / 220, 0, 1), k & 1 ? "h" : k < 0 ? "d3" : "u3");
      B.begin().poly([[0, 106], [0, 98], [90, 93], [200, 99], [300, 95], [WB_W, 99], [WB_W, 106]], 0.4, "h").edge(0, -1, 0, 0);
      for (const [x, h] of [[352, 34], [368, 44], [388, 38], [404, 30]]) { wcSmoke(B, x, 96 - h, 4, 8, -2, 2.6, 1.3, rnd, 1, 0); wcChimney(B, x, 97 - h, 99, 6, -1, 0.1); } B.begin(); for (let x = 340; x < 420; x += 14) B.poly([[x, 100], [x, 86], [x + 14, 92], [x + 14, 100]], 0.1); B.edge(-1, -1, 0.9, 0);
      for (const [x, w] of [[20, 24], [46, 20], [70, 26], [100, 18]]) B.begin().rect(x, 88, x + w, 101, 0.75, "h").poly([[x - 4, 90], [x + w / 2, 76], [x + w + 4, 90]], 0.35, "s").edge(1, -1, 1, 0).halo(0).rect(x + w / 2 - 2, 93, x + w / 2 + 2, 101, 0);
      // the scale: a post on trodden ground, the beam, chains, two pans
      B.wash(20, 150, 400, WB_H, (t, x, y) => ((x - 210) / 190) ** 2 + ((y - 168) / 13) ** 2 < 1 ? Math.min(1, t * 0.4 + 0.5) : t); for (const x of [92, 328]) B.wash(x - 76, 158, x + 70, 174, (t, px, py) => ((px - x) / 70) ** 2 + ((py - 167) / 6) ** 2 < 1 ? 0.12 : t);
      B.begin().poly([[vx - 6, 26], [vx + 6, 26], [vx + 8, 168], [vx - 8, 168]], (x) => 0.35 + (x - vx) / 14, "v").poly([[vx - 34, 172], [vx - 26, 164], [vx + 26, 164], [vx + 34, 172]], 0.7, "h").edge(1, -1, 1, 0).halo(0); for (const s of [-1, 1]) B.begin().line(vx + s * 26, 166, vx + s * 4, 128, 5, 0.6, "h").edge(1, -1, 1, 0).halo(0);
      const L = 118, end = s => [vx + s * L * Math.cos(tilt), 30 + s * L * Math.sin(tilt)];
      B.begin().line(...end(-1), vx, 28, 5, 1, "flat", 0, 10).line(vx, 28, ...end(1), 10, 1, "flat", 0, 5).edge(1, -1, 1, 0).halo(0); B.begin().ell(vx, 28, 8, 8, 0.95).edge(0, 0, 0, 0).halo(0).ell(vx, 28, 3, 3, 0); B.begin().poly([[vx - 3, 20], [vx, 4], [vx + 3, 20]], 1, "flat", 1).edge(0, 0, 0, 0).halo(0);
      const pan = s => { const [ex, ey] = end(s), y = 144 + s * L * Math.sin(tilt) * 0.62; for (const q of [-64, 64]) { const l = Math.hypot(q, y - ey), m = Math.round(l / 2.6); for (let k = 0; k <= m; k++) { const x = ex + q * k / m, yy = ey + (y - ey) * k / m; B.rect(x - 1, yy - 1, x + 1, yy + 1, 0); } } B.begin().ell(ex, ey, 3.5, 3.5, 0.9).edge(0, 0, 0, 0); return [ex, y]; };
      const [ax, ay] = pan(-1), [bx, by] = pan(1);
      // the plough: beam, handles, share and coulter
      B.begin().line(ax - 58, ay - 26, ax + 8, ay - 16, 5, 0.2, "h", 0, 6).line(ax + 4, ay - 14, ax + 56, ay - 50, 4.5, 0.3, "h", 0, 3).line(ax + 14, ay - 8, ax + 60, ay - 38, 4, 0.2, "h", 0, 3).edge(1, -1, 1, 0).halo(1);
      B.begin().poly([[ax - 34, ay - 1], [ax - 6, ay - 21], [ax + 18, ay - 17], [ax + 24, ay - 3], [ax - 4, ay - 1]], (x, y) => 1.5 - (y - ay + 21) / 20, "s", 1).edge(1, -1, 1, 0).halo(0); B.begin().line(ax - 27, ay - 24, ax - 32, ay - 4, 3, 0).halo(1); B.begin().ell(ax - 52, ay - 9, 9, 9, 0).ell(ax - 52, ay - 9, 6, 6, 1); for (let k = 0; k < 3; k++) { const t = k / 3 * Math.PI + 0.4; B.line(ax - 52 - Math.cos(t) * 7, ay - 9 - Math.sin(t) * 7, ax - 52 + Math.cos(t) * 7, ay - 9 + Math.sin(t) * 7, 1.4, 0); } B.halo(1);
      // the sacks
      const cols = n > 18 ? 8 : n > 12 ? 7 : n > 6 ? 6 : 4, q = 0.86, rows = []; { let left = n, c = cols; while (left > 0 && c > 0) { const m = Math.min(left, c); rows.push(m); left -= m; c--; } if (left) rows[rows.length - 1] += left; }
      rows.forEach((m, r) => { for (let k = 0; k < m; k++) { const x = bx + (k - (m - 1) / 2) * 14.4 + (rnd() - 0.5), y = by - r * 12.5; B.begin().ell(x, y - 6.8 * q, 7.2 * q, 7.6 * q, (px, py, u, v) => wcClamp(0.98 - 0.6 * Math.max(0, -u + 0.1) - 0.25 * Math.max(0, v), 0, 1), "z").rect(x - 6.4 * q, y - 5 * q, x + 6.4 * q, y, (px) => px > x - 2 ? 0.9 : 0.4, "z").poly([[x - 3.4 * q, y - 17 * q], [x, y - 16 * q], [x + 3.6 * q, y - 17.6 * q], [x + 1.6 * q, y - 13 * q], [x - 1.6 * q, y - 13 * q]], 1).edge(0, 0, 0, 0).halo(0); } });
      for (const [x, y] of [[ax, ay], [bx, by]]) B.begin().rect(x - 66, y, x + 66, y + 3, 1).poly([[x - 66, y + 3], [x + 66, y + 3], [x + 48, y + 9], [x - 48, y + 9]], 0.25, "h").edge(1, 0, 0, 0).halo(0);
      // two of the farm assembly, counting
      wcStand(B, 184, 112, 6.8, { hat: "scarf", coat: 0.5, build: 1, lean: 0.1, rule: "s" }, 1, 1, { arms: "book" }); wcStand(B, 158, 113, 6.8, { hat: "brim", coat: 0.05, build: 1.05, lean: 0, rule: "z" }, 1, 1, {}); wcStand(B, 238, 113, 6.8, { hat: "cap", coat: 0.05, build: 1, lean: 0, rule: "z" }, 1, 1, {});
    },
    // ---- the rest of the questions (items 1035 to 1043) ----
    // The preacher under the oak (item 1035): twenty listening on the slope, d.up of them on their
    // feet (how clearly the villages see their own case, in twentieths).
    preacher(B, d, rnd) {
      const slope = x => 118 - 24 * Math.exp(-(((x - 296) / 92) ** 2)) + (x < 150 ? (150 - x) * 0.05 : 0);
      wcSky(B, 124, 0.22, 0.98, { rule: "hh", sun: [128, 96, 22], rays: 0.24, clouds: [[60, 34, 50], [180, 22, 40]] });
      // far fields in strips, the lord's tower on the skyline
      B.begin().poly([[0, 128], [0, 104], [60, 98], [130, 106], [220, 100], [WB_W, 108], [WB_W, 128]], (x, y) => 0.7 - 0.2 * (Math.floor(x / 26) % 2), "d3").edge(0, -1, 0, null);
      B.begin().rect(28, 74, 42, 101, (x) => x < 36 ? 0.9 : 0.25, "h").rect(42, 86, 62, 101, (x) => x < 54 ? 0.9 : 0.3, "h").edge(-1, -1, 0, 0); for (let x = 27; x < 43; x += 5) B.rect(x, 71, x + 3, 75, 0); B.rect(33, 80, 36, 86, 0);
      // the hill
      const land = []; for (let x = 0; x <= WB_W; x += 10) land.push([x, slope(x)]);
      B.begin().poly([...land, [WB_W, WB_H], [0, WB_H]], (x, y) => wcClamp(1.0 - (y - slope(x)) / 260 - Math.max(0, x - 300) / 420, 0, 1), "u3").edge(0, -1, 0, null);
      for (let k = 0; k < 46; k++) { const x = rnd() * WB_W, y = slope(x) + 6 + rnd() * 56; B.line(x, y, x + 1, y - 3, 1, 0).line(x + 3, y, x + 4, y - 2, 1, 0); }
      // the oak: roots, a forked trunk, its crown in lobes lit from the left, light coming through
      B.wash(290, 92, WB_W, 150, (t, x, y) => ((x - 372) / 66) ** 2 + ((y - 116) / 17) ** 2 < 1 ? t * 0.4 : t);
      B.begin().poly([[318, slope(318) + 6], [332, 84], [328, 52], [316, 34], [324, 30], [338, 46], [342, 28], [350, 28], [351, 50], [366, 34], [371, 39], [356, 62], [356, 86], [372, slope(372) + 8], [352, slope(352) + 3], [344, slope(344) + 9], [336, slope(336) + 3]], (x, y) => wcClamp(0.6 - (x - 326) / 40 + 0.15 * Math.sin(x * 1.3), 0, 1), "vv").edge(-1, -0.3, 1, 0).halo(0);
      const lobes = [[352, 12, 40, 22], [300, 30, 30, 17], [398, 28, 32, 19], [326, 18, 34, 20], [376, 14, 34, 20], [276, 40, 18, 11], [342, 32, 26, 13], [404, 46, 20, 11]];
      for (const [x, y, a, b] of lobes) { B.begin().ell(x, y, a, b, (px, py, u, v) => wcClamp(0.36 - 0.42 * u - 0.5 * v + (WC_BAYER[(py >> 1) & 7][(px >> 1) & 7] - 0.5) * 0.7, 0, 1), "d"); for (let k = 0; k < 11; k++) { const t = k / 11 * 6.283; B.ell(x + Math.cos(t) * a * 0.94, y + Math.sin(t) * b * 0.92, 5, 4, (px, py, u, v) => wcClamp(0.3 - 0.45 * Math.cos(t) - 0.4 * Math.sin(t) - 0.2 * u, 0, 1), "d"); } B.edge(-1, -1, 1, 0); }
      // the preacher on a root, one arm out, a staff, the book in the pigment
      const px = 288, py = 62, s = 7; wcShade(B, px, slope(px) + 2, s, -1);
      B.begin().line(px + 15, py + 2, px + 17, slope(px) + 2, 2, 0).halo(1);
      wcStand(B, px, py - 29 + 0, s, { hat: "bare", coat: 0.03, build: 1.1, lean: -0.1, rule: "z" }, -1, -1, {});
      B.begin().poly([[px - 9, py + 8], [px + 9, py + 8], [px + 11, slope(px) - 1], [px - 11, slope(px) - 1]], (x) => 0.06 + 0.5 * Math.max(0, (px - 3 - x) / 9), "z").edge(-1, -0.4, 1, 0).halo(0);
      B.begin().line(px - 5, py - 12, px - 22, py - 24, 5.5, 0.05, "z", 0, 4).edge(-1, -1, 1, 0).halo(0).begin().ell(px - 24, py - 26, 3, 3, 1).edge(0, 0, 0, 0); B.begin().line(px + 3, py - 10, px - 7, py - 2, 5, 0.05, "z").edge(-1, -1, 1, 0); B.begin().poly([[px - 16, py - 7], [px - 6, py - 4], [px - 5, py + 3], [px - 15, py]], 1, "flat", 1).edge(0, 0, 0, 0).halo(0).line(px - 13, py - 4, px - 8, py - 2, 1, 2);
      // the twenty: three rows down the slope; those who see it stand
      const order = [2, 9, 14, 5, 17, 11, 0, 7, 19, 12, 4, 15, 8, 1, 18, 6, 13, 3, 10, 16], up = new Set(order.slice(0, d.up)), spots = [];
      for (const [m, y, q, x0, step] of [[6, 119, 4.6, 24, 38], [7, 137, 5.4, 14, 45], [7, 156, 6.4, 36, 56]]) for (let k = 0; k < m; k++) spots.push([x0 + k * step + (rnd() - 0.5) * 5, y + (rnd() - 0.5) * 3, q]);
      spots.forEach(([x, y, q], k) => { const look = wcLook(rnd); if (up.has(k)) { wcShade(B, x, y + 5 * q, q, -1); wcStand(B, x, y - 3.4 * q, q, look, -1, 1, {}); } else { wcShade(B, x, y + 4.6 * q, q * 0.8, -1); wcBack(B, x, y + q, q, look, -1, 3.8); } });
    },
    // The strongroom (item 1036): its round door swung back on twenty shelves of coin, d.full of
    // them stacked (the profit left to the owners out of all that is made, in twentieths).
    vault(B, d, rnd) {
      B.begin().rect(0, 0, WB_W, WB_H, (x, y) => wcClamp(0.5 - Math.hypot((x - 214) / 330, (y - 80) / 190), 0, 1), "h");
      // steel plates on the wall, riveted
      for (const x of [0, 62, 330, 392]) { B.line(x, 0, x, 150, 1, 0).line(x + 1, 0, x + 1, 150, 1, 0.9); for (let y = 6; y < 148; y += 12) B.rect(x + 5, y, x + 7, y + 2, 1).rect(x - 6, y, x - 4, y + 2, 1); }
      B.begin().rect(0, 150, WB_W, WB_H, (x, y) => wcClamp(0.95 - Math.abs(x - 214) / 260 - (y - 150) / 90, 0, 1), "h").edge(0, -1, 0, null); for (let k = -7; k < 8; k++) B.line(214 + k * 36, 150, 214 + k * 56, WB_H, 1, 0);
      // the opening: a stepped ring, and the light inside
      const cx = 214, cy = 82, R = 76; B.begin().ell(cx, cy, R, R, (x, y, u, v) => wcClamp(0.6 - 0.45 * u - 0.45 * v, 0, 1), "d").edge(-1, -1, 1, 0).halo(0); B.begin().ell(cx, cy, R - 6, R - 6, (x, y, u, v) => wcClamp(0.5 + 0.4 * u + 0.4 * v, 0, 1), "u").edge(1, 1, 1, 0); B.begin().ell(cx, cy, R - 11, R - 11, 0); B.clip = (x, y) => (x - cx) ** 2 + (y - cy) ** 2 < (R - 12) ** 2;
      B.begin().rect(cx - R, cy - R, cx + R, cy + R, (x, y) => wcClamp(0.42 - Math.hypot(x - cx, y - cy) / 260, 0, 1), "vv");
      // twenty shelves: five across, four down
      const w = 25, h = 28, l = cx - 2.5 * w, t = cy - 2 * h + 2; const order = [12, 7, 17, 11, 13, 6, 8, 16, 18, 2, 1, 3, 10, 14, 5, 9, 15, 19, 0, 4], on = new Set(order.slice(0, d.full));
      B.clip = (x, y) => (x - cx) ** 2 + (y - cy) ** 2 < (R - 12) ** 2;
      for (let k = 0; k < 20; k++) { const x = l + (k % 5) * w, y = t + Math.floor(k / 5) * h; B.begin().rect(x + 1, y + 1, x + w - 1, y + h - 3, 0); B.begin().rect(x, y + h - 4, x + w, y + h - 1, 1).rect(x - 1, y, x + 1, y + h, 0.8).edge(0, 1, 0, 0);
        if (on.has(k)) for (let c = 0; c < 3; c++) { const m = 4 + ((k * 5 + c * 3) % 4), a = x + 2.5 + c * 7; for (let q = 0; q < m; q++) { const b = y + h - 7 - q * 2.8; B.begin().rect(a, b, a + 6, b + 2.8, (px) => px < a + 3 ? 1.6 : 1, "flat", 1); B.line(a, b + 2, a + 6, b + 2, 1, 0); } } }
      B.clip = null;
      // the door, on its hinge at the left: seen nearly edge on, bolts out round it, the wheel
      B.wash(14, 146, 160, 166, (q, x, y) => ((x - 88) / 72) ** 2 + ((y - 157) / 8) ** 2 < 1 ? q * 0.2 : q);
      B.begin().rect(120, 56, 142, 66, 0.7, "h").rect(120, 98, 142, 108, 0.7, "h").edge(-1, -1, 1, 0).halo(0);
      for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283 + 0.26, x = 84 + Math.cos(a) * 45, y = cy + Math.sin(a) * 76; B.begin().line(84 + Math.cos(a) * 38, cy + Math.sin(a) * 66, x, y, 7, 0.95).edge(-1, -1, 1, 0).halo(0); }
      B.begin().ell(94, cy, 41, 70, 0.15, "v").edge(1, 1, 0.9, 0).halo(0); B.begin().ell(82, cy, 41, 70, (x, y, u, v) => wcClamp(0.72 - 0.35 * u - 0.4 * v, 0, 1), "d").edge(-1, -1, 1, 0).halo(0); B.begin().ell(82, cy, 31, 55, (x, y, u, v) => wcClamp(0.5 + 0.35 * u + 0.4 * v, 0, 1), "u").edge(1, 1, 1, 0);
      B.begin(); for (let a = 0; a < 150; a++) { const q = a / 75 * Math.PI; B.rect(82 + Math.cos(q) * 13 - 1.5, cy + Math.sin(q) * 23 - 1.5, 82 + Math.cos(q) * 13 + 1.5, cy + Math.sin(q) * 23 + 1.5, 1); } for (let k = 0; k < 3; k++) { const q = k / 3 * Math.PI + 0.5; B.line(82 - Math.cos(q) * 17, cy - Math.sin(q) * 30, 82 + Math.cos(q) * 17, cy + Math.sin(q) * 30, 2.4, 1); } B.ell(82, cy, 4, 6, 1).edge(-1, -1, 1, 1).halo(0);
      // the investors, hats on, one with the balance sheet
      for (const [x, y, s, t2, a] of [[318, 98, 8, -1, "book"], [350, 95, 8.4, -1, "fold"], [386, 99, 8, -1, "fold"]]) { wcShade(B, x, y + 8.6 * s, s, -1); wcStand(B, x, y, s, { hat: "brim", coat: 0.03, build: 1.12 + (x % 3) * 0.06, lean: 0, rule: "z" }, -1, t2, { arms: a }); B.begin().rect(x - 0.75 * s, y - 2.5 * s, x + 0.75 * s, y - 0.6 * s, (px) => px < x - 2 ? 0.8 : 0.05, "v").edge(-1, -1, 1, 0).halo(0); }
    },
    // The war chest (item 1037): the paymaster's table in the barrack yard, the chest open on it
    // with d.coins coins at the bottom, one for each in the treasury, and the company drawn up to be paid.
    chest(B, d, rnd) {
      const gy = 112;
      wcSky(B, gy, 0.16, 0.8, { rule: "h", clouds: [[70, 20, 60], [250, 30, 70], [380, 14, 40]], dim: 0.2 });
      // barracks round the yard
      B.begin().rect(0, 60, WB_W, gy, (x) => 0.62 - 0.25 * x / WB_W, "h").edge(0, -1, 1, 0); B.begin().poly([[-4, 62], [10, 40], [410, 40], [424, 62]], (x, y) => 0.3 + ((y - 40) % 6 < 1 ? -0.25 : 0), "s").edge(0, -1, 1, 0); for (const x of [60, 200, 340]) B.begin().rect(x, 28, x + 14, 46, (px) => px < x + 7 ? 0.8 : 0.2, "h").edge(-1, -1, 1, 0).halo(0);
      for (let x = 14; x < 410; x += 29) { if (x > 185 && x < 230) continue; B.begin().rect(x, 72, x + 12, 90, 0).edge(0, 0, 0, 0).halo(1).line(x + 6, 72, x + 6, 90, 1, 0.9).line(x, 80, x + 11, 80, 1, 0.9); } B.begin().rect(194, 68, 226, gy, 0).ell(210, 70, 16, 11, 0).halo(1);
      B.begin().line(270, gy + 4, 270, 6, 2.4, 1).halo(0); wcCloth(B, 271, 8, 316, 30, { wave: 2, folds: 2, ph: 1, hem: 0.8 });
      B.begin().rect(0, gy, WB_W, WB_H, (x, y) => wcClamp(1 - (y - gy) / 130, 0, 1), "h").edge(0, -1, 0, null); for (let k = 0; k < 40; k++) { const x = rnd() * WB_W, y = gy + 4 + rnd() * 60; B.line(x, y, x + 5 + rnd() * 8, y, 1, 0); }
      // the company: greatcoats, caps, packs; rifles grounded
      for (const [m, y, s, x0, step] of [[8, 88, 5, 214, 25], [7, 101, 6, 222, 31]]) for (let k = 0; k < m; k++) {
        const x = x0 + k * step; wcShade(B, x, y + 8.6 * s, s, -1); wcStand(B, x, y, s, { hat: "cap", coat: k % 3 ? 0.05 : 0.4, build: 1, lean: 0, rule: "z" }, -1, -1, {});
        B.begin().rect(x + 0.9 * s, y + 1.4 * s, x + 2.2 * s, y + 4 * s, 0.55, "h").edge(-1, -1, 1, 0).halo(0); B.begin().line(x - 1.9 * s, y - 0.6 * s, x - 1.6 * s, y + 8.4 * s, 1.6, 0).halo(1);
      }
      // the paymaster behind the table, hands open; a clerk with the roll
      wcFacing(B, 64, 86, 9, { hat: "cap", coat: 0.04, build: 1.1, lean: 0, rule: "z" }, -1, 6); wcFacing(B, 24, 92, 8, { hat: "bare", coat: 0.5, build: 1, lean: 0.2, rule: "s" }, -1, 5);
      B.begin().line(48, 110, 40, 122, 6, 0.05, "z").line(80, 110, 90, 121, 6, 0.05, "z").edge(-1, -1, 1, 0).halo(0); B.begin().ell(39, 124, 4, 3, 1).ell(91, 123, 4, 3, 1).edge(0, 0, 0, 0);
      // the table and the chest, seen from above enough to look into it
      B.wash(0, 160, 210, WB_H, (t, x, y) => ((x - 100) / 112) ** 2 + ((y - 170) / 9) ** 2 < 1 ? t * 0.25 : t);
      B.begin().poly([[8, 128], [178, 128], [192, 148], [-6, 148]], (x) => wcClamp(1.02 - x / 420, 0, 1), "h").rect(-6, 148, 192, 154, 0.12).edge(-1, -1, 1, 0).halo(0); for (const x of [2, 178]) B.begin().rect(x, 154, x + 7, 176, 0.4, "v").edge(-1, 0, 1, 0);
      B.begin().poly([[4, 131], [32, 131], [30, 143], [0, 143]], 1).edge(0, 0, 0, 0); for (let y = 133; y < 142; y += 2) B.line(6, y, 26, y, 1, 0);
      B.begin().poly([[96, 106], [174, 106], [170, 78], [100, 78]], (x, y) => 0.55 - (x - 98) / 200, "h").edge(-1, -1, 1, 0).halo(0); for (const x of [108, 135, 160]) B.rect(x, 79, x + 4, 106, 0);
      B.begin().poly([[96, 105], [174, 105], [182, 137], [88, 137]], 0.02).edge(0, 0, 1, 1).halo(0);
      for (let k = Math.min(40, d.coins) - 1; k >= 0; k--) { const r = Math.floor(k / 10), x = 96 + (k % 10) * 8 + (r % 2) * 2, y = 131 - r * 6; B.rect(x, y, x + 6, y + 4, 1, "flat", 1).rect(x + 1, y - 1, x + 5, y, 1).rect(x + 1, y + 4, x + 5, y + 5, 1, "flat", 1).rect(x, y, x + 2, y + 2, 1); }
      B.begin().rect(88, 137, 182, 152, (x) => 0.72 - (x - 90) / 170, "h").edge(-1, -1, 1, 0).halo(0); for (const x of [100, 133, 166]) B.rect(x, 137, x + 5, 152, 0).line(x + 2, 139, x + 2, 150, 1, 1); B.begin().rect(129, 140, 141, 149, 1).edge(0, 0, 0, 0).halo(0).rect(134, 143, 136, 147, 0);
    },
    // The commons (item 1038): twenty lengths of the lords' hedge across the common grazing, d.down of
    // them levelled; behind it the flock, before it d.heads of those it shuts out.
    commons(B, d, rnd) {
      const hz = 66;
      wcSky(B, hz, 0.3, 0.95, { rule: "hh", clouds: [[110, 26, 64], [270, 18, 46], [370, 34, 50]] });
      B.begin().poly([[0, hz + 2], [0, 56], [80, 50], [170, 58], [260, 49], [350, 56], [WB_W, 50], [WB_W, hz + 2]], 0.6, "d2").edge(0, -1, 0, null);
      B.begin().rect(0, hz, WB_W, WB_H, (x, y) => wcClamp(0.96 - (y - hz) / 210, 0, 1), "u3");
      // the great house in its park, and the village huddled at the other side
      B.begin().rect(316, 38, 386, 68, (x) => x < 366 ? 0.95 : 0.35, "h").edge(0, 0, 0, 0).poly([[312, 39], [322, 28], [380, 28], [390, 39]], 0.25, "s").edge(-1, -1, 0, 0); for (let x = 322; x < 384; x += 10) B.rect(x, 43, x + 4, 50, 0).rect(x, 55, x + 4, 62, 0); B.begin().rect(346, 54, 354, 68, 0).halo(1); for (const x of [330, 370]) B.begin().rect(x, 20, x + 6, 30, 0.2).edge(-1, 0, 1, 0);
      for (const [x, w] of [[14, 24], [44, 20], [68, 24]]) B.begin().rect(x, 58, x + w, 70, 0.7, "h").poly([[x - 4, 60], [x + w / 2, 46], [x + w + 4, 60]], 0.3, "s").edge(-1, -1, 1, 0).halo(0).rect(x + w / 2 - 2, 63, x + w / 2 + 2, 70, 0);
      // the flock
      for (let k = 0; k < 17; k++) { const x = 122 + (k * 61) % 270 + rnd() * 8, y = 80 + (k * 7) % 22, q = 0.7 + (y - 78) / 40; B.begin().ell(x, y, 7 * q, 4.6 * q, (px, py, u, v) => wcClamp(1.1 - 0.4 * Math.max(0, u) - 0.5 * Math.max(0, v), 0, 1), "d").edge(0, 0, 0, 0); B.begin().ell(x - 7.5 * q, y - 1.5 * q, 2.6 * q, 2.2 * q, 0); for (const l of [-4, -1.5, 2, 4.5]) B.line(x + l * q, y + 4 * q, x + l * q, y + 7.5 * q, 1, 0); }
      // the lord's rider along the hedge
      { const x = 268, y = 88; wcShade(B, x, y + 23, 6, -1); B.begin().ell(x, y, 17, 7.5, (px, py, u, v) => 0.05 + 0.6 * Math.max(0, -v - u * 0.3 - 0.3), "h").poly([[x - 12, y - 5], [x - 25, y - 20], [x - 32, y - 14], [x - 30, y - 11], [x - 23, y - 11], [x - 15, y + 3]], 0.05).edge(-1, -1, 1, 0).halo(0); for (const [a, b] of [[-13, -16], [-9, -6], [10, 9], [14, 18]]) B.begin().line(x + a, y + 4, x + b, y + 22, 3, 0, "flat", 0, 1.8).edge(-1, 0, 0.9, 0); B.begin().line(x + 16, y - 2, x + 22, y + 12, 3, 0); wcStand(B, x + 1, y - 29, 5.6, { hat: "brim", coat: 0.05, build: 1.05, lean: 0, rule: "z" }, -1, -1, {}); B.begin().ell(x + 2, y + 1, 11, 7, 0.05).line(x - 1, y - 3, x - 5, y + 12, 4, 0.1).edge(-1, -1, 1, 0); B.begin().line(x - 9, y - 14, x - 24, y - 34, 1.6, 0).halo(1); }
      // twenty lengths of it: a clipped quickset on its bank; a length down is stakes, brush and a gap
      const order = [9, 10, 4, 15, 8, 11, 3, 16, 5, 14, 7, 12, 2, 17, 0, 19, 6, 13, 1, 18], gone = new Set(order.slice(0, d.down)), L = 21, top = x => 108 + 2 * Math.sin(x * 0.05);
      for (let k = 0; k < 20; k++) {
        const x = k * L;
        if (gone.has(k)) { for (let q = 0; q < 6; q++) { const a = x + 2 + rnd() * 16, b = 128 + rnd() * 6; B.line(a, b, a + (rnd() - 0.5) * 14, b - 2 - rnd() * 5, 1, 0); } B.begin().poly([[x + 5, 131], [x + 6, 122], [x + 9, 131]], 0.9).edge(0, 0, 0, 0); continue; }
        if (d.fence) {   // the lord's fence, new and pale: posts, three rails, a shadow under it
          B.begin().rect(x, 112, x + L, 115, 0.98).rect(x, 119, x + L, 122, 0.98).rect(x, 126, x + L, 129, 0.98).edge(-1, -1, 1, 0).halo(0); B.begin().poly([[x + 8, 134], [x + 8, 108], [x + 10.5, 104], [x + 13, 108], [x + 13, 134]], (px) => px < x + 10 ? 1 : 0.6, "h", 1).edge(-1, -1, 1, 0).halo(0); continue; }
        B.begin().rect(x, top(x), x + L, 134, (px, py) => wcClamp(0.5 - (py - 108) / 46 + (WC_BAYER[(py >> 1) & 7][(px >> 1) & 7] - 0.5) * 0.6, 0, 1), "d"); for (let q = 0; q < 5; q++) B.ell(x + 2 + q * 4.3, top(x) + (q % 2), 3.4, 3, (px, py, u, v) => wcClamp(0.75 - 0.5 * v - 0.4 * u, 0, 1), "d"); B.edge(-1, -1, 1, 0); for (let q = 0; q < 3; q++) { const a = x + rnd() * 19, b = 113 + rnd() * 16; B.rect(a, b, a + 2, b + 2, 1, "flat", 1); }
      }
      B.begin().poly([[0, 134], [WB_W, 134], [WB_W, 141], [0, 140]], 0.25, "h").edge(0, 1, 0, null);
      // those outside it: spades and hooks
      const crowd = wcRanks(d.heads, 8, 412, d.heads > 10 ? 157 : 153, d.heads > 10 ? 6.6 : 7.6, rnd);
      crowd.forEach(([x, y, s, k], j) => { if (j % 2 === 0) { const h = x + 2.2 * s; B.begin().line(h, y + 5 * s, h + 1, y - 2.8 * s, 1.8, 1).halo(0); if (j % 4) B.begin().poly([[h - 3, y - 2.6 * s], [h + 5, y - 2.6 * s], [h + 4, y - 4.6 * s], [h - 2, y - 4.6 * s]], 0.9).edge(0, 0, 0, 0); else B.begin().line(h, y - 2.8 * s, h - 5, y - 4 * s, 2, 1).line(h - 5, y - 4 * s, h - 9, y - 3 * s, 2, 1).halo(0); } });
      for (const [x, y, s, k] of crowd) wcBack(B, x, y, s, k, -1, 6);
    },
    // The machine shop (item 1039): twenty lathes under one shaft, a hand at d.manned of them (the
    // share of the wage workers who have work). Over them hangs the banner, or the clock at the tenth hour.
    shop(B, d, rnd) {
      const vx = 210, hz = 58;
      B.begin().rect(0, 0, WB_W, WB_H, 0.1, "h");
      // sawtooth roof lights: light falling left to right
      for (let k = 0; k < 6; k++) { const x = k * 76 - 24; B.begin().poly([[x, 40], [x + 30, 4], [x + 34, 4], [x + 34, 40]], (px, py) => 0.95 - (px - x) / 90, "vv").edge(-1, -1, 1, 0); for (let q = 1; q < 4; q++) B.line(x + 34 - q * 8, 40, x + 34 - q * 8, 6 + q * 9, 1, 0); }
      B.begin().rect(0, 40, WB_W, 46, 0.65, "h").edge(-1, -1, 1, 0).rect(0, 46, WB_W, 92, (x) => wcClamp(0.42 - Math.abs(x - vx) / 700, 0, 1), "h").edge(0, 0, null, null);
      for (let k = 0; k < 9; k++) { const x = 10 + k * 48; B.begin().rect(x, 54, x + 24, 80, (px, py) => wcClamp(1 - (py - 54) / 70, 0, 1), "d").edge(0, 0, 1, 1); for (let q = 8; q < 24; q += 8) B.line(x + q, 54, x + q, 80, 1, 0); B.line(x, 67, x + 24, 67, 1, 0); }
      B.begin().rect(0, 90, WB_W, WB_H, (x, y) => wcClamp(1.02 - (y - 90) / 240 - Math.abs(x - vx) / 900, 0, 1), "h").edge(0, -1, 0, null); for (let k = -12; k < 13; k++) B.line(vx + k * 20, 90, vx + k * 62, WB_H, 1, 0);
      // the shaft and its pulleys
      B.begin().rect(0, 48, WB_W, 51, 0.95).edge(0, 1, 0, 0);
      const rows = [[8, 104, 4.3, 24, 50], [7, 131, 5.8, 32, 60], [5, 163, 7.6, 40, 86]], order = [10, 3, 16, 7, 13, 0, 18, 5, 11, 2, 14, 8, 19, 6, 12, 1, 17, 9, 4, 15], on = new Set(order.slice(0, d.manned)); let n = 0;
      for (const [m, y, s, x0, st] of rows) for (let k = 0; k < m; k++, n++) {
        const x = x0 + k * st, w = s * 3.6;
        // the belt from the shaft; it hangs slack where nobody works
        if (on.has(n)) B.line(x + w * 0.55, 51, x + w * 0.55, y - s * 1.4, 1, 0).line(x + w * 0.55 + 1, 51, x + w * 0.55 + 1, y - s * 1.4, 1, 1); 
        wcShade(B, x + w * 0.3, y + 1, s * 1.1, -1);
        if (on.has(n)) wcStand(B, x - s * 0.6, y - 8.4 * s + 2 - s * 0.4, s, wcLook(rnd), -1, 1, {});
        // the lathe: a bed on two legs, headstock and wheel, a bar of work in the pigment as it turns
        B.begin().rect(x - w * 0.1, y - 3 * s, x + w, y - 2.1 * s, 0.75, "h").rect(x, y - 2.1 * s, x + s * 0.7, y, 0.3, "v").rect(x + w - s * 0.9, y - 2.1 * s, x + w - s * 0.2, y, 0.3, "v").rect(x + w * 0.42, y - 4.4 * s, x + w * 0.72, y - 3 * s, 0.6, "h").edge(-1, -1, 1, 0).halo(0);
        B.begin().ell(x + w * 0.58, y - 3.7 * s, s * 1.05, s * 1.05, (px, py, u, v) => { const q = u * u + v * v; return q > 0.5 || q < 0.07 || (s > 5 && Math.abs(u) < 0.14) || (s > 5 && Math.abs(v) < 0.14) ? 1 : 0; }).edge(0, 0, 0, 0).halo(0);
        B.begin().rect(x, y - 3.8 * s, x + w * 0.4, y - 3.3 * s, on.has(n) ? 1.4 : 0.1, "flat", on.has(n) ? 1 : 0).edge(0, 0, 0, 0);
      }
      if (d.clock) { B.begin().ell(vx, 31, 27, 27, 0.2).halo(0).ell(vx, 31, 25, 25, 1).edge(-1, -1, 1, 0).halo(1); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283; B.line(vx + Math.sin(a) * 19, 31 - Math.cos(a) * 19, vx + Math.sin(a) * 22.5, 31 - Math.cos(a) * 22.5, k % 3 ? 1 : 2, 0); } B.line(vx, 31, vx, 13, 2, 0).line(vx, 31, vx - 11, 24, 3, 1, "flat", 1).rect(vx - 2, 29, vx + 2, 33, 0); }
      else { B.begin().line(vx - 74, 8, vx + 74, 8, 3, 1).halo(0); wcCloth(B, vx - 68, 10, vx + 68, 47, { wave: 2, folds: 5, ph: 0.4, hem: 1 }); B.begin().ell(vx, 28, 11, 11, 0).edge(0, 0, 0, 0); for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283; B.line(vx, 28, vx + Math.cos(a) * 14, 28 + Math.sin(a) * 14, 4, 0); } B.ell(vx, 28, 4.5, 4.5, 1, "flat", 1); for (const x of [vx - 62, vx - 30, vx + 30, vx + 62]) B.line(x, 7, x, 11, 2, 0); }
    },
    // The decree (item 1040): the council house shut, the decree pasted on its doors, a line of
    // rifles across the steps, and before them d.heads of the angry, each one for d.head people.
    decree(B, d, rnd) {
      const m = 210;
      wcSky(B, 100, 0.06, 0.5, { rule: "hh", clouds: [[50, 26, 80], [230, 16, 70], [380, 32, 70]], dim: 0.45 });
      // roofs either side
      for (const [x, w, h] of [[-4, 44, 40], [38, 38, 54], [338, 40, 50], [376, 50, 36]]) { B.begin().rect(x, h, x + w, 122, 0.12, "h").poly([[x - 3, h + 2], [x + w / 2, h - 16], [x + w + 3, h + 2]], 0.04).edge(-1, -1, 0.9, 0).halo(0); for (let q = 0; q < 6; q++) B.rect(x + 7 + (q % 3) * 12, h + 12 + (q > 2 ? 20 : 0), x + 12 + (q % 3) * 12, h + 21 + (q > 2 ? 20 : 0), 0.8); }
      // the front: pediment, six columns, the doors barred
      B.begin().rect(82, 38, 338, 122, 0.2, "h").edge(-1, 0, 1, 0).halo(0);
      B.begin().poly([[72, 38], [m, 6], [348, 38]], (x, y) => 0.92 - Math.max(0, x - m) / 260, "h").edge(-1, -1, 1, 0).halo(0).begin().poly([[104, 34], [m, 12], [316, 34]], 0.25, "d").edge(1, 1, 1, 0); B.begin().ell(m, 26, 7, 7, 1).edge(-1, -1, 1, 0).halo(0).line(m, 26, m, 21, 1, 0).line(m, 26, m + 3, 28, 1, 0);
      B.begin().rect(74, 38, 346, 46, (x) => 0.98 - Math.max(0, x - 200) / 300, "h").edge(-1, -1, 1, 0);
      B.begin().rect(195, 56, 225, 122, 0).edge(0, 0, 1, 1); for (const x of [197, 211]) B.begin().rect(x, 59, x + 12, 120, 0.4, "vv").edge(-1, -1, 1, 0);
      B.begin().rect(195, 101, 225, 105, 1).halo(0).rect(206, 98, 214, 110, 1).edge(1, 1, 0, 0);
      for (let k = 0; k < 6; k++) wcColumn(B, 84 + k * 48, 46, 122, 12);
      // the decree itself: a great sheet across both doors, sealed in the pigment
      B.begin().poly([[196, 63], [224, 63], [224, 96], [196, 96]], 1).edge(0, 0, 0, 0).halo(0); B.rect(200, 67, 220, 70, 0); for (let y = 73; y < 87; y += 3) B.line(199, y, 220 - (y % 4) * 2, y, 1, 0); B.begin().ell(217, 90, 5, 5, 1.2, "flat", 1).edge(1, 1, 0, 0);
      // the steps
      for (let k = 0; k < 3; k++) B.begin().rect(76 - k * 12, 122 + k * 5, 344 + k * 12, 127 + k * 5, 0.98 - k * 0.1, "h").edge(0, 1, 1, 0);
      B.begin().rect(0, 137, WB_W, WB_H, (x, y) => wcClamp(0.98 - (y - 137) / 150, 0, 1), "h").rect(0, 122, 52, 137, 0.6, "h").rect(368, 122, WB_W, 137, 0.5, "h").edge(0, -1, 0, null);
      // the cordon: nine rifles held across
      for (let k = 0; k < 8; k++) { const x = (k < 4 ? 60 : 114) + k * 35, y = 92, s = 5.4; wcShade(B, x, y + 8.6 * s, s, -1); wcStand(B, x, y, s, { hat: "helmet", coat: 0.05, build: 1.1, lean: 0, rule: "z" }, -1, k < 4 ? -1 : 1, {}); B.begin().line(x - 9, y + 3 * s, x + 11, y - 1.3 * s, 2, 1).halo(0).line(x + 11, y - 1.3 * s, x + 16, y - 2.4 * s, 1, 1); }
      // those before it
      for (const [x, y, s, k] of wcRanks(d.heads, 6, 414, 160, d.heads > 24 ? 5.6 : d.heads > 12 ? 6.4 : 7.4, rnd)) wcBack(B, x, y, s, k, -1, 6);
    },
    // The quay (item 1041): a foreign ship alongside, her derrick out, and twenty crates of tools on
    // the stones; d.own of them made here (what the realm makes of the tools it wants), the rest hers.
    quay(B, d, rnd) {
      const hz = 88, q0 = 118;
      wcSky(B, hz, 0.4, 0.98, { rule: "hh", sun: [330, 74, 16], rays: 0.18, clouds: [[80, 20, 60], [250, 14, 50], [390, 30, 40]] });
      B.begin().poly([[0, hz], [0, 78], [50, 74], [110, 82], [170, 88]], 0.55, "d2").edge(0, -1, 0, null); B.begin().rect(66, 58, 73, 80, (x) => x < 70 ? 1 : 0.3, "h").rect(64, 52, 75, 58, 0.1).edge(-1, -1, 0, 0);
      B.begin().rect(0, hz, WB_W, q0, (x, y) => wcClamp(0.72 - Math.abs(x - 330) / 420 + 0.35 * Math.sin(y * 2.1 + x * 0.09), 0, 1), "h");
      // small sails out in the roads
      for (const [x, s] of [[118, 1], [150, 0.7]]) B.begin().poly([[x, hz + 3 - 20 * s], [x + 11 * s, hz], [x, hz]], 0.95).poly([[x - 1, hz - 14 * s], [x - 8 * s, hz], [x - 1, hz]], 0.6, "s").poly([[x - 10 * s, hz + 1], [x + 13 * s, hz + 1], [x + 9 * s, hz + 5 * s], [x - 7 * s, hz + 5 * s]], 0).edge(0, 0, 0, 0);
      // the steamer: black hull, white upperworks, the funnel banded in the pigment, smoke streaming off
      for (let k = 0; k < 13; k++) { const x = 322 - k * 19 - rnd() * 6, y = 24 - Math.sin(k * 0.5) * 5 - k * 0.6; B.begin().ell(x, y, 13 + k * 1.4, 6 + k * 0.7, (px, py, u, v) => wcClamp(0.24 - 0.42 * v - 0.2 * u, 0, 1), "d").edge(-1, -1, null, 0); }
      B.begin().poly([[160, 84], [WB_W, 78], [WB_W, 120], [182, 120]], (x, y) => 0.1 + (y < 87 ? 0.1 : 0), "h").edge(-1, -1, 1, 0).halo(0); B.begin().poly([[163, 88], [WB_W, 83], [WB_W, 86], [164, 91]], 1).edge(0, 0, 0, 0); B.rect(176, 94, 182, 104, 0.9).rect(178, 104, 180, 112, 0.9);
      for (let x = 206; x < WB_W; x += 17) B.begin().ell(x, 98, 2.6, 2.6, 1).edge(0, 0, 0, 0);
      B.begin().rect(286, 58, 388, 81, (x) => x < 370 ? 0.98 : 0.5, "h").rect(296, 45, 350, 58, 0.92, "h").edge(-1, -1, 1, 0).halo(0); for (let x = 291; x < 384; x += 11) B.rect(x, 64, x + 6, 71, 0); for (let x = 300; x < 348; x += 9) B.rect(x, 49, x + 6, 54, 0);
      B.begin().poly([[316, 45], [320, 16], [336, 16], [334, 45]], (x) => 0.35 - (x - 318) / 50, "vv").edge(-1, -1, 1, 0).halo(0).begin().poly([[318, 32], [319.5, 23], [335.6, 23], [335, 32]], 1.1, "flat", 1).edge(0, 0, 0, 0);
      // the mast, its derrick over the quay, a crate in the sling
      B.begin().line(238, 82, 238, 8, 3, 0).line(400, 80, 400, 12, 2.6, 0).halo(1); B.begin().line(238, 74, 176, 26, 2.6, 0).halo(1); B.line(238, 10, 176, 26, 1, 0).line(238, 9, 176, 25, 1, 1).line(238, 12, 286, 60, 1, 0).line(400, 14, 350, 46, 1, 0).line(176, 26, 176, 58, 1, 0).line(177, 26, 177, 58, 1, 1);
      B.line(176, 58, 166, 66, 1, 0).line(176, 58, 187, 66, 1, 0); B.begin().rect(165, 66, 188, 81, 0.85, "h").edge(-1, -1, 1, 0).halo(0).line(165, 80, 187, 67, 2, 0);
      // the quay: stones and bollards
      B.begin().rect(0, q0, WB_W, WB_H, (x, y) => wcClamp(1.02 - (y - q0) / 170, 0, 1), "h").edge(0, -1, 1, 0).rect(0, q0 + 3, WB_W, q0 + 5, 0); for (let r = 0; r < 5; r++) { const y = q0 + 12 + r * r * 2.4 + r * 5; B.line(0, y, WB_W, y, 1, 0); for (let x = (r % 2) * 22 - 10; x < WB_W; x += 40 + r * 8) B.line(x, y, x - 3, y + 7 + r * 5, 1, 0); }
      for (const x of [206, 300, 396]) { B.begin().rect(x - 4, q0 - 7, x + 4, q0 + 5, 0.1).ell(x, q0 - 8, 6, 3, 0.5).edge(-1, -1, 1, 0).halo(0); }
      // twenty crates: ours marked in the pigment, theirs plain
      wcShade(B, 100, 172, 44, -1);
      const cr = [[7, 154], [6, 137], [4, 120], [3, 103]]; let n = 0;
      for (const [m, y] of cr) for (let k = 0; k < m; k++, n++) {
        const x = 14 + (7 - m) * 11 + k * 23.5, own = n < d.own;
        B.begin().rect(x, y, x + 23, y + 17, (px) => (own ? 0.5 : 0.9) - (px - x) / 90, own ? "s" : "h", own ? 1 : 0).edge(-1, -1, 1, 0).halo(0); B.line(x + 1, y + 3, x + 22, y + 3, 1, 0).line(x + 1, y + 13, x + 22, y + 13, 1, 0);
        if (own) B.rect(x + 7, y + 5, x + 16, y + 12, 1).ell(x + 11.5, y + 8.5, 3.4, 3.4, 0).rect(x + 11, y + 8, x + 13, y + 10, 1); else B.line(x + 3, y + 12, x + 20, y + 4, 2, 0);
      }
      // the agent with his papers, the harbourmaster, two hands on the line
      for (const [x, y, s, t, k] of [[262, 114, 6.8, -1, { hat: "brim", coat: 0.03, build: 1.15, lean: 0, rule: "z" }], [232, 116, 6.6, 1, { hat: "cap", coat: 0.45, build: 1, lean: 0, rule: "s" }], [334, 108, 6, -1, { hat: "cap", coat: 0.3, build: 1, lean: -0.2, rule: "s" }], [366, 112, 6.4, -1, { hat: "bare", coat: 0.08, build: 1.05, lean: 0.1, rule: "z" }]]) { wcShade(B, x, y + 8.6 * s, s, -1); wcStand(B, x, y, s, k, -1, t, {}); }
      B.begin().poly([[242, 124], [251, 122], [253, 134], [244, 136]], 1).edge(0, 0, 0, 0).halo(0).line(245, 127, 250, 126, 1, 0).line(246, 130, 251, 129, 1, 0);
    },
    // The border at night (item 1042): a watchtower and wire on this side; over the river the commune,
    // d.lit of its twenty windows lit (its working people's living, in tenths of what yours have).
    border(B, d, rnd) {
      const hz = 92;
      wcSky(B, hz, 0.02, 0.62, { rule: "h", stars: 50, dim: 0.6 });
      B.wash(150, 20, WB_W, hz, (t, x, y) => Math.max(t, 0.5 - Math.hypot((x - 285) / 260, (y - hz) / 70) * 0.5));
      // the commune: gables on the far bank, hall in the middle with its flag
      const wins = [], hs = [[150, 30, 62], [178, 28, 52], [204, 32, 60], [236, 22, 48], [300, 24, 50], [322, 32, 60], [352, 28, 52], [380, 34, 64]];
      B.begin(); for (const [x, w, h] of hs) { B.rect(x, h, x + w, hz + 6, 0.06, "h").poly([[x - 3, h + 1], [x + w / 2, h - 14], [x + w + 3, h + 1]], 0.12, "s"); for (let q = 0; q < 2; q++) wins.push([x + 6 + q * (w - 18), h + 10]); } B.edge(-1, -1, 0.9, 0).halo(0);
      B.begin().rect(258, 38, 300, hz + 6, 0.1, "h").poly([[254, 39], [279, 20], [304, 39]], 0.05).rect(273, 8, 285, 28, 0.15, "h").edge(-1, -1, 1, 0).halo(0); for (let q = 0; q < 4; q++) wins.push([263 + (q % 2) * 21, 46 + (q >> 1) * 18]); B.begin().line(279, 8, 279, -2, 1, 1); 
      const order = [16, 5, 17, 9, 2, 18, 13, 7, 19, 11, 4, 0, 14, 8, 3, 10, 15, 6, 1, 12]; const lit = new Set(order.slice(0, d.lit));
      wins.forEach(([x, y], k) => { const on = lit.has(k); B.begin().rect(x, y, x + 10, y + 13, on ? 1 : 0, "flat", on ? 1 : 0).edge(on ? 0 : -1, on ? 0 : -1, on ? 0 : 0.8, on ? 0 : 0); if (on) { B.halo(0); B.line(x + 5, y, x + 5, y + 13, 1, 0).line(x, y + 6, x + 10, y + 6, 1, 0); } });
      // the river, carrying the lights
      B.begin().rect(0, hz + 6, WB_W, 124, (x, y) => wcClamp(0.34 + 0.22 * Math.sin(y * 1.9 + x * 0.05) - Math.abs(x - 280) / 700, 0, 1), "h").edge(0, -1, 1, null);
      wins.forEach(([x], k) => { if (lit.has(k)) for (let y = hz + 9; y < 122; y += 3) { const w = 2 + rnd() * 5; B.rect(x + 5 - w + rnd() * 3, y, x + 5 + w, y + 1, 1, "flat", 1); } });
      // this bank: posts and wire, and the tower with its lamp swinging over the water
      B.begin().poly([[0, 122], [120, 126], [250, 121], [WB_W, 127], [WB_W, WB_H], [0, WB_H]], (x, y) => wcClamp(0.8 - (y - 122) / 160, 0, 1), "u3").edge(0, -1, 1, null);
      for (const [a, b, c, e] of [[84, 47, 268, 128]]) B.wash(a, b, 330, 130, (t, x, y) => { const u = (x - 74) / 200, lo = 50 + u * 76, hi = 42 + u * 46; return u > 0 && u < 1.15 && y > hi && y < lo ? t + 0.42 * (1.15 - u) : t; });
      for (let k = 0; k < 9; k++) { const x = 116 + k * 37; B.begin().line(x, 152, x + (k % 2 ? 2 : -2), 118, 2.6, 0).halo(1); B.line(x, 119, x - 7, 113, 2, 0); }
      for (const [y, w] of [[122, 4], [131, 5], [141, 5]]) { let px = 108, py = y; for (let k = 0; k < 9; k++) { const nx = 116 + k * 37; for (let q = 0; q < 6; q++) { const u = (q + 1) / 6, x = px + (nx - px) / 6 * (q + 1), sy = y + Math.sin(u * 3.14) * w * 0.7; B.line(px + (nx - px) / 6 * q, py + 1, x, sy + 1, 1, 1).line(px + (nx - px) / 6 * q, py, x, sy, 1, 0); if (q % 2) B.line(x - 2, sy - 2, x + 2, sy + 2, 1, 0); py = sy; } px = nx; } }
      B.begin(); for (const [a, b] of [[34, 22], [84, 98]]) B.line(a, 60, b, 172, 5, 0.3, "v"); for (const [y, y2] of [[74, 104], [104, 138]]) B.line(30, y, 92, y2, 2.4, 0.2).line(90, y, 27, y2, 2.4, 0.2); B.edge(-1, -1, 1, 0).halo(0);
      B.begin().rect(24, 54, 96, 62, 0.8, "h").rect(28, 28, 92, 54, 0.06).edge(-1, -1, 1, 0).halo(0).begin().poly([[18, 29], [60, 10], [102, 29]], 0.45, "s").edge(-1, -1, 1, 0).halo(0); for (const x of [28, 58, 89]) B.rect(x, 29, x + 3, 54, 0.8);
      B.begin().ell(82, 45, 8, 7, 1).edge(0, 0, 0, 0).halo(0); wcStand(B, 45, 36, 5, { hat: "cap", coat: 0.35, build: 1.1, lean: 0, rule: "z" }, 1, 1, {}); B.begin().rect(26, 46, 74, 62, 0.6, "h").edge(0, -1, 1, 0);
      // the patrol on this bank, looking over
      for (const [x, y, s] of [[196, 124, 6.6], [226, 121, 6.4], [352, 126, 6.8]]) { wcShade(B, x, y + 8.6 * s, s, 1); wcStand(B, x, y, s, { hat: "helmet", coat: 0.06, build: 1.12, lean: 0, rule: "z" }, 1, x < 300 ? 1 : -1, {}); B.begin().line(x - 7, y + 4.6 * s, x + 8, y - 2.4 * s, 2.2, 0).halo(1); }
    },
    // The village street (item 1043): twenty doors, d.shut of them barred to the lord's riders (the
    // organised among those who work); the rest stand open and unlit.
    doors(B, d, rnd) {
      const order = [6, 13, 2, 10, 17, 4, 8, 15, 0, 12, 19, 7, 3, 16, 11, 5, 18, 1, 14, 9], shut = new Set(order.slice(0, d.shut)), g0 = 132;
      wcSky(B, 70, 0.12, 0.75, { rule: "hh", clouds: [[100, 14, 70], [300, 18, 80]], dim: 0.3 });
      const cot = (x, y, w, h, k) => {
        B.begin().rect(x, y - h, x + w, y, (px, py) => wcClamp(0.98 - (px - x) / w * 0.3, 0, 1), "h").edge(-1, 0, 0, 0).halo(0);
        B.begin().poly([[x - 4, y - h + 2], [x + 5, y - h - h * 0.62], [x + w - 5, y - h - h * 0.62], [x + w + 4, y - h + 2]], (px, py) => 0.42 + ((py - y) % 5 === 0 ? -0.3 : 0) - (px - x) / w * 0.2, "s").edge(-1, -1, 1, 0).halo(0);
        const a = x + w * 0.52, b = a + w * 0.34, t = y - h * 0.82, on = shut.has(k);
        B.begin().rect(x + w * 0.12, t + 1, x + w * 0.38, t + h * 0.36, 0).edge(0, 0, 0, 0); B.line(x + w * 0.25, t, x + w * 0.25, t + h * 0.36, 1, 1);
        if (on) { B.begin().rect(a, t, b, y, 0.75, "vv", 1).edge(0, 0, 0, 0).halo(0); B.rect(a - 1, t + h * 0.18, b + 1, t + h * 0.27, 0).rect(a - 1, t + h * 0.52, b + 1, t + h * 0.61, 0); }
        else { B.begin().rect(a, t, b, y, 0).edge(0, 0, 0, 0); B.begin().poly([[a, t], [a - w * 0.13, t + 3], [a - w * 0.13, y + 3], [a, y]], 0.7, "vv").edge(-1, 0, 1, 0).halo(0); }
      };
      // three rows climbing to the church
      B.begin().poly([[0, 64], [130, 52], [250, 42], [330, 46], [WB_W, 56], [WB_W, 90], [0, 90]], 0.75, "d2").edge(0, -1, 0, null); B.begin().rect(262, 14, 276, 50, (x) => x < 270 ? 0.95 : 0.3, "h").poly([[259, 15], [269, -8], [279, 15]], 0.05).rect(276, 32, 306, 50, 0.7, "h").poly([[274, 33], [280, 22], [302, 22], [308, 33]], 0.15).edge(-1, -1, 0, 0).halo(1);
      let k = 0; for (let q = 0; q < 8; q++, k++) cot(6 + q * 52, 69 - Math.sin(q / 7 * 3.14) * 7, 36, 16, k);
      B.begin().poly([[0, 69], [210, 62], [WB_W, 69], [WB_W, 110], [0, 110]], 0.92, "u3");
      for (let q = 0; q < 7; q++, k++) cot(2 + q * 60, 96 + (q % 2) * 2, 46, 18, k);
      B.begin().rect(0, 100, WB_W, WB_H, (x, y) => wcClamp(0.98 - (y - 100) / 230, 0, 1), "h"); 
      for (let q = 0; q < 5; q++, k++) cot(6 + q * 84, g0 + 5, 64, 24, k);
      for (let q = 0; q < 34; q++) { const x = rnd() * WB_W, y = 138 + rnd() * 38; B.line(x, y, x + 6 + rnd() * 10, y, 1, 0); }
      // three riders in the street
      for (const [x, y, t] of [[96, 146, 1], [168, 149, 1], [348, 147, 1]]) { B.wash(x - 32, y + 16, x + 34, y + 27, (q, a, b) => ((a - x) / 30) ** 2 + ((b - y - 22) / 4) ** 2 < 1 ? 0.1 : q);
        B.begin().ell(x, y, 18, 8, (a, b, u, v) => 0.05 + 0.6 * Math.max(0, -v - 0.4), "h").poly([[x + 12, y - 5], [x + 25, y - 21], [x + 34, y - 14], [x + 31, y - 10], [x + 23, y - 11], [x + 16, y + 3]], 0.05); B.edge(-1, -1, 1, 0).halo(1); for (const [a, b] of [[13, 17], [9, 5], [-10, -8], [-14, -19]]) B.begin().line(x + a, y + 4, x + b, y + 24, 3.4, 0, "flat", 0, 2).edge(-1, 0, 1, 0); B.begin().line(x - 17, y - 2, x - 23, y + 12, 3, 0).halo(1); wcStand(B, x - 1, y - 31, 6, { hat: "brim", coat: 0.05, build: 1.1, lean: 0, rule: "z" }, -1, t, {}); B.begin().ell(x - 2, y, 12, 8, 0.05).line(x + 1, y - 3, x + 5, y + 13, 4.4, 0.12).edge(-1, -1, 1, 0); B.begin().line(x + 4, y - 15, x + 13, y - 44, 1.8, 1).halo(0); }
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
      B.wash(x0, gy, hx + 22, gy + 12, (t, x, y) => x - hx < (gy + 12 - y) * 1.8 ? t * 0.35 : t);                          // the shadow of its wall
      for (let k = 0; k < 60; k++) { const y = 112 + rnd() * 64, x = 216 + rnd() * 200, w = 4 + (y - 100) * 0.05; B.line(x, y, x + w, y, 1, 0).line(x + w, y - 3, x + w, y, 1, 0); }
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
      const heads = Math.max(1, Math.min(30, Math.round(d.out / d.head))), n = Math.max(1, Math.min(6, d.level)), up = d.risen, lx = up ? 1 : -1;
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
      B.begin().rect(wl, top, wr, gy, up ? 0 : x => wcClamp(0.5 - 0.3 * (x - wl) / (wr - wl), 0, 1), "h").edge(lx, -1, 1, 0).rect(wl, 90, wr, 92, up ? 0.4 : 1, "h");
      if (!up) for (let k = 0; k <= bays; k++) { const x = Math.min(wr - 3, wl + k * bay); B.begin().rect(x - 1, top + 1, x + 2, gy, q => q < x ? 1 : 0.1).edge(0, 0, null, null); }
      for (const y of [72, 97]) for (let k = 0; k < bays; k++) for (const q of [0.14, 0.56]) win.push([wl + (k + q) * bay, y]);
      const order = win.map((_, k) => [rnd(), k]).sort((a, b) => a[0] - b[0]), on = Math.round(win.length * d.lit), lit = new Set(order.slice(0, on).map(o => o[1]));
      win.forEach(([x, y], k) => { const w = bay * 0.3, fire = up && y < 90 && !lit.has(k) && (k * 7) % 3 > 0; if (!up) B.begin().rect(x - 1, y - 2, x + w + 1, y + 14, 0); B.begin().rect(x, y, x + w, y + 13, lit.has(k) ? 1 : 0).rect(x + 1, y - 1, x + w - 1, y, lit.has(k) ? 1 : 0); if (lit.has(k)) B.line(x + w / 2, y, x + w / 2, y + 12, 1, 0).line(x, y + 5, x + w, y + 5, 1, 0); else if (!fire) B.line(x, y - 1, x + w, y - 1, 1, up ? 0.35 : 0.8, "h"); if (fire) B.begin().poly([[x - 1, y + 13], [x - 2, y + 3], [x + 1, y + 5], [x + w / 2, y - 14 - rnd() * 7], [x + w * 0.8, y + 2], [x + w + 3, y - 3], [x + w + 1, y + 13]], (px, py) => py > y + 5 ? 2 : 1.35, "s", 1).edge(0, 0, 0, 0); });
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
      B.begin().rect(0, hz, WB_W, WB_H, (x, y) => { const dep = (y - hz) / (WB_H - hz), u = (x - vx) / (y - hz + 9); if (bare > 0 && x > edge(y) + Math.sin(y * 0.6) * 1.5) return wcClamp(0.8 + 0.12 * Math.sin(u * 17) - 0.25 * dep, 0, 1); const row = Math.sin(u * (dep > 0.45 ? 26 : 13)); return row > 0.55 ? 0.22 : wcClamp(0.98 - 0.22 * dep + 0.1 * row, 0, 1); }, "h");
      if (bare > 0) {                                                                             // the cracks, and a dead thorn or two
        for (let k = 0; k < 30 * bare + 5; k++) { const y = hz + 10 + rnd() * 104, x = edge(y) + 8 + rnd() * (WB_W - edge(y)), q = (y - hz) / 60; let px = x, py = y; for (let j = 0; j < 4; j++) { const nx = px + (rnd() - 0.4) * 12 * q, ny = py + (rnd() - 0.35) * 5 * q; if (px > edge(py) + 3 && nx > edge(ny) + 3) B.line(px, py, nx, ny, 1, 0); if (q > 0.7) B.line(px, py + 1, nx, ny + 1, 1, 0); px = nx; py = ny; } }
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
      // sheaves stood up on the bought land, its owner among them; and the two from the bare strip, leaving it
      for (const [y, q] of [[88, 0.5], [110, 0.75], [138, 1.05]]) { const x = px(edge[9] + ws[9] * 0.42, y), a = 9 * q; wcShade(B, x, y, 3 * q, -1); B.begin().poly([[x - a, y], [x - a * 0.3, y - 13 * q], [x - a * 0.8, y - 20 * q], [x + a * 0.8, y - 20 * q], [x + a * 0.3, y - 13 * q], [x + a, y]], u => 1.05 - 0.6 * (u - x + a) / a / 2, "v").edge(-1, -1, 1, 0).halo(0).line(x - a * 0.3, y - 13 * q, x + a * 0.3, y - 13 * q, 1.4, 0); }
      if (ws[9] > 50) { wcShade(B, 398, 168, 6, -1); wcStand(B, 398, 114, 6.2, { hat: "brim", coat: 0.04, build: 1.15, lean: 0, rule: "z" }, -1, -1, { arms: "fold" }); }
      for (const [x, y, s, h] of [[84, 119, 5.8, "scarf"], [106, 117, 6, "cap"]]) { wcShade(B, x, y + 8.6 * s, s, -1); wcStand(B, x, y, s, { hat: h, coat: h === "cap" ? 0.05 : 0.5, build: 1, lean: 0.1, rule: "z" }, -1, 1, { arms: "bag" }); }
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
      wcSky(B, hz + 2, 0.16, 0.86, { rule: "h", dim: 0.25 });
      for (const [x, a, w] of [[62, -1.02, 0.07], [214, -1.95, 0.06], [404, -2.2, 0.06]]) B.wash(0, 0, WB_W, hz, (t, px, py) => { const q = Math.atan2(py - hz, px - x) - a, r = Math.hypot(px - x, py - hz); return Math.abs(q) < w ? Math.max(t, 0.98 - r / 300) : t; });   // searchlights
      for (const [x, y, w] of [[60, 20, 40], [150, 34, 34], [262, 14, 44], [352, 30, 38]]) { B.begin(); for (let k = -2; k < 3; k++) B.ell(x + k * w * 0.42, y - (k % 2 ? 0 : 4), w * 0.36, 9 - Math.abs(k) * 1.6, (px, py, u, v) => wcClamp(0.16 + 0.5 * v + (WC_BAYER[(py >> 1) & 7][(px >> 1) & 7] - 0.5) * 0.35, 0, 1), "d"); B.edge(0, 1, null, 1); }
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
    // ---- the questions met most often (items 1010 to 1014) ----
    // The works' gate at the end of a shift: twenty hands coming out toward us, d.worn of them
    // wearing the union's ribbon (how far they are organised, in twentieths).
    gate(B, d, rnd) {
      const gy = 96, vx = 210;
      wcSky(B, gy, 0.3, 0.98, { rule: "hh", sun: [210, 84, 24], rays: 0.2, clouds: [[70, 30, 44], [330, 24, 58]] });
      // the works behind the wall, pale; three stacks at rest or smoking
      for (const [x, h] of [[52, 12], [84, 20], [352, 16]]) { wcSmoke(B, x, h - 2, 6, 9, -1.6, 3, 1.3, rnd, 1, -0.1); wcChimney(B, x, h, 70, 9, x < vx ? 1 : -1, 0.3); }
      for (let x = 0; x < 150; x += 25) B.begin().poly([[x, 72], [x, 48], [x + 25, 60], [x + 25, 72]], (px, py) => 0.62 - (px - x) / 60, "v").edge(1, -1, 1, 0);
      for (let x = 276; x < WB_W; x += 25) B.begin().poly([[x, 72], [x, 60], [x + 25, 48], [x + 25, 72]], (px) => 0.3 + (px - x) / 70, "v").edge(-1, -1, 1, 0);
      // the wall in brick, either side of the gate
      const brick = (l, r, t, b, lx) => { B.begin().rect(l, t, r, b, (x) => wcClamp(0.84 - 0.42 * Math.abs(x - vx) / 210, 0, 1), "h"); for (let y = t + 7, k = 0; y < b; y += 8, k++) { B.line(l, y, r - 1, y, 1, 0); for (let x = l + (k % 2 ? 4 : 12); x < r - 1; x += 16) B.line(x, y - 7, x, y - 1, 1, 0); } B.edge(lx, 0, 1, 0).begin().rect(l - 2, t - 3, r + 2, t + 1, 1).edge(0, 1, 0, 0); };
      brick(0, 142, 68, 118, 1); brick(278, 420, 68, 118, -1);
      for (const [x, s] of [[142, 1], [262, -1]]) { B.begin().rect(x, 44, x + 16, 122, (px) => wcClamp(0.72 + s * (px - x - 8) / 22, 0, 1), "h"); for (let y = 52; y < 120; y += 8) B.line(x, y, x + 15, y, 1, 0); B.edge(s, 0, 1, 0).begin().rect(x - 3, 40, x + 19, 45, 1).edge(0, 1, 0, 0).begin().ell(x + 8, 35, 5, 5, (px, py, u, v) => 0.6 + 0.5 * u * s - 0.4 * v, "h").edge(s, -1, 1, 0); }
      // the iron arch with the works' name on it, unreadable at this distance, and the leaves standing open
      B.begin(); for (let a = 0; a <= 60; a++) { const t = Math.PI * a / 60, x = vx - Math.cos(t) * 52, y = 44 - Math.sin(t) * 24; B.rect(x - 1.5, y - 1.5, x + 1.5, y + 1.5, 0).rect(x - 1, y + 9, x + 1, y + 11, 0); } B.halo(1);
      for (let k = 0; k < 11; k++) { const t = Math.PI * (0.13 + 0.74 * k / 10), x = vx - Math.cos(t) * 48, y = 47 - Math.sin(t) * 21; B.rect(x - 2, y - 3, x + (k % 3 ? 2 : 1), y + 3, 0); }
      for (const s of [-1, 1]) { B.begin(); for (let k = 0; k < 6; k++) { const x = vx + s * (49 - k * 1.6 + 0), t = 48 + k * 0.6; B.line(x - s * k * 1.5, t, x - s * k * 1.5, 116 - k * 1.5, 1, 0); } B.line(vx + s * 50, 60, vx + s * 34, 62, 1, 0).line(vx + s * 50, 104, vx + s * 34, 101, 1, 0); }
      // the yard, with the light through the gate lying across it
      B.begin().rect(0, 116, WB_W, WB_H, (x, y) => wcClamp(0.5 - Math.abs(x - vx) / 520 + 0.5 * (Math.abs(x - vx) < 40 + (y - 116) * 2 ? 1 : 0) - (y - 116) / 300, 0, 1), "h").poly([[160, 96], [260, 96], [262, 118], [158, 118]], 1);
      // the shift: a rank coming through the gate, one behind, one before us
      const ranks = [[5, 80, 4.6, 18], [7, 95, 6.2, 51], [8, 121, 7.4, 51]], all = [];
      for (const [m, y, s, step] of ranks) for (let k = 0; k < m; k++) all.push([vx + (k - (m - 1) / 2) * step + (rnd() - 0.5) * s * 0.7, y + (rnd() - 0.5) * s * 0.4 + (k % 2) * s * 0.35, s]);
      // who wears it is dealt over the whole shift, front to back, so that few are still seen
      const order = [13, 16, 7, 18, 10, 14, 3, 8, 12, 17, 6, 1, 15, 11, 19, 4, 9, 0, 5, 2], worn = new Set(order.slice(0, d.worn));
      all.forEach(([x, y, s], k) => {
        const look = wcLook(rnd), lx = x < vx ? 1 : -1, on = worn.has(k); look.coat *= 0.5;
        if (s < 7) wcShade(B, x, y + 8.8 * s, s, lx);
        wcStandFacing(B, x, y, s, look, lx);
        if (on) { const hx = x; B.begin().poly([[hx - 1.05 * s, y + 0.95 * s], [hx + 1.05 * s, y + 0.95 * s], [hx + 0.2 * s, y + 2.9 * s], [hx - 0.3 * s, y + 2.7 * s]], (px) => px * lx > hx * lx ? 1.25 : 1, "s", 1).edge(0, 0, 0, 0); if (s > 6) B.begin().line(x - 1.75 * s, y + 3 * s, x - 1.0 * s, y + 3.1 * s, 0.9 * s, 1, "flat", 1).edge(0, 0, 0, 0); }
      });
    },
    // A cellar press at night: twenty sheets hung to dry, d.done of them printed (how clearly the
    // people here see their own case, in twentieths). One pulls the bar, one folds.
    copy(B, d, rnd) { WC_CUTS.press(B, d, rnd, true); },   // the same cellar before there is a press: three at a table, copying by hand
    press(B, d, rnd, hand) {
      const lamp = [196, 34];
      const lit = (x, y, k = 1) => Math.exp(-(((x - lamp[0]) / 150) ** 2 + ((y - lamp[1] - 20) / 92) ** 2)) * k;
      B.begin().rect(0, 0, WB_W, 142, (x, y) => wcClamp(lit(x, y, 0.72) - 0.04, 0, 1), "hh");
      // brick here and there in the vault, and the ribs of the vault
      for (let k = 0; k < 60; k++) { const x = Math.round(rnd() * 410), y = 6 * Math.floor(rnd() * 23) + 3; if (lit(x, y) > 0.35) B.line(x, y, x + 9, y, 1, 0).line(x + 9, y, x + 9, y + 5, 1, 0); }
      for (const cx of [-30, 420 + 30]) { B.begin(); for (let a = 0; a < 90; a++) { const t = a / 57.3, x = cx + (cx < 0 ? 1 : -1) * Math.cos(t) * 78, y = 100 - Math.sin(t) * 104; B.rect(x - 4, y - 2, x + 4, y + 3, 0.5, "h"); } B.rect(cx < 0 ? 44 : 368, 98, cx < 0 ? 52 : 376, 142, 0.5, "h").edge(cx < 0 ? 1 : -1, -1, 0.9, 0); }
      // the window at the street's level, a pair of boots going by
      B.begin().rect(8, 12, 42, 34, 0.75, "h").edge(0, 0, 0, 0).halo(0.8); for (const x of [16, 25, 34]) B.line(x, 12, x, 33, 1, 0); B.rect(19, 13, 23, 28, 0).rect(18, 27, 26, 31, 0).rect(29, 16, 33, 30, 0).rect(28, 29, 36, 32, 0);
      B.begin().rect(0, 142, WB_W, WB_H, (x, y) => wcClamp(0.22 + 0.62 * Math.exp(-(((x - 200) / 150) ** 2)) - (y - 142) / 120, 0, 1), "h"); for (let k = -6; k < 7; k++) B.line(210 + k * 34, 142, 210 + k * 60, WB_H, 1, 0);
      // the lamp
      B.begin().line(lamp[0], 0, lamp[0], 22, 1, 1).poly([[lamp[0] - 13, 31], [lamp[0] - 4, 22], [lamp[0] + 4, 22], [lamp[0] + 13, 31]], 0.12).edge(0, -1, 1, 0).ell(lamp[0], 34, 5, 4.5, 1);
      // the sheets on their two lines
      const sheet = (x, y, k) => {
        const w = 17, h = 24, on = k < d.done, t = (rnd() - 0.5) * 0.08, at = (a, b) => [x + a - b * t, y + b + a * t];
        B.begin().poly([at(0, 0), at(w, 0), at(w, h), at(0, h)], 1).edge(0, 0, 0, 0).halo(0);
        if (on) { B.poly([at(2, 3), at(w - 2, 3), at(w - 2, 8), at(2, 8)], 1, "flat", 1); for (let q = 11; q < h - 2; q += 2) { const [ax, ay] = at(2, q); for (let u = 0; u < w - 4; u++) if ((u + q) % 7 !== 3) B.dot(Math.round(ax + u), Math.round(ay), 0, 1, 0); } }
        B.begin().rect(x + 3, y - 2, x + 5, y + 2, 0.9).rect(x + w - 5, y - 2, x + w - 3, y + 2, 0.9).edge(0, 1, 0, null);
      };
      const at = (r, k) => 222 + k * 19.6 - (r ? 0 : 0);
      for (const r of [0, 1]) { const y = 20 + r * 38; for (let x = 206; x < WB_W; x++) B.dot(x, Math.round(y + 3 * Math.sin((x - 206) / 214 * 3.14)) - 1, 0.95, 1, 0); for (let k = 0; k < 10; k++) sheet(at(r, k), Math.round(y + 3 * Math.sin((k + 0.5) / 10 * 3.14)), r * 10 + k); }
      if (!hand) {
      // the hand press: feet, two cheeks, the crown, the screw and bar, the bed on its rails
      const px = 84;
      B.wash(20, 138, 210, 160, (t, x, y) => ((x - 100) / 80) ** 2 + ((y - 151) / 7) ** 2 < 1 ? 0 : t);
      B.begin().poly([[px - 40, 154], [px - 30, 142], [px + 30, 142], [px + 40, 154]], 0.1).edge(1, -1, 1, 0);
      B.begin().poly([[px - 34, 144], [px - 30, 58], [px - 20, 58], [px - 18, 144]], (x) => 0.06 + (x - px + 34) / 40, "v").edge(1, -0.4, 1, 0).halo(0);
      B.begin().poly([[px + 34, 144], [px + 30, 58], [px + 20, 58], [px + 18, 144]], (x) => 0.2 + (x - px - 18) / 26, "v").edge(1, -0.4, 1, 0).halo(0);
      B.begin().poly([[px - 36, 60], [px - 30, 48], [px - 10, 44], [px, 36], [px + 10, 44], [px + 30, 48], [px + 36, 60]], (x, y) => wcClamp(0.12 + (x - px + 20) / 110 + (54 - y) / 60, 0, 1), "h").edge(1, -1, 1, 0).halo(0).ell(px, 52, 4, 4, 1);
      B.begin().rect(px - 6, 60, px + 6, 92, (x, y) => ((y + (x - px) * 0.5) % 5 + 5) % 5 < 2 ? 0 : 0.95).edge(0, 0, 0, 0);
      B.begin().rect(px - 24, 92, px + 24, 99, 0.45, "h").edge(1, -1, 1, 0);
      B.begin().rect(px - 36, 108, px + 74, 113, 0.9).rect(px - 36, 113, px + 74, 118, 0.12).edge(1, -1, 1, 0).halo(0); B.begin().rect(px + 62, 118, px + 67, 152, 0.3, "v").edge(1, 0, 1, 0);
      B.begin().poly([[px + 26, 107], [px + 60, 107], [px + 72, 78], [px + 40, 78]], 0.96).edge(0, 0, 0, 0).halo(0).poly([[px + 45, 82], [px + 66, 82], [px + 64, 87], [px + 43, 87]], 1, "flat", 1); for (let q = 90; q < 104; q += 3) B.line(px + 41 - (q - 90) * 0.42, q, px + 62 - (q - 90) * 0.42, q, 1, 0);
      // the one at the bar, and the one folding at the table
      wcStand(B, px + 104, 82, 8.2, Object.assign(wcLook(rnd), { hat: "cap", coat: 0.05 }), 1, -1, {});
      B.begin().line(px + 4, 78, px + 86, 88, 2.4, 1).halo(0).ell(px + 87, 88, 3, 3, 1).edge(0, 0, 0, 0); B.begin().line(px + 100, 98, px + 89, 89, 5, 0.1, "s").edge(1, -1, 0.95, 0);
      } else {
        // a long table under the lamp, three at it with pens
        B.wash(14, 150, 214, 172, (t, x, y) => ((x - 114) / 100) ** 2 + ((y - 161) / 9) ** 2 < 1 ? t * 0.25 : t);
        [[52, 88, "cap", 0.04], [112, 85, "bun", 0.5], [170, 89, "bare", 0.06]].forEach(([x, y, hat, coat]) => {
          const k = Object.assign(wcLook(rnd), { hat, coat, lean: 0.25 }), s = 8.6; wcFacing(B, x, y, s, k, 1, 5);
          B.begin().line(x + 1.6 * s, y + 2.6 * s, x + 2 * s, y + 4.4 * s, 1.1 * s, coat, k.rule).line(x + 2 * s, y + 4.3 * s, x + 0.9 * s, y + 4.7 * s, s, coat, k.rule).edge(1, -1, 1, 0).halo(0);
        });
        B.begin().poly([[24, 124], [198, 124], [210, 138], [10, 138]], (x) => wcClamp(1.05 - Math.abs(x - 170) / 260, 0, 1), "h").rect(10, 138, 210, 143, 0.1).edge(1, -1, 1, 0).halo(0); for (const x of [18, 196]) B.begin().rect(x, 143, x + 6, 168, 0.35, "v").edge(1, 0, 1, 0);
        for (const x of [50, 110, 168]) { B.begin().poly([[x - 9, 126], [x + 9, 126], [x + 11, 135], [x - 9, 135]], 1).edge(0, 0, 0, 0); for (const q of [128, 130, 132]) B.line(x - 6, q, x + (q === 132 ? 0 : 6), q, 1, 0); B.line(x + 4, 132, x + 11, 121, 1.6, 0); B.begin().ell(x + 9, 126, 3, 2.4, 1).edge(0, 0, 0, 0); }
        for (const x of [80, 140]) B.begin().rect(x - 3, 126, x + 3, 132, 0.1).rect(x - 2, 124, x + 2, 126, 1).edge(1, -1, 1, 0).halo(0);   // ink
      }
      wcStand(B, 385, 86, 7.8, Object.assign(wcLook(rnd), { hat: "scarf", coat: 0.06 }), -1, -1, {});
      B.begin().rect(262, 128, 384, 132, 1).rect(262, 132, 384, 136, 0.1).edge(-1, -1, 1, 0).halo(0); for (const x of [268, 374]) B.begin().rect(x, 136, x + 5, 170, 0.35, "v").edge(-1, 0, 1, 0);
      for (const [x, h] of [[272, 15], [298, 9], [324, 19]]) { B.begin().rect(x, 128 - h, x + 21, 128, (a, y) => y % 2 ? 1 : 0.25).edge(0, 0, 0, 0).halo(0); B.rect(x + 1, 128 - h, x + 20, 130 - h, 1); }
      B.begin().poly([[346, 126], [370, 126], [374, 118], [352, 121]], 1).edge(0, 0, 0, 0); B.line(379, 101, 366, 119, 3, 1);
    },
    // The lord's mill on the stream: sixteen sacks at its door, d.lord of them the lords' (their
    // share of all that is made here, in sixteenths) and the rest for the villages.
    mill(B, d, rnd) {
      wcSky(B, 104, 0.3, 0.96, { rule: "h", clouds: [[66, 26, 56], [330, 34, 62], [176, 14, 34]], lx: -1 });
      // hills, the lord's house on one, poplars
      B.begin().poly([[0, 104], [0, 84], [70, 74], [150, 86], [240, 78], [330, 62], [WB_W, 74], [WB_W, 104]], (x, y) => 0.68 - (y - 62) / 200, "u3").edge(0, -1, 0, null);
      B.begin().rect(338, 42, 376, 65, (x) => x < 358 ? 0.95 : 0.35, "h").rect(332, 32, 344, 66, (x) => x < 338 ? 1 : 0.35, "h").rect(371, 36, 381, 67, (x) => x < 376 ? 1 : 0.3, "h").edge(-1, -1, 0, 0); B.begin().poly([[330, 33], [338, 20], [346, 33]], 0.15).poly([[369, 37], [376, 26], [383, 37]], 0.15).poly([[343, 43], [348, 36], [368, 36], [373, 43]], 0.3, "h").edge(-1, -1, 1, 0); for (const x of [348, 355, 362]) B.rect(x, 48, x + 3, 54, 0);
      for (const [x, h] of [[238, 40], [250, 48], [262, 38], [404, 44]]) B.begin().ell(x, 88 - h / 2, 5, h / 2 + 2, (px, py, u, v) => wcClamp(0.4 - 0.55 * u, 0, 1), "vv").edge(-1, -0.4, 1, 0);
      // the ground; the stream from the back, over the weir and past the wheel toward us
      B.begin().rect(0, 96, WB_W, WB_H, (x, y) => wcClamp(0.98 - (y - 96) / 150 - (x > 330 ? (x - 330) / 400 : 0), 0, 1), "h").edge(0, -1, 0, null);
      B.begin().poly([[0, 118], [30, 108], [92, 104], [92, 112], [74, 124], [108, 146], [128, WB_H], [0, WB_H]], (x, y) => wcClamp(0.42 + 0.42 * Math.sin(y * 0.8 + Math.sin(x * 0.09) * 2.4) - (y - 104) / 260, 0, 1), "hh").edge(0, -1, 0, 0);
      for (let k = 0; k < 18; k++) { const y = 124 + rnd() * 50, x = 6 + rnd() * 84; B.line(x, y, x + 6 + rnd() * 12, y, 1, 1); }
      for (let k = 0; k < 15; k++) { const x = 118 + rnd() * 22 + k * 0.4, y = 158 + rnd() * 20; B.line(x, y, x + (rnd() - 0.5) * 6, y - 10 - rnd() * 6, 1, 0); }
      // the mill: a stone foot, boards above, a steep roof, the sack hoist
      B.wash(212, 128, 258, 140, (t, x, y) => t * 0.45);
      B.begin().rect(96, 84, 214, 134, (x) => x < 170 ? 0.95 : 0.42, "h"); for (let y = 91, k = 0; y < 134; y += 8, k++) for (let x = 98 + (k % 2) * 8; x < 210; x += 16) if ((x * 5 + y) % 7 > 1) B.line(x, y, x + 10, y, 1, 0).line(x + 11, y, x + 11, y + 6, 1, 0); B.edge(-1, 0, 0, 0);
      B.begin().rect(94, 52, 216, 86, (x) => x < 170 ? 0.9 : 0.36, "vv").edge(-1, 0, 0, 0); for (let x = 100; x < 214; x += 7) B.line(x, 53, x, 85, 1, 0);
      B.begin().poly([[86, 56], [112, 12], [188, 12], [172, 56]], (x, y) => 0.74 + ((y - 12) % 6 < 1 ? -0.5 : 0) - ((x * 3 + Math.floor((y - 12) / 6) * 11) % 17 < 1 ? 0.5 : 0), "s").poly([[188, 12], [224, 56], [172, 56]], (x, y) => 0.3 + ((y - 12) % 6 < 1 ? -0.2 : 0), "d").edge(-1, -1, 1, 0).halo(0).line(112, 11, 189, 11, 2, 0);
      B.begin().rect(178, 40, 200, 66, 0.12).poly([[174, 42], [189, 26], [204, 42]], 0.5, "d").edge(-1, -1, 1, 0).halo(0).line(189, 34, 189, 100, 1, 1); B.begin().ell(189, 95, 6, 7, (x, y, u, v) => 0.9 - 0.5 * u, "d").edge(0, 0, 0, 0).halo(1);
      for (const x of [110, 132, 152]) B.begin().rect(x, 62, x + 10, 76, 0).edge(0, 0, 0, 0).halo(1).line(x + 5, 62, x + 5, 76, 1, 1).line(x, 69, x + 9, 69, 1, 1);
      B.begin().rect(180, 106, 200, 134, 0).edge(0, 0, 0, 0).halo(1);
      // the wheel, its paddles and the water coming off it
      const cx = 88, cy = 110, R = 35;
      B.begin().poly([[0, 72], [66, 74], [66, 79], [0, 78]], (x, y) => y < 75 ? 1 : 0.2).edge(0, 0, 0, 0); for (const x of [14, 40]) B.begin().rect(x, 78, x + 4, 116, 0.2).edge(-1, 0, 1, 0);
      B.begin().ell(cx, cy, R, R, 0); for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2 + 0.1; B.begin().poly([[-0.09, 0.8], [0.09, 0.8], [0.09, 1.13], [-0.09, 1.13]].map(([u, v]) => [cx + (Math.cos(a) * v - Math.sin(a) * u) * R, cy + (Math.sin(a) * v + Math.cos(a) * u) * R]), Math.cos(a) < 0.3 ? 1 : 0.5, "h").edge(0, 0, 0, 0); }
      B.begin(); for (let a = 0; a < 720; a++) { const t = a / 360 * Math.PI; for (const q of [0.78, 0.98]) for (const e of [0, 1]) B.dot(Math.round(cx + Math.cos(t) * (R * q + e)), Math.round(cy + Math.sin(t) * (R * q + e)), 1, 1, 0); }
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + 0.3; B.line(cx, cy, cx + Math.cos(a) * R * 0.8, cy + Math.sin(a) * R * 0.8, 2, 0.95); } B.begin().ell(cx, cy, 5, 5, 1).edge(0, 0, 0, 0).ell(cx, cy, 2, 2, 0);
      for (let k = 0; k < 22; k++) { const x = 54 + rnd() * 20, y = 80 + rnd() * 66; B.line(x, y, x - 1, y + 5 + rnd() * 8, 1, 1); }
      // the sixteen sacks: seven, five and four, the lords' marked in the pigment
      const sack = (x, y, q, own) => {
        const tone = (px, py, u, v) => wcClamp((own ? 1.35 : 0.98) - (own ? 0.8 : 0.62) * Math.max(0, u + 0.15) - 0.25 * Math.max(0, v), 0.1, 2);
        B.begin().ell(x, y - 7.5 * q, 6.6 * q, 8 * q, tone, "s", own ? 1 : 0).rect(x - 6 * q, y - 5 * q, x + 6 * q, y, (px, py) => tone(px, py, (px - x) / 7 / q, 0.5), "s", own ? 1 : 0).poly([[x - 3.4 * q, y - 18.5 * q], [x, y - 17 * q], [x + 3.6 * q, y - 19 * q], [x + 1.6 * q, y - 14 * q], [x - 1.6 * q, y - 14 * q]], own ? 1.4 : 1, "flat", own ? 1 : 0).edge(0, 0, 0, 0).halo(0); B.line(x - 2, y - 14.5 * q, x + 2, y - 14.5 * q, 1, 0);
      };
      B.wash(222, 150, 420, 172, (t, x, y) => y > 151 && y < 171 && x > 232 ? t * 0.35 : t);
      let n = 0; for (const [m, x0, y] of [[7, 236, 168], [5, 254, 153], [4, 263, 138]].map(q => q)) for (let k = 0; k < m; k++) { const j = [15, 13, 11, 9, 7, 5, 3, 14, 12, 10, 8, 6, 4, 2, 1, 0][n++]; sack(x0 + k * 18.5 + (rnd() - 0.5) * 2, y + (rnd() - 0.5) * 1.5, 1.15, j < d.lord); }
      // the steward with his book, and the two who brought the grain
      for (const x of [390, 196, 172]) wcShade(B, x, x > 300 ? 164 : 166, 6.4, -1);
      wcStand(B, 390, 109, 6.4, { hat: "brim", coat: 0.04, build: 1.02, lean: 0, rule: "z" }, -1, -1, { arms: "book" });
      wcStand(B, 200, 111, 6.2, { hat: "scarf", coat: 0.5, build: 0.98, lean: 0.1, rule: "s" }, -1, 1, {});
      wcStand(B, 168, 112, 6.4, { hat: "cap", coat: 0.06, build: 1.05, lean: 0.1, rule: "z" }, -1, 1, { arms: "bag" });
    },
    // The plan on its hoarding by the works' road: a column for each of the last years (d.bars, a
    // share of the tallest), the last one in the pigment, chalked by the one on the ladder.
    board(B, d, rnd) {
      const l = 62, r = 312, t = 16, b = 112, n = d.bars.length, gy = 134;
      wcSky(B, gy, 0.24, 0.9, { rule: "h", clouds: [[362, 22, 44], [30, 40, 46]] });
      // the plant behind, across the flat: furnaces, a gantry
      for (const [x, w, h] of [[334, 18, 62], [372, 18, 70]]) { wcSmoke(B, x, gy - h - 8, 6, 7, -5, 4, 1.7, rnd, -1, 0.05); B.begin().poly([[x - w * 0.42, gy - h], [x + w * 0.42, gy - h], [x + w * 0.62, gy - h * 0.45], [x + w * 0.5, gy], [x - w * 0.5, gy], [x - w * 0.62, gy - h * 0.45]], (px) => wcClamp(0.5 - 0.55 * (px - x) / w, 0, 1), "h").edge(-1, -0.4, 1, 0).halo(0); for (const q of [0.3, 0.55, 0.8]) B.line(x - w * 0.55, gy - h * q, x + w * 0.55, gy - h * q, 1, 0); B.begin().rect(x - w * 0.5, gy - h - 4, x + w * 0.5, gy - h, 0.1).edge(0, -1, 1, 0); }
      B.line(343, gy - 58, 364, gy - 62, 2, 0).line(343, gy - 50, 364, gy - 54, 1, 0); B.begin().poly([[380, gy - 64], [418, gy - 10], [414, gy - 10], [378, gy - 58]], 0.9).edge(0, 0, 0, 0); B.begin().rect(392, gy - 22, WB_W, gy, 0.12).edge(0, -1, 1, 0); for (let x = 397; x < 420; x += 8) B.rect(x, gy - 16, x + 4, gy - 10, 1);
      for (let x = 4; x < 60; x += 20) B.begin().poly([[x, gy], [x, gy - 22], [x + 20, gy - 12], [x + 20, gy]], 0.4, "v").edge(-1, -1, 1, 0);
      B.begin().rect(0, gy, WB_W, WB_H, (x, y) => wcClamp(0.96 - (y - gy) / 110, 0, 1), "h").edge(0, -1, 0, null);
      // its shadow on the ground, its legs and braces
      B.wash(l, gy, 420, 156, (q, x, y) => { const u = x - (y - gy) * 2.2; return u > l && u < r && y < 152 ? q * 0.4 : q; });
      for (const x of [l + 14, (l + r) / 2, r - 14]) { B.begin().rect(x - 3, b - 2, x + 3, gy + 6, (px) => px < x ? 0.95 : 0.3, "v").edge(0, 0, 0, 0); B.line(x + 3, b + 4, x + 22, gy + 4, 2, 0); }
      B.begin().rect(l - 5, t - 5, r + 5, b + 5, 0.08).edge(-1, -1, 1, 0).halo(0).begin().rect(l, t, r, b, 1).edge(0, 0, 0, 0);
      // squared paper, then the columns
      const top = t + 12, bot = b - 6, x0 = l + 12, w = (r - l - 24) / n;
      for (let k = 0; k <= 4; k++) { const y = Math.round(bot - (bot - top) * k / 4); for (let x = l + 6; x < r - 6; x += 3) B.dot(x, y, 0, 1, 0); }
      d.bars.forEach((v, k) => { const last = k === n - 1, h = Math.max(2, Math.round((bot - top) * v)), a = Math.round(x0 + k * w + w * 0.14), c = Math.round(x0 + (k + 1) * w - w * 0.14); B.begin().rect(a, bot - h, c, bot, (x) => last ? 1.25 - (x - a) / (c - a) * 0.6 : 0.62 - 0.45 * (x - a) / (c - a), last ? "s" : "d", last ? 1 : 0).edge(0, 0, 0, 0); });
      B.line(l + 6, bot, r - 7, bot, 2, 0);
      const cx = x0 + (n - 0.5) * w, cy = bot - (bot - top) * d.bars[n - 1];
      // the ladder, and the one on it, level with the top of the last column
      const at = Math.max(t + 10, Math.min(b - 30, cy)), lx = cx + 20;
      B.begin().line(lx + 6, gy + 14, lx - 4, at - 6, 2, 1).line(lx + 20, gy + 14, lx + 10, at - 6, 2, 1); for (let y = at; y < gy + 12; y += 8) { const u = (y - at + 6) / (gy + 20 - at) * 10; B.line(lx - 4 + u, y, lx + 10 + u, y, 1.6, 1); } B.halo(0);
      wcStand(B, lx + 5, at - 2, 5.2, { hat: "cap", coat: 0.05, build: 1, lean: -0.3, rule: "z" }, -1, 0);
      B.begin().line(lx - 3, at + 9, cx + 4, at + 2, 4, 0.05, "z", 0, 3).edge(-1, -1, 1, 0).halo(1).begin().ell(cx + 3, at + 2, 2.2, 2.2, 1).edge(0, 0, 0, 0);
      // those reading it: a few from the works, their backs to us
      const crowd = [[22, 146, 9.5], [66, 152, 10], [112, 147, 9.2], [154, 153, 10], [205, 148, 9.4], [250, 154, 10], [382, 148, 9.6]];
      for (const [x, y, s] of crowd) wcBack(B, x + (rnd() - 0.5) * 8, y, s, wcLook(rnd), -1, 6);
    },
    // A province rises (item 1014): a street of the town shut by a barricade of carts, casks and
    // paving stones, seen from the side your soldiers would come. A head for every d.head of the d.risen.
    barricade(B, d, rnd) {
      const heads = Math.max(3, Math.min(26, Math.round(d.risen / d.head))), vx = 210;
      wcSky(B, 120, 0.1, 0.95, { rule: "hh", sun: [210, 92, 20], rays: 0.22, clouds: [[196, 20, 46]] });
      // the far end of the street: a church, roofs
      B.begin().rect(202, 58, 217, 112, 0.35, "v").poly([[200, 58], [209.5, 26], [219, 58]], (x) => x < 209 ? 0.5 : 0.1, "d").edge(-1, -1, 1, 0).halo(0); for (const [x, w, h] of [[168, 18, 26], [184, 18, 20], [217, 20, 24], [236, 18, 32]]) B.begin().rect(x, 112 - h, x + w, 114, 0.45, "v").poly([[x - 2, 113 - h], [x + w / 2, 102 - h], [x + w + 2, 113 - h]], 0.2, "h").edge(-1, -1, 1, 0);
      // the houses either side, falling away to the end; shutters open, some with someone at them
      const P = (s, q, v) => [vx + s * 46 * q, 92 + v * q];
      for (const s of [-1, 1]) for (const [q0, q1, h, tone] of [[1.05, 1.5, 62, 0.62], [1.5, 2.3, 56, 0.4], [2.3, 4.8, 50, 0.52]]) {
        const f = s < 0 ? 0.1 + (tone - 0.4) * 0.5 : 0.96 - (tone - 0.4) * 0.5; B.begin().poly([P(s, q0, -h), P(s, q1, -h), P(s, q1, 26), P(s, q0, 26)], (x, y) => wcClamp(f, 0, 1), "h").edge(-s, 0, 1, 0);
        B.begin().poly([P(s, q0, -h - 3), P(s, q1, -h - 3), P(s, q1, -h + 1), P(s, q0, -h + 1)], s < 0 ? 0.4 : 1).edge(0, 1, 0, 0);
        const n = q1 > 3 ? 4 : 2; for (let k = 0; k < n; k++) for (const v of [-h + 9, -h + 33]) { const a = q0 + (q1 - q0) * (k + 0.28) / n, b = q0 + (q1 - q0) * (k + 0.68) / n, w = (b - a) * 0.36; B.begin().poly([P(s, a, v), P(s, b, v), P(s, b, v + 15), P(s, a, v + 15)], v > -h + 20 && (k + n) % 3 === 0 ? 1 : 0).edge(0, 0, 0, 0).halo(s < 0 ? 0.9 : 0); for (const [e, g] of [[a - w, a], [b, b + w]]) B.begin().poly([P(s, e, v - 1), P(s, g, v), P(s, g, v + 15), P(s, e, v + 16)], 0.7, "hh").edge(0, 0, 0, 0); }
      }
      // smoke off to the right
      wcSmoke(B, 336, 26, 7, 12, -5, 7, 2.6, rnd, -1, 0.12);
      // the street in setts, torn up before the barricade
      B.begin().poly([[164, 112], [256, 112], [470, WB_H], [-50, WB_H]], (x, y) => wcClamp(0.98 - (y - 112) / 150 - Math.abs(x - vx) / 700, 0, 1), "h");
      for (let k = 0; k < 90; k++) { const y = 150 + rnd() * 28, x = rnd() * WB_W, w = 5 + (y - 150) * 0.12; B.line(x, y, x + w, y, 1, 0).line(x + w, y - 3, x + w, y, 1, 0); }
      // those on it, behind the top, a third with an arm up; the banner in the middle
      const top = x => 118 - 15 * Math.exp(-(((x - vx) / 92) ** 2)) + 3 * Math.sin(x * 0.09);
      const crowd = [], rows = heads > 14 ? 2 : 1, front = Math.ceil(heads / rows); for (let r = rows - 1; r >= 0; r--) { const m = r ? heads - front : front, s = r ? 6 : 6.8, step = Math.min(330 / m, 30); for (let k = 0; k < m; k++) { let x = vx + (k - (m - 1) / 2) * step + (r ? step / 2 : 0) + (rnd() - 0.5) * 3; crowd.push([x, top(x) - (r ? 24 : 12) - rnd() * 3, s, wcLook(rnd)]); } }
      const all = crowd.map(c => c.slice(0, 3));
      B.begin().line(vx + 4, 128, vx + 4, 34, 2.6, 1).halo(0); wcCloth(B, vx + 5, 35, vx + 66, 62, { wave: 4, folds: 2.4, ph: 0.6 + rnd(), hem: 1.2 });
      crowd.forEach((c, k) => { if (k % 3 === 0) wcArmClear(B, c, all, c[3], rnd, -1); });
      for (const [x, y, s, look] of crowd) { wcBack(B, x, y, s, Object.assign(look, { coat: look.coat * 0.6 }), -1, 5); if (look.hat !== "scarf") { B.ell(x + look.lean * s * 0.5, y + 0.15 * s, s * 0.66, s * 0.72, (px, py, u) => u < 0.4 ? 1 : 0.4, "h"); if (look.hat !== "bare" && look.hat !== "bun") B.rect(x - s, y - 0.4 * s, x + s, y - 0.1 * s, 0); B.dot(Math.round(x) - 2, Math.round(y + 1), 0, 1, 0); B.dot(Math.round(x) + 2, Math.round(y + 1), 0, 1, 0); } }
      // the barricade: a dark heap, and the things it is made of standing out of it
      const pts = []; for (let x = 0; x <= WB_W; x += 7 + rnd() * 9) pts.push([x, top(x) + rnd() * 9 - 1], [x + 5, top(x) + rnd() * 9 - 1]); pts.push([WB_W, 118]); B.begin().poly([...pts, [WB_W, 156], [0, 156]], 0.04).edge(0, -1, 1, null);
      const box = (x, y, w, h, t, tone, rule) => { const c = Math.cos(t), s = Math.sin(t), at = (a, b) => [x + a * c - b * s, y + a * s + b * c]; B.begin().poly([at(-w, -h), at(w, -h), at(w, h), at(-w, h)], tone, rule).edge(-1, -1, 1, 0).halo(0); return at; };
      const wheel = (x, y, r) => { B.begin(); for (let a = 0; a < 200; a++) { const t = a / 100 * Math.PI; B.rect(x + Math.cos(t) * r - 1, y + Math.sin(t) * r - 1, x + Math.cos(t) * r + 1, y + Math.sin(t) * r + 1, 1); } for (let k = 0; k < 4; k++) { const t = k / 4 * Math.PI + 0.3; B.line(x - Math.cos(t) * r, y - Math.sin(t) * r, x + Math.cos(t) * r, y + Math.sin(t) * r, 1.6, 1); } B.ell(x, y, 3, 3, 1).halo(0); };
      const cask = (x, y, q, t) => { const c = Math.cos(t), s = Math.sin(t), at = (a, b) => [x + (a * c - b * s) * q, y + (a * s + b * c) * q]; B.begin().poly([at(-7, -11), at(7, -11), at(9.5, 0), at(7, 11), at(-7, 11), at(-9.5, 0)], (px, py) => wcClamp(0.8 - ((px - x) * c + (py - y) * s) / q / 13, 0.05, 1), "vv").edge(-1, -1, 1, 0).halo(0); for (const b of [-7, 7]) B.line(...at(-8.6, b), ...at(8.6, b), 2, 0); };
      const mid = x => (top(x) + 154) / 2;
      box(40, mid(40) + 2, 30, 9, -0.22, 0.55, "h"); wheel(30, 145, 13); wheel(66, 140, 11);
      box(118, mid(118) + 6, 23, 10, 0.12, 0.7, "vv"); for (const q of [-12, 0, 12]) B.line(118 + q, mid(118) - 3, 118 + q - 1, mid(118) + 15, 1, 0);
      cask(162, mid(162) + 5, 1.15, 0.1); cask(186, mid(186) + 8, 1.1, -0.15); { const at = box(236, mid(236) + 1, 27, 14, -0.08, 0.92, "h"); B.poly([at(-22, -9), at(-3, -9), at(-3, 9), at(-22, 9)], 0.35, "z").poly([at(3, -9), at(22, -9), at(22, 9), at(3, 9)], 0.35, "z"); B.ell(...at(-6, 0), 1.6, 1.6, 0).ell(...at(6, 0), 1.6, 1.6, 0); }
      wheel(286, 138, 15); box(328, mid(328) + 4, 28, 8, 0.24, 0.5, "h"); cask(374, 141, 1.15, 1.2); box(402, 140, 13, 13, 0.1, 0.8, "vv");
      for (const [x0, y0, x1, y1] of [[84, 148, 140, 100], [146, 150, 112, 106], [258, 150, 306, 98], [340, 150, 380, 104], [206, 152, 168, 122], [386, 150, 346, 112], [14, 140, 4, 98], [398, 130, 414, 96]]) B.begin().line(x0, y0, x1, y1, 3.4, 0.95).edge(0, 0, 0, 0);
      for (let k = 0; k < 46; k++) { const x = 6 + k * 9.1 + rnd() * 4, y = 153 + (k % 3) * 3.2 + rnd() * 2; B.begin().poly([[x - 5, y + 3], [x - 4, y - 3], [x + 3, y - 4], [x + 6, y + 1], [x + 4, y + 4]], (px) => px < x ? 1 : 0.45, "h").edge(0, 0, 0, 0); }
    },
    // The lists on the desk (item 1015): a bureau by night. Of twenty drawers in its cabinet, d.open
    // stand open (how far the working people here are organised, in twentieths).
    desk(B, d, rnd) {
      const lamp = [152, 92], lit = (x, y) => Math.exp(-(((x - lamp[0]) / 120) ** 2 + ((y - lamp[1]) / 62) ** 2));
      B.begin().rect(0, 0, WB_W, WB_H, (x, y) => wcClamp(0.66 * lit(x, y) - 0.02, 0, 1), "u2");
      // a tall window, the bureau's yard and its wire under a moon
      B.begin().rect(18, 10, 84, 104, 0.1).edge(0, 0, 0, 0).halo(0.9); B.rect(20, 12, 82, 103, (x, y) => wcClamp(0.1 + 0.8 * Math.exp(-Math.hypot(x - 62, y - 32) / 17), 0, 1), "hh"); B.begin().ell(62, 32, 8, 8, 1);
      B.begin().rect(20, 80, 82, 103, 0).poly([[26, 80], [26, 60], [44, 60], [44, 80]], 0).edge(1, -1, 0.9, 0); for (const y of [64, 70]) for (const x of [29, 35, 40]) if ((x + y) % 3) B.rect(x, y, x + 2, y + 3, 1); for (let x = 48; x < 82; x += 7) B.line(x, 72, x, 80, 1, 0.9); B.line(46, 73, 82, 73, 1, 0.9).line(46, 77, 82, 77, 1, 0.9);
      for (const x of [50, 51]) B.line(x, 11, x, 103, 1, 0); for (const y of [40, 41, 72]) B.line(19, y, 82, y, 1, 0); B.begin().rect(14, 104, 88, 108, 0.9).edge(0, 1, 0, 0);
      B.begin().poly([[84, 4], [104, 4], [108, 60], [102, 122], [86, 122], [90, 60]], (x, y) => 0.3 + 0.3 * Math.sin(x * 0.8), "v").edge(1, 0, 1, 0);
      // the cabinet: five across, four down
      const cx = 252, cy = 12, w = 31, h = 27; B.wash(cx - 14, 8, cx, 128, t => t * 0.3);
      B.begin().rect(cx - 5, cy - 5, cx + 5 * w + 5, 130, 0.08).edge(-1, -1, 1, 0).halo(0);
      const order = [6, 13, 2, 9, 16, 0, 18, 11, 4, 7, 14, 19, 1, 8, 15, 10, 3, 17, 5, 12], open = new Set(order.slice(0, d.open));
      const face = (x, y, tone) => { B.begin().rect(x, y, x + w - 3, y + h - 4, tone, "h").edge(-1, -1, 1, 0).halo(0); B.begin().rect(x + 8, y + 4, x + w - 11, y + 10, 1).edge(0, 0, 0, 0); B.line(x + 10, y + 7, x + w - 14, y + 7, 1, 0); B.begin().rect(x + 11, y + 14, x + w - 14, y + 17, 1).edge(0, 1, 0, 0); };
      for (let k = 0; k < 20; k++) { const x = cx + (k % 5) * w + 1, y = cy + Math.floor(k / 5) * (h + 1); if (!open.has(k)) face(x, y, 0.5 - (k % 5) * 0.05); }
      for (let k = 0; k < 20; k++) if (open.has(k)) {
        const x = cx + (k % 5) * w + 1, y = cy + Math.floor(k / 5) * (h + 1);
        B.begin().rect(x, y, x + w - 3, y + 14, 0); B.begin(); for (let q = 0; q < 3; q++) { const a = x + 3 + q * 7, t = y - 2 + q * 3; B.poly([[a, t], [a + 7, t], [a + 9, t + 2], [x + w - 5, t + 2], [x + w - 5, y + 14], [x + 2, y + 14], [x + 2, t + 2], [a, t + 2]], q === 1 ? 2 : 1, "flat", 1).line(x + 2, t + 2, a, t + 2, 1, 0).line(a, t, a + 7, t, 1, 0).line(a + 9, t + 2, x + w - 6, t + 2, 1, 0); }
        face(x - 2, y + 11, 0.95); B.box = [0, 0, 0, 0];
      }
      B.begin().rect(0, 126, WB_W, 142, (x, y) => wcClamp(lit(x, y + 10) * 0.6, 0, 1), "h");
      // the one who brought them, waiting, hat in hand
      wcStandFacing(B, 222, 62, 8.4, { hat: "bare", coat: 0.04, build: 1.02, lean: 0.1, rule: "z" }, -1);
      B.begin().line(222 - 14, 82, 222 - 3, 98, 5, 0.05, "z").line(222 + 14, 82, 222 + 3, 98, 5, 0.05, "z").edge(-1, -1, 1, 0); B.begin().ell(222, 100, 9, 5, 0.25, "h").edge(-1, -1, 1, 0).halo(0);
      // the desk, its lamp, the lists
      B.begin().poly([[34, 126], [330, 126], [388, 158], [-8, 158]], (x, y) => wcClamp(0.16 + 0.95 * Math.exp(-(((x - 160) / 95) ** 2 + ((y - 138) / 26) ** 2)), 0, 1), "h").edge(0, -1, 1, 0);
      B.begin().rect(-8, 158, 388, WB_H, 0.1, "v").edge(0, -1, 1, 0); for (const x of [40, 160, 282]) B.begin().rect(x, 164, x + 92, WB_H, 0.2, "h").edge(0, 0, 0.8, 0.8);
      B.begin().line(112, 134, 112, 104, 3, 0.9).ell(112, 135, 13, 4, 0.5, "h").line(112, 104, 128, 96, 3, 0.9).edge(-1, -1, 1, 0).halo(0); B.begin().poly([[118, 100], [132, 84], [166, 84], [178, 100]], (x, y) => 1.4 - (x - 118) / 60, "s", 1).edge(0, 0, 0, 0).halo(0); B.begin().ell(149, 101, 14, 3, 1);
      const page = (x, y, q, t) => { const at = (a, b) => [x + (a + b * t) * q, y + b * q * 0.62]; B.begin().poly([at(0, 0), at(34, 0), at(34, 40), at(0, 40)], 1).edge(0, 0, 0, 0); for (let k = 0; k < 8; k++) { const [ax, ay] = at(4, 5 + k * 4.4), l = (15 + rnd() * 11) * q; B.line(ax, ay, ax + l, ay, 1, 0); if (k % 3 === 1) B.line(ax - 2, ay, ax + l + 2, ay - 1, 1.6, 1, "flat", 1); } };
      page(206, 131, 1, -0.35); page(166, 132, 1.05, -0.15); page(128, 133, 1.05, 0.02);
      // the pen, lying across them, and the stamp
      B.begin().line(196, 154, 226, 137, 2.6, 0).halo(1); B.begin().ell(68, 147, 9, 4, 0.1).rect(66, 134, 71, 146, 0.1).ell(68, 133, 5, 4, 0.3).edge(1, -1, 1, 0).halo(0); B.begin().rect(262, 140, 292, 148, 0.2).rect(264, 138, 290, 142, 0.9, "flat", 1).edge(-1, -1, 1, 0).halo(0);
      // two telephones' worth of the bureau's reach
      B.begin().poly([[312, 150], [316, 139], [340, 139], [344, 150]], 0.1).ell(328, 137, 13, 4, 0.1).rect(312, 131, 320, 137, 0.1).rect(336, 131, 344, 137, 0.1).edge(-1, -1, 1, 0).halo(0).ell(328, 145, 4, 3, 1);
    },
    // The market (item 1016): a stall for each good the realm trades, d.fill the share of what is
    // wanted that is made; an awning in the pigment where it is enough.
    market(B, d, rnd) {
      wcSky(B, 96, 0.26, 0.96, { rule: "h", clouds: [[90, 18, 52], [300, 26, 60]] });
      // the town round the square: gabled fronts, the hall with its clock
      let x = -6; const fr = [[34, 50], [28, 60], [36, 46], [30, 56], [26, 66], [34, 50], [58, 0], [32, 58], [28, 48], [36, 62], [30, 52], [34, 60], [30, 46]];
      for (const [w, h] of fr) {
        if (!h) { B.begin().rect(x, 38, x + w, 98, (px) => px < x + w * 0.7 ? 0.95 : 0.45, "h").poly([[x - 3, 40], [x + 8, 24], [x + w - 8, 24], [x + w + 3, 40]], 0.35, "s").edge(-1, -1, 0, 0).begin().rect(x + 20, 8, x + 38, 40, (px) => px < x + 32 ? 1 : 0.4, "h").poly([[x + 17, 9], [x + 29, -8], [x + 41, 9]], 0.2, "s").edge(0, 0, 0, 0); B.begin().ell(x + 29, 21, 6, 6, 1).edge(0, 0, 0, 0).line(x + 29, 21, x + 29, 17, 1, 0).line(x + 29, 21, x + 32, 22, 1, 0); for (let k = 0; k < 4; k++) { B.begin().rect(x + 6 + k * 13, 48, x + 13 + k * 13, 62, 0).edge(0, 0, 0, 0); B.begin().rect(x + 5 + k * 13, 78, x + 14 + k * 13, 98, 0).ell(x + 9.5 + k * 13, 78, 4.5, 5, 0); } x += w; continue; }
        const t = 98 - h, side = 0.55 + rnd() * 0.4; B.begin().poly([[x, 98], [x, t], [x + w / 2, t - 15], [x + w, t], [x + w, 98]], (px, py) => wcClamp(side - 0.3 * (px - x) / w, 0, 1), rnd() < 0.5 ? "h" : "hh").edge(-1, -1, 0, 0).line(x - 1, t, x + w / 2, t - 16, 2, 0).line(x + w / 2, t - 16, x + w, t, 2, 0);
        for (let y = t + 5; y < 84; y += 14) for (const q of [0.24, 0.62]) B.begin().rect(x + w * q, y, x + w * q + 5, y + 8, 0).edge(0, 0, 0, 0).halo(1); x += w;
      }
      B.begin().rect(0, 96, WB_W, WB_H, (px, y) => wcClamp(1 - (y - 96) / 170, 0, 1), "h").edge(0, -1, 0, null);
      for (let k = 0; k < 70; k++) { const y = 100 + rnd() * 78, px = rnd() * WB_W; B.line(px, y, px + 4 + y * 0.03, y, 1, 0); }
      // four stalls behind, four before
      const stall = (sx, y, q, fill) => {
        const w = 41 * q, enough = fill >= 0.995, n = Math.round(12 * Math.min(1, fill));
        wcShade(B, sx + 6, y + 1, 5.5 * q, -1);
        B.begin().rect(sx - w + 2, y - 48 * q, sx + w - 2, y - 14 * q, (px) => 0.06 + 0.2 * Math.max(0, (sx - px) / w), "v");
        // the keeper, then the board and its goods
        wcFacing(B, sx + 23 * q, y - 31 * q, 5.6 * q, wcLook(rnd), -1, 4.4);
        B.begin().rect(sx - w, y - 15 * q, sx + w, y - 11 * q, 1).rect(sx - w + 2, y - 11 * q, sx + w - 2, y, (px, py) => 0.5 - 0.3 * (px - sx) / w, "v").edge(0, 0, 0, 0).halo(0);
        for (let k = 0; k < n; k++) { const r = k < 5 ? 0 : k < 9 ? 1 : 2, c = k - [0, 5, 9][r], px = sx - w + 9 * q + (c + r * 0.5) * 9.4 * q, py = y - 15 * q - r * 6.6 * q; B.begin().ell(px, py - 3.6 * q, 5 * q, 4.4 * q, (a, b, u, v) => wcClamp(0.95 - 0.6 * u - 0.3 * v, 0.1, 1), "s").edge(0, 0, 0, 0); }
        for (const s of [-1, 1]) B.begin().rect(sx + s * (w - 1) - 1.5, y - 56 * q, sx + s * (w - 1) + 1.5, y, 0.95).edge(0, 0, 0, 0);
        B.begin(); const a = Math.round(sx - w - 5 * q), b = Math.round(sx + w + 5 * q), str = 10.2 * q;
        for (let px = a; px < b; px++) { const u = Math.floor((px - a) / str), on = u % 2 === 0, dip = 3 * q * Math.abs(Math.sin((px - a) / str * Math.PI)); for (let py = Math.round(y - 60 * q); py < y - 45 * q + dip; py++) { const edge = Math.abs(px - (a + b) / 2) > (b - a) / 2 - 8 * q * (1 - (py - y + 60 * q) / 12 / q); if (!edge) B.dot(px, py, on ? (enough ? (py > y - 47 * q ? 0.8 : 1.2) : (py > y - 47 * q ? 0.1 : 0.35)) : 1, WC_RID.indexOf("s"), on && enough ? 1 : 0); } }
        B.edge(0, 0, 0, 0).halo(0);
      };
      for (let k = 0; k < 4; k++) stall(58 + k * 101, 124, 0.86, d.fill[k]);
      for (const [px, py, s, t] of [[8, 104, 5, 1], [110, 101, 5, -1], [210, 102, 5, 1], [312, 101, 5, -1]]) { wcShade(B, px, py + 8.6 * s, s, -1); wcStand(B, px, py, s, wcLook(rnd), -1, t, { arms: "bag" }); }
      for (let k = 4; k < 8; k++) stall(56 + (k - 4) * 103, 176, 1.02, d.fill[k]);
    },
    // ---- the five rulers, each in its own place (item 1103; the opening page of its codex entry) ----
    // the lords: the keep on its rock, and the village's sacks going up the road to it
    keep(B, d, rnd) {
      wcSky(B, 128, 0.12, 0.95, { rule: "hh", sun: [306, 74, 17], rays: 0.22, clouds: [[70, 30, 60], [160, 50, 40]] });
      B.begin().poly([[0, 130], [0, 112], [70, 104], [150, 113], [240, 106], [330, 112], [WB_W, 104], [WB_W, 130]], 0.62, "d2").edge(0, -1, 0, null);
      B.begin().rect(0, 126, WB_W, WB_H, (x, y) => wcClamp(0.96 - (y - 126) / 110, 0, 1), "u3");
      // the rock, black on the side away from the sun
      B.begin().poly([[196, 130], [222, 104], [236, 84], [250, 72], [372, 70], [386, 88], [404, 100], [WB_W, 122], [WB_W, 142], [196, 142]], (x, y) => wcClamp(0.3 - (y - 70) / 200 + 0.25 * Math.sin(x * 0.21 + y * 0.12), 0, 1), "d").edge(-1, -1, 1, 0).halo(0);
      const tower = (a, b, y0, y1, roof) => {
        B.begin().rect(a, y0, b, y1, x => wcClamp(0.55 - 0.6 * (x - a) / (b - a), 0, 1), "v"); for (let x = a - 2; x < b + 1; x += 5) B.rect(x, y0 - 5, x + 3, y0, 0.4, "v"); B.rect(a - 2, y0, b + 2, y0 + 3, 0.5, "h").edge(-1, -1, 1, 0).halo(0);
        if (roof) B.begin().poly([[a - 3, y0 - 3], [(a + b) / 2, y0 - 26], [b + 3, y0 - 3]], x => x < (a + b) / 2 ? 0.6 : 0, "d").edge(-1, -1, 1, 0).halo(0);
        B.begin().rect((a + b) / 2 - 1.5, y0 + 9, (a + b) / 2 + 1.5, y0 + 17, 1.4, "flat", 1);
      };
      B.begin().rect(250, 52, 372, 74, x => 0.4 - 0.3 * (x - 250) / 122, "h"); for (let x = 250; x < 372; x += 8) B.rect(x, 47, x + 5, 52, 0.35, "h"); B.edge(-1, -1, 1, 0);
      tower(258, 278, 42, 74, 1); tower(346, 368, 38, 74, 1); tower(292, 330, 30, 74, 0);
      B.begin().rect(304, 56, 318, 76, 0).ell(311, 56, 7, 7, 0).halo(1);
      B.line(311, 25, 311, 5, 1, 0); wcCloth(B, 312, 6, 338, 17, { wave: 3, folds: 2 });
      // the road that winds to its gate
      B.begin().poly([[305, 76], [318, 76], [330, 90], [262, 104], [252, 112], [300, 124], [330, 142], [240, 160], [60, 172], [0, 172], [0, 156], [150, 150], [268, 140], [272, 132], [222, 116], [226, 104], [300, 88]], 1).edge(0, 0, 0, 0);
      for (const [x, w] of [[14, 26], [50, 22], [84, 28]]) B.begin().rect(x, 122, x + w, 140, 0.7, "h").poly([[x - 4, 124], [x + w / 2, 108], [x + w + 4, 124]], 0.3, "s").edge(-1, -1, 1, 0).halo(0).rect(x + w / 2 - 3, 130, x + w / 2 + 2, 140, 0);
      // those who carry, small on the bend and larger as they come
      const way = [[316, 92, 1.5], [294, 97, 1.7], [272, 102, 1.9], [246, 107, 2], [250, 121, 2.3], [274, 128, 2.6], [292, 137, 3]];
      for (const [x, f, s] of way) { B.begin().ell(x - 1.2 * s, f - 6.4 * s, 1.9 * s, 1.5 * s, 1.2, "flat", 1).edge(0, 0, 0, 0); B.begin().ell(x, f - 8 * s, s, s, 0).poly([[x - 1.3 * s, f - 7 * s], [x + 1.2 * s, f - 7 * s], [x + 1.5 * s, f], [x - 1.5 * s, f]], 0); }
      for (let k = 0; k < 6; k++) { const s = 5.4 - k * 0.32, x = 22 + k * 42, y = 124 - k * 2.4, q = wcLook(rnd); wcShade(B, x, y + 8.6 * s, s, 1); wcStand(B, x, y, s, q, 1, 1, { arms: "fold" }); B.begin().ell(x - 1.7 * s, y + 1.4 * s, 2.5 * s, 1.9 * s, (a, b, u, v) => wcClamp(1.35 - 0.5 * v + 0.4 * u, 0.5, 2), "s", 1).edge(1, -1, 1, 0).halo(0); }
    },
    // capital: the owner at the lit window, and the hands who came for a place below it
    window(B, d, rnd) {
      B.begin().rect(0, 0, WB_W, WB_H, (x, y) => wcClamp(0.4 + 0.6 * Math.exp(-Math.hypot((x - 210) / 1.9, y - 58) / 60) + y / 420, 0, 1), "h");
      // the great window, its bars throwing light down the wall
      B.begin().rect(146, 34, 274, 108, 0).ell(210, 36, 64, 34, 0).halo(1, 2);
      B.begin(); B.clip = (x, y) => y > 36 ? x > 150 && x < 270 : ((x - 210) / 59) ** 2 + ((y - 36) / 29) ** 2 < 1; B.rect(151, 6, 269, 104, 1.05, "flat", 1).ell(210, 60, 74, 66, (x, y, u, v) => 1.9 - 0.85 * Math.hypot(u, v), "h", 1); for (let x = 151; x < 270; x += 29.5) B.rect(x - 1, 4, x + 2, 104, 0); for (const y of [36, 70]) B.rect(150, y, 270, y + 2, 0); B.clip = null;
      // him, with his back to nothing: hat, coat, stick
      B.begin().poly([[182, 106], [186, 70], [196, 61], [205, 57], [215, 57], [224, 61], [234, 70], [238, 106]], 0).ell(210, 47, 9.5, 11, 0).rect(194, 36, 226, 39.5, 0).rect(199, 14, 221, 37, 0).halo(1);
      B.line(203, 60, 210, 72, 2, 1).line(217, 60, 210, 72, 2, 1).line(200, 18, 200, 34, 1, 0.8);
      B.begin().rect(134, 104, 286, 112, x => 1 - 0.5 * Math.abs(x - 210) / 76, "h").edge(0, -1, 1, 0).halo(0);
      for (let x = 142; x < 284; x += 9) B.begin().rect(x, 112, x + 3, 122, 0.8); B.begin().rect(136, 121, 284, 124, 1).halo(0);
      // the chimneys either side
      for (const [x, y] of [[26, 30], [62, 18], [98, 34], [322, 34], [358, 18], [394, 30]]) { wcSmoke(B, x, y - 3, 5, x < 210 ? -7 : 7, -4, 4, 1.8, rnd, x < 210 ? 1 : -1, 0.25); wcChimney(B, x, y, 124, 15, x < 210 ? 1 : -1, 0); }
      B.begin().rect(0, 122, WB_W, WB_H, (x, y) => wcClamp(1 - Math.abs(x - 210) / 520 - (y - 122) / 260, 0, 1), "h");
      const crowd = wcRanks(24, 4, 416, 157, 8, rnd);
      for (const [x, y, s, k] of crowd) wcBack(B, x, y, s, k, x < 210 ? 1 : -1, 6);
    },
    // the councils: one long table out of doors, and bread the whole length of it
    table(B, d, rnd) {
      const vx = 210, hz = 62;
      wcSky(B, hz + 2, 0.3, 0.98, { rule: "hh", sun: [vx, 52, 22], rays: 0.3, clouds: [[70, 26, 60], [340, 24, 60]] });
      B.begin().poly([[0, 66], [0, 50], [60, 44], [120, 52], [170, 58], [250, 58], [300, 51], [360, 44], [WB_W, 50], [WB_W, 66]], 0.55, "d2").edge(0, -1, 0, null);
      for (const x of [30, 52, 366, 388]) wcChimney(B, x, 22, 56, 6, x < vx ? 1 : -1, 0.2);
      B.begin().rect(0, 64, WB_W, WB_H, (x, y) => wcClamp(0.98 - (y - 64) / 170, 0, 1), "h");
      // lamps on a line over it
      for (const sx of [-1, 1]) { B.begin().line(vx + sx * 176, 150, vx + sx * 176, 16, 4, 0.1).halo(1); const p = u => [vx + sx * (176 - 150 * u), 18 + 34 * u + 22 * Math.sin(u * Math.PI)]; for (let k = 0; k < 24; k++) B.line(...p(k / 24), ...p((k + 1) / 24), 1, 0); for (let k = 1; k < 7; k++) { const [x, y] = p(k / 7), q = 5 - k * 0.45; B.begin().ell(x, y + q, q, q * 1.2, 1.25, "flat", 1).edge(0, 0, 0, 0); } }
      const sits = []; for (let k = 0; k < 7; k++) { const u = Math.pow(k / 6, 1.7); sits.push([u, 3 + 7.4 * u, 66 + 62 * u]); }
      for (const [u, s, y] of sits.slice(0, 6)) for (const sx of [-1, 1]) { const x = vx + sx * (24 + 124 * u), q = wcLook(rnd); wcFacing(B, x, y, s, q, -sx, 5); }
      // the cloth, running at us
      B.begin().poly([[vx - 17, 78], [vx + 17, 78], [vx + 128, WB_H], [vx - 128, WB_H]], 1).edge(0, 0, 0, 0).halo(0);
      for (const f of [-0.98, 0.98]) B.line(vx + f * 13, 78, vx + f * 112, WB_H, 1, 0);
      for (let k = 0; k < 7; k++) { const u = Math.pow((k + 0.6) / 6.4, 1.7), y = 82 + 92 * u, w = 17 + 105 * (y - 78) / 102, q = 2.6 + 9 * u; for (const f of [-0.5, 0.5]) { const x = vx + f * w; B.begin().ell(x, y, 1.9 * q, 0.85 * q, (a, b, m, v) => wcClamp(1.25 - 0.5 * v - 0.25 * m, 0.4, 2), "s", 1).edge(-1, -1, 1, 0); for (const g of [-0.8, 0, 0.8]) B.line(x + g * q - 0.3 * q, y + 0.4 * q, x + g * q + 0.3 * q, y - 0.5 * q, 1, 0); } B.begin().ell(vx, y + 1, 0.55 * q, 0.75 * q, 0.5, "h").edge(-1, -1, 1, 0); }
      for (const sx of [-1, 1]) { const q = wcLook(rnd); wcBack(B, vx + sx * 168, 128, 12, q, -sx, 6); }
    },
    // the Directorate: one front of a thousand windows, and the ranks drawn up before it
    ranks(B, d, rnd) {
      const vx = 210;
      B.begin().rect(0, 0, WB_W, 122, (x, y) => wcClamp(0.05 + y / 420, 0, 1), "h");
      // two searchlights crossed behind it
      for (const [a, b, c] of [[30, 150, 200], [390, 220, 270]]) B.begin().poly([[a - 3, 122], [a + 3, 122], [c, -4], [b, -4]], (x, y) => wcClamp(0.35 + y / 210, 0, 1), "dot");
      const slab = (a, b, y0, step) => {
        B.begin().rect(a, y0, b, 122, (x) => wcClamp(0.94 - 0.5 * Math.abs(x - vx) / 170, 0, 1), "v").rect(a - 2, y0 - 3, b + 2, y0 + 1, 1).edge(-1, -1, 1, 0).halo(0);
        for (let y = y0 + 6; y < 114; y += 8) for (let x = a + 4; x < b - 4; x += step) { const lit = rnd() < 0.11; B.rect(x, y, x + 3, y + 5, lit ? 1.2 : 0, "flat", lit ? 1 : 0); }
      };
      slab(40, 132, 62, 7); slab(288, 380, 62, 7); slab(118, 302, 38, 7); slab(166, 254, 14, 7);
      // the clock where a king's arms would be, and the loudspeakers under it
      B.begin().ell(vx, 34, 15, 15, 1).edge(0, 0, 0, 0).halo(0, 2); for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; B.line(vx + 12 * Math.sin(a), 34 - 12 * Math.cos(a), vx + 14 * Math.sin(a), 34 - 14 * Math.cos(a), 1, 0); } B.line(vx, 34, vx, 23, 2, 0).line(vx, 34, vx + 8, 38, 2, 0);
      B.begin().rect(vx - 9, 58, vx + 9, 122, 0); wcCloth(B, vx - 8, 56, vx + 8, 116, { folds: 1.5 }); B.begin().poly([[vx, 72], [vx + 6, 84], [vx - 6, 84]], 2, "flat", 1).edge(0, 0, 0, 0);
      for (const sx of [-1, 1]) for (const y of [70, 88]) { const x = vx + sx * 22; B.begin().poly([[x, y - 2], [x + sx * 13, y - 8], [x + sx * 13, y + 8], [x, y + 2]], 0.95, "h").edge(0, 0, 0, 0).halo(0).ell(x + sx * 13, y, 2.4, 8, 0); }
      B.begin().rect(0, 122, WB_W, WB_H, 0.95, "h");
      // every one alike, every one the same step apart
      for (let r = 0; r < 5; r++) { const u = r / 4, s = 1.9 + 2.9 * u * u + u, y = 121 + 34 * u * u + 8 * u, step = s * 5.6, n = Math.ceil(WB_W / 2 / step) + 1; for (let k = -n; k <= n; k++) { const x = vx + (k + (k < 0 ? -0.6 : k > 0 ? 0.6 : 99)) * step; if (x > WB_W + 9 || x < -9) continue; B.begin().poly([[x + 1, y + 6.6 * s], [x + 4 * s, y + 7.4 * s], [x + 4 * s, y + 8 * s], [x - 1, y + 7 * s]], 0.3, "h"); B.begin().poly([[x - 1.5 * s, y + 1.3 * s], [x + 1.5 * s, y + 1.3 * s], [x + 1.6 * s, y + 5.4 * s], [x + s, y + 7 * s], [x - s, y + 7 * s], [x - 1.6 * s, y + 5.4 * s]], a => a < x - 0.7 * s ? 0.7 : 0, "h").ell(x, y, 0.95 * s, 1.1 * s, 0).rect(x - 1.15 * s, y - 0.5 * s, x + 1.15 * s, y - 0.1 * s, 0).halo(1); } }
    },
    // the wastes: the works fallen in, and four at a fire
    fire(B, d, rnd) {
      const fx = 214, fy = 146;
      B.begin().rect(0, 0, WB_W, 120, (x, y) => wcClamp(0.1 + 0.55 * Math.exp(-Math.hypot((x - 330) / 1.6, y - 36) / 50) + y / 260, 0, 1), "h").ell(330, 36, 15, 15, 0.98);
      for (let k = 0; k < 40; k++) B.dot(rnd() * WB_W | 0, rnd() * 70 | 0, 1, 1, 0);
      // what is left standing
      const wall = (pts, t) => B.begin().poly(pts, t, "h").edge(1, -1, 0.9, 0).halo(0);
      wall([[0, 122], [0, 58], [16, 54], [24, 70], [42, 66], [50, 88], [78, 84], [86, 104], [112, 100], [120, 122]], 0.02);
      wall([[262, 122], [268, 96], [286, 98], [292, 76], [318, 80], [324, 62], [352, 66], [356, 92], [384, 88], [392, 70], [WB_W, 74], [WB_W, 122]], 0.02);
      for (const [x, y] of [[8, 74], [26, 84], [44, 100], [60, 100], [298, 92], [316, 92], [334, 80], [334, 98], [398, 84], [398, 102]]) B.begin().rect(x, y, x + 8, y + 11, 0.75, "h");
      B.begin().poly([[128, 122], [120, 26], [126, 20], [130, 28], [136, 16], [140, 24], [146, 122]], x => 0.02 + 0.5 * (x - 128) / 20, "h").edge(1, -1, 1, 0).halo(0);
      { B.begin().poly([[232, 122], [246, 122], [282, 44], [276, 38], [270, 40]], 0.05).edge(1, -1, 1, 0).halo(0); }   // the other chimney, leaning
      for (let k = 0; k < 9; k++) { const x = 60 + k * 36 + rnd() * 20; B.line(x, 122, x + (rnd() - 0.5) * 26, 100 + rnd() * 14, 1.5, 0.85); }
      B.begin().rect(0, 120, WB_W, WB_H, (x, y) => wcClamp(1.35 * Math.exp(-Math.hypot((x - fx) / 2.6, (y - fy - 8) * 1.2) / 52), 0.05, 1), "h");
      for (let k = 0; k < 46; k++) { const x = rnd() * WB_W, y = 126 + rnd() * 52, w = 3 + rnd() * 9; B.begin().poly([[x, y], [x + w * 0.4, y - w * 0.5], [x + w, y - w * 0.2], [x + w * 1.1, y + 1]], 0.05).edge(x < fx ? 1 : -1, -1, 0.9, 0); }
      // the fire in its drum
      B.begin().rect(fx - 11, fy, fx + 11, fy + 23, 0).halo(1); for (const y of [fy + 7, fy + 15]) B.line(fx - 10, y, fx + 10, y, 1, 0.8); for (const [x, y] of [[-6, 10], [2, 11], [-2, 18], [6, 19]]) B.begin().ell(fx + x, fy + y, 1.6, 1.8, 1.5, "flat", 1);
      B.begin().poly([[fx - 11, fy + 1], [fx - 15, fy - 12], [fx - 9, fy - 8], [fx - 8, fy - 25], [fx - 1, fy - 14], [fx + 3, fy - 36], [fx + 8, fy - 14], [fx + 14, fy - 21], [fx + 11, fy + 1]], 1, "flat", 1).halo(0).poly([[fx - 6, fy + 1], [fx - 5, fy - 9], [fx, fy - 4], [fx + 3, fy - 16], [fx + 7, fy + 1]], 2, "flat", 1);
      for (let k = 0; k < 14; k++) B.begin().rect(fx - 20 + rnd() * 44, fy - 40 - rnd() * 60, 0, 0, 1).dot(fx - 20 + rnd() * 44 | 0, fy - 38 - rnd() * 62 | 0, 1, 1, 1);
      for (const [x, y, s, t] of [[fx - 74, 112, 6.8, 1], [fx - 40, 108, 6.4, 1], [fx + 42, 108, 6.4, -1], [fx + 80, 113, 6.8, -1]]) { const q = wcLook(rnd); q.coat = 0.02; wcShade(B, x, y + 8.6 * s, s, t); wcStand(B, x, y, s, q, t, t, { arms: "fold" }); }
      { const x = fx + 112, y = 120, q = wcLook(rnd); wcStand(B, x, y, 6.4, { ...q, coat: 0 }, -1, 1, { arms: "bag" }); B.begin().line(x - 8, y + 26, x + 3, y - 12, 2, 1).halo(0); }   // the one who keeps the watch, with his back to it
    },
  };
