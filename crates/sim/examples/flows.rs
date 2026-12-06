//! How often the year's largest flows of people join the legends (item 418, release 3), over
//! eight worlds of 300 years: lines a world, and a few to read.
//! `cargo run --release --example flows`.
use strata_sim::history::Sim;
use strata_sim::society::EventKind;
fn main() {
    let mut all = 0;
    for seed in 1..=8u64 {
        let mut sim = Sim::new(strata_sim::world::generate(seed, 24), seed);
        for t in 1..=300 { sim.step(t); }
        let lines: Vec<_> = sim.events.iter().filter(|e| e.kind == EventKind::Migration).collect();
        let war = lines.iter().filter(|e| e.text.contains("fled")).count();
        println!("world {seed}: {} lines ({} fled a war), {} legends in all", lines.len(), war, sim.events.len());
        for e in lines.iter().take(3) { println!("  {}", e.text); }
        all += lines.len();
    }
    println!("{} a world", all / 8);
}
