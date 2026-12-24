# 890: on a projected map the light is painted in the projection's own canvas

First step of the speed design's second phase (approved 23 Dec 2026). The light pass had a canvas
of its own, and a projected map copied its picture about thirty times a second. On a projected map
the same pass, at the same size, now runs in the projection's own drawing context and paints
straight into the sheet the projection reads. It is asked for as before and painted once with the
frame, however often it was asked. The picture is the same pixel for pixel (item 891's test).

- `lightMake`, `lightHome`, `lightPass`, `seaPaint` in `page/18-ground.js`; `pjPaint` in
  `page/24-projection.js`. The flat map and the sheet before a game keep the light's own canvas
  until step 896. A machine that cannot make the pass in the projection's context keeps the old way.
- `?oldmap` draws the old way (`OLDMAP`; `STRATA_BENCH.oldMap(true)` in a test).
- Not to reach main before Wuliuan is on itch.
