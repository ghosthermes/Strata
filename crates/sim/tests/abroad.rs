//! Export of capital (item 40): the table of what capital holds abroad stays honest, rights
//! decide where it goes, and a seizure takes it. The source (what accumulation cannot place
//! at home) is the engine's; here it is put in by hand.
use strata_sim::goods::N;
use strata_sim::history::Sim;
use strata_sim::owners::{CAPITAL, STATE};
use strata_sim::society::Mode;
use strata_sim::world::generate;

/// Run a world for `years`, giving every realm whose capital may go abroad a level's price a
/// year to place, and check the table every year.
fn run(seed: u64, years: i32) -> Sim {
    let mut sim = Sim::new(generate(seed, 24), seed);
    for y in 1..=years {
        for p in 0..sim.polities.len() {
            if sim.exports_capital(p) {
                sim.polities[p].purse.surplus_capital += 60.0;
            }
        }
        sim.step(y);
        for r in sim.regions.iter().filter(|r| r.counted) {
            for g in 0..N {
                let f: f64 = r.abroad.iter().map(|a| a.1[g]).sum();
                assert!(
                    f <= 1.0 + 1e-9 && r.abroad.iter().all(|a| a.1[g] >= 0.0),
                    "seed {seed} year {y} {}: foreign shares of {g} sum to {f}",
                    r.name
                );
                let sum: f64 = r.owners[g].iter().sum();
                assert!(
                    (sum - 1.0).abs() < 1e-9,
                    "seed {seed} year {y} {}: owners of {g} sum to {sum}",
                    r.name
                );
            }
            assert!(
                r.abroad.iter().all(|a| a.0 != r.polity),
                "seed {seed} year {y} {}: a realm holds its own land from abroad",
                r.name
            );
        }
    }
    sim
}

#[test]
fn capital_goes_where_it_may_and_nowhere_else() {
    let mut held = 0.0;
    for seed in [1, 2, 3] {
        let sim = run(seed, 160);
        for (i, r) in sim.regions.iter().enumerate().filter(|(_, r)| r.counted) {
            let lv: f64 = r.owned_abroad().iter().map(|a| a.1).sum();
            held += lv;
            if lv > 0.0 {
                // (the year's count has run: an order that suffers none has taken it)
                assert!(
                    matches!(r.mode, Mode::Capitalist | Mode::Tributary) || r.mode_since >= 159,
                    "seed {seed} {}: capital from abroad stands under {:?}",
                    r.name,
                    r.mode
                );
                assert!(
                    sim.hosts_foreign(i) || r.mode_since >= 159,
                    "seed {seed} {}: held where the order does not host it",
                    r.name
                );
            }
        }
        let raised: u32 = sim.polities.iter().map(|p| p.purse.abroad_raised).sum();
        let rights = sim.rights.len();
        let seized = sim
            .events
            .iter()
            .filter(|e| {
                e.text.contains("seized what capital") || e.text.contains("took what capital")
            })
            .count();
        let top = (0..sim.polities.len())
            .flat_map(|q| sim.holdings_of(q))
            .map(|h| h.1)
            .fold(0.0, f64::max);
        eprintln!("seed {seed}: {raised} levels raised abroad, {rights} grants standing, {seized} seizures, largest holding {top:.1}");
    }
    assert!(
        held > 0.0,
        "some capital stands abroad after 160 years of a surplus to place"
    );
}

#[test]
fn a_seizure_takes_it_all_and_is_remembered() {
    let mut seen = false;
    for seed in [1, 2, 3, 4] {
        let mut sim = run(seed, 160);
        let pairs: Vec<(usize, usize)> = (0..sim.polities.len())
            .flat_map(|q| sim.holdings_of(q).into_iter().map(move |h| (h.0, q)))
            .collect();
        let Some(&(host, from)) = pairs.first() else {
            continue;
        };
        seen = true;
        let before = sim.held_in(from, host);
        let state0: f64 = sim
            .regions
            .iter()
            .filter(|r| r.polity == host)
            .map(|r| {
                (0..N)
                    .map(|g| r.owners[g][STATE] * r.levels(g))
                    .sum::<f64>()
            })
            .sum();
        let took = sim.seize(host, from, 161);
        assert!(
            (took - before).abs() < 1e-6 * before.max(1.0),
            "took {took} of {before}"
        );
        assert!(sim.held_in(from, host) < 1e-9, "nothing is left held");
        let state1: f64 = sim
            .regions
            .iter()
            .filter(|r| r.polity == host)
            .map(|r| {
                (0..N)
                    .map(|g| r.owners[g][STATE] * r.levels(g))
                    .sum::<f64>()
            })
            .sum();
        assert!(
            (state1 - state0 - took).abs() < 1e-6 * took.max(1.0),
            "the realm holds what was taken"
        );
        assert!(
            sim.wronged_by(from, host, 162),
            "and the realm it was taken from remembers"
        );
        assert!(
            !sim.may_invest(from, host) || sim.overlord_of(host) == Some(from),
            "the rights end"
        );
        for r in sim.regions.iter() {
            for g in 0..N {
                assert!((r.owners[g].iter().sum::<f64>() - 1.0).abs() < 1e-9);
                assert!(r.owners[g][CAPITAL] >= -1e-12);
            }
        }
    }
    assert!(seen, "some world has capital abroad to seize");
}
