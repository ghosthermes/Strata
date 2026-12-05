//! M8 slice 1: what the opening history costs, natively. A new game at the default start runs
//! 160 years before the player sits down; in the browser that is most of the start time.
//! `cargo run --release --example histperf` (YEARS=, SEEDS=, REGIONS=)
use std::time::Instant;
use strata_sim::history::Sim;
use strata_sim::world::generate;

fn main() {
    let years: i32 = std::env::var("YEARS").ok().and_then(|s| s.parse().ok()).unwrap_or(160);
    let n: u64 = std::env::var("SEEDS").ok().and_then(|s| s.parse().ok()).unwrap_or(6);
    let regions: usize = std::env::var("REGIONS").ok().and_then(|s| s.parse().ok()).unwrap_or(24);
    let mut total = 0.0;
    let mut sum: u64 = 0;
    for seed in 1..=n {
        let mut sim = Sim::new(generate(seed, regions), seed);
        let t = Instant::now();
        for y in 1..=years {
            sim.step(y);
        }
        let ms = t.elapsed().as_secs_f64() * 1e3;
        total += ms;
        sum = sum.wrapping_mul(31).wrapping_add(sim.regions.iter().map(|r| r.pop.to_bits() ^ r.tools.to_bits()).fold(0, |a, b| a ^ b));
        println!("seed {seed}: {years} years, {} regions, {ms:.0} ms", sim.regions.len());
    }
    println!("mean {:.0} ms a world, {:.2} ms a region-year; outcome print {sum:016x}", total / n as f64, total / n as f64 / years as f64 / regions as f64);
}
