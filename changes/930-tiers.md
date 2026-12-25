- **Who runs it:** the Realm page's Provinces box now says who holds each region's offices. Every region has a local body, and every region but the seat a provincial government. Each belongs to the class strong enough there to hold it: green for the class the order belongs to, yellow for another class, red for the class the order lives on. The box stands for a realm of one region too, and a region's own page carries the same line (item 930, slice 1).
- **Kept at home:** the offices keep part of what their region pays, 15% by law and more where their holders are organised and the seat's reach is short. It never arrives in your treasury. Owners add it to their income, the ruled share it as food and relief, and the holders organise on it. Each row gives the share and what it cost last year, and on hover the figures that move it (item 930, slice 2).
- **Who holds the offices counts:** laws the holders oppose are obeyed less, force costs more where the ruled hold them, and a province run by your own class is easier to hold in a rising (item 930, slice 2).
- A game saved before this plays on under its old rules. The figures are `tier_*` on the balance sheet.

Measured on 24 worlds, 150 years from year 160, on top of items 1005 and 1006 (`topped`; mean reign in years).
First figures only, to be read again and the table pinned once those and the reign arc are on main:

| councils | tiers off | organisation 1 | organisation 0.5 (now) |
|---|---|---|---|
| usual levers | 65 | 50 | 61 |
| Plan investment at the top | 29 | 52 | 40 |
| every lever at the top | 50 | 79 | 59 |

With every `tier_*` figure at nought the unplayed table matches its pinned copy to the byte.

Two engine tests want a seat under the lords at year 60 whose towns are at their usual size, and the
moved world gives them one a little larger: `politics.rs` towns_under_the_lords (0.253 of a limit of
0.25) and `plant.rs` under_the_lords_towns (1.38 times of 1.4). Both pass with the figures at nought.
To be settled with the final figures, since the worlds move again before then.
