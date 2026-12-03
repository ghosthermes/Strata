//! War goals (0.42, item 311 c): the side that declares names what it fights for. Infamy is
//! counted when the goal is named, the declarer asks for no more than it named, an attacker
//! with the front and the will takes nothing lighter than it came for, and a war that names
//! no land takes none.

use strata_sim::history::Sim;
use strata_sim::society::{ClassKind, Mode};
use strata_sim::war::{Deal, ANNEX_MOST, HUMBLED_ORG};
use strata_sim::world::generate;

fn held(sim: &Sim, p: usize) -> usize {
    sim.regions.iter().filter(|r| r.polity == p).count()
}

/// A world `age` years old with its largest realm played, and that realm's neighbours.
fn seated(seed: u64, age: i32) -> Option<(Sim, usize, Vec<usize>)> {
    let mut sim = Sim::new(generate(seed, 24), seed);
    for y in 1..=age {
        sim.step(y);
    }
    let me = (0..sim.polities.len())
        .filter(|&p| sim.polities[p].alive)
        .max_by_key(|&p| held(&sim, p))?;
    sim.take_seat(sim.polities[me].capital_region, age + 1);
    if sim.player_polity() != Some(me) {
        return None;
    }
    sim.wars_on.clear();
    let near = sim.neighbours_of(me);
    Some((sim, me, near))
}

const HUMBLE: Deal = Deal {
    humble: true,
    province: false,
    pay: false,
    subject: false,
    annex: false,
    regime: false,
};
const PAY: Deal = Deal {
    pay: true,
    province: false,
    humble: false,
    subject: false,
    annex: false,
    regime: false,
};
const SUBJECT: Deal = Deal {
    subject: true,
    province: false,
    humble: false,
    pay: false,
    annex: false,
    regime: false,
};
const ANNEX: Deal = Deal {
    annex: true,
    province: false,
    humble: false,
    pay: false,
    subject: false,
    regime: false,
};

#[test]
fn a_goal_is_counted_against_a_name_the_day_it_is_named_and_once() {
    let (mut land, mut gestures) = (0, 0);
    for seed in 1..=12u64 {
        let Some((sim, me, near)) = seated(seed, 30) else {
            continue;
        };
        for q in near {
            let n = held(&sim, q);
            // what can be named, and what it costs
            assert_eq!(
                sim.goal_cost(me, q, Deal::default()),
                None,
                "a war is declared for something"
            );
            assert_eq!(sim.goal_cost(me, q, HUMBLE), Some(0.0));
            assert_eq!(
                sim.goal_cost(
                    me,
                    q,
                    Deal {
                        pay: true,
                        ..HUMBLE
                    }
                ),
                Some(0.0)
            );
            assert_eq!(
                sim.goal_cost(me, q, Deal::LAND),
                if n > 1 { Some(1.0) } else { None },
                "a realm of one region has no province short of itself"
            );
            assert_eq!(
                sim.goal_cost(me, q, ANNEX),
                if n <= ANNEX_MOST {
                    Some(n as f64)
                } else {
                    None
                }
            );
            assert_eq!(
                sim.goal_cost(
                    me,
                    q,
                    Deal {
                        humble: true,
                        ..ANNEX
                    }
                ),
                None,
                "nothing is named with annexation"
            );
            assert_eq!(
                sim.goal_cost(
                    me,
                    q,
                    Deal {
                        province: n > 1,
                        ..SUBJECT
                    }
                ),
                Some(1.0 + (n > 1) as u8 as f64)
            );
            // a humbling: nothing counted, at the declaration or after
            let mut w = sim.clone();
            let before = w.infamy_of(me);
            if w.player_declare_for(q, HUMBLE, 31) {
                assert!(
                    (w.infamy_of(me) - before).abs() < 1e-9,
                    "seed {seed}: a war to humble counted {}",
                    w.infamy_of(me) - before
                );
                w.wars_on[0].score = 0.9;
                assert!(w.propose_peace(0, true, HUMBLE, 31));
                assert!((w.infamy_of(me) - before).abs() < 1e-9);
                gestures += 1;
            }
            // a province: one, the day it is named, and not again when it changes hands
            let mut w = sim.clone();
            if n > 1 && w.player_declare_for(q, Deal::LAND, 31) {
                assert!(
                    (w.infamy_of(me) - before - 1.0).abs() < 1e-9,
                    "seed {seed}: naming a province counted {}",
                    w.infamy_of(me) - before
                );
                assert!((w.wars_on[0].prepaid - 1.0).abs() < 1e-9);
                w.wars_on[0].score = 0.9;
                let mine = held(&w, me);
                if w.propose_peace(0, true, Deal::LAND, 31) {
                    assert_eq!(held(&w, me), mine + 1);
                    assert!(
                        (w.infamy_of(me) - before - 1.0).abs() < 1e-9,
                        "seed {seed}: counted twice: {}",
                        w.infamy_of(me) - before
                    );
                    land += 1;
                }
                // and a war lost keeps what was counted
                let mut l = sim.clone();
                assert!(l.player_declare_for(q, Deal::LAND, 31));
                l.wars_on[0].score = -0.2;
                l.wars_on[0].age = strata_sim::war::DRAGGED;
                assert!(l.propose_peace(0, true, Deal::default(), 31));
                assert!(
                    (l.infamy_of(me) - before - 1.0).abs() < 1e-9,
                    "a goal named is counted whether or not it is won"
                );
            }
        }
    }
    assert!(
        land >= 4 && gestures >= 8,
        "{land} provinces, {gestures} humblings"
    );
}

#[test]
fn the_side_that_declared_asks_for_what_it_named_or_lighter() {
    let mut asked = 0;
    for seed in 1..=12u64 {
        let Some((sim, _, near)) = seated(seed, 30) else {
            continue;
        };
        for q in near {
            let n = held(&sim, q);
            let mut w = sim.clone();
            if !w.player_declare_for(q, PAY, 31) {
                continue;
            }
            asked += 1;
            w.wars_on[0].score = 1.0;
            // everything is commanded, and only what was named or lighter can be asked
            assert!(w.position(0, true, 31) >= 100.0);
            assert!(w.deal_open(0, true, PAY, 31) && w.deal_open(0, true, HUMBLE, 31));
            assert!(
                !w.deal_open(
                    0,
                    true,
                    Deal {
                        humble: true,
                        ..PAY
                    },
                    31
                ),
                "seed {seed}: more than was named"
            );
            assert!(!w.deal_open(0, true, SUBJECT, 31));
            assert!(!w.deal_open(0, true, Deal::LAND, 31));
            assert!(!w.deal_open(0, true, ANNEX, 31) || n > ANNEX_MOST);
            // the side declared on never chose the war: it asks what its position commands
            let mut d = sim.clone();
            if d.declare_war(q, w.player_polity().unwrap(), 31) {
                d.wars_on[0].score = -1.0;
                assert!(
                    d.deal_open(
                        0,
                        true,
                        Deal {
                            humble: true,
                            ..PAY
                        },
                        31
                    ),
                    "seed {seed}: the realm attacked was held to its attacker's goal"
                );
            }
        }
    }
    assert!(asked >= 8, "only {asked} wars");
}

#[test]
fn an_attacker_with_the_front_and_the_will_takes_nothing_lighter_than_it_came_for() {
    let mut asked = 0;
    for seed in 1..=12u64 {
        let Some((sim, me, near)) = seated(seed, 30) else {
            continue;
        };
        for q in near {
            let mut w = sim.clone();
            if !w.declare_war(q, me, 31) {
                continue;
            }
            let goal = w.wars_on[0].goal;
            assert_eq!(goal, w.default_goal(me));
            assert!(
                goal.annex == (held(&w, me) <= 1),
                "a ruler nobody plays comes for a province, or for a realm of one region whole"
            );
            w.wars_on[0].score = 0.0;
            if w.side_support(0, true, 31).now <= strata_sim::war::WHITE_WILL {
                continue;
            }
            asked += 1;
            // a gesture is refused
            assert!(
                !w.deal_open(0, false, HUMBLE, 31) && !w.deal_open(0, false, PAY, 31),
                "seed {seed}: sent home with a gesture"
            );
            // what it came for, or heavier, is taken
            let enough = if goal.annex {
                Deal {
                    humble: true,
                    ..SUBJECT
                }
            } else {
                Deal {
                    humble: true,
                    ..PAY
                }
            };
            assert!(enough.weight() >= goal.weight());
            assert!(
                w.deal_open(0, false, enough, 31),
                "seed {seed}: {:?} refused by a side that came for {:?}",
                enough,
                goal
            );
            // once the front has turned by fifteen it is glad of less (the score is the declarer's)
            w.wars_on[0].score = -0.15;
            assert!(w.deal_open(0, false, HUMBLE, 31));
        }
    }
    assert!(asked >= 8, "only {asked} wars declared on her");
}

#[test]
fn a_war_that_names_no_land_takes_none_and_giving_in_gives_what_was_named() {
    let (mut fought, mut gave) = (0, 0);
    for seed in 1..=24u64 {
        let Some((mut sim, me, near)) = seated(seed, 30) else {
            continue;
        };
        // the weakest neighbour, for reparations and a humbling
        let Some(&q) = near
            .iter()
            .min_by(|&&a, &&b| sim.military(a).partial_cmp(&sim.military(b)).unwrap())
        else {
            continue;
        };
        if sim.military(q) > 0.6 * sim.military(me)
            || !sim.player_declare_for(
                q,
                Deal {
                    humble: true,
                    ..PAY
                },
                31,
            )
        {
            continue;
        }
        fought += 1;
        let (mine, infamy) = (held(&sim, me), sim.infamy_of(me));
        let theirs: Vec<usize> = (0..sim.regions.len())
            .filter(|&i| sim.regions[i].polity == q)
            .collect();
        for y in 31..=45 {
            sim.step(y);
            if !sim.at_war(me, q) || sim.player_polity() != Some(me) {
                break;
            }
        }
        if sim.player_polity() != Some(me) {
            continue;
        }
        // however the front went for her, she took nothing and nothing was counted
        assert!(
            held(&sim, me) <= mine,
            "seed {seed}: land taken in a war that named none"
        );
        assert!(sim.infamy_of(me) <= infamy + 1e-9);
        let gave_in = sim.events.iter().any(|e| {
            e.text
                .contains(&format!("The {} could no longer", sim.polities[q].name))
                && e.text.contains("gave in")
        });
        if gave_in && sim.polities[q].alive {
            gave += 1;
            // (it can lose land to someone else's war at the same time: count only what passed to her)
            assert!(
                theirs.iter().all(|&i| sim.regions[i].polity != me),
                "seed {seed}: a realm that gave in to a war for reparations lost land to her"
            );
            assert!(
                sim.dues.iter().any(|d| d.from == q && d.to == me),
                "seed {seed}: it gave in and pays nothing"
            );
            assert!(sim
                .events
                .iter()
                .any(|e| e.text.contains("was humbled before")));
        }
    }
    assert!(fought >= 5, "only {fought} wars");
    println!("{gave} of {fought} gave in within fifteen years");
    assert!(gave >= 1, "none of {fought} gave in");
}

#[test]
fn a_commune_humbled_loses_its_assemblies_not_its_cadre() {
    let mut seen = 0;
    for (seed, age) in (1..=20u64).flat_map(|s| [(s, 120), (s, 200)]) {
        let Some((sim, me, near)) = seated(seed, age) else {
            continue;
        };
        for q in near {
            if sim.polity_mode(q) != Mode::Communal {
                continue;
            }
            let mut w = sim.clone();
            if !w.player_declare_for(q, HUMBLE, age + 1) {
                continue;
            }
            w.wars_on[0].score = 0.9;
            let org = |s: &Sim, k: ClassKind| -> Vec<f64> {
                s.regions
                    .iter()
                    .filter(|r| r.polity == q && r.mode == Mode::Communal)
                    .filter_map(|r| r.class(k).map(|c| r.classes[c].org))
                    .collect()
            };
            let (commoners, cadre) = (org(&w, ClassKind::Commoners), org(&w, ClassKind::Cadre));
            assert!(w.propose_peace(0, true, HUMBLE, age + 1));
            for (a, b) in commoners.iter().zip(org(&w, ClassKind::Commoners)) {
                assert!(
                    (a - b - HUMBLED_ORG).abs() < 1e-9 || b <= 0.02 + 1e-9,
                    "seed {seed}: the assemblies' organisation {a:.2} to {b:.2}"
                );
            }
            assert_eq!(
                cadre,
                org(&w, ClassKind::Cadre),
                "seed {seed}: the cadre lost by the defeat"
            );
            let _ = me;
            seen += 1;
        }
    }
    assert!(seen >= 2, "only {seen} communes humbled");
}

/// Regime change (0.45, item 335): named only against a realm of another order, with nothing
/// beside it but a humbling or reparations; won, every region of the loser takes the winner's
/// order at once and the loser keeps its borders; an intervention takes nothing in its place.
#[test]
fn a_war_to_change_an_order_puts_the_winners_order_in_everywhere() {
    let regime = Deal {
        regime: true,
        ..Deal::default()
    };
    let (mut changed, mut same) = (0, 0);
    for (seed, age) in (1..=16u64).flat_map(|s| [(s, 120), (s, 200)]) {
        let Some((sim, me, near)) = seated(seed, age) else {
            continue;
        };
        let mine = sim.polity_mode(me);
        for q in near {
            let theirs = sim.polity_mode(q);
            if theirs == Mode::Collapsed {
                continue;
            }
            if theirs == mine {
                assert_eq!(
                    sim.goal_cost(me, q, regime),
                    None,
                    "seed {seed}: an order changed into itself"
                );
                same += 1;
                continue;
            }
            assert_eq!(sim.goal_cost(me, q, regime), Some(1.0));
            assert_eq!(
                sim.goal_cost(
                    me,
                    q,
                    Deal {
                        humble: true,
                        pay: true,
                        ..regime
                    }
                ),
                Some(1.0)
            );
            assert_eq!(
                sim.goal_cost(
                    me,
                    q,
                    Deal {
                        province: true,
                        ..regime
                    }
                ),
                None,
                "seed {seed}: land named with it"
            );
            assert_eq!(
                sim.goal_cost(
                    me,
                    q,
                    Deal {
                        subject: true,
                        ..regime
                    }
                ),
                None,
                "seed {seed}: a crown named with it"
            );
            let mut w = sim.clone();
            let infamy = w.infamy_of(me);
            if !w.declare_for(me, q, regime, age + 1) {
                continue;
            }
            assert!(
                (w.infamy_of(me) - infamy - 1.0).abs() < 1e-9,
                "seed {seed}: naming it costs one infamy"
            );
            // (the front must be won for it, as for a province)
            w.wars_on[0].score = 0.3;
            assert!(
                !w.deal_open(0, true, regime, age + 1),
                "seed {seed}: an order signed away with the front at +30"
            );
            w.wars_on[0].score = 1.0;
            if !w.deal_open(0, true, regime, age + 1) {
                continue;
            }
            let (regions, n) = (
                (0..w.regions.len())
                    .filter(|&i| w.regions[i].polity == q)
                    .collect::<Vec<_>>(),
                held(&w, q),
            );
            assert!(w.propose_peace(0, true, regime, age + 1));
            assert_eq!(
                held(&w, q),
                n,
                "seed {seed}: the loser lost land to a change of order"
            );
            assert!(
                regions
                    .iter()
                    .all(|&i| w.regions[i].mode == mine || w.regions[i].mode == Mode::Collapsed),
                "seed {seed}: a region kept its old order"
            );
            assert_eq!(w.polity_mode(q), mine);
            assert!(
                (w.infamy_of(me) - infamy - 1.0).abs() < 1e-9,
                "seed {seed}: counted twice"
            );
            changed += 1;
        }
    }
    println!("{changed} orders changed, {same} neighbours of the same order");
    assert!(changed >= 5, "only {changed} orders changed");
    assert!(same >= 1);
}

/// An intervention: a ruler that came to put down the player's order takes no tribute, land
/// or humbling in its place while it has the front and the will.
#[test]
fn an_intervention_takes_nothing_in_place_of_the_order() {
    let regime = Deal {
        regime: true,
        ..Deal::default()
    };
    let mut seen = 0;
    for (seed, age) in (1..=16u64).flat_map(|s| [(s, 120), (s, 200)]) {
        let Some((sim, me, near)) = seated(seed, age) else {
            continue;
        };
        for q in near {
            let mut w = sim.clone();
            if !w.declare_for(q, me, regime, age + 1) {
                continue;
            }
            w.wars_on[0].score = 0.3;
            let subject = Deal {
                subject: true,
                humble: true,
                ..Deal::default()
            };
            if w.side_support(0, true, age + 1).now <= strata_sim::war::WHITE_WILL
                || w.overlord_of(me).is_some()
            {
                continue;
            }
            assert!(
                !w.deal_open(0, false, subject, age + 1),
                "seed {seed}: an intervention bought off with her oath"
            );
            assert!(!w.deal_open(
                0,
                false,
                Deal {
                    humble: true,
                    pay: true,
                    ..Deal::default()
                },
                age + 1
            ));
            assert!(
                w.deal_open(0, false, regime, age + 1),
                "seed {seed}: her order offered and refused"
            );
            seen += 1;
        }
    }
    assert!(seen >= 3, "only {seen} interventions");
}
