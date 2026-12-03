//! Probe (item 40): export of capital over 16 worlds of 300 years: how much of the world's
//! building levels capital from abroad holds, in how many regions, by era, and how many realms
//! grant rights or hold subjects.
use strata_sim::society::Mode;
fn main() {
    let mut rows: std::collections::BTreeMap<i32, (f64, f64, f64, f64)> = Default::default();
    for seed in 1..=16u64 {
        strata_sim::simulate_with(seed, 300, |sim, y| {
            if y % 60 != 0 {
                return;
            }
            let (mut held, mut hosts, mut all, mut fund) = (0.0, 0.0, 0.0, 0.0);
            for r in sim.regions.iter() {
                let a: f64 = r.owned_abroad().iter().map(|x| x.1).sum();
                held += a;
                all += 1.0;
                if a > 0.0 {
                    hosts += 1.0;
                }
            }
            for p in sim.polities.iter().filter(|p| p.alive) {
                fund += p.purse.export_fund;
            }
            let e = rows.entry(y).or_default();
            e.0 += held / all;
            e.1 += hosts / all;
            e.2 += fund;
            e.3 += sim
                .regions
                .iter()
                .filter(|r| r.mode == Mode::Capitalist)
                .count() as f64
                / all;
        });
    }
    println!("year  share of levels held from abroad (mean over regions)  regions hosting  export funds  capital's share of regions");
    for (y, e) in rows {
        println!(
            "{y:>4}  {:>6.3}  {:>5.2}  {:>8.0}  {:>5.2}",
            e.0 / 16.0,
            e.1 / 16.0,
            e.2 / 16.0,
            e.3 / 16.0
        );
    }
}
