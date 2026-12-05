//! Item 377: what a remaking costs the realm doing it, how often it is paid, and how many are
//! finished, in worlds nobody plays. `cargo run --release --example remakes [worlds] [years]`.
//!
//! Prints, by the order of the realm doing the remaking: remakings begun, finished, given up
//! (the province lost or come over by itself); the share of months paid; the cost against what
//! the realm takes in a month (median); and the worlds that keep a commune beside an owning
//! realm at year 160, as the alarm tests need (at least 4 of 12).
use std::collections::BTreeMap;
use strata_sim::history::Sim;
use strata_sim::society::Mode;
use strata_sim::world::generate;

fn owning(m: Mode) -> bool {
    matches!(m, Mode::Tributary | Mode::Capitalist | Mode::Directorate)
}

#[derive(Default)]
struct Row {
    begun: usize,
    done: usize,
    given_up: usize,
    months: usize,
    paid: usize,
    load: Vec<f64>,
    years: Vec<f64>,
    from_communes: usize,
}

fn main() {
    if std::env::args().nth(1).as_deref() == Some("seat") {
        return seats();
    }
    let n: u64 = std::env::args().nth(1).and_then(|x| x.parse().ok()).unwrap_or(12);
    let end: i32 = std::env::args().nth(2).and_then(|x| x.parse().ok()).unwrap_or(200);
    let mut rows: BTreeMap<&'static str, Row> = BTreeMap::new();
    let mut alarm = 0;
    let mut communes = [0usize; 3];
    for seed in 1..=n {
        let mut sim = Sim::new(generate(seed, 24), seed);
        // (region, by, since) -> (mode of the province when begun, months seen)
        let mut open: BTreeMap<(usize, usize, i32), (Mode, usize)> = BTreeMap::new();
        for y in 1..=end {
            for m in 0..12 {
                sim.month(y, m);
                let now: Vec<(usize, usize, i32)> = sim.remakes.iter().map(|r| (r.region, r.by, r.since)).collect();
                for r in &sim.remakes {
                    let key = (r.region, r.by, r.since);
                    let e = open.entry(key).or_insert_with(|| {
                        let mode = sim.polity_mode(r.by);
                        rows.entry(mode.name()).or_default().begun += 1;
                        (sim.regions[r.region].mode, 0)
                    });
                    e.1 += 1;
                    let mode = sim.polity_mode(r.by);
                    let row = rows.entry(mode.name()).or_default();
                    row.months += 1;
                    row.paid += r.paid as usize;
                    let rate = sim.polities[r.by].purse.rate;
                    row.load.push(if rate > 0.0 { sim.remake_cost(r.by) * 4.0 / rate } else { 99.0 });
                }
                // the ones that ended this month
                let gone: Vec<(usize, usize, i32)> = open.keys().filter(|k| !now.contains(k)).cloned().collect();
                for k in gone {
                    let (was, months) = open.remove(&k).unwrap();
                    let (i, p, _) = k;
                    let mode = sim.polity_mode(p);
                    let row = rows.entry(mode.name()).or_default();
                    if sim.regions[i].polity == p && sim.regions[i].mode == mode {
                        row.done += 1;
                        row.years.push(months as f64 / 12.0);
                        if was == Mode::Communal {
                            row.from_communes += 1;
                        }
                    } else {
                        row.given_up += 1;
                    }
                }
            }
            if y == 160 {
                let pair = (0..sim.polities.len()).filter(|&p| sim.polities[p].alive && sim.polity_mode(p) == Mode::Communal).find(|&p| sim.neighbours_of(p).into_iter().any(|q| owning(sim.polity_mode(q)) && sim.living_of(q) > 0.0));
                alarm += pair.is_some() as usize;
            }
            for (k, at) in [80, 160, 200].iter().enumerate() {
                if y == *at {
                    communes[k] += (0..sim.polities.len()).filter(|&p| sim.polities[p].alive && sim.polity_mode(p) == Mode::Communal).count();
                }
            }
        }
    }
    let med = |v: &mut Vec<f64>| -> f64 {
        if v.is_empty() {
            return f64::NAN;
        }
        v.sort_by(|a, b| a.partial_cmp(b).unwrap());
        v[v.len() / 2]
    };
    println!("{:<12} {:>6} {:>6} {:>6} {:>7} {:>9} {:>9} {:>9}", "by", "begun", "done", "lost", "paid%", "cost/inc", "yrs(med)", "communes");
    for (m, r) in rows.iter_mut() {
        let paid = if r.months > 0 { 100.0 * r.paid as f64 / r.months as f64 } else { 0.0 };
        println!("{:<12} {:>6} {:>6} {:>6} {:>6.0}% {:>9.2} {:>9.1} {:>9}", m, r.begun, r.done, r.given_up, paid, med(&mut r.load), med(&mut r.years), r.from_communes);
    }
    let mut all: Vec<f64> = rows.values().flat_map(|r| r.years.iter().cloned()).collect();
    println!("median years to remake, every realm: {:.1}", med(&mut all));
    println!("worlds with a commune beside an owning realm at 160: {} of {}", alarm, n);
    println!("communes alive (summed over worlds) at 80/160/200: {:?}", communes);
}

/// `remakes seat`: what a seat takes in a year in its first years, by its order and the year it
/// is taken, against what a remaking costs it a year (`Sim::remake_cost` x 48).
#[allow(dead_code)]
pub fn seats() {
    let mut by: BTreeMap<(&'static str, i32), Vec<(f64, f64, f64, f64)>> = BTreeMap::new();
    for seed in 1..=16u64 {
        for at in [40, 80, 120, 160] {
            let mut sim = Sim::new(generate(seed, 24), seed);
            for y in 1..=at {
                sim.step(y);
            }
            // every living realm's capital, one seat at a time
            for p in 0..sim.polities.len() {
                if !sim.polities[p].alive || sim.polity_mode(p) == Mode::Collapsed {
                    continue;
                }
                let mut s = sim.clone();
                let bot = (s.polities[p].purse.rate * 12.0, s.polities[p].purse.treasury);
                s.take_seat(s.polities[p].capital_region, at + 1);
                let inherited = s.remakes.iter().filter(|r| r.by == p).count();
                s.remakes.retain(|r| r.by != p);
                s.step(at + 1);
                s.step(at + 2);
                let Some(seat) = s.seat.as_ref() else { continue };
                let _ = inherited;
                let cost = s.player_polity().map(|me| s.remake_cost(me) * 48.0).unwrap_or(f64::NAN);
                by.entry((sim.polity_mode(p).name(), at)).or_default().push((seat.rate * 12.0, bot.0, bot.1, cost));
            }
        }
    }
    println!("{:<12} {:>4} {:>4} {:>10} {:>10} {:>10} {:>10} {:>10}", "order", "year", "n", "seat/yr", "seat p25", "bot/yr", "bot purse", "remake/yr");
    for ((m, at), v) in by.iter_mut() {
        let mut a: Vec<f64> = v.iter().map(|x| x.0).collect();
        let mut b: Vec<f64> = v.iter().map(|x| x.1).collect();
        let mut c: Vec<f64> = v.iter().map(|x| x.2).collect();
        let mut d: Vec<f64> = v.iter().map(|x| x.3).collect();
        for x in [&mut a, &mut b, &mut c, &mut d] {
            x.sort_by(|p, q| p.partial_cmp(q).unwrap());
        }
        println!("{:<12} {:>4} {:>4} {:>10.0} {:>10.0} {:>10.0} {:>10.0} {:>10.1}", m, at, v.len(), a[a.len() / 2], a[a.len() / 4], b[b.len() / 2], c[c.len() / 2], d[d.len() / 2]);
    }
}
