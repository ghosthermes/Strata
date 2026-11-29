//! Does it bite? A check on the game, separate from balance.
//!
//! Thesis: a lever, an act, a building or an answer is a feature once it is in the panel.
//! Counter: a button that changes nothing the player can see is a decoration, and a game
//! made of decorations plays itself. That is the commonest way a generated game goes flat.
//! Synthesis: every option the player has must move some outcome of the world by a tenth
//! or more against leaving it alone, on average over eight worlds and sixty years, and by
//! clearly more than the noise the worlds show when nothing meaningful is changed. Money
//! spent does not count as an outcome: an option that only costs has no teeth.
//!
//! Levers, stances, acts, works and answers to causes are things a ruler keeps doing, so
//! they are played for the whole sixty years. A decision or an answer to a dilemma is one
//! moment, so it is measured as a fork: the world is copied at the moment of choice, one
//! copy takes the option and the other lets it pass, and the two are compared over the
//! next five years in the place the choice was about.
//!
//! This says nothing about whether an option is too strong or too weak. That is balance.

use crate::acts::ACTS;
use crate::causes::Face;
use crate::dilemmas::dilemmas;
use crate::history::Sim;
use crate::player::{decisions, levers};
use crate::society::Mode;
use crate::works::{DEFS, KINDS};
use crate::world::generate;

pub const WORLDS: [u64; 8] = [1, 2, 3, 4, 5, 6, 7, 8];
pub const YEARS: i32 = 60;
/// An option bites if some outcome moves by this share of its idle value.
pub const BITE: f64 = 0.10;

pub const OUTCOMES: [&str; 10] = ["unrest", "hunger", "people", "tools", "regions", "reigns", "line", "organisation", "strikes and risings", "the rulers' grip"];
/// The least each outcome's idle value is taken to be, so a change from nothing is not infinite.
const FLOOR: [f64; 10] = [0.03, 0.03, 1.0, 0.2, 0.5, 0.5, 1e-6, 0.03, 3.0, 0.03];

#[derive(Clone, Debug, PartialEq)]
pub enum Opt {
    Idle,
    /// Pays for nothing: so much a year leaves the treasury and nothing else happens. Money
    /// spent changes what the realm can afford later, and that alone sends a world down
    /// another path. How far the outcomes move under it is what an option has to beat.
    Placebo(u8),
    Lever(usize, bool),
    Stance(u8),
    Priority(usize),
    Act(usize),
    Work(usize),
    Decision(usize),
    Dilemma(usize, usize),
    Cause(usize),
    Sponsor,
}

#[derive(Clone, Debug)]
pub struct Row {
    pub name: String,
    pub mode: Mode,
    /// How many times the option was actually used, over all worlds.
    pub uses: u32,
    pub worlds: usize,
    /// The outcome that moved most, and by what share of its idle value.
    pub best: usize,
    pub moved: f64,
    /// How far the same outcome moved under the placebo.
    pub noise: f64,
    pub bites: bool,
    /// The outcome that moved was how clearly the exploited see their position.
    pub clarity: bool,
}

fn start_of(mode: Mode) -> i32 {
    match mode {
        Mode::Tributary => 20,
        Mode::Capitalist => 120,
        _ => 160,
    }
}

fn seat_for(sim: &Sim, mode: Mode) -> Option<usize> {
    (0..sim.regions.len())
        .filter(|&i| sim.regions[i].mode == mode && sim.polities[sim.regions[i].polity].capital_region == i)
        .max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap().then(b.cmp(&a)))
}

/// Play one world for sixty years doing one thing as often as the game allows, and nothing else.
fn play(base: &Sim, home: usize, start: i32, opt: &Opt) -> ([f64; 10], u32) {
    let mut sim = base.clone();
    sim.take_seat(home, start + 1);
    if let Some(s) = sim.seat.as_mut() {
        s.stand_years = 0;
    }

    let (mut uses, mut acc, mut n) = (0u32, [0.0f64; 10], 0.0);
    for y in start + 1..=start + YEARS {
        for m in 0..12 {
            let now = y * 12 + m as i32;
            if sim.seat.as_ref().map(|s| s.over).unwrap_or(true) {
                break;
            }
            let mode = sim.seat.as_ref().unwrap().mode();
            let home = sim.seat.as_ref().unwrap().region;
            if m == 0 {
                // a pending dilemma: the tested answer where it is the tested dilemma, otherwise let it pass
                if let Some(p) = sim.seat.as_ref().unwrap().pending.clone() {
                    if p.answer.is_none() {
                        let last = dilemmas()[p.dilemma].options.len() - 1;
                        match opt {
                            Opt::Dilemma(d, k) if *d == p.dilemma => {
                                if sim.answer(*k) {
                                    uses += 1;
                                } else {
                                    sim.answer(last);
                                }
                            }
                            _ => {
                                sim.answer(last);
                            }
                        }
                    }
                }
                match opt {
                    Opt::Placebo(k) => {
                        let s = sim.seat.as_mut().unwrap();
                        s.treasury = (s.treasury - 20.0 * *k as f64).max(0.0);
                    }
                    Opt::Lever(k, hi) => {
                        let defs = levers(mode);
                        if let Some(d) = defs.get(*k) {
                            sim.set_lever(*k, if *hi { d.hi } else { d.lo });
                            uses += 1;
                        }
                    }
                    Opt::Stance(n) => {
                        sim.seat.as_mut().unwrap().trade_stance = *n;
                        uses += 1;
                    }
                    Opt::Priority(g) => {
                        sim.seat.as_mut().unwrap().priority = Some(*g);
                        uses += 1;
                    }
                    Opt::Decision(d) => {
                        if sim.decide(*d, y) {
                            uses += 1;
                        }
                    }
                    _ => {}
                }
            }
            match opt {
                Opt::Act(k) => {
                    if sim.act_wait(*k, home, now) == 0 && sim.act(*k, home, now) {
                        uses += 1;
                    }
                }
                Opt::Work(k) => {
                    // wherever in the realm it can be built: a port wants a coast
                    for i in sim.realm() {
                        if sim.build(*k, i) {
                            uses += 1;
                            break;
                        }
                    }
                }
                Opt::Cause(what) => {
                    let ids: Vec<u32> = sim.causes.iter().filter(|c| sim.ruled(c.region) && (*what != 1 || (c.leader.is_some() && c.face != Face::Zealot))).map(|c| c.id).collect();
                    for id in ids {
                        if sim.answer_cause(id, *what, y, now) {
                            uses += 1;
                        }
                    }
                }
                Opt::Sponsor => {
                    if let Some(me) = sim.player_polity() {
                        let ns = sim.neighbours_of(me);
                        let ids: Vec<u32> = sim.causes.iter().filter(|c| c.backer.is_none() && ns.contains(&sim.regions[c.region].polity)).map(|c| c.id).collect();
                        for id in ids {
                            if sim.sponsor_cause(id, y) {
                                uses += 1;
                            }
                        }
                    }
                }
                _ => {}
            }
            sim.month(y, m);
            // what the realm is like this month
            let realm = sim.realm();
            if !realm.is_empty() {
                let k = realm.len() as f64;
                acc[0] += realm.iter().map(|&i| sim.regions[i].unrest).sum::<f64>() / k;
                acc[1] += realm.iter().map(|&i| sim.regions[i].deprivation).sum::<f64>() / k;
                acc[7] += realm.iter().map(|&i| sim.regions[i].exploited().map(|e| sim.regions[i].classes[e].org).unwrap_or(0.0)).sum::<f64>() / k;
                acc[8] += sim.causes.iter().filter(|c| c.rung >= 1 && realm.contains(&c.region)).count() as f64;
                acc[9] += realm.iter().map(|&i| sim.regions[i].ruling().map(|e| sim.regions[i].classes[e].org).unwrap_or(0.0)).sum::<f64>() / k;
                n += 1.0;
            }
        }
    }
    let realm = sim.realm();
    let pop: f64 = realm.iter().map(|&i| sim.regions[i].pop).sum();
    let me = sim.player_polity();
    let s = sim.seat.as_ref().unwrap();
    let n = f64::max(n, 1.0);
    let out = [
        acc[0] / n,
        acc[1] / n,
        pop,
        if pop > 0.0 { realm.iter().map(|&i| sim.regions[i].tools * sim.regions[i].pop).sum::<f64>() / pop } else { 0.0 },
        me.map(|p| sim.regions.iter().filter(|r| r.polity == p).count() as f64).unwrap_or(0.0),
        s.reigns.len() as f64,
        s.reigns.first().map(|r| r.peak).unwrap_or(0.0),
        acc[7] / n,
        acc[8],
        acc[9] / n,
    ];
    (out, uses)
}

pub const WINDOW: [&str; 7] = ["unrest", "hunger", "people", "tools", "organisation", "clarity", "the rulers' grip"];
const WFLOOR: [f64; 7] = [0.03, 0.03, 1.0, 0.2, 0.03, 0.03, 0.03];
const FORK_YEARS: i32 = 5;

/// Five years on from a moment of choice: what the regions `at` are like, averaged over the months.
fn fork(from: &Sim, year: i32, at: &[usize], choose: &dyn Fn(&mut Sim)) -> [f64; 7] {
    let mut sim = from.clone();
    choose(&mut sim);
    let (mut acc, mut n) = ([0.0f64; 7], 0.0);
    for y in year..year + FORK_YEARS {
        for m in 0..12 {
            if m == 0 && y > year {
                // later dilemmas are let pass in both copies
                if let Some(p) = sim.seat.as_ref().and_then(|s| s.pending.clone()) {
                    if p.answer.is_none() {
                        sim.answer(dilemmas()[p.dilemma].options.len() - 1);
                    }
                }
            }
            sim.month(y, m);
            let k = at.len().max(1) as f64;
            for &i in at {
                let r = &sim.regions[i];
                let ex = r.exploited();
                acc[0] += r.unrest / k;
                acc[1] += r.deprivation / k;
                acc[2] += r.pop / k;
                acc[3] += r.tools / k;
                acc[4] += ex.map(|e| r.classes[e].org).unwrap_or(0.0) / k;
                acc[5] += ex.map(|e| r.classes[e].clarity).unwrap_or(0.0) / k;
                acc[6] += r.ruling().map(|e| r.classes[e].org).unwrap_or(0.0) / k;
            }
            n += 1.0;
        }
    }
    acc.map(|v| v / n)
}

/// Decisions and dilemma answers, measured as forks along one idle game in each world.
fn forks(bases: &[(Sim, usize)], start: i32, mode: Mode, opts: &[(String, Mode, Opt)]) -> Vec<Row> {
    let mine: Vec<&(String, Mode, Opt)> = opts.iter().filter(|o| o.1 == mode && matches!(o.2, Opt::Decision(_) | Opt::Dilemma(..))).collect();
    // per option: summed outcomes with and without, and how many forks
    let mut sums: Vec<([f64; 7], [f64; 7], u32)> = vec![([0.0; 7], [0.0; 7], 0); mine.len()];
    for (base, home) in bases {
        let mut sim = base.clone();
        sim.take_seat(*home, start + 1);
        if let Some(s) = sim.seat.as_mut() {
            s.stand_years = 0;
        }
        for y in start + 1..=start + YEARS {
            if sim.seat.as_ref().map(|s| s.over || s.mode() != mode).unwrap_or(true) {
                break;
            }
            let realm = sim.realm();
            let pending = sim.seat.as_ref().and_then(|s| s.pending.clone()).filter(|p| p.answer.is_none());
            for (n, (_, _, opt)) in mine.iter().enumerate() {
                match opt {
                    Opt::Dilemma(d, k) => {
                        let Some(p) = pending.as_ref().filter(|p| p.dilemma == *d) else { continue };
                        let last = dilemmas()[*d].options.len() - 1;
                        let mut took = false;
                        {
                            let mut probe = sim.clone();
                            took = probe.answer(*k) || took;
                        }
                        if !took {
                            // cannot be afforded here: give the fork the money, the question is what the answer does
                            let cost = dilemmas()[*d].options[*k].cost;
                            let with = fork(&sim, y, &[p.region], &|s: &mut Sim| { if let Some(seat) = s.seat.as_mut() { seat.treasury += cost.max(0.0); } s.answer(*k); });
                            let without = fork(&sim, y, &[p.region], &|s: &mut Sim| { if let Some(seat) = s.seat.as_mut() { seat.treasury += cost.max(0.0); } s.answer(last); });
                            for j in 0..7 { sums[n].0[j] += with[j]; sums[n].1[j] += without[j]; }
                        } else {
                            let with = fork(&sim, y, &[p.region], &|s: &mut Sim| { s.answer(*k); });
                            let without = fork(&sim, y, &[p.region], &|s: &mut Sim| { s.answer(last); });
                            for j in 0..7 { sums[n].0[j] += with[j]; sums[n].1[j] += without[j]; }
                        }
                        sums[n].2 += 1;
                    }
                    Opt::Decision(d) => {
                        // tried once a decade, with the money to pay for it
                        if (y - start) % 10 != 1 || realm.is_empty() {
                            continue;
                        }
                        let cost = decisions()[*d].cost;
                        let with = fork(&sim, y, &realm, &|s: &mut Sim| { if let Some(seat) = s.seat.as_mut() { seat.treasury += cost; } s.decide(*d, y); });
                        let without = fork(&sim, y, &realm, &|s: &mut Sim| { if let Some(seat) = s.seat.as_mut() { seat.treasury += cost; } });
                        for j in 0..7 { sums[n].0[j] += with[j]; sums[n].1[j] += without[j]; }
                        sums[n].2 += 1;
                    }
                    _ => {}
                }
            }
            if pending.is_some() {
                let last = dilemmas()[pending.as_ref().unwrap().dilemma].options.len() - 1;
                sim.answer(last);
            }
            sim.step(y);
        }
    }
    mine.iter()
        .zip(sums)
        .map(|((name, m, _), (with, without, uses))| {
            let rel = |k: usize| (with[k] - without[k]).abs() / without[k].abs().max(WFLOOR[k] * uses.max(1) as f64);
            let best = (0..7).max_by(|&a, &b| rel(a).partial_cmp(&rel(b)).unwrap()).unwrap();
            // the window names are a subset of the long-run names; report through the long-run index
            let long = OUTCOMES.iter().position(|o| *o == WINDOW[best]).unwrap_or(0);
            Row { name: name.clone(), mode: *m, uses, worlds: bases.len(), best: long, moved: rel(best), noise: 0.0, bites: uses > 0 && rel(best) >= BITE, clarity: WINDOW[best] == "clarity" }
        })
        .collect()
}

/// Every option the player has, with the mode of the seat it is tried from.
pub fn options() -> Vec<(String, Mode, Opt)> {
    let mut out = vec![];
    for mode in [Mode::Tributary, Mode::Capitalist, Mode::Communal, Mode::Directorate] {
        for (k, d) in levers(mode).iter().enumerate() {
            out.push((format!("lever: {} at its highest ({})", d.name, mode.name()), mode, Opt::Lever(k, true)));
            out.push((format!("lever: {} at its lowest ({})", d.name, mode.name()), mode, Opt::Lever(k, false)));
        }
    }
    let cap = Mode::Capitalist;
    out.push(("trade stance: tariff".into(), cap, Opt::Stance(1)));
    out.push(("trade stance: closed".into(), cap, Opt::Stance(2)));
    for g in 0..crate::goods::N {
        out.push((format!("priority good: {}", crate::goods::NAMES[g]), cap, Opt::Priority(g)));
    }
    for (k, a) in ACTS.iter().enumerate() {
        out.push((format!("act: {}", a.name), cap, Opt::Act(k)));
    }
    for k in 0..KINDS {
        out.push((format!("work: {}", DEFS[k].name), cap, Opt::Work(k)));
    }
    for (d, def) in decisions().iter().enumerate() {
        for &mode in &def.modes {
            if mode != Mode::Collapsed {
                out.push((format!("decision: {} ({})", def.label, mode.name()), mode, Opt::Decision(d)));
            }
        }
    }
    for (d, def) in dilemmas().iter().enumerate() {
        let Some(&mode) = def.modes.iter().find(|m| **m != Mode::Collapsed) else { continue };
        // the last answer is what happens when the dilemma is left alone, so it is the baseline, not an option
        for k in 0..def.options.len() - 1 {
            out.push((format!("dilemma: {} / {} ({})", def.title, def.options[k].label, mode.name()), mode, Opt::Dilemma(d, k)));
        }
    }
    for (w, name) in ["concede", "buy off", "repress"].iter().enumerate() {
        out.push((format!("cause answer: {name}"), cap, Opt::Cause(w)));
    }
    out.push(("back a cause abroad".into(), cap, Opt::Sponsor));
    out
}

/// Run the whole check. Slow: a few thousand sixty-year games.
pub fn report() -> Vec<Row> {
    let opts = options();
    let mut rows = vec![];
    for mode in [Mode::Tributary, Mode::Capitalist, Mode::Communal, Mode::Directorate] {
        let start = start_of(mode);
        // each world's history up to the start is made once and shared by every option tried from it
        let bases: Vec<(Sim, usize)> = WORLDS
            .iter()
            .filter_map(|&seed| {
                let mut sim = Sim::new(generate(seed, 24), seed);
                for y in 1..=start {
                    sim.step(y);
                }
                seat_for(&sim, mode).map(|h| (sim, h))
            })
            .collect();
        if bases.is_empty() {
            continue;
        }
        let mean = |opt: &Opt| -> ([f64; 9], u32) {
            let (mut m, mut uses) = ([0.0; 9], 0);
            for (b, h) in &bases {
                let (o, u) = play(b, *h, start, opt);
                for k in 0..9 {
                    m[k] += o[k] / bases.len() as f64;
                }
                uses += u;
            }
            (m, uses)
        };
        let (idle, _) = mean(&Opt::Idle);
        let rel = |a: &[f64; 9], k: usize| (a[k] - idle[k]).abs() / idle[k].abs().max(FLOOR[k]);
        // the furthest any of three placebos moves each outcome
        let mut plac = [0.0f64; 9];
        for v in 1..=3u8 {
            let (p, _) = mean(&Opt::Placebo(v));
            for k in 0..9 {
                plac[k] = plac[k].max(rel(&p, k));
            }
        }
        for (name, m, opt) in opts.iter().filter(|o| o.1 == mode && !matches!(o.2, Opt::Decision(_) | Opt::Dilemma(..))) {
            let (got, uses) = mean(opt);
            // the outcome that moved furthest beyond what the placebo moved it
            let best = (0..9).max_by(|&a, &b| (rel(&got, a) - 2.0 * plac[a]).partial_cmp(&(rel(&got, b) - 2.0 * plac[b])).unwrap()).unwrap();
            let (moved, noise) = (rel(&got, best), plac[best]);
            if matches!(opt, Opt::Decision(_) | Opt::Dilemma(..)) {
                continue;
            }
            rows.push(Row { name: name.clone(), mode: *m, uses, worlds: bases.len(), best, moved, noise, bites: uses > 0 && moved >= BITE && moved >= 2.0 * noise, clarity: false });
        }
        rows.extend(forks(&bases, start, mode, &opts));
    }
    rows
}
