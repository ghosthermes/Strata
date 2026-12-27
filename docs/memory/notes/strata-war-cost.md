---
name: strata-war-cost
description: Strata 0.37.0 (2026-12-01, main e9226cf): war costs by its own dynamics (no fee, call-up, reserves), declare from another realm, lost presses fixed, peace always names a province; what was measured, what is left (items 310, 311), traps
metadata:
  type: project
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

**Released as 0.37.0 on 2026-12-01** (main e9226cf; artifact Version 96; engine stamp 4d2a2bbc). Answers play notes of the same day.

**Rules that decided it:** declaring war costs no treasury, the war itself costs by its own dynamics; copy Victoria 3 (call-up, a capital can be the prize); the gate of 1 Dec (same rule for every ruler; no new direct mood effects); the 15% rule.

**Engine:**
- `DECLARE_COST` is gone. Unplayed rulers declare only with a year of soldiers' pay (`upkeep_of`) in hand.
- `Region.mobilised` (0 to 2): rises to 1 over half a year at war, falls within a year of peace (`step_wars`). `goods.rs`: supply times `1 - MOBIL_HANDS (0.03) * mobilised`; arms demand plus `MOBIL_ARMS (0.02) * mobilised` of output.
- Reserves: dilemma effect `reserves +1` (`seat_effects`) sets mobilised to 2 while the war lasts; `military()` counts `1 + RESERVES (0.25) * (mobilised - 1)`. Replaced `unrest +0.08` on "Call up the reserves" (bite 9% to 20%).
- `pick_prize`: a capital is the prize where the front holds nothing else (the loser's seat moves). `peace_open` opens province terms only while `prizes` names one. Before, such a peace ended the war with nothing changing hands.
- Charter of the market towns: tools +0.24 (was 0.14; bite 10% to 16%).
- `Sim::grievance_at(kind, region)`: a Bread League whose hunger is mostly poverty says "hunger beside full grain stalls".

**Page:** `declareBtn(q)` on the War page and in another realm's region header (`foreignRow`); `#stepb` gone, `__strata.month()` kept for the replay check; `render()` leaves panes alone while a pointer is down (`pressing()`): 7 of 20 presses heard on 0.36 with the clock at speeds 3 and 4, 19 of 20 now; a `nameBtn` that cannot act is `aria-disabled` and toasts why; sites in `build.sites` end with pace and paid.

**Measured:** 144 worlds a seat, Conqueror's first reign: 17 to 19 wars, 7.5 to 9.2 regions gained (5.5 to 8.3 in 0.33). The call-up does not hold a conqueror back. Table re-pinned, 1 out of band on purpose (lords' unrest 0.06 in 160 to 240, item 299).

**Left, as the next work, ahead of rent:** item 310 (war pace and balance) and item 311 (war goals at the declaration and a peace-deal menu: humiliate at the least, annex, vassalise, investment rights).

**Traps:** `tests/books.rs` levy test averages ten worlds and flips when world history shifts: rerun before retuning. After an order the Build list reflows, so a second click can land elsewhere (not fixed). Browser checks: /tmp/claude-0/bal/war37.js, press37.js.

**0.37.1 (main 4374c58, artifact Version 97, engine stamp fa91aca9):** the report that years at war tick by too fast was a BUG, not pace. A war's length was `year - since`, so a December war was a year old on 1 January. Now `War.age` is advanced by the day and every reader uses it; the War page shows years and months. Do not slow or hold the clock at war (built and dropped). Lesson: when a player reports a number behaving oddly, look for the counting bug before treating it as taste. Table: two figures out of band, both item 299.

**0.38.0, the peace table:** see [strata-peace-table](strata-peace-table.md).
