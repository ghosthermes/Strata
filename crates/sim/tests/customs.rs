//! Customs by good and trade agreements (items 715, 716): what each setting does, read back from
//! the engine, in worlds where the seat has neighbours to trade with.
use strata_sim::accords::TERM;
use strata_sim::goods::N;
use strata_sim::history::Sim;
use strata_sim::laws::laws;
use strata_sim::society::Mode;
use strata_sim::war::Deal;
use strata_sim::world::{generate_gen, regions_of, PINNED};

/// A capitalist seat with foreign neighbours at year 120, and nothing on its books.
fn seat(seed: u64) -> Option<(Sim, usize)> {
    let mut sim = Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed);
    for y in 1..=120 {
        sim.step(y);
    }
    let home = (0..sim.regions.len()).filter(|&i| sim.regions[i].mode == Mode::Capitalist && sim.polities[sim.regions[i].polity].capital_region == i).max_by(|&a, &b| sim.regions[a].pop.partial_cmp(&sim.regions[b].pop).unwrap())?;
    sim.take_seat(home, 121);
    let me = sim.player_polity()?;
    sim.seat.as_mut()?.enacted.clear();
    sim.accords.clear();
    (!sim.neighbours_of(me).is_empty()).then_some((sim, me))
}

fn seats() -> Vec<(Sim, usize)> {
    // (the worlds are the slow part: made once for all four tests)
    static MADE: std::sync::OnceLock<Vec<(Sim, usize)>> = std::sync::OnceLock::new();
    MADE.get_or_init(made).clone()
}

fn made() -> Vec<(Sim, usize)> {
    let v: Vec<_> = std::thread::scope(|s| (1..=8).map(|w| s.spawn(move || seat(w))).collect::<Vec<_>>().into_iter().filter_map(|h| h.join().unwrap()).collect());
    assert!(v.len() >= 4, "only {} seats to try", v.len());
    v
}

fn law(sim: &mut Sim, trade: u8) {
    let l = laws().iter().position(|l| l.trade == Some(trade)).unwrap();
    sim.seat.as_mut().unwrap().enacted = vec![l];
}

fn year(sim: &mut Sim) {
    for m in 0..12 {
        sim.month(121, m);
    }
}

#[test]
fn a_law_opens_its_own_steps() {
    let (mut sim, _) = seats().swap_remove(0);
    assert!(!sim.set_customs(0, 1), "custom keeps no customs house");
    law(&mut sim, 1);
    assert!(sim.set_customs(0, 1) && sim.set_customs(0, 0) && !sim.set_customs(0, -1), "protection lays duties and pays no bounty");
    law(&mut sim, 3);
    assert!(sim.set_customs(0, -2) && !sim.set_customs(0, 3) && !sim.set_customs(N, 0));
}

#[test]
fn a_light_duty_pays_and_a_full_one_shuts() {
    let (mut less, mut more, mut n) = (0, 0, 0);
    for (mut sim, me) in seats() {
        law(&mut sim, 1);
        let x = &sim.polities[me].purse;
        let g = (0..N).max_by(|&a, &b| x.came[a].partial_cmp(&x.came[b]).unwrap()).unwrap();
        if sim.polities[me].purse.came[g] <= 0.0 {
            continue;
        }
        let run = |step: i32| {
            let mut s = sim.clone();
            (0..N).for_each(|k| assert!(s.set_customs(k, 0)));
            s.set_customs(g, step);
            year(&mut s);
            (s.polities[me].purse.came[g], s.customs[me].set[g], s.seat.as_ref().unwrap().book[strata_sim::player::B_TARIFF])
        };
        let (open, light, full) = (run(0), run(1), run(2));
        assert_eq!((open.1, light.1, full.1), (0, 1, 2));
        n += 1;
        less += (full.0 < light.0 && light.0 < open.0) as u32;
        more += (light.2 >= full.2) as u32;
        assert_eq!(open.2, 0.0, "a good left alone paid a toll");
    }
    assert!(n >= 3 && less * 4 >= n * 3, "each step of a duty lets less in: {less} of {n}");
    assert!(more * 3 >= n * 2, "the light duty is the one that pays: {more} of {n}");
}

#[test]
fn an_agreement_opens_both_borders_and_is_remembered() {
    let mut signed = 0;
    for (mut sim, me) in seats() {
        law(&mut sim, 1);
        let mut found = None;
        for q in sim.neighbours_of(me) {
            let gain = sim.door_gain(me, q);
            for g in 0..N {
                if found.is_none() && gain[0][g] + gain[1][g] > 0.0 && sim.accord_answer(q, me, sim.accord_goods(g, &gain), &gain, 121) == 0 {
                    found = Some((q, g));
                }
            }
        }
        let Some((q, g)) = found else { continue };
        assert!(sim.player_accord(q, g, 121));
        assert!(!sim.player_accord(q, g, 121), "one agreement to a pair of realms");
        signed += 1;
        let m = sim.opened(me, q);
        assert!(m & (1 << g) != 0 && m == sim.opened(q, me), "both borders are open to the same goods");
        // (it runs out by itself, and nobody remembers that)
        let mut s = sim.clone();
        s.accords[0].until = 122;
        for y in 122..=123 {
            s.step(y);
        }
        assert!(s.accords.iter().all(|x| x.until > 123));
        assert!(sim.break_accord(me, q, 122) && sim.accords.is_empty());
        assert!(sim.wronged_by(q, me, 130) && !sim.wronged_by(q, me, 122 + 20));
        assert!(!sim.player_accord(q, g, 130), "they remember a broken word");
    }
    assert!(signed >= 2, "only {signed} seats found anyone to sign with");
}

#[test]
fn an_open_door_opens_the_losers_border_alone() {
    let mut tried = 0;
    for (mut sim, me) in seats() {
        let Some(q) = sim.neighbours_of(me).into_iter().find(|&q| sim.door_open(me, q) && !sim.at_war(me, q)) else { continue };
        let goal = Deal { door: true, humble: true, ..Deal::default() };
        assert_eq!(sim.goal_cost(me, q, goal), Some(0.5));
        assert_eq!(Deal::from_bits(goal.bits()), goal);
        if !sim.declare_for(me, q, goal, 121) {
            continue;
        }
        let wi = sim.wars_on.len() - 1;
        sim.wars_on[wi].crisis = 0.0;
        sim.wars_on[wi].score = 0.9;
        if !sim.propose_peace(wi, true, goal, 121) {
            continue;
        }
        tried += 1;
        assert!(sim.opened(q, me) != 0 && sim.opened(me, q) == 0, "the winner's border was opened too");
        assert!(sim.accords[0].forced && sim.accords[0].until == 121 + TERM);
    }
    assert!(tried >= 2, "an open door was taken in {tried} worlds only");
}
