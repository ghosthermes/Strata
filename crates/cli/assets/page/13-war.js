  // ---------- the councils' window (item 122): what only the councils have ----------
  // Raven's second gate: the ruler chip opens a window on the order's own resources, the
  // councils' version only for now (the other orders wait for their expansions). In the order
  // her council troubles run: want first, then a cadre that becomes a caste, then the ring.
  // Each section holds the lever that moves it, and says what it does and what it does not.
  function councilsCard() {
    const c = $("card"), s = F.seat, up = !c.hidden && !!c.querySelector(".councilwin");
    if (!s || s.over || !started || s.mode !== 2 || (!c.hidden && !up && !c.classList.contains("float"))) return;
    if (!up) { figRan = !!timer; pause(); }
    const realm = F.r.map((r, i) => r[14] ? i : -1).filter(i => i >= 0), pop = realm.reduce((a, i) => a + F.r[i][2], 0) || 1;
    const avg = k => realm.reduce((a, i) => a + F.r[i][k] * F.r[i][2], 0) / pop, worst = k => Math.max(0, ...realm.map(i => F.r[i][k] || 0));
    const R = (F.risks || []).find(x => x[0] === s.region), cw = R && R[11];
    const lev = name => { const k = s.levers.findIndex(l => l[0] === name); return k >= 0 ? leverHTML(s, k, null) : ""; };
    const sec = (title, body) => "<div><h3>" + title + "</h3>" + body + "</div>";
    const series = s.series || [], cur = series.length ? series[series.length - 1][1] : 0;
    const hunger = avg(15), caste = worst(16), ring = worst(17);
    let bal = "";
    if (cw) {
      const [asm, cst, mkt, end] = cw, rival = Math.max(cst, mkt), most = Math.max(asm, cst, mkt, 0.01);
      const bar = (label, v, col) => meter(rich(label), v / most, col, v.toFixed(2));
      bal = bar("the assemblies", asm, C("green")) + bar("the caste", cst, C("orange")) + bar("the market's party", mkt, C("purple")) +
        '<div class="readout">' + rich(["If a crisis broke now the assemblies would argue it out, and the councils would hold.", "If a crisis broke now the assemblies would recall their cadre, and the councils would hold.", "If a crisis broke now the cadre would take command: the order would pass to a Directorate.", "If a crisis broke now the market would come back: the order would pass to capital."][end] + (rival >= asm ? " A rival outweighs the assemblies." : rival >= 0.75 * asm ? " The assemblies outweigh both rivals, but not by much." : "")) + "</div>";
    }
    c.hidden = false; c.classList.remove("start");
    c.innerHTML = '<div class="figwin councilwin"><h3>' + esc(s.ruler) + "</h3><h2>" + tt("balance of the councils", "The councils") + "</h2>" +
      "<div>" + rich("The assemblies hold the plant in common and decide what it is for. Three things undo a commune, in this order: want, a cadre that comes to live apart from those it serves, and the ring of owning realms around it. Each has its place below, with the lever that moves it.") + "</div>" +
      sec("The balance of the councils" + qm("The balance of the councils", "Who would settle a crisis here. The assemblies weigh how organised and clear-sighted the commoners are; the caste how organised the cadre is, as far as it lives apart; the market's party those who want it back. Read from your capital. It moves nothing by itself: it is what the three below add up to."), bal || '<div class="muted">' + rich("Not read yet: it is reckoned when the year turns.") + "</div>") +
      tendencyHTML(s) +
      sec("The plan: enough, and time of one's own" + qm("The plan", "What is set aside for new plant and commons, and how long the councils work. More set aside builds faster and leaves less on the table now; fewer hours leave more free time and make less. Your goal number, use-value, is what each person has to live on times their free time. Neither lever changes who holds power: want does, and want weighs for the caste and the market alike."),
        '<div class="readout">' + rich("Your goal number, use-value, stands at " + Math.round(cur) + ": what each person has to live on, times their free time. Want across the realm " + pct(hunger) + (hunger >= 0.15 ? ": want undoes a commune before anything else, and gives the caste and the market their opening." : ": the commune is not in want.")) + (F.methods && F.methods[4] < 0.995 ? " " + rich("Better production methods give part of the gain back as time: the councils work " + pct(F.methods[4]) + " of the day their assemblies set.") : "") + "</div>" + lev("Plan investment") + lev("Working hours")) +
      sec("The cadre" + qm("The cadre", "Those who keep the books and run the plant. Paid more, they come to live apart, and a cadre that lives apart is a caste with its own interest. Equality sets how evenly the product is shared. It does not dismiss anyone: only assemblies twice as strong as the caste can recall a cadre, in a crisis."),
        '<div class="readout">' + rich("Caste " + pct(Math.min(1, caste / 0.24)) + " where it is worst" + (caste >= 0.1 ? ": the cadre has begun to live apart from those it serves, and it is a grievance of its own." : ": the cadre still lives among those it serves.")) + "</div>" + lev("Equality")) +
      sec("The ring" + qm("The ring", "The owning realms around a commune that lives better than they do. Past a half the commune is blockaded and keeps a standing army, which counts with the caste. Nothing here loosens it: peace, trade and war are on the War page."),
        '<div class="readout">' + rich("The ring of owning realms stands at " + pct(ring) + (ring > 0.5 ? ": the commune is blockaded, and its standing army weighs with the caste." : ".")) + '</div><div class="row"><button data-sub-go="war">War</button><button data-sub-go="classes">Classes</button></div>') +
      '<div class="row"><button id="figclose" aria-pressed="true">Close</button></div></div>';
  }

  // ---------- war and peace: you decide the politics, the economy does the fighting ----------
  // One war, laid out after Victoria 3's peace screen: the front, each side's will to go on
  // and what moves it, the terms with the provinces they name, and any letter from the other camp.
  const WILL_HELP = TEXT.help.will.text;
  const COST_HELP = TEXT.help.cost.text;
  // Will to fight by class (W3, item 470): each class's own will, its weight in the side's (its
  // people, organisation, and twice over if it rules), and its dead. Heaviest first.
  function classWills(cl) {
    if (!cl || !cl.length) return "";
    return '<div class="live cw">' + cl.slice().sort((a, b) => b[2] - a[2]).filter(c => c[2] >= 0.01).map(([k, wl, wt, dd]) => "<div><span>" + tt(CLASSES[k], CLASSES[k]) + " <small class=\"muted\">say " + Math.round(wt * 100) + (dd >= 1 ? " · " + Math.round(dd).toLocaleString() + " dead" : "") + "</small></span><b class=\"" + (wl <= 25 ? "bad" : wl <= 50 ? "" : "good") + "\">" + Math.round(wl) + "</b></div>").join("") + "</div>";
  }
  function willHTML(title, sup, dead, zero) {
    const [now, causes] = sup, col = now <= 25 ? "red" : now <= 50 ? "orange" : "green";
    return '<div class="will1"><small class="muted">' + title + '</small><div class="will"><b style="color:var(--' + col + '-t)">' + now + '</b><span class="muted"> of 100</span></div>' +
      '<div class="billbar"><b style="width:' + now + "%;background:var(--" + col + ')"></b></div><div class="live">' +
      causes.map(([c, p]) => "<div><span>" + esc(c) + '</span><b class="' + (p < 0 ? "bad" : "good") + '">' + signed(p) + "</b></div>").join("") +
      "<div><span>dead at the front</span><b>" + Math.round(dead).toLocaleString() + "</b></div></div>" + classWills(sup[2]) + '<div class="zero ' + (now <= 25 && zero[1] ? "bad" : "muted") + '">At zero: ' + esc(zero[0]) + ".</div></div>";
  }
  const warBtn = (attr, on, label, note, fx) => "<button " + attr + (on ? "" : " disabled") + "><span>" + esc(label) + "</span>" + (note ? "<small>" + esc(note) + "</small>" : "") + fx.map(([w, ok]) => '<small class="' + (ok ? "good" : "bad") + '">' + (ok ? "+ " : "− ") + esc(w) + "</small>").join("") + "</button>";
  // The league (see the glossary's "infamy"): the chance in a year of war that a neighbour joins a realm's enemies.
  const leagueOdds = x => { const L = F.league || [2, 0.4, 0.05]; return x < L[0] ? 0 : Math.min(1, L[1] * (x - L[0] + 1)); };
  const infamyOf = p => (F.inf || [])[p] || 0;
  const infamyCost = p => { const x = infamyOf(p) + 1, o = leagueOdds(x); return ["infamy +1, to " + x.toFixed(1) + (o > 0 ? ": in each year of any war, " + Math.round(o * 100) + " chances in 100 that a neighbour joins your enemies" : ": the neighbours stir at " + (F.league || [2])[0]), 0]; };
  // The peace table (0.38), after Victoria 3's peace deals. A peace is a set of concessions,
  // each with a weight; a side can ask as much as its position commands. The player picks what
  // she asks or what she offers and puts it to the other side with one button, which says
  // whether they will sign and everything the deal does. Raven, 1 Dec: "a player should be able
  // to make war end concessions as a peace deal menu".
  let dealSel = { key: "", give: false, bits: 0 };
  function peaceTable(w, wi, s, k) {
    const key = w.since + ":" + k.them[0]; if (dealSel.key !== key) dealSel = { key, give: false, bits: 0 };
    const [WP, WH, WY, ORG, HTRUCE] = F.dealw || [50, 25, 35, 0.1, 10], pos = w.pos || [0, 0, 0, 0, 0], nm = F.pn[k.them[0]];
    const { give, bits } = dealSel, has = b => (bits & b) !== 0;
    const canTake = w.take >= 0, canCede = w.give >= 0 && (F.held || 1) > 1;
    const [WS, WA, TRIB, MOST] = F.subjk || [70, 90, 0.2, 2], can = w.can || [0, 0, 0, 9, 0, 0];
    const weight = goalWeight(bits), WR = goalWeight(64), WI = goalWeight(128), WO = goalWeight(256), doorOf = m => goodsWords(m || 0), doorT = (wmPull() || {}).am ? WMK.j.am[1] : 10;
    const landOk = !(has(1) || has(16) || has(32) || has(64)) || k.f >= 50;
    // (the engine is asked whether they would sign: the words below only say why)
    const signs = !!RAW.deal_open(wi, bits | (give ? 8 : 0));
    // (0.41: the side that declared goes home with nothing only once it has lost the front or its will)
    const theirs = w.mine < 0, will = w.sup && w.sup[1] ? w.sup[1][0] : 0, held = k.f <= -50, spent = !!pos[2] && !held || k.f >= 15 || will <= 50 && !held;
    // (0.45: a side holding the front at +50 is not sent home by its will or the years alone)
    const holdNote = held ? ". They hold the front at +50 against you, so neither their will nor the years send them home until it turns" : "";
    const verdict = !bits ? (signs ? [theirs ? "they sign: " + (pos[2] ? "the war has dragged" : k.f >= 15 ? "they declared this war and the front has turned against them" : "they declared this war and have lost the will to fight it") : "they sign: they are not winning, or the war has dragged", 1]
        : theirs ? ["they will not sign: they declared this war and came for something. They go home with nothing once the front is +15 or better for you (it is " + signed(k.f) + "), their will to fight is 50 or under (it is " + will + "), or the war has lasted eight years (it has lasted " + warAge(w.age) + ")" + holdNote, 0]
        : ["they will not sign while they are ahead: the front is " + signed(k.f) + " and must be −15 or better, or the war must have lasted eight years: it has lasted " + warAge(w.age), 0])
      : !give && !signs && k.iDeclared && weight > goalWeight(k.goal) ? ["you cannot ask it: you declared this war " + goalWords(k.goal, true) + ", which weighs " + goalWeight(k.goal) + ", and this weighs " + weight + ". You can ask for what you named or anything lighter", 0]
      : give && !signs && !k.iDeclared && !spent && weight < goalWeight(k.goal) ? ["they will refuse: they came " + goalWords(k.goal, false) + " (weighs " + goalWeight(k.goal) + ") and still have the front and the will. Offer that much, or hold until the front is +15 for you (it is " + signed(k.f) + "), their will is 50 or under (it is " + will + "), or the war has lasted eight years", 0]
      : give ? (signs ? ["they sign: " + (!k.iDeclared && !spent ? "it is what they came for" : has(1) ? "a province offered is always taken" : pos[2] ? "the war has dragged" : pos[1] <= 0 ? "they would take a white peace today, and this is more" : "you offer " + weight + " and the front has won them " + pos[1]), 1] : ["they will refuse: you offer " + weight + " and the front has won them " + pos[1], 0])
      : (signs ? ["they sign: you ask " + weight + " and your position commands " + pos[0], 1] : !landOk ? ["they will not give up " + (has(32) ? "the realm" : has(16) ? "their freedom" : has(64) ? "their order" : "a province") + " until the front is +50 for you: it is " + signed(k.f), 0] : ["they will refuse: you ask " + weight + " and your position commands " + pos[0], 0]);
    const fx = [verdict];
    if (has(1)) fx.push(...(give ? k.gives : k.takes));
    const theirMode = ((F.near || []).find(x => x[0] === k.them[0]) || [])[1];
    if (has(2)) fx.push(give ? (s.mode === 2 ? ["your assemblies stand weaker: the organised went to the front. The commoners' organisation −" + Math.round(ORG * 100) + " in every region you hold", 0] : ["your rulers stand weaker at home: their organisation −" + Math.round(ORG * 100) + " in every region you rule", 0])
      : theirMode === 2 ? ["the assemblies of the " + nm + " stand weaker: their commoners' organisation −" + Math.round(ORG * 100) + " in every region they hold", 1] : ["the rulers of the " + nm + " stand weaker at home: their organisation −" + Math.round(ORG * 100) + " in every region they rule", 1]);
    if (has(16)) fx.push(...(give ? [["you become a subject of the " + nm + ": you keep your rulers and your borders", 0], ["you pay them " + Math.round(TRIB * 100) + " in a hundred of what your treasury takes in, about " + can[5] + " a year", 0], ["you declare no wars of your own and are called into theirs; whoever attacks you meets them too", 0], ["you can throw them off when you choose: that is a war", 1]]
      : [["the " + nm + " becomes your subject: it keeps its rulers and its borders", 1], ["it pays you " + Math.round(TRIB * 100) + " in a hundred of what its treasury takes in, about " + can[4] + " a year", 1], ["it is called into your wars, and whoever attacks it meets you too", 1], ["it may throw you off once its arms near yours", 0], k.paid ? k.PAID : ["your infamy +1", 0]]));
    if (has(32)) fx.push(["the " + nm + " is annexed whole: all " + can[3] + (can[3] === 1 ? " region" : " regions") + " pass to you, with their people and buildings", 1], Math.max(0, can[3] - (k.iDeclared ? w.pre || 0 : 0)) > 0 ? ["your infamy +" + Math.max(0, can[3] - (k.iDeclared ? w.pre || 0 : 0)) + ": the neighbours count what a realm takes by war", 0] : k.PAID);
    if (has(64)) fx.push(...(give ? [["every region you hold is put under " + ORDERS[can[7]] + ", as theirs is: new rulers, new classes. Your reign ends with your order", 0]]
      : [["every region the " + nm + " holds is put under " + ORDERS[can[8]] + ", as yours is: its old rulers broken, " + RELS[can[8]] + " relations in their place", 1], ["they keep their borders and their name", 1], k.paid ? k.PAID : ["your infamy +1", 0]]));
    if (has(128)) fx.push(give ? ["the capital of the " + nm + " may build in your land, and what it builds draws for them", 0] : ["your capital may build in the land of the " + nm + ", and what it builds pays home", 1]);
    if (has(256)) fx.push(give ? [doorOf(can[12]) + " from the " + nm + " cross your border free of duty for " + doorT + " years", 0] : ["your " + doorOf(can[11]) + " cross their border free of duty for " + doorT + " years, whatever their trade law says", 1]);
    if (has(4)) fx.push(give ? ["you pay them " + pos[4] + " a year while the truce holds", 0] : ["they pay you " + pos[3] + " a year while the truce holds, as far as their treasury goes", 1]);
    fx.push(["peace is popular: unrest −6 across your realm", 1], ["a truce of " + (has(2) ? HTRUCE + " years, where a peace gives five" : "five years"), 1]);
    const chip = (g, b, label, wgt, ok, why) => '<button class="dchip tth" data-t="' + esc(regTip((g ? "Offer: " : "Ask: ") + label, why)) + '" data-demand="' + (g ? 1 : 0) + "," + b + '" aria-pressed="' + (give === g && has(b)) + '"' + (ok ? "" : ' aria-disabled="true"') + ">" + esc(label) + " <small>" + wgt + "</small></button>";
    const label = !bits ? "Propose a white peace" : (give ? "Sue for peace: " : "Propose peace: ") + [has(1) ? (give ? "cede " + k.rn(w.give) : "take " + k.rn(w.take)) : "", has(2) ? (give ? "be humbled" : "humble them") : "", has(4) ? (give ? "pay reparations" : "reparations") : "", has(16) ? (give ? "become their subject" : "make them your subject") : "", has(64) ? (give ? "take their order" : "change their order") : "", has(128) ? (give ? "open your land to their capital" : "investment rights") : "", has(256) ? (give ? "open your border" : "an open door") : "", has(32) ? "annex them" : ""].filter(Boolean).join(", ");
    return "<div><h3>" + tt("peace table", "The peace table") + qm("The peace table", "A peace is what the two sides sign. Pick what you ask of them, or what you offer them, and put it to them. Each concession has a weight. You can ask as much as your position commands: the front as it stands for you, and a point for every point their will to fight has fallen under 60. A province besides needs the front itself at +50: exhaustion buys a humbling and reparations, it moves no border. What you offer is taken when it weighs what the front has won them; a province offered is always taken. Ask or offer nothing and it is a white peace. A side that gives in is humbled. If it was declared on, it gives what was named. If it declared, it gives a province. Where a province is due and the winner neither holds one nor stands at +50, the war goes on.") + '</h3>' +
      '<div class="muted">' + "Your position commands <b>" + Math.max(0, pos[0]) + "</b>: " + rich("the front is " + signed(k.f) + ", and their will to fight stands at " + Math.round(w.sup[1][0]) + ".") + "</div>" +
      '<div class="dealrow"><span>You ask</span>' +
        chip(false, 2, "Humble them", WH, true, "Their rulers led them into a war and lost it, and everyone at home saw: the rulers' organisation falls by " + Math.round(ORG * 100) + " in every region they rule, and a ruling class that cannot hold together is how a lost war becomes a change of order. The truce holds " + HTRUCE + " years. Weighs " + WH + ".") +
        chip(false, 4, "Reparations", WY, true, "They pay you " + pos[3] + " a year for as long as the truce holds, out of their treasury, as far as it goes. Weighs " + WY + ".") +
        chip(false, 128, "Investment rights", WI, !!can[9], can[9] ? "Your capital may build in the land of the " + nm + ", as a granted right allows: what it builds there is its own and pays home. Needs no breakthrough. Weighs " + WI + "." : "Open only where your capital looks abroad, they have not granted it already, and their order suffers foreign capital.") +
        chip(false, 256, "Open door", WO, !!can[11], can[11] ? "Your " + doorOf(can[11]) + " cross their border free of duty for " + doorT + " years, whatever their trade law says. Your own border stays as your law has it. Needs no breakthrough. Weighs " + WO + "." : "Open only where your goods would sell for more over their border, no agreement stands between you, and you keep fewer than three.") +
        chip(false, 1, canTake ? "Take " + k.rn(w.take) : "Take a province", WP, canTake, canTake ? k.rn(w.take) + " passes to you with its people and buildings, and so does every other region your army holds, save their capital. Each adds 1 to your infamy, less what you paid when you declared. Needs the front at +50 or better. Weighs " + WP + "." : "No province of theirs lies on your front.") +
        chip(false, 16, "Make them your subject", WS, !!can[1], can[1] ? "The " + nm + " keeps its rulers and its borders and becomes your subject: it pays you " + Math.round(TRIB * 100) + " in a hundred of what its treasury takes in (about " + can[4] + " a year), is called into your wars, and whoever attacks it meets you too. Your infamy rises by one. It may throw you off once its arms near yours. Needs the front at +50 or better. Weighs " + WS + "." : "A subject holds no subjects of its own.") +
        chip(false, 64, "Change their order", WR, !!can[6], can[6] ? "Every region the " + nm + " holds is put under " + ORDERS[can[8]] + ", as yours is: its old rulers broken, new classes in their place. It keeps its borders and its name. Your infamy rises by one, unless you declared for it. Only a humbling or reparations can be asked with it. Needs the front at +50 or better. Weighs " + WR + "." : "They live under your own order: there is nothing to change.") +
        chip(false, 32, "Annex them", WA, !!can[0], can[0] ? "The " + nm + " is taken whole: every region it holds passes to you, and your infamy rises by one for each. Nothing else can be asked with it. Needs the front at +50 or better. Weighs " + WA + "." : "Only a small realm can be taken whole: one that holds " + MOST + " regions or fewer. The " + nm + " holds " + can[3] + ".") + "</div>" +
      '<div class="dealrow"><span>You offer</span>' +
        chip(true, 2, "Be humbled", WH, true, "Your rulers' organisation falls by " + Math.round(ORG * 100) + " in every region you rule, and the truce holds " + HTRUCE + " years. Weighs " + WH + ".") +
        chip(true, 4, "Pay reparations", WY, true, "You pay them " + pos[4] + " a year for as long as the truce holds. Weighs " + WY + ".") +
        chip(true, 128, "Open your land", WI, !!can[10], can[10] ? "The capital of the " + nm + " may build in your land, and what it builds draws for them. Weighs " + WI + "." : "Open only where their capital looks abroad, you have not granted it already, and your order suffers foreign capital.") +
        chip(true, 256, "Open your border", WO, !!can[12], can[12] ? "Their " + doorOf(can[12]) + " cross your border free of duty for " + doorT + " years, whatever your trade law says. Weighs " + WO + "." : "Nothing of theirs would sell for more over your border, or an agreement stands between you already.") +
        chip(true, 1, canCede ? "Cede " + k.rn(w.give) : "Cede a province", WP, canCede, canCede ? k.rn(w.give) + " passes to them, and so does every other region their army holds, save your capital. A province offered is always taken. Weighs " + WP + "." : w.give >= 0 ? "It is all you hold: there is nothing to give but the realm itself." : "You hold nothing on the front you could give up.") +
        chip(true, 16, "Become their subject", WS, !!can[2], can[2] ? "You keep your rulers and your borders and become a subject of the " + nm + ": you pay them " + Math.round(TRIB * 100) + " in a hundred of what your treasury takes in (about " + can[5] + " a year), declare no wars of your own, and are called into theirs. Whoever attacks you meets them too. You can throw them off when you choose, which is a war. Weighs " + WS + "." : "Only the realm that leads its side can swear itself away.") +
        chip(true, 64, "Take their order", WR, !!can[6] && !!can[2], can[6] && can[2] ? "Every region you hold is put under " + ORDERS[can[7]] + ", as theirs is: new rulers, new classes. You keep your borders and your name. Your reign ends with your order. Weighs " + WR + "." : can[6] ? "Only the realm that leads its side can give its order up." : "You live under the same order: there is nothing to give.") + "</div>" +
      '<div class="decs answers">' + warBtn('data-propose="' + wi + '"', signs, label, "", fx) + "</div></div>";
  }
  // The lines of a war (W2, item 469): one for each pair of enemy realms that touch, with where it
  // stands for you, and the last battles fought on them.
  function linesHTML(w, us) {
    if (!w.lines || !w.lines.length) return "";
    const side = w.mine > 0 ? 1 : -1;
    // (item 563) each line a card: your camp's realm on the left, theirs on the right, and the
    // balance between them on one bar with its middle marked
    const rows = w.lines.map(([p, q, x]) => {
      const v = x * side, ours = us.includes(p) ? p : q, theirs = ours === p ? q : p;
      return '<div class="frontc"><div class="frontrow"><b class="nm">' + esc(F.pn[ours]) + '</b><b class="fig ' + (v > 0.15 ? "good" : v < -0.15 ? "bad" : "") + '">' + (v >= 0 ? "+" : "−") + Math.abs(Math.round(v * 100)) + '</b><b class="nm">' + esc(F.pn[theirs]) + '</b></div><div class="billbar"><i style="left:50%"></i><b style="width:' + Math.max(0, Math.min(100, (v + 1) / 2 * 100)) + "%;background:var(--" + (v >= 0 ? "green" : "red") + ')"></b></div></div>';
    }).join("");
    const all = w.battles || [], wonN = all.filter(([, , , aw]) => (aw ? 1 : -1) * side > 0).length;
    const dm = all.reduce((a, x) => a + (side > 0 ? x[4] : x[5]), 0), dt = all.reduce((a, x) => a + (side > 0 ? x[5] : x[4]), 0);
    const bt = all.slice().reverse().slice(0, 6).map(([y, p, q, aw, da, db]) => {
      const won = (aw ? 1 : -1) * side > 0, ours = us.includes(p) ? p : q, theirs = ours === p ? q : p, [mine, other] = side > 0 ? [da, db] : [db, da];
      return "<li>" + rich("Year " + (y + 1) + ": " + (won ? "won" : "lost") + " against the " + F.pn[theirs] + (ours !== (F.seat && F.seat.polity) ? ", by the " + F.pn[ours] : "") + "; " + Math.round(mine).toLocaleString() + " dead of yours, " + Math.round(other).toLocaleString() + " of theirs") + "</li>";
    }).join("");
    const tally = all.length ? '<h3>' + (all.length === 1 ? "The last battle" : "The last " + all.length + " battles") + '</h3><div class="stats tiles four"><div><small>won</small><b class="fig good">' + wonN + '</b></div><div><small>lost</small><b class="fig bad">' + (all.length - wonN) + '</b></div><div><small>your dead in them</small><b class="fig">' + Math.round(dm).toLocaleString() + '</b></div><div><small>their dead in them</small><b class="fig">' + Math.round(dt).toLocaleString() + '</b></div></div><details class="rread" data-dk="war:battles"><summary><span>' + (all.length === 1 ? "How it went" : "The latest " + Math.min(6, all.length) + ", one by one") + '</span></summary><ul class="battles">' + bt + "</ul></details>" : "";
    return "<div><h3>" + tt("lines", "The lines") + "</h3>" + rows + tally + "</div>";
  }
  // The three levers of a war (W4, item 471): who is sent, who pays, and the plan, each in the
  // five-button form; the plan is one for your side of each war.
  const CALL = ["Stand down", "Garrison", "Partial", "General", "Total"];
  const CALL_FX = ["0.9 in 100 hands under arms · army ×0.55 · tires at half the pace", "1.8 in 100 · army ×0.8 · tires ×0.75", "3 in 100 · the army as it stands", "4.8 in 100 · army ×1.25 · tires ×1.35", "7.2 in 100 · army ×1.45 · tires ×1.8"];
  const PAYS = ["Requisition", "Wage stop", "Borrow", "Profits tax", "Expropriate"];
  const PAYS_FX = ["grain taken at the gate: peasants and commoners live on 8 in 100 less, and lose 15 will", "wages held: workers live on 10 in 100 less and lose 15 will; owners' incomes rise a tenth", "the treasury pays, and borrows past what it holds; the interest comes after the peace", "the tax buys arms: army ×1.3; owners, landlords and traders live on a tenth less and lose 15 will; investment falls a tenth", "the arms works pass to the state: army ×1.3; owners and landlords live on a fifth less and lose 40 will"];
  const PLANS = ["Hold the line", "Offensive", "Attrition", "Raid and burn", "Buy the war", "People's war", "Shock and terror"];
  const PLAN_FX = ["battles ×0.6 · your dead ×0.7 · your advance ×0.5", "battles ×1.5 · your dead ×1.4 · your advance ×1.3", "battles ×0.35 · their army ×0.9, short of arms · they tire twice as fast", "no land held: the regions facing you turn out 4 in 5 and you carry off 15% of their revenue · infamy 0.5 a year", "army ×1.85 for twice the soldiers' pay", "only in defence: the enemy fights at 0.6, advances at half the pace and takes nothing from what it holds · you tire at 0.7", "battles ×1.6 · your advance ×1.4 · infamy 1 a year"];
  const stepRow = (attr, names, fx, at) => '<div class="steps" role="group">' + names.map((n, k) => '<button ' + attr + '="' + (k - 2) + '" aria-pressed="' + (k - 2 === at) + '" title="' + esc(n + ": " + fx[k]) + '">' + esc(n) + "</button>").join("") + "</div>" + '<div class="muted">' + rich(names[at + 2] + ": " + fx[at + 2] + ".") + "</div>";
  function leversHTML(atWar) {
    if (!F.mobil || !F.mobil[6]) return "";
    const [, , called, upkeep, call, pays] = F.mobil;
    let h = "<div><h3>" + tt("call-up", "Call-up") + qm("Call-up", "How many of your realm's working hands are under arms. Each step up makes the army stronger and takes more hands from the fields and the mills, by the levy of your order; each also changes how fast a war wears your people out. The call-up takes half a year to reach its measure and a year to stand down.") + "</h3>" + stepRow("data-callup", CALL, CALL_FX, call) + (atWar ? '<div class="muted">' + rich("Under arms now: " + pct(called * F.mobil[0]) + " of the hands.") + "</div>" : "") + "</div>";
    if (atWar) h += "<div><h3>" + tt("who pays", "Who pays") + qm("Who pays", "Where the war's cost falls while it lasts. Borrowing puts it on nobody now and on the treasury later; every other step feeds the soldiers off the treasury's books and takes it from one class instead, whose will to fight falls by it.") + "</h3>" + stepRow("data-pays", PAYS, PAYS_FX, pays) + (pays === 0 ? '<div class="muted">' + rich("Soldiers' pay: " + Math.round(upkeep) + " a year for each war.") + "</div>" : "") + "</div>";
    return h;
  }
  function planHTML(w, wi) {
    if (!F.mobil || !F.mobil[6] || !w.plans || !w.plans.length) return "";
    const ours = w.mine > 0 ? w.plan[0] : w.plan[1], theirs = w.mine > 0 ? w.plan[1] : w.plan[0];
    const btn = (k, label, fx) => '<button data-plan="' + wi + "," + k + '" aria-pressed="' + (ours[0] === k) + '" title="' + esc(label + ": " + fx) + '">' + esc(label) + "</button>";
    return "<div><h3>" + tt("war plan", "War plan") + qm("War plan", "One plan for your side of this war, never one for each front. Changing it costs three months at nine tenths of your army's strength, while the officers turn round.") + '</h3><div class="steps" role="group">' + btn(255, "Officers' own", "as the officers see fit") + w.plans.map(k => btn(k, PLANS[k], PLAN_FX[k])).join("") + "</div>" +
      '<div class="muted">' + rich((ours[0] < PLANS.length ? PLANS[ours[0]] + ": " + PLAN_FX[ours[0]] + "." : "The officers fight as they see fit.") + (ours[1] > 0 ? " Turning round: " + Math.ceil(ours[1]) + " month" + (Math.ceil(ours[1]) === 1 ? "" : "s") + " at nine tenths." : "") + (theirs[0] < PLANS.length ? " Their plan: " + PLANS[theirs[0]] + "." : "")) + "</div></div>";
  }
  // The war's road (W1 look, item 468), after Minard's chart of the march on Moscow. Thesis: the
  // war score is one number, and a number says where a war stands, never how it got there.
  // Counter: a chart of the score alone hides what it cost. Synthesis: one band a month wide, its
  // height on the page where the front stood (up is the front won), its thickness your side's
  // will to go on, and under it in ash each month's dead of yours. Kept by the page from the
  // months it has seen, so a war loaded from a save draws from the loading on.
  const ROAD_MONTHS = 120, ROADS = new Map();
  function warLog() {
    if (!F || !F.wars || !F.seat) return;
    F.wars.forEach(w => {
      if (w.crisis > 0 || !w.sup || !w.dead) return;
      const key = w.since + ":" + w.a.join(",") + ":" + w.b.join(","), m = Math.round(w.age * 12);
      let r = ROADS.get(key); if (!r) { r = []; ROADS.set(key, r); }
      if (r.length && r[r.length - 1].m >= m) return;
      r.push({ m, score: w.score * w.mine, will: w.sup[0][0], dead: w.dead[0] });
      if (r.length > ROAD_MONTHS) r.shift();
    });
  }
  function roadHTML(w) {
    const r = ROADS.get(w.since + ":" + w.a.join(",") + ":" + w.b.join(","));
    if (!r || r.length < 2) return "";
    const W = 320, H = 72, base = 58, m0 = r[0].m, span = Math.max(12, r[r.length - 1].m - m0), X = m => 2 + (W - 4) * (m - m0) / span;
    const Y = sc => base / 2 - Math.max(-1, Math.min(1, sc)) * base * 0.45, T = wl => 1 + 13 * Math.max(0, wl) / 100;
    const top = r.map(p => X(p.m).toFixed(1) + "," + (Y(p.score) - T(p.will) / 2).toFixed(1)), bot = r.slice().reverse().map(p => X(p.m).toFixed(1) + "," + (Y(p.score) + T(p.will) / 2).toFixed(1));
    const month = r.map((p, k) => k ? Math.max(0, p.dead - r[k - 1].dead) : 0), most = Math.max(1, ...month), tick = Math.max(1, (W - 4) / span - 0.5);
    const dead = month.map((d, k) => d > 0 ? '<rect x="' + X(r[k].m).toFixed(1) + '" y="' + base + '" width="' + tick.toFixed(1) + '" height="' + Math.max(1, 13 * d / most).toFixed(1) + '"/>' : "").join("");
    const last = r[r.length - 1], said = "The front at " + signed(Math.round(last.score * 100)) + ", your will to fight " + Math.round(last.will) + ", over " + (last.m - m0) + " months; the most dead in a month " + Math.round(most).toLocaleString() + ".";
    return "<div><h3>" + tt("war's road", "The war's road") + "</h3>" + '<svg class="road" viewBox="0 0 ' + W + " " + H + '" width="100%" height="' + H + '" preserveAspectRatio="none" role="img" aria-label="' + esc(said) + '"><title>' + esc(said) + "</title>" +
      '<line x1="0" x2="' + W + '" y1="' + Y(0) + '" y2="' + Y(0) + '" style="stroke:var(--faint)" stroke-dasharray="1 3"/>' +
      '<polygon points="' + top.concat(bot).join(" ") + '" style="fill:var(--fg);opacity:0.8"/>' +
      '<g style="fill:var(--gray)">' + dead + "</g></svg></div>";
  }
  // The dead counted by class (W1 look): one figure for the same number of the dead on both
  // sides, in the darkest tone of the class ramp, bare-headed, drawn by page/22-figures.js
  // (item 459) as every other count of people is, with the exact number at the row's end.
  function deadHTML(w, them) {
    const sides = [["You", w.sup[0][2] || []], ["The " + F.pn[them[0]], w.sup[1][2] || []]];
    const rows = sides.map(([who, cl]) => [who, cl.filter(c => c[3] >= 1).sort((a, b) => b[3] - a[3])]);
    const most = Math.max(0, ...rows.flatMap(([, cl]) => cl.map(c => c[3])));
    if (most < 1) return "";
    const unit = cfUnit(most, 20);
    const row = c => '<div class="lh2"><span>' + tt(CLASSES[c[0]], CLASSES[c[0]]) + "</span><span>" + cfRow(c[3], unit, { head: "bare", tone: "var(--class-3)", what: "dead" }) + " " + "<b>" + Math.round(c[3]).toLocaleString() + "</b></span></div>";
    return "<div><h3>" + tt("dead at the front", "The dead") + "</h3>" + rows.map(([who, cl]) => cl.length ? "<small class=\"muted\">" + esc(who) + "</small>" + cl.map(row).join("") : "").join("") +
      '<div class="muted"><small>' + esc(cfUnitWords(unit).replace("people.", "dead.").replace("person.", "dead.")) + "</small></div></div>";
  }
  // ---------- the two sides, facing (item 563) ----------
  // Ghosthermes, 22 Dec, beside another strategy game's war panel: "the war menu is barren...
  // we can still make the political and economic side of the ui resemble [it] better, like bars
  // for war struggle". Thesis: every figure below is already on the page, further down. Counter:
  // it is a column of sections, and the two camps are never set against each other. Synthesis:
  // one block at the head of a war, your camp on the left and theirs on the right, each with its
  // will to fight as a bar and which way it went since the year opened, its dead, and for yours
  // the hands under arms, what the war costs and who pays; between them where the war stands.
  // What the engine does not tell of the other camp (its cost, its call-up) is left out.
  const willWas = {};
  function willTrend(key, now) {
    const m = willWas[key] || (willWas[key] = { y: F.y, open: now.slice(), was: null });
    if (m.y !== F.y) { m.was = F.y === m.y + 1 ? m.open : null; m.open = now.slice(); m.y = F.y; }   // (a year not watched leaves no arrow)
    return m.was ? [now[0] - m.was[0], now[1] - m.was[1]] : [0, 0];
  }
  function versusHTML(w, s, us, them, sc) {
    const key = w.since + ":" + w.a[0] + ":" + w.b[0], now = [w.sup[0][0], w.sup[1][0]], tr = willTrend(key, now), f = Math.round(sc * 100);
    const col = v => v <= 25 ? "red" : v <= 50 ? "orange" : "green";
    const arrow = (d, mine) => !d ? "" : ' <small class="' + ((d > 0) === mine ? "good" : "bad") + '" title="' + esc("since the year before") + '">' + (d > 0 ? "▲" : "▼") + Math.abs(d) + "</small>";
    // (one name fits the box: yours on your side, whoever leads on theirs, and how many stand beside)
    const side1 = ns => { const at = ns.indexOf(s.polity), all = at > 0 ? [ns[at]].concat(ns.filter(p => p !== s.polity)) : ns; return '<span title="' + esc(all.map(p => F.pn[p]).join(", ")) + '"><span>' + esc(F.pn[all[0]]) + "</span>" + (all.length > 1 ? ' <small class="muted">+' + (all.length - 1) + "</small>" : "") + "</span>"; };
    const side = (cls, label, names, i, extra) => '<div class="vside ' + cls + '"><small>' + label + '</small><b class="nm">' + side1(names) + "</b>" +
      '<div class="vwill"><span>' + tt("will to fight", "will") + '</span><div class="billbar"><b style="width:' + now[i] + "%;background:var(--" + col(now[i]) + ')"></b></div><b class="fig" style="color:var(--' + col(now[i]) + '-t)">' + now[i] + "</b>" + arrow(tr[i], i === 0) + "</div>" +
      '<div class="vrow"><span>dead</span><b class="fig">' + Math.round(w.dead[i]).toLocaleString() + "</b></div>" + extra + "</div>";
    const mob = F.mobil && F.mobil[6] ? F.mobil : null;
    const mineX = (mob ? '<div class="vrow"><span>' + tt("call-up", "under arms") + '</span><b class="fig">' + pct(mob[2] * mob[0]) + "</b></div>" : "") +
      '<div class="vrow"><span>army, a year</span><b class="fig"' + (s.funds <= 0 && !(mob && mob[5]) ? ' style="color:var(--red-t)"' : "") + ">" + F.upkeep + "</b></div>" +
      (mob ? '<div class="vrow"><span>' + tt("who pays", "who pays") + "</span><b>" + esc(String(PAYS[mob[5] + 2] || "")) + "</b></div>" : "");
    return '<div class="versus">' + side("me", "your side", us, 0, mineX) +
      '<div class="vmid">' + icon("war") + '<b class="fig ' + (f > 15 ? "good" : f < -15 ? "bad" : "") + '">' + signed(f) + '</b><div class="billbar" title="' + esc("Where the war stands, from −100 to +100") + '"><i style="left:50%"></i><b style="width:' + Math.max(0, Math.min(100, (sc + 1) / 2 * 100)) + "%;background:var(--" + (sc >= 0 ? "green" : "red") + ')"></b></div></div>' +
      side("them", "their side", them, 1, "") + "</div>";
  }
  function warCard(w, wi, s) {
    const us = w.mine > 0 ? w.a : w.b, them = w.mine > 0 ? w.b : w.a, sc = w.score * w.mine, f = Math.round(sc * 100);
    const rn = r => r >= 0 && world.regions[r] ? world.regions[r].name : "a province", ppl = r => r >= 0 && F.r[r] ? Math.round(F.r[r][2]).toLocaleString() + " people" : "";
    // the province that would do the taking is the one across the front from the prize
    const taker = (w.fronts.find(p => p[w.mine > 0 ? 1 : 0] === w.take) || [])[w.mine > 0 ? 0 : 1];
    const foreign = (r, home) => r >= 0 && world.regions[r] && world.regions[home] && world.regions[r].cul !== world.regions[home].cul;
    const state = sc > 0.5 ? "you are winning the war" : sc > 0.15 ? "you are winning" : sc < -0.5 ? "your front is breaking" : sc < -0.15 ? "you are losing" : "stalemate";
    const peace = [["peace is popular: unrest −6 across your realm", 1], ["a truce of five years", 1]];
    // (0.42) what the side that declared named, and whether her infamy for it is already counted
    const goal = w.goal || 1, iDeclared = w.mine > 0, paid = iDeclared && (w.pre || 0) >= 1, PAID = ["no new infamy: it was counted when you named your goal", 1];
    const takes = w.take >= 0 ? [[rn(w.take) + " and its " + ppl(w.take) + " pass to you", 1]].concat(foreign(w.take, taker) ? [["they speak another tongue: unrest +15 there", 0]] : [], [paid ? PAID : infamyCost(s.polity)]) : [];
    // what a side gives if its will to fight runs out: the side declared on gives what was named
    const fold = who => {
      const f = w.fold[who], you = who === 0, declarer = you === iDeclared, flag = you ? 1 : 0;
      // (playtest, 24 Dec: this said only "nothing is forced", and a realm of one region that read it was
      // annexed two years on. The engine waits for the front, `pick_prize`: say what it waits for, and what then)
      const last = F.r.filter(r => r[1] === (you ? s.polity : them[0])).length <= 1;
      const none = [you ? "the war goes on until their army holds land of yours or the war score is at −50. Then " + (last ? "your realm is annexed whole, and ends" : "a province of yours passes to them")
        : "the war goes on until your army holds land of theirs or the war score is at +50. Then " + (last ? "their realm passes to you whole" : "a province of theirs passes to you"), flag];
      if (declarer) return f[0] < 0 ? none : f[1] ? [you ? "you give in. " + rn(f[0]) + " is all you hold, and your realm ends with it" : "they give in. " + rn(f[0]) + " is all they hold: it passes to you and their realm is gone", flag] : [(you ? "you give in: you are humbled, and " + rn(f[0]) + " passes to them" : "they give in: they are humbled, and " + rn(f[0]) + " passes to you") + (you ? ". You declared this war: losing it costs a province" : ". They declared this war: losing it costs them a province"), flag];
      if (goal & 32) return [you ? "you give in: your realm is annexed whole, and ends" : "they give in: their realm is annexed whole and passes to you", flag];
      if (goal & 1 && f[0] < 0) return none;
      const parts = [you ? "you are humbled" : "they are humbled"].concat(goal & 1 ? [rn(f[0]) + (you ? " passes to them" : " passes to you")] : [], goal & 16 ? [you ? "you become their subject" : "they become your subject"] : [], goal & 4 ? [you ? "you pay reparations" : "they pay reparations"] : []);
      return [(you ? "you give in: " : "they give in: ") + andList(parts) + (you ? ". It is what they declared for" : ". It is what you declared for"), flag];
    };
    const gives = w.give >= 0 ? [[rn(w.give) + " and its " + ppl(w.give) + " pass to them", 0]] : [];
    let h = '<div class="war"><h3>' + (w.crisis > 0 ? "In crisis since year " + w.since : "At war since year " + w.since + " · " + warAge(w.age)) + '</h3><h2>' + esc(F.pn[them[0]]) + "</h2>" +
      versusHTML(w, s, us, them, sc) +
      (us.length > 1 ? '<div class="muted">Beside you: ' + us.filter(p => p !== s.polity).map(p => esc(F.pn[p])).join(", ") + "</div>" : "") +
      (them.length > 1 ? '<div class="muted">Beside them: ' + them.slice(1).map(p => esc(F.pn[p])).join(", ") + "</div>" : "") +
      '<div class="muted">' + (iDeclared ? "You declared this war " : "They declared this war ") + tt("war goal", goalWords(goal, iDeclared)) + ". " + rich(iDeclared ? "At the peace you can ask for that or anything lighter: up to " + goalWeight(goal) + "." : "While they have the front and the will, nothing lighter sends them home: " + goalWeight(goal) + ".") + "</div>";
    // (W5) the crisis before the shooting: both sides called up and paying, nobody fighting yet
    if (w.crisis > 0) {
      const months = Math.max(1, Math.ceil(w.crisis));
      h += '<div class="offer"><h3>' + tt("crisis", "The crisis") + " · " + months + " month" + (months === 1 ? "" : "s") + " to the shooting</h3><div>" + rich("Both armies are called up and paid, and nobody has fired. Allies may still be called. When the crisis runs out, a side far the weaker may back down; if neither does, the war begins.") + '</div><div class="decs answers">' +
        warBtn('data-back="' + wi + '"', true, "Back down", "no shot fired", iDeclared ? [["you are humbled: your rulers' unity falls in every region", 0], ["the infamy you paid for your goal stays", 0], ["a truce", 1]] : [["they get their war goal: " + goalWords(goal, false), 0], ["you are humbled", 0], ["no one dies", 1]]) +
        "</div></div>";
    }
    if (w.offer) {
      const [t, days] = w.offer, nm = F.pn[them[0]];
      const what = ["The " + nm + " offers a peace with nothing changing hands.", "The " + nm + " offers to give up " + rn(w.take) + " for peace.", "The " + nm + " names its price: " + rn(w.give) + ", and the war ends."][t];
      const price = t === 2 ? [["a demand refused costs nothing more", 1]] : F.weary >= 2 ? [["unrest +3 across your realm: peace was to be had, and was refused", 0]] : [["no price yet: your realm has carried under two years of war", 1]];
      h += '<div class="offer"><h3>A letter from the other camp</h3><div>' + esc(what) + '</div><div class="decs answers">' +
        warBtn('data-offer="' + wi + ',1"', true, "Accept", "the war ends today", (t === 1 ? takes : t === 2 ? gives : [["nothing changes hands", 1]]).concat(peace)) +
        warBtn('data-offer="' + wi + ',0"', true, "Send it back", "the war goes on", price.concat([["they will not write again for three years", 0]])) +
        '</div><div class="muted">It stands for ' + days + " more day" + (days === 1 ? "" : "s") + ". Left unanswered, it counts as sent back.</div></div>";
    }
    h += "<div><h3>The war score" + qm("The war score", "Where the war stands, from −100 to +100: six parts the people each side's army holds of the other's, four parts where the lines stand. Each pair of enemy realms that touch has its own line, moved by battles toward whoever is stronger there, with luck in every battle. At either end of a line the side pushing occupies a region across it, or frees one of its own; occupied land turns out half and pays a tenth of its revenue to the army that holds it. Land held is not land owned: only the peace moves a border, and it names held land first. A province nobody holds is named only from +50.") + '</h3><div class="billbar"><i style="left:50%"></i><b style="width:' + Math.max(0, Math.min(100, (sc + 1) / 2 * 100)) + "%;background:var(--" + (sc >= 0 ? "green" : "red") + ')"></b></div>' +
      '<div class="ends"><span>' + (w.give >= 0 ? "they take " + esc(rn(w.give)) + (w.peace[2] ? "" : ", your last") : "they can take nothing") + "</span><span>" + state + " · " + signed(f) + "</span><span>" + (iDeclared && !(goal & 33) ? "you named no land" : w.take >= 0 ? "you take " + esc(rn(w.take)) : "you can take nothing") + "</span></div></div>" +
      roadHTML(w) + linesHTML(w, us) + planHTML(w, wi) +
      "<div><h3>" + tt("will to fight", "Will to fight") + qm("Will to fight", WILL_HELP) + '</h3><div class="wills">' + willHTML("you", w.sup[0], w.dead[0], fold(0)) +
      willHTML(esc(F.pn[them[0]]), w.sup[1], w.dead[1], fold(1)) + "</div></div>" + deadHTML(w, them);
    const runway = F.upkeep > 0 ? s.treasury / F.upkeep : 99;
    h += '<div class="muted">' + (F.mobil && F.mobil[6] && F.mobil[5] ? "The treasury pays nothing for this war: the bill falls on a class, by your choice under Who pays." : s.treasury <= 0 ? '<b style="color:var(--red-t)">The treasury holds nothing of its own: your army fights a quarter weaker.</b>' : "The war costs " + F.upkeep + " a year" + (F.held > 2 ? ": 12, and 6 for each of the other " + (F.held - 1) + " regions under your flag" : F.held === 2 ? ": 12, and 6 for the other region under your flag" : "") + ". The treasury holds " + (runway >= 10 ? "ten years of that and more" : runway < 1 ? "less than a year of that" : "about " + Math.round(runway) + " year" + (Math.round(runway) > 1 ? "s" : "") + " of that") + ".") + qm("What a war costs", COST_HELP) + "</div>";
    h += peaceTable(w, wi, s, { rn, takes, gives, f, them, goal, iDeclared, paid, PAID });
    h += w.friends.length ? '<div class="row">' + w.friends.map(q => '<button data-call="' + wi + "," + q + '"' + (s.funds < 50 ? " disabled" : "") + ">Call in the " + esc(F.pn[q]) + " · costs 50</button>").join("") + "</div>" : '<div class="muted">No one nearby would join you.</div>';
    return h + "</div>";
  }
  // How long a war has lasted, by the month (0.37.1: it was counted in calendar years, so a war
  // declared in December read "1 years" on the first of January, and wore the will to fight as one).
  const warAge = a => { const m = Math.floor((a || 0) * 12 + 0.05), y = Math.floor(m / 12), r = m % 12; return y ? y + (y === 1 ? " year" : " years") + (r ? " " + r + " mo" : "") : r ? r + (r === 1 ? " month" : " months") : "under a month"; };
  // What declaring costs: nothing at the door (0.37). What the war then draws, said on the button's tip.
  // (item 955: the share under arms follows the call-up's step: `war::CALLUP_UNDER`)
  const callStep = () => { const m = F.mobil; return m && m[6] ? [0.3, 0.6, 1, 1.6, 2.4][Math.max(-2, Math.min(2, m[4])) + 2] : 1; };
  const underArms = () => { const n = (F.mobil || [0.03])[0] * 100 * callStep(); return n >= 3 ? Math.round(n) : n.toFixed(1); };
  const callUp = () => { const m = F.mobil || [0.03, 0.02, 0, 12]; return "Declaring costs no money. The war does: while it lasts " + underArms() + " of every hundred working hands in your realm are under arms and make nothing, the army buys arms worth " + Math.round(m[1] * 100 * callStep()) + " in a hundred of what the realm makes (which pulls hands to the arsenals, away from bread and tools), and your soldiers are paid " + Math.round(m[3]) + " a year" + (m[6] && m[5] ? ", which falls on a class by your choice under Who pays" : " from the treasury; unpaid, they fight a quarter weaker") + ". Every year of war wears the will to fight. What you name as your goal is counted against your name the day you declare."; };
  function declareBtn(q) {
    const n = (F.near || []).find(x => x[0] === q); if (!n) return "";
    const [, , ratio, atWar, until] = n, bound = until > F.y;
    if (atWar) return '<button data-sub-go="war">At war: open the War page</button>';
    const mine = F.seat ? F.seat.polity : -1, myLord = overlordOf(mine);
    if (overlordOf(q) === mine) return nameBtn("Your subject", 'style="flex:none;white-space:nowrap"', "The " + F.pn[q] + " is your subject", "Nobody declares war on their own subject. It pays you tribute and fights your wars.", true);
    if (myLord === q) return '<button data-sub-go="war">Your overlord: open the War page</button>';
    if (myLord >= 0) return nameBtn("Declare war", 'style="flex:none;white-space:nowrap"', "Declare war on the " + F.pn[q], "A subject declares no wars of its own. You are a subject of the " + F.pn[myLord] + ": throw them off first, on the War page.", true);
    const odds = ratio < 0.6 ? "much weaker than you" : ratio < 0.9 ? "weaker than you" : ratio < 1.15 ? "about your strength" : ratio < 1.8 ? "stronger than you" : "much stronger than you";
    return nameBtn(bound ? "Truce to year " + until : "Declare war", 'data-declare="' + q + '" style="flex:none;white-space:nowrap"', "Declare war on the " + F.pn[q], (bound ? "A truce holds until year " + until + ". " : "In arms they are " + odds + ". You name what the war is for before it is declared. ") + callUp(), bound);
  }
  // War goals (0.42), after Victoria 3: the side that declares names what it is fighting for.
  const GOALS = [[32, "annex them whole", "annex you whole", "Annex them"], [1, "take a province", "take a province", "Take a province"], [16, "make them your subject", "make you their subject", "Make them your subject"], [64, "put down their order", "put down your order", "Change their order"], [128, "open their land to your capital", "open your land to their capital", "Investment rights"], [256, "open their border to your goods", "open your border to their goods", "Open door"], [4, "make them pay", "make you pay", "Reparations"], [2, "humble them", "humble you", "Humble them"]];
  // (what selecting term b does to the terms already chosen: annexation stands alone, and an order
  // is changed with nothing beside it but a humbling or reparations, 0.45; investment rights, 0.70)
  const nextBits = (bits, b) => b === 32 ? (bits & 32 ? 0 : 32) : b === 64 ? (bits & 64 ? bits & ~64 : (bits & 6) | 64) : ((bits & ~32 & ~(b === 1 || b === 16 || b === 128 || b === 256 ? 64 : 0)) ^ b);
  const ORDERS = ["the lords' order", "capital's order", "the councils", "a Directorate", "collapse"], RELS = ["tributary", "capitalist", "communal", "directorate", "collapsed"];
  const andList = a => a.length < 2 ? a.join("") : a.slice(0, -1).join(", ") + " and " + a[a.length - 1];
  const goalWords = (bits, mine) => "to " + (andList(GOALS.filter(g => bits & g[0]).map(g => g[mine ? 1 : 2])) || "no end it named");
  const goalWeight = bits => { const [WP, WH, WY] = F.dealw || [50, 25, 35], [WS, WA] = F.subjk || [70, 90]; return (bits & 1 ? WP : 0) + (bits & 2 ? WH : 0) + (bits & 4 ? WY : 0) + (bits & 16 ? WS : 0) + (bits & 32 ? WA : 0) + (bits & 64 ? ((F.subjk || [])[5] || 80) : 0) + (bits & 128 ? ((F.subjk || [])[6] || 30) : 0) + (bits & 256 ? ((F.subjk || [])[7] || 30) : 0); };
  // the goods named by a door, from their bits: "cloth and tools"
  const goodsWords = m => andList((world.goods || []).filter((_, g) => m & (1 << g)).map(x => x.toLowerCase()));
  function declareCard(q, bits) {
    const c = $("card"), s = F.seat, up = !c.hidden && !!c.querySelector(".figwin");
    const n = (F.near || []).find(x => x[0] === q);
    if (!s || s.over || !started || !n || (!c.hidden && !up && !c.classList.contains("float"))) return;
    if (!up) { figRan = !!timer; pause(); }
    const held = n[7] || 1, nm = F.pn[q], [WP, WH, WY] = F.dealw || [50, 25, 35], [WS, WA, TRIB, MOST] = F.subjk || [70, 90, 0.2, 2];
    if (bits == null) bits = held <= 1 ? 32 : 1;
    const has = b => (bits & b) !== 0, cost = RAW.goal_cost(q, bits) / 10, open = b => RAW.goal_cost(q, b) >= 0;
    const tips = {
      32: open(32) ? "The " + nm + " holds " + held + (held === 1 ? " region" : " regions") + ": a realm of " + MOST + " or fewer can be taken whole. Naming it adds " + held + " to your infamy today. Nothing else can be named with it. Weighs " + WA + "." : held > MOST ? "Only a realm of " + MOST + " regions or fewer can be taken whole. The " + nm + " holds " + held + "." : "Not open against this realm.",
      1: open(1) ? "A province of theirs, named at the peace: the most peopled your army holds, or else the least peopled on the border. Naming it adds 1 to your infamy today. Weighs " + WP + "." : "It holds one region: there is no province to take short of the realm itself.",
      16: open(16) ? "They keep their rulers and borders, pay you " + Math.round(TRIB * 100) + " in a hundred of what their treasury takes in, and fight your wars. Naming it adds 1 to your infamy today. Weighs " + WS + "." : "A subject holds no subjects, and a realm already sworn to another cannot be sworn to you.",
      4: "They pay you twice their own soldiers' pay each year the truce holds. No infamy: nothing is taken. Weighs " + WY + ".",
      2: "Their rulers lose a war in front of their own people and stand weaker at home, and the truce holds ten years. No infamy: nothing is taken. Weighs " + WH + ".",
      128: open(128) ? "Win, and your capital may build in their land as a neighbour's granted rights allow: what it builds there is its own and pays home. Your capital must be looking abroad, and their order must suffer foreign capital. Naming it adds 0.5 to your infamy today. It needs no breakthrough. Weighs " + goalWeight(128) + "." : "Open only where your capital looks abroad, they have not granted it already, and their order suffers foreign capital (the lords' order, or capital's where the laws let capital own).",
      256: open(256) ? "Win, and the goods you would sell the most of cross their border free of duty for ten years, whatever their trade law says. Your own border stays as your law has it. Naming it adds 0.5 to your infamy today. It needs no breakthrough. Weighs " + goalWeight(256) + "." : "Open only where your goods would sell for more over their border, no agreement stands between you, and you keep fewer than three.",
      64: open(64) ? "They live under " + ORDERS[n[1]] + ". Win, and every region they hold is put under " + ORDERS[s.mode] + ", as yours is: new rulers, new classes, the old ones broken. They keep their borders and their name. Naming it adds 1 to your infamy today. Only a humbling or reparations can be named with it. Weighs " + goalWeight(64) + "." : n[1] === s.mode ? "They live under " + ORDERS[s.mode] + " already: there is no order to change." : "Not open against this realm."
    };
    const chip = ([b, , , label]) => '<button class="dchip tth" data-t="' + esc(regTip("Goal: " + label, tips[b])) + '" data-goal="' + q + "," + nextBits(bits, b) + '" aria-pressed="' + has(b) + '"' + (open(b) ? "" : ' aria-disabled="true"') + ">" + esc(b === 1 ? "Take a province" : label) + " <small>" + goalWeight(b) + "</small></button>";
    const x = infamyOf(s.polity) + Math.max(0, cost), o = leagueOdds(x), w = goalWeight(bits);
    const fx = cost < 0 ? [[bits ? "no war can be declared for this" : "name what the war is for", 0]] : [
      cost > 0 ? ["infamy +" + cost + " today, to " + x.toFixed(1) + (o > 0 ? ": in each year of any war, " + Math.round(o * 100) + " chances in 100 that a neighbour joins your enemies" : ": the neighbours stir at " + (F.league || [2])[0]) + ". It is counted whether or not you win", 0] : ["no infamy: you name nothing that is taken", 1],
      ["at the peace you can ask for what you named or anything lighter: up to " + w, 1],
      ["if they give in, they give what you named and are humbled", 1],
      ...(bits & 113 ? [["a province, a crown, an order or a realm can be asked for only with the war score at +50 for you"  + (bits & 33 ? "" : "; land held is given back at a peace that names none"), 0]] : [["you take no land in this war, even at a breakthrough", 0]]),
      [underArms() + " of every hundred working hands under arms while it lasts, and the soldiers' pay", 0]];
    c.hidden = false; c.classList.remove("start");
    c.innerHTML = '<div class="figwin"><h3>Declare war' + qm("War goals", G["war goal"].slice(1).join(" ")) + "</h3><h2>" + esc(nm) + "</h2>" +
      '<div class="muted">' + rich("In arms they are " + (n[2] < 0.6 ? "much weaker than you" : n[2] < 0.9 ? "weaker than you" : n[2] < 1.15 ? "about your strength" : n[2] < 1.8 ? "stronger than you" : "much stronger than you") + ". They hold " + held + (held === 1 ? " region." : " regions.") + " Your infamy stands at " + infamyOf(s.polity).toFixed(1) + ".") + "</div>" +
      "<div><h3>" + tt("war goal", "What the war is for") + '</h3><div class="row deal">' + GOALS.map(chip).join("") + "</div></div>" +
      '<div class="decs answers">' + warBtn('data-war-for="' + q + "," + bits + '"', cost >= 0, cost < 0 ? "Declare war" : "Declare war " + goalWords(bits, true), "", fx) + "</div>" +
      '<div class="row"><button id="figclose" aria-pressed="true">Close</button></div></div>';
  }
  document.addEventListener("click", e => {
    const d = e.target.closest("[data-declare]"); if (d && d.getAttribute("aria-disabled") !== "true") { closeFrom(0); declareCard(+d.dataset.declare); return; }
    const g = e.target.closest("[data-goal]"); if (g) { if (g.getAttribute("aria-disabled") !== "true") { const [q, b] = g.dataset.goal.split(",").map(Number); closeFrom(0); declareCard(q, b); } return; }
    const wf = e.target.closest("[data-war-for]");
    if (wf && !wf.disabled) { const [q, b] = wf.dataset.warFor.split(",").map(Number); if (X.declare_for(q, b)) { closeFrom(0); closeFig(false); toast("War declared on the <b>" + esc(F.pn[q]) + "</b> " + esc(goalWords(b, true)) + ".", "ok"); pull(); subSel.realm = "war"; showTab("realm"); render(); } }
  });
  // On a region of another realm: what you can do to that realm, where you are looking at it (0.37).
  // Raven: "i should be able to declare war via selecting other polities as well as looking at my own war menu."
  // Subject realms (0.41): whose subject you are, and who is yours.
  const overlordOf = p => { const r = (F.subj || []).find(x => x[0] === p); return r ? r[1] : -1; };
  function subjectLines(s) {
    const me = s.polity, rows = (F.subj || []).filter(x => x[0] === me || x[1] === me), k = F.subjk || [70, 90, 0.2, 2, 0.8];
    return rows.map(([sub, ov, trib]) => sub === me
      ? '<div class="muted">' + tt("subject realm", "You are a subject") + " of the " + esc(F.pn[ov]) + ". " + rich("You pay them " + trib + " a year (" + Math.round(k[2] * 100) + " in a hundred of what your treasury takes in), declare no wars of your own, and are called into theirs. Whoever attacks you meets them too.") + '</div><div class="decs answers">' + warBtn('data-throw="' + ov + '"', !F.wars.some(w => w.mine), "Throw off the " + F.pn[ov], "", [["you are free at once and pay no more tribute", 1], ["you are at war with the " + F.pn[ov] + " from that day", 0]]) + "</div>"
      : '<div class="muted">' + tt("subject realm", "Your subject") + ": the " + esc(F.pn[sub]) + ". " + rich("It pays you " + trib + " a year, is called into your wars, and whoever attacks it meets you too. It may throw you off once its arms are " + Math.round(k[4] * 100) + " in a hundred of yours.") + "</div>").join("");
  }
  // Alarm: which owning neighbours fear the example a commune sets, how far, and what it makes them do.
  function alarmLine(s) {
    const al = (F.near || []).filter(n => n[5] >= 0.05).sort((a, b) => b[5] - a[5]); if (!al.length || s.mode !== 2) return "";
    const k = F.alarmk || [0.5, 0.05, 2, 0.7, 0.5], top = al[0][5];
    return '<div class="muted">' + tt("alarm", "Alarm") + ': <b style="color:var(--' + (top >= 0.5 ? "red" : "yellow") + '-t)">' + esc(al.map(n => "the " + F.pn[n[0]] + " " + pct(n[5])).join(", ")) + "</b>. " + rich("Your working people live on " + F.living.toFixed(2) + " a head; theirs on " + al.map(n => n[6].toFixed(2)).join(", ") + ". As far as they are alarmed they arm (up to " + Math.round(k[1] * 100) + " in a hundred of what they make), trade with you less (up to " + Math.round(k[3] * 100) + " in a hundred), are readier to declare war on you, and come into each other's wars against you.") + "</div>";
  }
  // A province under your flag that keeps another order (item 167, after Crusader Kings'
  // conversion): set to remaking it after yours, at a cost each week, as slowly as its old
  // rulers are organised to hold on.
  // Item 377, Raven's test B (4 Dec): a lords' treasury takes in a few a month and remaking costs
  // 20, so it ran dry in months and stalled with no word anywhere. Say so before and while it runs.
  // Since 0.89 a week of it costs half of what the treasury takes in (F.remkc: [a week now, the
  // share]), so one remaking never drains a treasury that takes anything in; two take it all.
  function yearIn() { const B = F.book; if (!B) return null; const v = BOOK_IN.reduce((a, i) => a + (B[0][i] || 0), 0); return B[0].every(x => Math.abs(x) < 0.5) ? null : v; }
  const remkWeek = () => { const c = F.remkc; return Array.isArray(c) ? c[0] : 0.1; }, amt = v => v < 10 ? v.toFixed(1) : String(Math.round(v));
  function remakeDrain(cost, n) {
    const inc = yearIn(), net = cost * 4 * n - (inc || 0) / 12, t = F.seat ? F.seat.funds : 0;
    // (no year closed yet: the floor until one does, which no treasury notices)
    if (inc == null) return [];
    if (net <= 0) return [["your treasury took in " + Math.round(inc) + " last year, enough to carry it", 1]];
    const mo = Math.max(0, Math.floor(t / net));
    return [["your treasury took in " + Math.round(inc) + " last year: it runs dry in " + (mo < 1 ? "under a month" : "about " + mo + (mo === 1 ? " month" : " months")) + ", and the remaking stalls", 0]];
  }
  function remakeRow(i, s) {
    if (s[14] || !started || !F.seat || F.seat.over || s[1] !== F.seat.polity) return "";
    const k = (F.remk || []).find(x => x[0] === i); if (!k) return "";
    const [, done, pace, paid, open] = k, cost = remkWeek(), yrs = Math.max(1, Math.ceil((1 - Math.max(0, done)) / Math.max(pace, 0.01)));
    const half = yearIn() == null ? amt(cost * 4) + " a month until your first year's books close, then half of what your treasury takes in" : "half of what your treasury takes in, now " + amt(cost * 4) + " a month";
    const help = "This province flies your flag but keeps " + ORDERS[s[0]] + ": you do not govern it. Remaking it puts it under " + ORDERS[F.seat.mode] + ": new rulers, new classes, the old ones broken. From then it is yours to govern. It costs " + half + ". It goes as slowly as the old rulers there are organised to resist.";
    if (done >= 0) return '<div class="muted" style="margin-top:0.4em">' + tt("remaking", "Remaking") + " it after your order: <b>" + Math.round(done * 100) + "%</b>" + (paid ? ", about " + yrs + (yrs === 1 ? " year" : " years") + " to go" : "") + (paid ? "" : ' · <b style="color:var(--red-t)">stopped: your treasury cannot pay this week\'s ' + amt(cost) + "</b>") + '</div><div class="gbar" style="width:100%"><i style="width:' + Math.round(done * 100) + '%;background:var(--yellow)"></i></div><div class="row" style="margin-top:0.3em"><button data-unremake="' + i + '">Stop remaking it</button></div>';
    return '<div class="muted" style="margin-top:0.4em">' + rich("It flies your flag but keeps " + ORDERS[s[0]] + ": you do not govern it.") + qm("Remaking a province", help) + '</div><div class="decs answers">' + warBtn('data-remake="' + i + '"', !!open, "Remake it after your order", "", [["it passes to " + ORDERS[F.seat.mode] + " in about " + yrs + (yrs === 1 ? " year" : " years") + ", and you govern it from then", 1], [half + ", while it goes on", 0], ...remakeDrain(cost, 1), ["its old rulers are broken, and a new order starts lean", 0]]) + "</div>";
  }
  document.addEventListener("click", e => {
    const r = e.target.closest("[data-remake]"); if (r && !r.disabled) { const i = +r.dataset.remake; if (X.remake(i)) { toast("You have set to remaking <b>" + esc(world.regions[i].name) + "</b> after your order.", "ok"); pull(); render(); } return; }
    const u = e.target.closest("[data-unremake]"); if (u) { const i = +u.dataset.unremake; if (X.stop_remake(i)) { toast("You have stopped remaking <b>" + esc(world.regions[i].name) + "</b>. What was done is lost.", "ok"); pull(); render(); } }
  });
  function foreignRow(q, yours) {
    if (yours || !started || !F.seat || F.seat.over || q === F.seat.polity) return "";
    const b = declareBtn(q), n = (F.near || []).find(n => n[0] === q), al = n && F.seat.mode === 2 && n[5] >= 0.05 ? '<small class="muted">' + tt("alarm", "Alarmed") + " by your realm: <b>" + pct(n[5]) + "</b>. " + rich("Its working people live on " + n[6].toFixed(2) + " a head, yours on " + F.living.toFixed(2) + ".") + "</small>" : "";
    return al + '<div class="row" style="margin-top:0.4em;align-items:center;gap:0.5em;flex-wrap:wrap">' + (b || '<small class="muted">No land border with your realm: you cannot declare war on it.</small>') + "</div>";
  }
  function warHTML(s) {
    let h = "<div><h3>" + tt("war", "War and peace") + "</h3>";
    const mine = F.wars.map((w, i) => [w, i]).filter(([w]) => w.mine);
    const inf = infamyOf(s.polity), lo = leagueOdds(inf);
    // (item 554: the three figures as tiles and the reading as a badge, in place of a sentence)
    if (inf >= 0.05) h += '<div class="stats tiles"><div><small>' + tt("infamy", "infamy") + '</small><b class="fig">' + inf.toFixed(1) + "</b></div><div><small>a neighbour joins, each year at war</small><b class=\"fig\"" + (lo > 0 ? ' style="color:var(--red-t)"' : "") + ">" + Math.round(lo * 100) + " in 100</b></div><div><small>fades in 20 years by</small><b class=\"fig\">1</b></div></div>" + '<div class="rbadges"><span class="rbadge" style="--c:var(--' + (lo > 0 ? "red" : "yellow") + ')">' + (lo > 0 ? "your neighbours fear you" : "the neighbours stir at " + (F.league || [2])[0]) + "</span></div>";
    h += alarmLine(s) + subjectLines(s);
    for (const [from, to, until, yearly] of F.dues || []) h += '<div class="muted">' + rich(from === s.polity ? "Reparations: you pay the " + F.pn[to] + " " + yearly + " a year until year " + until + "." : "Reparations: the " + F.pn[from] + " pays you " + yearly + " a year until year " + until + ", as far as its treasury goes.") + "</div>";
    if (F.mobil && F.mobil[6]) h += leversHTML(mine.length > 0);
    else if (mine.length && F.mobil) h += '<div class="muted">' + rich("Called up: " + pct(F.mobil[2]) + ". At the call-up you set, " + underArms() + " of every hundred working hands are under arms and make nothing, and the army buys arms worth " + Math.round(F.mobil[1] * 100 * callStep()) + " in a hundred of what the realm makes. Soldiers' pay: " + Math.round(F.mobil[3]) + " a year for each war" + (F.mobil[6] && F.mobil[5] ? ", paid by a class." : ", paid by the treasury.")) + "</div>";
    // (item 563) in peace, what the army stands at and what a war would cost, as tiles
    if (!mine.length && F.mobil && F.mobil[6]) { const mb = F.mobil, pay = Math.round(mb[3]), yrs = pay > 0 ? s.treasury / pay : 99;
      h += '<div class="stats tiles four"><div><small>' + tt("call-up", "under arms") + '</small><b class="fig">' + pct(mb[2] * mb[0]) + '</b></div><div><small>soldiers\' pay, a war a year</small><b class="fig">' + pay + '</b></div><div><small>the treasury carries one for</small><b class="fig' + (yrs < 2 ? " bad" : "") + '">' + (yrs >= 10 ? "10 years and more" : yrs < 1 ? "under a year" : Math.round(yrs) + (Math.round(yrs) === 1 ? " year" : " years")) + '</b></div><div><small>' + tt("will to fight", "years of war still carried") + '</small><b class="fig' + (F.weary >= 2 ? " bad" : "") + '">' + (F.weary || 0).toFixed(1) + "</b></div></div>"; }
    mine.forEach(([w, wi]) => { h += warCard(w, wi, s); });
    if (!mine.length && F.weary >= 0.1) h += '<div class="muted">' + rich("Your realm still carries " + F.weary.toFixed(1) + " years of war: a new one would start with " + Math.round(Math.min(60, 6 * F.weary)) + " off its will to fight" + (F.weary >= 2 ? ", and there would be no rally" : "") + ".") + qm("Will to fight", WILL_HELP) + "</div>";
    const peaceful = F.near.filter(n => !n[3]);
    if (peaceful.length) h += '<div class="laws">' + peaceful.map(([q, mode, ratio, , until]) => {
      const bound = until > F.y;
      const odds = ratio < 0.6 ? "much weaker than you" : ratio < 0.9 ? "weaker than you" : ratio < 1.15 ? "about your strength" : ratio < 1.8 ? "stronger than you" : "much stronger than you";
      const fear = leagueOdds(infamyOf(q)), busy = F.wars.find(w => !w.mine && w.a.concat(w.b).includes(q));
      const more = (fear > 0 ? " · " + tt("infamy", "feared") + ": its neighbours may join a war against it" : "") + (busy ? " · at war with the " + esc(F.pn[(busy.a.includes(q) ? busy.b : busy.a)[0]]) : "");
      return '<div class="law" style="display:flex;justify-content:space-between;align-items:center;gap:0.4em 0.5em;flex-wrap:wrap"><span style="flex:1 1 11em;min-width:0"><span class="chip" style="background:' + MODE_WORD[mode] + '">' + OUTSIDE[mode] + '</span> <b class="nm">' + esc(F.pn[q]) + '</b> <span class="rbadge" style="--c:var(--' + (ratio < 0.9 ? "green" : ratio < 1.15 ? "yellow" : "red") + ')" title="' + odds + '">' + odds.replace(" than you", "").replace("about your strength", "your match") + "</span>" + (more ? '<br><small class="muted">' + more.replace(/^ · /, "") + "</small>" : "") + "</span>" + declareBtn(q) + besideCommune(q) + "</div>";
    }).join("") + "</div>";
    else if (!mine.length) h += '<div class="muted">You have no neighbours by land.</div>';
    const far = F.wars.filter(w => !w.mine);
    if (far.length) h += "<div><h3>Wars elsewhere" + qm("Wars elsewhere", "Every ruler fights by the rule you do: they declare, pay their soldiers, carry their weariness, write letters and give in. A realm at war is busy and its treasury is draining.") + '</h3><div class="warsfar">' + far.map(w => '<div><span><b class="nm">' + w.a.map(p => esc(F.pn[p])).join(", ") + '</b> <small class="muted">against</small> <b class="nm">' + w.b.map(p => esc(F.pn[p])).join(", ") + '</b></span><span><small class="muted">since ' + w.since + '</small> <span class="rbadge" style="--c:var(--' + (Math.abs(w.score) > 0.15 ? "orange" : "dim") + ')">' + (Math.abs(w.score) > 0.15 ? esc(F.pn[(w.score > 0 ? w.a : w.b)[0]]) + " is " + (Math.abs(w.score) > 0.5 ? "breaking through" : "winning") : "stalemate") + "</span></span></div>").join("") + "</div></div>";
    return h + "</div>";
  }
  // What the player does about a war, from the War page or from the war's window. True when something was done.
  function warClick(e) {
    const enemy = wi => { const w = F.wars[wi]; return w ? (w.mine > 0 ? w.b : w.a)[0] : -1; };
    // (item 994: data-demand here and data-deal on the Market page. While both were data-deal, this took every press on an opening for a demand, and the opening's own button did nothing)
    const dc = e.target.closest("[data-demand]");
    if (dc) { const [g, b] = dc.dataset.demand.split(",").map(Number); if (dealSel.give !== !!g) { dealSel.give = !!g; dealSel.bits = 0; } dealSel.bits = nextBits(dealSel.bits, b); renderRealm(); return true; }
    const th = e.target.closest("[data-throw]");
    if (th) { if (!th.disabled && X.throw_off()) { toast("<b>You have thrown off the " + esc(F.pn[+th.dataset.throw] || "overlord") + ".</b> You pay no more tribute, and you are at war with them.", "ok"); pull(); render(); } return true; }
    const pp = e.target.closest("[data-propose]");
    if (pp) {
      if (!pp.disabled) {
        const w = +pp.dataset.propose, q = enemy(w), said = pp.querySelector("span").textContent;
        if (X.propose_peace(w, dealSel.bits | (dealSel.give ? 8 : 0))) { dealSel = { key: "", give: false, bits: 0 }; toast("<b>Peace with the " + esc(F.pn[q] || "enemy") + ".</b> " + esc(said.replace(/^[^:]*: /, "Terms: ")) + ".", "ok"); pull(); render(); }
      }
      return true;
    }
    const pc = e.target.closest("[data-peace]");
    if (pc) { if (!pc.disabled) { const [w, t] = pc.dataset.peace.split(",").map(Number); if (X.make_peace(w, t)) { pull(); render(); } } return true; }
    const bk = e.target.closest("[data-back]");
    if (bk) { if (X.back_down(+bk.dataset.back)) { toast("<b>You backed down.</b> No shot was fired.", "ok"); pull(); render(); } return true; }
    const cu = e.target.closest("[data-callup]");
    if (cu) { X.set_call(+cu.dataset.callup); pull(); render(); return true; }
    const py = e.target.closest("[data-pays]");
    if (py) { X.set_pays(+py.dataset.pays); pull(); render(); return true; }
    const pl = e.target.closest("[data-plan]");
    if (pl) { const [w, k] = pl.dataset.plan.split(",").map(Number); if (X.set_war_plan(w, k)) { pull(); render(); } return true; }
    const cl = e.target.closest("[data-call]");
    if (cl) { if (!cl.disabled) { const [w, q] = cl.dataset.call.split(",").map(Number); if (X.call_ally(w, q)) { pull(); render(); } } return true; }
    const of = e.target.closest("[data-offer]");
    if (of) {
      const [w, yes] = of.dataset.offer.split(",").map(Number), q = enemy(w), price = !yes && F.wars[w] && F.wars[w].offer && F.wars[w].offer[0] < 2 && F.weary >= 2;
      if (X.answer_offer(w, yes)) {
        if (!yes && q >= 0) { beat("war:" + q, "You sent the " + F.pn[q] + "'s offer back.", {}); toast("<b>Sent back.</b> The war goes on." + (price ? " " + fxHTML(["unrest +3"]) : ""), price ? "warn" : "ok"); }
        pull(); render();
      }
      return true;
    }
    return false;
  }

  // (for the page tests: how many graves the map holds, and how many months each war's road has)
  // ---------- how a war ended (item 517) ----------
  // Raven, 17 Dec 2026, after a long play: "war conclusions go by in a flash, sometimes leaving
  // me confused how it even concluded." Thesis: a peace is a line in the chronicle and a change on
  // the map. Counter: at the fast speeds a year is under a second, the line is one of dozens, and
  // only a side whose will gave out ever stopped the clock, and then only if no war had stopped it
  // in five years. Synthesis: every war of the seat's that ends stops the clock on a card that
  // leads with what was settled and the figures the war stood at when it ended (the front, each
  // side's will, the months and the dead, and the land that changed hands), with the chronicle's
  // own sentence under them. The figures are the last the page read while the war was on.
  const warsMine = () => !F || !F.seat || F.seat.over ? [] : (F.wars || []).filter(w => w.mine && w.sup && w.dead).map(w => {
    const them = w.mine > 0 ? w.b : w.a, us = w.mine > 0 ? w.a : w.b;
    return { key: w.since + ":" + w.a[0] + ":" + w.b[0], since: w.since, a: w.a, b: w.b, foe: them[0], name: F.pn[them[0]], led: us[0] === F.seat.polity ? "" : F.pn[us[0]],
      crisis: w.crisis > 0, score: w.score * w.mine, will: [w.sup[0][0], w.sup[1][0]], dead: w.dead.slice(0, 2), age: w.age, y: F.y };
  });
  // who signed: the player's own hand at the table is remembered until the war is seen to be over
  let signedBy = null;
  for (const k of ["make_peace", "propose_peace", "answer_offer"]) {
    const f = X[k]; if (!f) continue;
    X[k] = (...a) => { const r = f(...a); if (r && (k !== "answer_offer" || a[1])) { signedBy = k === "answer_offer" ? "took" : "put"; setTimeout(warEndNow, 0); } return r; };
  }
  // the wars told of that are no longer fought; `realmWas` is the realm's land when last told.
  // Land is counted by whose realm it lies in (item 538): a region taken from a realm of another
  // order is not yet ruled as the player's own, and the card said nothing was taken.
  function warEnds(warsWas, realmWas) {
    if (!F.seat || F.seat.over) return null;
    const on = new Set(warsMine().map(w => w.key)), w = (warsWas || []).find(x => !x.crisis && !on.has(x.key));
    if (!w) return null;
    const now = landNow();
    const won = [...now].filter(i => !realmWas.has(i)), lost = [...realmWas].filter(i => !now.has(i));
    // the chronicle's line for it: the newest that names the other realm and tells of an end
    const ev = events.slice(-600).reverse().find(e => e[0] >= w.y && (e[2] === 21 || (e[2] === 20 && /gave in\.|went home\.|being no more\./.test(e[3]))) && e[3].includes(w.name));
    // (a side that gives in is told in a line of its own, before the peace that follows it: the
    // card reads both, or a won war reads as a peace with nothing in it, item 534)
    const fell = events.slice(-600).reverse().find(e => e[0] >= w.y && e[2] === 20 && /gave in\.|went home\./.test(e[3]) && e[3].includes(w.name));
    // (and what the chronicle said of either camp while it ended: a front that turned, a realm that is no more)
    const me = F.pn[F.seat.polity], near = events.slice(-600).filter(e => e[0] >= w.y && e[2] === 20 && (e[3].includes(w.name) || e[3].includes(me))).map(e => e[3]).join(" ");
    const by = signedBy || (/being no more\./.test(near) || !F.r.some(r => r[1] === w.foe) ? "gone" : /regiments of the .* turned|has turned: its soldiers/.test(near) ? (new RegExp("(regiments|front) of the " + me.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).test(near) ? "turned" : "theirs turned") : null);
    signedBy = null;
    return { w, won, lost, ev, by, fell };
  }
  function warEndCard(end) {
    const { w, won, lost, ev } = end, text = ev ? strip(ev[3]).replace(/^Year \d+: /, "") : "";
    const me = F.pn[F.seat.polity], gaveIn = end.fell ? strip(end.fell[3]).replace(/^Year \d+: /, "") : text;
    const gave = /gave in\./.test(gaveIn) ? (gaveIn.startsWith("The " + me) ? -1 : 1) : 0, both = /went home\./.test(gaveIn);
    // (terms laid on one side say who won where no land moved: an order put in, a humbling, a subject, an opened land, reparations)
    const laid = who => text.split(/(?<=\.) /).slice(1).some(t => t.startsWith("The " + who + " ") && /^The .*? (must live under|was humbled before|became a subject of|must open its land|pays the) /.test(t));
    const theirs = laid(w.name), mine = laid(me);
    const names = ix => ix.map(i => world.regions[i].name).join(", ");
    const taker = text.includes("The " + w.name + " was annexed whole by the ") ? text.split("The " + w.name + " was annexed whole by the ")[1].split(".")[0] : "";
    const out = won.length && !lost.length ? ["Won", "good"] : lost.length && !won.length ? ["Lost", "bad"] : gave > 0 ? ["Won", "good"] : gave < 0 ? ["Lost", "bad"] : theirs && !mine ? ["Won", "good"] : mine && !theirs ? ["Lost", "bad"]
      // (item 1033: beside an overlord who annexed them whole, the card said no land had changed hands)
      : taker ? ["Annexed by the " + taker, ""] : ["No land changed hands", ""];
    const how = both ? "Neither side could carry it further" : gave > 0 ? "Their will to fight gave out" : gave < 0 ? "Your will to fight gave out" : end.by === "took" ? "You took their offer" : end.by === "put" ? "They signed your terms" : end.by === "gone" ? "Their realm is no more" : end.by === "turned" ? "Your front turned on its officers" : end.by === "theirs turned" ? "Their front turned on its officers" : end.by === "reign" ? "A new hand on your seat ends its wars" : w.led ? "Signed by the " + w.led + ", who led your side" : "Signed at the table";
    const months = Math.max(1, Math.round(w.age * 12)), n0 = x => Math.round(x).toLocaleString();
    const row = (k, v, tone) => "<div><span>" + k + '</span><b class="' + (tone || "") + '">' + v + "</b></div>";
    // what the peace carries beyond the fighting: the chronicle's sentences after its first
    const terms = text.split(/(?<=\.) /).slice(1);
    const h = '<div class="warend"><h3>Year ' + (F.y + 1) + "</h3><h2>" + esc("Peace with the " + w.name) + "</h2>" +
      '<div class="stats"><span class="badge ' + out[1] + '">' + esc(out[0]) + '</span><span class="badge">' + esc(how) + "</span></div>" +
      '<div class="live">' +
      (won.length ? row("Taken", '<span class="ins">' + esc(names(won)) + "</span>", "good") : "") + (lost.length ? row("Given up", '<span class="ins">' + esc(names(lost)) + "</span>", "bad") : "") +
      row(tt("war", "The front") + " when it ended", signed(w.score * 100) + (w.score > 0.005 ? ", your way" : w.score < -0.005 ? ", their way" : ""), w.score > 0.005 ? "good" : w.score < -0.005 ? "bad" : "") +
      row(tt("will to fight", "Will to fight") + ", yours", n0(w.will[0]), w.will[0] <= w.will[1] ? "bad" : "") + row("Will to fight, theirs", n0(w.will[1]), w.will[1] < w.will[0] ? "good" : "") +
      row("Lasted", months + (months === 1 ? " month" : " months")) +
      row(tt("dead at the front", "Dead") + ", yours", n0(w.dead[0]), w.dead[0] >= 1 ? "bad" : "") + row("Dead, theirs", n0(w.dead[1])) +
      "</div>" + roadHTML(w) +
      (terms.length ? '<div><h3>The terms</h3><ul class="plain">' + terms.map(t => "<li>" + rich(t) + "</li>").join("") + "</ul></div>" : "") +
      (text ? '<details class="more"><summary>the chronicle</summary><div>' + rich(text.split(/(?<=\.) /)[0]) + "</div></details>" : "") +
      runupHTML(["war:" + w.foe], -1) +
      '<div class="row"><button id="tolev">Open the War page</button><button id="goon2" aria-pressed="true">Carry on</button></div></div>';
    const c = $("card"); c.hidden = false; c.classList.remove("start"); c.innerHTML = h;
    $("tolev").onclick = () => { c.hidden = true; subSel.realm = "war"; showTab("realm"); };
    $("goon2").onclick = () => { c.hidden = true; play(); };
    plogNote("WAR ENDED " + w.name + ": " + out[0] + ", " + how);
  }
  // a peace the player signed is shown as soon as it is signed, with the clock stopped
  function warEndNow() {
    if (!SEEN || !F || !F.seat) return;
    const end = warEnds(SEEN.wars, SEEN.land); if (!end) return;
    SEEN = snapSeen(); pause(); subSel.realm = "war"; if (tab === "realm") render(); warEndCard(end);
  }
  // ?bench: the war's end card for an end a test states (who, what land, the chronicle's lines),
  // so the card's reading is tested apart from any one world's wars (tools/page/firstgames.js, warend.js)
  if (BENCH) BENCH.warEndCard = end => warEndCard(end);
  window.__strata.graves = () => graves.length;
  window.__strata.roads = () => [...ROADS.values()].map(r => r.length);
