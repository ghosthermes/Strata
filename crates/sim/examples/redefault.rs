//! How often a realm defaults again while its credit is still shut from the last default (item
//! 541, from the first games strangers sent: "defaulted twice in four years while its credit read
//! as shut for ten"). Eight unplayed worlds, 300 years.
//! `cargo run --release --example redefault`
use strata_sim::{history::Sim, world::generate};
fn main() {
    let (mut all, mut again, mut owed) = (0, 0, 0.0);
    for seed in 1..=8u64 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=300 {
            let before: Vec<(i32, u32, f64, f64)> = sim.polities.iter().map(|p| (p.purse.shut, p.purse.defaults as u32, p.purse.treasury, p.purse.rate)).collect();
            sim.step(y);
            for (p, b) in before.iter().enumerate() {
                if p < sim.polities.len() && sim.polities[p].purse.defaults as u32 > b.1 {
                    all += 1;
                    if b.0 > 1 {
                        again += 1;
                        owed += (-b.2).max(0.0) / b.3.max(1e-6);
                    }
                }
            }
        }
    }
    println!("defaults {all}; of them {again} while credit was still shut ({:.0}%); those owed {:.2} years of income at the year's start, on average", 100.0 * again as f64 / all.max(1) as f64, owed / again.max(1) as f64);
}
