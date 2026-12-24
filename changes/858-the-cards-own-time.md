# 858: the frame meter asks the card for its own time

Ghosthermes, 23 Dec 2026, of a whole globe filling a 1920 by 1080 window: "performance is still
pretty rough but it is better", in a build where every timed kind of script is small.

What the page asks of the graphics card is not script: the calls return at once and the card does
the work afterwards, so no clock on the page sees it. Where the browser lets a page ask (a timer
query, which Chromium offers on most desktop cards), the meter now asks the card itself how long
it spent on the projection (the layers taken in, their smaller copies, the pass with the sky) and
on the light pass, and the report says it by the second: `the card's own time: globe … ; light …`.
Where the browser does not tell, the report says so. Off, nothing is asked.

- `mtCardTime`, `mtCardRead`, `mtCardRows` in `page/32-meter.js`; test `tools/page/meter.js`.
- Tried here in a browser set up to offer the query (`--use-angle=vulkan`): the answers arrive
  and no call is refused.
