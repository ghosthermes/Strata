//! Tools a head by ruling order and age of the order (item 25 slice 2): where thresholds for laws sit.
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
    // [mode][age bucket: 0-20, 20-50, 50+] -> values
    let mut v: Vec<Vec<Vec<f64>>> = vec![vec![vec![]; 3]; 4];
    for seed in 1..=12u64 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=240 {
            sim.step(y);
            if y % 10 == 0 {
                for p in 0..sim.polities.len() {
                    if !sim.polities[p].alive {
                        continue;
                    }
                    let m = sim.polity_mode(p);
                    let Some(k) = modes.iter().position(|x| *x == m) else {
                        continue;
                    };
                    let cap = sim.polities[p].capital_region;
                    let age = y - sim.regions[cap].mode_since;
                    let b = if age < 20 {
                        0
                    } else if age < 50 {
                        1
                    } else {
                        2
                    };
                    v[k][b].push(sim.tools_a_head(p));
                }
            }
        }
    }
    println!("order        age    n    p10   p25   p50   p75   p90");
    for k in 0..4 {
        for b in 0..3 {
            let x = &mut v[k][b];
            if x.is_empty() {
                continue;
            }
            x.sort_by(|a, b| a.total_cmp(b));
            let q = |f: f64| x[((x.len() - 1) as f64 * f) as usize];
            println!(
                "{:<12} {:<5} {:>4} {:>6.2} {:>5.2} {:>5.2} {:>5.2} {:>5.2}",
                modes[k].name(),
                ["<20", "20-50", "50+"][b],
                x.len(),
                q(0.1),
                q(0.25),
                q(0.5),
                q(0.75),
                q(0.9)
            );
        }
    }
}
