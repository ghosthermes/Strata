  // ---------- buildings ----------
  // One building for each good. A level gives room to so many hands; hands with room turn out
  // more than hands at home. The bar is how full the building is; "housed" is how much of the
  // trade has room at all. Orders go to the realm's queue.
  // The ground's room (M8 slice 3, `land.rs`): what limits each building that the ground limits.
  const GROUND_ROOM = ["Farms need arable land, or fish off the coast.", "Fuel works need coal, timber, or ruins to break.", "Mines need metals or iron in the ground.", "", "", "", "", ""];
  const roomWords = (g, rn, cap) => GROUND_ROOM[g] + " " + rn + " has room for " + cap + " level" + (cap === 1 ? "" : "s") + ".";
  const GROUND_FULL = ["The land holds no more farms", "The ground holds no more fuel works", "The ground holds no more mines", "", "", "", "", ""];
  const onOrder = (g, i) => ((F.build || {}).sites || []).filter(x => x[0] === i && x[1] === g).length;
  // A name that is its own button (0.36). Raven: "the buttons to build buildings shouldn't be hidden ... the name
  // of the building itself should be clickable to assign it to construction queue, and the costs can be on tooltip too."
  // The tip opens on hover and on keyboard focus only (`.tth`), so the click is the order; a tap gets a toast with the cost.
  const regTip = (title, text) => { const k = "do:" + String(title).toLowerCase(); G[k] = [title, text]; return k; };
  const nameBtn = (label, attrs, title, text, off) => { const k = "do:" + String(title).toLowerCase(); G[k] = [title, text]; return '<button class="bname tth" data-t="' + esc(k) + '" ' + attrs + (off ? ' aria-disabled="true"' : "") + ' aria-label="' + esc(title) + '">' + label + "</button>"; };
  // who holds a building's levels: a slim bar and the words (0.35)
  const OWNER = [["the realm", "gray"], ["capital", "yellow"], ["the estates", "purple"], ["those who work it", "aqua"]];
  // Production methods (item 228): three steps for every building of the realm at once. Under
  // capital there is no lever: capital's buildings work by the method its accumulation has reached.
  function methodFx(k) { const [, y, t, f] = world.methodK[k]; return k === 0 ? "no inputs" : "+" + Math.round((y - 1) * 100) + "% a housed hand · " + [t ? Math.round(t * 100) + " tools" : "", f ? Math.round(f * 100) + " fuel" : ""].filter(Boolean).join(", ") + " per 100 made"; }
  function methodLever(s) {
    const M = F.methods, K = world.methodK; if (!M || !K || !s) return "";
    const cur = M[0][0], cap = M[1], open = M[2] == null ? 2 : M[2], tools = M[3] || 0;
    const locked = k => k > open, need = k => "Needs " + K[k][4] + " tools a head across your realm; it has " + tools.toFixed(1) + ". Forges and investment raise it.";
    // (item 1143: one line, with the rest a hover away. There is nothing here to press under capital)
    if (cap >= 0) return '<div class="lh2 mline" style="margin-top:0.5em"><span>' + tt("methods", "How the works work") + '</span><b class="tth" tabindex="0" data-t="' + esc(regTip(K[cap][0], "Capital's buildings work " + K[cap][0].toLowerCase() + ", as far as its accumulation has come (" + methodFx(cap) + "). There is no lever on it under capital.")) + '">' + esc(K[cap][0]) + "</b></div>";
    return '<div class="lever" style="margin-top:0.5em"><div class="lh"><span>' + tt("methods", "How the works work") + "</span><b>" + esc(K[cur][0]) + '</b></div><div class="steps" style="grid-template-columns:repeat(3,minmax(0,1fr))" role="group" aria-label="Production method of every building">' + K.map((x, k) => '<button data-method="-1,' + k + '" aria-pressed="' + (k === cur) + '"' + (locked(k) ? " disabled" : "") + ' title="' + esc(x[0] + ": " + (locked(k) ? need(k) : methodFx(k))) + '">' + esc(x[0]) + "</button>").join("") + '</div><div class="fore wrapok" style="grid-template-columns:repeat(3,minmax(0,1fr))">' + K.map((x, k) => "<span><i" + (locked(k) ? ' class="bad"' : "") + ">" + esc(locked(k) ? "needs " + K[k][4] + " tools a head" : methodFx(k)) + "</i></span>").join("") + "</div>" + (cur > open ? '<small class="muted">' + rich("Your realm has " + tools.toFixed(1) + " tools a head: its works run " + K[open][0].toLowerCase() + " until it reaches " + K[cur][4] + ".") + "</small>" : "") + "</div>";
  }
  function ownersLine(sh, lead) {
    if (!sh) return "";
    const on = sh.map((x, k) => [x, k]).filter(([x]) => x >= 0.005).sort((a, b) => b[0] - a[0]);
    if (!on.length) return "";
    return '<div class="ownl"><span class="obar" aria-hidden="true">' + on.map(([x, k]) => '<i style="width:' + (x * 100).toFixed(1) + "%;background:var(--" + OWNER[k][1] + ')"></i>').join("") + "</span><small>" + tt("held by", lead || "Held by") + " " + on.map(([x, k]) => '<span style="color:var(--' + OWNER[k][1] + '-t)">' + esc(OWNER[k][0]) + "</span> " + pct(x)).join(" · ") + "</small></div>";
  }
  // capital here held from abroad (item 40): it is counted in capital's share above
  function abroadLine(ab) {
    if (!ab || !ab.length) return "";
    return '<small class="muted">' + esc("Of capital's, held from abroad: " + ab.map(([q, x]) => "the " + F.pn[q].replace(/^the /i, "") + " " + pct(x)).join(" · ") + ". What it draws is paid home.") + "</small>";
  }
  function buildingsHTML(plant, i, mine, mk) {
    const [rows, counted, jobs, struck, owned] = plant, [HANDS, SITES, QUEUE] = world.plantK, full = F.build && F.build.sites.length >= QUEUE, theirs = !mine && F.sel && F.sel.i === i ? F.sel.theirs : null;
    let h = "<div><h3>" + tt("buildings", "Buildings") + (mine ? qm("Buildings", "Each level gives room to " + HANDS + " hands (a Fuel works or Mine level, " + world.plantK[5] + "). Hands with room in a building turn out more than twice what hands working at home do, and people drift toward buildings with room. Your people keep half of every trade housed by themselves; what you order goes beyond that. An order joins your realm's queue; builders work " + (F.build && F.build.at || SITES) + " sites at a time." + (F.seat && F.seat.mode === 0 ? " Under the lords this cuts both ways: what you build is counted in your goal number beside the granary, and wears slower than grain rots, but tools outgrowing the old order is what ends it." : "")) : "") + "</h3>" +
      (mine ? "" : '<div class="muted">' + rich("You do not rule here, so you cannot order anything. Its owners build at the usual pace: room for half the hands in every trade. Its rulers order more out of a small share of what their treasury takes in (about a thirtieth), for whatever the realm is short of.") + (theirs ? " " + rich("Their treasury holds " + theirs[0].toLocaleString() + (theirs[1].length ? ", and " + theirs[1].length + (theirs[1].length === 1 ? " level is" : " levels are") + " on order here." : ", and nothing is on order here.") + handWords(theirs[2]) + lawsWords(theirs[3], theirs[4])) : "") + "</div>") +
      (struck > 0.005 ? '<div class="readout" style="color:var(--orange-t)">' + rich("A strike is on: " + Math.round(struck * 100) + " of every hundred hands with room in a building here are out over a cause, and while they are out their places turn out nothing. Everyone else works as before, and your building sites are not touched: what you have on order goes on rising. It lasts until the cause is answered or wears itself down, and a year at most: then the strike fund is dry and the strikers go back to work.") + ' <button class="linkish" data-sub-go="causes">Causes</button></div>' : "") + ownersLine(owned, "All buildings here are held by") + abroadLine(plant[5]) + '<div class="works">';
    h += workforceHTML(rows, i) + (mine ? wforeBox() : "");
    h += rows.map(([lvl, hands, staffed, housed, yld, own, sale, buy, scale, , bar, cap, trade], g) => {
      const [name, home, months, cost, help] = world.buildings[g], q = mine ? onOrder(g, i) : theirs ? theirs[1].filter(x => x === g).length : 0, m = mk ? mk[g] : null;
      const col = housed >= 0.95 ? "green" : housed >= 0.5 ? "yellow" : "orange";
      const jw = JOB_WORDS[F.r[i][0]] || JOB_WORDS[4], inb = Math.round(hands * housed), ath = Math.round(hands * (1 - housed));
      const state = housed >= 0.995 ? (staffed < 0.8 ? "all " + inb.toLocaleString() + " hands work " + jw[0] + ", and " + pct(1 - staffed) + " of the room stands empty" : "all " + inb.toLocaleString() + " hands work " + jw[0]) : inb.toLocaleString() + " hands work " + jw[0] + ", " + ath.toLocaleString() + " " + jw[1];
      // (a law that bars the building, item 275: nothing new while it stands)
      // (and the ground's room, M8 slice 3: `cap` levels at most, -1 for no limit)
      const landFull = cap >= 0 && cap - lvl - q < 0.5;
      const no = full || !!bar || landFull, why = bar ? "The " + bar + " forbids new levels while it stands; those standing keep working. " : landFull ? GROUND_FULL[g] + " here (room for " + cap + "). " : full ? "Your queue is full. " : "Click to add one level to your construction queue. ";
      const nb = mine ? nameBtn("<b>" + esc(name) + "</b>", 'data-order="' + g + "," + i + '"', "Order a " + name.toLowerCase() + " in " + world.regions[i].name, why + cost + " a month for " + months + " months, paid while builders work on it." + (bar || landFull ? "" : " Open the row to order five."), no) : "<b>" + esc(name) + "</b>";
      // (each building's picture, as the map draws it, under the region's order's roofs: item 229)
      return '<details class="work"><summary class="wh wrap"><span>' + buildingIcon(g, F.r[i] ? F.r[i][0] : 4) + nb + " ×" + lvl + (cap >= 0 ? ' <small class="tth" data-t="' + esc(regTip("Room in the ground", roomWords(g, world.regions[i].name, cap))) + '">of ' + cap + "</small>" : "") + (q ? ' <small style="color:var(--yellow-t)">+' + q + " on order</small>" : "") + "</span><small>" + esc(world.goods[g]) + " · " + (trade ? tradeTip(trade, i) + " · " : "") + Math.round(hands).toLocaleString() + " hands · " + pct(housed) + " housed" + (m ? " · price " + m[2].toFixed(2) + (m[3] > 0.1 ? ' · <span style="color:var(--red-t)">short ' + pct(m[3]) + "</span>" : "") : "") + (bar ? ' · <span class="bad">' + tt(bar.toLowerCase(), "barred by law") + "</span>" : "") + '</small><span class="gbar" title="how full the building is" style="width:5em"><i style="width:' + Math.round(staffed * 100) + "%;background:var(--" + col + ')"></i></span></summary>' +
        '<small class="muted">' + esc(help + " At home this trade is " + home + ".") + '</small><small>' + esc(state.replace(/^./, c => c.toUpperCase()) + ". ") + '<span class="' + (yld >= 1.02 ? "good" : yld < 0.98 ? "bad" : "") + '">' + esc("Output ×" + yld.toFixed(2)) + "</span>" + esc(" against half its hands housed.") + (scale > 1.005 ? " " + tt("economy of scale", "Scale") + esc(" +" + Math.round((scale - 1) * 100) + "% a housed hand.") : "") + "</small>" + (lvl > 0 ? ownersLine(own) : "") +
        (mine ? '<div class="decs"><button data-order="' + g + "," + i + '"' + (no ? " disabled" : "") + "><span>Order one more</span><small>" + (landFull ? esc(GROUND_FULL[g].toLowerCase()) : bar ? "the " + esc(bar) + " forbids it" : cost + " a month for " + months + " months") + '</small></button><button data-order="' + g + "," + i + '" data-times="5"' + (no ? " disabled" : "") + "><span>Order five</span><small>" + cost + " a month each, " + (F.build && F.build.at || SITES) + " at a time</small></button>" + ownDeals(g, i, lvl, own, sale, buy) + "</div>" : "") + "</details>";
    }).join("");
    return h + "</div>" + (counted && jobs ? jobsHTML(jobs, i) : "") + "</div>";
  }
  // who works how: what has been built decides the relation people work under
  const JOBS_NOTE = [
    "Under the lords, built-up trades other than farming are towns, and towns are traders: they grow in number and in what they take from the land. Rich traders owe the lords less.",
    "Under capital, a trade moved into buildings is a trade whose masters and smallholders have become hands: fewer work on their own account, more live by a wage or wait for one. Where the estates of the old order still hold buildings and are paid rent for them, some of those who own are landlords: they dwindle as the estates' plant wears out and capital's replaces it.",
    "Under the councils, plant needs offices: the cadre grows with what it has to run, and a larger cadre is a step toward a caste.",
    "Under the Directorate, plant needs offices: the cadre grows with what it has to run."];
  const JOBS_SHAPED = [[2, 1], [4], [8, 7], [8]];
  // the relation people work under, in a building and outside one, by order
  const JOB_WORDS = [["in the lords' works and the town shops", "in cottages and on their own strips"], ["for a wage under an owner's roof", "on their own account or put out at home"], ["in the commune's works", "at home and in small circles"], ["in the Directorate's works", "at home, unlisted"], ["under a roof", "at home"]];
  // The trade a building hires and its temper (items 474-477): the name, its figures one hover
  // away. Gather, danger and hold act since 0.134 (slice T2); skill with slice T3.
  const TEMPERS = [["gather", "How many work together under one master: the more, the faster they organise"], ["danger", "What the work does to the body: deaths each year, and a grievance that teaches"], ["skill", "The years it takes to learn: a better wage, and a lean toward whoever pays it"], ["hold", "How much stopping this trade stops the others: the strength of its strikes"]];
  function tradeTip(t, i) {
    const [name, ...f] = t;
    return '<span class="tth" data-t="' + esc(regTip(name.replace(/^./, c => c.toUpperCase()) + " in " + world.regions[i].name, TEMPERS.map(([k, w], n) => k + " " + Math.round(f[n] * 100) + ": " + w).join(". ") + "." + staffNote(f[2]))) + '">' + esc(name) + "</span>";
  }
  // (trades::SKILL0 and SKILL_SCHOOL: the skill a region staffs without a school, and per level)
  function staffNote(skill) {
    const n = Math.ceil((skill - 0.65) / 0.15 - 1e-6);
    return n > 0 ? " Staffed only where " + n + (n > 1 ? " levels" : " level") + " of school stand; short of them it is worked one method lower." : "";
  }
  function tempersHTML(tf) {
    if (!tf || tf.length < 4) return "";
    return '<div class="badges">' + TEMPERS.map(([k, w], n) => badge(k + " " + Math.round(tf[n] * 100), "aqua", w + " (the region's trades, weighted by hands; at home counts low)")).join("") + "</div>";
  }
  function jobsHTML(jobs, i) {
    const [housed, vacancy, work, cls, tf] = jobs, mode = F.r[i][0], shaped = JOBS_SHAPED[mode] || [];
    let h = '<h3 style="margin-top:0.8em">' + tt("jobs", "Who works how") + qm("Who works how", (JOBS_NOTE[mode] || "") + " Everywhere, people gathered under one roof find each other: the more of them are housed, the faster those who work organise.") + "</h3>";
    h += tempersHTML(tf);
    h += '<div class="readout">' + esc("Of every hundred working hands here, " + Math.round(housed * 100) + " have room in a building and " + (100 - Math.round(housed * 100)) + " work at home." + (vacancy > 0.005 ? " Room stands empty for " + pct(vacancy) + " of the people. They are hired as the wage cycle allows: in a downturn layoffs run ahead of hiring, so the unwaged can grow beside empty room." : "")) + "</div>";
    h += '<div class="works">' + cls.map(([k, share, usual]) => {
      const moved = shaped.includes(k) && Math.abs(share - usual) > 0.0005, up = share > usual;
      return '<div class="work"><div class="wh wrap"><span><b>' + esc(CLASSES[k]) + "</b> " + (share * 100).toFixed(1) + "%</span><small" + (moved ? ' style="color:var(--' + (up ? "yellow" : "aqua") + '-t)"' : "") + ">" + (k === 9 ? "as many as the rent keeps" : k === 3 && mode === 1 && cls.some(c => c[0] === 9) ? "those who own, less the landlords" : moved ? (up ? "▲ " : "▼ ") + "usually " + (usual * 100).toFixed(1) + "% · moved by what is built" : shaped.includes(k) ? "as usual" : (k === 5 || k === 6) && work ? "follows the wage cycle" : "not moved by buildings") + "</small></div></div>";
    }).join("") + "</div>";
    return h;
  }
  // Selling and buying out (item 303, Victoria 3's privatise and nationalise): a building's
  // levels the realm holds can be sold to the owner whose pool can pay, and the private levels
  // bought out of the treasury, as the laws on who may own allow.
  const DEALS_HELP = TEXT.help.deals.text.join(" ");
  function ownDeals(g, i, lvl, own, sale, buy) {
    if (!(lvl > 0) || !own) return "";
    let h = "";
    if (sale) h += '<button data-sell="' + g + "," + i + '" title="' + esc("The realm's levels go to " + OWNER_NAMES[sale[0]] + ", whose pool pays what the books say they are worth. " + DEALS_HELP) + '"><span>Sell to ' + esc(OWNER_NAMES[sale[0]]) + "</span><small>+" + Math.round(sale[2]).toLocaleString() + " for " + (sale[1] >= own[0] * lvl - 0.05 ? "all " : "") + sale[1].toFixed(1) + " levels</small></button>";
    else if (own[0] > 0.01) h += '<button disabled title="' + esc("No owner who may hold it has a pool that can pay for a level. " + DEALS_HELP) + '"><span>Sell</span><small>no owner can pay</small></button>';
    if (buy > 0) { const cash = F.seat ? F.seat.funds : 0; h += '<button data-buy="' + g + "," + i + '"' + (cash < buy ? " disabled" : "") + ' title="' + esc("Buy the levels capital and the estates hold here, at what the books say they are worth" + " (half that under the Public enterprise act). " + DEALS_HELP) + '"><span>Buy out the owners</span><small>' + Math.round(buy).toLocaleString() + (cash < buy ? ", more than the treasury holds" : " from the treasury") + "</small></button>"; }
    else if (buy < 0 && own[0] < 0.99) h += '<button disabled title="' + esc("A law in force forbids the realm to hold works of its own: Laissez-faire. What it holds is sold to capital, a building a year. Repeal it to buy out.") + '"><span>Buy out</span><small>forbidden by law</small></button>';
    return h;
  }

  // The owners' own building (item 302, Victoria 3's investment pool): what they put by and
  // what they have on order with it. Not the treasury's, and not hers to order or strike.
  const OWNER_NAMES = ["the realm", "capital", "the estates", "those who work it"];
  const POOLS_HELP = TEXT.help.pools.text;
  function poolsHTML(b) {
    const P = b.pools; if (!P) return "";
    const [pools, put, raised, sites] = P, has = pools.some((v, k) => k > 0 && v >= 0.5) || sites.length || raised;
    if (!has) return "";
    // (item 554) figures as tiles, the one verdict as a badge, in place of the sentence that held them
    const tile = (label, v) => "<div><small>" + label + '</small><b class="fig">' + v + "</b></div>";
    const tiles = pools.map((v, k) => k > 0 && (v >= 0.5 || put[k] >= 0.5) ? tile(esc(OWNER_NAMES[k]) + (k === 1 ? " holds" : " hold"), Math.round(v)) + tile("put in last year", Math.round(put[k])) : "").join("") + tile("levels raised", raised || 0);
    const eaten = !sites.length && pools.some((v, k) => k > 0 && v >= 0.5 && v >= 4.9 * put[k]);
    // (item 1025: councils and a Directorate have no owners' pool. What stands there is what former owners
    // left half built, or raised before the order changed, so it is named for that)
    const none = F.seat && (F.seat.mode === 2 || F.seat.mode === 3), head = none ? "Left by former owners" : "The owners' building";
    return '<div><h3>' + tt("pools", head) + qm(head, POOLS_HELP) + "</h3>" +
      '<div class="stats tiles">' + tiles + "</div>" +
      (eaten ? '<div class="rbadges"><span class="rbadge" style="--c:var(--orange)" title="' + esc("Nothing here is short enough to build for.") + '">pool full: what they put by is eaten</span></div>' : "") +
      (sites.length ? '<div class="works">' + sites.map(([i, g, o, done, months]) => '<div class="work"><div class="wh wrap"><span>' + (typeof worksPlate === "function" ? worksPlate(world.buildings[g][0]) + " " : "") + "<b>" + esc(world.buildings[g][0]) + "</b> in " + esc(world.regions[i].name) + "</span><small>" + done.toFixed(1) + " of " + months + " months · " + esc(OWNER_NAMES[o]) + "'s</small></div><div class=\"gbar\" style=\"width:100%\"><i style=\"width:" + Math.round(done / months * 100) + '%;background:var(--aqua)"></i></div></div>').join("") + "</div>" : "") + "</div>";
  }
  // A realm nobody plays keeps a statute book of its own (0.54): what is in force there, and
  // what its rulers have on the table.
  function lawsWords(enacted, bill) {
    if (!enacted) return "";
    return " " + (enacted.length ? "Laws in force there: " + enacted.join(", ") + "." : "No law of theirs is in force there.") + (bill ? " Its rulers have the " + bill[0] + " on the table (" + Math.round(Math.max(0, bill[1]) * 100) + "% of the way)." : "");
  }
  // ---------- the works yard (art slice 7, item 464) and the works forecast (item 477) ----------
  // Raven, 9 Dec: "the building menus need to be way more engaging and beautiful"; her card chose
  // the yard and the section. Thesis: draw every works, count its hands, show its goods. Counter:
  // pictures take room, and no figure from the old line may be lost. Synthesis: a dense yard of
  // small tiles shows every works on one screen; the full figures move into one section window
  // for the works picked, each in a place of its own.
  const YARD = { pick: -1 }, SHOP = { pick: 0 }, PIX = new Map(), PIX_KEEP = 2000;   // (the oldest picture is let go past PIX_KEEP: the counted figures make a new one for every count)
  // a work (granary, road...) as the map draws it: its sign as a block (item 450)
  function workImg(k, p, sc) { const c = workSprite(k, 5, true, p); return imgOf(pixOf("ws|" + k + "|" + p + "|" + theme, () => c), sc, c.width, world.works[k][0]); }
  // the shop's list picks a work (the yard's own clicks are read with the pane's)
  $("pane-realm").addEventListener("click", e => { const sp = e.target.closest("[data-shop]"); if (sp) { SHOP.pick = +sp.dataset.shop; renderRealm(); } });
  // (item 864) A small picture drawn here is read straight back as an image address. On a
  // machine with a graphics card the browser draws a canvas on the card, and reading it back
  // waits on the card: Raven's meter, 23 Dec, named the region page at 214 ms where the same page
  // takes 9 ms with no card, and the Build page's first writing at 473 ms: a newly opened region
  // asks for up to sixteen such pictures and a new game's first page for forty.
  // READ tells the browser the canvas will be read, so it is drawn in memory. The pictures
  // are whole pixels set one by one, so they come out the same either way. (The sprites the map
  // draws are made the same way in `isoPic`, since the pages read those back too.)
  const READ = { willReadFrequently: true };
  const pixOf = (key, make) => { const k = key + "|" + C("fg") + C("dim") + C("red"); let u = PIX.get(k); if (!u) { u = make().toDataURL(); PIX.set(k, u); if (PIX.size > PIX_KEEP) PIX.delete(PIX.keys().next().value); } return u; };
  const imgOf = (u, sc, w, alt) => '<img class="pix" src="' + u + '" style="width:' + (w * sc) + 'px" alt="' + esc(alt || "") + '">';
  // a works as the map draws it, taller by its levels
  function worksImg(g, mode, lv, p, sc) { const c = worksPic(g, p, mode, lv); return imgOf(pixOf("w|" + g + "|" + mode + "|" + p + "|" + c.height, () => c), sc, c.width, world.buildings[g][0]); }
  // a site rising: the works laid course by course from the ground, a ghost of the whole above, a dotted scaffold line
  function risingImg(g, mode, done, months, sc) {
    const pic = worksPic(g, 3, mode, 1), H = pic.height, h = Math.round(H * Math.min(1, done / Math.max(1, months)));
    return imgOf(pixOf("r|" + g + "|" + mode + "|" + h, () => {
      const c = document.createElement("canvas"); c.width = pic.width; c.height = H; const x = c.getContext("2d", READ);
      x.globalAlpha = 0.16; x.drawImage(pic, 0, 0); x.globalAlpha = 1; x.drawImage(pic, 0, H - h, pic.width, h, 0, H - h, pic.width, h);
      if (h < H) { x.fillStyle = C("dim"); for (let X = 2; X < c.width; X += 6) x.fillRect(X, H - h, 1, 1); }
      return c;
    }), sc, pic.width, "rising");
  }
  // ten marks for a good, the last of them hollow in hunger's colour for the share short
  const MARK = [["..X..", "X.X.X", ".XXX.", "..X..", "..X.."], ["..X..", ".XX..", ".XXX.", "XXXXX", ".XXX."], [".....", ".XX..", "XXXX.", "XXXXX", ".XXX."], ["XXXXX", "X.X.X", "XXXXX", "X.X.X", "XXXXX"], ["XXX..", "XXX..", ".X...", ".X...", ".X..."], ["....X", "...X.", "XXX..", "XX...", "X...."], ["..X..", ".XXX.", "XXXXX", ".XXX.", "..X.."], ["XXXX.", "X.X.X", "XXXXX", "X.X.X", "XXXXX"]];
  function marksImg(g, short, sc) {
    const miss = Math.round(10 * Math.max(0, Math.min(1, short)));
    return imgOf(pixOf("m|" + g + "|" + miss, () => {
      const c = document.createElement("canvas"); c.width = 70; c.height = 5; const x = c.getContext("2d", READ), m = MARK[g];
      for (let k = 0; k < 10; k++) { const hollow = k >= 10 - miss; x.fillStyle = hollow ? C("red") : C("dim");
        for (let r = 0; r < 5; r++) for (let q = 0; q < 5; q++) if (m[r][q] === "X") { const edge = r === 0 || q === 0 || r === 4 || q === 4 || m[r - 1][q] !== "X" || m[r + 1][q] !== "X" || m[r][q - 1] !== "X" || m[r][q + 1] !== "X"; if (!hollow || edge) x.fillRect(k * 7 + q, r, 1, 1); } }
      return c;
    }), sc, 70, Math.round(short * 100) + "% short");
  }
  // counted figures (art gate B): one figure for so many people, those housed in the ink of the
  // page, those at home in its dim ink; a part figure for the remainder
  const FIG = [".......", "..XXX..", ".XXXX..", "..XXX..", "..XXX..", "...X...", ".XXXXX.", "X.XXX.X", "X.XXX.X", "..XXX..", "..X.X..", "..X.X..", "..X.X..", ".XX.XX."];
  const FIG_UNITS = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000];
  const figUnit = (n, most) => FIG_UNITS.find(u => n / u <= (most || 24)) || 100000;
  function figsImg(n, lit, unit, sc) {
    const f = n / unit, full = Math.max(1, Math.ceil(f - 1e-9)), on = Math.round(lit / unit);
    return imgOf(pixOf("f|" + full + "|" + on + "|" + Math.round(7 * (f - Math.floor(f))), () => {
      const c = document.createElement("canvas"); c.width = full * 9; c.height = 14; const x = c.getContext("2d", READ);
      for (let k = 0; k < full; k++) { x.fillStyle = k < on ? C("fg") : C("dim"); const cut = k === Math.floor(f) ? Math.round(7 * (f - Math.floor(f))) : 7;
        FIG.forEach((r, y) => { for (let q = 0; q < cut; q++) if (r[q] === "X") x.fillRect(k * 9 + 1 + q, y, 1, 1); }); }
      return c;
    }), sc, full * 9, Math.round(n) + " people");
  }
  const priceWord = p => p > 1.05 ? "dearer than its worth" : p < 0.95 ? "cheaper than its worth" : "near its worth";
  // The forecast (item 477): ten years on, a copy of the game with the order and a copy without,
  // on the same dice. Worked out when a build or method button is hovered or focused, one at a
  // time between frames; the answer is written into the forecast box alone, so the rest of the
  // page holds still (rule 388).
  // Thesis: one pair of copies is the works' own effect on the same dice. Counter: over ten years
  // the dice compound, and one pair can show a farm bringing hunger. Synthesis: three pairs on
  // three throws, averaged, the box filling as each comes in (about half a second a pair).
  const WFORE_YEARS = 10, WFORE_ROLLS = 3, WF = { cache: new Map(), want: null, job: null, run: null };
  // ---------- a forecast is run in short turns (item 862) ----------
  // Raven's frame meter, 23 Dec 2026, at speed 5 on the globe: the middle frame took 16.8 ms and
  // the game still drew 18 frames a second, with stalls to 350 ms that no timed part owned.
  // Thesis: a forecast is worked out "between frames", a roll at a time, so the page never waits.
  // Counter: one roll is five years of days in one call (ten years twice for a works), 100 to
  // 240 ms measured, and a page of levers asks for more than a hundred rolls back to back, begun
  // again every third year while the clock runs: with Budget, Build, Movements or Classes open
  // the page was held a quarter of the time. Synthesis: the engine keeps the copy between calls
  // (`fore_begin`, `fore_run`, `fore_end`), and each turn here runs it a few days and stops at
  // FORE_TURN milliseconds: longer with the clock stopped, shortest at speeds 4 and 5, where the
  // beat needs the frame. Same copy, same dice, same days: the answer is the one call's answer.
  const FORE_DAYS = 3, FORE_TURN = [12, 8, 4], FORE_GAP = [0, 4, 10], FORE_STAT = { turns: 0, longest: 0, rolls: 0 };
  const foreHow = () => !timer ? 0 : speed >= 4 ? 2 : 1;
  const foreGap = () => FORE_GAP[foreHow()];
  // one turn of the forecast in `slot`: 1 more to run, 0 done, -1 nothing there
  function foreTurn(slot) {
    const t = performance.now(), lim = FORE_TURN[foreHow()]; let more;
    do more = RAW.fore_run(slot, FORE_DAYS); while (more > 0 && performance.now() - t < lim);
    const d = performance.now() - t; FORE_STAT.turns++; if (d > FORE_STAT.longest) FORE_STAT.longest = d; if (more === 0) FORE_STAT.rolls++;
    return more;
  }
  function wforeKey(g, i, m) { return [seed, F.y, F.mo, g, i, m].join("|"); }
  // (item 869) the throws may come back out of order from the helpers: each is kept in its own place,
  // so the mean adds them in the same order however they came
  const wforeGot = (c, r, d) => { if (!d || !d.with || !d.base) c.dead = true; else c.got[r] = d; c.rolls = c.got.filter(Boolean); };
  const wforeNext = c => { for (let r = 0; ; r++) if (!c.got[r]) return r; };
  const wforeDone = k => { const c = WF.cache.get(k); return c && (c.dead || c.rolls.length >= WFORE_ROLLS); };
  // the mean of the copies, field by field (null where any copy has none)
  const meanOf = xs => xs.some(x => x == null) ? null : typeof xs[0] === "number" ? xs.reduce((a, x) => a + x, 0) / xs.length : Array.isArray(xs[0]) ? xs[0].map((_, k) => meanOf(xs.map(x => x[k]))) : typeof xs[0] === "object" ? Object.fromEntries(Object.keys(xs[0]).map(k => [k, meanOf(xs.map(x => x[k]))])) : xs[0];
  function wforeAsk(g, i, m, label) {
    WF.want = { key: wforeKey(g, i, m), g, i, m, label };
    wforeShow();
    if (WF.job || wforeDone(WF.want.key)) return;
    WF.job = setTimeout(function work() {
      WF.job = null; const w = WF.want; if (!w || wforeDone(w.key)) { WF.run = null; wforeShow(); return; }
      let c = WF.cache.get(w.key); if (!c) { c = { rolls: [], got: [], dead: false }; WF.cache.set(w.key, c); if (WF.cache.size > 64) WF.cache.delete(WF.cache.keys().next().value); }
      if (helps()) { wforeHelp(w, c); return; }
      const roll = wforeNext(c);
      // (item 862) a pair of copies is begun once and run a few days a turn, so no turn holds the page
      let d = null;
      try {
        if (!WF.run || WF.run.key !== w.key || WF.run.roll !== roll) WF.run = RAW.fore_works_begin(w.g, w.i, w.m, WFORE_YEARS, roll) < 0 ? null : { key: w.key, roll };
        if (WF.run) { if (foreTurn(1) > 0) { WF.job = setTimeout(work, foreGap()); return; } RAW.fore_end(1); d = read(); }
      } catch (e) { d = null; }
      WF.run = null;
      wforeGot(c, roll, d);
      wforeShow();
      if (!wforeDone(w.key)) WF.job = setTimeout(work, 30);
    }, 120);
  }
  // (item 869) the throws shared out among the helper engines, all on one copy of the world, before
  // any lever's rolls. What was asked for another button and not begun is dropped.
  function wforeHelp(w, c) {
    helpDrop(WF); const world = helpWorld();
    for (let r = 0; r < WFORE_ROLLS; r++) if (!c.got[r]) {
      helpAsk({ world, owner: WF, name: "forecast_works", args: [w.g, w.i, w.m, WFORE_YEARS, r] }, true).then(t => { wforeGot(c, r, JSON.parse(t)); FORE_STAT.rolls++; }, e => {
        if (!e.refused) { c.dead = true; return; }
        // no helpers after all: the throws still missing are made on the page
        if (WF.want === w && !WF.job) { WF.want = null; wforeAsk(w.g, w.i, w.m, w.label); }
      }).then(wforeShow);
    }
  }
  function wforeLines(d, g, m, i) {
    if (!d || !d.with) return [rich("Nothing to forecast: the order cannot be given.")];
    const a = d.base || d.now, b = d.with, out = [];
    const sgn = (x, k) => (x > 0 ? "+" : "−") + Math.abs(x).toLocaleString(undefined, { maximumFractionDigits: k || 0 });
    // the hands of each trade that changed most
    const moved = a.hands.map((h, k) => [k, b.hands[k] - h]).filter(([, x]) => Math.abs(x) >= 1).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).slice(0, 2);
    if (moved.length) out.push(moved.map(([k, x]) => sgn(Math.round(x)) + " hands in " + world.goods[k]).join(", "));
    const pts = (x, y) => Math.round(100 * (y - x));
    const org = pts(a.org, b.org), clar = pts(a.clar, b.clar), un = pts(a.unrest, b.unrest), hu = pts(a.hunger, b.hunger);
    const ex = "the exploited";  // (the class at the bottom of the region, as the snapshot reads it)
    if (org || clar) out.push(ex + ": " + [org ? "organisation " + sgn(org) : "", clar ? "clarity " + sgn(clar) : ""].filter(Boolean).join(", ") + " points");
    const T = ["gather", "danger", "skill", "hold"]; const tm = T.map((k, n) => [k, pts(a.temp[n], b.temp[n])]).filter(([, x]) => x);
    if (tm.length) out.push(tm.map(([k, x]) => k + " " + sgn(x)).join(", "));
    if (un) out.push("unrest " + sgn(un) + " points"); if (hu) out.push("want " + sgn(hu) + " points");
    const da = a.drift ? a.drift[0] : 0, db = b.drift ? b.drift[0] : 0;
    if (Math.abs(db - da) >= 0.01 && (b.drift || a.drift)) out.push("skilled drift " + pct(da) + " to " + pct(db) + " toward " + creedName((b.drift || a.drift)[1]));
    if (!out.length) out.push("little changes here in " + d.years + " years");
    return out.map(t => rich(cap1(t)));
  }
  function wforeShow() { const els = document.querySelectorAll("[data-wfore]"); if (!els.length) return; const h = wforeHTML(); els.forEach(e => { e.innerHTML = h; }); }
  function wforeHTML() {
    const w = WF.want; let h;
    if (!w) h = '<small class="muted">' + esc("Hover or focus a build or method button for a forecast of the region " + WFORE_YEARS + " years on.") + "</small>";
    else {
      const c = WF.cache.get(w.key), n = c ? c.rolls.length : 0, d = !c ? undefined : c.dead && !n ? null : n ? meanOf(c.rolls) : undefined;
      h = '<div class="lh2"><span>' + esc(w.label) + "</span><span>" + WFORE_YEARS + " years on · " + n + " of " + WFORE_ROLLS + " throws</span></div>" + (d === undefined ? '<small class="muted">…</small>' : '<ul class="wf">' + wforeLines(d, w.g, w.m, w.i).map(t => "<li>" + t + "</li>").join("") + "</ul>") + '<small class="muted">' + esc("Two copies of the game, one with it and one without, run on the same dice; three throws, averaged. Things could still go otherwise.") + "</small>";
    }
    return h;
  }
  // ?bench: the raw forecast, for tools/page/works.js
  if (BENCH) window.__strata.forecast = (g, i, m) => { RAW.forecast_works(g, i, m, WFORE_YEARS, 0); return read(); };
  // ?bench, for tools/page/forecast.js: a forecast run whole and the same one run in steps of
  // `days`, as the engine wrote each; and what the turns have cost
  if (BENCH) { window.__strata.foreBoth = (kind, a, days) => {
    const out = () => JSON.stringify(read()), step = slot => { let n = 0; while (RAW.fore_run(slot, days) > 0) n++; RAW.fore_end(slot); return n; };
    if (kind === "lever") { RAW.forecast(a[0], a[1], a[2], 1, a[3]); const whole = out(); RAW.fore_begin(a[0], a[1], a[2], a[3]); const n = step(0); return { whole, steps: out(), n }; }
    RAW.forecast_works(a[0], a[1], a[2], a[3], a[4]); const whole = out(); if (RAW.fore_works_begin(a[0], a[1], a[2], a[3], a[4]) < 0) return { whole, steps: "null", n: 0 }; const n = step(1); return { whole, steps: out(), n };
  }; window.__strata.foreStat = zero => { const s = Object.assign({ job: !!foreJob, left: foreJob ? foreJob.todo.length : 0, kept: !!fore.data, keptY: fore.y }, FORE_STAT); if (zero) FORE_STAT.turns = FORE_STAT.longest = FORE_STAT.rolls = 0; return s; }; }
  // (a pane drawn again keeps the forecast last asked for)
  const wforeBox = () => '<div class="wfore" data-wfore>' + wforeHTML() + "</div>";
  document.addEventListener("mouseover", e => { const t = e.target.closest && e.target.closest("[data-order],[data-method]"); if (t) wforeFrom(t); });
  document.addEventListener("focusin", e => { const t = e.target.closest && e.target.closest("[data-order],[data-method]"); if (t) wforeFrom(t); });
  function wforeFrom(t) {
    if (!document.querySelector("[data-wfore]") || t.disabled || t.getAttribute("aria-disabled") === "true") return;
    if (t.dataset.order) { const [g, i] = t.dataset.order.split(",").map(Number); if (WF.want && WF.want.key === wforeKey(g, i, -1)) return; wforeAsk(g, i, -1, "One more " + world.buildings[g][0].toLowerCase() + " in " + world.regions[i].name); return; }
    const [g, m] = t.dataset.method.split(",").map(Number), i = F.seat ? F.seat.region : 0, gg = g < 0 ? 255 : g;
    if (WF.want && WF.want.key === wforeKey(gg, i, m)) return;
    wforeAsk(gg, i, m, (g < 0 ? "Every works " : world.buildings[g][0] + " ") + world.methodK[m][0].toLowerCase() + ", in " + world.regions[i].name);
  }
  // The workforce strip (item 477): the region's trades as counted figures, one group a trade,
  // so a pit town and a clerk town look different at a glance.
  function workforceHTML(rows, i) {
    const on = rows.map((r, g) => [g, r[1] * r[3], r[12] ? r[12][0] : world.goods[g]]).filter(([, n]) => n >= 1);
    if (!on.length) return "";
    const most = Math.max(...on.map(x => x[1])), unit = figUnit(most, 12);
    return '<div class="wforce" title="' + esc("The trades housed here, each figure " + unit.toLocaleString() + " hands") + '">' + on.sort((a, b) => b[1] - a[1]).map(([g, n, name]) => '<span class="wfg">' + figsImg(n, n, unit, 1) + "<small>" + esc(name) + " " + Math.round(n).toLocaleString() + "</small></span>").join("") + '<small class="muted">' + esc("Each figure is " + unit.toLocaleString() + " housed hands.") + "</small></div>";
  }
  function queueHTML() {
    const b = F.build; if (!b || !started) return "";
    // (item 571: the builders work more sites at once the more regions the realm holds)
    const [HANDS, , QUEUE] = world.plantK, SITES = b.at || world.plantK[1], s = F.seat, full = b.sites.length >= QUEUE;
    const hcol = v => v >= 0.95 ? "green" : v >= 0.5 ? "yellow" : "orange", mode = s && F.r[s.region] ? F.r[s.region][0] : 4;
    let h = '<div style="min-width:0"><h3>' + tt("construction", "Construction") + qm("Construction", "Your realm's builders work " + SITES + " sites at a time, in the order shown, and more as the realm holds more regions. A site is paid for month by month and eats tools, ore and fuel; short of those it stands half idle. The queue holds " + QUEUE + " orders. ▲ builds an order first, ✕ strikes it. Works (granary, road, port, workshop quarter, school, fort, waterworks) do not wait in this queue: each region raises up to two of its own at a time, and they are listed here under the sites while they rise.") + "</h3>";
    // works rising anywhere in the realm belong in this box too (0.36: they were begun from here and then nowhere to be seen)
    const rising = []; for (const [i, ws] of b.works || []) ws.forEach((w, k) => { if (w[1] >= 0) rising.push([i, k, w[1], w[2]]); });
    // (item 1143: three noughts say less than "Nothing is on order", which stands here by itself)
    if (b.sites.length || rising.length) h += '<div class="lh2"><span>sites at work <b>' + Math.min(SITES, b.sites.length) + " of " + SITES + "</b></span><span>on order <b" + (full ? ' style="color:var(--red-t)"' : "") + ">" + b.sites.length + " of " + QUEUE + "</b></span><span>works rising <b>" + rising.length + "</b></span></div>";
    // what the orders on the books still cost, against the treasury (item 541: both of the first
    // full games strangers sent defaulted, on orders placed over an empty treasury)
    const due = Math.ceil(b.sites.reduce((x, [, g, done, months]) => x + Math.max(0, months - done) * world.buildings[g][3], 0) + rising.reduce((x, [, k, done]) => x + Math.max(0, world.works[k][1] - done) * world.works[k][2], 0));
    if (s && due > 0) { const lent = Math.ceil(due - Math.max(0, s.treasury)); h += '<div class="lh2 duebar"><span>still to pay <b>' + due.toLocaleString() + "</b></span><span>treasury <b" + (s.treasury < 0 ? ' style="color:var(--red-t)"' : "") + ">" + Math.floor(s.treasury).toLocaleString() + "</b></span>" + (lent > 0 ? '<span class="oncredit" style="color:var(--red-t)">on credit <b style="color:var(--red-t)">' + lent.toLocaleString() + "</b></span>" + (s.credit && lent > Math.max(0, s.credit[0] + Math.min(0, s.treasury)) + 0.5 ? '<span class="overcredit" style="color:var(--red-t)" title="' + esc("The orders on the books need more than the realm may borrow. Sites take credit as they build, up to the limit. Past it they stand idle, and if the take falls while the debt stands the realm defaults.") + '">may borrow <b style="color:var(--red-t)">' + Math.max(0, Math.floor(s.credit[0] + Math.min(0, s.treasury))).toLocaleString() + "</b> ⚠</span>" : "") : "") + "</div>"; }
    h += b.sites.length ? '<div class="works">' + b.sites.slice(0, 8).map(([i, g, done, months, pace, paid], k) => {
      const [name, , , cost] = world.buildings[g], on = k < SITES;
      // why a site at work is not moving, said on the site (Raven, 1 Dec: a strike read as if it had stopped her farms)
      const stall = !on ? "" : !paid ? ' · <b style="color:var(--red-t)">stopped: your treasury cannot pay this week\'s ' + Math.ceil(cost / 4) + "</b>" : pace < 0.95 ? ' · <b style="color:var(--yellow-t)">at ' + Math.round(pace * 100) + "% pace: " + esc(world.regions[i].name) + " is short of tools or ore</b>" : "";
      return '<div class="work site"><span class="rise" title="' + esc(Math.round(done / months * 100) + "% raised") + '">' + risingImg(g, mode, on ? done : 0, months, 1) + '</span><div class="wh wrap"><span><b>' + esc(name) + "</b> in " + esc(world.regions[i].name) + "</span><small>" + (on ? done.toFixed(1) + " of " + months + " months · " + cost + " a month" + stall : "waiting its turn") + '</small><span><button data-hurry="' + k + '"' + (k ? "" : " disabled") + ' aria-label="Build this first" title="Build this first">▲</button> <button data-cancel="' + k + '" aria-label="Strike this order" title="Strike this order">✕</button></span></div></div>';
    }).join("") + (b.sites.length > 8 ? '<div class="muted">' + esc("And " + (b.sites.length - 8) + " more waiting their turn.") + "</div>" : "") + "</div>" : rising.length ? "" : '<div class="readout">' + rich("Nothing is on order. Your builders are idle.") + "</div>";
    if (rising.length) h += '<div class="works">' + rising.map(([i, k, done, halted]) => {
      const [name, months, cost] = world.works[k];
      return '<div class="work"><div class="wh wrap"><span><b>' + esc(name) + '</b> in <button class="linkish" data-goto="' + i + '" data-gosub="works">' + esc(world.regions[i].name) + "</button></span><small>" + (halted ? "halted at " : "") + Math.floor(done) + " of " + months + " months · " + cost + ' a month · a work</small><span><button data-halt="' + k + '" data-at="' + i + '">' + (halted ? "Resume" : "Halt") + '</button></span></div><div class="gbar" style="width:100%"><i style="width:' + Math.round(done / months * 100) + "%;background:var(--" + (halted ? "gray" : "yellow") + ')"></i></div></div>';
    }).join("") + "</div>";
    if (b.raised && b.raised[1] >= 0) h += '<div class="muted">' + esc("Last finished: " + world.buildings[b.raised[2]][0] + " in " + world.regions[b.raised[1]].name + ". " + b.raised[0] + (b.raised[0] === 1 ? " level" : " levels") + " raised under this seat.") + "</div>";
    h += "<!--lever--></div>";   // (item 1143: the lever follows the sites it pays for, see 15-realm.js)
    // Victoria 3's buildings list became a yard and a section (item 464): a tile for each
    // building, drawn as the map draws it, taller by its levels; the building picked opens in
    // the section below with its hands counted, its goods marked, its price read and its regions
    // listed with − + +5 on each (every control of the old list, each in its own place).
    const info = world.buildings.map(([name, , months, cost, help], g) => {
      const rs = b.realm.map(([i, [rows]]) => [i, rows[g]]);
      if (!rs.length) return null;   // (a seat that rules no region just now, between reigns or after a rising: nothing to list, and nothing to crash on)
      const lvl = rs.reduce((a, [, r]) => a + r[0], 0), hands = rs.reduce((a, [, r]) => a + r[1], 0), housed = hands ? rs.reduce((a, [, r]) => a + r[1] * r[3], 0) / hands : 0;
      const q = b.sites.filter(x => x[1] === g).length, m = s && s.market ? s.market[g] : null;
      // the name orders one level where a level is worth most: what the ground gives a hand at
      // what the good sells for (item 242, 0.71); where every trade is housed, where it has least room
      // (only among regions where no law bars it, item 275; where one bars it everywhere, the name says so)
      const roomy = x => !(x[1][11] >= 0 && x[1][11] - x[1][0] - onOrder(g, x[0]) < 0.5);
      const lawOpen = rs.filter(x => !x[1][10]), open = lawOpen.filter(roomy), pool = open.length ? open : rs, bar = lawOpen.length ? "" : rs[0][1][10], landFull = !open.length && !bar;
      const best = pool.reduce((a, x) => (x[1][9] || 0) > (a[1][9] || 0) ? x : a, pool[0]), worthy = (best[1][9] || 0) > 0;
      const need = worthy ? best : pool.slice().sort((x, y) => x[1][3] - y[1][3] || y[1][1] - x[1][1])[0], ni = need[0], nn = world.regions[ni].name;
      const nb = nameBtn(GOOD_GLYPH[g] + " <b>" + esc(name) + "</b>", 'data-order="' + g + "," + ni + '"', "Order a " + name.toLowerCase() + " in " + nn, (bar ? "The " + bar + " forbids new levels while it stands; those standing keep working. " : landFull ? GROUND_FULL[g] + " in any of your regions. " : full ? "Your queue is full. " : "Click to add one level to your construction queue. ") + cost + " a month for " + months + " months, paid while builders work on it." + (bar || landFull ? "" : rs.length > 1 ? " It goes to " + nn + (worthy ? ", where a level is worth most: what the ground there gives a hand, at what " + world.goods[g] + " sells for." : ", where this trade has least room (" + pct(need[1][3]) + " housed).") + " Pick another region below, order five, or strike an order." : " Order five or strike an order below."), full || !!bar || landFull);
      return { g, name, months, cost, help, rs, lvl, hands, housed, q, m, bar, worthy, ni, nb };
    });
    if (YARD.pick < 0 || !info[YARD.pick]) { const f = info.find(x => x && x.lvl > 0) || info.find(x => x); YARD.pick = f ? f.g : 0; }
    h += '<div style="min-width:0"><h3>' + tt("buildings", "Buildings of your realm") + qm("Buildings of your realm", "A tile for each building, drawn taller the more levels of it your realm has; under it ten marks for its good, hollow for the share short. Pick a tile to open it below: its name orders one more level where a level is worth most, and each region's row has − to strike the newest order, + to order one and +5 to order five. Each level gives room to " + HANDS + " hands (a Fuel works or Mine level, " + world.plantK[5] + "), and hands with room turn out more than twice what hands at home do.") + "</h3>";
    h += methodLever(s);
    h += '<div class="yard" role="group" aria-label="Buildings of your realm">' + info.map(x => {
      if (!x) return "";
      const short = x.m ? x.m[3] : 0;
      return '<button class="ytile' + (x.g === YARD.pick ? " on" : "") + '" data-yard="' + x.g + '" aria-pressed="' + (x.g === YARD.pick) + '" aria-label="' + esc(x.name + ", " + x.lvl + " levels" + (x.q ? ", " + x.q + " on order" : "") + (short > 0.1 ? ", " + pct(short) + " short" : "")) + '"><span class="yhead"><span class="ylv" title="' + esc(x.lvl + " levels" + (x.q ? ", " + x.q + " on order" : "")) + '">' + x.lvl + (x.q ? '<i>+' + x.q + "</i>" : "") + "</span>" + (x.m ? '<span class="yprice ' + (x.m[2] > 1.25 ? "good" : x.m[2] < 0.8 ? "bad" : "") + '" title="' + esc("What its good sells for, against 1.00 in an even market. A dear price helps the works that make it.") + '">' + x.m[2].toFixed(2) + "</span>" : "") + '</span><span class="ypic">' + worksImg(x.g, mode, x.lvl, 2, 2) + "</span><b>" + esc(x.name) + "</b>" + ((x.g < world.goods.length && chainMarks(x.g)) || '<span class="chmarks"></span>') + marksImg(x.g, short, 1) + (x.hands ? '<span class="yroom" title="' + esc(pct(x.housed) + " of this trade's hands are housed in a works") + '"><i style="width:' + Math.round(Math.min(1, x.housed) * 100) + '%"></i></span>' : "") + "</button>";
      // (Raven, 22 Dec, beside Victoria 3's building tiles: "the buildings buttons look a little bare...
      // there's this inter-relational signposting going on." Each tile now says how many levels, what
      // its good sells for, what it is made from and goes into, how short the good runs, and how
      // much of the trade is housed.)
    }).join("") + "</div>";
    const x = info[YARD.pick];
    if (x) {
      const { g, name, months, cost, help, rs, lvl, hands, housed, q, m, bar, worthy, ni, nb } = x;
      const unit = figUnit(hands, 30), short = m ? m[3] : 0;
      // (the works' plate under its picture: a standing works, so the gauges may light its firebox)
      h += '<div class="section"><div class="secpic">' + worksImg(g, mode, lvl, 4, 1) + (typeof worksPlate === "function" && worksPlate(world.buildings[g][0]) ? '<span class="secplate" data-yard="' + g + '">' + worksPlate(world.buildings[g][0]) + "</span>" : "") + '</div><div class="secbody">' +
        '<div class="wh wrap"><span>' + nb + " ×" + lvl + (q ? ' <small style="color:var(--yellow-t)">+' + q + " on order</small>" : "") + "</span> <small>" + esc(world.goods[g]) + (rs[0][1][12] ? " · " + tradeTip(rs[0][1][12], rs[0][0]) : "") + (bar ? ' · <span class="bad">' + tt(bar.toLowerCase(), "barred by law") + "</span>" : "") + "</small></div>" +
        '<div class="srow"><span>hands</span><span>' + (hands >= 1 ? figsImg(hands, hands * housed, unit, 1) : "") + '</span><small>' + rich(Math.round(hands).toLocaleString() + " hands, ") + '<span style="color:var(--' + hcol(housed) + '-t)">' + pct(housed) + " housed</span>" + (hands >= 1 ? '<span class="muted">' + esc(" · each figure " + unit.toLocaleString() + ", the dim ones at home") + "</span>" : "") + "</small></div>" +
        (m ? '<div class="srow"><span>goods</span><span>' + marksImg(g, short, 2) + "</span><small>" + (short > 0.005 ? '<span class="bad">short ' + pct(short) + "</span>" : "met") + "</small></div>" +
          '<div class="srow"><span>price</span><span>' + rich(m[2].toFixed(2)) + "</span><small>" + esc(priceWord(m[2])) + "</small></div>" : "") +
        '<small class="muted">' + esc(help + " One level: " + cost + " a month for " + months + " months.") + "</small>" +
        (lvl > 0 ? ownersLine([0, 1, 2, 3].map(k => rs.reduce((a, [, r]) => a + r[0] * r[5][k], 0) / lvl)) : "") +
        rs.map(([i, [l, , , hs, , , , , , , rb, cap]]) => {
          const qi = onOrder(g, i); let last = -1; b.sites.forEach((x, k) => { if (x[0] === i && x[1] === g) last = k; });
          const rn = world.regions[i].name;
          // the ground's room here (M8 slice 3): a farm needs arable land or fish, a mine metals or iron, a fuel works coal, timber or ruins
          const room = cap >= 0 ? cap - l - qi : Infinity, landFull = room < 0.5;
          if (landFull) rb = rb || GROUND_FULL[g];
          return '<div class="brow"><button class="linkish" style="text-align:left" data-goto="' + i + '" data-gosub="buildings">' + esc(rn) + (worthy && rs.length > 1 && i === ni ? ' <em class="tth" data-t="' + esc(regTip("Worth most here", "Of your regions, a level of this building turns out most here: what the ground gives a hand of the trade, at what " + world.goods[g] + " sells for.")) + '">worth most</em>' : "") + '</button><span class="bl">×' + l + (qi ? " <small>+" + qi + "</small>" : "") + (cap >= 0 ? ' <small class="tth" data-t="' + esc(regTip("Room in the ground", roomWords(g, rn, cap))) + '">of ' + cap + "</small>" : "") + '</span><span class="gbar" title="' + esc(pct(hs) + " of the trade housed") + '"><i style="width:' + Math.round(hs * 100) + "%;background:var(--" + hcol(hs) + ')"></i></span><span class="bq"><button data-cancel="' + last + '"' + (last < 0 ? " disabled" : "") + ' aria-label="' + esc("Strike the newest " + name + " order in " + rn) + '" title="Strike the newest order here">−</button><button data-order="' + g + "," + i + '"' + (full || rb ? " disabled" : "") + ' aria-label="' + esc("Order one more " + name + " in " + rn) + '" title="' + esc(landFull ? rb : rb ? "The " + rb + " forbids it" : "Order one more: " + cost + " a month for " + months + " months") + '">+</button><button data-order="' + g + "," + i + '" data-times="5"' + (full || rb ? " disabled" : "") + ' aria-label="' + esc("Order five more " + name + " in " + rn) + '" title="Order five more">+5</button></span></div>';
        }).join("") + "</div></div>";
    }
    // (item 1118: what a player orders from comes before what owners put by. It stays inside this
    // section: a section of its own is sorted by its heading, and this one's would land on the Realm page)
    h += wforeBox() + poolsHTML(b) + "</div>";
    // Works too, as a shop (art slice 7, item 464: "Raise new works: JRPG shop"). A list of every
    // kind of work, its block and its price, the picked one under the triangle; beside it the
    // picked work in full: its block, its price and months, your treasury, what it does, one
    // Raise button for the region it suits best (or what the treasury is short), and every region's
    // row with its own Build, Halt or reason (every control of the old rows kept). A work the
    // treasury cannot pay dims, and stays on the list.
    if (b.works && b.works.length) {
      h += '<div style="min-width:0"><h3>' + tt("works", "Works of your realm") + qm("Works of your realm", "Granary, road, port, workshop quarter, school, fort and waterworks: lasting things a region builds once, up to three of each. Pick one on the list to see it in full; Raise begins one where there is least of it, and each region's row has its own Build. A work is paid for month by month and eats tools, ore and fuel while it rises; a region raises two at a time. A region's own page shows the same list.") + "</h3>";
      const rows = world.works.map(([name, months, cost, fx, help], k) => {
        const rs = b.works.map(([i, ws]) => [i, ws[k]]), lvl = rs.reduce((a, [, w]) => a + w[0], 0), rising = rs.filter(([, w]) => w[1] >= 0).length;
        const can = rs.filter(([, w]) => w[1] < 0 && !w[3]).sort((x, y) => x[1][0] - y[1][0])[0], poor = s.funds < cost;
        const why = !can ? (rs.find(([, w]) => w[1] >= 0) ? "One is already rising wherever it can be built." : (rs[0] && rs[0][1][3]) || "It cannot be built now.") : "";
        return { k, name, months, cost, fx, help, rs, lvl, rising, can, poor, why };
      });
      if (!rows[SHOP.pick]) SHOP.pick = 0;
      h += '<div class="shop"><div class="slist" role="group" aria-label="Works to raise">' + rows.map(r => '<button class="sline' + (r.poor || !r.can ? " dimmed" : "") + '" data-shop="' + r.k + '" aria-pressed="' + (r.k === SHOP.pick) + '"><span class="cur" aria-hidden="true">' + (r.k === SHOP.pick ? "▶" : "") + '</span><span class="spic">' + workImg(r.k, 2, 1) + "</span><b>" + esc(r.name) + '</b><small class="num">' + r.cost + "</small></button>").join("") + "</div>";
      // (item 541, from the first games strangers sent: both defaulted. The ledger's "treasury"
      // was what the realm may spend, its credit included, so an order placed on an empty treasury
      // looked paid for. Now the treasury is the treasury, the room to borrow stands beside it, and
      // an order the treasury cannot carry through says how much of it would be borrowed.)
      const onCredit = (r, s) => { const all = r.cost * r.months, own = Math.max(0, s.treasury), owe = Math.ceil(all - own); return r.can && !r.poor && owe > 0 ? '<div class="lvnote oncredit" style="color:var(--red-t)">' + rich("On credit: " + owe.toLocaleString() + " of its " + all.toLocaleString() + " would be borrowed" + (F.seat.credit && F.seat.credit.length > 4 ? ", at " + (F.seat.credit[4] / 10) + " in 100 a year" : "") + ".") + "</div>" : ""; };
      const r = rows[SHOP.pick], ri = r.can ? r.can[0] : -1, short = Math.ceil(r.cost - s.funds);
      h += '<div class="sdetail"><div class="secpic">' + workImg(r.k, 4, 1) + '</div><div><b class="nm">' + esc(r.name) + " ×" + r.lvl + (r.rising ? ' <small>+' + r.rising + " rising</small>" : "") + "</b>" +
        '<div class="ledger"><span>a month</span><b>' + r.cost + "</b><span>months</span><b>" + r.months + '</b><span>treasury</span><b' + (r.poor || s.treasury < 0 ? ' class="bad"' : "") + ">" + Math.floor(s.treasury).toLocaleString() + "</b>" + (s.funds > Math.max(0, s.treasury) + 0.5 ? "<span>may borrow</span><b>" + Math.floor(s.funds - Math.max(0, s.treasury)).toLocaleString() + "</b>" : "") + "</div>" + onCredit(r, s) +
        '<div class="sfx">' + rich(r.fx) + "</div>" +
        (r.can && !r.poor ? '<button class="raise" data-build="' + r.k + '" data-at="' + ri + '">Raise in ' + esc(world.regions[ri].name) + " · " + r.cost + " a month</button>" : '<button class="raise" disabled>' + esc(r.can ? "Short " + short + " in the treasury" : r.why) + "</button>") +
        '<small class="muted">' + esc(r.help) + "</small></div></div></div>" +
        '<div class="works">' + r.rs.map(([i, [l, done, halted, blocked]]) => {
          const act = done >= 0 ? "<small>" + (halted ? "halted at " : "") + Math.floor(done) + " of " + r.months + " months</small>" : blocked ? "<small>" + esc(blocked) + "</small>" : '<button data-build="' + r.k + '" data-at="' + i + '"' + (s.funds < r.cost ? " disabled" : "") + ">Build · " + r.cost + " a month</button>";
          return '<div class="brow"><button class="linkish" style="text-align:left" data-goto="' + i + '">' + esc(world.regions[i].name) + '</button><span class="pips">' + "■".repeat(l) + "□".repeat(Math.max(0, 3 - l)) + "</span><span></span><span>" + act + "</span></div>";
        }).join("") + "</div></div>";
    }
    const pj = s ? decsHTML(s, "project") : "";
    if (pj) h += "<div><h3>Projects" + qm("Projects", "One-off works ordered across your whole realm. Each shows its price and what it changes. It is carried out the day after you order it, then rests for some years before it can be ordered again.") + "</h3>" + pj + "</div>";
    return h;
  }
  const handOpen = new Set();
  function marketHTML(mk, title, note, ctl, help) {
    if (!mk || !world.goods) return "";
    const hand = ctl && ctl.hand && world.handK;
    const rows = mk.map((m, g) => {
      const [sup, dem, price, short, imp, lab, stock] = m, name = world.goods[g];
      const pc = price > 1.25 ? "bad" : price < 0.8 ? "good" : "", fill = Math.max(0, Math.min(1, 1 - short));
      const lv = hand ? ctl.hand[g][0] : 0, open = hand && handOpen.has(g);
      return '<tr><td class="gi">' + GOOD_GLYPH[g] + '</td><td>' + tt("good:" + name, name) + chainMarks(g) + '</td><td class="num ' + pc + '">' + price.toFixed(2) + (price > 1.25 ? " ▲" : price < 0.8 ? " ▼" : "") + "</td>" + (hand ? wmPriceCell(g) : "") + '<td><div class="gbar"><i style="width:' + (fill * 100) + "%;background:" + (short > 0.25 ? C("red") : short > 0.08 ? C("yellow") : C("aqua")) + '"></i></div></td><td class="num ' + (short > 0.08 ? "bad" : "") + '">' + (short > 0.005 ? "−" + Math.round(short * 100) + "%" : "met") + '</td><td class="num dim">' + (Math.abs(imp) < 1 ? "·" : (imp > 0 ? "in " : "out ") + fmtK(Math.abs(imp))) + '</td><td class="num dim">' + (stock > 0.02 ? Math.round(stock * 12) + '<span class="mo"> mo</span>' : "·") + "</td>" + (hand ? "" : '<td class="num dim">' + Math.round(lab * 100) + "%</td>") +
        (hand ? '<td class="hc"><button data-handopen="' + g + '" aria-expanded="' + open + '" aria-label="' + esc("The state's hand on " + name + ": " + HAND_NAMES[lv + 2]) + '" style="color:var(--' + (lv < 0 ? "orange" : lv > 0 ? "aqua" : "dim") + '-t)">' + HAND_BTN[lv + 2] + "</button></td>" : "") + "</tr>" + (open ? handRow(g, ctl) : "");
    }).join("");
    return "<div><h3>" + tt("market", title) + (help ? qm(title, help) : "") + '</h3>' + (ctl ? '<div class="row flopen"><button data-figopen="' + FLOWWIN + '">In and out, good by good</button></div>' : "") + (note ? '<div class="muted">' + rich(note) + "</div>" : "") + '<table class="goods' + (hand ? " ctl" : "") + '"><thead><tr><th></th><th>good</th><th>price</th>' + (hand ? "<th>" + tt("world market", "world") + "</th>" : "") + '<th>supply</th><th>short</th><th>trade</th><th title="Months in store">stock</th>' + (hand ? '<th style="text-align:right">' + tt("hand on goods", "state") + "</th>" : "<th>labour</th>") + "</tr></thead><tbody>" + rows + "</tbody></table>" + (ctl ? marketCtl(ctl) : "") + "</div>";
  }
  // the five settings for one good, opened under its row in the market table
  function handRow(g, s) {
    const level = s.hand[g][0], name = world.goods[g], f = (g === 6 && s.mode === 2) ? LUX_COUNCILS : (g === 6 && s.mode === 1) ? LUX_CAPITAL : GOOD_FOR[g];
    const yr = l => { const y = handYear(g, l, s); return Math.abs(y) < 0.05 ? "nothing" : (y > 0 ? "+" : "−") + Math.abs(y).toFixed(Math.abs(y) < 10 ? 1 : 0) + " a year"; };
    return '<tr class="handrow"><td colspan="9"><div class="steps" role="group" aria-label="' + esc("The state's hand on " + name) + '">' + [-2, -1, 0, 1, 2].map(l => '<button data-hand="' + g + "," + l + '" aria-pressed="' + (l === level) + '" title="' + esc(HAND_NAMES[l + 2]) + '">' + HAND_BTN[l + 2] + "</button>").join("") + '</div><div class="fore">' + [-2, -1, 0, 1, 2].map(l => { const y = handYear(g, l, s); return '<span class="' + (y > 0.05 ? "good" : y < -0.05 ? "bad" : "") + '"><i>' + yr(l) + "</i></span>"; }).join("") +
      '</div><small class="fx"><b style="color:var(--orange-t)">Levy:</b> ' + esc(f[1]) + '. <b style="color:var(--aqua-t)">Aid:</b> ' + esc(f[0]) + ". " + Math.round(s.market[g][5] * 100) + "% of working hands are at this trade.</small></td></tr>";
  }
  // Trade policy is a law since 0.63 (item 253, Victoria 3's trade laws). A border's stance: 0 open, 1 tariff, 2 closed, 3 mercantile.
  const STANCE_WORD = ["open", "tariff", "closed", "imports cut"];
  // what each trade law does, at a glance, by its stance: [words, good for you?]
  const TRADE_FX = [[["shortages filled from abroad", 1], ["no customs revenue", 0]], [["treasury takes 15%", 1], ["own works +20%", 1], ["a duty to set for each good", 1], ["trade cut to a quarter, both ways", 0], ["dearer stalls, as far as you import", 0]], [["own works +20%", 1], ["nothing crosses", 0], ["merchants ruined", 0]], [["exports go out freely", 1], ["treasury takes 15% of imports", 1], ["own works +20%", 1], ["a duty or a bounty to set for each good", 1], ["imports cut to a quarter", 0]]];
  const CUSTOM_WORDS = ["lords take tolls at every border", "capital keeps every door open", "the councils trade freely with their own kind and warily with owners", "the plan trades with its own kind and shuts out the market"];
  function marketCtl(s) {
    const hand = s.hand && world.handK, net = hand ? s.hand.reduce((a, [l], g) => a + handYear(g, l, s), 0) : 0, broke = s.funds <= 0 && hand && s.hand.some(x => x[0] > 0);
    const tl = (s.laws || []).filter(x => x[10] === "Trade policy"), now = tl.find(x => x[7]);
    const order = [0, 3, 1, 2], byStance = st => TRADE_FX[st] || [];
    const stOf = l => ({ "Free trade": 0, "Mercantilism": 3, "Protectionism": 1, "Isolationism": 2 })[l[1]];
    return (hand ? '<div class="lh2" style="margin-top:0.5em"><span>' + rich("Levies and aid, all goods") + '</span><b class="' + (net > 0.5 ? "good" : net < -0.5 ? "bad" : "") + '">' + (Math.abs(net) < 0.5 ? "nothing in or out" : (net > 0 ? "+" : "−") + Math.round(Math.abs(net)) + " a year") + "</b></div>" + (broke ? '<div class="readout bad" style="border-color:var(--red)">' + rich("The treasury is empty: no subsidy is being paid.") + "</div>" : "") : "") + worldMarketHTML(s) +
      '<div class="lever" style="margin-top:0.9em"><div class="lh"><span>' + tt("trade policy", "Trade policy") + "</span><b>" + (now ? esc(now[1]) : s.mode === 1 ? "Free trade, by custom" : "Custom") + "</b></div>" +
      (tl.length ? '<div class="fore wrapok" style="grid-template-columns:repeat(' + tl.length + ',minmax(0,1fr))">' + tl.slice().sort((a, b) => order.indexOf(stOf(a)) - order.indexOf(stOf(b))).map(l => '<span><button class="linkish" data-lawopen="' + l[0] + '">' + (l[7] ? "● " : "○ ") + esc(l[1]) + "</button>" + byStance(stOf(l)).map(([w, ok]) => '<i class="' + (ok ? "good" : "bad") + '">' + esc(w) + "</i>").join("") + "</span>").join("") + "</div>" : "") +
      "<small class=\"muted\">" + rich(now ? "A law: changing it means a bill, fought over by the classes. The Laws page has it." : s.mode === 4 ? "The warband keeps no trade law. Only an embargo is yours to set." : "No trade law stands, so custom rules: " + (CUSTOM_WORDS[s.mode] || "") + ". Custom keeps no customs house: no revenue and no shelter for your works. " + (tl.length ? "A trade law is passed on the Laws page." : "Your order has no trade laws yet: the plan decides what crosses, and only an embargo is yours to set.")) + "</small>" + customsHTML(s) +
      ((s.borders || []).length ? '<div class="borders"><div class="lh2"><span>Border by border' + qm("Border by border", "Every border follows your trade policy unless you embargo it. A border is as shut as its warier side wants it.") + "</span></div>" + s.borders.map(([q, mine, theirs, mode, war, eff]) => '<div class="border"><span class="bn"><i style="background:' + MODE_COL[mode] + '"></i>' + esc(F.pn[q]) + '</span><small class="muted">' + (war ? "at war: nothing crosses" : "yours " + STANCE_WORD[eff] + " · theirs " + STANCE_WORD[theirs]) + '</small><span class="bs">' + [[3, "follow policy"], [2, "embargo"]].map(([n, l]) => '<button data-border="' + q + "," + n + '" aria-pressed="' + ((mine === 2) === (n === 2)) + '">' + l + "</button>").join("") + "</span></div>").join("") + "</div>" : "") + capitalAbroad(s) + "</div>";
  }
  // Capital abroad (item 40, Victoria 3's foreign investment): where your capital may build
  // abroad, where theirs may build in your land, and what each holds.
  const ABROAD_HELP = TEXT.help.abroad.text;
  function capitalAbroad(s) {
    const C = s.capital; if (!C) return "";
    const [fund, mean, raised, sites, exports, most, rows] = C;
    const shown = rows.filter(([q, mine, theirs, hm, ht, would, wronged, subj, out]) => mine || theirs || hm > 0.05 || ht > 0.05 || wronged);
    if (!exports && !shown.length) return "";
    const line = exports
      ? (fund >= 1 || mean >= 1 ? "Your capital has " + Math.round(fund).toLocaleString() + " waiting to go abroad, about " + Math.round(mean).toLocaleString() + " a year. " : "Your capital finds work at home: nothing is waiting to go abroad. ") + (raised ? "It has raised " + raised + " level" + (raised === 1 ? "" : "s") + " abroad" + (sites ? ", " + sites + " on order now." : ".") : sites ? sites + " level" + (sites === 1 ? " is" : "s are") + " on order abroad." : "It has built nothing abroad yet.")
      : "Your order does not let capital own: nothing of yours goes abroad.";
    return '<div class="borders"><div class="lh2"><span>' + tt("capital abroad", "Capital abroad") + qm("Capital abroad", ABROAD_HELP) + "</span></div>" +
      // (item 554) what waits, what goes each year and what stands abroad, as tiles; the sentence stays where there is nothing to count
      (exports && (fund >= 1 || mean >= 1 || raised || sites) ? '<div class="stats tiles four">' + [["waiting to go", Math.round(fund).toLocaleString()], ["goes a year", Math.round(mean).toLocaleString()], ["levels abroad", raised || 0], ["on order", sites || 0]].map(([l, v]) => "<div><small>" + l + '</small><b class="fig">' + v + "</b></div>").join("") + "</div>" : '<small class="muted">' + rich(line) + "</small>") +
      shown.map(([q, mine, theirs, hm, ht, would, wronged, subj]) => {
        const words = [];
        if (mine || hm > 0.05) words.push((mine ? (subj ? "yours builds there: your subject" : "yours builds there") : "yours holds") + (hm > 0.05 ? (mine ? ", holds " : " ") + hm.toFixed(1) + " levels" + (mine ? "" : " there") : ""));
        if (theirs || ht > 0.05) words.push((theirs ? "theirs builds here" : "theirs holds") + (ht > 0.05 ? (theirs ? ", holds " : " ") + ht.toFixed(1) + " levels" + (theirs ? "" : " here") : ""));
        if (wronged) words.push("they seized yours: you remember");
        return '<div class="border"><span class="bn">' + esc(F.pn[q]) + '</span><small class="muted">' + esc(words.join(" · ")) + "</small></div>";
      }).join("") + "</div>";
  }
  // The state's hand on each good: five steps from a hard levy to a heavy subsidy.
  const HAND_NAMES = ["Hard levy", "Levy", "Left alone", "Subsidy", "Heavy subsidy"], HAND_BTN = ["Levy×2", "Levy", "Leave", "Aid", "Aid×2"];
  // what each good is for: [with more of it than the realm asks for, with less]
  const GOOD_FOR = [
    ["want falls", "want rises"],
    ["people are warm: want falls a little, and the works turn out more", "people are cold: want rises a little, and the works turn out less"],
    ["the works turn out more", "the works turn out less"],
    ["unrest cools", "unrest grows"],
    ["the works turn out more", "the works turn out less"],
    ["the rulers close ranks and the ruled are kept apart", "the rulers' grip loosens and the ruled organise"],
    ["the rulers' grip tightens, and the streets resent what the works are busy with", "the rulers' grip loosens, and the streets approve"],
    ["the ruled are watched: they see less clearly and organise less", "the ruled go unwatched: they see more clearly and organise"]];
  const LUX_CAPITAL = ["the rulers' grip tightens, and the streets resent what the works are busy with", "the owners' grip loosens and the streets approve, but owners taxed at the table plough less back into new plant"];
  const LUX_COUNCILS = ["comforts for all cool the streets, and the cadre's tables harden it toward a caste", "the cadre is kept plain, and everyone feels the austerity"];
  // what a setting brings in (+) or costs (−) a year, from what the realm makes of the good now
  function handYear(g, level, s) {
    const [take, pays, sub] = world.handK, v = s.hand[g][1];
    return level < 0 ? take[-level - 1] * pays[s.mode === 0 ? 1 : 0] * v : level > 0 ? -sub[level - 1] * v : 0;
  }
  const fmtK = v => v >= 10000 ? Math.round(v / 1000) + "k" : v >= 1000 ? (v / 1000).toFixed(1) + "k" : Math.round(v) + "";
  // One decision, saying what it will do before you press it and what happened after.
  function decBtn(i, cost, wait, s, helps) {
    const [label, , cool, fx, need] = world.decisions[i], q = s.queued.includes(i), can = !q && wait === 0 && s.funds >= cost;
    const note = q ? "ordered · carried out tomorrow" : wait < 0 ? "needs " + need + " tools a head (you have " + (F.methods ? F.methods[3] : 0).toFixed(1) + ")" : wait > 0 ? "ready again in " + wait + (wait === 1 ? " year" : " years") : s.funds < cost ? "costs " + cost + " · treasury too low" : (cost > 0 ? "costs " + cost : "free") + " · then rests " + cool + " years";
    return '<button data-d="' + i + '"' + (can ? "" : " disabled") + ' class="' + (q ? "queued" : "") + (helps ? " helps" : "") + '"><span>' + rich(label) + (helps ? ' <em>helps here</em>' : "") + "</span>" + (fx && fx.length ? fxHTML(fx) : "") + "<small>" + note + "</small></button>";
  }
  // Decisions have no tab of their own. One that raises land or tools is a project and sits with
  // Build; the rest are acts of rule, offered in the window of the trouble they bear on.
  const decFx = i => (world.decisions[i][3] || []).join(","), isProject = i => /(^|,)(land|tools) \+/.test(decFx(i));
  function decBtns(s, which, re, only) {
    return s.decisions.filter(([i]) => which === "all" || isProject(i) === (which === "project")).map(([i, cost, wait]) => [i, cost, wait, !!re && re.test(decFx(i))]).filter(d => !only || d[3]).sort((a, b) => b[3] - a[3]).map(([i, c, w, hp]) => decBtn(i, c, w, s, hp && !only)).join("");
  }
  const decsHTML = (s, which, re, only) => { const b = decBtns(s, which, re, only); return b ? '<div class="decs">' + b + "</div>" : ""; };
  function toast(html, tone, col, open) {
    if (reignQuiet(html, tone)) return;   // (817) said already: counted for the year's card
    const t = document.createElement("div"); t.className = "toast " + (tone || "") + (open ? " opens" : ""); t.innerHTML = html; if (col) t.style.setProperty("--kind", "var(--" + col + ")");
    const gone = ev => { ev.preventDefault(); t.remove(); if (open && ev.type === "click") open(); };
    t.addEventListener("click", gone); t.addEventListener("contextmenu", gone);
    $("toasts").appendChild(t); onClock(t, tone === "legend" ? 9000 : 3600, () => t.remove());
    // on a phone the banners sit over the map and must not reach down over the tabs; when there
    // are too many, the oldest goes, unless it is the one being read
    const most = matchMedia("(orientation: portrait)").matches ? 2 : 3, box = $("toasts");
    while (box.children.length > most) ([...box.children].find(c => c._held == null && !c._pin) || box.firstChild).remove();
    return t;
  }
  // A popup on a clock holds while the mouse is on it (Raven, 4 Dec 2026, 3:38 PM PT: "the year
  // end card popup doesnt persist if moused over"), as Victoria 3's toasts do. Thesis: a card
  // that leaves on its own keeps the map clear at speed. Counter: it leaves in the middle of the
  // sentence being read. Synthesis: the clock stops while the mouse is on it and the fade is
  // called back; when the mouse leaves, the clock runs again with at least two seconds left. A
  // touch never holds, since a tap dismisses, so a phone cannot leave one stuck. `after` may take
  // over on release (the year card shows the year that closed behind it).
  function onClock(el, life, end, after) {
    const run = ms => {
      clearTimeout(el._t1); clearTimeout(el._t2); el._end = Date.now() + ms;
      el._t1 = setTimeout(() => el.classList.add("out"), Math.max(0, ms - 700)); el._t2 = setTimeout(end, ms);
    };
    el._held = null;
    el.onpointerenter = e => {
      if (e.pointerType === "touch" || el.hidden) return;
      clearTimeout(el._t1); clearTimeout(el._t2); el.classList.remove("out");
      el._held = Math.max(2000, el._end - Date.now());
    };
    el.onpointerleave = () => {
      const ms = el._held; if (ms == null) return; el._held = null;
      if (el.hidden || !el.isConnected) return;
      if (!(after && after())) run(ms);
    };
    run(life);
  }
  // Legends arrive as small banners: what happened, in a line. Click or right-click to dismiss.
