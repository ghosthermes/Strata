//! Item 305 slice 4: what laws the realms nobody plays carry, by order, across sixteen worlds
//! at years 80, 160, 240 and 300. `cargo run --release --example realm_laws`
use std::collections::BTreeMap;
use strata_sim::{history::Sim, laws::laws, world::generate};

fn main() {
    let mut held: BTreeMap<(i32, String, String), usize> = BTreeMap::new();
    let mut realms: BTreeMap<(i32, String), (usize, usize)> = BTreeMap::new();
    let mut carried = 0usize;
    for seed in 1..=16u64 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=300 {
            sim.step(y);
            if ![80, 160, 240, 300].contains(&y) {
                continue;
            }
            for p in 0..sim.polities.len() {
                if !sim.polities[p].alive {
                    continue;
                }
                let m = format!("{:?}", sim.regions[sim.polities[p].capital_region].mode);
                let e = realms.entry((y, m.clone())).or_default();
                e.0 += 1;
                e.1 += sim.polities[p].purse.enacted.len();
                for &l in &sim.polities[p].purse.enacted {
                    *held
                        .entry((y, m.clone(), laws()[l].label.clone()))
                        .or_default() += 1;
                }
            }
        }
        carried += sim
            .events
            .iter()
            .filter(|e| e.text.contains(" carried the "))
            .count();
    }
    println!("laws carried by realms nobody plays, 16 worlds x 300 years: {carried}");
    for ((y, m), (n, k)) in &realms {
        println!(
            "year {y:>3} {m:<12} realms {n:>3}  laws in force a realm {:.2}",
            *k as f64 / (*n).max(1) as f64
        );
    }
    for ((y, m, l), n) in &held {
        if *y == 160 || *y == 300 {
            println!("  year {y:>3} {m:<12} {n:>3}  {l}");
        }
    }
}
