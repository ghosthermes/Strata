//! Item 401: what a new game costs before the first frame, natively. Times the generator alone,
//! then the world's warm start (`Sim::new`), for a few seeds. The page's own figures, on a
//! desktop and a slowed phone, come from tools/page/perf.js.
//! `cargo run --release --example genperf`
use std::time::Instant;
use strata_sim::history::Sim;
use strata_sim::world::generate;

fn main() {
    let (mut g, mut s) = (0.0, 0.0);
    let seeds = [1u64, 2, 3, 13, 42];
    for &seed in &seeds {
        let t = Instant::now();
        let w = generate(seed, 24);
        let a = t.elapsed().as_secs_f64() * 1e3;
        let t = Instant::now();
        let sim = Sim::new(w, seed);
        let b = t.elapsed().as_secs_f64() * 1e3;
        std::hint::black_box(&sim);
        println!("seed {seed:>3}: generator {a:>6.1} ms, warm start {b:>6.1} ms");
        g += a;
        s += b;
    }
    let n = seeds.len() as f64;
    println!("mean: generator {:.1} ms, warm start {:.1} ms", g / n, s / n);
}
