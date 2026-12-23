# 768: a turning globe draws nothing again until it rests

Ghosthermes, 22 Dec, on the preview with 767 in it: "map rotation in 0.155.0 or the latest
preview is still very fucky on globe view, even zoomed in. up and down."

767 stopped the flat map under the globe from shifting by fractions of a pixel. It still drew
every layer of that map again on every step of a turn and sent each to the graphics card (two
full pictures a step, up to 4,096 pixels a side), and a turn north or south moved the map's box
every three or four steps: each move a wait for the new drawing and then a leap.

- The box is cut with room to spare (`PJ_ROOM`, 15% of its span on each side, never so much that
  the map must be drawn coarser) and kept for as long as what the screen shows lies inside it
  (`PJ.keep`, `pjView`).
- While the box is kept a turn draws nothing and sends nothing: the card reads the same map at
  the new angle. Measured over thirty steps of a drag, up, down and sideways at two zooms:
  layers sent 60 before, 0 or 1 now; box moves 0.
- The layers are drawn once more when the turning has rested for `PJ_REST` frames (`pjFrame`),
  which sets towns, armies and marks upright for the new angle. During a turn they lean slightly.

Not measured here: frames a second. This container has no graphics card and spends its time in
the projection's own pass, which a real card does at once. The verdict is Ghosthermes's.

Test: `node tools/page/view.js`.

## Two more loads found on the way

Counting what is sent to the card layer by layer (`STRATA_BENCH.proj().sent`) showed two things
that never stopped on a projected map:

- The effects layer (sparks, caravans) was painted and sent about twenty times a second even
  when it was empty and the game paused. It is now left alone when nothing on it has changed,
  with or without caravans, and waits through a turn (`sparkFrame`).
- The pointer's light repainted the light pass, and sent it, on every move of the mouse during a
  drag. On a projected map being turned it now waits for the rest (`lanternMove`).

Over ten steps of a drag the four layers were sent 0, 11, 0 and 33 times; now 0, 2, 0 and 1.
Standing still, the effects layer went from about seventeen sends a second to none.
