//! Buildings: counted where the player rules, neutral until she builds, and worth building.
use strata_sim::goods::{GRAIN, N, TOOLS};
use strata_sim::history::Sim;
use strata_sim::plant::{pit, sites_for, DEFS, HANDS, HOUSED, QUEUE, SITES};
use strata_sim::society::{ClassKind, Mode};
use strata_sim::world::generate;

fn seated_as(mode: Mode, start: i32) -> Option<(Sim, i32)> {
    (1..=10).find_map(|seed| seated_in(seed, mode, start))
}

/// The seat under `mode` in world `seed` at year `start`, if that world has one.
fn seated_in(seed: u64, mode: Mode, start: i32) -> Option<(Sim, i32)> {
    let mut sim = Sim::new(generate(seed, 24), seed);
    for y in 1..=start {
        sim.step(y);
    }
    let home = (0..sim.regions.len()).filter(|&i| sim.regions[i].mode == mode && sim.polities[sim.regions[i].polity].capital_region == i).max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap())?;
    sim.take_seat(home, start + 1);
    Some((sim, start))
}

#[test]
fn every_realm_counts_its_buildings_and_the_usual_pace_never_piles_up() {
    // (item 291: one set of rules for every realm. Until 0.26 only the player's regions were
    // counted, and a trade kept the most the usual pace had ever given it. Since 0.28 other
    // rulers order buildings too, so what stands past the usual is exactly what was ordered.)
    let mut sim = Sim::new(generate(3, 24), 3);
    for y in 1..=160 {
        sim.step(y);
        if y % 40 != 0 {
            continue;
        }
        let mut ordered = 0.0;
        for (i, r) in sim.regions.iter().enumerate().filter(|(_, r)| r.mode != Mode::Collapsed) {
            assert!(r.counted, "year {y}: a region nobody counts");
            // the usual pace's part is room for about half the people, however the trades have shifted
            // (the people it was counted for: the year's moves come after the count, so those who
            // arrived this year are housed by next year's, measured: a capitalist region took in
            // a third again its people in year 80 of world 3)
            let moved: f64 = sim.moves.iter().map(|m| if m.to == i { m.n } else if m.from == i { -m.n } else { 0.0 }).sum();
            // (a pit level houses half again as many: `plant::pit`, since 0.135; counted as levels
            // only, a region of many pits read under 0.4 once war's coal and ore drew hands to them, 0.137)
            let usual = r.usual_was.iter().enumerate().map(|(g, x)| x * pit(g)).sum::<f64>() * HANDS / (r.pop - moved).max(1.0);
            // (or less, since 0.99, where the ground has no more room for a trade)
            let ground_full = (0..N).any(|g| r.full(g));
            assert!(usual <= 0.6 && (usual >= 0.4 || ground_full), "year {y}: the usual pace gives room for {usual:.2} of the people");
            for g in 0..N {
                assert!(r.plant[g] >= r.usual_was[g] - 1e-9);
            }
        }
        for r in &sim.regions {
            ordered += (0..N).map(|g| r.plant[g] - r.usual_was[g]).sum::<f64>();
        }
        // and nothing stands past it that some ruler did not order and pay for, nor has anything ordered been lost
        // (since 302 the owners raise buildings of their own out of their pools as well, and
        // since 0.65 capital from abroad out of its export fund: item 40)
        let raised: u32 = sim.polities.iter().map(|p| p.purse.raised + p.purse.owners_raised + p.purse.abroad_raised).sum();
        // (less what the ground refused: since 0.99 a site that finishes on ground another
        // queue has just filled adds only the room left)
        let refused: f64 = sim.regions.iter().map(|r| r.refused).sum();
        assert!((ordered - (raised as f64 - refused)).abs() < 1e-6, "year {y}: {ordered:.3} levels past the usual, {raised} raised by rulers and owners, {refused:.3} refused by the ground");
        if y == 160 {
            assert!(raised > 0, "no ruler ordered a building in 160 years");
        }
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
        // (a seat taken in a realm at war finds provinces on the front that have lost people
        // faster than their buildings have fallen idle: a little more room than usual there)
        // (under capital the general law deepens the plant, and a level then needs fewer hands:
        // the usual pace's levels house half of the hands they needed before, `prod` times fewer
        // now, and the hands shed are the reserve army, so the yield is no longer the usual one)
        // (and since 0.65 a region may hold buildings that capital from abroad raised, over and
        // above the usual pace: it is better off for them, not as before)
        if !r.owned_abroad().is_empty() {
            continue;
        }
        // (and a province where the ruler before the seat, or its owners, had raised levels past
        // the usual pace is better off for them too: found on Wuliuan's world, where the seat's
        // realm held a small province with four levels of fuel works ordered before year 120.
        // There the usual pace must still keep its own levels, as under the general law)
        let ordered_before = (0..N).any(|g| r.plant[g] > r.usual_was[g] + 1e-9);
        if (r.mode == Mode::Capitalist && r.prod > 1.0) || ordered_before {
            assert!(usual_holds(r), "the usual pace keeps its levels: {:?}", (0..N).map(|g| r.housed(g) * r.prod).collect::<Vec<_>>());
        } else {
            assert!((r.plant_mean() - 1.0).abs() < 0.03 + 0.75 * r.struck + 0.02 * r.mobilised, "the usual pace houses half: {}", r.plant_mean());
        }
    }
    // and the usual pace keeps up with a growing, shifting people by itself
    for y in start + 1..=start + 20 {
        sim.step(y);
    }
    for i in sim.realm() {
        let r = &sim.regions[i];
        // (since 0.119 people move at the very end of the year, after the plant is counted: the
        // usual pace houses this year's newcomers in the next, so it is held to the people it
        // counted, those here before the year's arrivals)
        let counted = (r.pop - r.came) / r.pop;
        // (and since 0.99 the ground caps the farms, fuel works and mines a region has room
        // for: a seat on thin ore keeps the levels its ground holds, not the usual pace's)
        for g in 0..N {
            let room = r.land.as_ref().map(|l| l.cap[g]).unwrap_or(f64::INFINITY);
            let want = (r.usual(g) * counted).min(room);
            assert!(r.plant[g] >= want - 1e-9, "{}: {} against {} ({} came, room for {})", g, r.plant[g], r.usual(g), r.came, room);
        }
        if r.mode == Mode::Capitalist && r.prod > 1.0 {
            // (held, as the levels are above, to those counted before the year's arrivals: a
            // sixth of a province can arrive in one year, and its hands are housed the next)
            assert!(usual_holds_of(r, counted), "nobody ordered anything and the usual pace fell short");
        } else {
            assert!(r.plant_mean() > 0.97 - 0.75 * r.struck, "nobody ordered anything and the yield is {} with {:.2} out on strike", r.plant_mean(), r.struck);
        }
    }
}

#[test]
fn an_order_is_queued_paid_for_built_and_turns_out_more() {
    // (the first world whose capitalist seat has the ground for four more farms: in some the
    // province has room for fewer)
    let (sim, start, home) = (1..=10)
        .find_map(|seed| {
            let (mut sim, start) = seated_in(seed, Mode::Capitalist, 120)?;
            // (a seat takes over what its realm's rulers had on order, `take_seat`: the question here
            // is the player's own order, so the queue starts empty in both forks)
            sim.seat.as_mut().unwrap().sites.clear();
            let home = sim.seat.as_ref().unwrap().region;
            // (and the farms start with room for seven hands in ten: where every hand is housed already,
            // as the usual pace leaves this seat since item 1098, one more farm has nobody to take in)
            let r = &mut sim.regions[home];
            r.plant[GRAIN] = 0.7 * r.hands(GRAIN) / r.room_per(GRAIN);
            let mut tried = sim.clone();
            (0..4).all(|_| tried.order_building(GRAIN, home)).then_some((sim, start, home))
        })
        .expect("a capitalist seat with the ground for four more farms");
    let mut with = sim.clone();
    let mut without = sim.clone();
    let before = with.regions[home].plant[GRAIN];
    for _ in 0..4 {
        assert!(with.order_building(GRAIN, home));
    }
    assert_eq!(with.seat.as_ref().unwrap().sites.len(), 4);
    let purse = with.seat.as_ref().unwrap().treasury;
    // nothing is paid until builders reach a site; a season is long enough to finish a farm
    // (until 0.126 this read two months: how fast the builders go is the world's, and in the
    // world 0.126 makes this seat's two sites stood at 1.45 of their 2 levels after two)
    for m in 0..3 {
        with.month(start + 1, m);
        without.month(start + 1, m);
    }
    let s = with.seat.as_ref().unwrap();
    assert!(s.raised >= SITES as u32, "two sites were worked for a season and {} levels were raised", s.raised);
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
    let room = (with.regions[home].hands(TOOLS) / with.regions[home].hands_per()).ceil() + 10.0;
    with.regions[home].plant[TOOLS] += room;
    for y in start + 1..=start + 6 {
        with.step(y);
        without.step(y);
    }
    // (over every world with a capital seat, not the first: where the toolmakers are already a
    // fifth of the hands, a glut of forges draws few more, and since 0.63 the first world is one)
    let shorter = std::cell::Cell::new(0usize);
    let mut ratios: Vec<f64> = (1..=10)
        .filter_map(|seed| seated_in(seed, Mode::Capitalist, 120))
        .map(|(sim, start)| {
            let home = sim.seat.as_ref().unwrap().region;
            let (mut with, mut without) = (sim.clone(), sim);
            with.seat.as_mut().unwrap().treasury = 1000.0;
            without.seat.as_mut().unwrap().treasury = 1000.0;
            let room = (with.regions[home].hands(TOOLS) / with.regions[home].hands_per()).ceil() + 10.0;
            with.regions[home].plant[TOOLS] += room;
            for y in start + 1..=start + 6 {
                with.step(y);
                without.step(y);
            }
            let short = with.regions[home].mode == without.regions[home].mode && with.regions[home].market.shortage[TOOLS] > without.regions[home].market.shortage[TOOLS] + 1e-9;
            shorter.set(shorter.get() + short as usize);
            with.regions[home].market.alloc[TOOLS] / without.regions[home].market.alloc[TOOLS]
        })
        .collect();
    ratios.sort_by(|a, b| a.partial_cmp(b).unwrap());
    let median = ratios[ratios.len() / 2];
    assert!(ratios.len() >= 5 && median > 1.15, "six years of empty forges drew the toolmakers' share up by a median {median:.2} times ({ratios:.2?})");
    // and a realm that houses its toolmakers is not short of tools (until 0.60 this read
    // 'accumulates faster', tools a head; with production methods and capital's mechanisation
    // held by its input bill, the stock of tools a head moves by a percent either way here)
    // (the same order in both forks: since 0.126 the first world's housed fork changes order to
    // a Directorate within the six years, and a shortage under another order's markets says
    // nothing of the forges; the median above holds the claim across worlds)
    // (and across the worlds: since 0.134 one world's housed fork can run short where its
    // trades' tempers turned its history, so the claim is held by most worlds, not the first)
    assert!(shorter.get() * 3 <= ratios.len(), "housed toolmakers ran short of tools in {} of {} worlds", shorter.get(), ratios.len());
    if with.regions[home].mode != without.regions[home].mode || with.regions[home].market.shortage[TOOLS] > without.regions[home].market.shortage[TOOLS] + 1e-9 {
        return;
    }
    assert!(with.regions[home].tools > 0.97 * without.regions[home].tools, "tools a head {:.3} housed against {:.3}", with.regions[home].tools, without.regions[home].tools);
    // (reckoned with nobody out on strike: a strike empties housed room, see tests/politics.rs)
    let mut calm = with.regions[home].clone();
    calm.struck = 0.0;
    // (a production method can raise a housed hand's yield past `HOUSED`: item 228)
    assert!(calm.plant_yield(TOOLS) > 1.0 && calm.plant_yield(TOOLS) <= HOUSED * strata_sim::plant::METHOD_YIELD[2] + 1e-9);
    assert!(with.regions[home].plant_yield(TOOLS) <= calm.plant_yield(TOOLS));
}

#[test]
fn the_queue_can_be_reordered_struck_and_is_bounded() {
    let (mut sim, _) = seated_as(Mode::Communal, 160).or_else(|| seated_as(Mode::Capitalist, 120)).expect("a seat");
    let home = sim.seat.as_ref().unwrap().region;
    // (the test is about the orders it gives: whatever the seat came with is struck first)
    sim.seat.as_mut().unwrap().sites.clear();
    // (three goods the seat may order at home: which these are moves with the world, as a law
    // may bar one or the ground fill with another)
    let open: Vec<usize> = (0..N).filter(|&g| sim.site_blocked(g, home).is_none()).take(3).collect();
    assert_eq!(open.len(), 3, "the seat may order three kinds of building at home");
    let (a, b, c) = (open[0], open[1], open[2]);
    assert!(sim.order_building(a, home) && sim.order_building(b, home) && sim.order_building(c, home));
    assert!(sim.hurry_site(2));
    let order: Vec<usize> = sim.seat.as_ref().unwrap().sites.iter().map(|x| x.good).collect();
    assert_eq!(order, vec![c, a, b]);
    assert!(sim.cancel_site(1));
    assert!(!sim.cancel_site(7));
    assert_eq!(sim.seat.as_ref().unwrap().sites.len(), 2);
    // (filled with cloth works: since 0.99 the ground holds only so many fuel works, and on
    // generator 4's seed the seat's ground ran out before the queue did)
    while sim.order_building(3, home) {}
    assert_eq!(sim.seat.as_ref().unwrap().sites.len(), QUEUE);
    assert_eq!(sim.site_blocked(3, home), Some("the queue is full"));
    // somebody else's region takes no orders
    let other = (0..sim.regions.len()).find(|&i| !sim.ruled(i)).unwrap();
    sim.cancel_site(0);
    assert!(!sim.order_building(a, other));
}

/// House every hand of every trade but `skip` in the seat's home region.
/// Every trade's levels house at least the usual half of the hands they needed before the
/// plant was deepened (or everyone).
fn usual_holds(r: &strata_sim::history::Region) -> bool {
    usual_holds_of(r, 1.0)
}

/// As `usual_holds`, with only a share `counted` of the people there to house.
fn usual_holds_of(r: &strata_sim::history::Region, counted: f64) -> bool {
    // (a good whose levels fill all the room the ground has for them is held by the ground, not the pace)
    let full = |g: usize| r.land.as_ref().map(|l| r.plant[g] >= l.cap[g] - 1e-9).unwrap_or(false);
    let housed = |g: usize| r.housed(g) / counted.max(1e-9);
    (0..N).all(|g| full(g) || housed(g) >= 0.999 || housed(g) * r.prod >= strata_sim::plant::HOUSED0 - 0.03)
}

fn house_all(sim: &mut Sim, home: usize, skip: Option<usize>) {
    for g in (0..N).filter(|g| Some(*g) != skip) {
        let need = sim.regions[home].hands(g) / sim.regions[home].hands_per();
        sim.regions[home].plant[g] = sim.regions[home].plant[g].max(need * 1.02);
    }
}

fn share(sim: &Sim, i: usize, k: ClassKind) -> f64 {
    sim.regions[i].class(k).map(|c| sim.regions[i].classes[c].share).unwrap_or(0.0)
}

/// Paired forks of capital's seat in every world that has one, the one fully housed and the
/// other left alone, and the means over those worlds: one world's four years can go either
/// way on a war or a strike (measured: 0.350 against 0.365 in organisation in a single world).
#[test]
fn under_capital_buildings_turn_those_on_their_own_account_into_hands() {
    let waged = |s: &Sim, home: usize| share(s, home, ClassKind::Proletariat) + share(s, home, ClassKind::Unwaged);
    let org = |s: &Sim, home: usize| s.regions[home].exploited().map(|e| s.regions[home].classes[e].org).unwrap();
    // [petty owners, waged, organisation] with every hand housed, then without
    let (mut a, mut b, mut n) = ([0.0; 4], [0.0; 4], 0.0);
    'worlds: for seed in 1..=10 {
        let Some((sim, start)) = seated_in(seed, Mode::Capitalist, 120) else { continue };
        let home = sim.seat.as_ref().unwrap().region;
        let (mut with, mut without) = (sim.clone(), sim.clone());
        for y in start + 1..=start + 4 {
            house_all(&mut with, home, None);
            // (the owners' pools stay out of both forks: since 302 they raise buildings of their
            // own in the fork left alone too, and the question is what housing does)
            for s in [&mut with, &mut without] {
                let p = s.regions[home].polity;
                s.polities[p].purse.private.clear();
                s.polities[p].purse.pools = Default::default();
            }
            with.step(y);
            without.step(y);
            if with.regions[home].mode != Mode::Capitalist || without.regions[home].mode != Mode::Capitalist || !with.regions[home].counted || !without.regions[home].counted {
                // (the seat changed order before the four years were out: another world)
                continue 'worlds;
            }
            let total: f64 = with.regions[home].classes.iter().map(|c| c.share).sum();
            assert!((total - 1.0).abs() < 0.02, "seed {seed}: the classes are the whole people: {total}");
        }
        for (sum, s) in [(&mut a, &with), (&mut b, &without)] {
            sum[0] += share(s, home, ClassKind::PettyOwners);
            sum[1] += waged(s, home);
            sum[2] += org(s, home);
            sum[3] += s.regions[home].housed_all();
        }
        n += 1.0;
    }
    assert!(n >= 4.0, "only {n} worlds kept a capitalist seat for four years");
    let (a, b) = (a.map(|x| x / n), b.map(|x| x / n));
    assert!(a[0] < 0.6 * b[0], "fully housed, the petty owners are {:.3} of the people against {:.3}", a[0], b[0]);
    // (about the usual twelfth before the general law; with it the hands a deepened plant sheds
    // fall back on their own account as well as into the reserve, so at least that)
    assert!(b[0] > 0.09 && b[0] < 0.2, "a seat that orders nothing keeps at least the usual twelfth: {:.3}", b[0]);
    assert!(a[1] > b[1] + 0.04, "waged: {:.3} against {:.3}", a[1], b[1]);
    // and gathered under one roof they organise faster than they would from want alone
    // (item 296: organisation grows by want times how many are gathered). Since the general
    // law (302) the fork left alone holds a reserve army whose want outweighs the gathering:
    // measured over eight years, 0.594 housed against 0.637 left alone, and over four, with
    // other realms' laws (0.54), 0.434 against 0.457. So the gathering is checked as the
    // factor it is; organisation itself is no longer a claim of this test.
    assert!(a[3] > b[3] + 0.3, "gathered: {:.3} against {:.3}", a[3], b[3]);
}

#[test]
fn under_the_lords_towns_are_traders_and_farms_are_not() {
    // (the means over every world with a lords' seat that holds three years: in one world the towns
    // can stand over their usual size before anything is housed, which leaves less to add, seen at
    // 1.39 times in the first once the tiers of government were paid for)
    let (mut t, mut f, mut w, mut n) = (0.0, 0.0, 0.0, 0);
    for seed in 1..=10 {
        let Some((sim, start)) = seated_in(seed, Mode::Tributary, 60) else { continue };
        let home = sim.seat.as_ref().unwrap().region;
        let (mut towns, mut farms, mut without) = (sim.clone(), sim.clone(), sim.clone());
        let mut held = true;
        for y in start + 1..=start + 3 {
            house_all(&mut towns, home, Some(GRAIN));
            let need = farms.regions[home].hands(GRAIN) / farms.regions[home].hands_per();
            farms.regions[home].plant[GRAIN] = farms.regions[home].plant[GRAIN].max(need * 1.02);
            towns.step(y);
            farms.step(y);
            without.step(y);
            held &= [&towns, &farms, &without].iter().all(|s| s.regions[home].mode == Mode::Tributary && s.regions[home].counted);
        }
        if !held {
            continue;
        }
        n += 1;
        t += share(&towns, home, ClassKind::Traders);
        w += share(&without, home, ClassKind::Traders);
        let farmed = share(&farms, home, ClassKind::Traders);
        f += farmed;
        assert!((farmed - share(&without, home, ClassKind::Traders)).abs() < 0.005, "seed {seed}: farms alone make no towns");
        let total: f64 = towns.regions[home].classes.iter().map(|c| c.share).sum();
        assert!((total - 1.0).abs() < 1e-6, "{total}");
    }
    assert!(n >= 3, "a lords' seat that holds in only {n} worlds of ten");
    let k = n as f64;
    println!("traders over {n} worlds: towns housed {:.3}, farms {:.3}, neither {:.3}", t / k, f / k, w / k);
    assert!(t > 1.4 * w, "with every trade but farming housed the traders are {:.3} against {:.3}", t / k, w / k);
}

#[test]
fn under_the_councils_plant_needs_offices() {
    // (over every world with a council seat that holds four years: one world's cadre can sit
    // near its ceiling already. Since 0.56 the councils' seats at year 160 are better housed
    // to begin with (history runs differently once realms can borrow), so the gap is measured against more
    // housing already standing: 0.060 against 0.051 over five worlds, where it was 0.060
    // against 0.043.)
    let (mut a, mut b, mut n) = (0.0, 0.0, 0);
    for seed in 1..=10 {
        let Some((sim, start)) = seated_in(seed, Mode::Communal, 160) else { continue };
        let home = sim.seat.as_ref().unwrap().region;
        let (mut with, mut without) = (sim.clone(), sim.clone());
        let mut held = true;
        for y in start + 1..=start + 3 {
            house_all(&mut with, home, None);
            with.step(y);
            without.step(y);
            if with.regions[home].mode != Mode::Communal || without.regions[home].mode != Mode::Communal || !with.regions[home].counted || !without.regions[home].counted {
                held = false;
                break;
            }
        }
        if !held {
            continue;
        }
        // (housed, the cadre is never smaller: the plant needs its offices)
        assert!(share(&with, home, ClassKind::Cadre) >= share(&without, home, ClassKind::Cadre) - 1e-9, "world {seed}: housing shrank the cadre");
        a += share(&with, home, ClassKind::Cadre);
        b += share(&without, home, ClassKind::Cadre);
        n += 1;
        assert!((share(&with, home, ClassKind::Cadre) + share(&with, home, ClassKind::Commoners) - 1.0).abs() < 1e-9);
    }
    assert!(n >= 2, "only {n} council seats held four years");
    assert!(a > 1.12 * b, "fully housed the cadre is {:.3} of the people against {:.3}, over {n} worlds", a / n as f64, b / n as f64);
}

#[test]
fn buildings_short_of_hands_take_on_the_unwaged() {
    // (asked over several seats and of the first year, when nothing else has yet answered: a
    // few years on, wages, organisation and the cycle have all moved with the hiring, and one
    // world's employment says little)
    let (mut seats, mut gain) = (0, 0.0);
    for start in [80, 100, 120, 140, 160, 180, 200] {
        let Some((sim, start)) = seated_as(Mode::Capitalist, start) else { continue };
        let home = sim.seat.as_ref().unwrap().region;
        let (mut with, mut without) = (sim.clone(), sim.clone());
        // room for a fifth again as many as work at each trade
        for g in 0..N {
            let need = with.regions[home].hands(g) / with.regions[home].hands_per();
            with.regions[home].plant[g] = with.regions[home].plant[g].max(need * 1.2);
        }
        assert!(with.regions[home].vacancy() > 0.0);
        with.step(start + 1);
        without.step(start + 1);
        if with.regions[home].mode != Mode::Capitalist || without.regions[home].mode != Mode::Capitalist {
            continue;
        }
        // (counted in hands, not as a share: since 0.119 empty room also draws people from next
        // door, who arrive at the year's end looking for work and are taken on the year after, so
        // the share out of work can rise while more are at work)
        let pool = |r: &strata_sim::history::Region| r.pop * r.classes.iter().filter(|c| matches!(c.kind, ClassKind::Proletariat | ClassKind::Unwaged)).map(|c| c.share).sum::<f64>();
        let (at_work, was_at_work) = (with.regions[home].v * pool(&with.regions[home]), without.regions[home].v * pool(&without.regions[home]));
        let was_idle = (1.0 - without.regions[home].v) * pool(&without.regions[home]);
        assert!(at_work >= was_at_work - 1e-9, "year {start}: empty room put hands out of work ({at_work:.0} at work against {was_at_work:.0})");
        seats += 1;
        gain += (at_work - was_at_work) / was_idle.max(1e-9);
    }
    assert!(seats >= 4, "too few capitalist seats: {seats}");
    let gain = gain / seats as f64;
    assert!(gain > 0.05, "over {seats} seats empty room took on only {:.1}% of the unwaged in a year", 100.0 * gain);
}

#[test]
fn buildings_outlast_the_order_that_raised_them() {
    // house everything, then wait for the order at the seat to change under the same ruler
    let mut seen = 0;
    // (several seats, so that the test asks the rule and not one world's history)
    for (mode, start) in [(Mode::Capitalist, 120), (Mode::Tributary, 60), (Mode::Capitalist, 80), (Mode::Tributary, 30), (Mode::Capitalist, 160), (Mode::Tributary, 90), (Mode::Capitalist, 200)] {
        let Some((mut sim, start)) = seated_as(mode, start) else { continue };
        let home = sim.seat.as_ref().unwrap().region;
        for y in start + 1..=start + 60 {
            if sim.regions[home].mode == mode {
                house_all(&mut sim, home, None);
            }
            let before: f64 = sim.regions[home].plant.iter().sum();
            sim.step(y);
            let over = sim.seat.as_ref().map(|s| s.over).unwrap_or(true);
            if over || sim.regions[home].mode == Mode::Collapsed {
                break;
            }
            if sim.regions[home].mode != mode {
                seen += 1;
                let r = &sim.regions[home];
                assert!(r.counted, "the order changed in year {y} and the buildings stopped being counted");
                // (the levels stand; what they house is counted at the new order's hands a level:
                // under capital a level of a region far ahead in tools takes fewer hands,
                // `Region::hands_per`, so the share housed is read at the old order's count.
                // Measured at 0.75: a lords' province at 1.7 times the productivity read 0.65.)
                let levels: f64 = r.plant.iter().sum();
                assert!(levels > 0.95 * before, "the order changed in year {y} and the levels fell from {before:.1} to {levels:.1}");
                let at_old: f64 = (0..N).map(|g| r.market.alloc[g] * (r.plant[g] * HANDS / r.hands(g).max(1.0)).min(1.0)).sum();
                assert!(at_old > 0.8, "the order changed in year {y} and only {at_old:.2} of the hands still have room ({:.2} at the new order's count)", r.housed_all());
                break;
            }
        }
    }
    assert!(seen > 0, "no seat lived through a change of order: pick other seats for this test");
}

/// Item 238 (third slice of item 291): a ruler nobody plays lays the player's hand on goods,
/// at the player's price. What an order has always pushed is a subsidy it pays for, and a
/// ruler without a season's income in hand lets it lapse and levies what the realm has most of.
#[test]
fn other_rulers_pay_for_what_they_push_and_levy_when_short() {
    use strata_sim::goods::ARMS;
    // (0.141: a lost war can now turn a lords' realm over, so the world that is read is the
    // first of a few that still has one at year 40)
    let (sim, p) = [7u64, 8, 9, 11, 13]
        .iter()
        .find_map(|&seed| {
            let mut sim = Sim::new(generate(seed, 24), seed);
            for y in 1..=40 {
                sim.step(y);
            }
            let p = (0..sim.polities.len()).find(|&p| sim.polities[p].alive && sim.polity_mode(p) == Mode::Tributary && sim.regions[sim.polities[p].capital_region].mode == Mode::Tributary)?;
            Some((sim, p))
        })
        .expect("a lords' realm at year 40");
    let cap = sim.polities[p].capital_region;
    assert_eq!(sim.polities[p].purse.hand[ARMS], 1, "the lords push arms, and it is the hand that does it");
    assert!(sim.regions[cap].market.push[ARMS] > 0.0 && sim.regions[cap].market.favoured.is_none(), "the push is the subsidy's, not a free favour");
    // it is paid for: the same month with the hand lifted costs the treasury less
    let (mut pays, mut free) = (sim.clone(), sim.clone());
    free.polities[p].purse.treasury = 0.0;
    free.polities[p].purse.rate = 0.0;
    free.accords.clear(); // (an agreement draws hands with no treasury behind it: item 716)
    let before = pays.polities[p].purse.treasury;
    pays.polities[p].purse.rate = 0.0;
    pays.market(41, 0);
    assert!(pays.polities[p].purse.treasury < before, "a subsidy that costs nothing: {} then {}", before, pays.polities[p].purse.treasury);
    // an empty treasury pays for nothing, so nothing is pushed
    free.market(41, 0);
    assert_eq!(free.regions[cap].market.push[ARMS], 0.0, "an empty treasury still armed its realm");
    // and a ruler short of a season's income levies what the realm has most of, never bread
    let mut short = sim.clone();
    short.polities[p].purse.treasury = 1.0;
    short.polities[p].purse.rate = 10.0;
    short.market(41, 0);
    let hand = short.polities[p].purse.hand;
    assert!(hand.iter().all(|h| *h <= 0) && hand.iter().filter(|h| **h < 0).count() == 1 && hand[GRAIN] == 0, "a ruler short of money did not levy one good and spare bread: {hand:?}");
    assert!(short.polities[p].purse.treasury > 1.0, "the levy brought nothing in");
}

/// A realm works more sites at once as it holds more regions (item 571: it was two whatever the
/// realm's size, so a wide realm's treasury had nothing to buy).
#[test]
fn a_wider_realm_works_more_sites_at_once() {
    assert_eq!(sites_for(1), SITES, "a one-region realm builds as it always did");
    assert_eq!(sites_for(3), 3);
    assert_eq!(sites_for(9), 5);
    assert_eq!(sites_for(31), 12);
    for n in 1..40 {
        assert!(sites_for(n + 1) >= sites_for(n));
    }
    // and in play: the widest seat on offer raises more levels in a season than SITES allows
    let mut best: Option<(Sim, i32, usize)> = None;
    for seed in 1..=12u64 {
        // (the seat of the widest realm under capital, not of the most peopled: on generator 6's
        // worlds the most peopled capital in twelve seeds held two regions)
        let start = 120;
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=start {
            sim.step(y);
        }
        let width = |i: usize| sim.regions.iter().filter(|r| r.polity == sim.regions[i].polity).count();
        let Some(home) = (0..sim.regions.len()).filter(|&i| sim.regions[i].mode == Mode::Capitalist && sim.polities[sim.regions[i].polity].capital_region == i).max_by_key(|&i| width(i)) else { continue };
        sim.take_seat(home, start + 1);
        let n = sim.realm().len();
        if best.as_ref().map_or(true, |b| n > b.2) {
            best = Some((sim, start, n));
        }
    }
    let (mut sim, start, n) = best.expect("a capitalist seat");
    assert!(sites_for(n) > SITES, "no seat wide enough to judge by: {n} regions");
    sim.seat.as_mut().unwrap().sites.clear();
    sim.seat.as_mut().unwrap().treasury = 5000.0;
    let home = sim.seat.as_ref().unwrap().region;
    for _ in 0..sites_for(n) + 2 {
        assert!(sim.order_building(GRAIN, home));
    }
    for m in 0..3 {
        sim.month(start + 1, m);
    }
    let raised = sim.seat.as_ref().unwrap().raised as usize;
    assert!(raised > SITES, "a realm of {n} regions raised {raised} levels in a season");
}
