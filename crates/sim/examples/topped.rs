//! One lever held at its top for a whole reign against the usual levers (item 1005, diagnostic).
//! `cargo run --release --example topped [worlds] [years]`
//! Each world runs 160 years unplayed. Then, for each order, a ruler takes the seat of the most
//! peopled realm living under it, answers every question with its first option, and either
//! leaves the levers at their usual settings, holds one of them at its top, or holds them all there.
//! A reign ends when the seat's order changes or the realm is gone, or is still standing at the
//! end. Read: the share of the reign's years with want at 0.8 or over, the mean reign, how many stood
//! to the end, and how many reigns had such want ten years running. `ORDER=councils` (or `lords`,
//! `capital`, `directorate`) reads one order. `STRATA_BALANCE` tries figures.
use strata_sim::history::Sim;
use strata_sim::player::levers;
use strata_sim::society::Mode;
use strata_sim::world::generate;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::Mutex;

const HIGH: f64 = 0.8;
const FROM: i32 = 160;
const ORDERS: [(&str, Mode); 4] = [("lords", Mode::Tributary), ("capital", Mode::Capitalist), ("councils", Mode::Communal), ("directorate", Mode::Directorate)];

/// Which levers stand at their top: none, one, or all.
#[derive(Clone, Copy, PartialEq)]
enum Held { Usual, One(usize), All }

#[derive(Clone, Copy)]
struct Read { order: usize, held: usize, years: i32, high: i32, run: i32, stood: bool }

fn reign(mut sim: Sim, home: usize, held: Held, years: i32) -> (i32, i32, i32, bool) {
    sim.take_seat(home, FROM + 1);
    let mode = sim.regions[home].mode;
    let (mut n, mut high, mut run, mut longest) = (0, 0, 0, 0);
    for y in FROM + 1..=FROM + years {
        sim.answer(0);
        for (k, d) in levers(mode).iter().enumerate() {
            if held == Held::All || held == Held::One(k) {
                sim.set_lever(k, d.hi);
            }
        }
        sim.step(y);
        let s = sim.seat.as_ref().unwrap();
        if s.over || s.mode() != mode {
            return (n, high, longest, false);
        }
        n += 1;
        if sim.regions[s.region].deprivation >= HIGH {
            high += 1;
            run += 1;
            longest = longest.max(run);
        } else {
            run = 0;
        }
    }
    (n, high, longest, true)
}

fn main() {
    let worlds: u64 = std::env::args().nth(1).and_then(|s| s.parse().ok()).unwrap_or(24);
    let years: i32 = std::env::args().nth(2).and_then(|s| s.parse().ok()).unwrap_or(150);
    let only = std::env::var("ORDER").ok();
    let next = AtomicU64::new(1);
    let reads: Mutex<Vec<Read>> = Mutex::new(vec![]);
    let cores = std::thread::available_parallelism().map(|n| n.get()).unwrap_or(4);
    std::thread::scope(|s| {
        for _ in 0..cores {
            s.spawn(|| loop {
                let seed = next.fetch_add(1, Ordering::Relaxed);
                if seed > worlds {
                    break;
                }
                let mut sim = Sim::new(generate(seed, 24), seed);
                for y in 1..=FROM {
                    sim.step(y);
                }
                for (order, (name, mode)) in ORDERS.iter().enumerate() {
                    if only.as_ref().is_some_and(|o| o != name) {
                        continue;
                    }
                    let seats = (0..sim.regions.len()).filter(|&i| sim.regions[i].mode == *mode && sim.capital_of(sim.regions[i].polity) == i);
                    let Some(home) = seats.max_by(|&a, &b| sim.regions[a].pop.total_cmp(&sim.regions[b].pop)) else { continue };
                    let n = levers(*mode).len();
                    for held in 0..n + 2 {
                        let which = if held == 0 { Held::Usual } else if held <= n { Held::One(held - 1) } else { Held::All };
                        let (years, high, run, stood) = reign(sim.clone(), home, which, years);
                        reads.lock().unwrap().push(Read { order, held, years, high, run, stood });
                    }
                }
            });
        }
    });
    let reads = reads.into_inner().unwrap();
    println!("{worlds} worlds, {years} years from year {FROM}");
    println!("{:<12} {:<16} {:>6} {:>10} {:>12} {:>7} {:>14}", "order", "at the top", "seats", "want>=80", "mean reign", "stood", "10y running");
    for (order, (name, mode)) in ORDERS.iter().enumerate() {
        let defs = levers(*mode);
        for held in 0..defs.len() + 2 {
            let of: Vec<&Read> = reads.iter().filter(|r| r.order == order && r.held == held).collect();
            if of.is_empty() {
                continue;
            }
            let what = if held == 0 { "none (usual)" } else { defs.get(held - 1).map_or("every lever", |d| d.name) };
            let (n, y) = (of.len() as f64, of.iter().map(|r| r.years).sum::<i32>());
            let high: i32 = of.iter().map(|r| r.high).sum();
            println!("{:<12} {:<16} {:>6} {:>9.0}% {:>12.0} {:>7} {:>14}", name, what, of.len(), 100.0 * high as f64 / y.max(1) as f64, y as f64 / n, of.iter().filter(|r| r.stood).count(), of.iter().filter(|r| r.run >= 10).count());
        }
    }
}
