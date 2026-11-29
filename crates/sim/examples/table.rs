//! The balance table: what unplayed worlds look like, as medians over eight worlds, against
//! the bands the design wants. `cargo run --release --example table`
//!
//! A storm's wrap-up is done when every line here is inside its band.
use strata_sim::history::Sim;
use strata_sim::society::{EventKind, Mode};
use strata_sim::world::generate;

const WORLDS: [u64; 8] = [1, 2, 3, 4, 5, 6, 7, 8];
const YEARS: i32 = 300;
const ERAS: [(i32, i32, &str); 4] = [(1, 80, "0-80"), (81, 160, "80-160"), (161, 240, "160-240"), (241, 300, "240-300")];
const MODES: [Mode; 5] = [Mode::Tributary, Mode::Capitalist, Mode::Communal, Mode::Directorate, Mode::Collapsed];

#[derive(Default, Clone)]
struct Cell {
    n: f64,
    v: [Vec<f64>; 5], // unrest, hunger, organisation, clarity, tools
}

fn main() {
    // one world per thread: the table should take seconds, not minutes
    let worlds: Vec<(Vec<Vec<Cell>>, f64, [f64; 4])> = std::thread::scope(|s| {
        let hs: Vec<_> = WORLDS
            .iter()
            .map(|&seed| {
                s.spawn(move || {
                    let mut sim = Sim::new(generate(seed, 24), seed);
                    let mut cells = vec![vec![Cell::default(); MODES.len()]; ERAS.len()];
                    let mut changes = [0.0; 4];
                    let mut seen = 0;
                    for y in 1..=YEARS {
                        sim.step(y);
                        let e = ERAS.iter().position(|&(a, b, _)| y >= a && y <= b).unwrap();
                        for ev in &sim.events[seen..] {
                            if ev.kind == EventKind::Transition {
                                changes[e] += 1.0;
                            }
                        }
                        seen = sim.events.len();
                        for r in &sim.regions {
                            let c = &mut cells[e][MODES.iter().position(|m| *m == r.mode).unwrap()];
                            c.n += 1.0;
                            let ex = r.exploited();
                            c.v[0].push(r.unrest);
                            c.v[1].push(r.deprivation);
                            c.v[2].push(ex.map(|k| r.classes[k].org).unwrap_or(0.0));
                            c.v[3].push(ex.map(|k| r.classes[k].clarity).unwrap_or(0.0));
                            c.v[4].push(r.tools);
                        }
                    }
                    (cells, sim.regions.iter().map(|r| r.pop).sum::<f64>(), changes)
                })
            })
            .collect();
        hs.into_iter().map(|h| h.join().unwrap()).collect()
    });
    let med = |mut x: Vec<f64>| {
        if x.is_empty() {
            return f64::NAN;
        }
        x.sort_by(|a, b| a.partial_cmp(b).unwrap());
        x[x.len() / 2]
    };
    let mut out_of_band = 0;
    let mut mark = |ok: bool| {
        if !ok {
            out_of_band += 1;
        }
        if ok { "  " } else { " !" }
    };
    println!("{:<9} {:<12} {:>7} {:>8} {:>8} {:>8} {:>8} {:>7} {:>9} {:>9} {:>9}", "era", "mode", "share", "unrest", "hunger", "organ.", "clarity", "tools", "unrest~1", "hunger~1", "clarity~1");
    for (e, &(_, _, era)) in ERAS.iter().enumerate() {
        let total: f64 = worlds.iter().map(|w| w.0[e].iter().map(|c| c.n).sum::<f64>()).sum();
        for (m, mode) in MODES.iter().enumerate() {
            let mut all = Cell::default();
            for w in &worlds {
                all.n += w.0[e][m].n;
                for k in 0..5 {
                    all.v[k].extend(&w.0[e][m].v[k]);
                }
            }
            let share = all.n / total;
            if share < 0.02 {
                continue;
            }
            let pinned = |k: usize, at: f64| all.v[k].iter().filter(|&&x| x >= at).count() as f64 / all.n.max(1.0);
            let (u, h, o, c, t) = (med(all.v[0].clone()), med(all.v[1].clone()), med(all.v[2].clone()), med(all.v[3].clone()), med(all.v[4].clone()));
            let (pu, ph, pc) = (pinned(0, 0.95), pinned(1, 0.9), pinned(3, 0.95));
            let ruled = *mode != Mode::Collapsed;
            println!(
                "{:<9} {:<12} {:>6.0}% {:>6.2}{} {:>6.2}{} {:>8.2} {:>6.2}{} {:>7.2} {:>7.0}%{} {:>7.0}%{} {:>7.0}%{}",
                era, mode.name(), share * 100.0,
                u, mark(!ruled || (0.10..=0.55).contains(&u)),
                h, mark(!ruled || (0.05..=0.45).contains(&h)),
                o,
                c, mark(!ruled || c <= 0.9),
                t,
                pu * 100.0, mark(pu <= 0.10),
                ph * 100.0, mark(!ruled || ph <= 0.10),
                pc * 100.0, mark(pc <= 0.20),
            );
        }
    }
    let pops: Vec<f64> = worlds.iter().map(|w| w.1).collect();
    println!("\npeople at year {YEARS}, median world: {:.0}", med(pops));
    for (e, &(a, b, era)) in ERAS.iter().enumerate() {
        let per_century = med(worlds.iter().map(|w| w.2[e] * 100.0 / (b - a + 1) as f64).collect());
        println!("changes of ruling order a century, {era}: {:.0}{}", per_century, mark((8.0..=40.0).contains(&per_century)));
    }
    println!("\n{out_of_band} figures outside their bands (marked !). Bands: median unrest 0.10 to 0.55, median hunger 0.05 to 0.45, median clarity at most 0.90, at most a tenth of regions pinned at the ceiling of unrest or hunger and a fifth at the ceiling of clarity, 8 to 40 changes of ruling order a century.");
}
