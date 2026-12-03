use strata_sim::{history::Sim, society::Mode, world::generate};
fn main() {
    for era in [40, 80, 160, 240, 300] {
        let mut by: std::collections::BTreeMap<String, Vec<(f64, f64, f64, f64, f64)>> =
            Default::default();
        for seed in 1..=8u64 {
            let mut sim = Sim::new(generate(seed, 24), seed);
            for y in 1..=era {
                sim.step(y);
            }
            for p in 0..sim.polities.len() {
                if !sim.polities[p].alive {
                    continue;
                }
                let mode = sim.regions[sim.polities[p].capital_region].mode;
                if mode == Mode::Collapsed {
                    continue;
                }
                let x = &sim.polities[p].purse;
                let rs: Vec<_> = sim.regions.iter().filter(|r| r.polity == p).collect();
                let over = rs.iter().map(|r| r.built_over(None)).sum::<f64>() / rs.len() as f64;
                by.entry(format!("{:?}", mode)).or_default().push((
                    x.treasury,
                    x.rate * 12.0,
                    x.raised as f64,
                    x.sites.len() as f64,
                    over,
                ));
            }
        }
        for (m, v) in by {
            let n = v.len() as f64;
            let mean = |f: fn(&(f64, f64, f64, f64, f64)) -> f64| v.iter().map(f).sum::<f64>() / n;
            println!("year {era} {m:12} realms {:3}  treasury {:7.1}  income a year {:7.1}  raised {:6.1}  on order {:.2}  built over {:+.3}", v.len(), mean(|x| x.0), mean(|x| x.1), mean(|x| x.2), mean(|x| x.3), mean(|x| x.4));
        }
    }
}
