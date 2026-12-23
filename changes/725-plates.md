### 725 Plates: marks with depth for buildings, goods and classes

Raven, 22 Dec, on the Build page beside Victoria 3's: "the buildings buttons look a little bare", "i'd like you to aesthetically incorporate the depth and salience of the vic3 icons". Her card the same evening: "Yes, goods and classes next".

- Thirty-three plates: the fifteen buildings, the eight goods and the ten classes. Each is drawn on a 15 by 15 grid in its materials (brick, timber, stone, iron, gold), lit from the upper left, edged in the dark and seated on a framed ground tinted by its kind.
- Told apart at a glance (her second note, "do another pass to stylize and differentiate the icons"): a building stands in a square frame, a good on a tablet with cut corners, a class on a hung banner with a forked foot; each plate has a ground colour of its own among its kind; shade is laid in dither as the map's views are, a thing throws a shadow on its floor, and the corner nearest the light carries one glint.
- Drawn from code as the one-ink marks are. Every colour is mixed from the theme's own palette, so a plate changes with all ten packs. The light is worked out from the drawing: a cell open above or to the left is lit, one open below or to the right is in shade.
- The one-ink marks stay where a mark stands in a line of text or beside a figure (the top row, tooltips, tables).
- For the pages: `worksPlate(name)`, `goodPlate(g)`, `classPlate(c)` return a plate or nothing. A plate carries its own frame and ground; size it in whole multiples of 19 px. Drawn and tested, placed by the layout pass.
- Test `tools/page/icons.js` (32 checks).
