//! Item 28: every ruler fights by the rule the player does. A war between two rulers nobody
//! plays is declared and paid for, lasts years, and ends by a letter, a spent will or a broken
//! front; and a realm that takes provinces gathers infamy, which brings its neighbours in.

use strata_sim::history::Sim;
use strata_sim::world::generate;

#[test]
fn other_rulers_fight_their_wars_by_her_rule() {
    let (mut long, mut ended, mut taken, mut leagued, mut feared) = (0, 0, 0, 0, 0);
    for seed in 1..=4u64 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=200 {
            // a ruler declares only with a year of its soldiers' pay in hand, and no realm fights two wars at once of its own making
            let before: Vec<(usize, f64)> = (0..sim.polities.len())
                .map(|p| (p, sim.polities[p].purse.treasury))
                .collect();
            let standing = sim.wars_on.len();
            sim.step(y);
            for w in sim.wars_on.iter().skip(standing).filter(|w| w.since == y) {
                // (the rule is read the day it declares: since 0.56 a treasury may also borrow,
                // and sells a building when short, so the hand is kept from that day)
                let had = sim.polities[w.a[0]].purse.declared_with;
                let _ = &before;
                assert!(
                    had >= strata_sim::war::WAR_UPKEEP,
                    "the {} declared with {:.1} in hand",
                    sim.polities[w.a[0]].name,
                    had
                );
            }
            for w in &sim.wars_on {
                if y - w.since >= 2 {
                    long += 1;
                }
                // a truce holds: nobody is at war with a realm it made peace with inside five years
                assert!(
                    sim.truce_between(w.a[0], w.b[0]) <= w.since,
                    "war inside a truce"
                );
            }
            feared += (0..sim.polities.len())
                .filter(|&p| sim.polities[p].alive && Sim::league_odds(sim.infamy_of(p)) > 0.0)
                .count();
        }
        for e in &sim.events {
            assert!(
                !e.text.contains(" conquered "),
                "no province changes hands at a stroke: {}",
                e.text
            );
            ended += (e.text.contains("made peace after") || e.text.contains("gave in")) as usize;
            taken += (e.text.contains(" took ") || e.text.contains(" was ceded ")) as usize;
            leagued += e.text.contains(", fearing the ") as usize;
        }
        // what was taken is remembered, and fades
        let held: f64 = sim.polities.iter().map(|p| p.purse.infamy).sum();
        assert!(
            held >= 0.0 && held <= taken as f64 + 1e-9,
            "infamy {held} against {taken} provinces taken"
        );
    }
    assert!(
        long >= 40,
        "wars between rulers last years: {long} war-years past the second"
    );
    assert!(ended >= 20, "they end by a peace or a spent will: {ended}");
    assert!(
        taken >= 20,
        "provinces change hands by treaty or breakthrough: {taken}"
    );
    assert!(
        feared >= 20,
        "some realms come to be feared: {feared} realm-years"
    );
    assert!(
        leagued >= 4,
        "and their neighbours join whoever they fight: {leagued}"
    );
    // the rule of the league, as the page tells it
    assert_eq!(Sim::league_odds(1.9), 0.0);
    assert!(
        (Sim::league_odds(2.0) - 0.4).abs() < 1e-9
            && (Sim::league_odds(3.0) - 0.8).abs() < 1e-9
            && Sim::league_odds(9.0) == 1.0
    );
}

/// A realm at war pays its soldiers from its own treasury, and one with nothing left fights a
/// quarter weaker, exactly as the player's does.
#[test]
fn a_ruler_at_war_pays_from_the_purse_and_fights_badly_unpaid() {
    let mut sim = Sim::new(generate(3, 24), 3);
    for y in 1..=40 {
        sim.step(y);
    }
    sim.wars_on.clear();
    let (pa, pb) = (0..sim.polities.len())
        .filter(|&p| sim.polities[p].alive)
        .find_map(|p| sim.neighbours_of(p).into_iter().next().map(|q| (p, q)))
        .expect("two neighbours");
    for p in [pa, pb] {
        sim.polities[p].purse.treasury = 1.0e6;
    }
    let paid = sim.military(pa);
    assert!(sim.declare_war(pa, pb, 41));
    assert!(
        (sim.military(pa) - paid).abs() < 1e-9,
        "a paid army keeps its strength"
    );
    sim.polities[pa].purse.treasury = 0.0;
    assert!(
        (sim.military(pa) - 0.75 * paid).abs() < 1e-6 * paid.max(1.0),
        "an unpaid one loses a quarter"
    );
    assert!(sim
        .side_support(0, true, 41)
        .causes
        .iter()
        .any(|c| c.0 == "soldiers unpaid"));
    // a year of war costs what the player's costs: 12, and 6 for each further region
    sim.polities[pa].purse.treasury = 1.0e6;
    let held = sim.regions.iter().filter(|r| r.polity == pa).count() as f64;
    assert!((sim.upkeep_of(pa) - 12.0 * (1.0 + 0.5 * (held - 1.0))).abs() < 1e-9);
    // and the realm carries the year as weariness
    let weary = sim.weary_of(pa);
    sim.step(41);
    if sim
        .wars_on
        .iter()
        .any(|w| w.a.contains(&pa) || w.b.contains(&pa))
    {
        assert!(
            sim.weary_of(pa) > weary + 0.9,
            "a year at war is a year carried: {} to {}",
            weary,
            sim.weary_of(pa)
        );
    }
}
