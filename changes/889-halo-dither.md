# 889: the planet's halo ends in a dither

Raven: "the earth halo on the right side isn't a pretty pixel dither like i'd like it to be. it
looks so sharp it looks like a mistake".

- The lit air inside the globe's rim, on the sun's side, was one flat wash a few pixels wide with
  a hard edge on both sides. It is a dither now, on a grid half the size of the limb's hatching:
  thickest at the very edge and thinning inward to scattered pixels over about twice the old width.
- With a corona on, the rim's own drawn line is left out, so the air's glow meets the sky's glow
  with no edge between them. With the corona off the rim line is as it was.

Cost: none measured. The globe's pass paints in about 7.8 ms on a software renderer before and after.
