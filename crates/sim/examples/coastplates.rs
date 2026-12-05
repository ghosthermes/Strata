//! Generator 4 (0.104.0): how much of a world's coast runs along a plate's edge. Generators 2 and
//! 3 set the crust by the plate, so their coasts followed the plates' straight edges (Raven:
//! "very spindly"); generator 4's continents grow from old cores, and a plate edge runs through a
//! continent as often as along its coast. `GEN=4 SEEDS=8 cargo run --release --example coastplates`
use strata_sim::ground::neighbours;
use strata_sim::world::{generate_gen, regions_of};

fn main() {
    let gen: u32 = std::env::var("GEN").ok().and_then(|s| s.parse().ok()).unwrap_or(4);
    let seeds: u64 = std::env::var("SEEDS").ok().and_then(|s| s.parse().ok()).unwrap_or(8);
    let mut all = vec![];
    for seed in 1..=seeds {
        let w = generate_gen(seed, regions_of(gen), gen).unwrap();
        let g = w.ground.as_ref().unwrap();
        let nb = neighbours(w.w, w.h);
        let (mut coast, mut on_edge) = (0usize, 0usize);
        for i in 0..w.w * w.h {
            if w.elev[i] <= w.sea || g.lake[i] >= 0 {
                continue;
            }
            let shore = (0..4).any(|d| { let j = nb[8 * i + d] as usize; w.elev[j] <= w.sea && g.lake[j] < 0 });
            if !shore {
                continue;
            }
            coast += 1;
            // a plate edge within two tiles
            let mut near = false;
            for d in 0..8 {
                let j = nb[8 * i + d] as usize;
                if g.plate[j] != g.plate[i] { near = true; }
                for e in 0..8 {
                    let k = nb[8 * j + e] as usize;
                    if g.plate[k] != g.plate[i] { near = true; }
                }
            }
            on_edge += near as usize;
        }
        let f = on_edge as f64 / coast.max(1) as f64;
        println!("seed {seed:>2}: {coast} coast tiles, {:.0}% within two tiles of a plate edge", f * 100.0);
        all.push(f);
    }
    println!("mean {:.1}%", 100.0 * all.iter().sum::<f64>() / all.len() as f64);
}
