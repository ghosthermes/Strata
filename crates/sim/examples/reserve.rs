//! Probe (item 216): does capital's employment rate move with the wage cycle? Late capital
//! region-years: quantiles of v and w, and v in the year's lowest-wage-share tenth.
use strata_sim::society::Mode;
fn main() {
    let (mut vs, mut ws, mut pairs) = (vec![], vec![], vec![]);
    for seed in 1..=12u64 {
        strata_sim::simulate_with(seed, 300, |sim, y| {
            if y < 160 { return; }
            for r in sim.regions.iter().filter(|r| r.mode == Mode::Capitalist && r.pop >= 1.0) {
                vs.push(r.v); ws.push(r.w); pairs.push((r.vacancy(), r.v));
            }
        });
    }
    let q = |v: &mut Vec<f64>, p: f64| { v.sort_by(|a, b| a.partial_cmp(b).unwrap()); v[((v.len() - 1) as f64 * p) as usize] };
    for p in [0.05, 0.25, 0.5, 0.75, 0.95] { println!("p{:<3} v {:.3}  w {:.3}", (p * 100.0) as u32, q(&mut vs, p), q(&mut ws, p)); }
    let vac: f64 = pairs.iter().map(|p| p.0).sum::<f64>() / pairs.len() as f64;
    println!("mean vacancy {vac:.3}; v at clamp 0.995: {:.1}%", 100.0 * vs.iter().filter(|&&v| v >= 0.994).count() as f64 / vs.len() as f64);
}
