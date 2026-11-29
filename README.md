# Strata: engine v0

The Historical Materialism Engine, first build. A Rust workspace with no dependencies that
generates a world (Dwarf Fortress order: elevation, temperature, rain, rivers, biomes, resources,
regions) and then simulates 300 years of history on it, class by class.

## Run

    cargo run --release -p strata -- legends 1 300   # print the history of seed 1
    cargo run --release -p strata -- summary 1 300   # one line per region at the end
    cargo run --release -p strata -- view 1 300 out  # write out/strata-1.html (open in a browser)
    cargo run --release -p strata -- view 1 300 out --org union   # play a union by its default policy
    cargo run --release -p strata -- play 1 300 --org union   # play an organisation in the terminal ([a]gitate, [r]ecruit...)
    cargo test --release -p strata-sim               # emergence and organisation tests
    cargo run --release -p strata-sim --example heuristics    # fidelity and cost of the fitted stand-ins
    cargo run --release -p strata-sim --example resonance     # rotor energy around transitions
    cargo run --release -p strata-sim --example org_effect [union|sect|corp]  # what orgs change

## Layout

- crates/sim/src/world.rs: world gen.
- crates/sim/src/society.rs: modes, classes, 100-cell income strips, sub-classes, rotors, institutions.
- crates/sim/src/history.rs: the yearly loop: produce, metabolism, consciousness, rotors,
  institutions, staged chunks (strikes, union foundings), crisis and contingent transitions,
  trade and capital export, wars, epochs.
- crates/sim/src/org.rs: organisations, the player hook (verbs act only through stats).
- crates/sim/src/scriptlets.rs + crates/sim/data/chunks.txt: scriptlets as data (why, retire, gates, stages).
- crates/sim/src/heuristics.rs: fitted, self-checking stand-ins for the slow metabolism rotor (off by default).
- crates/sim/src/site.rs: site zoom: a region's capital as districts that sum exactly to the region.
- crates/cli/src/play.rs: the terminal playable loop.
- crates/sim/src/names.rs: cultures with their own sound inventories.
- crates/sim/tests/organisations.rs: orgs matter, are material, and cannot dictate history.
- crates/sim/tests/emergence.rs: outcome tests (determinism, unions form, crises happen,
  capital is exported, every mode appears, history keeps moving, sane strips).
- crates/cli: the command line and the HTML viewer (assets/viewer.html).

The design is in the Strata design doc (Engine v0 section).
