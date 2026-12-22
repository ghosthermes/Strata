//! The gap inside each class (item 544): its richest tenth over its poorest, by class, over
//! eight unplayed worlds at years 100, 200 and 300, with the share of each class's cells under
//! subsistence. `STRATA_GAP=off` gives the old chance-only drift for comparison.
//! `cargo run --release --example gap`
use std::collections::BTreeMap;
use strata_sim::{history::Sim, world::generate};
fn main() {
    // class -> year -> (people, people * gap, people * share below 1, least gap, most gap)
    let mut t: BTreeMap<(u8, i32), (f64, f64, f64, f64, f64)> = BTreeMap::new();
    // capital's gap where few houses hold the plant and where many do: (regions, sum of gaps)
    let (mut few, mut many) = ((0.0, 0.0), (0.0, 0.0));
    for seed in 1..=8u64 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=300 {
            sim.step(y);
            if y % 100 == 0 {
                for r in &sim.regions {
                    for c in &r.classes {
                        let n = r.pop * c.share;
                        if n < 1.0 {
                            continue;
                        }
                        let e = t.entry((c.kind as u8, y)).or_insert((0.0, 0.0, 0.0, f64::MAX, 0.0));
                        let g = c.gap();
                        if c.kind == strata_sim::society::ClassKind::Capital {
                            if r.conc >= 0.4 {
                                few = (few.0 + 1.0, few.1 + g);
                            } else if r.conc < 0.15 {
                                many = (many.0 + 1.0, many.1 + g);
                            }
                        }
                        *e = (e.0 + n, e.1 + n * g, e.2 + n * c.below(1.0), e.3.min(g), e.4.max(g));
                    }
                }
            }
        }
    }
    println!("capital's gap where a few houses hold the plant {:.2} ({} regions), where many do {:.2} ({})", few.1 / f64::max(few.0, 1.0), few.0, many.1 / f64::max(many.0, 1.0), many.0);
    println!("{:<14}{:>6}{:>8}{:>8}{:>8}{:>12}", "class", "year", "gap", "least", "most", "under 1.0");
    for ((k, y), e) in &t {
        println!("{:<14}{:>6}{:>8.2}{:>8.2}{:>8.2}{:>11.0}%", strata_sim::society::CLASS_KINDS[*k as usize].name(), y, e.1 / e.0, e.3, e.4, 100.0 * e.2 / e.0);
    }
}
