  // ---------- the codex (item 1099) ----------
  // Raven, 26 Dec 2026: "the only one who truly understands strata right now is you", and "you should
  // examine the whole game and use your memory of how the game works to write a codex for it that
  // would go in the main menu".
  // Thesis: write the whole game down in one place. Counter: a wall of text is what players skip, and
  // a second copy of the glossary would drift from the first. Synthesis: one short entry for each part
  // of the game, its sense in the first paragraph and what the player can do set apart, each leading on
  // to the entries it bears on. The glossary is not copied: its words open from any sentence, and the
  // last part of the contents lists them out of the glossary itself.
  // Words: text/codex.txt. Opened from the title menu, the start card and the in-game menu.
  const CX = TEXT.codex, CX_KEYS = Object.keys(CX);
  let cxAt = CX_KEYS[0], cxFind = "";
  // the glossary's own words, by title; the engine's order entries and the map's views stand with them
  const CX_WORDS = Object.entries(TEXT.glossary).map(([k, e]) => ["word:" + k, e.title]).sort((a, b) => a[1].localeCompare(b[1]));
  // everyday words here that the glossary uses for something narrower (the rotor of power, the works a
  // region builds, a cause people organise around): links only in the entries that mean it so
  const CX_PLAIN = { power: [], works: ["building"], cause: ["movements"] };
  // what the search reads: the title counts first, then every line of the entry
  // the engine's own lists an entry carries: [[heading, rows], ..], a row being [order or -1, name, figures, words]
  const CX_ORDERS = ["Lords", "Capital", "Councils", "Directorate", "Wastes"];
  const CX_TABLES = { levers: "Levers and their five settings", decisions: "Decisions", laws: "Laws", programmes: "Programmes", works: "Works", buildings: "Workplaces", acts: "Acts in one region" };
  const cxTables = e => (e.table || []).join(", ").split(", ").filter(Boolean).map(t => [t, TEXT.codexTables[t].filter(r => !e.order || r[0] === +e.order[0])]).filter(x => x[1].length);
  const cxText = k => { const e = k.startsWith("word:") ? TEXT.glossary[k.slice(5)] : CX[k]; return [e.title].concat(e.hook || [], (e.corner || []).map(c => { const x = c.split(" | "); return x[0] + " " + x[2]; }), e.text, e.step || [], e.do || [], e.rule || [], cxTables(e).flatMap(x => x[1].map(r => r.slice(1).join(" ")))).join(" ").toLowerCase(); };
  function cxListHTML() {
    const row = (k, t) => '<button type="button" data-cx="' + esc(k) + '" aria-current="' + (k === cxAt) + '">' + esc(t) + "</button>";
    const q = cxFind.trim().toLowerCase();
    if (q) {
      const hit = CX_KEYS.map(k => [k, CX[k].title]).concat(CX_WORDS).filter(([k]) => cxText(k).includes(q));
      const first = hit.filter(x => x[1].toLowerCase().includes(q)), rest = hit.filter(x => !first.includes(x));
      return hit.length ? (first.length ? "<h3>Named so</h3>" + first.map(x => row(...x)).join("") : "") + (rest.length ? "<h3>Mentioned in</h3>" + rest.map(x => row(...x)).join("") : "") : '<div class="muted">Nothing here has those letters.</div>';
    }
    const parts = []; for (const k of CX_KEYS) { if (CX[k].part) parts.push([CX[k].part[0], []]); parts[parts.length - 1][1].push([k, CX[k].title]); }
    parts.push(["Every word", CX_WORDS]);
    return parts.map(([t, l]) => '<details name="cxpart"' + (l.some(x => x[0] === cxAt) ? " open" : "") + "><summary>" + esc(t) + "</summary>" + l.map(x => row(...x)).join("") + "</details>").join("");
  }
  // Raven, 26 Dec, on the first two entries: "Go deeper", the exact rules and numbers behind each,
  // folded under the short version. The numbers are the engine's own, set in when the page is built.
  const cxRule = t => { const k = t.indexOf(": "); return "<div><b>" + esc(t.slice(0, k)) + "</b><span>" + rich(t.slice(k + 2)) + ".</span></div>"; };
  function cxRulesHTML(e) {
    return '<details class="cxrules"><summary>The exact rules <span class="fig">' + e.rule.length + "</span></summary>" + e.rule.map(cxRule).join("") + "</details>" +
      cxTables(e).map(([t, rows]) => {
        // laws stand under the question they answer, programmes under whose they are
        const head = t === "laws" ? r => r[2] : t === "programmes" ? r => CX_ORDERS[r[0]] : () => "", heads = [...new Set(rows.map(head))];
        return '<details class="cxrules" data-table="' + t + '"><summary>' + CX_TABLES[t] + ' <span class="fig">' + rows.length + "</span></summary>" +
          heads.map(h => (h ? "<h3>" + esc(h) + "</h3>" : "") + rows.filter(r => head(r) === h).map(r => "<div><b>" + esc(r[1]) + "</b><span>" + (r[2] && t !== "laws" ? rich(r[2]) + (r[3] ? "<br>" : "") : "") + rich(r[3]) + "</span></div>").join("")).join("") + "</details>";
      }).join("");
  }
  // A plate entry (Ghosthermes, 27 Dec, on the codex: "bare minimum adequate", and "leave much more to the
  // imagination, so that when you do put words on screen for a player, it's something they want to
  // read"). One woodcut, one sentence, and the contradiction triangle: each corner is a way this ruler
  // ends, and pressing one changes the picture and the sentence. All the rest is behind one fold.
  let cxCorner = -1;
  const cxCuts = e => [["", e.plate[0], e.hook[0]]].concat(e.corner.map(c => c.split(" | ")));
  function cxPlateHTML(e) {
    const [, cut, say] = cxCuts(e)[cxCorner + 1], at = cut.indexOf(" "), name = cut.slice(0, at), d = JSON.parse(cut.slice(at + 1));
    const seat = e.order && Object.values(TEXT.seats)[+e.order[0]];   // (a ruler goes by its slogan, item 1102)
    return '<div class="cxplate"><h2>' + esc(seat && seat.title || e.title) + "</h2>" +
      woodcut(name, { ...d, pigment: wcInk("red", "orange", "yellow") }, "codex:" + cxAt + cxCorner, say) +
      '<p class="lead" aria-live="polite">' + esc(say) + "</p>" +
      '<div class="cxtri"><svg viewBox="0 0 100 40" preserveAspectRatio="none" aria-hidden="true"><path d="M50 7 L85 33 L15 33 Z"/></svg>' +
      e.corner.map((c, i) => '<button type="button" data-corner="' + i + '" aria-pressed="' + (i === cxCorner) + '">' + esc(c.split(" | ")[0]) + "</button>").join("") + "</div>" +
      '<details class="cxmore"><summary>How it works</summary>' + cxTextHTML(e) + "</details></div>";
  }
  function cxPageHTML() {
    if (cxAt.startsWith("word:")) { const e = TEXT.glossary[cxAt.slice(5)]; return '<div class="cxwords"><h2>' + esc(e.title) + "</h2>" + e.text.map((t, i) => "<p" + (i ? "" : ' class="lead"') + ">" + rich(t) + "</p>").join("") + "</div>"; }
    return cxPlateHTML(CX[cxAt]);
  }
  function cxTextHTML(e) {
    const doing = (e.do || []).map(t => { const k = t.indexOf(": "); return "<div><b>" + esc(t.slice(0, k)) + ":</b> " + rich(t.slice(k + 2)) + ".</div>"; }).join("");
    return e.text.map((t, i) => "<p>" + rich(t) + "</p>" + (!i && e.step ? '<ol class="cxsteps">' + e.step.map(s => "<li>" + rich(s) + "</li>").join("") + "</ol>" : "")).join("") +
      (doing ? '<div class="cxdo"><h3>What you can do</h3>' + doing + "</div>" : "") +
      cxRulesHTML(e) +
      (e.page ? '<p class="muted">On the screen: ' + esc(e.page.join(", ")) + "</p>" : "") +
      (e.see ? '<div class="cxsee"><span class="muted">Leads to</span>' + e.see.join(", ").split(/, ?/).filter(k => CX[k]).map(k => '<button type="button" data-cx="' + k + '">' + esc(CX[k].title) + "</button>").join("") + "</div>" : "");
  }
  function cxShow(k, focusList) {
    if (k !== cxAt) cxCorner = -1;
    cxAt = k; closeFrom(0);
    const c = $("card"), pg = c.querySelector(".cxpage"); if (!pg) return;
    pg.innerHTML = cxPageHTML(); pg.scrollTop = 0;
    // a glossary word is a link the first time an entry uses it, and plain after, so a page of
    // sentences does not turn into a page of dotted lines
    const seen = new Set();
    for (const t of pg.querySelectorAll(".tt")) { if (seen.has(t.dataset.t) || (CX[k] && CX_PLAIN[t.dataset.t] && !CX_PLAIN[t.dataset.t].includes(k))) t.replaceWith(...t.childNodes); else seen.add(t.dataset.t); }
    let on = null;
    for (const b of c.querySelectorAll(".cxlist [data-cx]")) { const me = b.dataset.cx === k; b.setAttribute("aria-current", me); if (me) on = b; }
    if (on && on.closest("details")) on.closest("details").open = true;
    if (on) { on.scrollIntoView({ block: "nearest" }); if (focusList) on.focus({ preventScroll: true }); }
  }
  // (`back` is where its Back button goes; the game under it stays paused, as under About)
  function codexCard(at) {
    pause();
    if (typeof at === "string" && (CX[at] || at.startsWith("word:"))) cxAt = at;
    cxFind = "";
    const c = $("card"); c.hidden = false; c.classList.remove("start");
    c.innerHTML = '<div class="codex"><div class="cxtop"><h2>Codex</h2><input type="search" id="cxfind" placeholder="Find a word" aria-label="Find a word in the codex" autocomplete="off"></div>' +
      '<div class="cxbody"><nav class="cxlist" aria-label="Contents">' + cxListHTML() + '</nav><article class="cxpage" tabindex="0">' + cxPageHTML() + "</article></div>" +
      '<div class="row"><button id="goon" aria-pressed="true">' + (started ? "Back to the game" : "Back") + "</button></div></div>";
    c.querySelector(".codex").onclick = e => { const t = e.target.closest("[data-corner]"); if (t) { const i = +t.dataset.corner; cxCorner = i === cxCorner ? -1 : i; cxShow(cxAt); c.querySelector('[data-corner="' + i + '"]').focus({ preventScroll: true }); return; }
      const b = e.target.closest("[data-cx]"); if (b) cxShow(b.dataset.cx, !b.closest(".cxlist")); };
    $("cxfind").oninput = e => { cxFind = e.target.value; const l = c.querySelector(".cxlist"); l.innerHTML = cxListHTML(); l.scrollTop = 0; };
    $("goon").onclick = () => { closeFrom(0); if (started) c.hidden = true; else startCard(); };
    cxShow(cxAt);
  }
  if (window.__strata) window.__strata.codex = codexCard;
