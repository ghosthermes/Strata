//! Who owns the buildings (item 300): the shares are kept honestly and nothing reads them yet.
use strata_sim::goods::{GRAIN, N};
use strata_sim::history::Sim;
use strata_sim::owners::{founder, may_own, CAPITAL, LANDED, N_OWNERS, STATE};
use strata_sim::society::Mode;
use strata_sim::world::generate;

/// In every region and every year, each building's shares sum to one, and nobody holds
/// anything the order in force does not suffer them to hold.
#[test]
fn every_level_is_somebodys_and_nobodys_the_order_forbids() {
    for seed in [1, 2, 3] {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=200 {
            sim.step(y);
            for r in sim.regions.iter().filter(|r| r.counted) {
                for g in 0..N {
                    let sum: f64 = r.owners[g].iter().sum();
                    assert!((sum - 1.0).abs() < 1e-9, "seed {seed} year {y} {}: shares of building {g} sum to {sum}", r.name);
                    assert!(r.owners[g].iter().all(|&x| (0.0..=1.0 + 1e-9).contains(&x)), "seed {seed} year {y} {}: a share out of range", r.name);
                }
            }
        }
        // (checked once the year's count has run: a region whose order changed this year is
        // put right the next time its buildings are counted)
        sim.step(201);
        for r in sim.regions.iter().filter(|r| r.counted && r.mode_since < 200) {
            for g in 0..N {
                for k in 0..N_OWNERS {
                    // (capital from abroad stands as a concession under the lords: `abroad.rs`)
                    let concession = k == CAPITAL && r.mode == Mode::Tributary && r.foreign(g) > 1.0 - 1e-6;
                    assert!(may_own(r.mode, k) || r.owners[g][k] < 1e-9 || concession, "seed {seed} {}: owner {k} holds building {g} under {:?}", r.name, r.mode);
                }
            }
        }
    }
}

/// What an order founds outlasts it where the next order lets it stand: capital that rose
/// under lords finds the estates already there. This is the ground rent will stand on.
#[test]
fn capital_finds_the_estates_standing() {
    let (mut landlords, mut capitalist) = (0, 0);
    for seed in 1..=4 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        // (a region that turned capitalist this year has had no year to build in: since 0.63
        // two of seed 2's do so in year 120 itself)
        let mut since = vec![0; sim.regions.len()];
        let mut was: Vec<Mode> = sim.regions.iter().map(|r| r.mode).collect();
        for y in 1..=120 {
            sim.step(y);
            for (i, r) in sim.regions.iter().enumerate() {
                if r.mode != was[i] {
                    (since[i], was[i]) = (y, r.mode);
                }
            }
        }
        for (_, r) in sim.regions.iter().enumerate().filter(|(i, r)| r.mode == Mode::Capitalist && since[*i] <= 118) {
            capitalist += 1;
            let o = r.owned();
            if o[LANDED] > 0.05 {
                landlords += 1;
            }
            assert!(o[CAPITAL] > 0.0, "{}: capital builds for itself under its own order", r.name);
        }
        for r in sim.regions.iter().filter(|r| r.mode == Mode::Directorate) {
            assert!(r.owned()[STATE] > 0.999, "{}: a Directorate holds everything", r.name);
        }
    }
    assert!(capitalist > 10, "the worlds have capitalist regions by year 120 ({capitalist})");
    assert!(landlords * 2 > capitalist, "most of them still have landlords ({landlords} of {capitalist})");
}

/// A level the treasury paid for is the realm's, whoever founded the rest.
#[test]
fn what_the_treasury_builds_is_the_realms() {
    let seed = 5;
    let mut sim = Sim::new(generate(seed, 24), seed);
    let home = (0..sim.regions.len()).max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap()).unwrap();
    sim.take_seat(home, 1);
    sim.step(1);
    let r = &sim.regions[home];
    assert_eq!(founder(r.mode), LANDED, "every world starts under lords");
    let held_before = r.owners[GRAIN][STATE] * r.plant[GRAIN];
    assert!(held_before < 1e-9, "the crown has built nothing yet");
    sim.seat.as_mut().unwrap().treasury += 500.0;
    assert!(sim.order_building(GRAIN, home));
    for y in 2..=4 {
        sim.step(y);
    }
    let r = &sim.regions[home];
    let held = r.owners[GRAIN][STATE] * r.plant[GRAIN];
    assert!((held - 1.0).abs() < 1e-6, "one farm level is the realm's (it holds {held})");
    assert!(r.owners[GRAIN][LANDED] > 0.0, "and the estates keep theirs");
}

/// Under capital the owning class splits by what it lives on (0.39): where rent is paid there
/// are landlords who eat it, capital eats the profit that is not ploughed back, the two
/// together are the two in a hundred who own.
#[test]
fn under_capital_rent_keeps_a_class_of_landlords() {
    use strata_sim::plant::{LANDED_CLASS, LANDLORDS};
    use strata_sim::society::ClassKind;
    let (mut with, mut without, mut gone) = (0, 0, 0);
    // (six worlds: since 0.72 a realm that holds capital abroad is left out, as the region that hosts it was)
    for seed in [1, 2, 3, 4, 5, 6] {
        let mut sim = Sim::new(generate(seed, 24), seed);
        let mut foreign = vec![false; sim.regions.len()];
        for y in 1..=240 {
            // (a realm whose capital holds buildings abroad is paid their profit home, into its
            // owners' incomes: item 40; seen once rights were won at war, 0.70)
            let held_before: Vec<bool> = (0..sim.polities.len()).map(|p| !sim.holdings_of(p).is_empty()).collect();
            // (the landlords' share at the year's start: a class that forms in the year is read from
            // the next, as a new order is. Seen at 0.90, seed 3 year 91: 0.0002 to 0.0036 in a year)
            let formed: Vec<bool> = sim.regions.iter().map(|r| r.class(ClassKind::Landlords).map(|c| r.classes[c].share >= 0.02 * LANDED_CLASS * 0.999).unwrap_or(false)).collect();
            // (capital from abroad can come and go inside one year: a level raised abroad in the
            // spring is paid its profit home at the close and seized after it. Seen on generator 4,
            // seed 6 year 56: so look at what is held abroad on the closing day itself, before
            // the books are closed. Buildings are raised only on days 0, 7, 14 and 21.)
            use strata_sim::goods::{DAYS, MONTHS};
            for m in 0..MONTHS - 1 {
                sim.month(y, m);
            }
            for d in 0..DAYS - 1 {
                sim.day(y, MONTHS - 1, d);
            }
            let at_close: Vec<bool> = sim.regions.iter().map(|r| !r.abroad.is_empty()).collect();
            sim.day(y, MONTHS - 1, DAYS - 1);
            let held: Vec<bool> = (0..sim.polities.len()).map(|p| held_before.get(p).copied().unwrap_or(false) || !sim.holdings_of(p).is_empty()).collect();
            for r in sim.regions.iter() {
                // no order but capital has a landlord class at all
                assert!(r.mode == Mode::Capitalist || (r.class(ClassKind::Landlords).is_none() && !r.has_landlords()), "seed {seed} year {y} {}: landlords under {:?}", r.name, r.mode);
                if r.mode != Mode::Capitalist || !r.counted || r.mode_since >= y - 1 {
                    continue;
                }
                let (c, l) = (r.class(ClassKind::Capital).unwrap(), r.class(ClassKind::Landlords).unwrap());
                let (cs, ls) = (r.classes[c].share, r.classes[l].share);
                assert!((cs + ls - 0.02).abs() < 1e-9, "seed {seed} year {y} {}: those who own are {} of the people", r.name, cs + ls);
                assert!(ls <= 0.02 * LANDLORDS + 1e-9, "capital stays the larger");
                // the estates' line is the rent and nothing else; nobody draws for those who work
                assert!((r.dividend[LANDED] - r.rent).abs() < 1e-9 && r.dividend[3] == 0.0);
                // (where capital from abroad held levels this year, part of capital's line was paid
                // home to it and not eaten here: item 40)
                if !r.abroad.is_empty() || foreign[r.id] || at_close[r.id] || held[r.polity] {
                    continue;
                }
                if r.has_landlords() && r.rent > 0.0 && !formed.get(r.id).copied().unwrap_or(false) {
                    continue;
                }
                if r.has_landlords() && r.rent > 0.0 {
                    with += 1;
                    assert!(ls >= 0.02 * LANDED_CLASS * 0.999);
                    // the landlords eat the rent and capital the profit drawn (a head, the one
                    // against the other: the people are counted again after the year's incomes)
                    // (and each what its offices kept of the region's take: `tiers.rs`, item 930)
                    // (and each what its works were paid over the price abroad and did not plough
                    // back, half of it where nobody sets the lever: item 717)
                    let abroad = |k: usize| 0.5 * sim.haul.last.get(r.id).map_or(0.0, |x| x.asked[k]);
                    let theirs = (r.rent + abroad(LANDED) + sim.stayed_with(r.id, ClassKind::Landlords)) / ls;
                    let capitals = r.dividend[CAPITAL] + abroad(CAPITAL) + sim.stayed_with(r.id, ClassKind::Capital);
                    let want = theirs / (capitals / cs);
                    let got = r.classes[l].income / r.classes[c].income;
                    // (an income is never entered under 0.05 a head: a year with no profit drawn)
                    let floored = r.classes[c].income <= 0.0501 || r.classes[l].income <= 0.0501;
                    // (nor is a war's bill laid on what an office keeps: it falls on rent and profit)
                    let floored = floored || sim.bill_of(r.polity) != 0;
                    assert!(floored || (got - want).abs() <= 1e-6 * want.max(1.0), "seed {seed} year {y} {}: a landlord eats {got} of what an owner of capital does, and the rent says {want}", r.name);
                } else {
                    without += 1;
                    assert!((r.classes[l].income - r.classes[c].income).abs() < 1e-9, "one table where there is no class of landlords");
                    if r.owned()[LANDED] < 1e-6 {
                        gone += 1;
                    }
                }
            }
            foreign = sim.regions.iter().map(|r| !r.abroad.is_empty()).collect();
        }
    }
    assert!(with > 200 && without > 200 && gone > 50, "landlords in {with} region-years, none in {without}, the estates gone in {gone}");
}
