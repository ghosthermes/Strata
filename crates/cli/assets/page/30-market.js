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
  // The doors between two realms for one good going one way: 0 open, 0.5 half crosses, 1 a quarter crosses,
  // 2 nothing crosses; and who holds the door ("war", "mine", "law", "theirs").
  // (715, 716: and for one good. An agreement opens a side for the goods it names, whatever the
  // law there says, and a duty the player has lifted or halved is a wider door on her side.)
  function wmDoor(b, intoMe, g) {
    const [q, mine, , , war] = b, j = WMK.j || {}, bit = 1 << g;
    let [, , theirs, , , eff] = b;
    if (war) return [2, "war"];
    if ((j.em || []).some(e => e[0] === q)) return [2, "embargo"];
    for (const [w, goods, , kind] of j.ac || []) if (w === q && goods & bit) { if (kind !== 1) theirs = 0; if (kind !== 2) eff = 0; }
    const step = j.cu && j.cu[1] > 0 ? j.cu[2][g] : 2;
    if ((eff === 1 || eff === 3) && step <= 0) eff = 0;
    const wary = s => s === 3 ? 0 : s, shut = Math.max(wary(eff), wary(theirs));
    if (shut === 1 && step === 1 && wary(eff) === 1 && !wary(theirs)) return [0.5, "law"];
    if (shut > 0) return [shut, wary(eff) >= wary(theirs) ? (mine === 2 ? "mine" : "law") : "theirs"];
    if (intoMe && eff === 3) return [step === 1 ? 0.5 : 1, "law"];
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
        const [door, who] = wmDoor(b, buy, g); if (!door) continue;
        out.push({ kind: buy ? "buy" : "sell", g, q: b[0], pm, pq, gap, door, who: who === "law" && !stands ? "custom" : who, law, score: gap * pm * (buy ? R.mine[4][g] : R.mine[1][g]) });
      }
    }
    // a good the world pays more for than the realm does, that the realm already makes
    if (s.hand && world.handK) for (let g = 0; g < R.N; g++) {
      const pm = R.mine[2][g], pw = R.j.w[g][0], gap = pm > 0 ? (pw - pm) / pm : 0;
      if (gap >= WM_GAP && R.stand[g].share >= 0.03 && s.hand[g][0] <= 0 && (s.market[g][4] || 0) < -1) out.push({ kind: "make", g, q: -1, pm, pq: pw, gap, door: 0, who: "hand", law: null, score: 0.5 * gap * pm * R.mine[1][g] });
    }
    // (an opening the player can act on comes before one that waits on another realm's door)
    // (716: a door their side or a law holds may be opened for one good by an agreement, and a duty of
    // the player's own (715) is hers to lower)
    for (const o of out) if (o.q >= 0 && o.who !== "war" && o.who !== "embargo") { const f = wmOffer(o.q, o.g); if (f && f[1] === 0) o.sign = f; if (o.who === "law" && R.j.cu && R.j.cu[1] > 0) o.duty = 1; }
    for (const o of out) o.can = !!o.sign || o.who === "mine" || o.who === "hand" || ((o.who === "law" || o.who === "custom") && !!o.law);
    return out.sort((a, b) => b.can - a.can || b.score - a.score);
  }
  // what realm q answers if the player names good g: [good, their answer, all it carries, sold more, bought more]
  const wmOffer = (q, g) => { const r = ((WMK.j || {}).of || []).find(x => x[0] === q); return r ? r[1].find(x => x[0] === g) : null; };
  const wmGoods = m => goodsWords(m);
  // ---------- customs by good (item 715) ----------
  // Thesis (Victoria 3): a tariff is set good by good. Counter: eight goods with five buttons each is a
  // form. Synthesis: only goods that crossed in the last year have a row, a row shows its step and
  // what it brings, and the five steps open under it, as the state's hand does in the goods table.
  const cuOpen = new Set(), CU_BTN = ["Bounty×2", "Bounty", "Leave", "Duty", "Duty×2"], CU_NAMES = ["Double bounty on exports", "Bounty on exports", "Left alone", "Duty on imports", "Double duty on imports"];
  function cuYear(cu, g, l) {
    const [, , set, came, went, lets, toll, b] = cu, door = l => l > 0 ? lets[l - 1] : 1, wide = l => l < 0 ? b[-2 * l - 2] : 1;
    return l > 0 ? toll * came[g] / door(set[g]) * door(l) : l < 0 ? -b[-2 * l - 1] * went[g] / wide(set[g]) * wide(l) : 0;
  }
  const cuYr = y => Math.abs(y) < 0.05 ? "nothing" : (y > 0 ? "+" : "−") + Math.abs(y).toFixed(Math.abs(y) < 10 ? 1 : 0) + " a year";
  function customsHTML(s, bare) {
    const j = wmPull(), cu = j && j.cu; if (!cu || cu[0] === cu[1]) return "";
    const [lo, hi, set, came, went] = cu, gs = set.map((_, g) => g).filter(g => came[g] + went[g] >= 0.5).sort((a, b) => came[b] + went[b] - came[a] - went[a]);
    const net = gs.reduce((a, g) => a + cuYear(cu, g, set[g]), 0);
    return '<div class="wmk cuk"><div class="lh2"><span>' + tt("customs", "Customs, good by good") + '</span><b class="' + (net > 0.5 ? "good" : net < -0.5 ? "bad" : "") + '">' + cuYr(net) + "</b></div>" + (gs.length ? gs.map(g => {
      const l = set[g], open = cuOpen.has(g), nm = world.goods[g];
      return '<div class="wmrow">' + wmGlyph(g) + "<span>" + tt("good:" + nm, nm) + '</span><span class="wmp">' + wmFig(fmtK(came[g])) + ' <small class="dim">in</small> ' + wmFig(fmtK(went[g])) + ' <small class="dim">out a year</small></span>' + wmBadge(cuYr(cuYear(cu, g, l)), l > 0 ? "green" : l < 0 ? "orange" : "gray") +
        '<button data-cuopen="' + g + '" aria-expanded="' + open + '" aria-label="' + esc("Customs on " + nm + ": " + CU_NAMES[l + 2]) + '">' + CU_BTN[l + 2] + "</button></div>" +
        (open ? '<div class="curow"><div class="steps" role="group" aria-label="' + esc("Customs on " + nm) + '">' + [-2, -1, 0, 1, 2].map(k => '<button data-customs="' + g + "," + k + '" aria-pressed="' + (k === l) + '"' + (k < lo || k > hi ? ' disabled title="Mercantilism alone pays bounties"' : ' title="' + esc(CU_NAMES[k + 2]) + '"') + ">" + CU_BTN[k + 2] + "</button>").join("") + '</div><div class="fore">' + [-2, -1, 0, 1, 2].map(k => { const y = cuYear(cu, g, k); return '<span class="' + (k < lo || k > hi ? "dim" : y > 0.05 ? "good" : y < -0.05 ? "bad" : "") + '"><i>' + (k < lo || k > hi ? "·" : cuYr(y)) + "</i></span>"; }).join("") + "</div></div>" : "");
    }).join("") : '<small class="dim">Nothing crossed your borders in the last year.</small>') + "</div>";
  }
  // ---------- trade agreements (item 716) ----------
  const ACC_NO = ["", "no room for another", "alarmed by you", "they remember", "they would lose by it"];
  function accordsHTML(s) {
    const j = wmPull(); if (!j || !j.am) return "";
    const ac = j.ac || [], mine = ac.filter(x => x[3] !== 1).length;
    // (one offer a realm: the good that moves the most trade among those they would sign for, else the most of all)
    const best = (j.of || []).filter(o => !(j.em || []).some(e => e[0] === o[0])).map(([q, fs]) => { const by = fs.slice().sort((a, b) => (b[1] === 0) - (a[1] === 0) || b[3] + b[4] - a[3] - a[4]); return by[0] && by[0][3] + by[0][4] >= 0.5 ? [q, by[0]] : null; }).filter(Boolean).sort((a, b) => b[1][3] + b[1][4] - a[1][3] - a[1][4]);
    const yes = best.filter(x => x[1][1] === 0), no = best.filter(x => x[1][1] !== 0);
    const glyphs = m => '<span class="gi2">' + world.goods.map((_, g) => m & (1 << g) ? GOOD_GLYPH[g] : "").join(" ") + "</span>";
    const row = ([q, f]) => '<div class="wmrow">' + glyphs(f[2]) + "<span>" + wmName(q) + ' <small class="dim">' + esc(wmGoods(f[2])) + "</small></span>" + (f[3] >= 0.5 ? wmBadge("sell +" + fmtK(f[3]) + " a year", "aqua") : "") + (f[4] >= 0.5 ? wmBadge("buy +" + fmtK(f[4]), "green") : "") + (f[1] === 0 ? '<button data-accord="' + q + "," + f[0] + '">Sign</button>' : wmBadge(ACC_NO[f[1]], "gray")) + "</div>";
    if (!ac.length && !best.length) return "";
    return '<div class="lh2"><span>' + tt("trade agreement", "Trade agreements") + "</span><b>" + mine + " of " + j.am[0] + (yes.length ? " · " + yes.length + " would sign" : "") + "</b></div>" +
      ac.map(([q, m, until, kind]) => '<div class="wmrow acc">' + glyphs(m) + "<span>" + wmName(q) + ' <small class="dim">' + esc(wmGoods(m)) + "</small></span>" + (kind ? wmBadge(kind === 1 ? "forced on you" : "their border only", kind === 1 ? "red" : "aqua") : "") + wmBadge("to year " + until, "gray") + '<button data-unaccord="' + q + '" title="' + esc("They remember it for 20 years, and sign nothing with you in that time") + '">Break</button></div>').join("") +
      yes.slice(0, 3).map(row).join("") + (no.length || yes.length > 3 ? '<details class="rread" data-dk="wmacc"><summary><span>Every neighbour · ' + (yes.length + no.length) + "</span></summary><div>" + yes.slice(3).concat(no).map(row).join("") + "</div></details>" : "");
  }
  // ---------- dependence (item 718) ----------
  // Thesis: a list of who feeds whom. Counter: a list nobody can act on is a table to scroll past.
  // Synthesis: a realm that takes a quarter of its grain, fuel, ore or tools from one other leans on
  // it, and each row is a threat or a lever: who could press this realm, and whom it may press, with
  // the odds on the button and what they would be asked under it.
  // ---------- standing pays (item 717) ----------
  // a realm with a tenth or more of the world's make of a good asks more for it than the price: what it
  // may ask of a buyer that makes none, and what the year came to, paid to its works or by its people
  const wmYr = x => x.toFixed(x < 10 ? 1 : 0);
  function wmPaid() {
    const st = (WMK.j || {}).st; if (!st) return "";
    const sum = k => st[k].reduce((a, x) => a + x, 0), got = sum(0), paid = sum(1);
    return (got >= 0.05 ? " · paid you " + wmYr(got) : "") + (paid >= 0.05 ? " · you paid " + wmYr(paid) : "");
  }
  function wmAsks(g) {
    const st = (WMK.j || {}).st; if (!st) return "";
    return (st[2][g] > 0 ? "asks up to " + wmFig(pct(st[2][g])) + " more · " : "") + (st[0][g] >= 0.05 ? "paid you " + wmFig(wmYr(st[0][g])) + " a year · " : "") + (st[1][g] >= 0.05 ? "you paid " + wmFig(wmYr(st[1][g])) + " a year · " : "");
  }
  const leanOpen = new Set();
  // ---------- who carries the trade (item 719) ----------
  // Thesis: the gap between two prices is somebody's income. Counter: an income nobody can move is a
  // figure to scroll past. Synthesis: a row a lane, the busiest first, with the ports or roads at each
  // end that decide the split, what each side's merchants made, and the work that would move it.
  function carryHTML(s) {
    const j = wmPull(); if (!j || !j.cy) return "";
    const by = j.cy.filter(l => l[4] + l[5] >= 0.05).sort((a, b) => b[4] + b[5] - a[4] - a[5]); if (!by.length) return "";
    const sum = k => by.reduce((a, l) => a + l[k], 0), fig = x => x.toFixed(x < 10 ? 1 : 0);
    const row = ([q, i, at, sea, mine, theirs, here, there, more]) => {
      const k = sea ? 2 : 1, cost = world.works[k][2], what = sea ? "ports" : "roads";
      return '<div class="wmrow wmcy" title="' + esc(F.pn[q] || "") + '"><span>' + '<span class="ins">' + esc(world.regions[i].name) + '</span> <small class="dim">to</small> <span class="ins">' + esc(world.regions[at].name) + "</span></span>" +
        '<span class="wmp">' + wmFig(here + " : " + there) + ' <small class="dim">' + what + "</small></span>" + wmBadge("you " + fig(mine) + " of " + fig(mine + theirs), mine >= theirs ? "green" : "orange") +
        (more && theirs > 0 ? '<button data-build="' + k + '" data-at="' + i + '"' + (s.funds < cost ? " disabled" : "") + ">" + esc(world.works[k][0]) + " · " + cost + " a month</button>" : "") + "</div>";
    };
    return '<div class="lh2"><span>' + tt("carrying", "Who carries your trade") + "</span><b>you " + fig(sum(4)) + " · they " + fig(sum(5)) + " a year</b></div>" + by.slice(0, 4).map(row).join("") +
      (by.length > 4 ? '<details class="rread" data-dk="wmcarry"><summary><span>Every lane · ' + by.length + "</span></summary><div>" + by.slice(4).map(row).join("") + "</div></details>" : "");
  }
  function leansHTML() {
    const j = wmPull(); if (!j || !j.dp) return "";
    const [h, y, low, high, felt] = j.hx, em = j.em, pr = new Map(j.pr.map(p => [p[0], p])), yr = n => n + (n === 1 ? " year" : " years");
    const on = j.dp.filter(d => d[1] === 0), by = j.dp.filter(d => d[1] === 1);
    if (!on.length && !by.length && !em.length && Math.abs(y) < felt) return "";
    // (a realm that leans on this one for two goods is pressed once: its button stands on its largest row)
    const done = new Set();
    const lean = ([q, , g, share]) => {
      const p = done.has(q) ? null : pr.get(q), asks = p ? [p[2], p[3], p[4]] : [], can = asks.some(Boolean), open = can && leanOpen.has(q); done.add(q);
      return '<div class="wmrow">' + wmGlyph(g) + "<span>" + wmName(q) + "</span>" + wmBadge(pct(share) + " of its " + esc(world.goods[g].toLowerCase()), "green") +
        (can ? '<button data-lean="' + q + '" aria-expanded="' + open + '">Press · ' + pct(p[1]) + "</button>" : "") + "</div>" +
        (open ? '<div class="leanask"><div role="group" aria-label="' + esc("What to ask of the " + F.pn[q]) + '">' + ["Trade agreement", "Open border", "End its war"].map((t, k) => asks[k] ? '<button data-press="' + q + "," + k + '">' + t + (k < 2 ? '<small class="dim">' + esc(wmGoods(asks[k])) + "</small>" : "") + "</button>" : "").join("") + "</div><div>" + wmBadge(pct(p[1]) + " gives way", "green") + wmBadge(pct(1 - p[1]) + " refuses: no trade for " + yr(j.ph[0]), "red") + "</div></div>" : "");
    };
    return '<div class="lh2"><span>' + tt("leaning", "Who leans on whom") + "</span><b>" + on.length + " on others · " + by.length + " on you</b></div>" +
      em.map(([q, until, mine]) => '<div class="wmrow">' + wmBadge("embargo", "red") + "<span>" + wmName(q) + ' <small class="dim">' + (mine ? "refused you" : "you refused them") + "</small></span>" + wmBadge("to year " + until, "gray") + "</div>").join("") +
      on.map(([q, , g, share]) => '<div class="wmrow">' + wmGlyph(g) + "<span>" + wmName(q) + "</span>" + wmBadge(pct(share) + " of your " + esc(world.goods[g].toLowerCase()), "orange") + wmBadge("may press you", "gray") + "</div>").join("") + by.map(lean).join("") +
      (Math.abs(y) >= felt ? '<div class="wmrow">' + wmBadge(yr(Math.abs(y)) + (y < 0 ? " under " + low : " over " + high) + " hours back", y < 0 ? "red" : "green") + '<small class="dim">' + (y < 0 ? "Those who work for export ask for shelter." : "Those who live on the trade will vote against closing it.") + "</small></div>" : "");
  }
  document.addEventListener("click", e => {
    const at = q => e.target.closest && e.target.closest(q);
    const lo = at("[data-lean]"); if (lo) { const q = +lo.dataset.lean; if (leanOpen.has(q)) leanOpen.delete(q); else leanOpen.add(q); renderRealm(); return; }
    const pb = at("[data-press]"); if (pb) {
      const [q, k] = pb.dataset.press.split(",").map(Number), r = tradeOrder.press(q, k), years = WMK.j && WMK.j.ph ? WMK.j.ph[0] : 5; leanOpen.delete(q);
      if (r === 1) toast("The <b>" + esc(F.pn[q]) + "</b> gave way.", "ok"); else if (r === 2) toast("The <b>" + esc(F.pn[q]) + "</b> refused. Nothing crosses between you for " + years + " years.", "bad", "red");
      pull(); wmPull(true); renderRealm(); return;
    }
    const co = at("[data-cuopen]"); if (co) { const g = +co.dataset.cuopen; if (cuOpen.has(g)) cuOpen.delete(g); else cuOpen.add(g); if (co.dataset.deal) { subSel.realm = "market"; } renderRealm(); return; }
    const redraw = () => { pull(); wmPull(true); renderRealm(); };
    const c = at("[data-customs]"); if (c && !c.disabled) { const [g, l] = c.dataset.customs.split(",").map(Number); tradeOrder.customs(g, l); redraw(); return; }
    const a = at("[data-accord]"); if (a) { const [q, g] = a.dataset.accord.split(",").map(Number), f = wmOffer(q, g); if (tradeOrder.sign(q, g)) toast("Signed with the <b>" + esc(F.pn[q]) + "</b>: " + esc(wmGoods(f ? f[2] : 1 << g)) + ".", "ok"); redraw(); return; }
    const u = at("[data-unaccord]"); if (u) { const q = +u.dataset.unaccord; if (tradeOrder.unsign(q)) toast("The agreement with the <b>" + esc(F.pn[q]) + "</b> is broken.", ""); redraw(); }
  });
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
      const shut = d.q >= 0 && (!border || wmDoor(border, d.kind === "buy", d.g)[0] >= (d.door0 || 2));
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
  const WM_DOOR = { war: ["at war: nothing crosses", "red"], embargo: ["embargo", "red"], mine: ["your embargo", "orange"], law: ["your trade law", "yellow"], custom: ["the border rules of those who govern", "yellow"], theirs: ["their border rules", "gray"], hand: ["you already sell it abroad", "aqua"] };
  function wmOpeningRow(o, s) {
    const [w, col] = WM_DOOR[o.who], deal = ' data-deal="' + o.kind + "," + o.g + "," + o.q + '" data-pq="' + o.pq.toFixed(3) + '" data-door="' + o.door + '"';
    const act = o.sign ? '<button data-accord="' + o.q + "," + o.g + '"' + deal + ">Sign for " + esc(wmGoods(o.sign[2])) + "</button>"
      : o.duty ? '<button data-cuopen="' + o.g + '"' + deal + ">Your duty</button>"
      : o.who === "mine" ? '<button data-border="' + o.q + ',3"' + deal + ">Lift embargo</button>"
      : (o.who === "law" || o.who === "custom") && o.law ? '<button data-lawopen="' + o.law[0] + '"' + deal + ">" + o.law[1] + "</button>"
      : o.who === "hand" ? '<button data-handopen="' + o.g + '"' + deal + ">Pay to make more</button>" : "";
    return '<div class="wmrow">' + wmGlyph(o.g) + "<span>" + tt("good:" + world.goods[o.g], world.goods[o.g]) + " " + (o.kind === "buy" ? "from" : o.kind === "sell" ? "to" : "") + " " + (o.q >= 0 ? wmName(o.q) : "") + "</span>" +
      '<span class="wmp">' + wmFig(o.pm.toFixed(2)) + ' <small class="dim">here</small> ' + wmFig(o.pq.toFixed(2)) + ' <small class="dim">' + (o.q >= 0 ? "there" : "abroad") + "</small></span>" +
      wmBadge(Math.round(100 * (o.kind === "buy" ? 1 - o.pq / o.pm : o.pq / o.pm - 1)) + (o.kind === "buy" ? "% cheaper there" : o.q >= 0 ? "% dearer there" : "% dearer abroad"), o.kind === "buy" ? "green" : "aqua") + wmBadge(w + (o.door === 2 && o.who !== "war" ? " · nothing crosses" : o.door === 1 && o.who !== "hand" ? " · a quarter crosses" : o.door === 0.5 ? " · half crosses" : ""), col) + act + "</div>";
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
    h += accordsHTML(s) + leansHTML() + carryHTML(s);
    // standing: a row a good
    h += '<details class="rread" data-dk="wmstand"><summary><span>' + tt("standing", "Standing") + " · your share of what the world makes" + wmPaid() + '</span></summary><div class="wmstand">' + R.stand.map(x => {
      const rg = wmRung(x), col = rg === 3 ? "yellow" : rg === 2 ? "aqua" : rg === 1 ? "green" : "line2";
      return '<div class="wmrow">' + wmGlyph(x.g) + "<span>" + esc(world.goods[x.g]) + "</span>" + wmBadge((x.place ? wmOrd(x.place) : "none made") + wmMoved(x), col) + '<span class="gbar"><i style="width:' + Math.round(100 * Math.min(1, x.share)) + "%;background:var(--" + (x.place === 1 ? "yellow" : "aqua") + ')"></i></span>' + wmFig(pct(x.share)) +
        '<small class="dim">' + (x.nb && rg < 3 ? "more than any neighbour · " : "") + wmAsks(x.g) + (x.top && x.top[0] !== R.j.me ? "most: " + wmName(x.top[0]) + " " + pct(x.top[1]) : x.top ? "of " + x.of + " realms" : "") + "</small></div>";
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
  if (BENCH) BENCH.worldMarket = () => { const R = wmRead(true); return R && { j: R.j, cuYear, stand: R.stand, dep: R.dep, lean: R.lean, sent: R.sent, got: R.got, hours: R.hours, openings: wmOpenings(F.seat, R), deals: wmDeals(), laws: (F.seat.laws || []).filter(l => l[10] === "Trade policy").map(l => [l[0], l[1], l[7]]), borders: F.seat.borders }; };
  if (BENCH) Object.assign(BENCH, {
    testDemand: demandStage, testLeanSeat: leanSeat, testRefuse: demandRefuse,
    worldMarketRealms: () => F.r.map(r => r[1]),
    // (days lived at once, then the year's reckoning: the page test's clock)
    worldMarketSkip: months => { for (let i = 0; i < months * 30; i++) X.step(); pull(); wmYear(); return F.y; },
    // (a first place in grain, as the year's reckoning would find it)
    worldMarketWin: () => { const R = wmRead(true); wmTold(R.stand.map(x => x.g ? x : Object.assign({}, x, { place: 1 })), R.stand.map(x => x.g ? x.place : 5), R.stand.map(x => x.g ? wmRung(x) : 2)); },
    // (and the nearest rung: first on the borders in fuel, from no rung)
    worldMarketNear: () => { const R = wmRead(true); wmTold(R.stand.map(x => x.g !== 1 ? x : Object.assign({}, x, { place: 14, nb: true })), R.stand.map(x => x.place), R.stand.map(x => x.g !== 1 ? wmRung(x) : 0)); },
  });
