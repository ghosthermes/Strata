//! Named geography (item 492): the seas, ranges, great rivers and lakes of a generated world,
//! found from the ground as it stands and named in the tongue of the people who live nearest.
//!
//! Thesis (the outside review of 16 Dec, C4): an atlas letters its ranges, rivers and seas, and
//! a map of nothing but realm names reads as a board. Counter: names the engine never reads are
//! decoration, and a generator that has shipped is frozen. Synthesis: nothing here touches the
//! world or the engine's dice. The features are read off the finished ground, each name is drawn
//! from a generator of its own seeded by the world's seed and the feature's place, and the page
//! letters them where there is room. The same world always carries the same names.

use std::collections::VecDeque;
use strata_sim::rng::Rng;
use strata_sim::world::World;

/// The most of each kind a world is lettered with.
const SEAS: usize = 6;
const RANGES: usize = 6;
const RIVERS: usize = 6;
const LAKES: usize = 3;

fn esc(s: &str) -> String {
    format!("\"{}\"", s.replace('\\', "\\\\").replace('"', "\\\""))
}

/// East and west meet; the poles are left as edges here (a name does not need the fold).
fn near(w: usize, h: usize, i: usize, eight: bool) -> impl Iterator<Item = usize> {
    let (x, y) = ((i % w) as i32, (i / w) as i32);
    const D: [(i32, i32); 8] = [(0, -1), (1, 0), (0, 1), (-1, 0), (1, -1), (1, 1), (-1, 1), (-1, -1)];
    D.into_iter().take(if eight { 8 } else { 4 }).filter_map(move |(dx, dy)| {
        let ny = y + dy;
        if ny < 0 || ny >= h as i32 {
            return None;
        }
        Some(ny as usize * w + (x + dx).rem_euclid(w as i32) as usize)
    })
}

/// A name for the feature at tile `at`, in the tongue of culture `cul`, from dice of its own.
fn name(world: &World, cul: usize, at: usize, kind: u64) -> String {
    let mut rng = Rng::new(world.seed ^ (at as u64).wrapping_mul(0x9E37_79B9_7F4A_7C15) ^ (kind << 56));
    match world.cultures.get(cul).or_else(|| world.cultures.first()) {
        Some(c) => c.word(&mut rng),
        None => strata_sim::names::word(&mut rng),
    }
}

/// `{"seas":[[x,y,name,reach]],"ranges":[[x,y,name,tiles]],"rivers":[[x,y,name,length]],"lakes":[[x,y,name,tiles]]}`,
/// each list largest first; `null` for a world without a ground.
pub fn geo_json(world: &World) -> String {
    let Some(g) = world.ground.as_ref() else { return "null".into() };
    let (w, h) = (world.w, world.h);
    let n = w * h;
    let land = |i: usize| world.elev[i] > world.sea && g.lake[i] < 0 || world.region[i] >= 0;
    let sea = |i: usize| !land(i) && g.lake[i] < 0;

    // every tile's nearest peopled region, by steps over the map: whose tongue names what
    let mut owner = vec![-1i32; n];
    let mut dist = vec![u32::MAX; n];
    let mut q: VecDeque<usize> = VecDeque::new();
    for i in 0..n {
        if world.region[i] >= 0 {
            owner[i] = world.region[i];
            q.push_back(i);
        }
    }
    while let Some(i) = q.pop_front() {
        for j in near(w, h, i, false) {
            if owner[j] < 0 {
                owner[j] = owner[i];
                q.push_back(j);
            }
        }
    }
    let tongue = |i: usize| if owner[i] >= 0 { world.regions[owner[i] as usize].culture } else { 0 };

    // seas: how far each tile of salt water lies from any shore; the farthest points, kept apart
    for i in 0..n {
        if !sea(i) {
            dist[i] = 0;
            q.push_back(i);
        }
    }
    while let Some(i) = q.pop_front() {
        for j in near(w, h, i, false) {
            if dist[j] == u32::MAX {
                dist[j] = dist[i] + 1;
                q.push_back(j);
            }
        }
    }
    let apart = |a: usize, b: usize| {
        let dx = ((a % w) as i32 - (b % w) as i32).rem_euclid(w as i32);
        let dx = dx.min(w as i32 - dx);
        let dy = (a / w) as i32 - (b / w) as i32;
        ((dx * dx + dy * dy) as f64).sqrt()
    };
    let mut deep: Vec<usize> = (0..n).filter(|&i| sea(i) && dist[i] >= 5 && dist[i] != u32::MAX).collect();
    deep.sort_by(|&a, &b| dist[b].cmp(&dist[a]).then(a.cmp(&b)));
    let mut seas: Vec<usize> = Vec::new();
    for i in deep {
        if seas.len() >= SEAS {
            break;
        }
        // (keep off the top and bottom rows, where the fold stretches a name)
        let y = i / w;
        if y < h / 10 || y >= h - h / 10 {
            continue;
        }
        if seas.iter().all(|&s| apart(s, i) >= (w as f64 / 7.0).max(2.5 * dist[i] as f64)) {
            seas.push(i);
        }
    }

    // ranges: the highest twentieth of the land, in runs that touch
    let mut heights: Vec<f32> = (0..n).filter(|&i| land(i)).map(|i| world.elev[i]).collect();
    heights.sort_by(|a, b| a.total_cmp(b));
    let bar = heights.get(heights.len() * 93 / 100).copied().unwrap_or(f32::MAX);
    let high = |i: usize| land(i) && world.elev[i] >= bar;
    let mut seen = vec![false; n];
    let mut ranges: Vec<(usize, usize)> = Vec::new();
    for s in 0..n {
        if seen[s] || !high(s) {
            continue;
        }
        let mut run = vec![s];
        seen[s] = true;
        let mut k = 0;
        while k < run.len() {
            for j in near(w, h, run[k], true) {
                if !seen[j] && high(j) {
                    seen[j] = true;
                    run.push(j);
                }
            }
            k += 1;
        }
        if run.len() >= 24 {
            // its crest: the highest tile, so the name sits on the range and not in a valley it bends round
            let top = *run.iter().max_by(|&&a, &&b| world.elev[a].total_cmp(&world.elev[b]).then(b.cmp(&a))).unwrap();
            ranges.push((top, run.len()));
        }
    }
    ranges.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
    ranges.truncate(RANGES);

    // rivers: each tile's way down; the longest stem to every mouth
    let down = |i: usize| -> Option<usize> {
        if g.river[i] == 0 || g.rdir[i] < 0 {
            return None;
        }
        let (dx, dy) = strata_sim::ground::DIRS[g.rdir[i] as usize];
        let ny = (i / w) as i32 + dy;
        if ny < 0 || ny >= h as i32 {
            return None;
        }
        let j = ny as usize * w + ((i % w) as i32 + dx).rem_euclid(w as i32) as usize;
        (g.river[j] > 0 && land(j)).then_some(j)
    };
    // (steps to the mouth and the mouth itself, found by walking down; a walk is capped so a
    // loop in the ground, should one exist, cannot hold the page)
    let mut stems: std::collections::BTreeMap<usize, (usize, usize)> = std::collections::BTreeMap::new();
    for s in 0..n {
        if g.river[s] == 0 || !land(s) {
            continue;
        }
        let (mut i, mut steps) = (s, 0usize);
        while let Some(j) = down(i) {
            i = j;
            steps += 1;
            if steps > n {
                break;
            }
        }
        let e = stems.entry(i).or_insert((s, steps));
        if steps > e.1 {
            *e = (s, steps);
        }
    }
    let mut rivers: Vec<(usize, usize)> = stems
        .into_iter()
        .filter(|&(_, (_, len))| len >= 14)
        .map(|(_, (src, len))| {
            // lettered two thirds of the way down, where the river is wide
            let mut i = src;
            for _ in 0..len * 2 / 3 {
                if let Some(j) = down(i) {
                    i = j;
                }
            }
            (i, len)
        })
        .collect();
    rivers.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
    rivers.truncate(RIVERS);

    // lakes: the largest, lettered at the tile nearest their middle
    let mut tiles: std::collections::BTreeMap<i32, Vec<usize>> = std::collections::BTreeMap::new();
    for i in 0..n {
        if g.lake[i] >= 0 {
            tiles.entry(g.lake[i]).or_default().push(i);
        }
    }
    let mut lakes: Vec<(usize, usize)> = tiles
        .into_values()
        .filter(|t| t.len() >= 5)
        .map(|t| {
            let x0 = (t[0] % w) as i32;
            let rel = |i: usize| {
                let d = ((i % w) as i32 - x0).rem_euclid(w as i32);
                (if d > w as i32 / 2 { d - w as i32 } else { d }) as f64
            };
            let (mx, my) = (t.iter().map(|&i| rel(i)).sum::<f64>() / t.len() as f64, t.iter().map(|&i| (i / w) as f64).sum::<f64>() / t.len() as f64);
            let mid = *t.iter().min_by(|&&a, &&b| ((rel(a) - mx).powi(2) + ((a / w) as f64 - my).powi(2)).total_cmp(&((rel(b) - mx).powi(2) + ((b / w) as f64 - my).powi(2))).then(a.cmp(&b))).unwrap();
            (mid, t.len())
        })
        .collect();
    lakes.sort_by(|a, b| b.1.cmp(&a.1).then(a.0.cmp(&b.0)));
    lakes.truncate(LAKES);

    // no two features of a world share a name
    let mut used: Vec<String> = world.regions.iter().map(|r| r.name.clone()).collect();
    let mut fresh = |at: usize, kind: u64| {
        let mut k = kind;
        loop {
            let s = name(world, tongue(at), at, k);
            if !used.contains(&s) || k > kind + 40 {
                used.push(s.clone());
                return s;
            }
            k += 8;
        }
    };
    let mut row = |v: &[(usize, usize)], kind: u64| v.iter().map(|&(i, size)| format!("[{},{},{},{}]", i % w, i / w, esc(&fresh(i, kind)), size)).collect::<Vec<_>>().join(",");
    let seas: Vec<(usize, usize)> = seas.iter().map(|&i| (i, dist[i] as usize)).collect();
    let (s, r, v, l) = (row(&seas, 1), row(&ranges, 2), row(&rivers, 3), row(&lakes, 4));
    format!("{{\"seas\":[{}],\"ranges\":[{}],\"rivers\":[{}],\"lakes\":[{}]}}", s, r, v, l)
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The same world carries the same names, every name is its own, and each stands on the
    /// kind of ground it names.
    #[test]
    fn a_world_is_lettered_the_same_way_twice() {
        for seed in [3u64, 77] {
            let w = strata_sim::world::generate(seed, strata_sim::ground::REGIONS_4);
            let a = geo_json(&w);
            assert_eq!(a, geo_json(&strata_sim::world::generate(seed, strata_sim::ground::REGIONS_4)), "seed {seed}: two readings differ");
            let g = w.ground.as_ref().expect("the newest generator has a ground");
            // (the rows, read back without a JSON parser: [x,y,"name",size])
            let part = |key: &str| -> Vec<(usize, usize, String)> {
                let from = a.find(&format!("\"{key}\":[")).unwrap() + key.len() + 4;
                let body = &a[from..from + a[from..].find("]]").map(|e| e + 1).unwrap_or(0)];
                body.split("],[").filter(|s| !s.is_empty()).map(|s| {
                    let f: Vec<&str> = s.trim_matches(|c| c == '[' || c == ']').split(',').collect();
                    (f[0].parse().unwrap(), f[1].parse().unwrap(), f[2].trim_matches('"').to_string())
                }).collect()
            };
            let (seas, ranges, rivers, lakes) = (part("seas"), part("ranges"), part("rivers"), part("lakes"));
            assert!(!seas.is_empty() && !ranges.is_empty() && !rivers.is_empty(), "seed {seed}: a world has seas, ranges and rivers: {a}");
            for (x, y, _) in &seas {
                assert!(w.elev[y * w.w + x] <= w.sea && w.region[y * w.w + x] < 0, "seed {seed}: a sea is lettered on water");
            }
            for (x, y, _) in &ranges {
                assert!(w.elev[y * w.w + x] > w.sea, "seed {seed}: a range is lettered on land");
            }
            for (x, y, _) in &rivers {
                assert!(g.river[y * w.w + x] > 0, "seed {seed}: a river is lettered on its own water");
            }
            for (x, y, _) in &lakes {
                assert!(g.lake[y * w.w + x] >= 0, "seed {seed}: a lake is lettered on itself");
            }
            let mut names: Vec<&String> = seas.iter().chain(&ranges).chain(&rivers).chain(&lakes).map(|r| &r.2).collect();
            let n = names.len();
            names.sort();
            names.dedup();
            assert_eq!(names.len(), n, "seed {seed}: two features share a name");
            assert!(w.regions.iter().all(|r| !names.contains(&&r.name)), "seed {seed}: a feature has a region's name");
        }
    }
}
