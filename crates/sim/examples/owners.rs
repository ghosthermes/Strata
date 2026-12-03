//! Who owns the world's buildings when nobody plays: `cargo run --release --example owners` (`SEEDS=n`).
//! For each order, the share of all building levels each kind of owner holds, at four dates.
use strata_sim::history::Sim;
use strata_sim::owners::{NAMES, N_OWNERS};
use strata_sim::society::Mode;
use strata_sim::world::generate;
fn main() {
    let seeds: u64 = std::env::var("SEEDS")
        .ok()
        .and_then(|x| x.parse().ok())
        .unwrap_or(6);
    let modes = [
        Mode::Tributary,
        Mode::Capitalist,
        Mode::Directorate,
        Mode::Communal,
        Mode::Collapsed,
    ];
    let dates = [80, 160, 240, 300];
    // [date][mode] -> (regions, summed shares)
    let mut sum = vec![vec![(0usize, [0.0f64; N_OWNERS]); modes.len()]; dates.len()];
    let mut worst: f64 = 0.0;
    for seed in 1..=seeds {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=300 {
            sim.step(y);
            for r in &sim.regions {
                for row in &r.owners {
                    worst = worst.max((row.iter().sum::<f64>() - 1.0).abs());
                }
            }
            if let Some(d) = dates.iter().position(|&d| d == y) {
                for r in &sim.regions {
                    let m = modes.iter().position(|&m| m == r.mode).unwrap();
                    let o = r.owned();
                    sum[d][m].0 += 1;
                    for k in 0..N_OWNERS {
                        sum[d][m].1[k] += o[k];
                    }
                }
            }
        }
    }
    println!(
        "{seeds} worlds. Share of building levels held, by the order in force (regions): {}",
        NAMES.join(" / ")
    );
    for (d, date) in dates.iter().enumerate() {
        let row: Vec<String> = modes
            .iter()
            .enumerate()
            .map(|(m, mode)| {
                let (n, s) = sum[d][m];
                if n == 0 {
                    format!("{} (0)", mode.name())
                } else {
                    format!(
                        "{} ({n}) {}",
                        mode.name(),
                        s.iter()
                            .map(|x| format!("{:.0}", 100.0 * x / n as f64))
                            .collect::<Vec<_>>()
                            .join("/")
                    )
                }
            })
            .collect();
        println!("year {date}: {}", row.join("   "));
    }
    println!("largest error in a row of shares: {worst:.2e}");
}
