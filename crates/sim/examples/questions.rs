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

/// What one reign was asked, or all the reigns of one order together.
#[derive(Default)]
struct Tally { asked: BTreeMap<String, u32>, again: BTreeMap<String, [u32; 2]>, runs: u32, years: u32, n_asked: u32, reel: f64, calm6: u32, blows: u32, second: u32, war_years: u32 }

impl Tally {
    fn add(&mut self, o: Tally) {
        for (k, n) in o.asked { *self.asked.entry(k).or_default() += n; }
        for (k, n) in o.again { let e = self.again.entry(k).or_default(); e[0] += n[0]; e[1] += n[1]; }
        self.runs += o.runs;
        self.years += o.years;
        self.n_asked += o.n_asked;
        self.reel += o.reel;
        self.calm6 += o.calm6;
        self.blows += o.blows;
        self.second += o.second;
        self.war_years += o.war_years;
    }
}

/// One order's reign in one world.
fn reign(mode: Mode, start: i32, seed: u64, off: bool) -> Tally {
    let mut t = Tally::default();
    let mut sim = Sim::new(generate(seed, 24), seed);
    sim.budget_on = !off;
    for y in 1..=start {
        sim.step(y);
    }
    let Some(home) = (0..sim.regions.len()).filter(|&i| sim.regions[i].mode == mode && sim.polities[sim.regions[i].polity].capital_region == i).max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap()) else { return t };
    sim.take_seat(home, start + 1);
    t.runs += 1;
    let mut last_blow = -99;
    let mut met: BTreeMap<usize, usize> = BTreeMap::new();
    for y in start + 1..=start + 80 {
        let s = sim.seat.as_ref().unwrap();
        if s.over || s.mode() != mode {
            break;
        }
        if let Some(p) = s.pending.clone() {
            if p.answer.is_none() {
                *t.asked.entry(dilemmas()[p.dilemma].id.clone()).or_default() += 1;
                t.n_asked += 1;
                // (`SPREAD=1` answers with each option in turn, so every chain has its chance)
                let d = &dilemmas()[p.dilemma];
                let mut k = if std::env::var("SPREAD").is_ok() { (seed as usize + y as usize) % d.options.len() } else { 0 };
                if !sim.answer(k) { k = d.options.len() - 1; sim.answer(k); }
                if let Some(was) = met.insert(p.dilemma, k) {
                    let e = t.again.entry(d.id.clone()).or_default();
                    e[0] += 1;
                    e[1] += (d.text_after(Some(was)) == d.text) as u32;
                }
            }
        }
        if seed % 3 == 0 && sim.seat.as_ref().unwrap().bill.is_none() {
            if let Some(&(l, _)) = sim.open_laws().iter().find(|&&(l, done)| !done && laws()[l].kind == "reform") {
                sim.propose(l, y);
            }
        }
        sim.push_bill();
        let me = sim.player_polity().unwrap();
        if sim.wars_on.iter().any(|w| w.a.contains(&me) || w.b.contains(&me)) {
            t.war_years += 1;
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
                if e.region.map(|i| sim.regions[i].polity == pol).unwrap_or(false) && matches!(e.kind, K::Revolt | K::Massacre | K::Famine | K::Crisis | K::Transition | K::Secession) {
                    *t.asked.entry(format!("~{:?}", e.kind)).or_default() += 1;
                }
            }
        }
        let s = sim.seat.as_ref().unwrap();
        t.years += 1;
        t.reel += s.reeling;
        t.calm6 += (s.calm >= 6) as u32;
        if s.calm == 0 {
            t.blows += 1;
            if y - last_blow <= 3 {
                t.second += 1;
            }
            last_blow = y;
        }
    }
    t
}

fn main() {
    let worlds: u64 = std::env::args().nth(1).and_then(|s| s.parse().ok()).unwrap_or(24);
    let off = std::env::var("BUDGET").map(|v| v == "off").unwrap_or(false);
    let cores = std::thread::available_parallelism().map(|n| n.get()).unwrap_or(4) as u64;
    let mut asked: BTreeMap<(String, &'static str), u32> = BTreeMap::new();
    // (item 822: how often a question had already been asked in the same reign, and how often it
    // then came back in the words of its first asking)
    let mut again: BTreeMap<(String, &'static str), [u32; 2]> = BTreeMap::new();
    println!("{:<12} {:>5} {:>8} {:>8} {:>8} {:>9} {:>9} {:>10}", "mode", "runs", "asked/10y", "reeling", "calm>=6", "blows/10y", "2nd<=3y", "war years");
    for (mode, start) in [(Mode::Tributary, 0), (Mode::Capitalist, 120), (Mode::Directorate, 160), (Mode::Communal, 160)] {
        let mut all = Tally::default();
        std::thread::scope(|sc| {
            let hs: Vec<_> = (0..cores).map(|c| sc.spawn(move || (1..=worlds).filter(|w| w % cores == c).map(|w| reign(mode, start, w, off)).collect::<Vec<Tally>>())).collect();
            for h in hs { for t in h.join().unwrap() { all.add(t); } }
        });
        let Tally { asked: a, again: g, runs, years, n_asked, reel, calm6, blows, second, war_years } = all;
        asked.extend(a.into_iter().map(|(k, n)| ((k, mode.name()), n)));
        again.extend(g.into_iter().map(|(k, n)| ((k, mode.name()), n)));
        let per10 = |n: u32| 10.0 * n as f64 / years.max(1) as f64;
        println!("{:<12} {:>5} {:>8.2} {:>8.2} {:>7.0}% {:>9.2} {:>8.0}% {:>10}", mode.name(), runs, per10(n_asked), reel / years.max(1) as f64, 100.0 * calm6 as f64 / years.max(1) as f64, per10(blows), 100.0 * second as f64 / blows.max(1) as f64, war_years);
    }
    println!();
    for k in ["~Revolt", "~Massacre", "~Famine", "~Crisis", "~Transition", "~Secession"] {
        let row: Vec<String> = ["tributary", "capitalist", "directorate", "communal"].iter().map(|m| format!("{:>4}", asked.get(&(k.to_string(), *m)).copied().unwrap_or(0))).collect();
        if std::env::var("KINDS").is_ok() {
            println!("{:<20} {}", k, row.join(" "));
        }
    }
    for d in dilemmas() {
        let row: Vec<String> = ["tributary", "capitalist", "directorate", "communal"].iter().map(|m| format!("{:>4}", asked.get(&(d.id.clone(), *m)).copied().unwrap_or(0))).collect();
        println!("{:<20} {}", d.id, row.join(" "));
    }
    println!();
    for m in ["tributary", "capitalist", "directorate", "communal"] {
        let all: u32 = asked.iter().filter(|((id, x), _)| *x == m && !id.starts_with('~')).map(|(_, n)| n).sum();
        let mut rows: Vec<(&String, [u32; 2])> = again.iter().filter(|((_, x), _)| *x == m).map(|((id, _), e)| (id, *e)).collect();
        let (rep, bare) = rows.iter().fold((0, 0), |a, r| (a.0 + r.1[0], a.1 + r.1[1]));
        rows.sort_by_key(|r| std::cmp::Reverse(r.1[1]));
        let list: Vec<String> = rows.iter().filter(|r| r.1[1] > 0).take(8).map(|r| format!("{} {}", r.0, r.1[1])).collect();
        println!("REPEATS {:<12} {:>3.0}% of {} asked, {:>3.0}% in the first words: {}", m, 100.0 * rep as f64 / all.max(1) as f64, all, 100.0 * bare as f64 / all.max(1) as f64, list.join(", "));
    }
}
