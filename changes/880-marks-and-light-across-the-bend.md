# 880: marks and the lantern keep their shape where the globe's unfolding bends

Ghosthermes, 2026-12-23: "oh what a strange visual bug on the authagraph seam. distorting both the
building isometric AND the torchlight AND terrain textures".

The flat map lies on the sphere as four faces, and the laying bends sharply along straight lines:
each face's edges and the lines from each corner through the face's middle (the plane turns by as much as a
radian across one by a corner, and tiles are stretched up to 2.5 to 1 beside it). This is the
unfolding itself and is as old as the globe view.

- Buildings, works, flags and every other mark stood upright on a projected map were righted by
  one inverse of the bend at their foot. A mark standing across a bend line had no single right
  inverse, so it leaned or smeared. It is now drawn in two parts, each clipped to its side of the
  line and righted by that side's bend (`pjStand`, `pjCrease` in `page/24-projection.js`).
- The lantern under the pointer measured its reach on the flat map, so across a bend line its pool
  was cut to a wedge. On a projected map it now measures over the sphere (`uPs` in `SEA_FS`,
  `page/18-ground.js`, one more texture read only within reach of the pointer).
- Not changed: the ground's own grain and the tile grid still turn at these lines, because the
  tiles themselves do. Only a redrawn ground or a different unfolding (engine design) would cure it.

Bench: `STRATA_BENCH.kink(x, y)`, `standSplit(v)`. Check in `tools/page/view.js`.
