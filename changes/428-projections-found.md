# 428: the globe and the other projections, where a player looks for them

Ghosthermes, 22 Dec: "there's no map projection/globe options in view even tho they're advertised.
Let's develop that in, rather than strike it out".

The globe, the plain rectangle and the Mercator were built (0.144, `page/24-projection.js`), but
the View card left their row out whenever no world stood behind it, and the title menu's Settings
(item 700) opens View before any world is made. A returning player met a View card with no word
of them.

- The Projection row is the first thing on the View card, always. Picked with no world made, the
  choice is kept on the device and the game opens in it. An old save's flat map greys the row and
  says why.
- The map's own list of views (the button under the map) opens with the same four choices, so the
  shape of the world can be changed without leaving the map.
- The row's long paragraph is folded under "What each one does".

Checked by eye on the globe, the rectangle and the Mercator, by day and by night: the light pass,
lamplight, snow, hatched slopes and coast lines of items 680 to 687 are drawn in each.

Test: `node tools/page/view.js` (the list of views, and the title menu's Settings through to a
continued game that opens as a globe).
