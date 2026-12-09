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

/// Slice T2 (item 475): a region working as its order usually does reads its share housed as
/// before; powered pits and mills gather more, hands by the hearth less; danger past the usual
/// kills among those who work.
#[test]
fn trades_gather_and_endanger() {
    use strata_sim::trades::{gathered, tempers};
    let mut sim = Sim::new(generate_gen(5, regions_of(PINNED), PINNED).unwrap(), 5);
    for y in 1..=80 {
        sim.step(y);
    }
    let mut seen = 0;
    for r in sim.regions.iter().filter(|r| r.counted && r.housed_all() > 0.2) {
        let mut hot = r.clone();
        hot.method = [2; strata_sim::goods::N];
        let mut cold = r.clone();
        cold.method = [0; strata_sim::goods::N];
        assert!(gathered(&hot) >= gathered(&cold), "{}: powered gathers {} against by hand {}", r.name, gathered(&hot), gathered(&cold));
        assert!(tempers(&hot)[1] >= tempers(&cold)[1], "{}: powered work is no more dangerous than by hand", r.name);
        seen += 1;
    }
    assert!(seen > 5, "only {seen} regions with buildings");
}
