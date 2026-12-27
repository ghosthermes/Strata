  // ---------- danger: when a gauge crosses into the red, the game stops and asks ----------
  const DANGER = [
    ["hunger", 0.40, "Want is spreading", t => Math.round(t.hunger * 100) + "% of your working people are living on less than counts as enough here. People in want turn angry within a few years.", /land \+|tribute −|wages \+|relief|ration|grain/i, "Ease what you take, or clear more land."],
    ["unrest", 0.45, "The streets are angry", t => "Unrest stands at " + Math.round(t.unrest * 100) + "%. An angry people organise, and an organised people can overturn you.", /unrest −/i, "Give something back, or lower the lever that takes the most."],
    ["overhang", 0.6, "The warehouses are filling", t => "Unsold goods stand at " + Math.round(t.overhang * 100) + "% of what the market can bear. Wages held down cannot buy back what the works turn out. Once the pile and the idle hands stand at their limit two years running, a crash clears it: mass layoffs, wrecked tools and anger.", /wages \+/i, "Ease wage pressure and the pile drains a few points a year. Hold it and the crash comes."],
    ["losing", 0.5, "The war is being lost", t => "Your front is breaking. If it breaks, " + (t.alone ? "the enemy holds your last region, and the realm can be annexed whole." : "the enemy occupies a region and holds it until the peace."), /army \+|militia \+/i, "Make peace on the War page while terms are still on offer."],
    ["spent", 0.8, "Your will to fight is nearly spent", t => "It stands at " + Math.round((1 - t.spent) * 100) + " of 100. " + (t.spentFront ? "At zero your realm gives in as soon as the front is lost" : "At zero your realm gives in") + (t.spentLast ? ", and with one region left that is the end of it: the realm is annexed." : " and the war ends without your word. If they declared it, you give what they named. If you declared it, you lose a province."), /unrest −/i, "Make peace on the War page while the terms are still yours to choose."],
    // (playtest fault 668: a realm whose building orders borrowed to the limit defaulted when its take fell, with only a chronicle line. Victoria 3 warns as the credit limit nears)
    ["debt", 0.7, "The realm is close to default", t => "You owe " + Math.round(t.owed).toLocaleString() + " of the " + Math.round(t.limit).toLocaleString() + " the lenders allow. Past that the realm defaults: the creditors take its works and credit is shut for years. The limit follows your yearly take, so it falls when the take falls.", /tribute \+|taxes \+|treasury \+/i, "Strike building orders you cannot pay for, or raise what you take."],
    ["strain", 2.5, "The order is under strain", t => "Strain in your worst region is " + t.strain.toFixed(2) + ". Stored pressure like this breaks suddenly, as strikes, revolts or a crisis.", /unrest −|clarity −|organisation −/i, "Cool the pressure now, while you still choose how."],
  ];
  let alarm = {}, newsMute = {}, causeRung = {};
  function dangerNow() {
    const t = realmTotals(); t.strain = Math.max(0, ...F.r.filter(r => r[14]).map(r => r[13])); t.overhang = Math.max(0, F.seat.overhang || 0);
    { const cr = F.seat.credit; t.owed = Math.max(0, -F.seat.treasury); t.limit = cr ? cr[1] : 0; t.debt = cr && cr[1] > 0 && !(cr[2] > 0) ? t.owed / cr[1] : 0; }
    // (a realm of one region that can lose it is warned by its will alone: until the front goes the
    // engine names no province to give, and by then the end came within weeks, untold. Playtest, 24 Dec)
    const alone = F.r.filter(r => r[1] === F.seat.polity).length <= 1, atRisk = w => w.mine && (w.fold[0][0] >= 0 || alone && (w.mine > 0 || (w.goal || 1) & 33));
    // (item 1027: the war score is four tenths of the lines until land is taken, so it never reached the
    // half this warning waits for before a realm of one region had lost the one it stood on. There the
    // worst of its own lines is the figure: at the end of it the enemy walks in)
    t.losing = Math.max(0, ...F.wars.filter(w => w.mine).map(w => alone ? Math.max(0, ...(w.lines || []).filter(l => l[w.mine > 0 ? 0 : 1] === F.seat.polity).map(l => -l[2] * w.mine)) : -w.score * w.mine));
    t.alone = alone;
    t.spent = Math.max(0, ...F.wars.filter(atRisk).map(w => 1 - w.sup[0][0] / 100));
    t.spentLast = alone && F.wars.some(atRisk);
    t.spentFront = F.wars.some(w => atRisk(w) && w.fold[0][0] < 0 && !(w.mine < 0 && (w.goal || 1) & 32));
    const hit = [];
    for (const d of DANGER) {
      const v = t[d[0]], a = alarm[d[0]] || (alarm[d[0]] = { on: false, y: -99 });
      // one warning per episode: it comes back only if the danger passed and returned,
      // or has grown by half since you were last told
      if (v < d[1] * 0.8) { a.on = false; a.v = 0; }
      else if (v >= d[1] && F.y >= (a.mute || 0) && F.y - a.y >= 12 && (!a.on || v >= a.v * 1.5)) { a.on = true; a.y = F.y; a.v = v; hit.push(d); }
    }
    return hit.length ? [hit, t] : null;
  }
  function dangerCard(hit, t) {
    const s = F.seat, re = new RegExp(hit.map(d => d[4].source).join("|"), "i"), atWar = hit.some(d => d[0] === "losing" || d[0] === "spent");
    // (item 1045: a realm close to default was offered six things to buy, and told to ease its levers,
    // which lowers the very take the limit follows. It goes to the Books)
    const owing = hit.every(d => d[0] === "debt");
    let h = '<div class="danger"><h3>Year ' + (F.y + 1) + " · " + esc(F.pn[s.polity]) + "</h3>";
    for (const d of hit) h += "<h2>" + esc(d[2]) + "</h2>" + (d[0] === "losing" || d[0] === "spent" ? runupHTML(Object.keys(threads).filter(k => /^war:/.test(k) && F.wars.some(w => w.mine && (w.a.concat(w.b)).includes(+k.slice(4)))), -1) : "") + "<div>" + rich(d[3](t)) + ' <span class="muted">' + rich(d[5]) + "</span></div>";
    // (item 1030: a war being lost was answered with newsfeeds to buy and virgin land to plough, and
    // the way to peace stood below them, out of sight. Only what helps the war is listed, and the
    // War page is the first button)
    const helps = decsHTML(s, "all", re, atWar || owing);
    if (helps || !(atWar || owing) || s.pending && s.pending.answer < 0) h += "<h3>What you can do</h3>";
    if (s.pending && s.pending.answer < 0) h += dilHTML(s.pending, true);
    h += helps;
    const l0 = s.levers[0];
    if (!atWar && !owing) h += '<div class="muted">' + rich("Or ease your levers. " + l0[0] + " is the main one: lowering it cools unrest and slows your goal number.") + "</div>";
    h += atWar || owing ? '<div class="row beginrow"><button id="tolev" aria-pressed="true">Open the ' + (atWar ? "War" : "Books") + ' page</button><button id="goon2">Carry on</button></div>'
      : '<div class="row"><button id="tolev">Go to ' + l0[0] + '</button><button id="goon2" aria-pressed="true">Carry on</button></div>';
    h += '<div class="remind"><span class="muted">' + rich("Carry on, and don't warn me about this again for") + "</span> " + [10, 25, 50].map(y => '<button data-mute="' + y + '">' + y + " years</button>").join("") + "</div></div>";
    $("card").hidden = false; $("card").innerHTML = h;
    $("tolev").onclick = () => { $("card").hidden = true; subSel.realm = atWar ? "war" : owing ? "budget" : leverHome(F.seat.levers[0][0]); showTab("realm"); };
    $("goon2").onclick = () => { $("card").hidden = true; play(); };
    for (const b of $("card").querySelectorAll("[data-mute]")) b.onclick = () => { for (const d of hit) alarm[d[0]].mute = F.y + +b.dataset.mute; $("card").hidden = true; play(); };
  }
  if (BENCH) BENCH.dilHTML = (p, c) => dilHTML(p, c);
  // (item 986: a question tells only its own trail. With none of its own it borrowed five lines of
  // petitions sent and dropped in the same place, which had nothing to do with what was asked and
  // pushed every answer below the window's foot on a 1280 by 720 screen)
  // (item 952: the strip on a window's head already says whether it holds the clock and how
  // long is left, so the line under the options says only what the strip does not.)
  function dilHTML(p, inCard) {
    const opts = p.options.map(([label, cost, fx, ok], k) =>
      '<button data-opt="' + k + '"' + (ok ? "" : " disabled") + (p.answer === k ? ' class="chosen"' : "") + "><span>" + rich(label) + "</span><small>" + (cost > 0 ? "costs " + cost : cost < 0 ? "pays " + (-cost) : "free") + (p.answer === k ? " · chosen, carried out tomorrow" : reignAskedTag(p, k)) + "</small>" + (fx.length ? fxHTML(fx) : "") + "</button>").join("");
    // (the last act is always asked, never answered by a standing answer, so it offers none)
    return '<div class="dil' + (p.last ? " last" : "") + '"><h3>' + (p.last ? "The last act" : p.rising ? tt("rising", "A rising") : tt("dilemma", "A dilemma")) + " in " + esc(world.regions[p.region].name) + (p.rising && F.r[p.region] && !F.r[p.region][14] ? ' <span class="rbadge" style="--c:var(--orange)">' + tt("province", "outside your laws") + "</span>" : "") + "</h3>" + (inCard && !p.rising && !p.last ? wcAsk(p) : "") + "<h2>" + esc(p.title) + "</h2>" + (inCard ? whoHTML(p.face, p.rising ? "leads the rising." : "brings it to you.") + (p.last ? runupHTML(Object.keys(threads).filter(k => k === "strain:" + p.region || k.startsWith("reign:")), -1, "", null, 2) : runupHTML(Object.keys(threads).filter(k => k.startsWith("dil:" + p.title + "/")), -1, "", reignAsked(p) ? REIGN_SAID : null)) : "") + reignAskedHTML(p) + "<div>" + rich(p.text) + "</div>" + ((p.because || []).length ? '<div class="badges because"><span class="muted">Asked because:</span> ' + p.because.map(w => badge(w)).join("") + "</div>" : "") + '<div class="opts">' + opts + '</div><div class="muted">' + rich(p.answer >= 0 ? "" : p.major && softDil !== F.y + p.title ? (inCard ? "" : "Time will not move until you answer.") : inCard ? "Give no answer and the last option happens." : "Answer before the year closes, or the last option happens.") + '</div>' + (p.last ? "" : '<div class="remind"><span class="muted">' + rich("If this comes up again:") + '</span> ' + [[0, "ask me"], [10, "same answer for 10 years"], [20, "for 20"], [50, "for 50"]].map(([y, l]) => '<button data-stand="' + y + '" aria-pressed="' + (p.stand === y) + '">' + l + "</button>").join("") + "</div>") + "</div>";
  }
  let shownDil = "";
  function unanswered(p, last) { beat("dil:" + p.title + "/" + p.region, p.title + ". You gave no answer, and it was settled without you: " + last + ".", { title: p.title, reg: p.region, face: p.face, close: true }); }
  function answered(k) {
    const p = F.seat.pending; p.answer = k;
    const key = "dil:" + p.title + "/" + p.region;
    beat(key, p.title + ". You chose: " + p.options[k][0].replace(/\.$/, "") + ".", { title: p.title, reg: p.region, face: p.face, close: true });
    lookBack(key, p.region, "you chose to " + p.options[k][0].replace(/\.$/, "").replace(/^./, c => c.toLowerCase()));
  }
  function dilemmaCard() {
    // (a question can lapse between the moment a button offering it was drawn and the press:
    // found by the random-press soak of 16 Dec. Nothing to show then; the button goes.)
    const p = F.seat && F.seat.pending; if (!p || !(p.answer < 0)) { waitLook(); return; }
    shownDil = F.y + p.title;
    $("card").hidden = false;
    $("card").innerHTML = "<div>" + dilHTML(p, true) + '<div class="row"><button id="later">Decide later</button></div></div>';
    $("later").onclick = () => { $("card").hidden = true; showTab("realm"); };
  }
  function risingCard(c) {
    const [id, kind, reg, name, leader, rung, str, g, line, why, want, buy] = c;
    let h = '<div class="danger"><h3>Year ' + (F.mo || F.d ? F.y + 1 : F.y) + " · " + esc(world.regions[reg].name) + "</h3>" + wcStrike(c, "cause:" + kind + "/" + reg + "|" + F.y) + "<h2>" + esc(name) + " has risen</h2>" + whoHTML(c[17], "leads it.") + runupHTML(["cause:" + kind + "/" + reg], reg) + "<div>" + rich("What caused it: " + why + ". What it wants: " + want + ". A rising drives unrest up every month and teaches people to organise; after about a year it burns out and starts again from a petition, angrier.") + "</div>";
    h += '<div class="row beginrow"><button id="tocause" aria-pressed="true">Answer it</button><button id="goon2">Carry on</button></div>';
    h += '<div class="remind"><span class="muted">' + rich("Carry on, and don't pause for risings again for") + "</span> " + [10, 25, 50].map(y => '<button data-mute="' + y + '">' + y + " years</button>").join("") + "</div></div>";
    $("card").hidden = false; $("card").innerHTML = h;
    lookBack("cause:" + kind + "/" + reg, reg, name + " rose");
    $("tocause").onclick = () => { $("card").hidden = true; };
    $("goon2").onclick = () => { $("card").hidden = true; play(); };
    for (const b of $("card").querySelectorAll("[data-mute]")) b.onclick = () => { newsMute.rising = F.y + +b.dataset.mute; $("card").hidden = true; play(); };
  }
  function crisisCard(e) {
    const reg = e[1], g = world.regions[reg];
    sel = reg; X.frame_json(sel); const f = read(); events.push(...f.ev); figures.push(...f.figs); F = f;
    // a side that gave in is the end of a war, not the start of one, and the card says so
    const gave = e[2] === 20 && /gave in\.|Both armies went home\./.test(e[3]) ? (/Both armies/.test(e[3]) ? "Both armies go home" : strip(e[3]).replace(/^Year \d+: /, "").startsWith("The " + F.pn[F.seat.polity]) ? "Your realm gives in" : "The enemy gives in") : "";
    const s = F.seat, title = gave || { 10: "Crisis", 11: "The order is overturned", 13: "A region is taken", 14: "A region breaks away", 20: "War" }[e[2]] || "Crisis";
    const decs = s.decisions;
    const wars = Object.keys(threads).filter(k => /^war:/.test(k) && threads[k].y === F.y);
    const who = e[4] && e[4].length ? figures[e[4][0]] : null, foe = e[2] === 20 ? wars.find(k => e[3].includes(F.pn[+k.slice(4)])) || wars[0] : null;
    let h = '<div><h3>Year ' + e[0] + " · " + esc(g.name) + "</h3>" + (e[2] === 11 ? wcOverturn(reg, "overturn:" + reg + "|" + e[0]) : "") + "<h2>" + title + "</h2>" + whoHTML(who, e[2] === 20 ? "commands the war." : "is at the head of it.") + runupHTML(foe ? [foe] : ["strain:" + reg], foe ? -1 : reg, strip(e[3])) + "<div>" + rich(strip(e[3])) + "</div>";
    lookBack(foe || "strain:" + reg, reg, gave ? "the war ended" : e[2] === 20 ? "the war began" : title.toLowerCase());
    const war = foe && !gave;   // (a war is answered on its own page: wages and enclosures do not send an army home)
    if (F.sel && !gave && !war) h += '<div class="readout">' + rich("Why: " + F.sel.readout) + "</div>";
    if (gave) h += '<div class="muted">' + rich("The war is over. The truce lasts ten years where a side gave in, five where both armies went home. A will to fight that reaches zero ends a war this way: the War page shows the figure and what wears it down.") + '</div><div class="row"><button id="tolev">Open the War page</button><button id="goon2" aria-pressed="true">Carry on</button></div>';
    else if (war) h += '<div class="row beginrow"><button id="tolev" aria-pressed="true">Open the War page</button><button id="goon2">Carry on</button></div>';
    else {
    h += "<h3>What you can do</h3>";
    if (s.pending) h += dilHTML(s.pending, true);
    if (decs.length) h += '<div class="muted">' + rich("Your decisions. Each shows what it will change. It is carried out tomorrow, across your realm:") + '</div><div class="decs">' + decs.map(([i, c, w]) => decBtn(i, c, w, s)).join("") + "</div>";
    const l0 = s.levers[0];
    h += '<div class="muted">' + rich("Or ease your levers. " + l0[0] + " is the main one: lowering it cools unrest and slows your goal number. Levers stay where you leave them.") + "</div>";
    h += '<div class="row"><button id="tolev">' + esc("Go to " + F.seat.levers[0][0]) + '</button><button id="goon2" aria-pressed="true">Carry on</button></div>';
    }
    h += '<div class="remind"><span class="muted">' + rich("Carry on, and don't pause for this kind of news again for") + "</span> " + [10, 25, 50].map(y => '<button data-mute="' + y + '">' + y + " years</button>").join("") + "</div></div>";
    $("card").hidden = false; $("card").innerHTML = h;
    $("tolev").onclick = () => { $("card").hidden = true; subSel.realm = gave || war ? "war" : leverHome(F.seat.levers[0][0]); showTab("realm"); };
    $("goon2").onclick = () => { $("card").hidden = true; play(); };
    for (const b of $("card").querySelectorAll("[data-mute]")) b.onclick = () => { newsMute[e[2]] = F.y + +b.dataset.mute; $("card").hidden = true; play(); };
  }
  $("card").addEventListener("click", e => {
    const o = e.target.closest("[data-opt]");
    if (o && !o.disabled) { if (X.answer(+o.dataset.opt)) { answered(+o.dataset.opt); $("card").hidden = true; showTab("realm"); } return; }
    const d = e.target.closest("[data-d]");
    if (d && !d.disabled && order(+d.dataset.d, true)) {
      d.disabled = true; d.classList.add("queued"); d.querySelector("small").textContent = "ordered · carried out tomorrow";
      const ew = $("card").querySelector(".evwin"); if (ew && threads[ew.dataset.ev]) beat(ew.dataset.ev, "You ordered: " + strip(world.decisions[+d.dataset.d][0]) + ".", {});
    }
  });
  // Every pop-up has a quiet close corner. A dilemma you close is only set aside: time will
  // not move until it is answered, and trying to unpause brings it back.
  const waitingDil = () => started && F && F.seat && F.seat.pending && F.seat.pending.answer < 0;
  let softDil = "";   // a great question the storyteller let wait at the edge instead of stopping the clock
  const blockingDil = () => waitingDil() && F.seat.pending.major && softDil !== F.y + F.seat.pending.title;
  // ---------- an event's window, in Victoria 3's shape (item 558) ----------
  // Raven, 22 Dec: "vic3 has popup windows that can be minimized, some ignored, some time out, but
  // some critical ones won't let you continue time until you choose. we have a kernel of that but
  // it needs to resemble the vic 3 shape and function and flow more." Thesis: every card stood in
  // the middle over a dimmed game, and the cross was its only way out. Counter: the rules were
  // already the four she names (a great question holds the clock, a small one lapses with the
  // year, news can be shut, a kind of news can be muted), but nothing on the window said which,
  // and a window set aside left no mark. Synthesis: an event's window stands over the map and the
  // game under it stays in reach; a strip across its head says which of the kinds it is and how
  // long is left; the bar beside the cross puts it away on the right edge, under the clock, and a
  // press there brings it back as it was.
  let parkedBox = null;
  const isEvent = box => box.matches(".danger, .evwin") || !!box.querySelector(":scope > .dil, #goon2, #later");
  function evDress(c, box) {
    const ev = started && isEvent(box);
    c.classList.toggle("float", ev);
    parkedBox = null;
    if (!ev) return;
    const m = document.createElement("button"); m.className = "xmin"; m.textContent = "–"; m.title = "Set aside: it waits on the right edge, under the clock."; m.setAttribute("aria-label", "Set aside");
    m.onclick = () => { parkedBox = box; c.hidden = true; };
    const p = F.seat && F.seat.pending, dil = box.querySelector(".dil") && p && p.answer < 0, bar = document.createElement("div");
    const left = 12 - F.mo, hold = dil ? blockingDil() : false;
    bar.className = "evbar" + (hold ? " hold" : dil ? " timed" : "");
    if (dil) box.dataset.q = F.y + "|" + p.title;
    bar.innerHTML = hold ? "<b>Holds the clock</b>" : dil ? '<b><span class="fig">' + left + "</span> mo left</b><span><i style=\"width:" + Math.round(left / 12 * 100) + "%\"></i></span>" : "<b>News</b>";
    const sp = document.createElement("span"); sp.className = "sp"; bar.append(sp, m, box.querySelector(":scope > .xclose"));
    box.prepend(bar);
  }
  // The game can run under a window now. A question's strip keeps its count of months true, and a
  // question that lapsed while its window stood open takes the window with it.
  setInterval(() => {
    // (item 673, the Wuliuan playtest) a small question that comes with only a note in the corner
    // changes nothing on the card, so nothing woke the button that holds it on the right edge
    if (started) waitLook();
    const c = $("card"), box = c.firstElementChild; if (!started || !box || !c.classList.contains("float") || !box.querySelector(":scope > .dil")) return;
    const p = F.seat && F.seat.pending;
    if (!p || !(p.answer < 0) || (box.dataset.q && box.dataset.q !== F.y + "|" + p.title)) { c.hidden = true; return; }
    const b = box.querySelector(".evbar.timed b"), left = 12 - F.mo, t = left + " mo left";
    if (b && b.textContent !== t) { b.firstChild.textContent = left; box.querySelector(".evbar.timed i").style.width = Math.round(left / 12 * 100) + "%"; }
  }, 500);
  function parkLook() {
    const c = $("card"), k = $("parked"); if (!k) return;
    if (parkedBox && (!parkedBox.isConnected || !c.hidden)) parkedBox = null;
    // (a question set aside already has its own button, the one that says how long is left)
    const show = !!parkedBox && started && !(parkedBox.querySelector(".dil") && waitingDil());
    if (show) { const h = parkedBox.querySelector("h2"); k.textContent = "▸ " + (h ? h.textContent : "Set aside"); }
    if (k.hidden !== !show) k.hidden = !show;
  }
  $("parked").onclick = () => { const c = $("card"); if (parkedBox && parkedBox.isConnected) { c.hidden = false; c.classList.add("float"); } parkedBox = null; parkLook(); };
  function waitLook() { const w = $("waiting"); if (!w) return; w.hidden = !(waitingDil() && $("card").hidden); if (!w.hidden) { const left = 12 - F.mo; w.textContent = "Decide: " + F.seat.pending.title + (blockingDil() ? "" : " · " + left + " mo left"); w.classList.toggle("urgent", F.seat.pending.major || left <= 3); } }
  new MutationObserver(() => {
    const c = $("card"), box = c.firstElementChild;
    if (!c.hidden && box && !c.classList.contains("start") && !box.querySelector(".xclose") && !box.classList.contains("drift")) {
      const x = document.createElement("button"); x.className = "xclose"; x.textContent = "×"; x.title = "Close"; x.setAttribute("aria-label", "Close");
      x.onclick = () => { if (started) c.hidden = true; else startCard(); }; box.prepend(x);
      evDress(c, box);
    }
    if (c.hidden) c.classList.remove("float");
    parkLook();
    waitLook();
  }).observe($("card"), { childList: true, attributes: true, attributeFilter: ["hidden"] });
  document.addEventListener("click", e => {
    const ob = e.target.closest("[data-order]"), cb = e.target.closest("[data-cancel]"), ub = e.target.closest("[data-hurry]");
    if (e.target.closest("summary .bname")) e.preventDefault();
    const dl = e.target.closest("[data-sell],[data-buy]");
    if (dl && !dl.disabled) { const sell = !!dl.dataset.sell, [g, i] = (sell ? dl.dataset.sell : dl.dataset.buy).split(",").map(Number), d = world.buildings[g]; if (sell ? X.sell_building(g, i) : X.buy_building(g, i)) { toast("<b>" + esc(d[0]) + "</b> in " + esc(world.regions[i].name) + (sell ? ": the realm's levels were sold." : ": the owners were bought out. The building is the realm's."), "ok"); pull(); render(); } return; }
    if (ob && !ob.disabled) { const [g, i] = ob.dataset.order.split(",").map(Number); let n = 0; for (let k = 0; k < (+ob.dataset.times || 1); k++) n += X.order_building(g, i); if (n) { const d = world.buildings[g]; toast("<b>" + esc(d[0]) + "</b>" + (n > 1 ? " ×" + n : "") + " ordered in " + esc(world.regions[i].name) + ": " + d[3] + " a month for " + d[2] + " months" + (n > 1 ? " each" : "") + ".", "ok"); closeFrom(0); pull(); render(); } return; }
    if (cb) { if (X.cancel_site(+cb.dataset.cancel)) { pull(); render(); } return; }
    if (ub) { if (X.hurry_site(+ub.dataset.hurry)) { pull(); render(); } return; }
    const bb = e.target.closest("[data-build]"), hb = e.target.closest("[data-halt]");
    const at = bb && bb.dataset.at !== undefined ? +bb.dataset.at : sel, hat = hb && hb.dataset.at !== undefined ? +hb.dataset.at : sel;
    if (bb && !bb.disabled && X.build(+bb.dataset.build, at)) { closeFrom(0); toast("<b>" + esc(world.works[+bb.dataset.build][0]) + "</b> begun in " + esc(world.regions[at].name) + ".", "ok"); pull(); render(); }
    if (hb && X.halt_work(+hb.dataset.halt, hat)) { pull(); render(); }
  });
  document.addEventListener("click", e => { const wr = e.target.closest("[data-war]"); if (wr && !wr.disabled && X.declare_war(+wr.dataset.war)) { closeFrom(0); toast("War declared on the <b>" + esc(F.pn[+wr.dataset.war]) + "</b>.", "ok"); pull(); subSel.realm = "war"; showTab("realm"); render(); } });
  document.addEventListener("click", e => { const ab = e.target.closest("[data-act]"); if (ab && !ab.disabled) { if (X.act(+ab.dataset.act, sel)) { toast("<b>" + esc(world.acts[+ab.dataset.act][0]) + "</b> in " + esc(world.regions[sel].name) + ": " + esc(world.acts[+ab.dataset.act][3]), "ok"); pull(); render(); } return; } });
  document.addEventListener("click", e => { const b = e.target.closest("[data-stand]"); if (!b || !F.seat || !F.seat.pending) return; X.stand_for(+b.dataset.stand); F.seat.pending.stand = +b.dataset.stand; for (const x of document.querySelectorAll("[data-stand]")) x.setAttribute("aria-pressed", x.dataset.stand === b.dataset.stand); });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("card").hidden && !$("card").classList.contains("start") && !$("card").querySelector("#plog-yes, #plog-no, .drift")) { if (started) $("card").hidden = true; else startCard(); } });
  function flash(e) { $("tick").innerHTML = '<span class="y">Y ' + e[0] + '</span>' + rich("Paused: " + strip(e[3])); }

