### The world market as a board (items 710 to 714)

Ghosthermes, 2026-12-22: "gamify the world market mechanics the way victoria 3 does kinda." First layer: page work on what the engine already reckons. No rule moved; the pinned table is untouched.

- **The world's price stands beside yours (710).** The goods table of the Market page has a World column: every realm's price of the good, weighed by what each asks for. Red where the good is 15 in 100 dearer at home, green where it is cheaper.
- **Openings (711).** A good at least 15 in 100 dearer on one side of a border that is not open is listed with both prices, the gap, who holds the door (your embargo, your trade law, custom's tolls, their door, a war) and the one choice of yours that bears on it: lift the embargo, the trade law's card, or the state's hand where the world pays more for what you already make. An opening taken waits on the board and answers a year later with the price then and now and what crosses a month, or says the door is still shut.
- **Standing (712).** For each good: your place among all realms by what you make, your share of the world's, places gained or lost since the year turned, and who is first. Standing is climbed by three rungs, each told once when won and once when lost: first among the realms on your borders, among the first ten of the world, among the first three. A rung won is the year card's line. The page sends a `strata:standing` event for effects.
- **Who feeds whom (713).** Folded under the board: each good of which a tenth or more of what you use comes from abroad, with the realm most of it comes from, and each realm that takes a tenth or more of a good it uses from you.
- **The trade's account (714).** Four tiles: what you send out a month, what you bring in, hours of labour that come back for every 100 sent out, and how many goods you hold each rung in.

New read-out `world_market_json` in `crates/web` (reads only). Page code `page/29-market.js`; `STRATA_BENCH.worldMarket()`. Test `tools/page/market.js`. Glossary entry `world market`.

Logged for after Wuliuan, each needing a written design before any engine code: 715 tariffs and aid by good and by direction; 716 trade agreements with one realm; 717 standing pays (a top producer bargains better); 718 dependence as a weapon (an embargo bites by the share of the trade held; unequal exchange drains value); 719 ports and merchant houses (trade capacity as buildings, the merchants' gains as a class income).
