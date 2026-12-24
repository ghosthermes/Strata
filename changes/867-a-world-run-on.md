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

Measured on world 1015 begun at year 80, four cores: the other three eras stand ready 11.8 s after
the start card, from 26.2 s. Year 160 is ready at 6.5 s, from 9.2 s, and year 240 at 9.7 s, from 23.9 s.
The largest world held takes 61 MB, from 45 MB.
