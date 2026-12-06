  // ---------- region pane ----------
  // The class strips sit in wells like every gauge (Raven, 4 Dec 3:39 PM PT). Their hundred
  // columns fall on whole device pixels, one pitch each, lit along the top and shaded down the
  // right as a gauge's fill is; a column below subsistence takes hunger's colour. They are drawn
  // when their box has a width, and again when it changes, before the frame is painted, so a
  // page that renders every tick shows no blank strip in between.
  function stripCanvas(cells, maxv, tone) {
    const c = document.createElement("canvas"); c.setAttribute("aria-hidden", "true");
    c._strip = [cells, maxv, tone];
    return c;
  }
  function drawStrip(c, room) {
    const [cells, maxv, tone] = c._strip, dpr = window.devicePixelRatio || 1, t = Math.max(1, Math.round(dpr));
    const pitch = Math.max(2 * t, Math.floor((room - 2) * dpr / 100)), W = pitch * 100, H = Math.round(36 * dpr);
    c.width = W; c.height = H; c.style.width = W / dpr + 2 + "px"; c.style.height = H / dpr + 2 + "px";
    const x = c.getContext("2d"), lm = Math.log1p(Math.max(maxv, 1e-6)), col = S(tone), hunger = S("instab-hunger");
    cells.forEach((v, k) => {
      const bh = Math.max(t, Math.round(Math.log1p(v) / lm * (H - 2 * t))), x0 = k * pitch, w = pitch - t, y0 = H - bh;
      x.fillStyle = v < 1 ? hunger : col; x.fillRect(x0, y0, w, bh);
      x.fillStyle = "rgba(255,255,255,0.3)"; x.fillRect(x0, y0, w, t);
      if (w >= 3 * t) { x.fillStyle = "rgba(0,0,0,0.28)"; x.fillRect(x0 + w - t, y0 + t, t, bh - t); }
    });
  }
  let stripRO = null;
  function stripsWatch(box) {
    if (stripRO) stripRO.disconnect();
    if (!window.ResizeObserver) { const w = box.clientWidth || 300; box.querySelectorAll("canvas").forEach(c => drawStrip(c, w)); return; }
    stripRO = new ResizeObserver(es => { const w = Math.floor(es[es.length - 1].contentRect.width); if (w > 0 && w !== box._w) { box._w = w; box.querySelectorAll("canvas").forEach(c => drawStrip(c, w)); } });
    stripRO.observe(box);
  }
  // What the ground holds and gives the region (M8 slice 3): room for each kind of building the
  // ground limits, what a farm hand reaps and a home burns against the world's mean, and the
  // months behind them. It never changes in a game, so it never moves the panel.
  function groundHTML([farms, fuel, mines, crop, heat, south, months, cold], r) {
    const tone = (x, up) => (up ? x >= 1.03 : x <= 0.97) ? "good" : (up ? x <= 0.97 : x >= 1.03) ? "bad" : "";
    const cells = [[farms, "room for farms"], [fuel, "room for fuel works"], [mines, "room for mines"], ['<span class="' + tone(crop, true) + '">×' + crop.toFixed(2) + "</span>", "harvest"], [months, "growing months"], ['<span class="' + tone(heat, false) + '">×' + heat.toFixed(2) + "</span>", "heating"], [cold + " °C", "coldest month"]];
    return "<div><h3>The ground" + qm("The ground", "What this region's land holds and gives. Farms need arable land or fish off the coast, mines need metals or iron, fuel works need coal, timber or ruins to break; past that room, hands work at home. Water and the growing months set the harvest a farm hand reaps; the cold sets the fuel a home burns. Both are against the world's mean." + (south ? " South of the equator, the harvest comes in the other half of the year." : "")) + '</h3><div class="stats">' + cells.map(([b, l]) => "<div><b>" + b + "</b><span>" + l + "</span></div>").join("") + "</div>" + weatherLine(r) + "</div>";
  }
  function renderRegion() {
    const p = $("pane-region");
    if (sel < 0 || !F.sel) { p.dataset.mode = ""; p.innerHTML = '<div class="muted">Tap a region on the map.</div>'; return; }
    const g = world.regions[sel], s = F.r[sel], d = F.sel;
    p.dataset.mode = s[0];   // the region's own order, not yours (slice 5)
    let h = '<div data-always="1"><h2>' + esc(g.name) + '</h2><div class="muted" style="margin-top:0.3em"><span class="chip" style="background:' + MODE_COL[s[0]] + '">' + MODES[s[0]] + "</span> " + esc(F.pn[s[1]]) + (s[14] ? " · yours" : "") + " · " + esc(world.cultures[g.cul]) + " speech</div>" + foreignRow(s[1], !!s[14]) + remakeRow(sel, s) + movesRow(sel) + enclosureRow(sel) + learnRow(sel) + "</div>";
    h += '<div class="stats">' + [[Math.round(s[2]).toLocaleString(), "people"], [s[3].toFixed(2), "tools per head"], [pct(s[4]), "unrest"], [pct(s[8]), "ruling class income"], [s[13].toFixed(2), "strain"], [s[12].toFixed(2), "resonance"], [pct(s[15]), "hunger"], [s[6].toFixed(2), "clarity"], [s[7].toFixed(2), "organisation"]].map(([b, l]) => "<div><b>" + b + "</b><span>" + rich(l) + "</span></div>").join("") + "</div>";
    if (d.acts && d.acts.length && started) h += '<div class="acts"><div class="muted">' + rich("Act here, this month. Each rests a while before it can be used in this region again.") + '</div><div class="decs">' + world.acts.map(([name, cost, rest, fx, help], k) => { const w = d.acts[k], poor = F.seat.funds < cost; return '<button data-act="' + k + '"' + (w > 0 || poor ? " disabled" : "") + ' title="' + esc(help) + '"><span>' + esc(name) + "</span><small>" + esc(fx) + "</small><small>" + (cost > 0 ? "costs " + cost : "free") + " · " + (w > 0 ? "ready in " + w + " mo" : "rests " + rest + " mo") + "</small></button>"; }).join("") + "</div></div>";
    const rr = readRegion(sel);
    h += '<div class="readout">' + rich(d.readout) + (rr ? '<div class="reading">' + rich(rr) + "</div>" : "") + "</div>";
    if (d.land) h += groundHTML(d.land, sel);
    h += marketHTML(d.market, "Market here", "Cost of living " + (d.living || 1).toFixed(2) + " against 1.00 at par.");
    if (d.plant) h += buildingsHTML(d.plant, sel, !!s[14] && started, d.market);
    if (d.works) {
      const mine = !!s[14] && started;
      h += '<div><h3>' + tt("works", "Works") + qm("Works", mine ? "What this region has built, and what you can build. A work is paid for month by month and eats tools, ore and fuel while it rises." : "What this region has built.") + '</h3><div class="works">' + world.works.map(([name, months, cost, fx, help, wants, pays], k) => {
        const [lvl, done, halted, blocked] = d.works[k], building = done >= 0;
        if (!mine && !lvl && !building) return "";
        let act = "";
        if (building) act = '<div class="gbar" style="width:100%"><i style="width:' + Math.round(done / months * 100) + '%;background:var(--' + (halted ? "gray" : "yellow") + ')"></i></div><small>' + (halted ? "halted at " : "") + Math.floor(done) + " of " + months + " months · " + cost + " a month</small>" + (mine ? '<button data-halt="' + k + '">' + (halted ? "Resume" : "Halt") + "</button>" : "");
        else if (mine) act = blocked ? "<small>" + esc(blocked) + "</small>" : '<button data-build="' + k + '"' + (F.seat.funds < cost ? " disabled" : "") + ">Build · " + cost + " a month for " + months + " months</button>";
        const off = building || !!blocked || lvl >= 3 || F.seat.funds < cost;
        const nb = mine ? nameBtn("<b>" + esc(name) + "</b>", 'data-build="' + k + '"', "Build a " + name.toLowerCase() + " in " + world.regions[sel].name, (building ? "One is already rising here. " : blocked ? blocked.replace(/^./, c => c.toUpperCase()) + ". " : F.seat.funds < cost ? "Your treasury cannot pay the first month. " : "Click to begin one. ") + cost + " a month for " + months + " months.", off) : "<b>" + esc(name) + "</b>";
        return '<details class="work"' + (building ? " open" : "") + '><summary class="wh"><span>' + nb + "</span><small>" + esc(fx) + '</small><span class="pips">' + "■".repeat(lvl) + "□".repeat(3 - lvl) + (building ? " ⚒︎" : "") + '</span></summary><small class="muted">' + esc(help) + '</small><small class="muted">wanted by ' + esc(wants) + ", paid for by " + esc(pays) + "</small>" + act + "</details>";
      }).join("") + "</div></div>";
    }
    h += '<div><h3>' + tt("class strips", "Classes") + ': 100 income percentiles each</h3><div id="classes" style="display:grid;gap:0.7em"></div><div class="keyrow">' + SUBS.map((n, k) => '<span><i class="sw" style="background:var(--lean-' + k + ')"></i>' + n + "</span>").join("") + '<span><i class="sw" style="background:var(--instab-hunger)"></i>below subsistence</span></div></div>';
    const tot = d.ds.reduce((a, x) => a + x[2], 0) || 1;
    h += "<div><h3>The capital, " + tt("district", "district by district") + "</h3><div style=\"display:grid;gap:0.5em\">" + d.ds.map(x => {
      const col = x[4] > 0.5 ? C("red") : x[4] > 0.2 ? C("orange") : C("aqua");
      return '<div class="district"><div class="dh"><b>' + esc(x[0]) + "</b><span>" + Math.round(x[2]).toLocaleString() + '</span></div><div class="dg" style="color:' + col + '">' + esc(x[1].repeat(Math.max(1, Math.round(x[2] / tot * 50)))) + '</div><div class="muted">' + pct(x[4]) + " poor · income " + x[3].toFixed(2) + " · unrest " + pct(x[5]) + "</div></div>";
    }).join("") + "</div></div>";
    h += hegemonyHTML(sel);
    if (d.insts.length) h += "<div><h3>Institutions</h3><div class=\"muted\">" + d.insts.map(x => esc(x[0]) + " (" + pct(x[1]) + ")").join(" · ") + "</div></div>";
    p.innerHTML = h;
    subtabs(p, "region");
    const box = $("classes"), maxv = Math.max(...d.strips.map(c => Math.max(...c[3])));
    d.strips.forEach(([k, share, sub, cells]) => {
      const r = ROLE_OF[k], mean = cells.reduce((a, b) => a + b, 0) / cells.length;
      const el = document.createElement("div"); el.className = "class";
      el.innerHTML = '<div class="head"><span><i class="sw" style="background:var(--class-' + r + ')"></i><b>' + esc(cap1(CLASSES[k])) + "</b>" + pct(share) + "</span><span>mean " + mean.toFixed(2) + "</span></div>";
      el.appendChild(stripCanvas(cells, maxv, "class-" + r));
      const sb = document.createElement("div"); sb.className = "lean";
      sb.innerHTML = sub.map((v, i) => v > 0.005 ? '<i style="flex:' + v.toFixed(3) + ";background:var(--lean-" + i + ')" title="' + esc(SUBS[i] + " " + pct(v)) + '"></i>' : "").join("");
      el.appendChild(sb); box.appendChild(el);
    });
    stripsWatch(box);
  }

  // ---------- legends ----------
  // A history that opens (item 424, the outside report of 5 Dec: "let me click the historical
  // events and inspect the economic and social conditions that produced them"). Thesis: open a
  // window on the year. Counter: a window over the list hides the lines around it, and the
  // lines around it are the history. Synthesis: the line opens in place, onto a small ledger of
  // its region the year before and the year it was written, the world's means beside them, and
  // who held it before and after when that changed. The record is kept beside the engine as the
  // world runs (`legend_json`), so every line from the year of the Severance on opens.
  const LORDERS = ["the lords", "capital", "the councils", "a Directorate", "collapse"];
  function legFig(k) {
    X.legend_json(k); const o = read(); if (!o) return "";
    const b = o.slice(0, 9), a = o.slice(9, 18), w = o.slice(18);
    const share = x => pct(x), two = x => x.toFixed(2), ppl = x => Math.round(x).toLocaleString();
    const rows = [["hunger", 6, share, w[2]], ["unrest", 2, share, w[1]], ["strain", 5, two], ["tools a head", 1, two, w[0]], ["the exploited's clarity", 3, two], ["the exploited's organisation", 4, two], ["people", 0, ppl]];
    const cell = t => "<td>" + rich(t) + "</td>";
    let h = '<table class="legfig"><tr><th></th><th>the year before</th><th>that year</th><th>the world then</th></tr>' +
      rows.map(([name, i, f, wv]) => "<tr><th>" + rich(name) + "</th>" + cell(f(b[i])) + cell(f(a[i])) + (wv === undefined ? "<td></td>" : cell(f(wv))) + "</tr>").join("") + "</table>";
    const held = [];
    if (b[7] !== a[7]) held.push("The order passed from " + LORDERS[b[7]] + " to " + LORDERS[a[7]] + ".");
    if (b[8] !== a[8] && F.pn[b[8]] && F.pn[a[8]]) held.push("The region passed from the " + F.pn[b[8]] + " to the " + F.pn[a[8]] + ".");
    return '<div class="legopen">' + h + (held.length ? '<div class="reading">' + rich(held.join(" ")) + "</div>" : "") + "</div>";
  }
  // a line that opens: marked, and openable by pointer or by key
  // (a line of the year of the Severance itself has no year before it to show)
  const legAttrs = (k, e) => e[1] >= 0 && e[0] > 0 ? ' data-ev="' + k + '" tabindex="0" role="button" aria-expanded="' + openEv.has(k) + '"' : "";
  function toggleLeg(e, redraw) {
    const li = e.target.closest("[data-ev]");
    if (!li || e.target.closest(".tt, a, button, .legopen")) return false;
    const k = +li.dataset.ev, box = li.closest("#card") ? $("card") : $("events");
    openEv.has(k) ? openEv.delete(k) : openEv.add(k); redraw();
    // the line is drawn anew: keep the keyboard on it
    if (e.type === "keydown") { const again = box.querySelector('[data-ev="' + k + '"]'); if (again) again.focus(); }
    return true;
  }
  function renderLegends() {
    const realm = new Set(F.r.map((r, i) => r[14] ? i : -1).filter(i => i >= 0));
    const keep = e => lfilter === "all" || (lfilter === "sel" ? e[1] === sel : (realm.has(e[1]) || e[2] === 19 || e[2] === 15 || e[2] === 20 || e[2] === 21));
    const list = []; events.forEach((e, k) => { if (keep(e)) list.push(k); });
    $("events").innerHTML = list.slice(-150).reverse().map(k => { const e = events[k]; return '<li class="' + KCLASS(e[2]) + '"' + legAttrs(k, e) + '><span class="y">Y ' + e[0] + "</span><span>" + rich(strip(e[3])) + (openEv.has(k) ? legFig(k) : "") + "</span></li>"; }).join("") || '<li><span></span><span class="muted">Nothing yet.</span></li>';
  }
  $("events").addEventListener("click", e => toggleLeg(e, renderLegends));
  $("events").addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && toggleLeg(e, renderLegends)) e.preventDefault(); });
  function renderTick() {
    const realm = new Set(F.r.map((r, i) => r[14] ? i : -1).filter(i => i >= 0));
    const e = F.ev.filter(e => realm.has(e[1]) || e[2] === 19).pop() || F.ev[F.ev.length - 1];
    if (e) $("tick").innerHTML = '<span class="y">Y ' + e[0] + "</span>" + rich(strip(e[3]));
  }
  // ---------- an open page holds still (item 388) ----------
  // Raven, 4 Dec 2026, 3:47 PM PT: "I as a player dislike that the menu i have open jumps around
  // as time moves or as i interact with it, like the build menu in particular." Thesis: every
  // tick redraws the page whole, so no figure on it is ever stale. Counter: a redraw that adds a
  // line above the one being read (an order joins the construction list, a site finishes, a
  // legend arrives) pushes everything under the pointer down the page: measured on the Build
  // page, a row moved 13 to 48 px in a month and about 100 px at each order. Synthesis: before a
  // redraw, take the block under the pointer (with the pointer elsewhere, the first block in
  // view) and where it stands on screen; after it, scroll the page so that it stands there
  // still. A block is found again by its kind and its steady words, not by its figures.
  let ptrAt = null, holdOff = false;
  document.addEventListener("pointermove", e => { ptrAt = e.pointerType === "touch" ? null : [e.clientX, e.clientY]; }, { passive: true });
  const shown = el => el.getClientRects().length > 0;
  // (a block's steady words: the first few of its text, figures masked, read without walking it all)
  const headText = el => { let t = ""; const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); while (t.length < 64 && w.nextNode()) t += w.currentNode.nodeValue; return t; };
  // (a block is known by its kind, and by its own title where it has one, else by its first
  // words: a page's notes come and go, and its first line with them)
  const kindOf = el => el.tagName + "." + el.className + "|" + (el.dataset.dk || el.dataset.sub || "");
  const wordsOf = el => { const h = el.querySelector(":scope > h2, :scope > h3, :scope > summary"); return (h ? h.textContent : headText(el)).replace(/[-+−▲▼]?[\d.,]*\d%?/g, "#").replace(/\s+/g, " ").trim().slice(0, 24); };
  const sigOf = el => kindOf(el) + "|" + wordsOf(el);
  function holdStill(p, draw) {
    const off = holdOff; holdOff = false;
    if (off || p.hidden || !shown(p)) { draw(); return; }
    const box = p.getBoundingClientRect();
    let a = null;
    if (ptrAt && ptrAt[0] >= box.left && ptrAt[0] < box.right && ptrAt[1] >= box.top && ptrAt[1] < box.bottom) {
      a = document.elementFromPoint(ptrAt[0], ptrAt[1]);
      if (a && (a === p || !p.contains(a) || a.closest("nav.subtabs"))) a = null;
    }
    // (with the pointer elsewhere and the page at its top, new lines may arrive at the top, as
    // the legends do; once you have scrolled down to read, what you read stays put)
    if (!a && p.scrollTop < 2) { draw(); return; }
    if (!a) {
      // the first block in view, below the page's own tab bar
      const bar = p.querySelector(":scope > nav.subtabs"), y = Math.max(box.top, bar ? bar.getBoundingClientRect().bottom : box.top) + 6;
      let n = p;
      for (let depth = 0; depth < 4; depth++) {
        const next = [...n.children].find(c => c.tagName !== "NAV" && shown(c) && c.getBoundingClientRect().bottom > y);
        if (!next) break; n = next;
      }
      a = n === p ? null : n;
    }
    if (!a) { draw(); return; }
    const path = [];
    for (let el = a; el && el !== p; el = el.parentElement) path.unshift([[...el.parentElement.children].indexOf(el), sigOf(el), el.getBoundingClientRect().top, kindOf(el)]);
    draw();
    // find it again, as deep as the new page allows
    let n = p, top = null, was = null;
    for (const [i, sig, t, key] of path) {
      const kids = [...n.children]; let m = kids[i] && sigOf(kids[i]) === sig ? kids[i] : null;
      if (!m) { let best = 1e9; kids.forEach((k, j) => { if (Math.abs(j - i) < best && sigOf(k) === sig) { best = Math.abs(j - i); m = k; } }); }
      if (!m) { let best = 3; kids.forEach((k, j) => { if (Math.abs(j - i) < best && kindOf(k) === key) { best = Math.abs(j - i); m = k; } }); }
      if (!m || !shown(m)) break;
      n = m; top = m.getBoundingClientRect().top; was = t;
    }
    if (top !== null && Math.abs(top - was) >= 1) p.scrollTop += top - was;
  }
  // Thesis: every month the page shows the month. Counter: at the fastest speed a month passes
  // every 60 ms, and laying out every pane again each month took most of each frame, so a pan
  // stuttered while the clock ran. Synthesis: at that speed the date and the map follow every
  // month, and the panes at most five times a second, with one more once the months stop.
  let fullAt = 0, fullLater = 0;
  function render() {
    if (!F) return;
    document.body.dataset.mode = started && F.seat ? F.seat.mode : "";
    document.body.classList.toggle("choosing", !started);
    $("year").innerHTML = dateLabel();
    if (pressing()) { renderDue = true; drawMap(); return; }
    if (timer && speed >= 5 && performance.now() - fullAt < 200) {
      mapSoon();
      if (!fullLater) fullLater = setTimeout(() => { fullLater = 0; render(); }, 200);
      return;
    }
    fullAt = performance.now(); if (fullLater) { clearTimeout(fullLater); fullLater = 0; }
    renderDue = false;
    // (held across the whole redraw: what changes above the page, the alarms, moves it too)
    holdStill($("pane-" + tab), () => {
      renderTicker();
      renderAlerts();
      if (F.seat) $("who").innerHTML = '<span class="chip" style="background:' + MODE_COL[F.seat.mode] + '">' + rulerTT(F.seat.ruler) + "</span>";
      drawMap();
      if (tab === "realm") renderRealm(); else if (tab === "region") renderRegion(); else renderLegends();
    });
    if (started) renderTick();
  }
  // ---------- the ticker: what your realm has, and which way each is moving ----------
  let tickPrev = null, tickNow = null;
  // ---------- trends (item 425): which way a figure has gone over the last ten years ----------
  // (the outside QA report of 5 Dec: "trends would help me understand whether I'm observing
  // recovery, stagnation, or the beginning of another crisis"). The years are kept beside the
  // engine (`trend_json`, read once a year), so a player arriving in year 160 sees the ten
  // before; the realm is the one ruled now, its regions' figures summed as the top bar sums them.
  let TREND = null;
  function trend() {
    if (!F || !world) return null;
    if (!TREND || TREND.at !== F.y || TREND.w !== world) { X.trend_json(); const t = read(); TREND = t ? Object.assign(t, { at: F.y, w: world }) : null; }
    return TREND;
  }
  // k: 0 people, 1 tools a head, 2 unrest, 3 clarity, 4 organisation, 5 strain, 6 hunger;
  // "sum" adds the regions, "max" takes the worst, otherwise each counts by its people
  function trendOf(k, how) {
    const t = trend(); if (!t || !t.y.length) return [];
    const realm = F.r.map((r, i) => r[14] ? i : -1).filter(i => i >= 0);
    return t.r.map(rows => {
      const pop = realm.reduce((a, i) => a + rows[i][0], 0) || 1;
      return how === "sum" ? realm.reduce((a, i) => a + rows[i][k], 0) : how === "max" ? Math.max(0, ...realm.map(i => rows[i][k])) : realm.reduce((a, i) => a + rows[i][k] * rows[i][0], 0) / pop;
    });
  }
  // A small still line of the last years (rule 388: it changes only when a year closes), green
  // or red by whether the way it went is good for you, faint when it barely moved: less than a
  // point for a share, a fiftieth for a count.
  function spark(vals, goodUp, share, name) {
    vals = vals.filter(v => v !== null && isFinite(v));
    if (vals.length < 3) return "";
    const a = vals[0], b = vals[vals.length - 1], lo = Math.min(...vals), hi = Math.max(...vals), span = hi - lo || 1;
    const moved = share ? Math.abs(b - a) >= 0.01 : Math.abs(b - a) >= 0.02 * Math.max(Math.abs(a), 1e-9);
    const up = b > a, col = !moved ? "var(--faint)" : (goodUp ? up : !up) ? "var(--green)" : "var(--red)";
    const W = 34, H = 11, pts = vals.map((v, i) => (i * W / (vals.length - 1)).toFixed(1) + "," + (H - 1.5 - (v - lo) / span * (H - 3)).toFixed(1)).join(" ");
    const said = (name ? name + ": " : "") + (!moved ? "flat" : up ? "rising" : "falling") + " over the last " + (vals.length - 1) + " years";
    return '<svg class="spark" data-trend="' + (!moved ? 0 : up ? 1 : -1) + '" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(said) + '"><title>' + esc(said) + '</title><polyline points="' + pts + '" fill="none" stroke="' + col + '" stroke-width="1.3" stroke-linejoin="round"/></svg>';
  }
  function realmTotals() {
    const s = F.seat, realm = F.r.map((r, i) => r[14] ? i : -1).filter(i => i >= 0);
    const pop = realm.reduce((a, i) => a + F.r[i][2], 0), w = pop || 1;
    const avg = k => realm.reduce((a, i) => a + F.r[i][k] * F.r[i][2], 0) / w;
    const line = s.series.length ? s.series[s.series.length - 1][1] : 0;
    const mk = s.market || [], gi = Math.max(0, (world.goods || []).findIndex(g => /grain/i.test(g)));
    return { y: F.y, reign: s.reigns.length, treasury: s.treasury, line, pop, tools: avg(3), hunger: avg(15), unrest: avg(4), regions: realm.length, food: mk[gi] ? mk[gi][6] : 0, output: mk.reduce((a, m) => a + m[0], 0) };
  }
  function renderTicker() {
    if (!F || !F.seat) return;
    const now = realmTotals();
    if (!tickNow || tickNow.reign !== now.reign || now.y < tickNow.y) { tickPrev = null; tickNow = now; }
    else if (now.y !== tickNow.y) { tickPrev = tickNow; tickNow = now; plogYear(tickPrev, now); yearCard(tickPrev, now); }
    else tickNow = now;
    const p = tickPrev, s = F.seat;
    const cell = (key, label, val, d, goodUp, fmt, sp) => {
      let dh = "";
      if (p && d !== null && Math.abs(d) > 1e-9 && !/^0(\.0+)?( pt)?$/.test(fmt(Math.abs(d)))) { const good = goodUp ? d > 0 : d < 0; dh = '<span class="d ' + (good ? "good" : "bad") + '">' + (d > 0 ? "▲" : "▼") + fmt(Math.abs(d)) + "</span>"; }
      else dh = '<span class="d">' + (p ? "–" : "") + "</span>";
      // hunger and unrest are the same figures as the contradictions box's, so they carry the same
      // juice (Raven, 4 Dec 1:28 PM PT: "if any of these juiced bars are also shown as stats on the
      // main hud topline bar, juice that bar visually similarly")
      const jv = key === "hunger" ? now.hunger : key === "unrest" ? now.unrest : null, j = jv == null ? null : juiceOf("top:" + key, jv, S("instab-" + key), false);
      return '<div class="res' + (j ? " juicy" + (j.flow ? " flowing" : "") : "") + '"' + (key ? ' data-fig="' + key + '"' : "") + (j ? j.attrs : "") + ">" + (j ? j.canvas : "") + '<span class="k">' + (key ? tt(key, label) : esc(label)) + '</span><span class="v">' + val + "</span>" + dh + (sp ? '<span class="tr">' + sp + "</span>" : "") + (j ? '<div class="bar"><i style="width:' + Math.min(100, Math.max(0, jv * 100)) + "%;background-color:" + S("instab-" + key) + '"></i></div>' : "") + "</div>";
    };
    // on a phone the ticker is two rows of five, so long figures are shortened to fit
    const narrow = matchMedia("(orientation: portrait)").matches;
    const n0 = x => narrow && Math.abs(x) >= 10000 ? (x / 1000).toFixed(1) + "k" : Math.round(x).toLocaleString(), pc = x => Math.round(x * 100) + "%", pp = x => Math.round(x * 100) + " pt";
    const dn = x => narrow && Math.abs(x) >= 1000 ? (x / 1000).toFixed(1) + "k" : n0(x);
    $("ticker").innerHTML =
      cell("treasury", "Treasury", n0(now.treasury), p ? now.treasury - p.treasury : null, true, dn, spark((trend() || { t: [] }).t, true, false, "Treasury")) +
      cell("line", s.line, n0(now.line), p ? now.line - p.line : null, true, dn, spark(s.series.slice(-11).map(x => x[1]), true, false, s.line)) +
      cell("food store", "Food", (now.food < 1 ? '<span style="color:var(--red)">' : "<span>") + now.food.toFixed(1) + (narrow ? "" : " mo") + "</span>", p ? now.food - p.food : null, true, x => x.toFixed(1)) +
      cell("total product", "Product", n0(now.output), p ? now.output - p.output : null, true, dn) +
      cell("people count", "People", n0(now.pop), p ? now.pop - p.pop : null, true, dn, spark(trendOf(0, "sum"), true, false, "People")) +
      cell("tools", narrow ? "Tools" : "Tools a head", now.tools.toFixed(2), p ? now.tools - p.tools : null, true, x => x.toFixed(2), spark(trendOf(1), true, false, "Tools a head")) +
      cell("hunger", "Hunger", pc(now.hunger), p ? now.hunger - p.hunger : null, false, pp, spark(trendOf(6), false, true, "Hunger")) +
      cell("unrest", "Unrest", pc(now.unrest), p ? now.unrest - p.unrest : null, false, pp, spark(trendOf(2), false, true, "Unrest")) +
      cell("realm", "Regions", now.regions, p ? now.regions - p.regions : null, true, n0) +
      (F.wars.some(w => w.mine) ? '<div class="res"><span class="k" style="color:var(--red)">' + tt("war", "At war") + '</span><span class="v" style="color:var(--red)">−' + F.upkeep + "</span>" + '<span class="d bad">a year</span></div>' : "");
  }
  // ---------- inner tabs: each panel is a few short pages, not one long scroll ----------
  const SUBS_DEF = {
    realm: [["overview", "Overview", null], ["build", "Build", /^construction|^buildings of|^works of|^projects/], ["budget", "Books", /^the books/], ["market", "Market", /^market/], ["causes", "Movements", /^movements/], ["classes", "Classes", /^classes of/], ["laws", "Laws", /^laws/], ["hegemony", "Hegemony", /^hegemony/], ["war", "War", /^war and peace/]],
    region: [["overview", "Overview", null], ["buildings", "Buildings", /^buildings/], ["works", "Works", /^works/], ["market", "Market", /^market/], ["classes", "Classes", /^classes/], ["hegemony", "Hegemony", /^hegemony/], ["city", "City", /^the capital|^institutions/]],
  };
  const subSel = { realm: "overview", region: "overview" };
  function subBadge(key, id) {
    const s = F.seat; if (!s) return "";
    if (key === "realm") {
      if (id === "overview" && s.pending && s.pending.answer < 0) return "!";
      if (id === "laws" && s.bill) return "•";
      if (id === "causes" && (s.causes || []).length) return s.causes.some(c => c[5] > 0) ? "!" : String(s.causes.length);
      if (id === "war" && (F.wars || []).some(w => w.mine)) return "!";
      if (id === "market" && (s.market || []).some(m => m[3] > 0.25)) return "!";
    }
    if (key === "region" && id === "market" && F.sel && (F.sel.market || []).some(m => m[3] > 0.25)) return "!";
    return "";
  }
  // What the player has unfolded stays unfolded when the month turns and the panel is redrawn.
  const openDet = new Set(), detKey = d => { if (d.dataset.dk) return d.dataset.dk; const x = d.querySelector("summary span"); return x ? x.textContent : ""; };
  document.addEventListener("toggle", e => { const d = e.target; if (d.tagName !== "DETAILS" || d.dataset.restoring) return; if (d.open) openDet.add(detKey(d)); else openDet.delete(detKey(d)); }, true);
  function subtabs(p, key) {
    for (const d of p.querySelectorAll("details")) if (openDet.has(detKey(d))) { d.dataset.restoring = "1"; d.open = true; setTimeout(() => delete d.dataset.restoring, 0); }
    const defs = SUBS_DEF[key], kids = [...p.children];
    kids.forEach(k => { const h = k.querySelector(":scope > h3"), t = h ? h.textContent.trim().toLowerCase() : ""; const d = defs.find(d => d[2] && d[2].test(t)); k.dataset.sub = d ? d[0] : "overview"; });
    const have = new Set(kids.map(k => k.dataset.sub));
    if (!have.has(subSel[key])) subSel[key] = "overview";
    const bar = document.createElement("nav"); bar.className = "subtabs";
    bar.innerHTML = defs.filter(d => have.has(d[0])).map(d => { const b = subBadge(key, d[0]); return '<button data-sub="' + d[0] + '" aria-pressed="' + (d[0] === subSel[key]) + '">' + d[1] + (b ? '<i class="' + (b === "!" ? "hot" : "") + '">' + b + "</i>" : "") + "</button>"; }).join("");
    p.prepend(bar);
    // (read when the frame is laid out anyway: read here, it made the page lay out every render)
    const on = bar.querySelector('[aria-pressed="true"]'); if (on) requestAnimationFrame(() => { if (bar.isConnected && bar.scrollWidth > bar.clientWidth) bar.scrollLeft = Math.max(0, on.offsetLeft - 24); });
    // a block marked data-always heads every page of its tab (whose region this is)
    kids.forEach(k => k.hidden = !k.dataset.always && k.dataset.sub !== subSel[key]);
    bar.onclick = e => { const b = e.target.closest("[data-sub]"); if (!b) return; subSel[key] = b.dataset.sub; p.scrollTop = 0; holdOff = true; render(); };
  }
  $("tick").addEventListener("click", e => { if (started && !e.target.closest(".tt")) showTab("legends"); });
  $("who").addEventListener("click", () => { if (!started) return; if (F.seat && F.seat.mode === 2 && !F.seat.over) { councilsCard(); return; } subSel.realm = "overview"; showTab("realm"); });
  function showTab(t) {
    tab = t;
    document.querySelectorAll(".tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === t));
    ["realm", "region", "legends"].forEach(n => $("pane-" + n).hidden = n !== t);
    holdOff = true; render();
  }

