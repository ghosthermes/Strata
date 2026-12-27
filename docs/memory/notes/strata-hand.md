---
name: strata-hand
description: Strata 0.32.0 (2026-12-01), item 238: every ruler lays the player's hand on goods at the player's price; why it changes nothing yet, what makes it bite, and the tests it broke
metadata:
  type: project
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

**Released as 0.32.0 on 2026-12-01** (main 42a8c1c; artifact Version 91; engine stamp 2ea781e2). Third slice of item 291 after [strata-rulers](strata-rulers.md) (0.28.0) and [strata-movements](strata-movements.md) (0.31.0).

**Which rule decided it:** her gate of 2026-12-01 (every realm runs the player's rules, item 291) and copy Victoria 3.

**What it is:** `Purse::hand` on every realm, set each month in `goods.rs market()` by `Sim::ruler_hand` (rulers.rs): the good `goods::rulers_priority` names is a subsidy at +1; under `RESERVE_MONTHS` (3) of income in hand the ruler drops it and levies (-1) the cheapest good that is not grain. Levy and subsidy go into and out of the realm's own treasury by the player's constants (`TAKE`, `SUBSIDY`, `LEVY_PAYS`); a treasury at nothing pushes nothing. `Market::favoured` is no longer set. A realm is founded with `rulers::START` 100 (without it a new realm pushes nothing in year one). `STRATA_HANDS=off` (native) restores the free favour. The page says what a foreign region's rulers subsidise or levy.

**Measured, and said plainly in the notes:** with the hand on and with the old free favour the unplayed table is byte for byte the same. In six worlds of 300 years no ruler levied or ran dry (median treasuries: 600 capital, Directorate, councils; 1,400 lords). The rule is dormant until other rulers carry the player's costs: the next slice is other realms' wars on the player's terms (item 28), which gives them an army to pay.

**Lessons:**
- The table sits on a knife edge in one place: the lords' median unrest in years 80 to 160 reads 0.07 to 0.09 and the floor is 0.07 (0.10 at a fifth of the map). Any change can tip it. It is a remnant population (the calm lords are the ones left).
- Raising `plant::ATELIER` from 0.16 to 0.24 made the Atelier's bite fall (10% to 9%) and put the Directorate at 62% of the late map. The Atelier's reading is world noise around 10%; a constant will not give it margin (item 295).
- Tests that asserted the old rule were rewritten to ask the new one: `the_players_hand_on_goods_stops_at_her_borders` (books.rs), `an_answer_is_followed_up_years_later` (seat.rs: twelve seats, not six).
- The gate script's bots step printed nothing when run inside the background gate; run the bots on their own.
