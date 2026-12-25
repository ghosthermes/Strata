# 1005 and 1006: long want wears a ruler down, and movements keep a class

For Drumian. Ghosthermes on a card, 2026-12-24: "Yes, and fix movements".

- 1005: want at 80% or more, held for longer than five years, wears out what holds an order up, a
  little more each year. Under councils it also turns people to the market. When want ends, the
  wear fades twice as fast as it came. A crisis reads want over three years, so one bad harvest does not
  bring it on.
- The rupture risk counts the years of want on a badge, with how much of the order's hold they have
  worn away. Page test `tools/page/longwant.js`.
- 1006: when a change of order removes a movement's class, the movement passes to the class that
  does the same work in the new order.

Two options that sat on their line were moved off it, since the worlds changed under them:

- A waterworks saves a third more lives (`water_saves` 0.006 to 0.008, now on the balance sheet).
- Arrivals at the gates, Set them to work: the pay cut is smaller (`arrivals_work_wage` -0.21 to -0.08).
  The work feeds people and the lower pay starves them, so the deeper cut had cancelled the choice out.

Measured on 40 worlds, 150 years from year 160, questions answered with the first option, on top
of the reign arc (`cargo run --release --example topped 40 150`; mean reign in years, without
these two items and with them):

| order | levers | without | with |
|---|---|---|---|
| councils | usual | 57 | 66 |
| councils | Plan investment at the top | 116 | 35 |
| councils | every lever at the top | 131 | 49 |
| Directorate | usual | 88 | 98 |
| Directorate | Security at the top | 118 | 82 |
| Directorate | every lever at the top | 81 | 66 |

The last act (820) let a starving Directorate fight its fall off, so long want also cuts the odds
of that fight.

The map nobody plays, years 240 to 300: councils hold 16% where they held 7%, a Directorate 41%
where it held 49%, capital 42% where it held 43%. Median organisation under councils stands at 0.90
and 0.91 against a limit of 0.90. `tools/table-pinned.txt` is pinned again.

Saves: all five figures are on the balance sheet, and a save from before carries on under the old
rules (`JOINED`). With the old values the unplayed table and the played council games come out
the same as in 0.201.0, so these two items need no older build beside the new one.
