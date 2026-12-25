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

Measured on 40 worlds, 150 years from year 160, questions answered with the first option
(`cargo run --release --example topped 40 150`; mean reign in years, 0.201.0 and now):

| order | levers | 0.201.0 | now |
|---|---|---|---|
| councils | usual | 45 | 58 |
| councils | Plan investment at the top | 113 | 33 |
| councils | every lever at the top | 132 | 52 |
| Directorate | usual | 61 | 72 |
| Directorate | Security at the top | 105 | 63 |
| Directorate | every lever at the top | 50 | 46 |

Under capital, want seldom stands that high, so nothing here touches Security (97 years against 77
at the usual levers, was 72 against 61) or the Pace of work (86, was 91).

The map nobody plays, years 240 to 300: councils hold 16% where they held 7%, a Directorate 41%
where it held 49%, capital 42% where it held 43%. Median organisation under councils stands at 0.90
and 0.91 against a limit of 0.90. `tools/table-pinned.txt` is pinned again.

Saves: all five figures are on the balance sheet, and a save from before carries on under the old
rules (`JOINED`). With the old values the unplayed table and the played council games come out
the same as in 0.201.0, so these two items need no older build beside the new one.
