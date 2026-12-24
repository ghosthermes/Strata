  // ---------- the frame meter (item 853) ----------
  // Raven, 23 Dec 2026: "My main concern now is performance optimization." Thesis: measure the
  // page where it is built, and cut what is slow. Counter: it is built on a machine with no
  // graphics card, where drawing is done by the processor and takes half of every second, so
  // nothing measured there says what a frame costs on a desktop with a card, and that is the
  // machine the game is for. Synthesis: the game times itself where it is played. With the meter
  // on (View, off as made) each frame's length is kept, and how long each kind of work held the
  // page: the beat (the engine and what it tells), the page's writing, the map's drawing, the
  // movers' layer, the light pass, and the projection with what it sent to the card. A small box
  // at the map's lower left reads the last second; its report of the last half minute can be
  // copied. Nothing is sent anywhere. Off, each timed call costs one test and nothing is kept.
  // (item 855) Raven's first report from a machine with a card: half the frames in 17 ms, one in five
  // near 200, and all the timed work together a quarter of each second. So the long frames are
  // told apart: what timed work fell in each, whether layers were sent or a new box cut in it, and
  // what the browser itself says held the page (its own count of long frames: scripts by name,
  // then layout and painting). What is left over is time the page waited on the card.
  const MT_SLOW = 50;
  const MT = { tour: null, tourOut: "", beats: 0, skip: 0, tr: null, tryOut: "", depth: 0, fr: [0, 0, 0, 0, 0, 0], top: 0, frSent: 0, frBox: 0, obs: null,
    on: false, el: null, raf: 0, last: 0, secAt: 0, frames: [], secs: [], cur: null, sent0: null, t0: 0 };
  const MT_KINDS = ["beat", "page", "map", "movers", "light", "globe"], MT_KEEP = 30;
  const mtNew = () => ({ f: [], k: MT_KINDS.map(() => [0, 0, 0]), sent: [0, 0, 0, 0], mb: 0, lit: 0, card: [[0, 0, 0], [0, 0, 0]], slow: { n: 0, ms: 0, k: [0, 0, 0, 0, 0, 0], top: 0, sent: 0, box: 0 }, held: { n: 0, ms: 0, script: 0, lay: 0, by: {} } });   // per kind: calls, ms, the longest
  function mtTime(kind, f) { return function () { if (!MT.on) return f.apply(this, arguments); if (!kind) MT.beats++; const t = performance.now(); MT.depth++; try { return f.apply(this, arguments); } finally { const d = performance.now() - t, k = MT.cur.k[kind]; MT.depth--; MT.fr[kind] += d; if (!MT.depth) MT.top += d; if (d > 0.05) { k[0]++; k[1] += d; if (d > k[2]) k[2] = d; } } }; }
  // (item 858) Raven, 23 Dec, of a whole globe filling a 1920 by 1080 window: "performance is still
  // pretty rough but it is better", while every timed kind of script was small. What the page asks
  // of the card is not script: the calls return at once and the card does the work after. Where the
  // browser lets a page ask (a timer query), the meter asks the card itself how long it spent on
  // the projection (the layers taken in, their smaller copies, the pass) and on the light pass.
  const MT_CARD = ["globe", "light"];
  const mtCards = [null, null];
  function mtCardOf(i) {
    const gl = i ? SEA_GL.gl : PJ && PJ.gl && PJ.gl.gl; if (!gl) return null;
    let c = mtCards[i]; if (c && c.gl === gl) return c;
    c = mtCards[i] = { gl, two: typeof WebGL2RenderingContext !== "undefined" && gl instanceof WebGL2RenderingContext, ext: null, open: null, wait: [] };
    try { c.ext = gl.getExtension(c.two ? "EXT_disjoint_timer_query_webgl2" : "EXT_disjoint_timer_query"); } catch (e) { c.ext = null; }
    return c;
  }
  function mtCardBegin(i) {
    const c = mtCardOf(i); if (!c || !c.ext || c.open || c.wait.length > 8 || c.gl.isContextLost()) return null;
    const x = c.ext, q = c.two ? c.gl.createQuery() : x.createQueryEXT(); if (!q) return null;
    if (c.two) c.gl.beginQuery(x.TIME_ELAPSED_EXT, q); else x.beginQueryEXT(x.TIME_ELAPSED_EXT, q);
    c.open = q; return c;
  }
  function mtCardEnd(c) { const x = c.ext; if (c.two) c.gl.endQuery(x.TIME_ELAPSED_EXT); else x.endQueryEXT(x.TIME_ELAPSED_EXT); c.wait.push(c.open); c.open = null; }
  // (asked once a frame: the answers the card has ready, into the second now open)
  function mtCardRead() {
    for (let i = 0; i < 2; i++) {
      const c = mtCards[i]; if (!c || !c.ext || !c.wait.length || c.gl.isContextLost()) continue;
      const x = c.ext, gl = c.gl, bad = gl.getParameter(x.GPU_DISJOINT_EXT);
      while (c.wait.length) {
        const q = c.wait[0], ready = c.two ? gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE) : x.getQueryObjectEXT(q, x.QUERY_RESULT_AVAILABLE_EXT); if (!ready) break;
        const ns = c.two ? gl.getQueryParameter(q, gl.QUERY_RESULT) : x.getQueryObjectEXT(q, x.QUERY_RESULT_EXT);
        if (c.two) gl.deleteQuery(q); else x.deleteQueryEXT(q); c.wait.shift();
        if (!bad && MT.cur) { const k = MT.cur.card[i], ms = ns / 1e6; k[0]++; k[1] += ms; if (ms > k[2]) k[2] = ms; }
      }
    }
  }
  function mtCardTime(i, f) { return function () { if (!MT.on) return f.apply(this, arguments); let c = null; try { c = i && arguments[0] !== SEA_GL ? null : mtCardBegin(i); } catch (e) { c = null; } try { return f.apply(this, arguments); } finally { if (c) try { mtCardEnd(c); } catch (e) { c.open = null; } } }; }
  const mtCardRows = S => { const told = [0, 1].map(i => mtCards[i] && mtCards[i].ext); if (!told[0] && !told[1]) return mtCards[0] || mtCards[1] ? "\n(this browser does not tell the card's own time)" : "";
    return "\nthe card's own time: " + MT_CARD.map((name, i) => told[i] ? name + " " + S.card[i][1].toFixed(0) + " ms/s · " + S.card[i][0].toFixed(0) + "/s · each " + S.card[i][2].toFixed(1) + " · longest " + S.card[i][3].toFixed(0) : "").filter(Boolean).join("; "); };
  lightPass = mtCardTime(1, lightPass); pjPaint = mtCardTime(0, pjPaint);   // (item 890: on a projected map the light is painted inside the projection, and its time on the card is in the globe's)
  // (item 931) Raven, 24 Dec, with two reports from the globe: "globe mode gets the worst performance for sure",
  // "i wonder if its vestigial code?" In both, most of each slow frame was time no script and no draw call
  // owned: the page waiting on the browser's own handling of the plane's layers. Thesis: the cost is the big
  // layers copied to the card many times a second. Counter: a smaller plane in another browser ran worse, so
  // it may be the drawing of them, or the browser composing them unseen, and none of that can be timed on a
  // machine without a card. Synthesis: the meter tries each part on the machine the game is played on. The
  // trial holds one part back at a time for a few seconds (a layer not sent, not drawn, the plane at half
  // size, the layers shown to the browser's painter as before item 906) and writes the frames each way.
  // The picture is wrong while it runs and is put right when it ends. Nothing is sent anywhere.
  const MT_TRY = [["as it is", {}], ["as before 906, layers painted unseen", { cls: "projold" }], ["map layer kept from the painter too", { cls: "projnomap" }],
    ["movers not sent", { hold: 8 }], ["movers not drawn", { hold: 8, skip: 8 }], ["light not sent", { hold: 2 }], ["light not drawn", { hold: 2, skip: 2 }],
    ["map not sent", { hold: 4 }], ["map and ground not drawn", { hold: 5, skip: 4 }], ["nothing sent", { hold: 15 }], ["half-size layers", { cap: 0.5 }]];
  let MT_TRY_MS = 5000, MT_TRY_SETTLE = 1000;
  if (BENCH) BENCH.meterTryMs = (ms, settle) => { MT_TRY_MS = ms; MT_TRY_SETTLE = settle; };   // (the page test's: a short trial)
  function mtTrySet(c) {
    MT.skip = c.skip || 0; if (!PJ) return;
    PJ.hold = c.hold || 0; document.body.classList.toggle("projold", c.cls === "projold"); document.body.classList.toggle("projnomap", c.cls === "projnomap");
    const k = c.cap || 1; if ((PJ.capK || 1) !== k) { PJ.capK = k; if (PJ.on) { PJ.keep = null; PJ.cut = 1; reView(); } }
    if (PJ.on) { PJ.dirty |= 31; mapSoon(); }
  }
  const mtTryOpen = (tr, now) => { tr.t0 = now; tr.f = []; tr.beats0 = MT.beats; tr.sent0 = PJ && PJ.sent ? PJ.sent.slice() : [0, 0, 0, 0]; tr.live = false; };
  function mtTryStart() { if (MT.tr || MT.tour || !MT.on || !PJ || !PJ.on) return false; MT.tr = { i: 0, rows: [] }; MT.tryOut = ""; mtTrySet(MT_TRY[0][1]); mtTryOpen(MT.tr, performance.now()); return true; }
  function mtTryStop() { if (!MT.tr) return; MT.tr = null; mtTrySet({}); }
  function mtTryStep(now, gap) {
    const tr = MT.tr, el = MT.el && MT.el.querySelector("pre");
    if (!PJ || !PJ.on) { mtTryStop(); return; }
    // (each way first settles: a new box is drawn whole before its frames are counted)
    if (!tr.live) { if (now - tr.t0 < MT_TRY_SETTLE || (PJ.pend && now - tr.t0 < 6000)) return; mtTryOpen(tr, now); tr.live = true; return; }
    tr.f.push(gap);
    if (el && !MT.el.querySelector("textarea")) el.textContent = "Trying the globe's parts, " + (tr.i + 1) + " of " + MT_TRY.length + ": " + MT_TRY[tr.i][0] + ".\nLeave the map and the clock as they are. The picture is put right at the end.";
    if (now - tr.t0 < MT_TRY_MS) return;
    const f = tr.f.sort((a, b) => a - b), secs = (now - tr.t0) / 1000, sent = PJ.sent ? PJ.sent.map((v, i) => (v - tr.sent0[i]) / secs) : [0, 0, 0, 0];
    tr.rows.push(MT_TRY[tr.i][0].padEnd(38) + (f.length / secs).toFixed(0).padStart(3) + " frames/s · 19 in 20 under " + mtQ(f, 0.95).toFixed(0).padStart(3) + " · worst " + f[f.length - 1].toFixed(0).padStart(3) + " · over 50 ms " + (f.filter(x => x > MT_SLOW).reduce((a, x) => a + x, 0) / secs).toFixed(0).padStart(3) + " ms/s · beats " + ((MT.beats - tr.beats0) / secs).toFixed(1) + "/s · sent " + sent.map(v => v.toFixed(0)).join(" ") + " · plane " + PJ.pbw + "x" + PJ.pbh);
    tr.i++;
    if (tr.i >= MT_TRY.length) { MT.tryOut = "\nthe globe's parts tried, " + MT_TRY_MS / 1000 + " s each (sent: shade light map movers):\n  " + tr.rows.join("\n  "); mtTryStop(); const b = MT.el && MT.el.querySelector('[data-mt="copy"]'); if (b) b.click(); return; }
    mtTrySet(MT_TRY[tr.i][1]); mtTryOpen(tr, now);
  }
  // (item 932) Her trial of the parts: left alone the globe ran at 57 to 60 frames a second whichever part was held
  // back, and the long holds fell where the plane had been cut anew. So the cost is in moving it, and a run by hand
  // differs each time. The meter now moves the globe by itself: the same turns and zooms, timed by the clock and not
  // by the frames, so two runs or two builds can be set side by side. Each leg gets a row, and every new box is told
  // apart by whether the plane kept its size in pixels or took a new one, with the longest frame that followed it.
  const MT_TOUR = [["still", 1.5, 0, 0, 0], ["turning east", 4, -260, 0, 0], ["at rest", 2, 0, 0, 0], ["turning north", 2, 0, 160, 0], ["at rest", 2, 0, 0, 0], ["turning south", 2, 0, -160, 0], ["at rest", 2, 0, 0, 0],
    ["zooming in", 4, 0, 0, 1.24], ["at rest", 2, 0, 0, 0], ["zooming out", 4, 0, 0, 1 / 1.24], ["at rest", 2, 0, 0, 0], ["turning west", 4, 260, 0, 0], ["at rest", 2.5, 0, 0, 0]];   // (name, seconds, px a second east and south, zoom a half second)
  let MT_TOUR_K = 1;
  if (BENCH) BENCH.meterTourK = k => { MT_TOUR_K = k; };   // (the page test's: a short tour)
  const mtLeg = (tr, now) => { tr.t0 = tr.at = now; tr.f = []; tr.box0 = PJ.boxes || 0; tr.size0 = PJ.sizes || 0; tr.notch = 0; };
  function mtTourStart() { if (MT.tr || MT.tour || !MT.on || !PJ || !PJ.on) return false; MT.tourOut = ""; const tr = MT.tour = { i: 0, rows: [], home: [PJ.lon0, PJ.lat0, PJ.S], ev: [], open: null, boxN: PJ.boxes || 0, sizeN: PJ.sizes || 0 }; mtLeg(tr, performance.now()); return true; }
  function mtTourStop() { const tr = MT.tour; if (!tr) return; MT.tour = null; if (PJ && PJ.on) { PJ.lon0 = tr.home[0]; PJ.lat0 = tr.home[1]; PJ.S = tr.home[2]; PJ.panned = 0; PJ.cut = 1; reView(); } }
  function mtTourStep(now, gap) {
    const tr = MT.tour, el = MT.el && MT.el.querySelector("pre");
    if (!PJ || !PJ.on) { mtTourStop(); return; }
    const L = MT_TOUR[tr.i], secs = L[1] * MT_TOUR_K, dt = Math.min(0.1, (now - tr.at) / 1000); tr.at = now; tr.f.push(gap);
    // (each new box: did the plane keep its size, and the longest frame from its cutting until its layers were in and a little after)
    const bn = PJ.boxes || 0, sn = PJ.sizes || 0;
    if (tr.open) { if (gap > tr.open.worst) tr.open.worst = gap; if (!PJ.pend && !tr.open.in) tr.open.in = now; if (bn !== tr.boxN || (tr.open.in && now - tr.open.in > 250)) { tr.ev.push(tr.open); tr.open = null; } }
    if (bn !== tr.boxN) { tr.open = { fresh: sn !== tr.sizeN, worst: 0, in: 0, mp: PJ.pbw * PJ.pbh * Math.pow(window.devicePixelRatio || 1, 2) / 1e6 }; tr.boxN = bn; tr.sizeN = sn; }
    if (L[2] || L[3]) panBy(L[2] * dt, L[3] * dt);
    if (L[4]) { const n = Math.floor((now - tr.t0) / (500 * MT_TOUR_K)); if (n >= tr.notch && n < 8) { tr.notch = n + 1; zoomBy(L[4], PJ.sw / 2, PJ.sh / 2); } }
    if (el && !MT.el.querySelector("textarea")) el.textContent = "The globe moves by itself, " + (tr.i + 1) + " of " + MT_TOUR.length + ": " + L[0] + ".\nLeave the map and the clock as they are. It comes back to where it was.";
    if (now - tr.t0 < secs * 1000) return;
    const f = tr.f.sort((a, b) => a - b), T = (now - tr.t0) / 1000;
    tr.rows.push(L[0].padEnd(14) + (f.length / T).toFixed(0).padStart(3) + " frames/s · 19 in 20 under " + mtQ(f, 0.95).toFixed(0).padStart(3) + " · worst " + f[f.length - 1].toFixed(0).padStart(3) + " · over 50 ms " + (f.filter(x => x > MT_SLOW).reduce((a, x) => a + x, 0) / T).toFixed(0).padStart(3) + " ms/s · new boxes " + ((PJ.boxes || 0) - tr.box0) + ", of a new size " + ((PJ.sizes || 0) - tr.size0) + " · plane " + Math.round(PJ.pbw) + "x" + Math.round(PJ.pbh));
    tr.i++;
    if (tr.i >= MT_TOUR.length) {
      if (tr.open) tr.ev.push(tr.open);
      const tell = (name, a) => { const w = a.map(e => e.worst).sort((x, y) => x - y); return name + ": " + a.length + (a.length ? " · the longest frame after each, mid " + mtQ(w, 0.5).toFixed(0) + ", worst " + w[w.length - 1].toFixed(0) + " ms · plane about " + (a.reduce((x, e) => x + e.mp, 0) / a.length).toFixed(1) + " million pixels" : ""); };
      MT.tourOut = "\nthe globe moved by itself (" + (PJ.exact ? "a new box at every zoom step" : "a zoom keeps its box") + "):\n  " + tr.rows.join("\n  ") + "\n  " + tell("new boxes of a new size", tr.ev.filter(e => e.fresh)) + "\n  " + tell("new boxes of the same size", tr.ev.filter(e => !e.fresh));
      mtTourStop(); const b = MT.el && MT.el.querySelector('[data-mt="copy"]'); if (b) b.click(); return;
    }
    mtLeg(tr, now);
  }
  const mtSkip = (bit, f, keep) => function () { if (MT.skip & bit) { if (keep) requestAnimationFrame(keep()); return; } return f.apply(this, arguments); };
  drawMap = mtSkip(4, drawMap); seaPaint = mtSkip(2, seaPaint); sparkFrame = mtSkip(8, sparkFrame, () => sparkFrame);
  stepYear = mtTime(0, stepYear); render = mtTime(1, render); drawMap = mtTime(2, drawMap); sparkFrame = mtTime(3, sparkFrame); lightPass = mtTime(4, lightPass); pjPaint = mtTime(5, pjPaint);
  const mtQ = (a, q) => a.length ? a[Math.min(a.length - 1, Math.floor(a.length * q))] : 0;
  function mtSum(secs) {
    const f = [].concat(...secs.map(s => s.f)).sort((a, b) => a - b), n = secs.length || 1;
    const k = MT_KINDS.map((_, i) => { let c = 0, ms = 0, mx = 0; for (const s of secs) { c += s.k[i][0]; ms += s.k[i][1]; mx = Math.max(mx, s.k[i][2]); } return [c / n, ms / n, c ? ms / c : 0, mx]; });
    const sent = [0, 1, 2, 3].map(i => secs.reduce((a, s) => a + s.sent[i], 0) / n);
    const slow = { n: 0, ms: 0, k: [0, 0, 0, 0, 0, 0], top: 0, sent: 0, box: 0 }, held = { n: 0, ms: 0, script: 0, lay: 0, by: {} };
    for (const s of secs) { for (const q of ["n", "ms", "top", "sent", "box"]) slow[q] += s.slow[q] / n; s.slow.k.forEach((v, i) => slow.k[i] += v / n); for (const q of ["n", "ms", "script", "lay"]) held[q] += s.held[q] / n; for (const q in s.held.by) held.by[q] = (held.by[q] || 0) + s.held.by[q] / n; }
    const card = [0, 1].map(i => { let c = 0, ms = 0, mx = 0; for (const s of secs) { c += s.card[i][0]; ms += s.card[i][1]; mx = Math.max(mx, s.card[i][2]); } return [c / n, ms / n, c ? ms / c : 0, mx]; });
    const mb = secs.reduce((a, s) => a + s.mb, 0) / n, lit = secs.reduce((a, s) => a + s.lit, 0) / n;
    return { mb, lit, card, slowIn: slow, held, fps: f.length / n, p50: mtQ(f, 0.5), p95: mtQ(f, 0.95), worst: f.length ? f[f.length - 1] : 0, slow: f.filter(x => x > 34).length / n, k, sent };
  }
  const mtLine = S => "frames " + S.fps.toFixed(0) + "/s · mid " + S.p50.toFixed(1) + " ms · 19 in 20 under " + S.p95.toFixed(1) + " · worst " + S.worst.toFixed(0) + " · over 34 ms: " + S.slow.toFixed(1) + "/s";
  const mtRows = S => MT_KINDS.map((name, i) => S.k[i][0] ? name.padEnd(7) + S.k[i][1].toFixed(0).padStart(4) + " ms/s · " + S.k[i][0].toFixed(0).padStart(3) + "/s · each " + S.k[i][2].toFixed(1) + " · longest " + S.k[i][3].toFixed(0) : "").filter(Boolean).join("\n") + (S.sent.some(v => v > 0) ? "\nsent to the card /s: shade " + S.sent[0].toFixed(0) + ", light " + S.sent[1].toFixed(0) + ", map " + S.sent[2].toFixed(0) + ", movers " + S.sent[3].toFixed(0) : "") + (S.lit ? "\nlight painted on the card itself " + S.lit.toFixed(0) + "/s" : "") + "\nsent to the card: " + (S.mb < 10 ? S.mb.toFixed(2) : S.mb.toFixed(0)) + " MB/s" + mtCardRows(S) + mtSlow(S) + mtLight();
  // (item 857) the light pass in its three parts, over the whole time the meter has been on
  const mtLight = () => { const t = seaTm; if (!t || !t.n) return ""; const row = i => t.max[i].toFixed(0) + " (" + t.long[i] + " over 30 ms, " + (t.ms[i] / t.n).toFixed(1) + " each)";
    return "\nlight's parts in " + t.n + " passes, the longest: new size " + row(0) + " in " + t.sized + " new sizes · sheets sent " + row(1) + " · drawing " + row(2); };
  function mtSlow(S) {
    const w = S.slowIn, h = S.held; if (!w.n) return "";
    const ms = v => v.toFixed(0), by = Object.entries(h.by).sort((a, b) => b[1] - a[1]).slice(0, 5).filter(e => e[1] >= 1);
    return "\nframes over " + MT_SLOW + " ms: " + w.n.toFixed(1) + "/s, " + ms(w.ms) + " ms/s · timed work in them " + ms(w.top) + " (" + MT_KINDS.map((name, i) => w.k[i] >= 1 ? name + " " + ms(w.k[i]) : "").filter(Boolean).join(", ") + ") · rest " + ms(Math.max(0, w.ms - w.top)) +
      "\n  of them with layers sent " + w.sent.toFixed(1) + "/s · with a new box " + w.box.toFixed(1) + "/s" +
      (MT.obs ? "\npage held over 50 ms (the browser's count): " + h.n.toFixed(1) + "/s, " + ms(h.ms) + " ms/s · scripts " + (h.script ? ms(h.script) : "not told here") + " · layout and paint " + ms(h.lay) + (by.length ? "\n  scripts: " + by.map(e => e[0] + " " + ms(e[1])).join(", ") : "") : "\n(this browser does not count its long frames)");
  }
  // the browser's own long frames, where it tells them (Chromium does): the scripts that ran in
  // each, by the function that was called, and the time from layout to the frame's end
  function mtHeld(list) {
    if (!MT.on || !MT.cur) return;
    for (const e of list.getEntries()) {
      const h = MT.cur.held; h.n++; h.ms += e.duration; if (e.styleAndLayoutStart) h.lay += Math.max(0, e.startTime + e.duration - e.styleAndLayoutStart);
      for (const sc of e.scripts || []) { h.script += sc.duration; if (sc.duration >= 5) { const name = (sc.sourceFunctionName || sc.invoker || sc.invokerType || "script").slice(0, 28); h.by[name] = (h.by[name] || 0) + sc.duration; } }
    }
  }
  // (item 906; Raven, 23 Dec: "could be that its because i'm playing it in the claude app?") where
  // the page runs, so two reports can be told apart: the browser's own name for itself, whether the
  // page stands inside another page's frame, and how many processor threads the machine offers
  function mtWhere() {
    const ua = navigator.userAgent || "", app = /Electron\/[\d.]+/.exec(ua), names = ["Claude", "Edg", "OPR", "Firefox", "Chrome", "Safari"].map(n => new RegExp(n + "\\/[\\d.]+").exec(ua)).filter(Boolean).map(m => m[0]);
    let framed = false; try { framed = window.top !== window; } catch (e) { framed = true; }
    return "runs in: " + ((app ? [app[0]] : []).concat(names).slice(0, 3).join(" ") || "unknown") + (framed ? " · inside a frame" : " · its own page") + " · " + (navigator.hardwareConcurrency || "?") + " threads\n" + helpTell();
  }
  function mtCard() {
    let card = "unknown"; try { const c = document.createElement("canvas").getContext("webgl"), x = c && c.getExtension("WEBGL_debug_renderer_info"); if (x) card = c.getParameter(x.UNMASKED_RENDERER_WEBGL); } catch (e) {}
    return card;
  }
  function mtReport() {
    const S = mtSum(MT.secs), dpr = window.devicePixelRatio || 1;
    return ["Strata " + VERSION + " frame meter, last " + MT.secs.length + " s",
      "window " + innerWidth + "x" + innerHeight + " @" + dpr + " · map " + Math.round(mapBW) + "x" + Math.round(mapBH) + " · tile " + (+cw).toFixed(1) + " px · view " + (VIEW.proj || "own") + (sharpK() > 1 ? " at " + resPct(sharpK()) + " resolution" : "") + (OLDMAP.all ? ", old drawing" : "") + " · speed " + speed + (timer ? " running" : " paused") + (F ? " · year " + (F.y + 1) : ""),
      "card: " + (MT.card || (MT.card = mtCard())), mtWhere(), mtLine(S), mtRows(S)].join("\n") + MT.tourOut + MT.tryOut;
  }
  function mtFrame(now) {
    if (!MT.on) { MT.raf = 0; return; }
    MT.raf = requestAnimationFrame(mtFrame);
    const gap = MT.last ? now - MT.last : 0, sentN = PJ && PJ.sent ? PJ.sent[0] + PJ.sent[1] + PJ.sent[2] + PJ.sent[3] : 0, boxN = PJ && PJ.boxes || 0;
    if (MT.last) MT.cur.f.push(gap); MT.last = now;
    // (the work timed since the last frame began fell in the frame that has just ended)
    if (gap > MT_SLOW) { const w = MT.cur.slow; w.n++; w.ms += gap; w.top += Math.min(gap, MT.top); MT.fr.forEach((v, i) => w.k[i] += v); if (sentN !== MT.frSent) w.sent++; if (boxN !== MT.frBox) w.box++; }
    try { mtCardRead(); } catch (e) {}
    if (MT.tr && gap) mtTryStep(now, gap);
    if (MT.tour && gap) mtTourStep(now, gap);
    MT.fr.fill(0); MT.top = 0; MT.frSent = sentN; MT.frBox = boxN;
    if (now - MT.secAt < 1000) return;
    // a second is closed: what the projection sent in it, then the box reads it
    const sent = PJ && PJ.sent ? PJ.sent.slice() : [0, 0, 0, 0]; MT.cur.sent = sent.map((v, i) => v - (MT.sent0 ? MT.sent0[i] : v)); MT.sent0 = sent;
    { const by = CARD_SENT.of[0] + CARD_SENT.of[1], lit = PJ && PJ.gl && PJ.gl.light ? PJ.gl.light.n || 0 : 0; MT.cur.mb = MT.card0 == null ? 0 : (by - MT.card0) / 1048576; MT.cur.lit = MT.lit0 == null ? 0 : lit - MT.lit0; MT.card0 = by; MT.lit0 = lit; }
    MT.cur.f.sort((a, b) => a - b); MT.secs.push(MT.cur); if (MT.secs.length > MT_KEEP) MT.secs.shift();
    const S = mtSum([MT.cur]); MT.cur = mtNew(); MT.secAt = now;
    if (MT.el && !MT.tr && !MT.tour && !MT.el.querySelector("textarea")) MT.el.querySelector("pre").textContent = mtLine(S) + "\n" + mtRows(S);
  }
  function mtSet(on) {
    MT.on = !!on;
    if (!MT.on) { mtTryStop(); mtTourStop(); if (MT.el) { MT.el.remove(); MT.el = null; } if (MT.obs) { MT.obs.disconnect(); MT.obs = null; } seaTm = null; return; }
    if (!MT.obs) try { if ((PerformanceObserver.supportedEntryTypes || []).includes("long-animation-frame")) { MT.obs = new PerformanceObserver(mtHeld); MT.obs.observe({ type: "long-animation-frame" }); } } catch (e) { MT.obs = null; }
    seaTm = { n: 0, sized: 0, ms: [0, 0, 0], max: [0, 0, 0], long: [0, 0, 0] };
    MT.cur = mtNew(); MT.secs = []; MT.last = 0; MT.secAt = performance.now(); MT.sent0 = null; MT.card0 = MT.lit0 = null;
    if (!MT.el) {
      const el = MT.el = document.createElement("div"); el.id = "meter"; el.className = "toast";
      el.innerHTML = '<pre>Measuring.</pre><div class="row"><button type="button" data-mt="copy">Copy the report</button><button type="button" data-mt="off">Turn off</button></div><div class="row"><button type="button" data-mt="try" title="On a globe or another projection: holds back one part of the map at a time, about a minute in all, and adds the frames each way to the report.">Try the globe\'s parts</button><button type="button" data-mt="tour" title="On a globe or another projection: turns and zooms the map by itself for about half a minute, comes back, and adds the frames of each leg to the report.">Move the globe by itself</button></div>';
      el.onclick = e => {
        const b = e.target.closest("[data-mt]"); if (!b) return;
        if (b.dataset.mt === "try") { const t0 = el.querySelector("textarea"); if (t0) t0.remove(); if (!mtTryStart() && !MT.tr) { b.textContent = "Open the globe first"; setTimeout(() => { b.textContent = "Try the globe's parts"; }, 2500); } return; }
        if (b.dataset.mt === "tour") { const t0 = el.querySelector("textarea"); if (t0) t0.remove(); if (!mtTourStart() && !MT.tour && !MT.tr) { b.textContent = "Open the globe first"; setTimeout(() => { b.textContent = "Move the globe by itself"; }, 2500); } return; }
        if (b.dataset.mt === "off") { VIEW.meter = 0; viewApply(); mtSet(false); return; }
        // the report stands in the box, picked out, whether or not the browser lets the page copy it
        let t = el.querySelector("textarea"); if (!t) { t = document.createElement("textarea"); t.readOnly = true; el.insertBefore(t, el.querySelector(".row")); }
        t.value = mtReport(); t.focus(); t.select();
        const done = ok => { b.textContent = ok ? "Copied" : "Picked out: copy it"; setTimeout(() => { b.textContent = "Copy the report"; }, 2500); };
        try { if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t.value).then(() => done(true), () => done(document.execCommand("copy"))); else done(document.execCommand("copy")); } catch (err) { done(false); }
      };
      $("frame").appendChild(el);
    }
    if (!MT.raf) MT.raf = requestAnimationFrame(mtFrame);
  }
  const mtViewCard = viewCard; viewCard = function () {
    mtViewCard();
    const back = $("vw-back"); if (!back) return;
    const row = document.createElement("div"); row.className = "row"; row.id = "vw-meter";
    row.innerHTML = '<span class="muted">Frame meter</span>' + [[0, "Off"], [1, "On"]].map(([v, t]) => '<button data-meter="' + v + '" aria-pressed="' + (!!VIEW.meter === !!v) + '">' + t + "</button>").join("");
    const note = document.createElement("div"); note.className = "muted small";
    note.textContent = "Times each frame on this machine and shows the last second at the map's lower left. Its report can be copied. Nothing is sent.";
    back.parentNode.before(row, note);
    row.querySelectorAll("[data-meter]").forEach(b => b.onclick = () => { VIEW.meter = +b.dataset.meter; viewApply(); mtSet(VIEW.meter); viewCard(); });
  };
  if (VIEW.meter) mtSet(true);
  window.__strata.meterTry = () => mtTryStart(); window.__strata.meterTour = () => mtTourStart();
  window.__strata.meter = () => ({ trying: !!MT.tr, touring: !!MT.tour, on: MT.on, secs: MT.secs.length, report: MT.on ? mtReport() : "", sum: MT.on ? mtSum(MT.secs) : null });
  window.__strata.meterSet = on => { VIEW.meter = on ? 1 : 0; mtSet(on); };
