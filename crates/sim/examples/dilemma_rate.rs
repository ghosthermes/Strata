//! How often dilemmas come up for a seat that never answers (diagnostic).
fn main() {
    for seed in 1..=5 {
        let mut sim = strata_sim::history::Sim::new(strata_sim::world::generate(seed, 24), seed);
        sim.take_seat(0, 1);
        let mut first = vec![];
        let mut n = 0;
        for y in 1..=120 {
            sim.step(y);
            if let Some(p) = &sim.seat.as_ref().unwrap().pending {
                if p.year == y {
                    n += 1;
                    if first.len() < 6 {
                        first.push(format!(
                            "{}:{}",
                            y,
                            strata_sim::dilemmas::dilemmas()[p.dilemma].id
                        ));
                    }
                }
            }
        }
        println!("seed {seed}: {n} dilemmas in 120 years; first {:?}", first);
    }
}
