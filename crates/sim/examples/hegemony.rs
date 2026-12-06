//! The hegemony read on the test worlds (item 429): median hegemony, the share of regions in
//! each hour and in organic crisis, by order, at years 80, 160 and 240.
//! `cargo run --release --example hegemony`.
use strata_sim::history::Sim;
use strata_sim::superstructure::band;
use strata_sim::world::{generate_gen, regions_of, PINNED};
fn main() {
    let at = [80, 160, 240];
    // (year, mode) -> (hegemony values, hour bands, organic)
    let mut rows: std::collections::BTreeMap<(i32, String), (Vec<f64>, [u32; 3], u32, Vec<f64>, Vec<f64>)> = Default::default();
    for seed in 1..=8u64 {
        let mut sim = Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed);
        for y in 1..=240 {
            sim.step(y);
            if !at.contains(&y) { continue; }
            for i in 0..sim.regions.len() {
                let h = sim.hegemony(i, y + 1);
                let e = rows.entry((y, format!("{:?}", sim.regions[i].mode))).or_default();
                e.0.push(h.hegemony);
                e.1[band(h.hour) as usize] += 1;
                e.2 += h.organic as u32;
                e.3.push(h.fetter);
                e.4.push(h.risk);
            }
        }
    }
    println!("year mode          n   H p25  H med  H p75  settled stirring open  organic");
    for ((y, m), (mut h, b, o, mut f, mut r)) in rows {
        f.sort_by(f64::total_cmp);
        r.sort_by(f64::total_cmp);
        h.sort_by(f64::total_cmp);
        let q = |f: f64| h[((h.len() - 1) as f64 * f) as usize];
        let n = h.len() as f64;
        println!("{:<4} {:<12} {:>4}  {:.2}   {:.2}   {:.2}   {:>5.0}% {:>6.0}% {:>4.0}% {:>6.0}%", y, m, h.len(), q(0.25), q(0.5), q(0.75), 100.0 * b[0] as f64 / n, 100.0 * b[1] as f64 / n, 100.0 * b[2] as f64 / n, 100.0 * o as f64 / n);
        println!("      fetter p25/med/p75 {:.2} {:.2} {:.2}   risk {:.2} {:.2} {:.2}", f[f.len()/4], f[f.len()/2], f[f.len()*3/4], r[r.len()/4], r[r.len()/2], r[r.len()*3/4]);
    }
}
