### The codex: the whole game explained, in the main menu (item 1099)

Ghosthermes, 26 December: "the only one who truly understands strata right now is you", and "write a codex for it that would go in the main menu".

- **Codex** is a button on the title menu, on the start card (a first visit never sees the title menu) and in the in-game menu.
- 33 short entries in seven parts: start here, people, the economy, power, crisis and overthrow, the kinds of ruler, the world. Each says what the thing is, how it works, what the player can do about it, which page it is on, and which entries it leads to.
- The first entry, "How it all fits together", is the whole game in eight steps.
- Under every entry, folded, are **the exact rules**: about 175 lines of limits, odds, costs and times (Ghosthermes, on the first two entries: "Go deeper"). Their figures are read out of the engine when the page is built (`crates/cli/src/figures.rs`), so they cannot go stale, and a figure the engine does not have stops the build.
- Whole lists come the same way: each kind of ruler's levers with their five settings, decisions and laws; every programme with its aims; every building and work with its cost and time; the acts for one region.
- The last part lists every word of the glossary, A to Z. A search field looks through both.
- Words only: no rule, world, save or pinned figure changes.
- Kept in step with what came after it: Censorship and its settings by name (item 1100), duties and bounties by good (715), trade agreements and the open door (716), and the slogan of each ruler (1102).
