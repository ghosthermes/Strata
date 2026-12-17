//! The credit triangle by bank law (item 510, slice 2): the works' debt, the tension, capital's
//! idle pool and crises, with every capitalist realm held under one bank law, over eight worlds.
//! `cargo run --release --example credit` (`STRATA_LEND=off` to compare)
use strata_sim::owners::CAPITAL;
use strata_sim::{history::Sim, laws::laws, society::Mode, world::generate};
fn main() {
    let group: Vec<usize> = (0..laws().len()).filter(|&l| laws()[l].bank.is_some()).collect();
    for id in ["custom", "bank_free", "bank_chartered", "bank_central"] {
        let l = laws().iter().position(|x| x.id == id);
        let mut tl: Vec<f64> = vec![];
        let (mut n, mut d, mut dmax, mut ten, mut hot, mut tools, mut pi, mut pool, mut inn, mut realms, mut crises) = (0.0, 0.0, 0.0f64, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0);
        for seed in 1..=8u64 {
            let mut sim = Sim::new(generate(seed, 24), seed);
            for y in 1..=200 {
                for p in 0..sim.polities.len() {
                    let x = &mut sim.polities[p].purse;
                    x.enacted.retain(|k| !group.contains(k));
                    if let Some(l) = l {
                        x.enacted.push(l);
                    }
                }
                sim.step(y);
                if y < 60 {
                    continue;
                }
                for r in sim.regions.iter().filter(|r| r.mode == Mode::Capitalist && r.counted) {
                    n += 1.0;
                    d += r.d;
                    dmax = dmax.max(r.d);
                    ten += r.tri.credit;
                    if r.tri.credit >= 1.0 { hot += 1.0; }
                    tools += r.tools; tl.push(r.tools);
                    pi += r.profit_share;
                    if r.pressure.last_crisis == y { crises += 1.0; }
                }
                for p in 0..sim.polities.len() {
                    if sim.polities[p].alive && sim.regions[sim.polities[p].capital_region].mode == Mode::Capitalist {
                        realms += 1.0;
                        pool += sim.polities[p].purse.pools[CAPITAL];
                        inn += sim.polities[p].purse.pooled[CAPITAL];
                    }
                }
            }
        }
        tl.sort_by(|a, b| a.total_cmp(b));
        let _ = tools;
        let tools = tl[tl.len() / 2] * n;
        println!(
            "{id:15} region-years {n:6} | debt mean {:.3} max {:.2} | tension mean {:.3}, at limit {:.1}% | median tools {:.2} profit {:.3} | crises a century {:.1} | pool {:.0} = {:.1} years of intake",
            d / n, dmax, ten / n, 100.0 * hot / n, tools / n, pi / n, 100.0 * crises / n, pool / realms, pool / inn.max(1.0)
        );
    }
}
