//! Item 305 slice 3: each order's legitimacy (the governing bloc's share of clout) and the
//! reach of a year's push, at a fresh seat and after ten idle years, sixteen worlds.
//! `cargo run --release --example legit`
use strata_sim::{history::Sim, society::Mode, world::generate};

fn main() {
    for mode in [
        Mode::Tributary,
        Mode::Capitalist,
        Mode::Communal,
        Mode::Directorate,
    ] {
        let (mut l0, mut l10, mut n) = (0.0, 0.0, 0.0);
        let mut rulers = String::new();
        for seed in 1..=16u64 {
            let mut sim = Sim::new(generate(seed, 24), seed);
            for y in 1..=80 {
                sim.step(y);
            }
            let mut best: Option<(usize, usize)> = None;
            for p in 0..sim.polities.len() {
                if !sim.polities[p].alive
                    || sim.regions[sim.polities[p].capital_region].mode != mode
                {
                    continue;
                }
                let k = sim
                    .regions
                    .iter()
                    .filter(|r| r.polity == p && r.mode == mode)
                    .count();
                if k >= 2 && best.map(|b| k > b.1).unwrap_or(true) {
                    best = Some((p, k));
                }
            }
            let Some((p, _)) = best else { continue };
            sim.take_seat(sim.polities[p].capital_region, 81);
            let a = sim.legitimacy();
            rulers = format!("{:?}", sim.bloc_classes());
            for y in 81..=90 {
                sim.step(y);
            }
            if sim.seat.as_ref().map(|s| s.over).unwrap_or(true) {
                continue;
            }
            l0 += a;
            l10 += sim.legitimacy();
            n += 1.0;
        }
        if n > 0.0 {
            println!(
                "{:<12} seats {:>2}  legitimacy {:.2} -> {:.2}  push reach {:.2}  bloc {}",
                format!("{:?}", mode),
                n,
                l0 / n,
                l10 / n,
                (0.5 + l10 / n).min(1.0),
                rulers
            );
        }
    }
}
