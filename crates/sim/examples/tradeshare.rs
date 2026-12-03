//! How much trade matters (item 88): share of each good's demand that crosses a border or a
//! region line, how far prices differ between regions, how far labour specialises.
use strata_sim::goods::{N, NAMES};
use strata_sim::history::Sim;
use strata_sim::world::generate;
fn main() {
    let seeds: Vec<u64> = (1..=8).collect();
    let mut imp = [0.0; N];
    let mut dem = [0.0; N];
    let mut cv = [0.0; N];
    let mut spec = 0.0;
    let mut k = 0.0;
    let mut short = [0.0; N];
    let mut abr = [0.0; N];
    let mut corr = [0.0; N];
    for &seed in &seeds {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=120 {
            sim.step(y);
            if y >= 60 && y % 10 == 0 {
                let live: Vec<_> = sim
                    .regions
                    .iter()
                    .filter(|r| r.market.price[0] > 0.0)
                    .collect();
                let n = live.len() as f64;
                let mut mean_a = [0.0; N];
                for r in &live {
                    for g in 0..N {
                        mean_a[g] += r.market.alloc[g] / n;
                    }
                }
                for g in 0..N {
                    let mp = live.iter().map(|r| r.market.price[g]).sum::<f64>() / n;
                    let vp = live
                        .iter()
                        .map(|r| (r.market.price[g] - mp).powi(2))
                        .sum::<f64>()
                        / n;
                    cv[g] += vp.sqrt() / mp.max(1e-6);
                    for r in &live {
                        imp[g] += r.market.imports[g].abs() * 0.5;
                        abr[g] += r.market.abroad[g].abs() * 0.5;
                        dem[g] += r.market.demand[g];
                        short[g] += r.market.shortage[g] / n;
                    }
                }
                spec += live
                    .iter()
                    .map(|r| {
                        (0..N)
                            .map(|g| (r.market.alloc[g] - mean_a[g]).abs())
                            .sum::<f64>()
                    })
                    .sum::<f64>()
                    / n;
                for g in 0..N {
                    let xs: Vec<(f64, f64)> = live
                        .iter()
                        .filter(|r| r.mode == strata_sim::society::Mode::Capitalist)
                        .map(|r| (strata_sim::goods::productivity(r)[g], r.market.alloc[g]))
                        .collect();
                    let nn = xs.len().max(1) as f64;
                    let mx = xs.iter().map(|x| x.0).sum::<f64>() / nn;
                    let my = xs.iter().map(|x| x.1).sum::<f64>() / nn;
                    let c = xs.iter().map(|x| (x.0 - mx) * (x.1 - my)).sum::<f64>();
                    let vx = xs.iter().map(|x| (x.0 - mx).powi(2)).sum::<f64>();
                    let vy = xs.iter().map(|x| (x.1 - my).powi(2)).sum::<f64>();
                    corr[g] += c / (vx * vy).sqrt().max(1e-9);
                }
                k += 1.0;
            }
        }
    }
    println!("good      traded/demand  price-cv  shortage  corr(prod,labour)  abroad/demand");
    for g in 0..N {
        println!(
            "{:<9} {:>8.3}      {:>6.3}   {:>6.3}   {:>6.3}   {:>6.3}",
            NAMES[g],
            imp[g] / dem[g],
            cv[g] / k,
            short[g] / k,
            corr[g] / k,
            abr[g] / dem[g]
        );
    }
    println!(
        "labour specialisation (sum |alloc - mean|): {:.3}",
        spec / k
    );
}
