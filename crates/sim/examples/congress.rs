//! Congresses (item 432): a seat taken at year 60 on eight worlds, a congress called toward the
//! ruled, and the seat's hegemony, collection and unrest ten years on, with and without.
//! `cargo run --release --example congress`.
use strata_sim::history::Sim;
use strata_sim::world::{generate_gen, regions_of, PINNED};
fn main() {
    for seed in 1..=8u64 {
        let mut sim = Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed);
        for y in 1..=60 { sim.step(y); }
        let home = sim.polities.iter().position(|p| p.alive).map(|p| sim.polities[p].capital_region).unwrap();
        sim.take_seat(home, 61);
        let p = sim.player_polity().unwrap();
        let r = &sim.regions[home];
        let Some(kind) = r.exploited().map(|c| r.classes[c].kind) else { continue };
        let a: Vec<(usize, i32)> = sim.congress_toward(p, kind, 2, 0.5).into_iter().map(|a| (a.0, (a.1 / 0.25).round() as i32)).collect();
        let mut with = sim.clone();
        let ok = with.call_congress(&a, 61);
        let mut without = sim.clone();
        for y in 61..71 { for m in 0..12 { with.month(y, m); without.month(y, m); } }
        let h = |s: &Sim| s.hegemony(home, 70).hegemony;
        println!("seed {seed}: {:?} sat {ok} off {:?} | H {:.3} vs {:.3} | unrest {:.3} vs {:.3}", a, with.doctrine(p).map(|d| d.off.iter().enumerate().filter(|x| *x.1 != 0.0).map(|x| (x.0, *x.1)).collect::<Vec<_>>()), h(&with), h(&without), with.regions[home].unrest, without.regions[home].unrest);
    }
}
