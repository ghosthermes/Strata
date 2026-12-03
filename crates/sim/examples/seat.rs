//! Try fixed lever policies from the seat of power and see the line and the reigns.
use strata_sim::simulate_with;
fn main() {
    for (name, l0) in [("light", 0.08), ("default", 0.14), ("heavy", 0.3)] {
        for seed in 1..=3u64 {
            let ch = simulate_with(seed, 200, |sim, y| {
                if y == 1 {
                    let home = (0..sim.regions.len())
                        .max_by(|&a, &b| {
                            sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap()
                        })
                        .unwrap();
                    sim.take_seat(home, y);
                }
                if sim
                    .seat
                    .as_ref()
                    .map(|s| s.mode() == strata_sim::society::Mode::Tributary)
                    .unwrap_or(false)
                {
                    sim.set_lever(0, l0);
                }
            });
            let s = ch.sim.seat.as_ref().unwrap();
            let reigns: Vec<String> = s
                .reigns
                .iter()
                .map(|r| {
                    format!(
                        "{} {}-{} peak {:.0}",
                        r.mode.name(),
                        r.from,
                        r.to.map(|t| t.to_string()).unwrap_or("".into()),
                        r.peak
                    )
                })
                .collect();
            println!("{name} seed {seed}: {}", reigns.join(" | "));
        }
    }
}
