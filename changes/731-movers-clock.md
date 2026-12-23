# 731: dragging the map no longer speeds up the people and vehicles

Raven, 22 Dec 2026: "there's a visual bug thats been around for ages in strata where if you move
the map around, while it is moving, the pops and vehicles on screen move in increased speed".

A move of the view asks the moving layer to be drawn again at once by clearing the mark of when
it was last drawn. The movers' clock read that same mark, so it took every frame drawn under a
drag for a fifth of a second and ran at about twice its pace (measured: 1.00 at rest, 1.88 under
a drag). The sparks of a battle aged one step a frame, so under a drag they burned out about three
times as fast.

The clock and the sparks now keep their own mark of when they last moved and read the time that
passed. Measured after: 1.00 at rest, 1.00 under a drag. The sea, the weather and the figure
windows already read elapsed time.

Page only (`page/10-map.js`). Test: `tools/page/moves.js`.
