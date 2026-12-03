//! Tributary seat under different lever settings: unrest path and when the reign ends (diagnostic).
fn main() {
    for seed in [2u64, 5, 9] {
        for (name, lv) in [
            ("default", [0.14, 0.3, 0.08]),
            ("kind", [0.08, 0.3, 0.5]),
            ("welfare despot", [0.10, 0.5, 0.5]),
            ("squeeze", [0.35, 0.3, 0.0]),
        ] {
            let mut sim =
                strata_sim::history::Sim::new(strata_sim::world::generate(seed, 24), seed);
            let home = (0..sim.regions.len())
                .max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap())
                .unwrap();
            sim.take_seat(home, 1);
            for k in 0..3 {
                sim.set_lever(k, lv[k]);
            }
            let mut un = vec![];
            let mut end = 0;
            for y in 1..=150 {
                sim.step(y);
                let r = &sim.regions[home];
                if y % 10 == 0 && y <= 60 {
                    un.push(format!(
                        "{:.2}/{:.2}/{:.2}",
                        r.unrest, r.deprivation, r.tension
                    ));
                }
                if end == 0 && sim.seat.as_ref().unwrap().reigns.len() > 1 {
                    end = y;
                }
            }
            println!(
                "seed {seed} {name:<15} ends {end:>3}  unrest/hunger/strain by decade {:?}",
                un
            );
        }
    }
}
