### The two long checks play in parts, side by side (item 652)

For whoever works on the game; nothing a player sees changes.

- `test` and `bite` are still the names to read. Each now waits on parts that run on runners side by side, and passes only if every part passed (or if the engine is untouched: item 651).
- The engine's tests run as `test-part (long)`, the three longest files, and `test-part (rest)`, every other file in `crates/sim/tests` (listed when it runs, so a new file is played without being added anywhere), the unit and doc tests and the tests outside the engine.
- The gate runs as `bite-part (1/2)` and `bite-part (2/2)`. `BITE_SHARD=k/n` on the gate's test tries every nth option from the kth, with the same worlds, years and thresholds; a part fails if any option it was given comes back untried.
- The gate skips an order none of whose options is being tried (the second set of worlds, or one part).
- `tools/gate.sh` is unchanged and still plays everything in one go.
