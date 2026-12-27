//! How often a supplier puts a demand to a played seat, and whom a seat may press (item 718).
//! `cargo run --release --example demands`: idle games of 40 years from year 100 in eight worlds.
use strata_sim::dependence::ASKS;
use strata_sim::history::Sim;
use strata_sim::society::Mode;
use strata_sim::world::{generate_gen, regions_of, PINNED};

fn main() {
    let play = |seed: u64| {
        let mut base = Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed);
        for y in 1..=100 {
            base.step(y);
        }
        let mut out = [[0u32; 6]; 4];
        for p in (0..base.polities.len()).filter(|&p| base.polities[p].alive).take(12) {
            let Some(k) = [Mode::Tributary, Mode::Capitalist, Mode::Communal, Mode::Directorate].iter().position(|m| *m == base.polity_mode(p)) else { continue };
            let mut sim = base.clone();
            sim.take_seat(sim.polities[p].capital_region, 101);
            out[k][0] += 1;
            let mut met = false;
            for y in 101..=140 {
                sim.step(y);
                if sim.seat.as_ref().is_none_or(|s| s.over) {
                    break;
                }
                let me = sim.player_polity().unwrap();
                out[k][1] += 1;
                out[k][2] += sim.ties.leans.iter().any(|l| l.p == me) as u32;
                let asked = sim.ties.demand.is_some();
                out[k][3] += asked as u32;
                met |= asked;
                out[k][5] += sim.ties.leans.iter().any(|l| l.on == me && sim.press_free(me, l.p, y) && ASKS.iter().any(|&a| sim.press_goods(me, l.p, a) != 0)) as u32;
            }
            out[k][4] += met as u32;
        }
        out
    };
    let all: Vec<_> = std::thread::scope(|s| (1..=8).map(|w| s.spawn(move || play(w))).collect::<Vec<_>>().into_iter().map(|h| h.join().unwrap()).collect());
    for (k, name) in ["lords", "capital", "councils", "directorate"].iter().enumerate() {
        let t: [u32; 6] = std::array::from_fn(|i| all.iter().map(|w| w[k][i]).sum());
        let of = |i: usize| 100.0 * t[i] as f64 / t[1].max(1) as f64;
        println!("{name:<12} {:>3} seats, {:>5} years: leaning in {:.0}% of years, somebody to press in {:.0}%, {} demands, met by {} seats", t[0], t[1], of(2), of(5), t[3], t[4]);
    }
}
