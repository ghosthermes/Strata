  // ---------- frame sizing ----------
  // the letter everything is measured in, in pixels. It grows with the frame up to about 1330 wide
  // and then holds; past 2210 wide it grows again, so a screen of 2560 or 3840 dots across is not
  // left with letters made for 1920 (item 1091)
  function uiLetter(w, portrait) { return Math.max(11, Math.min(Math.max(17, w / 130), portrait ? w / 27 : w / 78)); }
  // (item 1091, Ghosthermes: "provide a ui scale slider in settings") the size picked, and the most
  // this window can take: the frame stays 60 letters across, so Settings can always be reached and
  // the size put back. The pick itself is kept, and comes back with a wider window.
  function uiMost() {
    const fr = $("frame"), w = fr.clientWidth, tall = fr.clientHeight > w;
    return tall || !w ? 1.3 : Math.max(1, Math.min(2, Math.floor(w / uiLetter(w, tall) / 60 * 20 + 1e-6) / 20));
  }
  function uiSize() { const v = +VIEW.uis; return Math.max(0.8, Math.min(uiMost(), v > 0 ? v : 1)); }
  function fit() {
    const fr = $("frame"), w = fr.clientWidth, portrait = fr.clientHeight > w;
    fr.style.setProperty("--fs", uiLetter(w, portrait) + "px");
    fr.style.setProperty("--fw", w + "px");   // (item 550) the docked page takes its width from the frame's
    snug(); sizeMap(); drawMap(); shDirty = true;
  }
  // (item 969) how many letters the frame is across, by its width and by the text size picked on the
  // View card: under 85 the page beside the map is laid out for a narrow screen, under 74 closer still
  function snug() {
    const fr = $("frame"); fr.style.setProperty("--uis", uiSize());
    const u = parseFloat(fr.style.getPropertyValue("--fs")) * (parseFloat(fr.style.getPropertyValue("--uis")) || 1), n = fr.clientWidth / u;
    document.body.classList.toggle("snug", n < 85); document.body.classList.toggle("snugger", n < 74);
    if (started && F && F.seat) { drawLogo(); renderTicker(); }   // (the word first: the bar's figures have what it leaves)
  }
  // The map box changes size whenever the bars around it do (a new ticker cell, a wrapped
  // top bar). Re-measure then, or the borders drift off the land they belong to.
  if (window.ResizeObserver) new ResizeObserver(() => { if (W) { sizeMap(); drawMap(); shDirty = true; } }).observe($("map").parentElement);

  // ---------- engine ----------
  function hasSave() { return !!(keptAt(SAVE_KEY) || (OLD && keptAt("strata-save"))); }
  // (item 559) no world has been made for the start card yet, or the one in the engine is a game
  // that was left: the title menu stands in for the start card until a world is made
  let blank = true;
  function boot(seat, gen) {
    blank = false;
    bootGen = gen || RAW.gen();
    ENG.fresh = false;   // (item 720) this engine holds a game now
    const t0 = BENCH ? performance.now() : 0;
    // (item 865) the engine may already hold this very world, made beside the page with nobody
    // seated: then the seat is all that is left to take, and the game is the same game
    const made = ENG.made === madeKey(seed, era, bootGen, ENG.tries); ENG.made = null;
    if (!(made && (seat === -1 || (RAW.reseat && X.reseat(seat))))) X.new_game_gen(seed, seat, era, bootGen);
    LOG = []; bootSeat = seat;
    const t1 = BENCH ? performance.now() : 0;
    X.world_json(); world = read(); W = world.W; H = world.H; groundLoad();
    if (BENCH) { BENCH.boot.push({ era, seed, made, engine: t1 - t0, world: performance.now() - t1 }); BENCH.worldBytes = BENCH.frameBytes; }
    fallen = false; moodLog = []; events = []; openEv = new Set(); figures = []; borderCells = null; chartGeo = null; sparks = []; bursts = []; sh = null; alarm = {}; newsMute = {}; causeRung = {}; threads = {}; seenCause = {}; seenRisk = {}; seenThreat = {}; seenBrew = {}; afterDue = []; omenYear = -99; story = { quiet: -99, told: {} };
    pull();
    seatAt = F.seat.region;   // (item 720) the seat as taken, kept in the save: the offer is a rule that can change
    if (sel < 0 || seat >= 0) { sel = F.seat.region; X.frame_json(sel); F.sel = read().sel; }
    // the map opens on the whole realm offered (item 451), not on the rectangle's middle
    if (sel >= 0) fitRealm();
    histReset(); histTick();
    markLink();   // the address names this world and seat (item 223)
  }
  // Another realm chosen on the start card (Raven's QA note, 5 Dec 6:36 PM PT: each pick froze the
  // page for about ten seconds). History up to the start does not depend on who will sit where, so
  // the engine keeps the world as it stood before any seat was taken and only the seat changes:
  // a moment, not the whole history again. The map, the ground and the living map stay as they
  // are. Where the engine has no unseated world (a day has been played), the whole boot runs.
  function reseat(seat) {
    if (!RAW.reseat || !X.reseat(seat)) return boot(seat, bootGen);
    LOG = []; bootSeat = seat;
    fallen = false; moodLog = []; events = []; openEv = new Set(); figures = []; borderCells = null; chartGeo = null; sparks = []; bursts = []; sh = null; alarm = {}; newsMute = {}; causeRung = {}; threads = {}; seenCause = {}; seenRisk = {}; seenThreat = {}; seenBrew = {}; afterDue = []; omenYear = -99; story = { quiet: -99, told: {} };
    LIV.F = null; LIV.armies = null;
    pull(); seatAt = F.seat.region;
    sel = F.seat.region; X.frame_json(sel); F.sel = read().sel;
    if (sel >= 0) fitRealm();
    histReset(); histTick();
    markLink();   // the address names this world and seat (item 223)
  }
  // What takes the engine seconds (a new world, another era, the main menu) says so first, on the
  // card, and runs once the page has drawn it: a still card, not a frozen one (rule 388: no motion).
  function making(what, then) {
    $("card").hidden = false; $("card").classList.add("start");
    $("card").innerHTML = '<div class="making"><h2>' + esc(what) + "</h2><div class=\"muted\">" + rich("History is being run from the Severance to the year you arrive. This takes a few seconds.") + "</div></div>";
    // (item 720) a new world is made on the sheet as written, whatever the last game loaded ran on
    requestAnimationFrame(() => setTimeout(() => worldOn(null).then(() => null, e => e || new Error("engine")).then(e => { if (!(e && engineFailed(null, e))) then(); }), 0));
  }
  function pull() {
    X.frame_json(sel);
    F = read();
    events.push(...F.ev); figures.push(...F.figs);
  }
  // ---------- threads: every strand of trouble keeps its own short history ----------
  // A thread is one trouble in one place, with a face where the engine has one. It gathers
  // dated beats as it grows. An omen is a beat that says a stop may be coming: it arrives as a
  // letter, years ahead where the engine can see that far. When the clock does stop, the card
  // shows the run-up, so the stop reads as the peak of something that was coming. Some years
  // after, the storyteller writes how it turned out. (RimWorld again: build-up, peak, rest.)
  const AFTER = 3, RUNUP_YEARS = 15;
  let threads = {}, seenCause = {}, seenRisk = {}, seenThreat = {}, seenBrew = {}, afterDue = [], omenYear = -99;
  const figIdx = f => f ? figures.findIndex(g => g[0] === f[0] && g[5] === f[5] && g[7] === f[7]) : -1;
  function beat(key, text, o) {
    o = o || {};
    const t = threads[key] || (threads[key] = { key, beats: [], title: "", reg: -1, face: null, go: "overview", open: false });
    for (const k of ["title", "reg", "face", "go"]) if (o[k] !== undefined && o[k] !== null) t[k] = o[k];
    const last = t.beats[t.beats.length - 1];
    if (last && last[2] === text && F.y - last[0] < 3) return t;
    t.beats.push([F.y, F.mo, text, o.omen ? 1 : 0]); if (t.beats.length > 9) t.beats.splice(1, 1);
    t.y = F.y; if (o.omen) t.open = true; if (o.close) t.open = false;
    // an omen is a letter: it stays on the screen a while. One comes in two years at most, and a
    // thread sends one in six; the rest are only written down, to be read in the run-up.
    if (o.omen && started && F.y - omenYear >= 2 && F.y - (t.omen === undefined ? -99 : t.omen) >= 6) {
      omenYear = t.omen = F.y;
      toast('<span class="bh" style="color:var(--yellow-t)">Coming · ' + esc(t.reg >= 0 ? world.regions[t.reg].name : "") + "</span>" + (t.face ? faceImg(t.face) : "") + esc(text), "legend omen", "yellow", () => eventCard(key));
    }
    return t;
  }
  function feedThreads(fresh) {
    const s = F.seat; if (!s || s.over) return;
    // causes: born, climbing, close to rising, risen, spent, gone
    const live = new Set();
    for (const c of s.causes || []) {
      const [id, kind, reg, name, leader, rung] = c, key = "cause:" + kind + "/" + reg, was = seenCause[id];
      const o = { title: name, reg, face: c[17], go: "causes" }, led = leader ? ", led by " + leader : "";
      live.add(id);
      if (!was) beat(key, rung === 0 ? name + " began as a petition" + led + ", over " + c[9] + "." : name + (rung === 1 ? " is on strike" : " has risen") + led + ".", o);
      else {
        if (rung > was.rung) beat(key, rung === 1 ? "The petition went unanswered. " + name + " called a strike." : name + " rose.", o);
        if (rung < was.rung) beat(key, was.rung === 2 ? "The rising burned out. Its people are spent for five years." : name + " went back to petitions.", Object.assign({ close: true }, o));
        if (was.leader && leader !== was.leader) beat(key, leader ? was.leader + " is gone. " + leader + " leads " + name + " now." : was.leader + " is gone, and nobody has stepped up to lead " + name + ".", o);
      }
      let warned = !!(was && was.warned) && rung >= 1;
      if (c[18] && !warned) { warned = true; beat(key, name + " is close to a rising. " + (leader || "Its people") + " will not wait many more months, and an answer now costs less than one later.", Object.assign({ omen: true }, o)); }
      seenCause[id] = { rung, leader, key, name, reg, warned };
    }
    for (const id of Object.keys(seenCause)) if (!live.has(+id)) {
      const w = seenCause[id]; delete seenCause[id];
      if (F.r[w.reg] && F.r[w.reg][14]) beat(w.key, w.name + " dissolved.", { close: true });
    }
    // strain: gathering, then able to break
    for (const x of F.risks || []) {
      const [reg, near, chance, , , grace, feeds] = x, key = "strain:" + reg, was = seenRisk[reg] || 0, nm = world.regions[reg].name, cap = reg === s.region;
      const top = (feeds || []).slice().sort((a, b) => b[1] - a[1])[0];
      const lvl = near >= 1 && chance > 0 && !(grace > 0) ? 2 : near >= 0.75 ? Math.max(1, Math.min(was, 1)) : near < 0.6 ? 0 : Math.min(was, 1);
      const o = { title: cap ? "Strain in the capital" : "Strain in " + nm, reg, go: "overview" };
      if (lvl > was) beat(key, lvl === 1 ? "Strain is gathering in " + nm + (top ? ", fed most by " + top[0] : "") + ". Left alone it becomes a crisis." : (cap ? "A crisis can now break in " + nm + ", your capital, in any year" : nm + " can now break in any year, and may rise against you") + (chance >= 1 ? ": it is due when this year turns." : ": about " + Math.max(1, Math.round(chance * 100)) + " in 100 each year."), Object.assign({ omen: true }, o));
      if (lvl === 0 && was > 0) beat(key, "The pressure in " + nm + " has eased.", Object.assign({ close: true }, o));
      seenRisk[reg] = lvl;
    }
    // neighbours who make war: as strong as you, then stronger and free to strike
    const near = new Set();
    for (const [q, ch, ratio] of F.threat || []) {
      const key = "war:" + q, was = seenThreat[q] || 0, nm = F.pn[q]; near.add(q);
      const lvl = ch > 0 ? 2 : ratio >= 1 ? Math.max(1, Math.min(was, 1)) : ratio < 0.85 ? 0 : Math.min(was, 1);
      const o = { title: "The " + nm, reg: s.region, go: "war" };
      if (lvl > was) beat(key, lvl === 2 ? "The " + nm + " has " + ratio.toFixed(1) + " times your strength in arms, and its rulers make war on weaker neighbours. The chance that it declares war on you within five years is about " + Math.max(1, Math.round(ch * 100)) + " in 100. The danger lasts until you are as strong." : "The " + nm + " has grown as strong in arms as you. Its rulers make war on neighbours they outmatch.", Object.assign({ omen: true }, o));
      if (lvl === 0 && was > 0) beat(key, "The " + nm + " no longer outmatches you.", Object.assign({ close: true }, o));
      seenThreat[q] = lvl;
    }
    for (const q of Object.keys(seenThreat)) if (!near.has(+q)) delete seenThreat[q];
    // great questions gathering: heard of before they are asked
    const brew = new Set();
    for (const [title, reg, text] of F.brew || []) {
      const key = "dil:" + title + "/" + reg; brew.add(key);
      if (!seenBrew[key]) { seenBrew[key] = 1; beat(key, text, { title, reg, go: "overview", omen: true }); }
    }
    for (const key of Object.keys(seenBrew)) if (!brew.has(key)) { delete seenBrew[key]; if (threads[key]) threads[key].open = false; }
    // what happened: crises, conquests, wars and peaces written into the thread they belong to
    const realm = new Set(F.r.map((r, i) => r[14] ? i : -1).filter(i => i >= 0)), me = F.pn[s.polity];
    for (const e of fresh || []) {
      const txt = strip(e[3]).replace(/^Year \d+: /, ""), who = e[4] && e[4].length ? figures[e[4][0]] : null;
      if ((e[2] === 20 || e[2] === 21) && e[3].includes(me)) {
        const q = F.pn.findIndex((n, i) => i !== s.polity && n && e[3].includes("the " + n) || e[3].includes("The " + n) && i !== s.polity);
        if (q >= 0) beat("war:" + q, txt, { title: "The " + F.pn[q], reg: e[1] >= 0 ? e[1] : s.region, go: "war", face: e[2] === 20 ? who : null, close: e[2] === 21 });
      } else if (e[1] >= 0 && (realm.has(e[1]) || threads["strain:" + e[1]]) && (e[2] === 10 || e[2] === 11 || e[2] === 13 || e[2] === 14)) {
        beat("strain:" + e[1], txt, { title: "Strain in " + world.regions[e[1]].name, reg: e[1], face: who, close: true });
      }
    }
    // looking back: some years after a stop, how it turned out
    if (F.mo === 0) {
      for (const a of afterDue.filter(a => F.y >= a.y)) {
        const r = F.r[a.reg], nm = world.regions[a.reg].name;
        const went = (x, z) => pct(x) === pct(z) ? " held at " + pct(z) : " went from " + pct(x) + " to " + pct(z);
        const txt = AFTER + " years after " + a.what + ": " + (r && r[14]
          ? "unrest in " + nm + went(a.unrest, r[4]) + ", want" + went(a.hunger, r[15]) + ". " + (r[4] - a.unrest >= 0.05 ? "It has not settled." : r[4] - a.unrest <= -0.05 ? "It has calmed." : "Little has changed.")
          // (841) a province of the realm under another order is still the realm's, and can still rise against it
          : r && r[1] === s.polity ? nm + " is still in your realm, under another order. Your laws do not run there."
          : nm + " is no longer yours.");
        beat(a.key, txt, {});
        toast('<span class="bh" style="color:var(--aqua-t)">Looking back · ' + esc(nm) + "</span>" + esc(txt), "legend", "aqua");
      }
      afterDue = afterDue.filter(a => F.y < a.y);
    }
  }
  // a stop happened on this thread: write back in a few years with how it turned out
  function lookBack(key, reg, what) {
    const r = F.r[reg]; if (!r || afterDue.some(a => a.key === key && a.y > F.y)) return;
    afterDue.push({ key, reg, what, y: F.y + AFTER, unrest: r[4], hunger: r[15] });
  }
  // the run-up shown on a stop: the dated beats of the threads behind it, oldest first
  function runupHTML(keys, reg, told, skip, most = 5) {
    const ks = new Set(keys.filter(k => threads[k]));
    const gather = () => { const out = []; for (const k of ks) for (const b of threads[k].beats) if (F.y - b[0] <= RUNUP_YEARS && !(skip && skip.test(b[2]))) out.push(b); return out; };
    let bs = gather();
    // a thread with nothing behind it borrows the strain of the same place, and a movement there
    // only while it is still out (item 814: a cause that faded years ago did not bring this)
    if (!bs.length && reg >= 0) { for (const k of Object.keys(threads)) if (threads[k].reg === reg && (/^strain:/.test(k) || (/^cause:/.test(k) && threads[k].open))) ks.add(k); bs = gather(); }
    bs.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const seen = new Set(); bs = bs.filter(b => !seen.has(b[2]) && seen.add(b[2]));
    // (a line that says the pressure eased, in the very year the order went, is taken back by the next)
    bs = bs.filter((b, i) => !(/^The pressure in .* has eased/.test(b[2]) && bs[i + 1] && bs[i + 1][0] === b[0])).slice(-most);
    // (nor does the run-up open with the very news the card is about to tell)
    if (told) bs = bs.filter(b => strip(b[2]) !== told);
    if (!bs.length) return "";
    return '<div class="runup"><h3>How it came to this</h3>' + bs.map(b => "<div><b>Y " + b[0] + "</b> " + rich(b[2]) + "</div>").join("") + "</div>";
  }
  // a face on a stop: the portrait, who they are, and what they are already known for
  // (a deed is the first sentence of its line, set to follow a colon or a semicolon)
  const deed = e => strip(e[3]).replace(/^Year (\d+): /, "year $1, ").replace(/([a-z)])\. .*$/s, "$1").replace(/\.$/, "").replace(/^(The|A|An|In) /, w => w.toLowerCase());
  function whoHTML(f, lead, brief) {
    if (!f) return "";
    const i = figIdx(f), deeds = i < 0 || brief ? [] : events.filter(e => e[4] && e[4].includes(i) && e[0] < F.y).slice(-2);
    // (known for what names them; what you decided while they stood by was not their doing)
    const by = (is, lead) => { const d = [...new Set(deeds.filter(is).map(deed))]; return d.length ? esc(lead + d.join("; ") + ".") : ""; };
    return '<div class="whoface">' + faceImg(f, true) + "<span><b>" + esc(f[0]) + "</b> " + esc(lead) + "<small>" + esc(cap1(f[4]) + ", aged " + Math.max(16, nowYear() - f[5]) + ".") + by(e => e[3].includes(f[0]), " Known for: ") + by(e => !e[3].includes(f[0]), " Was present: ") + "</small></span></div>";
  }
  const cap1 = t => t ? t[0].toUpperCase() + t.slice(1) : "";
  // what is brewing: the open threads, most recent first, on the Realm overview
  function brewingHTML() {
    const open = Object.values(threads).filter(t => t.open && F.y - t.y <= 12 && (t.reg < 0 || (F.r[t.reg] && F.r[t.reg][14]) || /^war:/.test(t.key))).sort((a, b) => b.y - a.y).slice(0, 4);
    if (!open.length) return "";
    return '<div><h3>What is brewing' + qm("What is brewing", "Troubles the realm can see coming. Press one to open it: how it has grown, how long you have, and what you can do about it. None of them has stopped the clock yet.") + '</h3><div class="threads">' + open.map(t => {
      const b = t.beats[t.beats.length - 1];
      return '<div class="th" role="button" tabindex="0" data-ev="' + esc(t.key) + '" aria-label="' + esc("Open: " + t.title) + '">' + (t.face ? faceImg(t.face) : "") + '<span class="more">open ›</span><span><b>' + esc(t.title) + "</b></span><small>Y " + b[0] + " · " + rich(b[2]) + "</small></div>";
    }).join("") + "</div></div>";
  }
  // ---------- the storyteller: trouble comes in beats, with a rest after each ----------
  // Only a question that needs your answer, or an ending, stops the clock. Everything else
  // arrives as a letter at the edge and a mark on the alerts strip. After each stop the
  // storyteller owes you some years of quiet, and the same trouble does not get to stop the
  // clock twice in a generation. (The lesson is RimWorld's: letters, a rest after each blow,
  // and no incident twice running.)
  const REST = 5, REST_AFTER_END = 8, AGAIN = 20;
  const DIL_MIN_S = 20;   // a question is on screen at least this many seconds of real time before it can lapse
  let story = { quiet: -99, told: {} };
  // the stops counted this year, so a war's end is never the third (item 517); one stop told twice in a breath counts once
  let stopAt = 0;
  function noteStop() { const t = performance.now(); if (t - stopAt < 50) return; stopAt = t; if (story.sy !== F.y) { story.sy = F.y; story.sn = 0; } story.sn++; }
  // A year holds two stops (item 760). Thesis: each kind of trouble judged for itself whether it
  // might stop the clock, and the ones that must (a letter from the other camp, a will to fight
  // nearly spent) always did. Counter: a war being lost sends them together, the front giving
  // way, the will spent, then the realm gone, three stops inside one year, each for the same war.
  // Synthesis: a year that has stopped twice stops again only for a great question or an ending;
  // and one war stops the clock once a year for its own news (its outbreak, a letter, the front,
  // the will to fight), so its ending or the realm's always has room. What does not stop comes
  // as a letter at the edge, as before, and opens the same card.
  const yearFull = () => story.sy === F.y && story.sn >= 2;
  const warMay = stop => { if (yearFull() || story.wy === F.y || !stop()) return false; story.wy = F.y; return true; };
  function mayStop(kind, id, must) {
    const key = kind + ":" + id, now = F.y;
    if (!must && (yearFull() || now < story.quiet || now - (story.told[key] === undefined ? -99 : story.told[key]) < AGAIN)) return false;
    story.told[key] = now; story.quiet = Math.max(story.quiet, now + REST);
    noteStop();
    return true;
  }
  // a war that now includes you breaks a rest, but not when the last stop was also a war
  function warStop() { if (F.y - (story.told.war === undefined ? -99 : story.told.war) < REST) return false; story.told.war = F.y; return mayStop("war", F.y, true); }
  // Run up to n days, never past the end of a month. On a day when only the front and the
  // treasury moved, the date and the treasury are redrawn and nothing else is touched. After a
  // day on which something else ran, the world is read again and everything that may stop the
  // clock is checked.
  let heldEv = [];
  const writeBeat = (key, text, o) => beat(key, text, o); // stepYear keeps a flag of its own called beat
  // What the player has been told (item 516). Thesis: each run of days compared the world before
  // it with the world after, and told what had changed. Counter: the world is also read between
  // beats (the front every fifth day of a war, and now at every pause), and whatever such a read
  // was first to see, a letter from the other camp, a reign's end, a war's end, was already "before"
  // by the next beat and was never told. Which reads happen depends on the clock's speed, so the
  // same game told different news at different speeds. Synthesis: what was told is kept here, apart
  // from the frame, and only a beat that tells the news moves it on.
  let SEEN = null, staleDays = 0;
  const seenKey = () => F.y * 12 + F.mo;
  const landNow = () => new Set(F.seat ? F.r.map((r, i) => r[1] === F.seat.polity ? i : -1).filter(i => i >= 0) : []);
  const snapSeen = () => ({ w: world, t: seenKey(), reigns: F.seat ? F.seat.reigns.length : 0,
    realm: new Set(F.r.map((r, i) => r[14] ? i : -1).filter(i => i >= 0)),
    // (all the land under the seat's realm, whatever order it lives under: a region just taken
    // keeps its old order until it is remade, and is the realm's land all the same, item 538)
    land: landNow(),
    queued: F.seat ? F.seat.queued.slice() : [],
    offers: new Set((F.wars || []).filter(w => w.mine && w.offer).map(w => (w.mine > 0 ? w.b : w.a)[0])),
    aims: F.seat && F.seat.aims ? F.seat.aims.got.filter(g => g >= 0).length : -1, raised: F.build ? F.build.raised[0] : -1,
    wars: warsMine(), seat: F.seat ? F.seat.polity : -1 });
  // the world read between beats: the frame and the map move on, the news waits for its beat
  function lightPull() { const keep = F; pull(); heldEv.push(...F.ev); if (!F.seat) F = keep; staleDays = 0; }
  function stepYear(n) {
    if (!SEEN || SEEN.w !== world || SEEN.t > seenKey() || SEEN.seat !== (F.seat ? F.seat.polity : -1)) SEEN = snapSeen();
    const before = SEEN.reigns, realmBefore = SEEN.realm, landBefore = SEEN.land, offersWas = SEEN.offers, aimsWas = SEEN.aims, raisedWas = SEEN.raised, warsWas = SEEN.wars;
    // (an order queued since the last beat is on the frame, not yet in what was told)
    const was = F.seat ? [...new Set(SEEN.queued.concat(F.seat.queued))] : [];
    const open = F.seat && F.seat.pending && F.seat.pending.answer < 0 ? F.seat.pending : null;
    let beat = false, d = F.d;
    let left = Math.max(1, n || 1);
    const billOn = !!(F.seat && F.seat.bill), turning = !!(F.seat && F.seat.levers.some(l => l[11] > 0));
    while (left-- > 0) { d = X.step(); if (RAN.has(d) || orderDue || (billOn && d === 2) || (turning && d % 5 === 0)) beat = true; orderDue = false; if (d === 0) break; }
    // days a frame owed but a month's end cut short are carried to the next frame
    if (timer && left > 0) dayDue = Math.min(DAYS, dayDue + left);
    if (!beat) {
      F.d = d; staleDays++;
      // at war the front is worth watching: below the top speed the map is read again every fifth day
      // (the top speed runs most of a month in a frame, and reads the world each time)
      if (F.seat && speed <= 4 && F.wars.some(w => w.mine) && d % 5 === 0) { lightPull(); drawMap(); renderTicker(); }
      else { const tv = $("ticker").querySelector(".res .v"); if (tv && F.seat) tv.textContent = Math.round(RAW.treasury()).toLocaleString(); }
      $("year").innerHTML = dateLabel();
      return;
    }
    pull(); staleDays = 0; SEEN = snapSeen(); histTick(); const fresh = heldEv.concat(F.ev); heldEv = []; burstFor(fresh);
    legendBanners(fresh);
    feedThreads(fresh);
    for (const i of was) if (F.seat && !F.seat.queued.includes(i)) toast("<b>Done:</b> " + esc(world.decisions[i][0]) + " " + fxHTML(world.decisions[i][3] || []), "ok");
    outcomeStep();
    // a war of yours that has ended is told on its own card, how it ended and where it stood (item 517)
    const warEnd = warEnds(warsWas, landBefore);
    if (F.seat && F.seat.over && !fallen) { fallen = true; pause(); render(); plogNote("FELL"); fallCard(); return; }
    // (a reign's end has its own card; the wars it ended wait at the edge as a letter)
    const warLetter = end => toast('<span class="bh" style="color:var(--yellow-t)">Peace with the ' + esc(end.w.name) + "</span>" + esc("The war is over. Open this for how it ended."), "legend", "yellow", () => { pause(); warEndCard(end); });
    if (F.seat && F.seat.reigns.length > before) { story.quiet = F.y + REST_AFTER_END; noteStop(); pause(); render(); plogNote("REIGN ENDED"); reignCard(); if (warEnd) { warEnd.by = "reign"; warLetter(warEnd); } return; }
    // a war that ends breaks a rest, but is never the third stop of one year: then it comes as a letter that opens the card
    if (warEnd && pauseOn && !(story.sy === F.y && story.sn >= 2) && mayStop("warend", warEnd.w.name, true)) { pause(); render(); warEndCard(warEnd); return; }
    if (warEnd) warLetter(warEnd);
    if (F.build && raisedWas >= 0 && F.build.raised[0] > raisedWas && F.build.raised[1] >= 0) toast("<b>" + esc(world.buildings[F.build.raised[2]][0]) + "</b> finished in " + esc(world.regions[F.build.raised[1]].name) + ": room for " + (/^(Fuel works|Mine)$/.test(world.buildings[F.build.raised[2]][0]) ? world.plantK[5] : world.plantK[0]) + " more hands.", "ok");
    if (F.seat && F.seat.aims && aimsWas >= 0) { const A = F.seat.aims, n = A.got.filter(g => g >= 0).length; if (n > aimsWas) toast('<span class="bh" style="color:var(--yellow-t)">An aim reached</span>' + esc(F.seat.line + " at " + Math.round(A.at[n - 1]).toLocaleString() + ". History will call this " + A.names[n - 1] + ". +" + A.worth.slice(aimsWas, n).reduce((a, b) => a + b, 0) + " to your legacy."), "legend", "yellow"); }
    // A letter from the other camp is a question with a day on it: it is written into the war's
    // thread, and the clock stops for it unless the player has turned stops off.
    if (F.seat && !F.seat.over) {
      const w = (F.wars || []).find(w => w.mine && w.offer && !offersWas.has((w.mine > 0 ? w.b : w.a)[0]));
      if (w) {
        const q = (w.mine > 0 ? w.b : w.a)[0], t = w.offer[0], rn = r => r >= 0 && world.regions[r] ? world.regions[r].name : "a province", key = "war:" + q;
        const txt = "The " + F.pn[q] + [" offers a peace with nothing changing hands.", " offers to give up " + rn(w.take) + " for peace.", " names its price for peace: " + rn(w.give) + "."][t];
        writeBeat(key, txt, { title: "The " + F.pn[q], reg: F.seat.region, go: "war" });
        if (pauseOn && timer && warMay(() => mayStop("offer", q, true))) { pause(); subSel.realm = "war"; showTab("realm"); render(); eventCard(key); return; }
        toast('<span class="bh" style="color:var(--yellow-t)">A letter from the other camp</span>' + esc(txt), "legend", "yellow", () => eventCard(key));
      }
    }
    // a rising in your own realm is an emergency: stop the clock and show it
    if (F.seat) {
      const risen = (F.seat.causes || []).filter(c => c[5] === 2 && causeRung[c[0]] !== 2);
      causeRung = Object.fromEntries((F.seat.causes || []).map(c => [c[0], c[5]]));
      // the first time a kind of cause rises in a region it stops the clock; after that, and inside a rest, it is a letter
      // (keyed by kind and region, not by the cause: a league that dissolves and forms again is the same trouble)
      const stopFor = risen.find(c => pauseOn && F.y >= (newsMute.rising || 0) && mayStop("rising", c[1] + "/" + c[2]));
      if (stopFor) { noteStop(); pause(); subSel.realm = "causes"; showTab("realm"); render(); risingCard(stopFor); return; }
    }
    if (pauseOn && timer) {
      // A crisis your order rode out is news, not a question: it comes as a letter. What stops the
      // clock is a province lost or overturned, or a war that now includes you, and then only
      // if the storyteller does not owe you quiet.
      // (items 988 and 1002: a commune voting an arms levy because owners' realms ring it was told
      // as war news, and stopped the clock under the heading "War" with no war on. The engine now
      // gives it a kind of its own, 24, which is told in the news line and never stops the clock)
      const crisis = fresh.find(e => F.y >= (newsMute[e[2]] || 0) && ((realmBefore.has(e[1]) && (e[2] === 11 || e[2] === 13 || e[2] === 14)) || (e[2] === 20 && F.seat && e[3].includes(F.pn[F.seat.polity]))) && (e[2] === 20 ? warMay(warStop) : mayStop("news" + e[2], e[1])));
      if (crisis) { noteStop(); pause(); flash(crisis); render(); crisisCard(crisis); return; }
    }
    // A question left open when the year turned was settled without you, by its last answer.
    // Say so plainly, and write it into the thread, so a passed question is never a silent one.
    if (open && F.seat && !F.seat.over && (!F.seat.pending || F.seat.pending.title !== open.title) && F.mo === 0 && F.d === 0) {
      const last = open.options[open.options.length - 1][0].replace(/\.$/, "");
      toast("<b>" + esc(open.title) + "</b> went unanswered. It was settled without you: " + esc(last.replace(/^./, c => c.toLowerCase())) + ".", open.major ? "bad" : "warn");
      unanswered(open, last);
    }
    if (F.seat && F.seat.pending && F.seat.pending.answer < 0 && shownDil !== F.y + F.seat.pending.title) {
      // a great question stops the clock, unless the storyteller owes you quiet: then it waits at the edge like the lesser ones
      // (item 561, the Wuliuan playtest: at speed 5 a bank run passed in a toast) Raven, 22 Dec: "some
      // ignored, some time out, but some critical ones won't let you continue time until you
      // choose." A great question always stops the clock now; the storyteller's rest no longer
      // lets one wait at the edge.
      if (F.seat.pending.major) { mayStop("dilemma", F.seat.pending.title, true); pause(); render(); dilemmaCard(); return; }
      // lesser questions wait at the edge: answer any month this year, or let it pass. But one
      // that would lapse within DIL_MIN_S seconds of real time at this speed is put in front of
      // the player with the clock stopped; it does not hold the clock, and setting it aside or
      // pressing play lets it run out.
      // (PR 100's pacing check: at speed 5 every year is shorter than DIL_MIN_S, so every lesser
      // question stopped the clock and a run went past four stops a decade. A lesser question
      // stops it only when the storyteller owes no rest; in a rest it waits at the edge and may lapse.)
      if (timer && (12 - F.mo) * SPEEDS[speed - 1] / 1000 < DIL_MIN_S && mayStop("dilemma", F.seat.pending.title)) { pause(); render(); dilemmaCard(); return; }
      shownDil = F.y + F.seat.pending.title; toast("<b>A question for you:</b> " + esc(F.seat.pending.title) + '. <span class="muted">It waits under the clock until the year ends.</span>', "warn");
    }
    render();
    if (pauseOn && F.seat) {
      const dg = dangerNow();
      if (dg) {
        // a warning is a notice, and stays on the alerts strip. Only a war being lost, or a will to fight
        // nearly spent in a realm of one region, stops the clock,
        // because a region is about to go and peace is still on offer.
        // (the second breaks a rest: the realm ends at zero, and it is told once)
        // (both are the war's own news, and an ending may follow them within the year: they stop the
        // clock only in a year that has not stopped yet, so the ending has room. In a year that
        // has, they are not told as a passing letter either: the warning is kept, and stops the
        // clock when the year turns, if it still holds. Item 760.)
        const warRoom = !(story.sy === F.y && story.sn >= 1) && story.wy !== F.y, held = [];
        const grave = dg[0].filter(d => {
          // (a debt near its limit stops the clock too: a default takes the realm's works, and orders can still be struck. Playtest 668)
          if (d[0] === "debt") return mayStop("debt", 0, true);
          if (d[0] === "losing" && !dg[1].alone) return warRoom && mayStop("losing", 0);
          if (!(d[0] === "losing" || d[0] === "spent" && dg[1].spentLast)) return false;
          if (warRoom) return mayStop(d[0], 0, true);
          alarm[d[0]] = { on: false, y: -99 }; held.push(d); return false;
        });
        if (grave.length) story.wy = F.y;
        for (const d of dg[0]) if (!grave.includes(d) && !held.includes(d)) toast("<b>" + esc(d[2]) + ".</b> " + rich(d[3](dg[1]) + pressSaid(d[0])), "warn");
        if (grave.length) { noteStop(); pause(); render(); dangerCard(grave, dg[1]); }
      }
    }
  }
  // ---------- dilemmas and crises: a pause always comes with something to do ----------
  const BAD_UP = new Set(["unrest", "clarity", "organisation", "cadre privilege", "war weariness", "bread prices"]);
  // (item 1032: dearer bread, idle hands and a split among the rulers were painted as gains)
  const BAD_DOWN = new Set(["wages", "land", "people", "tools", "the front", "the bill", "rulers' unity", "hands at work", "militia"]);
  function fxHTML(list) {
    return '<span class="fx">' + list.map(f => {
      const m = f.match(/^(.*) ([+−])(.*)$/); if (!m) return '<span class="decree">' + esc(f) + "</span>";
      const k = G["fx " + m[1]] ? "fx " + m[1] : keyOf(m[1]), up = m[2] === "+", bad = BAD_UP.has(m[1]) ? up : !up && BAD_DOWN.has(m[1]);
      return '<span class="' + (bad ? "up" : "down") + '">' + (k ? tt(k, m[1]) : esc(m[1])) + " " + m[2] + m[3] + "</span>";
    }).join("") + "</span>";
  }
  // The market: what is made, what is wanted, what it costs and what is missing.
  // (item 513, second set: the goods' own pixel marks stand where type-face signs did; the old
  // signs came out of whatever face the machine had and matched nothing else on the page)
  const GOOD_GLYPH = ["grain", "fuel", "ore", "cloth", "tools", "arms", "luxuries", "data"].map(n => icon("good:" + n));
  // one line on each good: text/goods.txt
  const GOOD_HELP = Object.fromEntries(Object.entries(TEXT.goods).map(([k, e]) => [k, e.text.join(" ")]));
  for (const k in GOOD_HELP) G["good:" + k] = [k[0].toUpperCase() + k.slice(1), GOOD_HELP[k]];
  // ---------- what was done, and the mood it left (item 207) ----------
  // Thesis: the unrest tooltip should say which law, lever or answer left the anger it counts.
  // Counter: the engine keeps one mood figure a region, not one a cause, so any split the page
  // made of it would be a guess. Synthesis: the page keeps its own book of what the player did
  // that bears on the mood (acts, decisions, answers to causes, levers turned), with the points
  // the engine said each would move where it says so, and the tooltip lists the latest under the
  // mood's line: what was done, not a share of the figure.
  let moodLog = [];
  function moodNote(what, fx) {
    if (!F || !started) return;
    const m = String(fx || "").match(/unrest ([+−-])\s*(\d+)/);
    moodLog.push([F.y, F.mo, what, m ? (m[1] === "+" ? 1 : -1) * +m[2] : null]);
    if (moodLog.length > 24) moodLog.splice(0, moodLog.length - 24);
  }
  for (const [op, say] of [
    ["act", (n, reg) => [world.acts[n][0] + " in " + world.regions[reg].name, world.acts[n][3]]],
    ["decide", i => [world.decisions[i][0], (world.decisions[i][3] || []).join(", ")]],
    ["answer_cause", (id, what) => { const c = ((F.seat && F.seat.causes) || []).find(x => x[0] === id); return [["Conceded to ", "Offered a pension to ", "Repressed "][what] + (c ? c[3] : "a cause"), what === 2 ? "unrest +4" : ""]; }],
    ["set_lever", (k, v) => { const l = F.seat && F.seat.levers[k]; return l ? [l[0] + (v > l[3] ? " raised" : " lowered"), ""] : null; }],
  ]) {
    const f = X[op]; if (!f) continue;
    X[op] = (...a) => { let note = null; try { note = say(...a); } catch (e) {} const r = f(...a); if (r && note) moodNote(note[0], note[1]); return r; };
  }
  // rows for the unrest tooltip: the latest four things done, newest first
  function moodRows() {
    const xs = moodLog.slice(-4).reverse(); if (!xs.length) return [];
    return [["What was done, latest first"]].concat(xs.map(([y, , what, pts]) => ["Y " + (y + 1) + " · " + what, pts === null ? "·" : (pts > 0 ? "+" : "−") + Math.abs(pts), pts > 0 ? "bad" : pts < 0 ? "good" : ""]));
  }
