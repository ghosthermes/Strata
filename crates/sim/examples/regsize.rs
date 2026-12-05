//! Smallest region against the mean, generator 1 against generator 2, and generator 2's tries.
use strata_sim::world::{generate_gen, regions_of};
fn main() {
    for gen in [1u32, 2] {
        let mut mins = vec![];
        let mut tries = 0;
        for seed in 1..=20u64 {
            let w = generate_gen(seed, regions_of(gen), gen).unwrap();
            let mean = w.regions.iter().map(|g| g.tiles as f64).sum::<f64>() / w.regions.len() as f64;
            let min = w.regions.iter().map(|g| g.tiles as f64).fold(f64::MAX, f64::min);
            mins.push(min / mean);
            if let Some(g) = &w.ground { tries += g.tries + 1; }
        }
        mins.sort_by(|a, b| a.total_cmp(b));
        println!("generator {gen}: smallest region / mean, sorted: {:?}; tries {}", mins.iter().map(|x| (x * 100.0).round() / 100.0).collect::<Vec<_>>(), tries);
    }
}
