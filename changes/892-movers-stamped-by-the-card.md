# 892. Carts, walkers and sparks are stamped by the card

The speed design's second phase, third step. For the reader of the changelog: on the globe and the
other projected maps, everything small that moves is now drawn by the graphics card from a short
list, and carts, ships and houses of debate stand crisp where they used to be slightly bent.

- **Before.** The movers (caravans, walkers, pickets, debates, thrown figures, battle sparks, the
  trade chart's heads) were drawn on a canvas as large as the plane's box, and that canvas was sent
  to the card about eighteen times a second.
- **Now.** The same drawings run against a stand-in for the canvas, which writes down each mark in 32
  bytes: 200 to 600 marks, 6 to 20 KB a list. The card finds each mark's place from the sheet of
  tiles the light already uses. Pictures (a cart, a figure, a word) are sent once.
- **Turning sends nothing.** The list holds the marks half a screen past every edge and is made again
  only when a turn has gone a third of a screen.
- **Counted** (12 seconds of the globe at speed 3, plane 1344 by 1296): 1,074 MB sent to the card
  before, 519 MB now. What is left is the map's own layer, which is steps 893 and 894.
- **The look.** Far marks are identical to the pixel. Near, a mark that stands upright is no longer
  bent with the plane and straightened again, so its edges are whole pixels, as on the flat map.
- `?oldmap` keeps the old way. The flat map is not touched.

Files: `page/35-stamps.js` (new), `page/10-map.js`, `page/18-ground.js`, `page/24-projection.js`,
`tools/page/compare.js`.
