//! The contradiction engine in shadow: do the five triangles call crises where strain does?
//! cargo run --release --example shadow [worlds]
use std::cell::RefCell;
use strata_sim::society::{EventKind, Mode};
use strata_sim::triangles::LAYERS;

#[derive(Clone)]
struct Snap {
    tension: [f64; 5],
    crisis: bool,
    revolution: bool,
    principal: usize,
    strain: f64,
    mode: Mode,
}

fn q(v: &mut Vec<f64>, p: f64) -> f64 {
    if v.is_empty() {
        return 0.0;
    }
    v.sort_by(|a, b| a.partial_cmp(b).unwrap());
    v[((v.len() - 1) as f64 * p) as usize]
}

fn main() {
    let worlds: u64 = std::env::args()
        .nth(1)
        .and_then(|s| s.parse().ok())
        .unwrap_or(48);
    let modes = [
        Mode::Tributary,
        Mode::Capitalist,
        Mode::Directorate,
        Mode::Communal,
    ];
    let (mut act_c, mut act_t, mut sh_c, mut sh_r) = (0usize, 0usize, 0usize, 0usize);
    let (mut rec_c, mut rec_t, mut prec_c, mut prec_r) = (0usize, 0usize, 0usize, 0usize);
    let mut dist: Vec<Vec<Vec<f64>>> = vec![vec![vec![]; 5]; 4];
    let mut prin = [[0usize; 5]; 4];
    let mut corr = (0.0, 0.0, 0.0, 0.0, 0.0, 0.0f64);
    let mut ry = 0usize;
    let (mut cap_years, mut cap_onsets) = (0usize, 0usize);
    for seed in 1..=worlds {
        let log: RefCell<Vec<Vec<Snap>>> = RefCell::new(vec![]);
        let ch = strata_sim::simulate_with(seed, 300, |sim, _| {
            log.borrow_mut().push(
                sim.regions
                    .iter()
                    .map(|r| Snap {
                        tension: r.tri.tension,
                        crisis: r.tri.crisis,
                        revolution: r.tri.revolution,
                        principal: r.tri.principal,
                        strain: r.tension,
                        mode: r.mode,
                    })
                    .collect(),
            );
        });
        let log = log.into_inner();
        let n = log[0].len();
        // shadow onsets per region
        let mut onset_c = vec![vec![]; n];
        let mut onset_r = vec![vec![]; n];
        for (y, row) in log.iter().enumerate() {
            for (i, s) in row.iter().enumerate() {
                ry += 1;
                if let Some(m) = modes.iter().position(|&m| m == s.mode) {
                    for k in 0..5 {
                        dist[m][k].push(s.tension[k]);
                    }
                    prin[m][s.principal] += 1;
                }
                let mx = s.tension[1].max(s.tension[2]).max(s.tension[3]);
                corr.0 += mx;
                corr.1 += s.strain;
                corr.2 += mx * mx;
                corr.3 += s.strain * s.strain;
                corr.4 += mx * s.strain;
                corr.5 += 1.0;
                let prev = if y > 0 { Some(&log[y - 1][i]) } else { None };
                if s.mode == Mode::Capitalist {
                    cap_years += 1;
                }
                if s.crisis && !prev.map(|p| p.crisis).unwrap_or(false) {
                    onset_c[i].push(y as i32 + 1);
                    if s.mode == Mode::Capitalist {
                        cap_onsets += 1;
                    }
                }
                if s.revolution && !prev.map(|p| p.revolution).unwrap_or(false) {
                    onset_r[i].push(y as i32 + 1);
                }
            }
        }
        let mut actual_c = vec![vec![]; n];
        let mut actual_t = vec![vec![]; n];
        for e in &ch.sim.events {
            if let Some(r) = e.region {
                match e.kind {
                    EventKind::Crisis => actual_c[r].push(e.year),
                    EventKind::Transition => {
                        actual_c[r].push(e.year);
                        actual_t[r].push(e.year)
                    }
                    _ => {}
                }
            }
        }
        let near = |v: &Vec<i32>, y: i32| v.iter().any(|&x| (x - y).abs() <= 3);
        for i in 0..n {
            act_c += actual_c[i].len();
            act_t += actual_t[i].len();
            sh_c += onset_c[i].len();
            sh_r += onset_r[i].len();
            rec_c += actual_c[i]
                .iter()
                .filter(|&&y| near(&onset_c[i], y))
                .count();
            rec_t += actual_t[i]
                .iter()
                .filter(|&&y| near(&onset_r[i], y))
                .count();
            prec_c += onset_c[i]
                .iter()
                .filter(|&&y| near(&actual_c[i], y))
                .count();
            prec_r += onset_r[i]
                .iter()
                .filter(|&&y| near(&actual_t[i], y))
                .count();
        }
    }
    let per = |x: usize| x as f64 / ry as f64 * 100.0;
    println!("{} worlds, {} region-years", worlds, ry);
    println!(
        "crises a region-century:     strain {:.2}   triangles {:.2}",
        per(act_c),
        per(sh_c)
    );
    println!(
        "changes of order a r-century: strain {:.2}   triangles (revolutions) {:.2}",
        per(act_t),
        per(sh_r)
    );
    println!(
        "strain's crises the triangles also call (within 3 years): {:.0}%",
        100.0 * rec_c as f64 / act_c.max(1) as f64
    );
    println!(
        "triangle crises strain also had:                          {:.0}%",
        100.0 * prec_c as f64 / sh_c.max(1) as f64
    );
    println!(
        "changes of order the triangles call a revolution:         {:.0}%",
        100.0 * rec_t as f64 / act_t.max(1) as f64
    );
    println!(
        "triangle revolutions where the order did change:          {:.0}%",
        100.0 * prec_r as f64 / sh_r.max(1) as f64
    );
    println!(
        "under capital, years between triangle crises: {:.1} (Marx: about ten)",
        cap_years as f64 / cap_onsets.max(1) as f64
    );
    println!("years an order would last if each triangle revolution changed it: {:.0} (target: 50 or more)", 100.0 / per(sh_r));
    let (sx, sy, sxx, syy, sxy, nn) = corr;
    let r = (nn * sxy - sx * sy) / ((nn * sxx - sx * sx).sqrt() * (nn * syy - sy * sy).sqrt());
    println!(
        "correlation, highest antagonistic tension against strain: {:.2}",
        r
    );
    println!("\ntension by order, median / 90th percentile");
    for (m, mode) in modes.iter().enumerate() {
        let mut line = format!("{:12}", format!("{:?}", mode));
        for k in 0..5 {
            line += &format!(
                " {}: {:.2}/{:.2}",
                &LAYERS[k][..5],
                q(&mut dist[m][k], 0.5),
                q(&mut dist[m][k], 0.9)
            );
        }
        println!("{}", line);
    }
    println!("\nprincipal contradiction by order (share of region-years)");
    for (m, mode) in modes.iter().enumerate() {
        let tot: usize = prin[m].iter().sum::<usize>().max(1);
        let mut line = format!("{:12}", format!("{:?}", mode));
        for k in 0..5 {
            line += &format!(
                " {}: {:3.0}%",
                &LAYERS[k][..5],
                100.0 * prin[m][k] as f64 / tot as f64
            );
        }
        println!("{}", line);
    }
}
