//! How often one question comes back under one ruler (item 1004, diagnostic).
//! `cargo run --release --example repeats [worlds] [directorate|capitalist|tributary|communal]`
//! A ruler who does nothing but answer sits for 100 years from the order's usual start, once
//! answering each question with its first option and once with its second. A question is counted
//! when its card is shown (`asked`) and when a standing answer settles it unseen (`stood`).
use std::collections::BTreeMap;
use strata_sim::dilemmas::dilemmas;
use strata_sim::history::Sim;
use strata_sim::society::Mode;
use strata_sim::world::generate;

fn main() {
    let worlds: u64 = std::env::args().nth(1).and_then(|s| s.parse().ok()).unwrap_or(16);
    let (mode, start) = match std::env::args().nth(2).as_deref() {
        Some("tributary") => (Mode::Tributary, 0),
        Some("capitalist") => (Mode::Capitalist, 120),
        Some("communal") => (Mode::Communal, 160),
        _ => (Mode::Directorate, 160),
    };
    // `STAND=0`: the player who chose "always ask"
    let stand: i32 = std::env::var("STAND").ok().and_then(|x| x.parse().ok()).unwrap_or(strata_sim::dilemmas::STANDS);
    let runs: Vec<(i32, BTreeMap<usize, (u32, u32)>)> = std::thread::scope(|s| {
        let hs: Vec<_> = (0..4u64)
            .map(|t| {
                s.spawn(move || {
                    let mut out = vec![];
                    for seed in (1..=worlds).filter(|x| x % 4 == t) {
                        let mut base = Sim::new(generate(seed, 24), seed);
                        for y in 1..=start {
                            base.step(y);
                        }
                        let Some(home) = (0..base.regions.len()).filter(|&i| base.regions[i].mode == mode && base.polities[base.regions[i].polity].capital_region == i).max_by(|&a, &b| base.regions[a].pop.total_cmp(&base.regions[b].pop)) else { continue };
                        for k in 0..2 {
                            let mut sim = base.clone();
                            sim.take_seat(home, start + 1);
                            sim.seat.as_mut().unwrap().stand_years = stand;
                            let (mut n, mut years) = (BTreeMap::<usize, (u32, u32)>::new(), 0);
                            for y in start + 1..=start + 100 {
                                let s = sim.seat.as_ref().unwrap();
                                if s.over || s.mode() != mode {
                                    break;
                                }
                                if let Some(p) = s.pending.clone().filter(|p| p.answer.is_none()) {
                                    n.entry(p.dilemma).or_default().0 += 1;
                                    if !sim.answer(k) {
                                        sim.answer(dilemmas()[p.dilemma].options.len() - 1);
                                    }
                                }
                                let was = sim.events.len();
                                sim.step(y);
                                for e in &sim.events[was..] {
                                    if e.text.contains(" again. Your answer stands: ") {
                                        if let Some(d) = dilemmas().iter().position(|d| e.text.contains(&format!(": {} again. ", d.title))) {
                                            n.entry(d).or_default().1 += 1;
                                        }
                                    }
                                }
                                years += 1;
                            }
                            out.push((years, n));
                        }
                    }
                    out
                })
            })
            .collect();
        hs.into_iter().flat_map(|h| h.join().unwrap()).collect()
    });
    let years: i32 = runs.iter().map(|r| r.0).sum();
    println!("{}: {} reigns, {} years, {:.1} years a reign", mode.name(), runs.len(), years, years as f64 / runs.len().max(1) as f64);
    println!("{:<34} {:>7} {:>7} {:>9} {:>9}", "question", "asked", "stood", "per 100y", "most in 1");
    let mut rows: Vec<(usize, u32, u32, u32)> = (0..dilemmas().len()).map(|d| { let of = |r: &(i32, BTreeMap<usize, (u32, u32)>)| r.1.get(&d).copied().unwrap_or((0, 0)); (d, runs.iter().map(|r| of(r).0).sum(), runs.iter().map(|r| of(r).1).sum(), runs.iter().map(|r| of(r).0).max().unwrap_or(0)) }).filter(|r| r.1 + r.2 > 0).collect();
    rows.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
    for (d, asked, stood, most) in &rows {
        println!("{:<34} {:>7} {:>7} {:>9.2} {:>9}", dilemmas()[*d].title, asked, stood, 100.0 * *asked as f64 / years.max(1) as f64, most);
    }
    let all: u32 = rows.iter().map(|r| r.1).sum();
    let back: u32 = runs.iter().flat_map(|r| r.1.values()).map(|x| x.0.saturating_sub(1)).sum();
    println!("asked {:.1} a century, {:.0}% of them a question already asked in that reign", 100.0 * all as f64 / years.max(1) as f64, 100.0 * back as f64 / all.max(1) as f64);
}
