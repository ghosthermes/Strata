//! The owners' investment pools (item 302): what each kind of owner puts in a year, holds, has
//! on order, and how much of the buildings it holds, by order and era, over eight worlds.
//! `cargo run --release --example pools` (`STRATA_POOLS=off` to compare)
use strata_sim::owners::{CAPITAL, LANDED, STATE};
use strata_sim::{history::Sim, society::Mode, world::generate};
fn main() {
    for era in [40, 80, 160, 240, 300] {
        let mut by: std::collections::BTreeMap<String, Vec<[f64; 9]>> = Default::default();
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
                let rs: Vec<_> = sim
                    .regions
                    .iter()
                    .filter(|r| r.polity == p && r.mode == mode)
                    .collect();
                let own = |k: usize| {
                    rs.iter().map(|r| r.owned()[k]).sum::<f64>() / rs.len().max(1) as f64
                };
                let over =
                    rs.iter().map(|r| r.built_over(None)).sum::<f64>() / rs.len().max(1) as f64;
                let k = if mode == Mode::Tributary {
                    LANDED
                } else {
                    CAPITAL
                };
                by.entry(format!("{:?}", mode)).or_default().push([
                    x.pooled[k],
                    x.pools[k],
                    x.private.len() as f64,
                    x.rate * 12.0,
                    own(STATE),
                    own(CAPITAL),
                    own(LANDED),
                    over,
                    x.treasury,
                ]);
            }
        }
        for (m, v) in by {
            let n = v.len() as f64;
            let mean = |j: usize| v.iter().map(|x| x[j]).sum::<f64>() / n;
            println!(
                "year {era:3} {m:12} realms {:3} | pool in {:6.1} a year, holds {:6.1}, on order {:.2} | treasury in {:6.1} | held: realm {:.2} capital {:.2} estates {:.2} | built over {:+.3}",
                v.len(), mean(0), mean(1), mean(2), mean(3), mean(4), mean(5), mean(6), mean(7)
            );
        }
    }
}
