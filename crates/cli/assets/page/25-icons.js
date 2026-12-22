  // ---------- icons for resources and figures (item 513) ----------
  // Raven, 16 Dec 5:09 PM PT: "a major visual issue we are missing is icons to represent entire
  // resources or stats. much like vic3 or ck3", and "it would free up a lot of visual space, and a
  // tooltip mouseover could explain an ambiguous icon". Thesis: a word names a figure exactly.
  // Counter: the same eight words stand on every screen, and a word takes the room of the figure
  // it names. Synthesis: one small pixel mark a figure, drawn for Strata on an 11 by 11 grid in
  // the manner of the counted figures (22-figures.js), in one ink, with no hue of its own: where
  // the figure has a colour of meaning the mark takes it. The mark stands in place of the word;
  // the word is the heading of the tooltip the mark opens, and its label for a screen reader.
  const ICONS = {
    treasury: ["...XXXXX...", "..X.....X..", ".X..XXX..X.", "X..X...X..X", "X..X......X", "X...XXX...X", "X......X..X", "X..X...X..X", ".X..XXX..X.", "..X.....X..", "...XXXXX..."],   // a coin
    line: ["...........", "........XXX", "........XXX", "........XXX", "....XXX.XXX", "....XXX.XXX", "....XXX.XXX", "XXX.XXX.XXX", "XXX.XXX.XXX", "XXX.XXX.XXX", "XXX.XXX.XXX"],       // the ruling line: bars rising
    "food store": [".....X.....", "....XXX....", ".X..XXX..X.", ".XX..X..XX.", "..XX.X.XX..", ".X.XXXXX.X.", ".XX..X..XX.", "..XX.X.XX..", "...XXXXX...", ".....X.....", ".....X....."],   // an ear of grain
    "total product": ["...........", "XXXXXXXXXXX", "X.........X", "X.XX...XX.X", "X..XX.XX..X", "X...XXX...X", "X..XX.XX..X", "X.XX...XX.X", "X.........X", "XXXXXXXXXXX", ".X.......X."],   // a crate
    "people count": ["....XXX....", "....XXXX...", "....XXX....", "....XXX....", ".....X.....", "..XXXXXXX..", ".X.XXXXX.X.", ".X.XXXXX.X.", "...XXXXX...", "...XX.XX...", "..XXX.XXX.."],   // the counted figure, in its cap
    tools: ["..XXXXXX...", ".XXXXXXXX..", ".XXXXXXXXX.", "..XXXXXX.X.", "....XX.....", "....XX.....", "....XX.....", "....XX.....", "....XX.....", "....XX.....", "....XX....."],      // a hammer
    hunger: ["...........", "...........", "...........", "XXXXXXXXXXX", "X.........X", ".X.......X.", ".X.......X.", "..X.....X..", "...XXXXX...", "...........", "..XXXXXXX.."],     // an empty bowl
    unrest: ["...X.X.X...", "..XXXXXXX..", "..XXXXXXXX.", "..XXXXXXXX.", "..XXXXXXXX.", "..XXXXXXX..", "...XXXXXX..", "....XXXX...", "....XXXX...", "....XXXX...", "....XXXX..."],     // a raised fist
    strain: [".....X.....", "....XXX....", "....X.X....", "...XX.XX...", "...X.X.X...", "..XX.X.XX..", "..X..X..X..", ".XX.....XX.", ".X...X...X.", "XX.......XX", "XXXXXXXXXXX"],     // the contradiction triangle, the one alarm mark
    realm: [".....X.....", "....X.X....", "...X...X...", "..X..X..X..", ".X..X.X..X.", "X..X...X..X", ".X..X.X..X.", "..X..X..X..", "...X...X...", "....X.X....", ".....X....."],      // land inside its border
    war: ["X.........X", "XX.......XX", ".XX.....XX.", "..XX...XX..", "...XX.XX...", "....XXX....", "...XX.XX...", ".XXX...XXX.", "..X.....X..", ".X.X...X.X.", "X.........X"],        // crossed blades
    causes: [".XXXXXXX...", ".XXXXXXXX..", ".XXXXXXX...", ".XXXXXXXX..", ".XXXXXXX...", ".X.........", ".X.........", ".X.........", ".X.........", ".X.........", "XXX........"],     // a banner
    trade: [".....X.....", ".....XX....", ".....XXX...", ".....XXXX..", ".....XXXXX.", ".....X.....", ".....X.....", "XXXXXXXXXXX", ".XXXXXXXXX.", "..XXXXXXX..", "..........."],      // a sail
    // (item 550) the rail's own marks, for the pages no figure stands for
    laws: ["..XXXXXXXX.", ".X.......XX", ".X.......X.", "..XXXXXXXX.", "..X......X.", "..X.XXXX.X.", "..X......X.", "..X.XXXX.X.", "..X......X.", ".XXXXXXXXX.", ".X.......X."],        // a scroll
    hegemony: ["...........", "...XXXXX...", "..X.....X..", ".X..X.X..X.", ".X.......X.", ".X.......X.", "..X.....X..", "...XX.XX...", ".....XX....", "......XX...", "..........."],    // a word spoken
    region: ["...XXXXX...", "..XX...XX..", "..X..X..X..", "..X.XXX.X..", "..X..X..X..", "..XX...XX..", "...XX.XX...", "....XXX....", ".....X.....", "...........", "..XXXXXXX.."],      // a place marked
    legends: ["...........", ".XXXX.XXXX.", "X....X....X", "X.XX.X.XX.X", "X....X....X", "X.XX.X.XX.X", "X....X....X", "X.XX.X.XX.X", "X....X....X", ".XXXXXXXXX.", "..........."],     // an open book
    // item 513, second set (22 Dec): goods, classes and levers. A key carries its kind before a colon, so a good named
    // like a figure (tools) is not confused with it. Grain and tools reuse the figures' marks.
    "good:fuel": [".....X.....", "....XX.....", "....XXX....", "...XXXX.X..", "..XXXXXXX..", "..XXX.XXXX.", ".XXX...XXX.", ".XXX....XX.", ".XXX....XX.", "..XXX..XX..", "...XXXXX..."],   // a flame
    "good:ore": ["...........", "....XXX....", "...XXXXX...", "..XXX.XXXX.", ".XXXXXXXXXX", ".XXXXXXX.XX", "XXX.XXXXXXX", "XXXXXXXXXXX", "XXXXXX.XXX.", ".XXXXXXXX..", "..........."],   // a lump of ore
    "good:cloth": ["...........", "..XX...XX..", ".XXXX.XXXX.", "XXXXXXXXXXX", "XX.XXXXX.XX", "X..XXXXX..X", "...XXXXX...", "...XXXXX...", "...XXXXX...", "...XXXXX...", "...XXXXX..."],   // a shirt
    "good:arms": [".........XX", "........XXX", ".......XXX.", "......XXX..", ".....XXX...", ".X..XXX....", ".XXXXX.....", "..XXX......", ".XXXXX.....", "XX..XX.....", "XX........."],   // a blade
    "good:luxuries": ["...........", "..XXXXXXX..", ".X.X...X.X.", "XXXXXXXXXXX", ".X..X.X..X.", ".X..X.X..X.", "..X.X.X.X..", "..X..X..X..", "...X.X.X...", "....XXX....", ".....X....."],   // a cut stone
    "good:data": ["...........", ".XXXXXXXX..", ".X.......X.", ".X.X.X.X..X", ".X........X", ".X.X...X..X", ".X........X", ".X...X.X..X", ".X........X", ".XXXXXXXXXX", "..........."],   // a punched card
    "class:lords": ["...........", "...........", "X....X....X", "X...XXX...X", "XX..XXX..XX", "XXX.XXX.XXX", "XXXXXXXXXXX", "XXXXXXXXXXX", "...........", "XXXXXXXXXXX", "XXXXXXXXXXX"],   // a crown
    "class:peasants": [".X...X...X.", ".X...X...X.", ".X...X...X.", ".X...X...X.", ".XXXXXXXXX.", "..XXXXXXX..", ".....X.....", ".....X.....", ".....X.....", ".....X.....", ".....X....."],   // a hayfork
    "class:traders": [".....X.....", ".XXXXXXXXX.", ".X...X...X.", ".X...X...X.", "XXX..X..XXX", "X.X..X..X.X", "XXX..X..XXX", ".....X.....", ".....X.....", "...XXXXX...", "..XXXXXXX.."],   // scales
    "class:capital": ["...........", "..XXXXXXX..", "..XXXXXXX..", "..XXXXXXX..", "..XXXXXXX..", "..XXXXXXX..", "...........", "..XXXXXXX..", "XXXXXXXXXXX", "XXXXXXXXXXX", "..........."],   // a top hat
    "class:petty owners": [".XXXXXXXXX.", "XXXXXXXXXXX", "X.XX.X.XX.X", "XX..XXX..XX", "...........", ".XXXXXXXXX.", ".X..X....X.", ".X..X.XX.X.", ".X..X.XX.X.", ".X..X....X.", ".XXXXXXXXX."],   // a stall
    "class:proletariat": ["....XXX....", ".XX.XXX.XX.", ".XXXXXXXXX.", "..XXX.XXX..", "XXX.....XXX", "XXX.....XXX", "XXX.....XXX", "..XXX.XXX..", ".XXXXXXXXX.", ".XX.XXX.XX.", "....XXX...."],   // a cog
    "class:unwaged": [".....X.....", "....XXX....", "...XXXXX...", "..XXXXXXX..", ".XXXXXXXXX.", "XXXXXXXXXXX", ".XX.....XX.", ".XX.XXX.XX.", ".XX.X.X.XX.", ".XX.X.X.XX.", ".XX.X.X.XX."],   // the hearth: work done at home, unpaid
    "class:commoners": ["....XXX....", "....XXX....", "....XXX....", ".XX.....XX.", ".XX.XXX.XX.", "...XXXXX...", "XXXXXXXXXXX", "XXXXXXXXXXX", "XXX.XXX.XXX", "XXX.XXX.XXX", "..........."],   // heads together
    "class:cadre": [".....X.....", ".....X.....", "....XXX....", "XXXXXXXXXXX", ".XXXXXXXXX.", "..XXXXXXX..", "..XXXXXXX..", ".XXXX.XXXX.", ".XXX...XXX.", "XX.......XX", "X.........X"],   // a star
    "class:landlords": ["...XXXXX...", "..XX...XX..", "..X.....X..", "..XX...XX..", "...XXXXX...", ".....X.....", ".....X.....", ".....XXX...", ".....X.....", ".....XXX...", ".....XXX..."],   // a key
    "lever:Tribute": ["...XXXXX...", "....XXX....", "...XXXXX...", "..X.....X..", ".X.......X.", "X....X....X", "X...XXX...X", "X....X....X", "X.........X", ".X.......X.", "..XXXXXXX.."],   // a purse
    "lever:Retainers": ["XXXXXXXXXXX", "X....X....X", "X....X....X", "X....X....X", "XXXXXXXXXXX", "X....X....X", ".X...X...X.", ".X...X...X.", "..X..X..X..", "...X.X.X...", "....XXX...."],   // a shield
    "lever:Relief": ["...........", "..XXXXXXX..", ".XXXXXXXXX.", "XXX.XX.XX.X", "XX.XX.XX.XX", "XXXXXXXXXXX", "XXXXXXXXXXX", "XXXXXXXXXXX", "XXXXXXXXXXX", ".XXXXXXXXX.", "..........."],   // a loaf
    "lever:Wage pressure": [".....X.....", ".....X.....", ".....X.....", ".X...X...X.", "..X..X..X..", "...X.X.X...", "....XXX....", ".....X.....", "...........", ".XXXXXXXXX.", ".XXXXXXXXX."],   // pressed down
    "lever:Reinvestment": ["...XXXXX...", "..X.....X..", ".X.......X.", ".X.........", ".X.....X...", ".X.....XX..", ".X..XXXXXX.", ".X.....XX..", "..X....X...", "...XXXXX...", "..........."],   // back into the round
    "lever:Security": ["...........", "...........", "...XXXXX...", ".XX.....XX.", "X...XXX...X", "X..XXXXX..X", "X...XXX...X", ".XX.....XX.", "...XXXXX...", "...........", "..........."],   // an eye
    "lever:Quotas": ["...XXXXX...", "..X.....X..", ".X..XXX..X.", "X..X...X..X", "X.X..X..X.X", "X.X.XXX.X.X", "X.X..X..X.X", "X..X...X..X", ".X..XXX..X.", "..X.....X..", "...XXXXX..."],   // a mark to hit
    "lever:Investment": ["...........", ".XXX...XXX.", "XXXXX.XXXXX", "XXXXX.XXXXX", ".XXXXXXXXX.", "...XXXXX...", ".....X.....", ".....X.....", ".....X.....", "..XXXXXXX..", ".XXXXXXXXX."],   // a seedling
    "lever:Plan investment": ["..X.....X..", "XXXXXXXXXXX", "XXXXXXXXXXX", "X.........X", "X.XX.XX.X.X", "X.........X", "X.XX.XX.X.X", "X.........X", "X.XX.XX...X", "X.........X", "XXXXXXXXXXX"],   // the plan's calendar
    "lever:Working hours": ["...XXXXX...", "..X.....X..", ".X...X...X.", "X....X....X", "X....X....X", "X....XXX..X", "X.........X", "X.........X", ".X.......X.", "..X.....X..", "...XXXXX..."],   // a clock
    "lever:Equality": ["...........", "...........", ".XXXXXXXXX.", ".XXXXXXXXX.", "...........", "...........", "...........", ".XXXXXXXXX.", ".XXXXXXXXX.", "...........", "..........."],   // equal shares
    "lever:Take": ["...XXXX....", "..X....X...", ".X.....X...", "X......X...", "X......XXXX", "X.........X", "X.........X", "X.........X", ".X.......X.", "..X.....X..", "...XXXXX..."],   // a share cut out
    "lever:Pace of work": ["XXXXXXXXXXX", ".X.......X.", ".X.XXXXX.X.", "..X.XXX.X..", "...X.X.X...", "....X.X....", "...X...X...", "..X..X..X..", ".X..XXX..X.", ".X.XXXXX.X.", "XXXXXXXXXXX"],   // a sandglass
    // third set (22 Dec): the questions the laws answer, and the buildings
    "law:The working day": [".....X.....", ".X...X...X.", "..X.....X..", "....XXX....", "...XXXXX...", "XX.XXXXX.XX", "...XXXXX...", "...........", "XXXXXXXXXXX", "...........", "..XXXXXXX.."],   // the sun over the day's line
    "law:Association": ["...........", "..XXXX.....", ".X....X....", "X..XXXXXX..", "X.X...X..X.", "X.X...X..X.", ".XX...X..X.", "..XXXXX..X.", "....X....X.", ".....XXXX..", "..........."],   // two links joined
    "law:The vote": ["....XXXX...", "....X..X...", "....X..X...", "....X..X...", "XXX.X..X.XX", "X...XXXX..X", "X.........X", "X.........X", "X.........X", "X.........X", "XXXXXXXXXXX"],   // a slip into the box
    "law:Schooling": ["........XX.", ".......XXXX", "......XXXX.", ".....XXXX..", "....XXXX...", "...XXXX....", "..XXXX.....", ".X.XX......", ".X.X.......", "XXX........", "XX........."],   // a pencil
    "law:Who may own": ["XXXXXXXX...", "X.......X..", "X.XXXXX..X.", "X........X.", "X.XXXXX..X.", "X........X.", "X.XXX....X.", "X.....XXX..", "X....XXXXX.", "XXXXXXXXXX.", "......XXX.."],   // a deed under seal
    "law:Trade policy": ["...........", "XX.........", "XX.........", "XXXXXXXXXXX", "XX.XX.XX.XX", "XXXXXXXXXXX", "XX.........", "XX.........", "XX.........", "XX.........", "XX........."],   // a customs bar
    "law:Movement of people": ["...........", "......X....", ".......X...", "XXXXXXXXX..", ".......X...", "...X..X....", "..X........", ".XXXXXXXXX.", "..X........", "...X.......", "..........."],   // going and coming
    "law:The press": ["XXXXXXXXX..", "X.......X..", "X.XXXXX.XX.", "X.......X.X", "X.XX.XX.X.X", "X.XX.XX.X.X", "X.......X.X", "X.XXXXX.X.X", "X.......X.X", "XXXXXXXXXXX", "..........."],   // a printed sheet
    "law:Faith and the state": [".....X.....", "....XXX....", "..XXXXXXX..", "XXXXXXXXXXX", "...........", ".XX.XXX.XX.", ".XX.XXX.XX.", ".XX.XXX.XX.", ".XX.XXX.XX.", "...........", "XXXXXXXXXXX"],   // a temple
    "law:The land": ["...........", ".X...X...X.", ".X...X...X.", "XXXXXXXXXXX", ".X...X...X.", ".X...X...X.", "XXXXXXXXXXX", ".X...X...X.", ".X...X...X.", "...........", "XXXXXXXXXXX"],   // fenced fields
    "works:Farm": [".....X.....", "....XXX....", "...XXXXX...", "..XXXXXXX..", ".XXXXXXXXX.", ".X.......X.", ".X.XXXXX.X.", ".X.XX.XX.X.", ".X.X.X.X.X.", ".X.XX.XX.X.", ".XXXXXXXXX."],   // a barn
    "works:Fuel works": [".....X.....", "....X.X....", "....XXX....", "...X.X.X...", "...XX.XX...", "..X.X.X.X..", "..XX.X.XX..", ".X..X.X..X.", ".XXX.X.XXX.", "X...X.X...X", "XXXXXXXXXXX"],   // a derrick
    "works:Mine": ["..XXXXXXX..", ".XX.....XX.", "X....X....X", ".....X.....", ".....X.....", ".....X.....", ".....X.....", ".....X.....", ".....X.....", ".....X.....", ".....X....."],   // a pick
    "works:Weaving mill": [".XXXXXXXXX.", ".XXXXXXXXX.", "...XXXXX...", "..X.X.X.X..", "..XX.X.XX..", "..X.X.X.X..", "..XX.X.XX..", "..X.X.X.X..", "...XXXXX...", ".XXXXXXXXX.", ".XXXXXXXXX."],   // a spool
    "works:Forge": ["...........", "...........", "XXXXXXXXX..", ".XXXXXXXXXX", "..XXXXXXXX.", "....XXXX...", "....XXXX...", "....XXXX...", "...XXXXXX..", "..XXXXXXXX.", "..XXXXXXXX."],   // an anvil
    "works:Arsenal": [".....X.....", "....XXX....", "...XXXXX...", "...XXXXX...", "...XXXXX...", "...........", "...XXXXX...", "...XXXXX...", "...XXXXX...", "...XXXXX...", "..XXXXXXX.."],   // a shell
    "works:Atelier": ["...........", "...XXXXX...", "..X.....X..", ".X..X.X..X.", "X.........X", "X..X....XXX", "X......X...", "X..X...X...", ".X......XX.", "..X......X.", "...XXXXXX.."],   // a palette
    "works:Archive": ["XXXXXXXXXXX", "X.........X", "X...XXX...X", "X.........X", "XXXXXXXXXXX", "X.........X", "X...XXX...X", "X.........X", "XXXXXXXXXXX", "X.........X", "X.........X"],   // drawers
    "works:Granary": ["....XXX....", "..XXXXXXX..", ".XXXXXXXXX.", ".X.......X.", ".X.......X.", ".X.XXXXX.X.", ".X.......X.", ".X.XXXXX.X.", ".X.......X.", ".X.......X.", ".XXXXXXXXX."],   // a storehouse
    "works:Road": ["....X.X....", "....X.X....", "...X...X...", "...X.X.X...", "...X...X...", "..X..X..X..", "..X.....X..", "..X..X..X..", ".X.......X.", ".X...X...X.", "X.........X"],   // a road running off
    "works:Port": ["....XXX....", "....X.X....", "....XXX....", ".....X.....", "..XXXXXXX..", ".....X.....", ".....X.....", "X....X....X", "XX...X...XX", ".XX..X..XX.", "..XXXXXXX.."],   // an anchor
    "works:Workshop quarter": ["...........", "XXXXXXXXXX.", "X........XX", "X.X.X.X.X.X", "XX.X.X.X.XX", ".XXXXXXXXXX", "........XX.", "........XX.", "........XX.", "........XX.", "..........."],   // a saw
    "works:School": [".....X.....", "....XXX....", "...XXXXX...", "...XXXXX...", "..XXXXXXX..", "..XXXXXXX..", "..XXXXXXX..", ".XXXXXXXXX.", "XXXXXXXXXXX", ".....X.....", "....XXX...."],   // a bell
    "works:Fort": ["XX.XX.XX.XX", "XX.XX.XX.XX", "XXXXXXXXXXX", ".XXXXXXXXX.", ".XXXXXXXXX.", ".XXX...XXX.", ".XXX...XXX.", ".XXXXXXXXX.", ".XXX...XXX.", ".XXX...XXX.", "XXXX...XXXX"],   // a keep
    "works:Waterworks": [".....X.....", ".....X.....", "....XXX....", "....XXX....", "...XXXXX...", "..XXXXXXX..", ".XX.XXXXXX.", ".X.XXXXXXX.", ".X.XXXXXXX.", "..XXXXXXX..", "...XXXXX..."],   // a drop
  };
  ICONS["good:grain"] = ICONS["food store"]; ICONS["good:tools"] = ICONS.tools;
  const ICON_D = {};
  // a mark as inline SVG; `name` is what a screen reader says (left out where a word stands beside it)
  function icon(key, name) {
    const rows = ICONS[key]; if (!rows) return "";
    let d = ICON_D[key];
    if (!d) { d = ""; rows.forEach((r, y) => { for (let x = 0; x < r.length;) { if (r[x] !== "X") { x++; continue; } let e = x; while (e < r.length && r[e] === "X") e++; d += "M" + x + " " + y + "h" + (e - x) + "v1h-" + (e - x) + "z"; x = e; } }); ICON_D[key] = d; }
    return '<svg class="ic" data-ic="' + key + '" viewBox="0 0 11 11" shape-rendering="crispEdges"' + (name ? ' role="img" aria-label="' + esc(name) + '"' : ' aria-hidden="true"') + '><path d="' + d + '"/></svg>';
  }
  // a mark that opens its figure's tooltip, where the word used to
  const iconTT = (key, name, ic) => '<span class="tt ikon" data-t="' + key + '" tabindex="0">' + icon(ic || key, name) + "</span>";
  // marks by what the engine calls a thing; "" where none is drawn, so a caller can fall back to
  // the word. `name` is said by a screen reader: leave it out where the word stands beside the mark.
  const goodIcon = (g, name) => { const nm = typeof g === "number" ? (world.goods || [])[g] : g; return nm ? icon("good:" + String(nm).toLowerCase(), name) : ""; };
  const classIcon = (c, name) => { const nm = typeof c === "number" ? CLASSES[c] : c; return nm ? icon("class:" + nm, name) : ""; };
  const leverIcon = (lev, name) => icon("lever:" + lev, name);
  const lawIcon = (group, name) => icon("law:" + group, name);      // by the question a law answers (a law's group)
  const worksIcon = (b, name) => icon("works:" + b, name);         // by a building's name
  // ---------- what a good is made from and what it goes into (item 525) ----------
  // The first comment on the itch page asked what each product takes and feeds. Thesis: a
  // recipe book, as Victoria 3's production methods have. Counter: Strata's economy has few
  // recipes; most goods come of hands and land, and only the forges eat other goods
  // (goods.rs: tools and arms draw ore and fuel), while what a good goes into is mostly who
  // buys it. Synthesis: say exactly that, one line each way in the good's own tooltip and one
  // small row of marks on the market's table. No rates are quoted but the methods' own, which
  // the engine hands the page (world.methodK), so the words cannot drift from the engine.
  const GOOD_CHAIN = {
    grain: { from: [], of: "hands and the land, and most of it at harvest", into: [], to: "every household, before anything else" },
    fuel: { from: [], of: "hands and the land", into: ["tools", "arms"], to: "every home for warmth, powered works, the state and armies in the field" },
    ore: { from: [], of: "hands, where the ground is rich", into: ["tools", "arms"], to: "new plant and armies in the field" },
    cloth: { from: [], of: "hands and the land", into: [], to: "every household, after food and warmth" },
    tools: { from: ["ore", "fuel"], of: "", into: [], to: "every works run with tools or powered, and new plant" },
    arms: { from: ["ore", "fuel"], of: "", into: [], to: "the state's stores and the call-up" },
    luxuries: { from: [], of: "hands alone", into: [], to: "whoever has money left after needs" },
    data: { from: [], of: "hands alone", into: [], to: "the state" },
  };
  const chainGood = n => '<span class="cg">' + icon("good:" + n) + tt("good:" + n, n) + "</span>";
  // the two lines for a good's tooltip
  function chainHTML(key) {
    const n = String(key).slice(5), c = key.indexOf("good:") === 0 && GOOD_CHAIN[n]; if (!c) return "";
    const K = world.methodK, draws = K && K[1] && K[2] ? '<div class="chnote">Housed in a works, any trade also draws tools when run ' + esc(K[1][0].toLowerCase()) + " (<b>" + K[1][2] + "</b> a unit made), and tools and fuel when " + esc(K[2][0].toLowerCase()) + " (<b>" + K[2][2] + "</b> and <b>" + K[2][3] + "</b>).</div>" : "";
    const line = (label, goods, words) => '<div class="chrow"><span class="chk">' + label + "</span><span>" + goods.map(chainGood).join(" ") + (goods.length && words ? ", " : "") + esc(words) + "</span></div>";
    return '<div class="chain" data-chain="' + esc(n) + '">' + line("Made from", c.from, c.of || "") + line("Goes into", c.into, c.to) + (n === "tools" || n === "fuel" ? draws : "") + "</div>";
  }
  // the same as one small row of marks: what it eats, itself, what eats it. "" where a good
  // neither eats nor feeds another good.
  function chainMarks(g) {
    const n = typeof g === "number" ? (world.goods || [])[g] : g, c = GOOD_CHAIN[n]; if (!c || !(c.from.length + c.into.length)) return "";
    const say = (c.from.length ? "made from " + c.from.join(" and ") : "") + (c.from.length && c.into.length ? "; " : "") + (c.into.length ? "goes into " + c.into.join(" and ") : "");
    return '<span class="chmarks" role="img" aria-label="' + esc(say) + '" title="' + esc(n + ": " + say) + '">' + c.from.map(x => icon("good:" + x)).join("") + (c.from.length ? '<i>▸</i>' : "") + icon("good:" + n) + (c.into.length ? '<i>▸</i>' : "") + c.into.map(x => icon("good:" + x)).join("") + "</span>";
  }
  // for the page test (tools/page/icons.js)
  window.strataIcons = { icon, goodIcon, classIcon, leverIcon, lawIcon, worksIcon, chainHTML, chainMarks, chain: () => GOOD_CHAIN, marks: () => ICONS, goods: () => world.goods || [], classes: () => CLASSES, levers: () => Object.keys(STEPS) };
