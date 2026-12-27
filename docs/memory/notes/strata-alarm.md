---
name: strata-alarm
description: Strata 0.40.0 (2026-12-01, main df2aa00), item 325: alarm, encirclement that grows with a commune's success; the rule, constants, what was measured, what is kept different, tools, and what the engine thread still owes
metadata:
  type: project
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

**Released as 0.40.0 on 2026-12-01** (main df2aa00; artifact Version 100; engine stamp cb2aad45). Item 325, asked by the engine thread, cleared by the coordinator under Ghosthermes's words: encirclement is her third trouble for council realms ([strata-council-troubles](strata-council-troubles.md)) and success should breed its own threats.

**Why:** the ring was the strongest owning neighbour's arms against the commune's, so a commune that did well grew strong and the ring fell away (engine thread's councils switch: Builder 96 of 100 years, no threat).

**The rule** (`war.rs` constants, `Sim::encirclement`, `Sim::alarm_toward(q, p)`, `Sim::living_of(p)`, `Region.alarm`):
- Alarm of an owning realm at a commune on its border = commune's exploited class income a head / its own - 1, full at `LEAD_FULL` 0.5; moves a third a year.
- Alarmed realms: buy arms `ARMS_LEVY x ALARM_ARMS 0.5 x alarm` of output out of the rulers' table only (capital: profit before reinvestment; Directorate: the cadre's cut; lords: their keep; at most 0.4 of it; `r.arms` = what was bought); trade x (1 - `ALARM_EMBARGO` 0.7 x alarm); declare at odds x (1 + `ALARM_ODDS` 2 x alarm), from `ALARM_WAR` 0.5 even if not `aggressive()`, counting other alarmed realms as beside them (`alarmed_beside`); join a war on the commune at `ALARM_JOIN` 0.5 x alarm a year.
- The ring = strongest owning neighbour in full + the others x their alarm. Siege still (ratio - 0.35) / 0.4.

**Decided under her rules:** alarm reads what working people live on, not output or arms (material; the example is what is feared). Arms come out of rulers' tables only, not wages (item 289; and taxing wages would raise the commune's lead and run away). **Kept different, labelled:** the player's own realm is never alarmed (her arms and border are hers).

**Measured (144 worlds, councils' seat, share of first-reign seats at siege >= 0.5, before then after):** Builder +10y 57 / 72%, +30y 43 / 61%, +60y 22 / 32%, +99y 7 / 21%. Patron 70 / 83, 49 / 72, 32 / 52, 28 / 49. Alarm at a Builder 0.54 rising to 0.72; at an Idle seat 0.45 falling to 0.14. Reign lengths on main unmoved (Builder 81, Steward 69); other orders unmoved. Table 0 out of band; unplayed communes' median siege 0.54 late (0.25), and they hold 17% of the late map (26%). Arming twice as hard changed little: the ring still loosens over a century for a Builder because its army grows with its tools.

**Tools:** `SIEGE=1` on the playtest; `STRATA_SIEGEX="lead,arms,odds,embargo,war"` or `off` (native); /tmp/claude-0/bal/siege.sh; browser check /tmp/claude-0/bal/alarm40.js (pick a council seat with `#prevpol` until `.who` reads "the councils"). Tests: tests/alarm.rs.

**Open with the engine thread:** they re-measure the councils switch on df2aa00 and report; retune by the knobs if a well-run commune still meets no threat. Item 328: risk box wording and glossary for `Risk.councils` when they hand the switch over.
