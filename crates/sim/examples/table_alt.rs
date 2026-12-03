//! The balance table on a second set of eight worlds (11 to 18): a check that a change seen
//! on the usual worlds is not just those worlds' luck. Same code as table.rs otherwise.
//! The balance table: what unplayed worlds look like, as medians over eight worlds, against
//! the bands the design wants. `cargo run --release --example table`
//!
//! A storm's wrap-up is done when every line here is inside its band.
use strata_sim::history::Sim;
use strata_sim::society::{EventKind, Mode};
use strata_sim::world::generate;

const WORLDS: [u64; 8] = [11, 12, 13, 14, 15, 16, 17, 18];
const YEARS: i32 = 300;
const ERAS: [(i32, i32, &str); 4] = [
    (1, 80, "0-80"),
    (81, 160, "80-160"),
    (161, 240, "160-240"),
    (241, 300, "240-300"),
];
const MODES: [Mode; 5] = [
    Mode::Tributary,
    Mode::Capitalist,
    Mode::Communal,
    Mode::Directorate,
    Mode::Collapsed,
];

#[derive(Default, Clone)]
struct Cell {
    n: f64,
    v: [Vec<f64>; 7], // unrest, hunger, organisation, clarity, tools, caste, siege
}

fn main() {
    // one world per thread: the table should take seconds, not minutes
    let worlds: Vec<(Vec<Vec<Cell>>, f64, [f64; 4], [(f64, f64); 4])> = std::thread::scope(|s| {
        let hs: Vec<_> = WORLDS
            .iter()
            .map(|&seed| {
                s.spawn(move || {
                    let mut sim = Sim::new(generate(seed, 24), seed);
                    let mut cells = vec![vec![Cell::default(); MODES.len()]; ERAS.len()];
                    let mut changes = [0.0; 4];
                    let mut realms = [(0.0, 0.0); 4];
                    let mut seen = 0;
                    for y in 1..=YEARS {
                        sim.step(y);
                        let e = ERAS.iter().position(|&(a, b, _)| y >= a && y <= b).unwrap();
                        for ev in &sim.events[seen..] {
                            // a province carried along when its capital goes over is the same change, not another
                            if ev.kind == EventKind::Transition
                                && !ev.text.contains("went over with the capital")
                            {
                                changes[e] += 1.0;
                            }
                        }
                        seen = sim.events.len();
                        if y == ERAS[e].1 {
                            let mut size = vec![0.0; sim.polities.len()];
                            for r in &sim.regions {
                                size[r.polity] += 1.0;
                            }
                            realms[e] = (
                                size.iter().filter(|&&n| n > 0.0).count() as f64,
                                size.iter().cloned().fold(0.0, f64::max),
                            );
                        }
                        for r in &sim.regions {
                            let c = &mut cells[e][MODES.iter().position(|m| *m == r.mode).unwrap()];
                            c.n += 1.0;
                            let ex = r.exploited();
                            c.v[0].push(r.unrest);
                            c.v[1].push(r.deprivation);
                            c.v[2].push(ex.map(|k| r.classes[k].org).unwrap_or(0.0));
                            c.v[3].push(ex.map(|k| r.classes[k].clarity).unwrap_or(0.0));
                            c.v[4].push(r.tools);
                            c.v[5].push(r.caste());
                            c.v[6].push(r.siege);
                        }
                    }
                    (
                        cells,
                        sim.regions.iter().map(|r| r.pop).sum::<f64>(),
                        changes,
                        realms,
                    )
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
        if ok {
            "  "
        } else {
            " !"
        }
    };
    println!(
        "{:<9} {:<12} {:>7} {:>8} {:>8} {:>8} {:>8} {:>7} {:>9} {:>9} {:>9}",
        "era",
        "mode",
        "share",
        "unrest",
        "hunger",
        "organ.",
        "clarity",
        "tools",
        "unrest~1",
        "hunger~1",
        "clarity~1"
    );
    for (e, &(_, _, era)) in ERAS.iter().enumerate() {
        let total: f64 = worlds
            .iter()
            .map(|w| w.0[e].iter().map(|c| c.n).sum::<f64>())
            .sum();
        for (m, mode) in MODES.iter().enumerate() {
            let mut all = Cell::default();
            for w in &worlds {
                all.n += w.0[e][m].n;
                for k in 0..7 {
                    all.v[k].extend(&w.0[e][m].v[k]);
                }
            }
            let share = all.n / total;
            if share < 0.02 {
                continue;
            }
            let pinned = |k: usize, at: f64| {
                all.v[k].iter().filter(|&&x| x >= at).count() as f64 / all.n.max(1.0)
            };
            let (u, h, o, c, t) = (
                med(all.v[0].clone()),
                med(all.v[1].clone()),
                med(all.v[2].clone()),
                med(all.v[3].clone()),
                med(all.v[4].clone()),
            );
            let (pu, ph, pc) = (pinned(0, 0.95), pinned(1, 0.9), pinned(3, 0.95));
            // under a twentieth of the map is about one region a world: shown, too thin to judge
            let ruled = *mode != Mode::Collapsed && share >= 0.05;
            // An order that holds under a fifth of the map in an era is what is left of it: the
            // angry realms of that order have already fallen, so the ones still standing are the
            // calm ones. Their median is allowed to sit lower before it counts as "too quiet".
            let floor = if share < 0.2 { 0.07 } else { 0.10 };
            let extra = if *mode == Mode::Communal {
                let over = |k: usize, at: f64| {
                    100.0 * all.v[k].iter().filter(|&&x| x > at).count() as f64 / all.n.max(1.0)
                };
                format!(
                    "   caste {:.2} (over 0.1: {:.0}%)  siege {:.2} (over 0.5: {:.0}%)",
                    med(all.v[5].clone()),
                    over(5, 0.1),
                    med(all.v[6].clone()),
                    over(6, 0.5)
                )
            } else {
                String::new()
            };
            println!(
                "{:<9} {:<12} {:>6.0}% {:>6.2}{} {:>6.2}{} {:>8.2} {:>6.2}{} {:>7.2} {:>7.0}%{} {:>7.0}%{} {:>7.0}%{}{}",
                era, mode.name(), share * 100.0,
                u, mark(!ruled || (floor..=0.55).contains(&u)),
                h, mark(!ruled || (0.05..=0.45).contains(&h)),
                o,
                c, mark(!ruled || c <= 0.9),
                t,
                pu * 100.0, mark(!ruled || pu <= 0.10),
                ph * 100.0, mark(!ruled || ph <= 0.10),
                pc * 100.0, mark(!ruled || pc <= 0.20),
                extra,
            );
        }
    }
    let pops: Vec<f64> = worlds.iter().map(|w| w.1).collect();
    println!("\npeople at year {YEARS}, median world: {:.0}", med(pops));
    for (e, &(a, b, era)) in ERAS.iter().enumerate() {
        let per_century = med(worlds
            .iter()
            .map(|w| w.2[e] * 100.0 / (b - a + 1) as f64)
            .collect());
        println!(
            "changes of ruling order a century, {era}: {:.0}{}",
            per_century,
            mark((8.0..=40.0).contains(&per_century))
        );
    }
    for (e, &(_, b, _)) in ERAS.iter().enumerate() {
        let (n, big) = (
            med(worlds.iter().map(|w| w.3[e].0).collect()),
            med(worlds.iter().map(|w| w.3[e].1).collect()),
        );
        println!(
            "realms at year {b}: {:.0}{}, the largest holding {:.0} of 24 regions{}",
            n,
            mark(n >= 4.0),
            big,
            mark(big <= 12.0)
        );
    }
    println!("\n{out_of_band} figures outside their bands (marked !). Bands: median unrest 0.10 to 0.55 (from 0.07 for an order holding under a fifth of the map), median hunger 0.05 to 0.45, median clarity at most 0.90, at most a tenth of regions pinned at the ceiling of unrest or hunger and a fifth at the ceiling of clarity, 8 to 40 changes of ruling order a century, at least 4 realms and none holding more than half the map. A ruling order on under a twentieth of the map is shown but not judged.");
}
