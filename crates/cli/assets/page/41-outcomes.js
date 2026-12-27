  // ---------- what an order did, and why it worked or failed (item 1160) ----------
  // Raven, 27 Dec 2026: "rewrite the tutorials, tooltips and event text in plain words, so a new
  // player knows what each action does and why it worked or failed." Thesis: a line under every
  // button. Counter: the rule of 26 Dec, no subtitling; a label stands alone. Synthesis: the
  // button keeps its label, and the answer comes after the press, as a passing message: what was
  // ordered, and later what came of it, in the engine's own figures.
  // Orders that said nothing when pressed. Each entry reads the frame as it stood before the order.
  const lawOf = i => ((F.seat && F.seat.laws) || []).find(l => l[0] === i);
  const lawPace = b => { const n = lawYears(b); return n ? "It would pass in about " + n + (n === 1 ? " year." : " years.") : "Too few people with a say are for it, so it will not pass unless you push it."; };
  const siteOf = k => { const x = ((F.build && F.build.sites) || [])[k]; return x ? "<b>" + esc(world.buildings[x[1]][0]) + "</b> in " + esc(world.regions[x[0]].name) : "The order"; };
  const ORDER_SAID = {
    propose: i => { const l = lawOf(i); return "<b>On the table:</b> " + esc(l[1]) + ". " + lawPace(l[6]); },
    propose_repeal: i => { const l = lawOf(i); return "<b>On the table:</b> repeal of the " + esc(l[1]) + ". " + lawPace(-l[6]); },
    push_bill: () => "<b>Pushed.</b> For a year your support moves the law " + (F.seat.bill && F.seat.bill.push > 0 ? Math.round(F.seat.bill.push * 100) + " points a year faster" : "faster") + ".",
    withdraw_bill: () => "<b>Withdrawn.</b> What you spent on it is not paid back.",
    cancel_site: k => { const x = F.build.sites[k]; return siteOf(k) + " struck off. " + (x && x[2] > 0 ? "What was already built is lost." : "Nothing had been paid for it."); },
    hurry_site: k => siteOf(k) + " is now built first.",
    call_ally: (w, q) => "The <b>" + esc(F.pn[q]) + "</b> joined the war on your side.",
    sponsor_cause: id => { const c = ((F.seat && F.seat.abroad) || []).find(x => x[0] === id); return "<b>Paid.</b> " + (c ? esc(c[3]) + " is" : "They are") + " stronger and better organised. If their rulers trace the money to you, they pay for a movement in your realm."; },
  };
  for (const op of Object.keys(ORDER_SAID)) {
    const f = X[op]; if (!f) continue;
    X[op] = (...a) => { let said = ""; try { if (started && F && F.seat) said = ORDER_SAID[op](...a); } catch (e) {} const r = f(...a); if (r && said) toast(said, "ok"); return r; };
  }

  // A lever turns over months, and what it does comes after. The page keeps the figures of the day
  // of the order, and says them against today's once the setting is in force. What moved since is
  // told as "since your order", not as the lever's work alone: other things moved too.
  const LEVER_BOOK = {};
  const figNow = () => { const t = realmTotals(); return { hunger: t.hunger, unrest: t.unrest, line: t.line }; };
  const leverStep = (l, v) => (STEPS[l[0]] || ["Lowest", "Low", "Middle", "High", "Highest"])[stepOf(l[1], l[2], l[5], v)];
  {
    const f = X.set_lever;
    X.set_lever = (k, v) => {
      try {
        const l = started && F && F.seat && !F.seat.over && F.seat.levers[k];
        if (l && v !== l[3]) { const b = LEVER_BOOK[l[0]]; if (Math.abs(v - l[6]) < 1e-6) delete LEVER_BOOK[l[0]]; else LEVER_BOOK[l[0]] = { to: v, world, seat: F.seat.reigns.length, y: b ? b.y : F.y, mo: b ? b.mo : F.mo, at: b ? b.at : figNow(), who: 0, drag: 0 }; }
      } catch (e) {}
      return f(k, v);
    };
  }
  // the changes worth saying, in the shape every effect has on the page
  function sinceFx(was, now) {
    const fx = [], pt = (nm, a, b) => { const d = Math.round(b * 100) - Math.round(a * 100); if (d) fx.push(nm + (d > 0 ? " +" : " −") + Math.abs(d)); };
    pt("want", was.hunger, now.hunger); pt("unrest", was.unrest, now.unrest);
    const g = Math.round(100 * (now.line - was.line) / Math.max(1, Math.abs(was.line))); if (g) fx.push(F.seat.line + (g > 0 ? " +" : " −") + Math.abs(g) + "%");
    return fx;
  }
  function leverSaid() {
    for (const name of Object.keys(LEVER_BOOK)) {
      const b = LEVER_BOOK[name], l = F.seat.levers.find(x => x[0] === name);
      // (another game, another reign, or an order changed by a concession or a law: not this order's end)
      if (!l || b.world !== world || b.seat !== F.seat.reigns.length || F.y < b.y || Math.abs(l[3] - b.to) > 1e-6) { delete LEVER_BOOK[name]; continue; }
      if (l[11] > 0) { if (l[13] > b.drag) { b.drag = l[13]; b.who = l[12]; } continue; }
      delete LEVER_BOOK[name];
      const months = (F.y - b.y) * 12 + F.mo - b.mo, fx = sinceFx(b.at, figNow());
      const slow = b.who && b.drag >= 0.2 ? " " + esc(cap1(String(F.seat.sides[b.who === 1 ? 1 : 0]))) + " slowed it." : "";
      toast("<b>In force:</b> " + esc(name + " at " + leverStep(l, l[3])) + ", after " + months + (months === 1 ? " month." : " months.") + slow + (fx.length ? " Since your order: " + fxHTML(fx) : ""), "ok");
    }
  }

  // An answer to a question is carried out the next day: say that it was, and what it moved.
  let ANSWER_BOOK = null;
  {
    const f = X.answer;
    X.answer = k => {
      const p = F && F.seat && F.seat.pending, r = f(k);
      if (r && started && p && p.options[k]) ANSWER_BOOK = { world, title: p.title, said: p.options[k][0].replace(/\.$/, ""), fx: p.options[k][2] || [] };
      return r;
    };
  }
  function answerSaid() {
    const b = ANSWER_BOOK, p = F.seat.pending; if (!b) return;
    if (b.world !== world) { ANSWER_BOOK = null; return; }
    if (p && p.title === b.title && p.answer >= 0) return;
    ANSWER_BOOK = null;
    toast("<b>Done:</b> " + esc(b.said) + ". " + (b.fx.length ? fxHTML(b.fx) : ""), "ok");
  }
  function outcomeStep() { if (!F || !F.seat || F.seat.over) return; leverSaid(); answerSaid(); }

  // Why a bill went the way it did: who pulled, and how hard, as the law's own card counts it.
  function billSides(s) {
    const b = s.bill, l = b && s.laws.find(x => x[0] === b.law); if (!l || !l[12]) return "";
    const turn = b.repeal ? -1 : 1, [, , gov = [], , , , own = 1] = s.bloc || [], allies = gov.slice(own);
    const pulls = (s.clout || []).map((c, j) => [CLASSES[c[0]], c[1] < 0.05 ? 0 : Math.round(30 * c[1] * l[12][j] * turn * (allies.includes(c[0]) ? 1.5 : 1))]).filter(x => x[1]);
    // (what the movements and leagues add is the rest of the bill's own pace)
    const rest = Math.round((b.rest || 0) * 100) - pulls.reduce((a, x) => a + x[1], 0); if (rest) pulls.push(["movements", rest]);
    const side = (title, xs) => xs.length ? " " + title + " " + xs.map(([n, v]) => n + " " + (v > 0 ? "+" : "−") + Math.abs(v)).join(", ") + "." : "";
    return side("For it, in points a year:", pulls.filter(x => x[1] > 0).sort((a, c) => c[1] - a[1])) + side("Against it:", pulls.filter(x => x[1] < 0).sort((a, c) => a[1] - c[1]));
  }

  // A warning about want or anger names the levers that press the ruled hardest just now: those in
  // force past their usual setting. +1: raising it presses them, −1: lowering it does (`press`, player.rs).
  const LEVER_PRESS = { "Tribute": 1, "Retainers": 1, "Relief": -1, "Wage pressure": 1, "Reinvestment": -1, "Security": 1, "Pace of work": 1, "Discount rate": -1, "Quotas": 1, "Investment": -1, "Plan investment": 1, "Working hours": 1, "Equality": -1, "Take": 1 };
  function pressSaid(key) {
    if (key !== "hunger" && key !== "unrest" || !F.seat) return "";
    const hard = F.seat.levers.filter(leverOpen).map(l => [l, (stepOf(l[1], l[2], l[5], l[6]) - 2) * (LEVER_PRESS[l[0]] || 0)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 2);
    return hard.length ? " Your settings that weigh most on them: " + hard.map(([l]) => l[0] + " at " + leverStep(l, l[6])).join(", ") + "." : "";
  }
