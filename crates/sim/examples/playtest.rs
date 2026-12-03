//! Bot playtests: play styles x starting modes x worlds, measured. `cargo run --release --example playtest`
//! The first reign is given as its mean, lower quartile and median over the worlds (a reign that
//! outlasts the hundred years counts as a hundred). Read the mean first: where half the worlds
//! run the full hundred years the median sits on the cap and hides what the rest are doing.
//! Each bot is a crude policy. The point is to find where the game has no decision in it:
//! a style that always wins, a lever that never matters, a system nobody needs to touch.
use strata_sim::dilemmas::dilemmas;
use strata_sim::history::Sim;
use strata_sim::laws::laws;
use strata_sim::player::levers;
use strata_sim::society::Mode;
use strata_sim::world::generate;

#[derive(Clone, Copy, PartialEq, Debug)]
enum Bot {
    Idle,
    Squeeze,
    Reform,
    Warlord,
    Rescue,
    Opt0,
    Opt1,
    Steward,
    Conqueror,
    LateRescue,
    Builder,
    IdleBuilder,
    Levier,
    Sumptuary,
    Patron,
}

struct Run {
    fell: bool,
    risings: u32,
    start_regions: i32,
    held: i32,
    first_reign: i32,
    reigns: usize,
    peak: f64,
    dilemmas: u32,
    laws: usize,
    regions_delta: i32,
    wars: u32,
    opt: [u32; 3],
    end_mode: Mode,
    ratio: f64,
    aims: [bool; 3],
    standing: f64,
    toll: f64,
    total: f64,
    gain: f64,
}

fn seat_for(sim: &Sim, mode: Mode) -> Option<usize> {
    (0..sim.regions.len())
        .filter(|&i| {
            sim.regions[i].mode == mode && sim.polities[sim.regions[i].polity].capital_region == i
        })
        .max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap())
        .or_else(|| {
            (0..sim.regions.len())
                .filter(|&i| sim.regions[i].mode == mode)
                .max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap())
        })
}

/// The world's history up to the start, made once and shared by every bot that plays from it.
fn base(seed: u64, start: i32) -> Sim {
    let mut sim = Sim::new(generate(seed, 24), seed);
    for y in 1..=start {
        sim.step(y);
    }
    sim
}

/// Keep the sites busy while there is money: in each region, the trade with the most hands
/// still working at home, and farms first where people go hungry.
fn build(sim: &mut Sim) {
    use strata_sim::plant::HANDS;
    // the bot is asked once a year, so it fills a year's worth of queue
    for _ in 0..12 {
        let Some(s) = sim.seat.as_ref() else { return };
        // (it orders only what it can pay for to the end, with 40 kept in hand)
        let owed: f64 = s
            .sites
            .iter()
            .map(|x| {
                let d = &strata_sim::plant::DEFS[x.good];
                d.cost * (d.months - x.done).max(0.0)
            })
            .sum();
        if s.sites.len() >= 12 || s.treasury < 40.0 + owed {
            return;
        }
        let mut best: Option<(f64, usize, usize)> = None;
        for i in sim.realm() {
            let r = &sim.regions[i];
            for g in 0..strata_sim::goods::N {
                let on_order = s
                    .sites
                    .iter()
                    .filter(|x| x.region == i && x.good == g)
                    .count() as f64;
                let at_home = r.hands(g) * (1.0 - r.housed(g)) - on_order * HANDS;
                let want = at_home
                    * if g == strata_sim::goods::GRAIN && r.deprivation > 0.25 {
                        3.0
                    } else {
                        1.0
                    };
                if at_home > 0.5 * HANDS && best.map(|b| want > b.0).unwrap_or(true) {
                    best = Some((want, g, i));
                }
            }
        }
        let Some((_, g, i)) = best else { return };
        let d = &strata_sim::plant::DEFS[g];
        if s.treasury < 40.0 + owed + d.cost * d.months {
            return;
        }
        if !sim.order_building(g, i) {
            return;
        }
    }
}

fn play(base: &Sim, start: i32, mode: Mode, who: Bot, years: i32) -> Option<Run> {
    // the conqueror governs as the steward does, and makes war as the warlord does
    // the late rescuer squeezes until unrest passes 60%, then puts the levers back and governs as the steward does
    // the builder governs as the steward does and keeps the building sites busy; the idle builder only builds
    // the levier governs as the steward does and lays a hard levy on every good; the sumptuary builds on hard levies
    // on luxuries and data alone; the patron builds, subsidises grain and tools hard, and levies luxuries to pay for it
    let (mut bot, war) = match who {
        Bot::Levier | Bot::Sumptuary | Bot::Patron => (Bot::Steward, false),
        Bot::Builder => (Bot::Steward, false),
        Bot::IdleBuilder => (Bot::Idle, false),
        Bot::Conqueror => (Bot::Steward, true),
        Bot::Warlord => (Bot::Warlord, true),
        Bot::LateRescue => (Bot::Squeeze, false),
        b => (b, false),
    };
    let mut sim = base.clone();
    let home = seat_for(&sim, mode)?;
    sim.take_seat(home, start + 1);
    let me0 = sim.player_polity().unwrap();
    let regions0 = sim.regions.iter().filter(|r| r.polity == me0).count() as i32;
    let mut run = Run {
        fell: false,
        risings: 0,
        start_regions: regions0,
        held: 0,
        first_reign: 0,
        reigns: 1,
        peak: 0.0,
        dilemmas: 0,
        laws: 0,
        regions_delta: 0,
        wars: 0,
        opt: [0; 3],
        end_mode: mode,
        ratio: 0.0,
        aims: [false; 3],
        standing: 0.0,
        toll: 0.0,
        total: 0.0,
        gain: 0.0,
    };
    let mut reign_mode = mode;
    let mut traced = sim.events.len();
    for y in start + 1..=start + years {
        // conquered to the last region: the game is over for this seat
        if sim.seat.as_ref().unwrap().over {
            if run.first_reign == 0 {
                run.first_reign = y - 1 - start;
            }
            run.fell = true;
            if std::env::var("FELL").is_ok() && war {
                use strata_sim::society::EventKind as K;
                let t: Vec<String> = sim
                    .events
                    .iter()
                    .filter(|e| {
                        e.year >= y - 12 && matches!(e.kind, K::War | K::Peace | K::Annexation)
                    })
                    .map(|e| e.text.clone())
                    .collect();
                eprintln!(
                    "FELL {} +{}y from {} regions, reigns {} | {}",
                    mode.name(),
                    y - 1 - start,
                    regions0,
                    run.reigns,
                    t.join(" / ")
                );
            }
            break;
        }
        let m = sim.seat.as_ref().unwrap().mode();
        if m != reign_mode {
            reign_mode = m;
        }
        let defs = levers(m);
        let set = |sim: &mut Sim, frac: f64| {
            for (k, d) in defs.iter().enumerate() {
                let v = if frac < 0.5 {
                    d.lo + (d.default - d.lo) * frac * 2.0
                } else {
                    d.default + (d.hi - d.default) * (frac - 0.5) * 2.0
                };
                sim.set_lever(k, v);
            }
        };
        let home = sim.seat.as_ref().unwrap().region;
        let unrest = sim.regions[home].unrest;
        if who == Bot::LateRescue && bot == Bot::Squeeze && unrest > 0.6 {
            bot = Bot::Steward;
            set(&mut sim, 0.5);
        }
        {
            use strata_sim::goods::{DATA, GRAIN, LUX, N, TOOLS};
            match who {
                Bot::Levier => {
                    for g in 0..N {
                        sim.set_hand(g, -2);
                    }
                }
                Bot::Sumptuary => {
                    sim.set_hand(LUX, -2);
                    sim.set_hand(DATA, -2);
                }
                Bot::Patron => {
                    sim.set_hand(GRAIN, 2);
                    sim.set_hand(TOOLS, 2);
                    sim.set_hand(LUX, -2);
                }
                _ => {}
            }
        }
        if matches!(
            who,
            Bot::Builder | Bot::IdleBuilder | Bot::Sumptuary | Bot::Patron
        ) {
            build(&mut sim);
        }
        match bot {
            Bot::Idle | Bot::Opt0 | Bot::Opt1 => {}
            // The steward leaves the levers alone and governs with everything else the panel
            // offers: concedes to a cause once it strikes, feeds the hungry, hears petitions,
            // garrisons only when things are far gone, and spends a decision on calm when the
            // seat is restless. If this does not outlast doing nothing, playing does not matter.
            Bot::Steward => {
                let now = y * 12;
                let risen: Vec<u32> = sim
                    .causes
                    .iter()
                    .filter(|c| c.rung >= 1 && sim.ruled(c.region))
                    .map(|c| c.id)
                    .collect();
                for id in risen {
                    sim.answer_cause(id, 0, y, now);
                }
                for i in sim.realm() {
                    let (u, h) = (sim.regions[i].unrest, sim.regions[i].deprivation);
                    if h > 0.3 {
                        sim.act(0, i, now);
                    }
                    if u > 0.4 {
                        sim.act(2, i, now);
                    }
                    if u > 0.7 {
                        sim.act(1, i, now);
                    }
                }
                let pick = |sim: &mut Sim, id: &str| {
                    if let Some(d) = strata_sim::player::decisions()
                        .iter()
                        .position(|d| d.id == id)
                    {
                        sim.decide(d, y);
                    }
                };
                let r = &sim.regions[home];
                let (overhang, rulers, cadre) = (
                    r.pressure.overhang,
                    r.ruling().map(|c| r.classes[c].org).unwrap_or(0.5),
                    r.class(strata_sim::society::ClassKind::Cadre)
                        .map(|c| r.classes[c].org)
                        .unwrap_or(0.0),
                );
                match m {
                    // unsold goods piling up: put money in pockets before the crash does it for you
                    Mode::Capitalist if overhang > 0.4 => pick(&mut sim, "reform"),
                    // a cadre turning into a caste: share evenly, and send it back to the benches
                    Mode::Communal => {
                        sim.set_lever(2, defs[2].hi);
                        if cadre > 0.7 {
                            pick(&mut sim, "recall");
                            pick(&mut sim, "congress");
                        }
                    }
                    // bureaus pulling apart: pay the cadre and remind it who it answers to
                    Mode::Directorate => {
                        if rulers < 0.6 {
                            sim.set_lever(2, defs[2].lo);
                            pick(&mut sim, "purge");
                        } else {
                            sim.set_lever(2, defs[2].default);
                        }
                    }
                    _ => {}
                }
                if unrest > 0.45 {
                    let calm = sim.open_decisions(y).into_iter().find(|&(d, cost, wait)| {
                        wait == 0
                            && sim.seat.as_ref().unwrap().treasury >= cost
                            && strata_sim::player::decisions()[d]
                                .effects
                                .iter()
                                .any(|e| e.var == "unrest" && e.delta < 0.0)
                    });
                    if let Some((d, _, _)) = calm {
                        sim.decide(d, y);
                    }
                }
            }
            Bot::Squeeze | Bot::Warlord => {
                sim.set_lever(0, defs[0].hi);
            }
            Bot::Reform => {
                sim.set_lever(0, defs[0].lo);
            }
            Bot::Rescue => {
                if unrest > 0.5 {
                    sim.set_lever(0, defs[0].lo);
                } else {
                    set(&mut sim, 0.5);
                    sim.set_lever(0, defs[0].hi);
                }
            }
            Bot::Conqueror
            | Bot::LateRescue
            | Bot::Builder
            | Bot::IdleBuilder
            | Bot::Levier
            | Bot::Sumptuary
            | Bot::Patron => unreachable!(),
        }
        // dilemmas
        if let Some(p) = sim.seat.as_ref().unwrap().pending.clone() {
            if p.answer.is_none() && p.year == y - 1 {
                run.dilemmas += 1;
                let n = dilemmas()[p.dilemma].options.len();
                let rising = dilemmas()[p.dilemma].special;
                if rising {
                    run.risings += 1;
                }
                let pick = match bot {
                    Bot::Idle => n - 1,
                    Bot::Steward if rising => {
                        if sim.seat.as_ref().unwrap().treasury >= 160.0 {
                            1
                        } else {
                            0
                        }
                    }
                    Bot::Reform | Bot::Rescue | Bot::Opt0 | Bot::Steward => 0,
                    _ => 1.min(n - 1),
                };
                if sim.answer(pick) {
                    run.opt[pick.min(2)] += 1
                } else {
                    run.opt[(n - 1).min(2)] += 1
                }
            }
        }
        // laws
        if !matches!(bot, Bot::Idle | Bot::Opt0 | Bot::Opt1 | Bot::Steward)
            && sim.seat.as_ref().unwrap().bill.is_none()
        {
            let want = match bot {
                Bot::Reform | Bot::Rescue => "reform",
                _ => "reaction",
            };
            if let Some(&(l, _)) = sim
                .open_laws()
                .iter()
                .find(|&&(l, done)| !done && laws()[l].kind == want)
            {
                sim.propose(l, y);
            }
        }
        if !matches!(bot, Bot::Idle | Bot::Opt0 | Bot::Opt1 | Bot::Steward) {
            sim.push_bill();
        }
        // (item 304) The steward and those who govern as it does repeal a law in force that holds
        // a lever away from where they would set it: the laws a seat inherits bind its hand, and
        // a player who knows that strikes them. Off unless `REPEAL=1`: measured at 0.56 over 144
        // worlds, it cost capital's steward six years of its first reign (57 to 51) and the
        // patron six (72 to 66): a law struck takes its own good with it, and the fight costs.
        if bot == Bot::Steward && std::env::var("REPEAL").map(|x| x == "1").unwrap_or(false) {
            let s = sim.seat.as_ref().unwrap();
            if s.bill.is_none() {
                let at = |b: &strata_sim::laws::Bind| {
                    defs.iter()
                        .find(|d| d.name == b.lever)
                        .map(|d| {
                            if b.max {
                                d.default > b.value + 1e-9
                            } else {
                                d.default < b.value - 1e-9
                            }
                        })
                        .unwrap_or(false)
                };
                let hold = s
                    .enacted
                    .iter()
                    .copied()
                    .find(|&l| laws()[l].binds.iter().any(|b| at(b)));
                if let Some(l) = hold {
                    if sim.propose_repeal(l, y) {
                        run.laws += 1;
                    }
                }
            } else if s.bill.as_ref().map(|b| b.repeal).unwrap_or(false) {
                sim.push_bill();
            }
        }
        // war
        if war {
            let me = sim.player_polity().unwrap();
            match sim.my_war() {
                None => {
                    let mine = sim.military(me);
                    for t in sim.neighbours_of(me) {
                        if sim.military(t) < 0.8 * mine && sim.player_declare(t, y) {
                            run.wars += 1;
                            break;
                        }
                    }
                }
                Some(w0) => {
                    // takes a prize when one is on offer, and gets out of a war that is being lost
                    let open = sim.peace_open(w0, y);
                    let score = sim.my_score(w0).unwrap_or(0.0);
                    // and takes what an exhausted enemy puts on the table: a province always, a white peace when behind
                    let offer = sim.wars_on[w0].offer;
                    if offer == Some(1) || (offer == Some(0) && score < -0.1) {
                        sim.answer_offer(w0, true, y);
                    } else if open[1] {
                        sim.make_peace(w0, 1, y);
                    } else if score < -0.1 && open[0] {
                        sim.make_peace(w0, 0, y);
                    } else if score < -0.6 && open[2] {
                        sim.make_peace(w0, 2, y);
                    }
                }
            }
        } else if let Some(w0) = sim.my_war() {
            if matches!(sim.wars_on[w0].offer, Some(0) | Some(1)) {
                sim.answer_offer(w0, true, y);
            } else if sim.peace_open(w0, y)[0] {
                sim.make_peace(w0, 0, y);
            } else if sim.my_score(w0).unwrap_or(0.0) < -0.3
                && std::env::var("SUE").map(|x| x != "0").unwrap_or(true)
            {
                // (0.41: an attacker no longer signs a white peace the day it declares.) A ruler who
                // is losing sues for the cheapest peace that would be signed: humbled, then
                // reparations, then both, then her oath. `SUE=0`: she fights to the end.
                use strata_sim::war::Deal;
                // (0.42: an attacker with the front and the will takes nothing lighter than it came for,
                // so the list runs up to a province and to her oath)
                let d = |humble: bool, pay: bool, province: bool, subject: bool| Deal {
                    humble,
                    pay,
                    province,
                    subject,
                    ..Deal::default()
                };
                for deal in [
                    d(true, false, false, false),
                    d(false, true, false, false),
                    d(false, false, true, false),
                    d(true, true, false, false),
                    d(false, false, false, true),
                    d(true, false, false, true),
                ] {
                    if sim.propose_peace(w0, false, deal, y) {
                        break;
                    }
                }
            }
        }
        if run.reigns == 1 {
            let me = sim.player_polity().unwrap();
            run.held = sim.regions.iter().filter(|r| r.polity == me).count() as i32 - regions0;
        }
        let before = {
            let r = &sim.regions[home];
            (
                r.unrest,
                r.deprivation,
                r.pressure.stagnant_years,
                r.reaction(),
                r.class(strata_sim::society::ClassKind::Cadre)
                    .map(|c| r.classes[c].org)
                    .unwrap_or(0.0),
                r.tools,
                r.exploited().map(|e| r.classes[e].org).unwrap_or(0.0),
            )
        };
        let mine_before: Vec<usize> = {
            let me = sim.player_polity().unwrap();
            (0..sim.regions.len())
                .filter(|&j| sim.regions[j].polity == me)
                .collect()
        };
        let ev0 = sim.events.len();
        sim.step(y);
        if std::env::var("LOST").is_ok() && run.reigns == 1 && bot == Bot::Steward {
            let Some(me) = sim.player_polity() else {
                continue;
            };
            for &j in &mine_before {
                if sim.regions[j].polity != me {
                    let t: Vec<String> = sim.events[ev0..]
                        .iter()
                        .filter(|e| e.region == Some(j))
                        .map(|e| e.text.clone())
                        .collect();
                    eprintln!(
                        "LOST treasury {:.0} | {}",
                        sim.seat.as_ref().unwrap().treasury,
                        t.join(" / ")
                    );
                }
            }
        }
        if std::env::var("CRISES").is_ok() && run.reigns == 1 && who == Bot::Steward {
            let r = &sim.regions[home];
            eprintln!(
                "YEAR over {:.3} v {:.3} w {:.3} t1 {:.2} t2 {:.2} t3 {:.2}",
                (0..strata_sim::goods::N)
                    .map(|g| (r.plant[g] - r.usual(g)).max(0.0))
                    .sum::<f64>()
                    / (0..strata_sim::goods::N)
                        .map(|g| r.usual(g))
                        .sum::<f64>()
                        .max(1e-9),
                r.v,
                r.w,
                r.tri.tension[1],
                r.tri.tension[2],
                r.tri.tension[3]
            );
            for e in sim.events[ev0..].iter().filter(|e| {
                e.region == Some(home) && e.kind == strata_sim::society::EventKind::Crisis
            }) {
                eprintln!("CRISIS +{} {}", y - start, e.text);
            }
        }
        // `WARTRACE=1`: the wars of a first reign, as the chronicle tells them
        if std::env::var("WARTRACE").is_ok() && run.reigns == 1 {
            if let Some(me) = sim.player_polity() {
                let nm = sim.polities[me].name.clone();
                for e in sim.events[traced..].iter().filter(|e| {
                    matches!(
                        e.kind,
                        strata_sim::society::EventKind::War
                            | strata_sim::society::EventKind::Peace
                            | strata_sim::society::EventKind::Transition
                    ) && e.text.contains(&nm)
                }) {
                    eprintln!("WAR {:?} +{} {}", who, y - start, e.text);
                }
            }
            traced = sim.events.len();
            if let Some(me) = sim.player_polity() {
                for (wi, w) in sim
                    .wars_on
                    .iter()
                    .enumerate()
                    .filter(|(_, w)| w.a.contains(&me) || w.b.contains(&me))
                {
                    let (us, them) = if w.a.contains(&me) {
                        (&w.a, &w.b)
                    } else {
                        (&w.b, &w.a)
                    };
                    let sc = if w.a.contains(&me) { w.score } else { -w.score };
                    eprintln!("FRONT {:?} +{} goal {} age {:.1} score {:.2} us {:.1} them {:.1} n {} will {:.0} vs {:.0} white {} offer {}", who, y - start, w.goal.bits(), w.age, sc, us.iter().map(|&p| sim.military(p)).sum::<f64>(), them.iter().map(|&p| sim.military(p)).sum::<f64>(), them.len(), sim.side_support(wi, w.a.contains(&me), y).now, sim.side_support(wi, !w.a.contains(&me), y).now, sim.peace_open(wi, y + 1)[0], w.offer.map(|x| x as i64).unwrap_or(-1));
                    if w.goal.regime {
                        eprintln!(
                            "CAUSES them {:?}",
                            sim.side_support(wi, !w.a.contains(&me), y).causes
                        );
                    }
                }
            }
        }
        // `SIEGE=1`: the ring around a commune's seat in its first reign, and the alarm of its neighbours
        if std::env::var("SIEGE").is_ok()
            && run.reigns == 1
            && sim.regions[home].mode == Mode::Communal
            && [10, 20, 30, 45, 60, 80, 99].contains(&(y - start))
        {
            if let Some(me) = sim.player_polity() {
                let nb = sim.neighbours_of(me);
                let alarm = sim
                    .regions
                    .iter()
                    .filter(|r| nb.contains(&r.polity))
                    .map(|r| r.alarm)
                    .fold(0.0, f64::max);
                let living = nb
                    .iter()
                    .filter(|&&q| !matches!(sim.polity_mode(q), Mode::Communal | Mode::Collapsed))
                    .map(|&q| sim.living_of(q))
                    .fold(f64::INFINITY, f64::min);
                let at_war = sim
                    .wars_on
                    .iter()
                    .any(|w| w.a.contains(&me) || w.b.contains(&me));
                let (pa, pc, pm, _) = sim.councils_parts(home, y);
                eprintln!(
                    "SIEGE {:?} {} {:.3} {:.3} {:.2} {:.2} {} {:.3} {:.3} {:.3} {:.3} {:.2}",
                    who,
                    y - start,
                    sim.regions[home].siege,
                    alarm,
                    sim.living_of(me),
                    if living.is_finite() { living } else { 0.0 },
                    at_war as u8,
                    pa,
                    pc,
                    pm,
                    sim.regions[home].caste(),
                    sim.regions[home].tri.tension[2]
                );
            }
        }
        if std::env::var("WHY").is_ok()
            && run.reigns == 1
            && sim.seat.as_ref().unwrap().reigns.len() > 1
        {
            eprintln!("{:?} +{}y unrest {:.2} hunger {:.2} stagnant {} reaction {:.2} cadre {:.2} tools {:.2} commoners' org {:.2} -> {}", who, y - start, before.0, before.1, before.2, before.3, before.4, before.5, before.6, sim.regions[home].mode.name());
        }
        if std::env::var("TREAS")
            .map(|v| {
                if v == "idle" {
                    who == Bot::Idle
                } else if v == "war" {
                    who == Bot::Conqueror
                } else {
                    who == Bot::Steward
                }
            })
            .unwrap_or(false)
            && [10, 30, 60, 99].contains(&(y - start))
        {
            let s = sim.seat.as_ref().unwrap();
            eprintln!(
                "TREAS {} {} {:.0} {:.1} {}",
                mode.name(),
                y - start,
                s.treasury,
                s.rate * 12.0,
                sim.realm().len()
            );
        }
        let s = sim.seat.as_ref().unwrap();
        if s.reigns.len() > run.reigns {
            if run.first_reign == 0 {
                run.first_reign = y - start;
            }
            run.reigns = s.reigns.len();
        }
        if run.reigns == 1 {
            run.peak = run.peak.max(s.line.last().map(|p| p.1).unwrap_or(0.0));
            run.laws = s.enacted.len();
        }
    }
    if run.first_reign == 0 {
        run.first_reign = years;
    }
    run.regions_delta = match sim.player_polity() {
        Some(me) => sim.regions.iter().filter(|r| r.polity == me).count() as i32 - regions0,
        None => -regions0,
    };
    run.end_mode = sim.seat.as_ref().unwrap().mode();
    {
        // the first reign's record, and the legacy of every reign together
        let s = sim.seat.as_ref().unwrap();
        let (r, now) = (&s.reigns[0], start + years);
        run.ratio = r
            .first_line
            .filter(|f| *f > 0.0)
            .map(|f| r.peak / f)
            .unwrap_or(0.0);
        run.aims = [
            r.aims[0].is_some(),
            r.aims[1].is_some(),
            r.aims[2].is_some(),
        ];
        run.standing = r.standing(now);
        run.toll = r.toll;
        run.total = s.reigns.iter().map(|r| r.legacy(now)).sum();
        // what the line gained for each year the first reign lasted, as a share of what it was handed
        run.gain = r
            .first_line
            .filter(|f| *f > 0.0)
            .map(|f| (r.peak / f - 1.0) / r.years(now).max(1) as f64 * 100.0)
            .unwrap_or(0.0);
    }
    Some(run)
}

fn main() {
    // `playtest [mode] [worlds]`: 12 worlds by default, 24 for a slower, steadier read
    let worlds: u64 = std::env::args()
        .nth(2)
        .and_then(|s| s.parse().ok())
        .unwrap_or(12);
    let seeds: Vec<u64> = (1..=worlds).collect();
    let cores = std::thread::available_parallelism()
        .map(|n| n.get())
        .unwrap_or(4);
    println!("{:<12} {:<9} {:>3} | {:>4} {:>3} {:>10} {:>8} {:>7} {:>6} {:>5} {:>7} {:>5} {:>6} {:>6} {:>7} {:>4}", "mode", "bot", "n", "mean", "q1", "1st reign", "peak", "reigns", "dil/10y", "laws", "regions", "wars", "start", "held", "risings", "fell");
    for (mode, start) in [
        (Mode::Tributary, 0),
        (Mode::Capitalist, 120),
        (Mode::Directorate, 160),
        (Mode::Communal, 160),
    ] {
        if let Some(only) = std::env::args().nth(1) {
            if only != "all" && only != mode.name() {
                continue;
            }
        }
        // pre-history once per world, in parallel
        let bases: Vec<Sim> = std::thread::scope(|sc| {
            let hs: Vec<_> = seeds
                .chunks(seeds.len().div_ceil(cores))
                .map(|ch| {
                    sc.spawn(move || ch.iter().map(|&s| base(s, start)).collect::<Vec<Sim>>())
                })
                .collect();
            hs.into_iter().flat_map(|h| h.join().unwrap()).collect()
        });
        // `YEARS=200` plays past the usual hundred, to see whether a long reign still meets anything
        let years: i32 = std::env::var("YEARS")
            .ok()
            .and_then(|x| x.parse().ok())
            .unwrap_or(100);
        for bot in [
            Bot::Idle,
            Bot::IdleBuilder,
            Bot::Steward,
            Bot::Builder,
            Bot::Levier,
            Bot::Sumptuary,
            Bot::Patron,
            Bot::Conqueror,
            Bot::Opt0,
            Bot::Opt1,
            Bot::Squeeze,
            Bot::Reform,
            Bot::Rescue,
            Bot::LateRescue,
            Bot::Warlord,
        ] {
            // `BOTS=Builder,Steward` plays only those
            if let Ok(only) = std::env::var("BOTS") {
                if !only.split(',').any(|x| x == format!("{bot:?}")) {
                    continue;
                }
            }
            let runs: Vec<Run> = std::thread::scope(|sc| {
                let hs: Vec<_> = bases
                    .chunks(bases.len().div_ceil(cores))
                    .map(|ch| {
                        sc.spawn(move || {
                            ch.iter()
                                .filter_map(|b| play(b, start, mode, bot, years))
                                .collect::<Vec<Run>>()
                        })
                    })
                    .collect();
                hs.into_iter().flat_map(|h| h.join().unwrap()).collect()
            });
            if runs.is_empty() {
                continue;
            }
            let n = runs.len() as f64;
            let avg = |f: &dyn Fn(&Run) -> f64| runs.iter().map(|r| f(r)).sum::<f64>() / n;
            let mut fr: Vec<i32> = runs.iter().map(|r| r.first_reign).collect();
            fr.sort();
            println!("{:<12} {:<9} {:>3} | {:>4.0} {:>3} {:>4} ({:>2}-{:>3}) {:>8.0} {:>7.1} {:>6.1} {:>5.1} {:>+7.1} {:>5.1} {:>6.1} {:>+6.1} {:>7.1} {:>4}",
                mode.name(), format!("{:?}", bot), runs.len(), fr.iter().sum::<i32>() as f64 / n, fr[fr.len() / 4], fr[fr.len() / 2], fr[0], fr[fr.len() - 1], avg(&|r| r.peak), avg(&|r| r.reigns as f64), avg(&|r| r.dilemmas as f64) / 10.0, avg(&|r| r.laws as f64), avg(&|r| r.regions_delta as f64), avg(&|r| r.wars as f64), avg(&|r| r.start_regions as f64), avg(&|r| r.held as f64), avg(&|r| r.risings as f64), runs.iter().filter(|r| r.fell).count());
            if std::env::var("AIMS").is_ok() {
                // the first reign's line at its best over the line it was handed, the aims reached, and the ledger
                let mut q: Vec<f64> = runs.iter().map(|r| r.ratio).collect();
                q.sort_by(|a, b| a.partial_cmp(b).unwrap());
                let at = |p: f64| q[((q.len() - 1) as f64 * p).round() as usize];
                let share = |k: usize| runs.iter().filter(|r| r.aims[k]).count() as f64 / n * 100.0;
                println!("    AIMS line x{:.2} {:.2} {:.2} {:.2} (p25 p50 p75 p90) | reached {:>3.0}% {:>3.0}% {:>3.0}% | first reign: standing {:>4.0} toll {:>4.0} legacy {:>+5.0} | all reigns {:>+5.0} | line gained a year {:>5.2}%", at(0.25), at(0.5), at(0.75), at(0.9), share(0), share(1), share(2), avg(&|r| r.standing), avg(&|r| r.toll), avg(&|r| r.standing - r.toll), avg(&|r| r.total), avg(&|r| r.gain));
            }
        }
    }
}
