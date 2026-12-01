//! Who owns the buildings (item 300): the shares are kept honestly and nothing reads them yet.
use strata_sim::goods::{GRAIN, N};
use strata_sim::history::Sim;
use strata_sim::owners::{founder, may_own, CAPITAL, LANDED, N_OWNERS, STATE};
use strata_sim::society::Mode;
use strata_sim::world::generate;

/// In every region and every year, each building's shares sum to one, and nobody holds
/// anything the order in force does not suffer them to hold.
#[test]
fn every_level_is_somebodys_and_nobodys_the_order_forbids() {
    for seed in [1, 2, 3] {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=200 {
            sim.step(y);
            for r in sim.regions.iter().filter(|r| r.counted) {
                for g in 0..N {
                    let sum: f64 = r.owners[g].iter().sum();
                    assert!((sum - 1.0).abs() < 1e-9, "seed {seed} year {y} {}: shares of building {g} sum to {sum}", r.name);
                    assert!(r.owners[g].iter().all(|&x| (0.0..=1.0 + 1e-9).contains(&x)), "seed {seed} year {y} {}: a share out of range", r.name);
                }
            }
        }
        // (checked once the year's count has run: a region whose order changed this year is
        // put right the next time its buildings are counted)
        sim.step(201);
        for r in sim.regions.iter().filter(|r| r.counted && r.mode_since < 200) {
            for g in 0..N {
                for k in 0..N_OWNERS {
                    assert!(may_own(r.mode, k) || r.owners[g][k] < 1e-9, "seed {seed} {}: owner {k} holds building {g} under {:?}", r.name, r.mode);
                }
            }
        }
    }
}

/// What an order founds outlasts it where the next order lets it stand: capital that rose
/// under lords finds the estates already there. This is the ground rent will stand on.
#[test]
fn capital_finds_the_estates_standing() {
    let (mut landlords, mut capitalist) = (0, 0);
    for seed in 1..=4 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=120 {
            sim.step(y);
        }
        for r in sim.regions.iter().filter(|r| r.mode == Mode::Capitalist) {
            capitalist += 1;
            let o = r.owned();
            if o[LANDED] > 0.05 {
                landlords += 1;
            }
            assert!(o[CAPITAL] > 0.0, "{}: capital builds for itself under its own order", r.name);
        }
        for r in sim.regions.iter().filter(|r| r.mode == Mode::Directorate) {
            assert!(r.owned()[STATE] > 0.999, "{}: a Directorate holds everything", r.name);
        }
    }
    assert!(capitalist > 10, "the worlds have capitalist regions by year 120 ({capitalist})");
    assert!(landlords * 2 > capitalist, "most of them still have landlords ({landlords} of {capitalist})");
}

/// A level the treasury paid for is the realm's, whoever founded the rest.
#[test]
fn what_the_treasury_builds_is_the_realms() {
    let seed = 5;
    let mut sim = Sim::new(generate(seed, 24), seed);
    let home = (0..sim.regions.len()).max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap()).unwrap();
    sim.take_seat(home, 1);
    sim.step(1);
    let r = &sim.regions[home];
    assert_eq!(founder(r.mode), LANDED, "every world starts under lords");
    let held_before = r.owners[GRAIN][STATE] * r.plant[GRAIN];
    assert!(held_before < 1e-9, "the crown has built nothing yet");
    sim.seat.as_mut().unwrap().treasury += 500.0;
    assert!(sim.order_building(GRAIN, home));
    for y in 2..=4 {
        sim.step(y);
    }
    let r = &sim.regions[home];
    let held = r.owners[GRAIN][STATE] * r.plant[GRAIN];
    assert!((held - 1.0).abs() < 1e-6, "one farm level is the realm's (it holds {held})");
    assert!(r.owners[GRAIN][LANDED] > 0.0, "and the estates keep theirs");
}
