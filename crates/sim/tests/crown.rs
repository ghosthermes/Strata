//! The crown's ground (item 275, slice 3, 0.78): under the lords a mine is the ruler's alone
//! (`plant::CROWN_ONLY`) until Mining freedom opens it; the Forest law keeps fuel works to the
//! ruler too. The ruler still builds both; no lord, and no capital from abroad, raises or buys
//! one. The same for every realm (rule 291).
use strata_sim::goods::{FUEL, ORE};
use strata_sim::history::Sim;
use strata_sim::laws::laws;
use strata_sim::society::Mode;
use strata_sim::world::generate;

fn law(id: &str) -> usize {
    laws().iter().position(|l| l.id == id).unwrap_or_else(|| panic!("no law {id}"))
}

#[test]
fn the_crowns_ground_is_two_answers() {
    let (f, w) = (&laws()[law("mining_freedom")], &laws()[law("forest_law")]);
    assert_eq!(f.opens, vec![ORE]);
    assert_eq!(w.crown, vec![FUEL]);
    assert_eq!(f.group, w.group);
    assert!(f.modes == vec![Mode::Tributary] && w.modes == vec![Mode::Tributary]);
}

/// In a lords' region the mine is the crown's alone; a law of the realm opens it or closes the
/// woods; outside the lords neither holds.
#[test]
fn a_mine_under_the_lords_is_the_crowns_until_a_law_opens_it() {
    let mut seen = 0;
    for seed in 1..=10u64 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=20 {
            sim.step(y);
        }
        for i in 0..sim.regions.len() {
            let m = sim.crown_at(i);
            match sim.regions[i].mode {
                Mode::Tributary => {
                    let p = sim.regions[i].polity;
                    let x = &mut sim.polities[p].purse;
                    x.enacted.retain(|&l| l != law("mining_freedom") && l != law("forest_law"));
                    assert_eq!(sim.crown_at(i), 1 << ORE, "seed {seed}: {}", sim.regions[i].name);
                    assert!(sim.sale(i, ORE).is_none(), "the crown's mines are not for sale");
                    sim.polities[p].purse.enacted.push(law("mining_freedom"));
                    assert_eq!(sim.crown_at(i), 0);
                    sim.polities[p].purse.enacted.push(law("forest_law"));
                    assert_eq!(sim.crown_at(i), 1 << FUEL);
                    seen += 1;
                }
                _ => assert_eq!(m, 0),
            }
        }
    }
    assert!(seen >= 3, "only {seen} lords' regions to try");
}

/// Over thirty years no lord, and no capital from abroad, puts a mine on order in a lords'
/// region of a realm without Mining freedom, nor fuel works in one under the Forest law.
#[test]
fn no_lord_sinks_a_shaft_on_the_crowns_ground() {
    let (free, forest) = (law("mining_freedom"), law("forest_law"));
    for seed in [1u64, 2, 3] {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=30 {
            for p in 0..sim.polities.len() {
                let x = &mut sim.polities[p].purse;
                x.enacted.retain(|&l| l != free);
                if !x.enacted.contains(&forest) {
                    x.enacted.push(forest);
                }
            }
            sim.step(y);
            for p in 0..sim.polities.len() {
                let x = &sim.polities[p].purse;
                for s in x.private.iter().chain(x.abroad_sites.iter()) {
                    let r = &sim.regions[s.region];
                    // (read by the books in force when the year closed: a ruler who struck the
                    // Forest law during the year, or took the region from one who kept it, may
                    // lawfully have woodworks on order there)
                    let crown = sim.crown_at(s.region);
                    assert!(!((s.good == ORE || s.good == FUEL) && r.mode == Mode::Tributary && crown & (1 << s.good) != 0), "seed {seed} year {y}: a lord's shaft or woodworks on order in {}", r.name);
                }
            }
        }
    }
}
