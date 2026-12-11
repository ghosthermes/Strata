//! Remaking a province (item 167): a province under a realm's flag that keeps another order is
//! put under the realm's own when the work is done, at the pace its old rulers' organisation
//! allows, paid for every week out of the treasury; stopped, it is lost.
use strata_sim::history::Sim;
use strata_sim::remake::{remake_on, FLOOR, PACE, SHARE};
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
        let order = sim.seat.as_ref().unwrap().mode();
        assert!(!sim.ruled(i), "a province of another order is not governed");
        let pace = sim.remake_pace(i);
        assert!(pace <= PACE + 1e-9 && pace >= PACE / 2.0 - 1e-9);
        assert!(sim.player_remake(i, 121));
        assert!(!sim.player_remake(i, 121), "a province is remade once at a time");
        // (a seat whose books have not closed yet has taken nothing in, and pays the floor)
        assert_eq!(sim.remake_cost(me), FLOOR);
        sim.step(121);
        // a year's work, paid every week
        let spent = -sim.seat.as_ref().unwrap().booked[strata_sim::player::B_POLITICS];
        let r = sim.remakes.iter().find(|r| r.region == i);
        if sim.regions[i].polity != me {
            continue;
        }
        // (nor a seat that paid for anything else out of the same treasury in the year, works or
        // a war: a thin treasury then leaves weeks of the remaking unpaid, which is the next
        // test's case. Seen at 0.140 when the world moved: 107 on works, 4.7 of 4.8 on remaking)
        let booked = &sim.seat.as_ref().unwrap().booked;
        if [strata_sim::player::B_WORKS, strata_sim::player::B_ACTS, strata_sim::player::B_WAR].iter().any(|&b| booked[b] < 0.0) {
            continue;
        }
        let r = r.expect("still being remade");
        assert!((r.done - pace).abs() < 0.35 * pace, "seed {seed}: a year went {} of the way at a pace of {pace}", r.done);
        assert!(spent >= 48.0 * FLOOR - 1e-6, "seed {seed}: a year of remaking cost {spent}");
        // from then on half of what the treasury takes in, and the seat carries it unaided
        let rate = sim.seat.as_ref().unwrap().rate;
        assert!((sim.remake_cost(me) - (SHARE * rate / 4.0).max(FLOOR)).abs() < 1e-9, "seed {seed}: a week costs {} on {rate} a month", sim.remake_cost(me));
        // (a seat whose treasury ran short left weeks unpaid, which goes nowhere: that is the
        // next test's case, not this one's)
        let mut short = false;
        for y in 122..=121 + (1.0 / PACE * 2.0).ceil() as i32 + 2 {
            sim.step(y);
            short |= sim.remakes.iter().any(|r| r.region == i && !r.paid);
        }
        // (nor one whose own order changed under it: the seat's order is the one a ruled province holds)
        let same = sim.seat.as_ref().map(|s| s.mode() == order).unwrap_or(false);
        if sim.regions[i].polity == me && !sim.seat.as_ref().unwrap().over && !short && same {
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

/// Item 377: a seat that inherits a remaking from the ruler before it carries it. Before 0.89 it
/// cost 5 a week, 240 a year, against a new seat's 14 to 74 a year, and the treasury of 100 a
/// seat starts with ran dry in months. Paired forks of one seat: the inherited remaking kept in
/// the one and dropped in the other. Its first year costs the floor a week (the seat has taken
/// nothing in yet), every week paid; its second, half of what the treasury takes in.
#[test]
fn a_seat_that_inherits_a_remaking_carries_it() {
    let mut tried = 0;
    'worlds: for seed in 1..=12u64 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=150 {
            sim.step(y);
            if y < 60 {
                continue;
            }
            let Some(p) = sim.remakes.iter().map(|r| r.by).find(|&p| sim.polities[p].alive) else { continue };
            let mut kept = sim.clone();
            kept.take_seat(kept.polities[p].capital_region, y + 1);
            let Some(me) = kept.player_polity() else { continue };
            if me != p || !kept.remakes.iter().any(|r| r.by == me) {
                continue;
            }
            kept.wars_on.clear();
            let mut dropped = kept.clone();
            dropped.remakes.retain(|r| r.by != me);
            let n0 = kept.remakes.iter().filter(|r| r.by == me).count();
            let mut unpaid = 0;
            for m in 0..12 {
                kept.month(y + 1, m);
                dropped.month(y + 1, m);
                unpaid += kept.remakes.iter().filter(|r| r.by == me && !r.paid).count();
            }
            let n = kept.remakes.iter().filter(|r| r.by == me).count().max(1) as f64;
            let (a, b) = (kept.seat.as_ref().unwrap(), dropped.seat.as_ref().unwrap());
            // (a remaking finished or lost inside the year changes what the province yields, so
            // the gap is no longer its cost: such forks measure something else)
            if a.over || b.over || kept.remakes.iter().filter(|r| r.by == me).count() < n0 {
                continue;
            }
            // (nor a seat that also paid for works in the year out of the same treasury: a thin one
            // then leaves weeks of the remaking unpaid, which says nothing of the remaking; seen at
            // 0.141, 96 on works and two months unpaid)
            if a.booked[strata_sim::player::B_WORKS] < 0.0 {
                continue;
            }
            assert_eq!(unpaid, 0, "seed {seed}: an inherited remaking went unpaid in the seat's first year");
            let gap = b.treasury - a.treasury;
            assert!(gap <= n * 48.0 * FLOOR + 1e-6, "seed {seed}: the first year of an inherited remaking cost {gap:.1}");
            assert!(a.treasury > 0.0, "seed {seed}: the seat went broke in its first year: {:.1}", a.treasury);
            let rate = a.rate;
            kept.step(y + 2);
            dropped.step(y + 2);
            let (a, b) = (kept.seat.as_ref().unwrap(), dropped.seat.as_ref().unwrap());
            // (and the same in the second year: a province that came over is no longer a cost)
            if !a.over && !b.over && kept.remakes.iter().filter(|r| r.by == me).count() >= n0 {
                let gap2 = b.treasury - a.treasury - gap;
                assert!(gap2 <= n * (SHARE * rate * 12.0).max(48.0 * FLOOR) + 1e-6, "seed {seed}: the second year cost {gap2:.1} on {:.1} a year", rate * 12.0);
            }
            tried += 1;
            continue 'worlds;
        }
    }
    assert!(tried >= 3, "only {tried} seats inherited a remaking");
}
