//! Who carries the trade (item 719): what merchants make is what both ends lose, split by the
//! berths at each end, and it reaches the class or the treasury the order gives it to.
use strata_sim::carriers::{monopoly, split, Year};
use strata_sim::history::Sim;
use strata_sim::player::B_CARRY;
use strata_sim::society::{ClassKind, Mode};
use strata_sim::works::{Work, PORT, ROAD};
use strata_sim::world::{generate_gen, regions_of, PINNED};

fn made(seed: u64, years: i32) -> Sim {
    let mut sim = Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed);
    for y in 1..=years {
        sim.step(y);
    }
    sim
}

fn worlds() -> Vec<Sim> {
    // (the worlds are the slow part: made once for all the tests)
    static MADE: std::sync::OnceLock<Vec<Sim>> = std::sync::OnceLock::new();
    MADE.get_or_init(|| std::thread::scope(|s| (1..=8).map(|w| s.spawn(move || made(w, 120))).collect::<Vec<_>>().into_iter().map(|h| h.join().unwrap()).collect())).clone()
}

#[test]
fn a_lane_is_split_by_the_berths_at_its_ends() {
    assert_eq!(split(0, 0), 0.5);
    assert_eq!(split(3, 1), 0.75);
    assert_eq!(split(0, 1), 0.0);
    assert_eq!(split(2, 0), 1.0);
}

/// What the merchants of every region and every treasury got in a year is what the regions lost.
#[test]
fn nothing_is_made_or_lost_on_the_way() {
    let mut met = 0;
    for mut sim in worlds() {
        // (eleven months: the year's accounts are still open)
        let before: f64 = sim.haul.year.iter().map(|x| x.carried + x.asked.iter().sum::<f64>() - x.lost).sum();
        assert!(before.abs() < 1e-9, "a closed year leaves nothing on the books");
        let state = sim.haul.state;
        for m in 0..11 {
            sim.month(121, m);
        }
        let (mut got, mut lost) = (0.0, 0.0);
        for (i, x) in sim.haul.year.iter().enumerate() {
            assert!(x.lost <= strata_sim::balance::sheet().carry_most * sim.regions[i].output * 1.5, "no region is bled past its measure");
            got += x.carried + x.asked.iter().sum::<f64>();
            lost += x.lost;
        }
        got += sim.haul.state - state;
        assert!((got - lost).abs() < 1e-6 * lost.max(1.0), "what was made and what was lost are one sum: {got} and {lost}");
        met += (lost > 0.0) as u32;
    }
    assert!(met >= 6, "trade between realms pays somebody in most worlds: {met} of 8");
}

/// A port more at one end, and the split of that lane follows it.
#[test]
fn a_port_takes_over_the_carrying() {
    let mut tried = 0;
    for sim in worlds() {
        for sea in [true, false] {
            let kind = if sea { PORT } else { ROAD };
            let Some((&(a, b, _), _)) = sim.haul.lanes.iter().filter(|(k, x)| k.2 == sea && x[0] + x[1] > 0.0).max_by(|x, y| (x.1[0] + x.1[1]).partial_cmp(&(y.1[0] + y.1[1])).unwrap()) else { continue };
            let run = |more: bool| {
                let mut s = sim.clone();
                s.regions[a].works.retain(|w| w.kind != kind);
                s.regions[b].works.retain(|w| w.kind != kind);
                if more {
                    s.regions[a].works.push(Work { kind, cell: 0, done: 99.0, built: true, halted: false });
                }
                s.haul.lanes.clear();
                s.month(121, 0);
                s.haul.lanes.get(&(a, b, sea)).copied()
            };
            let (Some(bare), Some(with)) = (run(false), run(true)) else { continue };
            assert!((bare[0] - bare[1]).abs() < 1e-9 * bare[0].max(1.0), "no berths at either end: half each");
            assert!(with[0] > 0.0 && with[1] == 0.0, "the only berth on the lane carries all of it");
            tried += 1;
        }
    }
    assert!(tried >= 6, "tried on {tried} lanes");
}

/// Standing (item 717): under a tenth of the world's make asks nothing, more weight asks more, and
/// a trust more again; what sellers are paid is what buyers pay.
#[test]
fn weight_in_the_worlds_make_is_paid_for() {
    use strata_sim::standing::{margin, FLOOR, MOST};
    assert_eq!(margin(FLOOR - 0.01, 0.0, 0.0), 0.0);
    assert_eq!(margin(0.15, 0.2, 0.0), 0.0, "nobody asks more of a realm that makes more");
    assert!(margin(0.2, 0.0, 0.0) > margin(0.2, 0.1, 0.0) && margin(0.2, 0.0, 1.0) > margin(0.2, 0.0, 0.0));
    assert!(margin(1.0, 0.0, 1.0) <= MOST);
    let mut sellers = 0;
    for sim in worlds() {
        for g in 0..strata_sim::goods::N {
            let (sold, bought): (f64, f64) = (sim.haul.sold.iter().map(|x| x[g]).sum(), sim.haul.bought.iter().map(|x| x[g]).sum());
            assert!((sold - bought).abs() < 1e-6 * sold.max(1.0), "good {g}: sellers got {sold}, buyers paid {bought}");
            sellers += (sold > 0.0) as u32;
        }
    }
    assert!(sellers >= 8, "somebody is paid for its weight in most worlds: {sellers} goods in 8 worlds");
}

/// The gain lands where the order puts it: with the traders, or in the treasury's book.
#[test]
fn each_order_pays_its_own_carriers() {
    let (mut traders, mut books) = (0, 0);
    // (the lords rule longest in a world's first hundred years)
    for sim in (1..=6).map(|w| made(w, 60)) {
        for i in 0..sim.regions.len() {
            let mode = sim.regions[i].mode;
            if mode == Mode::Tributary && traders < 4 && sim.haul.last.get(i).is_some_and(|x| x.carried > 0.0) {
                // (the same year closed with the traders' account full and with it empty)
                let run = |x: f64| {
                    let mut s = sim.clone();
                    for m in 0..11 {
                        s.month(61, m);
                    }
                    s.haul.year[i] = Year { carried: x, ..Default::default() };
                    s.month(61, 11);
                    let r = &s.regions[i];
                    (r.mode, r.class(ClassKind::Traders).map_or(0.0, |c| r.classes[c].income))
                };
                let (none, some) = (run(0.0), run(0.05 * sim.regions[i].output));
                if none.0 == mode && some.0 == mode {
                    assert!(some.1 > 1.1 * none.1, "the traders' income {:.2} with the carrying, {:.2} without", some.1, none.1);
                    traders += 1;
                }
            }
        }
    }
    for sim in worlds() {
        let state = (0..sim.polities.len()).find(|&p| sim.polities[p].alive && monopoly(sim.polity_mode(p)) && sim.haul.lanes.iter().any(|(k, x)| (sim.regions[k.0].polity == p && x[0] > 0.0) || (sim.regions[k.1].polity == p && x[1] > 0.0)));
        if let Some(p) = state {
            let mut s = sim.clone();
            s.take_seat(s.polities[p].capital_region, 121);
            for m in 0..6 {
                s.month(121, m);
            }
            books += (s.seat.as_ref().unwrap().book[B_CARRY] > 0.0) as u32;
        }
    }
    assert!(traders > 0, "a lord's realm whose traders carry");
    assert!(books > 0, "a state monopoly with the gain in its book");
}
