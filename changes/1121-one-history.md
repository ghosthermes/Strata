### One history in every build (items 1121 and 1122)

The tests and the bot rulers play a native build of the engine, and players play the browser's. The two gave the same world a different history, because six lines asked the machine for a logarithm, an exponential or a power, and machines differ in the last digit. Both builds now use one frozen copy of the browser's own functions (`crates/sim/src/libm.rs`).

- Nothing changes in play. 47 games saved in 0.201.0 and 0.202.0, the longest 105 years, replay to the checksum they were saved with.
- `tools/same-engine.sh` counted twelve days as a year, so it looked at four years of play. It now plays four worlds for 40 full years each, one from each year a game can start in.
- A new test, `own_maths`, fails when the simulation asks the machine for such a function.
- `tools/table-pinned.txt` is pinned again, now on the worlds players get. Two figures stand outside their bands where one did; the new one is changes of order in years 0 to 80, at 41 a century against a limit of 40. In years 240 to 300 capital holds 32% (was 45%) and the Directorate 57% (was 43%). No rule moved: that share swings about ten points between sets of worlds.
