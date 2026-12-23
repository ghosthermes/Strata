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
  const MT = { on: false, el: null, raf: 0, last: 0, secAt: 0, frames: [], secs: [], cur: null, sent0: null, t0: 0 };
  const MT_KINDS = ["beat", "page", "map", "movers", "light", "globe"], MT_KEEP = 30;
  const mtNew = () => ({ f: [], k: MT_KINDS.map(() => [0, 0, 0]), sent: [0, 0, 0, 0] });   // per kind: calls, ms, the longest
  function mtTime(kind, f) { return function () { if (!MT.on) return f.apply(this, arguments); const t = performance.now(); try { return f.apply(this, arguments); } finally { const d = performance.now() - t, k = MT.cur.k[kind]; if (d > 0.05) { k[0]++; k[1] += d; if (d > k[2]) k[2] = d; } } }; }
  stepYear = mtTime(0, stepYear); render = mtTime(1, render); drawMap = mtTime(2, drawMap); sparkFrame = mtTime(3, sparkFrame); seaPaint = mtTime(4, seaPaint); pjPaint = mtTime(5, pjPaint);
  const mtQ = (a, q) => a.length ? a[Math.min(a.length - 1, Math.floor(a.length * q))] : 0;
  function mtSum(secs) {
    const f = [].concat(...secs.map(s => s.f)).sort((a, b) => a - b), n = secs.length || 1;
    const k = MT_KINDS.map((_, i) => { let c = 0, ms = 0, mx = 0; for (const s of secs) { c += s.k[i][0]; ms += s.k[i][1]; mx = Math.max(mx, s.k[i][2]); } return [c / n, ms / n, c ? ms / c : 0, mx]; });
    const sent = [0, 1, 2, 3].map(i => secs.reduce((a, s) => a + s.sent[i], 0) / n);
    return { fps: f.length / n, p50: mtQ(f, 0.5), p95: mtQ(f, 0.95), worst: f.length ? f[f.length - 1] : 0, slow: f.filter(x => x > 34).length / n, k, sent };
  }
  const mtLine = S => "frames " + S.fps.toFixed(0) + "/s · mid " + S.p50.toFixed(1) + " ms · 19 in 20 under " + S.p95.toFixed(1) + " · worst " + S.worst.toFixed(0) + " · over 34 ms: " + S.slow.toFixed(1) + "/s";
  const mtRows = S => MT_KINDS.map((name, i) => S.k[i][0] ? name.padEnd(7) + S.k[i][1].toFixed(0).padStart(4) + " ms/s · " + S.k[i][0].toFixed(0).padStart(3) + "/s · each " + S.k[i][2].toFixed(1) + " · longest " + S.k[i][3].toFixed(0) : "").filter(Boolean).join("\n") + (S.sent.some(v => v > 0) ? "\nsent to the card /s: shade " + S.sent[0].toFixed(0) + ", light " + S.sent[1].toFixed(0) + ", map " + S.sent[2].toFixed(0) + ", movers " + S.sent[3].toFixed(0) : "");
  function mtCard() {
    let card = "unknown"; try { const c = document.createElement("canvas").getContext("webgl"), x = c && c.getExtension("WEBGL_debug_renderer_info"); if (x) card = c.getParameter(x.UNMASKED_RENDERER_WEBGL); } catch (e) {}
    return card;
  }
  function mtReport() {
    const S = mtSum(MT.secs), dpr = window.devicePixelRatio || 1;
    return ["Strata " + VERSION + " frame meter, last " + MT.secs.length + " s",
      "window " + innerWidth + "x" + innerHeight + " @" + dpr + " · map " + Math.round(mapBW) + "x" + Math.round(mapBH) + " · tile " + (+cw).toFixed(1) + " px · view " + (VIEW.proj || "own") + " · speed " + speed + (timer ? " running" : " paused") + (F ? " · year " + (F.y + 1) : ""),
      "card: " + (MT.card || (MT.card = mtCard())), mtLine(S), mtRows(S)].join("\n");
  }
  function mtFrame(now) {
    if (!MT.on) { MT.raf = 0; return; }
    MT.raf = requestAnimationFrame(mtFrame);
    if (MT.last) MT.cur.f.push(now - MT.last); MT.last = now;
    if (now - MT.secAt < 1000) return;
    // a second is closed: what the projection sent in it, then the box reads it
    const sent = PJ && PJ.sent ? PJ.sent.slice() : [0, 0, 0, 0]; MT.cur.sent = sent.map((v, i) => v - (MT.sent0 ? MT.sent0[i] : v)); MT.sent0 = sent;
    MT.cur.f.sort((a, b) => a - b); MT.secs.push(MT.cur); if (MT.secs.length > MT_KEEP) MT.secs.shift();
    const S = mtSum([MT.cur]); MT.cur = mtNew(); MT.secAt = now;
    if (MT.el && !MT.el.querySelector("textarea")) MT.el.querySelector("pre").textContent = mtLine(S) + "\n" + mtRows(S);
  }
  function mtSet(on) {
    MT.on = !!on;
    if (!MT.on) { if (MT.el) { MT.el.remove(); MT.el = null; } return; }
    MT.cur = mtNew(); MT.secs = []; MT.last = 0; MT.secAt = performance.now(); MT.sent0 = null;
    if (!MT.el) {
      const el = MT.el = document.createElement("div"); el.id = "meter"; el.className = "toast";
      el.innerHTML = '<pre>Measuring.</pre><div class="row"><button type="button" data-mt="copy">Copy the report</button><button type="button" data-mt="off">Turn off</button></div>';
      el.onclick = e => {
        const b = e.target.closest("[data-mt]"); if (!b) return;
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
  window.__strata.meter = () => ({ on: MT.on, secs: MT.secs.length, report: MT.on ? mtReport() : "", sum: MT.on ? mtSum(MT.secs) : null });
  window.__strata.meterSet = on => { VIEW.meter = on ? 1 : 0; mtSet(on); };
