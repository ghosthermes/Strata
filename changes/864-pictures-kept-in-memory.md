# 864: pictures the pages read back are kept in memory

Ghosthermes' frame meter reports, 23 Dec, on a GeForce RTX 4060, with the long holds named
(863): "beat 225 (page 219 (region page 214))", "open a page 124 (page 124 (region page 97 ...",
and from a new game "page 856 (realm page 478 (build 473), map 352 ...)".

The same writings take 5 to 9 ms on the machine the page is built on, which has no graphics
card. What differs is where a canvas lives. The pages draw their small pictures (the counted
figures, the yard's works and buildings, the marks for goods, faces, the meters' splashes, the
woodcuts) on a canvas and read each straight back as an image address. With a card the browser
draws a canvas on the card, and reading it back stops the page until the card answers. A newly
opened region asks for up to sixteen such pictures in one writing and a new game's first Build
page for forty; the counted figures ask for a new one whenever a count changes.

- Every canvas that is read back is now made to be read (`willReadFrequently`), so the browser
  keeps it in memory: `figsImg`, `marksImg`, `risingImg` (`page/07-buildings.js`), faces
  (`page/12-politics.js`), the meters' splashes (`page/14-panes.js`), woodcuts
  (`page/23-woodcut.js`), the panel textures (`page/01-core.js`), and the sprites of `isoPic`
  (`page/19-living.js`), which the Build page and the region page read back as pictures.
- The pictures are whole pixels set one by one in opaque inks, so they are the same pictures.
  The splashes are the one kind that blends; a tone there may round one step in 255 otherwise.
- The pictures kept by address (`PIX`) are held to 2,000, the oldest let go: the counted figures
  made a new one for every count and none was ever dropped.
- The meter's long holds name more of these pages' parts: buildings, counted figures, figure
  pictures, mark pictures, works pictures, building pictures, faces, class strips.

A machine with no card cannot time the gain, so the test counts: `node tools/page/pictures.js`
plays a new game's pages, six regions and two years, and fails if any canvas is read back that
was not made to be read (100 read here, none from the card). The next meter report from a
desktop with a card says what it gained.
