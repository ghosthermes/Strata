//! Buildings: counted where the player rules, neutral until she builds, and worth building.
use strata_sim::goods::{GRAIN, N, TOOLS};
use strata_sim::history::Sim;
use strata_sim::plant::{DEFS, HANDS, HOUSED, HOUSED0, QUEUE, SITES};
use strata_sim::society::Mode;
use strata_sim::world::generate;

fn seated_as(mode: Mode, start: i32) -> Option<(Sim, i32)> {
    for seed in 1..=10 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=start {
            sim.step(y);
        }
        let home = (0..sim.regions.len()).filter(|&i| sim.regions[i].mode == mode && sim.polities[sim.regions[i].polity].capital_region == i).max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap());
        if let Some(home) = home {
            sim.take_seat(home, start + 1);
            return Some((sim, start));
        }
    }
    None
}

#[test]
fn nobody_counts_the_buildings_of_a_realm_the_player_does_not_rule() {
    let mut sim = Sim::new(generate(3, 24), 3);
    for y in 1..=60 {
        sim.step(y);
    }
    for r in &sim.regions {
        assert!(!r.counted);
        assert_eq!(r.plant_mean(), 1.0);
        for g in 0..N {
            assert_eq!(r.plant_yield(g), 1.0);
            assert_eq!(r.housed(g), HOUSED0);
        }
        assert_eq!(r.arsenal(), 1.0);
    }
}

#[test]
fn a_seat_that_orders_nothing_is_as_well_off_as_before() {
    let (mut sim, start) = seated_as(Mode::Capitalist, 120).expect("a capitalist seat");
    let realm = sim.realm();
    assert!(!realm.is_empty());
    for &i in &realm {
        let r = &sim.regions[i];
        assert!(r.counted, "the player's regions are counted from the day the seat is taken");
        assert!((r.plant_mean() - 1.0).abs() < 1e-9, "the usual pace houses exactly half: {}", r.plant_mean());
    }
    // and the usual pace keeps up with a growing, shifting people by itself
    for y in start + 1..=start + 20 {
        sim.step(y);
    }
    for i in sim.realm() {
        let r = &sim.regions[i];
        for g in 0..N {
            assert!(r.plant[g] >= r.usual(g) - 1e-9);
        }
        assert!(r.plant_mean() > 0.97, "nobody ordered anything and the yield is {}", r.plant_mean());
    }
}

#[test]
fn an_order_is_queued_paid_for_built_and_turns_out_more() {
    let (sim, start) = seated_as(Mode::Capitalist, 120).expect("a capitalist seat");
    let home = sim.seat.as_ref().unwrap().region;
    let mut with = sim.clone();
    let mut without = sim.clone();
    let before = with.regions[home].plant[GRAIN];
    for _ in 0..4 {
        assert!(with.order_building(GRAIN, home));
    }
    assert_eq!(with.seat.as_ref().unwrap().sites.len(), 4);
    let purse = with.seat.as_ref().unwrap().treasury;
    // nothing is paid until builders reach a site; two months is long enough to finish a farm
    for m in 0..2 {
        with.month(start + 1, m);
        without.month(start + 1, m);
    }
    let s = with.seat.as_ref().unwrap();
    assert!(s.raised >= SITES as u32, "two sites were worked for two months and {} levels were raised", s.raised);
    assert!(with.regions[home].plant[GRAIN] >= before + SITES as f64);
    assert!(s.treasury < without.seat.as_ref().unwrap().treasury, "building is paid for: {} against {}", s.treasury, purse);
    assert_eq!(s.last_raised, Some((home, GRAIN)));
    // a farm takes a month and a half of work at 1.5 a month
    let paid = without.seat.as_ref().unwrap().treasury - s.treasury;
    assert!(paid > 0.9 * DEFS[GRAIN].cost * DEFS[GRAIN].months * s.raised as f64, "paid {paid}");
    // the trade is better housed and turns out more for it
    assert!(with.regions[home].housed(GRAIN) > without.regions[home].housed(GRAIN));
    assert!(with.regions[home].plant_yield(GRAIN) > without.regions[home].plant_yield(GRAIN));
}

#[test]
fn hands_move_toward_buildings_with_room() {
    let (sim, start) = seated_as(Mode::Capitalist, 120).expect("a capitalist seat");
    let home = sim.seat.as_ref().unwrap().region;
    let mut with = sim.clone();
    let mut without = sim.clone();
    // far more forges than the trade has hands for
    with.seat.as_mut().unwrap().treasury = 1000.0;
    without.seat.as_mut().unwrap().treasury = 1000.0;
    let room = (with.regions[home].hands(TOOLS) / HANDS).ceil() + 10.0;
    with.regions[home].plant[TOOLS] += room;
    for y in start + 1..=start + 6 {
        with.step(y);
        without.step(y);
    }
    let (a, b) = (with.regions[home].market.alloc[TOOLS], without.regions[home].market.alloc[TOOLS]);
    assert!(a > 1.15 * b, "six years of empty forges drew the toolmakers' share from {:.3} to only {:.3}", b, a);
    // and a realm that houses its toolmakers accumulates faster
    assert!(with.regions[home].tools > without.regions[home].tools);
    assert!(with.regions[home].plant_yield(TOOLS) > 1.0 && with.regions[home].plant_yield(TOOLS) <= HOUSED + 1e-9);
}

#[test]
fn the_queue_can_be_reordered_struck_and_is_bounded() {
    let (mut sim, _) = seated_as(Mode::Communal, 160).or_else(|| seated_as(Mode::Capitalist, 120)).expect("a seat");
    let home = sim.seat.as_ref().unwrap().region;
    assert!(sim.order_building(0, home) && sim.order_building(4, home) && sim.order_building(5, home));
    assert!(sim.hurry_site(2));
    let order: Vec<usize> = sim.seat.as_ref().unwrap().sites.iter().map(|x| x.good).collect();
    assert_eq!(order, vec![5, 0, 4]);
    assert!(sim.cancel_site(1));
    assert!(!sim.cancel_site(7));
    assert_eq!(sim.seat.as_ref().unwrap().sites.len(), 2);
    while sim.order_building(1, home) {}
    assert_eq!(sim.seat.as_ref().unwrap().sites.len(), QUEUE);
    assert_eq!(sim.site_blocked(1, home), Some("the queue is full"));
    // somebody else's region takes no orders
    let other = (0..sim.regions.len()).find(|&i| !sim.ruled(i)).unwrap();
    sim.cancel_site(0);
    assert!(!sim.order_building(0, other));
}
