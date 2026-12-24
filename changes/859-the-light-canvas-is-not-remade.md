# 859: the light's canvas is not made again at each zoom of a projected map

Ghosthermes, 23 Dec 2026, full screen on the globe: "freezing is mostly gone. it occurs reasonably,
like when zooming in on a new spot. or the same spot over and over". Her meter report named it:
in the light pass the wait is "new size", up to 196 ms, 68 times over 30 ms in 92 new sizes; the
sheets sent and the drawing never waited. On Mercator the same, up to 119 ms.

On a projected map the plane's box changes size at every zoom and at each turn's start and end,
and the light's canvas was remade to fit it each time, which makes the card build its whole
drawing surface again while the page waits. Now, on a projected map, that canvas only grows (in
steps of 256), the pass draws into the top left part the box needs, and the projection takes that
part alone. The picture on the screen is the same pixel for pixel. On the flat map nothing
changes: there the canvas is the screen's size and is fitted exactly.

Also: the projection made a new screen-sized sheet of places for every frame of a turn or a zoom.
It is made when the screen's size changes and drawn over otherwise.

And: while any war stood anywhere in the world, the movers' layer was painted again, and on a
projected map sent to the card, twenty times a second, paused or not, though a war with no battle
bursting draws nothing on it since the standing smoke went (item 532). It now rests until a burst
or a spark is alight. A paused globe in wartime went from 15 sendings a second to none, and from
15 paintings of the globe a second to the corona's 4. With reduced motion nothing changes.

- `lightSize`, `SEA_ROOM`  in `page/18-ground.js`; the part taken and the places sheet in
  `pjPaint`, `page/24-projection.js`; `fighting` in `sparkFrame`, `page/10-map.js`.
- Test `tools/page/lightroom.js`: five zooms on the globe, the screen compared with a canvas
  fitted exactly; zooming again over the same sizes makes no new canvas; flat map fitted exactly.
