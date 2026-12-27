---
name: strata-storm-3a
description: What Strata's storm 3a "Consequence, core" built (0.8.0 to 0.10.1, closed 2026-11-30), the rules it set and what it found
metadata:
  type: project
  modified: 2026-12-01T00:45:32.783Z
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

Approved by Ghosthermes on a decision card 2026-11-30; closed at 0.10.1 (commit 73ca1cf) the same day. See [strata-balance](strata-balance.md) for figures and tools.

**Built.**
- 0.8.0 lasting marks: a lever is an order that what is in force follows day by day (`Seat::orders` against `Seat::levers`; 360 days across the range, up to three times that against the organisation of whoever it presses). Laws in force bar lever settings (`bind =` in laws.txt) until repealed (`propose_repeal`). Decisions are carried out the next day; the bill is fought month by month.
- 0.9.0 events answer each other: dilemma tests `war`, `weary`, `losing`, `bill`, `law:<id>`, `chunk:<id>`, `after:<dilemma>/<n>`; effects `front`, `weary`, `bill`, `enact:<law>`, `repeal:<law>`; `urgent` questions. 42 dilemmas. A budget for trouble: `reeling` after blows, `calm` after quiet years.
- 0.10.0 a reason to play a reign: three aims a reign as multiples of the line it was handed (lords from the fixed 100: 4, 6.5, 10; capital 1.5, 2.5, 5; Directorate 1.25, 1.6, 2.1; councils 1.08, 1.2, 1.4; set so idle reaches the first in about half of worlds and a steward the second in about half). Legacy across reigns = the rulers' account (a point a year, 15/30/60 for aims, 3 a work, 4 a law, 8 a region gained) less the toll on the ruled (each year twice hunger plus twice unrest, 3 a blow, two blows a year at most). Tooltips for unrest and hunger list their terms in points (`Region::why_unrest`, `why_hunger`).
- 0.10.1 balance pass: a law that came by decree (`Seat::decreed`) keeps only the part of its yearly echo that teaches and angers.

**Rules it settled (Claude's design calls, open to Ghosthermes's veto).**
- "Is a fall a loss" (one of the critique's three calls): a fall ends a reign, not the game; the legacy runs across reigns. No victory screen.
- A decree is not a law carried: free, instant power must not keep paying.

**Findings worth remembering.**
- The trouble budget does not space crises: blows are mostly per-province slumps, each on its own cycle. One slump per realm (crash contagion) is backlog row 204, for the economy storm, and it will move the unplayed table.
- The Directorate's Security lever at the top buys about twelve years and doubles hunger; unrest shown rises. Left as designed, now explained in place.
- Early capital (era 0 worlds turning capitalist) reaches two aims within fifteen years: the takeoff is fast. Not changed.

**How to apply:** next candidates are storm 3b "Economy to manage" or the theme and UI storm; neither starts without Ghosthermes's word.
