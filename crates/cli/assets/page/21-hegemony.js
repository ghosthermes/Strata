  // ---------- the superstructure, slice 1 (item 429): the hegemony read ----------
  // Thesis (Victoria 3, Crusader Kings 3): legitimacy is one figure in the corner. Counter
  // (Gramsci): rule is consent armoured by coercion, and a single figure hides whose consent is
  // missing and over which laws. Synthesis: badges first (hegemony, the hour, an organic
  // crisis), then one bar per class showing how much of its reading goes through the ruling
  // creed and how far its own creed agrees on the laws in force, then the laws' fit and
  // compliance; since slice 3 (item 431) what hegemony collects and what force costs. Read once
  // a year (rule 388: an open page holds still).
  const HEG = { key: "", all: [], one: {} };
  function hegAll() {
    if (!F) return [];
    const key = F.y + "|" + (F.seat ? F.seat.polity : -1);
    if (key !== HEG.key) { HEG.key = key; HEG.one = {}; X.hegemony_json(-1); const j = JSON.parse(outText()); HEG.all = Array.isArray(j) ? j : []; }
    return HEG.all;
  }
  function hegOf(r) {
    hegAll();
    if (!(r in HEG.one)) { X.hegemony_json(r); HEG.one[r] = JSON.parse(outText()); }
    return HEG.one[r];
  }
  const HOUR = [["settled", "green", "No crisis is near and tools and people are at work. Temples, newspapers and other speech change little right now."], ["stirring", "yellow", "Tools and people stand idle, or a crisis is more than halfway to starting. Temples, newspapers and other speech change more than usual."], ["open", "red", "Many tools and people stand idle, or a crisis is close. Temples, newspapers and other speech count the most now, for you and for your opponents."]];
  const hegCol = h => h >= 0.6 ? "green" : h >= ORGANIC_H ? "yellow" : "red";
  const ORGANIC_H = 0.35;
  // the map's Hegemony view: each seat stained in the colour of the order its ruled read
  // toward, as strongly as they withhold consent; orange where the old cannot rule and the new
  // cannot be born
  function hegStain(r) {
    const h = hegAll()[r];
    if (!h || h[1] === null) return [C("faint"), 0.06];
    if (h[4]) return [C("orange"), 0.95];   // (item 978: red is the communal order's here)
    return [h[6] !== null ? MODE_COL[h[6]] : MODE_COL[F.r[r][0]], Math.min(1, 0.06 + 1.1 * (1 - h[0]))];
  }
  function hegemonyHTML(r) {
    const j = r >= 0 && F.r[r] ? hegOf(r) : null; if (!j || j.ruling === null) return "";
    const hr = HOUR[j.band], rul = creedName(j.ruling);
    const why = j.fetter >= j.risk ? (j.fetter > 0.005 ? "tools and people standing idle, " + pct(j.fetter) + " of the limit" : "") : "a crisis " + pct(j.risk) + " of the way from halfway to breaking";
    let h = "<div><h3>Hegemony of " + esc(world.regions[r].name) + qm("Hegemony", "How many of the people you rule accept your rule. When it is high you collect more of your income, soldiers and police cost less, and laws are obeyed. People accept your rule when they do not see clearly who gains from their work, or when your laws suit what they believe. Under " + Math.round(ORGANIC_H * 100) + "%, with no other creed holding half of them, the region is in an organic crisis.") + "</h3>";
    h += '<div class="badges">' + badge("hegemony " + pct(j.h), hegCol(j.h), "Consent of the ruled to " + rul + ", by people") +
      badge("the hour: " + hr[0], hr[1], hr[2] + (why ? " Raised by " + why + "." : "")) +
      (j.collect !== undefined ? badge("collects " + pct(j.collect), j.collect < 0.9 ? "orange" : "", "Of the tribute, tax and levies owed here, the share in fact handed over. What is withheld where nobody consents stays with the ruled") : "") +
      (j.force !== undefined ? badge("force costs " + pct(j.force), j.force > 1.2 ? "red" : j.force < 0.9 ? "aqua" : "", "What soldiers and police cost here. 100% is the usual price, where three in five people accept your rule. It rises when fewer do") : "") +
      (j.organic ? badge("organic crisis", "red", "Hegemony under " + Math.round(ORGANIC_H * 100) + "% and no rival creed holds the reading of half the ruled: the old cannot rule and the new cannot be born") : "") +
      (j.drift ? badge(pct(j.drift[0]) + " of the workers hold " + creedName(j.drift[1]), "purple", "The skilled drift: where the trades worked here ask more skill than the order's usual, the premium they are paid draws that share of the working class to the creed of whoever pays it. Their stance on every bill is that creed's") : "") +
      (j.rc !== null ? badge(creedName(j.rc) + " reads for " + pct(j.rival), "aqua", "The largest share of the ruled reading the world through a creed other than the ruling one") : "") + "</div>";
    // the balance of forces counted (item 459): each class outside the rulers by its people,
    // those who consent in the class's tone, those who withhold it faded
    const pop = F.r[r] ? F.r[r][2] : 0;
    if (pop > 0) h += cfRows(j.classes.slice().sort((a, b) => ROLE_OF[a[0]] - ROLE_OF[b[0]] || b[1] - a[1]).map(([k, share, , , consent]) => cfClass(k, share * pop, { tail: share * pop * (1 - consent), what: "people", title: cap1(CLASSES[k]) + ": " + cfNum(share * pop * consent) + " consent, " + cfNum(share * pop * (1 - consent)) + " withhold it" })), { note: "Bright: they consent. Faded: they do not." });
    h += '<div class="consent">' + j.classes.slice().sort((a, b) => b[1] - a[1]).map(c => {
      const [k, share, own, agree, consent, creed, against] = c, through = 1 - own, ok = own * agree, no = own * (1 - agree);
      const lawNames = against.map(l => (j.laws.find(x => x[0] === l) || [, , , ""])[3]).filter(Boolean);
      const tip = creed === j.ruling ? cap1(CLASSES[k]) + " hold the ruling creed: full consent" : "Reads " + pct(through) + " through " + rul + " and " + pct(own) + " through " + creedName(creed) + ", which agrees on the laws in force " + pct(agree) + (lawNames.length ? ". Apart on " + lawNames.join(", ") : "");
      return '<div class="strow" title="' + esc(tip) + '"><span>' + esc(cap1(CLASSES[k])) + " <small>" + (share < 0.005 ? "under 1%" : pct(share)) + "</small></span><b>" + pct(consent) + '</b><span class="lean" style="flex:1">' +
        (creed === j.ruling ? '<i style="flex:1;background:var(--class-0)"></i>' : '<i style="flex:' + through.toFixed(3) + ';background:var(--class-0)"></i><i style="flex:' + ok.toFixed(3) + ';background:var(--class-1)"></i><i style="flex:' + no.toFixed(3) + ';background:var(--class-3)"></i>') + "</span></div>";
    }).join("") + "</div>";
    h += apparatusHTML(r, j);
    h += drivesHTML(r, j);
    h += doctrineHTML(r, j);
    if (j.laws.length) h += "<small>" + rich("Backing for each law in force") + "</small>" + j.laws.map(l => '<div class="strow"><span>' + esc(l[3]) + "</span><b>" + pct(l[2]) + "</b><span>" + tt("compliance", "compliance") + " · fit " + pct(l[1]) + (l[4] < 0.995 ? " · offices leave undone " + pct(1 - l[4]) : "") + "</span></div>").join("");
    return h + "</div>";
  }
  // What censorship and the institutions do, in figures (item 1100). Thesis: a line of prose on
  // each says what it is for. Counter (an itch player, 26 Dec 2026: "mention the Line, but provide
  // no info on what it actually does"): prose about a lever is not what the lever does. Synthesis:
  // the engine works out this region's year under each setting, and with one more level of each
  // institution, on the formulas the year itself runs on, and the page shows the difference.
  const pts1 = x => { const v = Math.round(x * 1000) / 10; return (v > 0 ? "+" : v < 0 ? "−" : "±") + Math.abs(v).toFixed(1); };
  function lineHTML(line, ls) {
    const plain = [
      "Little news gets out and your propaganda is at its strongest.",
      "Some news is held back and your propaganda is stronger.",
      "The usual amount of news and propaganda.",
      "More news gets out and your propaganda is weaker.",
      "All the news gets out and you spread no propaganda."];
    const now = ls && ls[line];
    return '<div class="lvnote">Censorship' + qm("Censorship", ["How strictly you control what people may read and hear. It changes how much news reaches them and how strong your propaganda is, in your whole realm.",
      "Both of these move clarity: how plainly people see who gains from their work. When clarity falls, more people accept your rule and unrest is lower. When it rises, they blame you for what they lack.",
      "Under the councils clarity also helps you: it stops the officials from becoming a privileged group."]) + "</div>" +
      '<div class="row"><span class="lineset">' + [0, 1, 2, 3, 4].map(v => '<button data-line="' + v + '" aria-pressed="' + (v === line) + '" title="' + esc(plain[v] + (ls ? " News " + pct(ls[v][0]) + " of the usual, propaganda " + pct(ls[v][1]) + " of the usual." : "")) + '">' + APP_LINES[v] + (ls ? "<small>" + (v === line ? "now" : "clarity " + pts1(ls[v][2])) + "</small>" : "") + "</button>").join("") + "</span></div>" +
      (now ? '<div class="badges">' + badge("news " + pct(now[0]) + " of usual", now[0] < 1 ? "orange" : now[0] > 1 ? "green" : "", "How much news reaches people under this setting") + badge("propaganda " + pct(now[1]) + " of usual", now[1] > 1 ? "orange" : now[1] < 1 ? "green" : "", "How strongly your creed is spread under this setting") + "</div>" : "") +
      '<small class="muted">' + rich("Less clarity means more people accept your rule.") + "</small>";
  }
  function levelBadges([clar, org, unity, rest, take, force]) {
    const b = [], add = (x, name, good, tip) => { if (Math.abs(x) >= 0.0005) b.push(badge(name + " " + pts1(x) + (tip ? " a year" : "%"), good === null ? "" : (x > 0) === good ? "aqua" : "orange", tip || "")); };
    add(clar, "clarity", null, "Points a year. Clarity is how plainly the people you rule see who gains from their work. When it falls, more of them accept your rule");
    add(org, "organisation", null, "Points a year. How well the people you rule are organised to act together, for or against you");
    add(unity, "rulers' unity", null, "Points a year. How closely the people who govern act together");
    add(take, "income collected", true, ""); add(force, "cost of soldiers and police", false, ""); add(-rest, "output", true, "");
    return b.join("");
  }
  // The apparatuses (item 430): where ideology is made, built, staffed and run in a line.
  // Badges for the intellectuals first (held, the most the income can feed, how far they staff
  // what stands, the state's line), on the realm's page the line's five settings (the lever
  // shape: two each way and the customary middle), then a row a kind: its level here and a
  // raise button where the realm is yours.
  function apparatusHTML(r, j) {
    if (!j.app || !j.intel) return "";
    const [n, ceil, posts, staffed, paid, target, line, cr] = j.intel, mine = F.r[r] && F.r[r][14], seat = F.seat && F.seat.region === r;
    const top = cr.map((x, k) => [x, k]).sort((a, b) => b[0] - a[0])[0];
    let h = '<div class="badges">' + badge("intellectuals " + n.toFixed(1) + " of " + ceil.toFixed(1), n > ceil ? "red" : "aqua", "Held now, of the most a year's income can feed (half of it at " + KEEP_POST + " a post)") +
      badge("staffed " + pct(staffed), staffed >= 0.999 ? "green" : staffed >= 0.5 ? "yellow" : "red", posts + " posts stand in the realm's apparatuses; a level unstaffed does nothing. New staff are hired at the turn of the year") +
      (!paid ? badge("unpaid", "red", "Their keep was not paid last year: a sixth leave") : "") +
      (top && top[0] < 0.999 ? badge(pct(top[0]) + " " + creedName(top[1]), "purple", "The creeds the realm's intellectuals hold. Those of an older order keep teaching its creed until they retire, a twenty-fifth a year") : "") +
      badge("censorship: " + APP_LINES[line], ["red", "orange", "yellow", "aqua", "green"][line], "How strictly you control what people may read and hear") + "</div>";
    if (seat && mine) h += lineHTML(line, j.lines);
    h += j.app.map(([lv, can, cost], k) => {
      const [name, help] = j.an[k];
      const raise = mine && can ? '<button data-raise="' + r + ":" + k + '"' + (F.seat && F.seat.treasury < cost ? " disabled" : "") + ">Raise · " + cost + "</button>" : "";
      if (!lv && !raise) return "";
      const does = (lv < 3 || mine) && j.does ? levelBadges(j.does[k]) : "";
      return '<div class="strow" title="' + esc(help) + '"><span>' + esc(name) + "</span><b>" + "▮".repeat(lv) + "▯".repeat(3 - lv) + "</b><span>" + raise + "</span></div>" + (does ? '<div class="badges does"><span class="muted">one more level:</span> ' + does + "</div>" : "");
    }).join("");
    // what others own here (item 433): their line is their own, the owner's creed named
    h += (j.held || []).map(([owner, k, lv, cr]) => '<div class="strow other" title="' + esc("Owned by " + owner + ", who pay the staff and decide what is said. Your censorship setting does not reach it. The laws on the press, on faith and on association decide who may own one.") + '"><span>' + esc(j.an[k][0]) + " <small>" + esc(owner) + "</small></span><b>" + "▮".repeat(lv) + "▯".repeat(3 - lv) + "</b><span>" + badge(creedName(cr), "purple", "The creed it preaches") + "</span></div>").join("");
    return h;
  }
  // The drives (item 433), in the Decisions shape: a row each, what it runs through, its years,
  // the posts it holds and its cost; a button where the realm can begin it, else why not.
  function drivesHTML(r, j) {
    const seat = F.seat && F.seat.region === r && F.r[r] && F.r[r][14];
    if (!j.drives || !seat) return "";
    const rows = j.drives.map(([name, help, through, years, posts, cost, why, until], k) => {
      if (why === "not under this order") return "";
      const act = until >= 0 ? badge("runs to " + until, "aqua", "Running: it holds " + posts + " posts until the end of " + until) : why ? "<small>" + esc(why) + "</small>" : '<button data-drive="' + k + '"' + (F.seat.treasury < cost ? ' disabled title="Your treasury is too low."' : "") + ">Begin · " + cost + "</button>";
      return '<div class="strow" title="' + esc(help + " Runs through the " + ((j.an && j.an[through]) ? j.an[through][0] : "apparatus") + ". It works only in regions that have one, and more strongly the higher its level") + '"><span>' + esc(name) + " <small>" + years + " years · " + posts + " posts</small></span><span>" + act + "</span></div>";
    }).join("");
    return rows ? "<h3>Drives" + qm("Drives", "Campaigns that run for a few years. Each costs money once, keeps some of your intellectuals busy, and works only where the institution it runs through stands.") + "</h3>" + rows : "";
  }
  // The doctrine (item 432): the ruling creed as its congresses have amended it. Badges first
  // (drift toward the schism line, whether a congress may sit), then a row a law the order knows,
  // its stance as a bar (the creed's own mark beside it where amended, the core locked), and on
  // the seat's page, when a congress may sit, a step each way on each law; up to two are carried
  // to the congress. Read once a year with the rest (rule 388).
  const CONG = { pick: [] };
  function doctrineHTML(r, j) {
    const d = j.doc, seat = F.seat && F.seat.region === r && F.r[r] && F.r[r][14];
    if (!d || !seat) return "";
    const [cr, drift, open, split, schisms, last, ls] = d;
    let h = "<h3>Doctrine of " + esc(creedName(cr)) + qm("Doctrine", "The ruling creed as your congresses have amended it. Every " + 5 + " years (or at once in an organic crisis, or after a change of order) a congress may move its stance on up to two laws by a half or a whole step. A creed that speaks for the ruled wins their consent; each step away from what the ruling class believes costs that class's approval for ten years, and past two whole steps of drift its faithful split away and read the laws by the creed as it was.") + "</h3>";
    h += '<div class="badges">' + badge("drift " + drift.toFixed(2) + " of 2", drift > 1.5 ? "red" : drift > 0.8 ? "orange" : "", "Steps taken away from the creed since the last split. Past two whole steps the faithful split away") +
      (open ? badge("a congress may sit", "aqua", "Choose up to two steps below, then call it") : badge("next congress " + (last + 5), "", "One sits every five years, or at once in an organic crisis")) +
      (split ? badge("the faithful split away", "red", "The ruling class reads the laws by the creed as it was before your amendments") : "") +
      (schisms > 1 ? badge(schisms + " schisms", "purple", "Times the creed has split") : "") + "</div>";
    // (item 1149: the laws in force come first, with any amended or picked; the rest is a list to open.
    // The steps say which way they go, so "\u22121" is not left to be read as a figure.)
    const inForce = new Set(j.laws.map(x => x[0])), ahead = ([l, base, now]) => inForce.has(l) || Math.abs(now - base) > 0.001 || CONG.pick.some(x => x[0] === l);
    const row = ([l, base, now, core, name]) => {
      const p = CONG.pick.find(x => x[0] === l), q = p ? p[1] : 0, bar = v => '<i style="flex:' + ((v + 1) / 2).toFixed(3) + ';background:var(--class-1)"></i><i style="flex:' + ((1 - v) / 2).toFixed(3) + ';background:var(--class-3)"></i>';
      const steps = open ? [-2, -1, 1, 2].map(s => '<button data-amend="' + l + ":" + s + '" aria-pressed="' + (q === s) + '"' + (core && s * base < 0 ? " disabled" : "") + ' title="' + (Math.abs(s) === 2 ? "A whole step " : "Half a step ") + (s > 0 ? "for" : "against") + ' this law">' + (s > 0 ? "+" : "\u2212") + (Math.abs(s) === 2 ? "1" : "\u00bd") + "</button>").join("") : "";
      return '<div class="strow" title="' + esc((core ? "Core law: cannot be amended against the order. " : "") + "From 1 against to 1 for. The creed said " + (base < 0 ? Math.abs(base).toFixed(2) + " against" : base.toFixed(2) + " for") + ", now " + (now < 0 ? Math.abs(now).toFixed(2) + " against" : now.toFixed(2) + " for")) + '"><span>' + esc(name) + (core ? " <small>core</small>" : "") + "</span><b><small class=\"w\">" + (now < -0.05 ? "against" : now > 0.05 ? "for" : "neutral") + "</small> " + Math.abs(now).toFixed(2) + (Math.abs(now - base) > 0.001 ? " <small>was " + (base < 0 ? "\u2212" : "") + Math.abs(base).toFixed(2) + "</small>" : "") + '</b><span class="lean" style="flex:1">' + bar(now) + "</span>" + (steps ? '<span class="lineset amend">' + steps + "</span>" : "") + "</div>";
    }, first = ls.filter(ahead), rest = ls.filter(x => !ahead(x));
    h += first.map(row).join("") + (rest.length ? '<details class="rread" data-dk="docrest"' + (first.length ? "" : " open") + "><summary><span>Laws not in force · " + rest.length + "</span></summary><div>" + rest.map(row).join("") + "</div></details>" : "");
    if (open) h += '<div class="row"><button data-congress="1"' + (CONG.pick.length ? "" : " disabled") + ">Call the congress" + (CONG.pick.length ? " \u00b7 " + CONG.pick.length + " amendment" + (CONG.pick.length > 1 ? "s" : "") : "") + "</button></div>";
    return h;
  }
  const APP_LINES = ["Censored", "Guided", "Customary", "Lenient", "Open"], KEEP_POST = 3;
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-raise],[data-line],[data-amend],[data-congress],[data-drive]"); if (!b || !started) return;
    // (item 994: the world is read again after each order here, as after every other: while it was not, the treasury on the page was the one before the last order, and a drive or a post it could no longer pay for stood open and did nothing when pressed)
    if (b.dataset.drive) { if (X.start_drive(+b.dataset.drive)) { HEG.key = ""; pull(); render(); } return; }
    if (b.dataset.amend) {
      const [l, q] = b.dataset.amend.split(":").map(Number), at = CONG.pick.findIndex(x => x[0] === l);
      if (at >= 0 && CONG.pick[at][1] === q) CONG.pick.splice(at, 1);
      else if (at >= 0) CONG.pick[at][1] = q;
      else { CONG.pick.push([l, q]); if (CONG.pick.length > 2) CONG.pick.shift(); }
      render(); return;
    }
    if (b.dataset.congress) {
      const [a, z] = [CONG.pick[0] || [-1, 0], CONG.pick[1] || [-1, 0]];
      if (X.call_congress(a[0], a[1], z[0], z[1])) { CONG.pick = []; HEG.key = ""; pull(); render(); }
      return;
    }
    if (b.dataset.raise) { const [r, k] = b.dataset.raise.split(":").map(Number); if (X.raise_apparatus(r, k)) { HEG.key = ""; orderDue = true; pull(); render(); } }
    else if (X.set_line(+b.dataset.line)) { HEG.key = ""; pull(); render(); }
  });
  // ?bench: the read as the page holds it, for tools/page/hegemony.js
  if (BENCH) BENCH.hegemony = r => { if (r === undefined) r = F.seat ? F.seat.region : 0; const all = hegAll(), j = hegOf(r); return { r, all: all.length, j, html: hegemonyHTML(r), stain: hegStain(r) }; };
