---
name: strata-0-27
description: Strata 0.27.0 and 0.27.1 (2026-12-01): capital's crises switched from strain sums to the contradiction triangles; what was released, how the page reads it, measured figures, and what is still on the old rule
metadata:
  type: project
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

**Released 2026-12-01 as 0.27.0** (main c287497; engine thread's branch claude/project-thread-y4gooq at 1537207 merged; engine stamp 091df7b6; artifact Version 83). Ghosthermes approved the engine direction at her gate of 2026-12-01 (design-audit (private note), [strata-rotors](strata-rotors.md)); this is its first acting layer.

**The rule (engine thread's, `crates/sim/src/triangles.rs`):** three of the five triangles are antagonistic (forces and relations, surplus, class power). `Triangles::crisis` is true when one has stood at its limit (tension 1) for `HOLD_YEARS` = 2 in a settled order. For a switched order (`triangles::switched`, capital by default) `Sim::risk` returns that as the chance and `Sim::crisis` breaks on it, naming the layer. Capital keeps seven years between crashes. `crisis_outcomes` unchanged. `STRATA_TRIANGLES=none` restores strain (table then equals the 0.26.0 pin); it also takes `lords`, `councils`.

**The build thread's part (its files):** `risk()` gives the three tensions as `feeds` and the highest as `near` for a switched order (`antagonism_words` in history.rs); the page's risk row has a ninth entry (switched) and says Breaking when one stands at its limit ("if it is still there when this year turns, a crisis breaks"), Tense from 0.8. Glossary on strain and unsold goods updated. Capital's aims 1.5 / 5 / 11.5.

**Measured (48 worlds):** a capital crisis every 10.6 years. Mean first reign 0.26 to 0.27: Builder 92 to 63, Steward 75 to 64, Idle 43 to 38, Sumptuary 93 to 60, Patron 95 to 59, Levier 67 to 32 (watch), Reform 70 to 53. Table: under capital unrest 0.17 to 0.25, hunger 0.06 to 0.17, tools a head halved, 204k people at year 300. Bot file /tmp/claude-0/bal/playJ.txt (session-local).

**0.27.1 (main add072f, 2026-12-01; artifact Version 84; engine stamp 98c27a4f; table unchanged):** the engine thread's `Triangles::outlook` (c5c68a7) gives where each tension is heading. Only capital's surplus layer (`outlook[2]`) is a real projection, read from the reserve army; `Risk::ahead` carries it and Rupture risk says "Heading for its limit" about two years ahead (seen at year 170 before a crash in 172). Other layers' outlook is a crude trend: if shown, call it "rising", never "heading for its limit".

**Seen in play:** before 0.27.1 the surplus tension jumped 0 to 1.5 inside a year; crashes come 8 to 9 years apart, each "profit too thin" (that is the wage law; the coordinator decided investment should follow expected sales, the engine thread built it behind `STRATA_SALES` and hands it over after 0.28). Class power sat at 0.6 to 0.85 throughout. Taste question for Ghosthermes: the pace of crashes.

**Not done:** lords, councils, Directorate still on strain sums (lords next, one build each). Item 296 (organisation taper) is blocked until density in `consciousness()` reads how many are gathered in works; the build thread offered to do both as a small build.
