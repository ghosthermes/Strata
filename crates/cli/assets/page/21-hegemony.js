  // ---------- the superstructure, slice 1 (item 429): the hegemony read ----------
  // Thesis (Victoria 3, Crusader Kings 3): legitimacy is one figure in the corner. Counter
  // (Gramsci): rule is consent armoured by coercion, and a single figure hides whose consent is
  // missing and over which laws. Synthesis: badges first (hegemony, the hour, an organic
  // crisis), then one bar per class showing how much of its reading goes through the ruling
  // creed and how far its own creed agrees on the laws in force, then the laws' fit and
  // compliance. Nothing here acts yet (slice 2): the page only lets the player see it. Read once
  // a year (rule 388: an open page holds still).
  const HEG = { key: "", all: [], one: {} };
  function hegAll() {
    if (!F) return [];
    const key = F.y + "|" + (F.seat ? F.seat.polity : -1);
    if (key !== HEG.key) { HEG.key = key; HEG.one = {}; X.hegemony_json(-1); const j = JSON.parse(outText()); HEG.all = Array.isArray(j) ? j : []; }
    return HEG.all;
  }
  function hegOf(r) {
    hegAll();
    if (!(r in HEG.one)) { X.hegemony_json(r); HEG.one[r] = JSON.parse(outText()); }
    return HEG.one[r];
  }
  const HOUR = [["settled", "green", "The base is not fettered and no crisis is in sight: ideas mostly reproduce what is."], ["stirring", "yellow", "The forces strain against the relations, or a crisis is past halfway: ideas begin to count."], ["open", "red", "The forces are fettered or a crisis is at the brink: what people read now can decide which order comes next."]];
  const hegCol = h => h >= 0.6 ? "green" : h >= ORGANIC_H ? "yellow" : "red";
  const ORGANIC_H = 0.35;
  // the map's Hegemony view: each seat stained in the colour of the order its ruled read
  // toward, as strongly as they withhold consent; red where the old cannot rule and the new
  // cannot be born
  function hegStain(r) {
    const h = hegAll()[r];
    if (!h || h[1] === null) return [C("faint"), 0.06];
    if (h[4]) return [C("red"), 0.95];
    return [h[6] !== null ? MODE_COL[h[6]] : MODE_COL[F.r[r][0]], Math.min(1, 0.06 + 1.1 * (1 - h[0]))];
  }
  function hegemonyHTML(r) {
    const j = r >= 0 && F.r[r] ? hegOf(r) : null; if (!j || j.ruling === null) return "";
    const hr = HOUR[j.band], rul = creedName(j.ruling);
    const why = j.fetter >= j.risk ? (j.fetter > 0.005 ? "forces left idle by the relations, " + pct(j.fetter) + " of the limit" : "") : "a crisis " + pct(j.risk) + " of the way from halfway to breaking";
    let h = "<div><h3>Hegemony of " + esc(world.regions[r].name) + qm("Hegemony", "Consent over everyone outside the ruling class, by people. A class reads its world partly through the ruling creed (more, the less clearly it sees who rules it) and partly through its own; how far its own creed agrees with the ruling one on the laws in force is how far that part consents. Under " + Math.round(ORGANIC_H * 100) + "% with no rival creed holding half the ruled is an organic crisis. Shown only for now: it does not yet change collection, the cost of force or how laws are obeyed.") + "</h3>";
    h += '<div class="badges">' + badge("hegemony " + pct(j.h), hegCol(j.h), "Consent of the ruled to " + rul + ", by people") +
      badge("the hour: " + hr[0], hr[1], hr[2] + (why ? " Raised by " + why + "." : "")) +
      (j.organic ? badge("organic crisis", "red", "Hegemony under " + Math.round(ORGANIC_H * 100) + "% and no rival creed holds the reading of half the ruled: the old cannot rule and the new cannot be born") : "") +
      (j.rc !== null ? badge(creedName(j.rc) + " reads for " + pct(j.rival), "aqua", "The largest share of the ruled reading the world through a creed other than the ruling one") : "") + "</div>";
    h += '<div class="consent">' + j.classes.slice().sort((a, b) => b[1] - a[1]).map(c => {
      const [k, share, own, agree, consent, creed, against] = c, through = 1 - own, ok = own * agree, no = own * (1 - agree);
      const lawNames = against.map(l => (j.laws.find(x => x[0] === l) || [, , , ""])[3]).filter(Boolean);
      const tip = creed === j.ruling ? cap1(CLASSES[k]) + " hold the ruling creed: full consent" : "Reads " + pct(through) + " through " + rul + " and " + pct(own) + " through " + creedName(creed) + ", which agrees on the laws in force " + pct(agree) + (lawNames.length ? ". Apart on " + lawNames.join(", ") : "");
      return '<div class="strow" title="' + esc(tip) + '"><span>' + esc(cap1(CLASSES[k])) + " <small>" + (share < 0.005 ? "under 1%" : pct(share)) + "</small></span><b>" + pct(consent) + '</b><span class="lean" style="flex:1">' +
        (creed === j.ruling ? '<i style="flex:1;background:var(--class-0)"></i>' : '<i style="flex:' + through.toFixed(3) + ';background:var(--class-0)"></i><i style="flex:' + ok.toFixed(3) + ';background:var(--class-1)"></i><i style="flex:' + no.toFixed(3) + ';background:var(--class-3)"></i>') + "</span></div>";
    }).join("") + "</div>";
    if (j.laws.length) h += "<small>" + rich("Laws in force, how far the balance of class forces backs each, and how far it would be obeyed: ") + "</small>" + j.laws.map(l => '<div class="strow"><span>' + esc(l[3]) + "</span><b>" + pct(l[2]) + "</b><span>" + tt("compliance", "compliance") + " · fit " + pct(l[1]) + "</span></div>").join("");
    return h + "</div>";
  }
  // ?bench: the read as the page holds it, for tools/page/hegemony.js
  if (BENCH) BENCH.hegemony = r => { if (r === undefined) r = F.seat ? F.seat.region : 0; const all = hegAll(), j = hegOf(r); return { r, all: all.length, j, html: hegemonyHTML(r), stain: hegStain(r) }; };
