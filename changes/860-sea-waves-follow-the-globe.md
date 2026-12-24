# 860: on a projected map the sea's waves run over the sphere, not the flat map's folds

Ghosthermes, 23 Dec, with a picture of the globe: "the ocean wave texture seems to tile with the
authagraph instead of the globe meridians".

The swell was counted across the flat map. The flat map lies on the sphere in folded faces, so
on the globe the wave lines turned a corner at every fold, and nested corners showed where
several folds met.

- On a projected map each wave train is now counted across the sphere itself: three sets of
  rings about three axes, which run over the folds unbroken and do not pinch at the poles.
  The light on a wave is reckoned by the sphere's own east and north, so no fold shows in it
  either. The fine chop close in and the water's grain follow the same rule.
- The flat play map is unchanged: there the waves still run straight across the plane.
- The sea pass reads every tile's place on the sphere from one more texture, laid out once a
  world when a projected map is first shown (about 0.2 s here). A machine that cannot hold that
  texture keeps the old waves.

Cost, in this machine's software drawing (`STRATA_BENCH.seaMs(60)`, same views): the sea pass
on a projected map 42 to 45 ms before, 44 to 49 after (3 to 8% more); close in 111 to 114 before,
114 to 117 after. The water's branch now reads the slope texture once where it read it twice,
which pays for part of it and makes the flat map's pass slightly cheaper.

Picture: `look/projections/sea-waves-follow-the-globe-before-after.png` in the project's files.

Test: `node tools/page/view.js` (the sea on a projected map is counted across the sphere).
