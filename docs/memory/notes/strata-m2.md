---
name: strata-m2
description: Strata milestone M2 "Windows and events" (opened 2026-11-30 on Ghosthermes's card): slices 0.18.0 event windows, 0.19.0 laws by question, 0.20.0 class cards, 0.21.0 War page, 0.22 choices that can fail, 0.23.0 Movements page, 0.24.0 closing balance pass (giving in); what is left
metadata:
  type: project
  modified: 2026-12-01T07:19:52.242Z
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

Ghosthermes chose M2 Windows and events on a decision card on 2026-11-30. It answers the second half of her 0.15 notes (interface-notes (private note)) under the milestone process (process (private note)). M1 is in m1 (private note). All page work is in `crates/cli/assets/game.html`.

**0.18.0 (4cd7a4a), page.** Items 211, 257, 260. A box under "What is brewing" opens an event window: `eventCard(key)`, keys `cause:<kind>/<reg>`, `strain:<reg>`, `war:<polity>`, `dil:<title>/<reg>`. No Decisions tab.

**0.19.0 (b0d8536), engine and page.** Item 264. Laws answer standing questions: `group` in `crates/sim/data/laws.txt`, one law to a question, `enact_law` strikes the rival. New laws go at the END of laws.txt (saves name laws by position). Page: `lawsHTML`, `lawCard`. Left: item 275 (M4).

**0.20.0 (589330f), page.** Item 263. `classesHTML`: a card per class. Left: item 276 (M4).

**0.21.0 (415626c), engine and page.** Items 265, 34. `war.rs`: `war_support` (each side's will to fight, 0 to 100, with causes), `prizes` (the province a term names), letters from the other side (`would_offer`, `answer_offer`; stands a year, three-year wait), unrest +0.03 for a weary realm that sends a peace back. Page: `warCard`, `warClick`; the war's event window shows the same card.

**0.22.0 (7e2ade5) and 0.22.1 (77e32cf), engine and page; engine stamp changed, older saves may not load.** Item 273. Ghosthermes chose on a card (2026-11-30) that a risky choice rolls against the realm's own figures, not a leader with stats. `causes.rs`: `answer_odds(k, what)` (repression: `Region::repression` against the cause's strength and its class's organisation, by rung; a pension: strength and clarity), `answer_roll` (a throw from the cause's own state, not the world's dice), `last_try`, `SPURNED` (24-month wait after a refused pension). Page: odds and both outcomes on each button in `causeAnswers`. `ONLY=<text>` on the bite example runs a subset; `--example odds` prints the spread. 0.22.1 took the new direct mood pushes back out for her rule of 2026-12-01 (backlog item 289): failures act on material things only (cause strength, rung, a fifth of the region's arms).

**0.23.0 (92fb2d6), page only.** Item 261, the page half. The Causes tab is "Movements": `movements`, `moveCard`, `answerMove`. Kinds whose demand is on the realm (`WIDE`: take, borders, peace, a law) group into one movement with support, chapters and one answer for all; bread, school, road stay local. NOT built: the engine still keeps one cause to a region (spreads to a neighbour only, each climbs alone). That half is item 261, moved to M4 with item 291. Docs say so.

**0.24.0 (3885cda), the balance pass Ghosthermes chose; engine stamp ceb41609.** Items 277, 278. `give_in`: a side at zero will gives up the province the terms name (both at zero: nothing). 0.24.1 (b8265bb, stamp 6bb1dd1e; item 292, the coordinator's call by her Victoria 3 rule): a spent one-region realm is annexed, hers too; the clock stops at will 20 with her last region at stake. Letters never name a last region (`yields`), which put the Conqueror bot back at 0.20's gains (0.21 let one-region realms offer themselves; two in three realms hold one region). Page: "At zero" line, notice at 20, a give-in card, upkeep = 12 + 6 per other region under the flag.

**M2 is closed pending her play.** Not done: 122 ruler window (her design call), 287, 256, 274, 200 (waits for M3). Then 0.25.0 and M4: [strata-0-25](strata-0-25.md).

In `stepYear` the name `beat` is a local flag: use `writeBeat`.
