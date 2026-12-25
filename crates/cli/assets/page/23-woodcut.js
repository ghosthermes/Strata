  // ---------- woodcut vignettes (item 460, art slice 5) ----------
  // Raven's card, 8 Dec 6:29 PM PT: woodcuts on event cards, "three scenes first" (strike,
  // harvest, overturning). Thesis: a picture at the top of a card is what makes a window an
  // event, and what a stranger remembers and shares. Counter: generic generated scenes are the
  // weightless fluff she banned, and a hand-made picture is a texture, which the game does not
  // have. Synthesis (the art direction doc): a pixel woodcut cut from code, each shape set by the
  // event's own figures (the crowd by how many are out, the chimneys by the works' level, bare
  // furrows by the hunger, the new order's banner in its colour), two inks and at most one
  // pigment from the theme pack, seeded by the event so a replayed save draws the same picture.
  // A scene with no figures behind it is not drawn.
  //
  // How it is cut (items 940 to 948): page/23-woodblock.js holds the tools and the scenes. This part
  // reads the figures, prints the block in the pack's inks and writes the caption.
  const WC_KEEP = new Map();
  // a fixed hash of a string, for the seed: the same event always cuts the same block
  function wcSeed(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return (h >>> 0) % 2147483646 + 1; }
  function wcRand(seed) { let x = seed; return () => (x = (x * 16807) % 2147483647) / 2147483647; }
  const wcHex = h => { h = String(h).trim(); if (/^#[0-9a-f]{3}$/i.test(h)) h = "#" + h.slice(1).split("").map(c => c + c).join(""); return /^#[0-9a-f]{6}/i.test(h) ? [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)) : [128, 128, 128]; };
  // A scene painted on a block (23-woodblock.js): ruled, then printed in the pack's two inks and
  // the one pigment, inside the ink border a cut block has.
  function wcBlock(paint, d, pig, key) {
    const cv = document.createElement("canvas"); cv.width = WB_W; cv.height = WB_H;
    const g = cv.getContext("2d", READ), img = g.createImageData(WB_W, WB_H), px = img.data, B = new WcBlock();   // (item 864: kept in memory)
    paint(B, d, wcRand(wcSeed(key)));
    const inks = [C("deep"), C("fg"), pig].map(wcHex), cut = B.print();
    for (let y = 0, o = 0; y < WB_H; y++) for (let x = 0; x < WB_W; x++, o++) { const c = inks[x < 2 || y < 2 || x > WB_W - 3 || y > WB_H - 3 ? 0 : cut[o]], k = o * 4; px[k] = c[0]; px[k + 1] = c[1]; px[k + 2] = c[2]; px[k + 3] = 255; }
    g.putImageData(img, 0, 0); return cv.toDataURL();
  }
  // Cut a scene and give it as an <img>. ink, paper and pigment come from the theme pack; key
  // seeds it. Kept by scene, figures, theme and key, so a card redrawn each month cuts once.
  function woodcut(name, d, key, alt) {
    const paint = WC_CUTS[name]; if (!paint || !d) return "";
    const pig = d.pigment || C("red"), k = name + "|" + JSON.stringify(d) + "|" + theme + "|" + key;
    let url = WC_KEEP.get(k);
    if (!url) { url = wcBlock(paint, d, pig, key); WC_KEEP.set(k, url); if (WC_KEEP.size > 24) WC_KEEP.delete(WC_KEEP.keys().next().value); }
    return '<figure class="woodcut"><img src="' + url + '" width="' + WB_W + '" height="' + WB_H + '" alt="' + esc(alt) + '">' + (d.say ? "<figcaption>" + esc(d.say) + "</figcaption>" : "") + "</figure>";
  }
  // ---- the figures behind each scene, read from the frame ----
  // a strike or rising: the cause's people (its region's people by its strength), the works'
  // largest level there and the share of its hands still at work
  function wcStrike(c, key) {
    const reg = c[2], r = F.r[reg]; if (!r || c[5] < 1) return "";
    const out = r[2] * c[6]; if (out < 1) return "";
    const plant = F.sel && F.sel.i === reg && F.sel.plant ? F.sel.plant : null, rows = plant ? plant[0] : [];
    const level = rows.length ? Math.max(1, ...rows.map(x => x[0] || 0)) : Math.max(1, Math.round(r[3] / 2)), struck = plant ? plant[3] || 0 : c[5] >= 1 ? 0.5 : 0;
    const head = cfUnit(out, 24), risen = c[5] >= 2;
    return woodcut("strike", { out: Math.round(out), head, level: Math.min(6, Math.round(level)), lit: Math.max(0, Math.min(1, 1 - struck)), risen, say: "Each head is " + cfNum(head) + " of the " + cfNum(out) + " out." },
      key, (risen ? "A rising" : "A strike") + " in " + world.regions[reg].name + ": a crowd of " + cfNum(out) + " before the works");
  }
  // the harvest of the realm: hunger, months of grain in store, the hungry
  function wcHarvest(hunger, months, hungry, key) {
    if (!(months >= 0) || !(hunger >= 0)) return "";
    const head = cfUnit(Math.max(1, hungry), 12);
    return woodcut("harvest", { hunger: +hunger.toFixed(2), months: +months.toFixed(1), idle: Math.round(hungry), head, pigment: C("yellow"), say: (months >= 1 ? "A stook for each month of grain in store" : "No month of grain in store") + (hunger >= 0.01 ? "; bare furrows for the " + pct(hunger) + " going hungry" : "") + (hungry >= head ? "; a head for each " + cfNum(head) + " with nothing to bring in." : ".") },
      key, "The harvest: " + months.toFixed(1) + " months of grain in store, " + pct(hunger) + " going hungry");
  }
  // an order overturned: the region's people risen (its people by its unrest), the new order's colour
  function wcOverturn(reg, key) {
    const r = F.r[reg]; if (!r) return "";
    const crowd = r[2] * Math.max(0.05, r[4]), head = cfUnit(crowd, 26);
    return woodcut("overturn", { crowd: Math.round(crowd), head, pigment: C(["yellow", "blue", "red", "purple", "gray"][r[0]] || "red"), say: "The banner of " + ["the lords", "capital", "the councils", "the Directorate", "no one"][r[0]] + "; each head is " + cfNum(head) + " of the " + cfNum(crowd) + " in the streets." },
      key, "The order overturned in " + world.regions[reg].name + ": the statue coming off its plinth, a new banner on the gate");
  }
  // ---- Wuliuan's questions: each question card that has figures behind it opens on its cut.
  // (The frame gives a question no id, so the scene is found by the question's title. Where the
  // frame has no such figure, on a build before the credit triangle, nothing is drawn.) ----
  // The one pigment has to stand off both the paper and the ink in every pack (in Cyanotype the
  // blue is nearly the paper's own): the first of the named inks that does, else the first named.
  const wcFar = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  function wcInk(...names) { const paper = wcHex(C("fg")), ink = wcHex(C("deep")); return C(names.find(n => { const c = wcHex(C(n)); return wcFar(c, paper) > 150 && wcFar(c, ink) > 110; }) || names[0]); }
  const wcWorks = r => Math.max(1, Math.min(6, Math.round(r[3] / 2)));
  // the bank run: what the works of the region owe against a year of their product, its people
  function wcRun(reg, key) {
    const r = F.r[reg]; if (!r || !(r[20] > 0) || !(r[2] >= 1)) return "";
    const head = cfUnit(r[2], 24);
    return woodcut("run", { owed: +r[20].toFixed(2), people: Math.round(r[2]), head, level: wcWorks(r), pigment: wcInk("blue", "red", "orange"), say: "The works owe " + Math.round(r[20] * 100) + " in 100 of a year's product: a column for each tenth or part of one" + (r[20] > 1.2 ? ", twelve at the most" : r[20] <= 0.1 ? ", two at the least" : "") + ". Each head is " + cfNum(head) + " of the " + cfNum(r[2]) + " who live here." },
      key, "A bank run in " + world.regions[reg].name + ": a queue at the shut doors of the bank, the works cold behind");
  }
  // the trust: how much of the plant a few houses hold, and the hungry of the region
  function wcTrust(reg, key) {
    const r = F.r[reg]; if (!r || !(r[24] > 0)) return "";
    const hungry = r[15] * r[2], head = cfUnit(Math.max(1, hungry), 22), held = Math.max(1, Math.min(10, Math.round(r[24] * 10)));
    return woodcut("trust", { conc: +r[24].toFixed(2), hungry: Math.round(hungry), head, pigment: wcInk("blue", "red", "orange"), say: "Of ten works, " + held + " under one roof: a few houses hold " + pct(r[24]) + " of the plant between them." + (hungry >= head / 2 ? " Each head is " + cfNum(head) + " of the " + cfNum(hungry) + " going hungry." : "") },
      key, "A trust in " + world.regions[reg].name + ": most of the works under one roof, the flour behind a railing, the hungry outside");
  }
  // a class apart from itself: its poorest tenth, middle and richest tenth (F.cls, item 544)
  function wcTenths(kinds) { const c = (F.cls || []).find(c => kinds.includes(c[0]) && c[9] && c[9][0] > 0 && c[9][2] > 0); return c ? c[9] : null; }
  function wcApart(reg, key) {
    const t = wcTenths([5]), r = F.r[reg]; if (!t || !r) return "";
    return woodcut("apart", { t: t.map(v => +v.toFixed(2)), level: wcWorks(r), pigment: wcInk("orange", "red", "yellow"), say: "Ten heads for the ten tenths of the proletariat, each standing as high as its tenth lives: the poorest at " + t[0].toFixed(2) + ", the middle eight at " + t[1].toFixed(2) + " and the richest at " + t[2].toFixed(2) + " times what a person needs." },
      key, "The proletariat apart from itself: its richest tenth stands above the rest under a banner of its own");
  }
  function wcSold(reg, key) {
    const t = wcTenths([4]) || wcTenths([2, 1, 7]); if (!t) return "";
    return woodcut("sold", { t: t.map(v => +v.toFixed(2)), pigment: wcInk("yellow", "orange", "green"), say: "Ten strips for the ten tenths of those who work their own, each as wide as its tenth lives: the poorest " + t[0].toFixed(2) + ", the middle eight " + t[1].toFixed(2) + " and the richest " + t[2].toFixed(2) + " times what a person needs. The bare strip, the poorest, is for sale." },
      key, "Holdings in " + world.regions[reg].name + ": the poorest strip bare and for sale, the richest the widest");
  }
  // ---- the councils' questions (item 781) ----
  // the hall: the assemblies' weight against the caste's, read from the region's balance of the
  // councils (F.risks row, column 11), as twenty heads
  function wcHall(reg, key) {
    const R = (F.risks || []).find(x => x[0] === reg), cw = R && R[11]; if (!cw || !(cw[0] + cw[1] > 0)) return "";
    const table = Math.max(1, Math.min(10, Math.round(20 * cw[1] / (cw[0] + cw[1])))), bench = 20 - table, up = cw[3] <= 1;
    return woodcut("hall", { bench, table, up, pigment: wcInk("red", "orange", "yellow"), say: "Of twenty heads, " + bench + " on the benches for the assemblies' weight (" + cw[0].toFixed(2) + ") and " + table + " at the table for the caste's (" + cw[1].toFixed(2) + "). " + (up ? "Hands up: the assemblies would carry a crisis here." : "No hand is up: a crisis here would go against the assemblies.") },
      key, "The hall in " + world.regions[reg].name + ": the assemblies on their benches before the cadre's table");
  }
  // the ring: the owning realms on the border and how far the ring has closed
  function wcRing(reg, key) {
    const r = F.r[reg], own = (F.near || []).filter(n => n[1] === 0 || n[1] === 1 || n[1] === 3).length; if (!r || !own || !(r[17] > 0)) return "";
    const camps = Math.min(6, own), set = Math.max(1, Math.min(10, Math.round(r[17] * 10)));
    return woodcut("ring", { camps, set, pigment: wcInk("red", "orange", "yellow"), say: (own === 1 ? "One camp, for the one owning realm on the border" : "A camp for each of the " + own + " owning realms on the border") + (own > 6 ? ", six at the most" : "") + ". The ring stands at " + pct(r[17]) + ": " + set + " of ten lengths of stakes are set." },
      key, "The commune of " + world.regions[reg].name + " ringed: its hall under the banner, camps on the hills, stakes across the fields");
  }
  // ---- more of the questions (item 949) ----
  // grain in store, in months: the realm's own figure, as the Want window reads it
  const wcMonths = () => { const m = ((F.seat || {}).market || [])[GRAIN()]; return m ? m[6] : -1; };
  function wcGranary(reg, key) {
    const r = F.r[reg], had = wcMonths(), months = Math.round(had * 10) / 10; if (!r || !(had >= 0)) return "";
    const hungry = r[15] * r[2]; if (!(hungry >= 1)) return "";
    const head = cfUnit(hungry, 24);
    return woodcut("granary", { hungry: Math.round(hungry), head, months: Math.min(12, months), pigment: wcInk("yellow", "orange", "red"), say: (months >= 0.5 ? "A full bay for each month of grain in the realm's store" + (months > 12.5 ? ", twelve at the most" : "") : "Every bay is empty: the realm has not half a month of grain in store") + ". Each head is " + cfNum(head) + " of the " + cfNum(hungry) + " going hungry here." },
      key, "The granary at " + world.regions[reg].name + " by night: the hungry at its barred doors with torches, " + months.toFixed(1) + " months of grain in the realm's store");
  }
  function wcFields(reg, key) { const r = F.r[reg]; return r ? wcHarvest(r[15], wcMonths(), r[15] * r[2], key) : ""; }
  // the region's hands that are out (the picket lines' own figure), as so many of twenty
  function wcOut(reg, key) {
    const r = F.r[reg]; if (!r || !(r[18] > 0)) return "";
    const out = Math.max(1, Math.min(20, Math.round(r[18] * 20)));
    return woodcut("strike", { out, head: 1, level: wcWorks(r), lit: +(1 - Math.min(1, r[18])).toFixed(2), risen: false, pigment: wcInk("red", "orange", "yellow"), say: "Of every twenty hands in the buildings here, " + out + (out === 1 ? " is" : " are") + " out. The lit windows are the share still at work." },
      key, "The works of " + world.regions[reg].name + ": " + pct(r[18]) + " of the hands in its buildings are out and stand before them");
  }
  // the dead of the realm's own side, in the war that has cost it the most, or (worst) the one going worst
  function wcFront(reg, key, worst) {
    const w = (F.wars || []).filter(w => w.mine && w.dead && w.dead[0] >= 1).sort((a, b) => worst ? a.score * a.mine - b.score * b.mine : b.dead[0] - a.dead[0])[0]; if (!w) return "";
    const dead = w.dead[0], head = cfUnit(dead, 24), sc = Math.round(w.score * w.mine * 100);
    return woodcut("front", { dead: Math.round(dead), head, pigment: wcInk("red", "orange", "yellow"), say: "Each cross is " + cfNum(head) + " of the " + cfNum(dead) + " dead on your side. The war score is " + (sc > 0 ? "+" : sc < 0 ? "\u2212" : "") + Math.abs(sc) + "." },
      key, "The front, from the graves behind it: " + cfNum(dead) + " dead on your side");
  }
  function wcArrivals(reg, key) {
    const came = movesOf(reg)[0]; if (!(came >= 1)) return "";
    const head = cfUnit(came, 22);
    return woodcut("arrivals", { came: Math.round(came), head, pigment: wcInk("blue", "red", "orange"), say: "Each head is " + cfNum(head) + " of the " + cfNum(came) + " who came here from other regions last year." },
      key, "Before the gates of " + world.regions[reg].name + ": " + cfNum(came) + " who came from other regions last year, with what they could carry");
  }
  function wcGlut(reg, key) {
    const o = (F.seat || {}).overhang; if (!(o > 0)) return "";
    const full = Math.max(1, Math.min(20, Math.round(o * 20)));
    return woodcut("glut", { full, pigment: wcInk("blue", "red", "orange"), say: "Where they are worst in your realm, unsold goods stand at " + pct(o) + " of what the market can bear: " + (full === 20 ? "all twenty bays are full." : full + " of twenty bays " + (full === 1 ? "is" : "are") + " full.") },
      key, "A warehouse with " + full + " of its twenty bays full, and an empty cart at the doors");
  }
  // ---- the questions met most often (items 1010 to 1019) ----
  const wcOf20 = v => Math.max(0, Math.min(20, Math.round(v * 20))), wcAre = n => n === 0 ? "none is" : n === 1 ? "one is" : n === 20 ? "all are" : n + " are";
  // the works' gate: how far the working people of the region are organised
  function wcGate(reg, key) {
    const r = F.r[reg]; if (!r || !(r[7] > 0)) return "";
    const worn = wcOf20(r[7]);
    return woodcut("gate", { worn, pigment: wcInk("red", "orange", "yellow"), say: "Organisation among the workers here stands at " + pct(r[7]) + ": of twenty coming off the shift, " + wcAre(worn) + " wearing the union's colours." },
      key, "The works' gate in " + world.regions[reg].name + " at the end of a shift: " + worn + " of twenty " + (worn === 1 ? "wears" : "wear") + " the union's colours");
  }
  // the cellar press: how clearly they see their own case
  function wcPress(reg, key, hand) {
    const r = F.r[reg]; if (!r || !(r[6] > 0)) return "";
    const done = wcOf20(r[6]);
    return woodcut(hand ? "copy" : "press", { done, pigment: wcInk("red", "orange", "yellow"), say: "Clarity among the working people here stands at " + pct(r[6]) + ": of twenty sheets on the line, " + wcAre(done) + (hand ? " copied out." : " printed.") },
      key, (hand ? "A cellar in " + world.regions[reg].name + " by night, three copying by hand: " : "A press in " + world.regions[reg].name + ": ") + done + " of twenty sheets on the line are done");
  }
  // the lord's mill: the rulers' share of all that is earned in the region
  function wcMill(reg, key) {
    const r = F.r[reg]; if (!r || r[0] !== 0 || !(r[8] > 0)) return "";
    const lord = Math.max(0, Math.min(16, Math.round(r[8] * 16)));
    return woodcut("mill", { lord, pigment: wcInk("blue", "red", "orange"), say: "The lords already take " + pct(r[8]) + " of what is earned here: " + (lord === 0 ? "less than one sack in sixteen" : "about " + lord + (lord === 1 ? " sack" : " sacks") + " in sixteen") + ". The mill would keep one sack in sixteen of what the villages grind." },
      key, "The lord's mill on the stream near " + world.regions[reg].name + ": of sixteen sacks at its door, " + (lord === 0 ? "none is" : lord === 1 ? "one is" : lord + " are") + " the lords'");
  }
  // the plan on its hoarding: the realm's line over its last years
  function wcBoard(reg, key) {
    const s = F.seat || {}, last = (s.series || []).slice(-12).map(x => Math.max(0, x[1])), top = Math.max(0, ...last); if (last.length < 3 || !(top > 0)) return "";
    const line = String(s.line).toLowerCase() + (s.mode === 1 || s.mode === 3 ? " a head" : ""), now = Math.round(last[last.length - 1]), most = Math.round(top);
    return woodcut("board", { bars: last.map(v => +(v / top).toFixed(2)), pigment: wcInk("red", "orange", "yellow"), say: "A column for each of the last " + last.length + " years of your realm's " + line + ". The coloured one is last year's: " + now.toLocaleString() + (now >= most ? ", the highest of them." : ". The highest is " + most.toLocaleString() + ".") },
      key, "The plan on a hoarding by the works' road: " + last.length + " years of " + line + ", the last being drawn");
  }
  // a province risen: its people by its unrest, as an overturning counts them
  function wcBarricade(reg, key) {
    const r = F.r[reg]; if (!r || !(r[2] >= 1)) return "";
    const risen = r[2] * Math.max(0.05, r[4]), head = cfUnit(risen, 24);
    return woodcut("barricade", { risen: Math.round(risen), head, pigment: wcInk("red", "orange", "yellow"), say: "Each head is " + cfNum(head) + " of the " + cfNum(risen) + " in the streets." },
      key, "A barricade across a street of " + world.regions[reg].name + ", " + cfNum(risen) + " risen behind it");
  }
  // the bureau's cabinet: how far the working people are organised, which is what the lists are drawn up against
  function wcDesk(reg, key) {
    const r = F.r[reg]; if (!r || !(r[7] > 0)) return "";
    const open = wcOf20(r[7]);
    return woodcut("desk", { open, pigment: wcInk("red", "orange", "yellow"), say: "Organisation among the working people here stands at " + pct(r[7]) + ": of the bureau's twenty drawers, " + wcAre(open) + " open." },
      key, "The lists on your desk by lamplight, and the bureau's cabinet behind: " + open + " of its twenty drawers " + (open === 1 ? "stands" : "stand") + " open");
  }
  // the market: what the realm makes of each good against what it wants of it
  function wcMarket(reg, key) {
    const m = (F.seat || {}).market || []; if (m.length < 8 || !m.some(x => x[1] > 0)) return "";
    const fill = m.slice(0, 8).map(x => +Math.min(1, x[1] > 0 ? x[0] / x[1] : 1).toFixed(2)), under = fill.map((v, g) => [v, g]).filter(x => x[0] < 0.995).sort((a, b) => a[0] - b[0]);
    return woodcut("market", { fill, pigment: wcInk("red", "orange", "yellow"), say: "A stall for each of the eight goods, stocked by the share your realm makes of what it wants. " + (under.length ? "It falls short on " + under.length + ", furthest on " + world.goods[under[0][1]].toLowerCase() + " (" + pct(under[0][0]) + " of what is wanted)." : "It makes enough of all eight.") },
      key, "The market square: eight stalls, one for each good, " + under.length + " of them short");
  }
  // the bill: where it stands between thrown out and passed, as its own bar in Laws reads it
  function wcClubs(reg, key) {
    const b = (F.seat || {}).bill; if (!b) return "";
    const lit = Math.max(1, Math.min(19, wcOf20((b.progress + 0.5) / 1.5)));
    return woodcut("clubs", { lit, pigment: wcInk("yellow", "orange", "red"), say: "With no window lit the bill is defeated; with all twenty it passes. Now " + wcAre(lit) + " lit." },
      key, "Two clubs across a street in " + world.regions[reg].name + " past midnight, " + lit + " of their twenty windows lit, the street arguing below");
  }
  // the flats: how the cadre's middle lives against the commoners'
  function wcFlats(reg, key) {
    const mid = k => { const c = (F.cls || []).find(c => c[0] === k && c[9] && c[9][1] > 0); return c ? c[9][1] : 0; }, hi = mid(8), lo = mid(7) || mid(5); if (!(hi > 0) || !(lo > 0)) return "";
    const step = [0.25, 0.5, 1, 2, 5, 10, 20, 50].find(q => Math.max(hi, lo) / q <= 9) || 100, f = v => Math.max(1, Math.round(v / step));
    return woodcut("flats", { high: f(hi), low: f(lo), pigment: wcInk("yellow", "orange", "blue"), say: "One storey is " + (step === 1 ? "" : step + " times ") + "what a person needs. Across your realm the middle of the cadre live at " + hi.toFixed(2) + " times the need, drawn as the new flats, and the middle of the " + (mid(7) ? "commoners" : "workers") + " at " + lo.toFixed(2) + ", drawn as the old rows." },
      key, "The new flats by the river, " + f(hi) + " storeys, seen from the old rows, " + f(lo));
  }
  // the scissors: the price of tools against the price of grain, each against the average good, as the market reckons it
  function wcScales(reg, key) {
    const m = (F.seat || {}).market || [], T = (world.goods || []).findIndex(g => /tool/i.test(g)), g = m[GRAIN()], t = m[T]; if (!g || !t || !(g[2] > 0) || !(t[2] > 0)) return "";
    const n = 10 * t[2] / g[2]; if (n < 10.5) return "";   // (the blades are not open against the villages: no picture)
    const sacks = Math.max(1, Math.min(24, Math.round(n)));
    return woodcut("scales", { sacks, pigment: wcInk("red", "orange", "yellow"), say: "In your realm tools stand at " + t[2].toFixed(2) + " and grain at " + g[2].toFixed(2) + ", against the average good at 1.00. At equal prices the plough costs ten sacks of grain; at these it costs " + (n > 24.5 ? Math.round(n) + ", and twenty-four are drawn." : sacks + ".") },
      key, "The village scale: a plough in one pan and " + sacks + " sacks of grain in the other");
  }
  // the preacher under the oak: how clearly the villages see their own case
  function wcPreacher(reg, key) {
    const r = F.r[reg]; if (!r || !(r[6] > 0)) return "";
    const up = wcOf20(r[6]);
    return woodcut("preacher", { up, pigment: wcInk("red", "orange", "yellow"), say: "Clarity among the villagers here stands at " + pct(r[6]) + ": of twenty listening, " + wcAre(up) + " on their feet." },
      key, "A preacher under an oak near " + world.regions[reg].name + ", one arm out: of twenty listening on the slope, " + wcAre(up) + " standing");
  }
  // the strongroom: the share of all that is made in the region that is left as profit
  function wcVault(reg, key) {
    const r = F.r[reg]; if (!r || r[0] !== 1 || r[22] == null) return "";
    const full = wcOf20(Math.max(0, r[22]));
    return woodcut("vault", { full, pigment: wcInk("yellow", "orange", "green"), say: r[22] >= 0.005 ? "Of all that is made here, " + pct(r[22]) + " is left as profit after wages, interest and rent: of the twenty shelves, " + wcAre(full) + " stacked." : "After wages, interest and rent nothing is left here as profit, and the twenty shelves are bare." },
      key, "The strongroom at " + world.regions[reg].name + ", its round door open: of twenty shelves " + wcAre(full) + " stacked with coin");
  }
  // the war chest: a coin for each in the realm's treasury
  function wcChest(reg, key) {
    const t = (F.seat || {}).treasury; if (!(typeof t === "number")) return "";
    const n = Math.floor(t), coins = Math.max(0, Math.min(40, n));
    return woodcut("chest", { coins, pigment: wcInk("yellow", "orange", "green"), say: n < 0 ? "Your treasury is " + (-n).toLocaleString() + " in debt. The chest is bare." : n === 0 ? "Your treasury is empty, and so is the chest." : "Your treasury holds " + n.toLocaleString() + ": " + (n > 40 ? "forty coins are drawn." : "a coin in the chest for each.") },
      key, "The paymaster's table at " + world.regions[reg].name + ", " + (coins ? coins + (coins === 1 ? " coin" : " coins") + " in the chest" : "the chest empty") + " and the company drawn up to be paid");
  }
  // the commons shut: the lord's fence whole, and outside it those of the region who go short
  function wcFenced(reg, key) {
    const r = F.r[reg], short = r ? r[15] * r[2] : 0; if (!(short >= 1)) return "";
    const head = cfUnit(short, 14);
    return woodcut("commons", { fence: 1, down: 0, heads: Math.max(1, Math.round(short / head)), pigment: wcInk("red", "orange", "yellow"), say: "Hunger among the villagers here stands at " + pct(r[15]) + ". The crowd outside the fence is that share of the region's people, " + cfNum(head) + " to a head." },
      key, "A new fence across the commons of " + world.regions[reg].name + ", the lord's rider and his sheep inside it, the hungry outside");
  }
  // the hedges coming down: how far the villages are organised
  function wcHedges(reg, key) {
    const r = F.r[reg]; if (!r || !(r[7] > 0)) return "";
    const down = wcOf20(r[7]);
    return woodcut("commons", { down, heads: 12, pigment: wcInk("red", "orange", "yellow"), say: "Organisation among the villagers here stands at " + pct(r[7]) + ": of twenty lengths of hedge, " + wcAre(down) + " down." },
      key, "The hedge across the commons of " + world.regions[reg].name + ", " + down + " of its twenty lengths down, the villagers before it with spades and hooks");
  }
  // the machine shop: under capital, those who have work; under councils, those who have enough
  function wcShop(reg, key) {
    const r = F.r[reg]; if (!r) return "";
    const clock = r[0] === 1, manned = wcOf20(clock ? r[10] : 1 - r[15]), bare = 20 - manned;
    return woodcut("shop", { manned, clock: clock ? 1 : 0, pigment: wcInk("red", "orange", "yellow"), say: clock ? "Of every twenty wage workers here, " + (manned === 20 ? "all" : manned) + (manned === 1 ? " has" : " have") + " work, each at a lathe." : "Of every twenty commoners here, " + (bare === 0 ? "none lives" : bare === 1 ? "one lives" : bare === 20 ? "all live" : bare + " live") + " below enough. " + (bare ? "An empty lathe is drawn for " + (bare === 1 ? "that one." : "each of them.") : "Every lathe is drawn manned.") },
      key, "The machine shop at " + world.regions[reg].name + (clock ? ", its clock at ten" : ", the banner over it") + ": " + manned + " of twenty lathes manned");
  }
  // the decree on the council house doors, and before the cordon the region's people by its unrest
  function wcDecree(reg, key) {
    const r = F.r[reg], up = r ? r[2] * r[4] : 0; if (!(up >= 1)) return "";
    const head = cfUnit(up, 34);
    return woodcut("decree", { heads: Math.max(1, Math.round(up / head)), pigment: wcInk("red", "orange", "yellow"), say: "Unrest here stands at " + pct(r[4]) + ". The crowd is that share of its people, " + cfNum(head) + " to a head." },
      key, "The courthouse at " + world.regions[reg].name + " barred, a sealed decree on its doors, rifles across the steps and a crowd before them");
  }
  // the quay: the realm's tools a head, against those of the realms under capital
  function wcQuay(reg, key) {
    const mean = f => { let n = 0, t = 0; for (const r of F.r) if (f(r)) { n += r[2]; t += r[2] * r[3]; } return n > 0 ? t / n : 0; }, mine = mean(r => r[14]), theirs = mean(r => r[0] === 1 && !r[14]);
    if (!(mine > 0) || !(theirs > 0)) return "";
    const v = mine / theirs, own = wcOf20(v), f = x => x.toFixed(1);
    return woodcut("quay", { own, pigment: wcInk("orange", "yellow", "green"), say: "Your realm has " + f(mine) + " tools a head, and the realms under capital " + f(theirs) + " on average. " + (v > 1.025 ? "You have the more, and all twenty crates are marked in colour." : "If theirs are twenty crates, " + (own === 0 ? "yours are less than one, and none is marked." : own === 20 ? "yours are twenty too, all marked in colour." : own === 1 ? "yours is the one marked in colour." : "yours are the " + own + " marked in colour.")) },
      key, "A trading house's steamer at the quay of " + world.regions[reg].name + ", its agent with papers, and twenty crates of tools, " + own + " of them marked as the realm's own");
  }
  // the border by night: what the commune's working people live on, against your own
  function wcBorder(reg, key) {
    const n = (F.near || []).filter(n => n[1] === 2 && n[6] > 0).sort((a, b) => b[6] - a[6])[0]; if (!n || !(F.living > 0)) return "";
    const w = Math.round(10 * n[6] / F.living), lit = Math.max(1, Math.min(20, w));
    return woodcut("border", { lit, pigment: wcInk("yellow", "orange", "green"), say: "The working people of the " + F.pn[n[0]] + " live on " + n[6].toFixed(2) + " times what a person needs, and yours on " + F.living.toFixed(2) + ". If yours are ten lit windows, theirs are " + w + (w > 20 ? ", and twenty are drawn." : ".") },
      key, "Your watchtower and wire by night, and over the river the " + F.pn[n[0]] + " with " + lit + " of twenty windows lit");
  }
  // the village street: how far the villages are organised, as doors shut to the riders
  function wcDoors(reg, key) {
    const r = F.r[reg]; if (!r || !(r[7] > 0)) return "";
    const shut = wcOf20(r[7]);
    return woodcut("doors", { shut, pigment: wcInk("red", "orange", "yellow"), say: "Organisation among the villagers here stands at " + pct(r[7]) + ": of twenty doors, " + wcAre(shut) + " barred." },
      key, "Three riders in a village street near " + world.regions[reg].name + ", " + shut + " of its twenty doors barred to them");
  }
  const WC_ASK = { "The assembly against the cadre": wcHall, "The assemblies want the plan": wcHall, "The congress asks you to the floor": wcHall, "The assemblies have rewritten the plan": wcHall, "Ringed by enemies": wcRing,
    "The banks call in their loans": wcRun, "A trust corners the market": wcTrust, "The skilled trades want a union of their own": wcApart, "The strong farms buy out the ruined": wcSold,
    "The villages march on the granary": wcGranary, "The march has reached the granary": wcGranary, "A lean year in the villages": wcFields, "A fat year": wcFields, "Shortages at the commons": wcFields,
    "The works are out": wcOut, "Strikes the ban cannot reach": wcOut, "Arrivals at the gates": wcArrivals, "Warehouses full, buyers gone": wcGlut,
    "The war has gone on too long": wcFront, "A peace party meets in the open": wcFront, "The front is giving way": (reg, key) => wcFront(reg, key, true), "The front has turned": wcFront, "The assemblies want a say in the war": wcFront,
    "A union drive at the works": wcGate, "The union wants a seat on the board": wcGate, "The blacklisted men are back": wcGate,
    "Pamphlets in the hostels": (reg, key) => wcPress(reg, key, true), "The thaw is running ahead of you": wcPress, "A sheet from over the border": wcPress,
    "The lord's mill": wcMill, "The plan was missed": wcBoard, "The false report has been found out": wcBoard, "A province rises against you": wcBarricade, "The lists have reached your desk": wcDesk,
    "The townsmen ask for a market": wcMarket, "The bill has split the capital": wcClubs, "The delegates want better flats": wcFlats, "The scissors open": wcScales,
    "A preacher says the land was stolen": wcPreacher, "Investors want more": wcVault, "The war chest is empty": wcChest, "A lord has fenced the commons": wcFenced, "The hedges come down": wcHedges,
    "A brigade asks for the banner": wcShop, "The owners work round the Ten-hour day": wcShop, "Rule by decree for the duration": wcDecree, "The decree outlasts the war.": wcDecree,
    "A trading house asks for a quay": wcQuay, "The rulers ask for arms against the example": wcBorder, "They remember the names": wcDoors,
    "The new delegates do not know the plan": wcHall, "They call the remission a custom": wcFields, "No strikes while the war lasts": wcOut, "The ban outlasts the war.": wcOut,
    // (item 822: the questions that follow an answer take the scene whose figure they turn on)
    "Who holds the new fields": wcFields, "The millstones are cracked": wcDoors, "The barns are counted light": wcGranary, "The town keeps runaways": wcMarket,
    "The next works want the same raise": wcGate, "The strike fund has a treasurer": wcGate, "Two rates at one bench": wcGate, "The new works run at half": wcGlut, "The investors expect it every year": wcVault,
    "The other plants have heard": wcBoard, "The new managers sign nothing": wcBoard, "The copyists come home": (reg, key) => wcPress(reg, key, true), "The desks the lists emptied": wcDesk,
    "The lottery is called unfair": wcFlats, "The extra shift is still on the board": wcShop, "Ration cards change hands": wcFields, "The benches cannot hold the norm": wcShop };
  // the cut at the head of a question card (09-danger.js dilHTML): none where no scene is drawn for it
  function wcAsk(p) { const f = WC_ASK[p.title]; try { return f ? f(p.region, "ask:" + p.title + "/" + p.region + "|" + F.y) : ""; } catch (e) { return ""; } }
  // for the page tests (tools/page/counted.js, share.js): cut a scene, draw a row, read the link
  if (BENCH) BENCH.woodcut = (name, d, key) => woodcut(name, d, key, name);
  if (BENCH) BENCH.wcAsk = (title, reg) => wcAsk({ title, region: reg });
  if (BENCH) BENCH.wcInk = (...n) => wcInk(...n);
  if (BENCH) BENCH.cfRow = (n, unit, o) => cfRow(n, unit, o || {});
  if (BENCH) BENCH.share = () => ({ link: worldLink(), reign: reignText(), seed, era, seat: bootSeat, sel, gen: bootGen });
