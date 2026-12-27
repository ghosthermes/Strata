---
name: strata-storm-3b-close
description: How Strata storm 3b "Buildings and jobs" closed at 0.15.1 (commit 7a15e88, 2026-12-01): what the balance pass changed (lords' estate, a price on the luxuries levy), what it measured and left, and what is carried over
metadata:
  type: project
  modified: 2026-12-01T05:09:41.672Z
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

Storm 3b ([strata-storm-3b](strata-storm-3b.md)) closed with a balance and polish pass shipped as 0.15.1 (commit 7a15e88, 2026-12-01), after slice 4 ([strata-politics](strata-politics.md), 0.15.0, a47e3bb). Ghosthermes had not played any of 0.12.0 to 0.15.1 when it closed; nothing here is her call yet.

**What the pass changed.**
- **The lords' line is their estate** (`Seat::estate`, `ESTATE_WEAR` 0.03): treasury plus what was paid under the works heading, wearing 3% a year (grain rots 5%). Before, the line was the treasury alone, so every building was a loss on the day it was paid for: a builder reached the first aim in 2% of worlds, an idle lord in 100%. Lords' aims reset from 4 / 6.5 / 10 to 5.75 / 8 / 12. Page calls it "Lords' estate".
- **Under capital a levy on luxuries thins investment** (`goods::SPITE` 0.2 per point of levy strength, after Victoria 3's investment pool). Before, the Sumptuary bot led capital on both reign (84) and line (11.9% a year).
- `YEARS=200` on the playtest example plays past the hundred-year cap.

**Bots at 0.15.1, first-reign years over 48 worlds, idle / steward / builder / squeeze:** lords 77/68/46/28; capital 35/72/66/17; Directorate 59/88/86/63; councils 52/85/84/46. Levier / Sumptuary / Patron: lords 48/46/51; capital 72/80/73; Directorate 35/60/83; councils 46/89/87. Aims reached by a builder: lords 75/23/0%, capital 90/54/21%, Directorate 96/67/19%, councils 100/60/19%. Under capital no bot leads on both reign and line.

**Measured and left (Claude's notes).**
- Played to 200 years: capital's first reigns end (median 78 to 104); councils and a Directorate still coast (median 133 to 200). Left for the expansions Ghosthermes said will rework them (backlog row 248).
- Buildings bite at 12 to 15% on output a head (levers 14 to 147%). Left; change yields only together with the aims (row 242).
- Not done because it moves the unplayed balance table (pinned since 0.7.x) and so wants its own slice: other realms build, levy and meet the new politics (rows 226, 238, 244); year-one famine (217); a crash spreading through a realm's markets (204); the wage cycle's lean years (216).
- Open "3b Economy" rows carried over: 23, 25, 28, 34, 40, 73, 88, 122, 137, 167, 194, 204, 206, 216, 217, 219, 226, 228, 231, 238, 242 to 244.

**Next storm card put to Ghosthermes 2026-12-01** (not yet answered when this was written): "Theme and UI update" (recommended: theme packs, look, CK3-style event windows, save slots, phone text), "Economy, the world's side" (other realms build, levy and meet the politics; year-one famine; re-measure the world), "People and stories", hold for play. QA objectives sent with it: as lords order mills and watch the estate line; as capital build up and table the Shop Floor League's bill; set one levy and one subsidy and read Books.

**How to apply:** the next storm waits for Ghosthermes's word. If she picks more economy, start with "other realms build" and re-baseline the table deliberately, saying so.
