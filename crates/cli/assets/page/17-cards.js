  // ---------- cards ----------
  $("savebtn").onclick = saveCard;
  // what playing each order is like, in the order of modes: text/seats.txt
  const PLAYSTYLE = Object.values(TEXT.seats).map(e => e.text.join(" "));
  // The starting years. Each is a different kind of game, named and tagged on its button. (Until
  // 0.105 each also had a paragraph on what the world is like by then. Raven, 5 Dec 3:44 PM PT:
  // "a brief on the selected realm's generated history? instead of a prescriptive era fluff
  // text". The world's own figures stand under the buttons as badges, and the realm's own story
  // above them.)
  // What each era usually starts from (item 422, the outside QA report of 5 Dec: the eras were
  // "evocative, but I don't understand their mechanical differences"). Thesis: read it from the
  // world. Counter: the world is only made for the era chosen, and making the others costs
  // seconds each. Synthesis: the median of sixteen worlds read at each era's year
  // (`cargo run --release --example eras`, 0.115.0), shown as badges on each button, said to be
  // what most worlds start from; the world actually made shows its own figures under the buttons.
  // usual: [[order, share of the map], ...] largest first, then hunger, unrest, wars under way.
  // hard: how the four compare, hunger and unrest rising from each era to the next.
  const ERAS = {
    0: { name: "The Severance", tag: "everything undecided", why: "Every realm starts as fiefs of the same size, and no one is armed against you. The first harvests are thin, so the trouble is food.", hard: ["lean years", "orange"], usual: [[[0, 1]], null, null, 0] },
    80: { name: "The First Overturnings", tag: "a good first game", why: "Mildest because the fewest go hungry, rivals are still small, and the wars are local.", hard: ["mildest", "green"], usual: [[[1, 0.73], [0, 0.10]], 0.21, 0.20, 3] },
    160: { name: "The High Strain", tag: "you inherit a crisis", why: "Harder because a third go hungry, the first Directorates have formed, and most seats arrive with a crisis under way.", hard: ["harder", "orange"], usual: [[[1, 0.70], [3, 0.22]], 0.31, 0.30, 2] },
    240: { name: "The Long Contest", tag: "old powers, old grudges", why: "Hardest because four in ten go hungry, capital and the Directorates split the map, and every rival is large and armed.", hard: ["hardest", "red"], usual: [[[1, 0.47], [3, 0.43]], 0.41, 0.36, 2] },
  };
  const eraBadges = y => {
    const e = ERAS[y], [orders, hu, un, wars] = e.usual;
    return badge(e.hard[0], e.hard[1], "How hard a start this usually is, against the other eras") +
      orders.map(([m, x]) => '<span class="chip" style="background:' + MODE_WORD[m] + '" title="' + esc("The share of the map this order holds at year " + y + " in most worlds") + '">' + OUTSIDE[m] + " " + Math.round(x * 100) + "%</span>").join(" ") + " " +
      (hu === null ? badge("want to come", "orange", "The first harvests are thin, so expect hunger") : badge(pct(hu), hu > 0.3 ? "orange" : "", "Want across the world, in most worlds", "hunger")) +
      (wars ? badge(String(wars), "", (wars === 1 ? "1 war" : wars + " wars") + " under way, in most worlds", "war") : "");
  };
  // A badge: a short word on a tint of its colour, read before any sentence (Raven, same note:
  // "badging behind some text to make it more easy to approach in a prioritized manner").
  // (item 513: a badge can lead with its figure's mark in place of the word; the title then names it)
  const badge = (text, col, title, ic) => '<span class="badge' + (ic ? " ib" : "") + '"' + (col ? ' style="--b:var(--' + col + '-t)"' : "") + (title ? ' title="' + esc(title) + '"' : "") + ">" + (ic ? icon(ic, title ? "" : ic) : "") + esc(text) + "</span>";
  // The realm's own story so far. Thesis: the chronicle already holds it, every line since the
  // Severance. Counter: a hundred and sixty years of lines is a wall, and "players hate
  // unrewarding reading". Synthesis: the few lines that made this realm what it is (how it came
  // to be as it is, land won and lost, risings, famines, wars and peaces), one sentence each
  // under a year and a badge, at most five, and the rest only counted.
  // (item 1146: a realm's title, any order's; made when first asked for, since the world brings the titles)
  let realmWords = null; const REALM_WORDS = () => realmWords = realmWords || "(?:" + world.titles.flat().join("|") + ") of";
  // What kind of overturning (item 483, the outside review of 16 Dec: "a bourgeois revolution, a
  // military coup, a general uprising, and a socialist revolution shouldn't necessarily share the
  // same event classification"). The engine already tells them apart: each change of order is one
  // of its named ways out of a crisis (history.rs), and a realm's name carries the order it left
  // and the order it took. The badge names the way, in the colour of the order that came of it.
  const TURN_WORDS = [[/overthrew the lords/, "Burghers' revolution", 1], [/seized the land in common/, "Peasant rising", 2], [/workers' councils took/, "Workers' revolution", 2], [/fused into a Directorate/, "Directorate formed", 3],
    [/general rising overthrew/, "General rising", 2], [/liberal charter/, "Liberal charter", 1], [/cadre turned the councils/, "Cadre takeover", 3], [/market reformers/, "Market restoration", 1],
    [/warlord imposed tribute/, "Warlord's tribute", 0], [/federated into a commune/, "Commune founded", 2], [/dissolved into hunger|sprawl fell apart|warring bureaus|commune broke apart/, "Collapse", 4]];
  const TURN_PAIR = { "0>1": 0, "0>2": 1, "1>2": 2, "1>3": 3, "3>2": 4, "3>1": 5, "2>3": 6, "2>1": 7, "4>0": 8, "4>2": 9 };
  const TURN_COL = ["yellow", "blue", "red", "purple", "gray"];
  function turnKind(text) {
    let t = TURN_WORDS.find(w => w[0].test(text));
    if (!t) { const m = text.match(new RegExp("The (" + REALM_WORDS() + ") .*? became the (" + REALM_WORDS() + ") ")), at = k => titleOrder(m[k].slice(0, -3)); if (m) t = at(2) === 4 ? TURN_WORDS[10] : TURN_WORDS[TURN_PAIR[at(1) + ">" + at(2)]]; }
    if (t) return [t[1], TURN_COL[t[2]]];
    // an order put in from outside or from above, and a war's front turning on its rulers
    const to = (text.match(/(?:gave way to|to) (tributary|capitalist|communal|directorate|collapsed)\b/) || [])[1], col = to ? TURN_COL[MODES.indexOf(to)] || "purple" : "purple";
    if (/remade .* after its own order/.test(text)) return ["Remade from above", col];
    if (/victors put their own order in|and imposed \w+ relations/.test(text)) return ["Order imposed by war", col];
    if (/front turned/.test(text)) return ["Front turned", "orange"];
    // a province that takes up the order its capital already has, and stays (history.rs)
    const own = text.match(new RegExp("took up the order of the (" + REALM_WORDS() + ") "));
    if (own) return ["Joined in full", TURN_COL[titleOrder(own[1].slice(0, -3))]];
    return ["Change of order", "purple"];
  }
  function realmStory(p, idx) {
    const base = polOwnWord(F.pn[p]), named = new RegExp("\\b" + REALM_WORDS() + " " + base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\b");
    const anyRealm = new RegExp("\\b" + REALM_WORDS() + " "), mine = new Set(idx), seat = F.seat.region;
    // the first sentence, without its date, and not too long to take in at a glance
    const line = t => { let o = strip(t).replace(/^Years? [\d–-]+:\s*/, ""); const m = o.match(/^.*?[.!?](?=\s+[A-Z]|$)/); if (m) o = m[0]; if (o.length > 160) { o = o.slice(0, 160); o = o.slice(0, o.lastIndexOf(" ")) + "…"; } return o; };
    // the held-out half of a change-of-order line, said as one sentence with the realm it left
    const heldOut = t => { const m = strip(t).match(/The (.*?) became the (.*?)\. (?:.*? went over with the capital\. )?(.*?) held out for the old order as the (.*?)\.?$/); return m ? "When the " + m[1] + " became the " + m[2] + ", " + m[3].replace(/, ([^,]*)$/, " and $1") + " held out for the old order as the " + m[4] + "." : t; };
    const tally = { war: 0, won: 0, lost: 0, famine: 0, crushed: 0, rose: 0, strikes: 0, bad: 0 };
    const cand = [];
    for (let ek = 0; ek < events.length; ek++) {
      const e = events[ek], [y, r, k, text] = e, here = r >= 0 && mine.has(r), nm = named.test(text);
      if (!here && !nm) continue;
      let b = null;
      if (k === 0 && (nm || r === seat)) b = [nm ? "Founded" : "Seat founded", "yellow", 9, true];   // (504: under another realm's name, it is the seat's founding)
      else if (k === 11 && here) b = [...turnKind(text), r === seat ? 8 : 6, r === seat];
      else if (k === 14 && nm) {
        // (item 504) "The Free Enterprise of A became the Workers' State of A. X held out for the old order as the
        // Free Enterprise of B." is one chronicle line about two realms: to A it is its change of order, by
        // its kind, and to B the day it was founded by holding out. Neither "broke away".
        const turned = /^(?:Years? [\d–-]+:\s*)?The .*? became the /.test(strip(text)) && !/ broke away from /.test(text), [first, rest] = text.split(/ became the (.*)/s), heldAs = (text.match(/held out for the old order as the (.*?)\.?$/) || [])[1] || "";
        if (turned && named.test(heldAs)) b = ["Held out", "yellow", 9, true, heldOut(text)];
        else if (turned && named.test((rest || "").split(".")[0])) b = [...turnKind(text), 9, true];
        else if (turned && named.test(first)) { b = ["Lost land", "red", 6]; tally.lost++; }
        else { const after = text.split(" became ")[1] || ""; b = named.test(after) ? ["Broke away", "yellow", 9, true] : ["Lost land", "red", 6]; if (!named.test(after)) tally.lost++; }
      }
      else if (k === 13 && nm) { const won = text.search(named) === text.search(anyRealm); b = won ? ["Won land", "green", 6] : ["Lost land", "red", 6]; tally[won ? "won" : "lost"]++; }
      else if (k === 20 && nm) { if (/declared war/.test(text)) tally.war++; b = ["War", "orange", 4]; }
      else if (k === 21 && nm) b = ["Peace", "aqua", 3];
      else if (k === 5 && here) { tally.rose++; b = ["Rising won", "orange", 5]; }
      else if (k === 6 && here) { tally.crushed++; b = ["Rising crushed", "red", 5]; }
      else if (k === 7 && here) { tally.famine++; b = ["Famine", "red", 5]; }
      else if (k === 22 && here) { const lost = +((text.match(/(\d+)% of/) || [])[1] || 0); if (lost >= 20) { tally.bad++; b = ["Bad harvest", "yellow", 2]; } }
      else if ((k === 2 || k === 3) && here) tally.strikes++;
      if (b) cand.push({ y, text: b[4] || text, ek, label: b[0], col: b[1], w: b[2] + 3 * y / Math.max(1, F.y), origin: !!b[3] });
    }
    if (!cand.length) return '<div class="story"><h3>The story so far</h3><div class="muted">' + rich(F.y === 0 ? "None yet: the Severance has only just happened. What this realm becomes begins with you." : "A quiet past: nothing in the chronicle marks it out.") + "</div></div>";
    // the line its present form dates from: its founding, its breaking away, or the last time its seat changed order
    const origin = cand.filter(c => c.origin).pop(), per = {}, pick = origin ? [origin] : [];
    for (const c of [...cand].sort((a, b) => b.w - a.w)) {
      if (pick.length >= 5) break;
      if (pick.includes(c) || (per[c.label] || 0) >= 2 || pick.some(q => q.label === c.label && Math.abs(q.y - c.y) < 4)) continue;
      per[c.label] = (per[c.label] || 0) + 1; pick.push(c);
    }
    pick.sort((a, b) => a.y - b.y);
    const n = (k, one, many, col) => tally[k] ? badge(tally[k] + " " + (tally[k] === 1 ? one : many), col) : "";
    const counts = [n("war", "war declared", "wars declared", "orange"), n("won", "region won", "regions won", "green"), n("lost", "region lost", "regions lost", "red"), n("rose", "rising won", "risings won", "orange"), n("crushed", "rising crushed", "risings crushed", "red"), n("famine", "famine", "famines", "red"), n("bad", "bad harvest", "bad harvests", "yellow"), n("strikes", "strike", "strikes", "")].join("");
    return '<div class="story"><h3>The story so far</h3><ol class="tl" role="group" aria-label="The story so far">' + pick.map(c => "<li" + legAttrs(c.ek, events[c.ek]) + ">" + badge("Y " + c.y) + badge(c.label, c.col) + " <span>" + rich(line(c.text)) + "</span>" + (openEv.has(c.ek) ? legFig(c.ek) : "") + "</li>").join("") + "</ol>" + (counts ? '<div class="badges">' + counts + "</div>" : "") + "</div>";
  }
  // the map-mode button says the mode in force, whoever set it (509); called from the map's draw
  function modeSync() { const b = document.getElementById("modebtn"); if (!b || b.dataset.m === overlay) return; const o = document.querySelector('#overlay option[value="' + overlay + '"]'); if (!o) return; b.dataset.m = overlay; b.removeAttribute("title"); b.classList.add("tth"); b.dataset.t = viewKey(overlay); b.innerHTML = '<i class="sw" data-m="' + overlay + '"></i><b>' + esc(o.textContent) + '</b><span aria-hidden="true">▾</span>'; }
  // ---------- the title menu (item 559) ----------
  // What a returning player meets: Continue first, as on Victoria 3's main menu, then New game
  // and Load game. No world is made to show it. Continue replays the save and nothing else; New
  // game makes the world the start card needs, as a first visit does. A first visit, with nothing
  // to continue, never sees this menu.
  // (item 848, Raven 23 Dec: "a fundraising link in its main menu too. but like, super subtle text
  // and placement", then "make it a generic support statement, since it'll be on steam someday and
  // some players already paid".) One dim line at the foot of the title menu, outside the rows, so
  // Continue keeps its place. The words name no shop and no price; the address is this one
  // constant, to be changed when the game is sold somewhere else.
  // (item 887, Raven 23 Dec: "i like that About says the version on its button, but do the other main
  // menu buttons need subtitles?") The rows are plain names. Continue keeps its line, which game and
  // when it was kept, and About its version; what the other lines said is each row's tip. Then: "and load showing total
  // saves". Load game counts the games kept by name, the ones its window lists, and says nothing with none.
  const SUPPORT_URL = "https://blacklotusreforged.itch.io/strata/purchase";
  function titleCard() {
    const c = $("card"), last = lastSave(), slots = slotsRead().length, led = ledgerRead();
    titleAt = null;
    c.hidden = false; c.classList.add("start", "title");
    titleRock();
    // (item 723) a game this build set aside because it could not replay it, where the build that can rides beside this one
    const older = OLDER && !OLD ? keptAt(OLD_KEY) : null;
    const when = last && last.at ? new Date(last.at) : null, stamp = when && !isNaN(when) ? when.toLocaleDateString(undefined, { day: "numeric", month: "short" }) + " " + when.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" }) : "";
    const date = last ? (last.rough ? "about Y " + last.y : !Number.isFinite(last.y) ? yearOf(last) : "Y " + last.y + " · " + String(last.d || 1).padStart(2, "0") + " " + (MONTH_NAMES[last.mo] || "")) : "";
    c.innerHTML = '<div><h2>Strata</h2>' +
      '<div class="decs">' +
      (last ? '<button id="continue" aria-pressed="true"><span>Continue</span><span class="badges">' + (last.realm ? badge(last.realm, MODE_INK[last.mode] || "gray") : "") + badge(date) + (last.v && last.v !== VERSION ? badge("v" + last.v, "orange", "Made on an earlier build: it loads, and history is replayed under this one's rules") : "") + "</span><small>" + esc((last.auto ? "kept on this device" : "saved as " + (last.name || "a game")) + (stamp ? ", " + stamp : "")) + "</small></button>" : "") +
      '<button id="newgame" title="A new world, its history run to the year you arrive."><span>New game</span></button>' +
      '<button id="loadgame" title="' + (slots ? slots + (slots === 1 ? " game" : " games") + " kept by name, or paste a save code." : "Paste a save code.") + '"><span>Load game</span>' + (slots ? "<small>" + slots + (slots === 1 ? " save" : " saves") + "</small>" : "") + "</button>" +
      (older ? '<button id="oldgame"><span>An older game</span><span class="badges">' + (older.realm ? badge(older.realm, MODE_INK[older.mode] || "gray") : "") + (older.y ? badge("Y " + older.y) : "") + "</span><small>opens in version " + esc(OLDER.v) + ", under the rules it was played on</small></button>" : "") +
      (OLD ? '<button id="tonew"><span>Back to the current version</span><small>this is version ' + VERSION + ", kept for games begun under its rules</small></button>" : "") +
      (led.length ? '<button id="reigns" title="Every reign played on this device, and the world each was in."><span>Your reigns</span><span class="badges">' + badge(led.length + (led.length === 1 ? " reign" : " reigns")) + badge("best legacy " + signed(Math.max(...led.map(x => x.legacy)))) + "</span></button>" : "") +
      '<button id="titlecodex" title="How the whole game works, in short entries, and what every word means."><span>Codex</span></button>' +
      '<button id="titleset" title="Theme, view, sound and tutorials."><span>Settings</span></button>' +
      '<button id="titleabout" title="What is in this version, and how it was made."><span>About</span><small>version ' + VERSION + "</small></button></div>" +
      '<div class="muted" id="titlemsg">' + (last && last.skipped ? "The game last kept on this device is damaged and cannot be read. Continue opens the newest save that can." : "") + '</div>' +
      '<a class="support" id="titlesupport" href="' + SUPPORT_URL + '" target="_blank" rel="noopener" title="Opens the game\'s own page in a new tab. Nothing is sent from here.">Support Strata</a></div>';
    if (last) $("continue").onclick = () => loadSlowly("Loading your game", last.code, last, m => {
      if (!blank) { if (m) toast(rich(m), "warn"); }
      else { titleCard(); $("titlemsg").textContent = m || "That save could not be loaded."; }
    });
    $("newgame").onclick = () => slowlyOn("Running history to year " + era, "The world is made and its history run from the Severance to the year you arrive. A few seconds.", null, () => { const first = !world; boot(-1); if (first) fit(); startCard(); render(); });
    $("loadgame").onclick = saveCard;
    $("titleabout").onclick = aboutCard;
    $("titlecodex").onclick = () => codexCard();
    if (older) $("oldgame").onclick = () => toOlder($("oldgame"));
    if (OLD) $("tonew").onclick = () => { location.href = "../index.html"; };
    $("titleset").onclick = settingsCard;
    if (led.length) $("reigns").onclick = reignsCard;
    aheadTitle();   // (item 866) the worlds this menu can ask for are made while it is read
  }
  // ---------- settings, from the title menu (item 700) ----------
  // Thesis: the title menu is where a player sets the game up before any world is made, as on
  // Victoria 3's, so Theme, View and Sound belong there. Counter: three more rows push Continue
  // off its place as the one thing the menu is for. Synthesis: one Settings row; its card opens
  // the same three cards the in-game menu does, and their Back comes here, not to the title menu.
  let titleAt = null;
  function settingsCard() {
    const c = $("card"); c.hidden = false; c.classList.add("start", "title");
    titleAt = settingsCard;
    c.innerHTML = '<div><h2>Settings</h2><div class="decs">' +
      '<button id="set-theme"><span>Theme</span></button>' +
      '<button id="set-view"><span>View</span></button>' +
      '<button id="set-sound"><span>Sound</span></button></div>' +
      '<div class="row">' + tutToggle() + '</div><div class="row"><button id="set-back" aria-pressed="true">Back</button></div></div>';
    $("set-theme").onclick = themeCard; $("set-view").onclick = viewCard; $("set-sound").onclick = soundCard;
    $("set-back").onclick = titleCard;
  }
  // ---------- the ledger of reigns, opened from the title menu (item 268) ----------
  // Figures first: the count of reigns and worlds, the years ruled, the best legacy; then a row
  // a reign, newest first. A row opens its world's start card with the same seat picked.
  // (named apart from the ledger windows' ledgerCard in 14-panes.js: the page is one scope, and with one name the
  // food, product and treasury windows opened this card instead. Found by tools/page/rate.js, 22 Dec)
  function reignsCard() {
    const c = $("card"), L = ledgerRead(); c.hidden = false; c.classList.remove("start");
    const who = ["The lords", "Capital", "The councils", "The Directorate", "The warband"];
    const worlds = new Set(L.map(x => x.seed + "." + x.era + "." + x.gen)).size, years = L.reduce((a, x) => a + Math.max(0, x.to - x.from), 0), best = L.length ? Math.max(...L.map(x => x.legacy)) : 0;
    const row = (x, k) => '<div class="slot" data-reign="' + k + '"><div class="badges">' + badge(x.realm || who[x.mode] || "?", MODE_INK[x.mode] || "gray") + badge((who[x.mode] || "") + ", year " + x.from + (x.open ? " on" : " to " + x.to)) + (x.legacy === best && L.length > 1 ? badge("best", "yellow") : "") + "</div><b>" + esc(x.as) + "</b><small>" + tt("legacy", "legacy") + rich(" " + signed(x.legacy) + " · aims " + x.aims + " of 3 · " + Math.max(0, x.to - x.from) + (x.to - x.from === 1 ? " year" : " years")) + '</small><div class="row"><button data-reigngo="1">Play this world again</button><span class="muted">' + esc("world " + x.seed + ", from year " + x.era) + "</span></div></div>";
    c.innerHTML = '<div><h2>Your reigns</h2><div class="ledger"><span>' + rich(L.length + (L.length === 1 ? " reign" : " reigns") + " · " + worlds + (worlds === 1 ? " world" : " worlds") + " · " + years + " years ruled") + "</span><span>" + tt("legacy", "Best legacy") + " <b>" + signed(best) + '</b></span></div><div class="muted" id="ledgermsg">' + rich("Kept on this device and sent nowhere. A reign still running is counted to the month its game was last kept.") + '</div><div class="slots">' + L.map(row).join("") + '</div><div class="row beginrow"><button id="goon" aria-pressed="true">Back</button><button id="ledgerclear">Clear the list</button></div></div>';
    $("goon").onclick = () => { if (started) c.hidden = true; else startCard(); };
    $("ledgerclear").onclick = e => {
      if (!e.target.dataset.sure) { e.target.dataset.sure = "1"; e.target.classList.add("warn"); e.target.textContent = "Clear every reign for good"; return; }
      try { localStorage.removeItem(REIGNS_KEY); } catch (_) {} if (started) c.hidden = true; else startCard();
    };
    c.querySelector(".slots").onclick = e => {
      const b = e.target.closest("[data-reigngo]"); if (!b) return;
      const x = L[+b.closest(".slot").dataset.reign]; if (!x) return;
      seed = x.seed; era = x.era;
      // (item 993: on the figures as they are now, not those of an old save opened before it)
      const gen = x.gen >= 1 && x.gen <= RAW.gen() ? x.gen : RAW.gen();
      slowlyOn("Running history to year " + era, "The world is made and its history run from the Severance to the year you arrive. A few seconds.", null, () => {
        const first = !world; boot(-1, gen);
        if (x.seat >= 0 && F.r[x.seat] && F.r[x.seat][1] >= 0) { sel = x.seat; reseat(sel); }
        if (first) fit(); startCard(); render();
      }, { seed, era, gen });
    };
  }
  function startCard() {
    if (blank) return titleAt ? titleAt() : titleCard();
    $("card").classList.remove("title");
    const r = world.regions[F.seat.region], sr = F.r[F.seat.region], idx = realmIdx();
    // (item 658: the line reads "46 realms" and then counted regions by order, 60 of them. It
    // counts realms now: each realm once, under the order most of its people live by.)
    const polMode = {};
    for (const x of F.r) { const m = polMode[x[1]] || (polMode[x[1]] = MODES.map(() => 0)); m[x[0]] += x[2]; }
    const counts = MODES.map((m, i) => Object.values(polMode).filter(w => w.indexOf(Math.max(...w)) === i).length);
    const have = MODES.map((m, i) => counts[i] ? '<span class="chip" style="background:' + MODE_WORD[i] + '">' + tt(MODE_TT[i], OUTSIDE[i] + " " + counts[i]) + "</span>" : "").join(" ");
    overlay = "mode"; $("overlay").value = "mode"; drawMap();
    $("card").hidden = false; $("card").classList.add("start");
    const pols = [...new Set(F.r.map(x => x[1]))], nPol = pols.length, un = F.r.reduce((a, x) => a + x[4], 0) / F.r.length;
    // how hard this seat is, said where the choice is made: the whole realm, not only its capital,
    // each figure a badge in the colour of how bad it is
    const hard = (() => {
      const pop = idx.reduce((a, i) => a + F.r[i][2], 0) || 1, avg = k => idx.reduce((a, i) => a + F.r[i][k] * F.r[i][2], 0) / pop;
      const hu = avg(15), un = avg(4), st = Math.max(0, ...idx.map(i => F.r[i][13])), nc = (F.seat.causes || []).length, war = F.wars.some(w => w.mine);
      // at the Severance nothing has been lived yet, so every reading is an empty zero: say what the first years are instead
      if (F.y === 0) return { col: "orange", name: "An untried seat", tag: "lean years ahead", text: "The harvests are thin at the start. Expect about half your people to go hungry for years, a famine in a bad year, and anger in the villages after it.", figs: "" };
      const food = realmTotals().food;
      // (item 658: never calmer than the rupture meter the realm's page opens on; item 1095: nor more
      // alarmed. The word is the meter's own word. Want, unrest, strain, food and war used to raise it
      // here and nowhere else, so a seat called tense opened on a page that read Calm. They are said
      // by name instead, the worst of them, beside a calm seat; one at its red mark is said before the calm.)
      const rc = (F.risks || []).find(x => x[0] === F.seat.region), lvl = rc ? riskLevel(rc) : 0;
      const ills = [[war ? 1 : 0, "at war"], [food < 1 ? 1 : 0, "food is short"], [hu > 0.5 ? 2 : hu > 0.25 ? 1 : 0, "want is high"], [un > 0.4 ? 2 : un > 0.2 ? 1 : 0, "unrest is high"], [st > 2.5 ? 2 : st > 1.2 ? 1 : 0, "strain is high"]];
      const ill = ills.filter(x => x[0]).sort((a, b) => b[0] - a[0])[0];
      const tone = (x, a, b) => x > b ? "red" : x > a ? "orange" : "green";
      const figs = badge(pct(hu), tone(hu, 0.25, 0.5), "Want across the realm", "hunger") + badge(food.toFixed(1) + " mo", food < 1 ? "red" : food < 3 ? "orange" : "green", "How many months the stored grain would feed the realm. Under one month, a single bad harvest leaves people hungry", "food store") + badge(pct(un), tone(un, 0.2, 0.4), "Unrest across the realm", "unrest") + badge(st.toFixed(2), tone(st, 1.2, 2.5), "Strain: how close the worst region is to a crisis", "strain") +
        (nc ? badge(nc + (nc === 1 ? " movement" : " movements"), "orange", "People who have organised and want something from you", "causes") : "") + (war ? badge("at war", "red", "This realm is at war", "war") : "");
      if (!lvl && ill && ill[0] > 1) return { col: "red", name: ill[1][0].toUpperCase() + ill[1].slice(1).replace("high", "very high"), tag: "but the seat is calm", text: "", figs };
      return { col: ["green", "orange", "red"][lvl], name: ["A calm seat", "A tense seat", "A seat on the edge"][lvl], tag: [ill ? "but " + ill[1] : "a good place to learn", "trouble is gathering", "a hard campaign"][lvl], text: "", figs };
    })();
    const people = idx.reduce((a, i) => a + F.r[i][2], 0), n = idx.length;
    const holds = badge(String(n), n > 2 ? "" : "orange", (n === 1 ? "1 region. " : n + " regions. ") + (n > 2 ? "One bad harvest or one lost war does not end you" : "Every shortage and strike hits the whole realm, and a lost war can end you"), "realm") + badge(Math.round(people).toLocaleString(), "", "People in the realm", "people count") +
      (sr[3] > 8 ? badge("among the best", "green", "Tools: how much one worker makes with the tools at the seat, compared with every other region of this world", "tools") : sr[3] < 2 ? badge("bare hands", "orange", "Tools: almost none at the seat. Most work is done by hand", "tools") : "");
    // What kind of rule this is (item 423, the outside QA report of 5 Dec: "different modifiers or
    // genuinely different systems of agency?"). Thesis: say it in a paragraph per order. Counter:
    // players hate unrewarding reading (the BADGE RULE), and a paragraph can promise what the
    // engine does not do. Synthesis: the order's own levers and its own contradictions as the
    // engine hands them over, each contradiction coloured by how near its limit it stands here;
    // the paragraph stays folded below.
    const risk = (F.risks || []).find(x => x[0] === F.seat.region), feeds = risk ? risk[6] : [];
    const near = x => x >= 1 ? "red" : x >= 0.6 ? "orange" : "";
    const order = '<div class="order"><div><span class="lbl">' + tt("lever", "levers") + "</span> " + F.seat.levers.map(l => { const [name, lo, hi, v, , def] = l, at = (STEPS[name] || ["Lowest", "Low", "Middle", "High", "Highest"])[stepOf(lo, hi, def, v)]; return '<span class="lv">' + esc(name) + ' <span class="at">' + esc(at) + "</span></span>"; }).join("") + "</div>" +
      (feeds.length ? '<div><span class="lbl">' + tt("what feeds strain", "contradictions") + '</span><span class="muted small">how near each stands to its limit</span><ul class="feeds">' + feeds.map(([name, x]) => "<li>" + badge(name, near(x)) + '<span class="lim" style="--b:var(--' + (near(x) || "dim") + ')"><i style="width:' + Math.round(Math.min(1, x) * 100) + '%"></i></span><span class="fig">' + pct(Math.min(1, x)) + "</span></li>").join("") + "</ul></div>" : "") +
      (F.y > 0 ? '<div class="reading">' + rich(readSeat()) + "</div>" : "") + "</div>";
    const modeChip = (i, label) => '<span class="chip" style="background:' + MODE_WORD[i] + '">' + tt(MODE_TT[i], label) + "</span>";
    const mood = un > 0.45 ? ["unrest high everywhere", "red"] : un > 0.25 ? ["unrest rising", "orange"] : un > 0.08 ? ["unrest low", "green"] : ["no one organised yet", ""];
    // The card's order (item 490; Raven's card, 15 Dec: "Pinned seat, one ordered page"). The
    // picked realm and its rating stay at the top while the rest scrolls: when you arrive, who
    // rules there and what their rule feeds, the realm's story, then the settings, folded.
    const keepOpen = $("card").querySelector("details.setup"), setupOpen = !!(keepOpen && keepOpen.open);
    $("card").innerHTML = '<div data-mode="' + sr[0] + '">' +
      '<div class="pinned"><h2>Choose who you play</h2>' +
      '<div class="pick"><button id="prevpol" aria-label="Previous realm">◀︎</button><div class="who"><b>' + esc(F.pn[sr[1]]) + "</b>" + modeChip(sr[0], OUTSIDE[sr[0]]) + ' <span class="muted">' + tt("seat", "seat") + " " + esc(r.name) + " · " + (pols.indexOf(sr[1]) + 1) + " of " + nPol + '</span></div><button id="nextpol" aria-label="Next realm">▶︎</button></div>' +
      '<div class="readout hard" style="border-color:var(--' + hard.col + ')"><b style="color:var(--' + hard.col + '-t)">' + hard.name + '</b> <span class="muted">' + hard.tag + "</span>" + (hard.text ? "<div>" + rich(hard.text) + "</div>" : "") + '<div class="badges">' + hard.figs + holds + "</div></div></div>" +
      '<div class="band"><h3>When you arrive</h3><div class="eras" id="eras">' + [0, 80, 160, 240].map(y => '<button data-era="' + y + '" aria-pressed="' + (era === y) + '" title="' + esc(ERAS[y].why) + '"><span class="en">' + ERAS[y].name + "</span><small>Year " + y + " · " + ERAS[y].tag + '</small><span class="badges">' + eraBadges(y) + '</span></button>').join("") + "</div>" +
      '<div class="badges world"><span class="lbl">this world, year ' + F.y + "</span> " + badge(nPol + " realms") + have + " " + badge(mood[0], mood[1]) + "</div></div>" +
      '<div class="band"><h3>Who rules here</h3>' + order +
      '<div class="goal">' + rich("You rule as the ") + "<b>" + esc(F.pn[F.seat.polity]) + "</b>. <b>" + esc(slogan()) + "</b> " + rich("Your goal is to raise one number, " + F.seat.line + ": " + F.seat.lineHelp.replace(/^./, c => c.toLowerCase()) + " What raises it also builds the anger and pressure that can overthrow you.") + "</div>" +
      '<details class="playstyle"><summary>How ' + esc(OUTSIDE[F.seat.mode] || "") + " play</summary>" + rich(PLAYSTYLE[F.seat.mode] || "") + "</details></div>" +
      '<div class="band">' + realmStory(sr[1], idx) + "</div>" +
      '<details class="setup band"' + (setupOpen ? " open" : "") + "><summary>Settings</summary>" +
      '<div class="grp"><h4>This world</h4><div class="row"><label class="muted" title="The same number is the same world.">World <input type="number" id="seed" value="' + seed + '" style="width:6em"></label><button id="reseed">New world</button><button data-copylink="1" title="A link that opens this world, in this era, with this realm picked">Copy link</button><span class="muted copymsg"></span><button id="loadbtn">Load a game</button></div></div>' +
      '<div class="grp"><h4>Options</h4><div class="row"><button id="themebtn">Theme</button><button id="viewbtn">View</button><button id="soundbtn">Sound</button><button id="aboutbtn">About · v' + VERSION + "</button></div>" +
      '<div class="row"><label class="muted"><input type="checkbox" id="pauseon" ' + (pauseOn ? "checked" : "") + "> pause on crises</label>" + tutToggle() + (plogCan() ? '<label class="muted" title="' + esc(PL.net ? "To the developer: a line of figures for each year, your choices, the save code, how smoothly the game ran, the name of your graphics card and a random number for this browser. No name. Untick it and nothing is sent." : "To the developer: a line of figures for each year, your choices and the save code. No name.") + '"><input type="checkbox" id="plogon" ' + (plogOn ? "checked" : "") + "> send play logs</label>" : "") + "</div></div></details>" +
      '<div class="row beginrow"><button id="begin" aria-pressed="true">Begin as ' + esc(F.pn[sr[1]]) + "</button>" + (hasSave() ? '<button id="resume">Continue last game</button>' : "") + '<button id="codexbtn" title="How the whole game works, in short entries, and what every word means.">Codex</button></div></div>';
    const turn = d => { const k = pols.indexOf(sr[1]), q = pols[(k + d + nPol) % nPol], keep = $("card").firstElementChild.scrollTop; sel = F.r.findIndex(x => x[1] === q); reseat(sel); startCard(); render(); $("card").firstElementChild.scrollTop = keep; };
    $("prevpol").onclick = () => turn(-1); $("nextpol").onclick = () => turn(1);
    // the story's lines open in place, as the legends do (item 424)
    const tl = $("card").querySelector(".story .tl"), again = () => { const keep = $("card").firstElementChild.scrollTop; startCard(); $("card").firstElementChild.scrollTop = keep; };
    if (tl) { tl.onclick = e => toggleLeg(e, again); tl.onkeydown = e => { if ((e.key === "Enter" || e.key === " ") && toggleLeg(e, again)) e.preventDefault(); }; }
    // (item 266: what is already brewing at the start is read before the first frame, so the
    // Overview opens whole instead of growing a block on the first day)
    $("begin").onclick = () => { feedThreads([]); started = true; madeRest(); $("card").hidden = true; $("card").classList.remove("start"); overlay = "realm"; $("overlay").value = "realm"; render(); clockLook(); claimSave(); eraKept = era; save(); plogStart("new"); clockOff(); };
    $("reseed").onclick = () => { const typed = Math.min(1e9, Math.max(1, Math.floor(+$("seed").value) || 1));   // (a whole number up to a thousand million: what a world's link can carry)
      seed = typed !== seed ? typed : rollSeed(); sel = -1; making("Making a new world", () => { boot(-1); startCard(); render(); }); };
    $("pauseon").onchange = e => { pauseOn = e.target.checked; save(); };
    $("loadbtn").onclick = saveCard;
    $("aboutbtn").onclick = aboutCard;
    $("codexbtn").onclick = () => codexCard();
    $("themebtn").onclick = themeCard;
    $("soundbtn").onclick = soundCard;
    $("viewbtn").onclick = viewCard;
    if ($("plogon")) $("plogon").onchange = e => { if (PL.net) plogSet(e.target.checked); else { plogOn = e.target.checked; plogPick = true; save(); } };
    if ($("resume")) $("resume").onclick = () => { const last = lastSave(); if (last) loadSlowly("Loading your game", last.code, last, m => { if (m) toast(rich(m), "warn"); }); };
    $("eras").onclick = e => { const b = e.target.closest("[data-era]"); if (!b) return; const keep = $("card").firstElementChild.scrollTop; era = +b.dataset.era; sel = -1; making("Arriving in year " + era, () => { boot(-1); startCard(); render(); $("card").firstElementChild.scrollTop = keep; }); };
    aheadStart();   // (item 866) the other eras of this world and the next new world are made while this card is read
  }
  // Conquered to the last region: there is no realm left to be. The world goes on, and can be watched.
  // (item 1162, Ghosthermes, 28 Dec 2026) After the first reign to end on this device, and never
  // again: the game is free, and a supporter pack exists. It follows the reign's own card, where
  // the clock already stands, and any press closes it. It is marked as seen before it is drawn;
  // where nothing can be kept, a frame with no storage, it would come back every visit, so there
  // it is not shown at all. What it says of the pack was read off the page on 28 Dec. A copy sold
  // somewhere else must not carry it, since there "free" is untrue.
  const SUPPORT_SEEN = "strata-support-seen", FOLLOW_URL = "https://blacklotusreforged.itch.io/";
  // (however the reign's card is closed: its button, the cross or Escape; not when another card or a new world takes its place)
  function supportAfter() {
    const c = $("card"), box = c.firstElementChild, eye = new MutationObserver(() => {
      if (!c.hidden && c.firstElementChild === box) return;
      eye.disconnect(); if (c.hidden && started && c.firstElementChild === box) supportCard();
    });
    eye.observe(c, { childList: true, attributes: true, attributeFilter: ["hidden"] });
  }
  function supportCard() {
    try { if (localStorage.getItem(SUPPORT_SEEN)) return; localStorage.setItem(SUPPORT_SEEN, "1"); if (!localStorage.getItem(SUPPORT_SEEN)) return; } catch (e) { return; }
    const c = $("card"), away = (id, name, tip) => '<button id="' + id + '" title="' + tip + '">' + name + "</button>";
    c.hidden = false;
    c.innerHTML = '<div><h2>Strata is free and stays free</h2><div>' + rich("If you want to keep a piece of it, the supporter pack has posters, prints, the soundtrack and a booklet, from $5.") + '</div><div class="row"><button id="goon" aria-pressed="true">Play on</button>' +
      away("seepack", "See the pack", "Opens the game's itch.io page in a new tab.") + away("followus", "Follow for updates", "Opens the studio's itch.io page in a new tab. Following needs an itch.io account.") + "</div></div>";
    for (const [id, url] of [["goon", ""], ["seepack", SUPPORT_URL], ["followus", FOLLOW_URL]]) $(id).onclick = () => { c.hidden = true; if (url) window.open(url, "_blank", "noopener"); };
  }
  function fallCard() {
    const last = events.filter(e => e[2] === 19 && /Your realm is gone/.test(e[3])).pop();
    $("card").hidden = false;
    $("card").innerHTML = '<div><h2>Your realm is gone</h2><div>' + rich(last ? strip(last[3]).replace(/^Your realm is gone\.\s*/, "") : "") + '</div>' + (F.seat && F.seat.reigns.length ? reignSum(F.seat.reigns[F.seat.reigns.length - 1]) + '<div class="ledger"><span>' + tt("legacy", "Legacy") + " of " + F.seat.reigns.length + " reign" + (F.seat.reigns.length === 1 ? "" : "s") + " <b>" + signed(F.seat.legacy[2]) + '</b></span><span class="muted">' + rich("the rulers' account " + Math.round(F.seat.legacy[0]).toLocaleString() + " · the toll on the ruled " + Math.round(F.seat.legacy[1]).toLocaleString()) + "</span></div>" : "") + '<div>' + rich("The world goes on without you. You can watch what becomes of it, or begin again in a new one.") + '</div><div class="row beginrow"><button id="goon" aria-pressed="true">Watch on</button><button id="restart">New world</button></div></div>';
    $("goon").onclick = () => { $("card").hidden = true; showTab("legends"); };
    supportAfter();
    $("restart").onclick = () => { started = false; seed = rollSeed(); sel = -1; making("Making a new world", () => { boot(-1); startCard(); render(); }); };
  }
  function reignCard() {
    const s = F.seat, last = events.filter(e => e[2] === 19 && /Your reign/.test(e[3])).pop();
    $("card").hidden = false;
    $("card").innerHTML = '<div><h2>Your reign has ended</h2><div>' + rich(last ? strip(last[3]) : "") + "</div>" + runupHTML(["strain:" + s.region], -1) + (s.reigns.length > 1 ? reignSum(s.reigns[s.reigns.length - 2]) : "") + reignLineHTML(s) + reignAccessionHTML(s) + "<div>" + rich("A fall ends a reign, not the game. You go on as " + s.ruler + ". " + (s.line === "Capital" ? "Your goal now is to raise Capital, the tools and machines for each person." : "Your goal now is to raise " + s.line.toLowerCase() + ".") + " Your legacy so far, over " + (s.reigns.length - 1) + " reign" + (s.reigns.length === 2 ? "" : "s") + ": " + signed(s.legacy[2]) + ".") + '</div>' + plotsRow(s) + (s.plots && s.plots[0] > 0 ? "<div>" + rich("The villagers are wage workers now, and want will rise. Their own plots still feed them in part, less each year.") + "</div>" : "") + '<div class="row beginrow"><button id="goon" aria-pressed="true">Carry on</button><button id="restart">New world</button></div></div>';
    $("goon").onclick = () => { $("card").hidden = true; showTab("realm"); };
    supportAfter();
    $("restart").onclick = () => { started = false; seed = rollSeed(); sel = -1; making("Making a new world", () => { boot(-1); startCard(); render(); }); };
  }

  // ---------- controls ----------
  // milliseconds a month: the slowest speed gives a year about fifteen seconds, a day about a
  // twentieth of a second. The clock is driven in frames; each frame runs the days that are due.
  // Real time for a month at each speed. Speed 2 is the passive pace Raven set on 30 Nov, a day
  // in half a second, and speed 1 is for watching closely, a day in 1.2 seconds. Speed 3, where
  // every game starts, lives a year in 72 seconds. Above it a year takes 18 and about 2 seconds.
  // (Item 540, from the first outside games: the half-second day was speed 3 then, a year took
  // three minutes there, eighteen seconds at 4 and under a second at 5, so the players who
  // stayed sat at 5 and a whole game was over in six minutes. 4 and 5 were set ten times apart.
  // Item 655, from playing the opening as a stranger on 22 Dec: at the half-second day a first
  // year was three minutes with a line of news every fifteen to twenty seconds and its first
  // alert at 2:50, and three of thirty sittings ran the clock and left before a year closed. The
  // two watching speeds moved down a step, the three-seconds day went, and the starting speed
  // took the empty place between them and speed 4. A balance figure, like the engine's sheet in
  // crates/sim/data/balance.txt.)
  const SPEEDS = [36000, 15000, 6000, 1500, 150], FRAME = 40;
  let dayDue = 0;
  // The clock runs on real time that has passed, and each tick books the next one only when its
  // own work is done. A slow phone then runs late instead of piling ticks up, and a tap on
  // pause or a speed is always heard between two ticks.
  let tickAt = 0;
  function tick() {
    const id = timer, now = performance.now(), dt = Math.min(200, now - tickAt); tickAt = now;
    dayDue += dt * DAYS / SPEEDS[speed - 1];
    const n = Math.min(DAYS, Math.floor(dayDue)); dayDue -= n;
    // (item 994: a fault in drawing one page is still reported, but it does not take the clock with it)
    try { if (n > 0) stepYear(n); }
    finally { if (timer === id) timer = setTimeout(tick, FRAME); }   // not paused or restarted by what just happened
  }
  const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]; let speed = 3;
  // the date now: the day about to be lived, of the year after the last one closed
  // The date is set in fixed slots, one per digit and one for the month, so that nothing beside
  // it shifts when a digit changes: a 1 is narrower than an 8 in this face, and Jul than May.
  const digits = (n, w) => String(n).padStart(w, "0").split("").map(c => "<i>" + c + "</i>").join("");
  const dateLabel = () => "Y " + digits(F.y + 1, 1) + " · " + digits((F.d || 0) + 1, 2) + ' <span class="mm">' + MONTH_NAMES[F.mo] + "</span>";
  function clockLook() {
    const run = !!timer; $("clock").dataset.run = run ? "1" : "0";
    $("play").textContent = run ? "❚❚" : "▶︎"; $("play").setAttribute("aria-pressed", run);
    // (item 537: seven of the first nine games sent from itch.io never ran a day. The game opens
    // stopped, as Victoria 3 and Crusader Kings 3 do, and those say so in the middle of the
    // screen; here the only sign was the word "paused". Until the first day of a game is lived the
    // clock says how to start it, in gold, and holds still.)
    const first = started && !run && !LOG.some(op => typeof op === "number");
    $("clock").dataset.first = first ? "1" : "0";
    $("clockstate").textContent = run ? "running" : first ? "paused · press ▶ or Space to start" : "paused";
    document.querySelectorAll("#speed button").forEach(b => { b.classList.toggle("on", +b.dataset.s <= speed); if (+b.dataset.s === speed) b.setAttribute("aria-current", "true"); else b.removeAttribute("aria-current"); });
  }
  // A pause shows the world as it stands that day (item 516): between beats only the date and the
  // treasury are drawn, so a clock stopped mid-month used to hold figures up to a week old.
  function pause() { const ran = !!timer; if (timer) { clearTimeout(timer); timer = null; } clockLook(); if (ran && started && staleDays > 0 && F && !broken) { lightPull(); render(); } }
  // (item 930: a great question put to you as you press play, because another stop came first the same
  // day, is one of the year's two stops like any other. It went uncounted, so a peace made it three)
  function play() { if (!started) return; if (blockingDil()) { pause(); const q = F.y + F.seat.pending.title; if (shownDil !== q) mayStop("dilemma", F.seat.pending.title, true); dilemmaCard(); return; } if (timer) clearTimeout(timer); dayDue = 0; tickAt = performance.now(); timer = setTimeout(tick, FRAME); clockLook(); }
  // Begin starts the clock (item 1097, Raven's card of 24 Dec 2026). Thesis: a game opens stopped,
  // as Victoria 3 does, and the clock says how to start it (537). Counter: on 24 Dec, with that cue
  // in place, 24 of 52 browsers on itch.io pressed Begin and never ran a day. Synthesis: a new game
  // runs from Begin at the starting speed, and the first box of the tutorial says how to stop it.
  // A card in the way (the play logs card) starts it when it shuts. A loaded game opens stopped.
  // Under a script (navigator.webdriver) the clock waits as before, as the tutorial does, since
  // the page tests start it themselves; `__strata.selfStart = true` asks for it.
  function clockOff() { if (started && !timer && $("card").hidden && PL.run && PL.run.how === "new" && !LOG.some(op => typeof op === "number") && (!navigator.webdriver || window.__strata.selfStart)) play(); }
  function setSpeed(n) { speed = Math.max(1, Math.min(5, n)); if (timer) play(); else clockLook(); }
  $("play").onclick = () => timer ? pause() : play();
  $("clockstate").onclick = () => timer ? pause() : play();
  $("clockstate").onkeydown = e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); timer ? pause() : play(); } };
  // (the "+1" button went in 0.37: with pause and five speeds it did nothing the clock does not. Raven: "vestigial".
  // The step itself stays for the replay check, which plays a game a month at a time.)
  window.__strata.month = () => { if (!started) return; pause(); if (blockingDil()) { dilemmaCard(); return; } stepYear(DAYS); };
  $("waiting").onclick = () => dilemmaCard();
  $("alerts").onclick = e => { const b = e.target.closest("[data-alert]"); if (!b) return; subSel.realm = b.dataset.alert; showTab("realm"); };
  $("speed").onclick = e => { const b = e.target.closest("[data-s]"); if (b) setSpeed(+b.dataset.s); };
  clockLook();
  $("overlay").onchange = () => { overlay = $("overlay").value; drawMap(); };
  // ---------- the map-mode menu (item 509) ----------
  // The outside review of 16 Dec: the browser's own list is "an unstyled floating list", every row
  // the same. Raven's card, 16 Dec: "Styled menu with swatches". The list of modes stays where it
  // was, in the select (now out of sight; every other part of the page still reads and sets it);
  // the button names the mode in force with its swatch, and opens the modes in two columns, each
  // with its swatch and a line on what it shows.
  const modeRow = o => '<i class="sw" data-m="' + o.value + '"></i><b>' + esc(o.textContent) + "</b>";
  function modeMenu(open) {
    const m = $("modemenu"), b = $("modebtn");
    m.hidden = !open; b.setAttribute("aria-expanded", open);
    if (!open) return;
    m.innerHTML =
      // (the shape of the map sits with the map's views too, not only in the View card: Raven,
      // 22 Dec, could not find it)
      (LOOP && W && !(PJ && PJ.fail) ? '<div class="shape"><h4>Projection</h4>' + PROJS.map(([k, t]) => '<button type="button" data-shape="' + k + '" aria-pressed="' + ((VIEW.proj || "") === k) + '">' + t + "</button>").join("") + "</div>" : "") +
      [...$("overlay").querySelectorAll("optgroup")].map(g => '<div class="col"><h4>' + esc(g.label) + "</h4>" + [...g.children].filter(o => !o.disabled).map(o => '<button type="button" class="tth" data-t="' + viewKey(o.value) + '" data-mode="' + o.value + '" aria-pressed="' + (o.value === overlay) + '">' + modeRow(o) + (o.dataset.note ? "<small>" + esc(o.dataset.note) + "</small>" : "") + "</button>").join("") + "</div>").join("");
    const cur = m.querySelector('[data-mode][aria-pressed="true"]'); closeFrom(0); lastDown = Date.now(); if (cur) cur.focus({ preventScroll: true });   // (the page's own focus opens no tip over the list)
  }
  $("modebtn").onclick = () => modeMenu($("modemenu").hidden);
  $("modemenu").onclick = e => { const sh = e.target.closest("[data-shape]"); if (sh) { projPick(sh.dataset.shape); modeMenu(true); return; } const b = e.target.closest("[data-mode]"); if (!b) return; $("overlay").value = b.dataset.mode; $("overlay").onchange(); modeMenu(false); $("modebtn").focus({ preventScroll: true }); };
  document.addEventListener("pointerdown", e => { if (!$("modemenu").hidden && !e.target.closest("#modemenu, #modebtn, #tutor")) modeMenu(false); }, true);
  document.addEventListener("keydown", e => {
    if ($("modemenu").hidden) return;
    if (e.key === "Escape") { modeMenu(false); $("modebtn").focus({ preventScroll: true }); return; }
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d) return;
    const bs = [...$("modemenu").querySelectorAll("[data-mode]")], k = bs.indexOf(document.activeElement); e.preventDefault(); bs[(k + d + bs.length) % bs.length].focus({ preventScroll: true });
  });
  modeSync();
  document.querySelectorAll(".tabs button").forEach(b => b.onclick = () => showTab(b.dataset.tab));
  document.querySelectorAll("#lf button").forEach(b => b.onclick = () => { lfilter = b.dataset.f; document.querySelectorAll("#lf button").forEach(x => x.setAttribute("aria-pressed", x === b)); renderLegends(); });
  $("pane-realm").addEventListener("click", e => {

    if (warClick(e)) return;
    const lw = e.target.closest("[data-law]");
    if (lw && !lw.disabled) { if (X.propose(+lw.dataset.law)) { pull(); render(); } return; }
    const rp = e.target.closest("[data-repeal]");
    if (rp && !rp.disabled) { if (X.propose_repeal(+rp.dataset.repeal)) { pull(); render(); } return; }
    if (e.target.id === "pushbill") { if (X.push_bill()) { pull(); render(); } return; }
    if (e.target.id === "dropbill") { if (X.withdraw_bill()) { pull(); render(); } return; }
    const bb = e.target.closest("[data-bloc]"); if (bb && !bb.disabled) { const [k, on] = bb.dataset.bloc.split(",").map(Number); if (X.set_bloc(k, on)) { toast("The " + esc(CLASSES[k]) + (on ? " were taken into the bloc." : " were let go from the bloc."), "ok"); pull(); render(); } else toast("The bloc cannot change now: once every two years, and two classes beside the rulers at most.", "warn"); return; }
    const pb = e.target.closest("[data-promise]"); if (pb && !pb.disabled) { if (X.promise_law(+pb.dataset.promise)) { toast("Promised. Its people will wait five years for the law. If it is not on the table by then, they organise against you.", "ok"); pull(); render(); } else toast("That cannot be promised now.", "warn"); return; }
    const spb = e.target.closest("[data-sponsor]"); if (spb && !spb.disabled) { if (X.sponsor_cause(+spb.dataset.sponsor)) { pull(); render(); } return; }
    const fo = e.target.closest("[data-figopen]"); if (fo) { figCard(fo.dataset.figopen); return; }
    const evb = e.target.closest("[data-ev]"); if (evb) { eventCard(evb.dataset.ev); return; }
    const lo = e.target.closest("[data-lawopen]"); if (lo) { lawCard(+lo.dataset.lawopen); return; }
    const sg = e.target.closest("[data-sub-go]"); if (sg) { subSel.realm = sg.dataset.subGo; showTab("realm"); leverFocus(sg.dataset.leverGo); return; }
    const mv = e.target.closest("[data-move]"); if (mv && !mv.disabled) { const [kind, what] = mv.dataset.move.split(",").map(Number); answerMove(kind, what); return; }
    const cb = e.target.closest("[data-cause]"); if (cb && !cb.disabled) { const [id, what] = cb.dataset.cause.split(",").map(Number); answerCause(id, what); return; }
    const gt = e.target.closest("[data-goto]"); if (gt) { sel = +gt.dataset.goto; X.frame_json(sel); F.sel = read().sel; subSel.region = gt.dataset.gosub || "overview"; showTab("region"); drawMap(); return; }
    const bd = e.target.closest("[data-border]"); if (bd) { const [q, n] = bd.dataset.border.split(",").map(Number); X.set_border(q, n); pull(); renderRealm(); return; }
    const yd = e.target.closest("[data-yard]"); if (yd) { YARD.pick = +yd.dataset.yard; renderRealm(); return; }
    const ho = e.target.closest("[data-handopen]"); if (ho) { const g = +ho.dataset.handopen; if (handOpen.has(g)) handOpen.delete(g); else handOpen.add(g); renderRealm(); return; }
    const mb = e.target.closest("[data-method]"); if (mb) { const [g, k] = mb.dataset.method.split(",").map(Number); X.set_method(g, k); if (F.methods) F.methods[0] = F.methods[0].map((x, j) => g < 0 || j === g ? k : x); renderRealm(); return; }
    const hb = e.target.closest("[data-hand]"); if (hb) { const [g, l] = hb.dataset.hand.split(",").map(Number); X.set_hand(g, l); F.seat.hand[g][0] = l; renderRealm(); return; }
    const st = e.target.closest(".steps button[data-k]");
    if (st) { const k = +st.dataset.k, l = F.seat.levers[k], v = stepVals(l[1], l[2], l[5])[+st.dataset.j]; if (st.disabled) return; X.set_lever(k, v); l[3] = v; pull(); renderRealm(); return; }
    const o = e.target.closest("[data-opt]");
    if (o && !o.disabled) { if (X.answer(+o.dataset.opt)) { answered(+o.dataset.opt); renderRealm(); } return; }
    const b = e.target.closest("[data-d]"); if (!b || b.disabled) return;
    if (order(+b.dataset.d)) renderRealm();
  });
  const setBionic = () => { $("bionic").setAttribute("aria-pressed", bionicOn); document.body.classList.toggle("nobionic", !bionicOn); };
  // On a phone the map can be folded away so the panels have the screen, and brought back.
  const foldLabel = () => { const f = document.body.classList.contains("mapfold"), b = $("mapfold"); b.textContent = f ? "Map ▾" : "Map ▴"; b.setAttribute("aria-pressed", f); };
  $("mapfold").onclick = () => { document.body.classList.toggle("mapfold"); foldLabel(); save(); fit(); };
  foldLabel();
  $("bionic").onclick = () => { bionicOn = !bionicOn; bionicPick = true; setBionic(); save(); render(); };
  $("dys").onclick = () => { document.body.classList.toggle("dysfont"); $("dys").setAttribute("aria-pressed", document.body.classList.contains("dysfont")); save(); };
  $("dys").setAttribute("aria-pressed", document.body.classList.contains("dysfont"));
  setBionic();
  document.addEventListener("keydown", e => {
    if (/^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || !$("card").hidden && !$("card").classList.contains("start") && !$("card").classList.contains("float") && e.key === " ") return;
    if (e.key === " ") { e.preventDefault(); if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); timer ? pause() : play(); }
    else if (!started) return;   // (item 658: no clock stands on the screen while a seat is chosen, so its keys do nothing there)
    else if (e.key >= "1" && e.key <= "5") setSpeed(+e.key);
    else if (e.key === "+" || e.key === "=") setSpeed(speed + 1);
    else if (e.key === "-") setSpeed(speed - 1);
  });
  let rt; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(fit, 100); });

  // a world named in the link (item 223): its number, era and map maker, with its seat picked
  {
    const lw = linkWorld(), last = lastSave();
    if (lw) { seed = lw.seed; era = lw.era; }
    // (item 559) a game to continue, and no link to some other world: the title menu, and no
    // world made until the player asks for one. The address of a page left open names the game
    // that was being played, so a link to the saved world is the player's own.
    if ((last || OLD || (OLDER && keptAt(OLD_KEY))) && (!lw || !last || (lw.seed === last.seed && lw.era === last.era))) titleCard();
    else {
      loading("Running history to year " + era, "The world is made and its history run from the Severance to the year you arrive. A few seconds.");
      await painted();
      await whileMade(() => worldMade(ENG.tries, { seed, era, gen: lw && lw.gen >= 1 && lw.gen <= RAW.gen() ? lw.gen : RAW.gen() }));   // (item 865)
      boot(-1, lw && lw.gen >= 1 && lw.gen <= RAW.gen() ? lw.gen : undefined);
      if (lw && lw.seat >= 0 && F.r[lw.seat] && F.r[lw.seat][1] >= 0) { sel = lw.seat; reseat(sel); }
      fit();
      startCard();
      render();
    }
  }
  loading(null);
})();
