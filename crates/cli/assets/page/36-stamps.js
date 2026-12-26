  // ---------- movers stamped by the card (item 892) ----------
  // The speed design's second phase, third step. On a projected map the carts, walkers, pickets,
  // debates, thrown figures and sparks were drawn on a canvas as large as the plane's whole box, and that
  // canvas was copied to the card about eighteen times a second: some nine million pixels for a
  // few hundred marks. Thesis: send the card a list of the marks and let it stamp them. Counter:
  // six drawings are written against a canvas, and a second way of writing each would drift from
  // the first. Synthesis: the same drawings run against a stand-in for the canvas (`STAMP.ctx`)
  // that takes their calls and keeps, for each rectangle or picture, where on the world it lies,
  // its size in pixels, and its ink or its place in one small sheet of pictures. The card finds
  // each place on the sphere from the light pass's own sheet of tiles (item 860) and stamps it at
  // the camera's angle, so a turn sends nothing. A mark drawn through `upright` stands upright in
  // whole screen pixels, as it does on the flat map; one laid on the land follows the land's bend.
  // The flat map keeps its canvas until step 896, and `?oldmap` keeps the old way.
  // A mark is 32 bytes: its place in tiles (2 floats), its box in quarter pixels (4 shorts), its
  // place in the sheet (4 shorts, all nought for plain ink), its ink (4 bytes), and whether it stands (4 bytes).
  const STAMP_BYTES = 32, STAMP_SHEET = 2048;
  const STAMP_VS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
in vec2 aC; in vec2 aXY; in vec4 aR; in vec4 aT; in vec4 aK; in vec4 aF;
uniform sampler2D uG; uniform int uMode; uniform vec2 uWH, uBox; uniform float uLon0, uLat0, uS, uDpr, uCw, uK, uTurn;
out vec2 vT; flat out vec4 vB; out vec4 vK;
// a plane point (in tiles) on the sphere, read between the four tiles about it (a lane over the
// east-west seam runs on past the plane's edge, and the sheet of tiles does not: it is brought round)
vec3 place(vec2 t) {
  t.x -= floor(t.x / uWH.x) * uWH.x;
  vec2 q = clamp(t + 0.5, vec2(0.0), uWH + 1.0), i = min(floor(q), uWH), f = q - i; ivec2 k = ivec2(i);
  return normalize(mix(mix(texelFetch(uG, k, 0).xyz, texelFetch(uG, k + ivec2(1, 0), 0).xyz, f.x), mix(texelFetch(uG, k + ivec2(0, 1), 0).xyz, texelFetch(uG, k + ivec2(1, 1), 0).xyz, f.x), f.y));
}
// that point on the screen (pixels from the middle, y down) and whether it can be seen; \`near\` is the way round a flat map lies on
vec3 show(vec3 P, float near) {
  if (uMode == 0) {
    float cl = cos(uLon0), sl = sin(uLon0), c = P.y * cl + P.z * sl, s0 = sin(uLat0), c0 = cos(uLat0);
    return vec3(uS * (P.z * cl - P.y * sl), -uS * (c0 * P.x - s0 * c), s0 * P.x + c0 * c > 0.02 ? 1.0 : 0.0);
  }
  float dl = atan(P.z, P.y) - uLon0; dl -= 6.28318531 * floor((dl - near) / 6.28318531 + 0.5);
  if (uMode == 1) return vec3(uS * dl, -uS * (asin(clamp(P.x, -1.0, 1.0)) - uLat0), 1.0);
  float x = clamp(P.x, -0.99999, 0.99999), s = sin(uLat0);
  return vec3(uS * dl, -uS * 0.5 * (log((1.0 + x) / (1.0 - x)) - log((1.0 + s) / (1.0 - s))), abs(P.x) < ${Math.sin(PJ_TOP).toFixed(7)} ? 1.0 : 0.0);
}
void main() {
  vec3 at = show(place(aXY), 0.0); vec2 r = (aR.xy + aC * aR.zw) / 4.0, p;
  if (aF.x > 0.5) p = floor((uBox * 0.5 + at.xy) * uDpr + 0.5) + r * uK * uDpr;
  else p = (uBox * 0.5 + show(place(aXY + r / uCw), at.x / uS).xy) * uDpr;
  p.x += uTurn * 6.28318531 * uS * uDpr;
  vT = mix(aT.xy, aT.zw, aC); vB = vec4(min(aT.xy, aT.zw), max(aT.xy, aT.zw) - 1.0); vK = aK;
  gl_Position = at.z > 0.5 ? vec4(p.x / (uBox.x * uDpr) * 2.0 - 1.0, 1.0 - p.y / (uBox.y * uDpr) * 2.0, 0.0, 1.0) : vec4(2.0, 2.0, 2.0, 1.0);
}`;
  const STAMP_FS = `#version 300 es
precision highp float;
uniform sampler2D uA; in vec2 vT; flat in vec4 vB; in vec4 vK; out vec4 o;
void main() { o = vB.z < 0.5 ? vK : texelFetch(uA, ivec2(clamp(floor(vT), vB.xy, vB.zw)), 0) * vec4(1.0, 1.0, 1.0, vK.a); }`;
  // the card's side, made once in the projection's context; null where it cannot be made
  function stampGL() {
    const G = PJ && PJ.on && PJ.gl; if (!G || OLDMAP.all || G.stamp === null) return null;
    if (G.stamp) return G.stamp;
    try {
      const gl = G.gl, sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, STAMP_VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, STAMP_FS)); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      const cb = gl.createBuffer(), at = n => gl.getAttribLocation(pr, n);
      gl.bindBuffer(gl.ARRAY_BUFFER, cb); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), gl.STATIC_DRAW);
      const lists = STAMPS.map(() => {
        const vao = gl.createVertexArray(), buf = gl.createBuffer();
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, cb); gl.enableVertexAttribArray(at("aC")); gl.vertexAttribPointer(at("aC"), 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, buf);
        for (const [n, c, t, norm, off] of [["aXY", 2, gl.FLOAT, false, 0], ["aR", 4, gl.SHORT, false, 8], ["aT", 4, gl.UNSIGNED_SHORT, false, 16], ["aK", 4, gl.UNSIGNED_BYTE, true, 24], ["aF", 4, gl.UNSIGNED_BYTE, false, 28]]) { const l = at(n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, c, t, norm, STAMP_BYTES, off); gl.vertexAttribDivisor(l, 1); }
        gl.bindVertexArray(null);
        const tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE17); gl.bindTexture(gl.TEXTURE_2D, tex); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, STAMP_SHEET, STAMP_SHEET, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        return { vao, buf, tex, sent: -1, room: 0 };
      });
      G.stamp = { gl, pr, u: uniformsOf(gl, pr), lists };
    } catch (e) { G.stamp = null; console.warn("movers on their own canvas:", e.message); }
    return G.stamp;
  }
  // whether the movers are the card's to stamp: a projected map whose light, and so its sheet of tiles, is there too
  const stampsOn = () => pjOn() && !!GR && !!lightHome() && !!stampGL();
  // an ink as the page writes it, in four bytes
  const STAMP_INKS = new Map(); let stampPen = null;
  function stampInk(s) {
    let v = STAMP_INKS.get(s); if (v) return v;
    if (!stampPen) stampPen = document.createElement("canvas").getContext("2d");
    stampPen.fillStyle = "#000"; stampPen.fillStyle = s; const n = stampPen.fillStyle;
    if (n[0] === "#") v = [...hex(n), 1]; else { const m = n.match(/[\d.]+/g).map(Number); v = [m[0], m[1], m[2], m[3] === undefined ? 1 : m[3]]; }
    if (STAMP_INKS.size > 500) STAMP_INKS.clear(); STAMP_INKS.set(s, v); return v;
  }
  // a picture's place in the sheet: laid in rows, sent once, and the sheet begun again when it is full
  function stampSlot(cv) {
    let s = STAMP.slots.get(cv); if (s) return s;
    const w = cv.width, h = cv.height; if (!w || !h || w > 1024 || h > 512) return null;
    if (STAMP.sx + w + 1 > STAMP_SHEET) { STAMP.sx = 1; STAMP.sy += STAMP.sh + 1; STAMP.sh = 0; }
    if (STAMP.sy + h + 1 > STAMP_SHEET) { STAMP.full = true; return null; }
    const gl = PJ.gl.stamp.gl; s = [STAMP.sx, STAMP.sy, w, h]; STAMP.sx += w + 1; STAMP.sh = Math.max(STAMP.sh, h);
    gl.activeTexture(gl.TEXTURE17); gl.bindTexture(gl.TEXTURE_2D, PJ.gl.stamp.lists[STAMP.of].tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, s[0], s[1], gl.RGBA, gl.UNSIGNED_BYTE, cv);
    STAMP.slots.set(cv, s); return s;
  }
  // (item 994: the card let go, so every list's sheet of pictures is begun again and the movers are listed afresh)
  function stampsForget() { const was = STAMP; for (const Q of STAMPS) { STAMP = Q; stampSheetNew(); } STAMP = was; sparkStill = ""; }
  function stampSheetNew() { STAMP.slots = new Map(); STAMP.words.clear(); STAMP.sx = STAMP.sy = 1; STAMP.sh = 0; STAMP.full = false; }
  // one mark: a box (x, y, w, h) in pixels about the place (X, Y) in tiles
  function stampPut(X, Y, x, y, w, h, ink, alpha, slot, flip, stands) {
    if (STAMP.n >= STAMP.room) { const room = Math.max(1024, STAMP.room * 2), b = new ArrayBuffer(room * STAMP_BYTES), was = STAMP.u8; STAMP.f32 = new Float32Array(b); STAMP.i16 = new Int16Array(b); STAMP.u16 = new Uint16Array(b); STAMP.u8 = new Uint8Array(b); if (was) STAMP.u8.set(was); STAMP.room = room; }
    const o = STAMP.n++ * STAMP_BYTES, f = o >> 2, s = o >> 1, q = STAMP.i16, t = STAMP.u16, k = STAMP.u8;
    STAMP.f32[f] = X; STAMP.f32[f + 1] = Y; q[s + 4] = Math.round(x * 4); q[s + 5] = Math.round(y * 4); q[s + 6] = Math.round(w * 4); q[s + 7] = Math.round(h * 4);
    if (slot) { t[s + 8] = flip ? slot[0] + slot[2] : slot[0]; t[s + 9] = slot[1]; t[s + 10] = flip ? slot[0] : slot[0] + slot[2]; t[s + 11] = slot[1] + slot[3]; } else t[s + 8] = t[s + 9] = t[s + 10] = t[s + 11] = 0;
    k[o + 24] = ink ? ink[0] : 255; k[o + 25] = ink ? ink[1] : 255; k[o + 26] = ink ? ink[2] : 255; k[o + 27] = Math.round(255 * Math.max(0, Math.min(1, alpha * (ink ? ink[3] : 1))));
    k[o + 28] = stands ? 1 : 0; k[o + 29] = k[o + 30] = k[o + 31] = 0;
  }
  // The stand-in for the canvas: the calls the movers' drawings make, and no others. `at` is the
  // place an upright mark stands at (null for one laid on the land); (e, f) and `mx` are the shift and the mirror.
  const stampCtx = {
    fillStyle: "#000", strokeStyle: "#000", globalAlpha: 1, lineWidth: 1, font: "", textBaseline: "alphabetic", textAlign: "start", lineJoin: "miter", at: null, e: 0, f: 0, mx: 1, kept: [], pts: [],
    save() { this.kept.push([this.fillStyle, this.strokeStyle, this.globalAlpha, this.lineWidth, this.font, this.textBaseline, this.lineJoin, this.at, this.e, this.f, this.mx, this.textAlign]); },
    restore() { const k = this.kept.pop(); if (k) [this.fillStyle, this.strokeStyle, this.globalAlpha, this.lineWidth, this.font, this.textBaseline, this.lineJoin, this.at, this.e, this.f, this.mx, this.textAlign] = k; },
    translate(x, y) { this.e += this.mx * x; this.f += y; },
    scale(x) { if (x < 0) this.mx = -this.mx; },   // (a mirror is the only scale they use)
    box(x, y, w, h, ink, slot) {
      if (this.owed) this.flush();
      let X = this.e + this.mx * x, flip = this.mx < 0; if (flip) X -= w;
      if (this.at) stampPut(this.at[0], this.at[1], X, this.f + y, w, h, ink, this.globalAlpha, slot, flip, true);
      else stampPut(X / cw, (this.f + y) / chh, 0, 0, w, h, ink, this.globalAlpha, slot, flip, false);
    },
    fillRect(x, y, w, h) { this.box(x, y, w, h, stampInk(this.fillStyle), null); },
    drawImage(c, x, y) { const s = stampSlot(c); if (s) this.box(x, y, c.width, c.height, null, s); },
    // words: lettered once in their inks on a picture of their own
    strokeText(t) { this.edge = [t, this.strokeStyle, this.lineWidth]; },
    fillText(t, x, y) {
      const d = window.devicePixelRatio || 1, edge = this.edge && this.edge[0] === t ? this.edge : null, key = ["t", t, this.font, this.fillStyle, edge ? edge[1] + edge[2] : "", d].join("|"); this.edge = null;
      let c = STAMP.words.get(key);
      if (!c) {
        c = document.createElement("canvas"); const g = c.getContext("2d"), px = parseFloat((this.font.match(/([\d.]+)px/) || [0, 12])[1]); g.font = this.font;
        const w = Math.ceil(g.measureText(t).width) + 8, h = px * 2 + 4; c.width = Math.ceil(w * d); c.height = Math.ceil(h * d); g.scale(d, d);
        g.font = this.font; g.textBaseline = "middle"; g.lineJoin = "round"; if (edge) { g.strokeStyle = edge[1]; g.lineWidth = edge[2]; g.strokeText(t, 4, h / 2); }
        g.fillStyle = this.fillStyle; g.fillText(t, 4, h / 2); STAMP.words.set(key, c);
      }
      const s = stampSlot(c); if (s) this.box(x - 4 - (this.textAlign === "center" ? (c.width / d - 8) / 2 : 0), y - c.height / d / 2, c.width / d, c.height / d, null, s);
    },
    // a small closed shape (the trade chart's heads): drawn once for each shape it takes
    beginPath() { this.flush(); this.pts = []; }, moveTo(x, y) { this.pts.push([x, y]); }, lineTo(x, y) { this.pts.push([x, y]); }, closePath() {}, fill() { this.shape = this.fillStyle; this.owed = [this.pts, this.fillStyle]; },
    // (a shape filled and not edged is put down when the next thing is begun)
    flush() { const o = this.owed; if (!o) return; this.owed = null; const w = [this.pts, this.shape, this.strokeStyle, this.lineWidth]; this.pts = o[0]; this.shape = o[1]; this.strokeStyle = ""; this.stroke(); [this.pts, this.shape, this.strokeStyle, this.lineWidth] = w; },
    stroke() {
      this.owed = null; const p = this.pts; if (p.length < 3) return; const d = window.devicePixelRatio || 1, x0 = p[0][0], y0 = p[0][1], r = p.map(q => [Math.round((q[0] - x0) * 4) / 4, Math.round((q[1] - y0) * 4) / 4]);
      const lx = Math.min(...r.map(q => q[0])) - 1, ly = Math.min(...r.map(q => q[1])) - 1, w = Math.ceil(Math.max(...r.map(q => q[0])) + 1 - lx), h = Math.ceil(Math.max(...r.map(q => q[1])) + 1 - ly), key = ["s", r.join(";"), this.shape, this.strokeStyle, this.lineWidth, d].join("|");
      let c = STAMP.words.get(key);
      if (!c) { c = document.createElement("canvas"); c.width = Math.ceil(w * d); c.height = Math.ceil(h * d); const g = c.getContext("2d"); g.scale(d, d); g.translate(-lx, -ly); g.beginPath(); r.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fillStyle = this.shape; g.fill(); if (this.strokeStyle) { g.strokeStyle = this.strokeStyle; g.lineWidth = this.lineWidth; g.stroke(); } STAMP.words.set(key, c); }
      const s = stampSlot(c); if (s) this.box(x0 + lx, y0 + ly, c.width / d, c.height / d, null, s);
    },
    // (18-ground.js `upright`: a mark stood up at (x, y) of the plane, left out where the projection squeezes the land too hard to set one, as `pjUpright` leaves it out)
    stand(x, y, draw) { if (!stampStands(x / cw, y / chh)) return; this.save(); this.at = [x / cw, y / chh]; this.e = this.f = 0; this.mx = 1; draw(); this.flush(); this.restore(); },
  };
  function stampStands(X, Y) {
    const e = 0.35, at = (a, b) => { const l = pjPlaneLL(a, b); return pjLLScreen(l[0], l[1]); }, s0 = at(X, Y);
    if (!s0 || !stampSeen(X * cw, Y * chh)) return false;
    const l = at(X - e, Y), r = at(X + e, Y), u = at(X, Y - e), d = at(X, Y + e); if (!l || !r || !u || !d) return false;
    const k = 2 * e * cw, a = (r[0] - l[0]) / k, b = (r[1] - l[1]) / k, c = (d[0] - u[0]) / k, g = (d[1] - u[1]) / k, det = a * g - b * c, T = a * a + b * b + c * c + g * g;
    return Math.sqrt(Math.max(0, (T - Math.sqrt(Math.max(0, T * T - 4 * det * det))) / 2)) > 0.5 * PJ.S / (PJ.keep ? PJ.keep.S : PJ.S);
  }
  // (18-ground.js `seen`, for a mark at (x, y) of the plane's pixels: within the screen and half as far again round it, so a turn has marks to bring in)
  // (on the globe by the angle from the middle of the view, so what waits just behind the edge is in the list when the turn brings it in)
  function stampSeen(x, y) {
    const i = Math.max(0, Math.min(H - 1, Math.floor(y / chh))) * W + ((Math.floor(x / cw) % W) + W) % W, T = STAMP.sph, a = T[3 * i], b = T[3 * i + 1], c = T[3 * i + 2];
    if (PJ.mode === 0) return a * STAMP.c[0] + b * STAMP.c[1] + c * STAMP.c[2] > STAMP.cos;
    const s = pjLLScreen(Math.atan2(c, b), Math.asin(a)); if (!s) return false;
    return s[0] > -STAMP.mx && s[1] > -STAMP.my && s[0] < PJ.sw + STAMP.mx && s[1] < PJ.sh + STAMP.my;
  }
  // The list made again: `draw` is the movers' drawings, run once over the world (there is one of
  // each mark on a sphere, and no copies of the plane)
  function stampList(draws) {
    STAMP.sph = tileSphere(); STAMP.mx = PJ.sw * 0.5; STAMP.my = PJ.sh * 0.5; STAMP.fresh = false;
    STAMP.c = [Math.sin(PJ.lat0), Math.cos(PJ.lat0) * Math.cos(PJ.lon0), Math.cos(PJ.lat0) * Math.sin(PJ.lon0)]; STAMP.cos = Math.cos(Math.min(Math.PI, Math.asin(Math.min(1, Math.hypot(PJ.sw, PJ.sh) / 2 / PJ.S)) + 0.5 * Math.min(PJ.sw, PJ.sh) / PJ.S + 0.02));
    for (let go = 0; go < 2; go++) {
      STAMP.n = 0; STAMP.on = true; const fl = FLIP, cc = CUR_COPY.slice(); FLIP = false; CUR_COPY[0] = CUR_COPY[1] = 0; CUR_COPY[2] = false;
      try { for (const f of draws) { stampCtx.at = null; stampCtx.e = stampCtx.f = 0; stampCtx.mx = 1; stampCtx.globalAlpha = 1; stampCtx.kept.length = 0; f(stampCtx); stampCtx.flush(); } } finally { STAMP.on = false; FLIP = fl; cc.forEach((v, i) => { CUR_COPY[i] = v; }); }
      if (!STAMP.full) break; stampSheetNew(); STAMP.fresh = true;   // (the sheet of pictures was full: begun again with what this list needs)
    }
    STAMP.cw = cw; STAMP.S = PJ.keep ? PJ.keep.S : PJ.S; STAMP.view = [PJ.lon0, PJ.lat0, PJ.S]; STAMP.at++;
    PJ.dirty |= 8;
  }
  // has a turn carried the view so far that marks beyond the list's edge would be missed?
  function stampFar(k = 0) { const v = STAMPS[k].view; if (!v) return true; let dl = PJ.lon0 - v[0]; dl = Math.atan2(Math.sin(dl), Math.cos(dl)); return Math.hypot(dl * Math.cos(PJ.lat0), PJ.lat0 - v[1]) * PJ.S > 0.35 * Math.min(PJ.sw, PJ.sh) || PJ.S < v[2] * 0.6; }
  // a list stamped over the projection's picture as it stands: the movers after everything (0), the towns under the map's lines (1), the seats and arms over them (2)
  function stampPaint(k = 0) {
    const G = PJ.gl.stamp, L = PJ.gl.light, Q = STAMPS[k]; if (!G || !L || !Q.n || !stampsOn() || L.sentSph !== GR || (PJ.hold & (k ? 4 : 8))) return;
    const gl = G.gl, u = G.u, B = G.lists[k], dpr = (window.devicePixelRatio || 1) / sharpK();
    gl.bindVertexArray(B.vao);
    if (B.sent !== Q.at) {
      B.sent = Q.at; gl.bindBuffer(gl.ARRAY_BUFFER, B.buf); if (Q.room !== B.room) { B.room = Q.room; gl.bufferData(gl.ARRAY_BUFFER, B.room * STAMP_BYTES, gl.DYNAMIC_DRAW); }
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, Q.u8, 0, Q.n * STAMP_BYTES);
    }
    gl.activeTexture(gl.TEXTURE17); gl.bindTexture(gl.TEXTURE_2D, B.tex);
    gl.useProgram(G.pr); gl.uniform1i(u("uG"), L.at + 5); gl.uniform1i(u("uA"), 17); gl.uniform1i(u("uMode"), PJ.mode); gl.uniform2f(u("uWH"), W, H); gl.uniform2f(u("uBox"), PJ.sw, PJ.sh);
    gl.uniform1f(u("uLon0"), PJ.lon0); gl.uniform1f(u("uLat0"), PJ.lat0); gl.uniform1f(u("uS"), PJ.S); gl.uniform1f(u("uDpr"), dpr); gl.uniform1f(u("uCw"), Q.cw); gl.uniform1f(u("uK"), PJ.S / Q.S);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    // (a flat projection wider than the world shows its two ends twice over)
    const ends = PJ.mode && PJ.sw > 2 * Math.PI * PJ.S - 80 ? [-1, 0, 1] : [0];
    for (const t of ends) { gl.uniform1f(u("uTurn"), t); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Q.n); }
    gl.disable(gl.BLEND); gl.bindVertexArray(null); Q.drawn++;
  }
  // (item 894) the map's own marks, as lists of their own: what `draw` puts down, laid at height `k`; none where there is nothing to draw
  function stampLayer(k, draw) {
    const was = STAMP; STAMP = STAMPS[k];
    try { const n = STAMP.n, old = n ? STAMP.u8.slice(0, n * STAMP_BYTES) : null, at = STAMP.at; stampList(draw ? [draw] : []); if (old && n === STAMP.n && !STAMP.fresh) { let i = 0; while (i < old.length && old[i] === STAMP.u8[i]) i++; if (i === old.length) STAMP.at = at; } } finally { STAMP = was; }
  }
  if (BENCH) BENCH.stamps = (k = 0) => (STAMP => ({ on: stampsOn(), n: STAMP.n, lists: STAMP.at, drawn: STAMP.drawn, pictures: STAMP.slots.size, sheet: [STAMP.sx, STAMP.sy], bytes: STAMP.n * STAMP_BYTES }))(STAMPS[k]);
  // (?bench: how far the card's reading between tiles stands from the exact place, in tiles: the worst, and the share over a tenth)
  if (BENCH) BENCH.stampErr = (n = 20000) => {
    const at = (x, y) => { const l = pjPlaneLL(x + 0.5, y + 0.5); return pjLL(l[0], l[1]); }, ta = pjTileAngle(); let worst = 0, over = 0, s = 7; const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    for (let k = 0; k < n; k++) { const X = rnd() * W, Y = rnd() * H, x = Math.floor(X - 0.5), y = Math.floor(Y - 0.5), f = X - 0.5 - x, g = Y - 0.5 - y, a = at(x, y), b = at(x + 1, y), c = at(x, y + 1), d = at(x + 1, y + 1), e = at(X - 0.5, Y - 0.5), q = [0, 1, 2].map(i => (a[i] * (1 - f) + b[i] * f) * (1 - g) + (c[i] * (1 - f) + d[i] * f) * g), r = Math.hypot(...q), v = Math.hypot(...q.map((t, i) => t / r - e[i])) / ta; if (v > worst) worst = v; if (v > 0.1) over++; }
    return { worst, over: over / n };
  };
