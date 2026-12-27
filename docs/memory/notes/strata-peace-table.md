---
name: strata-peace-table
description: Strata peace table (item 311): slice 1 in 0.38.0 (humble, pay, province), slice 2 in 0.41.0 (subject realms, annexation, who signs a white peace); rules, measured findings, what is left, traps
metadata:
  type: project
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

**0.38.0 (main 9500504, engine stamp 54d5904c): slice 1.** `war::Deal` (humble 25, pay 35, province 50), `Sim::position` (100 x front + points of the other side's will under 60), `LAND_FRONT` 0.5 (a province needs the front at +50: letting exhaustion buy land took a Conqueror from +8 to +19 regions a reign), `deal_open`, `propose_peace` (page bits 1 province, 2 humble, 4 pay, 8 = she offers, 16 subject, 32 annex), `Sim::dues`. Humbled = rulers' org -0.10 in the loser's regions, truce 10 y. `make_peace(0/1/2)` kept for bots and tests.

**0.41.0 (main 02a1bdf, 2026-12-01, artifact Version 101, engine stamp 2c0fd0cf): slice 2**, annexation and vassals. Decided under her rule when in doubt just copy Victoria 3 and crusader kings 3 mechanics.
- Subject (`W_SUBJECT` 70, `Purse.overlord`): keeps rulers and borders, pays `SUBJECT_TRIBUTE` 0.2 of treasury income, declares no wars, called into the overlord's wars and shielded by it. `Sim::throw_off` (player) / `break_free`: free and at war at once; an unplayed subject does it at arms >= 0.8 of the overlord's, 1 year in 10 (7 of 12 within a century).
- Annex (`W_ANNEX` 90): only a realm of <= 2 regions, alone on the table, one infamy a region.
- Page: toggles in `peaceTable`, verdict asked of the engine (`RAW.deal_open`), `subjectLines` on the War page, `throw_off` at the END of `OPS`.
- **White peace bug (item 330):** an attacker signed a white peace the day it declared, so wars declared on the player were never fought (644 declarations on played communes over 48 worlds). Now the declaring side signs only at front +15 against it, will <= `WHITE_WILL` 50, or `DRAGGED` 8 years. Found from the engine thread reporting "no played commune ever at war". Lesson: when a threat "never fires", read what the bots do with it before retuning the odds.
- Measured (144 worlds, 6 styles, all orders): a ruler who never answers a war loses the realm in 8 to 76 worlds (was 0 to 2); bots that sue for the cheapest peace at front -30 (default now; `SUE=0` fights on; `STRATA_WHITE=old` for paired runs) keep old reign lengths. So a humbling is a cheap exit: passed to item 310. A humbled commune loses cadre org, which may help it: asked of the engine thread.
**0.42.0 (main 1d79745, 2026-12-02, artifact Version 102, engine stamp 63543637): goals at declaration** (311 c, first of 310). `War.goal` / `prepaid`, `Sim::declare_for`, `goal_cost`, `default_goal` (unplayed rulers: a province, or annex a one-region realm). Infamy when named (1 province, 1 subject, 1 a region annexed), not again when taken. Declarer asks <= goal weight; an attacker not `spent` (front -15, will <= 50, 8 years) takes no offer lighter than its goal; a side declared on that gives in gives the goal + humbled; breakthrough takes land only in a war for land. Commune humbled: commoners' org -0.10, not cadre (engine thread's reading). Page: `declareCard` window (export `declare_for`, query `goal_cost`). Measured 144 worlds: Conqueror regions/reign 6.9-8.9 -> 4.3-6.5, falls to war 6-12 -> 13-27; peaceful styles unmoved. `STRATA_GOALS=old`.

**Left in 311:** rights to invest (after 302 to 303); rulers nobody plays using the whole table (every subject today is made at the player's table: labelled, against item 291 until built). Left in 310: call-up by law, a ruler that declares while already spent, her play notes. Her words: play-notes-dec1 (private note); war cost: [strata-war-cost](strata-war-cost.md); alarm: [strata-alarm](strata-alarm.md).

**Traps:** a new engine call from the page MUST go at the END of `OPS` in game.html or saves replay wrong; an error inside `render()` stops the clock; run the replay script in the foreground (its last seed is cut off in the background).
