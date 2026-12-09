//! Trades and their tempers, slice T1 (item 474): every good has a trade for each method, and a
//! region's tempers are figures from 0 to 1, read without touching the world.
use strata_sim::history::Sim;
use strata_sim::trades::{figures, trades};
use strata_sim::world::{generate_gen, regions_of, PINNED};

#[test]
fn every_region_reads_its_tempers() {
    assert!(trades().iter().all(|g| g.iter().all(|t| !t.name.is_empty())));
    let mut sim = Sim::new(generate_gen(3, regions_of(PINNED), PINNED).unwrap(), 3);
    for y in 1..=40 {
        sim.step(y);
    }
    let before = format!("{:?}", sim.regions.iter().map(|r| (r.pop, r.unrest)).collect::<Vec<_>>());
    for r in sim.regions.iter().filter(|r| r.counted) {
        let f = figures(r);
        assert!(f.iter().all(|x| (0.0..=1.0).contains(x)), "{}: tempers {:?}", r.name, f);
    }
    let after = format!("{:?}", sim.regions.iter().map(|r| (r.pop, r.unrest)).collect::<Vec<_>>());
    assert_eq!(before, after);
}
