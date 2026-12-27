---
name: strata-m4
description: Strata milestone M4 "The world's economy": item 291 (every realm on the player's rules), 0.26.0 and 0.28.0 shipped on 2026-12-01, what they found, what is still seat-only, and what comes next
metadata:
  type: project
  modified: 2026-12-01T11:38:26.565Z
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

M4 was cleared to start by the coordinator on 2026-12-01 under Ghosthermes's gate answers and her message handing over principle-following decisions (decisions-delegated (private note)). It builds on 0.25.0 ([strata-0-25](strata-0-25.md)). Thread title: "Build the world economy milestone".

**0.26.0 (commit f03fb86, 2026-12-01; artifact Version 82; engine stamp dd3b6fbb): first half of item 291.**
- Every region's buildings are counted from year one and stay counted through a change of order and a conquest (`plant::count_all`, default on). `STRATA_SEAT_ONLY=1` (native only) restores the 0.12 to 0.25 rule; with it the table equals the 0.25.0 pin byte for byte.
- The finding: a counted realm was richer because `count_plant` kept `plant = max(plant, usual)`. Room piled up unordered (room for 68 hands in 100 after 20 years; with every region counted capital held 80% of the map). Now `Region::usual_was` holds the usual pace's part, which follows its trade up and down; only ordered levels stand. The player's realm lost that hidden bonus too.
- Strikes empty buildings in every realm. Capital's rulers pay the player's pension when they buy a leader.
- Directorate aims moved to 1.15 / 2.0 / 3.3 by the documented odds rule (its idle line gained 0.55% a year, was 1.16%).
- Table re-pinned (`tools/table-pinned.txt`): capital 14 / 51 / 38 / 27% of the map by era, 0 out of band, 153k people at year 300.
- Bots (mean first reign vs 0.25): capital Idle 43 (37), Steward 75, Builder 92; councils about the same; lords Levier 29 (48), Rescue 90 (70), Steward 87 (75). Baseline file /tmp/claude-0/bal/playE.txt (session-local).
- Four history-fragile tests were rewritten to ask the rule over several worlds.

**0.28.0 (b6e79b6) built the first slice of the second half:** treasuries, works paid for, rulers ordering buildings, building at three times the price ([strata-rulers](strata-rulers.md)). **Still seat-only:** levers, the hand on each good (others use `rulers_priority`), laws (`seat.enacted`), acts, odds on cause answers (others answer by habit once a year in `causes_year`), war upkeep and will. This needs seat state per realm and simple rulers (copy Victoria 3's AI where in doubt). Each slice moves the pinned table again (0.26, 0.27, 0.28 each re-pinned it). Ghosthermes's gate said the table moves once on purpose; Claude split the item so a playable build shipped and the engine thread could proceed, and told her so in the 0.26.0 report. If she objects, later table moves should be batched.

**Order agreed with the engine thread and coordinator (2026-12-01):** 291 first half on main (done) → the engine thread hands over capital's switch-over (crises from a triangle at its limit, replacing strain sums for capital) plus the organisation-bonus taper (item 296, in `consciousness()`), released as its own build with item 294 as its test → then lords, then councils. Claude does the release. Do not change strain sums or the crisis trigger meanwhile. File ownership: thread-ownership (private note).

Items that ride along in M4: 261 (movements in the engine), 288 (old direct mood effects), 294 (patient capital too safe), 295 (thin bites). Second-half work and item 297: [strata-rulers](strata-rulers.md). Next new backlog ID: 298.
