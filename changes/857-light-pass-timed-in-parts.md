# 857: the frame meter times the light pass in its parts

Ghosthermes' second report (23 Dec 2026, RTX 4060, globe, speed 5): 43 frames a second, and the
light pass 6 ms each but now and then 60 to 175. Where there is no card at all its script is 9 ms
at most, so the long ones are a wait on the card inside one of the pass's own calls.

With the meter on, the pass is timed in three parts, and the report says the longest of each and
how many ran over 30 ms: a new size for its canvas (and how many new sizes there were), the small
sheets sent up from memory (season, sky, lamps), and the drawing. The next report says which part
waits, and that part is what gets cut. Off, nothing is timed.

- `seaTm` in `page/18-ground.js`, `mtLight` in `page/32-meter.js`; test `tools/page/meter.js`.
