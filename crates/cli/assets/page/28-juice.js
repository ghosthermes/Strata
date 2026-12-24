  // ---------- juice (items 690 to 698) ----------
  // Raven, 4 Dec 2026: "I really want us to flex on the particle physics/animations on the juices
  // and their dynamic tethers to engine determinism"; "uninteresting things shouldn't draw
  // attention to themselves". 22 Dec: Songs of Syx and Victoria "add up to a series of dynamically
  // flashing colors that resembles the appeal of a slot machine. we should incorporate some of
  // that." And of the first pass, the same day: "very rough but its the right direction. we don't
  // want it to look too cheap or out of place."
  // Thesis: every moment the player meets should answer with sparks, colour and sound.
  // Counter: effects on a clock of their own are noise; boxes of colour behind the words read as
  // a highlighter; loose dots flying from nowhere belong to no game in particular; and when
  // everything answers at one weight, nothing does.
  // Synthesis, in the press's own idiom (the page is "a workers' press printing an account of its
  // world"): a figure that changes is struck again. It rolls to its new value like a numbering
  // stamp, and its letters take fresh ink that dries back to their colour. No box is filled. What
  // flies is counted and made of the page's own stuff: small chips on the pixel grid, moving in
  // steps, leaving a real edge and landing somewhere, wearing away cell by cell. And only from what
  // is itself volatile (her rule, 22 Dec: "particles are for elements that are volatile"): a
  // rising, a war's end, unrest and hunger on the map. A lever, the treasury and a building get
  // light, a rattle or ink, never chips. Four moments are
  // given a beat before and a settle after (the year card, the treasury, a lever, a war's end);
  // the rest is ink alone or nothing. Each effect is thrown by a figure the engine moved or an
  // order the player gave, and sized by that change; under its threshold it throws nothing. It
  // reads the world and writes nothing back: no engine call is added, changed or reordered.
  //
  // Everything is in this file and juice.css. The hooks, each a wrap of a function the page
  // already calls (as 20-sound.js does):
  //   renderTicker   the top bar: a jump rolls, a move takes ink, the treasury's mark lights (690)
  //   X.set_lever    a lever pressed: its strip rattles and its bar glows (691)
  //   legendBanners  the month's news lights cells on the map's own spark layer (692, 693)
  //   risingCard, warEndCard   the window's frame takes the light, embers or ash at its edge (694)
  //   showYear       the year card's figures roll and stop one after another (695)
  //   viewCard       one row, Effects: Full, Soft, Off (696)
  //   render         figures in a page's blocks of figures take ink when they move (697)
  // Sounds sized by the change (698) are three instruments added as data to StrataSound.INSTR.
  // On the map it only lights cells through the `sparks` list of 10-map.js. Light, the pointer and
  // day and night belong to the map's own files.
  const JU = { lvl: 2, parts: [], rolls: new Map(), raf: 0, t: 0, acc: 0, cv: null, g: null, cool: new Map(), live: new Map(), n: { sparks: 0, tints: 0, map: 0, rolls: 0, page: 0, sounds: 0, levers: 0, glows: 0 }, lastSound: "", lastLever: null, base: null, shown: null, reg: null, regW: null, bill: false, win: [] };
  const JU_MAX = 160, JU_MAP_MAX = 500, JU_G = 3, JU_STEP = 1 / 15;
  try { const v = localStorage.getItem("strata-juice"); if (v != null && [0, 1, 2].includes(+v)) JU.lvl = +v; } catch (e) {}
  // how strong: nothing when off, under half when soft or when the View card's motion is Calm
  const juK = () => JU.lvl === 0 ? 0 : JU.lvl === 1 || (typeof VIEW !== "undefined" && VIEW.calm) ? 0.45 : 1;
  // (`still` is the system's reduced-motion setting, read by 10-map.js: then nothing moves or
  // rolls, and ink is the only answer)
  const juMoves = () => juK() > 0 && !still && !document.hidden;
  const juFast = () => !!timer && speed >= 5;
  const juCool = (key, ms) => { const t = performance.now(), was = JU.cool.get(key) || -1e9; if (t - was < ms) return false; JU.cool.set(key, t); return true; };
  const juCol = (...names) => { for (const n of names) { const c = C(n); if (c) return c; } return C("fg"); };
  const juGood = () => juCol("perf-up", "growth", "green"), juBad = () => juCol("perf-down", "loss", "red"), juGold = () => C("yellow");
  const juHex = c => /^#[0-9a-f]{6}$/i.test(c || "");
  // a chip's three inks: its own, a lit corner and a shaded one
  const juInks = c => juHex(c) && juHex(C("fg")) && juHex(C("bg")) ? [c, mixh(c, C("fg"), 0.45), mixh(c, C("bg"), 0.5)] : [c, c, c];
  const juEase = u => 1 - Math.pow(1 - u, 3);
  // where an element stands inside the frame
  function juAt(el) {
    if (!el || !el.isConnected) return null;
    const fr = $("frame"), f = fr.getBoundingClientRect(), r = el.getBoundingClientRect();
    if (!r.width && !r.height) return null;
    const x = r.left - f.left - fr.clientLeft, y = r.top - f.top - fr.clientTop;
    return { x, y, w: r.width, h: r.height, cx: x + r.width / 2, cy: y + r.height / 2 };
  }
  function juCanvas() {
    if (!JU.cv) { const c = document.createElement("canvas"); c.id = "juice"; c.setAttribute("aria-hidden", "true"); $("frame").appendChild(c); JU.cv = c; JU.g = c.getContext("2d"); }
    const f = $("frame"), w = f.clientWidth, h = f.clientHeight;
    if (JU.cv.width !== w || JU.cv.height !== h) { JU.cv.width = w; JU.cv.height = h; }
  }
  const juRun = () => { if (!JU.raf) { JU.t = performance.now(); JU.acc = 0; JU.raf = requestAnimationFrame(juFrame); } };
  // One loop for the chips and the rolling figures, asked for only while either is alive (rule
  // 388). The chips move in steps, fifteen a second, on a grid of three pixels, as drawn animation
  // does: a chip is two cells by two with a lit corner and a shaded one, and it wears away a cell
  // at a time. It is never made fainter.
  function juFrame(t) {
    JU.raf = 0;
    const dt = Math.min(0.1, Math.max(0, (t - JU.t) / 1000)); JU.t = t; JU.acc += dt;
    while (JU.acc >= JU_STEP) {
      JU.acc -= JU_STEP;
      JU.parts = JU.parts.filter(p => {
        p.age += JU_STEP; if (p.age < 0) return true; if (p.age >= p.life) return false;
        if (p.tx != null) { const u = juEase(Math.min(1, p.age / p.life)); p.x = p.x0 + (p.tx - p.x0) * u; p.y = p.y0 + (p.ty - p.y0) * u - Math.sin(Math.PI * u) * p.arc; }
        else { p.vy += p.g * JU_STEP; p.x += p.vx * JU_STEP; p.y += p.vy * JU_STEP; }
        return true;
      });
    }
    if (JU.cv) {
      const g = JU.g, G = JU_G; g.clearRect(0, 0, JU.cv.width, JU.cv.height);
      for (const p of JU.parts) {
        if (p.age < 0) continue;
        const u = p.age / p.life, x = Math.round(p.x / G) * G, y = Math.round(p.y / G) * G;
        // (a chip drawn to somewhere arrives whole; one let go wears away: four cells, three, two, one)
        const cells = p.tx != null ? 4 : u < 0.6 ? 4 : u < 0.78 ? 3 : u < 0.9 ? 2 : 1;
        g.fillStyle = p.ink[0]; g.fillRect(x, y, G, G);
        if (cells > 1) { g.fillStyle = p.ink[1]; g.fillRect(x, y - G, G, G); }
        if (cells > 2) { g.fillStyle = p.ink[0]; g.fillRect(x + G, y - G, G, G); }
        if (cells > 3) { g.fillStyle = p.ink[2]; g.fillRect(x + G, y, G, G); }
      }
    }
    // the rolling figures: each writes its own text, on whatever element carries it this frame
    const now = performance.now();
    for (const [key, r] of JU.rolls) {
      const u = (now - r.t0) / r.dur, el = r.el();
      if (u >= 1 || !el) { JU.rolls.delete(key); if (el) { r.put(el, r.to, true); if (r.done) r.done(el); } continue; }
      if (u >= 0) r.put(el, r.from + (r.to - r.from) * juEase(u), false);
    }
    if (JU.parts.length || JU.rolls.size) JU.raf = requestAnimationFrame(juFrame);
    else if (JU.cv) JU.g.clearRect(0, 0, JU.cv.width, JU.cv.height);
  }
  // chips let go: o has n, col, vx and vy (pixels a second, each with its own spread), g gravity,
  // life seconds, w the width of the edge they leave, lag the seconds they are spread over
  function juChips(x, y, o) {
    if (!juMoves()) return 0;
    const n = Math.min(Math.round((o.n || 4) * juK() * (juFast() ? 0.5 : 1)), JU_MAX - JU.parts.length); if (n <= 0) return 0;
    const cols = Array.isArray(o.col) ? o.col : [o.col];
    for (let i = 0; i < n; i++) JU.parts.push({ x: x + (Math.random() - 0.5) * (o.w || 0), y, vx: (o.vx || 0) + (Math.random() - 0.5) * (o.sx == null ? 30 : o.sx), vy: (o.vy || 0) * (0.6 + Math.random() * 0.6), g: o.g == null ? 220 : o.g,
      life: (o.life || 0.6) * (0.7 + Math.random() * 0.5), age: -(o.lag || 0) * Math.random(), ink: juInks(cols[(Math.random() * cols.length) | 0]) });
    JU.n.sparks += n; juCanvas(); juRun();
    return n;
  }
  // Fresh ink: the letters themselves take the colour and a little light, and dry back to their
  // own. No box is filled. Safe for photosensitive players by construction: it is letters, not an
  // area; one figure is struck at most once in 800 ms, no more than eight in any second; and it
  // only ever fades, never blinks.
  function juInkOn(el, i, at) {
    const a = el.animate([{ offset: 0, color: i.hot, textShadow: "0 0 " + i.glow + "em " + i.col }, { offset: 0.25, color: i.hot }], { duration: i.dur, easing: "ease-out" });
    if (at > 0) a.currentTime = at;
  }
  function juInk(el, col, mag, key) {
    const k = juK(); if (!k || !el || !el.animate || document.hidden) return false;
    const t = performance.now(); JU.win = JU.win.filter(x => t - x < 1000); if (JU.win.length >= 8) return false;
    if (!juCool("t:" + key, 800)) return false;
    const m = Math.max(0.2, Math.min(1, mag)) * k, i = { col, hot: juHex(col) && juHex(C("fg")) ? mixh(col, C("fg"), 0.35 * m) : col, glow: (0.25 + 0.45 * m).toFixed(2), dur: Math.round(700 + 900 * m), t0: t };
    JU.live.set(key, i); juInkOn(el, i, 0);
    JU.win.push(t); JU.n.tints++;
    return true;
  }
  // (the page redraws its figures whole at every beat: ink still wet is laid on the new element
  // where the old one had got to, so a redraw neither cuts it short nor starts it again)
  function juWet(el, key) {
    const i = JU.live.get(key); if (!i || !el || !el.animate) return;
    const at = performance.now() - i.t0; if (at >= i.dur) { JU.live.delete(key); return; }
    if (at > 30) juInkOn(el, i, at);
  }
  // A window's frame takes the light and cools: a line round it in the colour, no fill.
  function juRim(box, col, mag) {
    if (!juK() || !box || !box.animate) return;
    box.animate([{ offset: 0, outline: "2px solid " + col, outlineOffset: "0px" }, { offset: 0.15, outline: "2px solid " + col, outlineOffset: "1px" }, { offset: 1, outline: "2px solid transparent", outlineOffset: "1px" }],
      { duration: Math.round(900 + 1100 * Math.min(1, mag)), easing: "ease-out" });
  }
  // A figure rolls from one value to another. `el` finds its element afresh each frame (the page
  // redraws it whole), `put` writes a value into it.
  function juRoll(key, el, from, to, put, o) {
    o = o || {};
    if (!juMoves() || juFast() || from === to) { const e = el(); if (e) { put(e, to, true); if (o.done) o.done(e); } return false; }
    JU.rolls.set(key, { el, from, to, put, t0: performance.now() + (o.delay || 0), dur: o.dur || 480, done: o.done });
    JU.n.rolls++; juRun();
    return true;
  }
  // the first run of text in an element (a figure with its unit or its row of people after it)
  const juLead = (el, text) => { const n = el.firstChild; if (n && n.nodeType === 3) n.nodeValue = text; else if (!el.firstElementChild) el.textContent = text; };
  // cells lit on the map, on the layer the war's sparks use (so they pan, zoom, wrap and peel
  // with it). They stand on their cell and go out: the map's own pixels, nothing flying.
  function juMap(reg, col, n) {
    if (!juMoves() || !SL[4] || !(reg >= 0)) return 0;
    const cells = cellsOf(reg); if (!cells.length) return 0;
    n = Math.min(Math.round(n * juK() * (juFast() ? 0.5 : 1)), JU_MAP_MAX - sparks.length); if (n <= 0) return 0;
    const cols = Array.isArray(col) ? col : [col];
    for (let i = 0; i < n; i++) {
      const c = cells[(Math.random() * cells.length) | 0];
      sparks.push({ x: c[0] + 0.15, y: c[1] + 0.15, vx: 0, vy: 0, col: cols[(Math.random() * cols.length) | 0], life: 7 + ((Math.random() * 9) | 0), age: 0, kind: 0, size: 1, peak: 0.9 });
    }
    JU.n.map += n;
    return n;
  }

  // ---------- 698: sounds sized by the change ----------
  // Thesis: a larger sum should sound larger. Counter: the sound engine plays an instrument as
  // written, with no "louder" to ask for, and a new sound for every effect would bury the cues the
  // game already has. Synthesis: three small instruments, written as data like the rest and added
  // to the engine's own list, each in four sizes: coins in (a run of notes rising, one to four of
  // them), coins out (the same falling), and a lever's ratchet (one to four ticks). The size
  // played is the size of the change. They sit on the interface's bus, so they do not dip the
  // tune, and they are left out at speed 5. Each answers something drawn at the same moment.
  for (let n = 1; n <= 4; n++) {
    const up = [0, 2, 4, 7].slice(0, n), g = 0.05 + 0.012 * n;
    SND.INSTR["coin_in_" + n] = { label: "Coins in", what: "money comes into the treasury", family: "ui", noaccent: 1, steps: up.map((d, i) => ({ k: "tone", at: 0.07 * i, deg: d, oct: 2, dur: 0.09, gain: g, wave: "triangle", send: 0.15 })) };
    SND.INSTR["coin_out_" + n] = { label: "Coins out", what: "money leaves the treasury", family: "ui", noaccent: 1, steps: up.slice().reverse().map((d, i) => ({ k: "tone", at: 0.07 * i, deg: d, oct: 1, dur: 0.1, gain: g, wave: "triangle", cut: 1400, send: 0.1 })) };
    SND.INSTR["ratchet_" + n] = { label: "Ratchet", what: "a lever is turned", family: "ui", noaccent: 1, steps: Array.from({ length: n }, (_, i) => ({ k: "noise", at: 0.12 + 0.055 * i, dur: 0.02, gain: 0.07, type: "bandpass", f0: 1500 + 250 * i, f1: 1100, q: 6 })) };
  }
  function juSound(name, mag) {
    if (!juK() || juFast()) return;
    const id = name + "_" + Math.max(1, Math.min(4, Math.ceil(mag * 4)));
    JU.n.sounds++; JU.lastSound = id;
    try { sndPlay(id); } catch (e) {}
  }

  // ---------- 690: the top bar ----------
  // Two answers, by what happened. A jump (a figure that moved by a hundredth or more between one
  // reading and the next: the books closing, a purchase, a province) rolls to its new value. A
  // move that has added up past its threshold since the figure was last struck gives its letters
  // fresh ink, good or bad as the seat reads it; a still figure never draws the eye. The treasury
  // is a signature moment: its coins sound, its mark takes the light and cools, and the figure
  // holds for a beat before it rolls. No chips: a store of money is not a volatile thing.
  const JU_FIG = [["treasury", "treasury", 1, 0.02, 0.2, 50, 1], ["line", "line", 1, 0.02, 0.15, 1, 1], ["food store", "food", 1, 0.08, 0.5, 0.5, 0], ["total product", "output", 1, 0.02, 0.15, 1, 1], ["people count", "pop", 1, 0.01, 0.06, 1, 1], ["tools", "tools", 1, 0.02, 0.12, 0.01, 0],
    ["hunger", "hunger", -1, 0.02, 0.1, 0, 0], ["unrest", "unrest", -1, 0.02, 0.1, 0, 0], ["realm", "regions", 1, 0.5, 1, 0, 0]];
  const juCell = key => $("ticker").querySelector('.res[data-fig="' + key + '"]');
  const juN0 = x => Math.round(x).toLocaleString();
  function juFigures() {
    const now = tickNow;
    if (!started || !now || !F.seat || F.seat.over) { JU.base = JU.shown = null; return; }
    if (!JU.base || JU.base.reign !== now.reign || now.y < JU.base.y) { JU.base = Object.assign({}, now); JU.shown = Object.assign({}, now); return; }
    JU.base.y = now.y;
    const fast = juFast() ? 3 : 1, narrow = matchMedia("(orientation: portrait)").matches;
    for (const [key, f, sign, thr, full, floor, whole] of JU_FIG) {
      const a = JU.base[f], b = now[f], was = JU.shown[f]; JU.shown[f] = b;
      if (!isFinite(a) || !isFinite(b)) { JU.base[f] = b; continue; }
      const fig = () => { const c = juCell(key); return c && c.querySelector(".v"); };
      const put = (el, v) => juLead(el, juN0(v));
      juWet(fig(), "fig:" + key);
      // a roll under way is carried over the page's redraw
      const going = JU.rolls.get("fig:" + key);
      if (going) { going.to = b; const el = fig(); if (el) put(el, going.from + (going.to - going.from) * juEase(Math.max(0, Math.min(1, (performance.now() - going.t0) / going.dur)))); }
      // (hunger, unrest and regions move by points; the rest by their own size)
      const d = b - a, rel = floor ? Math.abs(d) / Math.max(Math.abs(a), floor) : Math.abs(d);
      const jump = whole && !narrow && isFinite(was) ? Math.abs(b - was) / Math.max(Math.abs(was), floor) : 0;
      const coins = f === "treasury" && jump >= 0.05 && juMoves() && !juFast() && juCool("coins", 900);
      if (coins) {
        // the beat before: the figure holds its old value while its mark lights and the coins sound, then rolls
        const cell = juCell(key), at = juAt(cell), mk = juAt(cell && cell.querySelector(".k")), mag = Math.min(1, jump / 0.5), up = b > was, el = fig();
        if (at && mk) {
          if (el) put(el, was);
          const roll = () => { JU.rolls.delete("fig:" + key); if (!JU.shown) return; /* (the realm fell, or was left, inside the beat) */ juRoll("fig:" + key, fig, was, JU.shown[f], put, { dur: 520, done: e => juInk(e, up ? juGood() : juBad(), mag, "fig:" + key) }); };
          JU.rolls.set("fig:" + key, { el: fig, from: was, to: b, put, t0: performance.now() + 1e6, dur: 520 }); juRun();   // (held for the beat)
          juSound(up ? "coin_in" : "coin_out", mag);
          // (no chips: a treasury is a store, not a volatile thing. Its mark takes the light and cools, then the figure rolls)
          const k = cell.querySelector(".k");
          if (k.animate) k.animate([{ offset: 0, filter: "brightness(" + (1.3 + 0.7 * mag).toFixed(2) + ") drop-shadow(0 0 " + (0.15 + 0.35 * mag).toFixed(2) + "em " + (up ? juGold() : juBad()) + ")" }, { offset: 1, filter: "brightness(1) drop-shadow(0 0 0 transparent)" }], { duration: Math.round(500 + 600 * mag), easing: "ease-out" });
          JU.n.glows++; setTimeout(roll, 160);
          // the treasury running dry: its cell's frame takes the bad colour once, with the warning the great questions use
          if (was > 0 && b <= 0 && juCool("dry", 8000)) { juRim(cell, juBad(), 1); try { sndPlay("warning"); } catch (e) {} }
          JU.base[f] = b; continue;
        }
      }
      if (!going && jump >= 0.01 * fast) juRoll("fig:" + key, fig, was, b, put, { dur: 420 });
      if (rel < thr * fast) continue;
      JU.base[f] = b;
      juInk(fig(), sign * d > 0 ? juGood() : juBad(), Math.min(1, rel / full), "fig:" + key);
    }
  }
  const juTicker = renderTicker; renderTicker = function () { juTicker(); try { juFigures(); } catch (e) {} };

  // ---------- 691: a lever pressed ----------
  // Raven, 22 Dec, of the chips this first threw: "i don't think juice on levers should be
  // particles. it should be a glow or a shake or a rattle". A lever is a thing in the hand, so it
  // answers as one: the strip of buttons rattles, side to side and dying away, wider and longer
  // the further the lever was turned (one notch is a pixel twice; end to end is four pixels, six
  // times), and the bar of the button now pressed glows in the ledger's gold and cools. The
  // setting takes ink. Under reduced motion there is no rattle: the glow and the ink alone.
  function juLever(name, up, mag) {
    const el = [...document.querySelectorAll(".lever")].find(l => l.dataset.lever === name); if (!el) return;
    const strip = el.querySelector(".steps"), btn = el.querySelector('.steps button[aria-pressed="true"]'), bar = btn && (btn.querySelector("i") || btn), k = juK(); if (!k || !strip || !bar) return;
    const amp = Math.max(1, Math.round((1 + 3 * mag) * k)), n = 2 + Math.round(4 * mag);
    JU.n.levers++; JU.lastLever = { amp, shakes: n, rattled: false };
    if (juMoves() && strip.animate) {
      // (the first throw goes the way the lever was turned; each one after is shorter)
      const frames = [{ transform: "translateX(0)" }];
      for (let i = 0; i < n; i++) frames.push({ transform: "translateX(" + ((i % 2 ? -1 : 1) * (up ? 1 : -1) * Math.max(1, Math.round(amp * (1 - i / n)))) + "px)" });
      frames.push({ transform: "translateX(0)" });
      strip.animate(frames, { duration: Math.round(150 + 260 * mag), easing: "steps(" + (frames.length - 1) + ", end)" });
      JU.lastLever.rattled = true;
    }
    if (bar.animate) bar.animate([{ offset: 0, boxShadow: "0 0 " + (0.3 + 0.6 * mag).toFixed(2) + "em " + (0.05 + 0.15 * mag).toFixed(2) + "em " + juGold(), filter: "brightness(" + (1.25 + 0.5 * mag).toFixed(2) + ")" }, { offset: 1, boxShadow: "0 0 0 0 transparent", filter: "brightness(1)" }],
      { duration: Math.round(500 + 700 * mag), easing: "ease-out" });
    juInk(el.querySelector(".lh b") || el.querySelector(".lh") || el, juGold(), 0.4 + 0.6 * mag, "lever:" + name);
    juSound("ratchet", mag);
  }
  {
    const f = X.set_lever;
    X.set_lever = (k, v) => {
      const l = F && F.seat && F.seat.levers[k], was = l ? l[3] : v, r = f(k, v);
      try { if (l && v !== was) { const name = l[0], mag = Math.min(1, Math.abs(v - was) / Math.max(1e-9, Math.abs(l[2] - l[1]))); requestAnimationFrame(() => { try { juLever(name, v > was, mag); } catch (e) {} }); } } catch (e) {}
      return r;
    };
  }

  // ---------- 692, 693: the month's news, on the map and the rail ----------
  // Only what happened in the player's own realm this year. Cells of the region light in the
  // colour the page already gives the news, and how many is the region's own figure: a rising
  // lights as many as the region has unrest, hunger as many as it has hungry.
  // Raven, 22 Dec: "particles are for elements that are volatile". So a building opening lights
  // nothing here, and neither does a region's people drifting: strikes, risings, hunger, crisis
  // and a change of order do.
  function juEvents(evs) {
    const s = F.seat, done = new Set();
    for (const e of evs) {
      const reg = e[1], r = F.r[reg]; if (e[0] !== F.y || !r || !r[14] || done.has(e[2] + ":" + reg)) continue;
      done.add(e[2] + ":" + reg);
      if (e[2] === 1) juMap(reg, C("orange"), 4 + 16 * r[4]);                             // a strike
      else if (e[2] === 5 || e[2] === 14) juMap(reg, [C("red"), C("orange")], 10 + 50 * r[4]);  // a rising
      else if (e[2] === 7) juMap(reg, juCol("hunger", "instab-hunger", "orange"), 6 + 40 * r[15]);   // hunger
      else if (e[2] === 10) juMap(reg, [C("gray"), C("faint")], 24);                            // a crisis
      else if (e[2] === 11) juMap(reg, MODE_COL[r[0]] || C("fg"), 70);                          // the order changes: its new colour
    }
    // a bill that was on the table and is gone: passed unless the chronicle says it was withdrawn or defeated
    const had = JU.bill, has = !!(s && s.bill); JU.bill = has;
    if (!had || has) return;
    const said = evs.filter(e => e[2] === 19).map(e => e[3]).join(" ");
    if (/ was withdrawn at /.test(said)) return;
    const lost = / was defeated at /.test(said), el = document.querySelector('#rail [data-rail="politics"], #rail [data-rail="realm:laws"]') || $("tick");
    const ink = MODE_COL[F.r[s.region] ? F.r[s.region][0] : 0] || juGold();
    // a seal struck: the Laws mark takes the order's ink and its frame the light; a bill defeated, gray
    juInk(el, lost ? C("gray") : ink, lost ? 0.4 : 1, "law"); juRim(el, lost ? C("gray") : ink, lost ? 0.2 : 0.7);
  }
  // The map's small change (Raven, 22 Dec: colours that "add up"). Each of your regions keeps
  // the people, unrest and hunger it last lit at; one that has moved past the line since lights a
  // few cells in the colour of what moved, and more of them the further it moved. Other realms'
  // regions must move three times as far, and at speed 5 are left out.
  function juRegions() {
    if (!juMoves() || !SL[4]) return;
    if (JU.regW !== world || !JU.reg || JU.reg.length !== F.r.length) { JU.regW = world; JU.reg = F.r.map(r => [r[2], r[4], r[15]]); return; }
    let left = 60; const fast = juFast();
    for (let i = 0; i < F.r.length && left > 0; i++) {
      const r = F.r[i], b = JU.reg[i], mine = !!r[14]; if (!mine && fast) continue;
      const far = mine ? 1 : 3;
      const du = r[4] - b[1], dh = r[15] - b[2];
      if (Math.abs(du) >= 0.02 * far) { b[1] = r[4]; left -= juMap(i, du > 0 ? C("red") : C("aqua"), 2 + Math.min(8, Math.abs(du) * 80)); }
      if (Math.abs(dh) >= 0.02 * far) { b[2] = r[15]; left -= juMap(i, dh > 0 ? juCol("hunger", "instab-hunger", "orange") : juGood(), 2 + Math.min(8, Math.abs(dh) * 80)); }
    }
  }
  const juBanners = legendBanners; legendBanners = function (evs) { juBanners(evs); try { if (started && F.seat && !F.seat.over) { juEvents(evs); juRegions(); } } catch (e) {} };

  // ---------- 694: a rising, a war won, a war lost ----------
  // A signature moment. The window's frame takes the light and cools, and its heading takes ink
  // (no box is filled). Then, from the frame's own upper edge: a war won sends up a few embers in
  // gold and the order's ink, a war lost lets ash fall across the window's head. A rising's embers
  // leave its lower edge. How many follows the land that changed hands, where the front stood, or
  // the region's unrest. A war that moved nothing throws nothing. The canvas takes no clicks.
  function juWindow(kind, mag) {
    const box = $("card").firstElementChild, at = juAt(box); if (!at) return;
    mag = Math.max(0.2, Math.min(1, mag));
    const ink = MODE_COL[F.seat && F.r[F.seat.region] ? F.r[F.seat.region][0] : 0] || juGold(), col = kind === "won" ? juGold() : kind === "lost" ? juBad() : C("red");
    juRim(box, col, mag);
    juInk(box.querySelector("h2"), col, mag, "win:" + kind);
    // (the beat before: the frame lights first, the chips follow)
    if (kind === "won") juChips(at.cx, at.y, { n: 6 + 18 * mag, col: [juGold(), ink, C("fg")], w: at.w * 0.9, vy: -46, sx: 14, g: -10, life: 1.3, lag: 0.9 });
    else if (kind === "lost") juChips(at.cx, at.y, { n: 6 + 14 * mag, col: [C("gray"), C("faint")], w: at.w * 0.9, vy: 16, sx: 10, g: 24, life: 1.6, lag: 1 });
    else juChips(at.cx, at.y + at.h, { n: 4 + 16 * mag, col: [C("red"), C("orange")], w: at.w * 0.9, vy: -40, sx: 14, g: -14, life: 1.2, lag: 0.8 });
  }
  const juRising = risingCard; risingCard = function (c) { const r = juRising.apply(this, arguments); try { juWindow("rise", 0.25 + (F.r[c[2]] ? F.r[c[2]][4] : 0)); } catch (e) {} return r; };
  const juWarEnd = warEndCard; warEndCard = function (end) {
    const r = juWarEnd.apply(this, arguments);
    try {
      const b = document.querySelector("#card .warend .badge"), kind = b && b.classList.contains("good") ? "won" : b && b.classList.contains("bad") ? "lost" : "";
      if (kind) juWindow(kind, 0.3 + 0.25 * (kind === "won" ? end.won : end.lost).length + 0.4 * Math.abs(end.w.score || 0));
    } catch (e) {}
    return r;
  };

  // ---------- 695: the year card ----------
  // The signature moment, and the nearest thing here to a row of reels. Each changed figure
  // starts at last year's value and rolls to this year's, top to bottom, each stopping a beat
  // after the one above; its change (▲ or ▼ and by how much) shows as it stops, and the stopped
  // figure takes ink by how far it moved (full at a quarter, or ten points for hunger and unrest).
  // At speed 5, and under reduced motion, the card is as it was: nothing rolls.
  const JU_YEAR = [["line", juN0], ["treasury", juN0], ["output", juN0], ["tools", x => x.toFixed(2)], ["hunger", x => Math.round(x * 100) + "%"], ["unrest", x => Math.round(x * 100) + "%"]];
  function juYear(a, b) {
    const card = $("lvup"), rows = [...card.querySelectorAll(".row")], fast = juFast() || !juMoves();
    for (const k of [...JU.rolls.keys()]) if (k.startsWith("year:")) JU.rolls.delete(k);
    let turn = 0;
    rows.slice(0, JU_YEAR.length).forEach((row, i) => {
      const big = row.querySelector(".big.up, .big.dn"); if (!big) return;
      const [k, fmt] = JU_YEAR[i], pts = i >= 4, d = b[k] - a[k], mag = Math.min(1, pts ? Math.abs(d) / 0.1 : Math.abs(d) / Math.max(Math.abs(a[k]), k === "treasury" ? 50 : 0.01) / 0.25), good = big.classList.contains("up");
      const ink = e => juInk(e, good ? juGood() : juBad(), mag, "year:" + i);
      if (fast) { ink(big); return; }
      const whole = big.textContent, stamp = card.querySelector(".plate").textContent;
      big.textContent = fmt(a[k]);
      // (the card may be dismissed, or the next year's take its place, while a figure rolls)
      const el = () => { const r = card.hidden ? null : card.querySelectorAll(".row")[i], e = r && card.querySelector(".plate").textContent === stamp ? r.querySelector(".big") : null; return e || null; };
      juRoll("year:" + i, el, a[k], b[k], (e, v, end) => { e.textContent = end ? whole : fmt(v); }, { delay: 180 + 150 * turn++, dur: 460, done: ink });
    });
  }
  const juShowYear = showYear; showYear = function (a, b, rec) { juShowYear(a, b, rec); try { juYear(a, b); } catch (e) {} };

  // ---------- 697: the figures inside the pages ----------
  // Thesis: the top bar answers, so the pages should too. Counter: a page is redrawn whole at
  // every beat, a figure on it has no name the code can ask for, and a page that flickers when it
  // is opened breaks rule 388. Synthesis: after the page is drawn, each figure in a block of
  // figures (the `.stats` blocks the density pass, 554, is turning the pages into) is known by its
  // page and its label. It keeps the value it last took ink at; moved from there by two in a
  // hundred or more, its letters take the ledger's gold and dry, stronger the further it moved. A
  // page just opened or turned takes its marks and inks nothing. Good and bad are not told here,
  // since a label does not say which way is good: the ink says only "this moved". Left out at
  // speed 5.
  const JU_PAGE = { at: null, base: new Map() };
  function juPage() {
    if (!juK() || !started || juFast() || !window.strataPanel || !strataPanel.isOpen()) { JU_PAGE.at = null; return; }
    const at = strataPanel.at() + "|" + sel, fresh = at !== JU_PAGE.at; JU_PAGE.at = at;
    if (fresh) JU_PAGE.base.clear();
    const pane = document.querySelector("#side .pane:not([hidden])"); if (!pane) return;
    const seen = new Map();
    for (const b of pane.querySelectorAll(".stats > div > b")) {
      const div = b.parentNode, v = parseFloat(b.textContent.replace(/[,\s]/g, "").replace("−", "-")); if (!isFinite(v)) continue;
      let key = div.textContent.replace(b.textContent, "").trim().slice(0, 60); if (!key) continue;
      // (two tiles with one label on a page: the second is the second)
      const n = (seen.get(key) || 0) + 1; seen.set(key, n); if (n > 1) key += "#" + n;
      juWet(b, "page:" + key);
      const was = JU_PAGE.base.get(key);
      if (was === undefined) { JU_PAGE.base.set(key, v); continue; }
      const rel = Math.abs(v - was) / Math.max(Math.abs(was), 1);
      if (rel < 0.02) continue;
      JU_PAGE.base.set(key, v);
      if (juInk(b, juGold(), rel / 0.2, "page:" + key)) JU.n.page++;
    }
  }
  const juRender = render; render = function () { juRender(); try { juPage(); } catch (e) {} };

  // ---------- 696: how much of it ----------
  // One row on the View card. Soft is under half of everything; Off is none. The View card's Calm
  // motion counts as Soft, and the system's reduced-motion setting stops every chip and every
  // roll whatever is chosen here. Kept on this device.
  const juViewCard = viewCard; viewCard = function () {
    juViewCard();
    const back = $("vw-back"); if (!back) return;
    const row = document.createElement("div"); row.className = "row"; row.id = "vw-juice";
    row.innerHTML = '<span class="muted">Effects</span>' + [[2, "Full"], [1, "Soft"], [0, "Off"]].map(([v, t]) => '<button data-juice="' + v + '" aria-pressed="' + (JU.lvl === v) + '">' + t + "</button>").join("");
    const note = document.createElement("div"); note.className = "muted small";
    note.textContent = "Figures roll and take fresh ink when they move, by how far they moved, and some bars flow or burn with what they measure. Calm motion counts as Soft. Your system's reduced-motion setting stops the rolling, the chips and the living bars.";
    back.parentNode.before(row, note);
    row.querySelectorAll("[data-juice]").forEach(b => b.onclick = () => { JU.lvl = +b.dataset.juice; try { localStorage.setItem("strata-juice", String(JU.lvl)); } catch (e) {} viewCard(); });
  };
  window.__strata.juice = () => ({ lvl: JU.lvl, k: juK(), still, alive: JU.parts.length, rolling: JU.rolls.size, running: !!JU.raf, lastSound: JU.lastSound, lastLever: JU.lastLever, ...JU.n });
  window.__strata.juiceSet = l => { JU.lvl = l; };
  // (for the page test: the window's effect at a given size, on the window now open)
  if (BENCH) window.__strata.title = () => titleCard();   // (the hover test opens the title menu and its settings with this)
  if (BENCH) window.__strata.juiceWindow = (kind, mag) => { const n = JU.n.sparks; juWindow(kind, mag); return JU.n.sparks - n; };
