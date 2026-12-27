  // What the storyteller remembers goes into the save beside the choices: the threads still
  // live or lately closed (the sixteen latest, their last four beats), what has been announced, and when the clock last stopped.
  // The world itself is not stored, only replayed, so without this a loaded game would have
  // nothing brewing, no run-ups, and would stop again for troubles already told.
  function storyState() {
    const th = {};
    const keep = Object.entries(threads).filter(([, t]) => t.open ? F.y - (t.y || 0) <= 25 : F.y - (t.y || 0) <= 10).sort((a, b) => (b[1].y || 0) - (a[1].y || 0)).slice(0, 16);
    for (const [k, t] of keep) th[k] = Object.assign({}, t, { beats: t.beats.slice(-4) });
    return { th, sc: seenCause, sr: seenRisk, st: seenThreat, sb: seenBrew, ad: afterDue, oy: omenYear, s: story, ml: moodLog,
      mu: { n: newsMute, a: Object.fromEntries(Object.entries(alarm).filter(([, a]) => a.mute > F.y).map(([k, a]) => [k, a.mute])) } };
  }
  // (item 993: a code may come from anyone. The page draws these parts, so each is taken only as the
  // kind of thing the game itself writes; a script put where a year belongs ran in the page.)
  function storyRestore(m) {
    if (!m || typeof m !== "object") return;
    // (item 1000: the story so far was kept with the names as they were spelled then, "Haaair"; it
    // is read with a letter twice at most, as the engine writes them now: `names::ease`)
    m = JSON.parse(JSON.stringify(m).replace(/([a-z])\1\1+/gi, (s, c) => s[0] + c.toLowerCase()));
    const obj = x => x && typeof x === "object" && !Array.isArray(x) ? x : {}, num = x => typeof x === "number" && Number.isFinite(x), here = r => Number.isInteger(r) && r >= 0 && r < world.regions.length;
    const face = f => Array.isArray(f) && f.length > 5 && f.every((x, i) => i === 0 || i === 4 ? typeof x === "string" : x === null || num(x)) ? f : null;
    threads = {};
    for (const [k, t] of Object.entries(obj(m.th))) {
      const beats = t && Array.isArray(t.beats) ? t.beats.filter(b => Array.isArray(b) && num(b[0]) && num(b[1])).map(b => [b[0], b[1], String(b[2]), b[3] ? 1 : 0]) : [];
      if (beats.length) threads[k] = { key: k, beats, title: String(t.title || ""), reg: here(t.reg) ? t.reg : -1, face: face(t.face), go: String(t.go || "overview"), open: !!t.open, y: num(t.y) ? t.y : beats[beats.length - 1][0], omen: num(t.omen) ? t.omen : undefined };
    }
    seenCause = obj(m.sc); seenRisk = obj(m.sr); seenThreat = obj(m.st); seenBrew = obj(m.sb);
    afterDue = Array.isArray(m.ad) ? m.ad.filter(a => a && here(a.reg) && num(a.y) && num(a.unrest) && num(a.hunger)).map(a => Object.assign({}, a, { key: String(a.key), what: String(a.what) })) : []; omenYear = +m.oy || -99;
    moodLog = Array.isArray(m.ml) ? m.ml.filter(x => Array.isArray(x) && x.length === 4 && num(x[0]) && num(x[1]) && (x[3] === null || num(x[3]))).map(x => [x[0], x[1], String(x[2]), x[3]]).slice(-24) : [];
    // (item 1125: "don't warn me about this again for 25 years" was forgotten by the next load)
    newsMute = Object.fromEntries(Object.entries(obj(obj(m.mu).n)).filter(([k, y]) => (k === "rising" || /^\d+$/.test(k)) && num(y)));
    for (const [k, y] of Object.entries(obj(obj(m.mu).a))) if (num(y) && DANGER.some(d => d[0] === k)) alarm[k] = { on: false, y: -99, mute: y };
    if (m.s && num(m.s.quiet)) story = { quiet: m.s.quiet, told: obj(m.s.told) };
  }
  // ---------- save codes (item 285) ----------
  // Thesis: a save is the seed and the player's choices, replayed, so it is small and it never
  // goes stale on a field the engine dropped. Counter: replayed on a newer build, the map and
  // the history are not the ones that were played, and an old code might not even parse.
  // Synthesis: every code carries its format (f) and its generator (g). An older format is
  // lifted one step at a time by SAVE_STEPS, each step shipped once and never edited; the
  // engine keeps every generator that has shipped (world::GEN), so the map comes back as it
  // was, and only history runs on this build's rules. A code from a newer build is refused
  // with a reason, not half-loaded.
  const SAVE_FORMAT = 2;
  const SAVE_STEPS = {
    // 1 to 2 (0.93.0): codes gain a format and a generator. Every code before this one was made
    // on generator 1. Codes from before 0.5 counted the clock in months, not days.
    1: d => {
      const ver = String(d.v || "0.0").split(".").map(Number);
      if (ver[0] === 0 && ver[1] < 5) d.log = d.log.map(op => typeof op === "number" ? op * DAYS : op);
      return Object.assign(d, { f: 2, g: 1 });
    },
  };
  // A parsed code lifted to SAVE_FORMAT, or a reason it cannot be.
  function liftSave(d) {
    if (!d || typeof d !== "object" || !Array.isArray(d.log) || typeof d.seed !== "number" || !(d.seed > 0)) return "That is not a Strata save code.";
    let f = d.f === undefined ? 1 : d.f;
    if (!Number.isInteger(f) || f < 1) return "That is not a Strata save code.";
    if (f > SAVE_FORMAT) return "This save was made on a newer build of the game (save format " + f + ", this build reads up to " + SAVE_FORMAT + "). Open it on version " + (d.v || "a later one") + " or later.";
    while (f < SAVE_FORMAT) { d = SAVE_STEPS[f](d); if (d.f !== f + 1) return "This save could not be brought up to date. This is a bug: please report it where you got the game."; f = d.f; }
    return d;
  }
  function saveCode() { return "STRATA." + b64.to(JSON.stringify({ f: SAVE_FORMAT, v: VERSION, e: ENGINE, g: bootGen, m: RAW.map_print() >>> 0, k: worldSum(), bal: sheetNow(), seed, seat: bootSeat, sa: seatAt, era, log: LOG, st: storyState() })); }
  let autosaveWarned = false, saveNote = null;
  // ---------- the game to continue (item 559) ----------
  // Raven, 22 Dec 2026: "players trying to return to their last played saves will instead be
  // greeted with a wastefully generated world when they boot their game." Thesis (Victoria 3's
  // main menu): Continue comes first, and names the game it opens. Counter: a save here is a seed
  // and a list of choices, so its realm and its date are known only once it has been replayed,
  // which is the very wait the menu is there to spare. Synthesis: the month-end autosave leaves a
  // line beside itself (realm, order, date, when kept), as each named save already carries; an
  // autosave from before this has only its code, and its year is counted from the days in it.
  // The newest of the autosave and the named saves is the game to continue.
  // (item 723) Two builds can share a device's saves, and neither may write over a game the
  // other is playing. This build keeps its running game under SAVE_KEY and nowhere else. The
  // older build beside it keeps its own under OLD_KEY, and reads the current build's only when
  // it has none of its own. The one other write to OLD_KEY: when this build finds it cannot
  // replay the kept game as it was, it sets that game aside there before anything else (park).
  const OLD_KEY = "strata-save-old", SAVE_KEY = OLD ? OLD_KEY : "strata-save", SAVE_META = SAVE_KEY + "-meta";
  const keptAt = key => { try { const code = localStorage.getItem(key); if (!code) return null; let m = null; try { m = JSON.parse(localStorage.getItem(key + "-meta") || "null"); } catch (e) {} return Object.assign({ at: 0 }, m && typeof m === "object" ? m : {}, { code, auto: true }); } catch (e) { return null; } };
  // The older build is a second file beside this one (723). Ask for it before leaving, so a file
  // that is not there leaves the player where they stand, with the other choices. A page opened
  // from disk cannot ask, and goes.
  function toOlder(btn) {
    const go = () => { location.href = OLDER.at; }, stay = () => { const sm = btn.querySelector("small"); if (sm) sm.textContent = "Version " + OLDER.v + " could not be opened from here. The game is still kept."; btn.disabled = true; };
    if (!/^https?:$/.test(location.protocol)) return go();
    try { const x = new XMLHttpRequest(); x.open("HEAD", OLDER.at); x.onload = () => (x.status >= 200 && x.status < 300 ? go() : stay()); x.onerror = stay; x.send(); } catch (e) { stay(); }
  }
  function park(kept) {
    if (OLD || !kept || !kept.auto || !kept.code) return;
    const there = keptAt(OLD_KEY);
    if (there && !(kept.at && kept.at > there.at)) return;   // (the older build has played on since: its game stands)
    try { localStorage.setItem(OLD_KEY, kept.code); const m = Object.assign({}, kept); delete m.code; delete m.auto; delete m.seed; delete m.era; delete m.rough; localStorage.setItem(OLD_KEY + "-meta", JSON.stringify(m)); } catch (e) {}
  }
  // (item 993) A save whose code cannot be read (cut short, or not a code at all) is passed over
  // for the newest that can be, and the menu says so (`skipped`). With none readable the damaged
  // one is still offered, so the press says what is wrong with it.
  const codeReads = code => { const d = readCode(code); return !!d && typeof d === "object" && Array.isArray(d.log); };
  const yearOf = x => Number.isFinite(x.y) ? "Y " + x.y : "year unknown";
  function lastSave() {
    let best = null;
    best = keptAt(SAVE_KEY) || (OLD ? keptAt("strata-save") : null);
    let skipped = !!best && !codeReads(best.code);
    const slots = slotsRead(), sound = slots.filter(x => codeReads(x.code));
    if (skipped && sound.length) best = null; else if (best) skipped = false;
    for (const x of sound.length ? sound : slots) if (!best || (best.at && x.at > best.at)) best = x;
    if (!best) return null;
    if (skipped) best = Object.assign({}, best, { skipped });
    try {
      const d = JSON.parse(b64.from(best.code.trim().replace(/^STRATA\./, "")));
      best.seed = d.seed; best.era = d.era | 0;
      if (!Number.isFinite(best.y) || !best.y) best = Object.assign({}, best, { y: (d.era | 0) + Math.floor(d.log.reduce((a, op) => a + (typeof op === "number" ? op : 0), 0) / (12 * DAYS)) + 1, rough: true });
    } catch (e) {}
    return best;
  }
  // ---------- one running game, two tabs (item 991) ----------
  // Two tabs of the game share one autosave, and the last to close a month wrote over the other:
  // a tab left open on an old year put that year back over hours played since. The tab a game was
  // last begun or opened in is the one whose game is kept. The other says so at once, on a notice
  // that stays, and a press on it makes its own game the kept one again.
  const TAB = Math.random().toString(36).slice(2), TAB_KEY = SAVE_KEY + "-tab";
  const keepsHere = () => { try { const t = localStorage.getItem(TAB_KEY); return !t || t === TAB; } catch (e) { return true; } };
  let tabNote = null, keptCode = null, keptOps = "";
  const opsNow = () => LOG.length + ":" + LOG[LOG.length - 1];
  function claimSave(code) {
    try { localStorage.setItem(TAB_KEY, TAB); } catch (e) {}
    for (const t of [tabNote, saveNote]) if (t) t.remove();
    tabNote = saveNote = null; autosaveWarned = false;
    keptCode = null; keptOps = opsNow();
    try { if (code && localStorage.getItem(SAVE_KEY) === code) keptCode = code; } catch (e) {}
  }
  // leaving a game by the menu: kept as always, or by name where another tab's game is the kept one
  const leaveKept = () => { if (keepsHere()) autosave(); else if (started && !driftUp()) slotSave("", -1); };
  function tabLook() {
    if (!started || keepsHere() || tabNote && tabNote.isConnected) return;
    tabNote = pinned("<b>This game is not being kept.</b> A game was opened in another tab, and that one is now kept on this device. Press here to keep this one instead.", () => { claimSave(); autosave(); if (keptCode) toast("This game is the one kept on this device again.", "ok"); });
  }
  window.addEventListener("storage", e => { if (e.key === TAB_KEY) tabLook(); });
  // a notice that waits to be pressed: no clock takes it, and later notices do not push it out
  function pinned(html, open) {
    const t = toast(rich(html), "bad", null, open);
    clearTimeout(t._t1); clearTimeout(t._t2); t.onpointerenter = t.onpointerleave = null; t._pin = true;
    return t;
  }
  // (item 990) An order given since the month closed was lost with the page: a question answered,
  // the tab shut, and the question stood unanswered on return. The game is kept as the page goes
  // too, but only over this same game's own last copy: a new game in its first month, or a copy
  // another tab or an import has put there, is left as it is.
  window.addEventListener("pagehide", () => {
    if (!started || broken || MADE.busy || ENG.fresh || !keptCode || opsNow() === keptOps) return;
    try { if (localStorage.getItem(SAVE_KEY) === keptCode) autosave(); } catch (e) {}
  });
  // (item 990: at a month's end the game is kept before the page has read the new month's figures, so
  // Continue named the month before the one it opened. The days in the log are the game's own count.)
  function datedByLog(m) {
    const n = LOG.reduce((a, op) => a + (typeof op === "number" ? op : 0), 0), mo = Math.floor(n / DAYS);
    return Object.assign(m, { name: m.name.replace(/\d+$/, String(era + Math.floor(mo / 12) + 1)), y: era + Math.floor(mo / 12) + 1, mo: mo % 12, d: n % DAYS + 1 });
  }
  function autosave() {
    if (!started || driftUp()) return;
    if (!keepsHere()) { tabLook(); return; }
    try { const code = saveCode(); localStorage.setItem(SAVE_KEY, code); keptCode = code; keptOps = opsNow(); if (saveNote) { saveNote.remove(); saveNote = null; } autosaveWarned = false; try { const m = datedByLog(slotNow("")); delete m.code; localStorage.setItem(SAVE_META, JSON.stringify(m)); } catch (e) {} try { ledgerKeep(); } catch (e) {} }
    catch (e) { if (!autosaveWarned && !broken) { autosaveWarned = true; try { saveNote = pinned("<b>This game is not being kept.</b> " + (storeOpen() ? "This browser has no room left for it." : "This browser does not let the game store anything here.") + " Press here to copy its save code, which brings it back.", saveCard); } catch (_) {} } }
  }
  // ---------- the ledger of reigns (item 268) ----------
  // Raven, 30 Nov 2026, on the Your reigns list: "would be nice if it mattered somehow across
  // games. potentially achievements.. but that sounds tricky to implement at this stage, and
  // like a potential for wasted work." Thesis: a reign that leaves nothing behind once its game
  // is overwritten gives no reason to come back and beat it. Counter: achievements are a second
  // game of badges laid over the first, and they would need rules of their own to be worth
  // having. Synthesis: no badges and no new rule. Each reign's own figures (who ruled, how long,
  // what it is remembered as, its legacy) are copied to one list on the device when the game is
  // kept, a reign per row, with its world's number so the world can be played again. Nothing is
  // sent anywhere. The title menu (559) opens the list.
  // may this page keep anything on the device at all? (a frame with storage blocked may not)
  const storeOpen = () => { try { localStorage.getItem(SAVE_KEY); return true; } catch (e) { return false; } };
  const REIGNS_KEY = "strata-reigns", REIGNS_MAX = 80;
  function ledgerRead() { try { const s = JSON.parse(localStorage.getItem(REIGNS_KEY) || "[]"); return Array.isArray(s) ? s.filter(x => x && typeof x.k === "string" && x.seed >= 1) : []; } catch (e) { return []; } }
  function ledgerWrite(L) { try { localStorage.setItem(REIGNS_KEY, JSON.stringify(L)); return true; } catch (e) { return false; } }
  // copy this game's reigns into the ledger: a reign is one row for good, named by its world,
  // its seat and the year it began, so a game loaded and played again writes over its own rows
  function ledgerKeep() {
    const s = F.seat; if (!s || !s.reigns || !s.reigns.length) return;
    const L = ledgerRead(), w = [seed, era, bootGen, bootSeat].join("."), sr = F.r[s.region], realm = sr && F.pn[sr[1]] || "";
    // (a game begun on the seat the world offers has no seat of its own in its save: the first
    // row written for the game names the region it sat in then, and later rows copy it)
    const kin = L.find(x => x.k.startsWith(w + ".")), seat = bootSeat >= 0 ? bootSeat : kin ? kin.seat : s.region;
    for (const r of s.reigns) {
      const d = reignData(r); if (!d || d.fresh) continue;
      const k = w + "." + r[1], i = L.findIndex(x => x.k === k), old = i >= 0 ? L[i] : null, open = r[2] < 0;
      const one = { k, seed, era, gen: bootGen, seat, mode: r[0], from: r[1], to: open ? F.y : r[2], open, as: d.name, legacy: Math.round(r[11] - r[12]), aims: r[10] | 0,
        realm: old && old.realm ? old.realm : realm, at: old && !old.open && !open ? old.at : Date.now(), v: VERSION };
      if (old) L[i] = one; else L.push(one);
    }
    L.sort((a, b) => b.at - a.at || b.from - a.from);
    ledgerWrite(L.slice(0, REIGNS_MAX));
  }
  // (a save is its world's seed and every choice made, played again: a long game takes a while)
  const REPLAY_NOTE = "A save is replayed from its first day, so a long game takes longer.";
  // a save code read, or null
  const readCode = code => { try { return JSON.parse(b64.from(String(code).trim().replace(/^STRATA\./, ""))); } catch (e) { return null; } };
  // (item 720) a load, behind the loading plate, on an engine started with the save's own
  // balance figures; kept is what the save list knows of the game (realm, order, date), for the
  // card that says so when the replay is another game (721)
  // A code opened: the save, lifted to this build's format, or the reason it cannot be loaded.
  // Nothing on screen is touched.
  function openCode(code) {
    let d = readCode(code);
    if (!d) return "That is not a Strata save code.";
    d = liftSave(d);
    if (typeof d === "string") return d;
    // every op must be one this build knows, before the game on screen is touched: a code from a
    // newer build can name an op this one lacks, and a half-replayed world would then be autosaved
    const okOp = op => typeof op === "number" ? Number.isInteger(op) && op >= 0 && op <= 1e7
      : Array.isArray(op) && Number.isInteger(op[0]) && op[0] > 0 && op[0] < OPS.length && op.slice(1).every(a => a === null || (typeof a === "number" && Number.isFinite(a)));
    if (!d.log.every(okOp)) return "This save names a choice this build does not know. It was probably made on a newer build: open it on version " + (d.v || "a later one") + " or later.";
    return d;
  }
  function loadSlowly(what, code, kept, done) {
    const d = openCode(code);
    if (typeof d === "string") { done(d); return; }   // (refused before any engine is started for it)
    slowlyOn(what, REPLAY_NOTE, sheetOf(d), () => done(loadCode(code, false, kept)), { seed: d.seed, era: d.era | 0, gen: d.g >= 1 && d.g <= RAW.gen() ? d.g : RAW.gen(), back: true, replay: d,
      // (item 865) no engine could be started on this save's figures: nothing was opened or changed
      fail: e => done("The engine could not be started for this save, so it was not opened. It is still kept. (" + String((e && e.message) || e).slice(0, 120) + ")") });
  }
  // (item 902) A load that throws partway must not end on a menu that says nothing: the plate
  // would lift on the title menu as if Continue had never been pressed. The fault is named, no
  // game is left half-opened to be autosaved, and the kept save is untouched.
  function loadCode(code, noBack, kept) {
    try { return loadCode1(code, noBack, kept); }
    catch (e) {
      if (broken) throw e;   // the engine stopped: its own card says so
      started = false; blank = true; sel = -1;
      return "This save stopped while it was loading, so it was not opened. It is still kept. (" + String((e && e.message) || e).slice(0, 120) + ")";
    }
  }
  function loadCode1(code, noBack, kept) {
    const d = openCode(code);
    if (typeof d === "string") return d;
    pause();   // (a card over the game stops its clock: item 516)
    // (the game on screen, to go back to if this one cannot be replayed; an engine just started
    // for this save holds no game, and the one it replaced ran on other figures)
    let before = MADE.back; MADE.back = null;   // (item 865: taken before the engine was changed for one holding this save's world)
    if (!before && started && !ENG.fresh) { try { before = saveCode(); } catch (e) {} }
    seed = d.seed; era = d.era | 0; sel = -1;
    const wasBlank = blank;   // (item 559) loaded from the title menu: the frame has not been sized yet
    const hasGen = d.g >= 1 && d.g <= RAW.gen();
    boot(seatOf(d), hasGen ? d.g : RAW.gen()); bootSeat = d.seat >= 0 ? d.seat | 0 : -1;   // (the game still has no seat of its own: its link and its reigns say so)
    // (item 869) the list may have been played already, in a helper beside the page: then its engine takes this one's place
    try { if (!replayTake(d)) for (const op of d.log) { if (typeof op === "number") for (let i = 0; i < op; i++) RAW.step(); else RAW[OPS[op[0]]](...op.slice(1)); } }
    catch (e) {
      if (broken) throw e;   // the engine stopped: its own card says so, and the autosave is untouched
      if (before && !noBack) { const back = loadCode(before, true); return "That save could not be replayed on this build, so the game you had is back" + (back ? ". " + back : "."); }
      started = false; sel = -1; boot(-1); if (wasBlank) fit(); startCard(); render(); return "That save could not be replayed on this build.";
    }
    LOG = d.log; pull(); sel = F.seat ? F.seat.region : sel; histReset(); histTick(); fitRealm();
    try { storyRestore(d.st); } catch (e) {}
    started = true; madeRest(); $("card").hidden = true; $("card").classList.remove("start", "title"); overlay = "realm"; $("overlay").value = "realm"; if (wasBlank) fit(); render(); clockLook(); claimSave(code); plogStart("loaded");
    if (hasGen && d.k && d.k === worldSum()) return "";
    // (item 721) the replay is another game than the one saved: never silently. The clock stays
    // stopped on a card that shows both and offers what can honestly be done.
    driftCard(d, kept, !hasGen ? "gen" : !d.k ? "blind" : d.m === undefined || d.m === (RAW.map_print() >>> 0) ? "rules" : "map");
    return "";
  }
  // ---------- a save that came back as another game (item 721) ----------
  // Thesis: load it and say so in a line, as before. Counter (the Wuliuan playtest, 22 Dec): the
  // line was a toast gone in six seconds over a realm of another order, and the next autosave
  // wrote the stranger over the player's game. Synthesis: a card that holds the clock. Badges
  // first: the game as it was kept beside the game as it replayed. Then three ways on: play this
  // one, begin a new one, or copy the code out for the version that made it. The kept game is
  // not written over until the player chooses to play on.
  const driftUp = () => !$("card").hidden && !!$("card").querySelector(".drift");
  function driftCard(d, kept, why) {
    pause(); park(kept);
    const c = $("card"); c.hidden = false; c.classList.remove("start", "title");
    const s = F.seat, sr = s ? F.r[s.region] : null;
    const row = (label, realm, mode, date, v) => '<div class="badges"><span class="lbl">' + label + "</span> " + (realm ? badge(realm, MODE_INK[mode] || "gray") : "") + (date ? badge(date) : "") + (v ? badge("v" + v) : "") + "</div>";
    const day = (y, mo, dd) => "Y " + y + " · " + String(dd || 1).padStart(2, "0") + " " + (MONTH_NAMES[mo] || "");
    const k = kept && kept.realm ? kept : null, ver = d.v || "";
    const cause = { rules: "This build's rules differ from those of version " + (ver || "the one that made it") + ", so the same choices led somewhere else.", map: "This build draws this world's map differently, so the same choices led somewhere else.", gen: "This build does not have the map maker this save was made with (generator " + d.g + "), so the choices were replayed on another map.", blind: "This save is from before saves carried a checksum, so nothing can tell whether history came out as you played it." }[why];
    c.innerHTML = '<div class="drift"><h2>' + (why === "blind" ? "This save may have changed" : "This save came back changed") + "</h2>" +
      (k ? row("kept", k.realm, k.mode, day(k.y, k.mo, k.d), k.v || ver) : ver ? row("kept", "", 0, "", ver) : "") +
      row("replayed", sr ? F.pn[sr[1]] : "", sr ? sr[0] : 4, day(F.y + 1, F.mo, (F.d || 0) + 1), VERSION) +
      '<div class="muted">' + rich("A save is a world's number and your choices, replayed from the first day. " + cause) + "</div>" +
      '<div class="decs">' + (OLDER && !OLD && why === "rules" ? '<button id="drift-old" aria-pressed="true"><span>Open it in version ' + esc(OLDER.v) + "</span><small>the game as you left it, under the rules it was played on</small></button>" : "") + '<button id="drift-on"><span>Play on from here</span><small>the game as it replayed. It takes the kept game\'s place at the next month\'s end</small></button>' +
      '<button id="drift-new"><span>New game</span><small>a new world. The kept game stays under Continue until a new one has run a month</small></button>' +
      '<button id="drift-copy"><span>Copy the save code</span><small>' + (ver ? "it replays as you left it on version " + esc(ver) : "to keep it as it is") + '</small></button></div><div class="muted" id="driftmsg"></div></div>';
    $("drift-on").onclick = () => { c.hidden = true; };
    $("drift-new").onclick = () => { started = false; PL.run = null; sel = -1; seed = rollSeed(); slowlyOn("Running history to year " + era, "The world is made and its history run from the Severance to the year you arrive. A few seconds.", null, () => { boot(-1); startCard(); render(); }); };
    if ($("drift-old")) $("drift-old").onclick = () => toOlder($("drift-old"));
    $("drift-copy").onclick = () => copyText("STRATA." + b64.to(JSON.stringify(d)), y => { $("driftmsg").textContent = y ? "Copied." : "This browser blocked the copy. The code is in the box: copy it by hand."; });
  }
  // ---------- save slots (item 113) ----------
  // Thesis (Victoria 3, Crusader Kings 3): a list of named saves on the device, each showing its
  // realm, its date and when it was kept; save over one, load one, delete one. Counter: each save
  // here is a whole game's code, and a browser keeps a few megabytes a site, so a list that
  // grows without end fails one day in the middle of a save. Synthesis: up to SLOTS_MAX named
  // saves beside the month-end autosave, newest first, each the same code the Save button gives;
  // a save the device has no room for says so and keeps the ones it had; a delete asks once, on
  // its own button, never in a browser dialog.
  const SLOTS_KEY = "strata-slots", SLOTS_MAX = 12, MODE_INK = ["yellow", "blue", "red", "purple", "gray"];
  function slotsRead() { try { const s = JSON.parse(localStorage.getItem(SLOTS_KEY) || "[]"); return Array.isArray(s) ? s.filter(x => x && typeof x.code === "string") : []; } catch (e) { return []; } }
  function slotsWrite(s) { try { localStorage.setItem(SLOTS_KEY, JSON.stringify(s)); return true; } catch (e) { return false; } }
  function slotNow(name) {
    const sr = F.seat ? F.seat.region : -1, s = sr >= 0 ? F.r[sr] : null;
    return { name: String(name || "").trim().slice(0, 40) || (s ? F.pn[s[1]] : "A game") + ", year " + (F.y + 1), realm: s ? F.pn[s[1]] : "", mode: s ? s[0] : 4, y: F.y + 1, mo: F.mo, d: (F.d || 0) + 1, at: Date.now(), v: VERSION, code: saveCode() };
  }
  // keep a game: as a new slot (k < 0) or over slot k; false where the device has no room
  function slotSave(name, k) {
    const s = slotsRead(), one = slotNow(name);
    if (k >= 0 && s[k]) { s.splice(k, 1); }
    else if (s.length >= SLOTS_MAX) return "All " + SLOTS_MAX + " places are taken. Save over one, or delete one first.";
    s.unshift(one);
    return slotsWrite(s) ? "" : !storeOpen() ? "This browser does not let the game store anything here. Copy the code below and keep it elsewhere." : "This device has no room left for another save. Delete one, or copy the code below and keep it elsewhere.";
  }
  function slotRow(x, k) {
    const when = new Date(x.at), stamp = isNaN(when) ? "" : when.toLocaleDateString(undefined, { day: "numeric", month: "short" }) + " " + when.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
    return '<div class="slot" data-slot="' + k + '"><div class="badges">' + badge(x.realm || "?", MODE_INK[x.mode] || "gray") + badge(yearOf(x) + (Number.isFinite(x.y) ? " · " + String(x.d || 1).padStart(2, "0") + " " + (MONTH_NAMES[x.mo] || "") : "")) + (codeReads(x.code) ? "" : badge("damaged", "red", "This save's code is cut short or changed, and cannot be read")) + (x.v && x.v !== VERSION ? badge("v" + x.v, "orange", "Made on an earlier build: it loads, and history is replayed under this one's rules") : "") + '</div><b>' + esc(x.name || "A game") + '</b><small class="muted">kept ' + esc(stamp) + '</small><div class="row">' +
      '<button data-slotgo="load">Load</button>' + (started ? '<button data-slotgo="over">Save over</button>' : "") + '<button data-slotgo="del">Delete</button></div></div>';
  }
  function saveCard() {
    pause();   // (a card over the game stops its clock: item 516)
    const c = $("card"); c.hidden = false; c.classList.remove("start");
    const box = 'width:100%;box-sizing:border-box;background:#1d2021;color:#ebdbb2;border:1px solid #665c54;font-family:monospace;font-size:12px;line-height:1.3;padding:6px;word-break:break-all';
    let code = ""; if (started) { try { code = saveCode(); } catch (e) { code = ""; } }
    const slots = slotsRead(), list = slots.length ? '<div class="slots">' + slots.map(slotRow).join("") + "</div>" : '<div class="muted">' + esc(started ? "No games kept by name on this device yet." : "No games kept by name on this device. Paste a code below instead.") + "</div>";
    const name = started && F.seat ? F.pn[F.r[F.seat.region][1]] + ", year " + (F.y + 1) : "";
    c.innerHTML = started
      ? '<div><h2>Save and load</h2><div class="row"><input type="text" id="slotname" maxlength="40" value="' + esc(name) + '" aria-label="Name of the save"><button id="slotnew">Save as new</button></div><div class="muted" id="slotmsg"></div>' + list +
        '<h3>Share</h3><div class="row"><button data-copylink="1">Copy this world\'s link</button>' + (F.seat && F.seat.reigns.length ? '<button data-copyreign="' + (F.seat.reigns.length - 1) + '">Copy your reign as text</button>' : "") + '<span class="muted copymsg"></span></div><div class="muted">' + rich("The link opens this world, in this era, with your realm picked: a friend plays it from the start. The reign is its figures and its chronicle, as plain text.") + "</div>" +
        '<h3>Save code</h3><div class="muted">' + rich("This game as text, for another device or a backup. It works on version " + VERSION + ". The game is also kept on this device at the end of every month.") + '</div><textarea id="savecode" rows="3" style="' + box + '" spellcheck="false"></textarea><div class="muted" id="savemsg"></div><div class="row"><button id="savecopy">Copy code</button><button id="saveload">Load the code in the box</button><button id="goon">Close</button></div></div>'
      : '<div><h2>Load a game</h2><div class="muted" id="slotmsg"></div>' + list + '<h3>Save code</h3><div class="muted">' + rich("Or paste a save code into the box, then load it.") + '</div><textarea id="savecode" rows="3" style="' + box + '" spellcheck="false" placeholder="STRATA.…"></textarea><div class="muted" id="savemsg"></div><div class="row"><button id="saveload">Load the code in the box</button><button id="goon">Back</button></div></div>';
    $("savecode").value = code;
    if ($("slotnew")) $("slotnew").onclick = () => { const m = slotSave($("slotname").value, -1); saveCard(); $("slotmsg").textContent = m || "Kept."; };
    c.querySelectorAll(".slot button").forEach(b => b.onclick = () => {
      const go = b.dataset.slotgo, own = slots[+b.closest(".slot").dataset.slot];
      // (item 991: the list may have changed in another tab since it was drawn, so the row's own save is looked for, not its place)
      const k = own ? slotsRead().findIndex(s => s.code === own.code && s.at === own.at) : -1, x = slotsRead()[k];
      if (!x) { saveCard(); $("slotmsg").textContent = "The list had changed in another tab. This is how it stands now."; return; }
      if (go === "load") { const was = started; loadSlowly("Loading " + x.name, x.code, x, m => { if (m) { if (!started && !was) { $("slotmsg").textContent = m; return; } saveCard(); $("slotmsg").textContent = m; } }); return; }
      if (go === "over") { const m = slotSave(x.name, k); saveCard(); $("slotmsg").textContent = m || "Kept over " + x.name + "."; return; }
      // a delete asks once, on the button itself
      if (b.dataset.sure) { const s = slotsRead(); s.splice(k, 1); slotsWrite(s); saveCard(); $("slotmsg").textContent = "Deleted " + x.name + "."; return; }
      b.dataset.sure = "1"; b.textContent = "Delete for good?"; b.classList.add("warn");
    });
    if (started && !code) $("savemsg").textContent = "The code could not be made. This is a bug: please report it where you got the game.";
    if ($("savecopy")) $("savecopy").onclick = () => {
      const t = $("savecode"); t.focus(); t.select(); let ok = false;
      try { ok = document.execCommand("copy"); } catch (e) {}
      const done = y => { $("savemsg").textContent = y ? "Copied, " + t.value.length + " characters." : "This browser blocked the copy. The code is selected: copy it by hand."; };
      if (ok || !navigator.clipboard) done(ok); else navigator.clipboard.writeText(t.value).then(() => done(true), () => done(false));
    };
    $("saveload").onclick = () => { const v = $("savecode").value.trim(); if (!v) { $("savemsg").textContent = "The box is empty. Paste a save code first."; return; } const was = started; loadSlowly("Loading the save", v, null, m => { if (m) { if (!started && !was) { $("savemsg").textContent = m; return; } saveCard(); $("savemsg").textContent = m; } }); };
    $("goon").onclick = () => { if (started) c.hidden = true; else startCard(); };
  }
  // What this build is and how it was made. Reached from the start screen and from the menu.
  // ---------- something to share (item 223) ----------
  // Thesis (the engagement lens's relatedness gap, critique round 2): a player who can hand a
  // friend the same world, or tell what happened in it, brings the game a second player. Counter:
  // sharing usually means a server, and Strata has none. Synthesis: the world travels in the
  // link (its number, era, map maker and seat, after the #, so it never reaches any server), and
  // a reign's story is copied as plain text for any chat or forum. A link opened starts on the
  // start card of that world with that seat picked; nothing is played for the friend.
  // Where a shared link sends a friend. The downloaded file's own address is a path on this
  // player's disk, and an itch.io frame's address changes with every upload, so from those the
  // link names the public copy instead.
  const SHARE_AT = "https://ghosthermes.github.io/Strata/";
  function worldLink(local) {
    const away = location.protocol === "file:" || /(^|\.)itch\.zone$/.test(location.hostname);
    const at = !local && away ? SHARE_AT : String(location.href).replace(/#.*$/, "");
    return at + "#world=" + seed + "&era=" + era + "&gen=" + bootGen + (bootSeat >= 0 ? "&seat=" + bootSeat : sel >= 0 ? "&seat=" + sel : "");
  }
  // the world a link names, or null: { seed, era, gen, seat }
  function linkWorld() {
    const m = String(location.hash || "").replace(/^#/, ""), q = {};
    for (const kv of m.split("&")) { const [k, v] = kv.split("="); if (k) q[k] = v; }
    const s = +q.world;
    if (!(s >= 1 && s <= 1e9 && Number.isInteger(s))) return null;
    const e = +q.era;
    return { seed: s, era: [0, 80, 160, 240].includes(e) ? e : 160, gen: +q.gen >= 1 ? +q.gen | 0 : 0, seat: q.seat !== undefined && +q.seat >= 0 ? +q.seat | 0 : -1 };
  }
  // keep the address bar on the world being played, so copying it from there works too
  function markLink() { try { history.replaceState(null, "", worldLink(true)); } catch (e) {} }
  // Text to the clipboard; ok(true) when it got there. A page from a file or in a frame may be
  // refused the clipboard; then the text is offered in a box, selected, to copy by hand.
  function copyText(text, ok) {
    const done = y => { if (!y) { const c = $("card"), t = document.createElement("textarea"); t.className = "copybox"; t.value = text; t.rows = 6; t.readOnly = true; (c.hidden ? document.body : c.firstElementChild || c).appendChild(t); t.focus(); t.select(); } ok && ok(y); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(text).then(() => done(true), () => done(false));
    else { const t = document.createElement("textarea"); t.value = text; t.style.position = "fixed"; t.style.opacity = "0"; document.body.appendChild(t); t.select(); let y = false; try { y = document.execCommand("copy"); } catch (e) {} t.remove(); done(y); }
  }
  // A reign as text: who, where, the figures from start to end, the chronicle's lines for the
  // realm in those years, and the link to the world.
  function reignText(k) {
    const s = F.seat; if (!s || !s.reigns.length) return "";
    const r = s.reigns[k === undefined ? s.reigns.length - 1 : k], d = reignData(r); if (!d) return "";
    const realm = F.pn[s.polity] || "", seat = world.regions[s.region] ? world.regions[s.region].name : "";
    const [, from, to] = r, until = to < 0 ? F.y : to, mine = new Set(F.r.map((x, i) => x[14] ? i : -1).filter(i => i >= 0));
    const lines = events.filter(e => e[0] >= from && e[0] <= until && (mine.has(e[1]) || e[2] === 19 || e[2] === 20 || e[2] === 21 || e[2] === 24)).map(e => "Y " + e[0] + "  " + strip(e[3]).replace(/^Years? [\d–-]+:\s*/, ""));
    const keep = lines.length > 40 ? lines.slice(0, 15).concat(["… " + (lines.length - 35) + " more lines …"], lines.slice(-20)) : lines;
    return ["STRATA " + VERSION + ": " + realm + ", seat " + seat + " (world " + seed + ", arrived year " + era + ")",
      d.head + (d.name ? ", remembered as " + d.name : d.fresh ? ". This reign has only just begun." : ""), "",
      ...d.rows.map(([label, v]) => label.replace(/<[^>]+>/g, "") + ": " + String(v).replace(/<[^>]+>/g, "")), "",
      ...(keep.length ? ["The chronicle:", ...keep, ""] : []),
      "Play this world: " + worldLink()].join("\n");
  }
  // the buttons, wherever a card shows them
  document.addEventListener("click", e => {
    const b = e.target.closest("[data-copyreign], [data-copylink]"); if (!b) return;
    const msg = b.parentElement.querySelector(".copymsg"), say = t => { if (msg) msg.textContent = t; };
    const text = b.dataset.copyreign !== undefined ? reignText(+b.dataset.copyreign) : worldLink();
    if (!text) { say("Nothing to copy yet."); return; }
    copyText(text, y => say(y ? (b.dataset.copyreign !== undefined ? "The reign is copied, as text." : "The link is copied. It opens this world, with this seat picked.") : "This browser blocked the copy. The text is in the box: copy it by hand."));
  });
