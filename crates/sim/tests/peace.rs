//! Item 311, first slice: a peace is a set of concessions weighed against a side's position.
//! A realm can be humbled or made to pay without a province changing hands, a side that gives
//! in is always humbled, and nothing is signed that a position does not command.

use strata_sim::history::Sim;
use strata_sim::war::{
    Deal, ANNEX_MOST, HUMBLED_ORG, HUMBLED_TRUCE, REPARATIONS, SUBJECT_TRIBUTE, TRUCE, W_ANNEX,
    W_HUMBLE, W_PAY, W_PROVINCE, W_SUBJECT,
};
use strata_sim::world::generate;

/// A world thirty years old, the largest realm played, at war with its largest neighbour.
fn at_war(seed: u64) -> Option<(Sim, usize, usize)> {
    let mut sim = Sim::new(generate(seed, 24), seed);
    for y in 1..=30 {
        sim.step(y);
    }
    let size = |sim: &Sim, p: usize| sim.regions.iter().filter(|r| r.polity == p).count();
    let me = (0..sim.polities.len())
        .filter(|&p| sim.polities[p].alive)
        .max_by_key(|&p| size(&sim, p))?;
    sim.take_seat(sim.polities[me].capital_region, 31);
    if sim.player_polity() != Some(me) {
        return None;
    }
    sim.wars_on.clear();
    let q = sim
        .neighbours_of(me)
        .into_iter()
        .max_by_key(|&q| size(&sim, q))?;
    // (0.42: declared for everything a war can name, so these tests read the table and not
    // the goal; tests/goals.rs reads the goal)
    let wide = Deal {
        humble: true,
        pay: true,
        subject: true,
        province: size(&sim, q) > 1,
        ..Deal::default()
    };
    sim.declare_for(me, q, wide, 31).then_some((sim, me, q))
}

fn rulers(sim: &Sim, p: usize) -> f64 {
    // (under the councils a lost war takes from the assemblies, not the cadre: 0.42)
    let who = |r: &strata_sim::history::Region| {
        if r.mode == strata_sim::society::Mode::Communal {
            r.class(strata_sim::society::ClassKind::Commoners)
        } else {
            r.ruling()
        }
    };
    let rs: Vec<f64> = sim
        .regions
        .iter()
        .filter(|r| r.polity == p)
        .filter_map(|r| who(r).map(|k| r.classes[k].org))
        .collect();
    rs.iter().sum::<f64>() / rs.len().max(1) as f64
}

#[test]
fn a_position_commands_what_it_weighs_and_no_more() {
    let mut asked = 0;
    for seed in 1..=16u64 {
        let Some((mut sim, _, _)) = at_war(seed) else {
            continue;
        };
        // (an enemy already worn down by its own troubles is another case: an even front
        // commands what its exhaustion gives, and this test is about a fresh one)
        sim.wars_on[0].score = 0.0;
        if sim.position(0, true, 31) > 1.0 {
            continue;
        }
        asked += 1;
        let (humble, pay, land) = (
            Deal {
                humble: true,
                ..Deal::default()
            },
            Deal {
                pay: true,
                ..Deal::default()
            },
            Deal {
                province: true,
                ..Deal::default()
            },
        );
        // an even front against a fresh enemy commands nothing
        sim.wars_on[0].score = 0.0;
        assert!(
            sim.position(0, true, 31) < W_HUMBLE,
            "seed {seed}: an even front commands {}",
            sim.position(0, true, 31)
        );
        assert!(!sim.deal_open(0, true, humble, 31) && !sim.deal_open(0, true, land, 31));
        assert!(
            sim.deal_open(0, true, Deal::default(), 31),
            "a white peace at an even front"
        );
        // a front a third won commands a humbling, not a province
        sim.wars_on[0].score = 0.3;
        assert!(
            sim.deal_open(0, true, humble, 31)
                && !sim.deal_open(0, true, land, 31)
                && !sim.deal_open(
                    0,
                    true,
                    Deal {
                        humble: true,
                        pay: true,
                        ..Deal::default()
                    },
                    31
                )
        );
        // half won: a province, as it always did, or reparations; not both
        sim.wars_on[0].score = 0.5;
        assert!(sim.deal_open(0, true, land, 31) && sim.deal_open(0, true, pay, 31));
        assert!(!sim.deal_open(
            0,
            true,
            Deal {
                province: true,
                pay: true,
                ..Deal::default()
            },
            31
        ));
        assert!((W_PROVINCE + W_PAY) > 50.0);
        // and from the losing side: a white peace is refused, a humbling is heard, a province always
        sim.wars_on[0].score = -0.3;
        assert!(
            !sim.deal_open(0, false, Deal::default(), 31),
            "they do not sign a white peace while ahead"
        );
        assert!(
            sim.deal_open(0, false, humble, 31),
            "being humbled weighs what a third of the front has won them"
        );
        sim.wars_on[0].score = -0.6;
        assert!(
            !sim.deal_open(0, false, humble, 31)
                && sim.deal_open(
                    0,
                    false,
                    Deal {
                        humble: true,
                        pay: true,
                        ..Deal::default()
                    },
                    31
                )
        );
        // (a province offered is always taken, while she has one to offer that is not her last)
        assert_eq!(
            sim.deal_open(0, false, land, 31),
            sim.prizes(0).1.is_some() && sim.realm().len() > 1 || sim.peace_open(0, 31)[2]
        );
    }
    assert!(asked >= 4, "only {asked} wars to ask");
}

#[test]
fn a_realm_humbled_keeps_its_land_and_its_rulers_stand_weaker() {
    let mut asked = 0;
    for seed in 1..=8u64 {
        let Some((mut sim, me, q)) = at_war(seed) else {
            continue;
        };
        asked += 1;
        sim.wars_on[0].score = 0.7;
        let held = |sim: &Sim, p: usize| sim.regions.iter().filter(|r| r.polity == p).count();
        let (land, org, mine) = (held(&sim, q), rulers(&sim, q), rulers(&sim, me));
        assert!(sim.propose_peace(
            0,
            true,
            Deal {
                humble: true,
                pay: true,
                ..Deal::default()
            },
            31
        ));
        assert!(sim.wars_on.is_empty());
        assert_eq!(held(&sim, q), land, "no province changed hands");
        assert!(
            (org - rulers(&sim, q) - HUMBLED_ORG).abs() < 0.03,
            "seed {seed}: their rulers {org:.2} to {:.2}",
            rulers(&sim, q)
        );
        assert!(
            (mine - rulers(&sim, me)).abs() < 1e-9,
            "the winner's rulers are as they were"
        );
        assert_eq!(sim.truce_between(me, q), 31 + HUMBLED_TRUCE);
        assert!(HUMBLED_TRUCE > TRUCE);
        // reparations: paid by the day into her treasury for as long as the truce holds
        let d = sim
            .dues
            .iter()
            .find(|d| d.from == q && d.to == me)
            .expect("reparations owed");
        assert_eq!(d.until, 31 + HUMBLED_TRUCE);
        assert!((d.yearly - REPARATIONS * sim.upkeep_of(q)).abs() < 1e-9);
        let (yearly, theirs) = (d.yearly, sim.polities[q].purse.treasury);
        let before = sim.seat.as_ref().unwrap().book[strata_sim::player::B_WAR];
        sim.month(31, 0);
        let got = sim.seat.as_ref().unwrap().book[strata_sim::player::B_WAR] - before;
        assert!(
            got >= 0.0 && got <= yearly / 12.0 + 1e-6,
            "a month brought {got:.2} of {yearly:.0} a year"
        );
        if theirs > yearly {
            assert!(
                (got - yearly / 12.0).abs() < 0.05,
                "seed {seed}: a month brought {got:.2}, a twelfth of {yearly:.0} was owed"
            );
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
            let gone = sim
                .polities
                .iter()
                .any(|p| !p.alive && e.text.contains(&format!("The {} could no longer", p.name)));
            if gone {
                continue;
            }
            // the peace that follows it in the same year says so
            let peace = sim.events.iter().find(|p| {
                p.year == e.year
                    && p.text.contains("made peace after")
                    && p.text.contains("was humbled before")
            });
            assert!(
                peace.is_some(),
                "seed {seed}, year {}: a side gave in and was not humbled",
                e.year
            );
            seen += 1;
        }
    }
    assert!(seen >= 3, "only {seen} capitulations in ten worlds");
}

// Item 311, second slice (0.41): a beaten realm can be made a subject in place of losing land,
// and a small realm can be taken whole.

fn held(sim: &Sim, p: usize) -> usize {
    sim.regions.iter().filter(|r| r.polity == p).count()
}

#[test]
fn a_beaten_realm_made_a_subject_keeps_its_land_pays_tribute_and_fights_beside_its_overlord() {
    let (mut asked, mut called, mut shielded) = (0, 0, 0);
    for seed in 1..=12u64 {
        let Some((mut sim, me, q)) = at_war(seed) else {
            continue;
        };
        let ask = Deal {
            subject: true,
            ..Deal::default()
        };
        // a crown is not given up at an even front, and it weighs more than a province
        sim.wars_on[0].score = 0.3;
        assert!(!sim.deal_open(0, true, ask, 31));
        assert!(W_SUBJECT > W_PROVINCE && W_ANNEX > W_SUBJECT);
        sim.wars_on[0].score = 0.9;
        if !sim.deal_open(0, true, ask, 31) {
            continue;
        }
        asked += 1;
        let land = held(&sim, q);
        assert!(sim.propose_peace(0, true, ask, 31));
        assert!(sim.wars_on.is_empty());
        assert_eq!(sim.overlord_of(q), Some(me), "seed {seed}");
        assert_eq!(held(&sim, q), land, "a subject keeps its borders");
        assert_eq!(sim.subjects_of(me), vec![q]);
        // neither declares on the other
        assert!(
            !sim.declare_war(me, q, 32)
                && !sim.declare_war(q, me, 32)
                && !sim.player_declare(q, 32)
        );
        // tribute: against the same world in which the oath was never sworn, a year on
        let mut free = sim.clone();
        free.polities[q].purse.overlord = None;
        let due = sim.tribute_of(q);
        assert!((due - SUBJECT_TRIBUTE * sim.income_of(q)).abs() < 1e-9);
        let before = sim.treasury_of(q);
        sim.step(32);
        free.step(32);
        if sim.overlord_of(q) == Some(me)
            && sim.player_polity() == Some(me)
            && free.player_polity() == Some(me)
            && due > 0.0
            && before > due
        {
            let (paid, got) = (
                free.treasury_of(q) - sim.treasury_of(q),
                sim.treasury_of(me) - free.treasury_of(me),
            );
            assert!(paid > 0.0 && got > 0.0, "seed {seed}: tribute {due:.1} a year: the subject paid {paid:.2}, the overlord got {got:.2}");
        }
        // whoever attacks the overlord meets the subject, and whoever attacks the subject meets the overlord
        for (hit, other) in [(me, q), (q, me)] {
            let mut w = sim.clone();
            if w.overlord_of(q) != Some(me) {
                continue;
            }
            w.wars_on.clear();
            let Some(n) = w
                .neighbours_of(hit)
                .into_iter()
                .find(|&n| n != other && w.overlord_of(n).is_none() && w.subjects_of(n).is_empty())
            else {
                continue;
            };
            assert!(w.declare_war(n, hit, 33));
            let war = w.wars_on.last().unwrap();
            assert!(
                war.b.contains(&me) && war.b.contains(&q),
                "seed {seed}: the {} stood alone",
                if hit == me { "overlord" } else { "subject" }
            );
            assert_eq!(war.b[0], hit, "the realm attacked leads its side");
            if hit == me {
                called += 1
            } else {
                shielded += 1
            }
        }
    }
    assert!(
        asked >= 4 && called >= 2 && shielded >= 2,
        "{asked} oaths, {called} subjects called, {shielded} overlords standing by"
    );
}

#[test]
fn a_subject_pays_declares_no_wars_and_can_throw_its_overlord_off() {
    let mut sworn = 0;
    for seed in 1..=12u64 {
        let Some((mut sim, me, q)) = at_war(seed) else {
            continue;
        };
        let offer = Deal {
            subject: true,
            ..Deal::default()
        };
        // an oath weighs 70: it is taken while the front has won them no more than that and
        // fifteen (past it, they want more than her oath)
        sim.wars_on[0].score = -0.95;
        assert!(
            !sim.deal_open(0, false, offer, 31) || sim.wars_on[0].age >= strata_sim::war::DRAGGED
        );
        sim.wars_on[0].score = -0.8;
        if !sim.deal_open(0, false, offer, 31) {
            continue;
        }
        sworn += 1;
        let land = held(&sim, me);
        assert!(sim.propose_peace(0, false, offer, 31));
        assert_eq!(sim.overlord_of(me), Some(q), "seed {seed}");
        assert_eq!(held(&sim, me), land, "she keeps her borders");
        // a subject declares no wars of its own
        for n in sim.neighbours_of(me) {
            assert!(
                !sim.player_declare(n, 32),
                "seed {seed}: a subject declared a war"
            );
        }
        // and the way out is a war
        assert!(sim.throw_off(32));
        assert_eq!(sim.overlord_of(me), None);
        assert!(sim.at_war(me, q), "seed {seed}: thrown off without a war");
        assert!(sim.events.iter().any(|e| e.text.contains("threw off")));
        assert!(!sim.throw_off(32), "there is nobody left to throw off");
    }
    assert!(sworn >= 4, "only {sworn} oaths sworn");
}

#[test]
fn only_a_small_realm_is_annexed_whole_and_nothing_else_is_asked_with_it() {
    let (mut taken, mut refused) = (0, 0);
    // (young worlds are full of small realms; old ones have the large)
    for (seed, age) in (1..=12u64)
        .map(|s| (s, 30))
        .chain((1..=16u64).map(|s| (s, 160)))
    {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=age {
            sim.step(y);
        }
        // (the smallest realm with a neighbour sits beside the large as well as the small)
        let Some(me) = (0..sim.polities.len())
            .filter(|&p| sim.polities[p].alive)
            .max_by_key(|&p| held(&sim, p))
        else {
            continue;
        };
        sim.take_seat(sim.polities[me].capital_region, age + 1);
        if sim.player_polity() != Some(me) {
            continue;
        }
        for q in sim.neighbours_of(me) {
            let mut w = sim.clone();
            w.wars_on.clear();
            let annex = Deal {
                annex: true,
                ..Deal::default()
            };
            let n = held(&w, q);
            let infamy = w.infamy_of(me);
            if n > ANNEX_MOST {
                // no war can be declared for it, and none asks it at the table
                assert!(
                    !w.declare_for(me, q, annex, 31),
                    "seed {seed}: a war declared to annex a realm of {n} regions"
                );
                if w.declare_war(me, q, 31) {
                    w.wars_on[0].score = 1.0;
                    assert!(
                        !w.deal_open(0, true, annex, 31),
                        "seed {seed}: a realm of {n} regions taken whole"
                    );
                    refused += 1;
                }
                continue;
            }
            if !w.declare_for(me, q, annex, 31)
                || w.wars_on[0].b.len() > 1
                || w.wars_on[0].a.len() > 1
            {
                continue;
            }
            w.wars_on[0].score = 1.0;
            assert!(
                !w.deal_open(
                    0,
                    true,
                    Deal {
                        annex: true,
                        pay: true,
                        ..Deal::default()
                    },
                    31
                ),
                "nothing else is asked with it"
            );
            assert!(
                !w.deal_open(0, false, annex, 31),
                "she does not offer herself"
            );
            if !w.deal_open(0, true, annex, 31) {
                continue;
            }
            let mine = held(&w, me);
            assert!(w.propose_peace(0, true, annex, 31));
            assert!(w.wars_on.is_empty());
            assert!(
                !w.polities[q].alive,
                "seed {seed}: the realm annexed still stands"
            );
            assert_eq!(held(&w, q), 0);
            assert_eq!(held(&w, me), mine + n);
            assert!(
                (w.infamy_of(me) - (infamy + n as f64)).abs() < 1e-9,
                "each region taken is counted, once: {} then {}",
                infamy,
                w.infamy_of(me)
            );
            taken += 1;
        }
    }
    assert!(
        taken >= 3 && refused >= 3,
        "{taken} realms annexed, {refused} too large to be"
    );
}

#[test]
fn a_subject_nobody_plays_throws_its_overlord_off_once_it_has_the_arms() {
    let (mut oaths, mut thrown) = (0, 0);
    for seed in 1..=12u64 {
        let Some((mut sim, me, q)) = at_war(seed) else {
            continue;
        };
        sim.wars_on[0].score = 0.9;
        if !sim.propose_peace(
            0,
            true,
            Deal {
                subject: true,
                ..Deal::default()
            },
            31,
        ) {
            continue;
        }
        oaths += 1;
        for y in 32..=130 {
            sim.step(y);
            if sim.overlord_of(q) != Some(me) {
                break;
            }
        }
        if let Some(e) = sim.events.iter().find(|e| {
            e.text
                .contains(&format!("The {} threw off", sim.polities[q].name))
        }) {
            thrown += 1;
            // the day it is free it is at war with the realm it was sworn to
            assert!(
                sim.events
                    .iter()
                    .any(|w| w.year == e.year && w.text.contains("war")),
                "seed {seed}: thrown off in {} without a war",
                e.year
            );
        }
    }
    assert!(oaths >= 4, "only {oaths} oaths");
    println!("{thrown} of {oaths} subjects threw their overlord off within a century");
}

// 0.41: a realm that declared a war does not go home with nothing the day it declared.
#[test]
fn the_side_that_declared_signs_no_white_peace_while_it_has_the_will_and_the_front() {
    let mut asked = 0;
    for seed in 1..=12u64 {
        let Some((mut sim, me, q)) = at_war(seed) else {
            continue;
        };
        // the same two realms, and this time it is they who declare
        sim.wars_on.clear();
        if !sim.declare_war(q, me, 31) {
            continue;
        }
        let white = Deal::default();
        sim.wars_on[0].score = 0.0;
        let will = sim.side_support(0, true, 31).now;
        if will <= strata_sim::war::WHITE_WILL {
            // (a side already out of will signs, as it would write for one itself)
            assert!(
                sim.deal_open(0, true, white, 31),
                "seed {seed}: no will ({will:.0}) and no peace"
            );
            continue;
        }
        asked += 1;
        assert!(
            !sim.deal_open(0, true, white, 31),
            "seed {seed}: declared this morning, signed this afternoon (will {will:.0})"
        );
        // nor does a gesture send it home: it came for more than a humbling (tests/goals.rs)
        assert!(!sim.deal_open(
            0,
            false,
            Deal {
                humble: true,
                ..Deal::default()
            },
            31
        ));
        // the front turned against them by fifteen (the score is kept from the declaring side)
        sim.wars_on[0].score = -0.15;
        assert!(
            sim.deal_open(0, true, white, 31),
            "seed {seed}: losing, and still no white peace"
        );
        // or the war dragged
        sim.wars_on[0].score = 0.0;
        sim.wars_on[0].age = strata_sim::war::DRAGGED;
        assert!(sim.deal_open(0, true, white, 31));
    }
    assert!(
        asked >= 4,
        "only {asked} wars declared on her with the will to fight them"
    );
}
