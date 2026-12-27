  // ---------- the tutorial (item 547) ----------
  // Raven, 22 Dec 2026: "a basic automatic tutorial popup set, that highlights appropriate ui
  // elements and reactively explains things when theyre used for the first time. all tutorial
  // boxes have an option to permanently disable tutorials, even going forward to restart of the
  // game (similar to how saves are stored) and the option to re enable them in the settings menu."
  // Thesis: tips on every word teach the game where the player looks (her rule of 30 Nov:
  // explainer text "first time only, in tooltips, or small"). Counter: a tip waits to be found,
  // and of about thirty sittings sent from itch.io by 22 Dec twelve never started the clock.
  // Synthesis: one small box, once, the first time a part of the screen is used, with a line
  // drawn round that part. A box never stops the clock and never takes the keyboard. Every box
  // can turn them all off for good; that is kept on the device as saves are, and the menu and the
  // start card's Settings turn them back on, from the first box.
  // A box finds its part of the screen by a `data-tut` name and by nothing else, so the layout
  // can move: whatever carries the name is what gets the line round it.
  // The words are text/tutorial.txt: a title, one short paragraph, then badges.
  const TUT_KEY = "strata-tutor", TUT = { off: false, seen: [], cur: null, queue: [], timer: null, miss: 0, force: false, restAt: 0 };
  try { const s = JSON.parse(localStorage.getItem(TUT_KEY) || "{}"); TUT.off = s.off === true; if (Array.isArray(s.seen)) TUT.seen = s.seen.filter(x => typeof x === "string").slice(0, 60); } catch (e) {}
  const tutKeep = () => { try { localStorage.setItem(TUT_KEY, JSON.stringify({ off: TUT.off, seen: TUT.seen })); } catch (e) {} };
  // (a browser driven by a script is a test or a promo shot: the boxes would sit over what it
  // presses. They stay away there unless the script asks for them, as tools/page/tutorial.js does.)
  const tutOn = () => !TUT.off && (TUT.force || !navigator.webdriver);
  const tutShown = el => !!el && el.isConnected && !el.closest("[hidden]") && el.getClientRects().length > 0;
  const tutNamed = name => [...document.querySelectorAll('[data-tut="' + name + '"]')].find(tutShown) || null;
  const TUT_PAGES = ["laws", "market", "classes", "war", "causes", "budget"];
  const tutPage = (sub, part) => { const pg = [...document.querySelectorAll('#pane-realm > [data-sub="' + sub + '"]')].find(tutShown); return !pg ? null : part ? (all => all.find(x => tutRect(x).height > 0.6 * x.offsetHeight) || all[0] || null)([...pg.querySelectorAll(part)].filter(tutShown)) : tutNamed("pane-realm"); };
  // Where each box points. A name, or a function for a part drawn afresh every month.
  const TUT_AT = {
    clock: "clock", ticker: "ticker", waiting: "waiting", alerts: "alerts", yearcard: "yearcard",
    strata: () => tutNamed("strata") || (tutShown($("strata")) ? $("strata") : null),
    region: () => tutNamed("pane-region") || tutNamed("panel"),
    legends: () => tutNamed("pane-legends") || tutNamed("panel"),
    pages: () => (tutShown($("rail")) ? $("rail") : null) || [...document.querySelectorAll(".subtabs")].find(tutShown) || tutNamed("tabs"),
    lever: () => [...document.querySelectorAll("[data-lever]")].find(l => l.dataset.lever === TUT.lever && tutShown(l)) || null,
    mapmode: () => (tutShown($("modemenu")) ? $("modemenu") : tutNamed("mapmode")),
    decision: () => { const c = $("card"); return !c.hidden && c.querySelector(".dil, .danger") ? c.firstElementChild : null; },
    // (item 1093) four pages a player opens and meets cold: each once, while that page is up.
    // Politics lies over the whole map, so there the box points at one row and stands beside it.
    laws: () => tutPage("laws", ".lawrow:not(.on)"), classes: () => tutPage("classes", ".stratum"),
    market: () => tutPage("market"), war: () => tutPage("war"),
    // (item 1160) the two pages that still had none: what the answers to a movement do, and the Books
    causes: () => tutPage("causes", ".cause:not(.abroad)"), budget: () => tutPage("budget"),
    // the row of the list under the clock that the order has just made; folded away, the map
    build: () => { const h = document.querySelector('#pins [data-pinfold="build"]'); return h && tutShown(h) ? h.parentNode : tutNamed("map"); },
  };
  const tutTarget = id => { const a = TUT_AT[id]; return typeof a === "function" ? a() : tutNamed(a); };
  // a card over the game covers everything but itself
  const tutCovered = el => { const c = $("card"); return !c.hidden && !c.contains(el); };
  const TUT_INK = { Green: "perf-up", Red: "perf-down", Yellow: "yellow", Orange: "orange" };
  function tutBoxHTML(id) {
    const t = TEXT.tutorial[id], badges = t.text.slice(1).map(line => {
      const k = line.indexOf(": "), what = line.slice(0, k), does = line.slice(k + 2);
      return '<span class="badge"' + (TUT_INK[what] ? ' style="--b:var(--' + TUT_INK[what] + '-t)"' : "") + "><b>" + esc(what) + "</b> " + esc(does) + "</span>";
    }).join("");
    return '<b class="th">' + esc(t.title) + "</b><div>" + rich(t.text[0]) + "</div>" + (badges ? '<div class="badges">' + badges + "</div>" : "") +
      '<div class="row"><button id="tut-ok" aria-pressed="true">Got it</button><button id="tut-off">Turn tutorials off</button></div>';
  }
  // Beside its part and inside the frame: under it, over it, to its right, to its left, and for
  // a part too large for any of those (a pane, the map) in that part's lower corner.
  // (Item 970: and off what a player reads next to it. Along each side the box slides from its
  // natural place until it covers none of these; only if no side has such a place does it
  // look further: the nearest clear place anywhere in the frame (item 1020), and its natural
  // place only when the whole frame has none. The rail's box stands at the rail's foot, clear
  // of the page's head.)
  const TUT_CLEAR = "#timebox, #waiting, #parked, #alerts [data-alert], #pins > section, #rail, #strata, #panelhead, #paneltabs, #top, .maptools, #modemenu, #lvup, .core";
  // (a part inside a page that scrolls is ringed where it shows, and no further than the page's edge)
  function tutRect(el) {
    const r = el.getBoundingClientRect(), pane = el.closest(".pane"); if (!pane || pane === el) return r;
    const p = pane.getBoundingClientRect(), top = Math.max(r.top, p.top), bottom = Math.min(r.bottom, p.bottom);
    return { left: r.left, width: r.width, top, height: Math.max(0, bottom - top) };
  }
  // (Item 1021: a card that opens over a box's part takes the box away with it at once. A box shut
  // so before its reading time is not spent: it comes again when its part is next on the screen.)
  function tutUnder() {
    const id = TUT.cur, el = id && tutTarget(id); if (!el || !tutCovered(el)) return false;
    if (Date.now() - TUT.since < TUT_READ) { TUT.seen = TUT.seen.filter(x => x !== id); tutKeep(); TUT.queue.push(id); }
    tutClose(); return true;
  }
  function tutPlace() {
    if (tutUnder()) return;
    const el = tutTarget(TUT.cur), box = $("tutor"), ring = $("tutring");
    if (!el || tutRect(el).height < 12) { if (++TUT.miss > 2) tutClose(); return; }
    TUT.miss = 0;
    // (places are counted from inside the frame's own border)
    const fr = $("frame"), f = fr.getBoundingClientRect(), r = tutRect(el), g = 10;
    const x0 = r.left - f.left - fr.clientLeft, y0 = r.top - f.top - fr.clientTop, key = [x0, y0, r.width, r.height, f.width, f.height].map(Math.round).join(",");
    if (key === TUT.at) return;   // (an open box holds still: it moves only when its part does)
    TUT.at = key;
    Object.assign(ring.style, { left: x0 - 3 + "px", top: y0 - 3 + "px", width: r.width + 6 + "px", height: r.height + 6 + "px" });
    const w = box.offsetWidth, h = box.offsetHeight, top = g, fits = (x, y) => x >= g && y >= top && x + w <= f.width - g && y + h <= f.height - g;
    const mid = Math.max(g, Math.min(f.width - g - w, x0 + r.width / 2 - w / 2)), side = Math.max(top, Math.min(f.height - g - h, y0));
    const foot = TUT.cur === "pages" && el.id === "rail", from = foot ? Math.max(top, Math.min(f.height - g - h, y0 + r.height - h)) : side;
    // (item 1023: an open page's core strip runs down beside the rail: the rail's box stands past it)
    const strip = foot && [...document.querySelectorAll(".core")].find(tutShown), past = strip ? Math.max(x0 + r.width, strip.getBoundingClientRect().right - f.left - fr.clientLeft) : x0 + r.width;
    const tries = [[mid, y0 + r.height + g, 1], [mid, y0 - h - g, 1], [past + g, from, 0], [x0 - w - g, from, 0]];
    const keep = [...document.querySelectorAll(TUT_CLEAR)].filter(k => k !== el && !k.contains(el) && !el.contains(k) && tutShown(k)).map(k => k.getBoundingClientRect()).map(q => [q.left - f.left - fr.clientLeft, q.top - f.top - fr.clientTop, q.width, q.height]);
    const clear = (x, y) => fits(x, y) && keep.every(q => x + w <= q[0] || x >= q[0] + q[2] || y + h <= q[1] || y >= q[1] + q[3]);
    const slid = () => {
      for (const [x, y, across] of tries) {
        // (never so far that the box no longer stands against its part)
        const far = Math.max(0, ((across ? r.width + w : r.height + h) / 2) - 40);
        for (let d = 0; d <= far; d += 8) for (const s of d ? [-d, d] : [0]) { const at = across ? [x + s, y] : [x, y + s]; if (clear(...at)) return at; }
      }
      return null;
    };
    const near = () => {
      let best = null, least = Infinity;
      for (let y = top; y <= f.height - g - h; y += 8) for (let x = g; x <= f.width - g - w; x += 8) {
        const away = Math.hypot(Math.max(0, x0 - x - w, x - x0 - r.width), Math.max(0, y0 - y - h, y - y0 - r.height));
        if (away >= g && away < least && clear(x, y)) { least = away; best = [x, y]; }
      }
      return best;
    };
    let [x, y] = slid() || near() || tries.find(([x, y]) => fits(x, y)) || [x0 + r.width - w - g, y0 + r.height - h - g];
    x = Math.max(g, Math.min(f.width - g - w, x)); y = Math.max(top, Math.min(f.height - g - h, y));
    box.style.left = Math.round(x) + "px"; box.style.top = Math.round(y) + "px";
  }
  function tutShow(id) {
    const el = tutTarget(id); if (!el || tutCovered(el) || tutRect(el).height < 12) return false;
    TUT.cur = id; TUT.ran = $("clock").dataset.run; TUT.at = ""; TUT.miss = 0; TUT.since = Date.now();
    if (!TUT.seen.includes(id)) { TUT.seen.push(id); tutKeep(); }
    const box = $("tutor"); box.innerHTML = tutBoxHTML(id); box.dataset.step = id; box.hidden = false; $("tutring").hidden = false;
    tutPlace();
    clearInterval(TUT.timer); TUT.timer = setInterval(() => { tutPlace(); if (TUT.cur) tutNext(); }, 200);
    return true;
  }
  function tutClose() {
    clearInterval(TUT.timer); TUT.timer = null; TUT.cur = null; TUT.restAt = Date.now() + 1200;
    $("tutor").hidden = true; $("tutring").hidden = true;
    setTimeout(tutNext, 1250);
  }
  // (one box at a time, and a breath between two: the next waits for its part to be on screen)
  // (Item 657. A box stays until it is answered. But a stranger who watches the clock and
  // presses nothing left the second box up for the whole first year, and the strike that came in
  // month six went unexplained behind it. So a box that has had its reading time gives way when
  // another has something on the screen to point at. With nothing waiting it stays, and holds still.
  // The box on a stopped clock never gives way, and none does under the pointer.)
  const TUT_READ = 12000;
  function tutNext() {
    if (TUT.cur && !(TUT.cur === "clock" && TUT.ran !== "1") && Date.now() - TUT.since > TUT_READ && !$("tutor").matches(":hover") && tutOn() && started && TUT.queue.some(id => { const el = tutTarget(id); return el && !tutCovered(el); })) { tutClose(); return; }
    if (TUT.cur || !tutOn() || !started || Date.now() < TUT.restAt) return;
    for (let k = 0; k < TUT.queue.length; k++) { const id = TUT.queue[k]; if (tutShow(id)) { TUT.queue.splice(k, 1); return; } }
  }
  function tutor(id) {
    if (!tutOn() || !started || !TEXT.tutorial[id] || TUT.seen.includes(id) || TUT.cur === id || TUT.queue.includes(id)) return;
    TUT.queue.push(id); tutNext();
  }
  // What stands on the screen without a press: the stopped clock, the clock set running, a
  // decision's or a crisis's card, the year's card, a decision left waiting, the alerts.
  function tutScan() {
    if (!tutOn() || !started) { if (TUT.cur) tutClose(); return; }
    const c = $("card"), clock = $("clock");
    tutUnder();
    // (item 1097: a new game's clock runs from Begin, so the box also comes to a running clock.
    // It shuts when the player has worked the clock, either way.)
    if (TUT.cur === "clock" && clock.dataset.run !== TUT.ran) tutClose();
    if (clock.dataset.first === "1" || clock.dataset.run === "1") tutor("clock");
    if (clock.dataset.run === "1") tutor("ticker");
    if (!c.hidden && !c.classList.contains("start") && c.querySelector(".dil [data-opt], .danger")) tutor("decision");
    if (!$("lvup").hidden) tutor("yearcard");
    if (!$("waiting").hidden) tutor("waiting");
    if (tutShown($("alerts")) && $("alerts").querySelector("[data-alert]")) tutor("alerts");
    tutNext();
  }
  { const mo = new MutationObserver(tutScan);
    for (const id of ["card", "lvup", "waiting", "alerts", "clock"]) mo.observe($(id), { attributes: true, attributeFilter: ["hidden", "data-run", "data-first"], childList: id === "card" || id === "alerts" }); }
  const tutOpened = () => { const pg = TUT_PAGES.find(s => tutPage(s)); if (pg) tutor(pg); };
  document.addEventListener("keyup", () => { if (tutOn() && started) setTimeout(tutOpened, 120); });
  // What the player has just used. The page answers the press first, then the box points at
  // what the press brought up.
  document.addEventListener("click", e => {
    const t = e.target; if (!t.closest) return;
    if (t.closest("#tut-ok")) { tutClose(); return; }
    if (t.closest("#tut-off")) { TUT.off = true; TUT.queue = []; tutKeep(); tutClose(); toast(rich("Tutorials are off. The menu turns them back on.")); return; }
    if (!tutOn() || !started || t.closest("#tutor")) return;
    const lv = t.closest("[data-lever] .steps button"), is = sel => !!t.closest(sel);
    const id = lv ? "lever" : is("#map") ? "region" : is('[data-tab="legends"], #tick, [data-rail="legends"]') && !TUT.seen.includes("legends") ? "legends" : is(".subtabs [data-sub], #rail [data-rail]") ? "pages" : is("#modebtn") ? "mapmode" : is("#strata [data-stratum]") ? "strata"
      : is("[data-build]:not([disabled]), [data-order]:not([disabled])") ? "build" : "";
    // (however the page was reached: the rail, a tab, a trouble under the clock, a link in another page)
    setTimeout(tutOpened, 120);
    if (!id) return;
    if (lv) TUT.lever = lv.closest("[data-lever]").dataset.lever;
    setTimeout(() => { if (id === "region" && !(tab === "region" && sel >= 0)) return; if (id === "legends" && tab !== "legends") return; tutor(id); }, 80);
  }, true);
  // Esc with a box up shuts the box and nothing else: the page, the card or the map's menu it
  // speaks of stays, and the next Esc shuts that (item 970). A tooltip still goes first.
  window.addEventListener("keydown", e => { if (e.key === "Escape" && TUT.cur && !document.querySelector(".tip")) { e.stopImmediatePropagation(); e.preventDefault(); tutClose(); } }, true);
  window.addEventListener("resize", () => { if (TUT.cur) { TUT.at = ""; tutPlace(); } });
  // The switch, on the menu and in the start card's Settings. Turned back on, the boxes begin
  // again from the first.
  const tutToggle = () => '<label class="muted"><input type="checkbox" id="tut-on" ' + (TUT.off ? "" : "checked") + "> tutorials</label>";
  document.addEventListener("change", e => {
    if (e.target.id !== "tut-on") return;
    TUT.off = !e.target.checked; TUT.queue = []; if (!TUT.off) TUT.seen = [];
    tutKeep(); if (TUT.off && TUT.cur) tutClose(); else tutScan();
  });
  window.__strata.tutor = { on: () => { TUT.force = true; tutScan(); }, state: () => ({ off: TUT.off, seen: TUT.seen.slice(), cur: TUT.cur, queue: TUT.queue.slice() }) };
