- Item 512, the countertendencies, slice 1: the Pace of work lever (M7 Capital; not for the
  29 Dec build; Raven's approval of 16 Dec). A capitalist seat has a fourth lever, on the
  Classes page, with five settings: Slack, Eased, Usual, Driven, Speed-up (0.8 to 1.2 of the
  usual day's output a hand; it rests at Usual). A harder pace is more output for the same
  wage, so the gain is surplus. Its costs are material: 12 more deaths a year in 10,000 of the
  workers for each tenth past the usual, more in dangerous trades; a worker costs 6 in 100 more
  to keep for each tenth; half of the change is shed from employment at once and driven
  buildings want fewer hands; and hands driven together count as gathered closer for the
  organising rate. The Ten-hour day holds the lever at Driven. Measured on 32 worlds: at its
  highest it moves hunger by 22%, at its lowest output a head by 11%; the Ten-hour day still
  moves tools by 15%. Rulers nobody plays keep the usual pace until slice 3. Tests: three in
  `triangles.rs` (`pace_tests`), page test `tools/page/pace.js`.
- Item 512, slice 2: the rate of profit window. Under capital a tap on the Capital figure in
  the top row (or the Rate of profit button in the Product window) opens it: the realm's rate
  of profit a year, the rate at which worn plant is just replaced, the rate at which
  accumulation keeps pace, and one row for each of Marx's six countertendencies (Capital III,
  ch. 14) with the engine's figure, whether that figure lifted or lowered the rate since last
  year, and a button to the lever, market or laws that move it. The frame carries the nine
  figures as `rate` (`Sim::profit_reading`). Page test `tools/page/rate.js`.
- Item 512, slice 3: rulers nobody plays answer profit at its floor as a player may, a setting
  up on the pace of work and on wage pressure each year it stays there and a setting back each
  year it does not, held by their own laws' ceilings (`Sim::rulers_press_step`,
  `Region::squeeze`). Built and tested, and switched off until the calibration pass
  (`STRATA_PRESS=on`; `cargo run --release --example press`). Measured on eight worlds: the
  rulers press in 19 capitalist region-years in 100 and that alone takes profit-squeeze crises
  from 7.2 a century to 1.8, profit's share from 0.23 to 0.34 and tools a head from 29 to 79.
  A law's floor on a lever (Free trade in labour) is not yet applied to them, for the same
  reason (`STRATA_FLOORS=on`).
