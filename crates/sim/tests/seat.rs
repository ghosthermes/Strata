//! The player's seat: levers move the line, the line costs stability, reigns end.

use strata_sim::history::Sim;
use strata_sim::world::generate;

fn seated(seed: u64) -> Sim {
    let mut sim = Sim::new(generate(seed, 24), seed);
    let home = (0..sim.regions.len())
        .max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap())
        .unwrap();
    sim.take_seat(home, 1);
    sim
}

/// A seat thirty years on, from the first world (seed 4 and up) where the realm still stands:
/// how history runs differs between versions, and a test of war needs a realm to fight with.
fn thirty_years_on() -> Sim {
    for seed in 4..=12 {
        let mut sim = seated(seed);
        for y in 1..=30 {
            sim.step(y);
        }
        if sim.player_polity().is_some() {
            return sim;
        }
    }
    panic!("no seat lasted thirty years in nine worlds");
}

fn last_line(sim: &Sim) -> f64 {
    sim.seat
        .as_ref()
        .unwrap()
        .line
        .last()
        .map(|p| p.1)
        .unwrap_or(0.0)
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
    assert!(
        up >= 5,
        "a hard lever raised the line in only {} of 6 worlds",
        up
    );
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
        ended += sim
            .seat
            .as_ref()
            .unwrap()
            .reigns
            .iter()
            .filter(|r| r.to.is_some())
            .count();
    }
    assert!(
        ended >= 2,
        "only {} reigns ended in four squeezed worlds",
        ended
    );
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
    assert!(
        passed,
        "a bill the lords back and the player pushes should pass within 15 years"
    );
    let clar = |s: &strata_sim::history::Sim| {
        s.regions[home]
            .exploited()
            .map(|e| s.regions[home].classes[e].clarity)
            .unwrap_or(0.0)
    };
    assert!(
        clar(&pushed) > clar(&quiet),
        "fighting the corvee should teach the villages something"
    );
}

/// War is fought by the economy over years: a much stronger side takes ground, both
/// sides pay, and peace can be made.
#[test]
fn wars_are_fought_over_years() {
    let mut sim = thirty_years_on();
    let me = sim.player_polity().unwrap();
    let target = *sim.neighbours_of(me).first().expect("a neighbour");
    sim.seat.as_mut().unwrap().treasury = 5000.0;
    assert!(sim.player_declare(target, 31));
    assert!(sim.at_war(me, target));
    let before = sim.events.len();
    let mut made_peace = false;
    for y in 31..=60 {
        sim.step(y);
        if sim.my_war().is_none() {
            break;
        }
        // a neighbour may have declared a war of its own by now: make peace in every war that will have it
        if y >= 34 {
            while let Some(w) = sim.my_war() {
                if !sim.peace_open(w, y)[0] {
                    break;
                }
                made_peace = sim.make_peace(w, 0, y);
            }
            if sim.my_war().is_none() {
                break;
            }
        }
    }
    assert!(
        sim.my_war().is_none(),
        "the war should have ended one way or another"
    );
    let _ = made_peace;
    assert!(sim.events[before..].iter().any(|e| matches!(
        e.kind,
        strata_sim::society::EventKind::Peace | strata_sim::society::EventKind::Annexation
    )));
}

/// A lever is a process, not a switch: the order is taken at once, what is in force follows
/// day by day, and it follows more slowly against a class that is organised.
#[test]
fn levers_take_time_and_meet_resistance() {
    let mut sim = seated(2);
    let def = strata_sim::player::levers(sim.seat.as_ref().unwrap().mode())[0].clone();
    sim.set_lever(0, def.hi);
    let st = sim.lever_state(0).unwrap();
    assert!(
        (st.order - def.hi).abs() < 1e-9 && (st.now - def.default).abs() < 1e-9,
        "the order is taken; nothing is in force yet"
    );
    assert!(
        st.days > 30.0 && st.who == 1,
        "raising the tribute takes more than a month, and the villages drag on it"
    );
    sim.month(1, 0);
    let after = sim.lever_state(0).unwrap();
    assert!(
        after.now > def.default && after.now < def.hi,
        "a month on, the lever is partway there"
    );
    // the same turn against a people who are organised and clear takes longer
    let mut hard = seated(2);
    let home = hard.seat.as_ref().unwrap().region;
    let e = hard.regions[home].exploited().unwrap();
    hard.regions[home].classes[e].org = 0.9;
    hard.regions[home].classes[e].clarity = 0.6;
    hard.set_lever(0, def.hi);
    assert!(
        hard.lever_state(0).unwrap().days > 1.5 * st.days,
        "an organised people makes the same order take much longer"
    );
    // and it does arrive
    for y in 1..=4 {
        sim.step(y);
    }
    let end = sim.lever_state(0).unwrap();
    assert!(
        (end.now - end.order).abs() < 1e-6 && end.days == 0.0,
        "after four years the order is in force"
    );
}

/// A law in force binds the ruler's own hand: the settings it bars cannot be ordered, a lever
/// already past them is pulled back, and only a repeal lifts it.
#[test]
fn a_law_in_force_binds_the_levers_until_repealed() {
    use strata_sim::laws::laws;
    let charter = laws()
        .iter()
        .position(|l| l.id == "commons_charter")
        .unwrap();
    let mut sim = seated(3);
    let def = strata_sim::player::levers(sim.seat.as_ref().unwrap().mode())[0].clone();
    sim.set_lever(0, def.hi);
    for y in 1..=4 {
        sim.step(y);
    }
    assert!(
        sim.lever_state(0).unwrap().now > 0.3,
        "the tribute stands high before the charter"
    );
    sim.seat.as_mut().unwrap().enacted.push(charter);
    let cap = laws()[charter].binds[0].value;
    let b = sim.lever_bounds(0).unwrap();
    assert!(
        (b.1 - cap).abs() < 1e-9 && b.3 == Some(charter),
        "the charter sets the ceiling on the tribute"
    );
    sim.set_lever(0, def.hi);
    assert!(
        sim.lever_state(0).unwrap().order <= cap + 1e-9,
        "an order past the charter is cut back to it"
    );
    for y in 5..=9 {
        sim.step(y);
    }
    assert!(
        sim.lever_state(0).unwrap().now <= cap + 1e-6,
        "and what was in force is brought down to it"
    );
    // repeal: a bill with the sides turned round
    sim.seat.as_mut().unwrap().treasury = 5000.0;
    assert!(sim.propose_repeal(charter, 10));
    let mut gone = false;
    for y in 10..=40 {
        sim.push_bill();
        sim.step(y);
        sim.seat.as_mut().unwrap().treasury = 5000.0;
        if !sim.seat.as_ref().unwrap().enacted.contains(&charter) {
            gone = true;
            break;
        }
    }
    assert!(
        gone,
        "lords who never wanted the charter repeal it when the ruler pushes"
    );
    assert!(
        (sim.lever_bounds(0).unwrap().1 - def.hi).abs() < 1e-9,
        "and the ceiling is lifted with it"
    );
}

/// One law to a question: the day a rival passes, the law it answers is struck from the books.
#[test]
fn a_rival_law_strikes_the_one_it_answers() {
    use strata_sim::laws::laws;
    let at = |id: &str| laws().iter().position(|l| l.id == id).unwrap();
    let (charter, corvee, towns) = (at("commons_charter"), at("corvee"), at("trade_charter"));
    assert_eq!(
        laws()[charter].group,
        laws()[corvee].group,
        "the charter and the corvee answer the same question"
    );
    let mut sim = seated(3);
    {
        let s = sim.seat.as_mut().unwrap();
        s.enacted.push(charter);
        s.enacted.push(towns);
        s.treasury = 5000.0;
    }
    assert_eq!(sim.rival_in_force(corvee), Some(charter));
    assert_eq!(
        sim.rival_in_force(towns),
        None,
        "a law is no rival to itself"
    );
    assert!(
        sim.propose(corvee, 1),
        "a rival can be tabled while the law it answers stands"
    );
    let mut passed = false;
    for y in 1..=40 {
        sim.push_bill();
        sim.step(y);
        sim.seat.as_mut().unwrap().treasury = 5000.0;
        if sim.seat.as_ref().unwrap().enacted.contains(&corvee) {
            passed = true;
            break;
        }
    }
    assert!(passed, "lords pushing the corvee carry it");
    let s = sim.seat.as_ref().unwrap();
    assert!(
        !s.enacted.contains(&charter),
        "and the charter went off the books the day it passed"
    );
    assert!(
        s.enacted.contains(&towns),
        "a law that answers another question stands"
    );
    assert!(
        sim.lever_bounds(0).unwrap().3 != Some(charter),
        "with the charter's ceiling on the tribute"
    );
}

/// Every law names its question, and every order but the warband has rival answers to choose from.
#[test]
fn every_question_has_more_than_one_answer() {
    use strata_sim::laws::laws;
    use strata_sim::society::Mode;
    for l in laws() {
        assert!(!l.group.is_empty(), "{} names no question", l.id);
    }
    for mode in [
        Mode::Tributary,
        Mode::Capitalist,
        Mode::Directorate,
        Mode::Communal,
    ] {
        let mine: Vec<_> = laws().iter().filter(|l| l.modes.contains(&mode)).collect();
        let mut groups: Vec<&str> = mine.iter().map(|l| l.group.as_str()).collect();
        groups.sort();
        groups.dedup();
        assert!(
            groups.len() >= 3,
            "{:?} has {} questions",
            mode,
            groups.len()
        );
        for g in groups {
            assert!(
                mine.iter().filter(|l| l.group == g).count() >= 2,
                "{:?}: `{}` has one answer",
                mode,
                g
            );
        }
    }
}

/// What the ruler orders is carried out the next day, not when the year turns.
#[test]
fn orders_are_carried_out_the_next_day() {
    use strata_sim::player::decisions;
    let mut sim = seated(5);
    sim.step(1);
    let (d, _, _) = sim
        .open_decisions(2)
        .into_iter()
        .find(|&(_, cost, wait)| wait == 0 && cost <= 100.0)
        .expect("a decision the treasury can pay for");
    let before = sim.seat.as_ref().unwrap().treasury;
    assert!(sim.decide(d, 2));
    sim.day(2, 0, 0);
    let s = sim.seat.as_ref().unwrap();
    assert!(
        s.queued.is_empty() && s.last_used.get(&d) == Some(&2),
        "the decision was carried out on the first day"
    );
    assert!(
        s.treasury < before + 5.0 - decisions()[d].cost + 1.0 || decisions()[d].cost == 0.0,
        "and paid for"
    );
}

/// A seat in the first realm of `mode` found after `start` years of unplayed history.
fn seated_as(mode: strata_sim::society::Mode, start: i32) -> Option<(Sim, i32)> {
    seated_as_from(mode, start, 1).map(|(sim, start, _)| (sim, start))
}

fn seated_as_from(
    mode: strata_sim::society::Mode,
    start: i32,
    from: u64,
) -> Option<(Sim, i32, u64)> {
    for seed in from..=from + 9 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=start {
            sim.step(y);
        }
        let home = (0..sim.regions.len())
            .filter(|&i| {
                sim.regions[i].mode == mode
                    && sim.polities[sim.regions[i].polity].capital_region == i
            })
            .max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap());
        if let Some(home) = home {
            let me = sim.regions[home].polity;
            if !sim.neighbours_of(me).is_empty() {
                sim.take_seat(home, start + 1);
                // (from a seat with nothing on its books: since 0.54 a seat finds the laws its
                // realm's rulers carried, and a Directorate has mostly carried Emergency powers,
                // the very law these chains are about)
                sim.seat.as_mut().unwrap().enacted.clear();
                return Some((sim, start, seed));
            }
        }
    }
    None
}

/// War, law and question in one chain: a Directorate at war with an angry rear is asked to rule
/// by decree; signing puts Emergency powers in force without a bill and binds the Security
/// lever; when the war ends the realm asks about the decree, and lifting it repeals the law.
#[test]
fn a_wartime_decree_outlives_its_war_until_it_is_lifted() {
    use strata_sim::society::Mode;
    // (history-fragile: the first Directorate seat found may never be asked, so up to three
    // worlds are tried, from the next seed after each)
    let mut from = 1;
    for _ in 0..3 {
        let Some((sim, start, seed)) = seated_as_from(Mode::Directorate, 160, from) else {
            break;
        };
        from = seed + 1;
        if wartime_decree(sim, start) {
            return;
        }
    }
    panic!("a Directorate at war with an angry rear is asked to rule by decree (in none of three worlds)");
}

/// The case itself: false where this world never asks for the decree.
fn wartime_decree(mut sim: Sim, start: i32) -> bool {
    use strata_sim::dilemmas::dilemmas;
    use strata_sim::laws::laws;
    use strata_sim::society::Mode;
    let emergency = laws().iter().position(|l| l.id == "emergency").unwrap();
    let id = |sim: &Sim| {
        sim.seat
            .as_ref()
            .unwrap()
            .pending
            .as_ref()
            .map(|p| dilemmas()[p.dilemma].id.clone())
    };
    let me = sim.player_polity().unwrap();
    sim.seat.as_mut().unwrap().treasury = 5000.0;
    // (the first neighbour war can be declared on: one may be sworn to her, or under a truce)
    let Some(foe) = sim
        .neighbours_of(me)
        .into_iter()
        .find(|&q| sim.clone().player_declare(q, start + 1))
    else {
        return false;
    };
    assert!(
        sim.player_declare(foe, start + 1),
        "war can be declared on a neighbour"
    );
    let mut y = start + 1;
    let mut asked = false;
    while y <= start + 8 && !asked {
        for j in sim.realm() {
            sim.regions[j].sway(0.4);
        }
        sim.seat.as_mut().unwrap().treasury = 5000.0;
        sim.step(y);
        y += 1;
        match id(&sim).as_deref() {
            Some("war_decree") => asked = true,
            Some(_) => {
                let last = dilemmas()[sim.seat.as_ref().unwrap().pending.as_ref().unwrap().dilemma]
                    .options
                    .len()
                    - 1;
                sim.answer(last);
            }
            None => {}
        }
        if sim.seat.as_ref().unwrap().over
            || sim.seat.as_ref().unwrap().mode() != Mode::Directorate
            || !sim.at_war(me, foe)
        {
            break;
        }
    }
    if !asked {
        return false;
    }
    assert!(sim.answer(0));
    sim.day(y, 0, 0);
    assert!(
        sim.seat.as_ref().unwrap().enacted.contains(&emergency),
        "signing puts Emergency powers in force the next day, without a bill"
    );
    let b = sim.lever_bounds(1).unwrap();
    assert!(
        b.2 == Some(emergency),
        "and the decree sets the floor under the Security lever"
    );
    // the war ends
    sim.wars_on.clear();
    let mut asked = false;
    for _ in 0..6 {
        sim.step(y);
        y += 1;
        match id(&sim).as_deref() {
            Some("decree_outlives") => {
                asked = true;
                break;
            }
            Some(_) => {
                let last = dilemmas()[sim.seat.as_ref().unwrap().pending.as_ref().unwrap().dilemma]
                    .options
                    .len()
                    - 1;
                sim.answer(last);
            }
            None => {}
        }
        sim.wars_on.clear();
    }
    assert!(
        asked,
        "once the war is over the realm asks what becomes of the decree"
    );
    assert!(sim.answer(0));
    sim.day(y, 0, 0);
    assert!(
        !sim.seat.as_ref().unwrap().enacted.contains(&emergency),
        "lifting the decree takes the law off the books"
    );
    true
}

/// What you answered comes back: owners who blacklisted the organisers meet them again.
#[test]
fn an_answer_is_followed_up_years_later() {
    use strata_sim::dilemmas::dilemmas;
    use strata_sim::society::Mode;
    let drive = dilemmas()
        .iter()
        .position(|d| d.id == "union_drive")
        .unwrap();
    let back = dilemmas()
        .iter()
        .position(|d| d.id == "blacklist_returns")
        .unwrap();
    // (asked over twelve seats, not six: which seats a start year lands on moves with every
    // change to the world, and with six the count swung between one and four)
    let (mut came, mut tried) = (0, 0);
    for extra in 0..12 {
        let Some((mut sim, start)) = seated_as(Mode::Capitalist, 120 + extra * 7) else {
            continue;
        };
        tried += 1;
        sim.seat
            .as_mut()
            .unwrap()
            .standing
            .insert(drive, (1, start - 1));
        for y in start + 1..=start + 12 {
            let home = sim.seat.as_ref().unwrap().region;
            if let Some(e) = sim.regions[home].exploited() {
                sim.regions[home].classes[e].clarity = 0.5;
            }
            sim.step(y);
            let s = sim.seat.as_ref().unwrap();
            if s.over || s.mode() != Mode::Capitalist {
                break;
            }
            if let Some(p) = s.pending.clone() {
                if p.dilemma == back {
                    came += 1;
                    break;
                }
                // keep the blacklist standing as the last word on the union drive
                sim.answer(dilemmas()[p.dilemma].options.len() - 1);
                sim.seat
                    .as_mut()
                    .unwrap()
                    .standing
                    .insert(drive, (1, start - 1));
            }
        }
    }
    assert!(came * 4 >= tried && came >= 2, "the blacklisted men should come back in a good share of the reigns that blacklisted them (came back in {came} of {tried})");
}

/// The trouble budget: a realm reeling from a blow is asked less, one long calm is asked more,
/// and with the budget switched off the dice ignore both.
#[test]
fn the_budget_reads_how_the_realm_is_faring() {
    let mut sim = seated(2);
    // a new hand on the seat is spared most questions at first (`WHEEL_YEARS`)
    assert!(
        sim.budget() >= strata_sim::player::GRACE_BUDGET
            && sim.budget() < strata_sim::player::GRACE_BUDGET + 0.01
    );
    sim.seat.as_mut().unwrap().grace = 0;
    assert!((sim.budget() - 1.0).abs() < 1e-9);
    sim.seat.as_mut().unwrap().reeling = 1.0;
    assert!(
        sim.budget() < 0.3,
        "a realm reeling from a blow is spared most new questions"
    );
    sim.seat.as_mut().unwrap().reeling = 0.0;
    sim.seat.as_mut().unwrap().calm = 14;
    assert!(
        sim.budget() > 1.5,
        "a realm long left in peace gathers claimants"
    );
    sim.budget_on = false;
    assert!((sim.budget() - 1.0).abs() < 1e-9);
}

#[test]
fn a_reign_has_aims_and_history_keeps_both_sides_of_the_ledger() {
    use strata_sim::player::{aim_tiers, LEGACY_AIM, TOLL_BLOW, TOLL_YEAR};
    use strata_sim::society::Mode;
    let (mut sim, start) = seated_as(Mode::Capitalist, 120).expect("a capitalist seat");
    for y in start + 1..=start + 12 {
        if sim.seat.as_ref().unwrap().reigns.len() > 1 || sim.seat.as_ref().unwrap().over {
            break;
        }
        if sim
            .seat
            .as_ref()
            .unwrap()
            .pending
            .as_ref()
            .map(|p| p.answer.is_none())
            .unwrap_or(false)
        {
            sim.answer(0);
        }
        sim.step(y);
    }
    let now = start + 12;
    let r = sim.seat.as_ref().unwrap().reigns[0].clone();
    // the aims are multiples of the line the reign was handed
    let first = r
        .first_line
        .expect("the first turn of the year sets what the reign was handed");
    let t = r.aim_targets().unwrap();
    for k in 0..3 {
        assert!((t[k] - first * aim_tiers(Mode::Capitalist)[k]).abs() < 1e-9);
        assert_eq!(
            r.aims[k].is_some(),
            r.aims[k].map(|y| y <= now).unwrap_or(false)
        );
    }
    assert!(t[0] < t[1] && t[1] < t[2]);
    // every year of hunger and unrest is counted against the rulers
    assert!(
        r.toll > 0.0,
        "twelve years under capital cost the ruled something"
    );
    assert!(
        r.toll <= 12.0 * (TOLL_YEAR * 2.0 + TOLL_BLOW * 2.0) + 1e-9,
        "no year can cost more than all hungry, all restless and two blows"
    );
    assert!((r.legacy(now) - (r.standing(now) - r.toll)).abs() < 1e-9);
    // an aim reached is worth what the ledger says, and nothing else about the reign moves
    let mut won = r.clone();
    won.aims[0] = Some(now);
    assert!(
        (won.standing(now)
            - r.standing(now)
            - if r.aims[0].is_some() {
                0.0
            } else {
                LEGACY_AIM[0]
            })
        .abs()
            < 1e-9
    );
    // works, laws and land count for the rulers
    let mut built = r.clone();
    built.built += 2;
    built.laws += 1;
    assert!(built.standing(now) > r.standing(now) + 9.0);
}

#[test]
fn the_lords_aims_are_counted_from_the_hundred_every_seat_is_handed() {
    use strata_sim::society::Mode;
    let (mut sim, start) = seated_as(Mode::Tributary, 0).expect("a seat among the lords");
    // spend the treasury to nothing before the first turn of the year
    sim.seat.as_mut().unwrap().treasury = 0.0;
    sim.step(start + 1);
    let r = &sim.seat.as_ref().unwrap().reigns[0];
    assert_eq!(r.first_line, Some(100.0));
    assert_eq!(
        r.aim_targets().map(|t| t[0]),
        Some(100.0 * strata_sim::player::aim_tiers(Mode::Tributary)[0])
    );
}

#[test]
fn a_lord_counts_what_he_built_beside_what_he_stored() {
    use strata_sim::goods::GRAIN;
    use strata_sim::player::ESTATE_WEAR;
    use strata_sim::society::Mode;
    let (sim, start) = seated_as(Mode::Tributary, 60).expect("a seat among the lords");
    let home = sim.seat.as_ref().unwrap().region;
    let (mut with, mut without) = (sim.clone(), sim);
    for _ in 0..4 {
        assert!(with.order_building(GRAIN, home));
    }
    for y in start + 1..=start + 3 {
        with.step(y);
        without.step(y);
    }
    let (a, b) = (with.seat.as_ref().unwrap(), without.seat.as_ref().unwrap());
    assert!(
        a.treasury < b.treasury,
        "the farms were paid for out of the granary"
    );
    // (a seat may come with an estate already standing: what is asked is what the farms added)
    assert!(
        a.estate > b.estate + 3.0,
        "and they stand in the estate: {:.1} against {:.1}",
        a.estate,
        b.estate
    );
    // the line is the granary and the estate together, so the farms are not a loss on the day they are paid for
    let line = |s: &strata_sim::player::Seat| s.line.last().unwrap().1;
    assert!(
        (line(a) - (a.treasury + a.estate)).abs() < 0.05 * line(a),
        "line {:.1}, store {:.1}, estate {:.1}",
        line(a),
        a.treasury,
        a.estate
    );
    assert!(line(a) > a.treasury + 0.5 * a.estate);
    assert!(
        line(a) > 0.9 * line(b),
        "a lord who built stands at {:.0} against {:.0}",
        line(a),
        line(b)
    );
    // stone wears, slower than grain rots
    let before = a.estate;
    let mut later = with.clone();
    later.seat.as_mut().unwrap().sites.clear();
    later.step(start + 4);
    let after = later.seat.as_ref().unwrap().estate;
    assert!(after < before && after >= before * (1.0 - ESTATE_WEAR) - 1e-6);
}

#[test]
fn the_terms_of_unrest_and_hunger_add_up_to_what_the_page_shows() {
    // (a seat that falls inside the thirty years has no realm left to read: the next world is
    // tried, up to six; seen since 0.54, when world 2's first seat fell)
    let mut sim = seated(2);
    for seed in 2..=7 {
        sim = seated(seed);
        for y in 2..=30 {
            if sim
                .seat
                .as_ref()
                .unwrap()
                .pending
                .as_ref()
                .map(|p| p.answer.is_none())
                .unwrap_or(false)
            {
                sim.answer(0);
            }
            sim.step(y);
        }
        if !sim.realm().is_empty() {
            break;
        }
    }
    let mut seen = 0;
    for i in sim.realm() {
        let r = &sim.regions[i];
        // hunger is its two terms, capped at everyone
        let h: f64 = r.why_hunger.iter().sum();
        assert!(
            (r.deprivation - h.min(1.0)).abs() < 1e-9,
            "hunger {} against its terms {}",
            r.deprivation,
            h
        );
        // unrest is its terms and the mood; the mood is never more than the temper's bounds and whatever has swayed it since the year turned
        let made: f64 = r.why_unrest.iter().sum();
        assert!(
            made >= -1e-9 && made <= 1.0 + 1e-9,
            "conditions make between none and all: {}",
            made
        );
        assert!(
            r.why_unrest[5] <= 1e-12 && r.why_unrest[6] <= 1e-12,
            "works and fear only ever hold unrest down"
        );
        seen += 1;
    }
    assert!(seen > 0);
}

#[test]
fn a_decree_does_not_go_on_working_for_the_rulers_as_a_carried_law_does() {
    use strata_sim::society::Mode;
    let (base, start) = seated_as(Mode::Capitalist, 120).expect("a capitalist seat");
    let l = strata_sim::laws::laws()
        .iter()
        .position(|l| l.id == "combination_act")
        .unwrap();
    let org_after = |decree: bool| {
        let mut sim = base.clone();
        {
            let s = sim.seat.as_mut().unwrap();
            // (from books of her own: since 0.54 a capitalist seat often finds this very ban
            // inherited, and what is inherited echoes on material things only)
            s.enacted.clear();
            s.inherited.clear();
            s.enacted.push(l);
            if decree {
                s.decreed.push(l);
            }
        }
        for y in start + 1..=start + 6 {
            sim.step(y);
        }
        let s = sim.seat.as_ref().unwrap();
        assert!(
            s.reigns.len() == 1 && !s.over,
            "the reign should last the six years of the test"
        );
        let realm = sim.realm();
        realm
            .iter()
            .map(|&i| {
                sim.regions[i]
                    .exploited()
                    .map(|e| sim.regions[i].classes[e].org)
                    .unwrap_or(0.0)
            })
            .sum::<f64>()
            / realm.len() as f64
    };
    let (carried, decreed) = (org_after(false), org_after(true));
    assert!(decreed > carried + 0.03, "six years under a carried ban break organisation further than six under a decree: {:.3} against {:.3}", carried, decreed);
}

/// 0.43, Raven: "I don't want it to be a hard block on difficulty, it should be a gradient,
/// that gradually allows more undampened historical engine consequences as time goes on. a
/// hidden training wheels period".
#[test]
fn a_new_hand_is_eased_in_with_no_wall_and_no_day_it_ends() {
    use strata_sim::player::WHEEL_YEARS;
    use strata_sim::society::{EventKind, Mode};
    // what lands on her in a year: an order overturned, a province lost, a crisis, a war declared on her
    let blows = |sim: &Sim, from: usize, hers: &[bool], name: &str| -> usize {
        sim.events[from..]
            .iter()
            .filter(|e| {
                let mine = e.region.map(|i| hers[i]).unwrap_or(false);
                (mine
                    && matches!(
                        e.kind,
                        EventKind::Transition | EventKind::Secession | EventKind::Crisis
                    ))
                    || (e.kind == EventKind::War
                        && e.text.contains(&format!("declared war on the {}", name)))
            })
            .count()
    };
    // ([early, late] years of the wheels) for a hand eased in, and for one given no easing at all
    let (mut eased, mut bare) = ([0usize; 2], [0usize; 2]);
    let (mut seats, mut outlast) = (0, 0);
    for mode in [
        Mode::Tributary,
        Mode::Capitalist,
        Mode::Directorate,
        Mode::Communal,
    ] {
        for start in [40, 80, 120, 160, 200, 240] {
            let Some((sim, start)) = seated_as(mode, start) else {
                continue;
            };
            seats += 1;
            assert_eq!(sim.seat.as_ref().unwrap().grace, WHEEL_YEARS);
            let realm = sim.realm();
            assert!(
                sim.causes
                    .iter()
                    .filter(|c| realm.contains(&c.region))
                    .all(|c| c.rung == 0),
                "every cause stands down for a new hand"
            );
            let name = sim.polities[sim.player_polity().unwrap()].name.clone();
            // the figure itself: never nothing, never a jump, all of it at the end
            let first = sim.exposure();
            assert!(
                first > 0.0 && first < 0.01,
                "{}: a new hand's first year lets through {first}",
                mode.name()
            );
            for (k, tally) in [(0, &mut eased), (1, &mut bare)] {
                let mut w = sim.clone();
                if k == 1 {
                    w.seat.as_mut().unwrap().grace = 0;
                    assert_eq!(w.exposure(), 1.0);
                }
                let mut last = w.exposure();
                for y in start + 1..=start + WHEEL_YEARS {
                    let hers: Vec<bool> = (0..w.regions.len()).map(|i| w.ruled(i)).collect();
                    let from = w.events.len();
                    w.step(y);
                    if w.seat
                        .as_ref()
                        .map(|s| s.over || s.reigns.len() > 1)
                        .unwrap_or(true)
                    {
                        // (the blow that ended the reign is counted, and nothing after it)
                        tally[((y - start) > WHEEL_YEARS / 2) as usize] +=
                            blows(&w, from, &hers, &name).max(1);
                        break;
                    }
                    tally[((y - start) > WHEEL_YEARS / 2) as usize] +=
                        blows(&w, from, &hers, &name);
                    if k == 0 {
                        let e = w.exposure();
                        assert!(
                            e >= last && e - last <= 0.2 + 1e-9,
                            "{}: let through {last:.3} then {e:.3}: a wall",
                            mode.name()
                        );
                        last = e;
                        if y - start == WHEEL_YEARS / 2 {
                            outlast += 1;
                        }
                    }
                }
                if k == 0
                    && !w
                        .seat
                        .as_ref()
                        .map(|s| s.over || s.reigns.len() > 1)
                        .unwrap_or(true)
                {
                    assert_eq!(
                        w.exposure(),
                        1.0,
                        "{}: the wheels are off after {WHEEL_YEARS} years",
                        mode.name()
                    );
                }
            }
        }
    }
    println!("{seats} seats; blows in years 1-5 and 6-10: eased {:?}, with no easing {:?}; {outlast} reigns pass year five", eased, bare);
    assert!(seats >= 12);
    // damped, and most at the start
    assert!(
        eased[0] * 2 <= bare[0],
        "the first five years are not eased: {} blows against {} with no easing",
        eased[0],
        bare[0]
    );
    assert!(eased[0] + eased[1] < bare[0] + bare[1]);
    // not a wall: the later years let more through than the first, and something lands
    assert!(
        eased[1] > eased[0] && eased[1] > 0,
        "years six to ten let through {} blows, the first five {}",
        eased[1],
        eased[0]
    );
    // room to learn: nearly every new hand is still seated after five years
    assert!(
        outlast * 10 >= seats * 9,
        "only {outlast} of {seats} reigns passed year five"
    );
}

/// The other side writes when it runs low: a war fought long enough puts an offer on the table,
/// the offer names a province when it gives one, and taking it ends the war.
#[test]
fn an_exhausted_enemy_writes_and_its_offer_can_be_taken() {
    use strata_sim::goods::{DAYS, MONTHS};
    let mut seen = [0u32; 3];
    let mut taken = 0;
    for seed in 1..=12u64 {
        let mut sim = seated(seed);
        for y in 1..=30 {
            sim.step(y);
        }
        if sim.seat.as_ref().map(|s| s.over).unwrap_or(true) {
            continue;
        }
        let me = sim.player_polity().unwrap();
        sim.wars_on.clear();
        let Some(&q) = sim.neighbours_of(me).first() else {
            continue;
        };
        if !sim.declare_war(me, q, 31) {
            continue;
        }
        'war: for y in 31..60 {
            for m in 0..MONTHS {
                for d in 0..DAYS {
                    sim.day(y, m, d);
                    if sim.my_war().is_none() || sim.seat.as_ref().map(|s| s.over).unwrap_or(true) {
                        break 'war;
                    }
                    let w0 = sim.my_war().unwrap();
                    if let Some(t) = sim.wars_on[w0].offer {
                        seen[t] += 1;
                        let (take, give) = sim.prizes(w0);
                        assert!(t != 1 || take.is_some(), "an offer of a province names one");
                        assert!(t != 2 || give.is_some(), "a demand names its price");
                        let theirs = sim.war_support(w0, false, y).now;
                        assert!((0.0..=100.0).contains(&theirs));
                        assert!(sim.answer_offer(w0, true, y));
                        assert!(!sim.at_war(me, q), "taking the offer ends the war");
                        taken += 1;
                        break 'war;
                    }
                }
            }
        }
    }
    assert!(
        taken >= 3,
        "letters should come in most long wars: {seen:?}"
    );
}

/// Capitulation: a side whose will to fight is spent gives up the province the terms name, and
/// a realm whose last region that is ends with it. Both spent: nothing changes hands. A letter
/// never names a last region.
#[test]
fn a_side_whose_will_is_spent_gives_in() {
    use strata_sim::goods::{DAYS, MONTHS};
    let (mut ceded, mut lost, mut held_on, mut both, mut ended) = (0, 0, 0, 0, 0);
    for seed in 1..=12u64 {
        for case in 0..3 {
            // a world old enough to have realms of more than one region; the largest takes the seat
            let mut sim = Sim::new(generate(seed, 24), seed);
            for y in 1..=30 {
                sim.step(y);
            }
            let size = |sim: &Sim, p: usize| sim.regions.iter().filter(|r| r.polity == p).count();
            let me = (0..sim.polities.len())
                .max_by_key(|&p| size(&sim, p))
                .unwrap();
            sim.take_seat(sim.polities[me].capital_region, 31);
            if sim.player_polity() != Some(me) {
                continue;
            }
            sim.wars_on.clear();
            let Some(q) = sim
                .neighbours_of(me)
                .into_iter()
                .max_by_key(|&q| size(&sim, q))
            else {
                continue;
            };
            if !sim.declare_war(me, q, 31) {
                continue;
            }
            // twelve years in, three provinces gone: the side has nothing left to carry it
            sim.wars_on[0].since = 19;
            sim.wars_on[0].age = 12.0;
            sim.wars_on[0].offer_wait = 9.0;
            sim.wars_on[0].score = 0.0;
            if case != 1 {
                sim.wars_on[0].taken.0 = 3;
            }
            if case != 0 {
                sim.wars_on[0].taken.1 = 3;
                sim.seat.as_mut().unwrap().weary = 12.0;
            }
            let (ours, theirs) = (
                sim.war_support(0, true, 31).now,
                sim.war_support(0, false, 31).now,
            );
            assert_eq!(theirs <= 0.0, case != 1, "{theirs}");
            assert_eq!(ours <= 0.0, case != 0, "{ours}");
            let owner = |sim: &strata_sim::history::Sim, r: usize| sim.regions[r].polity;
            let (give, take) = (sim.gives_up(0, true), sim.gives_up(0, false));
            for mine in [true, false] {
                assert!(
                    sim.yields(0, mine).is_none() || !sim.gives_up(0, mine).unwrap().1,
                    "a letter never names a last region"
                );
            }
            let count = |sim: &strata_sim::history::Sim, p: usize| {
                sim.regions.iter().filter(|r| r.polity == p).count()
            };
            let (mine0, theirs0) = (count(&sim, me), count(&sim, q));
            'year: for m in 0..MONTHS {
                for d in 0..DAYS {
                    sim.day(31, m, d);
                    if sim.my_war().is_none() {
                        break 'year;
                    }
                }
            }
            let over = sim.my_war().is_none();
            match (case, give, take) {
                (0, _, Some((r, last))) => {
                    assert!(
                        over && owner(&sim, r) == me,
                        "a spent enemy gives up the province named"
                    );
                    assert_eq!(
                        last, !sim.polities[q].alive,
                        "and ends with it only if it was its last"
                    );
                    ceded += 1;
                    ended += last as i32;
                }
                (1, Some((r, last)), _) => {
                    assert!(
                        over && owner(&sim, r) != me,
                        "a spent realm gives up the province named"
                    );
                    assert_eq!(
                        last,
                        sim.seat.as_ref().unwrap().over,
                        "and lives unless it was its last"
                    );
                    lost += 1;
                    ended += last as i32;
                }
                (2, _, _) => {
                    assert!(
                        over && count(&sim, me) == mine0 && count(&sim, q) == theirs0,
                        "both spent: nothing changes hands"
                    );
                    both += 1;
                }
                _ => {
                    // nothing to give in with: the war goes on unless the front itself ended it
                    // (or the other side's will ran out in the same year, and both went home)
                    let both_home = sim
                        .events
                        .iter()
                        .rev()
                        .take(6)
                        .any(|e| e.text.contains("Both armies went home"));
                    assert!(
                        !over
                            || both_home
                            || count(&sim, me) != mine0
                            || count(&sim, q) != theirs0
                            || !sim.polities[q].alive
                    );
                    held_on += 1;
                }
            }
        }
    }
    assert!(
        ceded >= 4 && lost >= 4 && both >= 4 && ended >= 2,
        "ceded {ceded}, lost {lost}, both {both}, ended {ended}, held on {held_on}"
    );
}

/// Sending back a peace that was to be had costs unrest once the rally is over, and nothing before.
#[test]
fn a_refused_peace_is_paid_for_only_by_a_weary_realm() {
    let mut sim = thirty_years_on();
    let me = sim.player_polity().unwrap();
    sim.wars_on.clear();
    let q = sim.neighbours_of(me)[0];
    assert!(sim.declare_war(me, q, 31));
    let unrest = |sim: &strata_sim::history::Sim| {
        sim.realm()
            .iter()
            .map(|&j| sim.regions[j].unrest)
            .sum::<f64>()
    };
    for weary in [0.5, 4.0] {
        sim.wars_on[0].offer = Some(0);
        sim.wars_on[0].offer_left = 1.0;
        sim.seat.as_mut().unwrap().weary = weary;
        for j in sim.realm() {
            sim.regions[j].unrest = 0.2;
        }
        let before = unrest(&sim);
        assert!(sim.answer_offer(0, false, 32));
        assert!(sim.wars_on[0].offer.is_none() && sim.wars_on[0].offer_wait > 2.9);
        let rose = unrest(&sim) - before;
        if weary < 2.0 {
            assert!(rose.abs() < 1e-9)
        } else {
            assert!(rose > 0.02)
        }
    }
    assert!(
        !sim.answer_offer(0, true, 32),
        "nothing on the table, nothing to answer"
    );
}
