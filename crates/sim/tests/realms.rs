//! Realms keep their books straight: a living realm holds its capital, is called by the order
//! its capital lives under, and shares its name with no other living realm.
use std::collections::BTreeSet;
use strata_sim::history::Sim;
use strata_sim::world::generate;

#[test]
fn realms_keep_their_books_straight() {
    for seed in [3u64, 7, 11] {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=300 {
            sim.step(y);
            let mut seen = BTreeSet::new();
            for (p, pol) in sim.polities.iter().enumerate() {
                let held = sim.regions.iter().filter(|r| r.polity == p).count();
                assert_eq!(
                    pol.alive,
                    held > 0,
                    "world {seed} year {y}: {} alive with {held} regions",
                    pol.name
                );
                if held == 0 {
                    continue;
                }
                let cap = &sim.regions[pol.capital_region];
                assert_eq!(
                    cap.polity, p,
                    "world {seed} year {y}: {} does not hold its capital",
                    pol.name
                );
                assert!(
                    pol.name.starts_with(cap.mode.polity_word()),
                    "world {seed} year {y}: {} is ruled as {}",
                    pol.name,
                    cap.mode.name()
                );
                assert!(
                    seen.insert(pol.name.clone()),
                    "world {seed} year {y}: two realms are called {}",
                    pol.name
                );
            }
        }
    }
}

/// A realm that is conquered to its last region ends the seat; the seat never passes to the conqueror.
#[test]
fn a_fallen_realm_ends_the_seat() {
    let mut sim = Sim::new(generate(5, 24), 5);
    for y in 1..=20 {
        sim.step(y);
    }
    sim.take_seat(0, 21);
    assert!(sim.player_polity().is_some());
    sim.fall(21, "the realm", "a neighbour");
    assert!(sim.seat.as_ref().unwrap().over);
    assert!(sim.player_polity().is_none());
    assert!(sim.realm().is_empty());
    for y in 21..=30 {
        sim.step(y);
    }
    assert!(sim.seat.as_ref().unwrap().pending.is_none());
}
