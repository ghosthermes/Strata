  // ---------- realm pane ----------
  function drawChart() {
    const c = document.getElementById("chart"); if (!c || !F || !F.seat) return;
    const s = F.seat.series, dpr = window.devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
    c.width = w * dpr; c.height = h * dpr; const x = c.getContext("2d"); x.scale(dpr, dpr);
    x.fillStyle = C("deep"); x.fillRect(0, 0, w, h);
    if (s.length < 2) { x.fillStyle = C("dim"); x.font = "italic 14px " + C("font-editorial"); x.fillText("The line starts when the year turns.", 10, h / 2); return; }
    const vs = s.map(p => p[1]), lo = Math.min(...vs), top = Math.max(...vs);
    // the next aim is drawn when it is within reach of the picture: no further above the line than the line's own range, half again
    const A = F.seat.aims, nextAim = A ? A.at.find((t, k) => A.got[k] < 0) : undefined, shown = nextAim !== undefined && nextAim <= top + Math.max((top - lo) * 1.5, top * 0.15);
    const hi = shown ? Math.max(top, nextAim) : top, span = (hi - lo) || 1;
    const pl = 44, pr = 8, pt = 8, pb = 16;
    const X0 = s[0][0], X1 = s[s.length - 1][0];
    const px = yv => pl + (yv - X0) / Math.max(1, X1 - X0) * (w - pl - pr);
    const py = v => pt + (1 - (v - lo) / span) * (h - pt - pb);
    x.strokeStyle = C("line"); x.lineWidth = 1;
    [lo, (lo + hi) / 2, hi].forEach(v => { x.beginPath(); x.moveTo(pl, py(v)); x.lineTo(w - pr, py(v)); x.stroke(); });
    x.fillStyle = C("dim"); x.font = "11px " + C("mono"); x.textAlign = "right";
    [lo, hi].forEach(v => x.fillText(Math.round(v), pl - 6, py(v) + 4));
    x.textAlign = "left"; x.fillText("Y " + X0, pl, h - 3); x.textAlign = "right"; x.fillText("Y " + X1, w - pr, h - 3);
    x.beginPath(); s.forEach((p, i) => i ? x.lineTo(px(p[0]), py(p[1])) : x.moveTo(px(p[0]), py(p[1])));
    x.lineTo(px(X1), h - pb); x.lineTo(px(X0), h - pb); x.closePath(); x.globalAlpha = 0.18; x.fillStyle = C("green"); x.fill(); x.globalAlpha = 1;
    x.beginPath(); s.forEach((p, i) => i ? x.lineTo(px(p[0]), py(p[1])) : x.moveTo(px(p[0]), py(p[1])));
    x.strokeStyle = C("green"); x.lineWidth = 2; x.stroke();
    const last = s[s.length - 1]; x.fillStyle = C("green"); x.beginPath(); x.arc(px(last[0]), py(last[1]), 3.5, 0, 7); x.fill();
    if (shown) { x.setLineDash([5, 4]); x.strokeStyle = C("yellow"); x.lineWidth = 1; x.beginPath(); x.moveTo(pl, py(nextAim)); x.lineTo(w - pr, py(nextAim)); x.stroke(); x.setLineDash([]); x.fillStyle = C("yellow"); x.textAlign = "right"; x.fillText("aim " + Math.round(nextAim), w - pr - 4, py(nextAim) + (py(nextAim) < 20 ? 12 : -4)); }
  }
  // ---------- the aims of this reign, and the ledger history keeps ----------
  function aimsHTML(s, cur) {
    const A = s.aims, L = s.legacy || [0, 0, 0];
    let h = "";
    if (A) {
      const next = A.got.findIndex(g => g < 0);
      h += '<div class="aims">' + A.at.map((t, k) => '<div class="aim' + (A.got[k] >= 0 ? " got" : k === next ? " next" : "") + '"><b>' + (A.got[k] >= 0 ? "✓ " : "") + esc(A.names[k]) + "</b><span>" + Math.round(t).toLocaleString() + (A.got[k] >= 0 ? " · year " + A.got[k] : k === next ? " · " + Math.max(0, Math.round(t - cur)).toLocaleString() + " to go" : "") + '</span><i style="width:' + (A.got[k] >= 0 ? 100 : Math.max(0, Math.min(100, 100 * (cur - A.first) / Math.max(1e-9, t - A.first)))).toFixed(0) + '%"></i></div>').join("") + "</div>" +
        '<div class="muted">' + rich("The aims of this reign: your line against the " + Math.round(A.first).toLocaleString() + " it was handed. Each one reached is written into your legacy.") + "</div>";
    } else h += '<div class="muted">' + rich("The aims of this reign are set when the year first turns.") + "</div>";
    h += '<div class="ledger"><span>' + tt("legacy", "Legacy") + " <b>" + signed(L[2]) + '</b></span><span class="muted">' + rich("the rulers' account " + Math.round(L[0]).toLocaleString() + " · the toll on the ruled " + Math.round(L[1]).toLocaleString()) + "</span></div>";
    return h;
  }
  // ---------- a window on one figure ----------
  // Raven: a tap on hunger or unrest should land on that figure, not on the top of a page, and
  // a window can offer the situations around it to step through. So: what makes the figure,
  // where it is worst, what is going on that bears on it, and what can be done, each a way on.
  const FIGWIN = { hunger: [15, "Hunger"], unrest: [4, "Unrest"] };
  let figRan = false;
  function closeFig(resume) { const c = $("card"); if (!c.querySelector(".figwin")) return; c.hidden = true; c.innerHTML = ""; if (resume && figRan) play(); figRan = false; }
  // a button for each lever, leading to the page it lives on
  // after a link to a lever: bring it into view and mark it for a moment
  function leverFocus(name) { if (!name) return; setTimeout(() => { const el = [...document.querySelectorAll("#pane-realm [data-lever]")].find(x => x.dataset.lever === name); if (!el) return; el.scrollIntoView({ block: "center" }); el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1600); }, 30); }
  const goLever = name => ['data-sub-go="' + leverHome(name) + '" data-lever-go="' + esc(name) + '"', name];
  const leverLinks = s => s.levers.map(l => '<button data-sub-go="' + leverHome(l[0]) + '" data-lever-go="' + esc(l[0]) + '">' + esc(l[0]) + "</button>").join("");
  function figCard(key) {
    const c = $("card"), s = F.seat, up = !c.hidden && !!c.querySelector(".figwin");
    if (!c.hidden && !up) return;                       // another card has the floor
    if (!up) { figRan = !!timer; pause(); }
    const [k, title] = FIGWIN[key], g = G[key], idx = realmIdx(), pop = idx.reduce((a, i) => a + F.r[i][2], 0) || 1, all = idx.reduce((a, i) => a + F.r[i][k] * F.r[i][2], 0) / pop;
    const worst = idx.map(i => [i, F.r[i][k]]).sort((a, b) => b[1] - a[1]), w0 = worst.length ? worst[0][0] : s.region, wn = esc(world.regions[w0].name);
    const why = whyOf(key).filter(r => r[1] !== undefined && !/^in all/.test(r[0]));
    const sit = [];
    if (s.pending && s.pending.answer < 0) sit.push("<b>A question waits for you:</b> " + esc(s.pending.title) + '. <button class="linkish" data-figdo="question">Open it</button>');
    if (key === "hunger") {
      const m = (s.market || [])[GRAIN()];
      if (m) sit.push(rich("Grain in store for " + m[6].toFixed(1) + " months." + (m[3] > 0.05 ? " " + pct(m[3]) + " of the grain wanted is not to be had." : "")) + ' <button class="linkish" data-sub-go="market">Market</button>');
    }
    const cs = (s.causes || []).filter(x => key === "unrest" || x[1] === 0).sort((a, b) => b[5] - a[5] || b[6] - a[6]);
    for (const x of cs.slice(0, 4)) sit.push('<button class="linkish" data-ev="cause:' + x[1] + "/" + x[2] + '"><b>' + esc(x[3]) + '</b></button> <span class="chip" style="background:var(--' + RUNG_COL[x[5]] + ')">' + RUNGS[x[5]] + '</span> in <button class="linkish" data-goto="' + x[2] + '">' + esc(world.regions[x[2]].name) + "</button>");
    if (cs.length) sit.push((cs.length > 4 ? cs.length - 4 + " more. " : "") + '<button class="linkish" data-sub-go="causes">All causes</button>');
    if (key === "unrest") for (const a of alertsNow().filter(a => /Crisis|rising/.test(a[1]))) sit.push('<b style="color:var(--' + a[0] + ')">' + esc(a[1]) + '.</b> <button class="linkish" data-sub-go="' + a[2] + '">See why</button>');
    if (s.bill) { const l = s.laws.find(x => x[0] === s.bill.law); sit.push(rich("On the table: " + (s.bill.repeal ? "the repeal of the " : "the ") + (l ? l[1] : "bill") + ".") + ' <button class="linkish" data-sub-go="laws">Laws</button>'); }
    const act = (n, label) => '<button data-figact="' + n + "," + w0 + '"' + (s.funds < world.acts[n][1] ? " disabled" : "") + ' title="' + esc(world.acts[n][3]) + '">' + label + " " + wn + " · " + world.acts[n][1] + "</button>";
    const can = key === "hunger"
      ? act(0, "Send grain to") + '<button data-goto="' + w0 + '" data-gosub="buildings">Build farms in ' + wn + "</button>" + leverLinks(s) + '<button data-sub-go="market">Market</button>'
      : act(2, "Hear petitions in") + act(1, "Garrison") + leverLinks(s) + '<button data-sub-go="causes">Causes</button><button data-sub-go="laws">Laws</button>';
    c.hidden = false; c.classList.remove("start");
    c.innerHTML = '<div class="figwin" data-fig="' + key + '"><h2>' + title + " <b>" + pct(all) + "</b></h2><div>" + rich(g ? g[1] : "") + "</div>" +
      (why.length ? '<div><h3>What makes it, in points</h3><div class="live">' + why.map(([nm, v, tone]) => "<div><span>" + esc(nm) + '</span><b class="' + (tone || "") + '">' + esc(v) + "</b></div>").join("") + "</div></div>" : "") +
      '<div><h3>Where it is worst</h3><div class="live">' + worst.slice(0, 5).map(([i, v]) => '<div><button class="linkish" data-goto="' + i + '">' + esc(world.regions[i].name) + "</button><b>" + pct(v) + "</b></div>").join("") + "</div></div>" +
      (sit.length ? '<div><h3>What is going on</h3><div class="sit">' + sit.map(x => "<div>" + x + "</div>").join("") + "</div></div>" : "") +
      '<div><h3>What you can do</h3><div class="row">' + can + "</div>" + (key === "hunger" ? decsHTML(s, "all", /land \+|tribute −|wages \+/, true) : decsHTML(s, "rule", /unrest −/)) + '<div class="muted">' + rich(key === "hunger" ? "Grain feeds people now and does nothing about why they were hungry. What your levers take and what the market cannot supply are the lasting causes." : "Listening cools tempers, troops silence them for a season. What makes the anger is above: answer that with levers, laws and what the causes ask.") + "</div></div>" +
      '<div class="row"><button id="figclose" aria-pressed="true">Close</button></div></div>';
  }
  // ---------- event windows: a trouble that is brewing, opened up ----------
  // Crusader Kings' event window with Victoria 3's journal behind it: who is behind it, how it
  // came to this, how long there is, and what can be done, each choice with its price and what
  // follows. Only choices that bear on this trouble are offered here.
  const EV_HELPS = { cause: /unrest −|organisation −|clarity −/, strain: /unrest −|tribute −|wages \+|cadre privilege −/, war: /militia \+/ };
  function actBtns(reg, ks) {
    const s = F.seat, waits = F.sel && F.sel.i === reg ? F.sel.acts || [] : [];
    return ks.map(k => {
      const [name, cost, rest, fx, help] = world.acts[k], w = waits[k] || 0, poor = s.funds < cost;
      return '<button data-figact="' + k + "," + reg + '"' + (w > 0 || poor ? " disabled" : "") + ' title="' + esc(help) + '"><span>' + esc(name + " in " + world.regions[reg].name) + "</span>" + fxHTML(fx.split(", ")) + "<small>" + (w > 0 ? "ready again in " + w + (w === 1 ? " month" : " months") : poor ? "costs " + cost + " · treasury too low" : (cost > 0 ? "costs " + cost : "free") + " · then rests " + rest + " months") + "</small></button>";
    }).join("");
  }
  function eventCard(key) {
    const c = $("card"), s = F.seat, up = !c.hidden && !!c.querySelector(".figwin");
    if (!s || s.over || !started || (!c.hidden && !up)) return;
    const kind = key.slice(0, key.indexOf(":")), id = key.slice(kind.length + 1);
    let t = threads[key];
    if (!t && kind === "strain" && world.regions[+id]) t = { key, beats: [], title: +id === s.region ? "Strain in the capital" : "Strain in " + world.regions[+id].name, reg: +id, face: null };
    if (!t && kind === "cause") { const [ck, cr] = id.split("/").map(Number), x = (s.causes || []).find(x => x[1] === ck && x[2] === cr); if (x) t = { key, beats: [], title: x[3], reg: cr, face: x[17] }; }
    if (!t) return;
    if (!up) { figRan = !!timer; pause(); }
    const reg = t.reg, mine = reg >= 0 && !!(F.r[reg] && F.r[reg][14]), rn = reg >= 0 && world.regions[reg] ? world.regions[reg].name : "";
    // the place it is happening is the place selected, so the map shows it and its acts are known
    if (mine && kind !== "war" && sel !== reg) { sel = reg; X.frame_json(sel); F.sel = read().sel; drawMap(); }
    const chip = (txt, col) => '<span class="chip" style="background:var(--' + col + ')">' + txt + "</span>";
    let clock = "", body = "", can = "", links = "", wmode = "";
    if (kind === "cause") {
      const [ck, cr] = id.split("/").map(Number), cs = (s.causes || []).filter(x => x[1] === ck && x[2] === cr).sort((a, b) => b[5] - a[5]);
      if (cs.length) {
        const x = cs[0], rung = x[5];
        clock = chip(RUNGS[rung], RUNG_COL[rung]) + "<span>" + esc(rung === 0 ? "Next: a strike, if the petition goes unanswered." : rung === 1 ? (x[18] ? "Next: a rising, within months." : "Next: a rising, if the strike gathers strength. Unanswered for a year, it is spent: the strikers go back, poorer and better organised, and it is a petition again.") : "It has risen. It burns out, or it wins.") + "</span>";
        body = cs.map(x => causeCard(x, s, !!t.face)).join("");
      } else clock = chip("Quiet", "green") + "<span>Nobody is organised around this now.</span>";
      if (mine && cs.length) can = actBtns(reg, [2, 1]);
      { const sib = (s.causes || []).filter(x => x[1] === ck).length; links = '<button data-sub-go="causes">' + esc(WIDE.has(ck) ? (MOVE_NAME[ck] || "The movement") + ": " + (sib > 1 ? "all " + sib + " chapters" : "its one chapter") : "All movements and causes") + "</button>"; }
    } else if (kind === "strain") {
      const x = (F.risks || []).find(r => r[0] === reg);
      if (x && mine) {
        body = riskHTML(s, reg);
        can = actBtns(reg, F.r[reg][15] > 0.2 ? [0, 2, 1] : [2, 1]);
      } else clock = chip("Quiet", "green") + "<span>" + esc(mine ? "The pressure has eased." : rn + " is no longer yours.") + "</span>";
      links = leverLinks(s) + (mine ? '<button data-goto="' + reg + '">Open ' + esc(rn) + "</button>" : "");
    } else if (kind === "war") {
      const q = +id; if (polMode(q) >= 0) wmode = polMode(q);   // the neighbour's own order (slice 5)
      const th = (F.threat || []).find(x => x[0] === q), at = (F.wars || []).find(w => w.mine && w.a.concat(w.b).includes(q)), nm = F.pn[q] || "neighbour";
      clock = at ? chip("At war", "red") + "<span>" + esc("Since year " + at.since + ": " + warAge(at.age) + ".") + "</span>"
        : th && th[2] >= 0.85 ? chip(th[1] > 0 ? "Threat" : "Watchful", th[1] > 0 ? "red" : "orange") + "<span>" + esc(th[2].toFixed(1) + " times your strength in arms." + (th[1] > 0 ? " About " + Math.max(1, Math.round(th[1] * 100)) + " chances in 100 of a declaration in the next five years." : "")) + "</span>"
        : chip("Quiet", "green") + "<span>" + esc("The " + nm + " does not outmatch you now.") + "</span>";
      const arm = s.levers.find(l => /Retainers|Security/.test(l[0]));
      const ag = (world.goods || []).indexOf("arms"), ab = ag >= 0 && world.buildings[ag] ? world.buildings[ag][0] : "";
      const wi = (F.wars || []).findIndex(w => w.mine && w.a.concat(w.b).includes(q));
      if (wi >= 0) body = warCard(F.wars[wi], wi, s);
      clock += qm("Strength in arms", "People, the arms they hold, the tools behind them and the armed men you keep. A realm that makes war strikes the neighbours it outmatches, so the answer to a threat is to stop being outmatched, or to find the war first.");
      links = (ab && !at ? '<button data-sub-go="build" data-open-dk="bld' + ag + '">Build: ' + esc(ab) + "</button>" : "") + (arm ? "<button " + goLever(arm[0])[0] + ">" + esc(arm[0]) + "</button>" : "") + '<button data-sub-go="war">Open the War tab</button>';
    } else {
      const asked = s.pending && s.pending.answer < 0 && key.startsWith("dil:" + s.pending.title + "/");
      clock = asked ? chip("Asked", "red") + "<span>It is waiting for your answer.</span>" : chip("Gathering", "yellow") + "<span>Not yet asked. When it comes to a head the clock stops and it is put to you.</span>";
      if (asked) links = '<button data-figdo="question">Open the question</button>';
    }
    const decs = EV_HELPS[kind] ? decBtns(s, "all", EV_HELPS[kind], true) : "";
    const bs = t.beats, story = bs.length ? '<div class="runup"><h3>The story so far</h3>' + bs.slice(-5).map((b, k, a) => "<div><b" + (k === a.length - 1 ? ' class="now"' : "") + ">Y " + b[0] + "</b> " + rich(b[2]) + "</div>").join("") + "</div>" : "";
    const kick = { cause: "A cause", strain: "Strain", war: kind === "war" && body ? "A war" : "A neighbour in arms", dil: "A question gathering" }[kind] || "Brewing";
    c.hidden = false; c.classList.remove("start");
    c.innerHTML = '<div class="figwin evwin" data-ev="' + esc(key) + '"' + (wmode !== "" ? ' data-mode="' + wmode + '"' : "") + '><h3>' + kick + (rn && kind !== "war" ? " in " + esc(rn) : "") + " · year " + F.y + "</h3><h2>" + esc(t.title) + "</h2>" +
      whoHTML(t.face, kind === "cause" ? "leads it." : kind === "war" ? "is behind it." : "stands in the middle of it.", true) +
      (clock ? '<div class="clock">' + clock + "</div>" : "") + (kind === "strain" || kind === "war" ? body + story : story + body) +
      (can || decs || links ? "<div><h3>" + (body && kind === "cause" ? "What else you can do" : "What you can do") + qm("What you can do here", "An act is aimed at this one region, paid at once, and rests some months there. A decision is carried out across your whole realm tomorrow and rests for years. On each, aqua eases a pressure and red feeds one: most do both.") + "</h3>" + (can || decs ? '<div class="decs">' + can + decs + "</div>" : "") + (links ? '<div class="row">' + links + "</div>" : "") + "</div>" : "") +
      '<div class="row"><button id="figclose" aria-pressed="true">Close</button></div></div>';
  }
  $("card").addEventListener("click", e => {
    const c = $("card"), fw = c.querySelector(".figwin"); if (!fw) return;
    if (e.target === c || e.target.closest("#figclose, .xclose")) { closeFig(true); return; }
    if (fw.dataset.ev) {
      // a war ended from its own window closes the window: the peace is the last word
      const q = fw.dataset.ev.startsWith("war:") ? +fw.dataset.ev.slice(4) : -1, atWar = () => q >= 0 && (F.wars || []).some(w => w.mine && w.a.concat(w.b).includes(q)), was = atWar();
      if (warClick(e)) { if (was && !atWar()) { closeFig(true); toast("<b>Peace</b> with the " + esc(F.pn[q]) + ". " + fxHTML(["unrest −6"]), "ok"); } else eventCard(fw.dataset.ev); return; }
    }
    const a = e.target.closest("[data-figact]");
    if (a && !a.disabled) { const [n, reg] = a.dataset.figact.split(",").map(Number); if (X.act(n, reg)) { toast("<b>" + esc(world.acts[n][0]) + "</b> in " + esc(world.regions[reg].name) + ": " + esc(world.acts[n][3]), "ok"); if (fw.dataset.ev && threads[fw.dataset.ev]) beat(fw.dataset.ev, "You " + ["sent grain to", "garrisoned", "heard petitions in", "sold the stores of"][n] + " " + world.regions[reg].name + ".", {}); pull(); render(); if (fw.dataset.ev) eventCard(fw.dataset.ev); else figCard(fw.dataset.fig); } else toast("That cannot be done there right now: it was done lately, or the treasury is short.", "warn"); return; }
    if (e.target.closest('[data-figdo="question"]')) { c.innerHTML = ""; figRan = false; dilemmaCard(); return; }
    const cb = e.target.closest("[data-cause]");
    if (cb && !cb.disabled) { const [id, what] = cb.dataset.cause.split(",").map(Number); if (answerCause(id, what) && fw.dataset.ev) eventCard(fw.dataset.ev); return; }
    const evb = e.target.closest("button[data-ev]"); if (evb) { eventCard(evb.dataset.ev); return; }
    const lo = e.target.closest("[data-lawopen]"); if (lo) { lawCard(+lo.dataset.lawopen); return; }
    if (fw.classList.contains("councilwin")) {
      const st = e.target.closest(".steps button");
      if (st && !st.disabled) { const k = +st.dataset.k, l = F.seat.levers[k], v = stepVals(l[1], l[2], l[5])[+st.dataset.j]; X.set_lever(k, v); l[3] = v; pull(); render(); councilsCard(); return; }
    }
    if (fw.dataset.lawwin !== undefined) {
      const li = +fw.dataset.lawwin, lw = e.target.closest("[data-law]"), rp = e.target.closest("[data-repeal]");
      const did = lw && !lw.disabled ? X.propose(+lw.dataset.law) : rp && !rp.disabled ? X.propose_repeal(+rp.dataset.repeal) : e.target.id === "pushbill" && !e.target.disabled ? X.push_bill() : e.target.id === "dropbill" ? X.withdraw_bill() : null;
      if (did !== null) { if (did) { pull(); render(); lawCard(li); } return; }
    }
    // a way on: the window closes and the page it points to opens
    const sg = e.target.closest("[data-sub-go]"), gt = e.target.closest("[data-goto]");
    if (sg || gt) {
      c.hidden = true; c.innerHTML = ""; figRan = false;
      if (sg) { if (sg.dataset.openDk) openDet.add(sg.dataset.openDk); subSel.realm = sg.dataset.subGo; showTab("realm"); leverFocus(sg.dataset.leverGo); }
      else { sel = +gt.dataset.goto; X.frame_json(sel); F.sel = read().sel; subSel.region = gt.dataset.gosub || "overview"; showTab("region"); drawMap(); }
    }
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") closeFig(true);
    if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches('.th[data-ev]')) { e.preventDefault(); eventCard(e.target.dataset.ev); }
  });
  // ---------- alerts: what needs you now, wherever you are looking ----------
  function alertsNow() {
    const s = F.seat, out = [];
    if (!s || s.over || !started) return out;
    const cap = (F.risks || []).find(x => x[0] === s.region);
    if (cap && cap[2] > 0 && !(cap[5] > 0)) out.push(["red", "Crisis can break", "overview"]);
    const rises = (F.risks || []).filter(x => x[0] !== s.region && x[2] > 0 && !(x[5] > 0)).length;
    if (rises) out.push(["orange", rises + " province" + (rises === 1 ? "" : "s") + " near rising", "overview"]);
    const top = (s.causes || []).reduce((a, c) => Math.max(a, c[5]), 0), nTop = (s.causes || []).filter(c => c[5] === top).length;
    if (top >= 1) out.push([top === 2 ? "red" : "orange", nTop + (top === 2 ? " rising" : " strike") + (nTop === 1 ? "" : "s"), "causes"]);
    if (s.bill && !s.bill.pushed && s.funds >= 60) out.push(["yellow", "Bill can be pushed", "laws"]);
    const lost = Math.max(0, ...(F.wars || []).filter(w => w.mine).map(w => -w.score * w.mine));
    if (lost > 0.3) out.push(["red", "War going badly", "war"]);
    if ((F.wars || []).some(w => w.mine && w.offer)) out.push(["yellow", "A letter: peace offered", "war"]);
    if ((F.wars || []).some(w => w.mine) && s.funds <= 0) out.push(["red", "Soldiers unpaid", "budget"]);
    const rk = (F.remk || []).filter(k => k[1] >= 0);
    if (rk.some(k => !k[3])) out.push(["red", "Remaking stalled: treasury empty", "budget"]);
    else if (rk.length && remakeDrain(remkWeek(), rk.length).some(x => !x[1])) out.push(["orange", "Remaking drains the treasury", "budget"]);
    const tot = realmTotals();
    if (tot.hunger >= 0.4) out.push(["orange", "Hunger " + pct(tot.hunger), "overview"]);
    if (tot.unrest >= 0.45) out.push([tot.unrest >= 0.65 ? "red" : "orange", "Unrest " + pct(tot.unrest), "overview"]);
    if ((s.overhang || 0) >= 0.6) out.push([s.overhang >= 0.9 ? "red" : "orange", "Unsold goods " + pct(s.overhang), leverHome(s.levers[0][0])]);
    const short = (s.market || []).map((m, g) => [m[3], g]).filter(x => x[0] > 0.25).sort((a, b) => b[0] - a[0])[0];
    if (short) out.push(["orange", (world.goods ? world.goods[short[1]] : "A good") + " short", "market"]);
    return out;
  }
  function renderAlerts() {
    const el = $("alerts"); if (!el) return;
    const a = alertsNow();
    // (one line, always there: an alarm arriving or clearing never moves the tabs or the page,
    // item 388; an empty bar keeps its height with a blank stand-in)
    el.hidden = !started;
    el.innerHTML = a.length ? a.map(([col, text, sub]) => '<button data-alert="' + sub + '" style="border-color:var(--' + col + ");color:var(--" + col + ')">' + esc(text) + "</button>").join("") : '<button aria-hidden="true" tabindex="-1" style="visibility:hidden">·</button>';
  }
  // ---------- the classes of the realm ----------
  const ROLE_OF = [0, 2, 1, 0, 1, 2, 3, 2, 0, 0], ROLE_NAME = ["rules", "middle", "works", "unwaged"], ROLE_COL = ["class-0", "class-1", "class-2", "class-3"];
  // Victoria 3's population panel: a card for each class, uppermost first. A face, how many
  // they are, what they live on, how far they can act, which laws they stand for, and what
  // they are doing about it.
  const LEAN = [["atomised", "lean-0"], ["aware", "lean-1"], ["turned to reaction", "lean-2"], ["a vanguard", "lean-3"]];
  const classFace = k => '<img class="face big" alt="" src="' + faceURL(["The " + CLASSES[k], k, 0, 0, CLASSES[k], Math.floor(nowYear() / 5) * 5 - 36, -1, F.seat ? F.seat.region : -1], nowYear()) + '">';
  // What a head of the class goes short of (item 276): grain, fuel, cloth, after what its
  // income buys at the stalls and what the stalls lack.
  function shortRow(short) {
    if (!short) return "";
    const names = [0, 1, 3].map(g => world.goods[g]), bad = short.map((x, j) => [x, names[j]]).filter(([x]) => x >= 0.05);
    return '<div class="strow"><span>goes short of</span><b style="color:var(--' + (bad.length ? (Math.max(...short) >= 0.3 ? "red" : "orange") : "green") + ')">' + (bad.length ? bad.map(([x, nm]) => esc(nm) + " " + pct(x)).join(", ") : "nothing") + '</b><span class="muted">' + esc("of its grain, fuel and cloth") + "</span></div>";
  }
  function classesHTML(s) {
    const cs = (F.cls || []).slice().sort((a, b) => ROLE_OF[a[0]] - ROLE_OF[b[0]] || b[1] - a[1]); if (!cs.length) return "";
    const all = cs.reduce((a, c) => a + c[1], 0) || 1, mean = cs.reduce((a, c) => a + c[1] * c[2], 0) / all;
    const wants = k => (world.works || []).filter(w => w[5] === CLASSES[k]).map(w => w[0].toLowerCase());
    return "<div><h3>Classes of your realm" + qm("Classes of your realm", "Who lives in your realm, uppermost first. Lives on: what a head of that class has to live on, where 1.00 is bare subsistence, set against the mean of your realm. Clarity is how far they see who rules them and organisation how far they can act together: the two together are what end reigns. The bar under them is how the class leans. A class is for a law that serves it and against one that does not, and its weight moves the bill.") + '</h3><div class="strata">' +
      cs.map(c => {
        const [k, n, inc, cl, org, , sub, short, pays] = c, r = ROLE_OF[k], best = sub.indexOf(Math.max(...sub)), w = wants(k), nm = CLASSES[k];
        const side = (s.clout || []).findIndex(x => x[0] === k), ck = side >= 0 ? s.clout[side] : null;
        const sol = inc < 1 ? ["below subsistence", "red"] : inc < 0.75 * mean ? ["well under the realm's mean", "orange"] : inc <= 1.25 * mean ? ["about the realm's mean", "yellow"] : ["above the realm's mean", "green"];
        const lawBtn = l => '<button class="linkish" data-lawopen="' + l[0] + '">' + (l[7] ? "● " : "") + esc(l[1]) + "</button>";
        const forL = side < 0 ? [] : (s.laws || []).filter(l => l[12] && l[12][side] > 0.25), agL = side < 0 ? [] : (s.laws || []).filter(l => l[12] && l[12][side] < -0.25);
        const mine = (s.causes || []).filter(x => x[12] === nm);
        return '<div class="stratum" style="border-top-color:var(--' + ROLE_COL[r] + ')"><div class="sthead">' + classFace(k) + "<div><b>" + esc(cap1(nm)) + '</b><span><span class="chip" style="background:var(--' + ROLE_COL[r] + (r === 3 ? ");color:var(--fg)" : ")") + '">' + ROLE_NAME[r] + "</span></span><small>" + Math.round(n).toLocaleString() + " people · " + (n / all < 0.005 ? "under 1%" : pct(n / all)) + '</small><div class="gbar" style="width:100%"><i style="width:' + Math.round(n / all * 100) + "%;background:var(--" + ROLE_COL[r] + ')"></i></div></div></div>' +
          '<div class="strow"><span>lives on</span><b style="color:var(--' + sol[1] + ')">' + inc.toFixed(2) + '</b><span style="color:var(--' + sol[1] + ')">' + sol[0] + "</span></div>" +
          shortRow(short) +
          (pays > 0.005 ? '<div class="strow"><span>' + tt("take", "hands over") + "</span><b>" + pct(pays) + "</b><span>" + rich("of the realm's take") + "</span></div>" : "") +
          (k === 9 ? "<small>" + rich("They live by ground rent and spend it: none of it is ploughed back. The Books page shows what they drew.") + "</small>" : "") +
          '<div class="meters">' + meter(tt("clarity", "clarity"), cl, C("aqua"), cl.toFixed(2)) + meter(tt("organisation", "organisation"), org, C("aqua"), org.toFixed(2)) + "</div>" +
          '<div class="lean">' + sub.map((x, q) => x > 0.005 ? '<i style="flex:' + x.toFixed(3) + ";background:var(--" + LEAN[q][1] + ')" title="' + esc(LEAN[q][0] + " " + pct(x)) + '"></i>' : "").join("") + "</div>" +
          "<small>" + rich("Mostly " + LEAN[best][0] + " (" + pct(sub[best]) + ")" + (sub[3] >= 0.1 && best !== 3 ? ", with a vanguard of " + pct(sub[3]) : "") + "." + (ck ? " Clout " + pct(ck[1]) + (ck[1] < 0.05 ? ", marginal: its view on a bill is not counted" : "") + ". Reads laws through " + creedName(ck[4]) + (ck[5] >= 0 && ck[5] !== ck[4] ? ", and, as far as it does not see who rules it, " + creedName(ck[5]) : "") + "." : "")) + "</small>" +
          (forL.length ? '<small><span class="good">for</span> ' + forL.map(lawBtn).join(", ") + "</small>" : "") +
          (agL.length ? '<small><span class="bad">against</span> ' + agL.map(lawBtn).join(", ") + "</small>" : "") +
          (mine.length ? "<small>" + (mine.length === 1 ? "A cause of theirs: " : "Causes of theirs: ") + mine.map(x => '<button class="linkish" data-ev="cause:' + x[1] + "/" + x[2] + '">' + esc(x[3]) + '</button> <span class="chip" style="background:var(--' + RUNG_COL[x[5]] + ')">' + RUNGS[x[5]] + "</span>").join(", ") + "</small>" : "") +
          (w.length ? "<small>" + rich("Wants built: " + w.join(", ") + ".") + "</small>" : "") + "</div>";
      }).join("") + "</div></div>";
  }
  // ---------- a reign, summed up ----------
  function reignSum(r) {
    const [mode, from, to, peak, a, b, built, laws, wars, spent, aims, account, toll, blows] = r; if (!a || !b) return "";
    if (!(b[1] > 0)) return '<div class="reignsum"><h3>' + ["The lords", "Capital", "The councils", "The Directorate", "No one"][mode] + ", from year " + from + '</h3><div class="muted">' + rich("This reign has only just begun.") + "</div></div>";
    const years = (to < 0 ? F.y : to) - from, ch = (x, y, f) => f(x) + (f(x) === f(y) ? "" : " → " + f(y)), int = x => Math.round(x).toLocaleString();
    const name = wars >= 2 && b[0] > a[0] ? "the Conqueror" : wars >= 2 ? "the Warlike" : built >= 5 ? "the Builder" : laws >= 3 ? "the Lawgiver" : b[3] >= 0.5 ? "the Hungry Years" : b[2] > a[2] * 1.5 ? "the Years of Plenty" : years < 10 ? "the Brief" : b[0] < a[0] ? "the Shrinking" : years >= 40 ? "the Long Peace" : "the Quiet Years";
    const rows = [["Years", years], ["Regions", ch(a[0], b[0], int)], ["People", ch(a[1], b[1], int)], ["Tools a head", ch(a[2], b[2], x => x.toFixed(1))], ["Hunger", ch(a[3], b[3], pct)], ["Unrest", ch(a[4], b[4], pct)], ["Best line", int(peak)], ["Works finished", built], ["Laws enacted", laws], ["Wars declared", wars], ["Treasury paid out", int(spent)], ["Aims reached", aims + " of 3"], ["Blows taken", blows], ["The rulers' account", int(account)], ["The toll on the ruled", "−" + int(toll)], [tt("legacy", "Legacy") + " of this reign", "<b>" + signed(account - toll) + "</b>"]];
    return '<div class="reignsum"><h3>' + ["The lords", "Capital", "The councils", "The Directorate", "No one"][mode] + ", year " + from + (to < 0 ? " to now" : " to " + to) + " · remembered as " + name + '</h3><table class="goods">' + rows.map(x => "<tr><td>" + x[0] + '</td><td class="num">' + x[1] + "</td></tr>").join("") + "</table></div>";
  }
  // ---------- rupture risk: how close the break is, and what feeds it ----------
  function riskHTML(s, reg) {
    const cap = reg === undefined || reg === s.region, bare = reg !== undefined, R = F.risks || [], c = R.find(x => x[0] === (bare ? reg : s.region));
    if (!c) return "";
    const [ri, near, chance, fall, to, grace, feeds, settling, tri, ahead, lords, councils] = c, name = world.regions[ri].name;
    // (an order that breaks from its contradictions: a limit reached is one turn of the year from a crisis,
    // and capital's class antagonism stands near two thirds of its limit in ordinary years)
    const level = tri ? (grace > 0 ? (near >= 1 ? 1 : 0) : chance > 0 || near >= 1 ? 2 : near >= 0.8 || ahead ? 1 : 0) : grace > 0 ? (near >= 0.6 ? 1 : 0) : chance > 0 ? 2 : near >= 0.6 ? 1 : 0;
    const word = ["Calm", "Tense", "Breaking"][level], col = [C("green"), C("orange"), C("red")][level];
    const top = feeds.filter(f => f[1] >= 0.08).sort((a, b) => b[1] - a[1]).slice(0, 2);
    let t = grace > 0 ? (settling ? "A new order is still settling in at " + name + "." : "The last slump has only just cleared the books in " + name + ".") + (near >= 1 ? " Trouble is gathering behind it." : "")
      : chance >= 1 ? "A crisis is due in " + name + " when this year turns."
      : chance > 0 ? "A crisis can break in " + name + " in any year now: about " + Math.round(chance * 100) + " chances in 100 each year."
      : tri ? (near >= 1 ? "One of the contradictions of the order in " + name + " stands at its limit. If it is still there when this year turns, a crisis breaks." : "The sharpest contradiction of the order in " + name + " stands at " + pct(Math.min(1, near)) + " of its limit. A crisis breaks when one has stood at its limit two years running.")
      : name + " is " + pct(Math.min(1, near)) + " of the way to a crisis.";
    // (the one forecast the engine makes: capital's squeeze, read forward from hiring and wages)
    if (ahead && near < 1) t += " Heading for its limit: " + ahead + ". As hiring and wages are going it gets there in about two years. Nine such warnings in ten have come true within four.";
    if (top.length) t += (tri ? " Nearest their limits: " : " What feeds it most: ") + top.map(f => f[0] + " (" + pct(Math.min(1, f[1])) + ")").join(", then ") + ".";
    // Under lords the balance of class power decides how a crisis ends (0.36, after Brenner).
    if (lords) {
      const [bal, end, bound] = lords;
      t += " " + ["", "If it broke now the lords would tighten their grip: the tribute raised by a twelfth, the villages bound closer, their organisation cut by a quarter, a twentieth of the tools let run down.", "If it broke now the lords would give ground: the tribute lowered by 15 in 100, and the villages half unbound.", "If it broke now the lords would turn landlords and let the land to tenants who farm for the market: the order passes to capital.", "If it broke now the order would give way" + (cap ? "." : ", and " + name + " would leave your realm.")][end] + " The balance of class power here stands at " + bal.toFixed(2) + (bal < 0.5 ? ": the lords and their men are more than twice as strong as those below." : bal < 1 ? ": neither side can win outright." : ": the villages and towns outweigh the lords." + (end === 2 ? " The order holds because the villages are not in want." : ""));
      if (bound >= 0.05) t += " The villages are bound to the soil (" + pct(bound) + "): bound villages take up fewer new tools.";
    } else if (councils) {
      // Under the councils the assemblies against their two rivals decide (0.44, item 328).
      const [asm, caste, market, end, ring] = councils, rival = Math.max(caste, market);
      t += " " + ["If it broke now the assemblies would argue it out, and the councils would hold.", "If it broke now the assemblies would recall their cadre, cutting its organisation by 15 in 100, and the councils would hold.", "If it broke now the cadre would take command: the order passes to a Directorate.", "If it broke now the market would come back: the order passes to capital."][end] +
        " The balance of the councils here: the assemblies weigh " + asm.toFixed(2) + ", the caste " + caste.toFixed(2) + ", the market " + market.toFixed(2) + "." +
        (rival < asm ? (rival >= 0.75 * asm ? " The assemblies still outweigh both, but not by much." : rival < 0.5 * asm && caste > 0 ? " The assemblies are more than twice as strong as either: strong enough to recall a cadre that has begun to live apart." : " The assemblies outweigh both.")
          : end >= 2 ? "" : caste >= market ? " The caste outweighs the assemblies. It takes command only where there is want to administer or a siege to command: the commune is not in want, and the ring stands at " + pct(ring) + " (it needs a half)." : " The market's party outweighs the assemblies. It wins only where the commune is in want, and it is not.");
    } else if (!cap) t += " If it breaks, " + name + " may rise against you and leave your realm.";
    else t += fall < 0.08 ? " If it broke now, your order would almost surely ride it out." : " If it broke now, your order would fall about " + (Math.round(fall * 10) <= 1 ? "once" : Math.round(fall * 10) + " times") + " in 10, most likely to " + ["the lords", "capital", "the councils", "a Directorate", "collapse"][to] + ".";
    const others = bare ? [] : R.filter(x => x[0] !== s.region && x[2] > 0 && !(x[5] > 0)).map(x => world.regions[x[0]].name);
    if (others.length) t += " Provinces where a crisis can break now, and with it a rising: " + others.slice(0, 4).join(", ") + (others.length > 4 ? " and " + (others.length - 4) + " more" : "") + ".";
    return "<div>" + (bare ? "" : "<h3>" + tt("rupture risk", "Rupture risk") + "</h3>") + '<div class="risk" style="border-color:' + col + '"><div class="riskhead"><b style="color:' + col + '">' + word + '</b><div class="meter" style="flex:1"><div class="bar"><i style="width:' + Math.min(100, near * 100) + "%;background:" + col + '"></i></div></div></div><div>' + rich(t) + "</div>" + (bare ? "" : '<div class="row"><button data-ev="strain:' + ri + '">What can be done</button></div>') + "</div></div>";
  }
  // ---------- lever forecast: each setting tried on copies of the game ----------
  // Worked out a setting at a time between frames, so the page never waits on it.
  const FORE_YEARS = 5, FORE_ROLLS = 3; let fore = { key: "", data: null, y: 0 }, foreJob = null;
  function forecasts(s) {
    // asked again when the year turns or a lever moves; with the clock running, an answer is kept for three years
    const key = [seed, s.region, s.mode, s.levers.map(l => l[3]).join(",")].join("|");
    if (fore.key === key && fore.data && (F.y === fore.y || (timer && F.y - fore.y < 3 && F.y >= fore.y))) return fore.data;
    if (foreJob && foreJob.key === key && (foreJob.y === F.y || timer)) return foreJob.data;   // (a running clock does not restart a job in flight)
    const todo = [];
    // one roll of one setting at a time: a short piece of work, then the page gets a turn
    s.levers.forEach((l, k) => { const [, lo, hi, v, , def] = l, cur = stepOf(lo, hi, def, v); stepVals(lo, hi, def).forEach((x, j) => { for (let r = 0; r < FORE_ROLLS; r++) todo.push([k, j, j === cur ? v : x, r]); }); });
    const job = foreJob = { key, y: F.y, data: s.levers.map(() => [null, null, null, null, null]), todo, acc: {} };
    const work = () => {
      if (foreJob !== job) return;
      const next = job.todo.shift();
      if (!next) { fore = { key, data: job.data, y: job.y }; foreJob = null; if (tab === "realm" && LEVER_PAGES.has(subSel.realm)) renderRealm(); return; }
      try {
        RAW.forecast(next[0], next[2], FORE_YEARS, 1, next[3]);
        const one = read(), id = next[0] + ":" + next[1], a = job.acc[id] || (job.acc[id] = { line: 0, unrest: 0, fell: 0, held: 0 });
        if (one.fell) a.fell++; else { a.line += one.line; a.unrest += one.unrest; a.held++; }
        if (next[3] === FORE_ROLLS - 1) { const n = Math.max(1, a.held); job.data[next[0]][next[1]] = { line: a.line / n, unrest: a.unrest / n, fell: a.fell, rolls: FORE_ROLLS }; }
      } catch (e) { foreJob = null; return; }
      setTimeout(work, 8);
    };
    setTimeout(work, 0);
    return job.data;
  }
  function foreHTML(row, cur) {
    if (!row) return "";
    const b = row[cur], sgn = x => (x > 0 ? "+" : "−") + Math.abs(x), falls = f => f.fell ? '<i class="bad">falls ' + f.fell + " in " + f.rolls + "</i>" : "";
    return '<div class="fore">' + row.map((f, j) => {
      if (!f || !b) return "<span><i>…</i><i></i></span>";
      if (f.fell >= f.rolls) return '<span><i class="bad">order falls</i><i class="bad">' + f.fell + " in " + f.rolls + "</i></span>";
      if (j === cur) return "<span><i>as now</i>" + (falls(f) || "<i>line " + Math.round(f.line) + "</i>") + "</span>";
      if (b.fell >= b.rolls) return '<span><i class="good">order holds</i>' + (falls(f) || "<i>line " + Math.round(f.line) + "</i>") + "</span>";
      const dl = Math.round(100 * (f.line - b.line) / Math.max(1e-6, Math.abs(b.line))), du = Math.round(100 * (f.unrest - b.unrest));
      return "<span>" + (dl ? '<i class="' + (dl > 0 ? "good" : "bad") + '">line ' + sgn(dl) + "%</i>" : "<i>line same</i>") + (falls(f) || (du ? '<i class="' + (du < 0 ? "good" : "bad") + '">unrest ' + sgn(du) + "</i>" : "<i>unrest same</i>")) + "</span>";
    }).join("") + "</div>";
  }
  // The books: what came in, what went out, and what is already promised.
  const BOOK_IN = [0, 10, 1, 2, 7], BOOK_OUT = [3, 4, 5, 6, 8, 9];
  function budgetHTML(s) {
    const B = F.book; if (!B) return "";
    const f = x => Math.abs(x) < 0.5 ? '<td class="muted">·</td>' : '<td class="' + (x > 0 ? "good" : "bad") + '">' + (x > 0 ? "+" : "−") + Math.round(Math.abs(x)) + "</td>";
    const sum = (k, ix) => ix.reduce((a, i) => a + (B[k][i] || 0), 0), all = k => B[k].reduce((a, x) => a + x, 0);
    const part = (title, ix) => '<tr class="tot"><td><b>' + title + "</b></td>" + f(sum(0, ix)) + f(sum(1, ix)) + "</tr>" + ix.filter(i => Math.abs(B[0][i]) >= 0.5 || Math.abs(B[1][i]) >= 0.5).map(i => "<tr><td>" + rich(BOOK[i]) + "</td>" + f(B[0][i]) + f(B[1][i]) + "</tr>").join("");
    // what is already promised: the sites on order, and a year of levies and subsidies at today's prices
    const sites = (F.build && F.build.sites) || [], toBuild = sites.reduce((a, [, g, done, months]) => a + world.buildings[g][3] * Math.max(0, months - done), 0);
    const hand = s.hand ? s.hand.reduce((a, [l], g) => a + handYear(g, l, s), 0) : 0, lev = s.hand ? s.hand.reduce((a, [l], g) => a + Math.max(0, handYear(g, l, s)), 0) : 0;
    const take = B[0][0] || 0, year = take + hand, hoard = world.hoard || 300;
    const none = B[0].every(x => Math.abs(x) < 0.5);
    let h = '<div class="book"><h3>' + tt("budget", "The books") + '</h3><div class="readout">' + esc("The treasury holds " + Math.round(s.treasury) + ". " + (none ? "No full year is in the books yet: the realm's take is entered when the year turns." : "Last year " + Math.round(sum(0, BOOK_IN)) + " came in and " + Math.round(-sum(0, BOOK_OUT)) + " went out.")) + "</div>";
    h += '<table class="goods"><tr><th></th><th>last year</th><th>this year so far</th></tr>' + part("Coming in", BOOK_IN) + part("Going out", BOOK_OUT) + '<tr class="tot"><td>in all</td>' + f(all(0)) + f(all(1)) + "</tr></table>";
    h += '<div class="muted" style="margin-top:0.6em">' + rich("What is promised.") + '</div><table class="goods">' +
      "<tr><td>" + rich("the realm's take, if next year is like the last") + "</td>" + f(take) + "</tr>" +
      (lev > 0.5 ? "<tr><td>" + rich("levies on goods, over a year at today's prices") + "</td>" + f(lev) + "</tr>" : "") +
      (hand - lev < -0.5 ? "<tr><td>" + rich("subsidies, over a year at today's prices") + "</td>" + f(hand - lev) + "</tr>" : "") +
      (toBuild > 0.5 ? "<tr><td>" + esc(sites.length + (sites.length === 1 ? " building" : " buildings") + " on order, to finish") + "</td>" + f(-toBuild) + "</tr>" : "") +
      '<tr class="tot"><td>a year from now, about</td><td>' + Math.round(s.treasury + year - toBuild) + "</td></tr></table>";
    h += '<div class="muted" style="margin-top:0.4em">' + rich((s.treasury + year - toBuild < 0 ? "<b>At this pace the treasury runs dry within the year.</b> Sites stand idle and subsidies stop when it does. " : "") + (s.mode !== 0 && s.treasury > hoard ? "You hold more than " + hoard + ": a share of the excess is claimed every year by those around the seat. " : "") + "Levies and subsidies are set good by good on the Market page; buildings are ordered from a region's Buildings page.") + "</div>";
    return h + "</div>" + ownersDrewHTML(s);
  }
  // What the owners of the realm's buildings drew last year (under capital): profit that was
  // not ploughed back to capital, ground rent to the estates. Not the treasury's money: shown
  // beside the books so that who lives off the realm is as plain as what the realm itself takes.
  function ownersDrewHTML(s) {
    const O = F.owners; if (!O || s.mode !== 1) return "";
    const [div, rent, out, landed, held] = O, all = div.reduce((a, x) => a + x, 0); if (!(all > 0.5) || !(out > 0)) return "";
    const of = x => x / out < 0.0005 ? '<td class="muted">·</td>' : '<td class="num">' + (x / out * 100).toFixed(1) + "%</td>", n = x => '<td class="num">' + Math.round(x) + "</td>";
    const row = (name, x, note) => x < 0.5 ? "" : "<tr><td>" + rich(name) + (note ? ' <span class="muted">' + rich(note) + "</span>" : "") + "</td>" + n(x) + of(x) + "</tr>";
    let h = '<div class="book"><h3>' + tt("dividends", "What the owners drew") + qm("What the owners drew", "Under capital, what is made over wages and the realm's take is the owners'. Ground rent comes off first, to the estates of the old order for the land and buildings they still hold. Of the profit that is left, a part is ploughed back into new plant (the Reinvestment lever sets how much) and the rest is drawn by capital and eaten. Rent is never ploughed back: the more of it there is, the less the realm's plant grows. What your own buildings draw is the one line that is yours: it is paid to your treasury, and shows in the books above as dividends.") + "</h3>";
    h += '<div class="readout">' + esc("Last year the owners of your realm's buildings drew " + Math.round(all) + ", " + (all / out * 100).toFixed(1) + "% of all that was made." + (div[0] >= 0.5 ? " What the realm's own buildings drew of it, " + (div[0] / out * 100).toFixed(1) + "%, was paid to your treasury." : "") + (rent >= 0.5 ? " Of all they drew, " + Math.round(rent) + " was ground rent to the estates, which hold " + pct(held[2]) + " of the buildings." + (landed ? "" : " It is too little to keep a class of landlords: it is eaten at capital's table.") : held[2] >= 0.005 ? " No ground rent was paid: the estates hold " + pct(held[2]) + " of the buildings, but it is the land that pays rent, and none of the farms, fuel works or mines are theirs." : " No ground rent was paid: the estates hold nothing here.")) + "</div>";
    h += '<table class="goods"><tr><th></th><th>last year</th><th>of all made</th></tr>' +
      row("capital", div[1], "profit not ploughed back") +
      row("the estates", div[2], "ground rent") +
      row("the realm's own buildings", div[0], "on " + pct(held[0]) + " of the buildings: paid to your treasury") +
      '<tr class="tot"><td>in all</td>' + n(all) + of(all) + "</tr></table>";
    return h + "</div>";
  }
  const BOOK = ["the realm's take", "tariffs", "stores sold", "works and buildings", "acts", "decisions, laws, causes and remaking", "war, reparations and tribute", "levies on goods", "subsidies", "claimed from the hoard", "dividends of the realm's own buildings", "interest, and debts written off in a default"];
  // Juice for the contradictions box (Raven, 4 Dec 12:12 PM PT: "could prolly throw a splotch of
  // visual juice in this box, maybe throw theme color into it too?"). Each figure sits on a
  // dithered lump in its own colour, as the map's chart draws a region: the lump grows with the
  // figure, and past six tenths red grains break through it. Nothing moves; it changes only
  // when the number does. Made once per colour, tenth and theme, as a tiny pixel image.
  let meterJuice = false, meterTop = null;
  const splots = new Map();
  function splot(col, v, calm) {
    const b = Math.max(0, Math.min(10, Math.round(v * 10))), key = theme + col + b + (calm ? "c" : "");
    if (splots.has(key)) return splots.get(key);
    const Wd = 60, Hd = 18, c = document.createElement("canvas"); c.width = Wd; c.height = Hd; const g = c.getContext("2d");
    const R = 7 + b * 2.8, red = C("red");
    for (let y = 0; y < Hd; y++) for (let x = 0; x < Wd; x++) {
      // it spills from where the bar's fill ends, thinning upward so the words stay clear
      const d = Math.hypot((x - Math.max(5, b / 10 * (Wd - 6))) / R, (y - 12) / (R * 0.6)), wob = 0.7 + 0.6 * vn(x * 0.21 + b * 3.1, y * 0.33 + col.length);
      const w = (b ? 0.35 + 0.65 * Math.sqrt(b / 10) : 0) * Math.max(0, 1 - d / wob) ** 0.6 * (0.3 + 0.7 * (y / Hd) ** 1.2);
      if (w <= (BAYER[(x & 3) + ((y & 3) << 2)] + 0.5 / 16) * 0.9) continue;
      const hot = calm ? false : b >= 6 && hash(x * 7 + b, y * 13) < (b - 5) * 0.035;
      g.globalAlpha = hot ? 0.85 : 0.24 + 0.4 * w; g.fillStyle = hot ? red : col; g.fillRect(x, y, 1, 1);
    }
    const url = c.toDataURL(); splots.set(key, url); return url;
  }
