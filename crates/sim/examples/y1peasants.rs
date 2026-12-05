//! The lords' provinces in their first years, over eight worlds: what a head turns out against
//! what the peasants keep, the lords' take, the bread line (`Region::enough`) and how many are
//! below it. Written for the year-one famine (0.90.0, `history::VILLAGE`).
//! `cargo run --release --example y1peasants`.
use strata_sim::history::Sim;
use strata_sim::society::{ClassKind, Mode};
fn main() {
    for y in [1, 2, 3, 5, 10, 20, 40, 60] {
        let mut acc = vec![0.0f64; 7];
        let mut n = 0.0;
        for seed in 1..=8u64 {
            let mut sim = Sim::new(strata_sim::world::generate(seed, 24), seed);
            for t in 1..=y { sim.step(t); }
            for r in sim.regions.iter().filter(|r| r.mode == Mode::Tributary) {
                let ypc = r.output / r.pop.max(1.0);
                let p = r.class(ClassKind::Peasants).map(|c| r.classes[c].income).unwrap_or(0.0);
                acc[0] += ypc; acc[1] += p; acc[2] += r.tribute; acc[3] += r.enough(); acc[4] += r.deprivation; acc[5] += r.market.want; acc[6] += r.tools;
                n += 1.0;
            }
        }
        println!("year {y:>3} n {n:>4} y/head {:.2} peasant inc {:.2} tribute {:.3} enough {:.2} hunger {:.2} want {:.2} tools {:.2}", acc[0]/n, acc[1]/n, acc[2]/n, acc[3]/n, acc[4]/n, acc[5]/n, acc[6]/n);
    }
}
