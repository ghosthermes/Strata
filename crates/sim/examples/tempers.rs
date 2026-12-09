//! Trades T2 calibration (item 475): the world's mean tempers of housed hands, by order, over
//! sixteen worlds at years 40 to 300, so a mean mix reads as the engine did before.
//! `cargo run --release --example tempers`
use strata_sim::history::Sim;
use strata_sim::trades::{hold, trade_here};
use strata_sim::world::{generate_gen, regions_of, PINNED};
fn main() {
    let mut sum = [[0.0f64; 5]; 5];
    for seed in 1..=16u64 {
        let mut sim = Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed);
        for y in 1..=300 {
            sim.step(y);
            if y < 40 || y % 20 != 0 { continue; }
            for r in sim.regions.iter().filter(|r| r.counted) {
                let m = r.mode as usize;
                for g in 0..strata_sim::goods::N {
                    let w = r.market.alloc[g] * r.housed(g);
                    let t = trade_here(r, g);
                    sum[m][0] += w * t.gather; sum[m][1] += w * t.danger; sum[m][2] += w * t.skill; sum[m][3] += w * hold(r, g); sum[m][4] += w;
                }
            }
        }
    }
    let mut all = [0.0f64; 5];
    for (m, s) in sum.iter().enumerate() {
        for k in 0..5 { all[k] += s[k]; }
        if s[4] > 0.0 { println!("mode {m}: gather {:.3} danger {:.3} skill {:.3} hold {:.3}", s[0] / s[4], s[1] / s[4], s[2] / s[4], s[3] / s[4]); }
    }
    println!("all:    gather {:.3} danger {:.3} skill {:.3} hold {:.3}", all[0] / all[4], all[1] / all[4], all[2] / all[4], all[3] / all[4]);
}
