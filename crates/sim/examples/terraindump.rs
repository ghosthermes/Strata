//! Scratch: raw generator layers as PPM. SEEDS="101,2024" OUT=/tmp/shoot/raw
use std::io::Write;
use strata_sim::world::{generate_gen, regions_of, GEN};
fn ppm(path: &str, w: usize, h: usize, px: &[[u8; 3]]) {
    let mut f = std::fs::File::create(path).unwrap();
    write!(f, "P6\n{} {}\n255\n", w, h).unwrap();
    let b: Vec<u8> = px.iter().flat_map(|p| p.iter().copied()).collect();
    f.write_all(&b).unwrap();
}
fn lerp(a: [f64; 3], b: [f64; 3], t: f64) -> [f64; 3] { [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] }
fn main() {
    let seeds: Vec<u64> = std::env::var("SEEDS").unwrap_or("101".into()).split(',').map(|s| s.parse().unwrap()).collect();
    let out = std::env::var("OUT").unwrap_or("/tmp/shoot/raw".into());
    let gen: u32 = std::env::var("GEN").ok().and_then(|s| s.parse().ok()).unwrap_or(GEN);
    let bc: [[u8; 3]; 21] = [[20, 40, 90], [50, 90, 150], [200, 215, 230], [70, 130, 200], [150, 170, 190], [245, 245, 250], [150, 150, 120], [40, 90, 70], [60, 130, 60], [30, 110, 80], [170, 180, 90], [190, 170, 110], [200, 190, 160], [230, 200, 130], [190, 190, 80], [120, 150, 50], [20, 100, 30], [80, 120, 110], [60, 110, 90], [150, 140, 140], [235, 230, 215]];
    for s in seeds {
        let w = generate_gen(s, regions_of(gen), gen).unwrap();
        let g = w.ground.as_ref().unwrap();
        let (ww, hh) = (w.w, w.h);
        let n = ww * hh;
        let at = |x: i64, y: i64| -> f64 { let x = ((x % ww as i64) + ww as i64) % ww as i64; let y = y.clamp(0, hh as i64 - 1); (w.elev[y as usize * ww + x as usize] - w.sea) as f64 };
        let mut relief = vec![[0u8; 3]; n];
        let mut biome = vec![[0u8; 3]; n];
        let mut hist = [0usize; 12];
        let mut land = 0usize;
        for y in 0..hh { for x in 0..ww {
            let i = y * ww + x;
            let e = at(x as i64, y as i64);
            let dx = at(x as i64 + 1, y as i64) - at(x as i64 - 1, y as i64);
            let dy = at(x as i64, y as i64 + 1) - at(x as i64, y as i64 - 1);
            let sh = (0.5 - 9.0 * (dx + dy)).clamp(0.15, 1.0) * 1.25;
            let c = if e <= 0.0 { lerp([70.0, 120.0, 180.0], [10.0, 20.0, 60.0], (-e / 1.0).min(1.0)) } else {
                land += 1; hist[((e * 5.0 * 2.0) as usize).min(11)] += 1;
                let stops = [(0.0, [90.0, 140.0, 80.0]), (0.08, [150.0, 170.0, 100.0]), (0.2, [200.0, 190.0, 130.0]), (0.4, [170.0, 130.0, 100.0]), (0.7, [140.0, 120.0, 120.0]), (1.2, [250.0, 250.0, 250.0])];
                let mut c = stops[5].1; for k in 0..5 { if e < stops[k + 1].0 { c = lerp(stops[k].1, stops[k + 1].1, (e - stops[k].0) / (stops[k + 1].0 - stops[k].0)); break; } }
                [c[0] * sh, c[1] * sh, c[2] * sh] };
            let mut c = [c[0].min(255.0) as u8, c[1].min(255.0) as u8, c[2].min(255.0) as u8];
            let mut bcol = bc[g.biome[i] as usize];
            if g.river[i] >= 1 && e > 0.0 { let r = [[90, 150, 230], [40, 90, 255], [0, 30, 255]][g.river[i] as usize - 1]; if g.river[i] >= 2 { c = r; } bcol = r; }
            if g.lake[i] >= 0 { c = [60, 200, 230]; }
            relief[i] = c; biome[i] = bcol;
        } }
        ppm(&format!("{out}/{s}-relief.ppm"), ww, hh, &relief);
        ppm(&format!("{out}/{s}-biome.ppm"), ww, hh, &biome);
        let pl: Vec<[u8; 3]> = (0..n).map(|i| { let k = g.plate[i] as u32; let land = w.elev[i] > w.sea; let m = if land { 1.0 } else { 0.5 }; [(((k * 97) % 200 + 55) as f64 * m) as u8, (((k * 57) % 200 + 55) as f64 * m) as u8, (((k * 31) % 200 + 55) as f64 * m) as u8] }).collect();
        ppm(&format!("{out}/{s}-plate.ppm"), ww, hh, &pl);
        let mut bh = [0usize; 21]; for i in 0..n { bh[g.biome[i] as usize] += 1; }
        let rv: Vec<usize> = (1..=3).map(|k| (0..n).filter(|&i| g.river[i] == k).count()).collect();
        println!("seed {s}: land {land} lakes {} rivers {:?} tries {}", g.lake_salt.len(), rv, g.tries);
        println!("  height (0.5 km bins, % of land): {:?}", hist.iter().map(|&c| (c * 1000 / land.max(1)) as f64 / 10.0).collect::<Vec<_>>());
        println!("  biomes % of all: {:?}", bh.iter().map(|&c| (c * 1000 / n) as f64 / 10.0).collect::<Vec<_>>());
    }
}
