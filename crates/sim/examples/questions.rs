//! Which questions actually come up, how often, and how blows are spaced (diagnostic).
//! `cargo run --release --example questions [worlds]`; `BUDGET=off` switches the trouble budget off.
//! A crude ruler plays 80 years from each order's usual start: answers with the first option,
//! makes war on a weaker neighbour in odd worlds, and keeps a reform bill on the table in every third.
use std::collections::BTreeMap;
use strata_sim::dilemmas::dilemmas;
use strata_sim::history::Sim;
use strata_sim::laws::laws;
use strata_sim::society::Mode;
use strata_sim::world::generate;

fn main() {
    let worlds: u64 = std::env::args()
        .nth(1)
        .and_then(|s| s.parse().ok())
        .unwrap_or(24);
    let off = std::env::var("BUDGET").map(|v| v == "off").unwrap_or(false);
    let mut asked: BTreeMap<(String, &'static str), u32> = BTreeMap::new();
    println!(
        "{:<12} {:>5} {:>8} {:>8} {:>8} {:>9} {:>9} {:>10}",
        "mode", "runs", "asked/10y", "reeling", "calm>=6", "blows/10y", "2nd<=3y", "war years"
    );
    for (mode, start) in [
        (Mode::Tributary, 0),
        (Mode::Capitalist, 120),
        (Mode::Directorate, 160),
        (Mode::Communal, 160),
    ] {
        let (
            mut runs,
            mut years,
            mut n_asked,
            mut reel,
            mut calm6,
            mut blows,
            mut second,
            mut war_years,
        ) = (0u32, 0u32, 0u32, 0.0, 0u32, 0u32, 0u32, 0u32);
        for seed in 1..=worlds {
            let mut sim = Sim::new(generate(seed, 24), seed);
            sim.budget_on = !off;
            for y in 1..=start {
                sim.step(y);
            }
            let Some(home) = (0..sim.regions.len())
                .filter(|&i| {
                    sim.regions[i].mode == mode
                        && sim.polities[sim.regions[i].polity].capital_region == i
                })
                .max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap())
            else {
                continue;
            };
            sim.take_seat(home, start + 1);
            runs += 1;
            let mut last_blow = -99;
            for y in start + 1..=start + 80 {
                let s = sim.seat.as_ref().unwrap();
                if s.over || s.mode() != mode {
                    break;
                }
                if let Some(p) = s.pending.clone() {
                    if p.answer.is_none() {
                        *asked
                            .entry((dilemmas()[p.dilemma].id.clone(), mode.name()))
                            .or_default() += 1;
                        n_asked += 1;
                        sim.answer(0);
                    }
                }
                if seed % 3 == 0 && sim.seat.as_ref().unwrap().bill.is_none() {
                    if let Some(&(l, _)) = sim
                        .open_laws()
                        .iter()
                        .find(|&&(l, done)| !done && laws()[l].kind == "reform")
                    {
                        sim.propose(l, y);
                    }
                }
                sim.push_bill();
                let me = sim.player_polity().unwrap();
                if sim
                    .wars_on
                    .iter()
                    .any(|w| w.a.contains(&me) || w.b.contains(&me))
                {
                    war_years += 1;
                } else if seed % 2 == 1 {
                    let mine = sim.military(me);
                    for t in sim.neighbours_of(me) {
                        if sim.military(t) < 0.9 * mine && sim.player_declare(t, y) {
                            break;
                        }
                    }
                }
                let ev0 = sim.events.len();
                let pol = sim.regions[sim.seat.as_ref().unwrap().region].polity;
                sim.step(y);
                if std::env::var("KINDS").is_ok() {
                    use strata_sim::society::EventKind as K;
                    for e in &sim.events[ev0..] {
                        if e.region
                            .map(|i| sim.regions[i].polity == pol)
                            .unwrap_or(false)
                            && matches!(
                                e.kind,
                                K::Revolt
                                    | K::Massacre
                                    | K::Famine
                                    | K::Crisis
                                    | K::Transition
                                    | K::Secession
                            )
                        {
                            *asked
                                .entry((format!("~{:?}", e.kind), mode.name()))
                                .or_default() += 1;
                        }
                    }
                }
                let s = sim.seat.as_ref().unwrap();
                years += 1;
                reel += s.reeling;
                calm6 += (s.calm >= 6) as u32;
                if s.calm == 0 {
                    blows += 1;
                    if y - last_blow <= 3 {
                        second += 1;
                    }
                    last_blow = y;
                }
            }
        }
        let per10 = |n: u32| 10.0 * n as f64 / years.max(1) as f64;
        println!(
            "{:<12} {:>5} {:>8.2} {:>8.2} {:>7.0}% {:>9.2} {:>8.0}% {:>10}",
            mode.name(),
            runs,
            per10(n_asked),
            reel / years.max(1) as f64,
            100.0 * calm6 as f64 / years.max(1) as f64,
            per10(blows),
            100.0 * second as f64 / blows.max(1) as f64,
            war_years
        );
    }
    println!();
    for k in [
        "~Revolt",
        "~Massacre",
        "~Famine",
        "~Crisis",
        "~Transition",
        "~Secession",
    ] {
        let row: Vec<String> = ["tributary", "capitalist", "directorate", "communal"]
            .iter()
            .map(|m| {
                format!(
                    "{:>4}",
                    asked.get(&(k.to_string(), *m)).copied().unwrap_or(0)
                )
            })
            .collect();
        if std::env::var("KINDS").is_ok() {
            println!("{:<20} {}", k, row.join(" "));
        }
    }
    for d in dilemmas() {
        let row: Vec<String> = ["tributary", "capitalist", "directorate", "communal"]
            .iter()
            .map(|m| {
                format!(
                    "{:>4}",
                    asked.get(&(d.id.clone(), *m)).copied().unwrap_or(0)
                )
            })
            .collect();
        println!("{:<20} {}", d.id, row.join(" "));
    }
}
