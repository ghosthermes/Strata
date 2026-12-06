//! Item 422: what each start era usually starts from, for the era buttons on the start card.
//! Each era is a year the world's history is run to (0, 80, 160, 240); here many worlds are run
//! and read at those years: how much of the map each order holds, hunger, unrest, strain at the
//! worst, wars under way and causes risen. The page shows these as badges under each era, read as
//! "in most worlds", because the world is only made for the era chosen.
//! `cargo run --release --example eras` (`ERA_N=16`).
use strata_sim::history::Sim;
use strata_sim::society::Mode;
use strata_sim::world::{generate_gen, regions_of, PINNED};

const ERAS: [i32; 4] = [0, 80, 160, 240];
const MODES: [Mode; 5] = [Mode::Tributary, Mode::Capitalist, Mode::Communal, Mode::Directorate, Mode::Collapsed];

fn median(mut v: Vec<f64>) -> f64 {
    v.sort_by(|a, b| a.partial_cmp(b).unwrap());
    if v.is_empty() { 0.0 } else { v[v.len() / 2] }
}

fn main() {
    let n: u64 = std::env::var("ERA_N").ok().and_then(|x| x.parse().ok()).unwrap_or(16);
    // per world, per era: [share of regions per order x5, hunger, unrest, worst strain, wars, causes]
    let rows: Vec<Vec<[f64; 10]>> = std::thread::scope(|s| {
        let hs: Vec<_> = (1..=n)
            .map(|seed| {
                s.spawn(move || {
                    let mut sim = Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed);
                    let mut out = vec![];
                    for y in 0..=240 {
                        if y > 0 {
                            sim.step(y);
                        }
                        if ERAS.contains(&y) {
                            let k = sim.regions.len() as f64;
                            let pop: f64 = sim.regions.iter().map(|r| r.pop).sum::<f64>().max(1.0);
                            let mut row = [0.0; 10];
                            for (j, m) in MODES.iter().enumerate() {
                                row[j] = sim.regions.iter().filter(|r| r.mode == *m).count() as f64 / k;
                            }
                            row[5] = sim.regions.iter().map(|r| r.deprivation * r.pop).sum::<f64>() / pop;
                            row[6] = sim.regions.iter().map(|r| r.unrest * r.pop).sum::<f64>() / pop;
                            row[7] = sim.regions.iter().map(|r| r.tension).fold(0.0, f64::max);
                            row[8] = sim.wars_on.len() as f64;
                            row[9] = sim.causes.iter().filter(|c| c.rung >= 1).count() as f64;
                            out.push(row);
                        }
                    }
                    out
                })
            })
            .collect();
        hs.into_iter().map(|h| h.join().unwrap()).collect()
    });
    println!("median of {} worlds: lords capital councils Directorate wastes | hunger unrest worst-strain wars causes", n);
    for (e, y) in ERAS.iter().enumerate() {
        let col = |j: usize| median(rows.iter().map(|w| w[e][j]).collect());
        println!(
            "  year {:>3}: {:>3.0}% {:>3.0}% {:>3.0}% {:>3.0}% {:>3.0}% | {:>3.0}% {:>3.0}% {:.2} {:.0} {:.0}",
            y,
            100.0 * col(0),
            100.0 * col(1),
            100.0 * col(2),
            100.0 * col(3),
            100.0 * col(4),
            100.0 * col(5),
            100.0 * col(6),
            col(7),
            col(8),
            col(9)
        );
    }
}
