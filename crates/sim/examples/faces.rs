//! How often each face leads a cause, by year, in a few worlds.
use strata_sim::history::Sim;
use strata_sim::world::generate;

fn main() {
    for seed in [1u64, 7, 23, 4242] {
        let mut sim = Sim::new(generate(seed, 24), seed);
        let (mut spread, mut seen) = (0, std::collections::BTreeSet::new());
        for y in 1..=240 {
            sim.step(y);
            for c in &sim.causes {
                if seen.insert(c.id) && c.from.is_some() {
                    spread += 1;
                }
            }
            if y % 80 == 0 {
                let mut f = [0; 3];
                for c in &sim.causes {
                    f[c.face.index()] += 1;
                }
                println!("seed {seed} y {y}: movement/zealot/adventurer {:?}, followed an example so far {spread} of {}", f, seen.len());
            }
        }
    }
}
