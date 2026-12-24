# 900, 901: on Mercator a town's buildings keep their size and their places

Ghosthermes, 2026-12-23, on the Mercator view: "some of my city's buildings appear on the sea. some
buildings redraw before my eyes, even while still", "the building redraw sometimes moves the
buildings around", "i dont seem to see it happen on globe".

Mercator draws its plane finer the farther north or south the view stands (up to four times), and
every mark took its size and every town its layout from the plane's pixels a tile. So a pan north
or south made buildings grow or shrink and laid every town out again, a moment after the view came
to rest; and with the view far from the equator the buildings stood too large for the land nearer
it, out over the water.

- Marks are sized and towns laid out by `markCell()` (`page/24-projection.js`): on Mercator the
  pixels a tile at the equator, which only the zoom changes; everywhere else the plane's own, as
  before. The same goes for the zooms at which towns, houses and works come in.
- On a projected map a town has one layout whichever copy of the plane it is drawn from (a turned
  copy laid it out turned, and which copy serves a town changes as the view moves).
- Buildings in the far north and south now stand smaller against Mercator's swollen land than they
  did, at the size they have on the globe at the same zoom.
- Not changed here: a town on a narrow coast can still set a house over water, on every view,
  because the layout does not ask what ground a house would stand on.

Check in `tools/page/view.js`.
