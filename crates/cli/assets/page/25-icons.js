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
  };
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
