  // ---------- juice: a first pass (items 690 to 696) ----------
  // Raven, 4 Dec 2026: "I really want us to flex on the particle physics/animations on the juices
  // and their dynamic tethers to engine determinism"; "uninteresting things shouldn't draw
  // attention to themselves". 22 Dec: Songs of Syx and Victoria "add up to a series of dynamically
  // flashing colors that resembles the appeal of a slot machine. we should incorporate some of
  // that."
  // Thesis: every moment the player meets should answer with sparks, colour and sound.
  // Counter: effects on a clock of their own are noise, they lie about what matters, and a screen
  // that flashes is unsafe for some players and tiring for all at speed 5.
  // Synthesis: nothing here fires on its own. Each effect is thrown by a figure the engine moved
  // or an order the player gave, and its size (how many sparks, how far, how long, how strong the
  // tint) is the size of that change. A change under its threshold throws nothing. A tint is a
  // small box that fades once, and one box tints at most once in 800 ms. The whole of it reads
  // the world and writes nothing back: no engine call is added, changed or reordered.
  //
  // Everything is in this file and juice.css. The hooks, each a wrap of a function the page
  // already calls (as 20-sound.js does):
  //   renderTicker   the top bar's figures tint when they move; coins for the treasury (690)
  //   X.set_lever    a lever pressed throws sparks the way it was turned (691)
  //   legendBanners  the month's news: a law, a building, a strike, a rising, hunger, a crisis,
  //                  a change of order, drawn on the map's own spark layer (692, 693)
  //   risingCard, warEndCard   embers or ash at the window's edge (694)
  //   showYear       the year card's figures tint one after another (695)
  //   viewCard       one row, Effects: Full, Soft, Off (696)
  // On the map it draws only short sparks through the `sparks` list of 10-map.js. Light, the
  // pointer and day and night belong to the map's own files.
  const JU = { lvl: 2, parts: [], raf: 0, t: 0, cv: null, g: null, cool: new Map(), n: { sparks: 0, tints: 0, map: 0 }, base: null, reg: null, regW: null, bill: false, win: [] };
  const JU_MAX = 320, JU_MAP_MAX = 500;
  try { const v = localStorage.getItem("strata-juice"); if (v != null && [0, 1, 2].includes(+v)) JU.lvl = +v; } catch (e) {}
  // how strong: nothing when off, under half when soft or when the View card's motion is Calm
  const juK = () => JU.lvl === 0 ? 0 : JU.lvl === 1 || (typeof VIEW !== "undefined" && VIEW.calm) ? 0.45 : 1;
  // (`still` is the system's reduced-motion setting, read by 10-map.js: then nothing moves, and a
  // tint is one held step in place of a fade)
  const juMoves = () => juK() > 0 && !still && !document.hidden;
  const juFast = () => !!timer && speed >= 5;
  const juCool = (key, ms) => { const t = performance.now(), was = JU.cool.get(key) || -1e9; if (t - was < ms) return false; JU.cool.set(key, t); return true; };
  const juCol = (...names) => { for (const n of names) { const c = C(n); if (c) return c; } return C("fg"); };
  const juGood = () => juCol("perf-up", "growth", "green"), juBad = () => juCol("perf-down", "loss", "red"), juGold = () => C("yellow");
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
  // The sparks are square pixels and thin in four steps, as the contradictions box's do. The
  // canvas is painted only while one is alive: with none, no frame is asked for (rule 388).
  function juFrame(t) {
    JU.raf = 0;
    const dt = Math.min(0.05, Math.max(0.001, (t - JU.t) / 1000)), g = JU.g; JU.t = t;
    g.clearRect(0, 0, JU.cv.width, JU.cv.height);
    JU.parts = JU.parts.filter(p => {
      p.age += dt; if (p.age < 0) return true; if (p.age >= p.life) return false;
      if (p.tx != null) { const dx = p.tx - p.x, dy = p.ty - p.y; if (dx * dx + dy * dy < 49) return false; p.vx = (p.vx + dx * 16 * dt) * 0.93; p.vy = (p.vy + dy * 16 * dt) * 0.93; }
      else p.vy += p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      const u = p.age / p.life;
      g.globalAlpha = u < 0.5 ? 1 : u < 0.7 ? 0.7 : u < 0.85 ? 0.45 : 0.2; g.fillStyle = p.col;
      g.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
      return true;
    });
    g.globalAlpha = 1;
    if (JU.parts.length) JU.raf = requestAnimationFrame(juFrame);
  }
  // o: n sparks, col (one or a list), dir and arc (radians; up is -π/2), v speed, g gravity,
  // life seconds, w and h the box they start in, lag the seconds they are spread over, and tx, ty
  // a place they are drawn to
  function juBurst(x, y, o) {
    if (!juMoves()) return 0;
    const n = Math.min(Math.round((o.n || 8) * juK() * (juFast() ? 0.5 : 1)), JU_MAX - JU.parts.length);
    if (n <= 0) return 0;
    const cols = Array.isArray(o.col) ? o.col : [o.col], dir = o.dir == null ? -Math.PI / 2 : o.dir, arc = o.arc == null ? Math.PI * 2 : o.arc;
    for (let i = 0; i < n; i++) {
      const a = dir + (Math.random() - 0.5) * arc, v = (o.v || 60) * (0.4 + Math.random() * 0.6);
      JU.parts.push({ x: x + (Math.random() - 0.5) * (o.w || 0), y: y + (Math.random() - 0.5) * (o.h || 0), vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: o.g == null ? 90 : o.g,
        life: (o.life || 0.7) * (0.6 + Math.random() * 0.6), age: -(o.lag || 0) * Math.random(), col: cols[(Math.random() * cols.length) | 0], s: o.s || 4, tx: o.tx, ty: o.ty });
    }
    JU.n.sparks += n;
    if (!JU.raf) { juCanvas(); JU.t = performance.now(); JU.raf = requestAnimationFrame(juFrame); }
    return n;
  }
  // A tint: one small box takes a colour and lets it go. Safe for photosensitive players by
  // construction: a box tints once in 800 ms at most, no more than eight boxes start in any
  // second, the colour is mixed thin (at most 44 in 100), and it fades out without a blink.
  function juTint(el, col, mag, key) {
    const k = juK(); if (!k || !el || !el.animate || document.hidden) return false;
    const t = performance.now(); JU.win = JU.win.filter(x => t - x < 1000); if (JU.win.length >= 8) return false;
    if (!juCool("t:" + key, 800)) return false;
    const m = Math.max(0.15, Math.min(1, mag)) * k;
    el.animate([{ offset: 0, backgroundColor: "color-mix(in srgb, " + col + " " + Math.round(10 + 34 * m) + "%, transparent)", boxShadow: "inset 0 -2px 0 " + col }],
      { duration: Math.round(420 + 520 * m), easing: still ? "steps(1, end)" : "ease-out" });
    JU.win.push(t); JU.n.tints++;
    return true;
  }
  // sparks on the map, in map cells, on the layer the war's sparks use (so they pan, zoom, wrap
  // and peel with it). how: 1 rises, -1 falls, 0 stays where it is
  function juMap(reg, col, n, how) {
    if (!juMoves() || !SL[4] || !(reg >= 0)) return 0;
    const cells = cellsOf(reg); if (!cells.length) return 0;
    n = Math.min(Math.round(n * juK() * (juFast() ? 0.5 : 1)), JU_MAP_MAX - sparks.length); if (n <= 0) return 0;
    const cols = Array.isArray(col) ? col : [col];
    for (let i = 0; i < n; i++) {
      const c = cells[(Math.random() * cells.length) | 0];
      sparks.push({ x: c[0] + Math.random(), y: c[1] + Math.random(), vx: (Math.random() - 0.5) * 0.03, vy: how ? -how * (0.02 + Math.random() * 0.05) : 0, col: cols[(Math.random() * cols.length) | 0], life: 8 + ((Math.random() * 10) | 0), age: 0, kind: 0, size: 1, peak: 1 });
    }
    JU.n.map += n;
    return n;
  }

  // ---------- 690: the top bar ----------
  // Each figure keeps the value it last tinted at. When it has moved from there by more than its
  // threshold the cell tints, good or bad as the seat reads it, and the mark is set again: so a
  // slow drift adds up to one tint, and a still figure never draws the eye. The treasury also
  // throws coins: into the cell when money comes in, out of it when it is spent.
  const JU_FIG = [["treasury", "treasury", 1, 0.02, 0.2, 50], ["line", "line", 1, 0.02, 0.15, 1], ["food store", "food", 1, 0.08, 0.5, 0.5], ["total product", "output", 1, 0.02, 0.15, 1], ["people count", "pop", 1, 0.01, 0.06, 1], ["tools", "tools", 1, 0.02, 0.12, 0.01],
    ["hunger", "hunger", -1, 0.02, 0.1, 0], ["unrest", "unrest", -1, 0.02, 0.1, 0], ["realm", "regions", 1, 0.5, 1, 0]];
  function juFigures() {
    const now = tickNow;
    if (!started || !now || !F.seat || F.seat.over) { JU.base = null; return; }
    if (!JU.base || JU.base.reign !== now.reign || now.y < JU.base.y) { JU.base = Object.assign({}, now); return; }
    JU.base.y = now.y;
    const fast = juFast() ? 3 : 1;
    for (const [key, f, sign, thr, full, floor] of JU_FIG) {
      const a = JU.base[f], b = now[f]; if (!isFinite(a) || !isFinite(b)) { JU.base[f] = b; continue; }
      // (hunger, unrest and regions move by points; the rest by their own size)
      const d = b - a, rel = floor ? Math.abs(d) / Math.max(Math.abs(a), floor) : Math.abs(d);
      if (rel < thr * fast) continue;
      JU.base[f] = b;
      const good = sign * d > 0, mag = Math.min(1, rel / full), cell = $("ticker").querySelector('.res[data-fig="' + key + '"]');
      juTint(cell, good ? juGood() : juBad(), mag, "fig:" + key);
      if (f !== "treasury" || mag < 0.25) continue;
      const at = juAt(cell); if (!at || !juCool("coins", 900)) continue;
      if (d > 0) juBurst(at.cx, at.y + at.h + 46, { n: 4 + 14 * mag, col: [juGold(), C("fg")], w: at.w * 1.6, h: 24, v: 30, g: 0, life: 1.1, lag: 0.35, tx: at.cx, ty: at.cy });
      else juBurst(at.cx, at.y + at.h, { n: 4 + 14 * mag, col: [juGold(), juBad()], w: at.w * 0.7, dir: Math.PI / 2, arc: 1.4, v: 40 + 50 * mag, g: 160, life: 0.9, lag: 0.25 });
      // the treasury running dry: said once, with the warning the great questions use
      if (a > 0 && b <= 0 && juCool("dry", 8000)) { juBurst(at.cx, at.cy, { n: 22, col: [juBad(), C("gray")], v: 90, g: 140, life: 0.9 }); try { sndPlay("warning"); } catch (e) {} }
    }
  }
  const juTicker = renderTicker; renderTicker = function () { juTicker(); try { juFigures(); } catch (e) {} };

  // ---------- 691: a lever pressed ----------
  // The sparks leave the button now pressed, upward for a raise and downward for a cut, and
  // there are as many as the step was long: one notch is a puff, end to end is a fountain.
  function juLever(name, up, mag) {
    const el = [...document.querySelectorAll(".lever")].find(l => l.dataset.lever === name); if (!el) return;
    const at = juAt(el.querySelector('.steps button[aria-pressed="true"]') || el); if (!at) return;
    juBurst(at.cx, up ? at.y : at.y + at.h, { n: 4 + 20 * mag, col: [juGold(), C("fg")], dir: up ? -Math.PI / 2 : Math.PI / 2, arc: 1.3, v: 50 + 110 * mag, g: up ? 150 : 60, life: 0.5 + 0.5 * mag, w: at.w * 0.6 });
    juTint(el.querySelector(".lh") || el, juGold(), mag, "lever:" + name);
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
  // Only what happened in the player's own realm this year. Each is drawn where it happened, in
  // the colour the page already gives it, and its size is the region's own figure: a rising throws
  // as many embers as the region has unrest, hunger as many specks as it has hungry.
  function juEvents(evs) {
    const s = F.seat, done = new Set();
    for (const e of evs) {
      const reg = e[1], r = F.r[reg]; if (e[0] !== F.y || !r || !r[14] || done.has(e[2] + ":" + reg)) continue;
      done.add(e[2] + ":" + reg);
      if (e[2] === 8) juMap(reg, [C("fg"), C("dim")], 10, 1);                                   // a building opens: dust
      else if (e[2] === 1) juMap(reg, C("orange"), 6 + 20 * r[4], 0);                          // a strike: pickets' marks
      else if (e[2] === 5 || e[2] === 14) juMap(reg, [C("red"), C("orange")], 12 + 60 * r[4], 1);   // a rising: embers
      else if (e[2] === 7) juMap(reg, juCol("hunger", "instab-hunger", "orange"), 8 + 50 * r[15], -1);   // hunger: specks falling
      else if (e[2] === 10) juMap(reg, [C("gray"), C("faint")], 30, -1);                        // a crisis: ash
      else if (e[2] === 11) juMap(reg, MODE_COL[r[0]] || C("fg"), 90, 1);                       // the order changes: its new colour
    }
    // a bill that was on the table and is gone: passed unless the chronicle says it was withdrawn or defeated
    const had = JU.bill, has = !!(s && s.bill); JU.bill = has;
    if (!had || has) return;
    const said = evs.filter(e => e[2] === 19).map(e => e[3]).join(" ");
    if (/ was withdrawn at /.test(said)) return;
    const lost = / was defeated at /.test(said), el = document.querySelector('#rail [data-rail="realm:laws"]') || $("tick"), at = juAt(el); if (!at) return;
    const ink = MODE_COL[F.r[s.region] ? F.r[s.region][0] : 0] || juGold();
    if (lost) juBurst(at.cx, at.cy, { n: 10, col: [C("gray"), C("faint")], dir: Math.PI / 2, arc: 1.6, v: 30, g: 80, life: 0.9 });
    else juBurst(at.cx, at.cy, { n: 26, col: [ink, juGold()], v: 95, g: 0, life: 0.7 });           // a seal struck: a ring in the order's ink
    juTint(el, lost ? C("gray") : ink, lost ? 0.4 : 0.9, "law");
  }
  // The map's small change (Raven, 22 Dec: colours that "add up"). Each region keeps the people,
  // unrest and hunger it last twinkled at; one that has moved past the line since throws a few
  // pixels in the colour of what moved, and more of them the further it moved. Your own regions
  // at the plain line; others must move three times as far, and at speed 5 are left out.
  function juRegions() { 
    if (!juMoves() || !SL[4]) return;
    if (JU.regW !== world || !JU.reg || JU.reg.length !== F.r.length) { JU.regW = world; JU.reg = F.r.map(r => [r[2], r[4], r[15]]); return; }
    let left = 80; const fast = juFast();
    for (let i = 0; i < F.r.length && left > 0; i++) {
      const r = F.r[i], b = JU.reg[i], mine = !!r[14]; if (!mine && fast) continue;
      const far = mine ? 1 : 3;
      const dp = b[0] > 0 ? (r[2] - b[0]) / b[0] : 0, du = r[4] - b[1], dh = r[15] - b[2];
      if (Math.abs(dp) >= 0.01 * far) { b[0] = r[2]; left -= juMap(i, dp > 0 ? juGood() : juBad(), 2 + Math.min(8, Math.abs(dp) * 120), dp > 0 ? 1 : -1); }
      if (Math.abs(du) >= 0.02 * far) { b[1] = r[4]; left -= juMap(i, du > 0 ? C("red") : C("aqua"), 2 + Math.min(10, Math.abs(du) * 100), du > 0 ? 1 : -1); }
      if (Math.abs(dh) >= 0.02 * far) { b[2] = r[15]; left -= juMap(i, dh > 0 ? juCol("hunger", "instab-hunger", "orange") : juGood(), 2 + Math.min(10, Math.abs(dh) * 100), dh > 0 ? -1 : 1); }
    }
  }
  const juBanners = legendBanners; legendBanners = function (evs) { juBanners(evs); try { if (started && F.seat && !F.seat.over) { juEvents(evs); juRegions(); } } catch (e) {} };

  // ---------- 694: a rising, a war won, a war lost ----------
  // Drawn at the window's edge, over it, and never in the way of its buttons (the canvas takes no
  // clicks). A rising sends embers up from the window's foot, as many as the region's unrest. A war
  // won sends embers up off its head in gold and the order's ink; a war lost lets ash fall from it.
  // How many follows the land that changed hands and where the front stood. A war that moved
  // nothing throws nothing.
  function juWindow(kind, mag) {
    const box = $("card").firstElementChild, at = juAt(box); if (!at) return;
    mag = Math.max(0.2, Math.min(1, mag));
    if (kind === "rise") juBurst(at.cx, at.y + at.h, { n: 10 + 44 * mag, col: [C("red"), C("orange")], w: at.w, dir: -Math.PI / 2, arc: 0.7, v: 40 + 60 * mag, g: -30, life: 1.3, lag: 0.7 });
    else if (kind === "won") juBurst(at.cx, at.y, { n: 16 + 56 * mag, col: [juGold(), C("fg"), MODE_COL[F.r[F.seat.region] ? F.r[F.seat.region][0] : 0] || juGold()], w: at.w, dir: -Math.PI / 2, arc: 0.9, v: 50 + 70 * mag, g: -20, life: 1.4, lag: 0.8 });
    else juBurst(at.cx, at.y, { n: 12 + 40 * mag, col: [C("gray"), C("faint"), C("dim")], w: at.w, dir: Math.PI / 2, arc: 0.8, v: 22, g: 45, life: 1.8, lag: 0.9 });
    const head = box.querySelector(".badge.good, .badge.bad, h2");
    juTint(head, kind === "won" ? juGood() : kind === "lost" ? juBad() : C("red"), mag, "win:" + kind);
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
  // Its changed figures tint one after another, top to bottom, like a row of reels stopping. A
  // figure that moved by a quarter or more (ten points for hunger and unrest) tints full, and
  // throws a few sparks the way it went. At speed 5 they tint together and throw nothing.
  function juYear(a, b) {
    const rows = [...$("lvup").querySelectorAll(".row")], keys = ["line", "treasury", "output", "tools", "hunger", "unrest"], fast = juFast();
    rows.slice(0, keys.length).forEach((row, i) => {
      const big = row.querySelector(".big.up, .big.dn"); if (!big) return;
      const k = keys[i], pts = i >= 4, d = b[k] - a[k], mag = Math.min(1, pts ? Math.abs(d) / 0.1 : Math.abs(d) / Math.max(Math.abs(a[k]), k === "treasury" ? 50 : 0.01) / 0.25), good = big.classList.contains("up");
      const go = () => {
        if (!big.isConnected || $("lvup").hidden) return;
        juTint(big, good ? juGood() : juBad(), mag, "year:" + i);
        const at = mag >= 0.6 && !fast ? juAt(big) : null;
        if (at) juBurst(at.cx, at.cy, { n: 3 + 10 * mag, col: good ? juGood() : juBad(), dir: d > 0 ? -Math.PI / 2 : Math.PI / 2, arc: 1.2, v: 60, g: d > 0 ? 120 : 60, life: 0.6 });
      };
      if (fast || still) go(); else setTimeout(go, 90 * i);
    });
  }
  const juShowYear = showYear; showYear = function (a, b, rec) { juShowYear(a, b, rec); try { juYear(a, b); } catch (e) {} };

  // ---------- 696: how much of it ----------
  // One row on the View card. Soft is under half of everything; Off is none. The View card's Calm
  // motion counts as Soft, and the system's reduced-motion setting stops every spark whatever is
  // chosen here. Kept on this device.
  const juViewCard = viewCard; viewCard = function () {
    juViewCard();
    const back = $("vw-back"); if (!back) return;
    const row = document.createElement("div"); row.className = "row"; row.id = "vw-juice";
    row.innerHTML = '<span class="muted">Effects</span>' + [[2, "Full"], [1, "Soft"], [0, "Off"]].map(([v, t]) => '<button data-juice="' + v + '" aria-pressed="' + (JU.lvl === v) + '">' + t + "</button>").join("");
    const note = document.createElement("div"); note.className = "muted small";
    note.textContent = "Sparks and tints when a figure moves, sized by how far it moved. Calm motion counts as Soft. Your system's reduced-motion setting stops the sparks.";
    back.parentNode.before(row, note);
    row.querySelectorAll("[data-juice]").forEach(b => b.onclick = () => { JU.lvl = +b.dataset.juice; try { localStorage.setItem("strata-juice", String(JU.lvl)); } catch (e) {} viewCard(); });
  };
  window.__strata.juice = () => ({ lvl: JU.lvl, k: juK(), still, alive: JU.parts.length, running: !!JU.raf, ...JU.n });
  window.__strata.juiceSet = l => { JU.lvl = l; };
  // (for the page test and the stills: the window's effect at a given size, on the window now open)
  if (BENCH) window.__strata.juiceWindow = (kind, mag) => { const n = JU.n.sparks; juWindow(kind, mag); return JU.n.sparks - n; };
