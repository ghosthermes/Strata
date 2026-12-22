### A balance sheet, and the first rebalance for play (items 570, 540, 546)

Raven, 22 Dec: "id like you to do a general rebalance for player experience, in case anything is just making the game boring. (even if its following the materialist engine rules) we can tweak the balance without adjusting the determinism of the engine, so rebalancing on each update isnt a nightmare."

**The sheet (570).** `crates/sim/data/balance.txt` holds the figures tuned for how the game plays, one name and one number each; `crates/sim/src/balance.rs` reads it and the rules name their figure. Nineteen figures to start: how fast habits of living move, the dice and spacing of questions, what unanswered strikes and risings cost and leave behind, what the ruler's answers to a cause are worth. No rule changed: with the old figures the table of unplayed worlds is the same byte for byte, and three recorded games replay to the same wars.

- Try a figure without a rebuild: `STRATA_BALANCE="custom_years_down=8" cargo run --release --example table`, or in the browser `#world=7&era=160&balance=custom_years_down:8`.
- `FEEL=1 cargo run --release --example playtest all 24` adds a line per bot on what a game is like to sit through: questions a decade by how far into the game, and the share of decades that were dull, flat, or starved with nothing coming of it.
- Page tests that replay a recorded game add `tools/page/recorded-balance.js` to their link, so a rebalance leaves their history alone. When a figure changes, its old value goes in that file.

**What changed, and why.** Read from the eight longest games sent from itch.io (71 to 378 years) and bots over 250 years on 24 worlds.

- **Habits of living fall in 12 years, not 25** (546). The three long games that sat at 90 to 100% hunger were under late capital, and the people were not starving: they earned more than fed regions did (4.1 against 3.5), but a fall in real wages left them under what they had grown used to, and at 25 years that reading stays pinned for about forty. Unplayed worlds: capital's regions pinned at the ceiling of hunger fell from 10% to 7% (years 160 to 240) and 15% to 7% (240 to 300), both back inside the table's band; changes of ruling order a century went from 26 and 25 to 22 and 22.
- **Speed 5 is ten times speed 4, as 4 is ten times 3** (540). A year took 3 minutes at speed 3, 18 seconds at 4 and under a second at 5; speed 5 now takes about 2 seconds. Speed 3 stays where Raven set it on 30 Nov (half a second a day), and speeds 1, 2 and 4 are as they were.

- **Closed borders costs more tools** (-0.2 to -0.24, now a figure on the sheet that `laws.txt` names as `@closed_borders_tools`: a data file can take any number from the sheet this way). Under capital the law moved tools by 12% in the bite gate before, and by 10% once habits fall faster, a hair under its line; it now moves 14% under capital. (-0.27 was tried first: it took the Weaving mill to 8% against 10. The thin options trade places whenever the world shifts, which is its own item, 575.).

The table goes from three figures outside their bands to two, both outside before: capital's early hunger (0.03 against a floor of 0.05) and changes of ruling order in the first eighty years (40 a century, at the band's edge; 42 before).

**Found and not changed** (each needs more than a figure, or a taste call):

- 575: the bite gate's thin options trade places whenever the world shifts. Three full runs on this change failed five options, then Closed borders, then the Weaving mill (21%, 8% and 13% at three weights of an unrelated law). Options a point or two over their line will be tipped by any rebalance. They want real margins, or a gate that reads more worlds for an option near its line.
- 542: unanswered strikes and risings still cost nothing that lasts. Tried: organisation left by a spent strike 0.02 to 0.04, by a burned-out rising 0.03 to 0.06, and its push on temper 0.06 to 0.09. Doing nothing then cost a bot more (capital's mean first reign idle against building 66/90 became 47/78), but the bite gate lost five options: the extra organisation drowned Hall, Right to combine and two union answers (8 to 10% against 10), and the temper mark alone took the Mine to 7% against 8. All three figures stand as they were. The cost wants a place that does not raise everyone's organisation.
- 571: the treasury has nothing to buy. A governing, building bot sat on five years' income in 53 to 74% of years; the largest realm played held 2,000 to 3,000 for 150 years. Costs are flat and income grows with the realm.
- 572: the reading called hunger is people short of what they are used to, not people starving. At the ceiling it reads as famine while nobody dies of it.
- 573: the lords' first twenty years ask 0.6 questions a decade (other orders 1.4 to 1.9), and 28 of 47 outside games began at year 0.
- 574: one player answered causes 2,089 times in a 378-year game: answering is cheap enough to hold the lid on for ever. The three answer figures are on the sheet, unchanged, waiting on a replay of that game.

Tests: `balance::tests` (the sheet gives every figure and no other; an override changes one figure and refuses a wrong name).
