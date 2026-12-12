//! The war comes home (war slice W6, item 473): a front that turns is put to the player as a
//! question, and each answer does what it says. Thesis: the turn is rare by its conditions
//! (`examples/wars.rs` measures how rare), so this test sets the flag the daily check would
//! set and reads what follows.
use strata_sim::dilemmas::dilemmas;
use strata_sim::history::Sim;
use strata_sim::world::generate;

fn at_war(seed: u64) -> Option<(Sim, usize)> {
    let mut sim = Sim::new(generate(seed, 24), seed);
    for y in 1..=30 {
        sim.step(y);
    }
    let me = (0..sim.polities.len()).filter(|&p| sim.polities[p].alive).max_by_key(|&p| sim.regions.iter().filter(|r| r.polity == p).count())?;
    sim.take_seat(sim.polities[me].capital_region, 31);
    if sim.player_polity() != Some(me) {
        return None;
    }
    sim.wars_on.clear();
    let near = sim.neighbours_of(me);
    let q = near.into_iter().find(|&q| sim.clone().player_declare(q, 31))?;
    sim.player_declare(q, 31);
    sim.wars_on.last_mut()?.crisis = 0.0;
    Some((sim, me))
}

#[test]
fn a_turned_front_is_put_to_her_and_each_answer_does_what_it_says() {
    let (mut asked, mut peace, mut rose) = (0, 0, 0);
    for seed in 1..=10u64 {
        let Some((mut sim, me)) = at_war(seed) else { continue };
        sim.seat.as_mut().unwrap().turned = true;
        sim.step(31);
        let Some(p) = sim.seat.as_ref().and_then(|s| s.pending.clone()) else { continue };
        if dilemmas()[p.dilemma].id != "front_turns" || sim.my_war().is_none() {
            continue;
        }
        asked += 1;
        // peace at any price ends the war
        let mut a = sim.clone();
        assert!(a.answer(0));
        a.step(32);
        assert!(a.wars_on.iter().all(|w| !w.a.contains(&me) && !w.b.contains(&me)) || a.player_polity() != Some(me), "seed {seed}: peace at any price left her at war");
        assert!(!a.seat.as_ref().unwrap().turned);
        peace += 1;
        // let it run: the capital passes to the order of those who were sent
        let mut b = sim.clone();
        let cap = b.polities[me].capital_region;
        let was = b.regions[cap].mode;
        assert!(b.answer(3));
        b.step(32);
        assert!(b.regions[cap].mode != was, "seed {seed}: the regiments marched and nothing changed at the capital");
        rose += 1;
    }
    assert!(asked >= 3, "only {asked} turned fronts put to her");
    println!("{asked} asked, {peace} peaces, {rose} risings");
}
