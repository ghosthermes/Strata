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
