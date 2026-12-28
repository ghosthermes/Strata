  // ---------- the reign in view (items 812, 814, 817 and 818) ----------
  // From the director's pass of 23 Dec 2026: five reigns played from the first press to the fall.
  // At speed 5 a year is under two seconds and three letters stand on the screen at once, so what
  // a player lives through is the stops and whatever stays in view between them. Three things
  // were missing there: what the reign is for (its aims lived in one figure's tooltip), a memory
  // (a question came back word for word 21 years after its answer), and quiet (forty letters in
  // eight years said the same two movements had struck and faded again).
  //
  // Thesis: tell the player more. Counter: Ghosthermes, 29 Nov, "devolved into a series of crises
  // warning popups", and 5 Dec, "players hate unrewarding reading". Synthesis: nothing here stops
  // the clock and nothing here is new prose. The agenda is three or four rows of figures the
  // engine already reports, on the right edge, as Victoria 3 pins its journal; a question says
  // in one line what was answered before; and letters that repeat are counted into one line of
  // the year's card. Show only: the engine is not asked for anything it does not already send.
  const REIGN = { fold: { rank: 0, league: 0, built: 0, moved: 0 }, struck: {}, ranked: {}, built: {}, builtY: -1, bill: undefined, y: -1, n: { folded: 0, said: 0 } };
  const REIGN_AGAIN = 8;     // years before the same movement's strike, or the same good's rank, is a letter again
  const REIGN_CHANGE = 0.25; // a figure has changed "most" when it moved a quarter, or ten points, since the reign began

  // (817) A letter that says again what the outliner already shows is counted, not sent. Kept as
  // letters: omens, looking back, crises, wars and peaces, changes of order, warnings, questions,
  // a first place taken or lost, a movement's first strike in eight years.
  function reignQuiet(html, tone) {
    if (!started || !F || !F.seat || F.seat.over) return false;
    if (F.y < REIGN.y) { REIGN.struck = {}; REIGN.ranked = {}; REIGN.bill = undefined; REIGN.act = null; REIGN.turned = ""; }
    REIGN.y = F.y;
    const t = String(html).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(), f = REIGN.fold;
    const fold = k => { f[k]++; REIGN.n.folded++; REIGN.n[k] = (REIGN.n[k] || 0) + 1; return true; };
    let m;
    if ((m = /^Standing · (\S+)/.exec(t))) {
      const first = /\b1st in the world\b|\bDown to 2nd\b/.test(t), was = REIGN.ranked[m[1]];
      if (!first || (was !== undefined && F.y - was < REIGN_AGAIN)) return fold("rank");
      REIGN.ranked[m[1]] = F.y; return false;
    }
    if (/formed a league to see|closed ranks to keep/.test(t)) return fold("league");
    if (/^A cause · /.test(t)) {
      if ((m = /The (.+?) called a strike/.exec(t))) { const was = REIGN.struck[m[1]]; REIGN.struck[m[1]] = F.y; return was !== undefined && F.y - was < REIGN_AGAIN ? fold("moved") : false; }
      if (/ founded the | faded in | took up the | got what it asked for |The strike of .+ is over| has died\b|^A cause · .*Word of the .+ reached /.test(t)) return fold("moved");
    }
    if (tone === "ok" && / finished in /.test(t)) {
      if (REIGN.builtY !== F.y) { REIGN.builtY = F.y; REIGN.built = {}; }
      if (REIGN.built[t]) return fold("built");
      REIGN.built[t] = 1; return false;
    }
    return false;
  }
  // what was counted, as one line of the year's card; asking for it empties the count
  function reignYearLine() {
    const f = REIGN.fold, n = (k, one, many) => f[k] ? [f[k] + " " + (f[k] === 1 ? one : many)] : [];
    const bits = [...n("moved", "turn among the movements", "turns among the movements"), ...n("league", "league formed", "leagues formed"), ...n("rank", "place changed on the world market", "places changed on the world market"), ...n("built", "more building level finished", "more building levels finished")];
    const total = f.rank + f.league + f.built + f.moved;
    REIGN.fold = { rank: 0, league: 0, built: 0, moved: 0 };
    reignActStep();
    const turned = REIGN.turned ? '<p class="rec turn">¶ ' + rich(REIGN.turned) + "</p>" : ""; REIGN.turned = "";
    // (one letter counted is most often the one the card already quotes)
    return turned + (total > 1 ? '<p class="rec also">' + rich("Also: " + bits.join(", ") + ".") + "</p>" : "");
  }

  // (814) what a question was answered with the last time it was asked
  const REIGN_SAID = /\. You chose: |settled without you: /;   // (the run-up leaves these to the line below it)
  function reignAsked(p) {
    const t = p && threads["dil:" + p.title + "/" + p.region]; if (!t) return null;
    const got = [];
    for (const b of t.beats) {
      if (b[0] >= F.y) continue;
      const m = /You chose: (.*)\.$/.exec(b[2]), u = !m && /settled without you: (.*)\.$/.exec(b[2]);
      if (m) got.push([b[0], m[1], true]); else if (u) got.push([b[0], u[1], false]);
    }
    return got.length ? got : null;
  }
  function reignAskedHTML(p) {
    const g = reignAsked(p); if (!g) return "";
    const [y, a, mine] = g[g.length - 1];
    return '<div class="asked"><b>Asked before</b> ' + rich((g.length > 1 ? g.length + " times, last in year " : "in year ") + y + ". " + (mine ? "You chose: " : "It was settled without you: ")) + "<b>" + esc(a) + "</b>.</div>";
  }
  function reignAskedTag(p, k) {
    const g = reignAsked(p); if (!g) return "";
    const [y, a] = g[g.length - 1], label = String(p.options[k][0]).replace(/\.$/, "");
    return a.toLowerCase() === label.toLowerCase() ? " · your answer in year " + y : "";
  }

  // (812) the agenda: what this reign is reaching for, what stands nearest its limit, what is
  // gathering, and what has changed most since the reign began
  function reignAgendaHTML() {
    const s = F.seat, T = realmTotals(), rows = [], n0 = x => Math.round(x).toLocaleString();
    const row = (attr, name, fig, frac, col, title) => "<button type=\"button\" " + attr + ' title="' + esc(title) + '"><span class="ins">' + esc(name) + '</span><b class="fig">' + esc(fig) + "</b>" + (frac === null ? "" : '<i class="agbar"><u style="width:' + Math.round(Math.max(0, Math.min(1, frac)) * 100) + "%;background:" + col + '"></u></i>') + "</button>";
    const reign = s.reigns[s.reigns.length - 1], years = reign ? Math.max(0, nowYear() - reign[1]) : 0;
    // the aim: the next one of the reign's programme (821), and the choice while it is open
    const G = s.prog;
    if (G && G[1] && G[0] < 0) rows.push(row('data-progopen="" class="due"', "Take a programme", "until " + (reign[1] + 1) + " closes", null, "", "The ruling class may take one of three programmes for this reign. A programme sets the reign's three aims, eases one thing and holds one lever. Left alone, the reign is scored on its goal number."));
    if (G && G[3][0][2] > 0) {
      const k = G[3].findIndex(a => a[3] < 0), A = s.aims, nm = A ? A.names : ["a good reign", "a great reign", "an age of its own"], worth = A ? A.worth : [15, 30, 60];
      if (k >= 0) { const a = G[3][k]; rows.push(row("data-progopen", cap1(nm[k]), n0(a[1]) + " of " + n0(a[2]), a[1] / Math.max(1e-9, a[2]), C("yellow"), "The next aim of this reign: " + a[0] + ". Reaching it adds " + worth[k] + " to your legacy." + (G[0] <= 0 ? " An aim for your goal number does not count in a year that closes with unrest at a half or over." : ""))); }
      else rows.push(row("data-progopen", "Every aim reached", "3 of 3", 1, C("yellow"), "All three aims of this reign are reached."));
    } else if (!(G && G[1] && G[0] < 0)) rows.push(row('data-go="overview"', "Aims are set when the year turns", "", null, "", "The aims of a reign are set from what it was handed, when its first year turns."));
    // the limit
    const c = (F.risks || []).find(x => x[0] === s.region);
    if (c) {
      // (the core strip's reading of the realm, so the strip and the agenda name one contradiction
      // alike: its pick past the mark, and under it the hottest of the three that can end an order)
      const top = c[6].slice().sort((a, b) => b[1] - a[1])[0], core = window.strataCore, read = core && core.read(F.r.map((r, i) => r[14] ? i : -1).filter(i => i >= 0));
      const k = !read ? -1 : read.pick >= 0 ? read.pick : [1, 2, 3].reduce((a, b) => read.t[b] > read.t[a] ? b : a, 1);
      const name = k >= 0 ? core.layers()[k] : top && top[0], at = Math.min(1, k >= 0 ? read.t[k] : top ? top[1] : 0);
      const level = Math.max(riskLevel(c), at >= 1 ? 2 : at >= 0.8 ? 1 : 0), col = [C("green"), C("orange"), C("red")][level];
      if (name) rows.push(row('data-ev="strain:' + c[0] + '"', name, pct(at), at, col, "Nearest its limit: " + name + ", at " + pct(at) + "." + (k >= 0 && top ? " In the seat's own region: " + top[0] + ", at " + pct(Math.min(1, top[1])) + "." : "") + (c[9] && at < 1 ? " Heading for its limit: " + c[9] + ", in about two years at this pace." : "") + " Press for what can be done."));
    }
    // what is gathering
    const open = Object.values(threads).filter(t => t.open && !/^strain:/.test(t.key) && F.y - t.y <= 12 && (t.reg < 0 || (F.r[t.reg] && F.r[t.reg][14]) || /^war:/.test(t.key))).sort((a, b) => b.y - a.y)[0];
    if (open) { const b = open.beats[open.beats.length - 1]; rows.push(row('data-ev="' + esc(open.key) + '"', open.title, "Y " + b[0], null, "", strip(b[2]))); }
    // what has changed most since the reign began
    if (reign && reign[4] && years >= 5) {
      const a = reign[4], rel = (now, was) => was > 0 ? now / was - 1 : 0;
      const cand = [["People", rel(T.pop, a[1]), false, "classes"], ["Tools a head", rel(T.tools, a[2]), false, "build"], ["Want", T.hunger - a[3], true, "overview"], ["Unrest", T.unrest - a[4], true, "overview"]]
        .map(x => [...x, Math.abs(x[1]) * (x[2] ? 2.5 : 1)]).sort((p, q) => q[4] - p[4])[0];
      if (cand[4] >= REIGN_CHANGE) { const v = Math.round(cand[1] * 100), sign = v > 0 ? "+" : "−"; rows.push(row('data-go="' + cand[3] + '"', cand[0] + " this reign", sign + Math.abs(v) + (cand[2] ? " pt" : "%"), null, "", cand[0] + " since this reign began in year " + reign[1] + ": " + sign + Math.abs(v) + (cand[2] ? " points" : "%") + ". Of the realm's figures, the one that has moved most.")); }
    }
    const act = REIGN.act, cyc = act ? reignCycle() : 0;
    return '<section><button type="button" class="ph" data-go="overview"' + (act ? ' title="' + esc("This stretch of the reign, since year " + act.since + ". " + act.why) + '"' : "") + ">" + (act ? esc(act.name) + (cyc > 1 ? ' <small>cycle ' + cyc + "</small>" : "") : "The reign") + '<b class="fig">year ' + (years + 1) + "</b></button>" + rows.join("") + "</section>";
  }
  $("pane-realm").addEventListener("click", e => { if (e.target.closest("[data-progopen]")) reignProgCard(); });
  function reignEl() {
    let el = $("agenda"); if (el) return el;
    const pins = $("pins"); if (!pins) return null;
    el = document.createElement("div"); el.id = "agenda"; el.className = "pins agenda"; el.dataset.tut = "agenda"; el.hidden = true;
    pins.parentNode.insertBefore(el, pins);
    el.onclick = e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.progopen !== undefined) reignProgCard();
      else if (b.dataset.ev) eventCard(b.dataset.ev);
      else if (b.dataset.go) { subSel.realm = b.dataset.go; showTab("realm"); }
    };
    return el;
  }
  // drawn with the pins: the agenda, and the letter a bill is owed when it leaves the table (818)
  function reignDraw() {
    const el = reignEl(); if (!el) return;
    const s = F && F.seat;
    if (!started || !s || s.over) { if (!el.hidden) el.hidden = true; REIGN.bill = undefined; return; }
    const law = s.bill ? s.bill.law : null;
    if (REIGN.bill !== undefined && REIGN.bill !== null && law !== REIGN.bill) {
      const l = s.laws.find(x => x[0] === REIGN.bill), said = l ? events.slice(-40).filter(e => e[2] === 19 && F.y - e[0] <= 1 && e[3].includes(l[1])).map(e => e[3]).join(" ") : "";
      if (l && (REIGN.rep ? l[7] : !l[7]) && !/ was withdrawn at /.test(said)) {
        const txt = "The " + (REIGN.rep ? "repeal of the " : "") + l[1] + " has left the table without passing. What was spent on it is gone." + (REIGN.sides || "");
        REIGN.n.said++;
        beat("bill:" + l[0], txt, { title: l[1], reg: s.region, go: "laws", close: true });
        toast('<span class="bh" style="color:var(--orange-t)">A bill is lost</span>' + rich(txt), "legend", "orange", () => { subSel.realm = "laws"; showTab("realm"); });
      }
    }
    reignActStep();
    // (item 1160) a law that passed was told only by the law list: say so, with who carried it and what it holds
    if (REIGN.bill !== undefined && REIGN.bill !== null && law !== REIGN.bill) {
      const l = s.laws.find(x => x[0] === REIGN.bill);
      if (l && (REIGN.rep ? !l[7] : l[7])) {
        const holds = REIGN.rep ? "" : bindWords(s, l[8]).join("; ");
        toast('<span class="bh" style="color:var(--green-t)">' + (REIGN.rep ? "A law is repealed" : "A law has passed") + "</span>" + rich("The " + l[1] + (REIGN.rep ? " is no longer in force." : " is in force.") + (holds ? " It now holds " + holds + "." : "") + (REIGN.sides || "")), "legend", "green", () => { subSel.realm = "laws"; showTab("realm"); });
      }
    }
    if (s.bill) REIGN.sides = billSides(s);
    REIGN.bill = law; REIGN.rep = !!(s.bill && s.bill.repeal);
    const h = reignAgendaHTML();
    if (el.dataset.h !== h) { el.dataset.h = h; el.innerHTML = h; }
    if (el.hidden) el.hidden = false;
    // (818) over a page that fills the map, what wants an answer stays in view
    document.body.classList.toggle("outneeds", !$("waiting").hidden || !!$("alerts").querySelector("[data-alert]"));
  }
  window.__strata.reign = () => ({ ...REIGN.n, fold: { ...REIGN.fold }, bill: REIGN.bill, turns: Object.keys(threads).filter(k => /^reign:/.test(k)).flatMap(k => threads[k].beats.map(b => b[2])), act: REIGN.act ? REIGN.act.name : null, head: $("agenda") && $("agenda").querySelector(".ph") ? $("agenda").querySelector(".ph").innerText.replace(/\s+/g, " ").trim() : "", agenda: $("agenda") ? [...$("agenda").querySelectorAll("button:not(.ph)")].map(b => b.innerText.replace(/\s+/g, " ").trim()) : [] });
  // ---------- acts (items 813 and 819) ----------
  // A reign of forty years read as one stretch: nothing said the boom had become the squeeze
  // until the crisis came as a letter. An act is the engine's own reading of the seat, given a
  // name by its order: whether the order is settling in or clearing its books, how near the
  // sharpest contradiction stands, and which of the three it is. It is read once a year, stands
  // in the agenda's head, and its change is one sentence of the year's card. It stops nothing.
  const REIGN_ACTS = [
    { calm: "Quiet years", tense: ["Lean years", "Lean years", "Villages stir"], settle: "A new charter", after: "Mending" },
    { calm: "Boom", tense: ["Glut", "Squeeze", "Struggle"], settle: "A new order", after: "Reckoning" },
    { calm: "Steady years", tense: ["Scarcity", "Scarcity", "Caste"], settle: "Founding", after: "Mending", war: "Encirclement" },
    { calm: "The plan", tense: ["Strain", "Strain", "Strain"], settle: "Emergency", after: "Mending" }];
  function reignActNow() {
    const s = F.seat, A = REIGN_ACTS[s.mode], c = (F.risks || []).find(x => x[0] === s.region); if (!A || !c) return null;
    const [, near, , , , grace, feeds, settling, tri, ahead] = c, level = riskLevel(c);
    let k = 0; for (let i = 1; i < feeds.length; i++) if (feeds[i][1] > feeds[k][1]) k = i;
    const top = feeds[k], why = top ? cap1(top[0]) + ": " + pct(Math.min(1, top[1])) + (tri ? " of its limit" + (ahead && near < 0.8 ? ", and heading there." : ".") : ".") : "";
    if (A.war && warsMine().length) return { name: A.war, why: "At war." };
    if (level === 2) return { name: "Crisis", why };
    if (grace > 0) return { name: settling ? A.settle : A.after, why: settling ? "The order is settling in." : "The last crisis is clearing." };
    if (level === 1 || near >= 0.6) return { name: A.tense[tri ? Math.min(2, k) : 0], why };
    return { name: A.calm, why: "" };
  }
  // read when the year turns; a change is written into the story and kept for the year's card
  function reignActStep() {
    const s = F && F.seat; if (!s || s.over || !started) return;
    const reign = s.reigns[s.reigns.length - 1], id = reign ? reign[1] + ":" + s.mode : "";
    if (REIGN.act && REIGN.act.id === id && REIGN.act.y === F.y) return;
    const now = reignActNow(); if (!now) return;
    const was = REIGN.act && REIGN.act.id === id ? REIGN.act : null;
    REIGN.act = { id, y: F.y, name: now.name, since: was && was.name === now.name ? was.since : F.y, why: now.why };
    if (was && was.name !== now.name) {
      REIGN.turned = now.name + " follows " + was.name.toLowerCase() + (now.why ? ". " + now.why : ".");
      beat("reign:" + id, REIGN.turned, { title: "The reign", reg: s.region, go: "overview" });
    }
  }
  // (capital's crises come round: which one this is, counted from the chronicle)
  function reignCycle() {
    const s = F.seat, reign = s.reigns[s.reigns.length - 1]; if (s.mode !== 1 || !reign) return 0;
    return 1 + events.filter(e => e[2] === 10 && e[1] === s.region && e[0] >= reign[1]).length;
  }
  // ---------- the verdict and the accession (items 815 and 816) ----------
  // A reign ended on a table of sixteen rows, and a change of order on one sentence. Victoria 3
  // ends on figures in a few tiles. So: a reign's summary leads with six figures and what the
  // reign did, the table folds under them, and the card that ends a reign says who rules now.
  // the programmes by order, as the engine names them (programme.rs), for reigns that are over
  const REIGN_PROG = [["The granary", "The charter", "The sword"], ["The works", "The settlement", "The flag"], ["The commons", "The assemblies", "The International"], ["The plan", "The thaw", "The bureaus"], ["The granary", "The charter", "The sword"]];
  const REIGN_WHO = ["The lords", "Capital", "The councils", "The Directorate", "No one"];
  // what a reign did, from the story's own beats: answers given, bills lost, wars, breaks
  function reignDeeds(r) {
    const from = r[1], to = r[2] < 0 ? F.y : r[2], out = [];
    for (const t of Object.values(threads)) {
      const kind = /^dil:/.test(t.key) ? 1 : /^bill:/.test(t.key) ? 1 : /^war:/.test(t.key) ? 3 : /^strain:/.test(t.key) ? 2 : 0;
      if (!kind) continue;
      for (const b of t.beats) if (b[0] >= from && b[0] <= to && !b[3] && !/You gave no answer| has eased\.$/.test(b[2])) out.push([b[0], b[1], b[2], kind]);
    }
    // (a crisis that came twice is told once, by its last coming)
    const last = {}; for (const x of out) if (!last[x[2]] || x[0] > last[x[2]][0]) last[x[2]] = x;
    out.length = 0; out.push(...Object.values(last));
    // the weightiest four, told in the order they happened
    return out.sort((a, b) => b[3] - a[3] || b[0] - a[0]).slice(0, 4).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  }
  function reignVerdictHTML(r, d) {
    const [, , , , a, b, , , , , aims, account, toll] = r, tile = (name, fig, tone, title) => '<span class="vtile' + (tone ? " " + tone : "") + '" title="' + esc(title) + '"><small>' + esc(name) + '</small><b class="fig">' + fig + "</b></span>";
    const rel = (x, y) => x > 0 ? Math.round((y / x - 1) * 100) : 0, pt = (x, y) => Math.round((y - x) * 100), sg = v => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v);
    const years = d.rows[0][1], pe = rel(a[1], b[1]), wa = pt(a[3], b[3]), un = pt(a[4], b[4]), leg = account - toll;
    const tiles = tile("Years", years, "", "How long this reign has stood.") +
      tile(REIGN_PROG[r[0]] && r[14] >= 0 ? REIGN_PROG[r[0]][r[14]] : "Aims", aims + " of 3", aims >= 2 ? "up" : "", r[14] >= 0 ? "The aims of the programme this reign took that were reached." : "The aims of the reign that were reached. It took no programme and was scored on its goal number.") +
      tile("People", sg(pe) + "%", pe > 0 ? "up" : pe < 0 ? "dn" : "", "People in the realm, from " + Math.round(a[1]).toLocaleString() + " to " + Math.round(b[1]).toLocaleString() + ".") +
      tile("Want", sg(wa) + " pt", wa < 0 ? "up" : wa > 0 ? "dn" : "", "Working people in want, from " + pct(a[3]) + " to " + pct(b[3]) + ".") +
      tile("Unrest", sg(un) + " pt", un < 0 ? "up" : un > 0 ? "dn" : "", "Unrest, from " + pct(a[4]) + " to " + pct(b[4]) + ".") +
      tile("Legacy", signed(leg), leg > 0 ? "up" : leg < 0 ? "dn" : "", "The rulers' account, " + Math.round(account).toLocaleString() + ", less the toll on the ruled, " + Math.round(toll).toLocaleString() + ".");
    const deeds = reignDeeds(r);
    return '<div class="vtiles">' + tiles + "</div>" + (deeds.length ? '<div class="runup deeds">' + deeds.map(x => "<div><b>Y " + x[0] + "</b> " + rich(x[2]) + "</div>").join("") + "</div>" : "");
  }
  // (816) who rules now, on the card that ends a reign
  function reignAccessionHTML(s) {
    const m = s.mode;
    return '<div class="accession" style="--o:' + (MODE_COL[m] || C("gray")) + '"><h3>' + esc(REIGN_WHO[m] + (m === 0 || m === 2 ? " now rule" : " now rules")) + '</h3><div class="vtiles"><span class="vtile"><small>You are</small><b>' + esc(F.pn[s.polity]) + '</b></span><span class="vtile"><small>Your goal</small><b>' + esc(SLOGANS[m] || s.line) + '</b></span><span class="vtile"><small>Aims</small><b>' + "by its programme" + "</b></span></div>" + (s.lineHelp ? '<div class="muted">' + rich(s.lineHelp) + "</div>" : "") + reignProgHTML(s) + "</div>";
  }
  // (811) the line of reigns: the seat's reigns as one column: a band a reign, as deep as its years, in its order's ink
  function reignLineHTML(s) {
    const rs = s.reigns.map(r => [r, reignData(r)]).filter(x => x[1]); if (rs.length < 2) return "";
    const span = r => Math.max(1, (r[2] < 0 ? F.y : r[2]) - r[1]), most = Math.max(...rs.map(x => span(x[0])));
    return '<div class="reignline" title="The reigns of this seat, the oldest at the bottom. A band is as deep as its reign was long.">' + rs.slice().reverse().map(([r, d]) =>
      '<div class="band" style="--o:' + (MODE_COL[r[0]] || C("gray")) + ";--d:" + (0.35 + 0.65 * span(r) / most).toFixed(2) + '"><span>' + esc(REIGN_WHO[r[0]]) + "</span><small>" + rich("year " + r[1] + (r[2] < 0 ? " to now" : " to " + r[2])) + (d.fresh ? "" : " · " + esc(d.name)) + '</small><b class="fig">' + (d.fresh ? "" : signed(r[11] - r[12])) + "</b></div>").join("") + "</div>";
  }

  // ---------- programmes (821) ----------
  // Three tiles: the aims as figures first, what is eased in green, what is held in red, one
  // line of the ruling class's own words under them.
  const REIGN_EASE = [["Works cost 20% less", "The treasury pays four fifths of the price of works and of building."], ["Bills move 25% faster", "A bill that is moving forward moves a quarter faster."], ["2 crises in 5 pass by", "Two in five of the crises that would land on the realm do not."]];
  function reignProgHTML(s) {
    const G = s.prog; if (!G) return "";
    const open = !!G[1], took = G[0];
    if (!open && took < 0) return "";
    const tile = (p, k) => {
      const on = took === k, e = REIGN_EASE[p[3]] || ["", ""];
      return "<button type=\"button\" class=\"prog" + (on ? " on" : "") + "\" data-prog=\"" + k + "\"" + (open ? "" : " disabled") + "><h4>" + esc(p[0]) + (on ? " <small>taken</small>" : "") + "</h4>" +
        "<ol>" + p[2].map(a => "<li><b class=\"fig\">" + esc(a) + "</b></li>").join("") + "</ol>" +
        "<span class=\"badge\" style=\"--b:var(--green)\" title=\"" + esc(e[1]) + "\">" + esc(e[0]) + "</span>" +
        "<span class=\"badge\" style=\"--b:var(--red)\" title=\"" + esc("While the programme lasts, " + p[4] + " is held at its usual step on this side.") + "\">" + esc(p[4] + (p[5] ? " cannot pass Usual" : " cannot go under Usual")) + "</span>" +
        "<em>" + esc(p[1]) + "</em></button>";
    };
    return "<div class=\"progs\"><h3>The programme of the reign</h3><div class=\"progrow\">" + G[2].map(tile).join("") + "</div><small class=\"dim\">" + (open ? (took < 0 ? "None taken: the reign is scored on its goal number and nothing is eased or held. " : "") + "It may be changed until " + esc(String((s.reigns[s.reigns.length - 1] || [0, 0])[1] + 1)) + " closes." : "Taken for the reign.") + "</small></div>";
  }
  function reignProgCard() {
    if (!F || !F.seat || !F.seat.prog) return;
    pause();
    $("card").hidden = false;
    $("card").classList.remove("title");
    $("card").innerHTML = "<div>" + reignProgHTML(F.seat) + reignAimsHTML(F.seat) + "<div class=\"row\"><button type=\"button\" id=\"progshut\">Close</button></div></div>";
    $("progshut").onclick = () => { $("card").hidden = true; };
  }
  // the reign's three aims with where each stands
  function reignAimsHTML(s) {
    const G = s.prog; if (!G || !(G[3][0][2] > 0)) return "";
    const n0 = x => Math.round(x).toLocaleString();
    return "<div class=\"vtiles\">" + G[3].map(a => "<span class=\"vtile" + (a[3] >= 0 ? " up" : "") + "\" title=\"" + esc(a[0]) + "\"><small>" + esc(a[0]) + "</small><b>" + (a[3] >= 0 ? "year " + a[3] : n0(a[1]) + " of " + n0(a[2])) + "</b></span>").join("") + "</div>";
  }
  document.addEventListener("click", e => {
    const b = e.target.closest && e.target.closest("[data-prog]"); if (!b || b.disabled) return;
    if (programmeOrder(+b.dataset.prog)) { pull(); const box = b.closest(".progs"); if (box) box.outerHTML = reignProgHTML(F.seat); render(); }
  });

  // (for the page test: a letter offered, the year's line, a question as it would be asked, a beat written)
  window.__strata.reignTest = { ended: () => reignCard(), line: () => reignLineHTML(F.seat), prog: () => reignProgHTML(F.seat), progCard: () => reignProgCard(), quiet: (h, t) => reignQuiet(h, t), yearLine: () => reignYearLine(), asked: p => reignAskedHTML(p) + "|" + p.options.map((o, k) => reignAskedTag(p, k)).join("|"), beat: (k, t, o) => { beat(k, t, o); return threads[k].beats.length; }, deeds: k => reignDeeds(F.seat.reigns[k]), lastAct: () => { const k = lastActStage(); pull(); render(); return k; }, actWas: n => { if (REIGN.act) REIGN.act.name = n; }, sum: k => reignSum(F.seat.reigns[k]), accession: () => reignAccessionHTML(F.seat), toast: (h, t) => { const n = $("toasts").children.length; toast(h, t); return $("toasts").children.length - n; } };
