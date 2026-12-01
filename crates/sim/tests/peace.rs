//! Item 311, first slice: a peace is a set of concessions weighed against a side's position.
//! A realm can be humbled or made to pay without a province changing hands, a side that gives
//! in is always humbled, and nothing is signed that a position does not command.

use strata_sim::history::Sim;
use strata_sim::war::{Deal, HUMBLED_ORG, HUMBLED_TRUCE, REPARATIONS, TRUCE, W_HUMBLE, W_PAY, W_PROVINCE};
use strata_sim::world::generate;

/// A world thirty years old, the largest realm played, at war with its largest neighbour.
fn at_war(seed: u64) -> Option<(Sim, usize, usize)> {
    let mut sim = Sim::new(generate(seed, 24), seed);
    for y in 1..=30 {
        sim.step(y);
    }
    let size = |sim: &Sim, p: usize| sim.regions.iter().filter(|r| r.polity == p).count();
    let me = (0..sim.polities.len()).filter(|&p| sim.polities[p].alive).max_by_key(|&p| size(&sim, p))?;
    sim.take_seat(sim.polities[me].capital_region, 31);
    if sim.player_polity() != Some(me) {
        return None;
    }
    sim.wars_on.clear();
    let q = sim.neighbours_of(me).into_iter().max_by_key(|&q| size(&sim, q))?;
    sim.declare_war(me, q, 31).then_some((sim, me, q))
}

fn rulers(sim: &Sim, p: usize) -> f64 {
    let rs: Vec<f64> = sim.regions.iter().filter(|r| r.polity == p).filter_map(|r| r.ruling().map(|k| r.classes[k].org)).collect();
    rs.iter().sum::<f64>() / rs.len().max(1) as f64
}

#[test]
fn a_position_commands_what_it_weighs_and_no_more() {
    let mut asked = 0;
    for seed in 1..=16u64 {
        let Some((mut sim, _, _)) = at_war(seed) else { continue };
        // (an enemy already worn down by its own troubles is another case: an even front
        // commands what its exhaustion gives, and this test is about a fresh one)
        sim.wars_on[0].score = 0.0;
        if sim.position(0, true, 31) > 1.0 {
            continue;
        }
        asked += 1;
        let (humble, pay, land) = (Deal { humble: true, ..Deal::default() }, Deal { pay: true, ..Deal::default() }, Deal { province: true, ..Deal::default() });
        // an even front against a fresh enemy commands nothing
        sim.wars_on[0].score = 0.0;
        assert!(sim.position(0, true, 31) < W_HUMBLE, "seed {seed}: an even front commands {}", sim.position(0, true, 31));
        assert!(!sim.deal_open(0, true, humble, 31) && !sim.deal_open(0, true, land, 31));
        assert!(sim.deal_open(0, true, Deal::default(), 31), "a white peace at an even front");
        // a front a third won commands a humbling, not a province
        sim.wars_on[0].score = 0.3;
        assert!(sim.deal_open(0, true, humble, 31) && !sim.deal_open(0, true, land, 31) && !sim.deal_open(0, true, Deal { humble: true, pay: true, province: false }, 31));
        // half won: a province, as it always did, or reparations; not both
        sim.wars_on[0].score = 0.5;
        assert!(sim.deal_open(0, true, land, 31) && sim.deal_open(0, true, pay, 31));
        assert!(!sim.deal_open(0, true, Deal { province: true, pay: true, humble: false }, 31));
        assert!((W_PROVINCE + W_PAY) > 50.0);
        // and from the losing side: a white peace is refused, a humbling is heard, a province always
        sim.wars_on[0].score = -0.3;
        assert!(!sim.deal_open(0, false, Deal::default(), 31), "they do not sign a white peace while ahead");
        assert!(sim.deal_open(0, false, humble, 31), "being humbled weighs what a third of the front has won them");
        sim.wars_on[0].score = -0.6;
        assert!(!sim.deal_open(0, false, humble, 31) && sim.deal_open(0, false, Deal { humble: true, pay: true, province: false }, 31));
        // (a province offered is always taken, while she has one to offer that is not her last)
        assert_eq!(sim.deal_open(0, false, land, 31), sim.prizes(0).1.is_some() && sim.realm().len() > 1 || sim.peace_open(0, 31)[2]);
    }
    assert!(asked >= 4, "only {asked} wars to ask");
}

#[test]
fn a_realm_humbled_keeps_its_land_and_its_rulers_stand_weaker() {
    let mut asked = 0;
    for seed in 1..=8u64 {
        let Some((mut sim, me, q)) = at_war(seed) else { continue };
        asked += 1;
        sim.wars_on[0].score = 0.7;
        let held = |sim: &Sim, p: usize| sim.regions.iter().filter(|r| r.polity == p).count();
        let (land, org, mine) = (held(&sim, q), rulers(&sim, q), rulers(&sim, me));
        assert!(sim.propose_peace(0, true, Deal { humble: true, pay: true, province: false }, 31));
        assert!(sim.wars_on.is_empty());
        assert_eq!(held(&sim, q), land, "no province changed hands");
        assert!((org - rulers(&sim, q) - HUMBLED_ORG).abs() < 0.03, "seed {seed}: their rulers {org:.2} to {:.2}", rulers(&sim, q));
        assert!((mine - rulers(&sim, me)).abs() < 1e-9, "the winner's rulers are as they were");
        assert_eq!(sim.truce_between(me, q), 31 + HUMBLED_TRUCE);
        assert!(HUMBLED_TRUCE > TRUCE);
        // reparations: paid by the day into her treasury for as long as the truce holds
        let d = sim.dues.iter().find(|d| d.from == q && d.to == me).expect("reparations owed");
        assert_eq!(d.until, 31 + HUMBLED_TRUCE);
        assert!((d.yearly - REPARATIONS * sim.upkeep_of(q)).abs() < 1e-9);
        let (yearly, theirs) = (d.yearly, sim.polities[q].purse.treasury);
        let before = sim.seat.as_ref().unwrap().book[strata_sim::player::B_WAR];
        sim.month(31, 0);
        let got = sim.seat.as_ref().unwrap().book[strata_sim::player::B_WAR] - before;
        assert!(got >= 0.0 && got <= yearly / 12.0 + 1e-6, "a month brought {got:.2} of {yearly:.0} a year");
        if theirs > yearly {
            assert!((got - yearly / 12.0).abs() < 0.05, "seed {seed}: a month brought {got:.2}, a twelfth of {yearly:.0} was owed");
        }
    }
    assert!(asked >= 4, "only {asked} wars to ask");
}

#[test]
fn a_side_that_gives_in_is_humbled() {
    let mut seen = 0;
    for seed in 1..=10u64 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=200 {
            sim.step(y);
        }
        for e in sim.events.iter().filter(|e| e.text.contains("gave in")) {
            // (a realm that gave in with one province left is gone, and nobody is left to humble)
            let gone = sim.polities.iter().any(|p| !p.alive && e.text.contains(&format!("The {} could no longer", p.name)));
            if gone {
                continue;
            }
            // the peace that follows it in the same year says so
            let peace = sim.events.iter().find(|p| p.year == e.year && p.text.contains("made peace after") && p.text.contains("was humbled before"));
            assert!(peace.is_some(), "seed {seed}, year {}: a side gave in and was not humbled", e.year);
            seen += 1;
        }
    }
    assert!(seen >= 3, "only {seen} capitulations in ten worlds");
}
