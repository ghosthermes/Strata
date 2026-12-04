# How Strata is developed

Adopted 1 December 2026, at version 0.15.1. It replaces the "storms" used from 0.1 to 0.15
(batches of features that each ended in a balance pass). What is kept from storms: every
batch of work ends by putting the game back in balance. What changes: the work is named by
its goal, each goal has a finish line that can be checked, and every item has a number that
never changes.

## The three pages of the backlog

The backlog is a sheet with three pages.

- **Roadmap.** One row for each milestone, in the order they will be worked: its goal, what
  must be true for it to be finished, and how many items are still open.
- **Backlog.** Every open item: ID, milestone, area of the game, the item, its type (bug,
  feature, polish, balance, design, process), status, size and a note. Notes quote the
  player's own words where the item came from her.
- **Done.** Every finished item, with the version it shipped in.

An item's **ID is permanent**. Rows may be sorted or moved; "item 250" always means the same
thing. Commit messages, the changelog and notes refer to items by ID.

## Milestones

| Milestone | Goal |
| --- | --- |
| M0 Standing rules | Not work to finish: the rules every milestone is weighed against. |
| M1 Controls in context | Every control sits where the thing it moves is shown, every button says what it costs, explainer text stops taking constant room. |
| M2 Windows and events | Decisions happen in event windows (Crusader Kings 3); laws, classes, movements and war get full windows (Victoria 3). |
| M3 Look and feel | Theme packs, skin, map overlay style, save slots, portraits, sound, phone text. |
| M4 The world's economy | Other realms play by the player's rules; hunger and market faults that move the pinned table are fixed once, on purpose. |
| M5 People and stories | Named people with careers, a stand-in for the leader, rolls and checks, era scriptlets, revolution from below, watch mode. |
| M6 Release 1.0 | A public home, how the game earns, sharing, tests that guard pacing. |
| M7 Expansions | Each expansion is its own project after 1.0. |
| M9 Closing | Language, then the wiki, then the last patch rounds. Always last. |

**Working order** (Raven, gate of 1 December 2026): M2, then M4, then M3. The world's
economy comes before look and feel so that windows are not painted twice. The first piece
of M4 is every realm running the same rules as the player's (item 291); the pinned balance
table moves once there, on purpose. Milestone numbers are names, not the order.

**Standing rule from the same gate** (item 289): choices act on material things (grain,
hours, wages, land, arms). No new choice pushes unrest or clarity directly. Effects of that
kind from before the rule are listed as item 288.

The sheet is the live copy; this table is a summary. The order of milestones is the player's
call. One milestone is worked at a time.

## How a milestone runs

1. **Slices.** A milestone is cut into slices. A slice is one playable step: it builds, passes
   every gate, is pushed, and is published as a minor version (0.16.0, 0.17.0). Nothing waits
   for the end of a milestone to reach the player.
2. **Fixes do not wait.** A bug the player reports is fixed in a patch version (0.16.1) as
   soon as it is understood, whatever milestone is open.
3. **Notes go to the backlog first.** Anything the player says about the game becomes an item
   with an ID, her words quoted, and a milestone, before any work starts on it.
4. **A balance pass closes the milestone.** The bots are run, what moved is written down, and
   the game is put back in balance before the next milestone opens.
5. **Then the player plays.** The closing report gives a few concrete things to try. The next
   milestone starts on her word.

## Version numbers

Raven's standing rule, 4 December 2026 ("I'd prefer to make the next update after 0.99 be 0.100
not 1.0, unless it actually fulfills 1.0 goals completely"):

- Versions are `major.minor.patch`, and each part is a whole number, not a decimal. After 0.99.0
  comes 0.100.0, then 0.101.0, and so on, for as long as it takes.
- 1.0.0 is used only when the 1.0 goals are met in full. Running out of two-digit minors is
  not a reason.
- Anything that reads a version splits it on the dots and compares the parts as numbers
  (`"0.100.0"` is newer than `"0.99.0"`). Today only the save loader reads one
  (`game.html`, `String(d.v).split(".").map(Number)`); it already does this.

## When an item is done

- It is built and has a test, or a browser check for page work.
- The page explains it in place (a tooltip or the glossary), not in a tutorial.
- It has a line in `CHANGELOG.md` with its ID.
- Its row is moved to the Done page with the version it shipped in.
- If it settled a design question, `docs/HOW-IT-WORKS.md` records the thesis, the
  counter-case and what was built.

## Gates before every push

All of these must pass. A failing gate blocks the push.

```
cargo test --release --workspace          # includes the "does it bite" check
sh tools/same-engine.sh                   # native and wasm agree on 48 checksums
cargo run --release --example table       # the unplayed world, compared with the pinned copy
cargo run -q --release --example bite     # every option changes some outcome by 10% or more
AIMS=1 cargo run --release --example playtest all 48
```

The unplayed table is pinned. A change that moves it is made deliberately, in its own slice,
and says so (milestone M4 is where that is planned).

## Design rules that apply to every item

- When a design question is in doubt, copy the Victoria 3 or Crusader Kings 3 mechanic.
- Most of the play is buildings, jobs, economy and politics, with room to try things.
- The game teaches through tooltips in place. No tutorial script.
- The frame stays inside 16:9 or 9:16.
- No servers. No dependencies in the engine.
- New or edited player-facing text follows the flavor guide's WIP brief (approved 3 Dec 2026, https://claude.ai/artifact/3jSxteV24iCCt6JwdJ8eWg#c389114c-11f4); rewriting existing text waits for the language milestone (M9, item 269).
