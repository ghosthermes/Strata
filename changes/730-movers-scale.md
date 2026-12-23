# 730: people and vehicles at a believable scale

Raven, 22 Dec 2026, on the preview: "i don't like the presentation implementation of the pops and
vehicles on screen. i love the concept, but they are too large in scale for their representation
on the map, even if we're not shooting for 1:1, it doesnt have verisimilitude yet. and i'd like
it to."

A cart was drawn at the buildings' own unit, so it stood as large as a works, and a walker stood as
tall as a town. People crossing the sea stood on the water.

What a mover is drawn as now follows the zoom, and it is always smaller than the buildings.

- Far out there is no single cart or person. A caravan is a few grains moving along the road.
- Nearer, a caravan is a file of small wagons, one wagon for every load it carries, five at most.
  A busy road is a long file, not a large cart. People are a knot of small figures.
- At the closest zoom each is drawn as a thing, at half the buildings' unit.
- Each keeps to the road's line and casts a small shadow. By night the leader carries a lamp. A
  ship leaves a wake. People crossing open water are a boat's load.

Nothing about how many move has changed: every caravan and every walker still stands for the
same goods and people the engine counted. Not done here: slower going uphill or in snow.

Page only (`page/19-living.js`). Tests: `tools/page/trade.js`, `tools/page/migration.js`.
