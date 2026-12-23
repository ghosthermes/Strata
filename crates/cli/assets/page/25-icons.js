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
  // ---------- plates: marks with depth (item 725) ----------
  // Raven, 22 Dec, on the Build page's tiles beside Victoria 3's: "the buildings buttons look a
  // little bare", and "i'd like you to aesthetically incorporate the depth and salience of the
  // vic3 icons". Thesis: the one-ink marks are Strata's hand, and colour is kept for data.
  // Counter: a building is a thing in the world, not a figure; a flat glyph on a button gives
  // the eye nothing to land on, and fifteen of them in one ink read as one grey row. Synthesis:
  // the one-ink marks stay wherever a mark stands in a line of text or beside a figure; a thing
  // that is a button's whole face gets a plate: the same pixel hand on a 15 by 15 grid, drawn in
  // its materials (brick, timber, stone, iron), lit from the upper left, edged in the dark, and
  // seated on a framed ground tinted by its kind. Nothing is a picture file and no colour is
  // written here: every material and ground is mixed from the theme's own palette, so a plate
  // changes with the pack. Light comes of the drawing, not of a table: a cell open to the top
  // or left is lit, one open to the bottom or right is in shade.
  const MATTER = { bone: "var(--fg)", stone: "color-mix(in srgb, var(--dim) 72%, var(--blue))", brick: "var(--red)", wood: "color-mix(in srgb, var(--orange) 58%, var(--bg))", wood2: "color-mix(in srgb, var(--orange) 36%, var(--bg))", gold: "var(--yellow)", fire: "var(--orange)", coal: "color-mix(in srgb, var(--gray) 50%, var(--deep))", metal: "color-mix(in srgb, var(--blue) 42%, var(--gray))", water: "var(--blue)", leaf: "var(--growth)", plum: "var(--purple)" };
  const TONE = [c => "color-mix(in srgb, " + c + " 70%, #fff)", c => c, c => "color-mix(in srgb, " + c + " 58%, #000)"];
  // [materials of X, A and B, the ground's tint (leaf: of the land, plum: manufacture, sea: the realm's works), the drawing]. W is a dark opening.
  const PLATES = {
    "Farm": [{X: "bone", A: "brick", B: "gold"}, "leaf", ["...............", ".......X.......", ".....XXXXX.....", "...XXXXXXXXX...", "..XXXXXXXXXXX..", "..AAAAAAAAAAA..", "..AAAAXXXAAAA..", "..AAAAXWXAAAA..", "..AAAAAAAAAAA..", "..AAXXXXXXXAA..", "..AAXWWXWWXAA..", "BBAAXWWXWWXAA..", "BBBAXWWXWWXAABB", "BBBAXWWXWWXABBB", "..............."]],
    "Fuel works": [{X: "wood", A: "fire", B: "coal"}, "leaf", [".......A.......", "......AAA......", ".......A.......", "......XXX......", "......X.X......", ".....XXXXX.....", ".....X.X.X.....", "....XXXXXXX....", "....X..X..X....", "...XXXXXXXXX...", "...X...X...X...", "..XXXXXXXXXXX..", "..X....X....X..", ".BBBBBBBBBBBBB.", "..............."]],
    "Mine": [{X: "stone", A: "wood", B: "metal"}, "leaf", ["...............", ".......X.......", "......XXX......", ".....XXXXX.....", "....XXXXXXX..X.", "...XXXXXXXXXXXX", "..XXXXXXXXXXXXX", ".XXXXAAAAAXXXXX", ".XXXXAWWWAXXXXX", "XXXXXAWWWAXXXXX", "XXXXXAWWWAXXXXX", "XXXXXAWWWAXXXXX", "......BBB......", ".....BBBBB.....", "......W.W......"]],
    "Weaving mill": [{X: "bone", A: "brick", B: "gold"}, "plum", ["............X..", "............X..", "...X...X....X..", "..XX..XX..XXX..", ".XXX.XXX.XXXX..", "XXXXXXXXXXXXXX.", "AAAAAAAAAAAAAA.", "ABBABBABBABBAA.", "ABBABBABBABBAA.", "AAAAAAAAAAAAAA.", "ABBABBAWWABBAA.", "ABBABBAWWABBAA.", "AAAAAAAWWAAAAA.", "...............", "..............."]],
    "Forge": [{X: "metal", A: "fire", B: "wood"}, "plum", ["...............", "..A.......A....", "....A...A......", "......A........", "XXXXXXXXXXX....", ".XXXXXXXXXXXXX.", "..XXXXXXXXXXX..", "....XXXXXXX....", ".....XXXXX.....", ".....XXXXX.....", "....XXXXXXX....", "...XXXXXXXXX...", "..BBBBBBBBBBB..", "..BBBBBBBBBBB..", "..............."]],
    "Arsenal": [{X: "metal", A: "wood", B: "coal"}, "plum", ["...............", "...............", "...........XXX.", ".........XXXXXX", ".......XXXXXXX.", ".....XXXXXXXX..", "...XXXXXXXXX...", "..XXXXXXXXA....", ".XXXXXAAAAAA...", ".XXXXAAWAWAA...", "..XXAAWAAAWAA..", "....AAAAWAAAABB", "....AAWAAAWABBB", ".....AAWAWAABBB", "......AAAAA.BB."]],
    "Atelier": [{X: "gold", A: "plum", B: "bone"}, "plum", ["...............", "....XXXXXXX....", ".....XXXXX.....", "......XXX......", ".....XXXXX.....", "...XXXXXXXXX...", "..XXXXXXXXXXX..", "..AAAAAAAAAAA..", "..XXAXXAXXAXX..", "..AAAAAAAAAAA..", "..XXXXXXXXXXX..", "...XXXXXXXXX...", "....XXXXXXX....", ".....XXXXX.....", "....XXXXXXX...."]],
    "Archive": [{X: "wood", A: "wood2", B: "bone"}, "plum", ["...............", ".XXXXXXXXXXXXX.", ".XAAAAAAAAAAAX.", ".XABBBAAABBBAX.", ".XAAAWAAAAWAAX.", ".XXXXXXXXXXXXX.", ".XAAAAAAAAAAAX.", ".XABBBAAABBBAX.", ".XAAAWAAAAWAAX.", ".XXXXXXXXXXXXX.", ".XAAAAAAAAAAAX.", ".XABBBAAABBBAX.", ".XAAAWAAAAWAAX.", ".XXXXXXXXXXXXX.", ".XX.........XX."]],
    "Granary": [{X: "bone", A: "brick", B: "gold"}, "sea", [".......A.......", "......AAA......", "....AAAAAAA....", "..AAAAAAAAAAA..", ".AAAAAAAAAAAAA.", "...XXXXXXXXX...", "...XXXXXXXXX...", "...XXXXWXXXX...", "...XXXXXXXXX...", "...XXXXXXXXX...", "...XXXWWWXXX...", "...XXXWWWXXX.B.", ".BBXXXWWWXXXBBB", "BBBBXXWWWXXBBBB", "..............."]],
    "Road": [{X: "stone", A: "leaf", B: "bone"}, "sea", ["...............", "...............", "...............", "AAAAA.XXX.AAAAA", "AAAAA.XBX.AAAAA", "AAAA.XXXXX.AAAA", "AAAA.XXBXX.AAAA", "AAA.XXXXXXX.AAA", "AAA.XXXBXXX.AAA", "AA.XXXXXXXXX.AA", "AA.XXXXBXXXX.AA", "A.XXXXXBXXXXX.A", "A.XXXXXXXXXXX.A", ".XXXXXXBXXXXXX.", ".XXXXXXBXXXXXX."]],
    "Port": [{X: "metal", A: "water", B: "bone"}, "sea", ["......XXX......", ".....XX.XX.....", "......XXX......", ".......X.......", "....XXXXXXX....", ".......X.......", ".......X.......", ".X.....X.....X.", "XXX....X....XXX", ".XX....X....XX.", "..XX...X...XX..", "AAAXXXXXXXXXAAA", ".AAAAXXXXXAAAA.", "AAA.AAAAAAA.AAA", "..............."]],
    "Workshop quarter": [{X: "brick", A: "bone", B: "wood"}, "sea", ["...............", "..........XX...", "...X......XX...", "..XXX....XXXX..", ".XXXXX..XXXXXX.", "XXXXXXXXXXXXXXX", ".AAAAAAAAAAAAA.", ".AWWAAAAAAWWWA.", ".AWWAAAAAAWWWA.", ".AAAAAAAAAAAAA.", ".AAAABBBBAAAAA.", ".AWWABWWBAAWWA.", ".AWWABWWBAAWWA.", ".AAAABWWBAAAAA.", "..............."]],
    "School": [{X: "bone", A: "brick", B: "gold"}, "sea", [".......A.......", "......AAA......", "......XBX......", "......XBX......", "...AAAAAAAAA...", "..AAAAAAAAAAA..", ".AAAAAAAAAAAAA.", ".XXXXXXXXXXXXX.", ".XWWXXWWWXXWWX.", ".XWWXXWWWXXWWX.", ".XXXXXXXXXXXXX.", ".XXXXXWWWXXXXX.", ".XWWXXWWWXXWWX.", ".XXXXXWWWXXXXX.", "..............."]],
    "Fort": [{X: "stone", A: "brick", B: "wood"}, "sea", [".......BAAA....", ".......BAAA....", ".......B.......", "XX.XX.XXX.XX.XX", "XX.XX.XXX.XX.XX", "XXXXXXXXXXXXXXX", ".XXXXXXXXXXXXX.", ".XXXWXXXXXWXXX.", ".XXXWXXXXXWXXX.", ".XXXXXXXXXXXXX.", ".XXXXXWWWXXXXX.", ".XXXXWWWWWXXXX.", ".XXXXWWWWWXXXX.", "XXXXXWWWWWXXXXX", "..............."]],
    "Waterworks": [{X: "stone", A: "water", B: "bone"}, "sea", ["...............", "......XXX......", ".....XXXXX.....", "....XXXXXXX....", "....XXAAAXX....", "....XXAAAXX....", "....XXXAXXX....", ".......A.......", "..XXXXXAXXXXX..", ".XXAAAAAAAAAXX.", ".XXAAAAAAAAAXX.", ".XXXAAAAAAAXXX.", "..XXXXXXXXXXX..", "....XXXXXXX....", "...XXXXXXXXX..."]],
    // the goods and the classes (Raven's card, 22 Dec: "Yes, goods and classes next")
    "good:grain": [{X: "gold", A: "brick", B: "leaf"}, "leaf", ["..X....X....X..", ".XXX..XXX..XXX.", ".XXX..XXX..XXX.", "..XXX.XXX.XXX..", "..XXX.XXX.XXX..", "...XXXXXXXXX...", "...XXXXXXXXX...", "....XXXXXXX....", "....AAAAAAA....", "....AAAAAAA....", "....XXXXXXX....", "...XXXXXXXXX...", "..XXXXXXXXXXX..", "..XX.XXXXX.XX..", "..............."]],
    "good:fuel": [{X: "wood", A: "fire", B: "gold"}, "leaf", [".......A.......", "......AA.......", "......AAA..A...", ".....AABAA.A...", "....AABBAAAA...", "....AABBBAAA...", "....AABBBBAA...", ".....ABBBBA....", "..XX..ABBA..XX.", ".XXXXX....XXXXX", "..XXXXXXXXXXXX.", "....XXXXXXX....", "..XXXXXXXXXXX..", ".XXXXX....XXXXX", "..XX........XX."]],
    "good:ore": [{X: "stone", A: "gold", B: "metal"}, "plum", ["...............", "......XXXX.....", "....XXXXXXX....", "...XXXAXXXXX...", "..XXXXAAXXXXXX.", "..XXXXXXXXBXXX.", ".XXXXXXXXBBXXXX", ".XXAXXXXXXXXXXX", "XXXAAXXXXXXXAXX", "XXXXXXXBXXXAAXX", "XXXXXXBBXXXXXXX", ".XXXXXXXXXXXXX.", "..XXXXXXXXXXX..", "...............", "..............."]],
    "good:cloth": [{X: "plum", A: "bone", B: "gold"}, "leaf", ["...............", "..XXXXXXXXXX...", ".XXXXXXXXXXXX..", ".XAAXXXXXXXXXX.", ".XAAXXXXXXXXXX.", ".XXXXXXXXXXXXX.", ".XBBBBBBBBBBBX.", ".XXXXXXXXXXXXX.", ".XXXXXXXXXXXXXX", ".XAAXXXXXXXXXXX", ".XAAXXXXXXXXXXX", ".XXXXXXXXXXXXXX", "..XXXXXXXXXXXXX", "...XXXXXXXXXXX.", "..............."]],
    "good:tools": [{X: "metal", A: "wood", B: "bone"}, "plum", ["...............", "..XXXXXXXXX....", ".XXXXXXXXXXX...", ".XXXXXXXXXXXX..", ".XXXXXXXXXXXX..", "..XXXXAAXXXXX..", "......AA...XX..", "......AA.......", "......AA.......", "......AA.......", "......AA.......", "......AA.......", "......AA.......", ".....AAAA......", "..............."]],
    "good:arms": [{X: "metal", A: "gold", B: "wood"}, "sea", [".............X.", "............XXX", "...........XXX.", "..........XXX..", ".........XXX...", "........XXX....", ".......XXX.....", "..A...XXX......", "..AA.XXX.......", "...AAXX........", "....AAA........", "...BBAAA.......", "..BBB..AA......", ".BBB...........", ".AA............"]],
    "good:luxuries": [{X: "water", A: "gold", B: "bone"}, "sea", ["...............", "....XXXXXXX....", "...XXBXXXXXX...", "..XXBXXXXXXXX..", ".XXXXXXXXXXXXX.", "..XXXXXXXXXXX..", "...XXXXXXXXX...", "....XXXXXXX....", "....AXXXXXA....", "...AA.XXX.AA...", "..AA...X...AA..", "..AA.......AA..", "..AAA.....AAA..", "...AAAAAAAAA...", ".....AAAAA....."]],
    "good:data": [{X: "bone", A: "brick", B: "gold"}, "sea", ["...............", ".AAAAAAAAAAAA..", ".AXXXXXXXXXXAA.", ".AXWWXWXWWXXAA.", ".AXXXXXXXXXXAA.", ".AXWXWWXWXXXAA.", ".AXXXXXXXXXXAA.", ".AXWWXWWXWXXAA.", ".AXXXXXXXXXXAA.", ".AXWXWXWWXXXAA.", ".AXXXXXXXXXXAA.", ".AXXXXXXXBBXAA.", ".AAAAAAAAAAAAA.", "..AAAAAAAAAAAA.", "..............."]],
    "class:lords": [{X: "gold", A: "brick", B: "water"}, "plum", ["...............", ".......X.......", "X.....XXX.....X", "XX....XAX....XX", "XXX..XXXXX..XXX", "XXXX.XXXXX.XXXX", "XXXXXXXXXXXXXXX", "XXXXXXXXXXXXXXX", "XXBXXXXAXXXXBXX", "XXXXXXXXXXXXXXX", "XXXXXXXXXXXXXXX", "AAAAAAAAAAAAAAA", "XXXXXXXXXXXXXXX", "...............", "..............."]],
    "class:peasants": [{X: "gold", A: "wood", B: "leaf"}, "leaf", ["...............", "......XXX......", ".....XXXXX.....", "....XXXXXXX....", "....XXXXXXX....", "...XAAAAAAAX...", ".XXXXXXXXXXXXX.", "XXXXXXXXXXXXXXX", ".XXXXXXXXXXXXX.", "...............", "..B...B...B....", ".BB..BB..BB..B.", ".B.B.B.B.B.BBB.", "BBBBBBBBBBBBBBB", "..............."]],
    "class:traders": [{X: "gold", A: "metal", B: "wood"}, "sea", [".......X.......", "......XXX......", ".XXXXXXXXXXXXX.", ".A.....X.....A.", ".A.....X.....A.", "A.A....X....A.A", "A.A....X....A.A", "AAAAA..X..AAAAA", ".AAA...X...AAA.", ".......X.......", ".......X.......", ".......X.......", ".....BBBBB.....", "...BBBBBBBBB...", "..............."]],
    "class:capital": [{X: "coal", A: "plum", B: "bone"}, "plum", ["...............", "...XXXXXXXXX...", "...XXXXXXXXX...", "...XXBXXXXXX...", "...XXBXXXXXX...", "...XXBXXXXXX...", "...XXXXXXXXX...", "...XXXXXXXXX...", "...AAAAAAAAA...", "...AAAAAAAAA...", "...XXXXXXXXX...", "XXXXXXXXXXXXXXX", "XXXXXXXXXXXXXXX", ".XXXXXXXXXXXXX.", "..............."]],
    "class:petty owners": [{X: "brick", A: "bone", B: "wood"}, "sea", ["...............", ".XXAAXXAAXXAAX.", "XXXAAXXAAXXAAXX", "XXXAAXXAAXXAAXX", "XXAAXXAAXXAAXXX", ".B...........B.", ".B..AAA.XXX..B.", ".B..AAA.XXX..B.", ".BBBBBBBBBBBBB.", ".BBBBBBBBBBBBB.", ".BBWWWBBBWWWBB.", ".BBWWWBBBWWWBB.", ".BBBBBBBBBBBBB.", ".BB.........BB.", "..............."]],
    "class:proletariat": [{X: "metal", A: "brick", B: "bone"}, "leaf", ["......XXX......", "..XX..XXX..XX..", ".XXXX.XXX.XXXX.", ".XXXXXXXXXXXXX.", "..XXXXXXXXXXX..", "..XXXXWWWXXXX..", "XXXXXWWWWWXXXXX", "XXXXXWWAWWXXXXX", "XXXXXWWWWWXXXXX", "..XXXXWWWXXXX..", "..XXXXXXXXXXX..", ".XXXXXXXXXXXXX.", ".XXXX.XXX.XXXX.", "..XX..XXX..XX..", "......XXX......"]],
    "class:unwaged": [{X: "bone", A: "brick", B: "fire"}, "leaf", ["..........AA...", ".......X..AA...", "......XXX.AA...", ".....XXXXXAA...", "....XXXXXXXA...", "...XXXXXXXXX...", "..XXXXXXXXXXX..", ".XXXXXXXXXXXXX.", "..XXXXXXXXXXX..", "..XXXWWWWWXXX..", "..XXXWWBWWXXX..", "..XXXWBBBWXXX..", "..XXXWBBBWXXX..", "..XXXXXXXXXXX..", "..............."]],
    "class:commoners": [{X: "bone", A: "leaf", B: "brick"}, "leaf", ["...............", "......XXX......", "......XXX......", "..XXX.XXX.XXX..", "..XXX.....XXX..", "..XXX.BBB.XXX..", ".....BBBBB.....", ".AAA.BBBBB.AAA.", "AAAAABBBBBAAAAA", "AAAAABBBBBAAAAA", "AAAAABBBBBAAAAA", "AAAAABBBBBAAAAA", "AAAAA.BBB.AAAAA", "...............", "..............."]],
    "class:cadre": [{X: "brick", A: "gold", B: "bone"}, "plum", [".......X.......", ".......X.......", "......XXX......", "......XXX......", "XXXXXXXXXXXXXXX", ".XXXXXXXXXXXXX.", "..XXXXXAXXXXX..", "...XXXAAAXXX...", "...XXXXAXXXX...", "..XXXXXXXXXXX..", "..XXXXX.XXXXX..", ".XXXXX...XXXXX.", ".XXX.......XXX.", "XX...........XX", "..............."]],
    "class:landlords": [{X: "gold", A: "bone", B: "brick"}, "plum", ["...............", "...XXXXX.......", "..XXXXXXX......", ".XXX...XXX.....", ".XX.....XX.....", ".XX.....XXXXXXX", ".XX.....XXXXXXX", ".XXX...XXX.X.XX", "..XXXXXXX..X.XX", "...XXXXX.......", "...............", "...............", "...............", "...............", "..............."]],
  };
  const PLATE_SVG = {};
  const runs = (cells, o) => { let d = ""; cells.sort((a, b) => a[1] - b[1] || a[0] - b[0]); for (let i = 0; i < cells.length;) { let j = i; while (j + 1 < cells.length && cells[j + 1][1] === cells[i][1] && cells[j + 1][0] === cells[j][0] + 1) j++; const w = j - i + 1; d += "M" + (cells[i][0] + o) + " " + (cells[i][1] + o) + "h" + w + "v1h-" + w + "z"; i = j + 1; } return d; };
  // a plate as inline SVG; "" where none is drawn, so a caller can fall back to the one-ink mark
  // Second pass (Raven, 22 Dec 6:15 PM PT: "do another pass to stylize and differentiate the
  // icons"). Three things tell one plate from another before its drawing is read. Its outline
  // says its kind: a building stands in a square frame, a good on a tablet with cut corners, a
  // class on a hung banner with a forked foot. Its ground is its own colour (PLATE_TINT), so
  // no two neighbours of a kind share one. And the style is the press's: shade is laid in
  // dither as the map's views are, the sky breaks into the floor through a dithered row, a
  // thing throws a shadow on its floor, and the corner nearest the light carries one glint.
  const TINT = { leaf: "var(--growth)", plum: "var(--purple)", sea: "var(--blue)", ember: "var(--orange)", gold: "var(--yellow)", rust: "var(--red)", slate: "var(--gray)", bone: "var(--dim)" };
  const PLATE_TINT = { "Fuel works": "gold", Mine: "slate", Forge: "ember", Arsenal: "rust", Archive: "bone", Granary: "leaf", Road: "slate", "Workshop quarter": "ember", Fort: "rust",
    "good:fuel": "ember", "good:ore": "slate", "good:tools": "bone", "good:arms": "rust", "good:luxuries": "plum",
    "class:lords": "rust", "class:capital": "gold", "class:petty owners": "ember", "class:proletariat": "rust", "class:unwaged": "bone", "class:commoners": "ember", "class:cadre": "slate", "class:landlords": "leaf" };
  const plateKind = key => key.indexOf("good:") === 0 ? "good" : key.indexOf("class:") === 0 ? "class" : "works";
  function plate(key, name) {
    const P = PLATES[key]; if (!P) return "";
    if (!PLATE_SVG[key]) {
      const [mat, ground, rows] = P, n = rows.length, o = 2, S = n + 2 * o, c0 = (S - 1) / 2, kind = plateKind(key);
      const at = (x, y) => y >= 0 && y < n && x >= 0 && x < n && rows[y][x] !== "." ? rows[y][x] : "";
      // the plate's outline, by kind
      const inside = (x, y) => x >= 0 && y >= 0 && x < S && y < S && (kind === "good" ? Math.min(x, S - 1 - x) + Math.min(y, S - 1 - y) >= 3 : kind === "class" ? !(y >= S - 3 && Math.abs(x - c0) <= (y - (S - 4)) * 1.5 - 0.5) : true);
      const layers = {}, lay = (k, x, y) => (layers[k] = layers[k] || []).push([x, y]);
      // the ground: its lit part, a dithered seam, its floor; then the frame's light and dark
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        if (!inside(x, y)) continue;
        const rim = !inside(x, y - 1) || !inside(x - 1, y) ? "g4" : !inside(x, y + 1) || !inside(x + 1, y) ? "g5" : "";
        let g;
        if (kind === "works") { const sky = Math.round(S * 0.5), fl = S - 5; g = y < sky ? "g1" : y === sky ? ((x + y) % 2 ? "g1" : "g0") : y >= fl ? (y === fl && (x + y) % 2 ? "g0" : "g2") : "g0"; }
        else if (kind === "good") { const d = Math.hypot(x - c0, y - c0 + 1); g = d < 5.2 ? "g1" : d < 6.8 && (x + y) % 2 ? "g1" : y >= S - 5 ? "g2" : "g0"; }
        else g = y <= 1 ? "g2" : Math.abs(x - c0) <= 3 ? "g1" : Math.abs(x - c0) === 4 && y % 2 ? "g1" : "g0";
        lay(g, x, y); if (rim) lay(rim, x, y);
      }
      // the drawing: light, body, dithered shade, shade; its dark edge; the shadow it throws
      const edge = [], cast = []; let low = -1;
      for (let y = -1; y <= n; y++) for (let x = -1; x <= n; x++) {
        const c = at(x, y);
        if (!c) { if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1) || at(x + 1, y + 1)) edge.push([x + o, y + o]); continue; }
        low = Math.max(low, y);
        if (c === "W") { lay("W", x + o, y + o); continue; }
        const open = (dx, dy) => { const q = at(x + dx, y + dy); return !q || q === "W"; };
        const t = open(0, -1) ? 0 : open(0, 1) ? 2 : open(-1, 0) ? 0 : open(1, 0) ? 2 : (open(1, 1) || open(0, 2) || open(2, 0)) && (x + y) % 2 ? 2 : (open(-1, -1) && (x + y) % 2 === 0) ? 0 : 1;
        lay(c + t, x + o, y + o);
      }
      if (kind !== "class" && low >= 0) for (let x = 0; x < n; x++) if ((at(x, low) || at(x, low - 1)) && !at(x + 1, low + 1) && inside(x + o + 1, low + o + 1)) cast.push([x + o + 1, low + o + 1]);
      let glint = null; for (let y = 0; y < n && !glint; y++) for (let x = 0; x < n && !glint; x++) if (at(x, y) && at(x, y) !== "W" && at(x + 1, y) && at(x, y + 1)) glint = [x + o, y + o];
      const G = TINT[PLATE_TINT[key] || ground] || TINT.sea, fill = (c, cells) => cells && cells.length ? '<path style="fill:' + c + '" d="' + runs(cells, 0) + '"/>' : "";
      let h = fill("color-mix(in srgb, " + G + " 34%, var(--panel))", layers.g0) + fill("color-mix(in srgb, " + G + " 52%, var(--panel))", layers.g1) + fill("color-mix(in srgb, " + G + " 24%, var(--deep))", layers.g2)
        + fill("color-mix(in srgb, #000 45%, transparent)", cast) + fill("color-mix(in srgb, #000 66%, transparent)", edge.filter(([x, y]) => inside(x, y)));
      Object.keys(layers).sort().forEach(k => { if (k[0] !== "g") h += fill(k === "W" ? "color-mix(in srgb, var(--deep) 70%, #000)" : TONE[+k[1]](MATTER[mat[k[0]]] || "var(--fg)"), layers[k]); });
      h += fill("color-mix(in srgb, #fff 62%, transparent)", glint ? [glint] : null) + fill("color-mix(in srgb, var(--fg) 40%, transparent)", layers.g4) + fill("color-mix(in srgb, #000 58%, transparent)", layers.g5);
      PLATE_SVG[key] = [S, h];
    }
    const [S, h] = PLATE_SVG[key];
    return '<svg class="pl" data-pl="' + esc(key) + '" data-kind="' + plateKind(key) + '" viewBox="0 0 ' + S + " " + S + '" shape-rendering="crispEdges"' + (name ? ' role="img" aria-label="' + esc(name) + '"' : ' aria-hidden="true"') + ">" + h + "</svg>";
  }
  const worksPlate = (b, name) => plate(b, name);
  const goodPlate = (g, name) => { const nm = typeof g === "number" ? (world.goods || [])[g] : g; return nm ? plate("good:" + String(nm).toLowerCase(), name) : ""; };
  const classPlate = (c, name) => { const nm = typeof c === "number" ? CLASSES[c] : c; return nm ? plate("class:" + nm, name) : ""; };
  // for the page test (tools/page/icons.js)
  window.strataIcons = { icon, goodIcon, classIcon, leverIcon, lawIcon, worksIcon, plate, worksPlate, goodPlate, classPlate, plates: () => PLATES, theme: n => applyTheme(n), themes: () => Object.keys(PACKS), chainHTML, chainMarks, chain: () => GOOD_CHAIN, marks: () => ICONS, goods: () => world.goods || [], classes: () => CLASSES, levers: () => Object.keys(STEPS) };
