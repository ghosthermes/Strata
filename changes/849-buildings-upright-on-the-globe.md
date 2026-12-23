# 849: buildings, boats and figures stand straight on a projected map

Ghosthermes, 23 Dec, with a picture of leaning white towers on the globe at a close zoom:
"isometric graphics seem to be getting skewed instead of being signpost 2ds in globe mode", and
"it's likely vehicles and pop movements do this too".

The marks were already drawn to come out upright. What sliced them was the ground under them.
The page lays the flat map on the sphere with tables of 128 wedges a sector, and read each point
from the one wedge it fell in. Neighbouring wedges differ a little, so at a close zoom the ground
lay in strips a few pixels out of step. Borders ran in stairs, and a building, a boat or a walker
drawn across several strips was cut into slices that read as a lean.

- A point is now read from the two wedges nearest it, each by its share, in the page's own sums
  (`pjRows`, `pjRun` in `page/24-projection.js`) and in the shader. The ground is whole, so every
  mark on it is whole: buildings, works, boats, caravans, walkers, flags.
- The bend a mark is righted by is read on both sides of it.
- The generator's own sums are untouched. The difference is a small part of a tile.

Measured: two points a hundredth of a tile apart landed up to a quarter of a tile from one
another before, and 0.017 of a tile now (`STRATA_BENCH.tear()`). Picture of the same town before
and after: `look/projections/buildings-upright-before-after.png` in the project's files.

Test: `node tools/page/view.js` (the plane lies on the sphere whole).
