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
| M8 The Ground | A larger world on a sphere, shown in an AuthaGraph-style rectangle that loops; plates, erosion, water, climate and biomes at Dwarf Fortress depth, feeding the economy; weather, day and night, armies, buildings and each realm's own look on the map. |
| M9 Closing | Language, then the wiki, then the last patch rounds. Always last. |

**Working order** (Raven, 4 December 2026, approving the revised roadmap,
https://claude.ai/artifact/R6jTsS1s9Zrw981LMJ6FCz):

1. Live fixes from her notes, as patch versions.
2. M4 close: the balance work that needs no approval, ending with one re-pin of the table.
3. Foundation slice: versioned saves that can replay an older generator (285), the page split
   into modules, page tests in the repository run on every release, player text in data (345),
   a map performance harness (401).
4. Design gate A (item 389): one design for the Ground, with a live prototype, approved by
   Raven before any generator or engine code.
5. M8 The Ground, in four slices: the sphere and the loop; the ground; the ground feeds the
   economy (one re-pin); the living map (M3's map items join here).
6. Design gate B, then Engine II: the engine items left from M4 (73, 106, 288, 293, 341, 342).
7. The rest of M3, absorbing what is left of M1 and M2.
8. M5 People and stories.
9. Raven's big playtest, kept for when most of the envisioned game is in.
10. M6 Release 1.0, then M7 Expansions, then M9 Closing.

**The Ground is split** (Raven, same day): the physical world (plates, erosion, water, climate,
weather, the map) is base game, M8. The metabolic rift and fossil climate stay in the Ground
expansion (M7).

The earlier order (gate of 1 December: M2, then M4, then M3) is done or folded into the list
above. The first piece of M4 was every realm running the same rules as the player's
(item 291). Milestone numbers are names, not the order. One build thread works down the list;
one design thread at a time drafts the gated designs beside it.

**Standing rule from the same gate** (item 289): choices act on material things (grain,
hours, wages, land, arms). No new choice pushes unrest or clarity directly. Effects of that
kind from before the rule are listed as item 288.

The sheet is the live copy; this table is a summary. The order of milestones is the player's
call.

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
5. **Then the play logs are read.** Each release ends with a read of the play logs and a short
   list of the biggest doubts. Raven's big playtest is kept for when most of the envisioned
   game is in; until then nothing waits for her to play.

## Version numbers

Raven's standing rule, 4 December 2026 ("I'd prefer to make the next update after 0.99 be 0.100
not 1.0, unless it actually fulfills 1.0 goals completely"):

- Versions are `major.minor.patch`, and each part is a whole number, not a decimal. After 0.99.0
  comes 0.100.0, then 0.101.0, and so on, for as long as it takes.
- 1.0.0 is used only when the 1.0 goals are met in full. Running out of two-digit minors is
  not a reason.
- A named Update takes the next hundred (Raven, 24 December 2026: "this wuliuan update is huge
  and the versioning should reflect it"): Wuliuan is 0.200.0, the next named Update 0.300.0,
  and so on. Releases between two Updates count up from there (0.201.0, 0.201.1). Fortunian,
  the launch, was 0.147.0, before this rule.
- Anything that reads a version splits it on the dots and compares the parts as numbers
  (`"0.100.0"` is newer than `"0.99.0"`). Today only the save loader reads one
  (`page/02-saves.js`, `String(d.v).split(".").map(Number)`); it already does this.

### Named releases

Raven's standing rule, 17 December 2026 ("it would be very annoying to update the store page for
every minor iteration. i reserve that for major updates. true version releases, not patches";
"we adopt the victoria style of naming our versioned updates after some consistent diverse
theme"; she chose geological stages):

- The playable build on claude.ai takes every version, as now. The itch.io page is updated only
  for a named release: about once a month, when a body of work is ready, never for a patch.
- Each named release takes the next stage of the geologic time scale (the ICS chart), oldest
  first, skipping the stages that have only a number. The name goes in the CHANGELOG heading
  (`## 0.160.0 "Wuliuan"`), the devlog title, the itch upload and the store page.
- The list so far, in order: **Fortunian** (0.147.0, the first public build, 16 Dec 2026),
  then Wuliuan, Drumian, Guzhangian, Paibian, Jiangshanian (the Cambrian); Tremadocian, Floian,
  Dapingian, Darriwilian, Sandbian, Katian, Hirnantian (the Ordovician); Rhuddanian, Aeronian,
  Telychian, Sheinwoodian, Homerian, Gorstian, Ludfordian (the Silurian); Lochkovian, Pragian,
  Emsian, Eifelian, Givetian, Frasnian, Famennian (the Devonian), and on up the chart.
- 1.0.0 keeps its rule above: it is named like any other release, and only when the 1.0 goals
  are met.

### Updates

Raven, 17 December 2026: "reorganize the remaining backlog including expansions, into
weekly-to-monthly variable frequency version release Updates with a capital U. patches are not
Updates." And: "the expansions as they were are no longer expansions, but just backlog ideas."

- An Update is a named release (above) with a theme and an item list. It ships when its items
  are done and every gate passes, one to four weeks after the last. Dates are targets.
- Every open backlog item belongs to one Update: the Backlog sheet's column I. Shipped rows read
  Shipped; standing rules read Standing rule and bind every Update.
- The Updates replace the milestones as the order of work. M7 is no longer a separate expansion
  track: its items are ordinary backlog, cut into Updates. Design gates already decided on them
  still stand, and a big system still passes the cointegration checklist (337).
- Versions inside an Update keep landing on the playable build. Patches are not Updates: a fix
  ships at once as a patch on the playable build and reaches itch with the next Update.
- Plan and order: the "Strata Updates" doc (linked from the hub). Before 1.0: Wuliuan, Drumian,
  Guzhangian, Paibian, Jiangshanian, Tremadocian, Floian (the 1.0 candidate), Dapingian = 1.0.0.

Shipping an Update:
1. Fold `changes/*.md`, give the CHANGELOG heading its name (`## 0.160.0 "Wuliuan"`).
2. Run every gate (`tools/gate.sh`).
3. Draw a new itch cover from the game's own code, 630x500 (itch's minimum is 315x250), and new
   store shots (`tools/promo/shots.js`). Raven, 17 December 2026: "for every Update, create a new
   itch.io icon for the game". The cover saves under `promo/release/<version>/`.
4. Lay the Update's bed behind the title menu (item 868): add one entry to the end of `UPDATES`
   in `crates/cli/assets/page/33-rock.js` with the stage's name, the first version that carries
   it, the fossil whose first appearance begins the stage (the ICS lists each stage's marker),
   a few words on what it is, a few words on what the Update brought (`brought`, shown in the
   label's tip, item 888), and its drawing in pixel rows. Run `node tools/page/rock.js`.
5. Push to itch (`.github/workflows/itch.yml`, or by hand while Actions minutes are out) and post
   a devlog titled with the Update's name.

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
sh tools/same-engine.sh                   # native and wasm agree year by year, four worlds, 40 years each
cargo run --release --example table       # the unplayed world on world::PINNED, compared with the pinned copy
cargo run -q --release --example bite     # every option changes some outcome by 10% or more
AIMS=1 cargo run --release --example playtest all 48
sh tools/page/run.sh                      # page tests on the built page: saves, smoke, pans, rule 387, desktop budget
```

The page tests need the page built first (`cargo build --release -p strata-web --target
wasm32-unknown-unknown`, then `cargo run --release --bin strata -- game`). A generator that has
shipped is frozen (`tests/generator.rs`); a change to the map is a new generator (item 285).
New games use the newest generator (`world::GEN`); the gates run on `world::PINNED` until a
re-pin moves them on purpose (`TABLE_GEN=` runs the table on another generator for information).
Phones are not a target (Raven, 5 December 2026): only the desktop budget gates a release.

The unplayed table is pinned. A change that moves it is made deliberately, in its own slice,
and says so (milestone M4 is where that is planned).

## Design rules that apply to every item

- When a design question is in doubt, copy the Victoria 3 or Crusader Kings 3 mechanic.
- Most of the play is buildings, jobs, economy and politics, with room to try things.
- The game teaches through tooltips in place. No tutorial script.
- The frame stays inside 16:9 or 9:16.
- No servers. No dependencies in the engine.
- New or edited player-facing text follows the flavor guide's WIP brief (approved 3 Dec 2026, https://claude.ai/artifact/3jSxteV24iCCt6JwdJ8eWg#c389114c-11f4); rewriting existing text waits for the language milestone (M9, item 269).
- New or edited game text also passes the flavour guide's Never tab (the AI voice: closing zingers, "not X but Y", stock literary words, hedged grandeur, the same shape line after line). Run `python3 docs/voice-scan.py --strict <changed text files>` before a PR; a ban hit is rewritten or listed with its reason in `docs/voice-allow.txt`. Old text's hits wait for M9. Patterns: `docs/voice-never.txt`.
