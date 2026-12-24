# 1092. Map resolution, a slider

For the reader of the changelog: the View card has Map resolution: 100, 50, 33 or 25 percent, or By
itself. Lower draws the whole map in larger dots with hard edges and runs faster. Names, panels and
text stay sharp.

- **Asked by** Ghosthermes, 24 December: "a quick resolution percentage slider too ... nearest
  neighbor, hard pixelation/dither. should be a simple implementation this time round, room for later
  update improvements". It takes the place of 896's Map sharpness row, which had full and half.
- **Four places and no more.** At 50, 33 and 25 percent a dot is 2, 3 or 4 screen pixels each way, so all
  dots are one size. At 75 some would be twice as wide as their neighbours.
- **The flat map** is now lowered whole, where 896 lowered only its light. Its names go on a sheet of
  their own while the dots are large, and a realm's border is never thinner than a dot, since a dot half
  covered takes half the colour.
- **By itself**, the default, is 100 until eight slow seconds of play on end, then 50, as 896 had it.
- **Left for later:** the light over the flat map keeps dots twice the land's, as at 100 percent; the
  globe's borders break into dashes at the low places; no place between the four.
- **Tests.** `tools/page/sharp.js`.
