# 846: the globe no longer shows other lands for a frame on a zoom

Ghosthermes, 23 Dec, with a recording from their own machine: "globe still flickers particularly
on zooms and motion. sometimes looks like the wrap inverts."

The recording is the start screen, with the globe on. Stepped through frame by frame, three of
ten frames of a zoom show other lands at another size across the whole globe, each for one frame.

The cause, reproduced here on the same screen: before a game the land is one painted sheet, and
that sheet is painted a frame after the rest of the map. A zoom cuts a new box for the flat map
under the globe. The card was given every layer as soon as the map was drawn, so for one frame it
read the sheet still painted for the old box at the new box's place and size.

- A new box is not shown until the start sheet is painted for it (`gPlate`, `plateSoon`,
  `pjReady` in `page/18-ground.js`).
- The same holds for the first box when the globe is switched on: nothing is painted until its
  layers are whole.
- In a game, where a zoom outward leaves the old box too small for the screen, the picture is
  left as it stands for the frame or two the new one takes (`pjCovered`), and the new box is then
  shown at once with its ground still filling in. 844 alone would have stretched the old box's
  edge over the gap.

- Every layer now says which box it was drawn for (`pjStamp`), and a new box is shown only when each
  layer in sight was drawn for it (`pjReady`). This closed a second case the guard found in a game:
  zooming while turning cut a second box while the first was being drawn, and the 1.5 second
  fallback then showed the second box with the first one's layers. The fallback now fires only
  when the box has stood for 0.4 seconds and its layers still have not come.

Seen here: the wrong frame on a zoom step before, none after
(`look/projections/zoom-wrong-frame-before-after.png` in the project's files). A bench counter,
`STRATA_BENCH.proj().off`, counts for each layer every frame placed by one box while the layer
holds another. Zooming through a turn in a game read 8, 8, 8, 0 before the second fix and reads
0, 0, 0, 0 after, on the start screen and in a paused and a running game.

Test: `node tools/page/view.js` (start screen: seven zoom steps and a turn; running game: zooms,
a drag, and eight zooms through a held turn; no layer ever off its box).
