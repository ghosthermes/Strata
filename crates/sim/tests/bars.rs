//! Laws that bar a building (item 275, slice 2, 0.74): the Guild charter bars the weaving
//! mill in the lords' regions of a realm that passes it, for the player and every other ruler
//! alike (rule 291), and orders already placed on one are struck.
use strata_sim::goods::CLOTH;
use strata_sim::history::Sim;
use strata_sim::laws::laws;
use strata_sim::society::Mode;
use strata_sim::world::generate;

fn charter() -> usize {
    laws().iter().position(|l| l.id == "guild_charter").expect("the guild charter")
}

#[test]
fn the_guild_charter_bars_the_weaving_mill() {
    let law = &laws()[charter()];
    assert_eq!(law.bars, vec![CLOTH]);
    assert!(laws().iter().filter(|l| l.id != "guild_charter").all(|l| l.bars.is_empty()));
}

/// A seat in a lords' realm: with the charter in her books she cannot order a mill, an order
/// she had is struck within the week, and other buildings are ordered as before.
#[test]
fn a_seat_under_the_charter_orders_no_mill() {
    let mut seen = 0;
    for seed in 1..=30u64 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=20 {
            sim.step(y);
        }
        let Some(cap) = (0..sim.polities.len()).filter(|&p| sim.polities[p].alive).map(|p| sim.polities[p].capital_region).find(|&i| sim.regions[i].mode == Mode::Tributary) else { continue };
        sim.take_seat(cap, 21);
        if sim.player_polity() != Some(sim.regions[cap].polity) || sim.site_blocked(CLOTH, cap).is_some() {
            continue;
        }
        assert!(sim.order_building(CLOTH, cap));
        assert!(sim.order_building(0, cap));
        sim.seat.as_mut().unwrap().enacted.push(charter());
        assert_eq!(sim.barred_by(CLOTH, cap), Some(charter()));
        assert_eq!(sim.site_blocked(CLOTH, cap), Some("a law of the realm forbids it"));
        assert!(!sim.order_building(CLOTH, cap));
        assert!(sim.site_blocked(0, cap).is_none());
        sim.step(21);
        let sites = &sim.seat.as_ref().unwrap().sites;
        assert!(sites.iter().all(|s| s.good != CLOTH), "seed {seed}: the mill on order was not struck");
        seen += 1;
    }
    assert!(seen >= 3, "only {seen} lords' seats to try");
}

/// Every lords' realm nobody plays given the charter orders no mill in its lords' regions
/// over thirty years: not its treasury, not its owners, not capital from abroad.
#[test]
fn no_ruler_under_the_charter_raises_a_mill() {
    let l = charter();
    for seed in [1u64, 2, 3] {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=30 {
            for p in 0..sim.polities.len() {
                let x = &mut sim.polities[p].purse;
                if !x.enacted.contains(&l) {
                    x.enacted.push(l);
                }
            }
            sim.step(y);
            for p in 0..sim.polities.len() {
                let x = &sim.polities[p].purse;
                for s in x.sites.iter().chain(x.private.iter()).chain(x.abroad_sites.iter()) {
                    let r = &sim.regions[s.region];
                    assert!(!(s.good == CLOTH && r.mode == Mode::Tributary), "seed {seed} year {y}: a mill on order in {}", r.name);
                }
            }
        }
    }
}
