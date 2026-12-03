//! What the odds on forceful answers to a cause look like across realms: `cargo run --release --example odds`.
use strata_sim::history::Sim;
use strata_sim::world::generate;

fn main() {
    let (mut buy, mut rep) = (vec![], vec![]);
    for seed in 1..=24u64 {
        for start in [30, 110, 190] {
            let mut sim = Sim::new(generate(seed, 24), seed);
            for y in 1..=start {
                sim.step(y);
            }
            let ids: Vec<(u32, usize)> = sim.causes.iter().map(|c| (c.id, c.region)).collect();
            for (id, reg) in ids {
                let mut fork = sim.clone();
                fork.take_seat(reg, start + 1);
                if !fork.ruled(reg) {
                    continue;
                }
                let k = fork.causes.iter().position(|c| c.id == id).unwrap();
                if fork.causes[k].leader.is_some()
                    && fork.causes[k].face == strata_sim::causes::Face::Movement
                {
                    buy.push(fork.answer_odds(k, 1));
                }
                rep.push(fork.answer_odds(k, 2));
            }
        }
    }
    for (name, v) in [("a pension", &mut buy), ("repression", &mut rep)] {
        v.sort_by(|a, b| a.partial_cmp(b).unwrap());
        let q = |p: f64| v[((v.len() - 1) as f64 * p) as usize];
        println!(
            "{name:<11} n {:>4}  p10 {:.2}  p25 {:.2}  p50 {:.2}  p75 {:.2}  p90 {:.2}",
            v.len(),
            q(0.1),
            q(0.25),
            q(0.5),
            q(0.75),
            q(0.9)
        );
    }
}
