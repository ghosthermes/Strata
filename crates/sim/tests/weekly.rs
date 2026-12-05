//! Item 194 (0.91): markets are reckoned every week, on the days building sites are worked, and
//! a month of four weekly reckonings moves prices as one monthly reckoning did.
use strata_sim::goods::{CALLS, DAYS, MONTHS, TICKS};
use strata_sim::history::Sim;
use strata_sim::world::generate;

#[test]
fn prices_move_every_week_and_only_then() {
    assert_eq!(CALLS, MONTHS * TICKS);
    let mut sim = Sim::new(generate(1, 24), 1);
    sim.step(1);
    let mut moved = vec![];
    for d in 0..DAYS {
        let before: Vec<f64> = sim.regions.iter().flat_map(|r| r.market.price.to_vec()).collect();
        sim.day(2, 3, d);
        let after: Vec<f64> = sim.regions.iter().flat_map(|r| r.market.price.to_vec()).collect();
        if before != after {
            moved.push(d);
        }
    }
    assert_eq!(moved, (0..TICKS).map(|k| 7 * k).collect::<Vec<_>>(), "prices moved on days {moved:?}");
}
