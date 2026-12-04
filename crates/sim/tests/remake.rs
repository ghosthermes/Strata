//! Remaking a province (item 167): a province under a realm's flag that keeps another order is
//! put under the realm's own when the work is done, at the pace its old rulers' organisation
//! allows, paid for every week out of the treasury; stopped, it is lost.
use strata_sim::history::Sim;
use strata_sim::remake::{remake_on, COST, PACE};
use strata_sim::world::generate;

/// A seat at year `age` with a region of another order taken into its realm, and that region.
fn with_foreign(seed: u64, age: i32) -> Option<(Sim, usize)> {
    let mut sim = Sim::new(generate(seed, 24), seed);
    for y in 1..=age {
        sim.step(y);
    }
    let me = (0..sim.polities.len()).filter(|&p| sim.polities[p].alive).max_by_key(|&p| sim.regions.iter().filter(|r| r.polity == p).count())?;
    sim.take_seat(sim.polities[me].capital_region, age + 1);
    let me = sim.player_polity()?;
    let mine = sim.polity_mode(me);
    let i = (0..sim.regions.len()).find(|&i| sim.regions[i].polity != me && sim.regions[i].mode != mine && sim.regions[i].mode != strata_sim::society::Mode::Collapsed && sim.polities[sim.regions[i].polity].capital_region != i)?;
    sim.regions[i].polity = me;
    sim.wars_on.clear();
    Some((sim, i))
}

#[test]
fn a_province_remade_comes_under_the_realms_order_at_its_pace() {
    assert!(remake_on());
    let mut done = 0;
    for seed in 1..=6u64 {
        let Some((mut sim, i)) = with_foreign(seed, 120) else { continue };
        let me = sim.player_polity().unwrap();
        assert!(!sim.ruled(i), "a province of another order is not governed");
        let pace = sim.remake_pace(i);
        assert!(pace <= PACE + 1e-9 && pace >= PACE / 2.0 - 1e-9);
        assert!(sim.player_remake(i, 121));
        assert!(!sim.player_remake(i, 121), "a province is remade once at a time");
        sim.seat.as_mut().unwrap().treasury += COST * 48.0 * 12.0;
        let t0 = sim.seat.as_ref().unwrap().treasury;
        sim.step(121);
        // a year's work, paid every week
        let spent = t0 - sim.seat.as_ref().unwrap().treasury;
        let r = sim.remakes.iter().find(|r| r.region == i);
        if sim.regions[i].polity != me {
            continue;
        }
        let r = r.expect("still being remade");
        assert!((r.done - pace).abs() < 0.35 * pace, "seed {seed}: a year went {} of the way at a pace of {pace}", r.done);
        assert!(spent >= COST * 48.0 - 1e-6 || sim.seat.as_ref().unwrap().treasury < 0.0, "seed {seed}: a year of remaking cost {spent}");
        for y in 122..=121 + (1.0 / PACE * 2.0).ceil() as i32 + 2 {
            sim.seat.as_mut().unwrap().treasury += COST * 48.0;
            sim.step(y);
        }
        if sim.regions[i].polity == me && !sim.seat.as_ref().unwrap().over {
            assert!(sim.ruled(i), "seed {seed}: the province was not remade in time");
            assert!(sim.remakes.iter().all(|r| r.region != i));
            done += 1;
        }
    }
    assert!(done > 0);
}

#[test]
fn a_remaking_stopped_is_lost_and_an_unpaid_week_goes_nowhere() {
    for seed in 1..=6u64 {
        let Some((mut sim, i)) = with_foreign(seed, 120) else { continue };
        assert!(sim.player_remake(i, 121));
        // nothing in the treasury and nothing to borrow: no week is paid
        {
            let s = sim.seat.as_mut().unwrap();
            s.treasury = -1e9;
        }
        sim.step(121);
        if let Some(r) = sim.remakes.iter().find(|r| r.region == i) {
            assert!(r.done == 0.0 && !r.paid, "seed {seed}: unpaid work went {}", r.done);
        }
        assert!(sim.stop_remake(i) || sim.remakes.iter().all(|r| r.region != i));
        assert!(sim.remakes.iter().all(|r| r.region != i));
        return;
    }
    panic!("no seat with a province of another order");
}
