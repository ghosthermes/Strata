# 932: on the globe a zoom keeps its box, and the meter moves the globe by itself

Ghosthermes' trial of the globe's parts (item 931, 23 Dec 2026, RTX 4060): left alone the globe ran at
57 to 60 frames a second whichever part was held back. Half-size layers, nothing sent, the layers
painted unseen as before 906: none differed. So neither the copies nor the layers' size is the cost.
Every long hold in the report sat where the plane had been cut anew: the map drawn whole in 193 ms,
the projection waiting 61 to 419 ms at its first sending, the light's canvas 90 ms at a new size.

Counted where there is no card: every notch of the wheel cut a new box, because a box was kept only
for the very scale it was cut at. Each new box draws all four layers again and gives three canvases
and the card's four sheets another size. Six notches, five boxes.

Now a zoom stays in its box while the screen's world lies inside it and the scale is within half to
twice the box's own (`PJ_ZOOM`). The card reads the same plane larger or smaller, and the box is cut
once, to the pixel, when the zoom rests. A zoom's first box is cut with room, as a turn's is. Three
notches cut no box here, where each cut one. Cost in looks: while the wheel turns, and for about a
quarter second after, the pixels and marks are up to twice as coarse or as fine as at rest.

The frame meter's box gains "Move the globe by itself": about half a minute of the same turns and
zooms, timed by the clock, after which the view comes back. The report gets a row for each leg and
two lines that tell new boxes of a new size from new boxes of the same size, with the longest frame
after each. So two runs, or two builds, can be compared without steps to follow, and her next
report says whether remaking the surfaces or drawing the box is the larger part of what is left.

Not done, and said plainly: a turn still cuts a roomy box when it starts and a close one when it
rests, and a new box still costs what it cost. Surfaces that only grow, and a box drawn over several
frames, are the next steps (the second is phase 2's, items 893 and 894).

- `PJ_ZOOM`, `sameS` in `pjView`, `pjZoom`, the rest in `pjFrame` (`page/24-projection.js`);
  `MT_TOUR`, `mtTourStart`, `mtTourStep` in `page/32-meter.js`; tests `tools/page/view.js`,
  `tools/page/meter.js`. `STRATA_BENCH.projExact(true)` is the old way.
