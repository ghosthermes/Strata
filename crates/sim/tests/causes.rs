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
    // twelve worlds, not four: under the councils' own rules (0.44) fewer worlds keep a cause
    // with a leader and a sharp grievance at year 60, so four was too few to find one
    for seed in [3u64, 11, 29, 41, 5, 7, 13, 17, 19, 23, 31, 37] {
        if tried >= 4 {
            break;
        }
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=60 {
            sim.step(y);
        }
        // sit wherever a cause with a leader and a sharp grievance already stands
        let Some(c) = sim.causes.iter().find(|c| c.leader.is_some() && c.face != strata_sim::causes::Face::Zealot && c.grievance > c.kind.line()).cloned() else { continue };
        sim.take_seat(c.region, 61);
        sim.seat.as_mut().unwrap().treasury = 500.0;
        let first = c.leader;
        assert!(sim.answer_cause(c.id, 1, 61, 61 * 12), "the leader could not be asked");
        // a pension can be refused (0.22): then nothing is spent and he is never asked again
        if !sim.last_try.unwrap().ok {
            assert_eq!(sim.seat.as_ref().unwrap().treasury, 500.0);
            assert!(!sim.answer_cause(c.id, 1, 61, 61 * 12), "a leader who read the offer out was asked again");
            continue;
        }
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
    // (which worlds have a zealot at the head of a cause in year 120 is their history's
    // business: the test looks through twenty and takes the first three)
    for seed in (1..=16u64).chain([29, 41, 4242]) {
        if tried >= 3 {
            break;
        }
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

/// Hunger is what a bread cause lives on. Feed the district in one copy of the world and
/// leave it hungry in another: where it is fed the cause is gone within the year, and where
/// it is not, the cause mostly lives on.
#[test]
fn a_bread_cause_fades_when_hunger_ends() {
    use strata_sim::causes::{Face, Kind};
    use strata_sim::goods::GRAIN;
    let (mut tried, mut gone_fed, mut gone_hungry) = (0, 0, 0);
    for seed in [3u64, 11, 29, 41, 77, 909, 4242, 5150] {
        let mut sim = Sim::new(generate(seed, 24), seed);
        let mut last = -100;
        for y in 1..=240 {
            sim.step(y);
            if y - last < 25 {
                continue;
            }
            // (a zealot takes up the next grievance by design, so his cause is not a fair case)
            let Some(c) = sim.causes.iter().find(|c| c.kind == Kind::Bread && c.face != Face::Zealot && c.grievance > c.kind.line()).cloned() else { continue };
            last = y;
            let (mut fed, mut hungry) = (sim.clone(), sim.clone());
            for m in 0..12 {
                // the intervention: grain arrives, and nobody in this district goes short
                let r = &mut fed.regions[c.region];
                r.deprivation = 0.0;
                r.market.shortage[GRAIN] = 0.0;
                r.market.stock[GRAIN] = r.market.stock[GRAIN].max(r.market.demand[GRAIN]);
                fed.month(y + 1, m);
                hungry.month(y + 1, m);
            }
            tried += 1;
            if !fed.causes.iter().any(|x| x.id == c.id && x.kind == Kind::Bread) {
                gone_fed += 1;
            }
            if !hungry.causes.iter().any(|x| x.id == c.id && x.kind == Kind::Bread) {
                gone_hungry += 1;
            }
        }
    }
    println!("bread causes tried {tried}: gone within the year when fed {gone_fed}, when left hungry {gone_hungry}");
    assert!(tried >= 12, "too few bread causes to judge ({tried})");
    assert!(gone_fed * 10 >= tried * 9, "fed, only {gone_fed} of {tried} bread causes were gone within the year");
    // (some go anyway: a granary gets built, a rising burns out, the district collapses)
    assert!(gone_hungry * 10 <= tried * 7 && (gone_fed - gone_hungry) * 10 >= tried * 3, "left hungry, {gone_hungry} of {tried} bread causes were gone anyway, against {gone_fed} when fed: the cause does not hang on its grievance");
}

/// The adventurer rule. An adventurer only takes up a cause where order is already breaking
/// down, or arrives from next door to ride a grievance that was waiting; he can be bought;
/// and he takes causes to a rising whatever they began as.
#[test]
fn an_adventurer_needs_disorder_and_can_be_bought() {
    use strata_sim::causes::Face;
    let (mut seen_n, mut arrived, mut risings_beyond, mut bought) = (0, 0, 0, 0);
    for seed in [3u64, 11, 29, 41, 4242] {
        let mut sim = Sim::new(generate(seed, 24), seed);
        let mut seen = std::collections::BTreeSet::new();
        let mut tried_buying = false;
        for y in 1..=220 {
            for m in 0..12 {
                let before: Vec<f64> = sim.regions.iter().map(|r| r.unrest).collect();
                sim.month(y, m);
                for c in &sim.causes {
                    if c.face != Face::Adventurer {
                        continue;
                    }
                    if c.rung == 2 && c.kind.top_rung() < 2 {
                        risings_beyond += 1;
                    }
                    if !seen.insert(c.id) {
                        continue;
                    }
                    seen_n += 1;
                    if c.from.is_some() && c.born == y {
                        // he came from the ashes next door: the grievance here was already open
                        arrived += 1;
                        assert!(c.grievance >= 0.7 * c.kind.line() - 1e-9, "seed {seed} year {y}: an adventurer arrived at the head of the {} with no grievance to ride ({:.2})", c.name, c.grievance);
                    } else {
                        // (unrest is read after the month's other business, so a little slack; and
                        // the month may have ended in a change of order that emptied the streets)
                        let unrest = sim.regions[c.region].unrest.max(before[c.region]);
                        assert!(unrest >= 0.45, "seed {seed} year {y}: an adventurer took up the {} where the streets were calm (unrest {:.2})", c.name, unrest);
                    }
                }
            }
            if !tried_buying && y > 60 {
                if let Some(c) = sim.causes.iter().find(|c| c.leader.is_some() && c.face == Face::Adventurer).cloned() {
                    let mut fork = sim.clone();
                    fork.take_seat(c.region, y + 1);
                    fork.seat.as_mut().unwrap().treasury = 500.0;
                    if fork.ruled(c.region) {
                        tried_buying = true;
                        assert!(fork.answer_cause(c.id, 1, y + 1, (y + 1) * 12), "seed {seed} year {y}: an adventurer refused the money");
                        assert!(fork.seat.as_ref().unwrap().treasury < 500.0, "an adventurer was bought for nothing");
                        bought += 1;
                    }
                }
            }
        }
    }
    println!("adventurer-led causes {seen_n}, of which arrived from next door {arrived}; risings from causes that would have stopped at a strike {risings_beyond}; bought {bought}");
    assert!(seen_n >= 10, "too few adventurers to judge ({seen_n})");
    assert!(bought >= 2, "too few worlds had an adventurer to buy ({bought})");
    assert!(risings_beyond > 0, "no adventurer ever took a cause past where it would have stopped");
}

/// Repression works about as often as its odds say, the odds follow the realm's own figures,
/// and a repression that fails leaves the cause stronger and a rung higher.
#[test]
fn repression_can_fail_and_the_odds_are_the_realms_own() {
    let (mut tries, mut worked, mut said) = (0, 0, 0.0);
    for seed in 1..=40u64 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=60 {
            sim.step(y);
        }
        let Some(c) = sim.causes.iter().find(|c| c.rung < 2 && c.strength > 0.15).cloned() else { continue };
        sim.take_seat(c.region, 61);
        if !sim.ruled(c.region) {
            continue;
        }
        let k = sim.causes.iter().position(|x| x.id == c.id).unwrap();
        // as it stands once the seat is taken
        let c = sim.causes[k].clone();
        if c.rung == 2 {
            continue;
        }
        let odds = sim.answer_odds(k, 2);
        assert!((0.1..=0.95).contains(&odds));
        // more armed force in the place, better odds; a better organised class, worse
        let mut armed = sim.clone();
        armed.regions[c.region].state_share += 0.1;
        assert!(armed.answer_odds(k, 2) >= odds);
        let mut organised = sim.clone();
        let r = &mut organised.regions[c.region];
        if let Some(e) = r.class(c.class) {
            r.classes[e].org = 0.99;
        }
        assert!(organised.answer_odds(k, 2) <= odds);
        let unrest = sim.regions[c.region].unrest;
        assert!(sim.answer_cause(c.id, 2, 61, 61 * 12));
        let t = sim.last_try.unwrap();
        assert_eq!((t.id, t.what), (c.id, 2));
        let after = sim.causes.iter().find(|x| x.id == c.id).unwrap();
        tries += 1;
        said += t.odds;
        if t.ok {
            worked += 1;
            assert!(after.rung == 0 && after.strength < c.strength);
        } else {
            assert!(after.rung == c.rung + 1 && after.strength >= c.strength && after.leader == c.leader);
        }
        // a failed try acts on material things only: no unrest is added by the choice itself
        assert!(t.ok || sim.regions[c.region].unrest == unrest);
    }
    assert!(tries >= 15, "too few causes to judge by: {tries}");
    let (rate, mean) = (worked as f64 / tries as f64, said / tries as f64);
    assert!(worked > 0 && worked < tries, "repression should both work and fail: {worked} of {tries}");
    assert!((rate - mean).abs() < 0.3, "it worked {rate:.2} of the time against odds of {mean:.2}");
}

/// Repression is paid for whether or not it works, costs more against a stronger cause, and is
/// refused when the treasury cannot cover it (item 574: it was free, and one player pressed it
/// 1,538 times in a single year).
#[test]
fn repression_is_paid_for_either_way_and_refused_without_the_money() {
    let mut tried = 0;
    for seed in 1..=40u64 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=60 {
            sim.step(y);
        }
        let Some(c) = sim.causes.iter().find(|c| c.rung < 2 && c.strength > 0.15).cloned() else { continue };
        sim.take_seat(c.region, 61);
        if !sim.ruled(c.region) {
            continue;
        }
        let Some(c) = sim.causes.iter().find(|x| x.id == c.id && x.rung < 2).cloned() else { continue };
        let cost = sim.repress_cost(&c);
        assert!(cost >= 6.0, "seed {seed}: repression costs {cost}");
        let mut stronger = c.clone();
        stronger.strength = (c.strength + 0.3).min(1.0);
        assert!(sim.repress_cost(&stronger) >= cost);
        // a treasury that cannot cover it is refused, and nothing is tried
        let mut broke = sim.clone();
        broke.seat.as_mut().unwrap().treasury = cost - 1.0;
        broke.last_try = None;
        assert!(!broke.answer_cause(c.id, 2, 61, 61 * 12), "seed {seed}: repression on credit");
        assert!(broke.last_try.is_none());
        assert_eq!(broke.seat.as_ref().unwrap().treasury, cost - 1.0);
        // one that can pays the whole price, whatever the roll says
        sim.seat.as_mut().unwrap().treasury = 500.0;
        assert!(sim.answer_cause(c.id, 2, 61, 61 * 12));
        let left = sim.seat.as_ref().unwrap().treasury;
        assert!((500.0 - left - cost).abs() < 1e-6, "seed {seed}: paid {} for a repression priced {cost}", 500.0 - left);
        tried += 1;
    }
    assert!(tried >= 15, "too few causes to judge by: {tried}");
}
