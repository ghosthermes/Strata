//! Where works stand (0.105.1): how many ports are on a shore or a river, and how many forts
//! on a border, over a few worlds at year 160. `cargo run --release -p strata-sim --example workspots`
use strata_sim::history::Sim;
use strata_sim::works::{FORT, PORT};
use strata_sim::world::generate;
fn main() {
    let (mut ports, mut shore, mut by_river, mut forts, mut on_border, mut stacked, mut all) = (0, 0, 0, 0, 0, 0, 0);
    for seed in 1..=4u64 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=160 {
            sim.step(y);
        }
        let w = &sim.world;
        let beside = |c: usize| { let (x, y) = (c % w.w, c / w.w); let mut o = vec![if x + 1 < w.w { c + 1 } else { c + 1 - w.w }, if x > 0 { c - 1 } else { c + w.w - 1 }]; if y > 0 { o.push(c - w.w) } if y + 1 < w.h { o.push(c + w.w) } o };
        for (i, r) in sim.regions.iter().enumerate() {
            let cells: Vec<usize> = r.works.iter().map(|x| x.cell).collect();
            for (k, wk) in r.works.iter().enumerate() {
                all += 1;
                assert_eq!(w.region[wk.cell], i as i32, "a work stands in its own region");
                if cells[..k].contains(&wk.cell) { stacked += 1; }
                if wk.kind == PORT { ports += 1; if beside(wk.cell).iter().any(|&o| w.region[o] < 0) { shore += 1 } else if w.river[wk.cell] { by_river += 1 } }
                if wk.kind == FORT { forts += 1; if beside(wk.cell).iter().any(|&o| w.region[o] >= 0 && w.region[o] != i as i32) { on_border += 1 } }
            }
        }
    }
    println!("works {all}, on a cell another work holds {stacked}; ports {ports}: on a shore {shore}, by a river {by_river}; forts {forts}: on a border {on_border}");
}
