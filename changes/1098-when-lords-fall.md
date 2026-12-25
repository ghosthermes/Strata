### When lords fall to capital (item 1098)

Stands on items 1005 and 1006, and goes in after them. Raven, 24 Dec, on a card: "Approve as drafted". Design https://claude.ai/artifact/HL7Sw7FMbwwejMPH1VxQ7B.

In the itch.io logs of 24 December, and in all 40 lords' reigns run on the build of that day, want went from about 5% to about 80% in the first year after a lords' realm turned capitalist. The first wage paid about a sixth less than the living people were used to under the lords.

- **Own plots.** The new wage workers keep part of their living from their strips and commons, less each year for ten years. It comes half off what the owners eat and half off what they build, so nothing is made of it. Landlords with a table of their own pay none of it.
- **Enough.** What people count as enough drops by 15% at the turn.
- **The turn.** The new class starts from the living the villagers had, where it started from a bare minimum.
- **On the page.** The card that ends the reign says the plots are going. The Realm page shows how much is left and for how many years. New glossary entry: own plots.
- **The last act's card.** Its trail keeps the last two lines, so the first answer stands on a 720-pixel screen; with four long lines it stood below the edge.
- It holds in every realm that goes from lords to capital, played or not. Other changes of order are as they were.

Median want in the seat, by year from the turn (24 worlds, of which 22 or 23 had lords who fell early enough to read sixteen years; `cargo run --release --example lordsfall 1 24`):

| | year before | 1 | 2 | 3 | 4 | 5 | 8 | 10 | years at 60% or more |
|---|---|---|---|---|---|---|---|---|---|
| before | 8% | 80% | 81% | 72% | 56% | 11% | 15% | 10% | 3.7 |
| now | 10% | 42% | 42% | 32% | 28% | 18% | 19% | 9% | 1.3 |

Tools a head fifteen years on: 3.24, was 3.10. Capital still held 20 of 22 seats by then, where it held 22 of 23.

On the map nobody plays, years 240 to 300: capital 41% (was 42%), the Directorate 46% (was 41%), councils 12% (was 16%). Two figures stand outside their bands where three did; the new one is changes of order in years 0 to 80, which round to 40 a century, just over the top of the band (40). `tools/table-pinned.txt` is pinned again.

Saves: `plots_yield`, `plots_years` and `plots_custom` are on the balance sheet, and a save from before carries on under the old rule (`JOINED`). With `plots_yield` at 0 the unplayed table comes out the same byte for byte, so this needs no older build beside the new one.

Tests: crates/sim/tests/lordsfall.rs, tools/page/plots.js.
