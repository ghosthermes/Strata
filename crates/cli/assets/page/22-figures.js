  // ---------- counted figures (item 459, art slice 4: the Isotype method) ----------
  // Raven's card, 8 Dec 6:29 PM PT: counted figures "everywhere people are counted". Thesis: a
  // bar shows a share; rows of little people show how many, and a row that grows by one figure is
  // "pixels showing statistical change" (her words from the first day). Counter: rows of figures
  // lose the exact number, and a big figure for a big class lies about size. Synthesis (Otto
  // Neurath's rule): one figure always stands for the same number of people on a page, more
  // people means more figures and never a bigger one, the last figure is lit to its fraction,
  // and every row ends with the exact number in the ledger face. Figures are for people only,
  // never for money or goods. Tone is the class ramp (lightest rules, darkest unwaged), never a
  // hue; people below subsistence take hunger's colour.
  //
  // The glyphs are drawn for Strata, 7 pixels wide: a head mark (the owner's tall hat, the
  // worker's peaked cap, the bare head of the middle and the unwaged), a head, a body. Drawn as
  // one SVG symbol each, set once in the page, so a row of thirty figures is thirty <use> tags.
  const CF_BODY = ["..XXX..", "..XXX..", "...X...", ".XXXXX.", "X.XXX.X", "X.XXX.X", "..XXX..", "..X.X..", "..X.X..", ".XX.XX."];
  const CF_HEAD = {
    hat: ["..XXX..", "..XXX..", ".XXXXX."],    // the owner's and the landlord's tall hat, brimmed
    cap: [".......", "..XXX..", "..XXXX."],    // the worker's cap, its peak to the front
    bare: [".......", ".......", "......."],   // the middle and the unwaged go bare-headed
  };
  const CF_W = 7, CF_H = 13, CF_GAP = 2;
  // the head a class wears, by its place in the order (ROLE_OF: rules, middle, works, unwaged)
  const CF_ROLE_HEAD = ["hat", "bare", "cap", "bare"];
  // a glyph as one path: each run of pixels in a row is a rectangle
  function cfPath(rows) {
    let d = "";
    rows.forEach((r, y) => { for (let x = 0; x < r.length;) { if (r[x] !== "X") { x++; continue; } let e = x; while (e < r.length && r[e] === "X") e++; d += "M" + x + " " + y + "h" + (e - x) + "v1h-" + (e - x) + "z"; x = e; } });
    return d;
  }
  // the symbols, put in the page the first time a row is drawn
  function cfDefs() {
    if (document.getElementById("cf-defs")) return;
    const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    s.id = "cf-defs"; s.setAttribute("aria-hidden", "true"); s.setAttribute("width", "0"); s.setAttribute("height", "0"); s.style.position = "absolute";
    s.innerHTML = "<defs>" + Object.keys(CF_HEAD).map(k => '<path id="cf-' + k + '" d="' + cfPath(CF_HEAD[k].concat(CF_BODY)) + '"/>').join("") + "</defs>";
    document.body.appendChild(s);
  }
  // The unit for a page: the smallest of 1, 2, 5, 10, 20, 50... people a figure for which the
  // longest row on the page fits in `room` figures.
  function cfUnit(most, room = 20) {
    const n = Math.max(1, most / Math.max(1, room));
    let u = Math.pow(10, Math.floor(Math.log10(n)));
    for (const m of [1, 2, 5, 10]) if (u * m >= n) return u * m;
    return u * 10;
  }
  const cfNum = n => Math.round(n).toLocaleString("en-US");
  const cfUnitWords = u => "One figure is " + cfNum(u) + (u === 1 ? " person." : " people.");
  // One row of figures for `n` people at `unit` a figure, as an inline SVG. o.head: hat, cap or
  // bare; o.tone: a colour (a CSS value); o.hungry: how many of the n are below subsistence,
  // drawn last in hunger's colour (or o.tail of them, in o.tailTone or faded). A part figure is
  // drawn whole and dim, and lit to its fraction of the five columns from the head's edge on (the
  // arm and leg before it always lit), so a few people are never drawn as none. (Item 1094: it was
  // cut off there, and Raven asked why some are "cut in half".)
  function cfRow(n, unit, o = {}) {
    cfDefs();
    const head = CF_HEAD[o.head] ? o.head : "bare", tone = o.tone || "var(--class-1)", hunger = o.hungerTone || "var(--madder, var(--instab-hunger))";
    const per = Math.max(0, n) / unit, full = Math.floor(per + 1e-9), part = per - full, count = full + (part > 1e-6 ? 1 : 0);
    // the row's tail: those below subsistence (o.hungry), or any other part of the row drawn
    // apart (o.tail people in o.tailTone, faded when no tone is given)
    const tailN = o.tail != null ? o.tail : o.hungry || 0, tailTone = o.tail != null ? o.tailTone || tone : hunger, fade = o.tail != null && !o.tailTone;
    const hungryFigs = Math.max(0, Math.min(per, tailN / unit)), fedUpTo = per - hungryFigs;
    const fw = CF_W + CF_GAP, W = Math.max(1, count * fw - CF_GAP);
    let g = "";
    for (let k = 0; k < count; k++) {
      const x = k * fw, w = k === full ? Math.min(CF_W, 2 + Math.max(1, Math.round((CF_W - 2) * part))) : CF_W;
      // a figure is hungry when its middle stands past the fed share of the row
      const inTail = hungryFigs > 0 && k + Math.min(1, per - k) / 2 > fedUpTo, col = inTail ? tailTone : tone;
      const fig = '<use href="#cf-' + head + '" style="fill:' + col + (inTail && fade ? ";opacity:0.38" : "") + '"/>';
      // (the two parts lie side by side, never one over the other, or a faded figure would read brighter where they met)
      const rest = '<use class="cfdim" href="#cf-' + head + '" style="fill:' + col + (inTail && fade ? ";opacity:0.16" : "") + '"/>';
      g += '<g transform="translate(' + x + ' 0)">' + (w < CF_W ? '<svg x="' + w + '" width="' + (CF_W - w) + '" height="' + CF_H + '" viewBox="' + w + " 0 " + (CF_W - w) + " " + CF_H + '" overflow="hidden">' + rest + '</svg><svg width="' + w + '" height="' + CF_H + '" overflow="hidden">' + fig + "</svg>" : fig) + "</g>";
    }
    const scale = o.scale || 2, label = cfNum(n) + (o.what ? " " + o.what : "") + (o.hungry >= 0.5 ? ", " + cfNum(o.hungry) + " below subsistence" : "");
    return '<svg class="cf" viewBox="0 0 ' + W + " " + CF_H + '" width="' + W * scale + '" height="' + CF_H * scale + '" shape-rendering="crispEdges" role="img" aria-label="' + esc(label) + '">' + g + "</svg>";
  }
  // A block of rows on one unit, each row named, figured and ending in its exact number, with
  // the unit said under them. rows: [{ name (plain words, set through rich), n, head, tone,
  // hungry, note (small words after the number), title }]. o.unit forces a unit; o.room is the
  // most figures the longest row may take; o.note follows the unit line.
  function cfRows(rows, o = {}) {
    rows = rows.filter(r => r && r.n >= 0.5);
    if (!rows.length) return "";
    const unit = o.unit || cfUnit(Math.max(...rows.map(r => r.n)), o.room || 20);
    return '<div class="cfrows' + (o.cls ? " " + o.cls : "") + '">' + rows.map(r =>
      '<div class="cfrow"' + (r.title ? ' title="' + esc(r.title) + '"' : "") + '><span class="cfw">' + (r.html || rich(r.name)) + "</span>" + cfRow(r.n, unit, r) + '<b class="cfn">' + cfNum(r.n) + "</b>" + (r.note ? '<small class="cfnote">' + r.note + "</small>" : "") + "</div>").join("") +
      '<p class="cfunit">' + esc(o.unitWords || cfUnitWords(unit)) + (o.note ? " " + esc(o.note) : "") + "</p></div>";
  }
  // What the marks mean, each beside a figure that wears it (item 1094). A unit of 1 has no part figures.
  function cfKey(unit) {
    const line = (n, o, words) => "<span>" + cfRow(n, 1, o) + "</span><span>" + words + "</span>";
    return '<div class="cfkey">' + line(1, { head: "hat", tone: "var(--class-0)" }, "Tall hat: rulers, landlords and capitalists.") +
      line(1, { head: "cap", tone: "var(--class-2)" }, "Cap: the working classes.") +
      line(1, { head: "bare", tone: "var(--class-1)" }, "Bare head: small owners, traders, the unwaged.") +
      line(1, { head: "cap", hungry: 1 }, "This colour: hungry, below subsistence.") +
      (unit > 1 ? line(0.5, { head: "cap", tone: "var(--class-2)" }, "Partly dim: fewer than " + cfNum(unit) + " people.") : "") + "</div>";
  }
  // a class's row: its head mark and tone by where it stands in the order
  function cfClass(k, n, o = {}) {
    const r = ROLE_OF[k];
    return Object.assign({ name: cap1(CLASSES[k]), n, head: CF_ROLE_HEAD[r], tone: "var(--class-" + r + ")" }, o);
  }
