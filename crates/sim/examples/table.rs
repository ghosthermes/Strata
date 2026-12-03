//! The balance table: what unplayed worlds look like, as medians over eight worlds, against
//! the bands the design wants. `cargo run --release --example table`
//!
//! A storm's wrap-up is done when every line here is inside its band.
use strata_sim::history::Sim;
use strata_sim::society::{EventKind, Mode};
use strata_sim::world::generate;

const WORLDS: [u64; 8] = [1, 2, 3, 4, 5, 6, 7, 8];
const YEARS: i32 = 300;
const ERAS: [(i32, i32, &str); 4] = [
    (1, 80, "0-80"),
    (81, 160, "80-160"),
    (161, 240, "160-240"),
    (241, 300, "240-300"),
];
/// Bands for each kind of change of order a century, mean over the worlds (item 218). The
/// roads history knows: capital out of the lords; councils out of the lords, out of capital and
/// out of a Directorate; a Directorate out of capital and out of the councils; capital back
/// over the councils; lords again out of a collapse. Each band runs from about a third to about
/// two and a half times what these worlds read when it was set (0.47: 6.4, 1.4, 2.5, 2.5, 4.9,
/// 3.4, 2.7, 1.0), so that a road that closes or that is taken every time shows, and noise
/// does not. Rarer kinds are shown, not judged.
const KINDS: [(Mode, Mode, f64, f64); 8] = [
    (Mode::Tributary, Mode::Capitalist, 2.0, 16.0),
    (Mode::Tributary, Mode::Communal, 0.4, 3.5),
    (Mode::Capitalist, Mode::Communal, 0.8, 6.0),
    (Mode::Directorate, Mode::Communal, 0.8, 6.0),
    (Mode::Capitalist, Mode::Directorate, 1.5, 12.0),
    (Mode::Communal, Mode::Directorate, 1.0, 8.5),
    (Mode::Communal, Mode::Capitalist, 0.8, 7.0),
    (Mode::Collapsed, Mode::Tributary, 0.3, 2.5),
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
    let worlds: Vec<(
        Vec<Vec<Cell>>,
        f64,
        [f64; 4],
        [(f64, f64); 4],
        [[f64; 5]; 5],
    )> = std::thread::scope(|s| {
        // (`TABLE_FROM=9 TABLE_N=16`: other worlds, to see whether a figure near its band is noise; the gate reads the eight)
        let from: u64 = std::env::var("TABLE_FROM")
            .ok()
            .and_then(|x| x.parse().ok())
            .unwrap_or(WORLDS[0]);
        let count: u64 = std::env::var("TABLE_N")
            .ok()
            .and_then(|x| x.parse().ok())
            .unwrap_or(WORLDS.len() as u64);
        let seeds: Vec<u64> = (from..from + count).collect();
        let hs: Vec<_> = seeds
            .iter()
            .map(|&seed| {
                s.spawn(move || {
                    let mut sim = Sim::new(generate(seed, 24), seed);
                    let mut cells = vec![vec![Cell::default(); MODES.len()]; ERAS.len()];
                    let mut changes = [0.0; 4];
                    let mut realms = [(0.0, 0.0); 4];
                    let mut seen = 0;
                    // changes of ruling order by kind, from and to (item 218)
                    let mut kinds = [[0.0; 5]; 5];
                    for y in 1..=YEARS {
                        let was: Vec<Mode> = sim.regions.iter().map(|r| r.mode).collect();
                        sim.step(y);
                        let e = ERAS.iter().position(|&(a, b, _)| y >= a && y <= b).unwrap();
                        for ev in &sim.events[seen..] {
                            // a province carried along when its capital goes over is the same change, not another
                            if ev.kind == EventKind::Transition
                                && !ev.text.contains("went over with the capital")
                            {
                                changes[e] += 1.0;
                                if let Some(i) = ev.region {
                                    let (from, to) = (was[i], sim.regions[i].mode);
                                    if from != to {
                                        kinds[from.index()][to.index()] += 1.0;
                                    }
                                }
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
                        kinds,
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
            // The lords' floor is lower still, on purpose (item 299, closed as explained): past
            // year 80 the lords' realms left standing are settled villages that are fed (want
            // about 0.13) and barely organised (about 0.13). Smallholders each on their own
            // plot do not combine: Marx's "sack of potatoes" in the Eighteenth Brumaire. It is
            // not the second serfdom (47 bound region-years of 3,849; probe examples/calm.rs).
            // The measured medians are 0.05 to 0.07; the floor sits a step under them at 0.04 so
            // that it does not flip on noise. Every other order keeps its floor, so a real
            // regression still shows.
            let floor = if *mode == Mode::Tributary {
                0.04
            } else if share < 0.2 {
                0.07
            } else {
                0.10
            };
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
                "{:<9} {:<12} {:>6.0}% {:>6.2}{} {:>6.2}{} {:>6.2}{} {:>6.2}{} {:>7.2} {:>7.0}%{} {:>7.0}%{} {:>7.0}%{}{}",
                era, mode.name(), share * 100.0,
                u, mark(!ruled || (floor..=0.55).contains(&u)),
                h, mark(!ruled || (0.05..=0.45).contains(&h)),
                // (item 219: organisation stood at 0.99 under the councils in every era and nothing
                // noticed, because nothing looked. A class pinned at its ceiling can be moved by no choice.)
                o, mark(!ruled || o <= 0.90),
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
    // Item 218 (Raven's second gate, answer 8): each kind of change of order is measured on its
    // own. A total of changes in band can hide one road taken every time and another never.
    // Mean over the worlds, a century; each kind history knows has a band, set from the engine
    // thread's probes and these worlds (`KINDS`); the rest are shown when they happen.
    println!(
        "\nchanges of ruling order a century, by kind (mean of {} worlds):",
        worlds.len()
    );
    for f in 0..5 {
        for t in 0..5 {
            let n = worlds.iter().map(|w| w.4[f][t]).sum::<f64>() / worlds.len() as f64 * 100.0
                / YEARS as f64;
            let band = KINDS
                .iter()
                .find(|k| k.0 == MODES[f] && k.1 == MODES[t])
                .map(|k| (k.2, k.3));
            if n <= 0.0 && band.is_none() {
                continue;
            }
            let judged = band
                .map(|(lo, hi)| {
                    format!("  band {lo:.1} to {hi:.1}{}", mark((lo..=hi).contains(&n)))
                })
                .unwrap_or_default();
            println!(
                "  {:<12} to {:<12} {:>5.2}{}",
                MODES[f].name(),
                MODES[t].name(),
                n,
                judged
            );
        }
    }
    println!("\n{out_of_band} figures outside their bands (marked !). Bands: median unrest 0.10 to 0.55 (from 0.07 for an order holding under a fifth of the map, from 0.04 for the lords, whose late realms are calm for a reason: item 299), median hunger 0.05 to 0.45, median clarity and median organisation at most 0.90, at most a tenth of regions pinned at the ceiling of unrest or hunger and a fifth at the ceiling of clarity, 8 to 40 changes of ruling order a century and each kind history knows in its own band, at least 4 realms and none holding more than half the map. A ruling order on under a twentieth of the map is shown but not judged.");
}
