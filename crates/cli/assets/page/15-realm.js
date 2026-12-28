  // ---------- particles for the contradictions box ----------
  // Raven, 4 Dec 1:25 PM PT: "make that particle dither beneath the bars a dynamic juice, so the
  // spread they're at now represents a rare maximum that only occurs in particle flashes ... its
  // dynamic tethers to engine determinism ... particles look like they come from their bars zero
  // point and head towards their present point and/or their maximum bar point."
  // Every parameter is a figure from the engine: how many fly is the figure itself; while it
  // has risen over the year a share overshoots toward the bar's end (the maximum), while it has
  // fallen they fall short; red sparks only in wounds past six tenths. A flash (the old full
  // stain) comes only when the month's figure jumps three points or crosses a tenth upward.
  // The dice are seeded by the world, the month and the meter, so one moment of one world always
  // throws the same particles. While paused, they trickle at a third of the pace.
  const PFX = new Map();
  const pfxKey = label => { let h = 7; for (let i = 0; i < label.length; i++) h = (h * 31 + label.charCodeAt(i)) | 0; return "m" + (h >>> 0).toString(36); };
  const mulberry = a => () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  function pfxState(key, v, dv, col, calm) {
    const t = F.y * 12 + (F.mo || 0); let st = PFX.get(key);
    if (!st) { st = { parts: [], t: -1, v, carry: 0, flash: 0 }; PFX.set(key, st); }
    if (st.t !== t) {
      if (st.t >= 0 && t > st.t) { const jump = v - st.v, up = Math.floor(v * 10) > Math.floor(st.v * 10); if (Math.abs(jump) >= 0.03 || up) st.flash = 1 + Math.min(2, Math.abs(jump) * 20); }
      if (t < st.t) st.parts.length = 0;
      st.rng = mulberry((seed * 7919 + t * 104729 + parseInt(key.slice(1), 36)) | 0); st.t = t;
    }
    st.v = v; st.dv = dv; st.col = col; st.calm = calm;
  }
  function pfxSpawn(st, x0, xv, xm, yb, flash) {
    const rng = st.rng, r = rng(), r2 = rng(), r3 = rng(), r4 = rng();
    let tx = xv;
    if (st.dv > 0.01 && r < Math.min(0.65, st.dv * 5)) tx = xv + (xm - xv) * (0.25 + 0.75 * r2);     // rising: on toward the maximum
    else if (st.dv < -0.01 && r < Math.min(0.8, -st.dv * 6 + 0.2)) tx = x0 + (xv - x0) * (0.5 + 0.45 * r2);   // falling: short of where it stood
    tx += (r3 - 0.5) * 2;
    const life = flash ? 0.45 + 0.9 * r2 : 0.8 + 1.5 * r2, lift = flash ? 6 + 20 * (0.4 + st.v) * r4 : 3 + 9 * (0.3 + st.v) * r4;
    if (st.parts.length > 260) st.parts.shift();
    st.parts.push({ x: x0 + r3 * 1.5, y: yb + (r4 - 0.5) * 1.2, vx: (tx - x0) * (flash ? 1.8 + 2.2 * r : 0.9 + 0.7 * r), vy: -lift * (flash ? 1.6 : 1), tx, life, max: life, a: flash ? 0.95 : 0.5 + 0.45 * r, hot: !st.calm && st.v >= 0.6 && rng() < (st.v - 0.5) * (flash ? 0.5 : 0.2) });
  }
  let pfxLast = 0;
  function pfxFrame(now) {
    requestAnimationFrame(pfxFrame);
    const cvs = document.querySelectorAll(".juicy > canvas.pfx");
    const dt = Math.min(0.05, (now - (pfxLast || now)) / 1000); pfxLast = now;
    if (!cvs.length || !F) return;
    if (typeof juK === "function" && !juK()) { for (const st of PFX.values()) st.parts.length = 0; return; }   // (Effects off: no grains either)
    const red = C("red"), run = !!timer;
    cvs.forEach(cv => {
      const m = cv.parentNode; if (m.classList.contains("jug-quiet")) return;   // (a living gauge has this bar: item 883)
      const st = PFX.get(m.dataset.k); if (!st || (st.v < 0.02 && !st.parts.length && !st.flash)) return;   // (a figure at nothing throws nothing, and is not measured)
      if (!m.offsetParent) return;
      const P = 3, Wd = Math.max(8, Math.round(m.clientWidth / P)), Hd = Math.max(4, Math.round(m.clientHeight / P));
      if (cv.width !== Wd || cv.height !== Hd) { cv.width = Wd; cv.height = Hd; }
      const bar = m.querySelector(".bar"); if (!bar) return;
      const mr = m.getBoundingClientRect(), br = bar.getBoundingClientRect();
      const x0 = (br.left - mr.left) / P + 1, bw = Math.max(2, br.width / P - 2), yb = (br.top - mr.top + br.height / 2) / P;
      const xv = x0 + bw * st.v, xm = x0 + bw;
      st.carry += st.v * (run ? 45 : 14) * (1 + Math.min(1.5, Math.abs(st.dv) * 10)) * dt;
      while (st.carry >= 1) { st.carry--; pfxSpawn(st, x0, xv, xm, yb, false); }
      if (st.flash) { window.__pfxFlashes = (window.__pfxFlashes || 0) + 1; const n = Math.round(30 + 120 * st.v * st.flash); for (let k = 0; k < n; k++) pfxSpawn(st, x0, xv, xm, yb, true); st.flash = 0; }
      const g = cv.getContext("2d"); g.clearRect(0, 0, Wd, Hd);
      const ps = st.parts;
      for (let k = ps.length - 1; k >= 0; k--) {
        const q = ps[k]; q.life -= dt;
        if (q.life <= 0 || q.y < -2) { ps.splice(k, 1); continue; }
        q.vx += (q.tx - q.x) * 3 * dt; q.vx *= 1 - 2 * dt; q.vy *= 1 - 0.9 * dt;
        q.x += q.vx * dt; q.y += q.vy * dt;
        // ordered dither on the fade, so a particle thins in pixel steps, never a smooth blur
        const a = q.a * Math.min(1, q.life / q.max * 1.6), xi = q.x | 0, yi = q.y | 0;
        if (a < BAYER[(xi & 3) + ((yi & 3) << 2)] * 0.9) continue;
        g.globalAlpha = q.hot ? 0.95 : Math.max(0.45, a); g.fillStyle = q.hot ? red : st.col; g.fillRect(xi, yi, 1, 1);
      }
    });
  }
  requestAnimationFrame(pfxFrame);
  // Raven, 4 Dec 12:19 PM PT: "there should be some sort of leftward or rightward motion to the
  // juice animation for the bars". The motion is the figure's trend: it flows right while the
  // figure has risen over the last year, left while it has fallen, faster the bigger the change,
  // and stands still when it has moved by less than a point (Raven, 12:21 PM PT: "uninteresting
  // things shouldn't draw attention to themselves"). A month's figures are kept per meter for that.
  const meterHist = new Map();
  function meterTrend(key, v) {
    const t = F.y * 12 + (F.mo || 0); let h = meterHist.get(key);
    if (!h || (h.length && h[h.length - 1][0] > t)) { h = []; meterHist.set(key, h); }
    if (!h.length || h[h.length - 1][0] < t) h.push([t, v]); else h[h.length - 1][1] = v;
    while (h.length > 1 && t - h[0][0] > 12) h.shift();
    return v - h[0][1];
  }
  // the juice of one figure: its colour, its trend's flow, and its particles (with a static stain
  // only under reduced motion). Returns the attributes for its box and whether it flows.
  function juiceOf(key, v, col, calm) {
    const dv = meterTrend(key, v), k = Math.min(1, Math.abs(dv) / 0.12), dir = Math.abs(dv) < 0.01 ? 0 : Math.sign(dv);   // a figure that has barely moved stays still: what is not interesting does not draw the eye
    // the page is redrawn often; a negative delay from the clock keeps the flow's phase, so it never jumps
    const dur = 1.6 - 1.2 * k, now = performance.now() / 1000;
    const k2 = pfxKey(key); pfxState(k2, v, dv, col, calm);
    // a figure near nothing keeps a dim colour; the colour brightens as the figure grows
    return { flow: !!dir, attrs: ' style="--hot:' + Math.round(30 + 70 * Math.min(1, v * 2)) + "%;--col:" + col + ";--dir:" + dir + ";--dur:" + dur.toFixed(2) + "s;--del:" + (-(now % dur)).toFixed(3) + "s" + (still ? ";background-image:url(" + splot(col, v, calm) + ")" : "") + '"' + (dir ? ' data-trend="' + (dir > 0 ? "rising" : "falling") + '"' : "") + ' data-k="' + k2 + '"', canvas: still ? "" : '<canvas class="pfx" aria-hidden="true"></canvas>' };
  }
  function meter(label, v, col, note, go) {
    // the exploited's clarity and organisation are their strength, not a wound: no red grains,
    // and the box's colour comes from the wounds only
    const calm = col === S("consc"), j = meterJuice ? juiceOf(label, v, col, calm) : null;
    if (j && !calm && (!meterTop || v > meterTop[0])) meterTop = [v, col];
    // (item 883) in the box of contradictions the name and its figure share one line (the figure
    // drops under the name, whole, where the column is too narrow), the bar sits under them and the link is a small foot under the bar, so nothing lands on anything else
    const link = go ? '<button class="linkish go" ' + go[0] + ">" + esc(go[1]) + " ›</button>" : "";
    return '<div class="meter' + (j ? " juicy" + (j.flow ? " flowing" : "") : "") + '"' + (j ? j.attrs : "") + '>' + (j ? j.canvas : "") + '<span>' + (j ? '<span class="ml">' + label + "</span>" : label) + " <b style=\"color:var(--fg)\">" + note + "</b>" + (go && !j ? link : "") + '</span><div class="bar"><i style="width:' + Math.min(100, Math.max(0, v * 100)) + "%;background-color:" + col + '"></i></div>' + (go && j ? link : "") + "</div>";
  }
  // where each lever lives: the page of the thing it moves
  const LEVER_HOME = { "Tribute": "budget", "Take": "budget", "Retainers": "causes", "Security": "causes", "Relief": "classes", "Wage pressure": "classes", "Pace of work": "classes", "Discount rate": "budget", "Working hours": "classes", "Equality": "classes", "Reinvestment": "build", "Investment": "build", "Plan investment": "build", "Quotas": "classes" };
  // (a lever its law has not given yet is not shown: the Discount rate without a Central bank)
  const leverOpen = l => !(l[0] === "Discount rate" && l[8] - l[7] < 1e-9);
  const leverHome = name => LEVER_HOME[name] || "budget", LEVER_PAGES = new Set(["budget", "build", "causes", "classes"]);
  const PAGE_NAME = { budget: "Books", build: "Build", causes: "Movements", classes: "Classes", market: "Market", war: "War", laws: "Laws" };
  // what a setting is forecast to do against leaving the lever as it is: good, bad, or a trade
  function foreTone(f, b, same) {
    if (!f || !b || same) return "";
    if (f.fell >= f.rolls) return "red";
    if (b.fell >= b.rolls) return "green";
    const dl = Math.round(100 * (f.line - b.line) / Math.max(1e-6, Math.abs(b.line))), du = Math.round(100 * (f.unrest - b.unrest));
    if (f.fell > b.fell) return dl > 0 ? "orange" : "red";
    if (dl >= 0 && du <= 0) return dl || du ? "green" : "";
    if (dl <= 0 && du >= 0) return "red";
    return "yellow";
  }
  function leverHTML(s, k, FC) {
    const l = s.levers[k];
    const [name, lo, hi, v, help, def, now, blo, bhi, lawLo, lawHi, days, who, drag] = l, cur = stepOf(lo, hi, def, v), names = STEPS[name] || ["Lowest", "Low", "Middle", "High", "Highest"], vals = stepVals(lo, hi, def);
    // where a setting sits along the five steps, from 0 to 1 (the steps are not evenly spaced in value)
    const along = x => { let j = 0; while (j < 3 && x > vals[j + 1]) j++; return Math.max(0, Math.min(1, (j + 0.5 + (x - vals[j]) / Math.max(1e-9, vals[j + 1] - vals[j])) / 5)); };
    const lawName = i => { const w = s.laws.find(x => x[0] === i); return w ? w[1] : "a law"; };
    const barred = j => vals[j] > bhi + 1e-6 ? lawHi : vals[j] < blo - 1e-6 ? lawLo : -2;
    const a0 = along(now), a1 = along(v);
    const note = days > 0
      ? "In force: <b>" + esc(names[stepOf(lo, hi, def, now)]) + "</b>, turning toward <b>" + esc(names[cur]) + "</b>. About " + (days >= 60 ? Math.round(days / 30) + " months" : Math.max(1, Math.round(days)) + " days") + " to go." + (who ? " " + esc(s.sides[who === 1 ? 1 : 0]).replace(/^./, c => c.toUpperCase()) + (drag >= 0.5 ? " drag hard on it." : drag >= 0.2 ? " drag on it." : " barely resist.") : "")
      : "";
    const laws = [lawLo, lawHi].filter(x => x >= 0).map(i => '<span class="lawn">' + esc(lawName(i)) + "</span>");
    const row = FC ? FC[k] : null;
    // the strip under the buttons: each setting coloured by its forecast, the marker where the lever stands
    const strip = [0, 1, 2, 3, 4].map(j => { const t = row ? foreTone(row[j], row[cur], j === cur) : ""; return t ? '<u style="left:' + j * 20 + "%;background:var(--" + t + ')"></u>' : ""; }).join("");
    return '<div class="lever" data-lever="' + esc(name) + '"><div class="lh"><span>' + rich(name) + qm(name, help + " The strip under the buttons is a forecast for each setting, " + FORE_YEARS + " years on, against leaving it as it is: green raises your goal number or lowers unrest and harms neither, yellow helps one and harms the other, orange raises your goal number but makes your overthrow more likely, red is worse, or you are overthrown.") + '</span><b>' + esc(names[cur]) + '</b></div><div class="steps" role="group" aria-label="' + esc(name) + '">' + names.map((n, j) => { const bl = barred(j); return '<button class="' + (j === 2 ? "rest" : j === 0 || j === 4 ? "edge" : "") + '" style="height:' + (1.3 + j * 0.42).toFixed(2) + 'em" data-k="' + k + '" data-j="' + j + '" aria-pressed="' + (j === cur) + '" aria-label="' + esc(name + ": " + n) + '"' + (bl > -2 ? ' data-barred="1" disabled title="' + esc(n + ". Barred by the " + lawName(bl) + ". Repeal it on the Laws page to use this setting.") + '"' : ' title="' + esc(n) + '"') + '><i style="height:' + (0.3 + j * 0.3).toFixed(2) + 'em"></i></button>'; }).join("") + "</div>" +
      '<div class="lvtrack" aria-hidden="true">' + strip + '<b style="left:' + (100 * Math.min(a0, a1)).toFixed(1) + "%;width:" + (100 * Math.abs(a1 - a0)).toFixed(1) + '%"></b><i style="left:' + (100 * a0).toFixed(1) + '%"></i></div>' +
      (note || laws.length ? '<div class="lvnote">' + note + (laws.length ? " Held by the " + laws.join(" and the ") + "." : "") + "</div>" : "") +
      (FC ? foreHTML(FC[k], cur) : "") + "</div>";
  }
  // Lines that read the world (item 426, the outside report of 5 Dec: "What the owners drew"
  // read the realm, "more of this"). Thesis: a sentence beside every figure. Counter: the figures
  // already say themselves, and a sentence that repeats one is the unrewarding reading the badge
  // rule forbids. Synthesis: one sentence a panel, and only ever a relation between figures (the
  // line against bread, seeing against acting, want against anger), the one that weighs most
  // this year. It is chosen from the figures alone, so it holds still while paused (rule 388),
  // and it sets no task: what to do about it is the player's.
  const pts = x => "by " + Math.round(Math.abs(x) * 100) + " points";
  function strainAt() {
    let R = null;
    for (const x of F.risks || []) if (F.r[x[0]] && F.r[x[0]][14] && (!R || x[1] > R[1])) R = x;
    if (!R) return null;
    const top = (R[6] || []).slice().sort((a, b) => b[1] - a[1])[0];
    return { reg: R[0], nm: world.regions[R[0]].name, near: R[1], open: R[1] >= 1 && R[2] > 0 && !(R[5] > 0), top: top ? top[0] : "" };
  }
  // where strain stands against its limit, said as the story's beats say it
  const strainSaid = R => R.open ? "strain in " + R.nm + " is so high that a crisis can start there in any year" : R.near >= 1 ? "strain in " + R.nm + " has reached the level that starts a crisis" : "strain in " + R.nm + " is at " + pct(R.near) + " of the level that starts a crisis";
  function readFeeding(s, hu, un, cl, og) {
    const H = trendOf(6), L = (s.series || []).slice(-H.length).map(x => x[1]), c = [];
    if (H.length >= 3 && L.length === H.length) {
      const dl = (L[L.length - 1] - L[0]) / Math.max(1, Math.abs(L[0])), dh = H[H.length - 1] - H[0], n = H.length - 1;
      if (dl > 0.05 && dh > 0.03) c.push([dh * 4 + dl, "In " + n + " years your " + s.line.toLowerCase() + " rose " + Math.round(dl * 100) + "% while want went from " + pct(H[0]) + " to " + pct(hu) + ": working people are paying for that growth."]);
      else if (dl < -0.05 && dh < -0.03) c.push([-dh * 3, "In " + n + " years your " + s.line.toLowerCase() + " fell " + Math.round(-dl * 100) + "% while want went from " + pct(H[0]) + " to " + pct(hu) + ": people are keeping more of what they make."]);
    }
    if (cl - og > 0.2) c.push([cl - og, "Working people see who causes their hardship (clarity " + cl.toFixed(2) + ") and are not yet organised enough to act on it (organisation " + og.toFixed(2) + ")."]);
    else if (og - cl > 0.2) c.push([og - cl, "Working people are well organised (organisation " + og.toFixed(2) + ") and do not yet see clearly who causes their hardship (clarity " + cl.toFixed(2) + ")."]);
    else if (cl > 0.5 && og > 0.5) c.push([Math.min(cl, og), "Working people are organised. A crisis now could end your rule."]);
    if (hu > 0.3 && un < hu / 3) c.push([hu - un, "Want reaches " + pct(hu) + " but unrest only " + pct(un) + ": people are going short and are not angry yet."]);
    else if (un > 0.2 && hu < un / 3) c.push([un - hu, "Unrest stands at " + pct(un) + " with want at " + pct(hu) + ": people are angry, and going short is not the main reason."]);
    const R = strainAt();
    // a strain reading weighs less than a relation between two figures: the meter already shows it
    if (R && R.near >= 0.6) c.push([0.3 * Math.min(1, R.near) + (R.open ? 0.15 : 0), strainSaid(R).replace(/^./, x => x.toUpperCase()) + (R.top ? ", mainly from " + R.top : "") + "."]);
    if (!c.length) return "";
    c.sort((a, b) => b[0] - a[0]);
    return c[0][1];
  }
  // a region against the realm it belongs to, or a foreign one against yours
  function readRegion(i) {
    const s = F.r[i], realm = F.r.map((r, k) => r[14] ? k : -1).filter(k => k >= 0);
    const others = s[14] ? realm.filter(k => k !== i) : realm;
    if (!others.length || !F.seat || F.seat.over) return "";
    const pop = others.reduce((a, k) => a + F.r[k][2], 0) || 1, avg = j => others.reduce((a, k) => a + F.r[k][j] * F.r[k][2], 0) / pop;
    const tools = s[3] / Math.max(0.01, avg(3)), dh = s[15] - avg(15), du = s[4] - avg(4);
    const them = s[14] ? "the rest of your realm" : "your realm";
    if (s[14]) {
      if (dh >= 0.1 && tools >= 1.1) return "Better tooled than " + them + " and hungrier " + pts(dh) + ": what is made here is carried off.";
      if (dh >= 0.1 && tools <= 0.9) return "Hungrier than " + them + " " + pts(dh) + ", on poorer tools: the realm's back country.";
      if (du >= 0.1 && dh <= 0.03) return "Angrier than " + them + " " + pts(du) + " of unrest, and no hungrier: what is asked here is not bread.";
      if (dh <= -0.1 && tools >= 1.1) return "Better fed and better tooled than " + them + ": the realm's showplace, and what the rest is measured against.";
      return "";
    }
    if (tools >= 1.3) return "Its people work with " + tools.toFixed(1) + " times the tools a head yours do" + (dh <= -0.05 ? ", and eat better" : dh >= 0.05 ? ", and still go hungrier" : "") + ".";
    if (tools <= 0.7) return "Its people work with " + Math.round(tools * 100) + "% of the tools a head yours do" + (dh >= 0.05 ? ", and go hungrier" : dh <= -0.05 ? ", and still eat better" : "") + ".";
    return "";
  }
  // the seat's circumstances on the start card: the nearest limit and the danger next door
  function readSeat() {
    const R = strainAt(), out = [];
    // what feeds it is already in the badges above, coloured by nearness: not said twice
    if (R) out.push(R.near >= 0.6 ? "The closest danger: " + strainSaid(R) + "." : "No crisis is close: the worst strain, in " + R.nm + ", is at " + pct(R.near) + " of the level that starts one.");
    const war = (F.wars || []).find(w => w.mine);
    const T = (F.threat || []).slice().sort((a, b) => b[2] - a[2])[0];
    if (war) out.push("You are already at war.");
    else if (T && T[2] >= 1.05) out.push("Next door, the " + F.pn[T[0]] + " has " + T[2].toFixed(1) + " times your strength in arms" + (T[1] > 0 ? ", and its rulers make war on weaker neighbours." : "."));
    else if (T && T[2] >= 0.85) out.push("Next door, the " + F.pn[T[0]] + " matches your strength in arms.");
    else out.push("No neighbour outmatches you in arms.");
    return out.join(" ");
  }
  window.__strata.reading = i => ({ seat: readSeat(), region: readRegion(i) });
  // ---------- tiers of government (item 930, slices 1 and 2) ----------
  // Who holds each region's offices, and what they keep of its take (`tiers.rs`). Read once a
  // year (rule 388: an open page holds still), and when a question has been settled, since its
  // answer can be a charter. What is kept leaves the treasury and is spent in the
  // region; a save from before that plays on under its old balance sheet, and its page says so.
  const TIERS = { key: "", all: [] };
  const PROVINCE_OFFICE = ["great vassal", "governor", "congress", "bureau"], LOCAL_OFFICE = ["manor court", "town hall", "base assembly", "district office"];
  const STAND = [["green", "the class the order belongs to"], ["yellow", "another class than the one the order belongs to"], ["red", "the class the order lives on"]];
  const TIERS_BY = ["the holders' organisation", "the rulers' organisation at the seat", "consent here", "courts here", "another speech than the seat's"];
  function tiersOf(r) {
    const key = F.y + "|" + (F.seat ? F.seat.region : -1) + "|" + (F.seat && F.seat.pending ? F.seat.pending.title : "");
    if (key !== TIERS.key) { TIERS.key = key; TIERS.all = tiersPull(); }
    return TIERS.all[r] || null;
  }
  if (BENCH) BENCH.tiers = () => { tiersOf(0); return TIERS.all; };
  const signedPt = x => (x < 0 ? "\u2212" : "+") + Math.abs(100 * x).toFixed(0);
  function tiersRow(r) {
    const t = tiersOf(r); if (!t) return "";
    const [kept, target, legal, province, local, by, cost, force, hold, charter, shut] = t, mode = F.r[r][0], nm = world.regions[r].name;
    const office = (o, what) => '<span class="rbadge" data-stand="' + o[1] + '" style="--c:' + C(STAND[o[1]][0]) + '" title="' + esc("Held by the " + CLASSES[o[0]] + ", " + STAND[o[1]][1] + ". The ruled have " + pct(o[2]) + " of its seats" + (o[1] === 2 ? "." : ", and hold it past half.") + (cost <= 0 ? "" : o[1] === 0 ? " They carry out your order's laws." : " Laws they oppose are obeyed less here.")) + '">' + esc(what + ": " + CLASSES[o[0]]) + "</span>";
    const does = (cost > 0 ? ["last year it kept " + cost.toFixed(1) + " a month from the treasury, spent here"] : []).concat(
      force > 1.001 ? ["force costs " + pct(force - 1) + " more here"] : [], province && Math.abs(hold) >= 0.005 ? [signedPt(hold) + " points on the odds of holding it in a rising"] : []).join("; ");
    const way = target - kept > 0.01 ? "rising" : target - kept < -0.01 ? "falling" : "steady";
    const k = regTip("Kept at home in " + nm, pct(kept) + " in fact, " + pct(legal) + " by law. " + (way === "steady" ? "It is steady." : "It is " + way + " toward " + pct(target) + ", a tenth of the way a year.") + " In points, from the law's share: " + by.map((x, n) => [x, TIERS_BY[n]]).filter(x => Math.abs(x[0]) >= 0.005).map(x => signedPt(x[0]) + " " + x[1]).join(", ") + ". " + (does ? does[0].toUpperCase() + does.slice(1) + "." : "This game began before the offices were paid for: nothing is taken from your treasury by it."));
    return '<div class="tiers" data-tiers="' + r + '" data-kept="' + kept + '">' + (province ? office(province, PROVINCE_OFFICE[mode]) : "") + office(local, LOCAL_OFFICE[mode]) +
      (charter ? '<span class="rbadge" data-charter="1" style="--c:' + C("yellow") + '" title="' + esc("It holds a charter: it may keep 30% of its take whatever your law says, for as long as it is yours. If it leaves, its chest and its guard go with it.") + '">chartered</span>' : "") +
      (shut ? '<span class="rbadge" data-shut="' + shut + '" style="--c:' + C("gray") + '" title="' + esc("You dissolved its local body. The ruled cannot win it back until then.") + '">shut to the ruled <b class="fig">' + shut + "</b> year" + (shut === 1 ? "" : "s") + "</span>" : "") +
      '<span class="rbadge tth" tabindex="0" data-t="' + esc(k) + '" data-way="' + way + '" style="--c:' + C("aqua") + '">keeps <b class="fig">' + pct(kept) + "</b>" + (cost >= 0.05 ? ', <b class="fig">' + cost.toFixed(1) + "</b> a month" : "") + (way === "rising" ? " ▲" : way === "falling" ? " ▼" : "") + "</span></div>";
  }
  // ---------- the provinces (item 545, first slice: tiers of government) ----------
  // A realm is one polity, but the centre's laws and levers run only where the centre's order
  // rules (`Sim::ruled`: same polity, same order as the seat). A province held under another
  // order was outside them and no page said so. One row a province: name, order, whether the
  // laws run there, people. Sorted with the seat first, then by people. Placed with the layout
  // thread (after the rupture risk, before what is brewing); rows built from its .rbadge and .fig.
  function provincesHTML(s) {
    const all = F.r.map((r, i) => r[1] === s.polity ? i : -1).filter(i => i >= 0);
    const runs = all.filter(i => F.r[i][14]), outside = all.length - runs.length;
    const ORDER = ["the lords", "capital", "the councils", "the Directorate", "no order"];
    all.sort((a, b) => (b === s.region) - (a === s.region) || F.r[b][2] - F.r[a][2]);
    const row = i => { const r = F.r[i], on = !!r[14];
      return '<div class="provrow" data-prov="' + i + '" data-runs="' + (on ? 1 : 0) + '"><span class="provname"><button class="linkish ins" data-goto="' + i + '">' + esc(world.regions[i].name) + "</button>" + (i === s.region ? '<span class="rbadge" style="--c:' + C("yellow") + '">seat</span>' : "") + "</span>" +
        '<span class="rbadge" style="--c:' + MODE_COL[r[0]] + '">' + esc(ORDER[r[0]] || "") + "</span>" +
        '<span class="rbadge" style="--c:' + C(on ? "green" : "orange") + '">' + (on ? "your laws run" : "outside your laws") + "</span>" +
        '<b class="fig">' + Math.round(r[2]).toLocaleString() + "</b>" + tiersRow(i) + "</div>"; };
    return '<div class="provs" data-provs="' + runs.length + "," + all.length + '"><h3>' + tt("tiers of government", "Who runs it") + '</h3>' + (all.length < 2 ? "" : '<div class="rbadges"><span class="rbadge" style="--c:' + C(outside ? "orange" : "green") + '">laws and levers run in <b class="fig">' + runs.length + "</b> of <b class=\"fig\">" + all.length + "</b></span>" +
      (outside ? '<span class="rbadge" style="--c:' + C("orange") + '"><b class="fig">' + Math.round(100 * all.filter(i => !F.r[i][14]).reduce((a, i) => a + F.r[i][2], 0) / Math.max(1, all.reduce((a, i) => a + F.r[i][2], 0))) + "%</b> of the people outside your laws</span>" : "") + "</div>") +
      '<div class="provlist">' + all.map(row).join("") + "</div>" +
      '<details class="rread" data-dk="provinces"><summary><span>Explain this</span></summary><div>' + rich("Every region has a local body, and every region but the seat a provincial government. Each belongs to the class strong enough there to hold it, and keeps part of the take. Green is the class your order belongs to, yellow another class, red the class your order lives on. What is kept never reaches your treasury: owners add it to their income, the ruled share it as food and relief, and either way the holders organise on it.") + "</div>" + (all.length < 2 ? "" : "<div>" + rich("Your laws and levers run where your order rules. A province of the realm that lives under another order keeps that order's ways, and no bill passed at the seat reaches it until it takes up your order.") + "</div>") + "</details></div>";
  }

  function renderRealm() {
    const p = $("pane-realm"), s = F.seat;
    if (!s) { p.innerHTML = ""; return; }
    if (s.over) { p.innerHTML = '<div><h2>Your realm is gone</h2><div class="who">' + rich("You hold no seat. The world goes on, and the legends tab tells what becomes of it.") + "</div></div>"; return; }
    const cap = F.r[s.region], realm = F.r.map((r, i) => r[14] ? i : -1).filter(i => i >= 0);
    const pop = realm.reduce((a, i) => a + F.r[i][2], 0) || 1;
    const avg = k => realm.reduce((a, i) => a + F.r[i][k] * F.r[i][2], 0) / pop;
    const strain = Math.max(0, ...realm.map(i => F.r[i][13]));
    const worst = k => Math.max(0, ...realm.map(i => F.r[i][k] || 0));
    const series = s.series, cur = series.length ? series[series.length - 1][1] : 0;
    const reign = s.reigns[s.reigns.length - 1];
    let h = '<div><h2>' + esc(F.pn[s.polity]) + '</h2><div class="who">' + '<b style="color:' + MODE_WORD[s.mode] + '">' + tt(MODE_TT[s.mode], cap1(OUTSIDE[s.mode])) + "</b>" + rich(" since year " + reign[1] + ". " + realm.length + " region" + (realm.length === 1 ? "" : "s") + ", " + Math.round(pop).toLocaleString() + " people.") + "</div>";
    // (item 1142: a new reign's first choice, on the page a player lands on. The agenda's row for it is small)
    if (s.prog && s.prog[1] && s.prog[0] < 0) h += '<div class="row"><button class="firstact" data-progopen title="' + esc("Three to choose from. Each sets the reign's aims, eases one thing and holds one lever.") + '">Take a programme</button></div>';
    // the line, its graph and the aims open from the line in the top row (item 452): "the overview real estate is too valuable to be given to just a line graph score card"
    h += "</div>";
    // (the page comes as its parts, each written only when asked: `paneParts`, item 850)
    const head = h, parts = [() => head];
    parts.push(() => s.pending ? dilHTML(s.pending, false) : "");
    parts.push(() => riskHTML(s));
    parts.push(() => { meterJuice = true; meterTop = null;
    let h = '<div class="feeding"><h3>The contradictions you are feeding' + qm("The contradictions you are feeding", "Worst of your realm. When strain is high and clarity meets organisation, expect a crisis. Every lever that raises your goal number also feeds these. When they break, your reign ends and you go on as whoever takes power. Hover or tap a name for what makes it and where it is worst.") + '</h3><div class="meters">' +
      meter(tt("hunger", "want"), avg(15), S("instab-hunger"), pct(avg(15)) + spark(trendOf(6), false, true, "Want"), ['data-figopen="hunger"', "what makes it"]) +
      meter(tt("unrest", "unrest"), avg(4), S("instab-unrest"), pct(avg(4)) + spark(trendOf(2), false, true, "Unrest"), ['data-figopen="unrest"', "what makes it"]) +
      meter(tt("strain", "strain"), Math.min(1, strain / 4), S("instab-strain"), strain.toFixed(2) + spark(trendOf(5, "max"), false, false, "The worst strain"), goLever(s.levers[0][0])) +
      (cap[0] === 2 ? meter(tt("encirclement", "encirclement"), worst(17), S("conflict"), pct(worst(17)) + (worst(17) > 0.5 ? " · blockaded" : ""), ['data-sub-go="war"', "War"]) + meter(tt("caste", "caste"), Math.min(1, worst(16) / 0.24), S("instab-caste"), pct(Math.min(1, worst(16) / 0.24)), s.levers.some(l => l[0] === "Equality") ? goLever("Equality") : null) : "") +
      (s.overhang >= 0 ? meter(tt("unsold goods", "unsold goods"), s.overhang, S("instab-unsold"), pct(s.overhang) + (s.overhang >= 1 ? " · piled high" : ""), goLever(s.levers[0][0])) : "") +
      (F.reeling > 0 ? meter(tt("reeling", "reeling"), F.reeling, S("instab-reeling"), pct(F.reeling)) : "") +
      meter('<span class="xw">' + tt("the exploited", "exploited") + " </span>" + tt("clarity", "clarity"), avg(6), S("consc"), avg(6).toFixed(2) + spark(trendOf(3), false, true, "The exploited's clarity"), ['data-sub-go="classes"', "Classes"]) +
      meter('<span class="xw">' + tt("the exploited", "exploited") + " </span>" + tt("organisation", "organisation"), avg(7), S("consc"), avg(7).toFixed(2) + spark(trendOf(4), false, true, "The exploited's organisation"), ['data-sub-go="causes"', "Movements"]) + "</div>" +
      plotsRow(s) +
      (() => { const t = readFeeding(s, avg(15), avg(4), avg(6), avg(7)); return t ? '<div class="reading">' + rich(t) + "</div>" : ""; })() +
      (F.calm >= 6 && !(F.reeling > 0) ? '<div class="muted">' + rich(F.calm + " years of " + "long calm" + ". Claimants gather, and more is asked of you.") + "</div>" : "") + "</div>";
    // the box takes the colour of whatever is worst, in the theme's own hue for it
    meterJuice = false; if (meterTop) h = h.replace('<div class="feeding">', () => '<div class="feeding" style="--acc:' + meterTop[1] + ";--acc-t:" + wordInk(meterTop[1]) + '">');
    return h; });
    // (item 1115. Raven, 26 Dec 2026: "layout visual and functional hierarchies can always be polished".
    // The page reads in the order a choice is made: the question open now, how near a crisis is, what
    // feeds it with the page that moves each beside it, then what is brewing, then who runs what.)
    parts.push(() => brewingHTML());
    parts.push(() => provincesHTML(s));
    // Each lever sits on the page of the thing it moves (Victoria 3 keeps wages with the
    // buildings and taxes with the budget). Thesis: one Levers tab is easy to find. Counter-case
    // (the player's): a control apart from what it moves is a form to fill in. So: no tab.
    const FC = LEVER_PAGES.has(subSel.realm) ? forecasts(s) : null;
    const lv = home => { const ks = s.levers.map((l, k) => k).filter(k => leverHome(s.levers[k][0]) === home && leverOpen(s.levers[k])); return ks.length ? '<div class="levs">' + ks.map(k => leverHTML(s, k, FC)).join("") + "</div>" : ""; };
    const withLevers = (html, home) => { const l = lv(home); return l && html ? html.replace("</h3>", () => "</h3>" + l) : html; };
    parts.push(() => withLevers(budgetHTML(s), "budget"));
    parts.push(() => queueHTML().replace("<!--lever-->", () => lv("build")));
    parts.push(() => marketHTML(s.market, "Market of your realm", null, s, "The price of an average good is 1.00. Short is how much of what people want cannot be had, and stock is how many months the store would last. Press the button at the end of a row to change what the state does with that good. Aid: you pay for more workers, so there is more of it. Levy: you take a share and sell it for your treasury, so your people have less. Aid for cloth also calms the people you rule. Aid for arms and luxuries draws the rulers together. Aid for data keeps workers from seeing who exploits them. A levy does the opposite."));
    parts.push(() => withLevers(causesHTML(s), "causes"));
    parts.push(() => withLevers(classesHTML(s), "classes"));
    parts.push(() => lawsHTML(s));
    parts.push(() => hegemonyHTML(s.region));
    parts.push(() => warHTML(s));
    parts.push(() => "<div><h3>Your reigns</h3>" + s.reigns.slice().reverse().map(reignSum).join("") + "</div>");
    paneParts(p, "realm", parts);
  }

