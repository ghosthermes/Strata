  // ---------- what comes in and what goes out (items 525 and 529) ----------
  // Asked for in the first comment on the itch page: "clearer in terms of showing inputs and
  // outputs of the products", and "inflows or outflows given through summarized reports".
  // Thesis: Victoria 3 lists a good's makers and buyers down two long columns. Counter: Strata's
  // Market already has nine columns, and a tenth would be read by nobody; a second page of goods
  // would be the same table twice. Synthesis: one window over the Market. Its table is one line a
  // good: what came in, what went out, and what is short. A good pressed opens under the table
  // as two short lists: where it came from with what it took to make, and where it went. Every
  // figure is the engine's own (flows_json), a month's worth at the last market.
  const FLOWWIN = "goods flow";
  // the columns of flows_json's rows, by name
  const FL = { made: 0, inn: 1, out: 2, works: 3, homes: 4, state: 5, army: 6, plant: 7, sites: 8, short: 9, laid: 10 };
  let flowPick = -1;
  // a month's figure: whole from ten up, one decimal under it, a dot for nothing
  const flFig = x => x < 0.05 ? "·" : x < 9.95 ? x.toFixed(1) : fmtK(Math.round(x));
  const flIn = r => r[FL.made] + r[FL.inn] + Math.max(0, -r[FL.laid]);
  // what was asked for and not to be had, as a share of all that was asked for at home
  const flShort = r => { const got = r[FL.works] + r[FL.homes] + r[FL.state] + r[FL.army] + r[FL.plant] + r[FL.sites]; return r[FL.short] / Math.max(0.1, got + r[FL.short]); };
  function flowList(title, rows, all) {
    const top = Math.max(0.1, ...rows.map(r => r[1]));
    return '<div class="flist"><h3>' + title + ' <b class="fig">' + flFig(all) + "</b></h3>" + rows.map(([name, v, tone]) => '<div class="flrow"><b class="rbadge" style="--c:var(--' + (tone || "yellow") + ')">' + flFig(v) + "</b><span>" + name + '</span><i class="flbar" style="--w:' + (v / top * 100).toFixed(1) + "%;--c:var(--" + (tone || "yellow") + ')"></i></div>').join("") + "</div>";
  }
  function flowGood(j, g) {
    const r = j.g[g], name = n => goodIcon(n) + " " + tt("good:" + world.goods[n], world.goods[n]), at = n => world.goods.indexOf(n);
    const some = l => l.filter(x => x[1] >= 0.05).sort((a, b) => b[1] - a[1]);
    const IN = [at("tools"), at("fuel"), at("ore")], col = IN.indexOf(g);
    const from = some([["made in your realm", r[FL.made], "aqua"], ["from abroad", r[FL.inn], "blue"], ["out of store", -r[FL.laid], "yellow"]]);
    const took = some(IN.map((n, k) => [name(n), j.in[g][k], "orange"]));
    const to = some([["homes", r[FL.homes], "aqua"], ["the state", r[FL.state], "purple"], ["the army", r[FL.army], "red"], ["new plant", r[FL.plant], "yellow"], ["buildings on order", r[FL.sites], "yellow"], ["sold abroad", r[FL.out], "blue"], ["into store, or levied", r[FL.laid], "yellow"], ["works", r[FL.works], "orange"]]);
    // which trades the works' share went to: a mark and a figure each, eight lines being too many
    const by = col < 0 ? [] : j.in.map((t, n) => [n, t[col]]).filter(x => x[1] >= 0.05).sort((a, b) => b[1] - a[1]);
    const sum = l => l.reduce((a, x) => a + x[1], 0), miss = flShort(r);
    return '<div class="flgood" data-flow-good="' + g + '"><h3 class="flname">' + name(g) + (miss > 0.005 ? ' <span class="rbadge" style="--c:var(--red)">' + pct(miss) + " short</span>" : ' <span class="rbadge" style="--c:var(--green)">met</span>') + '</h3><div class="flcols">' +
      "<div>" + flowList("In", from, sum(from)) + (took.length ? flowList("Used to make it", took, sum(took)) : "") + "</div>" + "<div>" + flowList("Out", to, sum(to)) + (by.length ? '<div class="flby"><small>works, by what they make</small>' + by.map(([n, v]) => '<span class="rbadge flchip" style="--c:var(--orange)">' + iconTT("good:" + world.goods[n], world.goods[n]) + " " + flFig(v) + "</span>").join("") + "</div>" : "") + "</div></div></div>";
  }
  function flowCard(up) {
    const c = $("card"), j = flowPull(); if (!j) return;
    if (!up) { figRan = !!timer; pause(); }
    // opened afresh: the good that is shortest, the one the player most likely came about
    if (!up || flowPick < 0) flowPick = j.g.map((r, g) => [flShort(r), g]).sort((a, b) => b[0] - a[0] || a[1] - b[1])[0][1];
    const cell = (x, k) => '<td class="num' + (x < 0.05 ? " dim" : k ? " " + k : " fig") + '">' + flFig(x) + "</td>";
    const row = (r, g) => '<tr class="' + (g === flowPick ? "on" : "") + '" data-flow="' + g + '"><td class="gi">' + goodIcon(g) + '</td><td><button class="linkish" data-flow="' + g + '" aria-pressed="' + (g === flowPick) + '">' + esc(world.goods[g]) + "</button></td>" +
      cell(r[FL.made]) + cell(r[FL.inn]) + cell(r[FL.homes]) + cell(r[FL.works]) + cell(r[FL.state] + r[FL.army]) + cell(r[FL.plant] + r[FL.sites]) + cell(r[FL.out]) +
      '<td class="num ' + (Math.abs(r[FL.laid]) < 0.05 ? "dim" : r[FL.laid] < 0 ? "bad" : "good") + '">' + (Math.abs(r[FL.laid]) < 0.05 ? "·" : (r[FL.laid] < 0 ? "−" : "+") + flFig(Math.abs(r[FL.laid]))) + '</td><td class="num ' + (flShort(r) > 0.08 ? "bad" : flShort(r) > 0.005 ? "" : "dim") + '">' + (flShort(r) > 0.005 ? pct(flShort(r)) : "met") + "</td></tr>";
    c.hidden = false; c.classList.remove("start");
    c.innerHTML = '<div class="figwin flowwin" data-fig="' + FLOWWIN + '"><h2>In and out <b>a month, across your realm</b></h2>' +
      '<div class="flscroll"><table class="goods flows"><thead><tr class="flover"><th colspan="2"></th><th colspan="2">in</th><th colspan="5">out</th><th colspan="2"></th></tr><tr><th></th><th>good</th><th>made</th><th>abroad</th><th>homes</th><th>works</th><th title="the state and its army">state</th><th title="new plant, and buildings on order">building</th><th>abroad</th><th title="' + esc("What is left goes into store, less any levy and what spoils. Below zero, the store is being drawn down.") + '">store</th><th>short</th></tr></thead><tbody>' + j.g.map(row).join("") + "</tbody></table></div>" +
      flowGood(j, flowPick) +
      '<div class="row"><button data-sub-go="market">Market</button><button data-sub-go="build">Build</button><button data-sub-go="budget">Books</button><button id="figclose" aria-pressed="true">Close</button></div></div>';
  }
  // (a row is as wide a mark as its button)
  $("card").addEventListener("click", e => {
    const f = e.target.closest(".flowwin [data-flow]"); if (!f) return;
    flowPick = +f.dataset.flow; flowCard(true);
    const b = $("card").querySelector('button[data-flow="' + flowPick + '"]'); if (b) b.focus({ preventScroll: true });
  });
  if (BENCH) BENCH.flows = flowPull;   // (for tools/page/flows.js)
