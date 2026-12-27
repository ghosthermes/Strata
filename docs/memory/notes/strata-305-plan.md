---
name: strata-305-plan
description: Plan for Strata item 305 (Victoria 3 movements, ideologies, laws): four slices, clout formula, creeds by clarity, keep-the-law and owners' movements, the bloc; doc link
metadata:
  type: project
---

> Working note, not settled design. Written by Claude while the game was being built (November and December 2026). Parts are out of date or were tried and dropped. Quotes and private links are taken out.

Design doc (2026-12-02): (private design page). Decided by standing rules (copy Vic3; classes not liberal IGs per coordinator; rule 289 no direct mood; engine rule keeps owners' coups out). Nothing waits on Ghosthermes; she may taste-test hegemony-by-clarity and bloc size.

Slices, one release each:
1. DONE 0.50.0. Clout and creeds: clout from property, means and numbers (income alone was rejected, see release log), under 5% = marginal. Each law gets a stance per creed (Levellers, Open Ledger, Old Covenant, Order) in place of 3 fixed sides; a class holds its own creed by clarity, the ruling creed for the rest (hegemony). Laws window shows clout and stance. Table unchanged (only the player passes laws).
2. DONE 0.51.0. Keep-the-law movements; owners' movements for laws (petition only); movement strength adds to bill backing or resistance.
3. DONE 0.52.0 (97b4567). The bloc (fold in 245, promising a cause's law for later, per the expansions thread): ruling class always in, player adds one or two; legitimacy = bloc clout; approval moves org and cause growth. Under the councils the commoners govern from the start (laws::founding).
4. Other realms pass laws (275 with 291); table re-pinned once.
302 pools later add an owners' fraction with clout; 304 builds on slices 1 and 3.

Leave room for the expansions: no new hard-coded creeds, law groups that can hold governance laws (expansion-room (private note)). See movements-vic3 (private note), [strata-ownership](strata-ownership.md), [strata-m4](strata-m4.md).

DONE 2026-12-02: slice 4 shipped in 0.54.0 (833165b); 305 moved to Done. Leftover: item 338 creeds keyed by name in data.
