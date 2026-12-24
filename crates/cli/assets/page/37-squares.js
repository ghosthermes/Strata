  // ---------- the ground kept on the card (item 893) ----------
  // The speed design's second phase, fourth step. On a projected map the ground was laid from its
  // kept squares onto a canvas as large as the plane's box, with the realms' tint, the fields, the
  // roads and the weather over them, and that canvas was sent to the card whole at every change.
  // At a zoom it was worse: the squares are drawn for ten sizes of tile, a zoom crosses from one
  // to the next, and while the new ones were made the whole ground was laid again each frame.
  // Thesis: send each square to the card once and lay the ground there. Counter: a second way of
  // laying it drifts from the first, and what lies over the squares would still be sent. Synthesis:
  // the card is sent what the ground is laid from (the squares; the tint, the weather and the
  // fields as sheets of one dot a tile; the field patterns), each only when it has changed, and
  // lays it in the same order with the same sums into the sheet the projection reads. Nothing is
  // laid while squares are being made. The far zooms' squares are made ahead while the page is
  // idle, so a zoom outward finds them there.
  // The design asked for the ground's own sheet to go too. It stays, on the card alone: the globe's
  // rim reads the ground through its smaller copies, which hang on the box, and without the sheet
  // the rim would not be the same picture. The roads are lines drawn by the page still: they are
  // sent as one clear sheet when a box is cut or a road is built, and wait for item 894's renderer.
  const SQ = { plan: null, slots: new Map(), room: 0, of: "", sent: 0, laid: 0, ahead: 0, gone: false, roads: "" };
  const SQ_SIDE = 264, SQ_AT = 18, SQ_FAR = 4;   // a square's side at most; the first texture unit; the ladder steps made ahead for the whole world
  const SQ_VS = `#version 300 es
in vec2 aP; void main() { gl_Position = vec4(aP, 0.0, 1.0); }`;
  const SQ_FS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray; precision highp isampler2D; precision highp usampler2D;
uniform sampler2DArray tSq; uniform isampler2D tIdx; uniform usampler2D tCls;
uniform sampler2D tBase, tTint, tWx, tNight, tPat, tRoad;
uniform vec2 uO; uniform ivec2 uB, uWH; uniform float uWant, uNight; uniform int uFl, uN, uS, uNcy; uniform bvec4 uHas; uniform bvec2 uHas2; uniform vec3 uDeep;
out vec4 o;
// one thing laid over another, kept to whole shades as a canvas keeps them
// (a pixel whose middle falls just on the line between two dots takes the one before it, as a canvas does)
vec3 lay(vec3 under, vec4 v, float k) { return floor((v.rgb * k + under * (1.0 - v.a * k)) * 255.0 + 0.5) / 255.0; }
void main() {
  vec2 p = gl_FragCoord.xy, e = uFl == 1 ? uO - p : p - uO, tl = e / uWant - 0.001 / float(uS), ti = floor(tl), f = tl - ti; ivec2 t = uB + ivec2(ti);
  if (t.x < 0 || t.y < 0 || t.x >= uWH.x || t.y >= uWH.y) discard;
  vec3 c;
  if (uHas2.x) c = uDeep; else {
    ivec2 q = t / uN; int at = texelFetch(tIdx, ivec2(q.x, q.y + uFl * uNcy), 0).r;
    c = at >= 0 ? texelFetch(tSq, ivec3((t - q * uN) * uS + min(ivec2(f * float(uS)), ivec2(uS - 1)), at), 0).rgb : texelFetch(tBase, t, 0).rgb;
  }
  if (uHas.x) c = lay(c, texelFetch(tTint, t, 0), 0.85);
  if (uHas.y) {
    // the fields: a tile's field covers a pixel by as much of it as lies in the tile, the kinds one after another
    // (well inside a tile, which is nearly everywhere, there is the one field to lay)
    float h = 0.5 / uWant; ivec2 at4 = min(ivec2(f * 4.0), ivec2(3)), d = ivec2(f.x < h ? -1 : f.x > 1.0 - h ? 1 : 0, f.y < h ? -1 : f.y > 1.0 - h ? 1 : 0);
    if (d == ivec2(0)) { int m = int(texelFetch(tCls, t, 0).r); if (m > 0) c = lay(c, texelFetch(tPat, ivec2((m - 1) * 4 + at4.x, at4.y), 0), 1.0); }
    else {
      vec2 w = vec2(d.x < 0 ? h - f.x : f.x + h - 1.0, d.y < 0 ? h - f.y : f.y + h - 1.0) * uWant * vec2(abs(d));
      int k[4]; float cv[4];
      for (int i = 0; i < 4; i++) {
        ivec2 g = ivec2(i & 1, i >> 1), n = t + d * g; n.x = (n.x + uWH.x) % uWH.x;
        cv[i] = (g.x == 1 ? w.x : 1.0 - w.x) * (g.y == 1 ? w.y : 1.0 - w.y);
        k[i] = cv[i] <= 0.0 || n.y < 0 || n.y >= uWH.y ? 0 : int(texelFetch(tCls, n, 0).r);
      }
      for (int r = 0; r < 4; r++) {
        int m = 99; for (int i = 0; i < 4; i++) if (k[i] > 0 && k[i] < m) m = k[i];
        if (m == 99) break;
        float s = 0.0; for (int i = 0; i < 4; i++) if (k[i] == m) { s += cv[i]; k[i] = 0; }
        c = lay(c, texelFetch(tPat, ivec2((m - 1) * 4 + at4.x, at4.y), 0), s);
      }
    }
  }
  if (uHas.z) c = lay(c, texelFetch(tRoad, ivec2(p), 0), 1.0);
  if (uHas.w) c = lay(c, texelFetch(tWx, t, 0), 1.0);
  if (uHas2.y) c = lay(c, texelFetch(tNight, t, 0), uNight);
  o = vec4(c, 1.0);
}`;
  function squaresGL() {
    const G = PJ && PJ.on && PJ.gl; if (!G || OLDMAP.all || G.sq === null) return null;
    if (G.sq) return G.sq;
    try {
      const gl = G.gl, sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
      if (gl.getParameter(gl.MAX_COMBINED_TEXTURE_IMAGE_UNITS) < SQ_AT + 9) throw new Error("too few texture units");
      const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, SQ_VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, SQ_FS)); gl.bindAttribLocation(pr, 0, "aP"); gl.linkProgram(pr);
      if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
      const vao = gl.createVertexArray(), b = gl.createBuffer();
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null);
      const T = {}, names = ["tSq", "tIdx", "tBase", "tTint", "tWx", "tNight", "tCls", "tPat", "tRoad"], u = uniformsOf(gl, pr);
      gl.useProgram(pr);
      names.forEach((n, k) => {
        const tex = T[n] = { tex: gl.createTexture(), unit: SQ_AT + k, key: "" }, kind = k ? gl.TEXTURE_2D : gl.TEXTURE_2D_ARRAY;
        gl.activeTexture(gl.TEXTURE0 + tex.unit); gl.bindTexture(kind, tex.tex);
        for (const [q, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(kind, q, v);
        gl.uniform1i(u(n), tex.unit);
      });
      G.sq = { gl, pr, vao, T, u, fb: gl.createFramebuffer(), tw: 0, th: 0, most: gl.getParameter(gl.MAX_ARRAY_TEXTURE_LAYERS) }; SQ.slots.clear(); SQ.room = 0;
    } catch (e) { G.sq = null; console.warn("the ground on its own canvas:", e.message); }
    return G.sq;
  }
  // whether the card lays the ground: a projected map in a game, its light on the card too (without it the page draws the sea's waves)
  const squaresOn = () => pjOn() && started && !!GR && !gPlate && !!lightHome() && (GL !== "terrain" || !SL[0] || !!seaGL()) && !!squaresGL();
  // a texture laid from a picture or a sheet, once for each thing it is made from
  function sqSheet(name, key, put) {
    const G = PJ.gl.sq, gl = G.gl, t = G.T[name]; if (t.key === key) return;
    t.key = key; gl.activeTexture(gl.TEXTURE0 + t.unit); gl.bindTexture(gl.TEXTURE_2D, t.tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); put(gl); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
  }
  const sqPic = cv => gl => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
  // room for `n` squares, those already held carried over on the card
  function sqRoom(n) {
    const G = PJ.gl.sq, gl = G.gl; n = Math.min(G.most, Math.max(384, Math.ceil(n / 64) * 64));   /* (enough for a full screen at the closest zoom, so a zoom does not stop to make more) */ if (n <= SQ.room) return;
    const t = G.T.tSq, old = t.tex, tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + t.unit); gl.bindTexture(gl.TEXTURE_2D_ARRAY, tex);
    for (const [q, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, q, v);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.RGBA8, SQ_SIDE, SQ_SIDE, n);
    if (SQ.slots.size) { const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); for (const at of SQ.slots.values()) { gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, old, 0, at); gl.copyTexSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, at, 0, 0, SQ_SIDE, SQ_SIDE); } gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); }
    gl.deleteTexture(old); t.tex = tex; SQ.room = n;
  }
  // a square made and sent, in a free place or in that of the one longest unused
  function sqMake(s, fl, ci, cj, key) {
    const G = PJ.gl.sq, gl = G.gl, tb = performance.now(), kept = GR.chunks.get(key), c = kept || gbuild(s, fl, ci, cj);
    if (BENCH && !kept) { const d = performance.now() - tb; GB_STAT.built++; GB_STAT.buildMs += d; GB_STAT.worstBuild = Math.max(GB_STAT.worstBuild, d); }
    let at = SQ.slots.size; if (at >= SQ.room) { const k = SQ.slots.keys().next().value; at = SQ.slots.get(k); SQ.slots.delete(k); }
    gl.activeTexture(gl.TEXTURE0 + G.T.tSq.unit); gl.bindTexture(gl.TEXTURE_2D_ARRAY, G.T.tSq.tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, at, c.width, c.height, 1, gl.RGBA, gl.UNSIGNED_BYTE, c);
    SQ.slots.set(key, at); SQ.sent++; return performance.now() - tb;
  }
  function sqWorld() { const of = gsId(GR) + ":" + gsId(GR.chunks); if (SQ.of !== of) { SQ.of = of; SQ.slots.clear(); } }
  // (groundDraw's work on a projected map: find the squares the box needs, make those that are not yet
  // there within `budget` milliseconds, and note what the ground is to be laid from. True when some are still wanting.)
  function squaresPlan(w, h, want, s, n, k, cps, dpr, budget) {
    sqWorld();
    const ncx = Math.ceil(W / n), ncy = Math.ceil(H / n), idx = new Int16Array(ncx * ncy * 2).fill(-1), wanted = [], CP = [];
    for (const [tx, ty, fl] of cps) {
      const X = tx * dpr, Y = ty * dpr, ww = W * cw * dpr, hh = H * chh * dpr;
      for (let cj = 0; cj < ncy; cj++) for (let ci = 0; ci < ncx; ci++) {
        const ax = ci * n * want, ay = cj * n * want, sx0 = fl ? X + ww - ax - n * want : X + ax, sy0 = fl ? Y + hh - ay - n * want : Y + ay;
        if (sx0 > w || sy0 > h || sx0 + n * want < 0 || sy0 + n * want < 0) continue;
        const i = ci + (cj + (fl ? ncy : 0)) * ncx; if (idx[i] === -1) { idx[i] = -2; wanted.push([i, fl, ci, cj, GL + "|" + s + "|" + fl + "|" + ci + "|" + cj]); }
      }
      // (counted from the first tile in the box, so the card's sums stay small and exact)
      const bx = Math.max(0, Math.floor((fl ? X + ww - w : -X) / want)), by = Math.max(0, Math.floor((fl ? Y + hh - h : -Y) / want));
      CP.push([fl ? X + ww - bx * want : X + bx * want, fl ? Y + hh - by * want : Y + by * want, bx, by, fl ? 1 : 0, Math.floor(X), Math.floor(Y), Math.ceil(ww) + 2, Math.ceil(hh) + 2]);
    }
    let far = 0; for (let j = 0; j < SQ_FAR; j++) { const m = Math.ceil(CH / LADDER[j]); far += Math.ceil(W / m) * Math.ceil(H / m); }
    sqRoom(Math.ceil(wanted.length * 1.25) + far);
    const lack = [];
    for (const q of wanted) { const at = SQ.slots.get(q[4]); if (at === undefined) { lack.push(q); idx[q[0]] = -1; } else { SQ.slots.delete(q[4]); SQ.slots.set(q[4], at); idx[q[0]] = at; } }
    let spent = 0, late = false;
    for (const q of lack) { if (spent > budget) { late = true; if (BENCH) GB_STAT.holes++; continue; } spent += sqMake(s, q[1], q[2], q[3], q[4]); idx[q[0]] = SQ.slots.get(q[4]); }
    SQ.plan = { w, h, want, s, n, k, ncx, ncy, idx, CP, dpr, cps, GL }; SQ.plan.key = "p" + (++SQ.laid);
    if (!late) sqAhead();
    return late;
  }
  // the whole world's squares at the far zooms, one at a time while the page is idle
  function sqAhead() {
    if (SQ.wait || SQ.gone) return; SQ.wait = 1;
    (window.requestIdleCallback || (f => setTimeout(f, 60)))(() => {
      SQ.wait = 0; if (!squaresOn() || GL !== "terrain" || PJ.pend || gLate) return; sqWorld();
      for (let j = 0; j < SQ_FAR; j++) { const s = LADDER[j], n = Math.ceil(CH / s); for (let cj = 0; cj < Math.ceil(H / n); cj++) for (let ci = 0; ci < Math.ceil(W / n); ci++) { const key = GL + "|" + s + "|false|" + ci + "|" + cj; if (!SQ.slots.has(key)) { if (SQ.slots.size >= SQ.room) return; sqMake(s, false, ci, cj, key); SQ.ahead++; setTimeout(sqAhead, 30); return; } } }
    });
  }
  // the ground laid into the projection's own sheet, from pjPaint
  function squaresPaint() {
    const P = SQ.plan, G = PJ.gl.sq, gl = G.gl, u = G.u, T0 = PJ.gl.T[0], terr = P.GL === "terrain", lit = GSAME.lit, id = gsId;
    const tint = SL[3] ? gtint() : null, wx = SL[0] ? weatherLayer() : null, night = terr && SL[0] && !lit ? nightLayer() : null, base = gbase();
    const living = terr && !chartOn() && cw >= FIELDS_NEAR && F && F.lv, fields = living && SL[1] ? (fieldPaths(), WAY.fieldCls) : null, roads = living && cw >= ROADS_NEAR && SL[2] ? wayPaths() : null;
    sqSheet("tIdx", P.key, g => { g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.pixelStorei(g.UNPACK_ALIGNMENT, 2); g.texImage2D(g.TEXTURE_2D, 0, g.R16I, P.ncx, P.ncy * 2, 0, g.RED_INTEGER, g.SHORT, P.idx); g.pixelStorei(g.UNPACK_ALIGNMENT, 4); });
    sqSheet("tBase", "b" + id(base), sqPic(base));
    if (tint) sqSheet("tTint", id(tint) + ":" + GR.tintKey, sqPic(tint));
    if (wx) sqSheet("tWx", id(wx) + ":" + wxSame(), sqPic(wx));
    if (night) sqSheet("tNight", id(night) + ":" + NIGHT.built, sqPic(night));
    if (fields) {
      sqSheet("tCls", "f" + id(fields), g => { g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); g.pixelStorei(g.UNPACK_ALIGNMENT, 1); g.texImage2D(g.TEXTURE_2D, 0, g.R8UI, W, H, 0, g.RED_INTEGER, g.UNSIGNED_BYTE, fields); g.pixelStorei(g.UNPACK_ALIGNMENT, 4); });
      sqSheet("tPat", "p" + id(WAY.pats || fieldPats(shx)), g => { const c = document.createElement("canvas"); c.width = 120; c.height = 4; const x = c.getContext("2d"); WAY.patPics.forEach((q, i) => x.drawImage(q, i * 4, 0)); sqPic(c)(g); });
    }
    if (roads) sqSheet("tRoad", [id(roads), P.w, P.h, P.want, P.cps.join(";")].join("|"), g => {
      shx.setTransform(1, 0, 0, 1, 0, 0); shx.clearRect(0, 0, shc.width, shc.height);
      for (const [tx, ty, fl] of P.cps) { const X = tx * P.dpr, Y = ty * P.dpr; if (fl) shx.setTransform(-P.k, 0, 0, -P.k, X + W * cw * P.dpr, Y + H * chh * P.dpr); else shx.setTransform(P.k, 0, 0, P.k, X, Y); shx.save(); shx.scale(P.s, P.s); livingRoads(shx, P.s * P.k); shx.restore(); }
      shx.setTransform(1, 0, 0, 1, 0, 0); sqPic(shc)(g);
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, G.fb); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, T0);
    if (G.tw !== P.w || G.th !== P.h) { G.tw = P.w; G.th = P.h; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, P.w, P.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T0, 0); }
    gl.viewport(0, 0, P.w, P.h); gl.clearColor(29 / 255, 32 / 255, 33 / 255, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(G.pr); gl.bindVertexArray(G.vao);
    gl.uniform2i(u("uWH"), W, H); gl.uniform1f(u("uWant"), P.want); gl.uniform1i(u("uN"), P.n); gl.uniform1i(u("uS"), P.s); gl.uniform1i(u("uNcy"), P.ncy); gl.uniform1f(u("uNight"), VIEW.soft ? 0.5 : 1); gl.uniform3fv(u("uDeep"), hex(C("deep")).map(v => v / 255));
    gl.uniform4i(u("uHas"), tint ? 1 : 0, fields ? 1 : 0, roads ? 1 : 0, wx ? 1 : 0); gl.uniform2i(u("uHas2"), SL[0] ? 0 : 1, night ? 1 : 0);
    gl.enable(gl.SCISSOR_TEST);   // (each copy of the plane over its own part of the sheet alone)
    for (const [x, y, bx, by, fl, sx, sy, sw, sh] of P.CP) { gl.scissor(sx, sy, sw, sh); gl.uniform2f(u("uO"), x, y); gl.uniform2i(u("uB"), bx, by); gl.uniform1i(u("uFl"), fl); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    gl.disable(gl.SCISSOR_TEST); gl.bindVertexArray(null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }
  if (BENCH) BENCH.squares = () => ({ on: squaresOn(), held: SQ.slots.size, room: SQ.room, sent: SQ.sent, ahead: SQ.ahead, laid: SQ.laid });
  // (?bench: the ground's sheet as the card holds it, whichever way it was laid)
  if (BENCH) BENCH.groundPx = () => { const gl = PJ.gl.gl, fb = gl.createFramebuffer(), w = shc.width, h = shc.height, d = new Uint8Array(w * h * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, PJ.gl.T[0], 0); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); return { w, h, d }; };
