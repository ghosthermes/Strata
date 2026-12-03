//! How the world's wars go when nobody plays: `cargo run --release --example wars` (`SEEDS=n`).
use strata_sim::history::Sim;
use strata_sim::world::generate;
fn main() {
    let seeds: u64 = std::env::var("SEEDS")
        .ok()
        .and_then(|x| x.parse().ok())
        .unwrap_or(6);
    let keys = [
        "declared war on",
        " conquered ",
        " took ",
        " was ceded ",
        "made peace after",
        "guttered out",
        "gave in",
        "could make its people carry",
        "entered the war",
        "imposed",
        "one side being no more",
    ];
    let mut n = vec![0usize; keys.len()];
    let (mut war_years, mut years, mut len, mut ended) = (0usize, 0usize, 0i32, 0usize);
    let mut seen = 0usize;
    for seed in 1..=seeds {
        let mut sim = Sim::new(generate(seed, 24), seed);
        seen = 0;
        for y in 1..=300 {
            let before: Vec<i32> = sim.wars_on.iter().map(|w| w.since).collect();
            sim.step(y);
            years += 1;
            war_years += sim.wars_on.len();
            // (wars that ended this year: count by the events)
            for e in &sim.events[seen..] {
                for (k, key) in keys.iter().enumerate() {
                    if e.text.contains(key)
                        && (!key.starts_with(' ') || e.text.contains("commanded"))
                    {
                        n[k] += 1;
                    }
                }
                if e.text.contains("made peace after")
                    || e.text.contains("guttered out")
                    || e.text.contains("one side being no more")
                {
                    ended += 1;
                }
            }
            seen = sim.events.len();
            let _ = (&before, &mut len);
        }
    }
    let _ = seen;
    println!(
        "{years} world-years, {:.1} wars standing in a mean year, {ended} ended",
        war_years as f64 / years as f64
    );
    for (k, key) in keys.iter().enumerate() {
        println!(
            "  {:<32} {:>5}  ({:.1} a century a world)",
            key.trim(),
            n[k],
            100.0 * n[k] as f64 / years as f64
        );
    }
}
