# 854, 855: the ground's sheet is kept when nothing on it changed; the meter tells long frames apart

Ghosthermes, 23 Dec 2026, with the first frame meter report from a machine with a graphics card
(globe, speed 5, a map box of 2862 by 3180): half the frames in 17 ms, one in twenty over 200.

## 854 The ground's sheet is kept

Every drawing of the map laid the whole ground sheet again, and on a projected map sent it to the
card again with its smaller copies, whether or not one pixel of it had changed: on a beat, on a
window opening, on a pointer's move over the land. Now the sheet is known by what it is made of
(the view, the box, the theme, the layers on, the tints, the weather's ground by its picture, the
fields and roads), and when all of it is as it was the sheet stands and nothing is sent.

Measured here, honestly small while the clock runs at the top speed: the fields are reaped and a
drought deepens week by week, so the sheet does change at most beats, and about one laying in ten
is spared. Paused, or with a window opened, a click or a redraw asked for by something else, it is
spared every time.

- `sheetKey`, `GSAME`, `wxSame` in `page/18-ground.js`.
- Test `tools/page/sameground.js`: flat and globe, far and close, each month the sheet kept is
  the sheet laid afresh, pixel for pixel.

## 855 The frame meter tells the long frames apart

The first report could not say what the long frames were made of: all the timed work together was
a quarter of each second. The report now has, for the frames over 50 ms: how many and how long,
what timed work fell inside them, how many had layers sent or a new box cut, and the browser's own
count of what held the page (scripts by name where it tells them, layout and painting). What is
left is time spent waiting on the card.

- `mtSlow`, `mtHeld`, `MT_SLOW` in `page/32-meter.js`. Off, nothing is watched.
- Test `tools/page/meter.js`.
