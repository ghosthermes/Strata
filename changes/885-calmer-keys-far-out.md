# 885: held keys turn the globe calmly at full zoom-out

Ghosthermes, 2026-12-23: "the wasd panning speed (at least for globe mode) is too fast at maximum
zoom out, and appropriate and the more zoomed in levels".

WASD and the arrows moved the view nine tenths of the box's longer side a second at every zoom. Far
out the globe is much smaller than the box, so that pace spun it about 240 degrees a second. On the
globe the pace is now the lesser of that and 1.26 of the globe's radius a second: 72 degrees a
second at full zoom-out, rising smoothly with the zoom until it meets the old pace (at about three
times full zoom-out on a 1600 px box). Closer in nothing changes. The flat views are unchanged:
there the map fills the box at every zoom, so the old pace is already the calm one.

`panPace` in `page/11-shader.js`; bench `STRATA_BENCH.panPace()`; check in `tools/page/view.js`.
