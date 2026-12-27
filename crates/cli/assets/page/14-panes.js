  // ---------- realm pane ----------
  // (item 1098) what is left of the new wage workers' own plots since the lords fell
  function plotsRow(s) {
    const p = s.plots; if (!p || !(p[0] > 0)) return "";
    return '<div class="badges plots"><span class="lbl">' + tt("own plots", "own plots") + "</span> " + badge(pct(p[0]) + " left", p[0] > 0.5 ? "" : "orange") + badge(p[1] + (p[1] === 1 ? " year" : " years") + " to go", "") + "</div>";
  }
  // ---------- a window on one figure ----------
  // Raven: a tap on hunger or unrest should land on that figure, not on the top of a page, and
  // a window can offer the situations around it to step through. So: what makes the figure,
  // where it is worst, what is going on that bears on it, and what can be done, each a way on.
  const FIGWIN = { hunger: [15, "Want"], unrest: [4, "Unrest"] };
  let figRan = false;
  function closeFig(resume) { const c = $("card"); if (!c.querySelector(".figwin")) return; c.hidden = true; c.innerHTML = ""; if (resume && figRan) play(); figRan = false; }
  // a button for each lever, leading to the page it lives on
  // after a link to a lever: bring it into view and mark it for a moment
  function leverFocus(name) { if (!name) return; setTimeout(() => { const el = [...document.querySelectorAll("#pane-realm [data-lever]")].find(x => x.dataset.lever === name); if (!el) return; el.scrollIntoView({ block: "center" }); el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1600); }, 30); }
  const goLever = name => ['data-sub-go="' + leverHome(name) + '" data-lever-go="' + esc(name) + '"', name];
  const leverLinks = s => s.levers.filter(l => leverOpen(l)).map(l => '<button data-sub-go="' + leverHome(l[0]) + '" data-lever-go="' + esc(l[0]) + '">' + esc(l[0]) + "</button>").join("");
  function figCard(key) {
    const c = $("card"), s = F.seat, up = !c.hidden && !!c.querySelector(".figwin");
    if (!c.hidden && !up && !c.classList.contains("float")) return;                       // another card has the floor
    if (LEDGERWIN[key]) { ledgerCard(key, up); return; }
    if (key === RATEWIN) { rateCard(up); return; }
    if (key === FLOWWIN) { flowCard(up); return; }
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
    for (const x of cs.slice(0, 4)) sit.push('<button class="linkish" data-ev="cause:' + x[1] + "/" + x[2] + '"><b>' + esc(x[3]) + '</b></button> <span class="chip" style="background:var(--' + RUNG_COL[x[5]] + '-t)">' + RUNGS[x[5]] + '</span> in <button class="linkish" data-goto="' + x[2] + '">' + esc(world.regions[x[2]].name) + "</button>");
    if (cs.length) sit.push((cs.length > 4 ? cs.length - 4 + " more. " : "") + '<button class="linkish" data-sub-go="causes">All causes</button>');
    if (key === "unrest") for (const a of alertsNow().filter(a => /Crisis|rising/.test(a[1]))) sit.push('<b style="color:var(--' + a[0] + '-t)">' + esc(a[1]) + '.</b> <button class="linkish" data-sub-go="' + a[2] + '">See why</button>');
    if (s.bill) { const l = s.laws.find(x => x[0] === s.bill.law); sit.push(rich("On the table: " + (s.bill.repeal ? "repeal of " : "") + (l ? l[1] : "bill") + ".") + ' <button class="linkish" data-sub-go="laws">Laws</button>'); }
    const act = (n, label) => '<button data-figact="' + n + "," + w0 + '"' + (s.funds < world.acts[n][1] ? " disabled" : "") + ' title="' + esc(world.acts[n][3]) + '">' + label + " " + wn + " · " + world.acts[n][1] + "</button>";
    const can = key === "hunger"
      ? act(0, "Send grain to") + '<button data-goto="' + w0 + '" data-gosub="buildings">Build farms in ' + wn + "</button>" + leverLinks(s) + '<button data-sub-go="market">Market</button>'
      : act(2, "Hear petitions in") + act(1, "Garrison") + leverLinks(s) + '<button data-sub-go="causes">Causes</button><button data-sub-go="laws">Laws</button>';
    c.hidden = false; c.classList.remove("start");
    // the harvest, cut from the realm's figures (item 460): grain in store, the hungry
    const gm = (s.market || [])[GRAIN()], cut = key === "hunger" && gm ? wcHarvest(all, gm[6], idx.reduce((a, i) => a + F.r[i][15] * F.r[i][2], 0), "harvest|" + s.polity + "|" + F.y) : "";
    c.innerHTML = '<div class="figwin" data-fig="' + key + '">' + cut + '<h2>' + title + " <b>" + pct(all) + "</b></h2><div>" + rich(g ? g[1] : "") + "</div>" +
      (why.length ? '<div><h3>What makes it, in points</h3><div class="live">' + why.map(([nm, v, tone]) => "<div><span>" + esc(nm) + '</span><b class="' + (tone || "") + '">' + esc(v) + "</b></div>").join("") + "</div></div>" : "") +
      '<div><h3>Where it is worst</h3><div class="live">' + worst.slice(0, 5).map(([i, v]) => '<div><button class="linkish" data-goto="' + i + '">' + esc(world.regions[i].name) + "</button><b>" + pct(v) + "</b></div>").join("") + "</div></div>" +
      (sit.length ? '<div><h3>What is going on</h3><div class="sit">' + sit.map(x => "<div>" + x + "</div>").join("") + "</div></div>" : "") +
      '<div><h3>What you can do</h3><div class="row">' + can + "</div>" + (key === "hunger" ? decsHTML(s, "all", /land \+|tribute −|wages \+/, true) : decsHTML(s, "rule", /unrest −/)) + '<div class="muted">' + rich(key === "hunger" ? "Grain feeds people now and does nothing about why they went short. What your levers take and what the market cannot supply are the lasting causes." : "Listening cools tempers, troops silence them for a season. What makes the anger is above: answer that with levers, laws and what the causes ask.") + "</div></div>" +
      '<div class="row"><button id="figclose" aria-pressed="true">Close</button></div></div>';
  }
  // ---------- the windows behind food, product and the treasury (item 491) ----------
  // The outside review of 16 Dec kept this for after launch (C3): hunger and unrest open a window
  // with the why, the other three figures of the top row gave a tooltip only. Thesis: one more
  // window each. Counter: the Market and the Books already hold these figures in full, and a
  // window that repeats a page is reading for no reward. Synthesis: each window is the short
  // way in: the figure, the few rows that make it today, where it stands region by region,
  // what bears on it now, and buttons to the page and the levers that move it.
  const LEDGERWIN = { "food store": "Food in store", "total product": "Product", treasury: "Treasury" };
  function ledgerCard(key, up) {
    const c = $("card"), s = F.seat, idx = realmIdx(), n0 = x => Math.round(x).toLocaleString();
    if (!up) { figRan = !!timer; pause(); }
    const g = G[key], mk = s.market || [], gi = GRAIN(), gm = mk[gi], rname = i => esc(world.regions[i].name);
    const rows = r => r.length ? '<div class="live">' + r.map(([nm, v, tone]) => "<div><span>" + nm + '</span><b class="' + (tone || "") + '">' + v + "</b></div>").join("") + "</div>" : "";
    const go = i => '<button class="linkish" data-goto="' + i + '">' + rname(i) + "</button>";
    const sit = [];
    let head = "", makes = "", makesT = "", where = "", whereT = "", can = "";
    if (s.pending && s.pending.answer < 0) sit.push("<b>A question waits for you:</b> " + esc(s.pending.title) + '. <button class="linkish" data-figdo="question">Open it</button>');
    if (key === "food store" && gm) {
      const [sup, dem, price, short, imp, , stock] = gm, net = sup + imp - dem;
      head = stock.toFixed(1) + " months";
      makesT = "What fills and empties it, a month";
      makes = rows([["made", "+" + n0(sup), "good"], [imp >= 0 ? "brought in from abroad" : "sold abroad", (imp >= 0 ? "+" : "−") + n0(Math.abs(imp)), imp >= 0 ? "good" : "bad"], ["eaten", "−" + n0(dem), "bad"], ["left over", (net >= 0 ? "+" : "−") + n0(Math.abs(net)), net >= 0 ? "good" : "bad"]].filter(r => !/[+−]0$/.test(r[1]) || r[0] === "left over"));
      const worst = idx.map(i => [i, F.r[i][15]]).sort((a, b) => b[1] - a[1]).slice(0, 5);
      whereT = "Where people go hungry"; where = rows(worst.map(([i, v]) => [go(i), pct(v), v > 0.2 ? "bad" : ""]));
      sit.push(rich("Grain sells at " + price.toFixed(2) + " against the average good at 1.00." + (short > 0.05 ? " " + pct(short) + " of the grain wanted is not to be had." : "")));
      if (s.hand && s.hand[gi] && s.hand[gi][0]) sit.push(rich("Your hand on grain: " + HAND_NAMES[s.hand[gi][0] + 2].toLowerCase() + "."));
      if (stock < 1) sit.push('<b style="color:var(--hunger, var(--instab-hunger))">' + esc("Under a month in store: one bad harvest is a famine.") + "</b>");
      const w0 = worst.length ? worst[0][0] : s.region;
      can = '<button data-figact="0,' + w0 + '"' + (s.funds < world.acts[0][1] ? " disabled" : "") + ' title="' + esc(world.acts[0][3]) + '">Send grain to ' + rname(w0) + " · " + world.acts[0][1] + '</button><button data-goto="' + w0 + '" data-gosub="buildings">Build farms in ' + rname(w0) + '</button><button data-sub-go="market">Market</button><button data-figopen="hunger">Want</button>';
    } else if (key === "total product") {
      const all = mk.reduce((a, m) => a + m[0], 0) || 1;
      head = n0(all) + " a month";
      makesT = "What is made, a month";
      makes = rows(mk.map((m, k) => [k, m[0]]).sort((a, b) => b[1] - a[1]).filter(x => x[1] >= 0.5).slice(0, 8).map(([k, v]) => [(GOOD_GLYPH[k] || "") + " " + esc(world.goods ? world.goods[k] : "good " + k), n0(v) + ' <small class="muted">' + pct(v / all) + "</small>"]));
      const by = idx.map(i => [i, F.r[i][19] || 0]).sort((a, b) => b[1] - a[1]), sumR = by.reduce((a, x) => a + x[1], 0) || 1;
      if (by.length && by[0][1] > 0) { whereT = "Where it is made"; where = rows(by.slice(0, 6).map(([i, v]) => [go(i), pct(v / sumR) + ' <small class="muted">' + (v / sumR * all / Math.max(1, F.r[i][2]) * 1000).toFixed(0) + " a thousand people</small>"])); }
      const out = idx.filter(i => F.r[i][18] > 0.004).sort((a, b) => F.r[b][18] - F.r[a][18]);
      for (const i of out.slice(0, 3)) sit.push(go(i) + ": " + rich(pct(F.r[i][18]) + " of its hands are out on strike or risen."));
      // The credit triangle, slice 1: what the works owe the banks and how the surplus divides
      // between the owners of the works and the owners of money, weighed by what each region
      // makes. Shown only where interest is a figure worth reading (BADGE RULE).
      const cap = idx.filter(i => F.r[i].length > 23 && F.r[i][21] > 0), wsum = cap.reduce((a, i) => a + (F.r[i][19] || 0), 0);
      if (wsum > 0) {
        const wavg = f => cap.reduce((a, i) => a + f(F.r[i]) * (F.r[i][19] || 0), 0) / wsum, owed = wavg(r => r[20]), intr = wavg(r => r[20] * r[21] / 1000), prof = wavg(r => Math.max(0, r[22]));
        if (intr >= 0.001) {
          sit.push(rich("The works owe the banks " + (owed * 100).toFixed(0) + "% of a year's product. Of the surplus, " + pct(prof / (prof + intr)) + " is profit of enterprise and " + pct(intr / (prof + intr)) + " is interest."));
          const hot = cap.filter(i => F.r[i][23] >= 0.5).sort((a, b) => F.r[b][23] - F.r[a][23])[0];
          if (hot !== undefined) sit.push(go(hot) + ": " + rich("interest takes " + pct(Math.min(1, F.r[hot][23])) + " of what the works clear above the cost of replacing worn plant."));
        }
      }
      // (item 514, slice 1: how much of the plant a few houses hold, where capital is concentrated)
      const trust = idx.filter(i => F.r[i].length > 24 && F.r[i][24] >= 0.5).sort((a, b) => F.r[b][24] - F.r[a][24])[0];
      if (trust !== undefined) sit.push(go(trust) + ": " + rich("a few houses hold " + pct(F.r[trust][24]) + " of the plant."));
      const sites = (F.build && F.build.sites) || []; if (sites.length) sit.push(rich(sites.length + (sites.length === 1 ? " building is" : " buildings are") + " going up.") + ' <button class="linkish" data-sub-go="build">Build</button>');
      const shortG = mk.map((m, k) => [k, m[3]]).filter(x => x[1] > 0.25).sort((a, b) => b[1] - a[1]).slice(0, 3);
      if (shortG.length) sit.push(rich("Short on the market: " + shortG.map(([k, v]) => world.goods[k].toLowerCase() + " (" + pct(v) + ")").join(", ") + ".") + ' <button class="linkish" data-sub-go="market">Market</button>');
      can = (F.rate ? '<button data-figopen="' + RATEWIN + '">Rate of profit</button>' : "") + '<button data-figopen="' + FLOWWIN + '">In and out</button><button data-sub-go="build">Build</button><button data-sub-go="market">Market</button>' + leverLinks(s);
    } else {
      const B = F.book, sum = (k, ix) => ix.reduce((a, i) => a + (B[k][i] || 0), 0), sg = v => (v > 0 ? "+" : v < 0 ? "−" : "") + n0(Math.abs(v));
      head = n0(s.treasury);
      if (B) {
        const none = B[0].every(x => Math.abs(x) < 0.5), k = none ? 1 : 0;
        makesT = none ? "The books, this year so far" : "The books, last year";
        const lines = BOOK.map((h, i) => [h, B[k][i] || 0]).filter(r => Math.abs(r[1]) >= 0.5).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 7);
        makes = rows(lines.map(([h, v]) => [esc(h), sg(v), v > 0 ? "good" : "bad"]).concat([["in all", sg(B[k].reduce((a, x) => a + x, 0)), B[k].reduce((a, x) => a + x, 0) >= 0 ? "good" : "bad"]]));
        const sitesB = (F.build && F.build.sites) || [], toBuild = sitesB.reduce((a, [, gg, done, months]) => a + world.buildings[gg][3] * Math.max(0, months - done), 0);
        const hand = s.hand && world.handK ? s.hand.reduce((a, [l], gg) => a + handYear(gg, l, s), 0) : 0, left = s.treasury + (B[0][0] || 0) + hand - toBuild, claim = hoardClaim(left, s), next = left - claim;
        whereT = "What is promised"; where = rows([["the realm's take, if next year is like the last", sg(B[0][0] || 0), "good"]].concat(Math.abs(hand) > 0.5 ? [["levies and subsidies on goods, a year", sg(hand), hand > 0 ? "good" : "bad"]] : [], toBuild > 0.5 ? [[esc(sitesB.length + (sitesB.length === 1 ? " building" : " buildings") + " on order, to finish"), sg(-toBuild), "bad"]] : [], claim > 0.5 ? [["claimed from the hoard", sg(-claim), "bad"]] : [], [["a year from now, about", n0(next), next < 0 ? "bad" : ""]]));
        if (next < 0) sit.push('<b style="color:var(--red-t)">' + esc("At this pace the treasury runs dry within the year. Sites stand idle and subsidies stop when it does.") + "</b>");
      }
      const cr = s.credit;
      // (item 495: who lends, and what a year of the debt costs, by the bank law in force)
      const LENDER = ["the financiers' houses", "the note-printing houses", "the chartered bank", "the central bank"];
      if (cr) { if (s.treasury < 0) sit.push(rich("Owed: " + n0(-s.treasury) + " of " + cr[1].toLocaleString() + " before a default" + (cr.length > 5 ? ", to " + LENDER[cr[5] + 1] + " at " + (cr[4] / 10) + " in 100 a year" + (cr[5] === 2 ? " after the half that comes home" : "") : "") + ".")); sit.push(rich(cr[2] > 0 ? "Credit is shut for " + cr[2] + (cr[2] === 1 ? " more year." : " more years.") : "The realm may still borrow " + n0(cr[0] + Math.min(0, s.treasury)) + ".")); }
      if ((F.wars || []).some(w => w.mine)) sit.push(rich("At war: the war draws " + F.upkeep + " a year.") + ' <button class="linkish" data-sub-go="war">War</button>');
      can = '<button data-sub-go="budget">Books</button><button data-sub-go="market">Levies and aid</button>' + leverLinks(s);
    }
    c.hidden = false; c.classList.remove("start");
    c.innerHTML = '<div class="figwin ledgerwin" data-fig="' + esc(key) + '"><h2>' + LEDGERWIN[key] + " <b>" + head + "</b></h2><div>" + rich(g ? g[1] : "") + "</div>" +
      (makes ? "<div><h3>" + makesT + "</h3>" + makes + "</div>" : "") + (where ? "<div><h3>" + whereT + "</h3>" + where + "</div>" : "") +
      (sit.length ? '<div><h3>What is going on</h3><div class="sit">' + sit.map(x => "<div>" + x + "</div>").join("") + "</div></div>" : "") +
      '<div><h3>What you can do</h3><div class="row">' + can + "</div></div>" +
      '<div class="row"><button id="figclose" aria-pressed="true">Close</button></div></div>';
  }
  // ---------- the rate of profit and its countertendencies (item 512, slice 2) ----------
  // Thesis: a profit figure on the top row. Counter: one more number explains nothing, and the
  // six things capital does about a falling rate already sit on four pages with no word that
  // they are one system. Synthesis: a window with the rate, the two rates it is read against,
  // and one row for each of Marx's six (Capital III ch. 14): the engine's figure this year,
  // which way that figure pushed the rate since last year, and a button to what moves it.
  const RATEWIN = "rate of profit";
  // (the last has two halves, Ghosthermes, 24 Dec: capital content with interest stays out of the
  // levelling and lifts the general rate, but the rate shown above is taken after interest)
  // each: name, [the figure, what it counts], +1 where a rise in the figure lifts the rate, where to go
  // (Ghosthermes, 23 Dec: "not clear as to what descriptor applies to what number. add some ui
  // badging to correlate": every figure stands in its own badge, with what it counts beside it)
  const RATE6 = [
    ["Intensity of labour", v => [v + "%", "of the usual pace (" + (STEPS["Pace of work"] || [])[Math.max(0, Math.min(4, Math.round((v - 80) / 10)))] + ")"], 1, s => leverGo(s, "Pace of work")],
    ["Wages under the value of labour power", v => [v + "%", "of a worker's keep, paid as wages"], -1, s => leverGo(s, "Wage pressure")],
    ["Cheaper constant capital", v => [v + "%", "of the usual price of tools"], -1, () => '<button data-sub-go="market">Market</button>'],
    ["Relative overpopulation", v => [(v / 10).toFixed(1) + "%", "of wage workers without work"], 1, () => '<button data-sub-go="laws">Laws</button>'],
    ["Trade and capital abroad", v => [Math.round(v) + (Math.round(v) === 1 ? " level" : " levels"), "of plant held abroad"], 1, () => '<button data-sub-go="laws">Laws</button>'],
    ["Capital that settles for interest", v => [(v / 10).toFixed(1) + "%", "of the surplus paid as interest"], 1, () => '<button data-sub-go="laws">Laws</button>', ["general rate", "what works keep"]],
  ];
  const leverGo = (s, name) => s.levers.some(l => l[0] === name) ? '<button data-sub-go="' + leverHome(name) + '" data-lever-go="' + esc(name) + '">' + esc(name) + "</button>" : "";
  // last year's figures, kept by the page while it is open (a loaded game shows no arrows its first year)
  let rateSeen = null;
  function rateNote() {
    if (!F || !F.rate) { rateSeen = null; return; }
    // (last year's figures only from the year just before: after a load, a replay or a new game
    // the kept figures are another year's or another game's, and the count starts afresh)
    if (rateSeen && F.y === rateSeen.y) rateSeen.now = F.rate.slice();
    else rateSeen = { y: F.y, now: F.rate.slice(), prev: rateSeen && F.y === rateSeen.y + 1 ? rateSeen.now : null };
  }
  { const ratePull = pull; pull = function () { ratePull(); rateNote(); }; }
  function rateCard(up) {
    const c = $("card"), s = F.seat, R = F.rate;
    if (!R) return;
    if (!up) { figRan = !!timer; pause(); }
    rateNote();
    const num = x => (x / 10).toFixed(1), prev = rateSeen && rateSeen.prev;
    const tone = R[0] < R[1] ? "bad" : R[0] >= R[2] ? "good" : "";
    const six = RATE6.map(([name, word, sign, go, halves], k) => {
      const v = R[3 + k], d = prev ? (v - prev[3 + k]) * sign : 0, [fig, counts] = word(v);
      const way = !prev || d === 0 ? '<i class="muted">' + (prev ? "held" : "–") + "</i>" : halves ? "<span>" + halves.map((h, j) => (d > 0) === (j === 0) ? '<i class="good">▲ ' + h + "</i>" : '<i class="bad">▼ ' + h + "</i>").join("<br>") + "</span>" : d > 0 ? '<i class="good">▲ lifted the rate</i>' : '<i class="bad">▼ lowered the rate</i>';
      return '<div data-rate6="' + k + '"><b class="rbadge">' + esc(fig) + '</b><span class="r6n"><span>' + esc(name) + "</span><small>" + esc(counts) + "</small></span>" + way + '<span class="row">' + go(s) + "</span></div>";
    }).join("");
    // one scale for the rate and the two rates it is read against: each has a pin on the scale
    // and a tile under it in the pin's own colour, so a figure and its name are never apart
    const top = Math.max(R[0], R[2], 1) * 1.25, at = x => Math.max(0, Math.min(100, x / top * 100)).toFixed(1);
    const pin = (k, x) => '<i class="rk-' + k + '" style="left:' + at(x) + '%"></i>';
    const tile = (k, x, what) => '<div class="rk-' + k + '"><b>' + num(x) + "</b><span>" + what + "</span></div>";
    const stands = tone === "bad" ? "under the floor: worn plant is only partly replaced" : tone === "good" ? "at the pace or over: plant keeps up with hands and productivity" : "between floor and pace: worn plant is replaced, but growth falls behind hands and productivity";
    c.hidden = false; c.classList.remove("start");
    c.innerHTML = '<div class="figwin ledgerwin ratewin" data-fig="' + RATEWIN + '"><h2>' + tt("rate of profit", "Rate of profit") + ' <b class="' + tone + '">' + num(R[0]) + "% a year</b></h2>" +
      '<div class="ratestand"><span class="rbadge rk-now ' + tone + '">' + stands + "</span></div>" +
      '<div class="ratescale" aria-hidden="true">' + pin("floor", R[1]) + pin("pace", R[2]) + (prev ? pin("ago", prev[0]) : "") + pin("now", R[0]) + "</div>" +
      '<div class="live">' + tile("floor", R[1], "<em>floor</em> just replaces worn plant") + tile("pace", R[2], "<em>pace</em> plant keeps up with hands and productivity") +
      (prev ? tile("ago", prev[0], "<em>a year ago</em> the rate then") : "") + "</div>" +
      '<div><h3>' + tt("countertendencies", "The six countertendencies") + '</h3><div class="rate6h"><span>this year</span><span>what it counts</span><span>since last year</span><span>change it at</span></div><div class="rate6">' + six + "</div></div>" +
      '<div class="row"><button data-figopen="total product">Product</button><button id="figclose" aria-pressed="true">Close</button></div></div>';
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
    if (!s || s.over || !started || (!c.hidden && !up && !c.classList.contains("float"))) return;
    const kind = key.slice(0, key.indexOf(":")), id = key.slice(kind.length + 1);
    let t = threads[key];
    if (!t && kind === "strain" && world.regions[+id]) t = { key, beats: [], title: +id === s.region ? "Strain in the capital" : "Strain in " + world.regions[+id].name, reg: +id, face: null };
    if (!t && kind === "cause") { const [ck, cr] = id.split("/").map(Number), x = (s.causes || []).find(x => x[1] === ck && x[2] === cr); if (x) t = { key, beats: [], title: x[3], reg: cr, face: x[17] }; }
    if (!t && kind === "war" && F.pn[+id] && (s.borders || []).some(x => x[0] === +id)) t = { key, beats: [], title: "The " + F.pn[+id], reg: s.region, face: null };
    if (!t) return;
    if (!up) { figRan = !!timer; pause(); }
    const reg = t.reg, mine = reg >= 0 && !!(F.r[reg] && F.r[reg][14]), rn = reg >= 0 && world.regions[reg] ? world.regions[reg].name : "";
    // the place it is happening is the place selected, so the map shows it and its acts are known
    if (mine && kind !== "war" && sel !== reg) { sel = reg; X.frame_json(sel); F.sel = read().sel; drawMap(); }
    const chip = (txt, col) => '<span class="chip" style="background:var(--' + col + '-t)">' + txt + "</span>";
    let clock = "", body = "", can = "", links = "", wmode = "", cut = "", wown = "";
    if (kind === "cause") {
      const [ck, cr] = id.split("/").map(Number), cs = (s.causes || []).filter(x => x[1] === ck && x[2] === cr).sort((a, b) => b[5] - a[5]);
      if (cs.length) {
        const x = cs[0], rung = x[5];
        clock = chip(RUNGS[rung], RUNG_COL[rung]) + "<span>" + esc(rung === 0 ? "Next: a strike, if the petition goes unanswered." : rung === 1 ? (x[18] ? "Next: a rising, within months." : "Next: a rising, if the strike gathers strength. Unanswered for a year, it is spent: the strikers go back, poorer and better organised, and it is a petition again.") : "It has risen. It burns out, or it wins.") + "</span>";
        body = cs.map(x => causeCard(x, s, !!t.face)).join("");
        cut = wcStrike(x, key + "|" + F.y);   // a strike or a rising, cut from its figures (item 460)
      } else clock = chip("Quiet", "green") + "<span>Nobody is organised around this now.</span>";
      if (mine && cs.length) can = actBtns(reg, [2, 1]);
      { const sib = (s.causes || []).filter(x => x[1] === ck).length; links = '<button data-sub-go="causes">' + esc(WIDE.has(ck) ? (MOVE_NAME[ck] || "The movement") + ": " + (sib > 1 ? "all " + sib + " chapters" : "its one chapter") : "All movements and causes") + "</button>"; }
    } else if (kind === "strain") {
      const x = (F.risks || []).find(r => r[0] === reg);
      if (x && mine) {
        body = riskHTML(s, reg);
        can = actBtns(reg, F.r[reg][15] > 0.2 ? [0, 2, 1] : [2, 1]);
      } else clock = chip("Quiet", "green") + "<span>" + esc(mine ? "The pressure has eased." : (F.r[reg][1] === s.polity ? rn + " is still in your realm, under another order. Your laws do not run there." : rn + " is no longer yours.")) + "</span>";
      links = leverLinks(s) + (mine ? '<button data-goto="' + reg + '">Open ' + esc(rn) + "</button>" : "");
    } else if (kind === "war") {
      const q = +id; if (polMode(q) >= 0) wmode = polMode(q);   // the neighbour's own order (slice 5)
      const th = (F.threat || []).find(x => x[0] === q), at = (F.wars || []).find(w => w.mine && w.a.concat(w.b).includes(q)), nm = F.pn[q] || "neighbour";
      clock = at ? chip("At war", "red") + "<span>" + esc("Since year " + at.since + ": " + warAge(at.age) + ".") + "</span>"
        : th && th[2] >= 0.85 ? chip(th[1] > 0 ? "Threat" : "Watchful", th[1] > 0 ? "red" : "orange") + "<span>" + esc(th[2].toFixed(1) + " times your strength in arms." + (th[1] > 0 ? " About " + Math.max(1, Math.round(th[1] * 100)) + " in 100 for a declaration in the next five years." : "")) + "</span>"
        : chip("Quiet", "green") + "<span>" + esc("The " + nm + " does not outmatch you now.") + "</span>";
      const arm = s.levers.find(l => /Retainers|Security/.test(l[0]));
      const ag = (world.goods || []).indexOf("arms"), ab = ag >= 0 && world.buildings[ag] ? world.buildings[ag][0] : "";
      const wi = (F.wars || []).findIndex(w => w.mine && w.a.concat(w.b).includes(q));
      if (wi >= 0) body = warCard(F.wars[wi], wi, s);
      clock += qm("Strength in arms", "People, the arms they hold, the tools behind them and the armed men you keep. A realm that makes war strikes the neighbours it outmatches, so the answer to a threat is to stop being outmatched, or to find the war first.");
      // (item 274: the window had only ways out to other pages. A neighbour in arms now has two
      // choices of its own, both the engine's own and both already on the War and Market pages:
      // find the war first, and shut the border or open it again.)
      const bd = (s.borders || []).find(x => x[0] === q);
      wown = besideCommune(q);   // (item 782: a commune next door, or a sister commune)
      if (!at && bd) {
        const shut = bd[1] === 2;
        wown += '<div class="borders"><div class="border"><span class="bn"><i style="background:' + MODE_COL[bd[3]] + '"></i>' + esc("Your border with the " + nm) + '</span><small class="muted">' + esc("yours " + STANCE_WORD[bd[5]] + " · theirs " + STANCE_WORD[bd[2]]) + '</small><span class="bs">' + [[3, "follow policy"], [2, "embargo"]].map(([n, l]) => '<button data-border="' + q + "," + n + '" aria-pressed="' + (shut === (n === 2)) + '">' + l + "</button>").join("") + "</span></div></div>";
      }
      links = (!at ? declareBtn(q) : "") + (ab && !at ? '<button data-sub-go="build" data-open-dk="bld' + ag + '">Build: ' + esc(ab) + "</button>" : "") + (arm ? "<button " + goLever(arm[0])[0] + ">" + esc(arm[0]) + "</button>" : "") + '<button data-sub-go="war">Open the War tab</button>';
    } else {
      const asked = s.pending && s.pending.answer < 0 && key.startsWith("dil:" + s.pending.title + "/");
      clock = asked ? chip("Asked", "red") + "<span>It is waiting for your answer.</span>" : chip("Gathering", "yellow") + "<span>Not yet asked. When it comes to a head the clock stops and it is put to you.</span>";
      if (asked) links = '<button data-figdo="question">Open the question</button>';
    }
    const decs = EV_HELPS[kind] ? decBtns(s, "all", EV_HELPS[kind], true) : "";
    const bs = t.beats, story = bs.length ? '<div class="runup"><h3>The story so far</h3>' + bs.slice(-5).map((b, k, a) => "<div><b" + (k === a.length - 1 ? ' class="now"' : "") + ">Y " + b[0] + "</b> " + rich(b[2]) + "</div>").join("") + "</div>" : "";
    const kick = { cause: "A cause", strain: "Strain", war: kind === "war" && body ? "A war" : "A neighbour in arms", dil: "A question gathering" }[kind] || "Brewing";
    c.hidden = false; c.classList.remove("start");
    c.innerHTML = '<div class="figwin evwin" data-ev="' + esc(key) + '"' + (wmode !== "" ? ' data-mode="' + wmode + '"' : "") + '><h3>' + kick + (rn && kind !== "war" ? " in " + esc(rn) : "") + " · year " + F.y + "</h3>" + cut + "<h2>" + esc(t.title) + "</h2>" +
      whoHTML(t.face, kind === "cause" ? "leads it." : kind === "war" ? "is behind it." : "stands in the middle of it.", true) +
      (clock ? '<div class="clock">' + clock + "</div>" : "") + (kind === "strain" || kind === "war" ? body + wown + story : story + body) +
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
    const brd = e.target.closest("[data-border]"); if (brd && fw.dataset.ev) { const [q, n] = brd.dataset.border.split(",").map(Number); X.set_border(q, n); pull(); render(); eventCard(fw.dataset.ev); return; }
    // from one figure's window to another's (food to hunger): the clock stays stopped
    const fo = e.target.closest("[data-figopen]"); if (fo) { figCard(fo.dataset.figopen); return; }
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
    // (item 930) a local body in the hands of the class the order lives on
    const theirs = F.r.filter((r, i) => r[14] && r[0] !== 2 && ((tiersOf(i) || [])[4] || [])[1] === 2).length;
    if (theirs) out.push(["orange", theirs === 1 ? "The ruled hold a local body" : "The ruled hold " + theirs + " local bodies", "overview"]);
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
    if (tot.hunger >= 0.4) out.push(["orange", "Want " + pct(tot.hunger), "overview"]);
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
    el.innerHTML = a.length ? a.map(([col, text, sub]) => '<button data-alert="' + sub + '" style="border-color:var(--' + col + ");color:var(--" + col + '-t)">' + esc(text) + "</button>").join("") : '<button aria-hidden="true" tabindex="-1" style="visibility:hidden">·</button>';
  }
  // ---------- the classes of the realm ----------
  const ROLE_OF = [0, 2, 1, 0, 1, 2, 3, 2, 0, 0], ROLE_NAME = ["rules", "middle", "works", "unwaged"], ROLE_COL = ["class-0", "class-1", "class-2", "class-3"];
  // Victoria 3's population panel: a card for each class, uppermost first. A face, how many
  // they are, what they live on, how far they can act, which laws they stand for, and what
  // they are doing about it.
  const LEAN = [["atomised", "lean-0"], ["aware", "lean-1"], ["turned to reaction", "lean-2"], ["a vanguard", "lean-3"]];
  // (item 462, Raven 9 Dec: capital's owners and bankers were called a vanguard.) The four
  // parts of a class's consciousness are named by where the class stands: the ruled's clearest
  // and most organised are a vanguard, the rulers' are their hard core, and the middle's are
  // its radicals; the third part is whoever has gone over to the other side.
  const LEAN_BY_ROLE = [["at their ease", "aware", "won over to reform", "die-hard"], ["atomised", "aware", "behind the rulers", "radicals"], ["atomised", "aware", "turned to reaction", "a vanguard"], ["atomised", "aware", "turned to reaction", "a vanguard"]];
  const leanName = (k, q) => LEAN_BY_ROLE[ROLE_OF[k]][q];
  const classFace = k => '<img class="face big" alt="" src="' + faceURL(["The " + CLASSES[k], k, 0, 0, CLASSES[k], Math.floor(nowYear() / 5) * 5 - 36, -1, F.seat ? F.seat.region : -1], nowYear()) + '">';
  // What a head of the class goes short of (item 276): grain, fuel, cloth, after what its
  // income buys at the stalls and what the stalls lack.
  function shortRow(short) {
    if (!short) return "";
    const names = [0, 1, 3].map(g => world.goods[g]), bad = short.map((x, j) => [x, names[j]]).filter(([x]) => x >= 0.05);
    return '<div class="strow"><span>goes short of</span><b style="color:var(--' + (bad.length ? (Math.max(...short) >= 0.3 ? "red" : "orange") : "green") + '-t)">' + (bad.length ? bad.map(([x, nm]) => esc(nm) + " " + pct(x)).join(", ") : "nothing") + '</b><span class="muted">' + esc("of its grain, fuel and cloth") + "</span></div>";
  }
  // The gap inside a class (item 544): its richest tenth over its poorest, then the three figures
  // the gap is read from, in subsistence units like "lives on".
  // (what parts a class's incomes or closes them, in the order of the engine's `gap::CAUSES`)
  const GAP_CAUSES = ["concentration", "share companies", "the Anti-trust act", "the skilled trades", "union rights", "debt", "the cartel's prices", "enclosure", "cooperatives", "the charter of commons", "the land tax", "land to the nation", "rule by experts", "rotation and levelled pay"];
  function gapRow(t, by, split, up) {
    if (!t || !(t[0] > 0)) return "";
    const gap = t[2] / t[0], col = t[0] < 1 ? "red" : gap >= 6 ? "orange" : "fg";
    return '<div class="strow gaprow" data-gap="' + gap.toFixed(1) + '"><span>' + tt("class gap", "gap") + '</span><b style="color:var(--' + col + '-t)">' + gap.toFixed(1) + "×</b><span>" +
      [["poorest tenth", t[0]], ["middle", t[1]], ["richest tenth", t[2]]].map(([nm, x]) => '<span class="muted">' + nm + '</span> <b' + (x < 1 ? ' style="color:var(--red-t)"' : "") + ">" + x.toFixed(2) + "</b>").join(" · ") + "</span></div>" +
      ((by || []).length ? '<div class="strow gapby"><span></span><span>' + by.slice().sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).map(([k, x]) => '<span class="badge" data-gapby="' + k + '" style="border-color:var(--' + (x > 0 ? "orange" : "green") + ')" title="' + esc(x > 0 ? "pulls the class's incomes apart" : "draws the class's incomes together") + '">' + (x > 0 ? "▲ " : "▼ ") + esc(GAP_CAUSES[k] || "") + "</span>").join(" ") + "</span></div>" : "") +
      // (far enough apart, the class no longer acts as one: `gap::split` in the engine)
      (split >= 0.02 && up >= 0 ? '<div class="strow gapsplit" data-split="' + split.toFixed(2) + '"><span>' + tt("class gap", "split") + '</span><b style="color:var(--orange-t)">' + pct(split / 0.5) + "</b><span>" + rich("on laws it leans toward the " + CLASSES[up] + ", and it gains organisation " + pct(split) + " more slowly") + "</span></div>" : "");
  }
  function classesHTML(s) {
    const cs = (F.cls || []).slice().sort((a, b) => ROLE_OF[a[0]] - ROLE_OF[b[0]] || b[1] - a[1]); if (!cs.length) return "";
    const all = cs.reduce((a, c) => a + c[1], 0) || 1, mean = cs.reduce((a, c) => a + c[1] * c[2], 0) / all;
    const own = F.r.filter(x => x[14]), want = own.reduce((t, x) => t + x[15] * x[2], 0) / Math.max(1, own.reduce((t, x) => t + x[2], 0));
    const ruled = (cs.filter(c => ROLE_OF[c[0]] === 2).sort((a, b) => b[1] - a[1])[0] || [-1])[0];
    const wants = k => (world.works || []).filter(w => w[5] === CLASSES[k]).map(w => w[0].toLowerCase());
    return "<div><h3>Classes of your realm" + qm("Classes of your realm", "Who lives in your realm, uppermost first. Lives on: what a head of that class has to live on, where 1.00 is bare subsistence, set against the mean of your realm. Clarity is how far they see who rules them and organisation how far they can act together: the two together are what end reigns. The bar under them is how the class leans. A class is for a law that serves it and against one that does not, and its weight moves the bill.") + '</h3>' +
      // counted figures (item 459): how many each class is, before what each lives on
      cfRows(cs.map(c => cfClass(c[0], c[1], { hungry: c[2] < 1 ? c[1] : 0, title: cap1(CLASSES[c[0]]) + ": " + cfNum(c[1]) + (c[2] < 1 ? ", below subsistence" : "") }))) +
      '<div class="strata">' +
      cs.map(c => {
        const [k, n, inc, cl, org, , sub, short, pays] = c, r = ROLE_OF[k], best = sub.indexOf(Math.max(...sub)), w = wants(k), nm = CLASSES[k];
        const side = (s.clout || []).findIndex(x => x[0] === k), ck = side >= 0 ? s.clout[side] : null;
        const sol = inc < 1 ? ["below subsistence", "red"] : inc < 0.75 * mean ? ["well under the realm's mean", "orange"] : inc <= 1.25 * mean ? ["about the realm's mean", "yellow"] : ["above the realm's mean", "green"];
        const lawBtn = l => '<button class="linkish" data-lawopen="' + l[0] + '">' + (l[7] ? "● " : "") + esc(l[1]) + "</button>";
        const forL = side < 0 ? [] : (s.laws || []).filter(l => l[12] && l[12][side] > 0.25), agL = side < 0 ? [] : (s.laws || []).filter(l => l[12] && l[12][side] < -0.25);
        const mine = (s.causes || []).filter(x => x[12] === nm);
        return '<div class="stratum" style="border-top-color:var(--' + ROLE_COL[r] + ')"><div class="sthead">' + classFace(k) + "<div><b>" + esc(cap1(nm)) + '</b><span><span class="chip" style="background:var(--' + ROLE_COL[r] + "-t)" + '">' + ROLE_NAME[r] + "</span></span><small>" + Math.round(n).toLocaleString() + " people · " + (n / all < 0.005 ? "under 1%" : pct(n / all)) + '</small><div class="gbar" style="width:100%"><i style="width:' + Math.round(n / all * 100) + "%;background:var(--" + ROLE_COL[r] + ')"></i></div></div></div>' +
          '<div class="strow"><span>lives on</span><b style="color:var(--' + sol[1] + '-t)">' + inc.toFixed(2) + '</b><span style="color:var(--' + sol[1] + '-t)">' + sol[0] + "</span></div>" +
          // (item 987: the class want is counted among says so. The page read "goes short of nothing" beside a
          // top bar at 79% want: want is living below what the class has come to count on, not going without)
          (r === 2 && k === ruled && want >= 0.005 ? '<div class="strow"><span>' + tt("hunger", "in want") + '</span><b style="color:var(--' + (want >= 0.5 ? "red" : want >= 0.2 ? "orange" : "fg") + '-t)">' + pct(want) + '</b><span class="muted">' + esc("live on less than counts as enough") + "</span></div>" : "") +
          gapRow(c[9], c[10], c[11], c[12]) +
          shortRow(short) +
          (pays > 0.005 ? '<div class="strow"><span>' + tt("take", "hands over") + "</span><b>" + pct(pays) + "</b><span>" + rich("of the realm's take") + "</span></div>" : "") +
          (k === 9 ? "<small>" + rich("They live by ground rent and spend it: none of it is ploughed back. The Books page shows what they drew.") + "</small>" : "") +
          '<div class="meters">' + meter(tt("clarity", "clarity"), cl, C("aqua"), cl.toFixed(2)) + meter(tt("organisation", "organisation"), org, C("aqua"), org.toFixed(2)) + "</div>" +
          '<div class="lean">' + sub.map((x, q) => x > 0.005 ? '<i style="flex:' + x.toFixed(3) + ";background:var(--" + LEAN[q][1] + ')" title="' + esc(leanName(k, q) + " " + pct(x)) + '"></i>' : "").join("") + "</div>" +
          // (item 554: how the class leans and what it weighs, as badges; the creed stays a sentence)
          '<div class="rbadges"><span class="rbadge" style="--c:var(--' + LEAN[best][1] + ')">mostly ' + esc(leanName(k, best)) + ' <b class="fig">' + pct(sub[best]) + "</b></span>" + (sub[3] >= 0.1 && best !== 3 ? '<span class="rbadge" style="--c:var(--' + LEAN[3][1] + ')">' + esc(leanName(k, 3)) + ' <b class="fig">' + pct(sub[3]) + "</b></span>" : "") + (ck ? '<span class="rbadge" style="--c:var(--' + (ck[1] < 0.05 ? "dim" : "chrome") + ')"' + (ck[1] < 0.05 ? ' title="' + esc("Marginal: its view on a bill is not counted.") + '"' : "") + ">" + tt("clout", "clout") + ' <b class="fig">' + pct(ck[1]) + "</b>" + (ck[1] < 0.05 ? " · marginal" : "") + "</span>" : "") + "</div>" +
          "<small>" + rich((ck ? "Reads laws through " + creedName(ck[4]) + (ck[5] >= 0 && ck[5] !== ck[4] ? ", and, as far as it does not see who rules it, " + creedName(ck[5]) : "") + "." : "")) + "</small>" +
          (forL.length ? '<small><span class="good">for</span> ' + forL.map(lawBtn).join(", ") + "</small>" : "") +
          (agL.length ? '<small><span class="bad">against</span> ' + agL.map(lawBtn).join(", ") + "</small>" : "") +
          (mine.length ? "<small>" + (mine.length === 1 ? "A cause of theirs: " : "Causes of theirs: ") + mine.map(x => '<button class="linkish" data-ev="cause:' + x[1] + "/" + x[2] + '">' + esc(x[3]) + '</button> <span class="chip" style="background:var(--' + RUNG_COL[x[5]] + '-t)">' + RUNGS[x[5]] + "</span>").join(", ") + "</small>" : "") +
          (w.length ? "<small>" + rich("Wants built: " + w.join(", ") + ".") + "</small>" : "") + "</div>";
      }).join("") + "</div></div>";
  }
  // ---------- a reign, summed up ----------
  // a reign's figures from its start to its end (or now), named as the chronicle names it; read
  // by the summary below and by the reign copied as text (item 223)
  function reignData(r) {
    const [mode, from, to, peak, a, b, built, laws, wars, spent, aims, account, toll, blows] = r; if (!a || !b) return null;
    const who = ["The lords", "Capital", "The councils", "The Directorate", "The warband"][mode];
    if (!(b[1] > 0)) return { head: who + ", from year " + from, name: "", rows: [], fresh: true };
    const years = (to < 0 ? F.y : to) - from, ch = (x, y, f) => f(x) + (f(x) === f(y) ? "" : " → " + f(y)), int = x => Math.round(x).toLocaleString();
    // (item 985: tools a head half as many again was enough to be called plenty, so lords who left a
    // quarter of their people dead and two in five hungry were "remembered as the Years of Plenty")
    const lean = b[3] >= 0.3 && b[3] > a[3] || b[1] < a[1] * 0.8 && b[0] >= a[0];
    // (item 1031: a realm annexed after a lost war, and one overturned with unrest at 40%, were
    // both "remembered as the Quiet Years")
    const fallen = F.seat && F.seat.over && F.seat.reigns[F.seat.reigns.length - 1] === r;
    const name = fallen ? "the Fallen" : wars >= 2 && b[0] > a[0] ? "the Conqueror" : wars >= 2 ? "the Warlike" : built >= 5 ? "the Builder" : laws >= 3 ? "the Lawgiver" : b[3] >= 0.5 ? "the Hungry Years" : lean ? "the Lean Years" : b[4] >= 0.5 ? "the Angry Years" : b[2] > a[2] * 1.5 && b[3] < 0.3 ? "the Years of Plenty" : years < 10 ? "the Brief" : b[0] < a[0] ? "the Shrinking" : b[4] >= 0.4 ? "the Restless Years" : years >= 40 ? "the Long Peace" : "the Quiet Years";
    const rows = [["Years", years], ["Regions", ch(a[0], b[0], int)], ["People", ch(a[1], b[1], int)], ["Tools a head", ch(a[2], b[2], x => x.toFixed(1))], ["Want", ch(a[3], b[3], pct)], ["Unrest", ch(a[4], b[4], pct)], ["Best goal number", int(peak)], ["Works finished", built], ["Laws enacted", laws], ["Wars declared", wars], ["Treasury paid out", int(spent)], ["Aims reached", aims + " of 3"], ["Blows taken", blows], ["The rulers' account", int(account)], ["The toll on the ruled", "−" + int(toll)], [tt("legacy", "Legacy") + " of this reign", "<b>" + signed(account - toll) + "</b>"]];
    return { head: who + ", year " + from + (to < 0 ? " to now" : " to " + to), name, rows, fresh: false };
  }
  function reignSum(r) {
    const d = reignData(r); if (!d) return "";
    if (d.fresh) return '<div class="reignsum"><h3>' + esc(d.head) + '</h3><div class="muted">' + rich("This reign has only just begun.") + "</div></div>";
    return '<div class="reignsum"><h3>' + esc(d.head) + " · remembered as " + d.name + "</h3>" + reignVerdictHTML(r, d) + '<details class="account"><summary>The full account</summary><table class="goods">' + d.rows.map(x => "<tr><td>" + x[0] + '</td><td class="num">' + x[1] + "</td></tr>").join("") + "</table></details>" +
      '<div class="row"><button data-copyreign="' + F.seat.reigns.indexOf(r) + '">Copy this reign as text</button><button data-copylink="1">Copy this world\'s link</button><span class="muted copymsg"></span></div></div>';
  }
  // ---------- rupture risk: how close the break is, and what feeds it ----------
  // (Calm, Tense or Breaking, 0 to 2, from one row of F.risks. The start card reads it too
  // (item 658), so the word said where a seat is chosen is the word its page opens on. The seat
  // offered first is picked by the same bands in crates/web/src/lib.rs: move them together.)
  function riskLevel(c) {
    const [, near, chance, , , grace, , , tri, ahead] = c;
    return tri ? (grace > 0 ? (near >= 1 ? 1 : 0) : chance > 0 || near >= 1 ? 2 : near >= 0.8 || ahead ? 1 : 0) : grace > 0 ? (near >= 0.6 ? 1 : 0) : chance > 0 ? 2 : near >= 0.6 ? 1 : 0;
  }
  function riskHTML(s, reg) {
    const cap = reg === undefined || reg === s.region, bare = reg !== undefined, R = F.risks || [], c = R.find(x => x[0] === (bare ? reg : s.region));
    if (!c) return "";
    const [ri, near, chance, fall, to, grace, feeds, settling, tri, ahead, lords, councils, long] = c, name = world.regions[ri].name;
    // (an order that breaks from its contradictions: a limit reached is one turn of the year from a crisis,
    // and capital's class antagonism stands near two thirds of its limit in ordinary years)
    const level = riskLevel(c);
    const word = ["Calm", "Tense", "Breaking"][level], col = [C("green"), C("orange"), C("red")][level];
    const top = feeds.filter(f => f[1] >= 0.08).sort((a, b) => b[1] - a[1]).slice(0, 2);
    let t = grace > 0 ? (settling ? "New rulers have only just taken over in " + name + ", so no crisis can start there yet." : name + " has only just come out of a crisis, so another cannot start there yet.") + (near >= 1 ? " The causes of the next one are already building up." : "")
      : chance >= 1 ? "A crisis will start in " + name + " when this year ends."
      : chance > 0 ? "A crisis can start in " + name + " in any year now. The chance is about " + Math.round(chance * 100) + " in 100 each year."
      : tri ? (near >= 1 ? "One cause has reached 100% in " + name + ". If it is still there when this year ends, a crisis starts." : "The strongest cause in " + name + " stands at " + pct(Math.min(1, near)) + ". A crisis starts when any one cause stays at 100% for two years in a row.")
      : name + " is " + pct(Math.min(1, near)) + " of the way to a crisis.";
    // (the one forecast the engine makes: capital's squeeze, read forward from hiring and wages)
    if (ahead && near < 1) t += " One cause is heading for 100%: " + ahead + ". At the present rate of hiring and wages it gets there in about two years. Nine in ten of these warnings have come true within four years.";
    if (top.length) t += (tri ? " Strongest causes: " : " Main causes: ") + top.map(f => f[0] + " (" + pct(Math.min(1, f[1])) + ")").join(", then ") + ".";
    // Under lords the balance of class power decides how a crisis ends (0.36, after Brenner).
    if (lords) {
      const [bal, end, bound] = lords;
      t += " " + ["", "If a crisis came now, the lords would stay in power and rule harder. Tribute goes up by a twelfth, villagers are less free to leave, their organisation falls by a quarter and a twentieth of the tools are lost.", "If a crisis came now, the lords would stay in power by giving something up. Tribute goes down by 15 in 100, and villagers are freer to leave.", "If a crisis came now, the lords would become landlords and rent the land to tenants who farm for the market. Capital takes over as the ruling class.", "If a crisis came now, the lords would be overthrown" + (cap ? "." : ", and " + name + " would leave your realm.")][end] + " The balance of class power here is " + bal.toFixed(2) + (bal < 0.5 ? ": the lords and their men are more than twice as strong as those below." : bal < 1 ? ": neither side is strong enough to win." : ": the villages and towns are stronger than the lords." + (end === 2 ? " The lords stay in power because the villages are not going short." : ""));
      if (bound >= 0.05) t += " Villagers here are not free to leave the land (" + pct(bound) + "), and such villages take up fewer new tools.";
    } else if (councils) {
      // Under the councils the assemblies against their two rivals decide (0.44, item 328).
      const [asm, caste, market, end, ring] = councils, rival = Math.max(caste, market);
      t += " " + ["If a crisis came now, the assemblies would settle it by argument and the councils would stay in power.", "If a crisis came now, the assemblies would recall their officials, whose organisation falls by 15 in 100, and the councils would stay in power.", "If a crisis came now, the officials would seize power and a Directorate would rule.", "If a crisis came now, the market would come back and capital would rule."][end] +
        " The balance of the councils here: the assemblies weigh " + asm.toFixed(2) + ", the caste " + caste.toFixed(2) + ", the market " + market.toFixed(2) + "." +
        (rival < asm ? (rival >= 0.75 * asm ? " The assemblies still outweigh both, but not by much." : rival < 0.5 * asm && caste > 0 ? " The assemblies are more than twice as strong as either: strong enough to recall a cadre that has begun to live apart." : " The assemblies outweigh both.")
          : end >= 2 ? "" : caste >= market ? " The caste outweighs the assemblies. It takes command only where there is want to administer or a siege to command: the commune is not in want, and the ring stands at " + pct(ring) + " (it needs a half)." : " The market's party outweighs the assemblies. It wins only where the commune is in want, and it is not.");
    } else if (!cap) t += " If a crisis comes, " + name + " may revolt and leave your realm.";
    else t += fall < 0.08 ? " If a crisis came now, you would most likely stay in power." : " If a crisis came now, you would be overthrown about " + (Math.round(fall * 10) <= 1 ? "once" : Math.round(fall * 10) + " times") + " in 10. Most likely next: " + ["the lords", "capital", "the councils", "a Directorate", "collapse"][to] + ".";
    // (item 1005: want at four in five, year after year, wears out what holds the order up)
    const [wy, borne, wore] = long || [0, 5, 0];
    if (wy >= 2) t += " Want has stood at 80% or more for " + wy + " years. " + (wy <= borne ? "After " + borne + " it starts to weaken your hold on power." : "That has weakened your hold on power by " + pct(wore) + ", and each further year weakens it more. Each year of relief undoes two.");
    const others = bare ? [] : R.filter(x => x[0] !== s.region && x[2] > 0 && !(x[5] > 0)).map(x => world.regions[x[0]].name);
    if (others.length) t += " Provinces where a crisis, and with it a revolt, can start now: " + others.slice(0, 4).join(", ") + (others.length > 4 ? " and " + (others.length - 4) + " more" : "") + ".";
    // (item 554) Raven, 22 Dec: "the avg window has all these little refined widgets everywhere". The
    // badge rule decided the shape: the figures lead as small gauges and badges, and the paragraph
    // that used to stand here folds under "The reading", one press away.
    const fig = v => '<b class="fig">' + v + "</b>", bd = (txt, c) => '<span class="rbadge"' + (c ? ' style="--c:' + c + '"' : "") + ">" + txt + "</span>";
    const longWant = wy < 2 ? "" : bd("want at 80%: " + fig(wy) + " years" + (wore > 0 ? ", your hold on power " + fig("−" + pct(wore)) : ""), wy > borne ? C("red") : C("orange"));
    const when = grace > 0 ? bd(settling ? "new rulers: no crisis yet" : "just out of a crisis") : chance >= 1 ? bd("a crisis starts when this year ends", C("red")) : tri && near >= 1 ? bd("a crisis starts when this year ends, unless this eases", C("orange")) : chance > 0 ? bd("a crisis: " + fig(Math.round(chance * 100)) + " in 100 a year", C("red")) : ahead ? bd("100% in about " + fig(2) + " years: " + rich(ahead), C("orange")) : "";
    const ends = lords ? ["", "the lords stay and rule harder", "the lords stay and lower the tribute", "capital takes over", cap ? "the lords are overthrown" : "it leaves your realm"][lords[1]]
      : councils ? ["the councils stay in power", "the councils stay and recall their officials", "a Directorate takes over", "capital takes over"][councils[3]]
      : !cap ? "it may revolt and leave your realm"
      : fall < 0.08 ? "you most likely stay in power" : "you are overthrown " + fig(Math.max(1, Math.round(fall * 10))) + (Math.round(fall * 10) <= 1 ? " time in 10" : " times in 10") + ", most likely next: " + ["the lords", "capital", "the councils", "a Directorate", "collapse"][to];
    const good = lords ? lords[1] === 2 : councils ? councils[3] < 2 : cap && fall < 0.08;
    const grave = lords ? lords[1] >= 3 : councils ? councils[3] >= 2 : cap && fall >= 0.5;
    const feedRows = top.map(f => '<div class="rfeed"><span>' + rich(f[0]) + '</span><div class="bar"><i style="width:' + Math.min(100, f[1] * 100) + "%;background:" + (!tri ? col : f[1] >= 0.8 ? C("red") : f[1] >= 0.5 ? C("orange") : C("green")) + '"></i></div>' + fig(pct(Math.min(1, f[1]))) + "</div>").join("");
    return "<div>" + (bare ? "" : "<h3>" + tt("rupture risk", "Risk of a crisis") + "</h3>") + '<div class="risk" style="border-color:' + col + '"><div class="riskhead"><b style="color:' + wordInk(col) + '">' + word + '</b><div class="meter" style="flex:1"><div class="bar"><i style="width:' + Math.min(100, near * 100) + "%;background:" + col + '"></i></div></div><small class="muted">' + (tri ? "strongest cause" : "of the way to a crisis") + "</small>" + fig(pct(Math.min(1, near))) + "</div>" +
      (feedRows ? '<div class="rfeeds"><small>' + (tri ? "a crisis starts if a cause stays at 100% for two years" : "main causes") + "</small>" + feedRows + "</div>" : "") +
      '<div class="rbadges">' + when + longWant + bd("if a crisis came now: " + ends, good ? C("green") : grave ? C("red") : C("orange")) + "</div>" +
      '<details class="rread" data-dk="risk:' + ri + '"><summary><span>Explain this</span></summary><div>' + rich(t) + "</div></details>" +
      (bare ? "" : '<div class="row"><button data-ev="strain:' + ri + '">What you can do</button></div>') + "</div></div>";
  }
  // ---------- lever forecast: each setting tried on copies of the game ----------
  // Worked out a setting at a time, each roll in short turns between frames (item 862, `foreTurn`),
  // so the page never waits on it.
  const FORE_YEARS = 5, FORE_ROLLS = 3; let fore = { key: "", data: null, y: 0 }, foreJob = null; const FORE_OWNER = {};
  function forecasts(s) {
    // asked again when the year turns or a lever moves; with the clock running, an answer is kept for three years
    const key = [seed, s.region, s.mode, s.levers.map(l => l[3]).join(",")].join("|");
    // (item 862: at speeds 4 and 5 a year passes in less time than its forecasts take, so the answer
    // held stands until the clock slows or stops, and is then asked again)
    if (fore.key === key && fore.data && (F.y === fore.y || (timer && F.y >= fore.y && (speed >= 4 || F.y - fore.y < 3)))) return fore.data;
    if (foreJob && foreJob.key === key && (foreJob.y === F.y || timer)) return foreJob.data;   // (a running clock does not restart a job in flight)
    // (playtest fault 676: with the clock running each lever's "as now" was rolled on a different day,
    // so two strips on one page read line 1807 and line 1748. Nothing is changed in that run, so it is
    // rolled once, for the first lever, and every strip shows that one figure)
    const todo = [], curs = [];
    // one roll of one setting at a time: a short piece of work, then the page gets a turn
    s.levers.forEach((l, k) => { const [, lo, hi, v, , def] = l, cur = stepOf(lo, hi, def, v); curs[k] = cur; stepVals(lo, hi, def).forEach((x, j) => { if (j === cur && k > 0) return; for (let r = 0; r < FORE_ROLLS; r++) todo.push([k, j, j === cur ? v : x, r]); }); });
    const job = foreJob = { key, y: F.y, data: s.levers.map(() => [null, null, null, null, null]), todo, acc: {} }; helpDrop(FORE_OWNER);   // (what the page before asked of the helpers and they have not begun)
    // One roll's answer (null: it was lost to a fault). When a setting has all its rolls their mean is
    // taken, in the order of the rolls and not of their coming, so it is the same mean either way.
    const got = (next, one) => {
      job.todo = job.todo.filter(x => x !== next);
      const id = next[0] + ":" + next[1], a = job.acc[id] || (job.acc[id] = []); a[next[3]] = one;
      if (Object.keys(a).length < FORE_ROLLS) return;
      let line = 0, unrest = 0, fell = 0, held = 0; for (const o of a) { if (!o) continue; if (o.fell) fell++; else { line += o.line; unrest += o.unrest; held++; } }
      if (!held && !fell) return;
      const n = Math.max(1, held); job.data[next[0]][next[1]] = { line: line / n, unrest: unrest / n, fell, rolls: held + fell };
      if (next[0] === 0 && next[1] === curs[0]) curs.forEach((c, k) => { if (k > 0) job.data[k][c] = job.data[0][curs[0]]; });
    };
    // (item 869) every roll is given to the helper engines at once, all on one copy of the world.
    // Where none can be had the rolls not yet answered are run here, in turns.
    const share = () => {
      const world = helpWorld(); let plain = false;
      for (const next of job.todo.slice()) helpAsk({ world, owner: FORE_OWNER, name: "forecast", args: [next[0], next[2], FORE_YEARS, 1, next[3]] }).then(t => { got(next, JSON.parse(t)); FORE_STAT.rolls++; }, e => { if (e.refused) plain = true; else got(next, null); }).then(() => {
        if (foreJob !== job || job.plain) return;
        if (plain) { job.plain = true; setTimeout(work, 0); } else if (!job.todo.length) work();
      });
    };
    const work = () => {
      if (foreJob !== job) return;
      if (!job.plain && job.todo.length && helps()) { try { share(); } catch (e) { job.plain = true; setTimeout(work, 0); } return; }
      // (a works forecast under the pointer goes first: one copy of the game runs at a time)
      if (WF.job) { setTimeout(work, 60); return; }
      const next = job.todo[0];
      if (!next) { fore = { key, data: job.data, y: job.y }; foreJob = null; if (tab === "realm" && LEVER_PAGES.has(subSel.realm)) renderRealm(); return; }
      try {
        // (item 862) the roll is begun once, then run a few days a turn; a turn that finds its copy gone begins the roll again
        if (job.at !== next) { RAW.fore_begin(next[0], next[2], FORE_YEARS, next[3]); job.at = next; }
        const more = foreTurn(0);
        if (more < 0) job.at = null;
        if (more === 0) {
          RAW.fore_end(0); job.at = null; got(next, read());
        }
      } catch (e) { foreJob = null; return; }
      setTimeout(work, foreGap());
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
      if (j === cur) return "<span><i>as now</i>" + (falls(f) || "<i>goal " + Math.round(f.line) + "</i>") + "</span>";
      if (b.fell >= b.rolls) return '<span><i class="good">order holds</i>' + (falls(f) || "<i>goal " + Math.round(f.line) + "</i>") + "</span>";
      const dl = Math.round(100 * (f.line - b.line) / Math.max(1e-6, Math.abs(b.line))), du = Math.round(100 * (f.unrest - b.unrest));
      return "<span>" + (dl ? '<i class="' + (dl > 0 ? "good" : "bad") + '">goal ' + sgn(dl) + "%</i>" : "<i>goal same</i>") + (falls(f) || (du ? '<i class="' + (du < 0 ? "good" : "bad") + '">unrest ' + sgn(du) + "</i>" : "<i>unrest same</i>")) + "</span>";
    }).join("") + "</div>";
  }
  // The books: what came in, what went out, and what is already promised.
  const BOOK_IN = [0, 10, 1, 12, 2, 7], BOOK_OUT = [3, 4, 5, 6, 8, 9];
  // (Item 1022: what those around the seat will claim of a hoard when the year closes, by the
  // engine's own rule in seat_day. The forecast left it out, and promised a rich realm hundreds
  // more than it could have.)
  function hoardClaim(t, s) {
    const over = t - (world.hoard || 300);
    return s.mode === 0 || over <= 0 ? 0 : over * Math.min(0.5, (1 + over / (world.deep || 1200)) / 12);
  }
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
    // (item 974: with no full year in the books there is no take to reckon by, and today's treasury
    // stood here as if it were the forecast: no answer is given until there is one)
    const left = s.treasury + year - toBuild, claim = hoardClaim(left, s), ahead = left - claim, dry = !none && ahead < 0;
    let h = '<div class="book"><h3>' + tt("budget", "The books") + '</h3><div class="stats tiles four"><div><small>the treasury holds</small><b class="fig">' + Math.round(s.treasury).toLocaleString() + '</b></div>' + (none ? "</div>" : '<div><small>came in last year</small><b class="fig' + (none ? "" : " good") + '">' + (none ? "·" : Math.round(sum(0, BOOK_IN)).toLocaleString()) + '</b></div><div><small>went out last year</small><b class="fig' + (none || -sum(0, BOOK_OUT) < 0.5 ? "" : " bad") + '">' + (none ? "·" : Math.round(Math.abs(sum(0, BOOK_OUT))).toLocaleString()) + '</b></div><div><small>a year from now, about</small><b class="fig' + (dry ? " bad" : "") + '">' + (none ? "·" : Math.round(ahead).toLocaleString()) + "</b></div></div>") + (none ? '<small class="muted">' + esc("No full year is in the books yet: the realm's take is entered when the year turns.") + "</small>" : "");   // (item 554: the opening sentence as four tiles)
    // (a slot the juice thread fills with the treasury's glass when Effects is on; empty, it takes no room)
    h += '<div class="jglass" data-glass="treasury" data-v="' + Math.round(s.treasury) + '" data-cap="' + hoard + '"></div>';
    // (item 1144: in a reign's first year the last one's column, its three tiles and an empty
    // promise were dots. What has no figure yet waits until it has one)
    const now = B[1].some(x => Math.abs(x) >= 0.5), due = lev > 0.5 || hand - lev < -0.5 || toBuild > 0.5 || claim > 0.5;
    if (!none || now) h += '<table class="goods"><tr><th></th><th>last year</th><th>this year so far</th></tr>' + part("Coming in", BOOK_IN) + part("Going out", BOOK_OUT) + '<tr class="tot"><td>in all</td>' + f(all(0)) + f(all(1)) + "</tr></table>";
    if (!none || due) h += '<div class="muted" style="margin-top:0.6em">' + rich("What is promised.") + '</div><table class="goods">' +
      (none ? "" : "<tr><td>" + rich("the realm's take, if next year is like the last") + "</td>" + f(take) + "</tr>") +
      (lev > 0.5 ? "<tr><td>" + rich("levies on goods, over a year at today's prices") + "</td>" + f(lev) + "</tr>" : "") +
      (hand - lev < -0.5 ? "<tr><td>" + rich("subsidies, over a year at today's prices") + "</td>" + f(hand - lev) + "</tr>" : "") +
      (toBuild > 0.5 ? "<tr><td>" + esc(sites.length + (sites.length === 1 ? " building" : " buildings") + " on order, to finish") + "</td>" + f(-toBuild) + "</tr>" : "") +
      (claim > 0.5 ? "<tr><td>" + rich("claimed from the hoard") + "</td>" + f(-claim) + "</tr>" : "") +
      (none ? "" : '<tr class="tot"><td>a year from now, about</td><td>' + Math.round(ahead) + "</td></tr>") + "</table>";
    h += '<div class="muted" style="margin-top:0.4em">' + (dry ? '<b style="color:var(--red-t)">' + esc("At this pace the treasury runs dry within the year.") + "</b> " + esc("Sites stand idle and subsidies stop when it does.") + " " : "") + rich((s.mode !== 0 && s.treasury > hoard ? "You hold more than " + hoard + ": a share of the excess is claimed every year by those around the seat. " : "") + "Levies and subsidies are set good by good on the Market page; buildings are ordered from a region's Buildings page.") + "</div>";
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
  const BOOK = ["the realm's take", "tariffs", "stores sold", "works and buildings", "acts", "decisions, laws, causes and remaking", "war, reparations and tribute", "levies on goods", "subsidies", "claimed from the hoard", "dividends of the realm's own buildings", "interest, and debts written off in a default", "foreign trade"];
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
    const Wd = 60, Hd = 18, c = document.createElement("canvas"); c.width = Wd; c.height = Hd; const g = c.getContext("2d", READ);   // (item 864: read back below, so kept in memory)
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
  if (BENCH) window.__strata.event = key => eventCard(key);
