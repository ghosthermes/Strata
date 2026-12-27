  // ---------- levers: five named settings each, not a free slider ----------
  const STEPS = {
    "Tribute": ["Token", "Light", "Usual", "Heavy", "Crush"],
    "Retainers": ["None", "Few", "Guard", "Many", "Host"],
    "Relief": ["None", "Alms", "Dole", "Open", "Feast"],
    "Wage pressure": ["None", "Firm", "Hard", "Harsh", "Brutal"],
    "Reinvestment": ["Payout", "Low", "Even", "High", "All in"],
    "Security": ["None", "Light", "Usual", "Heavy", "Siege"],
    "Pace of work": ["Slack", "Eased", "Usual", "Driven", "Speed-up"],
    "Discount rate": ["0.5%", "1.75%", "3%", "5%", "7%"],
    "Quotas": ["Slack", "Eased", "Norm", "Storm", "Shock"],
    "Investment": ["Cadre", "Lean", "Even", "Heavy", "Plant"],
    "Plan investment": ["Now", "Low", "Even", "High", "Future"],
    "Working hours": ["Short", "Eased", "Full", "Long", "Total"],
    "Equality": ["Rank", "Graded", "Mixed", "Level", "Strict"],
    "Take": ["Scraps", "Light", "Usual", "Heavy", "All"],
  };

  // the middle setting is the customary one (the lever's default); where the default is already the floor, the five run evenly upward
  const stepVals = (lo, hi, d) => d > lo && d < hi ? [lo, (lo + d) / 2, d, (d + hi) / 2, hi] : [0, 1, 2, 3, 4].map(k => lo + (hi - lo) * k / 4);
  const stepOf = (lo, hi, d, v) => { const vs = stepVals(lo, hi, d); let b = 0; vs.forEach((x, j) => { if (Math.abs(x - v) < Math.abs(vs[b] - v)) b = j; }); return b; };

  // ---------- laws: a bill is fought over, not switched on ----------
  const KIND_NOTE = { reform: ["Reform", "aqua", "Cools the contradictions. Soft counter-revolution: it gives so that the order can last."], reaction: ["Reaction", "purple", "Holds power by force. It works now and teaches the ruled who their enemy is."], acceleration: ["Acceleration", "orange", "Sharpens a contradiction on purpose. Use it to bring a rupture closer."] };
  // Item 305: who is for a law, class by class, with each class's clout across the realm.
  // A class under a twentieth of the clout is marginal: shown, not counted (Victoria 3).
  // (item 338: the creeds come from data, so a tendency an expansion adds is named here too)
  const creedName = k => (world.creeds || [])[k] || "";
  // A creed's own words (item 358). Thesis: a movement should speak, one line in its creed's own
  // voice, so the player hears what it wants the world to be before reading what it demands.
  // Counter: a quote under every card is more reading, and the same four lines repeated read as
  // wallpaper. Synthesis: one line, the creed's `words` from creeds.txt as its people say them,
  // and the creed's name small after it; on the map, only the strongest two movements a region
  // has, and only the line.
  const creedSays = k => (world.creedw || [])[k] || "";
  // a cause's creed by its place, from the "name: words" the engine sends with each cause
  const creedOf = t => (world.creeds || []).findIndex(n => String(t || "").startsWith(n + ":"));
  const creedLine = (k, cls) => { const w = creedSays(k); return w ? '<small class="creedq' + (cls ? " " + cls : "") + '">\u201c' + esc(w.charAt(0).toUpperCase() + w.slice(1)) + '.\u201d <span class="muted">' + esc(creedName(k)) + "</span></small>" : ""; };
  // (item 1029: the Home Goods want a tariff, and the creed of the small owners who start them is the
  // Open Ledger's, "every gate open". Said over their demand it reads as a mistake, so it is left out there)
  const saysAgainst = (kind, k) => kind === 3 && k === 1;
  // the map's hover: what the strongest movements in a region say
  function causeWords(r) {
    return (F.cz || []).filter(c => c[0] === r && c[6] != null).sort((a, b) => b[4] - a[4]).slice(0, 2)
      .map(c => '<span class="wk creedq"><b style="color:var(--' + RUNG_COL[c[2]] + '-t)">' + RUNGS[c[2]] + "</b> " + (saysAgainst(c[1], c[6]) ? esc(MOVE_NAME[c[1]]) : "\u201c" + esc(creedSays(c[6])) + "\u201d") + "</span>").join("");
  }
  // `total` is what the bill moves in a year unpushed: given, each class shows its own part of it,
  // and the movements and causes the rest, so the rows add up to the pace (item 989). Clout alone
  // did not: a bill with most of the clout against it could still be moving, because a class pulls
  // by how strongly it leans as well (`Sim::bill_backing`: BACKING, and BLOC_WEIGHT for an ally).
  function cloutHTML(st, s, total) {
    const cl = s.clout || []; if (!st || !cl.length) return "";
    const [, , gov = [], , , , own = 1] = s.bloc || [], allies = gov.slice(own), sum = typeof total === "number";
    const pull = (c, j) => c[1] < 0.05 ? 0 : 30 * c[1] * st[j] * (allies.includes(c[0]) ? 1.5 : 1);
    const yr = x => { const n = Math.round(x); return ' <b class="fig">' + (n > 0 ? "+" : n < 0 ? "−" : "") + Math.abs(n) + "</b> a year"; };
    const rest = sum ? total * 100 - cl.reduce((a, c, j) => a + pull(c, j), 0) : 0;
    return '<div class="sides">' + cl.map((c, j) => {
      const x = st[j], marg = c[1] < 0.05, word = x > 0.25 ? "for" : x < -0.25 ? "against" : "indifferent", col = marg ? "dim" : x > 0.25 ? "green" : x < -0.25 ? "red" : "dim";
      return '<span><b style="color:var(--' + col + '-t)">' + esc(cap1(CLASSES[c[0]])) + "</b> " + word + (sum && !marg ? yr(pull(c, j)) : "") + ' <i class="muted">clout ' + pct(c[1]) + (marg ? ", marginal: not counted" : "") + "</i></span>";
    }).join("") + (Math.abs(rest) >= 1 ? '<span class="pullrest"><b>Movements and causes</b>' + yr(rest) + "</span>" : "") + "</div>";
  }
  // Who is for a law and who against, on its row in the list (item 527; an itch player, 21 Dec
  // 2026: "when passing laws you should be able to see how classes would react"). The card has
  // said it since 0.50, one press deep. The row names only the classes that count and that lean:
  // the marginal and the indifferent stay on the card.
  function lawSides(st, s) {
    const cl = s.clout || []; if (!st || !cl.length) return "";
    const side = (want, col) => cl.map((c, j) => c[1] >= 0.05 && (want > 0 ? st[j] > 0.25 : st[j] < -0.25) ? '<b style="color:var(--' + col + '-t)">' + esc(CLASSES[c[0]]) + "</b>" : "").filter(x => x).join(", ");
    const f = side(1, "green"), a = side(-1, "red");
    return f || a ? '<small class="lawsides">' + (f ? "for: " + f : "") + (f && a ? " · " : "") + (a ? "against: " + a : "") + "</small>" : "";
  }
  // Item 305 slice 2: the classes' movements over a law, to see it made or to keep it.
  function leaguesHTML(i, s) {
    const gs = (s.leagues || []).filter(g => g[0] === i); if (!gs.length) return "";
    return '<div class="sides">' + gs.map(g => '<span><b style="color:var(--' + (g[1] ? "purple" : "aqua") + '-t)">' + esc(cap1(CLASSES[g[2]])) + "</b> " + (g[1] ? "closing ranks to keep it" : "pressing to make it law") + ' <i class="muted">strength ' + pct(g[3]) + ", since year " + g[4] + "</i></span>").join("") + "</div>";
  }
  function billLeagues(s, l, rep) {
    const bl = (s.leagues || []).filter(g => g[1] || (!rep && g[0] === l[0])); if (!bl.length) return "";
    const nm = i => { const x = (s.laws || []).find(y => y[0] === i); return x ? x[1] : "law"; };
    return '<div class="lvnote">Movements' + qm("Movements over a law", LEAGUE_HELP) + '</div><div class="sides">' + bl.map(g => '<span><b style="color:var(--' + (g[1] ? "red" : "green") + '-t)">' + esc(cap1(CLASSES[g[2]])) + "</b> " + (g[1] ? "closing ranks to keep the " + esc(nm(g[0])) : "pressing for it") + ' <i class="muted">strength ' + pct(g[3]) + "</i></span>").join("") + "</div>";
  }
  const LEAGUE_HELP = TEXT.help.league.text;
  const CLOUT_HELP = TEXT.help.clout.text;
  const RUNGS = ["Petition", "Strike", "Rising"], RUNG_COL = ["yellow", "orange", "red"];
  // ---------- faces: every named person gets one, drawn from code ----------
  // A face is built from part sets (head, skin, hair, eyes, mouth, beard, and the gear of a
  // class), chosen by a seed made from the person's name and birth year, so the same person
  // always looks the same. Age is applied on top: hair greys and thins, lines come in. The
  // sets are plain tables, so a faction, a culture or an expansion can bring its own.
  const FACE = {
    skin: ["#f2d3ab", "#e0b088", "#c98f62", "#a86f47", "#7d4f33", "#5b3a29"],
    hair: ["#1d2021", "#32302f", "#3c2a1e", "#6b3f22", "#9a5b2a", "#d79921", "#cc241d", "#689d6a", "#b16286"],   // the last three are dyed
    head: [[3, 5, 6, 6, 6, 6, 6, 6, 6, 5, 5, 4, 3], [3, 4, 5, 5, 5, 5, 5, 5, 5, 5, 4, 4, 3], [4, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 5, 4], [3, 4, 5, 5, 5, 5, 5, 5, 4, 4, 4, 3, 2]],
    styles: ["short", "long", "bun", "shaved", "mohawk", "bob", "braid", "balding"],
    // by class: [cloth, trim, gear]
    sets: [["#8f3f71", "#d79921", "circlet"], ["#665c54", "#98971a", "straw"], ["#427b58", "#d65d0e", "cap"], ["#282828", "#ebdbb2", "tophat"], ["#7c6f64", "#d5c4a1", "flatcap"], ["#45707a", "#3c3836", "goggles"], ["#504945", "#3c3836", "hood"], ["#79740e", "#cc241d", "band"], ["#3c3836", "#cc241d", "peaked"], ["#8f3f71", "#ebdbb2", "tophat"]],
  };
  const hexMix = (a, b, t) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return "#" + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, "0")).join(""); };
  const faceCache = new Map();
  // fig: [name, class, sub, percentile, occupation, born, died, region]
  function faceURL(fig, year) {
    const age = Math.max(16, Math.min(90, (fig[6] >= 0 ? Math.min(fig[6], year) : year) - fig[5])), key = fig[0] + "|" + fig[5] + "|" + Math.floor(age / 3) + "|" + (fig[6] >= 0 && fig[6] <= year);
    if (faceCache.has(key)) return faceCache.get(key);
    let h = 2166136261; for (const ch of fig[0] + fig[5]) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
    let st = h >>> 0; const rnd = () => { st = (st + 0x6D2B79F5) | 0; let t = Math.imul(st ^ (st >>> 15), 1 | st); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const pick = n => Math.floor(rnd() * n), cul = fig[7] >= 0 && world.regions[fig[7]] ? world.regions[fig[7]].cul : 0;
    // a people shares a range of skin tones; each person falls somewhere in it
    const skin = FACE.skin[Math.max(0, Math.min(5, (cul * 2) % 5 + pick(3) - 1))], shade = hexMix(skin, "#1d2021", 0.28), deep = hexMix(skin, "#1d2021", 0.5);
    const dyed = rnd() < (fig[1] === 5 || fig[1] === 6 || fig[1] === 2 ? 0.22 : 0.05), hair0 = FACE.hair[dyed ? 6 + pick(3) : pick(6)];
    const head = FACE.head[pick(4)], set = FACE.sets[fig[1]] || FACE.sets[7], wears = rnd() < 0.62;
    let style = FACE.styles[pick(7)]; const thins = rnd() < 0.35; if (thins && age >= 50 && style !== "long" && style !== "braid" && style !== "bun") style = "balding";
    const eyes = pick(4), beard = rnd() < 0.38 ? 1 + pick(3) : 0, mouth = fig[2] === 4 ? 2 : pick(2), noseLong = rnd() < 0.4, grey = Math.max(0, Math.min(1, (age - 38) / 30)), scar = rnd() < 0.12;
    const Wd = 20, Hd = 24, c = document.createElement("canvas"); c.width = Wd; c.height = Hd; const g = c.getContext("2d", READ)   // (item 864: read back below, so drawn in memory);
    const px = (x, y, col) => { if (x >= 0 && y >= 0 && x < Wd && y < Hd) { g.fillStyle = col; g.fillRect(x, y, 1, 1); } };
    const hpx = (x, y, col) => { const n = (Math.imul(x * 73 + y * 151 + 7, h | 1) >>> 8) % 100 / 100; px(x, y, n < grey ? (age > 64 ? "#d5c4a1" : "#a89984") : col || hair0); };
    // ground: a dithered panel in the class's cloth colour
    for (let y = 0; y < Hd; y++) for (let x = 0; x < Wd; x++) px(x, y, (x + y) % 2 === 0 && y > 2 + (x % 3) ? hexMix("#1d2021", set[0], 0.3) : "#1d2021");
    const hw = r => head[Math.max(0, Math.min(12, r - 4))], inHead = (x, y) => y >= 4 && y <= 16 && x >= 10 - hw(y) && x < 10 + hw(y);
    // long hair and hoods sit behind the head
    if (wears && set[2] === "hood") for (let y = 2; y <= 19; y++) for (let x = 10 - hw(y) - 2; x < 10 + hw(y) + 2; x++) px(x, y, y < 4 || x < 10 - hw(y) || x >= 10 + hw(y) ? set[0] : set[1]);
    if (style === "long") for (let y = 5; y <= 19; y++) { hpx(10 - hw(y) - 1, y); hpx(10 + hw(y), y); if (y > 9) { hpx(10 - hw(y) - 2, y); hpx(10 + hw(y) + 1, y); } }
    // shoulders and cloth
    for (let y = 19; y < Hd; y++) { const half = y === 19 ? 5 : y === 20 ? 7 : 8; for (let x = 10 - half; x < 10 + half; x++) px(x, y, x === 10 + half - 1 ? hexMix(set[0], "#1d2021", 0.35) : set[0]); }
    for (let y = 19; y < 21; y++) { px(8, y, set[1]); px(11, y, set[1]); }
    if (fig[1] === 3) { px(9, 19, "#ebdbb2"); px(10, 19, "#ebdbb2"); px(9, 20, "#458588"); px(10, 20, "#458588"); px(9, 21, "#458588"); }
    if (fig[1] === 5) for (let y = 20; y < Hd; y++) { px(6, y, set[1]); px(13, y, set[1]); }
    if (fig[1] === 8) { px(7, 19, "#cc241d"); px(12, 19, "#cc241d"); }
    // neck, head, ears
    for (let y = 17; y <= 18; y++) for (let x = 8; x < 12; x++) px(x, y, y === 17 ? shade : skin);
    for (let y = 4; y <= 16; y++) for (let x = 10 - hw(y); x < 10 + hw(y); x++) px(x, y, x === 10 + hw(y) - 1 || y === 16 ? shade : skin);
    for (const y of [9, 10]) { px(10 - hw(y) - 1, y, shade); px(10 + hw(y), y, shade); }
    // eyes, brows, nose, mouth
    const ey = 10, brow = hexMix(hair0, "#1d2021", 0.2);
    if (eyes === 0) { px(8, ey, "#1d2021"); px(11, ey, "#1d2021"); }
    else if (eyes === 1) { px(7, ey, "#fbf1c7"); px(8, ey, "#1d2021"); px(11, ey, "#1d2021"); px(12, ey, "#fbf1c7"); px(7, ey - 1, "#1d2021"); px(8, ey - 1, "#1d2021"); px(11, ey - 1, "#1d2021"); px(12, ey - 1, "#1d2021"); }
    else if (eyes === 2) { px(7, ey, "#1d2021"); px(8, ey, "#1d2021"); px(11, ey, "#1d2021"); px(12, ey, "#1d2021"); }
    else { px(8, ey, "#1d2021"); px(11, ey, "#1d2021"); px(7, ey + 1, shade); px(8, ey + 1, shade); px(11, ey + 1, shade); px(12, ey + 1, shade); }
    const by = eyes === 1 ? ey - 3 : ey - 2, stern = fig[2] === 2 || fig[2] === 3;
    px(7, by, brow); px(8, by + (stern ? 1 : 0), brow); px(11, by + (stern ? 1 : 0), brow); px(12, by, brow);
    px(10, 12, shade); if (noseLong) px(10, 11, shade);
    if (mouth === 0) { px(9, 14, deep); px(10, 14, deep); } else if (mouth === 1) { px(8, 14, deep); px(9, 14, deep); px(10, 14, deep); px(11, 14, deep); } else { px(9, 14, deep); px(10, 14, deep); px(11, 13, deep); }
    if (scar) { px(12, 11, deep); px(13, 12, deep); px(12, 12, hexMix(skin, "#cc241d", 0.4)); }
    // what the years do
    if (age >= 40) { px(7, ey + 1, shade); px(12, ey + 1, shade); }
    if (age >= 55) { px(6, 12, shade); px(6, 13, shade); px(13, 12, shade); px(13, 13, shade); px(8, 15, shade); px(11, 15, shade); }
    if (age >= 70) { for (let x = 8; x < 12; x++) px(x, 6, shade); px(7, 13, deep); px(12, 13, deep); px(9, 16, deep); px(10, 16, deep); }
    // beard: 1 moustache, 2 full, 3 stubble
    if (beard === 1) for (let x = 8; x < 12; x++) hpx(x, 13);
    if (beard === 2) { for (let y = 13; y <= 17; y++) for (let x = 10 - hw(Math.min(16, y)); x < 10 + hw(Math.min(16, y)); x++) if (!(y === 14 && (x === 9 || x === 10)) && (y > 13 || (x > 7 && x < 12))) hpx(x, y); }
    if (beard === 3) for (let y = 13; y <= 16; y++) for (let x = 10 - hw(y); x < 10 + hw(y); x++) if ((x + y) % 2 === 0 && !(y === 14 && x > 8 && x < 11)) px(x, y, hexMix(skin, "#3c3836", 0.45));
    // hair on top
    const top = (y0, y1, inset) => { for (let y = y0; y <= y1; y++) for (let x = 10 - hw(Math.max(4, y)) - (y < 4 ? -1 : 0) + inset; x < 10 + hw(Math.max(4, y)) + (y < 4 ? -1 : 0) - inset; x++) hpx(x, y); };
    const stubble = () => { for (let y = 4; y <= 5; y++) for (let x = 10 - hw(y); x < 10 + hw(y); x++) px(x, y, hexMix(skin, hair0, 0.45)); };
    if (style === "short" || style === "long" || style === "bun" || style === "braid") { top(3, 5, 0); for (let y = 6; y <= 8; y++) { hpx(10 - hw(y), y); hpx(10 + hw(y) - 1, y); } }
    if (style === "bob") { top(3, 6, 0); for (let y = 7; y <= 13; y++) { hpx(10 - hw(y) - 1, y); hpx(10 - hw(y), y); hpx(10 + hw(y) - 1, y); hpx(10 + hw(y), y); } }
    if (style === "bun") for (let y = 0; y <= 2; y++) for (let x = 9 - (y > 0 ? 1 : 0); x < 11 + (y > 0 ? 1 : 0); x++) hpx(x, y);
    if (style === "braid") for (let y = 6; y <= 20; y++) { hpx(10 + hw(Math.min(16, y)) + (y % 2), y); hpx(10 + hw(Math.min(16, y)), y); }
    if (style === "shaved") stubble();
    if (style === "mohawk") { stubble(); for (let y = 0; y <= 5; y++) { hpx(9, y); hpx(10, y); } }
    if (style === "balding") for (let y = 6; y <= 9; y++) { hpx(10 - hw(y) - 1, y); hpx(10 - hw(y), y); hpx(10 + hw(y) - 1, y); hpx(10 + hw(y), y); }
    // the gear of a class
    if (wears) {
      const hwT = hw(5);
      if (set[2] === "circlet") { for (let x = 10 - hwT; x < 10 + hwT; x++) px(x, 5, "#d79921"); px(9, 4, "#d79921"); px(10, 4, "#d79921"); px(10, 5, "#cc241d"); }
      if (set[2] === "straw") { for (let y = 1; y <= 3; y++) for (let x = 6; x < 14; x++) px(x, y, y === 3 ? "#b57614" : "#d79921"); for (let x = 2; x < 18; x++) px(x, 4, x % 3 ? "#d79921" : "#b57614"); }
      if (set[2] === "cap") { for (let y = 2; y <= 4; y++) for (let x = 10 - hwT - (y > 2 ? 1 : 0); x < 10 + hwT + (y > 2 ? 1 : 0); x++) px(x, y, y === 4 ? set[1] : set[0]); }
      if (set[2] === "tophat") { for (let y = 0; y <= 3; y++) for (let x = 6; x < 14; x++) px(x, y, y === 3 ? "#458588" : "#282828"); for (let x = 4; x < 16; x++) px(x, 4, "#3c3836"); }
      if (set[2] === "flatcap") { for (let y = 3; y <= 4; y++) for (let x = 10 - hwT - 1; x < 10 + hwT; x++) px(x, y, set[0]); for (let x = 10 + hwT - 1; x < 10 + hwT + 3; x++) px(x, 5, hexMix(set[0], "#1d2021", 0.4)); }
      if (set[2] === "goggles") { for (let x = 10 - hwT; x < 10 + hwT; x++) px(x, 6, "#3c3836"); for (const x of [7, 8, 11, 12]) { px(x, 5, "#83a598"); px(x, 6, "#458588"); } }
      if (set[2] === "band") for (let x = 10 - hw(6); x < 10 + hw(6); x++) px(x, 6, set[1]);
      if (set[2] === "peaked") { for (let y = 1; y <= 3; y++) for (let x = 5; x < 15; x++) px(x, y, "#504945"); for (let x = 5; x < 15; x++) px(x, 4, "#cc241d"); for (let x = 6; x < 14; x++) px(x, 5, "#1d2021"); px(9, 2, "#d79921"); px(10, 2, "#d79921"); }
    }
    // the dead are remembered in grey
    if (fig[6] >= 0 && fig[6] <= year) { const im = g.getImageData(0, 0, Wd, Hd), d = im.data; for (let i = 0; i < d.length; i += 4) { const v = d[i] * 0.3 + d[i + 1] * 0.5 + d[i + 2] * 0.2; d[i] = v * 0.9 + 14; d[i + 1] = v * 0.85 + 12; d[i + 2] = v * 0.75 + 10; } g.putImageData(im, 0, 0); }
    const url = c.toDataURL(); faceCache.set(key, url); return url;
  }
  const nowYear = () => F.mo || F.d ? F.y + 1 : F.y;
  // `f` is a named person as the engine sends them
  function faceImg(f, big) { return f ? '<img class="face' + (big ? " big" : "") + '" alt="" src="' + faceURL(f, nowYear()) + '" title="' + esc(f[0] + ", " + f[4] + ", aged " + Math.max(16, nowYear() - f[5])) + '">' : ""; }
  // The three answers to a cause, each with its price and what follows. Nothing here is a roll:
  // the engine does exactly this, so the page says so (Crusader Kings lists effects the same way).
  // What conceding to a cause is, what it costs and what follows: [label, cost, consequences, can it be done].
  function concedeOf([id, kind, reg, leader, cls, face, law, buy], s) {
    const wantsLaw = law >= 0, tabled = wantsLaw && s.bill && s.bill.law === law && !s.bill.repeal, rn = world.regions[reg].name;
    const work = n => (world.works || []).find(w => w[0].toLowerCase().includes(n));
    const eases = ["the grievance eases and the cause loses people", 1];
    let con;
    if (wantsLaw) con = [tabled ? "Its bill is on the table" : s.bill ? "Another bill is on the table" : "Table its bill", "costs 40", [["the cause steps down a rung and waits", 1], ["it lends the bill its weight", 1], ["the bill still has to pass", 0]], !s.bill && s.funds >= 40];
    else if (kind === 0) { const a = world.acts[0]; con = [a[0] + " in " + rn, "costs " + a[1], [["the cause loses 30 strength", 1], ["feeds people now, not why they were hungry", 0]], s.funds >= a[1]]; }
    else if (kind === 1) { const l = s.levers[0]; con = ["Ease " + l[0].toLowerCase() + " a step", "free", [eases, ["in force at once, with no lag", 1], ["your take falls with it", 0]], l[3] > l[1] + 1e-9]; }
    else if (kind === 2) con = [s.bill ? (s.bill.repeal && ((s.laws || []).find(l => l[0] === s.bill.law) || [])[10] === "Trade policy" ? "The repeal is on the table" : "Another bill is on the table") : "Table the repeal of your trade law", "costs 40", [["the cause loses 20 strength and steps down a rung", 1], ["it does not wait for the vote", 0], ["the repeal still has to pass", 0]], !s.bill && s.funds >= 40];
    else if (kind === 3) con = ["A tariff on every border", "free", [eases, ["every border setting of yours is cleared", 0], ["bread gets dearer", 0]], true];
    else if (kind === 4) con = ["Make peace on the War page", "", [["only peace answers it", 0]], false];
    else { const w = work(kind === 5 ? "school" : "road"); con = w ? ["Build a " + w[0].toLowerCase() + " in " + rn, w[2] + " a month for " + w[1] + " months", [eases], s.funds >= w[2]] : ["Concede", "", [eases], true]; }
    return con;
  }
  function causeAnswers([id, kind, reg, leader, cls, face, law, buy, buyOdds, repOdds, rung, repCost], s) {
    const zealot = face === 1 && leader, rn = world.regions[reg].name, con = concedeOf([id, kind, reg, leader, cls, face, law, buy], s);
    // The two answers that use money or force can fail. The chance is the engine's, reckoned from
    // this region's own figures, and both outcomes are written on the button with their odds.
    const n100 = p => Math.max(1, Math.min(99, Math.round(p * 100)));
    const odds = (p, good, bad) => p === undefined || p >= 0.995 ? good.map(w => [w, 1]) : [["about " + n100(p) + " in 100: " + good.join("; "), 1], ["about " + (100 - n100(p)) + " in 100: " + bad.join("; "), 0]];
    const spurned = buyOdds < 0 && !!leader && !zealot;
    const buyB = [zealot ? "Cannot be bought" : spurned ? leader + " will hear of no pension" : leader ? "Offer " + leader + " a pension" : "No leader to buy", zealot || spurned || !leader ? "" : "costs " + buy + (buyOdds < 0.995 ? ", if it is taken" : ""),
      zealot ? [["a zealot takes no post or pension", 0]] : spurned ? [["your offer was read out in the hall: ask again in " + Math.round(-buyOdds) + " month" + (Math.round(-buyOdds) === 1 ? "" : "s"), 0]] : odds(buyOdds, ["the cause loses 25 strength and steps down a rung", "no leader for a year, and it cannot climb for a year and a half"], ["the offer is read out in the hall", "the cause gains 5 strength", "nothing is spent, and nobody there will hear of one for two years"]).concat([["the grievance stays: it grows back", 0]]), !!leader && !zealot && !spurned && s.funds >= buy];
    // (item 574: the soldiers are paid whether or not the crowd gives way)
    const rep = ["Repress", repCost > 0 ? "costs " + repCost + ", paid either way" : "free", odds(repOdds, ["the cause loses 30 strength, back to petitions", leader ? leader + " does not come home" : "its hall is taken"], ["the soldiers give way and leave a fifth of the arms kept there", "the cause gains 10 strength" + (rung < 2 ? " and becomes " + ["a strike", "a rising"][rung] : "")]).concat([["when it works: unrest +4 in " + rn + ", and the " + cls + " see more clearly who rules", 0], ["the grievance stays: it grows back", 0]]), !(repCost > 0) || s.funds >= repCost];
    const oddsHelp = '<small class="muted" style="grid-column:1/-1">The odds are this region\'s own' + qm("The odds on an answer", "Conceding always does what it says. A pension and repression can fail, and the chance comes from what your realm has in that place. Repression: the armed force you keep there (the armed-men lever, a militia) against the crowd (the cause's strength, and how organised its class is). A strike is harder to break than a petition and a rising harder still, and unpaid soldiers break little. A pension: a leader with a strong cause behind him, among people who see clearly who rules, has more to lose than you can pay. An adventurer always takes it. A zealot never does. A cause whose leader has read an offer out will hear of no other for two years.") + "</small>";
    return '<div class="decs answers">' + [con, buyB, rep].map(([label, cost, fx, can], k) => '<button data-cause="' + id + "," + k + '"' + (can ? "" : " disabled") + "><span>" + esc(label) + "</span>" + (cost ? "<small>" + esc(cost) + "</small>" : "") + fx.map(([w, ok]) => '<small class="' + (ok ? "good" : "bad") + '">' + (ok ? "+ " : "− ") + esc(w) + "</small>").join("") + "</button>").join("") + oddsHelp + "</div>";
  }
  function answerCause(id, what) {
    const pre = ((F.seat && F.seat.causes) || []).find(x => x[0] === id), r = X.answer_cause(id, what);
    if (!r) { toast("That cannot be done right now: not enough treasury, or it is already under way.", "warn"); return false; }
    const w = seenCause[id] || (pre ? { key: "cause:" + pre[1] + "/" + pre[2], name: pre[3], leader: pre[4], reg: pre[2] } : undefined);
    // tried, and it failed: say so at once and write it into the story
    if (r === 2) {
      const nm = w ? w.name : "the cause", txt = what === 1 ? (w && w.leader ? w.leader : "Its leader") + " read your offer aloud to " + nm + ". Nothing was spent, and nobody there will hear of a pension for two years." : "You sent soldiers against " + nm + ". They were met in the street and gave way.";
      if (w) { beat(w.key, txt, {}); lookBack(w.key, w.reg, (what === 1 ? "your offer was read out to " : "your soldiers gave way before ") + nm); }
      toast("<b>It failed.</b> " + esc(txt), "warn");
      pull(); render(); return true;
    }
    if (what > 0) toast("<b>It worked.</b> " + esc(what === 1 ? (w && w.leader ? w.leader : "The leader") + " took the post and the pension." : "The soldiers broke it up."), "ok");
    if (w) { beat(w.key, [/^cause:(7|8|9)\//.test(w.key) ? "You put the bill " + w.name + " asked for on the table." : "You conceded what " + w.name + " asked.", "You bought off " + (w.leader || "the leader of " + w.name) + ".", "You sent soldiers against " + w.name + "."][what] || "You answered " + w.name + ".", {}); lookBack(w.key, w.reg, ["you conceded to ", "you bought off ", "you repressed "][what] + w.name); }
    pull(); render(); return true;
  }
  // Movements (item 261, after Victoria 3). A cause whose demand is on the whole realm (the
  // take, the borders, a war, a law) is shown and answered as one movement with a chapter in
  // each region where its grievance stands. A cause that wants a local thing (bread, a
  // school, a road) stays a local cause. Since 0.31 the engine knows it too: a chapter can be
  // founded in any region of the realm where the grievance stands, and the chapters stand on
  // one ladder (c[22] is the movement's rung, c[23] where this chapter is on it).
  const WIDE = new Set([1, 2, 3, 4, 5, 7, 8, 9]);
  const MOVE_NAME = { 1: "The Squeezed", 2: "The Open Gates movement", 3: "The Home Goods movement", 4: "The peace movement", 5: "The Lamp Societies", 7: "The Guilds of the Towns", 8: "The Shop Floor movement", 9: "The Recall movement" };
  // Who turns out for a movement (item 989): a chapter's strength is the share of its own class in
  // its own region that will come out, so its people are that share of that class there (c[25]),
  // and the movement's share is of those classes across the realm, not of everyone.
  function turnout(cs) {
    const people = cs.reduce((a, c) => a + c[6] * (c[25] || 0), 0), kinds = new Set(cs.map(c => CLASSES.indexOf(c[12])));
    const all = (F.cls || []).reduce((a, c) => a + (kinds.has(c[0]) ? c[1] : 0), 0);
    return { people, support: Math.min(1, people / Math.max(1, all)) };
  }
  function movements(s) {
    const by = {};
    for (const c of s.causes || []) if (WIDE.has(c[1])) (by[c[1]] = by[c[1]] || []).push(c);
    return Object.keys(by).map(k => { const cs = by[k].slice().sort((x, y) => y[5] - x[5] || y[6] - x[6]); return { kind: +k, cs, ...turnout(cs), rung: cs[0][5] }; }).sort((x, y) => y.rung - x.rung || y.people - x.people);
  }
  function moveCard(m, s, unit) {
    const { kind, cs, people, support, rung } = m, x = cs[0], law = x[19], wantsLaw = law >= 0, lawName = wantsLaw ? (s.laws.find(l => l[0] === law) || [])[1] : null;
    const n100 = p => Math.max(1, Math.min(99, Math.round(p * 100))), span = ps => { const lo = Math.min(...ps), hi = Math.max(...ps); return lo === hi ? "about " + n100(lo) : n100(lo) + " to " + n100(hi); };
    const con = concedeOf([x[0], kind, x[2], x[4], x[12], x[13], law, x[11]], s);
    const askable = cs.filter(c => c[4] && c[13] !== 1 && c[20] >= 0), cost = askable.reduce((a, c) => a + c[11], 0), sure = askable.every(c => c[20] >= 0.995);
    const pens = [askable.length ? "Offer its leaders pensions" : "No leader will hear of a pension", askable.length ? "up to " + cost + " for " + askable.length + " leader" + (askable.length === 1 ? "" : "s") + ", paid only where it is taken" : "",
      askable.length ? (sure ? [["each chapter loses 25 strength, steps down a rung, and cannot climb for a year and a half", 1]] : [[span(askable.map(c => c[20])) + " in 100 for each: that chapter loses 25 strength, steps down a rung, and cannot climb for a year and a half", 1], ["where it is refused: read out in the hall, that chapter gains 5 strength and hears of no pension for two years", 0]]).concat([["the grievance stays: it grows back", 0]]) : [["zealots take none, and an offer read out is not repeated for two years", 0]], askable.length > 0 && s.funds >= Math.min(...askable.map(c => c[11]).concat([Infinity]))];
    const repAll = cs.reduce((a, c) => a + (c[24] || 0), 0), repLeast = Math.min(...cs.map(c => c[24] || 0));
    const repB = ["Repress every chapter", repAll > 0 ? "up to " + repAll + " for " + cs.length + " chapter" + (cs.length === 1 ? "" : "s") + ", paid either way" : "free", [[span(cs.map(c => c[21])) + " in 100 for each: that chapter loses 30 strength and goes back to petitions, its leader does not come home", 1], ["where the soldiers give way: that chapter gains 10 strength and climbs a rung, and a fifth of the arms kept there are lost", 0], ["where it works: unrest +4 there, and its people see more clearly who rules", 0], ["the grievance stays: it grows back", 0]], !(repAll > 0) || s.funds >= repLeast];
    const heat = [0, 1, 2].map(r => cs.filter(c => c[5] === r).length).map((n, r) => n ? n + " " + RUNGS[r].toLowerCase() + (n === 1 ? "" : "s") : "").filter(Boolean).join(" · ");
    const classes = [...new Set(cs.map(c => c[12]))].join(", ");
    const btn = ([label, cost, fx, can], attr) => "<button " + attr + (can ? "" : " disabled") + "><span>" + esc(label) + "</span>" + (cost ? "<small>" + esc(cost) + "</small>" : "") + fx.map(([w, ok]) => '<small class="' + (ok ? "good" : "bad") + '">' + (ok ? "+ " : "− ") + esc(w) + "</small>").join("") + "</button>";
    return '<div class="cause move" style="border-left-color:var(--' + RUNG_COL[rung] + ')"><div class="wh"><b>' + esc(MOVE_NAME[kind] || "A movement") + '</b><span class="chip" style="background:var(--' + RUNG_COL[rung] + '-t)">' + RUNGS[rung] + "</span></div>" +
      (creedOf(x[14]) >= 0 && !saysAgainst(kind, creedOf(x[14])) ? creedLine(creedOf(x[14])) : "") +
      "<small>" + rich(cs.length + " chapter" + (cs.length === 1 ? "" : "s") + " · of the " + classes + " · " + heat) + "</small>" +
      // its people counted (item 459): one figure a fixed number of the realm's people, in the
      // tone of the class it rose from, the exact number and its share of the realm after them
      (() => { const n = people, k = CLASSES.indexOf(x[12]), c = cfClass(k >= 0 ? k : 5, n); return '<div class="cfline" title="' + esc(cfNum(n) + " of the " + classes + " stand with it. " + cfUnitWords(unit || cfUnit(n))) + '"><span class="muted">' + tt("movement support", "support") + "</span>" + cfRow(n, unit || cfUnit(n, 18), c) + '<b class="cfn">' + cfNum(n) + '</b><span class="muted">' + (support * 100 < 1 ? "<1" : Math.round(support * 100)) + "%</span></div>"; })() +
      // (item 554: what it wants is a badge, and the law it wants opens from the badge)
      '<div class="rbadges"><span class="rbadge wants" style="--c:var(--' + RUNG_COL[rung] + ')"><small>wants</small> ' + (wantsLaw && lawName ? '<button class="linkish" data-lawopen="' + law + '">' + esc(lawName) + "</button> made law" : rich(x[10])) + "</span></div>" +
      "<small>" + rich("What caused it: " + x[9] + ".") + "</small>" +
      "<small>" + rich(rungDoes(kind, rung, cs.some(c => c[13] === 2 && c[4]))) + "</small>" +
      '<div class="chapters">' + cs.map(c => '<button class="chapter" data-ev="cause:' + c[1] + "/" + c[2] + '"><span class="chip" style="background:var(--' + RUNG_COL[c[5]] + '-t)">' + RUNGS[c[5]] + "</span><span>" + esc(world.regions[c[2]].name) + "</span><small>" + (c[4] ? esc(c[4]) + (c[13] === 1 ? ", a zealot" : c[13] === 2 ? ", an adventurer" : "") : "no leader for now") + (c[23] === 1 ? " · coming out" : c[23] === 2 ? " · sitting out" : "") + "</small><b>" + Math.round(c[6] * 100) + "%</b></button>").join("") + "</div>" +
      '<div class="decs answers">' + (kind === 4 ? btn(["Make peace", "on the War page", [["only peace answers it: every chapter goes home when the war ends", 1]], true], 'data-sub-go="war"') : btn(con, 'data-cause="' + x[0] + ',0"')) + promiseBtn(law, lawName, s, btn) + btn(pens, 'data-move="' + kind + ',1"') + btn(repB, 'data-move="' + kind + ',2"') +
      '<small class="muted" style="grid-column:1/-1">One answer for the whole movement. A chapter opens its own window' + qm("Answering a movement", "What a movement wants is asked of the whole realm, so conceding answers every chapter at once. Pensions and soldiers go chapter by chapter: each has its own leader, its own crowd and its own odds, reckoned from that region's figures. To deal with one chapter alone, open it. A chapter you break or buy while the rest of its movement is out is pulled back out once it has half the strength a lone cause would need.") + "</small></div></div>";
  }
  // Item 245, after Crusader Kings 3's promises: a law promised to the causes that want it holds
  // them as a bill on the table does, for five years. Broken, it is remembered.
  function promiseBtn(law, lawName, s, btn) {
    if (law < 0 || !lawName) return "";
    const b = s.bloc || [], due = (b[4] || []).find(p => p[0] === law), done = (s.laws || []).some(l => l[0] === law && l[7]);
    if (done) return "";
    if (due) return btn(["Promised", "due by year " + due[1], [["its chapters wait as if the bill were on the table", 1], ["put it on the table by then, or they come back stronger and better organised, and their class holds it against you for five years", 0]], false], "");
    const sour = (b[5] || []).length > 0;
    return btn(["Promise it for later", "free", [["every chapter waits, as if the bill were on the table, for five years", 1], ["if it is not on the table by then: each chapter gains 15 strength, its class 3 organisation, and its class's approval falls for five years", 0]].concat(sour ? [["a class that holds a broken promise against you will not take another", 0]] : []), true], 'data-promise="' + law + '"');
  }
  // Item 305 slice 3, after Victoria 3's government: the classes that govern, and how each stands toward the realm.
  const APPROVAL_HELP = TEXT.help.approval.text;
  const BLOC_HELP = TEXT.help.bloc.text;
  function blocHTML(s) {
    const b = s.bloc, cl = s.clout || []; if (!b || !cl.length) return "";
    const [legit, reach, gov, since] = b, fixed = b[6] || 1, now = F.mo || F.d ? F.y + 1 : F.y, wait = since + 2 > now + 1, full = gov.length - fixed >= 2;
    const word = a => a >= 0.2 ? ["content", "green"] : a >= -0.2 ? ["uneasy", "yellow"] : ["angry", "red"];
    return "<div><h3>" + tt("bloc", "The governing bloc") + qm("The governing bloc", BLOC_HELP) + "</h3>" +
      '<div class="meters">' + meter(tt("legitimacy", "legitimacy"), legit, C(legit >= 0.5 ? "green" : "orange"), pct(legit)) + "</div>" +
      (reach < 1 ? '<div class="lvnote">' + rich("The bloc holds under half the realm's clout: a year's push carries a bill only " + pct(reach) + " as far.") + "</div>" : "") +
      '<div class="sides">' + cl.map((c, j) => {
        const k = c[0], inb = gov.includes(k), ruling = gov.indexOf(k) >= 0 && gov.indexOf(k) < fixed, [w, col] = word(c[6]), parts = (c[7] || []).map(p => p[0] + " " + (p[1] >= 0 ? "+" : "") + Math.round(p[1] * 100)).join("; ");
        const can = ruling ? false : inb ? !wait : !wait && !full;
        const why = ruling ? "" : wait ? "the bloc changed lately" : !inb && full ? "the bloc is full" : "";
        return '<span><b>' + esc(cap1(CLASSES[k])) + "</b> " + (ruling ? '<span class="chip" style="background:var(--orange-t)">' + (gov[0] === k ? "rules" : "governs") + "</span> " : inb ? '<span class="chip" style="background:var(--aqua-t)">in the bloc</span> ' : "") +
          '<span style="color:var(--' + col + '-t)" title="' + esc(parts) + '">' + w + " " + (c[6] >= 0 ? "+" : "") + Math.round(c[6] * 100) + "</span>" + qm("Approval of the " + CLASSES[k], (parts ? [cap1(parts) + "."] : []).concat(APPROVAL_HELP)) +
          ' <i class="muted">clout ' + pct(c[1]) + "</i>" + (ruling ? "" : ' <button class="linkish" data-bloc="' + k + "," + (inb ? 0 : 1) + '"' + (can ? "" : " disabled") + ">" + (inb ? "Let them go" : "Take them in") + "</button>" + (why ? ' <i class="muted">' + why + "</i>" : "")) + "</span>";
      }).join("") + "</div></div>";
  }
  // One answer to every chapter of a movement: pensions (1) or soldiers (2). Each chapter throws for itself.
  function answerMove(kind, what) {
    const s = F.seat, cs = (s.causes || []).filter(c => c[1] === kind);
    let ok = 0, bad = 0;
    for (const c of cs) {
      const r = X.answer_cause(c[0], what); if (!r) continue;
      const key = "cause:" + c[1] + "/" + c[2], nm = c[3];
      if (r === 2) { bad++; beat(key, what === 1 ? (c[4] || "Its leader") + " read your offer aloud to " + nm + ". Nothing was spent." : "You sent soldiers against " + nm + ". They were met in the street and gave way.", {}); }
      else { ok++; beat(key, what === 1 ? "You bought off " + (c[4] || "the leader of " + nm) + "." : "You sent soldiers against " + nm + ".", {}); lookBack(key, c[2], (what === 1 ? "you bought off " : "you repressed ") + nm); }
    }
    if (!ok && !bad) { toast("That cannot be done right now: the treasury is short, or nobody there can be asked.", "warn"); return false; }
    const nm = MOVE_NAME[kind] || "the movement";
    toast("<b>" + esc(nm) + ":</b> " + esc(what === 1 ? ok + " took the pension, " + bad + " read it out." : ok + " chapter" + (ok === 1 ? "" : "s") + " broken up, " + bad + " stood and climbed."), bad > ok ? "warn" : "ok");
    pull(); render(); return true;
  }
  function causesHTML(s) {
    const cs = s.causes || [], ms = movements(s), local = cs.filter(c => !WIDE.has(c[1]));
    let h = "<div><h3>" + tt("movement", "Movements") + qm("Movements and causes", "People in your realm who want one thing and have organised to get it. What some want can only be given by the whole realm: an easier take, open or shut borders, peace, a law. Those are movements, with a chapter in each region where the grievance stands, and one answer serves them all. What others want is local: grain, a road. The Lamp Societies want schooling made law; a school built where a chapter stands answers that chapter. Each grows while its grievance lasts and climbs from petition to strike to rising if it is not answered. Conceding always does what it says. A pension and repression show their odds.") + "</h3>" + (cs.length ? "" : '<div class="muted">' + rich("Nobody in your realm is organised around a demand right now.") + "</div>");
    // one unit for every movement on the page (item 459): the largest fills its row
    const munit = cfUnit(Math.max(1, ...ms.map(m => m.people)), 18);
    if (ms.length) h += '<p class="cfunit">' + esc(cfUnitWords(munit)) + "</p>";
    h += ms.map(m => moveCard(m, s, munit)).join("");
    if (local.length) h += "<h3>Local causes</h3>" + local.map(c => causeCard(c, s)).join("");
    const ab = s.abroad || [];
    h += "<h3>Across your borders</h3>";
    h += '<div class="muted">' + rich(ab.length ? "Causes in the realms next to yours. You cannot start one: the grievance is theirs. You can pay for a press and a strike fund, and it will grow faster. If that realm breaks or buys the cause it finds your money, and pays for one of yours." : "No cause is organised in the realms next to yours right now.") + "</div>";
    // (item 966, the playtest of 24 Dec: the same creed's words stood on six cards in a row; once says it)
    const said = new Set();
    h += ab.map(a => { const again = said.has(a[11]); said.add(a[11]); return abroadCard(again ? a.map((v, i) => i === 11 ? null : v) : a); }).join("");
    return h + "</div>";
  }
  const abroadCard = ([id, kind, reg, name, rung, str, pol, face, backed, leader, who, creed]) => { const s = F.seat; return '<div class="cause abroad" style="border-left-color:var(--' + RUNG_COL[rung] + ')">' + faceImg(who) + '<div class="wh"><b>' + esc(name) + '</b><span class="chip" style="background:var(--' + RUNG_COL[rung] + '-t)">' + RUNGS[rung] + "</span>" + (face === 1 ? ' <span class="chip" style="background:var(--purple-t)">zealot</span>' : face === 2 ? ' <span class="chip" style="background:var(--aqua-t)">adventurer</span>' : "") + "</div>" +
      (creed != null && !saysAgainst(kind, creed) ? creedLine(creed) : "") +
      "<small>" + (leader ? "led by " + esc(leader) + " · " : "") + esc(F.pn[pol]) + ' · <button class="linkish" data-goto="' + reg + '">' + esc(world.regions[reg].name) + "</button> · strength " + Math.round(str * 100) + "%</small>" +
      '<div class="row"><button data-sponsor="' + id + '"' + (backed || s.funds < s.sponsor ? " disabled" : "") + ">" + (backed === 1 ? "You are backing it" : backed === 2 ? "Someone else is backing it" : "Back it · " + s.sponsor) + "</button></div></div>"; };
  // What a petition, a strike or a rising does while it lasts, and what it can turn into (item
  // 1101): the rungs of `causes.rs`, `stops_work` and `top_rung`.
  const STOPS_WORK = new Set([0, 1, 4, 7, 8, 9]), CAN_RISE = new Set([0, 1, 4, 8]);
  const rungDoes = (kind, rung, adv) => rung === 0 ? "A petition only asks. Left unanswered, it can become a strike."
    : rung === 1 ? "While the strike lasts, unrest here goes up" + (STOPS_WORK.has(kind) ? " and buildings stand empty" : "") + "." + (CAN_RISE.has(kind) || adv ? " Left unanswered, it can become a rising." : "")
    : "While the rising lasts, unrest here goes up fast and people organise.";
  function causeCard([id, kind, reg, name, leader, rung, str, g, line, why, want, buy, cls, face, creed, backer, from, who, , law, buyOdds, repOdds, , , repCost], s, noFace) {
    {
      const wantsLaw = law >= 0, tabled = wantsLaw && s.bill && s.bill.law === law && !s.bill.repeal, lawName = wantsLaw ? (s.laws.find(x => x[0] === law) || [])[1] : null;
      const live = g >= 0.7 * line, zealot = face === 1 && leader, adv = face === 2 && leader;
      const ck = creedOf(creed);
      return '<div class="cause" style="border-left-color:var(--' + RUNG_COL[rung] + ')">' + (noFace ? "" : faceImg(who)) + '<div class="wh"><b>' + esc(name) + '</b><span class="chip" style="background:var(--' + RUNG_COL[rung] + '-t)">' + RUNGS[rung] + "</span>" + (zealot ? ' <span class="chip" style="background:var(--purple-t)">' + tt("zealot", "zealot") + "</span>" : adv ? ' <span class="chip" style="background:var(--aqua-t)">' + tt("adventurer", "adventurer") + "</span>" : "") + "</div>" +
        (ck >= 0 && !saysAgainst(kind, ck) ? creedLine(ck) : "") +
        "<small>" + rich((leader ? "led by " + leader : "no leader for now") + ", of the " + cls) + ' · <button class="linkish" data-goto="' + reg + '">' + esc(world.regions[reg].name) + "</button></small>" +
        '<div class="meter2"><span>strength</span><div class="gbar" style="width:100%"><i style="width:' + Math.round(str * 100) + "%;background:var(--" + RUNG_COL[rung] + ')"></i></div><span>' + Math.round(str * 100) + "%</span></div>" +
        // (item 554: the grievance as a bar with the line it eases below marked on it, and the reading as a badge)
        '<div class="meter2 griev"><span>grievance</span><div class="gbar" style="width:100%"><i style="width:' + Math.round(Math.min(1, g) * 100) + "%;background:var(--" + (live ? "orange" : "green") + ')"></i><u style="left:' + Math.round(Math.min(1, line * 0.7) * 100) + '%"></u></div><span>' + Math.round(g * 100) + "%</span></div>" +
        '<div class="rbadges"><span class="rbadge" style="--c:var(--' + (live ? "orange" : "green") + ')">' + (live ? "still sharp: eases below " + Math.round(line * 70) + "%" : "eased: it is losing people") + '</span><span class="rbadge wants" style="--c:var(--' + RUNG_COL[rung] + ')"><small>wants</small> ' + esc(wantsLaw && lawName ? "the " + lawName + " made law" : want) + "</span></div>" +
        "<small>" + rich("What caused it: " + why + ".") + "</small>" +
        "<small>" + rich(rungDoes(kind, rung, adv)) + "</small>" +
        (from >= 0 ? "<small>" + rich("It followed the example of " + world.regions[from].name + ".") + "</small>" : "") +
        (zealot ? '<small style="color:var(--purple-t)">' + rich("Its leader holds to " + (ck >= 0 ? creedName(ck) : creed) + ". No post or pension will move that, and if you give the cause what it asks it will take up the next grievance here.") + "</small>" : "") +
        (adv ? '<small style="color:var(--aqua-t)">' + rich("Its leader is after power: will take this to a rising whatever it began as, and move on to the next angry district when it is spent. Can be bought.") + "</small>" : "") +
        (backer ? '<small style="color:var(--red-t)">' + rich("Paid for from abroad by the " + backer + ". It grows faster for it.") + "</small>" : "") +
        (wantsLaw ? "<small>" + rich(tabled ? "Its bill is on the table. While it stands the cause climbs no further, and lends the bill its weight. If the bill falls or is withdrawn it climbs again." : (kind >= 7 ? "This one grew out of what you built, and it wants a law." : "It wants a law.") + " Put its bill on the table and it waits and pushes the bill along." + (kind >= 7 ? " On strike, it empties your buildings here." : "")) + "</small>" : "") +
        causeAnswers([id, kind, reg, leader, cls, face, law, buy, buyOdds, repOdds, rung, repCost], s) + "</div>";
    }
  }
  // Victoria 3's laws panel: every law answers a standing question, one law to a question. The
  // panel lists the questions with what is in force on each; a law opens as a window that says
  // what it reshapes for as long as it stands, who is for it, and what it would strike.
  const LAW_STANDS = new Set(["unrest", "organisation", "clarity", "rulers' unity", "cadre privilege", "wages", "tribute"]);
  const bindWords = (s, bs) => (bs || []).map(([lev, max, val]) => { const l = s.levers.find(x => x[0] === lev); if (!l) return ""; const names = STEPS[lev] || ["Lowest", "Low", "Middle", "High", "Highest"]; return lev + " no " + (max ? "higher" : "lower") + " than " + names[stepOf(l[1], l[2], l[5], val)]; }).filter(Boolean);
  // years for a bill to pass on the sides' weight alone; none if that is longer than a reign
  const lawYears = back => { const y = back > 0.001 ? Math.ceil(1 / back) : 0; return y > 0 && y <= 40 ? y : 0; };
  const lawWhen = m => m >= 24 ? "about " + Math.round(m / 12) + " years" : "about " + m + (m === 1 ? " month" : " months");
  // what a tenth of a law's passing comes to, each year it stands
  const lawYearly = fx => (fx || []).map(f => { const m = f.match(/^(.*) ([+−])([\d.]+)$/); if (!m || !LAW_STANDS.has(m[1])) return null; const v = +m[3] / 10; return m[1] + " " + m[2] + (v >= 1 ? v.toFixed(v % 1 ? 1 : 0) : v.toFixed(1)); }).filter(Boolean);
  // (842) Where the bill on the table is going, month by month as the engine moves it: at its
  // pace with the push for the months the push has left, then at its pace without. The card's
  // forecast and the outliner's pin both read this, so they cannot disagree.
  function billCourse(b) {
    const rest = b.rest || 0, push = b.pushed ? b.push || 0 : 0, left = b.pushed ? b.left : 0;
    let pr = b.progress, m = 0, end = 0;
    while (m < 480 && !end) { m++; pr += (rest + (m <= left ? push : 0)) / 12; if (pr >= 1) end = 1; else if (pr <= -0.5) end = -1; }
    return { now: rest + push, rest, left, end, months: end ? m : 0 };
  }
  const billWords = b => {
    const c = billCourse(b), n = x => Math.abs(x * 100).toFixed(0), mv = x => (x >= 0 ? "moving " : "sliding back ") + n(x) + " a year";
    const pace = c.left && n(c.now) !== n(c.rest) ? mv(c.now) + " for " + c.left + (c.left === 1 ? " more month" : " more months") + ", then " + (c.rest >= 0 ? "" : "back ") + n(c.rest) + " a year" : mv(c.now);
    return pace + (c.end > 0 ? ", " + lawWhen(c.months) + " to pass" : c.end < 0 ? ", defeated in " + lawWhen(c.months) + " unless pushed" : c.rest > 0.001 ? ", too slow to pass unless pushed" : ", will not pass unless pushed");
  };
  function billHTML(s) {
    const l = s.laws.find(x => x[0] === s.bill.law), pr = s.bill.progress, rep = !!s.bill.repeal;
    const old = !rep && l[11] >= 0 ? s.laws.find(x => x[0] === l[11]) : null, bw = bindWords(s, l[8]);
    return '<div class="dil" style="border-color:var(--yellow)"><h3 style="color:var(--fig-ink)">On the table since year ' + s.bill.since + qm("A bill on the table", "A bill moves each month by the pull of the classes for it less those against, plus a year's push if you pay for one. A class pulls by its clout and by how strongly it leans, and an ally in your bloc by half as much again. At the right end it passes; at the left it is thrown out. While it is on the table, whoever is against it reacts: the ruled grow angrier and clearer, or the rulers lose unity.") + "</h3><h2>" + (rep ? "Repeal of the " : "") + esc(l[1]) + "</h2>" +
      '<div class="billbar" title="progress"><i style="left:33.3%"></i><b style="width:' + Math.max(0, Math.min(100, (pr + 0.5) / 1.5 * 100)) + '%"></b></div><div class="muted" style="display:flex;justify-content:space-between;gap:0.8em"><span>defeated</span><span style="text-align:center">' + billWords(s.bill) + "</span><span>" + (rep ? "repealed" : "enacted") + "</span></div>" +
      cloutHTML(rep ? (l[12] || []).map(x => -x) : l[12], s, s.bill.rest || 0) +
      billLeagues(s, l, rep) +
      (rep ? '<div class="lvnote">' + rich("Its hold on your levers ends, and half of what its passing did to the mood and to each side is undone.") + "</div>" : "") +
      (old ? '<div class="lvnote">Strikes from the books: <span class="lawn">' + esc(old[1]) + "</span>.</div>" : "") +
      (!rep && bw.length ? '<div class="lvnote">Once in force: <span class="lawn">' + esc(bw.join("; ")) + "</span>.</div>" : "") +
      '<div class="row"><button id="pushbill"' + (s.bill.pushed || s.funds < 60 ? " disabled" : "") + ">" + (s.bill.pushed ? "Pushed · " + s.bill.left + (s.bill.left === 1 ? " month" : " months") + " left" : "Push it for a year · costs 60") + '</button><button id="dropbill">Withdraw</button><button data-lawopen="' + l[0] + '">The law</button></div></div>';
  }
  const lawGroups = s => { const gs = []; for (const l of s.laws) { const g = l[10] || "Other laws"; let x = gs.find(y => y[0] === g); if (!x) gs.push(x = [g, []]); x[1].push(l); } return gs; };
  function lawsHTML(s) {
    if (!s.laws || !s.laws.length) return "";
    let h = "<div><h3>" + tt("law", "Laws") + qm("Laws", "Each box is a question every realm answers one way or another. One law to a question: where none is in force, custom rules and nothing binds your hand. A law is carried as a bill, against whoever it does not serve, and for as long as it stands it holds your levers and goes on working each year. Carry a rival and the law in force is struck. Press a law to see all of it.") + "</h3>";
    h += blocHTML(s);
    if (s.bill) h += billHTML(s);
    h += '<div class="laws">' + lawGroups(s).map(([g, ls]) => {
      const on = ls.find(l => l[7]);
      return '<div class="lawq"><div class="lawqh"><b>' + (keyOf(g) ? tt(keyOf(g), g) : esc(g)) + "</b><span>" + (on ? 'in force: <span class="lawn">' + esc(on[1]) + "</span>" : "custom rules: no law") + "</span></div>" +
        // (item 1141: the law in force heads its question, then the one on the table)
        ls.map(l => [l, l[7] ? 2 : s.bill && s.bill.law === l[0] ? 1 : 0]).sort((a, b) => b[1] - a[1]).map(([l]) => {
        const [i, label, kind, , , , back, done, binds, decreed] = l, kn = KIND_NOTE[kind] || KIND_NOTE.reform, tabled = s.bill && s.bill.law === i, bw = bindWords(s, binds), need = l[13] || 0;
        const state = need > 0 && !done && !tabled ? "needs " + need + " tools a head (you have " + (F.methods ? F.methods[3] : 0).toFixed(1) + ")" : tabled ? (s.bill.repeal ? "its repeal is on the table" : "on the table") : done ? (decreed ? "in force by decree" : "in force") : lawYears(back) ? "would pass in about " + lawYears(back) + (lawYears(back) === 1 ? " year" : " years") : "will not pass unless pushed";
        const lg = (s.leagues || []).filter(g => g[0] === i), lgw = lg.length ? (lg.some(g => g[1]) ? "a movement to keep it: " + lg.filter(g => g[1]).map(g => CLASSES[g[2]]).join(" and ") : "a movement for it: " + lg.map(g => CLASSES[g[2]]).join(" and ")) : "";
        return '<button class="lawrow' + (done ? " on" : "") + (tabled ? " tabled" : "") + '" data-lawopen="' + i + '"><span>' + (done ? "● " : "○ ") + esc(label) + '</span><span class="chip" style="background:var(--' + kn[1] + '-t)">' + kn[0] + "</span><small>" + '<span class="rbadge" style="--c:var(--' + (need > 0 && !done && !tabled ? "orange" : tabled ? "yellow" : done ? "green" : lawYears(back) ? "aqua" : "red") + ')">' + esc(state) + "</span>" + (lgw ? " · " + esc(lgw) : "") + (bw.length ? " · " + esc(bw.join("; ")) : "") + "</small>" + lawSides(l[12], s) + "</button>";
      }).join("") + "</div>";
    }).join("") + "</div></div>";
    return h;
  }
  // (item 930, slice 3) what the law on the localities would do to the treasury, before a bill is brought
  function localPay(m, done) {
    if (!m || done) return "";
    const net = m[0] - m[2], sign = x => (x < 0 ? "\u2212" : "+") + Math.abs(x).toFixed(1);
    return '<div class="lawpay" data-net="' + net.toFixed(2) + '"><h3>Your treasury' + qm("Your treasury under this law", "Reckoned on last year's take, once every region keeps what the law and its holders then call for. The share moves a tenth of the way a year. What the law does to the take itself is not counted.") + '</h3><div class="rbadges"><span class="rbadge" style="--c:' + C(net < 0 ? "red" : "green") + '"><b class="fig">' + sign(net) + '</b> a month</span>' +
      (m[1] ? '<span class="rbadge" style="--c:' + C("orange") + '"><b class="fig">' + m[1] + "</b> intellectual" + (m[1] === 1 ? "" : "s") + ' to send, <b class="fig">' + m[2].toFixed(1) + "</b> a month to keep</span>" : "") + "</div></div>";
  }
  function lawCard(i) {
    const c = $("card"), s = F.seat, up = !c.hidden && !!c.querySelector(".figwin");
    if (!s || s.over || !started || (!c.hidden && !up && !c.classList.contains("float"))) return;
    const l = (s.laws || []).find(x => x[0] === i); if (!l) return;
    if (!up) { figRan = !!timer; pause(); }
    const [, label, kind, text, , fx, back, done, binds, decreed, group, rival, st] = l, kn = KIND_NOTE[kind] || KIND_NOTE.reform;
    const tabled = s.bill && s.bill.law === i, old = !done && rival >= 0 ? s.laws.find(x => x[0] === rival) : null, bw = bindWords(s, binds), yr = lawYearly(fx);
    const sec = (title, body) => body ? "<div><h3>" + title + "</h3>" + body + "</div>" : "";
    const others = s.laws.filter(x => x[10] === group && x[0] !== i);
    let act;
    if (tabled) act = '<button id="pushbill"' + (s.bill.pushed || s.funds < 60 ? " disabled" : "") + ">" + (s.bill.pushed ? "Pushed · " + s.bill.left + (s.bill.left === 1 ? " month" : " months") + " left" : "Push it for a year · costs 60") + '</button><button id="dropbill">Withdraw the bill</button>';
    else if (done) act = '<button data-repeal="' + i + '"' + (s.bill || s.funds < 40 ? " disabled" : "") + ">Move to repeal it · costs 40</button>";
    else if (l[13] > 0) act = '<button disabled title="' + esc("The forces of production have not opened it: a realm needs " + l[13] + " tools a head, across its people, before this can be put to it.") + '">Needs ' + l[13] + " tools a head</button>";
    else act = '<button data-law="' + i + '"' + (s.bill || s.funds < 40 ? " disabled" : "") + ">Put it on the table · costs 40</button>";
    const b2 = done ? -back : back, ny = lawYears(b2), pass = tabled ? "" : ny ? (done ? "A repeal" : "It") + " would pass in about " + ny + (ny === 1 ? " year" : " years") + " unpushed, sooner with a push." : (done ? "A repeal" : "It") + " will not pass unless you push it.";
    const why = !tabled && s.bill ? "Another bill is on the table. One bill at a time." : !tabled && s.funds < 40 ? "The treasury is short of the 40 it costs to bring a bill." : "";
    c.hidden = false; c.classList.remove("start");
    c.innerHTML = '<div class="figwin lawwin" data-lawwin="' + i + '"><h3>' + esc(group || "Law") + ' · <span class="chip" style="background:var(--' + kn[1] + '-t)">' + kn[0] + "</span>" + qm(kn[0], kn[2]) + "</h3><h2>" + esc(label) + "</h2>" +
      '<div class="clock"><span class="chip" style="background:var(--' + (done ? "green" : tabled ? "yellow" : "line2") + '-t)">' + (done ? (decreed ? "In force by decree" : "In force") : tabled ? (s.bill.repeal ? "Repeal on the table" : "On the table") : "Not law") + "</span><span>" + esc(tabled ? Math.round(Math.max(0, s.bill.progress) * 100) + "% of the way" : pass) + "</span></div>" +
      "<div>" + rich(text) + "</div>" +
      (old ? sec("It would strike from the books", '<div><button class="linkish" data-lawopen="' + old[0] + '">' + esc(old[1]) + "</button>" + rich(": its hold on your levers ends, and half of what its passing did to the mood and to each side is undone.") + "</div>") : "") +
      localPay(l[14], done) +
      sec("While it stands, it holds" + qm("What a law holds", "A law in force sets a floor or a ceiling on a lever of yours. You cannot order the lever past it until the law is repealed or a rival carried."), bw.length ? '<div class="lvnote"><span class="lawn">' + esc(bw.join("; ")) + "</span></div>" : '<div class="muted">' + rich("No lever.") + "</div>") +
      sec("Each year it stands", yr.length ? fxHTML(yr) + (decreed ? '<div class="muted">' + rich("It came by decree, with no bill carried: year on year it only teaches and angers the ruled.") + "</div>" : "") : "") +
      sec("The day it passes", fx && fx.length ? fxHTML(fx) : "") +
      sec((done ? "Who would keep it" : "Who is for it") + qm("Who is for a law", CLOUT_HELP), cloutHTML(st, s, done ? null : tabled ? s.bill.rest || 0 : back)) +
      sec("Movements" + qm("Movements over a law", LEAGUE_HELP), leaguesHTML(i, s)) +
      (others.length ? sec("Other answers to " + esc((group || "this").toLowerCase()), '<div class="row">' + others.map(x => '<button class="linkish" data-lawopen="' + x[0] + '">' + (x[7] ? "● " : "○ ") + esc(x[1]) + "</button>").join("") + "</div>") : "") +
      '<div class="row">' + act + '<button id="figclose" aria-pressed="true">Close</button></div>' + (why ? '<div class="muted">' + rich(why) + "</div>" : "") + "</div>";
  }

