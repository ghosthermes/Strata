  // what is in this build and what each version brought: text/about.txt, in its order
  // (Raven, 17 Dec 2026: "make the about update changelog in game chronological". The file had
  // grown in the order its lines were written, 0.2 beside 0.131. What the build holds comes first,
  // as written; then what each version brought, by version, newest first: item 521)
  const verOf = e => ((e.text[0] || "").match(/^New in (\d+(?:\.\d+)*)/) || [, ""])[1].split(".").map(Number);
  const verCmp = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (b[i] || 0) - (a[i] || 0); if (d) return d; } return 0; };
  const isNew = e => /^New in \d/.test(e.text[0] || "");
  const WHATS_IN = Object.values(TEXT.about).filter(e => !isNew(e)).map(e => e.text.join(" "))
    .concat(Object.values(TEXT.about).filter(isNew).sort((a, b) => verCmp(verOf(a), verOf(b))).map(e => e.text.join(" ")));
  function aboutCard() {
    pause();   // (a card over the game stops its clock: item 516)
    const c = $("card"); c.hidden = false; c.classList.remove("start");
    c.innerHTML = '<div><h2>Strata ' + VERSION + '</h2><div class="muted">Engine ' + ENGINE + '. Source and changes: github.com/ghosthermes/Strata. MIT licence.</div>' +
      '<div><h3>In this version</h3><ul class="plain">' + WHATS_IN.map(x => "<li>" + rich(x) + "</li>").join("") + "</ul></div>" +
      '<div class="playstyle"><h3>How it was made</h3>' + rich("The code of Strata was written by an AI, Claude, to one person's design and direction. That person played every build and sent it back with corrections. Nothing in the game is AI art, AI sound or AI text made while you play. Every map, face and chart is drawn by the code, and every name and legend comes out of the simulation.") + "</div>" +
      '<div class="row"><button id="goon" aria-pressed="true">' + (started ? "Back to the game" : "Back") + "</button></div></div>";
    $("goon").onclick = () => { if (started) c.hidden = true; else startCard(); };
  }
  function themeCard() {
    pause();   // (a card over the game stops its clock: item 516)
    const c = $("card"); c.hidden = false; c.classList.remove("start");
    const sw = v => ["bg", "yellow", "blue", "red", "purple", "gray", "hunger", "growth"].map(k => '<i style="background:' + v[k] + '"></i>').join("");
    // two shelves (item 466): the press packs, printed matter; the terminal packs, screens
    const shelf = g => '<h3>' + g + '</h3><div class="packs">' + Object.entries(PACKS).filter(e => e[1][2] === g).map(([n, [d, v]]) => '<button class="pack" data-pack="' + esc(n) + '" aria-pressed="' + (n === theme) + '" style="background:' + v.panel + ";color:" + v.fg + ";border-color:" + (n === theme ? v.fg : v.line2) + '"><span class="sw">' + sw(v) + '</span><span class="pn"><b style="color:' + v.fg + '">' + esc(n) + '</b><small style="color:' + v.dim + '">' + esc(d) + "</small></span></button>").join("") + "</div>";
    c.innerHTML = '<div><h2>Theme</h2><div class="muted">' + rich("Colours for the whole screen and the map. Every pack is light on dark. Kept on this device.") + "</div>" + shelf("Press") + shelf("Terminal") +
      '<div class="row"><button id="th-back" aria-pressed="true">' + (started ? "Back to the game" : "Back") + "</button></div></div>";
    c.querySelectorAll(".packs").forEach(p => p.onclick = e => { const b = e.target.closest("[data-pack]"); if (!b) return; applyTheme(b.dataset.pack); recolour(); save(); borderCells = null; shDirty = true; fit(); render(); themeCard(); });
    $("th-back").onclick = () => { if (started) c.hidden = true; else startCard(); };
  }
  function menuCard() {
    if (!started) return;
    pause();   // (a card over the game stops its clock: item 516)
    const c = $("card"); c.hidden = false; c.classList.remove("start");
    c.innerHTML = '<div><h2>Strata</h2><div class="muted">Version ' + VERSION + ", engine " + ENGINE + ". " + rich(saveNote ? "This game is not being kept on this device. Save and load has its code to copy." : "Your game is kept on this device at the end of every month.") + '</div><div class="decs">' +
      '<button id="m-resume"><span>Back to the game</span></button><button id="m-save"><span>Save and load</span><small>copy this game out as a code, or load one</small></button>' +
      '<button id="m-main"><span>Main menu</span><small>this game stays under Continue until a new one has run a month</small></button>' +
      '<button id="m-codex"><span>Codex</span><small>how the whole game works, and what every word means</small></button>' +
      '<button id="m-theme"><span>Theme</span></button>' +
      '<button id="m-view"><span>View</span><small>globe or flat map, interface size, layout, motion</small></button>' +
      '<button id="m-sound"><span>Sound</span></button>' +
      '<button id="m-log"><span>Copy my play log</span><small>a code of this game to paste in a comment</small></button>' +
      '<button id="m-about"><span>About</span></button>' +
      // (item 882) Ghosthermes, 23 Dec: "a quit game button that would quit to desktop for downloaded copies".
      // Only where the game is a file on the player's own disk. A browser lets a page shut its own tab
      // only in some cases, so the game is kept first and, where the tab stays, a line says so.
      (location.protocol === "file:" ? '<button id="m-quit" title="Keeps this game, then closes this tab."><span>Quit</span></button>' : "") + "</div>" +
      '<div class="row"><label class="muted"><input type="checkbox" id="m-pause" ' + (pauseOn ? "checked" : "") + "> pause on crises</label>" + '<label class="muted"><input type="checkbox" id="m-lvup" ' + (lvupOn ? "checked" : "") + "> year's end card</label>" + tutToggle() + (LOOP ? '<label class="muted">day and night <select id="m-day">' + [[0, "off"], [2, "a day in 2 min"], [4, "a day in 4 min"], [8, "a day in 8 min"]].map(([v, t]) => '<option value="' + v + '"' + (v === dayMin ? " selected" : "") + ">" + t + "</option>").join("") + "</select></label>" + '<label class="muted"><input type="checkbox" id="m-wx" ' + (wxOn ? "checked" : "") + "> weather on the map</label>" : "") + (plogCan() ? '<label class="muted"' + (PL.net && plogOn && plogPid() ? ' title="This browser\'s play log number: ' + plogPid() + '. To have your logs removed, note it before you turn logs off and quote it in a comment on the itch.io page."' : "") + '><input type="checkbox" id="m-plog" ' + (plogOn ? "checked" : "") + "> send play logs</label>" : "") + "</div></div>";
    $("m-resume").onclick = () => { c.hidden = true; };
    $("m-save").onclick = saveCard;
    $("m-about").onclick = aboutCard;
    $("m-codex").onclick = () => codexCard();
    $("m-log").onclick = plogCopyCard;
    $("m-theme").onclick = themeCard;
    $("m-view").onclick = viewCard;
    $("m-sound").onclick = soundCard;
    $("m-pause").onchange = e => { pauseOn = e.target.checked; };
    if ($("m-plog")) $("m-plog").onchange = e => { if (PL.net) plogSet(e.target.checked); else { plogOn = e.target.checked; plogPick = true; save(); if (plogOn) plogFlush(true); } };
    if ($("m-day")) $("m-day").onchange = e => { dayMin = +e.target.value; save(); if (nightOn()) nightBuild(); drawMap(); };
    if ($("m-wx")) $("m-wx").onchange = e => { wxOn = e.target.checked; save(); WX.key = ""; drawMap(); };
    $("m-lvup").onchange = e => { lvupOn = e.target.checked; save(); if (!lvupOn) { const l = $("lvup"); l.hidden = true; l._held = l._next = null; } };
    if ($("m-quit")) $("m-quit").onclick = () => {
      leaveKept(); plogNote("QUIT");
      window.close();
      setTimeout(() => { const q = $("m-quit"); if (q && !window.closed) { q.disabled = true; q.insertAdjacentHTML("beforeend", "<small>Your game is kept. You can close this tab now.</small>"); } }, 400);
    };
    $("m-main").onclick = () => { plogNote("LEFT FOR THE MAIN MENU"); PL.run = null; leaveKept(); started = false; sel = -1; if (lastSave()) { blank = true; titleCard(); } else making("Back to the start", () => { boot(-1); startCard(); render(); }); };
  }
  $("brand").onclick = menuCard; $("menubtn").onclick = menuCard;
  // The logo (art slice 6, item 461; gate D, Raven's card 8 Dec: "redraw as a core sample"): the
  // word cut across the five layers the map reads by (events, superstructure, relations, base,
  // ground), lightest at the top as a borehole's core is, with a cut line between each layer, and
  // the contradiction triangle for the counter of each A. Drawn dot by dot in the pack's own bone
  // and cut tones, so every pack repaints it; whole device pixels, so it stays sharp at any zoom.
  const LOGO = [
    [".####.", "##..##", "##....", "##....", ".####.", "....##", "....##", "##..##", "##..##", ".####."],
    ["######", "######", "..##..", "..##..", "..##..", "..##..", "..##..", "..##..", "..##..", "..##.."],
    ["#####.", "##..##", "##..##", "##..##", "#####.", "####..", "##.##.", "##..##", "##..##", "##..##"],
    ["...##...", "..####..", "..#^^#..", ".##^^##.", ".#^^^^#.", "##^^^^##", "########", "##....##", "##....##", "##....##"],
  ];
  const LOGO_WORD = [0, 1, 2, 3, 1, 3];
  function drawLogo() {
    const cv = $("logo"); if (!cv) return;
    const fst = getComputedStyle($("frame")), fs = (parseFloat(fst.getPropertyValue("--fs")) || 14) * (document.body.classList.contains("snugger") ? 1 : parseFloat(fst.getPropertyValue("--uis")) || 1), dpr = window.devicePixelRatio || 1;
    const q = Math.max(2, Math.round(fs * 0.21 * dpr)), gap = 2, cols = LOGO_WORD.reduce((a, g) => a + LOGO[g][0].length + gap, -gap);
    cv.width = cols * q; cv.height = 10 * q; cv.style.width = cv.width / dpr + "px"; cv.style.height = cv.height / dpr + "px";
    const h3 = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)), g = cv.getContext("2d"), fg = h3(C("fg")), dim = h3(C("faint")), mix = t => "rgb(" + fg.map((v, i) => Math.round(v + (dim[i] - v) * t)).join(",") + ")";
    const band = [0, 0.16, 0.32, 0.5, 0.68].map(mix), cut = C("bg"), tri = C("line2");
    let x0 = 0;
    for (const k of LOGO_WORD) {
      const G = LOGO[k];
      for (let r = 0; r < 10; r++) for (let c = 0; c < G[r].length; c++) {
        const ch = G[r][c]; if (ch === ".") continue;
        g.fillStyle = ch === "^" ? tri : band[r >> 1]; g.fillRect((x0 + c) * q, r * q, q, q);
      }
      x0 += G[0].length + gap;
    }
    // the cut between each layer, a device pixel thick, across the whole word
    g.fillStyle = cut; for (let b = 1; b < 5; b++) g.fillRect(0, b * 2 * q - Math.max(1, q >> 2), cv.width, Math.max(1, q >> 2));
  }
  // (drawn once the page has its sizes: the parts after this one are still being read)
  setTimeout(drawLogo, 0);
  new MutationObserver(drawLogo).observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
  window.addEventListener("resize", () => requestAnimationFrame(drawLogo));
  window.__strata = { frame: () => F, autosave: () => autosave(), pace: () => (F.wars || []).flatMap(w => (w.lines || []).map(([p, q, x]) => ({ p, q, x, pace: frontPace(p, q) }))), flow: () => TRADE.flow || 0, tradeT: () => TRADE.t, lands: () => viewBlobs(), sparks: () => sparks.length, trend: (r, m) => viewTrend(r, m), fronts: () => frontBands().map(([fore, back, deep, d]) => ({ fore, back, deep, crossed: d ? [...d.entries()].filter(e => e[1] < deep).map(e => e[0]) : [] })), peace: (wi, t) => { const r = X.make_peace(wi, t); pull(); render(); return r; }, events: n => events.slice(-(n || 40)), speed: () => speed, warEnd: () => { const w = warsMine()[0]; if (w) warEndCard({ w, won: [], lost: [], ev: null, by: null }); return !!w; }, story: () => storyState(), fall: () => RAW.test_fall(), fault: () => { try { RAW.test_fault(); } catch (e) {} return broken; }, foreign: () => { const i = RAW.test_foreign(); pull(); render(); return i; }, declare: q => { const k = RAW.declare_war(q); pull(); render(); return k; }, enact: l => { const k = RAW.test_enact(l); pull(); render(); return k; }, puff: n => { if (!borderCells) borders(); const k = [...borderCells.keys()][n % borderCells.size], [a, b] = k.split(":"); spawn(borderCells.get(k), MODE_COL[F.r[a][0]], 5, 14); spawn(borderCells.get(b + ":" + a) || [], MODE_COL[F.r[b][0]], 5, 14); }, faceSheet: () => { const out = []; for (let cl = 0; cl < 9; cl++) for (const [nm, born] of [["Abia Unaen", 100], ["Teo Vash", 100], ["Liva Orrun", 100]]) for (const age of [22, 48, 74]) out.push(faceURL([nm + cl, cl, 0, 50, "x", born, -1, cl % world.regions.length], born + age)); return out; }, save: saveCode, load: loadCode, state: () => { RAW.frame_json(-1); const f = read(); delete f.ev; delete f.figs; return JSON.stringify(f); } };
