### A late treasury has something to buy, and repression has a price (items 571, 574)

Second pass of the rebalance for play. Both are figures on the balance sheet (`crates/sim/data/balance.txt`); with the old figures the game plays as it did.

- **A wider realm builds more at once (571).** A realm worked two building sites at a time whatever its size, so a realm of thirty regions built at the pace of a realm of one and its treasury piled up behind a queue. It now works two sites, and one more for about every three regions it holds: 3 regions work 3 sites, 9 work 5, 31 work 12 (`sites_base = 2`, `sites_per_region = 0.34`). The Build page's Construction line shows the realm's own number. Other rulers order one building a year and are unchanged, so the table of unplayed worlds is the same byte for byte.
- **Repression costs money, paid either way (574).** Repressing a cause was free and could be pressed without limit: in one game sent from itch it was pressed 2,026 times, 1,538 of them inside one year. It now costs 6, and 24 more at full strength (`repress_cost_base`, `repress_cost_strength`), from the politics heading, paid whether or not it works, and it is refused when the treasury cannot cover it. The button says its price; "Repress every chapter" says the most it can come to. Buying a leader off costs what it did (10, and 40 more at full strength), now read from the sheet.
- Recorded games in `tools/page/` replay on the old figures (`recorded-balance.js`).
- Tests: `repression_is_paid_for_either_way_and_refused_without_the_money` (tests/causes.rs), `a_wider_realm_works_more_sites_at_once` (tests/plant.rs).
- Still open from the same read: 572 the hunger reading is want against custom, 573 the lords' quiet first twenty years, 542, 575.
