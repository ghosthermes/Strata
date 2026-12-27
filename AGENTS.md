# Strata

## What this is
A strict Marxist historical-materialism and economic engine, shown as visual layers, hence the name.
Its core heuristic is contradiction triangles tied to everything else and to each other.
Genre sits between Dwarf Fortress or RimWorld and Victoria 3. The player is the polity at the top,
"the zeitgeist of her polity, and its leadership de-personified". Rust engine, compiled to WebAssembly,
one HTML page, no servers ever. Public, MIT.

## Read first
1. docs/memory/state.md, where the release stands today
2. docs/memory/decisions.md, the standing rules and settled design calls
3. docs/PROCESS.md, milestones, backlog pages, version numbers, gates before every push
4. docs/HOW-IT-WORKS.md and docs/VISUAL-IDENTITY.md

## Build and gates
```
rustup target add wasm32-unknown-unknown
cargo build --release -p strata-web --target wasm32-unknown-unknown
cargo run --release --bin strata -- game        # writes out/game/strata.html
cargo test --release --workspace                # includes the bite and emergence gates
tools/gate.sh
python3 docs/voice-scan.py --strict             # every new line of game text
```
GitHub Actions minutes are spent until about 2027-01-01. Run the gates locally before merging until then.
Run only the few tests that catch the worst breakage for what you touched (Ghosthermes, 2026-12-27; docs/memory/decisions.md).

## Rules every change follows
- No rotor or engine-core coding until Ghosthermes approves a deeply drafted design.
- When in doubt, copy Victoria 3 and Crusader Kings 3 mechanics.
- Options must change outcomes by at least 15%. "One in, one deepened." Leaders are faces only.
- Lead with badges and figures. Fold prose away. Players hate unrewarding reading.
- Flavour text and the stats inside it are visibly distinct (colour or weight).
- Figures in the gold ledger face, names in aqua, through rich().
- An open page holds still. Motion follows change only.
- New game text passes the flavour guide's Never list and the voice scanner, and gets a second review.
- Item IDs are permanent. Merge commits, not squash. Push per mostly stable update.
- Versions run 0.99, 0.100, 0.101 and on. Never 1.0 until the 1.0 goals are met.
- Desktop only. Phone performance is not a target.

## Who decides
Ghosthermes decides taste and design. Standing rules decide the rest, and the change says which rule decided.
Threads may merge their own PRs on green. Playtests wait until a large bulk of the game exists.

## Model routing
Routine code and tests: proxy model `worker`. Design drafts and final review: `judge`.

## Memory
Update docs/memory/state.md at the end of every session: where things stand, a few lines, no history.
How an item was built goes at the end of docs/memory/built.md, which is for searching, not for reading whole. Append settled matters to decisions.md.
This repo is public. Nothing private goes in it.
