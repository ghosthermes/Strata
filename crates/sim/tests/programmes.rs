//! Programmes (item 821): each bends the game as it says, by 15% or more (the second gate), and
//! a reign that takes none plays as it did.
use strata_sim::history::Sim;
use strata_sim::player::levers;
use strata_sim::programme::{programmes, Aim, Ease};
use strata_sim::society::{EventKind, Mode};
use strata_sim::world::generate;

fn seated(seed: u64) -> Option<Sim> {
    let mut sim = Sim::new(generate(seed, 24), seed);
    for y in 1..=30 {
        sim.step(y);
    }
    let me = (0..sim.polities.len()).filter(|&p| sim.polities[p].alive).max_by_key(|&p| sim.regions.iter().filter(|r| r.polity == p).count())?;
    let cap = sim.polities[me].capital_region;
    if sim.regions[cap].mode == Mode::Collapsed {
        return None;
    }
    sim.take_seat(cap, 31);
    sim.seat.as_mut()?.carry_on = true;
    (sim.player_polity() == Some(me)).then_some(sim)
}

fn with(sim: &Sim, ease: Ease) -> Sim {
    let mut c = sim.clone();
    let mode = c.seat.as_ref().unwrap().mode();
    let k = programmes(mode).iter().position(|p| p.ease == ease).unwrap();
    assert!(c.choose_programme(k, 31));
    c
}

#[test]
fn every_order_offers_a_line_a_settlement_and_a_hold() {
    for mode in [Mode::Tributary, Mode::Capitalist, Mode::Directorate, Mode::Communal] {
        let p = programmes(mode);
        assert!(matches!(p[0].aims, [Aim::Line(0), Aim::Line(1), Aim::Line(2)]), "{mode:?}: the first programme is the line");
        assert_eq!([p[0].ease, p[1].ease, p[2].ease], [Ease::Works, Ease::Bills, Ease::Crisis]);
        assert!(p[1].aims.iter().all(|a| matches!(a, Aim::Laws(_) | Aim::Quiet(_) | Aim::People(_))), "{mode:?}: the second programme settles");
        for x in p {
            assert!(levers(mode).iter().any(|l| l.name == x.bind.0), "{mode:?}: {} binds no lever of this order", x.name);
        }
    }
}

#[test]
fn a_programme_is_taken_in_the_first_two_years_or_not_at_all() {
    let mut sim = (1..).find_map(seated).unwrap();
    assert!(sim.programme_open(31) && sim.programme_open(32) && sim.programme().is_none());
    assert!(!sim.programme_open(33) && !sim.clone().choose_programme(1, 33), "the choice stayed open past the second year");
    assert!(sim.choose_programme(1, 32) && sim.programme().unwrap().ease == Ease::Bills);
}

#[test]
fn the_bound_lever_stops_at_its_usual_step() {
    let mut seen = 0;
    for seed in 1..=12u64 {
        let Some(sim) = seated(seed) else { continue };
        let mode = sim.seat.as_ref().unwrap().mode();
        for k in 0..3 {
            let mut c = sim.clone();
            c.choose_programme(k, 31);
            let p = &programmes(mode)[k];
            let n = levers(mode).iter().position(|l| l.name == p.bind.0).unwrap();
            let d = &levers(mode)[n];
            let (lo, hi, _, _) = c.lever_bounds(n).unwrap();
            if p.bind.1 { assert!(hi <= d.default + 1e-9, "{}: {} may pass its usual step", p.name, d.name) } else { assert!(lo >= d.default - 1e-9, "{}: {} may go under its usual step", p.name, d.name) }
            seen += 1;
        }
    }
    assert!(seen >= 12);
}

#[test]
fn works_cost_a_fifth_less_under_a_programme_that_eases_them() {
    let sim = (1..).find_map(seated).unwrap();
    let pay = |mut s: Sim| {
        let t = s.seat.as_ref().unwrap().treasury;
        s.seat.as_mut().unwrap().spend(strata_sim::player::B_WORKS, 100.0);
        t - s.seat.as_ref().unwrap().treasury
    };
    let (plain, eased) = (pay(sim.clone()), pay(with(&sim, Ease::Works)));
    assert!(eased <= plain * 0.85, "works cost {eased} against {plain}");
}

/// A bill that moves forward moves 15% or more further in three years, over the worlds where one moves.
#[test]
fn bills_move_faster_under_a_programme_that_eases_them() {
    let (mut plain, mut eased, mut n) = (0.0, 0.0, 0);
    for seed in 1..=40u64 {
        let Some(sim) = seated(seed) else { continue };
        let run = |mut s: Sim, l: usize| {
            s.seat.as_mut().unwrap().treasury = 2000.0;
            if !s.propose(l, 31) {
                return None;
            }
            let mut best: f64 = 0.0;
            for y in 31..34 {
                s.push_bill();
                s.step(y);
                match s.seat.as_ref().and_then(|x| x.bill.as_ref()) {
                    Some(b) => best = best.max(b.progress),
                    None => return Some(if s.seat.as_ref().map(|x| x.enacted.contains(&l)).unwrap_or(false) { 1.0 } else { best }),
                }
            }
            Some(best)
        };
        // the first law of the order that moves forward when pushed, and does not pass at once
        for (l, done) in sim.open_laws() {
            if done {
                continue;
            }
            let Some(a) = run(sim.clone(), l) else { continue };
            if a > 0.02 && a < 1.0 {
                plain += a;
                eased += run(with(&sim, Ease::Bills), l).unwrap_or(0.0);
                n += 1;
                break;
            }
        }
    }
    println!("bills: {n} worlds, progress in three years {plain:.2} plain, {eased:.2} eased");
    assert!(n >= 8, "too few worlds had a bill that moved: {n}");
    assert!(eased >= plain * 1.15, "bills moved {eased:.2} against {plain:.2}");
}

/// Fewer crises land: 15% or more fewer a year, counted over the reign that holds the programme
/// (the order that follows a fall has taken none).
#[test]
fn crises_pass_by_under_a_programme_that_eases_them() {
    // The assemblies' quarrel with their cadre is filed as a crisis too, but it lands on nobody and
    // no programme eases it: with it counted the same easing read 10% where it is 18%.
    // (160 worlds: a reign's crises come in runs, most of them under councils, so what 40 worlds read
    // for the same rule moved by a tenth either way on nothing but the order of the dice)
    let read = |seed: u64| -> Option<((u32, i32), (u32, i32))> {
        let sim = seated(seed)?;
        let run = |mut s: Sim| {
            let pol = s.player_polity();
            let mut last = 30;
            for y in 31..91 {
                s.step(y);
                if s.seat.as_ref().map(|x| x.over || x.reigns.len() > 1).unwrap_or(true) {
                    break;
                }
                last = y;
            }
            let n = s.events.iter().filter(|e| e.year >= 31 && e.year <= last && e.kind == EventKind::Crisis && !e.text.contains("charged their cadre") && e.region.map(|i| Some(s.regions[i].polity) == pol).unwrap_or(false)).count() as u32;
            (n, last - 30)
        };
        Some((run(sim.clone()), run(with(&sim, Ease::Crisis))))
    };
    let (mut plain, mut eased, mut py, mut ey) = (0u32, 0u32, 0i32, 0i32);
    let all: Vec<_> = std::thread::scope(|sc| {
        let hs: Vec<_> = (0..4u64).map(|t| sc.spawn(move || (1..=160u64).filter(|s| s % 4 == t).filter_map(read).collect::<Vec<_>>())).collect();
        hs.into_iter().flat_map(|h| h.join().unwrap()).collect()
    });
    for (a, b) in all {
        plain += a.0;
        py += a.1;
        eased += b.0;
        ey += b.1;
    }
    println!("crises in the realm under the first reign: {plain} in {py} years plain, {eased} in {ey} years eased");
    assert!(plain >= 20, "too few crises to read: {plain}");
    let (p, e) = (plain as f64 / py.max(1) as f64, eased as f64 / ey.max(1) as f64);
    assert!(e <= p * 0.85, "crises a year {e:.3} against {p:.3}");
}

#[test]
fn a_reign_that_takes_none_plays_as_it_did_and_a_line_aim_waits_out_unrest() {
    let sim = (1..).find_map(seated).unwrap();
    let r = sim.seat.as_ref().unwrap().reigns.last().unwrap();
    assert!(r.programme.is_none() && r.bent().is_none());
    // the line at ten times what it was handed, in a year closing at 60% unrest: not met
    let mut r = r.clone();
    r.start = Some([1.0, 1000.0, 1.0, 0.0, 0.0]);
    r.first_line = Some(100.0);
    r.end = [1.0, 1000.0, 1.0, 0.0, 0.6];
    assert!(!r.aim_met(0, 100_000.0), "a line aim was met in a year of unrest");
    r.end[4] = 0.2;
    assert!(r.aim_met(0, 100_000.0));
    // the settlement counts laws and quiet years, whatever the line does
    r.programme = Some(1);
    assert!(!r.aim_met(0, 100_000.0));
    r.laws = 99;
    r.quiet = 99;
    r.end[1] = 2000.0;
    assert!(r.aim_met(0, 0.0) && r.aim_met(1, 0.0) && r.aim_met(2, 0.0));
}
