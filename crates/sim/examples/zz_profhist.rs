use strata_sim::history::Sim;
use strata_sim::world::generate;
fn main() {
    let years: i32 = std::env::var("YEARS").ok().and_then(|s| s.parse().ok()).unwrap_or(20);
    let seed: u64 = std::env::var("SEED").ok().and_then(|s| s.parse().ok()).unwrap_or(1015);
    let mut sim = Sim::new(generate(seed, 24), seed);
    for y in 1..=years { sim.step(y); }
    std::hint::black_box(&sim);
}
