### A pull request that leaves the engine alone does not play it again (item 651)

For whoever works on the game; nothing a player sees changes.

- `test` and `bite` first look at what the pull request changes against main. Where nothing under `crates/sim/`, no root `Cargo.toml` or `Cargo.lock` and not `check.yml` itself is touched, `bite` reports green at once and `test` runs the tests outside the engine. The engine is then main's engine, gated when it went in. This is `tools/gate.sh quick`, done by the workflow. A run started by hand plays everything.
- Of the last fourteen pull requests merged, thirteen would have skipped the gate, which took about 83 minutes each time.
