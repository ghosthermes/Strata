# 869, 872: a pool of helper engines

Ghosthermes, 23 Dec: "multi core?", then "should we prepare the infrastructure?", and of the
design (https://claude.ai/artifact/Q1MGXzuWn65C3MeyDFp5T1), "Approve as drafted". This is its first
step: several whole engines side by side, never threads inside one.

- **869, forecasts.** The strips under the levers and the works forecast are run by helper engines,
  two on a machine with four cores and three from eight. Each holds a copy of the live engine's
  memory, taken once for a page of forecasts. On the build machine (four cores) the Budget page's
  strips filled in 7.5 s, where the page alone took 20.9 s, and the rolls no longer run on the core
  that draws. With fewer than four cores, or under 4 GB, forecasts run on the page as before.
- **869, Continue.** The kept game is played again beside the page, so the loading plate stays
  alive through a long replay. From the title menu it is done ahead, on the machines that make
  worlds ahead (866), so Continue finds its game already played. Pressed at once, it takes as long
  as it did.
- **872.** The frame meter's report says how many helpers ran, how many forecasts and replays they
  did, the longest copy of the world, and whether the host allows shared memory.
- Helpers start when a job needs one and are let go ten seconds after the last. Where a host
  refuses workers, or a helper does not answer in twenty seconds, the work is done on the page.
  `?nohelp` in the address turns the pool off.

Sameness. The engine is untouched. `tools/page/helpers.js` proves the copy on the built page: 42
forecasts in two worlds, the text of each the same as the page's own engine writes; the strips the
same with the pool, without it, and with workers refused at once or later; a kept game of three
years the same in checksum, frame and legends by either way, and for six months after.

`tools/page/framed.js` shows the game inside another site's page, as itch.io does: the helpers work
there and in a sandboxed frame, and where a content policy refuses workers the page does the work
itself, with the same strips.

`tools/page/works.js` failed by chance, on main too, in a world whose orders pass what the realm
may borrow: a fourth figure stands there, and the test counted three.
