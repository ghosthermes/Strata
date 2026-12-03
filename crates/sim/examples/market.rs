use strata_sim::goods::{N, NAMES};
use strata_sim::history::Sim;
use strata_sim::world::generate;
fn main() {
    for seed in [1u64, 7, 23] {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=200 {
            sim.step(y);
            if y % 50 == 0 {
                let n = sim.regions.len() as f64;
                let mut p = [0.0; N];
                let mut s = [0.0; N];
                let mut a = [0.0; N];
                for r in &sim.regions {
                    for g in 0..N {
                        p[g] += r.market.price[g] / n;
                        s[g] += r.market.shortage[g] / n;
                        a[g] += r.market.alloc[g] / n;
                    }
                }
                let dep = sim.regions.iter().map(|r| r.deprivation).sum::<f64>() / n;
                let un = sim.regions.iter().map(|r| r.unrest).sum::<f64>() / n;
                let lc = sim
                    .regions
                    .iter()
                    .map(|r| r.market.living_cost)
                    .sum::<f64>()
                    / n;
                println!(
                    "seed {seed} y {y}  hunger {:.2} unrest {:.2} living {:.2}",
                    dep, un, lc
                );
                for g in 0..N {
                    print!(
                        "  {:<8} p {:.2} short {:.2} lab {:.2} |",
                        NAMES[g], p[g], s[g], a[g]
                    );
                    if g % 4 == 3 {
                        println!();
                    }
                }
            }
        }
    }
}
