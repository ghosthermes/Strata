### Begin starts the clock (item 1097)

Raven's card, 24 Dec, on the play logs of that day: "Both", of which the first was that Begin starts the clock. Of 52 browsers that sent logs from itch.io on 0.155.0, 24 pressed Begin and never ran a day, though the clock said how to start it.

- **A new game runs from Begin**, at speed 3, a year in 72 seconds. On itch.io the play logs card comes first, and the clock starts when it is answered. A game loaded from a save still opens stopped.
- **The tutorial's first box** now comes to the running clock and says how to stop it. It shuts when the player stops or starts the clock, and gives way to the next box after twelve seconds if the clock was running.
- The play logs card, when it comes over a running game, starts the clock again as it shuts.
- Under a script the clock waits, so the page tests start it themselves (`__strata.selfStart` asks for it).
- Page only: no world, save or pinned figure moves. Test `tools/page/selfstart.js`.
