//! Resonance and energies around transitions, averaged over regions (diagnostic).
use std::cell::RefCell;
use strata_sim::society::{EventKind, Mode};
fn main() {
    let log: RefCell<Vec<Vec<(f64, [f64; 4], Mode)>>> = RefCell::new(vec![]);
    let ch = strata_sim::simulate_with(4, 300, |sim, _| {
        log.borrow_mut().push(
            sim.regions
                .iter()
                .map(|r| {
                    (
                        r.resonance,
                        [
                            r.rotors[0].energy,
                            r.rotors[1].energy,
                            r.rotors[2].energy,
                            r.rotors[3].energy,
                        ],
                        r.mode,
                    )
                })
                .collect(),
        );
    });
    let log = log.into_inner();
    let mut acc = vec![(0.0, [0.0; 4], 0usize); 21];
    for e in ch
        .sim
        .events
        .iter()
        .filter(|e| e.kind == EventKind::Transition)
    {
        let r = e.region.unwrap();
        for d in -10i32..=10 {
            let y = e.year - 1 + d;
            if y >= 0 && (y as usize) < log.len() {
                let (res, en, _) = log[y as usize][r];
                let a = &mut acc[(d + 10) as usize];
                a.0 += res;
                for k in 0..4 {
                    a.1[k] += en[k];
                }
                a.2 += 1;
            }
        }
    }
    for (i, a) in acc.iter().enumerate() {
        let n = a.2.max(1) as f64;
        println!(
            "{:+3}: res {:.3}  acc {:.2} pow {:.2} con {:.2} met {:.2}",
            i as i32 - 10,
            a.0 / n,
            a.1[0] / n,
            a.1[1] / n,
            a.1[2] / n,
            a.1[3] / n
        );
    }
    let all: Vec<_> = log.iter().flatten().collect();
    let n = all.len() as f64;
    println!(
        "all: res {:.3} acc {:.2} pow {:.2} con {:.2} met {:.2}",
        all.iter().map(|x| x.0).sum::<f64>() / n,
        all.iter().map(|x| x.1[0]).sum::<f64>() / n,
        all.iter().map(|x| x.1[1]).sum::<f64>() / n,
        all.iter().map(|x| x.1[2]).sum::<f64>() / n,
        all.iter().map(|x| x.1[3]).sum::<f64>() / n
    );
}
