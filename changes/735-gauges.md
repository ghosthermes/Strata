### Living gauges: bars that behave like what they measure (items 735 to 739)

Raven, 22 Dec: "there could be reactive shine wipes, fluid dynamic tubes pumping 2 tone (but the same hue) fluids with animation thats more or less active or more or less full dynamic to what they represent. might be better for some things than others. others can use spark and flame and combustion and plasma motifs". Each motif went in only where the engine already keeps the figures it shows.

- **Fluid (735).** A good's supply bar on the Market page, a lever on its way to a new setting, and want in the top bar are a liquid in two tones of one hue. The streaks stream at the speed of the flow (what was made and brought in, less what was used); the bar's end runs to its new place, overshoots a little and settles.
- **Flame (736).** Unrest's bar burns, inside the bar's own height, taller with the figure. Under 8% it is out.
- **Plasma (737).** A triangle beside the rupture gauge on Realm. A still seed as large as the strain; from 0.45 it gathers; past the line it throws tendrils and bolts to its three corners. One charge that eases, so it never snaps flat.
- **Shine wipe (738).** Once, when a year closes (the card's title) and when a works' level rises (its Build tile). Never over a figure, never on hover.
- **Fire in a works (739).** Where the icons thread's picture has a mouth (item 726), a fire burns in it as the works makes, lighting the cavity from inside, dark when fuel is short. Shown at 38 px and up.
- They run on the game's clock: a paused game is a still page. Effects Off or the system's reduced-motion setting removes every one and the page's own bars show; Soft halves them.
- Each placement is one row of `GA_PLACES` in `page/30-gauges.js` and can be removed alone. A canvas is laid over the bar; no markup of the page is edited. Show only: the engine is not touched (test: same world with and without).
- The top bar's plain cells, its trend wells and the people row carry none (item 740).
- **The treasury's glass (735).** On Books, in a slot the layout thread keeps for it (`.jglass`), the treasury is a liquid with a surface, as full as the treasury stands against the hoard line. A month that takes in more than it spends pumps from the left, a month that spends more draws from the right, and the surface carries the stroke across and settles. 92 px tall. Without the slot, or with Effects off, nothing is drawn and the slot stays shut.
- The fire burns only in a works that stands (a picture inside a tile that names its good). The pictures with a mouth sit only at building sites today, so no fire shows until a standing works carries one.
- Not built: a new spark (the map and the rising's window already have theirs).
- Test `tools/page/gauges.js`. Bench hooks `__strata.gauges()`, `gaugesSet(id, on)`.
