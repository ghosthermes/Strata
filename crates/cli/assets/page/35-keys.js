  // ---------- playing by keyboard (item 996) ----------
  // The comfort pass of 24 Dec 2026 went round every window with the Tab key. Thesis: every control
  // is a button, so the keys already reach it. Counter: with a card open Tab went on walking the
  // rail, the map and the top bar under it, fourteen stops and more before the card's own first
  // button; and a page written anew (a choice on the View card, a month turning) threw the focus
  // away, so the next Tab began again at the logo. Synthesis: what lies under a card that has the
  // floor is out of reach until it shuts, and the control that opened it is given the focus back;
  // on the start card, whose map stays in use, the first Tab goes into the card; and a control
  // that was written anew under the focus is found again and keeps it. Nothing here runs for a
  // player who uses the mouse: the watch over the page begins at a Tab and ends at a press.
  {
    const KEYS = { on: false, last: null, sig: null, opener: null, modal: false }, card = $("card"), under = ["#top", "#rail", ".mapw", "#side", "#tick", "#lvup"].map(q => $("frame").querySelector(q)).filter(Boolean);
    card.tabIndex = -1; $("side").tabIndex = -1;
    // what a control is, whatever its figures say now: its id, or its kind, its data and its words without the numbers
    const words = e => (e.getAttribute("aria-label") || e.textContent || "").replace(/[\d.,%+−▲▼-]+/g, "").trim().slice(0, 40);
    const sigOf = e => e.id ? "#" + e.id : e.tagName + JSON.stringify(e.dataset) + words(e);
    const again = () => {
      if (!KEYS.last || KEYS.last.isConnected || document.activeElement !== document.body) return;
      const [tag, sig, nth] = KEYS.sig, like = [...$("frame").querySelectorAll(tag)].filter(e => sigOf(e) === sig && e.offsetWidth), e = like[Math.min(nth, like.length - 1)];
      KEYS.last = null; if (e) e.focus({ preventScroll: true });
    };
    const watch = new MutationObserver(again);
    document.addEventListener("keydown", e => {
      if (e.key === "Tab") {
        if (!KEYS.on) { KEYS.on = true; watch.observe($("frame"), { childList: true, subtree: true }); }
        if (!card.hidden && !card.classList.contains("float") && (document.activeElement === document.body || !document.activeElement)) card.focus({ preventScroll: true });
      }
      // a page opened by its F key takes the next Tab, not the logo
      if (KEYS.on && /^F[1-46-9]$/.test(e.key)) setTimeout(() => { if (card.hidden && strataPanel.isOpen()) $("side").focus({ preventScroll: true }); }, 0);
      // a figure of the top bar opens its window by key as by a press
      if (e.key === "Enter" && e.target.closest) { const r = e.target.closest(".res[data-fig]"); if (r) { e.preventDefault(); r.click(); } }
    }, true);
    document.addEventListener("pointerdown", () => { if (KEYS.on) { KEYS.on = false; KEYS.last = null; watch.disconnect(); } }, true);
    document.addEventListener("focusin", e => { if (!KEYS.on || e.target === card || e.target.id === "side") return; const t = e.target, sig = sigOf(t); KEYS.last = t; KEYS.sig = [t.tagName, sig, [...$("frame").querySelectorAll(t.tagName)].filter(x => sigOf(x) === sig && x.offsetWidth).indexOf(t)]; });
    // (put down on purpose, as Space does: then it stays down)
    document.addEventListener("focusout", () => queueMicrotask(() => { if (KEYS.last && KEYS.last.isConnected && document.activeElement === document.body) KEYS.last = null; }));
    // (item 1114) a window says its own title when it opens; a card's heading may change while it is open
    const named = () => { const h = card.querySelector("h2, h3"); if (h && h.textContent.trim()) card.setAttribute("aria-label", h.textContent.trim()); else card.removeAttribute("aria-label"); };
    new MutationObserver(named).observe(card, { childList: true }); named();
    const floor = () => {
      const c = card.classList, modal = !card.hidden && !c.contains("float") && (!c.contains("start") || c.contains("title"));
      if (modal === KEYS.modal) return;
      KEYS.modal = modal; card.setAttribute("aria-modal", modal);
      if (modal) { const a = document.activeElement; KEYS.opener = KEYS.on && a && a !== document.body && !card.contains(a) ? a : null; }
      for (const e of under) e.inert = modal;
      if (!modal && KEYS.opener) { const o = KEYS.opener; KEYS.opener = null; if (o.isConnected && (document.activeElement === document.body || card.contains(document.activeElement))) o.focus({ preventScroll: true }); }
    };
    new MutationObserver(floor).observe(card, { attributes: true, attributeFilter: ["hidden", "class"] }); floor();
  }
