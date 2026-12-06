//! Enclosure on the test worlds (item 439): the lords' land enclosed after 50 years under custom
//! and under an Enclosure act decreed everywhere, the lords' unwaged, and the people who left
//! lords' regions for capital's in those years.
//! `cargo run --release --example enclosure`.
use strata_sim::history::Sim;
use strata_sim::society::{ClassKind, Mode};
use strata_sim::world::{generate_gen, regions_of, PINNED};
fn main() {
    let all = strata_sim::laws::laws();
    for law in [None, Some("enclosure_act")] {
        let (mut enc, mut unw, mut n, mut to_cap, mut people) = (0.0, 0.0, 0.0, 0.0, 0.0);
        for seed in 1..=8u64 {
            let mut sim = Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed);
            for y in 1..=50 {
                if let Some(id) = law {
                    let l = all.iter().position(|x| x.id == id).unwrap();
                    for p in sim.polities.iter_mut() { p.purse.enacted.retain(|&k| all[k].group != all[l].group); p.purse.enacted.push(l); }
                }
                sim.step(y);
                to_cap += sim.moves.iter().filter(|m| sim.regions[m.from].mode == Mode::Tributary && sim.regions[m.to].mode == Mode::Capitalist).map(|m| m.n).sum::<f64>();
            }
            for r in sim.regions.iter().filter(|r| r.mode == Mode::Tributary) {
                enc += r.enclosed; n += 1.0;
                unw += r.class(ClassKind::Unwaged).map(|c| r.classes[c].share).unwrap_or(0.0);
            }
            people += sim.regions.iter().filter(|r| r.mode == Mode::Capitalist).map(|r| r.pop).sum::<f64>();
        }
        println!("{:<14} lords' regions {:>4}  enclosed {:.3}  unwaged {:.3}  lords to capital in 50 years {:>8.0} ({:.1}% of capital's people)", law.unwrap_or("custom"), n, enc / n, unw / n, to_cap, 100.0 * to_cap / people.max(1.0));
    }
}
