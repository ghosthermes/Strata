//! The books: the state's hand on each good, from a hard levy to a heavy subsidy.
use strata_sim::goods::{CLOTH, GRAIN, LUX, N, PUSH, TOOLS};
use strata_sim::history::Sim;
use strata_sim::laws::laws;
use strata_sim::player::{B_LEVY, B_SUBSIDY};
use strata_sim::society::Mode;
use strata_sim::world::generate;

fn seated_as(mode: Mode, start: i32) -> (Sim, i32) {
    for seed in 1..=10 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=start {
            sim.step(y);
        }
        let home = (0..sim.regions.len()).filter(|&i| sim.regions[i].mode == mode && sim.polities[sim.regions[i].polity].capital_region == i).max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap());
        if let Some(home) = home {
            sim.take_seat(home, start + 1);
            return (sim, start);
        }
    }
    panic!("no seat under {mode:?} at year {start}");
}

/// Her hand and nothing beside it: an agreement or a duty her realm came with draws hands to
/// goods of its own accord (items 715 and 716).
fn hand_alone(sim: &mut Sim) {
    sim.accords.clear();
    let s = sim.seat.as_mut().unwrap();
    s.enacted.retain(|&l| laws()[l].trade.is_none());
    s.customs = [Some(0); N];
}

#[test]
fn the_players_hand_on_goods_stops_at_her_borders() {
    let (mut sim, start) = seated_as(Mode::Capitalist, 120);
    for g in 0..N {
        assert!(sim.set_hand(g, if g % 2 == 0 { -2 } else { 2 }));
    }
    let held: Vec<usize> = sim.regions.iter().map(|r| r.polity).collect();
    hand_alone(&mut sim);
    // (an agreement or a duty may end as the year closes, after its last market)
    let (signed, duties) = (sim.accords.clone(), sim.polities.iter().map(|p| p.purse.customs).collect::<Vec<_>>());
    sim.step(start + 1);
    let me = sim.player_polity().unwrap();
    // (since 0.32 every ruler has a hand of its own, by habit: one good at most, at the first
    // step. What must not happen is the player's settings reaching past her borders.)
    for r in &sim.regions {
        if r.polity != me {
            let theirs = sim.polities[r.polity].purse.hand;
            assert!(theirs.iter().filter(|h| **h != 0).count() <= 1 && theirs.iter().all(|h| h.abs() <= 1), "{} is not the player's and carries her hand on its goods: {theirs:?}", r.name);
            // (a province that changed hands when the year closed carries the push of its old
            // ruler's last market: seen at 0.92)
            if held[r.id] != r.polity {
                continue;
            }
            for g in 0..N {
                // (a hand the treasury cannot pay pushes nothing, so only this way round. Since
                // items 715 and 716 the ruler's own customs and agreements draw hands too.)
                let own = theirs[g] != 0 || sim.polities[r.polity].purse.customs != [0; N] || duties.get(r.polity).is_some_and(|d| *d != [0; N]) || signed.iter().chain(&sim.accords).any(|x| (x.a == r.polity || x.b == r.polity) && x.goods & (1 << g) != 0);
                assert!(r.market.push[g] == 0.0 || own, "{}: the push on good {g} is not its own ruler's hand", r.name);
            }
        }
    }
    let home = sim.seat.as_ref().unwrap().region;
    assert_eq!(sim.regions[home].market.push[GRAIN], -PUSH[2]);
    assert_eq!(sim.regions[home].market.favoured, None, "the player's realm has no favoured good any more: the hand replaces it");
    // out of range is refused
    assert!(!sim.set_hand(N, 1) && !sim.set_hand(0, 3) && !sim.set_hand(0, -3));
}

#[test]
fn a_levy_fills_the_treasury_and_empties_the_stalls() {
    let (sim, start) = seated_as(Mode::Capitalist, 120);
    let home = sim.seat.as_ref().unwrap().region;
    let (mut with, mut without) = (sim.clone(), sim);
    assert!(with.set_hand(CLOTH, -2));
    for y in start + 1..=start + 2 {
        with.step(y);
        without.step(y);
    }
    let (a, b) = (with.seat.as_ref().unwrap(), without.seat.as_ref().unwrap());
    assert!(a.booked[B_LEVY] > 3.0, "a hard levy on cloth brought in {:.1} last year", a.booked[B_LEVY]);
    assert_eq!(b.booked[B_LEVY], 0.0);
    assert!(a.treasury > b.treasury);
    // cloth is what keeps people calm: taken from the stalls, it is dearer and they are not
    assert!(with.regions[home].market.price[CLOTH] > without.regions[home].market.price[CLOTH]);
    assert!(with.regions[home].unrest > without.regions[home].unrest, "unrest {:.3} against {:.3}", with.regions[home].unrest, without.regions[home].unrest);
}

#[test]
fn a_subsidy_is_paid_for_and_draws_hands() {
    let (sim, start) = seated_as(Mode::Capitalist, 120);
    let home = sim.seat.as_ref().unwrap().region;
    let (mut with, mut without) = (sim.clone(), sim);
    assert!(with.set_hand(TOOLS, 2));
    for y in start + 1..=start + 3 {
        with.step(y);
        without.step(y);
    }
    let (a, b) = (with.seat.as_ref().unwrap(), without.seat.as_ref().unwrap());
    assert!(a.booked[B_SUBSIDY] < -3.0, "a heavy subsidy on tools cost {:.1} last year", -a.booked[B_SUBSIDY]);
    assert!(a.treasury < b.treasury);
    let (x, y) = (with.regions[home].market.alloc[TOOLS], without.regions[home].market.alloc[TOOLS]);
    assert!(x > 1.2 * y, "three years of a heavy subsidy drew the toolmakers' share from {y:.3} to only {x:.3}");
    assert!(with.regions[home].output / with.regions[home].pop > without.regions[home].output / without.regions[home].pop);
}

#[test]
fn a_subsidy_the_treasury_cannot_pay_is_not_paid() {
    // (a realm at peace and owing nothing: a war's upkeep and reparations are paid out of the
    // same treasury month by month, and ate the levy before the subsidy could be paid, seen at
    // 0.69 when the world moved)
    let start = 120;
    let mut sim = (1..=40u64)
        .filter_map(|seed| {
            let mut sim = Sim::new(generate(seed, 24), seed);
            for y in 1..=start {
                sim.step(y);
            }
            let home = (0..sim.regions.len()).filter(|&i| sim.regions[i].mode == Mode::Capitalist && sim.polities[sim.regions[i].polity].capital_region == i).max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap())?;
            sim.take_seat(home, start + 1);
            let me = sim.player_polity()?;
            // (nor anything coming in from outside the month's own take: tribute from a subject, or
            // profit paid home from capital abroad, seen at 0.72)
            (sim.my_war().is_none() && !sim.dues.iter().any(|d| d.from == me || d.to == me) && sim.subjects_of(me).is_empty() && sim.holdings_of(me).is_empty()).then_some(sim)
        })
        .next()
        .expect("a capitalist seat at peace");
    let home = sim.seat.as_ref().unwrap().region;
    sim.seat.as_mut().unwrap().treasury = 0.0;
    // (a seat takes over what its realm's rulers had on order, and those sites are paid for
    // weekly out of the same treasury: the question is the subsidy, so the queue starts empty)
    sim.seat.as_mut().unwrap().sites.clear();
    // (and so are its rulers' remakings of provinces, item 167)
    sim.remakes.clear();
    hand_alone(&mut sim);
    assert!(sim.set_hand(GRAIN, 2) && sim.set_hand(LUX, -1));
    // (the first week's market: since 0.91 the markets are reckoned weekly, and the levy of the
    // first week pays the subsidy of the second)
    sim.day(start + 1, 0, 0);
    let s = sim.seat.as_ref().unwrap();
    assert_eq!(s.book[B_SUBSIDY], 0.0, "an empty treasury paid a subsidy");
    assert_eq!(sim.regions[home].market.push[GRAIN], 0.0, "and the subsidy pushed all the same");
    // the levy still bears, and what it brings in pays the subsidy afterwards
    assert!(sim.regions[home].market.push[LUX] < 0.0 && s.book[B_LEVY] > 0.0);
    // (in a month or two: a thin realm's levy can take more than one month to cover a month of
    // the subsidy, seen at 0.69 when the world moved)
    let mut paid = false;
    for d in 1..strata_sim::goods::DAYS {
        sim.day(start + 1, 0, d);
    }
    for m in 1..=3 {
        sim.month(start + 1, m);
        assert!(sim.seat.as_ref().unwrap().treasury >= 0.0, "a subsidy is never paid past the bottom of the treasury");
        // (paid is read in the books as well as in the stalls: the treasury pays weekly, and a
        // realm whose levy just covers the subsidy can end the month with the last week unpaid
        // and nothing pushed at that moment, its book showing it paid; seen at 0.141 in the
        // world the front that turns left)
        paid |= sim.regions[home].market.push[GRAIN] > 0.0 || sim.seat.as_ref().unwrap().book[B_SUBSIDY] < 0.0;
    }
    assert!(paid, "the levy never paid for the subsidy");
}

#[test]
fn under_capital_a_levy_on_the_owners_table_thins_investment() {
    // (over several worlds since 0.60: in one world a levy that shrinks the luxury trade also
    // frees the tools its works drew as inputs, and that can outweigh what the owners hold back)
    let (mut gap, mut n) = (0.0, 0);
    for seed in 1..=12u64 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=120 {
            sim.step(y);
        }
        let Some(home) = (0..sim.regions.len()).filter(|&i| sim.regions[i].mode == Mode::Capitalist && sim.polities[sim.regions[i].polity].capital_region == i).max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap()) else { continue };
        sim.take_seat(home, 121);
        let (mut with, mut without) = (sim.clone(), sim);
        assert!(with.set_hand(LUX, -2));
        let mut kept = true;
        for y in 121..=126 {
            with.step(y);
            without.step(y);
            kept &= with.regions[home].mode == Mode::Capitalist && without.regions[home].mode == Mode::Capitalist;
        }
        if kept {
            gap += with.regions[home].tools / without.regions[home].tools - 1.0;
            n += 1;
        }
    }
    assert!(n >= 4, "only {n} capitalist seats to ask");
    assert!(gap < 0.0, "six years of a hard levy on luxuries left capital {:+.1}% over {n} worlds", 100.0 * gap / n as f64);
}

#[test]
fn under_the_councils_a_levy_on_comforts_is_austerity_for_all() {
    // (asked of every commune ten worlds offer, not of one: a single pair of histories can part
    // over a strike or a harvest in three years, and did once every realm's buildings were counted)
    let (mut caste, mut felt, mut n) = (0.0, 0.0, 0);
    // (thirty-two worlds: with production methods in place three of the first ten had a commune at 160, and at 0.72 eleven of twenty read +0.032, just over the line)
    for seed in 1..=32 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=160 {
            sim.step(y);
        }
        let Some(home) = (0..sim.regions.len()).filter(|&i| sim.regions[i].mode == Mode::Communal && sim.polities[sim.regions[i].polity].capital_region == i).max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap()) else { continue };
        sim.take_seat(home, 161);
        // (the question is what the levy does: since 0.54 a seat finds the laws its realm's
        // last rulers carried, and the delegates' laws bind the levers and move the mood, so
        // they are taken off the books in both forks)
        sim.seat.as_mut().unwrap().enacted.clear();
        let (mut with, mut without) = (sim.clone(), sim);
        assert!(with.set_hand(LUX, -2));
        for y in 161..=163 {
            with.step(y);
            without.step(y);
        }
        if with.regions[home].mode != Mode::Communal || without.regions[home].mode != Mode::Communal {
            continue;
        }
        let cadre = |s: &Sim| s.regions[home].ruling().map(|k| s.regions[home].classes[k].org).unwrap();
        caste += cadre(&with) - cadre(&without);
        felt += with.regions[home].unrest - without.regions[home].unrest;
        n += 1;
    }
    assert!(n >= 4, "only {n} communes to ask");
    let (caste, felt) = (caste / n as f64, felt / n as f64);
    assert!(caste < 0.0, "the cadre kept plain is less of a caste: {caste:+.3} over {n} communes");
    // (until 0.68 everyone felt it too, unrest rising. Since 0.66 enough is social (Raven's
    // card): a plain cadre narrows the gap the producers measure their want by, so the levy is
    // felt as levelling as much as austerity, and over twenty worlds the two come out even,
    // within three hundredths either way)
    assert!(felt.abs() < 0.03, "and the levy neither calms nor stirs much: {felt:+.3} over {n} communes");
}
