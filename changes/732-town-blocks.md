### 732 Towns stand in rows with lanes, and nothing built is drawn through its neighbour

Raven, 22 Dec: "you see how the buildings kinda clump together and z fight? make them play nicer isometrically".

- **Cause.** A town's pictures stood on a lattice whose cells were smaller than the pictures: a house is a cell and a third wide, a works two and two thirds. Neighbours shared ground, so each was drawn over part of the next. Towns were also drawn whole one after another, and the mines and fuel works after all of them, whatever stood in front.
- **Ground of its own.** Every picture now takes ground as wide and as deep as it is drawn. A town is rows of buildings along the pictures' own near edge, a lane between neighbours and a lane between rows, on trodden ground. Measured near the seat on world 7: 0 of 582 pairs of neighbours share ground.
- **One order.** Every town's pictures and the works out on the land are drawn in one pass from the back of the screen to the front. A cart passing behind a mine is now covered by it, as it was by a town.
- **Nothing jumps.** A row fills from its middle outward and the rows fill in turn: the seat's mark in the middle, the works round it, the houses last, so a town that gains a house adds one at its edge. The layout is in the buildings' own unit, so it is the same at every zoom and under a drag.
- **What stands beside a town** (the banner, the picket line, the debate's benches, the floating figures, the seat's mark and the town's name) reads how far that town reaches and keeps clear of it.
- Not in this change: banners, pickets and people are still drawn on their own layers over the buildings; they stand clear of a town but do not pass behind it.

Page only (`page/19-living.js`, two lines of `page/10-map.js`). Test: `tools/page/blocks.js`.
