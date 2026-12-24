# 891: the old map against the new, and what is sent to the card

The ruler for the speed design's second phase. `tools/page/compare.js` draws ten pinned views of
one stopped world both ways in the same page and counts the pixels that differ; it also makes sure
that the new way was used for one picture and not the other, and that a real change is seen.

The frame meter's report has a line for megabytes sent to the card each second: every picture or
sheet laid into a texture is counted as it is laid (`cardCount` in `page/18-ground.js`,
`STRATA_BENCH.cardBytes()`), and says how often the light was painted on the card itself.
On the flat map the browser stacks the drawing canvases by itself, and that is not in the figure.
