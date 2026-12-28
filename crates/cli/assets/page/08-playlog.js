  // ---------- the play log (Raven, 4 Dec 2026: "token efficient output playtest logs
  // automatically every time the game is played") ----------
  // Thesis: a screenshot shows a moment and costs a reader a thousand words to see. Counter: a
  // log needs somewhere to go, and the game is built never to need a server. Synthesis: where the
  // page runs as Raven's artifact on claude.ai it keeps the log in the artifact's own store
  // (`db`), where Claude reads it; anywhere else (a file, GitHub Pages) nothing is sent. One line
  // a year: speed and real seconds, the ruling class's line, treasury, product, tools, hunger,
  // unrest and regions, last year against this, then the choices made and the year's legend.
  // The save code rides along, so any moment can be replayed exactly. Each player writes only
  // their own runs; only the owner and editors read them. Off with one box in the menu.
  // On itch.io (item 533, Raven's card of 17 Dec 2026: "On by default, opt-out card"). Thesis: a
  // free game played in the browser is the widest playtest there is, and a log nobody is asked
  // for seldom arrives. Counter: the game is built never to need a server, and a default the
  // player never saw is not a choice. Synthesis: the copy played in the browser on itch.io sends
  // the same log to one small receiver (tools/playlog-worker), on unless turned off; a card
  // before the first game says so, lists what is sent, and its two buttons weigh the same.
  // Nothing leaves before that card is answered. The downloaded file and every other copy send
  // nothing. (Item 595 later added a random number kept in the browser: see below.)
  const PLOG_URL = "https://strata-playlog.blr-guardbot.workers.dev/log";
  const PL = { net: /(^|\.)itch\.(zone|io)$/.test(location.hostname), db: null, uid: null, run: null, lines: [], errs: [], logAt: 0, yearAt: 0, last: 0, timer: null };
  const plogErr = m => { if (PL.errs.length < 30) PL.errs.push((F ? "Y" + F.y + " " : "") + String(m).slice(0, 300)); };
  window.addEventListener("error", e => plogErr((e.message || "error") + " @" + (e.lineno || 0) + ":" + (e.colno || 0)));
  window.addEventListener("unhandledrejection", e => plogErr("rejection " + String(e.reason && e.reason.message || e.reason)));
  (async () => {
    try {
      if (!window.claude || !window.claude.use) return;
      const [db, user] = await Promise.all([window.claude.use("db"), window.claude.use("user")]);
      if (!db || !user) return;
      const can = await user.can("data.write").catch(() => null);
      if (can === false) return;
      PL.uid = await user.id(); PL.db = db; PL.net = false; if (!plogPick) plogOn = false;
      if (!started && $("card").classList.contains("start")) startCard();
      else if (started && PL.run) plogAsk();
    } catch (e) {}
  })();
  // A number for the browser (item 595, Raven, 22 Dec 2026: count return visits, with "pseudonymous
  // identifiers that don't invalidate old versions either"). Thesis: without one, nobody can tell
  // whether a player ever comes back. Counter: the card of item 533 promised "no number that
  // follows you from one game to the next", and players said yes to that. Synthesis: a random
  // number, made in this browser and kept in it, rides with each log. It is made only after the
  // player has answered a card that names it, so a yes given to the older card is asked once
  // more (PLOG_V) and a no is left alone. Turning logs off deletes it. It lives outside the
  // save and the settings, so no save changes, and the receiver takes logs without one, so
  // builds already out keep reporting as they did.
  // How the game ran (item 861, Raven, 23 Dec 2026, of play logs and performance: "they should").
  // Thesis: the frame meter of item 853 times the game where it is played, but only for a player
  // who turns it on and copies its report out. Counter: the meter wraps the drawing and costs
  // something every frame, and a graphics card's name is a fact about the player's machine that
  // no card has yet asked for. Synthesis: with logs on, one bare frame callback counts frame
  // lengths into bins while the clock runs, and nothing else; a line of the sums joins the log
  // after the first half minute of play and then every five minutes. It is a log line like any
  // other, so the receiver already takes it. A yes given before the card named timings (PLOG_V
  // 2) keeps sending what it agreed to, without them, and is asked once more.
  const PLOG_V = 3;
  if (PL.net && plogPick && plogOn && plogV < 2) plogPick = false;
  PL.reask = PL.net && plogPick && plogOn && plogV === 2;
  // (item 1124: the seconds by set of instruments, item 808, joined the log after that same card, so
  // they wait for the same answer; they went out on a version 2 yes, unnamed, until 0.203.0)
  const pfOk = () => !PL.net || plogV >= PLOG_V;
  const PF = { raf: 0, last: 0, n: 0, ms: 0, slow: 0, worst: 0, bins: new Uint32Array(57), lines: 0, card: "" };
  // (bins of 2 ms to 50, of 10 to 200, of 50 to 1000, and one for the rest)
  const pfBin = d => d < 50 ? d >> 1 : d < 200 ? 25 + ((d - 50) / 10 | 0) : d < 1000 ? 40 + ((d - 200) / 50 | 0) : 56;
  const pfEdge = i => i < 25 ? i * 2 + 2 : i < 40 ? 60 + (i - 25) * 10 : i < 56 ? 250 + (i - 40) * 50 : 1000;
  const pfQ = q => { let c = 0; for (let i = 0; i < 57; i++) { c += PF.bins[i]; if (c >= PF.n * q) return pfEdge(i); } return 0; };
  const pfWanted = () => !!(PL.run && started && timer && plogOn && plogPick && plogCan() && pfOk() && document.visibilityState === "visible");
  const pfClear = () => { PF.n = PF.ms = PF.slow = PF.worst = 0; PF.bins.fill(0); };
  function pfFrame(now) {
    PF.raf = 0;
    if (!pfWanted()) { PF.last = 0; return; }
    PF.raf = requestAnimationFrame(pfFrame);
    const d = PF.last ? now - PF.last : 0; PF.last = now;
    if (d <= 0 || d > 3000) return;   // (a frame after a stop, or a tab that slept)
    PF.n++; PF.ms += d; if (d > 34) PF.slow++; if (d > PF.worst) PF.worst = d; PF.bins[pfBin(d)]++;
    if (PF.ms >= (PF.lines ? 300000 : 30000)) pfLine();
  }
  function pfLine() {
    if (!PL.run || PF.n < 30 || PF.ms < 5000) return;
    if (!PF.card) { try { PF.card = String(typeof mtCard === "function" ? mtCard() : "unknown").replace(/[^\x20-\x7e]/g, "?").slice(0, 120); } catch (e) { PF.card = "unknown"; } }
    const s = PF.ms / 1000; let view = "", map = "";
    try { view = VIEW.proj || "own"; map = " map " + Math.round(mapBW) + "x" + Math.round(mapBH); } catch (e) {}
    PL.lines.push("PERF Y" + (F ? F.y : 0) + " " + Math.round(s) + "s sp" + speed + " " + view + " " + innerWidth + "x" + innerHeight + "@" + (Math.round((window.devicePixelRatio || 1) * 100) / 100) + map +
      " | " + Math.round(PF.n / s) + " fps mid " + pfQ(0.5) + " p95 " + pfQ(0.95) + " worst " + Math.round(PF.worst) + " slow " + (PF.slow / s).toFixed(1) + "/s | " + PF.card);
    PF.lines++; pfClear();
  }
  // (the callback sleeps whenever the clock is stopped; this wakes it, at the cost of one test in two seconds)
  setInterval(() => { if (!PF.raf && pfWanted()) PF.raf = requestAnimationFrame(pfFrame); }, 2000);
  window.__strata.plogSet = on => plogSet(on);
  window.__strata.plogKits = k => { PL.kitsOf = PL.run.id; PL.kits = k; plogFlush(true); };
  window.__strata.plogPerf = () => ({ n: PF.n, ms: PF.ms, lines: PF.lines, on: !!PF.raf });
  if (PL.net && !plogPick) plogOn = true;
  const plogPid = make => {
    try {
      let id = localStorage.getItem("strata-pid");
      if (!/^[a-f0-9]{16}$/.test(id || "")) { if (!make) return ""; id = Array.from(crypto.getRandomValues(new Uint8Array(8)), b => b.toString(16).padStart(2, "0")).join(""); localStorage.setItem("strata-pid", id); }
      return id;
    } catch (e) { return ""; }
  };
  // (every switch and both card buttons come through here)
  function plogSet(on) {
    plogPick = true; plogOn = on; plogV = PLOG_V;
    if (!on) { try { localStorage.removeItem("strata-pid"); } catch (e) {} }
    save(); if (on) { plogFlush(true); if (typeof kitFetch === "function") kitFetch(); }
  }
  const plogCan = () => !!(PL.db || PL.net);
  function plogStart(how) {
    PL.run = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), at: new Date().toISOString(), how, v: VERSION, engine: ENGINE, gen: bootGen, seed, era, seat: bootSeat,
      realm: F.seat ? F.pn[F.seat.polity] : "", order: F.seat ? MODES[F.r[F.seat.region][0]] : "", y0: F.y };
    PL.lines = []; PL.logAt = LOG.length; PL.yearAt = performance.now(); PL.last = 0; PF.lines = 0; PF.last = 0; pfClear();
    if (plogCan() && (!plogPick || PL.reask)) plogAsk(); else plogFlush(true);
  }
  // The choice (item 478, the outside review of 16 Dec: "an explicit first-launch disclosure with a
  // clear opt-in or opt-out"). Thesis: the log was on, with one line under Begin and a box in the
  // menu. Counter: a default nobody chose is not consent, and "with no name" does not say what is
  // sent. Synthesis: nothing is sent until the player has answered this card once, before their
  // first game runs; it lists what a log holds, and its two buttons weigh the same. The answer is
  // kept on this device and can be changed in Options or the menu.
  const PLOG_HOLDS = [
    "One line for each year played: the speed, the seconds it took, and your goal number, treasury, product, tools, want, unrest and regions.",
    "The choices you made that year, and the chronicle's line for it.",
    "The save code of the game, so a moment can be played again exactly.",
    "Any error the page gave.",
    "How long each set of instruments played.",
    "How smoothly the game ran: frames a second and how long frames took, with the speed, the view, the size of the window and the map, your screen's pixel ratio, and the name of your graphics card as your browser reports it.",
  ];
  function plogAsk() {
    if (!plogCan() || (plogPick && !PL.reask)) return;
    const again = PL.reask ? 2 : plogV && plogV < 2 ? 1 : 0; PL.reask = false;   // (asked once a visit)
    const ran = !!timer; pause();   // (a card over the game stops its clock: item 516)
    const c = $("card"); c.hidden = false; c.classList.remove("start");
    if (PL.net) {
      c.innerHTML = '<div class="consent"><h2>Play logs are on</h2><div>' + rich((again === 2 ? "You have seen this card before. Two things have changed: a log now also holds how long each set of instruments played, and how smoothly the game ran, with the name of your graphics card. " : again === 1 ? "You have seen this card before. Three things have changed: a log now carries a random number kept in this browser, and it holds how long each set of instruments played and how smoothly the game ran, with the name of your graphics card. " : "") + "This copy of Strata sends its developer a log of each game you play. The logs show where the simulation breaks, where a game stalls and where it runs slowly. " + (again === 2 ? "Until you choose here, logs go as you agreed before, without the new parts." : "Nothing has been sent yet. Choose here before your first game.") + " You can change it at any time in the menu.") + "</div>" +
        '<div><h3>What a log holds</h3><ul class="plain">' + PLOG_HOLDS.map(x => "<li>" + esc(x) + "</li>").join("") + "<li>" + esc("A random number kept in this browser, the same for each of your games.") + "</li></ul></div>" +
        '<div class="muted">' + esc("No name, no email and no account are stored. The number lets the developer see that two games came from one browser, and so count who comes back. It is made here at random and says nothing else about you. Turn logs off and it is deleted from this browser. Logs already sent keep it until you ask for them to be removed. The log goes to a receiver the developer runs at Cloudflare. The receiver sees your network address, as any website does, and does not store it. A log is sent at most once a minute while you play. The downloaded copy of the game sends nothing.") + "</div>" +
        '<div class="row"><button id="plog-yes">Play with logs on</button><button id="plog-no">Turn logs off and play</button></div></div>';
      const pick = on => { c.hidden = true; plogSet(on); if (ran) play(); else clockOff(); };
      $("plog-yes").onclick = () => pick(true); $("plog-no").onclick = () => pick(false);
      return;
    }
    c.innerHTML = '<div class="consent"><h2>Send play logs?</h2><div>' + rich("This copy of Strata can send its developer a log of each game you play. The logs show where the simulation breaks and where a game stalls. Nothing has been sent, and nothing will be unless you say yes here.") + "</div>" +
      '<div><h3>What a log holds</h3><ul class="plain">' + PLOG_HOLDS.map(x => "<li>" + esc(x) + "</li>").join("") + "</ul></div>" +
      '<div class="muted">' + esc("No name and no email are stored. Your games are filed under your account's id number so they read as one player's. A log is written at most once in twenty seconds while you play. You can change this answer at any time, in Options on the start screen or in the menu, and it takes effect at once.") + "</div>" +
      '<div class="row"><button id="plog-yes">Send play logs</button><button id="plog-no">Do not send</button></div></div>';
    const pick = on => { plogPick = true; plogOn = on; save(); c.hidden = true; if (on) plogFlush(true); if (ran) play(); else clockOff(); };
    $("plog-yes").onclick = () => pick(true); $("plog-no").onclick = () => pick(false);
  }
  function plogDid() {
    const ops = LOG.slice(PL.logAt).filter(op => typeof op !== "number").map(op => OPS[op[0]] + " " + op.slice(1).join(","));
    PL.logAt = LOG.length;
    return ops.length > 12 ? ops.slice(0, 12).join("; ") + "; +" + (ops.length - 12) + " more" : ops.join("; ");
  }
  function plogYear(a, b) {
    if (!PL.run || !started) return;
    const f = (x, k) => k ? x.toFixed(k) : Math.round(x), p = x => Math.round(x * 100), now = performance.now();
    const did = plogDid(), rec = yearRecord ? yearRecord[1] : "";
    PL.lines.push("Y" + b.y + " sp" + speed + " " + Math.round((now - PL.yearAt) / 1000) + "s | line " + f(a.line) + ">" + f(b.line) + " tr " + f(a.treasury) + ">" + f(b.treasury) + " prod " + f(a.output) + ">" + f(b.output) +
      " tools " + f(a.tools, 2) + ">" + f(b.tools, 2) + " hun " + p(a.hunger) + ">" + p(b.hunger) + " unr " + p(a.unrest) + ">" + p(b.unrest) + " reg " + (F && F.held || b.regions) + (did ? " | did: " + did : "") + (rec ? " | " + rec : ""));
    PL.yearAt = now;
    plogFlush(false);
  }
  function plogNote(what) { if (!PL.run) return; const did = plogDid(); PL.lines.push("Y" + F.y + " " + what + (did ? " | did: " + did : "")); plogFlush(true); }
  // (at most one write in twenty seconds, and one when the page is put away)
  function plogFlush(now) {
    if (!plogCan() || !PL.run || !plogOn || !plogPick) return;
    const wait = (PL.net ? 60000 : 20000) - (Date.now() - PL.last);
    if (!now && wait > 0) { if (!PL.timer) PL.timer = setTimeout(() => { PL.timer = null; plogFlush(true); }, wait); return; }
    clearTimeout(PL.timer); PL.timer = null; PL.last = Date.now();
    let code = ""; try { code = saveCode(); } catch (e) {}
    const doc = Object.assign({}, PL.run, { upd: new Date().toISOString(), y: F ? F.y : 0, over: !!(F && F.seat && F.seat.over), lines: PL.lines.slice(-300), errs: PL.errs.slice(), code: code.length < 120000 ? code : "", kits: pfOk() && PL.kitsOf === PL.run.id ? PL.kits : {} });
    if (PL.net) { const pid = plogV >= 2 ? plogPid(true) : ""; if (pid) doc.pid = pid; plogSend(doc); return; }
    // (and a note at the player's own path, so the runs can be found by listing `playlogs`)
    if (PL.noted !== PL.run.id) { PL.noted = PL.run.id; PL.db.doc("playlogs/" + PL.uid).set({ last: PL.run.id, upd: doc.upd }).catch(() => {}); }
    PL.db.doc("playlogs/" + PL.uid + "/runs/" + PL.run.id).set(doc).catch(e => { if (e && (e.code === "invalid_argument" || e.code === "not_granted" || e.code === "revoked")) PL.db = null; });
  }
  // (one plain POST: no cookie, no referrer, and a body small enough is let finish as the page closes)
  function plogSend(doc) {
    const body = JSON.stringify(doc);
    try { fetch(PLOG_URL, { method: "POST", body, keepalive: body.length < 60000, credentials: "omit", referrerPolicy: "no-referrer" }).then(r => { if (r.status === 403 || r.status === 410) PL.net = false; }, () => {}); } catch (e) {}
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") { if (pfOk() && plogOn && plogPick && PF.ms >= 10000) pfLine(); plogFlush(true); } });
  // ---------- a play log by hand (item 524) ----------
  // Raven, 17 Dec 2026: a free game "is a great way to get playtest data, if it is properly
  // gathering via the browser itch io gameplay automatically". Thesis: gather it. Counter: the
  // itch page promises no analytics and no network calls, and gathering needs a server, which the
  // game is built never to have. Synthesis (her "oh absolutely" to it): the copy on itch still
  // sends nothing; a player who wants to help presses one button, and the same log the claude.ai
  // build would have filed is packed into a code on their own clipboard, to paste where they
  // choose. `tools/playlog-read.js` unpacks a pasted code into the lines Claude reads.
  const plogDoc = () => { let code = ""; try { code = saveCode(); } catch (e) {} return Object.assign({}, PL.run, { upd: new Date().toISOString(), y: F ? F.y : 0, over: !!(F && F.seat && F.seat.over), lines: PL.lines.slice(-300), errs: PL.errs.slice(), code: code.length < 120000 ? code : "", kits: PL.kitsOf === PL.run.id ? PL.kits : {} }); };
  const b64u = bytes => { let t = ""; for (let i = 0; i < bytes.length; i += 0x8000) t += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(t).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
  // STRATALOG1 is deflated, STRATALOG0 plain (a browser without CompressionStream)
  async function plogCode() {
    const raw = new TextEncoder().encode(JSON.stringify(plogDoc()));
    try {
      const z = new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
      return "STRATALOG1." + b64u(z);
    } catch (e) { return "STRATALOG0." + b64u(raw); }
  }
  async function plogCopyCard() {
    if (!PL.run) return;
    pause();
    const c = $("card"); c.hidden = false; c.classList.remove("start");
    const code = await plogCode();
    c.innerHTML = '<div class="consent"><h2>Copy my play log</h2><div>' + rich("This packs a log of this game into a code and puts it on your clipboard. This button sends nothing: the code goes only where you paste it. Pasted in a comment on the game's itch.io page, or mailed to blacklotusreforged@gmail.com, it shows the developer where a game stalls or breaks.") + "</div>" +
      '<div><h3>What the code holds</h3><ul class="plain">' + PLOG_HOLDS.map(x => "<li>" + esc(x) + "</li>").join("") + "</ul></div>" +
      '<div class="muted">' + rich("No name, no email and no account. " + PL.lines.length + " lines so far, " + code.length.toLocaleString() + " characters as a code.") + "</div>" +
      '<textarea id="plogcode" readonly rows="4" style="width:100%" aria-label="Play log code">' + esc(code) + "</textarea>" +
      '<div class="row"><button id="plogcopy" aria-pressed="true">Copy the code</button><button id="goon">Back to the game</button><span id="plogmsg" class="muted" role="status"></span></div></div>';
    $("goon").onclick = () => { c.hidden = true; };
    $("plogcopy").onclick = async () => {
      const box = $("plogcode"); let ok = false;
      try { await navigator.clipboard.writeText(code); ok = true; } catch (e) { try { box.focus(); box.select(); ok = document.execCommand("copy"); } catch (e2) {} }
      $("plogmsg").textContent = ok ? "Copied. Paste it in a comment on the itch.io page, or mail it to blacklotusreforged@gmail.com." : "This browser would not copy it. Select the code in the box and copy it by hand.";
    };
  }
  window.__strata.plogCode = plogCode;
  // (which legend line a year's end card keeps: a conquest or a change of order over a war, a
  // war over a crisis, a crisis over a cause)
  const KIND_RANK = { 17: 1, 10: 2, 20: 3, 21: 3, 14: 4, 11: 5, 13: 5 };
  let yearRecord = null;
  function yearCard(a, b) {
    const rec = yearRecord, turn = tendencyTurn(); yearRecord = null;
    if (turn) b = Object.assign({}, b, { turn });
    if (!lvupOn || !started || !F.seat || F.seat.over) return;
    // (while the mouse holds a card, the next year waits behind it and shows when it lets go)
    const el = $("lvup");
    if (el._held != null && !el.hidden) { el._next = [a, b, rec]; return; }
    showYear(a, b, rec);
  }
  function showYear(a, b, rec) {
    const el = $("lvup"), n0 = x => Math.round(x).toLocaleString(), pc = x => Math.round(x * 100) + "%", R = Math.round, P = x => Math.round(x * 100) / 100;
    // colour follows the seat's interest, as in Victoria 3: up is good for the line, the
    // treasury and the product, bad for hunger and unrest
    // (the change is taken between the figures as shown, so 761 to 760 reads ▼1, never ▼2)
    const row = (label, x, y, goodUp, f, df, r) => {
      const d = r(y) - r(x), same = f(x) === f(y), good = goodUp ? d > 0 : d < 0;
      return '<div class="row"><span class="dim">' + label + "</span><span>" + f(x) + '</span><span class="dim">→</span><span class="big' + (same ? "" : good ? " up" : " dn") + '">' + f(y) + (same ? "" : " " + (d > 0 ? "▲" : "▼") + df(Math.abs(d))) + "</span></div>";
    };
    el.style.setProperty("--oa", MODE_COL[F.r[F.seat.region] ? F.r[F.seat.region][0] : 0] || C("yellow"));
    el.innerHTML = '<span class="plate">Year ' + b.y + " closes</span>" +
      row(esc(F.seat.line).toLowerCase(), a.line, b.line, true, n0, n0, R) +
      row("treasury", a.treasury, b.treasury, true, n0, n0, R) +
      row("product", a.output, b.output, true, n0, n0, R) +
      row("tools a head", a.tools, b.tools, true, x => x.toFixed(2), x => x.toFixed(2), x => Math.round(x * 100) / 100) +
      row("want", a.hunger, b.hunger, false, pc, x => Math.round(x * 100) + " pt", P) +
      row("unrest", a.unrest, b.unrest, false, pc, x => Math.round(x * 100) + " pt", P) +
      (a.regions !== b.regions ? row("regions", a.regions, b.regions, true, n0, n0, R) : "") +
      (rec ? '<p class="rec">¶ ' + esc(rec[1]) + "</p>" : "") +
      (b.turn ? '<p class="rec turn">¶ ' + rich(b.turn) + "</p>" : "") + reignYearLine();
    el.hidden = false; el.classList.remove("out"); el._next = null;
    const life = speed >= 5 ? 4000 : speed >= 4 ? 6000 : 10000;   // (at speed 5 the next year replaces it)
    onClock(el, life, () => { el.hidden = true; }, () => {
      const n = el._next; el._next = null;
      if (!n || !lvupOn) return false;
      showYear(...n); return true;
    });
    el.onclick = () => { clearTimeout(el._t1); clearTimeout(el._t2); el._held = null; el._next = null; el.hidden = true; };
  }
  const KIND_TITLE = { 17: ["A cause", "orange"], 10: ["Crisis", "red"], 11: ["The order changes", "orange"], 13: ["Conquest", "red"], 14: ["Secession", "orange"], 15: ["The decade", "yellow"], 19: ["Your rule", "green"], 20: ["War", "red"], 21: ["Peace", "aqua"], 23: ["People on the road", "aqua"], 24: ["Arms levy", "orange"] };
  function legendBanners(evs) {
    if (!F.seat) return;
    const realm = new Set(F.r.map((r, i) => r[14] ? i : -1).filter(i => i >= 0)), me = F.pn[F.seat.polity];
    const mine = evs.filter(e => realm.has(e[1]) || ((e[2] === 20 || e[2] === 21 || e[2] === 13 || e[2] === 24) && e[3].includes(me))).filter(e => e[2] !== 19 && e[2] !== 15).slice(-2);
    for (const e of mine) {
      const [title, col] = KIND_TITLE[e[2]] || ["Legend", "yellow"], txt = strip(e[3]).replace(/^Year \d+: /, ""), first = txt.split(/(?<=\.)\s/)[0];
      if (!yearRecord || (KIND_RANK[e[2]] || 0) >= yearRecord[0]) yearRecord = [KIND_RANK[e[2]] || 0, first];
      toast('<span class="bh" style="color:var(--' + col + '-t)">' + title + " · " + esc(world.regions[e[1]] ? world.regions[e[1]].name : "") + "</span>" + esc(first.length > 130 ? first.slice(0, 127) + "…" : first), "legend", col);
    }
  }
  function order(i, quiet) {
    if (!X.decide(i)) return false;
    F.seat.queued.push(i);
    if (!quiet) toast("<b>Ordered:</b> " + esc(world.decisions[i][0]) + ". It is carried out across your realm tomorrow.");
    return true;
  }
