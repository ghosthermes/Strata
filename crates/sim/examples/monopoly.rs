//! How concentrated capital is today (for the corporation and anti-trust design): cartels,
//! petty owners and the building pool over eight worlds, years 60 to 200.
use strata_sim::history::Sim;
use strata_sim::society::{ClassKind, InstKind, Mode};
use strata_sim::world::generate;

fn main() {
    let (mut n, mut cartel, mut strength, mut petty, mut cap, mut pi_c, mut pi_n, mut nc, mut w_c, mut w_n, mut age, mut conc, mut hi, mut lo) = (0.0f64, 0.0f64, 0.0f64, 0.0f64, 0.0f64, 0.0f64, 0.0f64, 0.0f64, 0.0f64, 0.0f64, 0.0f64, 0.0f64, 0.0f64, 0.0f64);
    for seed in 1..=8u64 {
        let mut sim = Sim::new(generate(seed, 24), seed);
        for y in 1..=200 {
            sim.step(y);
            if y < 60 {
                continue;
            }
            for r in sim.regions.iter().filter(|r| r.mode == Mode::Capitalist) {
                n += 1.0;
                conc += r.conc;
                if r.conc >= 0.6 { hi += 1.0; }
                if r.conc < 0.3 { lo += 1.0; }
                let c = r.inst(InstKind::Cartel);
                let share = |k: ClassKind| r.class(k).map(|i| r.classes[i].share).unwrap_or(0.0);
                petty += share(ClassKind::PettyOwners);
                cap += share(ClassKind::Capital);
                if r.has(InstKind::Cartel) {
                    cartel += 1.0;
                    strength += c;
                    pi_c += r.profit_share;
                    w_c += r.w;
                    nc += 1.0;
                    age += r.insts.iter().filter(|i| i.kind == InstKind::Cartel && i.dissolved.is_none()).map(|i| (y - i.founded) as f64).fold(0.0, f64::max);
                } else {
                    pi_n += r.profit_share;
                    w_n += r.w;
                }
            }
        }
    }
    println!(
        "capitalist region-years {n:.0} | with a cartel {:.0}% (strength {:.2}, mean age {:.0} years) | profit share with {:.3} without {:.3} | wage share with {:.3} without {:.3} | petty owners {:.3} of the people, capital {:.4} | concentration mean {:.2}, under 0.3 in {:.0}%, 0.6 or more in {:.0}%",
        100.0 * cartel / n, strength / nc.max(1.0), age / nc.max(1.0), pi_c / nc.max(1.0), pi_n / (n - nc).max(1.0), w_c / nc.max(1.0), w_n / (n - nc).max(1.0), petty / n, cap / n, conc / n, 100.0 * lo / n, 100.0 * hi / n
    );
}
