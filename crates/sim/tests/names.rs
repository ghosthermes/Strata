//! Item 272: a realm is named for the order at its seat as soon as the seat is taken.
use strata_sim::history::Sim;
use strata_sim::world::generate;

#[test]
fn a_realm_is_named_for_its_order_when_a_seat_is_taken() {
    let mut seen = 0;
    for seed in 1..=12u64 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=60 {
            sim.step(y);
        }
        // a province whose order differs from its realm's capital, if the world has one
        let Some(i) = (0..sim.regions.len()).find(|&i| {
            let p = sim.regions[i].polity;
            sim.polities[p].alive && sim.regions[sim.polities[p].capital_region].mode != sim.regions[i].mode
        }) else {
            continue;
        };
        sim.take_seat(i, 61);
        let p = sim.regions[i].polity;
        let word = sim.regions[i].mode.polity_word();
        assert!(sim.polities[p].name.starts_with(word), "seed {seed}: seat in {} ({:?}) but the realm is the {}", sim.regions[i].name, sim.regions[i].mode, sim.polities[p].name);
        seen += 1;
    }
    assert!(seen >= 2, "only {seen} worlds had a province of another order");
}
