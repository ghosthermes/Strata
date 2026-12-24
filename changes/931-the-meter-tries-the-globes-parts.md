# 931: the frame meter tries the globe's parts on the machine it is played on

Ghosthermes, 23 Dec 2026, with two reports from the globe (46 and 31 frames a second on an RTX 4060):
"globe mode gets the worst performance for sure", "i wonder if its vestigial code?" In both, most of
each slow frame (152 of 185 ms a second, 468 of 533) lay in no script and no draw call the meter times.

What was counted where there is no card. Traced in Chromium, a canvas at opacity 0 is still handed to
the browser's compositor every time it is drawn (one `PrepareTransferableResource` a drawing); hidden,
it is not. So item 906's guess holds for the three layers it hid, and the map's own canvas, which
takes the pointer, is still handed over 6 to 10 times a second at the plane's full size. What that
costs on a card cannot be told here. And a counter-case stands in her own reports: the smaller plane
(4 million pixels, in another browser) ran worse than the larger (10 million), so the bytes copied
do not alone explain it.

So the meter now settles it on her machine. Its box has a button, "Try the globe's parts". On a
projected map it holds one part back at a time, five seconds each, about a minute in all, and adds a
row for each way to the report: as it is; as before 906; the map layer hidden too; the movers, the
light and the map each not sent, then not drawn; nothing sent; the plane at half size. Each row has
the frames a second, the slow-frame time, the beats and what was sent. The picture is wrong while it
runs and is put right when it ends. Nothing is sent anywhere. The cure is built from what it shows.

- `MT_TRY`, `mtTryStart`, `mtTryStep`, `mtSkip` in `page/32-meter.js`; `PJ.hold` and `PJ.capK` in
  `page/24-projection.js`; `body.proj.projold`, `body.proj.projnomap` in `page/style.css`; test
  `tools/page/meter.js`.
