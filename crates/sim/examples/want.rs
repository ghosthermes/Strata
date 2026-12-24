//! Want that stands high for decades with nothing coming of it (items 546 and 1005, diagnostic).
//! `cargo run --release --example want [worlds] [years]`
//! A ruler who only answers questions takes the Directorate's most peopled seat at year 160. The
//! same worlds are read unplayed beside it. A spell is a run of years in which a region's want stands at
//! 0.8 or over under one order. For each order: the share of region-years in want that high, how
//! long the spells last, and what the longest (20 years and over) are made of. Then by the decade:
//! how many stood that high in seven years of ten, how far want moves from one year to the next,
//! and what it reads for a given income (in brackets, the share of region-years at that income).
use strata_sim::history::Sim;
use strata_sim::society::{EventKind, Mode};
use strata_sim::world::generate;

const HIGH: f64 = 0.8;
const LONG: usize = 20;
const MODES: [Mode; 5] = [Mode::Tributary, Mode::Capitalist, Mode::Communal, Mode::Directorate, Mode::Collapsed];

/// One region-year inside a spell.
#[derive(Clone, Copy)]
struct Year { unrest: f64, line: f64, income: f64, spread: f64, goods: f64, strain: f64, repression: f64, blow: bool, starving: f64 }

#[derive(Default)]
struct Tally { years: usize, high: usize, spells: Vec<Vec<Year>>, decades: usize, bad: usize, swing: f64, bins: [(usize, f64); 6] }

fn read(sim: &Sim, i: usize, blow: bool) -> Option<(f64, Year)> {
    let r = &sim.regions[i];
    // (no one is exploited in an order of warbands: everyone but the captains is read)
    let e = r.exploited().unwrap_or_else(|| (0..r.classes.len()).max_by(|&a, &b| r.classes[a].share.total_cmp(&r.classes[b].share)).unwrap_or(0));
    let c = r.classes.get(e)?;
    Some((r.deprivation, Year { unrest: r.unrest, line: r.enough(), income: c.income, spread: r.why_hunger[0], goods: r.why_hunger[1], strain: r.tension, repression: r.repression(), blow, starving: c.below(0.72) }))
}

fn run(seed: u64, years: i32, played: bool) -> (Vec<Tally>, Vec<String>) {
    let mut sim = Sim::new(generate(seed, 24), seed);
    for y in 1..=160 {
        sim.step(y);
    }
    let home = (0..sim.regions.len()).filter(|&i| sim.regions[i].mode == Mode::Directorate && sim.polities[sim.regions[i].polity].capital_region == i).max_by(|&a, &b| sim.regions[a].pop.total_cmp(&sim.regions[b].pop));
    if played {
        let Some(h) = home else { return (vec![], vec![]) };
        sim.take_seat(h, 161);
    }
    let mut out: Vec<Tally> = MODES.iter().map(|_| Tally::default()).collect();
    let n = sim.regions.len();
    let mut open: Vec<(Option<Mode>, Vec<Year>)> = vec![(None, vec![]); n];
    // each region's last ten readings of want under one order, and the last one
    let mut ten: Vec<(Option<Mode>, Vec<f64>)> = vec![(None, vec![]); n];
    let mut log = vec![];
    for y in 161..=160 + years {
        if played {
            if sim.seat.as_ref().unwrap().over {
                break;
            }
            sim.answer(0);
            // `LEVERS=1`: every lever kept at its hardest setting (0 the softest)
            if let Some(f) = std::env::var("LEVERS").ok().and_then(|x| x.parse::<f64>().ok()) {
                let m = sim.seat.as_ref().unwrap().mode();
                for (k, d) in strata_sim::player::levers(m).iter().enumerate() {
                    sim.set_lever(k, d.lo + (d.hi - d.lo) * f);
                }
            }
        }
        let was = sim.events.len();
        sim.step(y);
        let me = sim.player_polity();
        for i in 0..n {
            let r = &sim.regions[i];
            // played: only the ruler's own land counts
            if played && Some(r.polity) != me {
                close(&mut out, &mut open[i]);
                continue;
            }
            let blow = sim.events[was..].iter().any(|e| e.region == Some(i) && matches!(e.kind, EventKind::Crisis | EventKind::Revolt | EventKind::Massacre | EventKind::Famine | EventKind::Transition | EventKind::Secession));
            let m = r.mode;
            let Some((want, yr)) = read(&sim, i, blow) else { close(&mut out, &mut open[i]); continue };
            let t = &mut out[m.index()];
            t.years += 1;
            if ten[i].0 != Some(m) {
                ten[i] = (Some(m), vec![]);
            }
            if let Some(last) = ten[i].1.last() {
                t.swing += (want - last).abs();
            }
            ten[i].1.push(want);
            if ten[i].1.len() == 10 {
                t.decades += 1;
                t.bad += (ten[i].1.iter().filter(|w| **w >= HIGH).count() >= 7) as usize;
                ten[i].1.clear();
            }
            let k = (((yr.income / yr.line - 0.7) / 0.15).floor().clamp(0.0, 5.0)) as usize;
            t.bins[k].0 += 1;
            t.bins[k].1 += want;
            if open[i].0 != Some(m) {
                close(&mut out, &mut open[i]);
                open[i].0 = Some(m);
            }
            if want >= HIGH {
                out[m.index()].high += 1;
                open[i].1.push(yr);
            } else {
                close(&mut out, &mut open[i]);
            }
        }
        if played && (y - 160) % 25 == 0 {
            if let Some(s) = sim.seat.as_ref() {
                let r = &sim.regions[s.region];
                log.push(format!("{} want {:.0}% unrest {:.0}%", r.mode.name(), 100.0 * r.deprivation, 100.0 * r.unrest));
            }
        }
    }
    for o in open.iter_mut() {
        close(&mut out, o);
    }
    (out, log)
}

fn close(out: &mut [Tally], o: &mut (Option<Mode>, Vec<Year>)) {
    if let (Some(m), false) = (o.0, o.1.is_empty()) {
        out[m.index()].spells.push(std::mem::take(&mut o.1));
    }
}

fn med(mut v: Vec<f64>) -> f64 {
    v.sort_by(|a, b| a.total_cmp(b));
    if v.is_empty() { 0.0 } else { v[v.len() / 2] }
}

fn main() {
    let worlds: u64 = std::env::args().nth(1).and_then(|s| s.parse().ok()).unwrap_or(8);
    let years: i32 = std::env::args().nth(2).and_then(|s| s.parse().ok()).unwrap_or(150);
    // `PLAYED=only` leaves the unplayed worlds out
    let both = std::env::var("PLAYED").map(|x| x != "only").unwrap_or(true);
    for played in [true, false].into_iter().take(1 + both as usize) {
        let runs: Vec<(u64, Vec<Tally>, Vec<String>)> = std::thread::scope(|s| {
            let hs: Vec<_> = (0..4u64).map(|t| s.spawn(move || (1..=worlds).filter(|x| x % 4 == t).map(|seed| { let (a, b) = run(seed, years, played); (seed, a, b) }).collect::<Vec<_>>())).collect();
            hs.into_iter().flat_map(|h| h.join().unwrap()).collect()
        });
        println!("\n{}", if played { "THE PLAYER'S LAND (Directorate seat from year 160, questions answered, nothing else done)" } else { "EVERY REGION, UNPLAYED" });
        println!("{:<12} {:>7} {:>9} {:>8} {:>8} {:>8} | spells of {}+ years, median year: {:>5} {:>6} {:>5} {:>6} {:>6} {:>6} {:>6} {:>6} {:>9}", "order", "years", "want>=80", "spells", "longest", "20y+", LONG, "want", "goods", "line", "income", "unrest", "strain", "force", "starve", "blows/10y");
        for m in MODES {
            let of: Vec<&Tally> = runs.iter().filter_map(|r| r.1.get(m.index())).collect();
            let (n, high) = (of.iter().map(|t| t.years).sum::<usize>(), of.iter().map(|t| t.high).sum::<usize>());
            let spells: Vec<&Vec<Year>> = of.iter().flat_map(|t| t.spells.iter()).collect();
            let long: Vec<&Year> = spells.iter().filter(|s| s.len() >= LONG).flat_map(|s| s.iter()).collect();
            let f = |g: fn(&Year) -> f64| med(long.iter().map(|y| g(y)).collect());
            println!("{:<12} {:>7} {:>8.1}% {:>8} {:>8} {:>7.1}% | {:>35} {:>4.0}% {:>5.0}% {:>5.2} {:>6.2} {:>5.0}% {:>6.2} {:>6.2} {:>5.0}% {:>9.2}", m.name(), n, 100.0 * high as f64 / n.max(1) as f64, spells.len(), spells.iter().map(|s| s.len()).max().unwrap_or(0), 100.0 * long.len() as f64 / n.max(1) as f64, "", 100.0 * f(|y| y.spread), 100.0 * f(|y| y.goods), f(|y| y.line), f(|y| y.income), 100.0 * f(|y| y.unrest), f(|y| y.strain), f(|y| y.repression), 100.0 * f(|y| y.starving), 10.0 * long.iter().filter(|y| y.blow).count() as f64 / long.len().max(1) as f64);
        }
        println!("\n{:<12} {:>9} {:>14} {:>12} | mean want by the producers' income over the line: under 0.85, to 1.0, to 1.15, to 1.3, to 1.45, over", "order", "decades", "7 in 10 high", "swing a year");
        for m in MODES {
            let of: Vec<&Tally> = runs.iter().filter_map(|r| r.1.get(m.index())).collect();
            let (n, d, b, w) = of.iter().fold((0, 0, 0, 0.0), |a, t| (a.0 + t.years, a.1 + t.decades, a.2 + t.bad, a.3 + t.swing));
            let bins: Vec<String> = (0..6).map(|k| { let (c, x) = of.iter().fold((0, 0.0), |a, t| (a.0 + t.bins[k].0, a.1 + t.bins[k].1)); format!("{:.0}% ({:.0}%)", 100.0 * x / c.max(1) as f64, 100.0 * c as f64 / n.max(1) as f64) }).collect();
            println!("{:<12} {:>9} {:>13.1}% {:>11.0} pt | {}", m.name(), d, 100.0 * b as f64 / d.max(1) as f64, 100.0 * w / n.max(1) as f64, bins.join("  "));
        }
        for (seed, _, log) in runs.iter().filter(|r| !r.2.is_empty()) {
            println!("  world {seed}, every 25 years at the seat: {}", log.join(" | "));
        }
    }
}
