# 893. The ground is kept on the card

The speed design's second phase, fourth step. For the reader of the changelog: on the globe and the
other projected maps the ground is sent to the graphics card in pieces, once each, and laid there. A
quick zoom no longer lays the whole ground again on every frame while the new pieces are made.

- **Before.** The ground was laid from its kept squares onto a canvas as large as the plane's box,
  with the realms' tint, the fields, the roads and the weather over it, and sent whole at each
  change. At a zoom from one tile size to the next the whole of it was laid again every frame until
  the last new square was made. That was the stutter Ghosthermes saw on a quick zoom from the
  closest to the furthest.
- **Now.** The card keeps the squares. It is also sent the tint, the weather and the fields as small
  sheets of one dot a tile, each only when it changes, and lays them in the same order with the same
  sums. While squares are being made nothing is laid at all.
- **Made ahead.** The whole world's squares for the four furthest tile sizes are made while the page
  is idle, so a zoom outward finds them there.
- **Counted** (no graphics card here, so these are sums and not frame rates): a quick zoom from the
  closest to the furthest sent 308 MB before and 115 MB now; 12 seconds of the globe at speed 3 sent
  901 MB before the phase and 466 MB now, all of it the map layer (item 894).
- **The look.** The ground is the same to a shade or two in 255. A pixel whose middle lies just on
  the line between two dots may take the other dot. `tools/page/compare.js` counts both.

Where the design was wrong, and what was done instead:

- It asked for the ground's own sheet to go. It stays, on the card alone. The globe's rim reads the
  ground through its smaller copies, and without the sheet the rim would be another picture.
- It did not name the roads. They are lines drawn by the page, as wide as the screen's pixels ask,
  so they are still sent as one clear sheet when a box is cut or a road is built.

Files: `page/37-squares.js` (new), `page/18-ground.js`, `page/19-living.js`, `page/24-projection.js`,
`tools/page/compare.js`.
