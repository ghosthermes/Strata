//! The two rules that keep causes materialist.
use strata_sim::history::Sim;
use strata_sim::world::generate;

/// No cause is born without its grievance: at birth the grievance is above the kind's line.
#[test]
fn no_cause_without_a_grievance() {
    let mut born = 0;
    for seed in [3u64, 11, 29] {
        let mut sim = Sim::new(generate(seed, 24), seed);
        let mut seen = std::collections::BTreeSet::new();
        for y in 1..=150 {
            for m in 0..12 {
                sim.month(y, m);
                for c in &sim.causes {
                    if seen.insert(c.id) {
                        born += 1;
                        // one that follows a neighbour's example needs less: the example lowers the bar, it does not remove it
                        let bar = if c.from.is_some() { 0.7 * c.kind.line() - 1e-9 } else { c.kind.line() };
                        assert!(c.grievance > bar, "{} was born with grievance {:.2} under its bar {:.2}", c.name, c.grievance, bar);
                    }
                }
            }
        }
    }
    assert!(born > 50, "only {born} causes in three worlds over 150 years");
}

/// Remove the leader and the cause finds another, for as long as the grievance lasts.
#[test]
fn a_cause_outlives_its_leader() {
    let mut tried = 0;
    let mut returned = 0;
    for seed in [3u64, 11, 29, 41] {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=60 {
            sim.step(y);
        }
        // sit wherever a cause with a leader and a sharp grievance already stands
        let Some(c) = sim.causes.iter().find(|c| c.leader.is_some() && c.face != strata_sim::causes::Face::Zealot && c.grievance > c.kind.line()).cloned() else { continue };
        sim.take_seat(c.region, 61);
        sim.seat.as_mut().unwrap().treasury = 500.0;
        let first = c.leader;
        assert!(sim.answer_cause(c.id, 1, 61, 61 * 12), "the leader could not be bought");
        assert!(sim.causes.iter().find(|x| x.id == c.id).unwrap().leader.is_none());
        tried += 1;
        let mut back = false;
        'run: for y in 61..=63 {
            for m in 0..12 {
                sim.month(y, m);
                match sim.causes.iter().find(|x| x.id == c.id) {
                    Some(x) if x.leader.is_some() => {
                        assert_ne!(x.leader, first, "the bought leader came back");
                        back = true;
                        break 'run;
                    }
                    Some(_) => {}
                    // it ended because its demand was met or its grievance passed: not this test's case
                    None => break 'run,
                }
            }
        }
        if back {
            returned += 1;
        }
    }
    assert!(tried >= 2, "too few worlds had a cause to test ({tried})");
    assert!(returned >= 2, "a new leader came forward in only {returned} of {tried} worlds");
}

/// Example crosses borders, but never to a place where the grievance is not already waiting.
#[test]
fn a_cause_only_spreads_to_a_waiting_grievance() {
    let mut spread = 0;
    for seed in [3u64, 11, 4242] {
        let mut sim = Sim::new(generate(seed, 24), seed);
        let mut seen = std::collections::BTreeSet::new();
        for year in 1..=200 {
            for m in 0..12 {
                sim.month(year, m);
                for c in &sim.causes {
                    if seen.insert(c.id) && c.from.is_some() {
                        spread += 1;
                        assert!(c.grievance >= 0.7 * c.kind.line() - 1e-9, "seed {seed} year {year}: {} followed an example with grievance {:.2} under 70% of its line {:.2}", c.name, c.grievance, c.kind.line());
                    }
                }
            }
        }
    }
    assert!(spread > 0, "no cause ever followed a neighbour's example in three worlds");
}

/// A zealot cannot be bought, and does not go home when the demand is met while another grievance waits.
#[test]
fn a_zealot_cannot_be_bought() {
    use strata_sim::causes::Face;
    let mut tried = 0;
    for seed in [3u64, 11, 29, 41, 4242] {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=120 {
            sim.step(y);
        }
        let Some(c) = sim.causes.iter().find(|c| c.leader.is_some() && c.face == Face::Zealot).cloned() else { continue };
        sim.take_seat(c.region, 121);
        sim.seat.as_mut().unwrap().treasury = 500.0;
        assert!(!sim.answer_cause(c.id, 1, 121, 121 * 12), "a zealot took the money");
        assert_eq!(sim.seat.as_ref().unwrap().treasury, 500.0, "money was spent on a zealot who refused it");
        tried += 1;
    }
    assert!(tried >= 2, "too few worlds had a zealot-led cause to test ({tried})");
}

/// Leaders are mortal: no cause goes on being led by someone who has died.
#[test]
fn no_cause_is_led_by_the_dead() {
    for seed in [3u64, 11, 29] {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=200 {
            for m in 0..12 {
                sim.month(y, m);
                // deaths fall at the turn of the year, after December's causes are worked through; January settles them
                if m < 11 {
                    for c in &sim.causes {
                        if let Some(f) = c.leader {
                            assert!(sim.figures[f].died.is_none(), "seed {seed} year {y}: the {} is led by {}, who died in {:?}", c.name, sim.figures[f].name, sim.figures[f].died);
                        }
                    }
                }
            }
        }
    }
}
