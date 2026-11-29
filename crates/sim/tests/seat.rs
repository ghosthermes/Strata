//! The player's seat: levers move the line, the line costs stability, reigns end.

use strata_sim::history::Sim;
use strata_sim::world::generate;

fn seated(seed: u64) -> Sim {
    let mut sim = Sim::new(generate(seed, 24), seed);
    let home = (0..sim.regions.len()).max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap()).unwrap();
    sim.take_seat(home, 1);
    sim
}

fn last_line(sim: &Sim) -> f64 {
    sim.seat.as_ref().unwrap().line.last().map(|p| p.1).unwrap_or(0.0)
}

/// A hard first lever (tribute in the tributary mode every world starts in) fills the
/// granary faster than a light one over the first years.
#[test]
fn the_line_answers_the_levers() {
    let mut up = 0;
    for seed in 1..=6 {
        let (mut hard, mut light) = (seated(seed), seated(seed));
        hard.set_lever(0, 1.0);
        light.set_lever(0, 0.0);
        for y in 1..=12 {
            hard.step(y);
            light.step(y);
        }
        if last_line(&hard) > last_line(&light) {
            up += 1;
        }
    }
    assert!(up >= 5, "a hard lever raised the line in only {} of 6 worlds", up);
}

/// Squeezing hard ends reigns: over 300 years someone takes power from you.
#[test]
fn reigns_end() {
    let mut ended = 0;
    for seed in 1..=4 {
        let mut sim = seated(seed);
        sim.set_lever(0, 1.0);
        for y in 1..=300 {
            sim.step(y);
        }
        ended += sim.seat.as_ref().unwrap().reigns.iter().filter(|r| r.to.is_some()).count();
    }
    assert!(ended >= 2, "only {} reigns ended in four squeezed worlds", ended);
}

/// The seat is deterministic: the same world and the same choices give the same history.
#[test]
fn seats_are_deterministic() {
    let run = || {
        let mut sim = seated(9);
        sim.set_lever(0, 0.7);
        for y in 1..=80 {
            sim.step(y);
        }
        (sim.events.len(), last_line(&sim) as i64)
    };
    assert_eq!(run(), run());
}

/// A pushed bill passes and its law is recorded; a bill nobody strong backs can be defeated
/// or stall, and the fight leaves the exploited class clearer than a quiet reign does.
#[test]
fn laws_are_fought_over() {
    use strata_sim::laws::laws;
    let corvee = laws().iter().position(|l| l.id == "corvee").unwrap();
    let mut pushed = seated(3);
    let mut quiet = seated(3);
    for y in 1..=4 {
        pushed.step(y);
        quiet.step(y);
    }
    pushed.seat.as_mut().unwrap().treasury = 2000.0;
    assert!(pushed.propose(corvee, 5));
    let home = pushed.seat.as_ref().unwrap().region;
    let mut passed = false;
    for y in 5..=20 {
        pushed.push_bill();
        pushed.step(y);
        quiet.step(y);
        if pushed.seat.as_ref().unwrap().enacted.contains(&corvee) {
            passed = true;
            break;
        }
    }
    assert!(passed, "a bill the lords back and the player pushes should pass within 15 years");
    let clar = |s: &strata_sim::history::Sim| s.regions[home].exploited().map(|e| s.regions[home].classes[e].clarity).unwrap_or(0.0);
    assert!(clar(&pushed) > clar(&quiet), "fighting the corvee should teach the villages something");
}

/// War is fought by the economy over years: a much stronger side takes ground, both
/// sides pay, and peace can be made.
#[test]
fn wars_are_fought_over_years() {
    let mut sim = seated(4);
    for y in 1..=30 {
        sim.step(y);
    }
    let me = sim.player_polity().unwrap();
    let target = *sim.neighbours_of(me).first().expect("a neighbour");
    sim.seat.as_mut().unwrap().treasury = 5000.0;
    assert!(sim.player_declare(target, 31));
    assert!(sim.at_war(me, target));
    let before = sim.events.len();
    let mut made_peace = false;
    for y in 31..=60 {
        sim.step(y);
        if sim.wars_on.is_empty() {
            break;
        }
        if y >= 34 && sim.peace_open(0, y)[0] {
            made_peace = sim.make_peace(0, 0, y);
            break;
        }
    }
    assert!(sim.wars_on.is_empty(), "the war should have ended one way or another");
    let _ = made_peace;
    assert!(sim.events[before..].iter().any(|e| matches!(e.kind, strata_sim::society::EventKind::Peace | strata_sim::society::EventKind::Annexation)));
}
