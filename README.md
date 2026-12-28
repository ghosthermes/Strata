# Strata

A grand strategy game about the thing under the map. You do not play a king or a general. You play
a realm's ruling order, and the world you rule is simulated class by class: who makes what, who
takes it, who goes hungry, who is organised, and who has worked out why. Push your line up, and
every lever that does it feeds the contradictions that can overthrow you.

It sits between a colony sim and a map game in the manner of Victoria 3 and Crusader Kings 3. The
tone is closer to a cyberpunk tabletop setting than to fantasy. There are no textures: everything
on screen is drawn by code.

Version 0.209.0 "Wuliuan". See [CHANGELOG.md](CHANGELOG.md) for what is in it and
[docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md) for how the simulation works today.
[docs/PROCESS.md](docs/PROCESS.md) says how it is developed: milestones, gates and when an item counts as done.

## Play it

The whole game is one HTML file with the engine inside it. It needs no install, no account and no
network. Only the copy played in the browser on itch.io sends anything: a play log with no name
in it, on unless turned off on the card shown before the first game.

- **Offline:** download [`docs/index.html`](docs/index.html) (open it on GitHub, then use the
  "Download raw file" button), and open the saved file in any current browser. Double-click works.
  It also runs from a phone's files app.
- **Online:** if GitHub Pages is switched on for this repository, the same file is served at
  `https://ghosthermes.github.io/Strata/`.

Your game is kept in the browser after every month. The Save button also gives the game as a code
you can copy to another device. A save replays your choices on the engine, so a save from an older
build still loads, and says so if history came out differently.

Hover or tap any underlined word for what it means. There is no tutorial; the game explains itself
in place.

## How it was made

The code was written by an AI (Claude, by Anthropic) to one person's design and direction. That
person played every build and sent it back with corrections. Nothing in the game is AI art, AI
sound or AI text made while you play. Every map, face and chart is drawn by the code, and every
name and legend comes out of the simulation.

## Build it

You need Rust (stable) with the `wasm32-unknown-unknown` target, and Node for one check. The
workspace has no dependencies.

    rustup target add wasm32-unknown-unknown
    cargo build --release -p strata-web --target wasm32-unknown-unknown
    cargo run --release --bin strata -- game      # writes out/game/strata.html

`docs/index.html` is a copy of `out/game/strata.html` from the last pushed build.

## Check it

    cargo test --release --workspace    # about three minutes; includes the two gates below
    sh tools/same-engine.sh             # the browser engine and the native engine tell the same history

Two tests are gates, and a push that fails either does not go out:

- **Does it bite** (`crates/sim/tests/bite.rs`): every lever, work, act, law, decision and answer
  the player can give is tried in paired worlds that differ only in that choice. Each must change
  some outcome by at least a tenth.
- **Emergence** (`crates/sim/tests/emergence.rs`): unplayed worlds must still produce unions,
  crises, capital export, every ruling order and a history that keeps moving.

For balance work there are faster tools:

    cargo run --release --example table              # 2 seconds: medians by era and ruling order, against bands
    cargo run --release --example playtest all 48    # 2.5 minutes: bot rulers over 48 worlds
    cargo run --release --example bite               # the bite check, with its numbers

The older commands still work and are useful for reading a world without playing it:

    cargo run --release --bin strata -- legends 1 300   # the history of world 1, in words
    cargo run --release --bin strata -- summary 1 300   # one line per region at the end

## Layout

- `crates/sim`: the simulation. No I/O, no dependencies, deterministic to the bit.
  - `world.rs` world generation. `society.rs` classes and ruling orders. `history.rs` the yearly loop.
  - `player.rs` the seat and its levers. `works.rs`, `acts.rs`, `laws.rs`, `dilemmas.rs`,
    `causes.rs`, `war.rs`, `goods.rs`: one file per system.
  - `data/*.txt`: laws, decisions, dilemmas and staged events as data.
  - `det.rs`: the engine's own `exp`, `ln` and `pow`, so the browser and native builds agree.
  - `libm.rs`: a frozen copy of the browser's `log`, `exp` and `pow`, for the older lines that need them.
- `crates/web`: the engine as a WebAssembly module with a plain C interface.
- `crates/cli`: the command line, and the page: a shell (`assets/game.html`) and its parts
  (`assets/page/`: `style.css` and seventeen scripts, joined in order into the one page), and
  the page's words in `assets/text/` (glossary, help, goods, seats, about), read in by the build.
- `tools/page/`: page tests, run in Chromium on the built page.
- `tools/`: the same-engine check.

## Licence

MIT. See [LICENSE](LICENSE). The bundled OpenDyslexic font is under the SIL Open Font License
(`crates/cli/assets/OFL.txt`), and so are the bundled Cinzel, Spectral, DotGothic16 and Atkinson
Hyperlegible Mono fonts (`crates/cli/assets/fonts/OFL.txt`).
