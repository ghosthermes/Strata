# 767: the globe no longer flickers as it turns

Ghosthermes, 22 Dec: "oh the globe rotation flickers so badly! the warp wrap ripples!"

Measured on a slow turn, frame by frame. Under the globe the flat map is drawn into a box that
followed the turning world tile by tile, so every frame the whole map was redrawn at a new
fraction of a pixel. A tile about 2.4 pixels wide fell on other pixels each frame, and the
ground's grain, hatching and coast lines crawled. For one frame after each move the globe also
read the layers at their new place while they still held the old drawing, which is the flash.

- The box under a projected map moves in steps of 16 tiles and a tile's width is a whole number
  of sixteenths of a pixel (`PJ_STEP`, `pjView`). A tile is drawn on the same pixels wherever the
  box stands, and most frames of a turn move nothing.
- When the box does move, the globe keeps its last picture until the layers are drawn for the new
  box (`PJ.stale`, `pjFrame`).

On the same world and the same drag, old build against new (software renderer, 25 frames a
second): change from frame to frame beyond the turn itself fell from 2.4 to 1.2 grey levels, and
the largest jump in a frame's overall brightness from 2.5 to 0.6. Clips: turn-before.mp4,
turn-after.mp4 (a slow turn, then a fast one).

Not changed: the globe still reads the plane by the nearest pixel. A smooth read was tried and
measured no steadier, and it softens the pixels.

Test: `node tools/page/view.js`.
