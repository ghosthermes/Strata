//! Skills that travel on the test worlds (item 440): of the regions behind their partners at
//! year 60, how much of the gap (in log tools) is closed by year 110, for those that invested
//! and those that did not, with skills on. Run once as is and once with STRATA_SKILLS=off.
//! `cargo run --release --example skills`.
use strata_sim::history::Sim;
use strata_sim::world::{generate_gen, regions_of, PINNED};
fn main() {
    let (mut closed_inv, mut n_inv, mut closed_idle, mut n_idle) = (0.0f64, 0.0f64, 0.0f64, 0.0f64);
    for seed in 1..=8u64 {
        let mut sim = Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed);
        for y in 1..=60 { sim.step(y); }
        let start: Vec<(f64, f64, usize)> = (0..sim.regions.len()).map(|i| (sim.regions[i].tools, sim.frontier(i).0, sim.regions[i].polity)).collect();
        let mut invested = vec![0.0; sim.regions.len()];
        for y in 61..=110 {
            sim.step(y);
            for (i, r) in sim.regions.iter().enumerate() { invested[i] += r.tools; }
        }
        for (i, &(t0, f0, _)) in start.iter().enumerate() {
            if f0 <= t0 * 1.1 { continue; }
            let gap0 = (f0 / t0).ln();
            let (t1, f1) = (sim.regions[i].tools, sim.frontier(i).0);
            if f1 <= 0.0 { continue; }
            let closed = 1.0 - (f1 / t1).ln().max(0.0) / gap0;
            // (a region whose tools grew past their wear invested; one that wore down did not)
            if t1 > t0 { closed_inv += closed; n_inv += 1.0 } else { closed_idle += closed; n_idle += 1.0 }
        }
    }
    println!("behind at year 60: invested {} regions closed {:.0}% of the gap by 110; did not invest {} closed {:.0}%", n_inv, 100.0 * closed_inv / n_inv.max(1.0), n_idle, 100.0 * closed_idle / n_idle.max(1.0));
}
