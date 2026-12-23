//! Layered world generation, Dwarf Fortress order:
//! elevation -> temperature -> rain (rain shadow) -> drainage, erosion and rivers
//! -> biomes -> fertility, minerals -> ruins (pre-Severance salvage) -> regions.

use crate::det::Det;
use crate::names::Culture;
use crate::rng::{hash3, Rng};
use std::cmp::Reverse;
use std::collections::BinaryHeap;

pub const W: usize = 128;
pub const H: usize = 80;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Biome {
    Ocean,
    Shallows,
    Beach,
    Desert,
    Steppe,
    Grassland,
    Forest,
    Jungle,
    Wetland,
    Tundra,
    Mountain,
    Snow,
}

impl Biome {
    pub fn glyph(self) -> char {
        match self {
            Biome::Ocean => '≈',
            Biome::Shallows => '~',
            Biome::Beach => '.',
            Biome::Desert => ':',
            Biome::Steppe => ',',
            Biome::Grassland => '"',
            Biome::Forest => '♣',
            Biome::Jungle => '♠',
            Biome::Wetland => '%',
            Biome::Tundra => '-',
            Biome::Mountain => '^',
            Biome::Snow => '▲',
        }
    }
    pub fn name(self) -> &'static str {
        match self {
            Biome::Ocean => "ocean",
            Biome::Shallows => "shallows",
            Biome::Beach => "beach",
            Biome::Desert => "desert",
            Biome::Steppe => "steppe",
            Biome::Grassland => "grassland",
            Biome::Forest => "forest",
            Biome::Jungle => "jungle",
            Biome::Wetland => "wetland",
            Biome::Tundra => "tundra",
            Biome::Mountain => "mountain",
            Biome::Snow => "snow",
        }
    }
    pub fn is_water(self) -> bool {
        matches!(self, Biome::Ocean | Biome::Shallows)
    }
}

#[derive(Clone, Debug)]
pub struct RegionGeo {
    pub id: usize,
    pub name: String,
    pub tiles: usize,
    pub fertility: f64,
    pub minerals: f64,
    pub ruins: f64,
    pub river_tiles: usize,
    pub coast_tiles: usize,
    pub capital: (usize, usize),
    pub neighbours: Vec<usize>,
    /// Regions reachable by sea (both coastal).
    pub sea_links: Vec<usize>,
    /// Which culture names this region.
    pub culture: usize,
}

#[derive(Clone)]
pub struct World {
    pub seed: u64,
    /// Tiles across and down (generator 1: 128 by 80, flat; generator 2: 512 by 222, looping).
    pub w: usize,
    pub h: usize,
    /// Which generator made it.
    pub gen: u32,
    pub elev: Vec<f32>,
    pub sea: f32,
    pub temp: Vec<f32>,
    pub rain: Vec<f32>,
    pub flow: Vec<f32>,
    pub river: Vec<bool>,
    pub biome: Vec<Biome>,
    pub fert: Vec<f32>,
    pub minerals: Vec<f32>,
    pub ruins: Vec<f32>,
    pub region: Vec<i32>,
    pub regions: Vec<RegionGeo>,
    pub cultures: Vec<Culture>,
    /// What generator 2 knows beyond generator 1's fields (none for generator 1).
    pub ground: Option<Box<crate::ground::Ground>>,
}

impl World {
    /// Whether the map loops: east to west, and over the poles turned half round.
    pub fn loops(&self) -> bool {
        self.gen >= 2
    }
}

#[inline]
pub fn idx(x: usize, y: usize) -> usize {
    y * W + x
}

fn smooth(t: f64) -> f64 {
    t * t * (3.0 - 2.0 * t)
}

fn value_noise(x: f64, y: f64, seed: u64) -> f64 {
    let x0 = x.floor();
    let y0 = y.floor();
    let (ix, iy) = (x0 as i64, y0 as i64);
    let (fx, fy) = (smooth(x - x0), smooth(y - y0));
    let a = hash3(ix, iy, seed);
    let b = hash3(ix + 1, iy, seed);
    let c = hash3(ix, iy + 1, seed);
    let d = hash3(ix + 1, iy + 1, seed);
    let top = a + (b - a) * fx;
    let bot = c + (d - c) * fx;
    top + (bot - top) * fy
}

pub fn fbm(x: f64, y: f64, seed: u64, octaves: u32, base: f64) -> f64 {
    let (mut amp, mut freq, mut sum, mut norm) = (1.0, base, 0.0, 0.0);
    for o in 0..octaves {
        sum += amp * value_noise(x * freq, y * freq, seed.wrapping_add(o as u64 * 7919));
        norm += amp;
        amp *= 0.5;
        freq *= 2.0;
    }
    sum / norm
}

const N8: [(i32, i32); 8] = [(-1, -1), (0, -1), (1, -1), (-1, 0), (1, 0), (-1, 1), (0, 1), (1, 1)];
const N4: [(i32, i32); 4] = [(0, -1), (-1, 0), (1, 0), (0, 1)];

fn nb(x: usize, y: usize, d: (i32, i32)) -> Option<(usize, usize)> {
    let nx = x as i32 + d.0;
    let ny = y as i32 + d.1;
    if nx < 0 || ny < 0 || nx >= W as i32 || ny >= H as i32 {
        None
    } else {
        Some((nx as usize, ny as usize))
    }
}

fn quantile(v: &[f32], q: f64) -> f32 {
    let mut s = v.to_vec();
    s.sort_by(|a, b| a.partial_cmp(b).unwrap());
    s[((s.len() - 1) as f64 * q) as usize]
}

/// Which generator makes a new world. Thesis: a save is a seed and the player's choices, replayed,
/// so the map is whatever the generator makes of the seed today. Counter: the Ground (M8) will
/// rewrite the generator, and then every saved game would wake on a stranger's map. Synthesis
/// (item 285): each generator that has shipped keeps its number and is frozen, bit for bit
/// (tests/generator.rs pins it). A new generator takes the next number; the old one stays here,
/// callable, so a save rebuilds the map it was played on and only history runs on the new engine.
/// Generator 4 (0.104.0): sixty regions on chunkier continents. Generator 5 (0.132.0, item 467):
/// generator 4 with open sea at the four points where the map folds, so no bowties.
/// Generator 6 (item 768): the ground reshaped. Ranges as massifs off the plates' edges,
/// continents welded, bent, torn and frayed in passes, land kept off the folds.
pub const GEN: u32 = 6;

/// The generator the balance table and the engine's tests are pinned to. Thesis: the Ground is
/// the new map, so everything should run on it. Counter: a new map moves every figure in the
/// balance table at once, and a moved table hides which change moved it. Synthesis (the Ground
/// design, item 396): until M8 slice 3 the tests and tools ran on generator 1 while new games
/// ran on generator 2, whose regions read in generator 1's units (`groundcal` holds them
/// together). Slice 3 (0.99.0) re-pinned the table once, on purpose, on generator 3, the first
/// whose ground feeds the economy for the tests too (`land.rs`). Generator 4 (0.104.0) is a
/// larger world, so it re-pins the table again, on its own. Generator 5 (0.132.0) moves only the
/// seas at the folds; the table is re-pinned with that release.
/// Generator 6 (item 768) moves all the land; its region means are held at generator 5's
/// (`K6_*` in ground.rs) and the table is re-pinned with it.
pub const PINNED: u32 = 6;

/// How many regions a generator's world has (generator 2: 36, Raven's choice, 5 December;
/// generator 4: 60, her choice the same afternoon, for a world two thirds larger).
pub fn regions_of(gen: u32) -> usize {
    if gen >= 4 {
        crate::ground::REGIONS_4
    } else if gen >= 2 {
        crate::ground::REGIONS
    } else {
        24
    }
}

/// The world from generator `gen`, or `None` if this engine never had that generator.
pub fn generate_gen(seed: u64, n_regions: usize, gen: u32) -> Option<World> {
    match gen {
        1 => Some(generate_1(seed, n_regions)),
        2..=6 => Some(crate::ground::generate_ground(seed, n_regions, gen)),
        _ => None,
    }
}

/// The world from the pinned generator (`PINNED`), for tests, tools and the balance table.
/// `n_regions` is generator 1's count; a later generator makes its own (`regions_of`).
pub fn generate(seed: u64, n_regions: usize) -> World {
    let n = if PINNED >= 2 { regions_of(PINNED) } else { n_regions };
    generate_gen(seed, n, PINNED).expect("PINNED names a generator this engine has")
}

/// A fingerprint of everything a generator makes: every tile's figures, every region's
/// geography, every culture's name. Two worlds with the same fingerprint are the same map.
pub fn fingerprint(w: &World) -> u64 {
    let mut h: u64 = 0xcbf29ce484222325;
    let mut eat = |x: u64| {
        for b in x.to_le_bytes() {
            h = (h ^ b as u64).wrapping_mul(0x100000001b3);
        }
    };
    eat(w.seed);
    eat(w.sea.to_bits() as u64);
    for v in [&w.elev, &w.temp, &w.rain, &w.flow, &w.fert, &w.minerals, &w.ruins] {
        eat(v.len() as u64);
        for x in v.iter() {
            eat(x.to_bits() as u64);
        }
    }
    for (i, r) in w.river.iter().enumerate() {
        eat(((*r as u64) << 32) | (w.biome[i] as u64) << 40 | (w.region[i] as u32 as u64));
    }
    for g in &w.regions {
        eat(g.id as u64);
        for b in g.name.bytes() {
            eat(b as u64);
        }
        eat(g.tiles as u64);
        eat(g.fertility.to_bits());
        eat(g.minerals.to_bits());
        eat(g.ruins.to_bits());
        eat(g.river_tiles as u64);
        eat(g.coast_tiles as u64);
        eat(((g.capital.0 as u64) << 32) | g.capital.1 as u64);
        for &n in g.neighbours.iter().chain(g.sea_links.iter()) {
            eat(n as u64);
        }
        eat(g.culture as u64);
    }
    for c in &w.cultures {
        for b in c.name.bytes() {
            eat(b as u64);
        }
        eat(c.family as u64);
    }
    // generator 2's own layers (generator 1 has none, so its prints are unchanged)
    if let Some(g) = &w.ground {
        eat(((w.w as u64) << 32) | w.h as u64);
        eat(g.tries as u64);
        for v in [&g.biome, &g.rock, &g.river, &g.water, &g.plate, &g.setting] {
            for &x in v.iter() {
                eat(x as u64);
            }
        }
        for v in [&g.tmean, &g.tcold, &g.twarm, &g.rain_mm, &g.pet, &g.aquifer, &g.rich, &g.area] {
            for x in v.iter() {
                eat(x.to_bits() as u64);
            }
        }
        for i in 0..g.lake.len() {
            eat(((g.lake[i] as u32 as u64) << 32) | ((g.deposits[i] as u64) << 16) | ((g.res[i] as u8 as u64) << 8) | g.rdir[i] as u8 as u64);
        }
        for &s in &g.lake_salt {
            eat(s as u64);
        }
    }
    h
}

/// Generator 1, the first map (0.1 to now). Frozen: change nothing here; write generator 2.
fn generate_1(seed: u64, n_regions: usize) -> World {
    let mut rng = Rng::new(seed);
    let n = W * H;

    // 1. Elevation: fractal noise shaped by a few continental blobs.
    let blobs: Vec<(f64, f64, f64)> = (0..5)
        .map(|_| {
            (
                rng.range(0.2, 0.8) * W as f64,
                rng.range(0.25, 0.75) * H as f64,
                rng.range(18.0, 34.0),
            )
        })
        .collect();
    let mut elev = vec![0f32; n];
    for y in 0..H {
        for x in 0..W {
            let (fx, fy) = (x as f64, y as f64);
            let noise = fbm(fx, fy, seed, 6, 1.0 / 24.0);
            let ridge = 1.0 - (2.0 * fbm(fx, fy, seed ^ 0xBEEF, 4, 1.0 / 14.0) - 1.0).abs();
            let mut cont: f64 = 0.0;
            for &(bx, by, r) in &blobs {
                let d = (((fx - bx) / 1.4).dpowi(2) + (fy - by).dpowi(2)).sqrt() / r;
                cont = cont.max(1.0 - d);
            }
            let edge = {
                let ex = (fx / W as f64 - 0.5).abs() * 2.0;
                let ey = (fy / H as f64 - 0.5).abs() * 2.0;
                (1.0 - ex.max(ey).dpowi(6)).max(0.0)
            };
            elev[idx(x, y)] = ((0.55 * noise + 0.25 * cont + 0.2 * ridge * cont) * edge) as f32;
        }
    }
    let sea = quantile(&elev, 0.50);

    // 2. Temperature: latitude and lapse rate.
    let mut temp = vec![0f32; n];
    for y in 0..H {
        let lat = ((y as f64 / (H - 1) as f64) - 0.5).abs() * 2.0;
        for x in 0..W {
            let i = idx(x, y);
            let height = (elev[i] - sea).max(0.0) as f64 / (1.0 - sea as f64).max(0.01);
            let jitter = fbm(x as f64, y as f64, seed ^ 0x7E3, 3, 1.0 / 20.0) - 0.5;
            temp[i] = (1.0 - lat * 0.95 - height * 0.7 + jitter * 0.15).clamp(0.0, 1.0) as f32;
        }
    }

    // 3. Rain: westerly wind carries moisture; uplift wrings it out; rain shadow behind ranges.
    let mut rain = vec![0f32; n];
    for y in 0..H {
        let mut carried: f64 = 0.6;
        for x in 0..W {
            let i = idx(x, y);
            if elev[i] <= sea {
                carried = (carried + 0.08).min(1.0);
                rain[i] = (carried * 0.5) as f32;
            } else {
                let prev = if x > 0 { elev[idx(x - 1, y)].max(sea) } else { sea };
                let uplift = ((elev[i] - prev) as f64).max(0.0) * 12.0;
                let fall = carried * (0.035 + uplift).min(0.6);
                carried -= fall;
                carried += 0.012 + fall * 0.35; // evapotranspiration recycles some rain
                rain[i] = (fall * 6.0 + 0.05) as f32;
            }
        }
    }
    // smooth rain
    let mut r2 = rain.clone();
    for y in 0..H {
        for x in 0..W {
            let mut s = rain[idx(x, y)] as f64;
            let mut c = 1.0;
            for d in N8 {
                if let Some((nx, ny)) = nb(x, y, d) {
                    s += rain[idx(nx, ny)] as f64;
                    c += 1.0;
                }
            }
            r2[idx(x, y)] = (s / c).min(1.0) as f32;
        }
    }
    let rain = r2;

    // 4. Drainage: priority flood fills pits so every land tile drains to the sea,
    // then D8 flow accumulation; big flows are rivers and carve their valleys.
    let mut filled = elev.clone();
    let mut done = vec![false; n];
    let mut heap = BinaryHeap::new();
    let key = |e: f32| Reverse((e as f64 * 1e7) as i64);
    for y in 0..H {
        for x in 0..W {
            let i = idx(x, y);
            if elev[i] <= sea || x == 0 || y == 0 || x == W - 1 || y == H - 1 {
                done[i] = true;
                heap.push((key(filled[i]), i));
            }
        }
    }
    while let Some((_, i)) = heap.pop() {
        let (x, y) = (i % W, i / W);
        for d in N8 {
            if let Some((nx, ny)) = nb(x, y, d) {
                let j = idx(nx, ny);
                if !done[j] {
                    done[j] = true;
                    filled[j] = filled[j].max(filled[i] + 1e-5);
                    heap.push((key(filled[j]), j));
                }
            }
        }
    }
    let mut order: Vec<usize> = (0..n).collect();
    order.sort_by(|&a, &b| filled[b].partial_cmp(&filled[a]).unwrap());
    let mut flow = rain.clone();
    for &i in &order {
        if filled[i] <= sea {
            continue;
        }
        let (x, y) = (i % W, i / W);
        let mut best = None;
        let mut best_e = filled[i];
        for d in N8 {
            if let Some((nx, ny)) = nb(x, y, d) {
                let j = idx(nx, ny);
                if filled[j] < best_e {
                    best_e = filled[j];
                    best = Some(j);
                }
            }
        }
        if let Some(j) = best {
            flow[j] += flow[i];
        }
    }
    let land_flows: Vec<f32> = (0..n).filter(|&i| elev[i] > sea).map(|i| flow[i]).collect();
    let river_cut = if land_flows.is_empty() { f32::MAX } else { quantile(&land_flows, 0.93) };
    let mut river = vec![false; n];
    for i in 0..n {
        if elev[i] > sea && flow[i] >= river_cut {
            river[i] = true;
            elev[i] = (elev[i] - 0.01).max(sea + 0.001); // erosion carves the valley
        }
    }

    // 5. Biomes.
    let mut biome = vec![Biome::Ocean; n];
    let mount = quantile(&elev.iter().cloned().filter(|&e| e > sea).collect::<Vec<_>>(), 0.93);
    for y in 0..H {
        for x in 0..W {
            let i = idx(x, y);
            let (e, t, r) = (elev[i], temp[i], rain[i] + if river[i] { 0.2 } else { 0.0 });
            biome[i] = if e <= sea {
                if e > sea - 0.03 { Biome::Shallows } else { Biome::Ocean }
            } else if e >= mount {
                if t < 0.35 { Biome::Snow } else { Biome::Mountain }
            } else if t < 0.18 {
                Biome::Tundra
            } else if e < sea + 0.012 && r > 0.35 {
                Biome::Wetland
            } else if e < sea + 0.01 {
                Biome::Beach
            } else if r < 0.12 {
                if t > 0.5 { Biome::Desert } else { Biome::Steppe }
            } else if r < 0.25 {
                if t > 0.45 { Biome::Steppe } else { Biome::Grassland }
            } else if r < 0.45 {
                if t > 0.8 { Biome::Jungle } else if t > 0.35 { Biome::Grassland } else { Biome::Forest }
            } else if t > 0.75 {
                Biome::Jungle
            } else {
                Biome::Forest
            };
        }
    }

    // 6. Fertility, minerals, ruins.
    let mut fert = vec![0f32; n];
    let mut minerals = vec![0f32; n];
    let mut ruins = vec![0f32; n];
    let coastal = |x: usize, y: usize, biome: &Vec<Biome>| {
        N4.iter().any(|&d| nb(x, y, d).map(|(a, b)| biome[idx(a, b)].is_water()).unwrap_or(false))
    };
    for y in 0..H {
        for x in 0..W {
            let i = idx(x, y);
            let b = biome[i];
            if b.is_water() {
                continue;
            }
            let base: f64 = match b {
                Biome::Grassland => 0.8,
                Biome::Wetland => 0.6,
                Biome::Forest => 0.55,
                Biome::Jungle => 0.5,
                Biome::Steppe => 0.4,
                Biome::Beach => 0.3,
                Biome::Tundra => 0.15,
                Biome::Desert => 0.08,
                Biome::Mountain => 0.1,
                Biome::Snow => 0.0,
                _ => 0.0,
            };
            fert[i] = (base + if river[i] { 0.25 } else { 0.0 }).min(1.0) as f32;
            let m = fbm(x as f64, y as f64, seed ^ 0x51CA, 4, 1.0 / 9.0);
            let height = ((elev[i] - sea) / (1.0 - sea)).max(0.0) as f64;
            minerals[i] = ((m - 0.45).max(0.0) * 2.0 * (0.3 + height * 2.0)).min(1.0) as f32;
            // Old cities sat on coasts and rivers in temperate zones.
            let rn = fbm(x as f64, y as f64, seed ^ 0x2077, 3, 1.0 / 7.0);
            let site = (if coastal(x, y, &biome) { 0.25 } else { 0.0 })
                + (if river[i] { 0.2 } else { 0.0 })
                + (1.0 - (temp[i] as f64 - 0.6).abs() * 2.0).max(0.0) * 0.15;
            ruins[i] = ((rn - 0.55) * 3.0 + site).clamp(0.0, 1.0) as f32;
        }
    }

    // 7. Regions: farthest-point seeds on good land, multi-source flood fill over land.
    let land: Vec<usize> = (0..n).filter(|&i| !biome[i].is_water()).collect();
    let mut seeds: Vec<usize> = Vec::new();
    if !land.is_empty() {
        // first seed: most fertile of a random sample
        let mut best = land[rng.usize(land.len())];
        for _ in 0..50 {
            let c = land[rng.usize(land.len())];
            if fert[c] > fert[best] {
                best = c;
            }
        }
        seeds.push(best);
        while seeds.len() < n_regions {
            let mut cand = None;
            let mut cand_score = -1.0;
            for _ in 0..300 {
                let c = land[rng.usize(land.len())];
                let (cx, cy) = ((c % W) as f64, (c / W) as f64);
                let dmin = seeds
                    .iter()
                    .map(|&s| {
                        let (sx, sy) = ((s % W) as f64, (s / W) as f64);
                        ((cx - sx).dpowi(2) + (cy - sy).dpowi(2)).sqrt()
                    })
                    .fold(f64::MAX, f64::min);
                let score = dmin * (0.5 + fert[c] as f64);
                if score > cand_score {
                    cand_score = score;
                    cand = Some(c);
                }
            }
            match cand {
                Some(c) if cand_score > 4.0 => seeds.push(c),
                _ => break,
            }
        }
    }
    let mut region = vec![-1i32; n];
    // Cheapest-path growth: ridges and rivers make borders, noise roughens them.
    let mut dist = vec![i64::MAX; n];
    let mut pq = BinaryHeap::new();
    for (r, &s) in seeds.iter().enumerate() {
        dist[s] = 0;
        pq.push((Reverse(0i64), s, r as i32));
    }
    while let Some((Reverse(c), i, r)) = pq.pop() {
        if region[i] >= 0 {
            continue;
        }
        region[i] = r;
        let (x, y) = (i % W, i / W);
        for d in N4 {
            if let Some((nx, ny)) = nb(x, y, d) {
                let j = idx(nx, ny);
                if region[j] >= 0 || biome[j].is_water() {
                    continue;
                }
                let climb = (elev[j] - elev[i]).abs() as f64 * 40.0;
                let ridge = if matches!(biome[j], Biome::Mountain | Biome::Snow) { 2.5 } else { 0.0 };
                let ford = if river[j] != river[i] { 1.2 } else { 0.0 };
                let rough = 1.6 * hash3(nx as i64 / 2, ny as i64 / 2, seed ^ 0x5EED) + 0.6 * hash3(nx as i64, ny as i64, seed ^ 0xB0DE);
                let step = ((1.0 + climb + ridge + ford + rough) * 1000.0) as i64;
                let nc = c + step;
                if nc < dist[j] {
                    dist[j] = nc;
                    pq.push((Reverse(nc), j, r));
                }
            }
        }
    }

    let mut regions: Vec<RegionGeo> = seeds
        .iter()
        .enumerate()
        .map(|(r, &s)| RegionGeo {
            id: r,
            name: String::new(),
            tiles: 0,
            fertility: 0.0,
            minerals: 0.0,
            ruins: 0.0,
            river_tiles: 0,
            coast_tiles: 0,
            capital: (s % W, s / W),
            neighbours: vec![],
            sea_links: vec![],
            culture: 0,
        })
        .collect();
    for y in 0..H {
        for x in 0..W {
            let i = idx(x, y);
            if region[i] < 0 {
                continue;
            }
            let g = &mut regions[region[i] as usize];
            g.tiles += 1;
            g.fertility += fert[i] as f64;
            g.minerals += minerals[i] as f64;
            g.ruins += ruins[i] as f64;
            if river[i] {
                g.river_tiles += 1;
            }
            if coastal(x, y, &biome) {
                g.coast_tiles += 1;
            }
            for d in N4 {
                if let Some((nx, ny)) = nb(x, y, d) {
                    let o = region[idx(nx, ny)];
                    if o >= 0 && o != region[i] && !g.neighbours.contains(&(o as usize)) {
                        g.neighbours.push(o as usize);
                    }
                }
            }
        }
    }
    // Capital: the best tile (fertility + ruins + river) in each region.
    let mut best_score = vec![-1.0f64; regions.len()];
    for i in 0..n {
        if region[i] < 0 {
            continue;
        }
        let r = region[i] as usize;
        let s = fert[i] as f64 + ruins[i] as f64 * 0.7 + if river[i] { 0.3 } else { 0.0 };
        if s > best_score[r] {
            best_score[r] = s;
            regions[r].capital = (i % W, i / W);
        }
    }
    // Sea links between coastal regions whose capitals are within reach.
    let coastal_regions: Vec<usize> = regions.iter().filter(|g| g.coast_tiles > 0).map(|g| g.id).collect();
    for &a in &coastal_regions {
        for &b in &coastal_regions {
            if a >= b || regions[a].neighbours.contains(&b) {
                continue;
            }
            let (ax, ay) = regions[a].capital;
            let (bx, by) = regions[b].capital;
            let d = ((ax as f64 - bx as f64).dpowi(2) + (ay as f64 - by as f64).dpowi(2)).sqrt();
            if d < 40.0 {
                regions[a].sea_links.push(b);
                regions[b].sea_links.push(a);
            }
        }
    }

    // 8. Cultures: a few hearths, spread over land borders, so neighbours sound related.
    let nr = regions.len();
    let k = (4 + rng.usize(3)).min(nr.max(1));
    let mut hearths = vec![rng.usize(nr)];
    while hearths.len() < k {
        let far = (0..nr)
            .max_by_key(|&r| {
                let (x, y) = regions[r].capital;
                hearths.iter().map(|&h| {
                    let (hx, hy) = regions[h].capital;
                    (x as i64 - hx as i64).pow(2) + (y as i64 - hy as i64).pow(2)
                }).min().unwrap_or(0)
            })
            .unwrap();
        hearths.push(far);
    }
    let mut families: Vec<usize> = (0..5).collect();
    for i in (1..families.len()).rev() {
        families.swap(i, rng.usize(i + 1));
    }
    let cultures: Vec<Culture> = (0..k).map(|c| Culture::new(&mut rng, families[c % families.len()])).collect();
    let mut owner = vec![usize::MAX; nr];
    let mut frontier: Vec<usize> = Vec::new();
    for (c, &h) in hearths.iter().enumerate() {
        owner[h] = c;
        frontier.push(h);
    }
    while !frontier.is_empty() {
        let pick = rng.usize(frontier.len());
        let r = frontier.swap_remove(pick);
        let open: Vec<usize> = regions[r].neighbours.iter().cloned().filter(|&n| owner[n] == usize::MAX).collect();
        for n in open {
            owner[n] = owner[r];
            frontier.push(n);
        }
    }
    for r in 0..nr {
        let c = if owner[r] == usize::MAX { r % k } else { owner[r] };
        regions[r].culture = c;
        regions[r].name = cultures[c].place(&mut rng);
    }

    World { seed, w: W, h: H, gen: 1, elev, sea, temp, rain, flow, river, biome, fert, minerals, ruins, region, regions, cultures, ground: None }
}
