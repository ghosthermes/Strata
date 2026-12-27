  // ---------- the map's views, said in place (items 519 and 520) ----------
  // Raven, 17 Dec 2026: "mapmode tooltips don't explain the map modes hovered over, dynamic with
  // the map viewer mode", and "it would be best if many map modes swapped the country titles for
  // blob titles of whatever map mode blobs form". Thesis: the map's lettering names realms and the
  // pointer's box gives a region's people, hunger and unrest, whatever view is up. Counter: in the
  // unrest view the question is where the anger lies, and a realm's name over it answers another
  // question; the box says nothing of the view at all. Synthesis: one reading of a region in the
  // view in force (`viewOf`: what it shares with its neighbours, that group's name, its colour, its
  // figure) feeds both. Regions that touch and read alike are one land, lettered once with its name
  // and its figure, as Victoria 3 letters its map modes; the pointer's box leads with the same
  // reading for the region under it. Views that are about realms (yours, polities, strength,
  // causes, trade) and the views of the ground keep the realms' names.
  const VIEW_BANDS = {
    unrest: [[0.1, "Quiet"], [0.25, "Restless"], [0.5, "Angry"], [9, "Near rising"]],
    hunger: [[0.05, "Provided"], [0.2, "Short"], [0.4, "In want"], [9, "Destitute"]],
    strain: [[1, "Slack"], [2, "Taut"], [99, "Near breaking"]],
    // (the cartel forms where a few houses hold half the plant and ends under three tenths: triangles.rs)
    concentration: [[0.1, "Many houses"], [0.3, "Gathering"], [0.5, "A few houses"], [9, "Cartel ground"]],
  };
  const VIEW_FIG = { unrest: [4, pct], hunger: [15, pct], strain: [13, x => x.toFixed(2)], concentration: [24, pct] };
  const bandOf = (m, v) => { const bs = VIEW_BANDS[m]; let k = 0; while (k < bs.length - 1 && v >= bs[k][0]) k++; return k; };
  const cap1v = s => String(s).replace(/^./, c => c.toUpperCase());
  const viewName = () => { const o = document.querySelector('#overlay option[value="' + overlay + '"]'); return o ? o.textContent : ""; };
  const viewKey = m => (document.querySelector('#overlay option[value="' + m + '"]') || { dataset: {} }).dataset.ground !== undefined || m === "terrain" ? "ground-" + m : "view-" + m;
  // one region in the view in force: [what groups it with its neighbours, the group's name, its colour, its figure as said]
  function viewOf(r) {
    const s = F.r[r]; if (!s) return null;
    // (where no capital has gathered at all, under the other orders, the land goes unlettered)
    if (overlay === "concentration" && !(s[24] >= 0.005)) return null;
    if (VIEW_FIG[overlay]) { const [c, f] = VIEW_FIG[overlay], k = bandOf(overlay, s[c]); return [k, VIEW_BANDS[overlay][k][1], overlay === "concentration" ? C("yellow") : S("instab-" + overlay), f(s[c])]; }
    switch (overlay) {
      case "mode": return [s[0], cap1v(OUTSIDE[s[0]]), MODE_COL[s[0]], ""];
      case "principal": return [s[5], cap1v(world.rotors[s[5]]), ROT_COL[s[5]], ""];
      case "culture": { const c = world.regions[r].cul; return [c, world.cultures[c], culCol(c), ""]; }
      case "hegemony": {
        const h = hegAll()[r]; if (!h || h[1] === null) return null;
        if (h[4]) return ["crisis", "Organic crisis", C("orange"), "consent " + pct(h[0])];
        const to = h[6] !== null ? h[6] : s[0];
        return ["to" + to, cap1v(MODES[to]) + " reading", MODE_COL[to], "consent " + pct(h[0])];
      }
      default: return null;
    }
  }
  // Which way each land is going (item 531; Raven, 17 Dec 2026: the map displays "don't really
  // move or visually indicate gameplay or trends of systems"). Thesis: a view colours each region by
  // where its figure stands. Counter: a figure at 20% and falling is another story than one at 20%
  // and climbing, and the colour is the same. Synthesis: the page keeps each region's figures month
  // by month; a view of a figure marks every region whose figure moved over the past year with
  // chevrons at its seat, up in the alarm ink or down in the calm one, one to three by how far, and
  // each land's lettering carries the change. A region that held steady carries no mark.
  const VIEW_HIST = [], TREND_STEPS = { unrest: [0.01, 0.05, 0.1], hunger: [0.01, 0.05, 0.1], strain: [0.05, 0.2, 0.5], concentration: [0.01, 0.05, 0.1] };
  function viewHistReset() { VIEW_HIST.length = 0; viewLands = null; }
  function viewHistTick() {
    if (!F || !F.r) return;
    const k = F.y * 12 + (F.mo || 0), row = { k, v: {} };
    for (const m in VIEW_FIG) row.v[m] = F.r.map(s => s[VIEW_FIG[m][0]]);
    if (VIEW_HIST.length && VIEW_HIST[VIEW_HIST.length - 1].k >= k) { if (VIEW_HIST[VIEW_HIST.length - 1].k === k) VIEW_HIST[VIEW_HIST.length - 1] = row; else { VIEW_HIST.length = 0; VIEW_HIST.push(row); } }
    else VIEW_HIST.push(row);
    if (VIEW_HIST.length > 14) VIEW_HIST.splice(0, VIEW_HIST.length - 14);
  }
  // a region's change in the view's figure over the past year (or since the game was opened, after three months), else null
  function viewTrend(r, m) {
    m = m || overlay; if (!VIEW_FIG[m] || !VIEW_HIST.length) return null;
    const now = F.y * 12 + (F.mo || 0), old = VIEW_HIST.find(h => h.k >= now - 12);
    if (!old || now - old.k < 3 || old.v[m][r] === undefined) return null;
    return F.r[r][VIEW_FIG[m][0]] - old.v[m][r];
  }
  const trendSize = (m, d) => { const st = TREND_STEPS[m], a = Math.abs(d); return a >= st[2] ? 3 : a >= st[1] ? 2 : a >= st[0] ? 1 : 0; };
  const trendSaid = (m, d) => m === "strain" ? Math.abs(d).toFixed(2) : String(Math.round(Math.abs(d) * 100));
  // the chevrons at each region's seat, drawn by the atlas under its lettering
  function viewTrendMarks(ctx, cw, chh, place) {
    if (!started || !VIEW_FIG[overlay]) return 0;
    let n = 0; const u = Math.max(6, Math.min(11, cw * 1.1));
    world.regions.forEach((R, r) => {
      const d = viewTrend(r); if (d === null) return; const k = trendSize(overlay, d); if (!k) return;
      const up = d > 0, col = up ? C("red") : C("green");
      place(R.cap[0], R.cap[1], () => {
        for (let j = 0; j < k; j++) {
          const y = (up ? -1 : 1) * (j * u * 0.8) + (up ? -u : u);
          ctx.beginPath(); ctx.moveTo(-u, y + (up ? u * 0.7 : -u * 0.7)); ctx.lineTo(0, y); ctx.lineTo(u, y + (up ? u * 0.7 : -u * 0.7));
          ctx.strokeStyle = "rgba(0,0,0,0.85)"; ctx.lineWidth = 4; ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = 2; ctx.stroke();
        }
      });
      n++;
    });
    return n;
  }
  // the lands of the view: regions that touch and read alike, largest first, each lettered at the
  // seat of its largest region with its figure averaged by people. Null where the view keeps the realms' names.
  const LAND_VIEWS = new Set(["mode", "unrest", "hunger", "strain", "principal", "culture", "hegemony", "concentration"]);
  let viewLands = null;
  function viewBlobs() {
    if (!started || !F || !world || !LAND_VIEWS.has(overlay)) return null;
    if (viewLands && viewLands.f === F && viewLands.m === overlay) return viewLands.list;
    if (!borderCells) borders();
    const n = world.regions.length, of = Array.from({ length: n }, (_, r) => viewOf(r)), up = of.map((_, r) => r);
    const find = r => { while (up[r] !== r) r = up[r] = up[up[r]]; return r; };
    for (const k of borderCells.keys()) { const [a, b] = k.split(":").map(Number); if (a < b && of[a] && of[b] && of[a][0] === of[b][0]) up[find(a)] = find(b); }
    const lands = new Map();
    for (let r = 0; r < n; r++) {
      if (!of[r]) continue;
      const size = cellsOf(r).length, root = find(r);
      let e = lands.get(root); if (!e) lands.set(root, e = { name: of[r][1], col: VIEW_FIG[overlay] ? C("fg") : of[r][2],   /* (item 978: a figure's words stood in its own stain's ink and sank into it) */ n: 0, pop: 0, sum: 0, at: r, most: -1 });
      e.n += size; e.pop += F.r[r][2];
      if (VIEW_FIG[overlay]) e.sum += F.r[r][VIEW_FIG[overlay][0]] * F.r[r][2];
      const dr = viewTrend(r); if (dr !== null) { e.dsum = (e.dsum || 0) + dr * F.r[r][2]; e.dpop = (e.dpop || 0) + F.r[r][2]; }
      if (size > e.most) { e.most = size; e.at = r; }
    }
    const list = [...lands.values()].sort((a, b) => b.n - a.n).map(e => ({ name: (e.name + (VIEW_FIG[overlay] ? " " + VIEW_FIG[overlay][1](e.sum / (e.pop || 1)) : "")).toUpperCase(), col: e.col, x: world.regions[e.at].cap[0], y: world.regions[e.at].cap[1], trend: (() => { if (!e.dpop) return null; const d = e.dsum / e.dpop; return trendSize(overlay, d) ? { up: d > 0, said: (d > 0 ? "▲" : "▼") + trendSaid(overlay, d) } : null; })() }));
    viewLands = { f: F, m: overlay, list };
    return list;
  }
  // the pointer's box leads with the view: its name, the region's reading in it, and the figure behind that
  function viewLine(r) {
    if (!started || overlay === "realm" || overlay === "causes" || overlay === "trade") return "";
    const s = F.r[r], sw = c => '<i style="background:' + c + '"></i>', fig = x => '<span class="fig">' + esc(x) + "</span>";
    if (overlay === "polity") { const k = F.r.filter(x => x[1] === s[1]).length; return '<span class="vl">' + sw(POL_COL[s[1] % POL_COL.length]) + "Polities · " + fig(k) + (k === 1 ? " region" : " regions") + " in this realm</span>"; }
    if (overlay === "strength") {
      const mil = F.mil || [], mine = mil[s[1]] || 0, live = [...new Set(F.r.map(x => x[1]))].filter(p => p >= 0), rank = 1 + live.filter(p => (mil[p] || 0) > mine).length;
      return '<span class="vl">' + sw(S("conflict")) + "Strength in arms " + fig(Math.round(mine).toLocaleString()) + " · " + fig(rank) + " of " + fig(live.length) + " realms</span>";
    }
    const v = viewOf(r); if (!v) return "";
    const d = viewTrend(r), k = d === null ? 0 : trendSize(overlay, d);
    const moved = k ? ' <span class="fig" style="color:' + (d > 0 ? C("red-t") : C("green-t")) + '">' + (d > 0 ? "▲" : "▼") + esc(trendSaid(overlay, d)) + "</span> over the year" : d !== null ? " · steady over the year" : "";
    return '<span class="vl">' + sw(v[2]) + esc(viewName()) + (v[3] ? " " + fig(v[3]) : "") + " · " + esc(v[1]) + moved + "</span>";
  }
  // the row of the tile card that the ground view in force is about, put first and lit
  const VIEW_ROW = { height: /^(Height|Depth)$/, warmth: /^Months$/, rain: /^Rain$/, water: /^Water$/, fertility: /^Fertility$/, rock: /^Rock$/, deposits: /^Deposits$/, plates: /^Plate$/, terrain: /^Ground$/ };
  function viewRows(rows) {
    const re = VIEW_ROW[overlay], k = re ? rows.findIndex(r => r && re.test(r[0])) : -1;
    if (k < 0) return rows;
    const lead = rows[k].concat(["on"]); return [lead].concat(rows.filter((_, j) => j !== k));
  }
