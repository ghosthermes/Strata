  // ---------- glossary: every term explains itself on hover (tap on a phone), and terms inside an explanation open their own ----------
  // the terms and their words live in text/glossary.txt; qm and the goods add more at run time
  const G = {};
  for (const [k, e] of Object.entries(TEXT.glossary)) G[k] = [e.title, ...e.text];
  const ALIAS = { "war goals": "war goal", "regime change": "change of order", "subject realms": "subject realm", "overlord": "subject realm", "bound to the soil": "bound villages", "rotors": "rotor", "laws": "law", "bill": "law", "principal": "principal contradiction", "dilemmas": "dilemma", "reigns": "reign", "the cadre": "cadre", "strip": "class strips", "districts": "district", "polities": "polity", "organization": "organisation", "the realm": "realm", "your realm": "realm", "goal number": "line", "unions": "union", "militias": "militia", "encircled": "encirclement", "ringed": "encirclement", "blockaded": "blockade", "weariness": "war-weariness", "war weariness": "war-weariness", "mode": "mode of production", "modes of production": "mode of production", "aims": "aim", "means of production": "tools", "tools a head": "tools", "seats": "seat", "exploited": "the exploited", "the banks": "bank law", "bank runs": "bank run", "countertendency": "countertendencies", "the ring": "encirclement", "the trusts": "a few houses" };
  // ("capital" also names a realm's chief region, and "seat" a place in a bloc, so these are put where they
  // are meant, never found in a sentence)
  const NOAUTO = ["line", "capital", "seat", "seats", "the hour", "order-tributary", "order-capitalist", "order-communal", "order-collapsed"];
  // each order's own entry (item 481), by the engine's number for it: put on the chips and the map's key
  const MODE_TT = ["order-tributary", "order-capitalist", "order-communal", "the directorate", "order-collapsed"];
  const TERMS = Object.keys(G).filter(k => !NOAUTO.includes(k)).concat(Object.keys(ALIAS).filter(a => !NOAUTO.includes(a) && !["principal", "strip", "mode"].includes(a))).sort((a, b) => b.length - a.length);
  // (item 970: "take" is the realm's income only where it is a noun. "They take hold as the days
  // pass", in the first box a new player reads, opened "Who hands over the take".)
  const TERM_ONLY = { take: "(?<=(?:\\bthe|\\byour|['\u2019]s|\\beasier) )take" };
  const TERM_RE = new RegExp("\\b(" + TERMS.map(t => TERM_ONLY[t] || t.replace(/[-]/g, "\\-")).join("|") + ")\\b", "gi");
  const keyOf = w => { const l = w.toLowerCase(); return G[l] ? l : ALIAS[l]; };
  const tt = (key, label) => '<span class="tt" data-t="' + key + '" tabindex="0">' + bionic(label) + "</span>";
  // THE FIGURE RULE (Raven, 6 Dec 2026, 5:48 PM PT: "a consistent distinction between flavor text
  // and its embedded modular deterministic stats or influenced phrases, perhaps by color coding or
  // bolding"; item 419). Thesis: the words around a number are the game's voice and the number is
  // the engine's, so the eye should tell them apart at once, everywhere. Counter: marking by hand
  // at each of the hundreds of places a sentence is built misses some, and two surfaces that mark
  // differently teach nothing. Synthesis: the one function every sentence passes through marks
  // them: every figure (a number, signed, with its % or pt) in the ledger face, bold, in the
  // figure ink; every name the world made (its regions, its realms, the laws on your books) in
  // the name ink. The prose keeps the book face and the body's colour. Glossary terms keep their
  // dotted rule.
  // (a number, signed, with its % or pt; or an effect's bare sign, "clarity +")
  const FIG_RE = /((?:[+\u2212]|-(?=\d))?\d[\d,]*(?:\.\d+)?(?:\s?%| pt\b)?|(?<=\s)[+\u2212](?=[,.;:)]|\s|$))/;
  // The world's names: its regions, its realms, the laws on your books and the people it has
  // named so far. Thousands by a late game, so they are found word by word in a set (a name is a
  // run of up to four words), not by one long pattern.
  const INS_WORDS = 4, WORD_RE = /[\p{L}\d][\p{L}\d'\u2019-]*/gu;
  let insF = null, insW = null, insN = -1, INS = new Set();
  function insSet() {
    if (typeof world === "undefined" || !world || !world.regions) return INS;
    const f = typeof F === "undefined" ? null : F;
    if (insF === f && insW === world && insN === figures.length) return INS;
    insF = f; insW = world; insN = figures.length;
    INS = new Set(world.regions.map(g => g.name));
    if (f && f.pn) for (const n of f.pn) INS.add(n);
    if (f && f.seat && f.seat.laws) for (const l of f.seat.laws) if (l[1]) INS.add(l[1]);
    for (const x of figures) if (x && x[0]) INS.add(x[0]);
    for (const n of INS) if (n.length < 3) INS.delete(n);
    return INS;
  }
  // a text cut into prose and names, turn about: [prose, name, prose, ..., prose]
  function insSplit(s) {
    const set = insSet(); if (!set.size) return [s];
    const words = []; let m; WORD_RE.lastIndex = 0;
    while ((m = WORD_RE.exec(s))) words.push([m.index, m.index + m[0].length]);
    const out = []; let last = 0;
    for (let k = 0; k < words.length; k++) {
      for (let n = Math.min(INS_WORDS, words.length - k); n >= 1; n--) {
        const a = words[k][0], b = words[k + n - 1][1], cand = s.slice(a, b);
        if (set.has(cand)) { out.push(s.slice(last, a), cand); last = b; k += n - 1; break; }
      }
    }
    out.push(s.slice(last)); return out;
  }
  const figs = s => String(s).split(FIG_RE).map((p, i) => i % 2 ? '<span class="fig">' + esc(p) + "</span>" : bionic(p)).join("");
  const terms = s => s.split(TERM_RE).map((part, i) => i % 2 ? tt(keyOf(part), part) : figs(part)).join("");
  // rich text: bionic reading, tooltips on every glossary term, and the figure rule (the world's
  // names first, whole, so a name with a glossary word in it stays one name)
  // the ruling order's name, opening its entry (capital's is never found by itself in a sentence)
  const rulerTT = r => { const k = String(r).toLowerCase(); return G[k] ? tt(k, r) : rich(r); };
  const rich = s => insSplit(String(s)).map((p, i) => i % 2 ? '<span class="ins">' + esc(p) + "</span>" : terms(p)).join("");
  // A standing paragraph of explanation becomes a "?" beside its heading: hover or tap for it.
  // Thesis: the page should explain itself. Counter-case: a paragraph on every block is read once
  // and then only takes room. So the words stay, one hover away, as in Victoria 3.
  // a "?" note past 300 letters shows its first sentences, 90 letters at least, and folds the rest
  const foldNote = t => { const m = t && t.length > 300 && t.match(/^.{90,}?[.!?] (?=[A-Z])/s); return m ? [m[0].trim(), t.slice(m[0].length)] : [t]; };
  // (item 954: a list of paragraphs shows its first and folds the rest under "more", as an entry does)
  const qm = (title, text) => { const k = "why:" + String(title).toLowerCase(); G[k] = [title].concat(Array.isArray(text) ? text : foldNote(text)); return '<span class="tt qm" data-t="' + esc(k) + '" tabindex="0" role="button" aria-label="' + esc("About: " + title) + '">?</span>'; };

  // ---------- live figures: what feeds a number, right now ----------
  // A term's tooltip explains the idea. Where the term is also a number on the screen, the
  // tooltip adds the figures behind it as they stand today, worst or biggest first.
  const liveRows = rows => rows.length ? '<div class="live">' + (rows[0][1] === undefined ? "" : "<h5>Right now</h5>") + rows.map(([k, v, tone]) => v === undefined ? "<h5>" + esc(k) + "</h5>" : "<div><span>" + esc(k) + '</span><b class="' + (tone || "") + '">' + esc(v) + "</b></div>").join("") + "</div>" : "";
  const realmIdx = () => F.r.map((r, i) => r[14] ? i : -1).filter(i => i >= 0);
  const byRegion = (k, fmt, n) => realmIdx().map(i => [world.regions[i].name, F.r[i][k]]).sort((a, b) => b[1] - a[1]).slice(0, n || 5).map(([nm, v]) => [nm, fmt(v)]);
  const signed = x => (x > 0 ? "+" : x < 0 ? "−" : "") + Math.abs(Math.round(x)).toLocaleString();
  // What makes a figure, term by term, in points, averaged over the realm by people. The engine
  // keeps the terms of the year's sum; whatever the figure holds beyond them is the mood left by
  // what has been done to these people (`rest` names it, risen or fallen).
  function whyRows(which, k, names, rest) {
    const why = F.seat.why || []; if (!why.length) return [];
    const pop = why.reduce((a, w) => a + F.r[w[0]][2], 0) || 1, avg = f => why.reduce((a, w) => a + f(w) * F.r[w[0]][2], 0) / pop;
    const terms = names.map((nm, j) => [nm, avg(w => w[1 + which][j]) * 100]);
    if (rest) { const left = avg(w => F.r[w[0]][k]) * 100 - terms.reduce((a, t) => a + t[1], 0); terms.push([left > 0 ? rest[0] : rest[1], left]); }
    const rows = terms.filter(t => Math.abs(Math.round(t[1])) >= 1).map(([nm, v]) => [nm, signed(v), v > 0 ? "bad" : "good"]);
    return rows.length ? [["Right now: what makes it, in points"]].concat(rows, [["in all, across your realm", pct(avg(w => F.r[w[0]][k]))]]) : [];
  }
  const whyOf = key => key === "hunger"
    ? whyRows(1, 15, ["working people without enough to live on", "goods missing from the market"], ["it got worse this year", "it got better this year"])
    : whyRows(0, 4, [F.seat.mode === 2 ? "organised people who say there is too little to go round" : "people who are organised and see who gains from their work", "officials who have become a privileged group", "people in want who see who gains, but are not organised", "people in want who are organised, but do not see who gains", "famine", "calmed by forts and granaries", "held down by fear of police and soldiers"], ["anger over what you did", "goodwill from what you did"]).concat(moodRows());
  const GRAIN = () => Math.max(0, (world.goods || []).findIndex(g => /grain/i.test(g)));
  // what another ruler's hand on goods is doing (0.32: the same five-step hand as yours, at your price)
  const handWords = hand => { if (!hand || !world.goods) return ""; const nm = g => world.goods[g].toLowerCase(), up = hand.map((h, g) => h > 0 ? nm(g) : null).filter(Boolean), dn = hand.map((h, g) => h < 0 ? nm(g) : null).filter(Boolean);
    return up.length || dn.length ? " Its rulers " + [up.length ? "pay a subsidy on " + up.join(" and ") : "", dn.length ? "levy " + dn.join(" and ") + ", being short of money" : ""].filter(Boolean).join(" and ") + ", on the terms you would." : " Its rulers leave every good alone."; };
  const LIVE = {
    line: () => {
      const s = F.seat, A = s.aims, L = s.legacy || [0, 0, 0], cur = realmTotals().line, rows = [];
      if (s.mode === 0) rows.push(["in store", Math.round(s.treasury).toLocaleString()], ["in buildings and works", Math.round(s.estate || 0).toLocaleString()]);
      if (A) { const next = A.got.findIndex(g => g < 0); rows.push(["The aims of this reign, from the " + Math.round(A.first).toLocaleString() + " it was handed"]); A.at.forEach((t, k) => rows.push([(A.got[k] >= 0 ? "✓ " : "") + A.names[k], A.got[k] >= 0 ? "year " + A.got[k] : Math.round(t).toLocaleString() + (k === next ? " · " + Math.max(0, Math.round(t - cur)).toLocaleString() + " to go" : ""), A.got[k] >= 0 ? "good" : ""])); }
      else rows.push(["The aims of this reign are set when the year first turns"]);
      rows.push(["Legacy"], ["the rulers' account", Math.round(L[0]).toLocaleString()], ["the toll on the ruled", Math.round(L[1]).toLocaleString()], ["legacy", signed(L[2]), L[2] >= 0 ? "good" : "bad"]);
      return rows;
    },
    treasury: () => { const b = F.book; if (!b) return []; const sum = k => b[k].reduce((x, y) => x + y, 0), rows = BOOK.map((h, i) => [h, b[1][i] || 0]).filter(r => Math.abs(r[1]) >= 0.5).map(([h, v]) => [h + ", this year", signed(v), v > 0 ? "good" : "bad"]); rows.push(["in all, this year so far", signed(sum(1)), sum(1) >= 0 ? "good" : "bad"], ["in all, last year", signed(sum(0)), sum(0) >= 0 ? "good" : "bad"], ["the take, a day", ((b[0][0] || 0) / 360).toFixed(1)]); const c = F.seat && F.seat.credit; if (c) { if (F.seat.treasury < 0) rows.push(["owed", Math.round(-F.seat.treasury).toLocaleString() + " of " + c[1].toLocaleString() + " before a default", "bad"]); rows.push(c[2] > 0 ? ["credit", "shut for " + c[2] + (c[2] === 1 ? " more year" : " more years"), "bad"] : ["may still borrow", Math.round(c[0] + Math.min(0, F.seat.treasury)).toLocaleString()]); } return rows; },
    hunger: () => whyOf("hunger").concat([["Where it is worst"]], byRegion(15, pct), [["grain in store", realmTotals().food.toFixed(1) + " months"]]),
    unrest: () => whyOf("unrest").concat([["Where it is worst"]], byRegion(4, pct)),
    strain: () => byRegion(13, x => x.toFixed(2)),
    tools: () => byRegion(3, x => x.toFixed(2)),
    "people count": () => byRegion(2, x => Math.round(x).toLocaleString(), 6),
    "food store": () => { const g = GRAIN(), m = F.seat.market[g]; return [["made a month", Math.round(m[0]).toLocaleString()], ["eaten a month", Math.round(m[1]).toLocaleString()], ["brought in", Math.round(m[4]).toLocaleString()], ["in store", m[6].toFixed(1) + " months"], ["going short", pct(m[3]), m[3] > 0.1 ? "bad" : ""]]; },
    "total product": () => (F.seat.market || []).map((m, g) => [world.goods ? world.goods[g] : "good " + g, m[0]]).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([nm, v]) => [nm, Math.round(v).toLocaleString() + " a month"]),
    realm: () => realmIdx().map(i => [world.regions[i].name, Math.round(F.r[i][2]).toLocaleString() + " people"]).slice(0, 8),
  };
  function liveHTML(key) { if (!started || !F || !F.seat || F.seat.over || !LIVE[key]) return ""; try { return liveRows(LIVE[key]()); } catch (e) { return ""; } }
  const tips = []; let tipTimer = null, closeTimer = null;
  // an open tip on a figure of the top row keeps moving while it is watched (item 453)
  function tipLive() {
    for (const d of tips) {
      const key = d && d.dataset.key, box = d && d.querySelector(":scope > .tiplive");
      if (!box || !(key in TRENDS) || box.querySelector(".tip")) continue;
      box.innerHTML = trendHTML(key) + liveHTML(key); drawTrend(box.querySelector(".tipchart"));
    }
  }
  const TIP_LOCK_MS = 1600; let tipSeq = 0;
  // (a slot can be empty: a word pressed inside a tip that had already left the stack once put
  // its tip a level too deep, and the next close threw on the gap. Found by the soak of 16 Dec.)
  function closeFrom(level) { while (tips.length > level) { const d = tips.pop(); if (d) { if (d._trigger && d._trigger.getAttribute("aria-describedby") === d.id) d._trigger.removeAttribute("aria-describedby"); d.remove(); } } }
  // the first tip from `level` on that has not locked closes, with every tip it opened
  function closeLoose(level) { const k = tips.findIndex((d, i) => i >= level && !d.classList.contains("locked")); if (k >= 0) closeFrom(k); }
  // How a tip is worked is said on the first three a player opens, and never inside another tip
  // (item 499, the outside review of 16 Dec: the same line under every box "bloats every box and
  // reads like a tutorial band-aid"). The count is kept on the device.
  const TIP_HINTS = 3; let tipsSeen = 0;
  try { tipsSeen = +localStorage.getItem("strata-tips") || 0; } catch (e) {}
  function tipHint(level) { if (level > 0 || tipsSeen >= TIP_HINTS) return false; tipsSeen++; try { localStorage.setItem("strata-tips", tipsSeen); } catch (e) {} return true; }
  // (item 950: every paragraph after the first is under "more". Only the second was, so sixteen entries
  // of three paragraphs or more, war goals and the peace table among them, had words nobody could read)
  // (item 1102: the goal number goes by the ruling class's own slogan, and the line under it says it is your goal)
  const SLOGANS = Object.values(TEXT.seats).map(e => e.title), slogan = () => (F && F.seat && !F.seat.over && SLOGANS[F.seat.mode]) || "";
  const goalTip = g => slogan() ? [slogan(), "Your goal: " + g[1].replace(/^./, c => c.toLowerCase()), ...g.slice(2)] : g;
  function openTip(el, lockNow, anchor) {
    const key = el.dataset.t, g = key === "line" ? goalTip(G[key]) : G[key]; if (!g) return;
    if (el.id === "modebtn" && !$("modemenu").hidden) return;   // (item 973: the button's own tip opened upward over the menu it had just opened)
    if (!(anchor || el).getClientRects().length) return;   // (item 971: its card shut while the tip was waiting to open; it came up at the screen's corner)
    const parent = el.closest(".tip"), deep = parent ? +parent.dataset.level + 1 : 0;
    if (tips[deep] && tips[deep].dataset.key === key) return;
    closeFrom(deep);
    const level = Math.min(deep, tips.length);   // never above a gap
    const fr = $("frame"), d = document.createElement("div");
    d.className = "tip" + (key.startsWith("own:") ? " own" : "");   // (a control's own note never covers its neighbours: item 518)
    d.id = "tip-" + (++tipSeq); d._trigger = el; el.setAttribute("aria-describedby", d.id);
    d.dataset.level = level; d.dataset.key = key; d.setAttribute("role", "tooltip");
    d.innerHTML = '<div class="lockbar"></div>' + (g[0] ? "<h4>" + icon(key) + esc(g[0]) + "</h4>" : "") + "<div>" + rich(g[1]) + "</div>" + chainHTML(key) + '<div class="tiplive">' + trendHTML(key) + liveHTML(key) + "</div>" + (g[2] ? '<details class="more"><summary>more</summary><div>' + g.slice(2).map(t => "<p>" + rich(t) + "</p>").join("") + "</div></details>" : "") + (tipHint(level) ? '<div class="hint">' + (matchMedia("(hover: hover)").matches ? "hold still while the bar fills, or middle-click, and it locks; hover an underlined word for more" : "tap an underlined word for more; tap outside to close") + "</div>" : "");
    fr.appendChild(d); tips[level] = d; drawTrend(d.querySelector(".tipchart"));
    if (lockNow) d.classList.add("locked");
    // Timer lock, as in Victoria 3 (Raven, 4 Dec 10:55 AM PT): the bar fills for TIP_LOCK_MS while
    // the pointer stays on the word or the tip; moving away while it fills closes it (`tipWatch`).
    else { d._el = anchor || el; requestAnimationFrame(() => { const b = d.querySelector(".lockbar"); if (b) b.style.width = "calc(100% + 1.5em)"; }); d._lock = setTimeout(() => { if (d.isConnected) d.classList.add("locked"); }, TIP_LOCK_MS); }
    const fb = fr.getBoundingClientRect(), a = (anchor || el).getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight;
    d._a = a;   // (where the word stood, if the clock's redraw replaces it under the pointer)
    let x = Math.min(Math.max(4, a.left - fb.left), fb.width - w - 4);
    // never over the word it explains: below if it fits, else whichever side has more room, scrolling inside it
    const below = fb.bottom - a.bottom - 8, above = a.top - fb.top - 8;
    let y;
    if (h <= below) y = a.bottom - fb.top + 4;
    else if (h <= above) y = a.top - fb.top - h - 4;
    else if (below >= above) { d.style.maxHeight = Math.max(80, below) + "px"; y = a.bottom - fb.top + 4; }
    else { d.style.maxHeight = Math.max(80, above) + "px"; y = a.top - fb.top - Math.max(80, above) - 4; }
    // A tip opened from a word inside another stands beside the one it came from, where there is
    // room, and never over its text (item 500, same review: "Your realm pops right on top of
    // Food in store"). Else it drops under the word as before.
    if (parent) {
      const pr = parent.getBoundingClientRect(), right = fb.right - pr.right - 8, left = pr.left - fb.left - 8;
      const side = w <= right ? pr.right - fb.left + 4 : w <= left ? pr.left - fb.left - w - 4 : null;
      if (side !== null) { x = side; d.style.maxHeight = ""; y = Math.min(Math.max(4, a.top - fb.top - 8), Math.max(4, fb.height - Math.min(h, fb.height - 8) - 4)); if (h > fb.height - 8) d.style.maxHeight = fb.height - 8 + "px"; }
    }
    // (item 550) a mark in the rail is named beside it, never over the marks under it
    if (!parent && el.closest("#rail")) { x = a.right - fb.left + 6; d.style.maxHeight = ""; y = Math.min(a.top - fb.top, fb.height - h - 4); }
    d.style.left = x + "px"; d.style.top = Math.max(4, y) + "px";
    // the longer text opens inside the tip, which then scrolls within whatever room is left under it
    const more = d.querySelector("details.more");
    if (more) more.addEventListener("toggle", () => { d.style.maxHeight = Math.max(120, fb.bottom - d.getBoundingClientRect().top - 6) + "px"; });
  }
  const fr0 = document.getElementById("frame");
  // A tap can be followed by make-believe mouse events. Those must not open or close anything:
  // a close set off by one of them used to shut the tip the tap had just opened.
  let lastTouch = 0;
  let lastDown = 0;   // (focus that follows a press is the press's own, or the page moving focus for it: only a keyboard's focus opens a tip)
  document.addEventListener("pointerdown", e => { lastDown = Date.now(); if (e.pointerType !== "mouse") lastTouch = Date.now(); }, true);
  // A press is not lost to a redraw. The panes are rebuilt whenever the clock's beat brings new
  // figures; a button replaced between finger down and finger up never hears its click (Raven,
  // 1 Dec, with the clock running: she could not order farms, "oh yeah im able to order farms
  // now. weird"). While a pointer is down the redraw waits, and runs as soon as the click is done.
  let pressAt = 0, renderDue = false;
  const pressing = () => pressAt && performance.now() - pressAt < 1500;
  const released = () => setTimeout(() => { pressAt = 0; if (renderDue) { renderDue = false; render(); } }, 60);
  document.addEventListener("pointerdown", () => { pressAt = performance.now(); }, true);
  document.addEventListener("click", () => { pressAt = 0; }, true);   // the click has arrived: what it orders redraws at once
  document.addEventListener("pointerup", released, true);
  document.addEventListener("pointercancel", released, true);
  // A name that cannot act just now says why when pressed, where a disabled button would say nothing.
  document.addEventListener("click", e => {
    const b = e.target.closest('.bname[aria-disabled="true"], .dchip[aria-disabled="true"]'); if (!b) return;
    e.stopPropagation(); e.preventDefault();
    const g = G[b.dataset.t]; if (g) toast("<b>" + esc(g[0]) + ":</b> " + esc(String(g[1]).split(/(?<=\.) /)[0]), "bad");
  }, true);
  // ---------- every explanation in the one window (item 518) ----------
  // Raven, 17 Dec 2026, after a long play: tooltips "didn't always show up or were not helpful or
  // were not in ux style". Two causes found. First, some fifty controls still carried the
  // browser's own `title`: a grey system box, late, unlockable, with no figure rule. Thesis: move
  // each by hand to the glossary. Counter: fifty sites, and the next one written with a `title`
  // is wrong again. Synthesis: the page takes any `title` under the pointer into the tip window
  // as it is met, headed by the control's own words, so there is one window and one way to lock it.
  // The words a control or a row shows, as its box's heading (item 985). A row of a name, its figure
  // and its small buttons ran together: "Votes for property0.70-1-½+½+1". Such a row is headed by
  // its name alone; anything else keeps a space between its parts.
  function saidBy(el) {
    const parts = [], tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    while (tw.nextNode()) { const t = tw.currentNode.data.replace(/\s+/g, " "); if (t.trim()) parts.push([t, tw.currentNode.parentNode]); }
    if (!parts.length) return "";
    if (el.matches(".strow, .cfline")) return parts[0][0].trim();
    return parts.map(([t, by], i) => (i && by !== parts[i - 1][1] && !/^[\s%.,;:)]/.test(t) ? " " : "") + t).join("").replace(/\s+/g, " ").trim();
  }
  function ownTip(el) {
    const text = el.getAttribute("title"); el.removeAttribute("title");
    if (!text || el.closest("svg")) return null;
    if (!el.getAttribute("aria-label") && !el.textContent.trim()) el.setAttribute("aria-label", text);
    if (el.classList.contains("tt") || el.classList.contains("tth")) return el;
    // (headed by what the control says of itself; a mark with no words takes the text's own first clause)
    const said = (el.dataset.tiphead || saidBy(el)), cut = text.match(/^([^:.]{3,40}): (.+)$/s);
    const head = said && said.length <= 48 ? said : cut ? cut[1] : "", body = !said && cut ? cut[2] : text;
    const k = "own:" + head + "|" + body; G[k] = [head, body];
    el.dataset.t = k; el.classList.add("tth");
    return el;
  }
  // Second, a tip waits a quarter second before it opens, and with the clock at its two fast
  // speeds the pane is drawn again inside that wait: the word the pointer was on is gone, and
  // the tip opened on nothing, at the frame's corner, and shut at the next move. The wait now
  // ends by finding the word that stands under the pointer.
  let ptrXY = null, pend = null;
  const underPtr = () => { const at = ptrXY && document.elementFromPoint(ptrXY[0], ptrXY[1]); return at && at.closest ? at : null; };
  function tipTarget(at) {
    const own = at.closest("[title]"); if (own && fr0.contains(own)) ownTip(own);
    const cell = at.closest("#ticker .res[data-fig]"), t = at.closest(".tt, .tth") || (cell && cell.querySelector(".tt"));
    return [t, cell];
  }
  // (item 656: a card that shuts uncovers whatever lies under a pointer that has not moved, and
  // the browser reports that as the pointer coming onto it. A stranger who pressed Begin, or an
  // answer on the play-log card, and then read the screen had a tip open and lock over the map
  // without ever pointing at anything. Until the pointer moves from where a card shut, nothing
  // under it counts as pointed at.)
  // (the first move after that is told to the page as a fresh arrival, since the browser will
  // not say again that the pointer is over a word it never left)
  let shutXY = null;
  document.addEventListener("pointermove", e => {
    if (!shutXY || e.pointerType !== "mouse" || Math.hypot(shutXY[0] - e.clientX, shutXY[1] - e.clientY) < 3) return;
    shutXY = null;
    const at = document.elementFromPoint(e.clientX, e.clientY);
    if (at && fr0.contains(at)) at.dispatchEvent(new PointerEvent("pointerover", { bubbles: true, pointerType: "mouse", clientX: e.clientX, clientY: e.clientY }));
  }, { passive: true });
  // (item 1140: a card that opens shuts the tips under it, and one still waiting to open. The Menu
  // button's own tip stood over the menu it had just opened.)
  new MutationObserver(() => { if (!$("card").hidden) { shutXY = ptrXY; clearTimeout(tipTimer); pend = null; closeFrom(0); return; } shutXY = ptrXY; if (tips.some(d => d && d._trigger && !d._trigger.getClientRects().length)) closeFrom(0); }).observe($("card"), { attributes: true, attributeFilter: ["hidden"] });
  // (item 1117: the same when a card is drawn again under a still pointer. A press on a start put
  // that start's odds under it, and their tip opened, locked and covered Begin.)
  new MutationObserver(() => { if (!$("card").hidden) shutXY = ptrXY; }).observe($("card"), { childList: true });
  fr0.addEventListener("pointerover", e => {
    if (e.pointerType !== "mouse" || Date.now() - lastTouch < 700) return;
    if (shutXY) { if (Math.hypot(shutXY[0] - e.clientX, shutXY[1] - e.clientY) < 3) return; shutXY = null; }
    ptrXY = [e.clientX, e.clientY];
    const [t, cell] = tipTarget(e.target);
    if (t) {
      // (a redraw under a still pointer makes the browser say the pointer has come onto the new
      // word: that is the same hover, and must not start the wait again. At the two fast speeds a
      // redraw came inside every wait, so the wait never ended and no tip ever opened.)
      const key = t.dataset.t, wait = t.closest(".tip") ? 120 : 260, now = performance.now();
      const same = pend && pend.key === key && now - pend.at < pend.wait + 60 && Math.hypot(pend.x - e.clientX, pend.y - e.clientY) < 3;
      const open = t.closest(".tip") ? null : tips.find(d => d && d.dataset.key === key && d._el);
      clearTimeout(closeTimer);
      if (open) { open._el = cell || t; return; }   // its tip is already up: it stands on the word as now drawn
      if (same) return;
      clearTimeout(tipTimer); pend = { key, at: now, wait, x: e.clientX, y: e.clientY };
      tipTimer = setTimeout(() => {
        pend = null;
        if (t.isConnected) { openTip(t, false, cell || undefined); return; }
        const at = underPtr(), [t2, cell2] = at ? tipTarget(at) : [null, null];
        if (t2 && (t2.dataset.t === key || t2.textContent === t.textContent)) openTip(t2, false, cell2 || undefined);
      }, wait);
      return;
    }
    const over = e.target.closest(".tip");
    clearTimeout(tipTimer); clearTimeout(closeTimer);
    const shut = () => {
      // (mouse tendency, as in Crusader Kings 3: a pointer still travelling toward the newest
      // tip is on its way into it, so the close waits for it)
      if (toward(tips[tips.length - 1])) { closeTimer = setTimeout(shut, 200); return; }
      closeLoose(over ? +over.dataset.level + 1 : 0);
    };
    closeTimer = setTimeout(shut, 350);
  });
  // where the pointer is heading: its last few positions
  const trail = [];
  document.addEventListener("pointermove", e => { if (e.pointerType !== "mouse") return; ptrXY = [e.clientX, e.clientY]; trail.push([e.clientX, e.clientY, performance.now()]); if (trail.length > 6) trail.shift(); tipWatch(e.clientX, e.clientY); }, { passive: true });
  // the unlocked tips: one the pointer has left (not on its word, not in it, not heading into it) closes at once
  function tipWatch(x, y) {
    const inR = (r, m) => x >= r.left - m && x <= r.right + m && y >= r.top - m && y <= r.bottom + m;
    for (let k = 0; k < tips.length; k++) {
      const d = tips[k];
      if (!d || d.classList.contains("locked") || !d._el) continue;
      const own = d.classList.contains("own");
      const on = (d._el.isConnected ? inR(d._el.getBoundingClientRect(), 3) : !!d._a && inR(d._a, 3)) || (!own && inR(d.getBoundingClientRect(), 3)) || tips.slice(k + 1).some(t => inR(t.getBoundingClientRect(), 3));
      if (!on && (own || !toward(d))) { clearTimeout(d._lock); closeFrom(k); return; }
    }
  }
  function toward(d) {
    if (!d || !d.isConnected || trail.length < 2) return false;
    const [x0, y0] = trail[0], [x1, y1, t1] = trail[trail.length - 1];
    if (performance.now() - t1 > 150) return false;   // standing still is not travelling
    const r = d.getBoundingClientRect(), dx = x1 - x0, dy = y1 - y0;
    if (Math.hypot(dx, dy) < 4) return false;
    const cx = Math.min(Math.max(x1, r.left), r.right) - x1, cy = Math.min(Math.max(y1, r.top), r.bottom) - y1;
    return dx * cx + dy * cy > 0.6 * Math.hypot(dx, dy) * Math.hypot(cx, cy);
  }
  // action lock, as in Crusader Kings 3: the middle button locks the tip at once
  fr0.addEventListener("pointerdown", e => {
    if (e.button !== 1) return;
    const t = e.target.closest(".tt, .tth"), over = e.target.closest(".tip");
    if (!t && !over) return;
    e.preventDefault();
    if (t) { clearTimeout(tipTimer); openTip(t, true); lockTop(); } else over.classList.add("locked");
  });
  fr0.addEventListener("auxclick", e => { if (e.button === 1 && e.target.closest(".tt, .tth, .tip")) e.preventDefault(); });
  // anywhere on the page, so a tap on the bars around the frame closes a tip too
  document.addEventListener("click", e => {
    const at = e.target.closest ? e.target : document.body, t = at.closest(".tt");
    // a tap anywhere on a figure of the top row lands on that figure: a window for hunger and unrest, the tooltip for the rest
    const fc = at.closest("#ticker .res[data-fig]");
    // (under capital the line is capital's own, and behind it is the rate of profit: item 512)
    if (fc && started && fc.dataset.fig === "line" && F.rate && F.seat && !F.seat.over) { e.preventDefault(); e.stopPropagation(); clearTimeout(tipTimer); clearTimeout(closeTimer); closeFrom(0); figCard("rate of profit"); return; }
    if (fc && started && (FIGWIN[fc.dataset.fig] || LEDGERWIN[fc.dataset.fig]) && F.seat && !F.seat.over) { e.preventDefault(); e.stopPropagation(); clearTimeout(tipTimer); clearTimeout(closeTimer); closeFrom(0); figCard(fc.dataset.fig); return; }
    if (fc && !t) { const t2 = fc.querySelector(".tt"); if (t2) { e.preventDefault(); e.stopPropagation(); clearTimeout(tipTimer); clearTimeout(closeTimer); openTip(t2, true); lockTop(); return; } }
    if (t) { e.preventDefault(); e.stopPropagation(); clearTimeout(tipTimer); clearTimeout(closeTimer); openTip(t, true); lockTop(); return; }
    if (!at.closest(".tip")) { clearTimeout(closeTimer); closeFrom(0); }
  }, true);
  // a tap focuses the word and then clicks it: let the click open the tip, and focus only for keyboards
  // (a click on a word whose tip is already open locks it rather than reopening it)
  const lockTop = () => { const d = tips[tips.length - 1]; if (d) d.classList.add("locked"); };
  fr0.addEventListener("focusin", e => { const own = e.target.closest("[title]"); if (own) ownTip(own); const t = e.target.closest(".tt, .tth"); if (t && Date.now() - lastTouch > 700 && Date.now() - lastDown > 500) openTip(t, true); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") closeFrom(0); });

