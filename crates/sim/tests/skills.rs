//! Skills that travel (item 440): the leak only multiplies what a region invests, a region that
//! leads its partners learns nothing, the multiplier stays in its bounds, and the engineers'
//! years run out.
use strata_sim::history::Sim;
use strata_sim::skills::LEAK;
use strata_sim::world::{generate_gen, regions_of, PINNED};

fn world(seed: u64) -> Sim {
    Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed)
}

#[test]
fn leaders_learn_nothing_and_the_leak_stays_bounded() {
    let mut learned = 0;
    for seed in 1..=3u64 {
        let mut sim = world(seed);
        for y in 1..=60 {
            sim.step(y);
            for i in 0..sim.regions.len() {
                let l = sim.learning(i);
                let (_, best) = sim.frontier(i);
                assert!((1.0..=1.0 + 2.0 * LEAK + 1e-9).contains(&l), "seed {seed} year {y}: region {i} learns x{l}");
                if best <= sim.regions[i].tools {
                    assert_eq!(l, 1.0, "seed {seed} year {y}: region {i} leads its partners yet learns");
                }
                if l > 1.0 {
                    learned += 1;
                }
            }
        }
    }
    assert!(learned > 0, "no region learned from a partner in three worlds");
}

#[test]
fn the_engineers_leave_after_five_years() {
    let mut sim = world(1);
    for y in 1..=5 {
        sim.step(y);
    }
    let i = (0..sim.regions.len()).max_by(|&a, &b| (sim.frontier(a).1 / sim.regions[a].tools).partial_cmp(&(sim.frontier(b).1 / sim.regions[b].tools)).unwrap()).unwrap();
    let before = sim.learning(i);
    sim.regions[i].engineers = strata_sim::skills::ENGINEERS;
    assert!(sim.learning(i) > before, "engineers taught nothing in the region furthest behind");
    for y in 6..=11 {
        sim.step(y);
    }
    assert_eq!(sim.regions[i].engineers, 0.0);
}
