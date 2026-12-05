//! What the weather does (item 75): the harvest each region loses in its year, by cause, how
//! many systems are over the world at once, and how often the chronicle records one.
//! `cargo run --release --example weathercal` (`WX_YEARS=80 WX_N=8`; `STRATA_WEATHER=off` for
//! the cost without it).
use strata_sim::history::Sim;
use strata_sim::society::EventKind;
use strata_sim::weather::{CAUSES, MOVING, NAMES};
use strata_sim::world::{generate_gen, regions_of, PINNED};

fn main() {
    let years: i32 = std::env::var("WX_YEARS").ok().and_then(|x| x.parse().ok()).unwrap_or(80);
    let n: u64 = std::env::var("WX_N").ok().and_then(|x| x.parse().ok()).unwrap_or(8);
    let t0 = std::time::Instant::now();
    let runs: Vec<(Vec<[f64; CAUSES]>, [f64; MOVING], f64, usize, f64)> = std::thread::scope(|s| {
        let hs: Vec<_> = (1..=n)
            .map(|seed| {
                s.spawn(move || {
                    let mut sim = Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed);
                    let t = std::time::Instant::now();
                    let mut years_lost = Vec::new();
                    let mut alive = [0.0; MOVING];
                    let mut samples: f64 = 0.0;
                    let seen = sim.events.len();
                    for y in 1..=years {
                        for m in 0..12 {
                            sim.month(y, m);
                            for sy in &sim.wx.systems {
                                alive[sy.kind] += 1.0;
                            }
                            samples += 1.0;
                            // a region's year ends with its eleventh month (the south's six on)
                            for (r, reg) in sim.regions.iter().enumerate() {
                                let south = reg.land.as_ref().map_or(false, |l| l.south);
                                if m == if south { 5 } else { 11 } && y > 1 {
                                    if let Some(l) = sim.wx.lost.get(r) {
                                        years_lost.push(*l);
                                    }
                                }
                            }
                        }
                    }
                    let news = sim.events[seen..].iter().filter(|e| e.kind == EventKind::Weather).count();
                    (years_lost, alive.map(|a| a / samples.max(1.0)), samples, news, t.elapsed().as_secs_f64())
                })
            })
            .collect();
        hs.into_iter().map(|h| h.join().unwrap()).collect()
    });
    let all: Vec<[f64; CAUSES]> = runs.iter().flat_map(|r| r.0.iter().copied()).collect();
    let tot: Vec<f64> = {
        let mut v: Vec<f64> = all.iter().map(|l| l.iter().sum()).collect();
        v.sort_by(|a, b| a.partial_cmp(b).unwrap());
        v
    };
    let q = |p: f64| tot.get(((tot.len() as f64 - 1.0) * p) as usize).copied().unwrap_or(0.0);
    println!("{} region-years over {} worlds of {} years", tot.len(), n, years);
    if tot.is_empty() {
        println!("no weather (a world without a ground, or STRATA_WEATHER=off)");
    } else {
        println!("harvest lost in a year: mean {:.1}%, median {:.1}%, p90 {:.1}%, p99 {:.1}%, worst {:.1}%", 100.0 * tot.iter().sum::<f64>() / tot.len() as f64, 100.0 * q(0.5), 100.0 * q(0.9), 100.0 * q(0.99), 100.0 * q(1.0));
        for cut in [0.05, 0.1, 0.2, 0.3] {
            println!("  years losing {:>2.0}% or more: {:.1}%", cut * 100.0, 100.0 * tot.iter().filter(|&&x| x >= cut).count() as f64 / tot.len() as f64);
        }
        for k in 0..CAUSES {
            let v: Vec<f64> = all.iter().map(|l| l[k]).collect();
            let hit = v.iter().filter(|&&x| x > 0.001).count();
            println!("  {:<12} mean {:.2}%  of years touched {:>4.1}%  worst {:.1}%", NAMES[k], 100.0 * v.iter().sum::<f64>() / v.len() as f64, 100.0 * hit as f64 / v.len() as f64, 100.0 * v.iter().cloned().fold(0.0, f64::max));
        }
    }
    let mut alive = [0.0; MOVING];
    for r in &runs {
        for k in 0..MOVING {
            alive[k] += r.1[k] / runs.len() as f64;
        }
    }
    println!("systems over the world at a month's end: {}", (0..MOVING).map(|k| format!("{} {:.1}", NAMES[k], alive[k])).collect::<Vec<_>>().join(", "));
    let news: usize = runs.iter().map(|r| r.3).sum();
    println!("chronicle lines: {:.2} a world-year", news as f64 / (n as f64 * years as f64));
    println!("seconds a world: {}  (all {:.1})", runs.iter().map(|r| format!("{:.1}", r.4)).collect::<Vec<_>>().join(" "), t0.elapsed().as_secs_f64());
}
