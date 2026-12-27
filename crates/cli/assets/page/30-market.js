  // ---------- the world market as a board (items 710 to 714) ----------
  // Thesis (Victoria 3 since 1.9): a good has one world price, a realm reads its own against
  // it, a profitable gap is an opening somebody takes, and who makes most of a good is ranked.
  // Counter: Strata has no world market to buy from. Goods cross one border at a time, a price
  // is a region's, and a gain at one end is a loss at the other: a ranking that pays nothing and
  // a gap nobody can act on are two more tables to scroll past.
  // Synthesis: the board is read from the engine's last market and moves nothing. The world's
  // price stands beside the realm's in the goods table. An opening is a gap across a border
  // that is not open, with the one choice that already bears on it (the embargo, the trade
  // law, the state's hand), and an opening acted on reports a year later what it did. Standing
  // is a realm's share of what the world makes of each good. Dependence is counted both ways,
  // and the account sets hours of labour sent out against hours brought in.
  const WMK = { key: "", j: null, deals: [], dealsKey: "", ranks: null, rungs: null, ranksKey: "" };
  const WM_GAP = 0.15, WM_LEAN = 0.25, WM_DEAL_YEARS = 6;
  const wmGame = () => seed + ":" + bootGen + ":" + (F && F.seat ? F.seat.polity : -1);
  function wmPull(fresh) {
    if (!F || !F.seat) return null;
    const key = wmGame() + ":" + F.y + ":" + F.mo + ":" + Math.min(4, ((F.d || 0) / 7) | 0);
    if (fresh || key !== WMK.key) {
      WMK.key = key;
      try { X.world_market_json(); const j = JSON.parse(outText()); WMK.j = j && j.w && j.me >= 0 ? j : null; } catch (e) { WMK.j = null; }
    }
    return WMK.j;
  }
  const wmOrd = n => n + (n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] || "th");
  const wmGlyph = g => '<span class="gi">' + GOOD_GLYPH[g] + "</span>";
  const wmFig = x => '<b class="fig">' + x + "</b>";
  const wmName = q => '<span class="ins">' + esc(F.pn[q] || "") + "</span>";
  const wmBadge = (text, col) => '<span class="rbadge" style="--c:var(--' + col + ')">' + text + "</span>";
  // everything the board shows, worked out once from the engine's read-out
  function wmRead(fresh) {
    const j = wmPull(fresh); if (!j) return null;
    const mine = j.pol.find(p => p[0] === j.me); if (!mine) return null;
    const N = j.w.length, by = new Map(j.pol.map(p => [p[0], p])), x = new Map(j.x.map(r => [r[0], r[1]]));
    // (the realms on the player's borders: the nearest rung of standing is to out-make them all)
    const near = new Set(((F.seat && F.seat.borders) || []).map(b => b[0]));
    const stand = j.w.map((w, g) => {
      const rank = j.pol.map(p => [p[0], p[1][g]]).filter(r => r[1] > 0.05).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
      const at = rank.findIndex(r => r[0] === j.me);
      return { g, nb: at >= 0 && near.size > 0 && !rank.slice(0, at).some(r => near.has(r[0])), place: at + 1, of: rank.length, share: w[1] > 0 ? mine[1][g] / w[1] : 0, top: rank[0] ? [rank[0][0], w[1] > 0 ? rank[0][1] / w[1] : 0] : null };
    });
    // what comes in and goes out a month, good by good, and the hours of labour in each
    const hpu = (p, g) => p && p[1][g] > 0.05 ? p[3][g] / p[1][g] : 0;
    let sent = 0, got = 0, hOut = 0, hIn = 0;
    const dep = [], lean = [];
    for (let g = 0; g < N; g++) {
      let inAll = 0, src = -1, srcQ = 0;
      for (const [q, v] of x) {
        const f = v[g];
        if (f > 0) { inAll += f; got += f * mine[2][g]; hIn += f * hpu(by.get(q), g); if (f > srcQ) { srcQ = f; src = q; } }
        else if (f < 0) {
          sent += -f * mine[2][g]; hOut += -f * hpu(mine, g);
          const them = by.get(q), asks = them ? them[4][g] : 0;
          if (asks > 0.5 && -f / asks >= 0.1) lean.push({ g, q, share: Math.min(1, -f / asks), q0: -f });
        }
      }
      const asks = mine[4][g];
      if (asks > 0.5 && inAll / asks >= 0.1) dep.push({ g, share: Math.min(1, inAll / asks), src, of: srcQ / inAll });
    }
    dep.sort((a, b) => b.share - a.share); lean.sort((a, b) => b.share - a.share);
    return { j, mine, by, x, N, stand, dep, lean, sent, got, hours: hOut > 0.5 && hIn > 0.5 ? 100 * hIn / hOut : null };
  }
  // The doors between two realms for one good going one way: 0 open, 1 a quarter crosses,
  // 2 nothing crosses; and who holds the door ("war", "mine", "law", "theirs").
  function wmDoor(b, intoMe) {
    const [, mine, theirs, , war, eff] = b;
    if (war) return [2, "war"];
    const wary = s => s === 3 ? 0 : s, shut = Math.max(wary(eff), wary(theirs));
    if (shut > 0) return [shut, wary(eff) >= wary(theirs) ? (mine === 2 ? "mine" : "law") : "theirs"];
    if (intoMe && eff === 3) return [1, "law"];
    if (!intoMe && theirs === 3) return [1, "theirs"];
    return [0, ""];
  }
  function wmOpenings(s, R) {
    // (the choice that opens a door the realm's own law or custom holds: a free trade bill where
    // the order has one, else the standing trade law's own card, where its repeal is moved)
    const out = [], tl = (s.laws || []).filter(l => l[10] === "Trade policy"), stands = tl.find(l => l[7]), free = tl.find(l => l[1] === "Free trade" && !l[7]);
    const law = free ? [free[0], "Free trade bill"] : stands ? [stands[0], esc(stands[1]) + ": the law"] : null;
    for (const b of s.borders || []) {
      const them = R.by.get(b[0]); if (!them) continue;
      for (let g = 0; g < R.N; g++) {
        const pm = R.mine[2][g], pq = them[2][g]; if (!(pm > 0 && pq > 0)) continue;
        const buy = pq < pm, gap = Math.abs(pm - pq) / Math.min(pm, pq); if (gap < WM_GAP) continue;
        // (a good neither end makes or asks for is no trade)
        if (buy ? them[1][g] < 1 || R.mine[4][g] < 1 : R.mine[1][g] < 1 || them[4][g] < 1) continue;
        const [door, who] = wmDoor(b, buy); if (!door) continue;
        out.push({ kind: buy ? "buy" : "sell", g, q: b[0], pm, pq, gap, door, who: who === "law" && !stands ? "custom" : who, law, score: gap * pm * (buy ? R.mine[4][g] : R.mine[1][g]) });
      }
    }
    // a good the world pays more for than the realm does, that the realm already makes
    if (s.hand && world.handK) for (let g = 0; g < R.N; g++) {
      const pm = R.mine[2][g], pw = R.j.w[g][0], gap = pm > 0 ? (pw - pm) / pm : 0;
      if (gap >= WM_GAP && R.stand[g].share >= 0.03 && s.hand[g][0] <= 0 && (s.market[g][4] || 0) < -1) out.push({ kind: "make", g, q: -1, pm, pq: pw, gap, door: 0, who: "hand", law: null, score: 0.5 * gap * pm * R.mine[1][g] });
    }
    // (an opening the player can act on comes before one that waits on another realm's door)
    for (const o of out) o.can = o.who === "mine" || o.who === "hand" || ((o.who === "law" || o.who === "custom") && !!o.law);
    return out.sort((a, b) => b.can - a.can || b.score - a.score);
  }
  // ----- openings acted on: kept by game on this device, answered a year later -----
  // (item 994) The peace table's demands were buttons marked data-deal as well, and each one pressed was
  // written down here as a trade in a good that does not exist: the Market page then stopped with an
  // error, and a year on the clock with it. Only an opening is an opening, and what is on the device is read again so.
  const wmDealSound = d => !!d && ["buy", "sell", "make"].includes(d.kind) && d.g >= 0 && d.g < world.goods.length && Number.isFinite(d.p0) && (!d.done || Number.isFinite(d.p1));
  function wmDeals() {
    const k = wmGame();
    if (WMK.dealsKey !== k) { WMK.dealsKey = k; WMK.deals = []; try { const d = JSON.parse(localStorage.getItem("strata-deals") || "null"); if (d && d.k === k && Array.isArray(d.v)) WMK.deals = d.v.filter(wmDealSound); } catch (e) {} }
    return WMK.deals;
  }
  const wmDealsKeep = () => { try { localStorage.setItem("strata-deals", JSON.stringify({ k: WMK.dealsKey, v: WMK.deals })); } catch (e) {} };
  const wmMonth = () => F.y * 12 + (F.mo || 0);
  const wmFlow = (R, d) => d.kind === "make" ? -(F.seat.market[d.g][4] || 0) : (d.kind === "buy" ? 1 : -1) * ((R.x.get(d.q) || [])[d.g] || 0);
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-deal]"); if (!b || !F || !F.seat || F.seat.over) return;
    const R = wmRead(); if (!R) return;
    const [kind, g, q] = b.dataset.deal.split(","), d = { kind, g: +g, q: +q, at: wmMonth(), y: F.y, p0: R.mine[2][+g], pq0: +b.dataset.pq || 0, door0: +b.dataset.door || 0 };
    if (!wmDealSound(d)) return;
    const deals = wmDeals(); if (deals.some(o => !o.done && o.kind === d.kind && o.g === d.g && o.q === d.q)) return;
    d.f0 = Math.max(0, wmFlow(R, d)); deals.push(d); if (deals.length > 12) deals.shift(); wmDealsKeep();
  }, true);
  const wmDealWords = d => world.goods[d.g] + (d.kind === "buy" ? " from " : d.kind === "sell" ? " to " : " for the world") + (d.q >= 0 ? F.pn[d.q] || "" : "");
  // the year turns: openings a year old answer, and a place won or lost among the top three is told
  function wmYear() {
    if (!started || !F || !F.seat || F.seat.over) return;
    const R = wmRead(true); if (!R) return;
    const now = wmMonth(); let kept = false;
    for (const d of wmDeals()) {
      if (d.done || now - d.at < 12) continue;
      const border = d.q >= 0 ? (F.seat.borders || []).find(b => b[0] === d.q) : null;
      // (a door no wider than it was when the opening was taken has answered nothing)
      const shut = d.q >= 0 && (!border || wmDoor(border, d.kind === "buy")[0] >= (d.door0 || 2));
      d.done = now; d.p1 = R.mine[2][d.g]; d.f1 = Math.max(0, wmFlow(R, d)); d.shut = shut ? 1 : 0; kept = true;
      if (shut) continue;
      const up = d.f1 > d.f0 + 0.5, better = d.kind === "buy" ? d.p1 < d.p0 - 0.005 : d.p1 > d.p0 + 0.005;
      toast('<span class="bh" style="color:var(--aqua-t)">Trade · ' + esc(wmDealWords(d)) + "</span>" + rich("Price here " + d.p0.toFixed(2) + " → " + d.p1.toFixed(2) + ". " + (d.kind === "make" ? "Sent abroad " : "Crossing ") + fmtK(d.f0) + " → " + fmtK(d.f1) + " a month."), up || better ? "ok" : "", "aqua", () => { subSel.realm = "market"; showTab("realm"); });
    }
    const live = wmDeals().filter(d => !d.done || F.y - d.y <= WM_DEAL_YEARS);
    if (kept || live.length !== WMK.deals.length) { WMK.deals = live; wmDealsKeep(); }
    // standing: a place among the first three taken or lost since the year before
    const k = wmGame(), was = WMK.ranksKey === k ? WMK.ranks : null, wasRung = WMK.ranksKey === k ? WMK.rungs : null;
    WMK.ranksKey = k; WMK.ranks = R.stand.map(s => s.place); WMK.rungs = R.stand.map(wmRung);
    if (was && wasRung) wmTold(R.stand, was, wasRung);
  }
  // Standing is climbed by rungs (the coordinator's note, 22 Dec: a realm of middling size
  // starts 8th to 25th of thirty, and the first three alone is decades away): 1 first among the
  // realms on its borders, 2 among the first ten of the world, 3 among the first three. A rung
  // is told once when it is won and once when it is lost.
  const wmRung = s => !s.place ? 0 : s.place <= 3 ? 3 : s.place <= 10 ? 2 : s.nb ? 1 : 0;
  const WM_RUNG = ["", "more than any neighbour makes", "in the world's top ten", "in the world's top three"];
  function wmTold(stand, was, wasRung) {
    const top = p => p >= 1 && p <= 3;
    const moves = stand.map(s => [s, wmRung(s), wasRung[s.g] || 0]).filter(([s, r, r0]) => r !== r0 || (r === 3 && was[s.g] !== s.place)).sort((a, b) => Math.max(b[1], b[2]) - Math.max(a[1], a[2]) || a[0].g - b[0].g);
    for (const [s, r, r0] of moves.slice(0, 2)) {
      const won = r > r0 || (r === r0 && s.place < was[s.g]), name = world.goods[s.g].toLowerCase(), share = ", " + pct(s.share) + " of what is made.";
      const line = r === 3 && won ? wmOrd(s.place) + " in the world in " + name + share
        : won ? name.charAt(0).toUpperCase() + name.slice(1) + ": " + WM_RUNG[r] + ", " + wmOrd(s.place) + " in the world" + share
        : r === 3 ? "Down to " + wmOrd(s.place) + " in " + name + share
        : name.charAt(0).toUpperCase() + name.slice(1) + ": no longer " + WM_RUNG[r0] + ", " + (s.place ? wmOrd(s.place) + " in the world" : "none made") + share;
      toast('<span class="bh" style="color:var(--' + (won ? "green" : "orange") + '-t)">Standing · ' + esc(world.goods[s.g]) + "</span>" + rich(line), won ? "ok" : "", won ? "green" : "orange", () => { subSel.realm = "market"; showTab("realm"); });
      if (won && !yearRecord) yearRecord = [0, line.charAt(0).toUpperCase() + line.slice(1)];
      // (for whoever paints the moment: the juice reads this)
      document.dispatchEvent(new CustomEvent("strata:standing", { detail: { good: s.g, from: was[s.g], to: s.place, share: s.share, won, rung: r, rungWas: r0 } }));
    }
  }
  // the world's price of one good, for the goods table: a cell
  function wmPriceCell(g) {
    const j = wmPull(), s = F && F.seat; if (!j || !s || !s.market) return "<td></td>";
    const pw = j.w[g][0], pm = s.market[g][2], d = pw > 0 ? (pm - pw) / pw : 0;
    return '<td class="num wmw ' + (d >= WM_GAP ? "bad" : d <= -WM_GAP ? "good" : "dim") + '" title="' + esc(d >= WM_GAP ? "dearer here than in the world" : d <= -WM_GAP ? "cheaper here than in the world" : "near the world's price") + '">' + pw.toFixed(2) + "</td>";
  }
  const WM_DOOR = { war: ["at war: nothing crosses", "red"], mine: ["your embargo", "orange"], law: ["your trade law", "yellow"], custom: ["the border rules of those who govern", "yellow"], theirs: ["their border rules", "gray"], hand: ["you already sell it abroad", "aqua"] };
  function wmOpeningRow(o, s) {
    const [w, col] = WM_DOOR[o.who], deal = ' data-deal="' + o.kind + "," + o.g + "," + o.q + '" data-pq="' + o.pq.toFixed(3) + '" data-door="' + o.door + '"';
    const act = o.who === "mine" ? '<button data-border="' + o.q + ',3"' + deal + ">Lift embargo</button>"
      : (o.who === "law" || o.who === "custom") && o.law ? '<button data-lawopen="' + o.law[0] + '"' + deal + ">" + o.law[1] + "</button>"
      : o.who === "hand" ? '<button data-handopen="' + o.g + '"' + deal + ">Pay to make more</button>" : "";
    return '<div class="wmrow">' + wmGlyph(o.g) + "<span>" + tt("good:" + world.goods[o.g], world.goods[o.g]) + " " + (o.kind === "buy" ? "from" : o.kind === "sell" ? "to" : "") + " " + (o.q >= 0 ? wmName(o.q) : "") + "</span>" +
      '<span class="wmp">' + wmFig(o.pm.toFixed(2)) + ' <small class="dim">here</small> ' + wmFig(o.pq.toFixed(2)) + ' <small class="dim">' + (o.q >= 0 ? "there" : "abroad") + "</small></span>" +
      wmBadge(Math.round(100 * (o.kind === "buy" ? 1 - o.pq / o.pm : o.pq / o.pm - 1)) + (o.kind === "buy" ? "% cheaper there" : o.q >= 0 ? "% dearer there" : "% dearer abroad"), o.kind === "buy" ? "green" : "aqua") + wmBadge(w + (o.door === 2 && o.who !== "war" ? " · nothing crosses" : o.door === 1 && o.who !== "hand" ? " · a quarter crosses" : ""), col) + act + "</div>";
  }
  function wmDealRow(d) {
    const head = wmGlyph(d.g) + "<span>" + esc(world.goods[d.g]) + (d.kind === "buy" ? " from " : d.kind === "sell" ? " to " : " ") + (d.q >= 0 ? wmName(d.q) : "") + "</span>";
    if (!d.done) return '<div class="wmrow acted">' + head + '<span class="wmp">' + wmFig(d.p0.toFixed(2)) + ' <small class="dim">when you acted, year ' + d.y + "</small></span>" + wmBadge("result in " + (n => n + (n === 1 ? " month" : " months"))(Math.max(1, 12 - (wmMonth() - d.at))), "gray") + "</div>";
    if (d.shut) return '<div class="wmrow acted">' + head + '<span class="wmp"></span>' + wmBadge("no change: the border is no more open than it was", "orange") + "</div>";
    const better = d.kind === "buy" ? d.p1 < d.p0 - 0.005 : d.p1 > d.p0 + 0.005;
    return '<div class="wmrow acted">' + head + '<span class="wmp">' + wmFig(d.p0.toFixed(2)) + " → " + wmFig(d.p1.toFixed(2)) + "</span>" + wmBadge(fmtK(d.f0) + " → " + fmtK(d.f1) + " a month", d.f1 > d.f0 + 0.5 ? "green" : "gray") + wmBadge(better ? "paid off" : "no gain", better ? "green" : "orange") + "</div>";
  }
  // places gained or lost since the year turned
  const wmMoved = x => { const was = WMK.ranksKey === wmGame() && WMK.ranks ? WMK.ranks[x.g] : 0, d = was && x.place ? was - x.place : 0; return d > 0 ? ' <span class="good">▲' + d + "</span>" : d < 0 ? ' <span class="bad">▼' + -d + "</span>" : ""; };
  const WM_HELP = "An opening is a good you could buy cheaper or sell dearer across a border, by 15% or more, if the border were open. It can also be a good you make that sells for 15% more abroad. If you can do something about it, the row has a button, and a year later the row shows whether it paid off. Standing is your share of all the world makes of a good. Hours back for 100 sent compares the work in what you buy abroad with the work in what you sell. Under 100, your people work longer for the trade than the other side does.";
  function worldMarketHTML(s) {
    if (!s || s.over || !world.goods) return "";
    const R = wmRead(); if (!R) return "";
    const rungs = R.stand.map(wmRung), tens = rungs.filter(r => r >= 2).length;
    const tile = (label, v, cls) => "<div><small>" + label + "</small><b" + (cls ? ' class="' + cls + '"' : "") + ">" + v + "</b></div>";
    let h = '<div class="wmk" data-tut="worldmarket"><h3>' + tt("world market", "The world market") + qm("The world market", WM_HELP) + "</h3>" +
      '<div class="stats tiles four">' + tile("sold abroad a month", fmtK(R.sent)) + tile("bought abroad a month", fmtK(R.got)) + tile("hours back for 100 sent", R.hours == null ? "·" : Math.round(R.hours), R.hours == null ? "" : R.hours < 90 ? "bad" : R.hours > 110 ? "good" : "") + tile("goods in the world's top ten", tens + " of " + R.N) + "</div>";
    const ops = wmOpenings(s, R), deals = wmDeals().slice().reverse(), taken = o => deals.some(d => !d.done && d.kind === o.kind && d.g === o.g && d.q === o.q);
    const open = ops.filter(o => !taken(o)), shown = open.filter(o => o.can).slice(0, 3).concat(open.filter(o => !o.can).slice(0, 2)).slice(0, 4);
    h += '<div class="lh2"><span>Openings</span><b>' + (ops.length ? ops.filter(o => o.can).length + " you can act on · " + ops.length + " in all" : "none") + "</b></div>" + shown.map(o => wmOpeningRow(o, s)).join("") + deals.slice(0, 4).map(wmDealRow).join("");
    // standing: a row a good
    h += '<details class="rread" data-dk="wmstand"><summary><span>Standing · your share of what the world makes</span></summary><div class="wmstand">' + R.stand.map(x => {
      const rg = wmRung(x), col = rg === 3 ? "yellow" : rg === 2 ? "aqua" : rg === 1 ? "green" : "line2";
      return '<div class="wmrow">' + wmGlyph(x.g) + "<span>" + esc(world.goods[x.g]) + "</span>" + wmBadge((x.place ? wmOrd(x.place) : "none made") + wmMoved(x), col) + '<span class="gbar"><i style="width:' + Math.round(100 * Math.min(1, x.share)) + "%;background:var(--" + (x.place === 1 ? "yellow" : "aqua") + ')"></i></span>' + wmFig(pct(x.share)) +
        '<small class="dim">' + (x.nb && rg < 3 ? "more than any neighbour · " : "") + (x.top && x.top[0] !== R.j.me ? "most: " + wmName(x.top[0]) + " " + pct(x.top[1]) : x.top ? "of " + x.of + " realms" : "") + "</small></div>";
    }).join("") + "</div></details>";
    // dependence, both ways, folded
    const depRow = d => '<div class="wmrow">' + wmGlyph(d.g) + "<span>" + esc(world.goods[d.g]) + "</span>" + wmBadge(pct(d.share) + " from abroad", d.share >= WM_LEAN ? "orange" : "gray") + (d.src >= 0 ? '<small class="dim">' + pct(d.of) + " of it from " + wmName(d.src) + "</small>" : "") + "</div>";
    const leanRow = d => '<div class="wmrow">' + wmGlyph(d.g) + "<span>" + wmName(d.q) + "</span>" + wmBadge(pct(d.share) + " of its " + esc(world.goods[d.g].toLowerCase()), d.share >= WM_LEAN ? "green" : "gray") + '<small class="dim">' + fmtK(d.q0) + " a month from you</small></div>";
    const hot = R.dep.filter(d => d.share >= WM_LEAN).length;
    h += '<details class="rread" data-dk="wmdep"><summary><span>Who depends on whom · you need imports of ' + R.dep.length + " of " + R.N + " goods" + (hot ? ", " + hot + " heavily" : "") + "</span></summary><div>" +
      (R.dep.length ? R.dep.map(depRow).join("") : '<small class="dim">You make over nine tenths of every good you use.</small>') +
      (R.lean.length ? '<div class="lh2"><span>They depend on you</span></div>' + R.lean.slice(0, 8).map(leanRow).join("") : "") + "</div></details>";
    return h + "</div>";
  }
  if (BENCH) BENCH.worldMarket = () => { const R = wmRead(true); return R && { j: R.j, stand: R.stand, dep: R.dep, lean: R.lean, sent: R.sent, got: R.got, hours: R.hours, openings: wmOpenings(F.seat, R), deals: wmDeals(), laws: (F.seat.laws || []).filter(l => l[10] === "Trade policy").map(l => [l[0], l[1], l[7]]), borders: F.seat.borders }; };
  if (BENCH) Object.assign(BENCH, {
    worldMarketRealms: () => F.r.map(r => r[1]),
    // (days lived at once, then the year's reckoning: the page test's clock)
    worldMarketSkip: months => { for (let i = 0; i < months * 30; i++) X.step(); pull(); wmYear(); return F.y; },
    // (a first place in grain, as the year's reckoning would find it)
    worldMarketWin: () => { const R = wmRead(true); wmTold(R.stand.map(x => x.g ? x : Object.assign({}, x, { place: 1 })), R.stand.map(x => x.g ? x.place : 5), R.stand.map(x => x.g ? wmRung(x) : 2)); },
    // (and the nearest rung: first on the borders in fuel, from no rung)
    worldMarketNear: () => { const R = wmRead(true); wmTold(R.stand.map(x => x.g !== 1 ? x : Object.assign({}, x, { place: 14, nb: true })), R.stand.map(x => x.place), R.stand.map(x => x.g !== 1 ? wmRung(x) : 0)); },
  });
