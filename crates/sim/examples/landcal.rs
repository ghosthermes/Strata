//! The ground as capacity (item 396), measured: each region's ground limits against the levels
//! history builds with no limit, and the means `land::MEAN_GRAIN` and `land::MEAN_HEAT` hold.
//! `cargo run --release --example landcal` (SEEDS=, GEN=, YEARS= to run history too)
use strata_sim::history::Sim;
use strata_sim::land::lands;
use strata_sim::world::{generate_gen, regions_of};

fn q(mut a: Vec<f64>, f: f64) -> f64 {
    a.sort_by(|x, y| x.total_cmp(y));
    if a.is_empty() { 0.0 } else { a[((a.len() - 1) as f64 * f) as usize] }
}

fn main() {
    let gen: u32 = std::env::var("GEN").ok().and_then(|s| s.parse().ok()).unwrap_or(3);
    let seeds: u64 = std::env::var("SEEDS").ok().and_then(|s| s.parse().ok()).unwrap_or(20);
    let years: i32 = std::env::var("YEARS").ok().and_then(|s| s.parse().ok()).unwrap_or(0);
    let (mut grain, mut heat, mut water, mut season, mut cold, mut south) = (vec![], vec![], vec![], vec![], vec![], 0usize);
    let (mut cf, mut co, mut cu, mut fish) = (vec![], vec![], vec![], vec![]);
    let mut over: Vec<(i32, [f64; 3])> = vec![];
    for seed in 1..=seeds {
        let w = generate_gen(seed, regions_of(gen), gen).unwrap();
        let ls = lands(&w);
        for l in ls.iter().flatten() {
            grain.push(l.grain); heat.push(l.heat); water.push(l.water); season.push(l.season); cold.push(l.cold);
            if l.south { south += 1; }
            cf.push(l.cap[0]); co.push(l.cap[2]); cu.push(l.cap[1]); fish.push(l.fish);
        }
        if years > 0 {
            let mut sim = Sim::new(w, seed);
            for y in 1..=years {
                sim.step(y);
                if y % 80 == 0 {
                    for (i, r) in sim.regions.iter().enumerate() {
                        let Some(l) = &ls[i] else { continue };
                        over.push((y, [r.plant[0] / l.cap[0].max(1e-9), r.plant[2] / l.cap[2].max(1e-9), r.plant[1] / l.cap[1].max(1e-9)]));
                    }
                }
            }
        }
    }
    let mean = |v: &Vec<f64>| v.iter().sum::<f64>() / v.len().max(1) as f64;
    println!("generator {gen}, {seeds} worlds, {} regions ({} south of the equator)", grain.len(), south);
    println!("farm yield (water x season): mean {:.4} p10 {:.3} p90 {:.3}  -> MEAN_GRAIN", mean(&grain), q(grain.clone(), 0.1), q(grain.clone(), 0.9));
    println!("heating need: mean {:.4} p10 {:.3} p90 {:.3}  -> MEAN_HEAT", mean(&heat), q(heat.clone(), 0.1), q(heat.clone(), 0.9));
    println!("water score p10 {:.3} p50 {:.3} p90 {:.3}; growing months p10 {} p50 {} p90 {}; coldest month p10 {:.1} p50 {:.1} p90 {:.1}", q(water.clone(), 0.1), q(water.clone(), 0.5), q(water.clone(), 0.9), q(season.clone(), 0.1), q(season.clone(), 0.5), q(season.clone(), 0.9), q(cold.clone(), 0.1), q(cold.clone(), 0.5), q(cold.clone(), 0.9));
    for (n, v) in [("farms", &cf), ("mines", &co), ("fuel works", &cu), ("fish", &fish)] {
        println!("room for {n:<10} p10 {:>7.1} p25 {:>7.1} p50 {:>7.1} p90 {:>7.1}; none {:.0}%", q(v.clone(), 0.1), q(v.clone(), 0.25), q(v.clone(), 0.5), q(v.clone(), 0.9), 100.0 * v.iter().filter(|&&x| x < 0.5).count() as f64 / v.len() as f64);
    }
    for y in [80, 160, 240] {
        let v: Vec<&[f64; 3]> = over.iter().filter(|o| o.0 == y).map(|o| &o.1).collect();
        if v.is_empty() { continue; }
        let share = |k: usize| 100.0 * v.iter().filter(|x| x[k] > 1.0).count() as f64 / v.len() as f64;
        println!("year {y}: levels past the ground's room: farms {:.0}%, mines {:.0}%, fuel works {:.0}%", share(0), share(1), share(2));
    }
}
