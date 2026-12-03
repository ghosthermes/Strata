//! Production methods (item 228): by order, the method in force, what it adds, and the input shortages.
use strata_sim::goods::N;
use strata_sim::history::Sim;
use strata_sim::society::Mode;
use strata_sim::world::generate;
fn main() {
    let modes = [
        Mode::Tributary,
        Mode::Capitalist,
        Mode::Communal,
        Mode::Directorate,
    ];
    let mut acc = [[0.0; 6]; 4];
    for seed in 1..=8u64 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=200 {
            sim.step(y);
            if y % 20 == 0 && y >= 60 {
                for r in &sim.regions {
                    if let Some(k) = modes.iter().position(|m| *m == r.mode) {
                        let a = &mut acc[k];
                        a[0] += 1.0;
                        a[1] += (0..N).map(|g| r.method[g] as f64).sum::<f64>() / N as f64;
                        a[2] += (0..N).map(|g| r.method_gain(g)).sum::<f64>() / N as f64;
                        a[3] += r.market.shortage[4];
                        a[4] += r.market.shortage[1];
                        a[5] += (0..N).map(|g| r.housed(g)).sum::<f64>() / N as f64;
                    }
                }
            }
        }
    }
    println!("order         method  gain   short tools  short fuel  housed");
    for k in 0..4 {
        let a = acc[k];
        let n = a[0].max(1.0);
        println!(
            "{:<12} {:>6.2} {:>6.3} {:>10.3} {:>10.3} {:>8.2}",
            modes[k].name(),
            a[1] / n,
            a[2] / n,
            a[3] / n,
            a[4] / n,
            a[5] / n
        );
    }
}
