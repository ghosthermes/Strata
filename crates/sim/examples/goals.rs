//! What the rulers nobody plays go to war for, and what they win (item 311):
//! `cargo run --release --example goals` (`SEEDS=n`, `YEARS=n`; `STRATA_ORDER_GOALS=off` for the
//! old province-only goals).
use strata_sim::history::Sim;
use strata_sim::world::generate;
fn main() {
    let seeds: u64 = std::env::var("SEEDS").ok().and_then(|x| x.parse().ok()).unwrap_or(8);
    let years: i32 = std::env::var("YEARS").ok().and_then(|x| x.parse().ok()).unwrap_or(300);
    let goals = ["to annex it whole", "to take a province", "to make it a subject", "to put down its order", "to open its land to its capital"];
    let mut n = vec![0usize; goals.len()];
    let (mut opened, mut subjects, mut rights, mut alive, mut declared) = (0usize, 0usize, 0usize, 0usize, 0usize);
    for seed in 1..=seeds {
        let mut sim = Sim::new(generate(seed, 24), seed);
        let mut seen = 0;
        for y in 1..=years {
            sim.step(y);
            for e in &sim.events[seen..] {
                if e.text.contains("declared war on") {
                    declared += 1;
                    for (k, g) in goals.iter().enumerate() {
                        if e.text.contains(g) { n[k] += 1; }
                    }
                }
                if e.text.contains("must open its land") { opened += 1; }
            }
            seen = sim.events.len();
        }
        alive += sim.polities.iter().filter(|p| p.alive).count();
        subjects += (0..sim.polities.len()).map(|p| sim.subjects_of(p).len()).sum::<usize>();
        rights += sim.rights.len();
    }
    println!("{seeds} worlds x {years} years: {declared} wars declared");
    for (k, g) in goals.iter().enumerate() {
        println!("  {:<34} {:>5}  ({:.0}%)", g, n[k], 100.0 * n[k] as f64 / declared.max(1) as f64);
    }
    println!("  rights won at a table {opened}; at the end a world holds {:.1} realms, {:.2} subjects, {:.2} grants of rights", alive as f64 / seeds as f64, subjects as f64 / seeds as f64, rights as f64 / seeds as f64);
}
