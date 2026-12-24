# 900: a town sets no building on water

Ghosthermes, 2026-12-23: "some of my city's buildings appear on the sea".

A town lays its houses and works out in rows round its own tile and never asked what ground each
would stand on, so a town on a narrow coast or a lake shore set some of them on the water, on every
view. Now a place whose ground's middle lies on the sea or a lake is not taken: the picture goes to
the town's next place, as it already did where the ground was another's, and is left out when ten
places fail. The seat's own mark stays where it is. Towns with no water under them are laid out as
before. The layout is worked out once and kept, as before (`builtPlan`, `page/19-living.js`; on a
projected map the way from a mark's pixels to tiles is `pjMarkTiles`, `page/24-projection.js`).

A building can still overhang the shore by part of its ground: only the middle is asked.

Bench `STRATA_BENCH.townsWet()`; check in `tools/page/living.js`.
