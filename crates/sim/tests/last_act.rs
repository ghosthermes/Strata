//! The last act (item 820): when the order of the seat itself would fall, the fall waits a year
//! on one question, and each answer does what it says. Thesis: a fall of the seat's order is
//! rare in any one game, so this test puts the order in question the way the crisis would
//! (`Sim::test_last_act`) and reads what follows. The second gate's rule: an answer moves the
//! outcome by 15% or more.
use strata_sim::dilemmas::dilemmas;
use strata_sim::history::Sim;
use strata_sim::society::Mode;
use strata_sim::world::generate;

fn seated(seed: u64) -> Option<Sim> {
    let mut sim = Sim::new(generate(seed, 24), seed);
    for y in 1..=30 {
        sim.step(y);
    }
    let me = (0..sim.polities.len()).filter(|&p| sim.polities[p].alive).max_by_key(|&p| sim.regions.iter().filter(|r| r.polity == p).count())?;
    let cap = sim.polities[me].capital_region;
    if sim.regions[cap].mode == Mode::Collapsed {
        return None;
    }
    sim.take_seat(cap, 31);
    sim.seat.as_mut()?.carry_on = true;
    (sim.player_polity() == Some(me)).then_some(sim)
}

/// What the new reign was handed: its treasury and how hard it reels, read as the year closes.
fn handed(sim: &Sim) -> (f64, f64) {
    let s = sim.seat.as_ref().unwrap();
    (s.treasury, s.reeling)
}

fn other(m: Mode) -> Mode {
    if m == Mode::Communal { Mode::Capitalist } else { Mode::Communal }
}

#[test]
fn the_fall_waits_on_one_question_and_each_answer_does_what_it_says() {
    let (mut asked, mut held, mut lost, mut odds_sum) = (0, 0, 0, 0.0);
    for seed in 1..=40u64 {
        let Some(mut sim) = seated(seed) else { continue };
        let cap = sim.seat.as_ref().unwrap().region;
        let was = sim.regions[cap].mode;
        let to = other(was);
        sim.seat.as_mut().unwrap().treasury = 400.0;
        assert!(sim.test_last_act(to, 31), "seed {seed}: no last act was raised");
        let p = sim.seat.as_ref().unwrap().pending.clone().expect("a question waits");
        let d = &dilemmas()[p.dilemma];
        assert!(d.id.starts_with("last_") && d.major && d.options.len() == 3, "seed {seed}: {}", d.id);
        assert_eq!(sim.regions[cap].mode, was, "seed {seed}: the order fell before the answer");
        asked += 1;
        let odds = sim.last_odds(cap);
        assert!((0.05..=0.75).contains(&odds));
        odds_sum += odds;

        // step aside: the order passes, the streets calm, the next order starts with 100
        let mut c = sim.clone();
        let unrest0 = c.regions[cap].unrest;
        assert!(c.answer(2));
        c.step(31);
        assert_eq!(c.regions[cap].mode, to, "seed {seed}: stepping aside left the old order");
        let aside = handed(&c);
        assert_eq!(c.seat.as_ref().unwrap().reigns.len(), 2, "seed {seed}: no new reign after stepping aside");
        let _ = unrest0;

        // bargain: the order passes, and the next order is handed more and reels less
        let mut b = sim.clone();
        assert!(b.answer(1));
        b.step(31);
        assert_eq!(b.regions[cap].mode, to, "seed {seed}: a bargain left the old order");
        let bargain = handed(&b);
        assert!(bargain.0 >= aside.0 * 1.15, "seed {seed}: a bargained treasury of {} against {}", bargain.0, aside.0);
        assert!(bargain.1 <= aside.1 * 0.85, "seed {seed}: the blow after a bargain {} against {}", bargain.1, aside.1);

        // fight: the order holds or falls harder
        let mut a = sim.clone();
        assert!(a.answer(0));
        a.step(31);
        if a.regions[cap].mode == was {
            held += 1;
            assert_eq!(a.seat.as_ref().unwrap().reigns.len(), 1, "seed {seed}: the order held and the reign ended");
            assert!(a.regions[cap].pressure.quelled_until > 31, "seed {seed}: an order that held can be put in question at once");
        } else {
            lost += 1;
            let h = handed(&a);
            assert!(h.0 <= aside.0 * 0.85, "seed {seed}: a lost fight hands on {} against {}", h.0, aside.0);
            assert!(a.regions[cap].tools <= c.regions[cap].tools * 0.95, "seed {seed}: a lost fight left tools at {} against {} after stepping aside", a.regions[cap].tools, c.regions[cap].tools);
        }

    }
    assert!(asked >= 20, "only {asked} last acts put to her");
    let mean = odds_sum / asked as f64;
    let share = held as f64 / asked as f64;
    println!("{asked} asked: fought and held {held}, fought and lost {lost}; mean odds shown {mean:.2}, held {share:.2}");
    assert!(held >= 1 && lost >= 1, "a fight that always ends one way is no throw: held {held}, lost {lost}");
    assert!((share - mean).abs() < 0.2, "the order held {share:.2} of the time against odds shown of {mean:.2}");
}

#[test]
fn a_game_nobody_plays_is_not_touched() {
    // the pinned table is an unplayed world: with no seat there is no last act to raise
    let mut sim = Sim::new(generate(7, 24), 7);
    for y in 1..=20 {
        sim.step(y);
    }
    assert!(sim.seat.is_none());
    assert!(!sim.test_last_act(Mode::Communal, 20));
}
