  // What the storyteller remembers goes into the save beside the choices: the threads still
  // live or lately closed (the sixteen latest, their last four beats), what has been announced, and when the clock last stopped.
  // The world itself is not stored, only replayed, so without this a loaded game would have
  // nothing brewing, no run-ups, and would stop again for troubles already told.
  function storyState() {
    const th = {};
    const keep = Object.entries(threads).filter(([, t]) => t.open ? F.y - (t.y || 0) <= 25 : F.y - (t.y || 0) <= 10).sort((a, b) => (b[1].y || 0) - (a[1].y || 0)).slice(0, 16);
    for (const [k, t] of keep) th[k] = Object.assign({}, t, { beats: t.beats.slice(-4) });
    return { th, sc: seenCause, sr: seenRisk, st: seenThreat, sb: seenBrew, ad: afterDue, oy: omenYear, s: story };
  }
  function storyRestore(m) {
    if (!m || typeof m !== "object") return;
    const obj = x => x && typeof x === "object" && !Array.isArray(x) ? x : {};
    threads = {};
    for (const [k, t] of Object.entries(obj(m.th))) if (t && Array.isArray(t.beats)) threads[k] = t;
    seenCause = obj(m.sc); seenRisk = obj(m.sr); seenThreat = obj(m.st); seenBrew = obj(m.sb);
    afterDue = Array.isArray(m.ad) ? m.ad : []; omenYear = +m.oy || -99;
    if (m.s && typeof m.s.quiet === "number") story = { quiet: m.s.quiet, told: obj(m.s.told) };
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
    if (!d || typeof d !== "object" || !Array.isArray(d.log) || !(d.seed > 0)) return "That is not a Strata save code.";
    let f = d.f === undefined ? 1 : d.f;
    if (!Number.isInteger(f) || f < 1) return "That is not a Strata save code.";
    if (f > SAVE_FORMAT) return "This save was made on a newer build of the game (save format " + f + ", this build reads up to " + SAVE_FORMAT + "). Open it on version " + (d.v || "a later one") + " or later.";
    while (f < SAVE_FORMAT) { d = SAVE_STEPS[f](d); if (d.f !== f + 1) return "This save could not be brought up to date. This is a bug: please report it where you got the game."; f = d.f; }
    return d;
  }
  function saveCode() { return "STRATA." + b64.to(JSON.stringify({ f: SAVE_FORMAT, v: VERSION, e: ENGINE, g: bootGen, m: RAW.map_print() >>> 0, k: worldSum(), seed, seat: bootSeat, era, log: LOG, st: storyState() })); }
  function autosave() { try { if (started) localStorage.setItem("strata-save", saveCode()); } catch (e) {} }
  function loadCode(code) {
    let d;
    try { d = JSON.parse(b64.from(String(code).trim().replace(/^STRATA\./, ""))); } catch (e) { return "That is not a Strata save code."; }
    d = liftSave(d);
    if (typeof d === "string") return d;
    if (timer) play();
    seed = d.seed; era = d.era | 0; sel = -1;
    const hasGen = d.g >= 1 && d.g <= RAW.gen();
    boot(d.seat, hasGen ? d.g : RAW.gen());
    for (const op of d.log) { if (typeof op === "number") for (let i = 0; i < op; i++) RAW.step(); else RAW[OPS[op[0]]](...op.slice(1)); }
    LOG = d.log; pull(); sel = F.seat ? F.seat.region : sel;
    try { storyRestore(d.st); } catch (e) {}
    started = true; $("card").hidden = true; $("card").classList.remove("start"); overlay = "realm"; $("overlay").value = "realm"; render(); plogStart("loaded");
    if (!hasGen) return "Loaded, but this build does not have the map maker this save was made with (generator " + d.g + "), so your choices were replayed on a new map. History will not be the one you played.";
    if (d.k && d.k === worldSum()) return "";
    const sameMap = d.m === undefined || d.m === (RAW.map_print() >>> 0);
    if (d.k) return (sameMap ? "Loaded, on the map you played. " : "Loaded, but the map came out differently. ") + "This save was made on an earlier build of the game (engine " + (d.e || "unknown") + ", this is " + ENGINE + "). Your choices were replayed under this build's rules, and history came out differently from the one you played.";
    return "Loaded. This save is from before saves carried a checksum, so there is no telling whether history came out the same as the one you played.";
  }
  function saveCard() {
    if (timer) play();
    const c = $("card"); c.hidden = false; c.classList.remove("start");
    const box = 'width:100%;box-sizing:border-box;background:#1d2021;color:#ebdbb2;border:1px solid #665c54;font-family:monospace;font-size:12px;line-height:1.3;padding:6px;word-break:break-all';
    let code = ""; if (started) { try { code = saveCode(); } catch (e) { code = ""; } }
    c.innerHTML = started
      ? '<div><h2>Save and load</h2><div class="muted">' + rich("Your game is kept on this device at the end of every month. The code below is this same game as text: copy it anywhere, or open it on another device. It works on version " + VERSION + ".") + '</div><textarea id="savecode" rows="5" style="' + box + '" spellcheck="false"></textarea><div class="muted" id="savemsg"></div><div class="row"><button id="savecopy">Copy code</button><button id="saveload">Load the code in the box</button><button id="goon">Close</button></div></div>'
      : '<div><h2>Load a game</h2><div class="muted">' + rich("Paste a save code into the box, then load it. You get a code from the Save button once a game is running.") + '</div><textarea id="savecode" rows="5" style="' + box + '" spellcheck="false" placeholder="STRATA.…"></textarea><div class="muted" id="savemsg"></div><div class="row"><button id="saveload">Load the code in the box</button><button id="goon">Back</button></div></div>';
    $("savecode").value = code;
    if (started && !code) $("savemsg").textContent = "The code could not be made. This is a bug: please report it where you got the game.";
    if ($("savecopy")) $("savecopy").onclick = () => {
      const t = $("savecode"); t.focus(); t.select(); let ok = false;
      try { ok = document.execCommand("copy"); } catch (e) {}
      const done = y => { $("savemsg").textContent = y ? "Copied, " + t.value.length + " characters." : "This browser blocked the copy. The code is selected: copy it by hand."; };
      if (ok || !navigator.clipboard) done(ok); else navigator.clipboard.writeText(t.value).then(() => done(true), () => done(false));
    };
    $("saveload").onclick = () => { const v = $("savecode").value.trim(); if (!v) { $("savemsg").textContent = "The box is empty. Paste a save code first."; return; } const was = started, m = loadCode(v); if (m) { if (!started && !was) { $("savemsg").textContent = m; return; } saveCard(); $("savemsg").textContent = m; } };
    $("goon").onclick = () => { if (started) c.hidden = true; else startCard(); };
  }
  // What this build is and how it was made. Reached from the start screen and from the menu.
