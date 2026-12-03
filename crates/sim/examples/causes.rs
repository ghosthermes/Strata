use strata_sim::causes::KINDS;
use strata_sim::history::Sim;
use strata_sim::world::generate;
fn main() {
    for seed in [1u64, 7, 23] {
        let mut sim = Sim::new(generate(seed, 24), seed);
        let mut seen = std::collections::BTreeSet::new();
        let mut born = [0usize; 7];
        let mut top = [0usize; 3];
        let mut live_sum = 0usize;
        for y in 1..=240 {
            for m in 0..12 {
                sim.month(y, m);
                for c in &sim.causes {
                    if seen.insert(c.id) {
                        born[c.kind.index()] += 1;
                    }
                }
            }
            live_sum += sim.causes.len();
            for c in &sim.causes {
                top[c.rung] += 1;
            }
            if y % 80 == 0 {
                println!("seed {seed} y {y} live {} mean live {:.1} born by kind {:?} {:?} rung-years {:?}", sim.causes.len(), live_sum as f64 / y as f64, KINDS.iter().map(|k| format!("{:?}", k)).collect::<Vec<_>>().join("/"), born, top);
            }
        }
    }
}
