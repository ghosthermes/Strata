//! Dependence as a weapon (item 718): the table of who leans on whom, what a refusal and a yes
//! each do, and what ten years of unequal hours bring, read back from the engine.
use strata_sim::causes::Kind;
use strata_sim::dependence::{Embargo, ASKS, DRAINS, FELT, HOLDS, LEANS_AT, NEEDED, REST};
use strata_sim::goods::N;
use strata_sim::history::Sim;
use strata_sim::society::Mode;
use strata_sim::world::{generate_gen, regions_of, PINNED};

fn world(seed: u64, years: i32) -> Sim {
    let mut sim = Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed);
    for y in 1..=years {
        sim.step(y);
    }
    sim
}

fn worlds() -> Vec<Sim> {
    // (the worlds are the slow part: made once for all the tests)
    static MADE: std::sync::OnceLock<Vec<Sim>> = std::sync::OnceLock::new();
    MADE.get_or_init(|| std::thread::scope(|s| (1..=8).map(|w| s.spawn(move || world(w, 120))).collect::<Vec<_>>().into_iter().map(|h| h.join().unwrap()).collect())).clone()
}

/// A seat in every world's realm that `pick` finds, with its realm.
fn seats(pick: impl Fn(&Sim) -> Option<usize>) -> Vec<(Sim, usize)> {
    worlds()
        .into_iter()
        .filter_map(|mut sim| {
            let p = pick(&sim)?;
            sim.take_seat(sim.polities[p].capital_region, 121);
            Some((sim, p))
        })
        .collect()
}

fn year(sim: &mut Sim) {
    for m in 0..12 {
        sim.month(121, m);
    }
}

fn between(sim: &Sim, p: usize, q: usize) -> f64 {
    sim.carried.iter().filter(|c| { let (a, b) = (sim.regions[c.0].polity, sim.regions[c.1].polity); (a, b) == (p, q) || (a, b) == (q, p) }).map(|c| c.3.iter().map(|x| x.abs()).sum::<f64>()).sum()
}

#[test]
fn the_table_holds_who_takes_a_quarter_of_a_needed_good_from_one_realm() {
    let mut n = 0;
    for sim in worlds() {
        for l in &sim.ties.leans {
            assert!(NEEDED.contains(&l.g) && l.share >= LEANS_AT && l.share <= 1.0 && l.p != l.on);
            assert!(sim.takes(l.p, l.on, l.g) > 0.0 && (sim.takes(l.p, l.on, l.g) + sim.takes(l.on, l.p, l.g)).abs() < 1e-9);
            assert!(sim.press_odds(l) >= 0.35 && sim.press_odds(l) <= 0.95);
            n += 1;
        }
        assert!(sim.ties.leans.windows(2).all(|w| w[0].share >= w[1].share), "the hardest first");
    }
    assert!(n >= 10, "only {n} leanings in eight worlds");
}

#[test]
fn an_embargo_stops_the_trade_and_runs_out() {
    let mut n = 0;
    for mut sim in worlds() {
        let Some(l) = sim.ties.leans.iter().find(|l| between(&sim, l.p, l.on) > 0.0).copied() else { continue };
        sim.ties.embargoes = vec![Embargo { by: l.on, on: l.p, until: 121 + HOLDS }];
        sim.month(121, 0);
        assert_eq!(between(&sim, l.p, l.on), 0.0, "goods crossed under an embargo");
        for y in 121..=121 + HOLDS {
            sim.step(y);
        }
        assert!(!sim.ties.embargoes.iter().any(|e| (e.by, e.on) == (l.on, l.p) && e.until == 121 + HOLDS), "it outlived its term");
        n += 1;
    }
    assert!(n >= 4, "only {n} worlds to try");
}

#[test]
fn a_pressed_realm_gives_way_or_the_border_shuts_and_it_is_let_be() {
    let (mut yes, mut no) = (0, 0);
    let pick = |sim: &Sim| sim.ties.leans.iter().find(|l| sim.press_free(l.on, l.p, 121) && ASKS.iter().any(|&a| sim.press_goods(l.on, l.p, a) != 0)).map(|l| l.on);
    for (sim, p) in seats(pick) {
        let Some((q, k)) = sim.ties.leans.iter().filter(|l| l.on == p && sim.press_free(p, l.p, 121)).find_map(|l| (0..3).find(|&k| sim.press_goods(p, l.p, ASKS[k]) != 0).map(|k| (l.p, k))) else { continue };
        for now in 0..24 {
            let mut s = sim.clone();
            match s.player_press(q, k, 121, now) {
                1 => {
                    yes += 1;
                    assert!(s.embargoed(p, q).is_none());
                    assert!(k == 2 || s.accord_between(p, q).is_some(), "it gave way and nothing was signed");
                }
                2 => {
                    no += 1;
                    assert!(s.embargoed(p, q).is_some_and(|e| e.by == p && e.until == 121 + HOLDS));
                }
                _ => panic!("it could be asked and was not"),
            }
            assert_eq!(s.player_press(q, k, 121 + 1, now), 0, "pressed twice in {REST} years");
        }
    }
    assert!(yes > 0 && no > 0, "{yes} gave way, {no} refused");
}

#[test]
fn a_demand_on_the_players_desk_does_what_the_answer_says() {
    let (mut n, card) = (0, strata_sim::dilemmas::dilemmas().iter().position(|d| d.id == "pressed").unwrap());
    for (mut sim, p) in seats(|sim| {
        sim.ties.leans.iter().map(|l| l.p).find(|&p| {
            let mut s = sim.clone();
            s.take_seat(s.polities[p].capital_region, 121);
            s.test_demand()
        })
    }) {
        if !sim.test_demand() {
            continue;
        }
        n += 1;
        let d = sim.ties.demand.unwrap();
        for k in 0..2 {
            let mut s = sim.clone();
            let seat = s.seat.as_mut().unwrap();
            seat.pending = Some(strata_sim::dilemmas::Pending { dilemma: card, region: seat.region, year: 121, answer: None, voice: None });
            assert!(s.answer(k));
            s.month(121, 0);
            assert!(s.ties.demand.is_none(), "the demand still stands");
            assert_eq!(s.embargoed(p, d.by).is_some(), k == 1);
            assert!(k == 1 || s.accord_between(p, d.by).is_some() || d.ask == strata_sim::dependence::Ask::Peace);
        }
    }
    assert!(n >= 2, "only {n} seats had a demand to answer");
}

#[test]
fn ten_years_of_unequal_hours_are_felt_by_those_who_work_for_export() {
    let mut n = 0;
    for mut sim in worlds() {
        let modes: Vec<Mode> = (0..sim.polities.len()).map(|p| sim.polity_mode(p)).collect();
        let open = |sim: &Sim, i: usize| sim.regions[i].mode == Mode::Capitalist && sim.trade_policy(sim.regions[i].polity, &modes).is_none();
        let sells = |sim: &Sim, i: usize| (0..N).map(|g| sim.regions[i].market.alloc[g] * (-sim.regions[i].market.abroad[g] / sim.regions[i].market.supply[g].max(1e-6)).clamp(0.0, 1.0)).sum::<f64>();
        let Some(i) = (0..sim.regions.len()).filter(|&i| open(&sim, i)).max_by(|&a, &b| sells(&sim, a).partial_cmp(&sells(&sim, b)).unwrap()) else { continue };
        let p = sim.regions[i].polity;
        sim.ties.years[p] = 1 - FELT;
        let before = sim.grievance(Kind::Protection, i, 121, &modes);
        sim.ties.years[p] = -FELT;
        let after = sim.grievance(Kind::Protection, i, 121, &modes);
        assert!(after >= before);
        n += (after > before) as u32;
    }
    assert!(n >= 2, "felt in only {n} worlds; under {DRAINS} hours back it should be");
}

#[test]
fn the_same_year_twice_is_the_same_year() {
    let mut a = worlds().swap_remove(0);
    let mut b = a.clone();
    year(&mut a);
    year(&mut b);
    assert_eq!(a.ties.flow, b.ties.flow);
}
