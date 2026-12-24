# 867: a later era is run on from an earlier one

Approved by Ghosthermes on a card, 23 Dec 2026 ("Approve for a patch after Wuliuan").

Every era on the start card was made from the Severance, ground and all. Nothing before the seat is
taken depends on the year of arrival, so the world at year 160 passes through year 80 exactly as
the world at year 80 stands.

- The web wrapper has one new call, `run_on(year)`: it takes the world just made, with nobody
  seated, and runs the same yearly step on to a later year. `crates/sim` is untouched.
- The worlds made ahead use it. The later eras come first, each from the one before, then the
  earlier ones. An era asked for before it is ready also starts from the latest earlier one held.
- Where the engine declines (a world being played, or one already past that year) the world is
  made whole, as before.
