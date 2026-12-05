  // ---------- cards ----------
  $("savebtn").onclick = saveCard;
  const PLAYSTYLE = [
    "The lords take tribute in grain and labour from people who mostly feed themselves. It is slow and steady and starved of tools. Play it for stability: granaries, forts, a quiet countryside. Or charter the market towns and watch a class grow up that does not need you. The old order here was already old before the Severance.",
    "Capital owns the works and hires everyone else. The line climbs fastest of all: hold wages down, pour the profit into tools. But what the works turn out, low wages cannot buy back, and the unsold pile ends in a crash. Play the squeeze and try to ride each crash, or buy your peace with wages, unions and reform, and grow slower and last longer. This is the hardest seat to keep: even governed well, capital falls sooner than any other order.",
    "The councils have no owners over them. Your line is not profit but free time and things of use. You are rich in organisation and poor in arms, surrounded by rulers who want you to fail. Play it for plenty and for defence, keep the delegates honest, and decide whether the revolution stops at your border.",
    "The Directorate plans everything in the name of everyone. It can raise tools and armies faster than any market, and it rots from the top: every privilege the cadre take is read in the hostels. Play it for the plan and the forge, and watch what people say when they think you are not listening.",
    "Nothing rules here. There is salvage, hunger and whoever is strongest this season.",
  ];
  // The starting years. Each is a different kind of game; the text says what the world is like
  // by then in most worlds, and the card adds what is true of this one.
  const ERAS = {
    0: { name: "The Severance", tag: "everything undecided", text: "The old world has just been cut away. Every realm is a single region under its lords, living off tribute, working almost with bare hands. No owners, no councils, no Directorate: history has not made them yet. The longest game and the slowest start, with every overturning still ahead of you." },
    // (each era's words follow what is on this world's map: Raven, 3 Dec, the High Strain spoke of
    // encircled councils in a world that had none. c: regions under each order, as MODES)
    80: { name: "The First Overturnings", tag: "a good first game", text: c => {
      const fresh = c[1] + c[2] + c[3], held = [c[1] ? "owners rule some regions" : "", c[2] ? "councils rule " + (c[1] ? "others" : "some") : "", c[3] ? "a Directorate holds " + (c[1] || c[2] ? "a few more" : "some") : ""].filter(Boolean);
      return (fresh > c[0] ? "Within living memory the lords have been thrown down almost everywhere. " : fresh ? "Within living memory the lords have been thrown down here and there, though most regions still live under them. " : "The lords still rule every region, though not for want of trying below them. ") +
        (held.length ? cap1(andList(held)) + ", tools are spreading fast, and the borders are still many and small. " : "Tools are spreading, and the borders are still many and small. ") +
        (fresh ? "Unrest is low because the new orders are young. " : "") + "The calmest hour to learn in, and the last one before the realms start swallowing each other.";
    } },
    160: { name: "The High Strain", tag: "you inherit a crisis", text: c => {
      const parts = [c[1] ? "capital has had generations to pile up and to squeeze" : "", c[2] ? "the councils are encircled" : c[1] || c[3] ? "no council holds out anywhere" : "", c[3] ? "Directorates are rising" + (c[1] && c[2] ? " out of both" : "") : "", c[0] && !c[1] && !c[2] && !c[3] ? "the lords still rule everywhere, on a squeezed and angry countryside" : ""].filter(Boolean);
      return "The world has never been richer, more crowded or angrier. " + (parts.length ? cap1(andList(parts)) + ". " : "") + "Realms that failed have been eaten by their neighbours. Whoever you play, the contradictions are already ripe when you sit down.";
    } },
    240: { name: "The Long Contest", tag: "old powers, old grudges", text: c => {
      const orders = [c[1] ? "capital" : "", c[2] ? "the councils" : "", c[3] ? "the Directorates" : ""].filter(Boolean);
      return (orders.length > 1 ? cap1(andList(orders)) + " have each survived a century of the " + (orders.length > 2 ? "others" : "other") + ". " : orders.length ? cap1(orders[0]) + (orders[0] === "capital" ? " has" : " have") + " outlasted every other new order. " : "The lords have outlasted every order that rose against them. ") +
        "There are fewer realms and bigger ones, borders with long memories, and tools about as good as this world makes them. Nothing here is new, which means nothing gives way easily: a game of position, patience and other people's mistakes.";
    } },
  };
  function startCard() {
    const r = world.regions[F.seat.region], sr = F.r[F.seat.region];
    const counts = MODES.map((m, i) => F.r.filter(x => x[0] === i).length);
    const have = MODES.map((m, i) => counts[i] ? '<span class="chip" style="background:' + MODE_COL[i] + '">' + counts[i] + " " + m + "</span>" : "").join(" ");
    overlay = "mode"; $("overlay").value = "mode"; drawMap();
    $("card").hidden = false; $("card").classList.add("start");
    const e = ERAS[era] || ERAS[160], pols = [...new Set(F.r.map(x => x[1]))], nPol = pols.length, un = F.r.reduce((a, x) => a + x[4], 0) / F.r.length;
    // how hard this seat is, said where the choice is made: the whole realm, not only its capital
    const hard = (() => {
      const idx = realmIdx(), pop = idx.reduce((a, i) => a + F.r[i][2], 0) || 1, avg = k => idx.reduce((a, i) => a + F.r[i][k] * F.r[i][2], 0) / pop;
      const hu = avg(15), un = avg(4), st = Math.max(0, ...idx.map(i => F.r[i][13])), nc = (F.seat.causes || []).length, war = F.wars.some(w => w.mine);
      // at the Severance nothing has been lived yet, so every reading is an empty zero: say what the first years are instead
      if (F.y === 0) return { lvl: 1, col: "orange", name: "An untried seat", tag: "lean years ahead", text: "Nothing has been lived here yet, so there is nothing to read. The harvests after the Severance are thin: expect about half the people hungry for years, a famine in a bad year, and anger in the villages by the time the quiet years end. The slowest and leanest start." };
      const lvl = hu > 0.5 || un > 0.4 || st > 2.5 ? 2 : hu > 0.25 || un > 0.2 || st > 1.2 || war ? 1 : 0;
      return { lvl, col: ["green", "orange", "red"][lvl], name: ["A calm seat", "A tense seat", "A seat on the edge"][lvl], tag: ["a good place to learn", "trouble is gathering", "a hard campaign"][lvl],
        text: "Hunger " + pct(hu) + ", unrest " + pct(un) + ", strain " + st.toFixed(2) + (nc ? ", " + nc + " cause" + (nc === 1 ? "" : "s") + " afoot" : "") + (war ? ", already at war" : "") + "." };
    })();
    const live = "In this world, at this hour: " + nPol + " realms on the map" + MODES.map((m, i) => counts[i] ? ", " + counts[i] + " " + m : "").join("").replace(", ", ": ") + " regions. " + (un > 0.45 ? "Unrest is high almost everywhere." : un > 0.25 ? "Unrest is rising." : un > 0.08 ? "Unrest is low." : "No one is yet angry enough to organise.");
    $("card").innerHTML = '<div data-mode="' + sr[0] + '"><h2>Choose who you play</h2>' +
      '<div class="pick"><button id="prevpol" aria-label="Previous realm">◀︎</button><div class="who"><b>' + esc(F.pn[sr[1]]) + '</b><span class="chip" style="background:' + MODE_COL[sr[0]] + '">' + MODES[sr[0]] + '</span> <span class="muted">seat ' + esc(r.name) + " · " + (pols.indexOf(sr[1]) + 1) + " of " + nPol + '</span></div><button id="nextpol" aria-label="Next realm">▶︎</button></div>' +
      '<div class="readout hard" style="border-color:var(--' + hard.col + ')"><b style="color:var(--' + hard.col + ')">' + hard.name + " · " + hard.tag + ".</b> " + rich(hard.text) + "</div>" +
      '<div class="muted">' + rich("Every outline on the map is a realm you can play. Tap one, or use the arrows. Colour is its mode of production; a denser glow means more people and tools.") + '</div><div>' + have + '</div>' +
      '<div><h3>When you arrive</h3><div class="eras" id="eras">' + [0, 80, 160, 240].map(y => '<button data-era="' + y + '" aria-pressed="' + (era === y) + '"><span>' + ERAS[y].name + "</span><small>Year " + y + " · " + ERAS[y].tag + "</small></button>").join("") + '</div></div>' +
      '<div class="playstyle"><h3>Year ' + era + " after the Severance · " + e.name + "</h3>" + rich(typeof e.text === "function" ? e.text(counts) : e.text) + ' <span class="muted">' + rich(live + " You arrive fresh; the world is already in motion, and its past is in the Legends tab.") + "</span></div>" +
      '<div>' + rich("You will rule the " + F.pn[sr[1]] + " from " + r.name + ", as " + F.seat.ruler + ". Push your line up. Every lever that does it feeds the contradictions that can overthrow you.") +
      '</div><div class="playstyle"><h3>How this seat plays</h3>' + rich(PLAYSTYLE[F.seat.mode] || "") + " " + rich((() => { const n = F.r.filter(x => x[14]).length; return (n > 2 ? "You hold " + n + " regions, so you can afford to lose a harvest in one and to fight on a border. " : "You hold " + (n === 1 ? "a single region" : "two regions") + ": every shortage and every strike is felt at once, and a lost war can end you. ") + (sr[3] > 8 ? "Your tools are among the best there are. " : sr[3] < 2 ? "Your people work almost with bare hands. " : ""); })()) +
      '</div>' +
      '<div class="row"><label class="muted">World <input type="number" id="seed" value="' + seed + '" style="width:6em"></label><button id="reseed">New world</button><label class="muted"><input type="checkbox" id="pauseon" ' + (pauseOn ? "checked" : "") + '> pause on crises</label><button id="loadbtn">Load a code</button><button id="themebtn">Theme</button><button id="aboutbtn">About · v' + VERSION + "</button></div>" +
      '<div class="row beginrow"><button id="begin" aria-pressed="true">Begin as ' + esc(F.pn[sr[1]]) + "</button>" + (hasSave() ? '<button id="resume">Continue last game</button>' : "") + "</div>" +
      (PL.db && plogOn ? '<div class="muted">' + esc("Play log on. Each year's figures and your choices go to the developer, with no name. Off in the menu.") + "</div>" : "") + "</div>";
    const turn = d => { const k = pols.indexOf(sr[1]), q = pols[(k + d + nPol) % nPol], keep = $("card").firstElementChild.scrollTop; sel = F.r.findIndex(x => x[1] === q); boot(sel); startCard(); render(); $("card").firstElementChild.scrollTop = keep; };
    $("prevpol").onclick = () => turn(-1); $("nextpol").onclick = () => turn(1);
    $("begin").onclick = () => { started = true; $("card").hidden = true; $("card").classList.remove("start"); overlay = "realm"; $("overlay").value = "realm"; render(); plogStart("new"); };
    $("reseed").onclick = () => { const typed = Math.max(1, +$("seed").value || 1); seed = typed !== seed ? typed : 1 + Math.floor(Math.random() * 9999); sel = -1; boot(-1); startCard(); render(); };
    $("pauseon").onchange = e => { pauseOn = e.target.checked; };
    $("loadbtn").onclick = saveCard;
    $("aboutbtn").onclick = aboutCard;
    $("themebtn").onclick = themeCard;
    if ($("resume")) $("resume").onclick = () => { const m = loadCode(localStorage.getItem("strata-save")); if (m) toast(esc(m), "warn"); };
    $("eras").onclick = e => { const b = e.target.closest("[data-era]"); if (!b) return; const keep = $("card").firstElementChild.scrollTop; era = +b.dataset.era; sel = -1; boot(-1); startCard(); render(); $("card").firstElementChild.scrollTop = keep; };
  }
  // Conquered to the last region: there is no realm left to be. The world goes on, and can be watched.
  function fallCard() {
    const last = events.filter(e => e[2] === 19 && /Your realm is gone/.test(e[3])).pop();
    $("card").hidden = false;
    $("card").innerHTML = '<div><h2>Your realm is gone</h2><div>' + rich(last ? strip(last[3]).replace(/^Your realm is gone\.\s*/, "") : "") + '</div>' + (F.seat && F.seat.reigns.length ? reignSum(F.seat.reigns[F.seat.reigns.length - 1]) + '<div class="ledger"><span>' + tt("legacy", "Legacy") + " of " + F.seat.reigns.length + " reign" + (F.seat.reigns.length === 1 ? "" : "s") + " <b>" + signed(F.seat.legacy[2]) + '</b></span><span class="muted">' + rich("the rulers' account " + Math.round(F.seat.legacy[0]).toLocaleString() + " · the toll on the ruled " + Math.round(F.seat.legacy[1]).toLocaleString()) + "</span></div>" : "") + '<div>' + rich("The world goes on without you. You can watch what becomes of it, or begin again in a new one.") + '</div><div class="row"><button id="goon" aria-pressed="true">Watch on</button><button id="restart">New world</button></div></div>';
    $("goon").onclick = () => { $("card").hidden = true; showTab("legends"); };
    $("restart").onclick = () => { started = false; seed = 1 + Math.floor(Math.random() * 9999); sel = -1; boot(-1); startCard(); render(); };
  }
  function reignCard() {
    const s = F.seat, last = events.filter(e => e[2] === 19 && /Your reign/.test(e[3])).pop();
    $("card").hidden = false;
    $("card").innerHTML = '<div><h2>Your reign has ended</h2><div>' + rich(last ? strip(last[3]) : "") + "</div>" + runupHTML(["strain:" + s.region], -1) + (s.reigns.length > 1 ? reignSum(s.reigns[s.reigns.length - 2]) : "") + "<div>" + rich("A fall ends a reign, not the game. You go on as " + s.ruler + ", with a new line: " + s.line.toLowerCase() + ". Your legacy so far, over " + (s.reigns.length - 1) + " reign" + (s.reigns.length === 2 ? "" : "s") + ": " + signed(s.legacy[2]) + ".") + '</div><div class="row"><button id="goon" aria-pressed="true">Carry on</button><button id="restart">New world</button></div></div>';
    $("goon").onclick = () => { $("card").hidden = true; showTab("realm"); };
    $("restart").onclick = () => { started = false; seed = 1 + Math.floor(Math.random() * 9999); sel = -1; boot(-1); startCard(); render(); };
  }

  // ---------- controls ----------
  // milliseconds a month: the slowest speed gives a year about fifteen seconds, a day about a
  // twentieth of a second. The clock is driven in frames; each frame runs the days that are due.
  // Real time for a month at each speed. Speed 3 is the neutral, passive pace: a day lasts half
  // a second. Below it a day lasts 1.2 and 3 seconds, for watching closely. Above it the steps
  // are tenfold and more, for those who want hard simulation: a month in a second and a half,
  // then a year in under a second.
  const SPEEDS = [90000, 36000, 15000, 1500, 60], FRAME = 40;
  let dayDue = 0;
  // The clock runs on real time that has passed, and each tick books the next one only when its
  // own work is done. A slow phone then runs late instead of piling ticks up, and a tap on
  // pause or a speed is always heard between two ticks.
  let tickAt = 0;
  function tick() {
    const id = timer, now = performance.now(), dt = Math.min(200, now - tickAt); tickAt = now;
    dayDue += dt * DAYS / SPEEDS[speed - 1];
    const n = Math.min(DAYS, Math.floor(dayDue)); dayDue -= n;
    if (n > 0) stepYear(n);
    if (timer === id) timer = setTimeout(tick, FRAME);   // not paused or restarted by what just happened
  }
  const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]; let speed = 3;
  // the date now: the day about to be lived, of the year after the last one closed
  // The date is set in fixed slots, one per digit and one for the month, so that nothing beside
  // it shifts when a digit changes: a 1 is narrower than an 8 in this face, and Jul than May.
  const digits = (n, w) => String(n).padStart(w, "0").split("").map(c => "<i>" + c + "</i>").join("");
  const dateLabel = () => "Y " + digits(F.y + 1, 1) + " · " + digits((F.d || 0) + 1, 2) + ' <span class="mm">' + MONTH_NAMES[F.mo] + "</span>";
  function clockLook() {
    const run = !!timer; $("clock").dataset.run = run ? "1" : "0";
    $("play").textContent = run ? "❚❚" : "▶︎"; $("play").setAttribute("aria-pressed", run);
    $("clockstate").textContent = run ? "running" : "paused";
    document.querySelectorAll("#speed button").forEach(b => b.classList.toggle("on", +b.dataset.s <= speed));
  }
  function pause() { if (timer) { clearTimeout(timer); timer = null; } clockLook(); }
  function play() { if (!started) return; if (blockingDil()) { pause(); dilemmaCard(); return; } if (timer) clearTimeout(timer); dayDue = 0; tickAt = performance.now(); timer = setTimeout(tick, FRAME); clockLook(); }
  function setSpeed(n) { speed = Math.max(1, Math.min(5, n)); if (timer) play(); else clockLook(); }
  $("play").onclick = () => timer ? pause() : play();
  $("clockstate").onclick = () => timer ? pause() : play();
  // (the "+1" button went in 0.37: with pause and five speeds it did nothing the clock does not. Raven: "vestigial".
  // The step itself stays for the replay check, which plays a game a month at a time.)
  window.__strata.month = () => { if (!started) return; pause(); if (blockingDil()) { dilemmaCard(); return; } stepYear(DAYS); };
  $("waiting").onclick = () => dilemmaCard();
  $("alerts").onclick = e => { const b = e.target.closest("[data-alert]"); if (!b) return; subSel.realm = b.dataset.alert; showTab("realm"); };
  $("speed").onclick = e => { const b = e.target.closest("[data-s]"); if (b) setSpeed(+b.dataset.s); };
  clockLook();
  $("overlay").onchange = () => { overlay = $("overlay").value; drawMap(); };
  document.querySelectorAll(".tabs button").forEach(b => b.onclick = () => showTab(b.dataset.tab));
  document.querySelectorAll("#lf button").forEach(b => b.onclick = () => { lfilter = b.dataset.f; document.querySelectorAll("#lf button").forEach(x => x.setAttribute("aria-pressed", x === b)); renderLegends(); });
  $("pane-realm").addEventListener("click", e => {

    if (warClick(e)) return;
    const lw = e.target.closest("[data-law]");
    if (lw && !lw.disabled) { if (X.propose(+lw.dataset.law)) { pull(); render(); } return; }
    const rp = e.target.closest("[data-repeal]");
    if (rp && !rp.disabled) { if (X.propose_repeal(+rp.dataset.repeal)) { pull(); render(); } return; }
    if (e.target.id === "pushbill") { if (X.push_bill()) { pull(); render(); } return; }
    if (e.target.id === "dropbill") { if (X.withdraw_bill()) { pull(); render(); } return; }
    const bb = e.target.closest("[data-bloc]"); if (bb && !bb.disabled) { const [k, on] = bb.dataset.bloc.split(",").map(Number); if (X.set_bloc(k, on)) { toast("The " + esc(CLASSES[k]) + (on ? " were taken into the bloc." : " were let go from the bloc."), "ok"); pull(); render(); } else toast("The bloc cannot change now: once every two years, and two classes beside the rulers at most.", "warn"); return; }
    const pb = e.target.closest("[data-promise]"); if (pb && !pb.disabled) { if (X.promise_law(+pb.dataset.promise)) { toast("Promised. Its chapters will wait five years for the bill.", "ok"); pull(); render(); } else toast("That cannot be promised now.", "warn"); return; }
    const spb = e.target.closest("[data-sponsor]"); if (spb && !spb.disabled) { if (X.sponsor_cause(+spb.dataset.sponsor)) { pull(); render(); } return; }
    const fo = e.target.closest("[data-figopen]"); if (fo) { figCard(fo.dataset.figopen); return; }
    const evb = e.target.closest("[data-ev]"); if (evb) { eventCard(evb.dataset.ev); return; }
    const lo = e.target.closest("[data-lawopen]"); if (lo) { lawCard(+lo.dataset.lawopen); return; }
    const sg = e.target.closest("[data-sub-go]"); if (sg) { subSel.realm = sg.dataset.subGo; showTab("realm"); leverFocus(sg.dataset.leverGo); return; }
    const mv = e.target.closest("[data-move]"); if (mv && !mv.disabled) { const [kind, what] = mv.dataset.move.split(",").map(Number); answerMove(kind, what); return; }
    const cb = e.target.closest("[data-cause]"); if (cb && !cb.disabled) { const [id, what] = cb.dataset.cause.split(",").map(Number); answerCause(id, what); return; }
    const gt = e.target.closest("[data-goto]"); if (gt) { sel = +gt.dataset.goto; X.frame_json(sel); F.sel = read().sel; subSel.region = gt.dataset.gosub || "overview"; showTab("region"); drawMap(); return; }
    const bd = e.target.closest("[data-border]"); if (bd) { const [q, n] = bd.dataset.border.split(",").map(Number); X.set_border(q, n); pull(); renderRealm(); return; }
    const ho = e.target.closest("[data-handopen]"); if (ho) { const g = +ho.dataset.handopen; if (handOpen.has(g)) handOpen.delete(g); else handOpen.add(g); renderRealm(); return; }
    const mb = e.target.closest("[data-method]"); if (mb) { const [g, k] = mb.dataset.method.split(",").map(Number); X.set_method(g, k); if (F.methods) F.methods[0] = F.methods[0].map((x, j) => g < 0 || j === g ? k : x); renderRealm(); return; }
    const hb = e.target.closest("[data-hand]"); if (hb) { const [g, l] = hb.dataset.hand.split(",").map(Number); X.set_hand(g, l); F.seat.hand[g][0] = l; renderRealm(); return; }
    const st = e.target.closest(".steps button");
    if (st) { const k = +st.dataset.k, l = F.seat.levers[k], v = stepVals(l[1], l[2], l[5])[+st.dataset.j]; if (st.disabled) return; X.set_lever(k, v); l[3] = v; pull(); renderRealm(); return; }
    const o = e.target.closest("[data-opt]");
    if (o && !o.disabled) { if (X.answer(+o.dataset.opt)) { answered(+o.dataset.opt); renderRealm(); } return; }
    const b = e.target.closest("[data-d]"); if (!b || b.disabled) return;
    if (order(+b.dataset.d)) renderRealm();
  });
  const setBionic = () => { $("bionic").setAttribute("aria-pressed", bionicOn); document.body.classList.toggle("nobionic", !bionicOn); };
  // On a phone the map can be folded away so the panels have the screen, and brought back.
  const foldLabel = () => { const f = document.body.classList.contains("mapfold"), b = $("mapfold"); b.textContent = f ? "Map ▾" : "Map ▴"; b.setAttribute("aria-pressed", f); };
  $("mapfold").onclick = () => { document.body.classList.toggle("mapfold"); foldLabel(); save(); fit(); };
  foldLabel();
  $("bionic").onclick = () => { bionicOn = !bionicOn; bionicPick = true; setBionic(); save(); render(); };
  $("dys").onclick = () => { document.body.classList.toggle("dysfont"); $("dys").setAttribute("aria-pressed", document.body.classList.contains("dysfont")); save(); };
  $("dys").setAttribute("aria-pressed", document.body.classList.contains("dysfont"));
  setBionic();
  document.addEventListener("keydown", e => {
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || !$("card").hidden && !$("card").classList.contains("start") && e.key === " ") return;
    if (e.key === " ") { e.preventDefault(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); timer ? pause() : play(); }
    else if (e.key >= "1" && e.key <= "5") setSpeed(+e.key);
    else if (e.key === "+" || e.key === "=") setSpeed(speed + 1);
    else if (e.key === "-") setSpeed(speed - 1);
  });
  let rt; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(fit, 100); });

  boot(-1);
  fit();
  startCard();
  render();
})();
