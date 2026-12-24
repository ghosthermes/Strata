# 894. The map's own layer is drawn and sent only when it changes

The speed design's second phase, fifth step. For the reader of the changelog: on the globe and the
other projected maps the borders, fronts and marks are drawn again only when one of them has changed.

- **Counted first.** With the light, the movers and the ground on the card (items 890, 892 and 893),
  all that was still sent in steady play was this layer, five times a second. Nearly half of those
  times it was the picture the card already held.
- **The layer stands still.** Its drawings run against a stand-in that writes their calls down and
  sums them. Where the sum is the last one's, nothing is drawn and nothing is sent. Otherwise the
  calls are played onto the canvas in order, so the picture is the same.
- **The towns and marks are lists.** What still changed the layer was small and frequent: the lamps of
  the dark side as the sun moves, the towns, the works, the seats and the arms. On the projected maps
  they are now two lists of stamps, one under the borders and one over them, and the lamps are a sheet
  of one dot a tile that the card reads (`page/36-stamps.js`, `page/24-projection.js`). The scorched
  ground at a front deepens in steps of a hundredth, under one shade, so a front a few days older is
  the same drawing.
- **What looks different.** The towns and marks stand in whole pixels, so their edges are sharper
  than before; the old way bent each with the plane and straightened it again. Where the plane folds,
  a few stood some pixels off their own tile or lost a half, and they stand whole on it now.
- **Measured** (no graphics card, 12 s of play on a globe at speed 3, a 1920 by 1080 window): 71 to 84 MB
  sent, where the old drawing sends 720 to 870. The map's layer was sent once or twice, not some fifty times.
- **Not built.** The design also draws the borders and washes from a sheet of who holds what. With the
  layer standing still that would save one or two sendings in 12 s, so it is left for the step that takes the
  old canvases away (item 896). What is still sent is the light's own small sheets (the night, the
  weather, the year), about 0.7 MB each at every step of theirs: some 6 MB a second, not the 1 the
  design asks for.
- **Tests.** `tools/page/compare.js` compares each projected view bare, by the rules it had, and then
  with its marks by squares of 8 pixels, and is shown that it sees a map without them.
- After a graphics card lets go (item 994) the squares, the stamped pictures and this layer are sent to the new one; `tools/page/cardback.js` compares the picture before and after.
