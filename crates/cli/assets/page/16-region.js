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
    if (sel < 0 || !F.sel) { p.dataset.mode = ""; p.innerHTML = '<div class="muted">Choose a region on the map.</div>'; return; }
    const g = world.regions[sel], s = F.r[sel], d = F.sel;
    p.dataset.mode = s[0];   // the region's own order, not yours (slice 5)
    let h = '<div data-always="1"><h2>' + esc(g.name) + '</h2><div class="muted" style="margin-top:0.3em"><span class="chip" style="background:' + MODE_WORD[s[0]] + '">' + MODES[s[0]] + "</span> " + esc(F.pn[s[1]]) + (s[14] ? " · yours" : "") + " · " + esc(world.cultures[g.cul]) + " speech</div>" + foreignRow(s[1], !!s[14]) + remakeRow(sel, s) + movesRow(sel) + enclosureRow(sel) + learnRow(sel) + tiersRow(sel) + "</div>";
    h += '<div class="stats">' + [[Math.round(s[2]).toLocaleString(), "people"], [s[3].toFixed(2), "tools per head"], [pct(s[4]), "unrest"], [pct(s[8]), "ruling class income"], [s[13].toFixed(2), "strain"], [s[12].toFixed(2), "resonance"], [pct(s[15]), "want"], [s[6].toFixed(2), "clarity"], [s[7].toFixed(2), "organisation"]].map(([b, l]) => "<div><b>" + b + "</b><span>" + rich(l) + "</span></div>").join("") + "</div>";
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
    // Births and deaths by class (item 442): the gap first, as badges; the rows under them
    if (d.vital && d.vital[2] && d.vital[2].length) {
      const V = d.vital, rows = V[2].filter(c => c[1] >= 0.005), worst = rows.reduce((a, c) => c[3] > a[3] ? c : a, rows[0]), best = rows.reduce((a, c) => c[3] < a[3] ? c : a, rows[0]);
      const gap = worst[3] - best[3], gcol = gap >= 20 ? "red" : gap >= 5 ? "orange" : "gray";
      h += '<div><h3>Classes: born and dead' + qm("Born and dead", "Each class has children by what it has to live on, and dies by how far it goes short. Those who own have few heirs; those who go hungry bury more. Who works and who owns is still set by the order, not by who was born. A waterworks cuts the deaths of those going short by a fifth each.") + '</h3><div class="badges">' +
        badge(Math.round(V[0]).toLocaleString() + " born", "green") + badge(Math.round(V[1]).toLocaleString() + " dead", V[1] > V[0] ? "red" : "gray") +
        (gap >= 1 ? badge("the " + worst[0] + " bury " + Math.round(gap) + " a thousand more than the " + best[0], gcol) : badge("no class dies before its time", "green")) + "</div>" +
        cfRows([{ name: "born", n: V[0], head: "bare", tone: "var(--class-1)" }, { name: "dead", n: V[1], head: "bare", tone: "var(--class-3)" }], { cls: "small" }) +
        '<div class="stats">' + rows.map(c => "<div><b>" + c[2].toFixed(0) + " · " + c[3].toFixed(0) + "</b><span>" + rich(c[0] + ": born · dead a thousand") + "</span></div>").join("") + "</div></div>";
    }
    h += '<div><h3>' + tt("class strips", "Classes") + '</h3>' +
      // counted figures (item 459): how many each class is here, those below subsistence last
      cfRows(d.strips.map(([k, share, , cells]) => cfClass(k, share * s[2], { hungry: share * s[2] * cells.filter(v => v < 1).length / Math.max(1, cells.length) }))) +
      // (item 514: the concentration of capital, where there is capital to concentrate)
      (s.length > 24 && s[24] >= 0.005 ? '<div class="readout" data-conc>' + rich("A few houses hold " + pct(s[24]) + " of the plant here.") + "</div>" : "") +
      '<small class="muted">' + rich("Under the figures, each class in 100 income percentiles:") + '</small><div id="classes" style="display:grid;gap:0.7em"></div><div class="keyrow">' + SUBS.map((n, k) => '<span><i class="sw" style="background:var(--lean-' + k + ')"></i>' + n + "</span>").join("") + '<span><i class="sw" style="background:var(--instab-hunger)"></i>below subsistence</span></div></div>';
    const tot = d.ds.reduce((a, x) => a + x[2], 0) || 1;
    h += "<div><h3>The capital, " + tt("district", "district by district") + "</h3><div style=\"display:grid;gap:0.5em\">" + d.ds.map(x => {
      const col = x[4] > 0.5 ? C("red") : x[4] > 0.2 ? C("orange") : C("aqua");
      return '<div class="district"><div class="dh"><b>' + esc(x[0]) + "</b><span>" + Math.round(x[2]).toLocaleString() + '</span></div><div class="dg" style="color:' + wordInk(col) + '">' + esc(x[1].repeat(Math.max(1, Math.round(x[2] / tot * 50)))) + '</div><div class="muted">' + pct(x[4]) + " poor · income " + x[3].toFixed(2) + " · unrest " + pct(x[5]) + "</div></div>";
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
      sb.innerHTML = sub.map((v, i) => v > 0.005 ? '<i style="flex:' + v.toFixed(3) + ";background:var(--lean-" + i + ')" title="' + esc(leanName(k, i) + " " + pct(v)) + '"></i>' : "").join("");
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
  // Whose history a line is (item 972). Every ruler's laws, works and wars are written with the
  // same marks as the player's, and "Your realm" had let all of them in: a new player's own
  // legends opened on roads and ports finished in realms across the sea. A line is yours if it
  // stands in a region you rule, if it is a law or a work of a region you ruled in this sitting
  // (a lost seat keeps its history), or if it is a war or a peace that names your realm.
  const HELD = { world: null, set: new Set() };
  function mineLine() {
    if (HELD.world !== world) { HELD.world = world; HELD.set = new Set(); }
    const realm = new Set(F.r.map((r, i) => r[14] ? i : -1).filter(i => i >= 0)); for (const i of realm) HELD.set.add(i);
    // (a realm's name changes its first word with its order: "Fiefs Ouva", then "Combine Ouva")
    const me = F.seat && !F.seat.over && F.pn[F.seat.polity] ? F.pn[F.seat.polity].replace(/^\S+ (?=\S)/, "") : "";
    return e => realm.has(e[1]) || (e[2] === 19 && (e[1] < 0 || HELD.set.has(e[1]))) || ((e[2] === 20 || e[2] === 21 || e[2] === 24) && !!me && e[3].includes(me));
  }
  function renderLegends() {
    const mine = mineLine(), keep = e => lfilter === "all" || (lfilter === "sel" ? e[1] === sel : mine(e) || e[2] === 15);
    const list = []; events.forEach((e, k) => { if (keep(e)) list.push(k); });
    // A chronicle (item 355): the year stands once in the margin, at the first line written under
    // it, with a rule above; a year in which one of your reigns began is headed with the order
    // that took the seat.
    const began = new Map(); if (F.seat) F.seat.reigns.forEach(r => began.set(r[1], r[0]));
    let last = null;
    $("events").innerHTML = list.slice(-150).reverse().map(k => { const e = events[k], first = e[0] !== last, rg = first && began.has(e[0]) && lfilter !== "sel" ? '<li class="reignhead" style="border-left-color:' + MODE_COL[began.get(e[0])] + '"><span class="y">Y ' + e[0] + '</span><span>' + esc(e[0] === F.seat.reigns[0][1] ? "You take the seat: " : "A new reign: ") + esc(LORDERS[began.get(e[0])] || "") + "</span></li>" : ""; last = e[0]; return rg + '<li class="' + KCLASS(e[2]) + (first && !rg ? " newyear" : "") + '"' + legAttrs(k, e) + '><span class="y">' + (first && !rg ? "Y " + e[0] : "") + "</span><span>" + rich(strip(e[3])) + (openEv.has(k) ? legFig(k) : "") + "</span></li>"; }).join("") || '<li><span></span><span class="muted">Nothing yet.</span></li>';
  }
  $("events").addEventListener("click", e => toggleLeg(e, renderLegends));
  $("events").addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && toggleLeg(e, renderLegends)) e.preventDefault(); });
  const TICKED = { world: null, n: 0, day: 0 };
  function renderTick() {
    // (item 973: at the fourth speed a drought across the sea took the line from your own strike
    // within days. A line of yours stands a season before the world's news may follow it, and the
    // weather over other realms' fields is left to the legends.)
    // (read from the list of all that has come, for at the fast speeds several days' news arrive
    // between two drawings and the newest day alone would miss your own)
    const day = F.y * 360 + F.mo * 30 + (F.d || 0), later = TICKED.world === world && TICKED.n <= events.length && !!$("tick").querySelector(".y");
    const news = later ? events.slice(TICKED.n) : events, own = news.filter(mineLine()).pop();
    if (!later) TICKED.day = -90; else if (own) TICKED.day = day;
    TICKED.world = world; TICKED.n = events.length;
    const held = day >= TICKED.day && day - TICKED.day < 90;
    const e = own || (held ? null : news.filter(x => x[2] !== 22).pop());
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
  // ---------- a page redrawn keeps what did not change (item 850) ----------
  // Thesis: a page is written whole from the frame, so it can never show a stale figure. Counter
  // (Raven, 23 Dec 2026: "My main concern now is performance optimization"; measured at the top
  // speed, the page and the top row being thrown away and built again five times a second cost
  // five times what the engine did, most of it the browser styling and laying out thousands of
  // elements that came back the same). Synthesis: the page is still written whole, but into a
  // spare sheet; `mend` then walks the standing page beside it and changes only what differs, a
  // figure's text, a bar's width, a row that came or went. What comes out is the page the string
  // describes, element for element; what did not change is never touched, so the browser has
  // nothing to style, lay out or paint for it, a flowing bar keeps its stride and a tooltip its
  // anchor.
  // Kept as they stand: a gauge's own canvas and the marks it leaves on its host (`.jug`, the
  // `jug-` classes: the gauges put them there after the page is written and take them away
  // themselves), and the size a drawer gave a canvas.
  const MEND = { n: 0, kept: 0, changed: 0, same: 0, unseen: 0 };
  const mendOurs = n => n.nodeType === 1 && (n.classList.contains("jug") || n.classList.contains("jug-shine"));
  function mendAttrs(o, n) {
    const cv = o.tagName === "CANVAS";
    for (let i = o.attributes.length - 1; i >= 0; i--) { const a = o.attributes[i].name; if (!n.hasAttribute(a) && !(cv && (a === "width" || a === "height"))) { if (a === "class") { const keep = [...o.classList].filter(c => c.startsWith("jug-")); if (keep.length) { if (o.className !== keep.join(" ")) o.className = keep.join(" "); continue; } } o.removeAttribute(a); } }
    for (let i = 0; i < n.attributes.length; i++) {
      const a = n.attributes[i]; let v = a.value;
      if (a.name === "class") { for (const c of o.classList) if (c.startsWith("jug-") && !n.classList.contains(c)) v += " " + c; }
      if (o.getAttribute(a.name) !== v) o.setAttribute(a.name, v);
    }
    if (o.tagName === "INPUT" || o.tagName === "SELECT" || o.tagName === "TEXTAREA") { if (n.hasAttribute("value") && o.value !== n.value) o.value = n.value; if (o.checked !== undefined && o.checked !== n.hasAttribute("checked")) o.checked = n.hasAttribute("checked"); }
  }
  // (`first` and `stop` bound a run of `old`'s children when only that run is being written)
  function mend(old, neu, first, stop) {
    let o = first === undefined ? old.firstChild : first, n = neu.firstChild; stop = stop || null;
    while (n) {
      const next = n.nextSibling;
      while (o !== stop && mendOurs(o)) o = o.nextSibling;
      if (o === stop) { old.insertBefore(n, stop); MEND.changed++; }
      else if (o.isEqualNode(n)) { o = o.nextSibling; MEND.kept++; }
      else if (o.nodeType === 1 && n.nodeType === 1 && o.tagName === n.tagName && o.namespaceURI === n.namespaceURI && o.id === n.id) { mendAttrs(o, n); mend(o, n); o = o.nextSibling; }
      else if (o.nodeType === 3 && n.nodeType === 3) { o.data = n.data; o = o.nextSibling; MEND.changed++; }
      else { old.insertBefore(n, o); MEND.changed++; }
      n = next;
    }
    while (o !== stop) { const next = o.nextSibling; if (!mendOurs(o)) { old.removeChild(o); MEND.changed++; } o = next; }
  }
  const MEND_SHEET = document.createElement("template");
  // the page `el` comes to read as `html`; `dress` (the inner tabs) is done on the spare sheet first
  function mendHTML(el, html, dress) {
    MEND.n++;
    MEND_SHEET.innerHTML = html;
    if (dress) dress(MEND_SHEET.content);
    if (MEND.off || !el.firstChild) { el.textContent = ""; el.appendChild(MEND_SHEET.content); } else mend(el, MEND_SHEET.content);
    MEND_SHEET.innerHTML = "";
  }
  // ?bench: the page as mended against the same page written whole (tools/page/mend.js)
  if (BENCH) BENCH.mendCheck = () => {
    const read = () => ["pane-realm", "ticker"].map(id => { const c = $(id).cloneNode(true); c.querySelectorAll(".jug, .jug-shine").forEach(e => e.remove()); c.querySelectorAll("canvas").forEach(e => { e.removeAttribute("width"); e.removeAttribute("height"); }); c.querySelectorAll("[class]").forEach(e => { [...e.classList].forEach(k => { if (k.startsWith("jug-")) e.classList.remove(k); }); if (!e.getAttribute("class")) e.removeAttribute("class"); });
      // (what the clock of the wall moves between two writings: a flowing bar's place in its stride, a figure mid-roll)
      c.querySelectorAll("[style]").forEach(e => e.setAttribute("style", e.getAttribute("style").replace(/--del:[^;]*/, ""))); if (id === "ticker") c.querySelectorAll(".res > .v").forEach(e => { e.textContent = ""; e.removeAttribute("style"); });
      // (a mended element may hold the same attributes in another order)
      c.querySelectorAll("*").forEach(e => { const at = [...e.attributes].map(x => [x.name, x.value]).sort((x, y) => x[0] < y[0] ? -1 : 1); for (const [k] of at) e.removeAttribute(k); for (const [k, v] of at) e.setAttribute(k, v); });
      return c.innerHTML; });
    render(); const a = read(); MEND.off = true; render(); const b = read(); MEND.off = false; render(); const c = read();
    const diff = (x, y) => { if (x === y) return null; let i = 0; while (i < x.length && x[i] === y[i]) i++; return [x.slice(Math.max(0, i - 80), i + 80), y.slice(Math.max(0, i - 80), i + 80)]; };
    return { pane: diff(a[0], b[0]), top: diff(a[1], b[1]), paneBack: diff(c[0], b[0]), topBack: diff(c[1], b[1]) };
  };
  if (BENCH) { BENCH.mend = () => ({ n: MEND.n, kept: MEND.kept, changed: MEND.changed, same: MEND.same, unseen: MEND.unseen, off: !!MEND.off }); BENCH.mendOff = v => { MEND.off = !!v; }; }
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
    if (timer) beatDrew = performance.now();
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
      if (F.seat) $("who").innerHTML = '<span class="chip" style="background:' + MODE_WORD[F.seat.mode] + '">' + rulerTT(F.seat.ruler) + "</span>";
      // (item 851: with the clock running the map is drawn at the next frame, not inside the beat, so the
      // beat's own work and the map's fall on two frames and neither is held as long; paused, at once)
      if (timer) mapSoon(); else drawMap();
      if (tab === "realm") renderRealm(); else if (tab === "region") renderRegion(); else renderLegends();
    });
    if (started) renderTick();
    railSync();
  }
  // ---------- the ticker: what your realm has, and which way each is moving ----------
  let tickPrev = null, tickNow = null, yearOpen = null;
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
    const years = vals.length - 1, up = b > a, col = !moved ? "var(--faint)" : (goodUp ? up : !up) ? "var(--perf-up)" : "var(--perf-down)";
    // (item 740, Ghosthermes: "the line trends on the topline bar are also too busy". The line
    // is read for its way, so it is drawn through five readings at most, over a faint fill, and
    // ends on a dot at this year; its badge is the .tr well in the stylesheet.)
    if (vals.length > 5) { const n = vals.length, k = [0, 1, 2, 3, 4].map(i => { const f = i * (n - 1) / 4, j = Math.floor(f), t = f - j; return j + 1 < n ? vals[j] * (1 - t) + vals[j + 1] * t : vals[j]; }); vals = k; }
    const W = 34, H = 11, xy = vals.map((v, i) => [i * W / (vals.length - 1), H - 2 - (v - lo) / span * (H - 4)]), pts0 = xy.map(q => q[0].toFixed(1) + "," + q[1].toFixed(1)).join(" "), end = xy[xy.length - 1];
    const said = (name ? name + ": " : "") + (!moved ? "flat" : up ? "rising" : "falling") + " over the last " + years + " years";
    return '<svg class="spark" data-trend="' + (!moved ? 0 : up ? 1 : -1) + '" viewBox="0 0 ' + W + " " + H + '" width="' + W + '" height="' + H + '" role="img" aria-label="' + esc(said) + '"><title>' + esc(said) + '</title><polygon points="0,' + H + " " + pts0 + " " + W + "," + H + '" fill="' + col + '" opacity="0.16"/><polyline points="' + pts0 + '" fill="none" stroke="' + col + '" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"/><rect x="' + (end[0] - 2).toFixed(1) + '" y="' + (end[1] - 1).toFixed(1) + '" width="2" height="2" fill="' + col + '"/></svg>';
  }
  function realmTotals() {
    const s = F.seat, realm = F.r.map((r, i) => r[14] ? i : -1).filter(i => i >= 0);
    const pop = realm.reduce((a, i) => a + F.r[i][2], 0), w = pop || 1;
    const avg = k => realm.reduce((a, i) => a + F.r[i][k] * F.r[i][2], 0) / w;
    // the line as it stands today, so it moves through the year as the graph does (item 453)
    const ln = RAW.line_now ? RAW.line_now() : NaN, line = isFinite(ln) ? ln : s.series.length ? s.series[s.series.length - 1][1] : 0;
    const mk = s.market || [], gi = Math.max(0, (world.goods || []).findIndex(g => /grain/i.test(g)));
    return { y: F.y, reign: s.reigns.length, treasury: s.treasury, line, pop, tools: avg(3), hunger: avg(15), unrest: avg(4), regions: realm.length, food: mk[gi] ? mk[gi][6] : 0, output: mk.reduce((a, m) => a + m[0], 0) };
  }
  // ---------- a figure, month by month (items 452 and 453) ----------
  // Thesis: rule 388, an open page holds still, so the line's graph moved only when a year closed.
  // Counter (Raven's QA note, 6 Dec 10:56 AM PT): "the line graphs should update by month or by
  // week if the player looks at them, not by year", and the graph should not take the Overview's
  // room but open from the figure in the top row. Synthesis: the page keeps every figure of the
  // top row month by month from the moment play begins, its newest point moving with each week's
  // beat; a figure's tooltip draws the engine's years before that and these months after, and
  // redraws while it is open. Prose still holds still: only a graph being watched moves.
  const HIST = { rows: [] };
  function histReset() { HIST.rows = []; viewHistReset(); }
  function histTick() {
    viewHistTick();
    if (!F || !F.seat || F.seat.over) return;
    const now = realmTotals(), rows = HIST.rows;
    now.k = F.y * 12 + F.mo; now.t = F.y + (F.mo + (F.d || 0) / DAYS) / 12;
    if (rows.length && rows[rows.length - 1].k === now.k) rows[rows.length - 1] = now; else rows.push(now);
    if (rows.length > 600) rows.splice(0, rows.length - 600);
    tipLive();
  }
  // each figure of the top row: its value in a month's row, its years from the engine where it
  // keeps them, which way is good, and how it is written
  const yrs = vals => { const t = trend(); return t && t.y ? vals.map((v, i) => [t.y[i], v]) : []; };
  const TRENDS = {
    treasury: { v: r => r.treasury, years: () => yrs((trend() || { t: [] }).t || []), up: true, fmt: x => Math.round(x).toLocaleString() },
    line: { v: r => r.reign === F.seat.reigns.length ? r.line : null, years: () => F.seat.series.map(p => [p[0], p[1]]), up: true, fmt: x => Math.round(x).toLocaleString() },
    "food store": { v: r => r.food, years: () => [], up: true, fmt: x => x.toFixed(1) + " mo" },
    "total product": { v: r => r.output, years: () => [], up: true, fmt: x => Math.round(x).toLocaleString() },
    "people count": { v: r => r.pop, years: () => yrs(trendOf(0, "sum")), up: true, fmt: x => Math.round(x).toLocaleString() },
    tools: { v: r => r.tools, years: () => yrs(trendOf(1)), up: true, fmt: x => x.toFixed(2) },
    hunger: { v: r => r.hunger, years: () => yrs(trendOf(6)), up: false, share: true, fmt: pct },
    unrest: { v: r => r.unrest, years: () => yrs(trendOf(2)), up: false, share: true, fmt: pct },
    realm: { v: r => r.regions, years: () => [], up: true, fmt: x => String(Math.round(x)) },
  };
  function trendPts(key) {
    const T = TRENDS[key], m = HIST.rows.map(r => [r.t, T.v(r)]).filter(p => p[1] !== null && isFinite(p[1])), first = m.length ? m[0][0] : Infinity;
    return T.years().filter(p => p[0] < first - 1e-6 && p[1] !== null && isFinite(p[1])).concat(m);
  }
  // the graph and its change, for a figure's tooltip
  function trendHTML(key) {
    if (!TRENDS[key] || !started || !F || !F.seat || F.seat.over) return "";
    const T = TRENDS[key], pts = trendPts(key);
    let cap = "";
    if (pts.length >= 2) {
      const [t1, v1] = pts[pts.length - 1], back = pts.filter(p => p[0] <= t1 - 1 + 1e-6), [t0, v0] = back.length ? back[back.length - 1] : pts[0];
      const d = v1 - v0, moved = T.share ? Math.abs(d) >= 0.005 : Math.abs(d) >= 0.005 * Math.max(Math.abs(v0), 1e-9), good = T.up ? d > 0 : d < 0;
      const span = t1 - t0 >= 0.95 ? "since a year ago" : "since " + MONTH_NAMES[Math.floor(((t0 % 1) + 1e-6) * 12) % 12];
      cap = '<div class="cap"><span>' + (moved ? (d > 0 ? "▲ " : "▼ ") + (T.share ? Math.round(Math.abs(d) * 100) + " pt" : T.fmt(Math.abs(d))) : "level") + " " + span + '</span><b class="' + (moved ? (good ? "good" : "bad") : "") + '">' + T.fmt(v1) + "</b></div>";
    }
    if (key === "line") cap += '<div class="muted">' + rich(F.seat.lineHelp) + "</div>";
    // the realm's people counted by class (item 459), uppermost first
    if (key === "people count" && (F.cls || []).length) { const unit = peopleUnit(F.cls.reduce((a, c) => a + c[1], 0)); cap += cfRows(F.cls.slice().sort((a, b) => ROLE_OF[a[0]] - ROLE_OF[b[0]] || b[1] - a[1]).map(c => cfClass(c[0], c[1], { hungry: c[2] < 1 ? c[1] : 0 })), { cls: "small", unit }) + cfKey(unit); }
    return '<div class="tiptrend"><canvas class="chart tipchart" data-k="' + esc(key) + '" aria-label="' + esc(key + " over time") + '"></canvas>' + cap + "</div>";
  }
  function drawTrend(c) {
    if (!c || !c.isConnected) return;
    const key = c.dataset.k, T = TRENDS[key]; if (!T || !F || !F.seat) return;
    const pts = trendPts(key), dpr = window.devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
    if (w < 8 || h < 8) return;
    c.width = w * dpr; c.height = h * dpr; const x = c.getContext("2d"); x.scale(dpr, dpr);
    x.fillStyle = C("deep"); x.fillRect(0, 0, w, h);
    if (pts.length < 2) { x.fillStyle = C("dim"); x.font = "italic 13px " + C("font-editorial"); x.fillText("The graph starts with the next month.", 8, h / 2 + 4); return; }
    const vs = pts.map(p => p[1]); let lo = Math.min(...vs); const top = Math.max(...vs);
    if (T.share) lo = Math.min(lo, Math.max(0, top - 0.05));
    // the line's next aim is drawn when it is within reach of the picture
    const A = key === "line" ? F.seat.aims : null, nextAim = A ? A.at.find((t, k) => A.got[k] < 0) : undefined, shown = nextAim !== undefined && nextAim <= top + Math.max((top - lo) * 1.5, top * 0.15);
    const hi = shown ? Math.max(top, nextAim) : top, span = (hi - lo) || 1;
    const pl = 46, pr = 6, pt = 6, pb = 14;
    const X0 = pts[0][0], X1 = pts[pts.length - 1][0];
    const px = t => pl + (t - X0) / Math.max(1e-6, X1 - X0) * (w - pl - pr), py = v => pt + (1 - (v - lo) / span) * (h - pt - pb);
    x.strokeStyle = C("line"); x.lineWidth = 1;
    [lo, (lo + hi) / 2, hi].forEach(v => { x.beginPath(); x.moveTo(pl, py(v)); x.lineTo(w - pr, py(v)); x.stroke(); });
    // where the months begin, a faint mark: before it a point a year, after it a point a month
    const m0 = HIST.rows.length ? HIST.rows[0].t : null;
    if (m0 !== null && m0 > X0 + 1e-6) { x.setLineDash([2, 3]); x.beginPath(); x.moveTo(px(m0), pt); x.lineTo(px(m0), h - pb); x.stroke(); x.setLineDash([]); }
    x.fillStyle = C("dim"); x.font = "10px " + C("mono"); x.textAlign = "right";
    [lo, hi].forEach(v => x.fillText(T.fmt(v), pl - 5, py(v) + 3));
    const yl = t => "Y " + (Math.floor(t + 1e-6) + 1) + (X1 - X0 < 2 ? " " + MONTH_NAMES[Math.floor(((t % 1) + 1e-6) * 12) % 12] : "");
    x.textAlign = "left"; x.fillText(yl(X0), pl, h - 2); x.textAlign = "right"; x.fillText(yl(X1), w - pr, h - 2);
    const d = vs[vs.length - 1] - vs[Math.max(0, vs.length - 13)], col = Math.abs(d) < 1e-9 ? C("dim") : (T.up ? d > 0 : d < 0) ? C("green") : C("red");
    x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(px(p[0]), py(p[1])) : x.moveTo(px(p[0]), py(p[1])));
    x.lineTo(px(X1), h - pb); x.lineTo(px(X0), h - pb); x.closePath(); x.globalAlpha = 0.16; x.fillStyle = col; x.fill(); x.globalAlpha = 1;
    x.beginPath(); pts.forEach((p, i) => i ? x.lineTo(px(p[0]), py(p[1])) : x.moveTo(px(p[0]), py(p[1])));
    x.strokeStyle = col; x.lineWidth = 1.6; x.stroke();
    const last = pts[pts.length - 1]; x.fillStyle = col; x.beginPath(); x.arc(px(last[0]), py(last[1]), 3, 0, 7); x.fill();
    if (shown) { x.setLineDash([5, 4]); x.strokeStyle = C("yellow"); x.lineWidth = 1; x.beginPath(); x.moveTo(pl, py(nextAim)); x.lineTo(w - pr, py(nextAim)); x.stroke(); x.setLineDash([]); x.fillStyle = C("yellow"); x.textAlign = "right"; x.fillText("aim " + Math.round(nextAim).toLocaleString(), w - pr - 3, py(nextAim) + (py(nextAim) < 16 ? 11 : -3)); }
  }
  // the top bar's people as a counted row (items 459 and 456): a dozen figures at most, each
  // class in its tone and mark, uppermost first. The cell's tooltip
  // says what the marks mean, on the same unit (item 1094)
  const peopleUnit = pop => cfUnit(pop, 12);
  function peopleRow(pop) {
    if (!(pop > 0)) return "";
    const unit = peopleUnit(pop), cs = (F.cls || []).slice().sort((a, b) => ROLE_OF[a[0]] - ROLE_OF[b[0]] || b[1] - a[1]);
    const rows = cs.length ? cs.map(c => cfRow(c[1], unit, Object.assign(cfClass(c[0], c[1], { hungry: c[2] < 1 ? c[1] : 0 }), { scale: 1 }))) : [cfRow(pop, unit, { scale: 1 })];
    return '<span class="cfticker">' + rows.join("") + "</span>";
  }
  // (item 1090) drawn a second time when the row is too full for whole figures
  function renderTicker() { if (!F || !F.seat) return; drawTicker(); if (fitTicker()) { drawTicker(); fitTicker(); } }
  function drawTicker() {
    const now = realmTotals();
    // (the year's card and the play log set a year's opening against the next year's opening, a
    // whole year apart: the last reading of the old year against the first of the new is one
    // beat apart, and a figure that moves by the month showed no change, item 535)
    if (!tickNow || tickNow.reign !== now.reign || now.y < tickNow.y) { tickPrev = null; tickNow = now; yearOpen = now; }
    else if (now.y !== tickNow.y) { tickPrev = tickNow; tickNow = now; const a = yearOpen && now.y - yearOpen.y === 1 ? yearOpen : now; yearOpen = now; plogYear(a, now); wmYear(); yearCard(a, now); }
    else tickNow = now;
    const p = tickPrev, s = F.seat;
    // on a phone the ticker is two rows of five, so long figures are shortened to fit
    const narrow = matchMedia("(orientation: portrait)").matches;
    // (item 479, the outside review of 16 Dec: "I don't want to have to guess whether I'm looking at
    // world statistics, national statistics, or the statistics of my selected seat", and "no visible
    // units": before a game the row is headed with the realm picked; a figure that has a unit says it)
    const unit = u => narrow ? "" : ' <small class="u">' + u + "</small>";
    const cell = (key, label, val, d, goodUp, fmt, sp) => {
      let dh = "";
      if (p && d !== null && Math.abs(d) > 1e-9 && !/^0(\.0+)?( pt)?$/.test(fmt(Math.abs(d)))) { const good = goodUp ? d > 0 : d < 0; dh = '<span class="d ' + (good ? "good" : "bad") + '">' + (d > 0 ? "▲" : "▼") + fmt(Math.abs(d)) + "</span>"; }
      else dh = '<span class="d">' + (p ? "–" : "") + "</span>";
      // hunger and unrest are the same figures as the contradictions box's, so they carry the same
      // juice (Raven, 4 Dec 1:28 PM PT: "if any of these juiced bars are also shown as stats on the
      // main hud topline bar, juice that bar visually similarly")
      const jv = key === "hunger" ? now.hunger : key === "unrest" ? now.unrest : null, j = jv == null ? null : juiceOf("top:" + key, jv, S("instab-" + key), false);
      return '<div class="res' + (ICONS[key] ? " ico" : "") + (j ? " juicy" + (j.flow ? " flowing" : "") : "") + '"' + (key ? ' data-fig="' + key + '"' : "") + (j ? j.attrs : "") + ">" + (j ? j.canvas : "") + (ICONS[key] ? '<span class="k ik">' + iconTT(key, label) + "</span>" : '<span class="k">' + (key ? tt(key, label) : esc(label)) + "</span>") + '<span class="v">' + val + "</span>" + dh + (sp ? '<span class="tr">' + sp + "</span>" : "") + (j ? '<div class="bar"><i style="width:' + Math.min(100, Math.max(0, jv * 100)) + "%;background-color:" + S("instab-" + key) + '"></i></div>' : "") + "</div>";
    };
    const n0 = x => narrow && Math.abs(x) >= 10000 ? (x / 1000).toFixed(1) + "k" : tickFig(x), pc = x => Math.round(x * 100) + "%", pp = x => Math.round(x * 100) + " pt";
    const dn = x => narrow && Math.abs(x) >= 1000 ? (x / 1000).toFixed(1) + "k" : n0(x);
    mendHTML($("ticker"),
      (started ? "" : '<div class="res whose"><span class="k">You picked</span><span class="v">' + esc(F.pn[s.polity]) + "</span></div>") +
      cell("treasury", "Treasury", n0(now.treasury), p ? now.treasury - p.treasury : null, true, dn, spark((trend() || { t: [] }).t, true, false, "Treasury")) +
      cell("line", s.line, n0(now.line), p ? now.line - p.line : null, true, dn, spark(s.series.slice(-11).map(x => x[1]), true, false, s.line)) +
      cell("food store", narrow ? "Food" : "Food in store", (now.food < 1 ? '<span style="color:var(--hunger-t)">' : "<span>") + now.food.toFixed(1) + "</span>" + unit(now.food < 1 ? "months, thin" : "months"), p ? now.food - p.food : null, true, x => x.toFixed(1)) +
      cell("total product", "Product", n0(now.output) + unit("a month"), p ? now.output - p.output : null, true, dn) +
      // (before a game the card covers the rest of the row, and gives the people and the regions itself)
      (!started ? "" :
      cell("people count", "People", n0(now.pop) + peopleRow(now.pop), p ? now.pop - p.pop : null, true, dn, spark(trendOf(0, "sum"), true, false, "People")) +
      cell("tools", narrow ? "Tools" : "Tools a head", now.tools.toFixed(2), p ? now.tools - p.tools : null, true, x => x.toFixed(2), spark(trendOf(1), true, false, "Tools a head")) +
      cell("hunger", "Want", pc(now.hunger), p ? now.hunger - p.hunger : null, false, pp, spark(trendOf(6), false, true, "Want")) +
      cell("unrest", "Unrest", pc(now.unrest), p ? now.unrest - p.unrest : null, false, pp, spark(trendOf(2), false, true, "Unrest")) +
      cell("realm", "Regions", now.regions, p ? now.regions - p.regions : null, true, n0) +
      (F.wars.some(w => w.mine) ? '<div class="res ico"><span class="k ik" style="color:var(--conflict-t)">' + iconTT("war", "At war") + '</span><span class="v" style="color:var(--perf-down-t)">−' + F.upkeep + "</span>" + '<span class="d bad">a year</span></div>' : "")));
  }
  // a realm with long figures can outgrow the one-row bar on a narrow frame: the cells then sit
  // closer, and if that is not enough their lines are cut short and then go (item 960), and last
  // the figures themselves are shortened, 12,486,627 to 12.49M (item 1090), so none is cut off at
  // the bar's end. Shortened figures stay so until the room changes, or they would change back
  // and forth with every month. Fitted again when the window or the size of the text changes.
  let tickShort = "";
  const tickRoom = () => $("top").clientWidth + ":" + VIEW.uis + ":" + (F.seat ? F.seat.region : "");
  // a whole figure as the bar writes it now; a figure that rolls (28-juice.js) is written the same way
  const tickFig = x => tickShort !== tickRoom() || Math.abs(x) < 10000 ? Math.round(x).toLocaleString() : Math.abs(x) >= 1e6 ? (x / 1e6).toFixed(2) + "M" : (x / 1000).toFixed(1) + "k";
  function fitTicker() {
    const tk = $("ticker"), over = () => tk.scrollWidth > tk.clientWidth + 1 || (tk.lastElementChild && tk.lastElementChild.getBoundingClientRect().right > tk.getBoundingClientRect().right + 0.5);
    tk.classList.remove("tight", "tighter", "tightest"); tk.style.removeProperty("--tkz");
    for (const c of ["tight", "tighter", "tightest"]) if (over()) tk.classList.add(c);
    if (started && over() && tickShort !== tickRoom()) { tickShort = tickRoom(); return true; }
    // a world's worth of everything on a small screen at the largest text: the row is set smaller
    for (let k = 0.95; started && over() && k > 0.59; k -= 0.05) tk.style.setProperty("--tkz", k.toFixed(2));
    return false;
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
  // (`p` is the page, or the spare sheet a page is written on before it is mended, item 850; `pane` is
  // then the page that stands. On the sheet a fold is opened by its attribute alone: the mark that
  // tells the listener "this was not the player" would be copied onto the standing fold and never
  // lifted, and a fold opened off the page tells the listener only what it already holds.)
  function subtabs(p, key, pane) {
    pane = pane || p;
    for (const d of p.querySelectorAll("details")) if (openDet.has(detKey(d))) { if (pane !== p) { d.setAttribute("open", ""); continue; } d.dataset.restoring = "1"; d.open = true; setTimeout(() => delete d.dataset.restoring, 0); }
    const defs = SUBS_DEF[key], kids = [...p.children];
    kids.forEach(k => { const h = k.querySelector(":scope > h3"), t = h ? h.textContent.trim().toLowerCase() : ""; const d = defs.find(d => d[2] && d[2].test(t)); k.dataset.sub = d ? d[0] : "overview"; });
    const have = new Set(kids.map(k => k.dataset.sub));
    if (key === "realm") railHave = have;
    if (!have.has(subSel[key])) subSel[key] = "overview";
    const bar = document.createElement("nav"); bar.className = "subtabs";
    bar.innerHTML = defs.filter(d => have.has(d[0])).map(d => { const b = subBadge(key, d[0]); return '<button data-sub="' + d[0] + '" aria-pressed="' + (d[0] === subSel[key]) + '">' + d[1] + (b ? '<i class="' + (b === "!" ? "hot" : "") + '">' + b + "</i>" : "") + "</button>"; }).join("");
    p.prepend(bar);
    // (read when the frame is laid out anyway: read here, it made the page lay out every render)
    if (bar.querySelector('[aria-pressed="true"]')) requestAnimationFrame(() => { const live = pane.querySelector(":scope > nav.subtabs"), on = live && live.querySelector('[aria-pressed="true"]'); if (on && live.scrollWidth > live.clientWidth) live.scrollLeft = Math.max(0, on.offsetLeft - 24); });
    // a block marked data-always heads every page of its tab (whose region this is)
    kids.forEach(k => k.hidden = !k.dataset.always && k.dataset.sub !== subSel[key]);
    bar.onclick = e => { const b = e.target.closest("[data-sub]"); if (!b) return; subSel[key] = b.dataset.sub; pane.scrollTop = 0; holdOff = true; render(); };
  }
  // ---------- a page written part by part (item 850) ----------
  // Thesis: a tab is one long page, written whole, and its inner tabs only hide what is not asked
  // for; nothing then can be out of step. Counter: the realm's page is nine inner pages, and at
  // the top speed all nine were written, read by the browser and thrown away five times a second
  // to show one. Synthesis: the page comes as its parts, each written only when asked. A part
  // whose words came out the same as last time is left standing unread. And while the clock runs
  // fast, a part that stands wholly on inner pages not open is not written at all, for a second at
  // most (`PANE_WHOLE_MS`): the page is written whole again each second, at any pause, at speeds
  // 1 to 3, and the moment another inner page is opened. Which part stands on which inner page is
  // learned from the last whole writing, never assumed; a part that wrote nothing last time is
  // always asked again, so a question or a war arrives at once.
  const PANE_WHOLE_MS = 1000, PANES = new WeakMap();
  const subOf = (k, defs) => { const h = k.querySelector(":scope > h3"), t = h ? h.textContent.trim().toLowerCase() : ""; const d = defs.find(d => d[2] && d[2].test(t)); return d ? d[0] : "overview"; };
  const subBarHTML = (key, have) => SUBS_DEF[key].filter(d => have.has(d[0])).map(d => { const b = subBadge(key, d[0]); return '<button data-sub="' + d[0] + '" aria-pressed="' + (d[0] === subSel[key]) + '">' + d[1] + (b ? '<i class="' + (b === "!" ? "hot" : "") + '">' + b + "</i>" : "") + "</button>"; }).join("");
  function paneParts(p, key, parts) {
    MEND.n++;
    const defs = SUBS_DEF[key], body = n => !(n.nodeType === 1 && (n.tagName === "NAV" && n.classList.contains("subtabs") || mendOurs(n)));
    let P = PANES.get(p), bar = p.firstElementChild && p.firstElementChild.matches("nav.subtabs") ? p.firstElementChild : null;
    // (anything else that wrote the page since, an empty realm's line or a fallen one's, starts it afresh)
    const sound = !MEND.off && !!P && !!bar && P.w === world && P.cnt.length === parts.length && [...p.childNodes].filter(body).length === P.cnt.reduce((a, b) => a + b, 0);
    if (!sound) {
      p.textContent = ""; bar = document.createElement("nav"); bar.className = "subtabs"; p.appendChild(bar);
      bar.onclick = e => { const b = e.target.closest("[data-sub]"); if (!b) return; subSel[key] = b.dataset.sub; p.scrollTop = 0; holdOff = true; render(); };
      P = { w: world, strs: [], cnt: parts.map(() => 0), subs: [], always: [], at: 0, sub: null, have: new Set(["overview"]) }; PANES.set(p, P);
    }
    const now = performance.now(), fast = sound && !!timer && speed >= 4 && now - P.at < PANE_WHOLE_MS && P.sub === subSel[key];
    const skip = (n, c) => { while (c > 0 && n) { if (body(n)) c--; n = n.nextSibling; } return n; };
    let node = bar.nextSibling;
    for (let k = 0; k < parts.length; k++) {
      if (fast && P.subs[k] && P.subs[k].size && !P.subs[k].has(subSel[key]) && !P.always[k]) { node = skip(node, P.cnt[k]); MEND.unseen++; continue; }
      const str = parts[k]() || "";
      if (str === P.strs[k]) { node = skip(node, P.cnt[k]); MEND.same++; continue; }
      MEND_SHEET.innerHTML = str;
      const fresh = MEND_SHEET.content, subs = new Set(); let always = false;
      for (const c of [...fresh.childNodes]) { if (c.nodeType !== 1) { if (c.nodeType !== 3 || !c.data.trim()) fresh.removeChild(c); continue; } c.dataset.sub = subOf(c, defs); subs.add(c.dataset.sub); if (c.dataset.always) always = true; }
      for (const d of fresh.querySelectorAll("details")) if (openDet.has(detKey(d))) d.setAttribute("open", "");
      const n = fresh.childNodes.length, stop = skip(node, P.cnt[k]);
      mend(p, fresh, node, stop);
      P.strs[k] = str; P.cnt[k] = n; P.subs[k] = subs; P.always[k] = always; node = stop;
    }
    if (!fast) {
      P.have = new Set(["overview"]); for (const set of P.subs) if (set) for (const x of set) P.have.add(x);
      if (key === "realm") railHave = P.have;
      if (!P.have.has(subSel[key])) subSel[key] = "overview";
      P.at = now; P.sub = subSel[key];
    }
    const bh = subBarHTML(key, P.have);
    if (P.bar !== bh || !bar.firstChild) { P.bar = bh; mendHTML(bar, bh); MEND.n--; const on = bar.querySelector('[aria-pressed="true"]'); if (on) requestAnimationFrame(() => { if (bar.isConnected && bar.scrollWidth > bar.clientWidth) bar.scrollLeft = Math.max(0, on.offsetLeft - 24); }); }
    for (let c = bar.nextElementSibling; c; c = c.nextElementSibling) { const h = !c.dataset.always && c.dataset.sub !== subSel[key]; if (c.hidden !== h) c.hidden = h; }
  }
  $("tick").addEventListener("click", e => { if (started && !e.target.closest(".tt")) showTab("legends"); });
  $("who").addEventListener("click", () => { if (!started) return; if (F.seat && F.seat.mode === 2 && !F.seat.over) { councilsCard(); return; } subSel.realm = "overview"; showTab("realm"); });
  function showTab(t) {
    tab = t; panelOpen = true;
    document.querySelectorAll(".tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.tab === t));
    ["realm", "region", "legends"].forEach(n => $("pane-" + n).hidden = n !== t);
    holdOff = true; railSync(); render();
  }
  // ---------- the rail and the docked panel (items 550, 95, 368, 526) ----------
  // Raven, 22 Dec 4:22 AM PT: "a ui real estate freer pass. theres a lot of clunkiness to our ui.
  // we should try to adhere to Victoria 3's ui design a lot harder. at least in shape, position,
  // and flow." Thesis: two rows of tabs name every page in words. Counter: they stood over a
  // panel that held 45% of the frame for good, and an itch player asked for more map (526).
  // Synthesis, Victoria 3's frame: a rail of marks down the left edge, one a page; a page opens
  // as a panel beside the rail and shuts again (its mark once more, the cross, or Esc), and the
  // map takes the room. On a narrow screen the old stacked frame and its tabs stand.
  const RAIL = [
    ["realm:overview", "Realm", "realm", "The state of your realm, and what is brewing in it."],
    ["realm:build", "Build", "tools", "Construction, buildings and works."],
    ["realm:budget", "Books", "treasury", "Income, spending and debt."],
    ["realm:market", "Market", "trade", "Goods, prices, levies and aid."],
    ["realm:causes", "Movements", "causes", "Causes, petitions and risings."],
    ["realm:classes", "Classes", "people count", "Who lives in your realm, and how each class leans."],
    ["realm:laws", "Laws", "laws", "The laws in force, and the bill on the table."],
    ["realm:hegemony", "Hegemony", "hegemony", "What the ruled consent to."],
    ["realm:war", "War", "war", "Wars, borders and peace."],
    ["region", "Region", "region", "The region chosen on the map."],
    ["legends", "Legends", "legends", "The history of your realm and of the world."],
  ];
  let panelOpen = true, railHave = null;
  // (item 557) Raven, 22 Dec: "in vic3 some screens actually take over the whole screen interface,
  // like the government panels." The four pages of politics open over the whole map, their blocks
  // side by side in columns, with the four as tabs across the head; any page can be put there or
  // back beside the map by the square in its head. What the player chose for a page is kept while
  // the game is open.
  const POLITICS = ["causes", "classes", "laws", "hegemony"], wideSet = new Set(POLITICS.map(s => "realm:" + s));
  const railKey = () => tab === "realm" ? "realm:" + subSel.realm : tab;
  // (item 881) Ghosthermes, 23 Dec: "everything under politics menu could just be one ui button on
  // the left gameplay menu", and "clicking the politics tab while its open will cycle through the
  // tabs inside the politics window if the window is already open. if its closed, it just opens the
  // window at the last opened or default politics tab." So the rail carries one mark for the four,
  // RAIL stays the table of pages (titles, tabs, marks), and the four are tabs in the page's head
  // whether it lies over the map or beside it.
  const POL_KEY = "politics", isPol = k => k.startsWith("realm:") && POLITICS.includes(k.slice(6));
  const polHave = () => POLITICS.filter(s => !railHave || railHave.has(s));
  let polLast = POLITICS[0];
  const RAIL_SHOWN = RAIL.filter(r => !isPol(r[0]));
  RAIL_SHOWN.splice(RAIL_SHOWN.findIndex(r => r[0] === "realm:war"), 0, [POL_KEY, "Politics", "causes", "Movements, classes, laws and hegemony. Press again for the next of the four."]);
  // F1 to F9 by place on the rail, F5 left to the browser
  const RAIL_F = [1, 2, 3, 4, 6, 7, 8, 9];
  // what the one mark carries for the four: an alarm from any, else the movements afoot, else a bill on the table
  const polBadge = () => { const b = polHave().map(s => subBadge("realm", s)); return b.includes("!") ? "!" : b.find(x => /^\d+$/.test(x)) || b.find(Boolean) || ""; };
  $("rail").innerHTML = RAIL_SHOWN.map(([k, name, ic, note], j) => '<button type="button" data-rail="' + k + '" data-tut="rail-' + k.replace("realm:", "") + '" data-tiphead="' + name + '" title="' + esc(note) + '" aria-label="' + name + '" aria-pressed="false"' + (k === "region" ? ' class="gap"' : "") + (RAIL_F[j] ? ' aria-keyshortcuts="F' + RAIL_F[j] + '"' : "") + ">" + icon(ic) + "<i></i></button>").join("");
  function railSync() {
    document.body.classList.toggle("panelshut", !panelOpen);
    const on = railKey(), def = RAIL.find(r => r[0] === on);
    const wide = panelOpen && wideSet.has(on), pol = isPol(on);
    if (pol) polLast = on.slice(6);
    document.body.classList.toggle("polpage", panelOpen && pol);
    document.body.classList.toggle("panelfull", wide);
    const tl = (def ? icon(pol ? "causes" : def[2]) : "") + (pol ? "Politics" : def ? def[1] : "");
    if ($("paneltitle").dataset.h !== tl) { $("paneltitle").dataset.h = tl; $("paneltitle").innerHTML = tl; }
    $("panelwide").setAttribute("aria-pressed", String(wide));
    const th = pol ? polHave().map(s => { const r = RAIL.find(r => r[0] === "realm:" + s), bd = subBadge("realm", s); return '<button type="button" data-rail="' + r[0] + '" aria-pressed="' + (r[0] === on) + '">' + r[1] + (bd ? '<i class="' + (bd === "!" ? "hot" : "") + '">' + bd + "</i>" : "") + "</button>"; }).join("") : "";
    if ($("paneltabs").dataset.h !== th) { $("paneltabs").dataset.h = th; $("paneltabs").innerHTML = th; }
    renderPins(); reignDraw(); coreSync();
    for (const b of $("rail").children) {
      const k = b.dataset.rail, sub = k.startsWith("realm:") ? k.slice(6) : null, one = k === POL_KEY;
      const p = String(panelOpen && (one ? pol : k === on)); if (b.getAttribute("aria-pressed") !== p) b.setAttribute("aria-pressed", p);
      const h = one ? !polHave().length : !!(sub && sub !== "overview" && railHave && !railHave.has(sub)); if (b.hidden !== h) b.hidden = h;
      const bd = one ? polBadge() : sub ? subBadge("realm", sub) : "", i = b.lastChild;
      if (i.textContent !== bd) { i.textContent = bd; i.className = bd === "!" ? "hot" : ""; }
    }
  }
  // ---------- the core strip (item 458; Ghosthermes, 2026-12-23: "yes to thin side stripes") ----------
  // Thesis (the art brief, slice 3): a column down a window's edge, a band a layer, coloured by that
  // layer's strain, with the contradiction triangle beside the one that matters most. Counter: the
  // brief's layers (events, superstructure, relations, base, ground) were names the engine does not
  // hold, and a page that maps figures onto them invents a reading. Synthesis: the bands are the
  // engine's own five triangles (`F.tri`, sim/triangles.rs), ground at the bottom, and every part of
  // the strip reads one engine figure. The two layers that cannot break an order stop a step short
  // of the hottest colour and never take the triangle, so the hottest colour always means the order
  // can end here. It holds still (rule 388): it is redrawn only when a band's step changes.
  // (which side leads a layer is on the wire but not said: the engine's flag means a different
  // thing in each layer and each order, so one sentence for it would misread most of them)
  // CORE is the one place to change a name, a line, a step or the rule for the two quiet layers.
  const CORE = {
    // (the engine's order: 0 metabolism .. 4 consciousness; drawn top to bottom from 4)
    layers: [
      ["Metabolism", "What is taken from the land against what it can regrow. It ends no order alone: a famine reaches the order through want."],
      ["Forces and relations", "The tools and hands this order leaves idle, and the class that would put them to work."],
      ["Surplus", "What labour makes beyond its keep. The limit: profit too thin to renew the works, or the producers unable to live."],
      ["Class power", "The force that would end this order against the force that holds it."],
      ["Consciousness", "How clearly the ruled see where they stand, and how many are organised. It ends no order alone: it decides whether a crisis becomes a revolution."],
    ],
    steps: [0.5, 0.8, 1],                 // warming, near, at the limit
    quietCap: 2,                          // the two layers that cannot break an order stop at "near"
    breaks: k => k >= 1 && k <= 3,
    mark: 0.8,                            // the triangle shows past this
  };
  const coreStep = (k, v) => Math.min(CORE.breaks(k) ? 3 : CORE.quietCap, v >= CORE.steps[2] ? 3 : v >= CORE.steps[1] ? 2 : v >= CORE.steps[0] ? 1 : 0);
  // what the strip reads for a set of regions: each layer's worst, and the engine's pick of the
  // principal contradiction among the layers that can break an order (the hottest region's pick)
  function coreRead(regs) {
    const T = F && F.tri; if (!T || !regs.length) return null;
    const t = [0, 0, 0, 0, 0], o = [0, 0, 0, 0, 0], lead = [0, 0, 0, 0, 0]; let pick = -1, pv = -1;
    for (const i of regs) {
      const x = T[i]; if (!x) continue;
      for (let k = 0; k < 5; k++) { if (x[0][k] >= t[k]) { t[k] = x[0][k]; lead[k] = x[2][k]; } o[k] = Math.max(o[k], x[3][k]); }
      const b = x[4]; if (x[0][b] > pv) { pv = x[0][b]; pick = b; }
    }
    return { t, o, lead, pick: pv >= CORE.mark ? pick : -1 };
  }
  // the page helper other pages read, so one pick is shown everywhere: the principal contradiction
  // of the player's realm among the layers that can break an order, or null below the mark
  function corePick() {
    const regs = F && F.r ? F.r.map((r, i) => r[14] ? i : -1).filter(i => i >= 0) : [], c = coreRead(regs);
    return c && c.pick >= 0 ? { layer: c.pick, name: CORE.layers[c.pick][0], tension: c.t[c.pick] } : null;
  }
  function coreSync() {
    const el = $("core"); if (!el) return;
    const mine = F && F.r ? F.r.map((r, i) => r[14] ? i : -1).filter(i => i >= 0) : [];
    const c = !panelOpen || !started || tab === "legends" ? null : tab === "region" ? (sel >= 0 ? coreRead([sel]) : null) : coreRead(mine);
    document.body.classList.toggle("cored", !!c);
    if (!c) { if (!el.hidden) { el.hidden = true; el.dataset.h = ""; } return; }
    const where = tab === "region" ? world.regions[sel].name : "your realm";
    const h = [4, 3, 2, 1, 0].map(k => {
      const st = coreStep(k, c.t[k]), up = coreStep(k, c.o[k]) > st, pc = Math.round(100 * Math.min(1, c.t[k]));
      const said = CORE.layers[k][1] + " In " + where + ": " + pc + "% of the way to its limit" + "." + (up ? " At this pace it reaches the next step within two years." : "") + (k === c.pick ? " Of the three that can end an order, this presses hardest." : "");
      return '<button type="button" data-core="' + k + '" class="t' + st + (up ? " up" : "") + (k === c.pick ? " pr" : "") + '" data-tiphead="' + CORE.layers[k][0] + '" title="' + esc(said) + '" aria-label="' + CORE.layers[k][0] + '"></button>';
    }).join("");
    // (still unless a step, a mark or the place changes: the key leaves the figures out)
    const key = where + "|" + [4, 3, 2, 1, 0].map(k => coreStep(k, c.t[k]) + (coreStep(k, c.o[k]) > coreStep(k, c.t[k]) ? "u" : "") + (k === c.pick ? "p" : "") + Math.round(100 * Math.min(1, c.t[k]))).join(",");
    if (el.dataset.h !== key) { el.dataset.h = key; el.innerHTML = h; }
    el.hidden = false;
  }
  $("core").onclick = e => { const b = e.target.closest("[data-core]"); if (b && started) openPanel("realm", "overview"); };
  window.strataCore = { pick: corePick, read: coreRead, layers: () => CORE.layers.map(l => l[0]) };
  function openPanel(t, sub) { if (sub) subSel[t] = sub; showTab(t); const p = $("pane-" + t); if (p) p.scrollTop = 0; }
  function closePanel() { panelOpen = false; railSync(); }
  $("rail").onclick = e => {
    const b = e.target.closest("[data-rail]"); if (!b || !started) return;
    if (b.dataset.rail === POL_KEY) {
      // open: the next of the four, round and round; shut: the one last read, or the first
      const have = polHave(); if (!have.length) return;
      const on = railKey(), at = panelOpen && isPol(on) ? have.indexOf(on.slice(6)) : -1;
      openPanel("realm", at >= 0 ? have[(at + 1) % have.length] : have.includes(polLast) ? polLast : have[0]); return;
    }
    if (panelOpen && b.dataset.rail === railKey()) { closePanel(); return; }
    const [t, sub] = b.dataset.rail.split(":"); openPanel(t, sub);
  };
  $("panelclose").onclick = closePanel;
  // the wide page's head keeps clear of the clock, however long the clock's word is
  if (window.ResizeObserver) new ResizeObserver(() => { const w = $("timebox").offsetWidth; if (w) document.querySelector(".frame").style.setProperty("--timew", w + "px"); }).observe($("timebox"));
  $("panelwide").onclick = () => { const k = railKey(), ks = isPol(k) ? POLITICS.map(x => "realm:" + x) : [k], on = wideSet.has(k); for (const x of ks) { if (on) wideSet.delete(x); else wideSet.add(x); } railSync(); };   // (the four of politics go over the map or beside it together, so a walk through them keeps its shape)
  $("paneltabs").onclick = e => { const b = e.target.closest("[data-rail]"); if (!b) return; const [t, sub] = b.dataset.rail.split(":"); openPanel(t, sub); };
  // ---------- the outliner's pins (item 553) ----------
  // Victoria 3's outliner keeps what is under way in sight on the right edge. Here: the wars you
  // are in, the bill on the table, what is being built, and the movements afoot. A row opens its
  // page. Each group folds; folded, it shows its count.
  const pinFold = new Set();
  function renderPins() {
    const el = $("pins"), s = F && F.seat; if (!el) return;
    if (!started || !s || s.over) { if (!el.hidden) el.hidden = true; return; }
    const groups = [], row = (sub, ic, name, fig, col, mark) => '<button type="button" data-alert="' + sub + '">' + (mark || icon(ic)) + '<span class="ins">' + esc(name) + "</span>" + (fig ? "<b" + (col ? ' style="color:var(--' + col + '-t)"' : ' class="fig"') + ">" + esc(fig) + "</b>" : "") + "</button>";
    const wars = (F.wars || []).filter(w => w.mine);
    if (wars.length) groups.push(["war", "War", wars.length, wars.map(w => { const them = (w.mine > 0 ? w.b : w.a)[0], f = Math.round(w.score * w.mine * 100); const wl = w.sup ? [w.sup[0][0], w.sup[1][0]] : null; return row("war", "war", F.pn[them], (f > 0 ? "+" : "") + f, f >= 0 ? "perf-up" : "perf-down") + (wl ? '<span class="pinwill" title="' + esc("Will to fight: yours " + wl[0] + ", theirs " + wl[1]) + '"><i style="width:' + wl[0] / 2 + '%"></i><u style="width:' + wl[1] / 2 + '%"></u></span>' : ""); })]);
    if (s.bill) { const l = s.laws.find(x => x[0] === s.bill.law); if (l) groups.push(["laws", "Bill", 1, [row("laws", "laws", l[1], (s.bill.progress < 0 ? "−" : "") + Math.abs(Math.round(Math.min(1, s.bill.progress) * 100)) + "%" + (billCourse(s.bill).now < 0 ? " ↓" : ""))]]); }
    const sites = (F.build && F.build.sites) || [];
    // (item 1090) orders of one building in one region share a row: five farms read "×5", with the furthest one's months
    if (sites.length) {
      const same = new Map(); for (const x of sites) { const k = x[0] + ":" + x[1], g = same.get(k); if (g) g.n++; else same.set(k, { x, n: 1 }); }
      const rows = [...same.values()];
      groups.push(["build", "Construction", sites.length, rows.slice(0, 4).map(({ x, n }) => row("build", "tools", world.buildings[x[1]][0] + (n > 1 ? " ×" + n : "") + ", " + world.regions[x[0]].name, x[2].toFixed(1) + "/" + x[3], "", typeof worksPlate === "function" ? worksPlate(world.buildings[x[1]][0]) : "")).concat(rows.length > 4 ? ['<button type="button" data-alert="build"><span>' + rows.slice(4).reduce((t, r) => t + r.n, 0) + " more</span></button>"] : [])]);
    }
    const cs = (s.causes || []).slice().sort((a, b) => b[5] - a[5]);
    if (cs.length) groups.push(["causes", "Movements", cs.length, cs.slice(0, 4).map(c => row("causes", "causes", c[3], RUNGS[c[5]], RUNG_COL[c[5]])).concat(cs.length > 4 ? ['<button type="button" data-alert="causes"><span>' + (cs.length - 4) + " more</span></button>"] : [])]);
    const h = groups.map(([id, name, n, rows]) => '<section><button type="button" class="ph" data-pinfold="' + id + '" aria-expanded="' + !pinFold.has(id) + '">' + (pinFold.has(id) ? "▸ " : "▾ ") + name + '<b class="fig">' + n + "</b></button>" + (pinFold.has(id) ? "" : rows.join("")) + "</section>").join("");
    if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
    if (el.hidden !== !h) el.hidden = !h;
  }
  $("pins").onclick = e => {
    const f = e.target.closest("[data-pinfold]"); if (f) { const id = f.dataset.pinfold; if (pinFold.has(id)) pinFold.delete(id); else pinFold.add(id); $("pins").dataset.h = ""; renderPins(); return; }
    const b = e.target.closest("[data-alert]"); if (b) { subSel.realm = b.dataset.alert; showTab("realm"); }
  };
  // (the page's own hook for the tutorial and the page tests: open a page by name, or shut it)
  window.strataPanel = { open: openPanel, close: closePanel, isOpen: () => panelOpen, at: railKey };
  // Esc shuts the page, once nothing lies over it (a card, a tooltip, the map's menu); F1 to F9 press the rail's marks in order, F5 left out
  document.addEventListener("keydown", e => {
    if (!started || !$("card").hidden || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    if (e.key === "Escape" && panelOpen && $("modemenu").hidden && !document.querySelector(".tip")) { closePanel(); return; }
    // (item 882) Ghosthermes, 23 Dec: "pressing esc should bring up the mini main menu". With nothing
    // left to shut (no page, no tooltip, no map menu, no tutorial note; a card returned above), Esc
    // opens the menu, which stops the clock; Esc again shuts it, as it shuts any card. The other
    // Esc listeners are not let hear this press, or the card's own would shut the menu as it opens.
    if (e.key === "Escape" && !panelOpen && $("modemenu").hidden && !document.querySelector(".tip") && !(typeof TUT !== "undefined" && TUT.cur) && !e.repeat) { e.stopImmediatePropagation(); e.preventDefault(); menuCard(); return; }
    // (F5 stays the browser's: it loads the page again)
    const f = /^F([1-46-9])$/.exec(e.key); if (f && !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) { const b = $("rail").children[RAIL_F.indexOf(+f[1])]; if (b && !b.hidden) { e.preventDefault(); b.click(); } }
  }, true);

