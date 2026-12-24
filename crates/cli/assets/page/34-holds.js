  // ---------- the long holds (item 863) ----------
  // Raven's frame meter report, 23 Dec 2026: "beat ... each 22.6 · longest 337", "page ... each
  // 18.2 · longest 317". Thesis: the meter times six kinds of work, so the slow kind shows.
  // Counter: it showed that a beat once took 337 ms and not what was in it, and the stalls it
  // counted between the kinds had no name at all; the machine the page is built on has no
  // graphics card and never met them. Synthesis: with the meter on, the page's named pieces of
  // work are timed where they stand inside one another, and a piece that holds the page HOLD_MS
  // or more is kept with what was inside it. The browser's own account of each long frame is
  // kept beside it where the browser gives one: what began the work, how long the scripts ran,
  // how long the page was laid out and drawn. Both join the meter's report. Off, each timed call
  // costs one test and nothing is kept.
  const HOLD_MS = 50, HOLD_KEEP = 8, HOLD_EACH = 3, HOLD = { stack: [], list: [], by: {}, n: 0, frames: [], fn: 0, obs: null };
  function holdTime(name, f) {
    return function () {
      if (!MT.on) return f.apply(this, arguments);
      const me = { name, ms: 0, kids: [] }, t = performance.now(); HOLD.stack.push(me);
      try { return f.apply(this, arguments); }
      finally {
        me.ms = performance.now() - t; HOLD.stack.pop();
        const up = HOLD.stack[HOLD.stack.length - 1];
        if (up) { if (me.ms >= 3) { const same = up.kids.find(k => k.name === name); if (same) { same.ms += me.ms; same.n = (same.n || 1) + 1; for (const k of me.kids) same.kids.push(k); } else up.kids.push(me); } }
        else if (me.ms >= HOLD_MS) {
          // (the three longest of each kind are kept, so one slow kind cannot crowd the others out)
          HOLD.n++; HOLD.by[name] = (HOLD.by[name] || 0) + 1; me.at = F ? F.y + 1 : 0; HOLD.list.push(me); HOLD.list.sort((a, b) => b.ms - a.ms);
          const mine = HOLD.list.filter(h => h.name === name); if (mine.length > HOLD_EACH) HOLD.list.splice(HOLD.list.lastIndexOf(mine[mine.length - 1]), 1);
        }
      }
    };
  }
  // one hold on one line: its length, then what was inside it, longest first, three deep
  const holdSay = (h, deep) => h.name + " " + h.ms.toFixed(0) + (h.n ? " in " + h.n : "") + (h.kids.length && deep < 3 ? " (" + h.kids.slice().sort((a, b) => b.ms - a.ms).slice(0, 4).map(k => holdSay(k, deep + 1)).join(", ") + ")" : "");
  // the pieces timed: the beat's and the page's own parts, the cards, saving, and the map's work
  // already timed by the meter, so a hold says which of them it waited on
  stepYear = holdTime("beat", stepYear); render = holdTime("page", render); drawMap = holdTime("map", drawMap); seaPaint = holdTime("light", seaPaint); pjPaint = holdTime("globe", pjPaint); sparkFrame = holdTime("movers", sparkFrame);
  pull = holdTime("read the world", pull); histTick = holdTime("history", histTick); burstFor = holdTime("news on the map", burstFor); legendBanners = holdTime("banners", legendBanners); feedThreads = holdTime("threads", feedThreads); warEnds = holdTime("war's end", warEnds);
  autosave = holdTime("autosave", autosave); yearCard = holdTime("year card", yearCard); dilemmaCard = holdTime("question card", dilemmaCard); eventCard = holdTime("event card", eventCard); crisisCard = holdTime("crisis card", crisisCard); risingCard = holdTime("rising card", risingCard); reignCard = holdTime("reign card", reignCard); fallCard = holdTime("fall card", fallCard); warEndCard = holdTime("war end card", warEndCard); dangerCard = holdTime("danger card", dangerCard); viewCard = holdTime("view card", viewCard);
  renderTicker = holdTime("top bar", renderTicker); renderAlerts = holdTime("alerts", renderAlerts); renderRealm = holdTime("realm page", renderRealm); renderRegion = holdTime("region page", renderRegion); renderLegends = holdTime("legends page", renderLegends); renderTick = holdTime("news line", renderTick); railSync = holdTime("rail", railSync); showTab = holdTime("open a page", showTab); toast = holdTime("letter", toast); sizeMap = holdTime("size the map", sizeMap);
  budgetHTML = holdTime("budget", budgetHTML); queueHTML = holdTime("build", queueHTML); marketHTML = holdTime("market", marketHTML); causesHTML = holdTime("movements", causesHTML); classesHTML = holdTime("classes", classesHTML); lawsHTML = holdTime("laws", lawsHTML); hegemonyHTML = holdTime("hegemony", hegemonyHTML); warHTML = holdTime("war", warHTML);
  // The browser's account of a long frame (Chromium's long-animation-frame entries): what began
  // the longest script in it, and how the frame's time fell.
  function holdFrame(e) {
    if (!MT.on || e.duration < 2 * HOLD_MS) return;
    const s = (e.scripts || []).slice().sort((a, b) => b.duration - a.duration)[0], scr = (e.scripts || []).reduce((a, x) => a + x.duration, 0);
    const lay = (e.scripts || []).reduce((a, x) => a + (x.forcedStyleAndLayoutDuration || 0), 0) + (e.styleAndLayoutStart ? e.startTime + e.duration - e.styleAndLayoutStart : 0);
    HOLD.fn++; HOLD.frames.push({ ms: e.duration, scr, lay, draw: e.renderStart && e.styleAndLayoutStart ? e.styleAndLayoutStart - e.renderStart : 0, by: s ? (s.invoker || s.invokerType || "") + (s.sourceFunctionName ? " " + s.sourceFunctionName : "") : "", byMs: s ? s.duration : 0 });
    HOLD.frames.sort((a, b) => b.ms - a.ms); if (HOLD.frames.length > HOLD_KEEP) HOLD.frames.length = HOLD_KEEP;
  }
  function holdReport() {
    const out = [];
    if (HOLD.n) out.push("long holds, " + HOLD_MS + " ms and over: " + HOLD.n + " (" + Object.entries(HOLD.by).sort((a, b) => b[1] - a[1]).map(([k, n]) => k + " " + n).join(", ") + "), the longest of each:", ...HOLD.list.map(h => "  " + holdSay(h, 0) + " · year " + h.at));
    else out.push("long holds, " + HOLD_MS + " ms and over: none");
    if (HOLD.fn) out.push("long frames by the browser's count, " + 2 * HOLD_MS + " ms and over: " + HOLD.fn + ", the longest:", ...HOLD.frames.map(f => "  " + f.ms.toFixed(0) + " · scripts " + f.scr.toFixed(0) + " · layout " + f.lay.toFixed(0) + (f.draw >= 1 ? " · frame work " + f.draw.toFixed(0) : "") + (f.by ? " · most in " + f.by.slice(0, 70) + " " + f.byMs.toFixed(0) : "")));
    return out.join("\n");
  }
  // (the meter's own setting and report, with the holds begun anew and added)
  const holdSet = mtSet; mtSet = function (on) {
    holdSet(on);
    HOLD.stack = []; HOLD.list = []; HOLD.by = {}; HOLD.n = 0; HOLD.frames = []; HOLD.fn = 0;
    if (HOLD.obs) { HOLD.obs.disconnect(); HOLD.obs = null; }
    if (on && window.PerformanceObserver && (PerformanceObserver.supportedEntryTypes || []).includes("long-animation-frame")) { try { HOLD.obs = new PerformanceObserver(l => l.getEntries().forEach(holdFrame)); HOLD.obs.observe({ type: "long-animation-frame", buffered: false }); } catch (e) { HOLD.obs = null; } }
  };
  const holdRep = mtReport; mtReport = function () { return holdRep() + "\n" + holdReport(); };
  if (MT.on) mtSet(true);
  window.__strata.holds = () => ({ n: HOLD.n, list: HOLD.list.map(h => holdSay(h, 0)), frames: HOLD.fn, watching: !!HOLD.obs, report: holdReport() });
