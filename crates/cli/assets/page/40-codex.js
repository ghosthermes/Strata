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
  const cxText = k => { const e = k.startsWith("word:") ? TEXT.glossary[k.slice(5)] : CX[k]; return [e.title].concat(e.text, e.step || [], e.do || [], e.laws ? TEXT.laws.filter(l => l[0] === +e.laws[0]).map(l => l[2] + " " + l[3]) : []).join(" ").toLowerCase(); };
  function cxListHTML() {
    const row = (k, t) => '<button type="button" data-cx="' + esc(k) + '" aria-current="' + (k === cxAt) + '">' + esc(t) + "</button>";
    const q = cxFind.trim().toLowerCase();
    if (q) {
      const hit = CX_KEYS.map(k => [k, CX[k].title]).concat(CX_WORDS).filter(([k]) => cxText(k).includes(q));
      const first = hit.filter(x => x[1].toLowerCase().includes(q)), rest = hit.filter(x => !first.includes(x));
      return hit.length ? (first.length ? "<h3>Named so</h3>" + first.map(x => row(...x)).join("") : "") + (rest.length ? "<h3>Mentioned in</h3>" + rest.map(x => row(...x)).join("") : "") : '<div class="muted">Nothing here has those letters.</div>';
    }
    return CX_KEYS.map(k => (CX[k].part ? "<h3>" + esc(CX[k].part[0]) + "</h3>" : "") + row(k, CX[k].title)).join("") + "<h3>Every word, A to Z</h3>" + CX_WORDS.map(x => row(...x)).join("");
  }
  // the laws one order can pass, by the question each answers (out of the engine's data at build time)
  function cxLawsHTML(m) {
    const of = TEXT.laws.filter(l => l[0] === m), q = [...new Set(of.map(l => l[1]))];
    return '<details class="cxlaws"><summary>Every law ' + ["lords", "capital", "the councils", "the Directorate", "a warband"][m] + ' can pass <span class="fig">' + of.length + "</span></summary>" +
      q.map(g => "<h3>" + esc(g) + "</h3>" + of.filter(l => l[1] === g).map(l => "<div><b>" + esc(l[2]) + "</b> " + rich(l[3]) + "</div>").join("")).join("") + "</details>";
  }
  function cxPageHTML() {
    if (cxAt.startsWith("word:")) { const e = TEXT.glossary[cxAt.slice(5)]; return '<div class="cxwords"><h2>' + esc(e.title) + "</h2>" + e.text.map((t, i) => "<p" + (i ? "" : ' class="lead"') + ">" + rich(t) + "</p>").join("") + "</div>"; }
    const e = CX[cxAt], doing = (e.do || []).map(t => { const k = t.indexOf(": "); return "<div><b>" + esc(t.slice(0, k)) + ":</b> " + rich(t.slice(k + 2)) + ".</div>"; }).join("");
    return "<h2>" + esc(e.title) + "</h2>" + e.text.map((t, i) => "<p" + (i ? "" : ' class="lead"') + ">" + rich(t) + "</p>" + (!i && e.step ? '<ol class="cxsteps">' + e.step.map(s => "<li>" + rich(s) + "</li>").join("") + "</ol>" : "")).join("") +
      (doing ? '<div class="cxdo"><h3>What you can do</h3>' + doing + "</div>" : "") +
      (e.laws ? cxLawsHTML(+e.laws[0]) : "") +
      (e.page ? '<p class="muted">On the screen: ' + esc(e.page.join(", ")) + "</p>" : "") +
      (e.see ? '<div class="cxsee"><span class="muted">Leads to</span>' + e.see.join(", ").split(/, ?/).filter(k => CX[k]).map(k => '<button type="button" data-cx="' + k + '">' + esc(CX[k].title) + "</button>").join("") + "</div>" : "");
  }
  function cxShow(k, focusList) {
    cxAt = k; closeFrom(0);
    const c = $("card"), pg = c.querySelector(".cxpage"); if (!pg) return;
    pg.innerHTML = cxPageHTML(); pg.scrollTop = 0;
    // a glossary word is a link the first time an entry uses it, and plain after, so a page of
    // sentences does not turn into a page of dotted lines
    const seen = new Set();
    for (const t of pg.querySelectorAll(".tt")) { if (seen.has(t.dataset.t) || (CX[k] && CX_PLAIN[t.dataset.t] && !CX_PLAIN[t.dataset.t].includes(k))) t.replaceWith(...t.childNodes); else seen.add(t.dataset.t); }
    let on = null;
    for (const b of c.querySelectorAll(".cxlist [data-cx]")) { const me = b.dataset.cx === k; b.setAttribute("aria-current", me); if (me) on = b; }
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
    c.querySelector(".codex").onclick = e => { const b = e.target.closest("[data-cx]"); if (b) cxShow(b.dataset.cx, !b.closest(".cxlist")); };
    $("cxfind").oninput = e => { cxFind = e.target.value; const l = c.querySelector(".cxlist"); l.innerHTML = cxListHTML(); l.scrollTop = 0; };
    $("goon").onclick = () => { closeFrom(0); if (started) c.hidden = true; else startCard(); };
    cxShow(cxAt);
  }
  if (window.__strata) window.__strata.codex = codexCard;
