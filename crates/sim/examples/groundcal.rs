//! Generator 2's region figures against generator 1's (item 396: until slice 3 a region reads in
//! today's units). Prints each generator's mean per region and the ratio the K_ constants in
//! ground.rs should hold, with how long generator 2 takes and how many seeds it tried.
//! `cargo run --release --example groundcal` (SEEDS=, GEN= the generator held against generator 1,
//! 2 by default)
use strata_sim::world::{generate_gen, regions_of};

/// The sea-link reach (km between coastal seats) that gives generator 2 generator 1's mean
/// number of sea links a region; generator 1's mean is not known until its run, so it is passed.
fn sea_km(seeds: u64, _unused: f64, gen: u32) {
    let mut d_all: Vec<(f64, usize)> = vec![];
    let mut nr_total = 0usize;
    for seed in 1..=seeds {
        let w = generate_gen(seed, regions_of(gen), gen).unwrap();
        nr_total += w.regions.len();
        let pts: Vec<[f64; 3]> = w.regions.iter().map(|g| strata_sim::ground::tile_point(w.w, w.h, g.capital.0, g.capital.1)).collect();
        for a in 0..w.regions.len() {
            for c in (a + 1)..w.regions.len() {
                if w.regions[a].coast_tiles == 0 || w.regions[c].coast_tiles == 0 || w.regions[a].neighbours.contains(&c) {
                    continue;
                }
                let (p, q) = (pts[a], pts[c]);
                let d = ((p[0] - q[0]).powi(2) + (p[1] - q[1]).powi(2) + (p[2] - q[2]).powi(2)).sqrt() * strata_sim::ground::R_KM;
                d_all.push((d, a));
            }
        }
    }
    d_all.sort_by(|x, y| x.0.total_cmp(&y.0));
    for want in [2.0, 2.5, 2.722, 3.0] {
        let k = ((want * nr_total as f64 / 2.0) as usize).min(d_all.len().saturating_sub(1));
        println!("sea links {want} a region: reach {:.0} km", d_all.get(k).map(|x| x.0).unwrap_or(0.0));
    }
}

fn main() {
    let seeds: u64 = std::env::var("SEEDS").ok().and_then(|s| s.parse().ok()).unwrap_or(20);
    let names = ["tiles", "fertility", "minerals", "ruins", "river tiles", "coast tiles", "sea links", "neighbours"];
    let against: u32 = std::env::var("GEN").ok().and_then(|s| s.parse().ok()).unwrap_or(2);
    let mut means = [[0f64; 8]; 2];
    for (g, (gen, nr)) in [(1u32, 24usize), (against, regions_of(against))].into_iter().enumerate() {
        let mut count = 0.0;
        let mut ms = 0u128;
        for seed in 1..=seeds {
            let t = std::time::Instant::now();
            let w = generate_gen(seed, nr, gen).unwrap();
            ms += t.elapsed().as_millis();
            if let Some(gr) = &w.ground {
                if gr.tries > 0 {
                    println!("generator {gen}, seed {seed}: passed its checks on try {}", gr.tries + 1);
                }
            }
            for r in &w.regions {
                let v = [r.tiles as f64, r.fertility, r.minerals, r.ruins, r.river_tiles as f64, r.coast_tiles as f64, r.sea_links.len() as f64, r.neighbours.len() as f64];
                for k in 0..8 {
                    means[g][k] += v[k];
                }
                count += 1.0;
            }
        }
        for k in 0..8 {
            means[g][k] /= count;
        }
        println!("generator {gen}: {} ms a world", ms / seeds as u128);
        if gen >= 2 {
            sea_km(seeds, means[0][6], gen);
        }
    }
    println!("{:<12} {:>10} {:>10} {:>10}", "per region", "gen 1", format!("gen {against}"), format!("1 / {against}"));
    for k in 0..8 {
        println!("{:<12} {:>10.3} {:>10.3} {:>10.5}", names[k], means[0][k], means[1][k], means[0][k] / means[1][k].max(1e-12));
    }
}
