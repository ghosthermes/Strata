  // ---------- the councils' tendency, and a commune seen from next door (items 780, 782) ----------
  // Ghosthermes, 22 Dec: "add some flavor and flair for my communist fans, across the board for
  // council gameplay and interacting with councils", mined from the expansion designs. Thesis:
  // the designs' spine is that the tendencies are different answers to the councils' three
  // troubles, and that a tendency "follows from what is done, as practice makes theory". Counter:
  // tendencies as creeds moved at party congresses are engine work that waits on her design
  // gate, and a name with nothing behind it is the fluff she bans. Synthesis: read the tendency
  // off what the realm already does (its laws in force, its levers, its borders, its ring), show
  // every part that was counted, and move nothing. Show only: the engine is not touched.
  //
  // Names are descriptive, never a person's (her ruling of 3 Dec, item 359).
  const TEND = [
    { k: "vanguard", name: "Vanguard Doctrine", col: "red", gist: "Answers want and the ring: plant first, under the planners. The cadre grows." },
    { k: "massline", name: "Mass Line", col: "green", gist: "Answers the caste: delegates turned over, the books open, pay kept level." },
    { k: "market", name: "Socialist Market", col: "blue", gist: "Answers want: borders open to the owning realms, pay by work done." },
    { k: "selfrel", name: "Self-Reliance", col: "yellow", gist: "Answers the ring: borders shut to the owning realms, the people called up." },
  ];
  const OWNING = new Set([0, 1, 3]);   // lords, capital, a Directorate: a collapsed realm owns nothing
  // A part is [label, share 0..1, how it reads, a law?]. A part the realm cannot have (no owning
  // realm on any border) is left out, and the tendency is the mean of the parts it has.
  function tendencyOf(s) {
    if (!s || s.mode !== 2) return null;
    const law = name => { const l = (s.laws || []).find(l => l[1] === name); return l ? [name, l[7] ? 1 : 0, l[7] ? "in force" : "not in force", true] : null; };
    const lever = (name, label, flip) => { const l = (s.levers || []).find(l => l[0] === name); if (!l || !(l[2] > l[1])) return null; const v = Math.max(0, Math.min(1, (l[3] - l[1]) / (l[2] - l[1]))); return [label, flip ? 1 - v : v, pct(v) + " of its range"]; };
    const realm = F.r.map((r, i) => r[14] ? i : -1).filter(i => i >= 0), worst = k => Math.max(0, ...realm.map(i => F.r[i][k] || 0));
    const own = (s.borders || []).filter(b => OWNING.has(b[3])), share = n => own.length ? [n, own.length] : null;
    const open = share(own.filter(b => b[5] === 0).length), shut = share(own.filter(b => b[5] === 2).length);
    const R = (F.risks || []).find(x => x[0] === s.region), cw = R && R[11], sum = cw ? cw[0] + cw[1] + cw[2] : 0;
    const caste = Math.min(1, worst(16) / 0.24), ring = Math.min(1, worst(17)), up = F.mobil ? Math.min(1, F.mobil[2] || 0) : 0;
    const parts = [
      [law("Charter for the planners"), law("Binding plan"), law("Shock brigades"), lever("Plan investment", "plan investment")],
      [law("Rotation of delegates"), law("Open books"), lever("Equality", "equality"), ["cadre living among the rest", 1 - caste, "caste " + pct(caste)]],
      [law("Free movement"), open && ["borders open to owning realms", open[0] / open[1], open[0] + " of " + open[1]], lever("Equality", "pay by work", true), sum > 0 && ["the market's party", cw[2] / sum, pct(cw[2] / sum) + " of the three weights"]],
      [law("Closed borders"), shut && ["borders shut to owning realms", shut[0] / shut[1], shut[0] + " of " + shut[1]], ["the ring", ring, pct(ring)], ["called up", up, pct(up)]],
    ];
    const rows = TEND.map((t, i) => { const ps = parts[i].filter(Boolean); return Object.assign({ parts: ps, v: ps.length ? ps.reduce((a, p) => a + p[1], 0) / ps.length : 0 }, t); });
    const by = rows.slice().sort((a, b) => b.v - a.v), lead = by[0].v >= 0.4 && by[0].v - by[1].v >= 0.05 ? by[0] : null;
    return { rows, lead, second: by[1], gap: by[0].v - by[1].v };
  }
  const TEND_HELP = "Read from the realm's laws, levers, borders, ring, caste, call-up and the market's weight. Each of the four is the mean of its parts, shown under it. One leads at 40 in 100 or more, and 5 clear of the next. It moves nothing by itself: change the laws and levers and it follows.";
  function tendencyHTML(s) {
    const T = tendencyOf(s); if (!T) return "";
    const part = p => '<span class="rbadge tpart" style="--c:var(--' + (p[1] >= 0.5 ? "green" : "dim") + ')" title="' + esc(p[0] + ": " + p[2]) + '">' + (p[3] ? (p[1] ? "✓ " : "✗ ") + esc(p[0]) : esc(p[0]) + ' <b class="fig">' + pct(p[1]) + "</b>") + "</span>";
    const head = T.lead
      ? '<span class="rbadge" style="--c:var(--' + T.lead.col + ')" data-tend="' + T.lead.k + '"><b class="nm">' + esc(T.lead.name) + '</b></span><span class="rbadge">leads <b class="nm">' + esc(T.second.name) + '</b> by <b class="fig">' + Math.round(T.gap * 100) + "</b></span>"
      : '<span class="rbadge" style="--c:var(--dim)" data-tend="none">No tendency leads</span><span class="rbadge">nearest <b class="nm">' + esc(T.rows.slice().sort((a, b) => b.v - a.v)[0].name) + '</b> at <b class="fig">' + pct(T.rows.slice().sort((a, b) => b.v - a.v)[0].v) + "</b></span>";
    return "<div class=\"tendency\"><h3>Tendency" + qm("Tendency", TEND_HELP) + '</h3><div class="rbadges">' + head + "</div>" +
      T.rows.map(t => '<div class="tend" title="' + esc(t.gist) + '">' + meter('<b class="nm">' + esc(t.name) + "</b>", t.v, C(t.col), pct(t.v)) + '<div class="rbadges">' + t.parts.map(part).join("") + "</div></div>").join("") + "</div>";
  }
  // The year's end: a tendency that has changed since the last year closed says so on the card.
  // (Kept on the page, by realm. The first year seen only takes the reading.)
  let tendSeen = null;
  function tendencyTurn() {
    const s = F.seat, T = s && !s.over ? tendencyOf(s) : null; if (!T) { tendSeen = null; return ""; }
    const now = T.lead ? T.lead.name : "", was = tendSeen && tendSeen[0] === s.polity ? tendSeen[1] : null;
    tendSeen = [s.polity, now];
    if (was == null || was === now) return "";
    return now ? "The councils' tendency is now " + now + (was ? ", where it was " + was : "") + ": " + pct(T.lead.v) + ", " + Math.round(T.gap * 100) + " clear of " + T.second.name + "." : "No tendency leads the councils now, where " + was + " did.";
  }
  // ---- beside a commune (item 782) ----
  // What the engine already holds between a commune and its neighbours, said on the neighbour's
  // own row. Between two council realms there is no ring and no blockade. An owning realm the
  // player rules is never alarmed (the engine leaves her arms and her border to her), so beside
  // a commune her row carries the comparison that alarms every other owning realm, and says so.
  function besideCommune(q) {
    const s = F.seat, n = (F.near || []).find(n => n[0] === q); if (!s || s.over || !n || n[1] !== 2) return "";
    if (s.mode === 2) return '<div class="beside" data-beside="sister"><span class="rbadge" style="--c:var(--red)">sister commune</span> <small class="muted">' + rich("A council realm adds nothing to your ring, and a blockade does not shut this border.") + "</small></div>";
    if (!OWNING.has(s.mode) || !(F.living > 0)) return "";
    const lead = n[6] / F.living - 1, full = (F.alarmk || [0.5])[0], would = Math.max(0, Math.min(1, lead / full));
    return '<div class="beside" data-beside="example"><span class="rbadge" style="--c:var(--red)">a commune\'s example</span><span class="rbadge">theirs <b class="fig">' + n[6].toFixed(2) + '</b> a head</span><span class="rbadge">yours <b class="fig">' + F.living.toFixed(2) + '</b></span> <small class="muted">' +
      rich(lead > 0 ? "Its working people live " + Math.round(lead * 100) + " in 100 better than yours. An owning realm no one plays would be alarmed " + pct(would) + " by that, and would arm and embargo. A realm you rule is never alarmed: your arms and this border are yours to set." : "Its working people live no better than yours, so no owning realm is alarmed by it on that account.") + "</small></div>";
  }
  if (BENCH) Object.assign(BENCH, { tendency: () => { const T = tendencyOf(F.seat); return T && { lead: T.lead ? T.lead.k : "", gap: T.gap, rows: T.rows.map(t => ({ k: t.k, v: t.v, parts: t.parts.map(p => [p[0], p[1]]) })) }; }, tendencyTurn, besideCommune });
