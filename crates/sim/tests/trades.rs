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

/// Slice T3 (item 476): a trade asking more skill than the region's schools give is worked one
/// method lower; the skilled drift goes to whoever pays the premium, and only past the usual.
#[test]
fn skill_staffs_and_drifts() {
    use strata_sim::trades::{payer_creed, skill_stock, staffed, SKILL0};
    let mut sim = Sim::new(generate_gen(3, regions_of(PINNED), PINNED).unwrap(), 3);
    for y in 1..=40 {
        sim.step(y);
    }
    let tools = strata_sim::goods::TOOLS;
    let r = sim.regions.iter().find(|r| r.counted && r.level(strata_sim::works::SCHOOL) == 0).expect("a region without a school");
    assert!((skill_stock(r) - SKILL0).abs() < 1e-12);
    // engineers (0.9) and machinists (0.8) need schools; smiths (0.6) do too, but by hand is the floor
    assert_eq!(staffed(r, tools, 2), 1, "powered tools staffed without a school");
    assert_eq!(staffed(r, tools, 0), 0);
    assert_eq!(staffed(r, strata_sim::goods::GRAIN, 2), 2, "tractor gangs (0.4) need no school");
    use strata_sim::society::Mode;
    let ledger = strata_sim::causes::creed_key("ledger");
    let order = strata_sim::causes::creed_key("order");
    assert_eq!(payer_creed(Mode::Capitalist), ledger);
    assert_eq!(payer_creed(Mode::Directorate), order);
    for p in 0..sim.polities.len() {
        let d = sim.intel.get(p).map(|s| s.drift).unwrap_or(0.0);
        assert!((0.0..=strata_sim::trades::DRIFT_MAX).contains(&d), "realm {p} drift {d}");
    }
}
