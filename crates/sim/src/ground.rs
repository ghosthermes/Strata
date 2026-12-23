//! Generator 2, the Ground (M8, design gate A passed 5 December).
//!
//! Thesis: a world map is a rectangle you can walk off. Counter: the world is a sphere, and a
//! rectangle laid on a sphere either tears it (seams nobody can cross) or stretches it (poles the
//! size of continents). Synthesis, after the AuthaGraph idea: lay the sphere on a regular
//! tetrahedron and unfold that into one rectangle whose four triangles tile the plane in every
//! direction. East and west wrap; over the top or bottom edge the land comes back turned half
//! round, as if you had walked over a pole (Raven chose true tiling, 5 December). A table moves
//! every point so each tile holds near the same share of the sphere.
//!
//! The order of work follows the dwarf-fortress tradition, from plates up: plates, crust,
//! uplift at plate edges, hotspots, sea level, climate (temperature, winds, rain), erosion,
//! climate again, water (lakes fresh and salt, rivers, wells), rock, biomes, fertility,
//! deposits, regions. The reference is the prototype the design gate approved
//! (/mnt/project-files/strata/ground/gen.js); this port is its own frozen generator.
//!
//! Everything is built from `+ - * /`, `sqrt` and the deterministic functions in `det`, so the
//! browser and the native build make the same world from a seed.
//!
//! Until slice 3 the engine reads only each region's summary, filled in generator 1's units: a
//! tile counts by its true area as a fraction of an old tile, so the balance does not move.

use crate::det::Det;
use crate::names::Culture;
use crate::rng::Rng;
use crate::world::{Biome, RegionGeo, World};
use std::f64::consts::PI;
use std::sync::OnceLock;

/// Tiles across. Decided by the rules at the design gate: 512.
pub const WIDTH: usize = 512;
/// Regions in a generator 2 world (Raven, 5 December: 36).
pub const REGIONS: usize = 36;
/// Generator 4's world, two thirds larger (Raven's card, 5 December, 2:23 PM PT: 60 regions).
/// A region keeps its size, so the tiles grow with the regions: 512 times the root of 60/36 is
/// 661, and the width must be even, since the bottom seam meets itself half a world along.
pub const REGIONS_4: usize = 60;
pub const WIDTH_4: usize = 660;

/// Tiles across in a generator's world.
pub fn width_of(gen: u32) -> usize {
    if gen >= 4 { WIDTH_4 } else { WIDTH }
}

/// The sphere's radius in km under a generator. Thesis: more tiles over the same sphere would be
/// a larger map. Counter: it would be the same world cut finer, every tile and region smaller in
/// km, so storms, ranges and sea crossings would reach over more of them than before. Synthesis:
/// generator 4's sphere grows with its width, so a tile is as many km across as it was, and a
/// region as large; the world is larger, not finer.
pub fn r_km(gen: u32) -> f64 {
    R_KM * width_of(gen) as f64 / WIDTH as f64
}

/// Plates, as many to the same ground as generator 2 had (14 over 512 tiles across).
fn plates_of(gen: u32) -> usize {
    if gen >= 4 { 23 } else { PLATES }
}
/// Plates, land share and erosion passes, as approved.
const PLATES: usize = 14;
const LAND: f64 = 0.31;
/// How far round each fold point of the map (as a chord of the unit sphere, about 29 degrees)
/// the crust sinks, and how deep at the point itself (1.0 = 5 km): item 467.
const FOLD_REACH: f64 = 0.5;
const FOLD_SEA: f64 = 0.8;
const EROSION: usize = 5;
/// The sphere's radius in km, for distances.
pub const R_KM: f64 = 6371.0;

const SQ3: f64 = 1.7320508075688772;
const HT: f64 = SQ3 / 2.0;

/// Rows for a given width: the rectangle is two triangle sides wide and one triangle tall.
pub fn rows(w: usize) -> usize {
    (w as f64 * HT / 2.0 + 0.5).floor() as usize
}

/// The neighbour directions: N E S W NE SE SW NW.
pub const DIRS: [(i32, i32); 8] = [(0, -1), (1, 0), (0, 1), (-1, 0), (1, -1), (1, 1), (-1, 1), (-1, -1)];

/// The 21 biomes and the old engine biome each stands for until slice 3.
pub const BIOMES: [(&str, Biome); 21] = [
    ("deep ocean", Biome::Ocean),
    ("shelf sea", Biome::Shallows),
    ("sea ice", Biome::Ocean),
    ("fresh lake", Biome::Shallows),
    ("salt lake", Biome::Shallows),
    ("ice sheet", Biome::Snow),
    ("tundra", Biome::Tundra),
    ("taiga", Biome::Forest),
    ("temperate forest", Biome::Forest),
    ("temperate rainforest", Biome::Forest),
    ("steppe", Biome::Grassland),
    ("dry scrub", Biome::Steppe),
    ("cold desert", Biome::Desert),
    ("hot desert", Biome::Desert),
    ("savanna", Biome::Grassland),
    ("tropical dry forest", Biome::Forest),
    ("tropical rainforest", Biome::Jungle),
    ("wetland", Biome::Wetland),
    ("mangrove", Biome::Wetland),
    ("alpine", Biome::Mountain),
    ("salt flat", Biome::Desert),
];
mod b {
    pub const DEEP_OCEAN: u8 = 0;
    pub const SHELF_SEA: u8 = 1;
    pub const SEA_ICE: u8 = 2;
    pub const FRESH_LAKE: u8 = 3;
    pub const SALT_LAKE: u8 = 4;
    pub const ICE_SHEET: u8 = 5;
    pub const TUNDRA: u8 = 6;
    pub const TAIGA: u8 = 7;
    pub const TEMPERATE_FOREST: u8 = 8;
    pub const TEMPERATE_RAINFOREST: u8 = 9;
    pub const STEPPE: u8 = 10;
    pub const DRY_SCRUB: u8 = 11;
    pub const COLD_DESERT: u8 = 12;
    pub const HOT_DESERT: u8 = 13;
    pub const SAVANNA: u8 = 14;
    pub const TROPICAL_DRY_FOREST: u8 = 15;
    pub const TROPICAL_RAINFOREST: u8 = 16;
    pub const WETLAND: u8 = 17;
    pub const MANGROVE: u8 = 18;
    pub const ALPINE: u8 = 19;
    pub const SALT_FLAT: u8 = 20;
}
pub const ROCKS: [&str; 8] = ["sea-floor basalt", "volcanic", "metamorphic", "shield", "sedimentary", "limestone", "alluvium", "evaporite"];
pub const SETTINGS: [&str; 8] = ["plate interior", "collision range", "coastal range", "island arc", "rift", "ocean ridge", "trench", "hotspot"];
pub const DEPOSITS: [&str; 9] = ["metals", "iron", "coal", "oil", "salt", "stone", "clay", "timber", "fish"];
pub const WATER: [&str; 8] = ["none", "groundwater", "river", "fresh lake", "salt lake", "brackish", "salt flat", "sea"];

/// What generator 2 knows about the ground beyond the fields generator 1 filled. The engine does
/// not read it until slice 3; the page draws from it.
#[derive(Clone, Debug)]
pub struct Ground {
    /// Which of the 21 biomes.
    pub biome: Vec<u8>,
    pub rock: Vec<u8>,
    /// 0 none, 1 stream, 2 river, 3 great river.
    pub river: Vec<u8>,
    /// Which way the water leaves the tile (index into DIRS), or -1.
    pub rdir: Vec<i8>,
    /// What water a tile can reach (index into WATER).
    pub water: Vec<u8>,
    /// Lake id, or -1.
    pub lake: Vec<i32>,
    /// Whether each lake is salt.
    pub lake_salt: Vec<bool>,
    /// Bit k set when deposit k lies here.
    pub deposits: Vec<u16>,
    /// The richest deposit (or -1) and its richness 0..1.
    pub res: Vec<i8>,
    pub rich: Vec<f32>,
    pub plate: Vec<u8>,
    pub setting: Vec<u8>,
    /// Mean, coldest and warmest month, in degrees.
    pub tmean: Vec<f32>,
    pub tcold: Vec<f32>,
    pub twarm: Vec<f32>,
    /// Rain in mm a year and what the sun could take (potential evaporation).
    pub rain_mm: Vec<f32>,
    pub pet: Vec<f32>,
    /// How much good well water the rock holds, 0..1.
    pub aquifer: Vec<f32>,
    /// Latitude in radians.
    pub lat: Vec<f32>,
    /// Each tile's share of the sphere against the mean tile (1.0).
    pub area: Vec<f32>,
    /// How many seeds were tried before one passed the checks (0 = the first).
    pub tries: u32,
}

// ---------- the tetrahedron and the equal-area table ----------

struct Face {
    pv: [[f64; 2]; 3],
    tv: [usize; 3],
}

fn tv() -> [[f64; 3]; 4] {
    let s = 1.0 / SQ3;
    [[s, s, s], [s, -s, -s], [-s, s, -s], [-s, -s, s]]
}

const FACES: [Face; 4] = [
    Face { pv: [[0.0, 0.0], [1.0, 0.0], [0.5, HT]], tv: [0, 1, 2] },
    Face { pv: [[0.5, HT], [1.5, HT], [1.0, 0.0]], tv: [2, 3, 1] },
    Face { pv: [[1.0, 0.0], [2.0, 0.0], [1.5, HT]], tv: [1, 0, 3] },
    Face { pv: [[1.5, HT], [2.5, HT], [2.0, 0.0]], tv: [3, 2, 0] },
];

const NA: usize = 128;
const NT: usize = 512;

struct Tables {
    m: Vec<f64>,
    c: Vec<f64>,
}

/// Flat projection onto a tetrahedron crowds each face's centre and stretches its corners. Each
/// face splits into six like triangles; in one, a point is (alpha, t): alpha 0 at the corner to 1
/// at the edge's midpoint, t 0 at the centre to 1 on the edge. The table holds the sphere's area
/// over (alpha, t), so every point can be moved until its share of the sphere is its share of
/// the face.
fn tables() -> &'static Tables {
    static T: OnceLock<Tables> = OnceLock::new();
    T.get_or_init(|| {
        let tvs = tv();
        let v0 = [tvs[FACES[0].tv[0]], tvs[FACES[0].tv[1]], tvs[FACES[0].tv[2]]];
        let mut m = vec![0.0; NA + 1];
        let mut c = vec![0.0; NA * (NT + 1)];
        const S: usize = 4;
        for a in 0..NA {
            let mut row = 0.0;
            c[a * (NT + 1)] = 0.0;
            for k in 0..NT {
                let mut w = 0.0;
                for sa in 0..S {
                    for st in 0..S {
                        let al = (a as f64 + (sa as f64 + 0.5) / S as f64) / NA as f64;
                        let t = (k as f64 + (st as f64 + 0.5) / S as f64) / NT as f64;
                        let e1 = al / 2.0;
                        let e0 = 1.0 - e1;
                        let bb = [1.0 / 3.0 + (e0 - 1.0 / 3.0) * t, 1.0 / 3.0 + (e1 - 1.0 / 3.0) * t, 1.0 / 3.0 + (0.0 - 1.0 / 3.0) * t];
                        let mut q = [0.0; 3];
                        for (j, qj) in q.iter_mut().enumerate() {
                            *qj = bb[0] * v0[0][j] + bb[1] * v0[1][j] + bb[2] * v0[2][j];
                        }
                        let r = (q[0] * q[0] + q[1] * q[1] + q[2] * q[2]).sqrt();
                        w += t / (r * r * r);
                    }
                }
                row += w;
                c[a * (NT + 1) + k + 1] = row;
            }
            for k in 0..=NT {
                c[a * (NT + 1) + k] /= row;
            }
            m[a + 1] = m[a] + row;
        }
        let total = m[NA];
        for v in m.iter_mut() {
            *v /= total;
        }
        Tables { m, c }
    })
}

/// x at which the monotone table reaches y.
fn tab_inv(t: &[f64], off: usize, n: usize, y: f64) -> f64 {
    let (mut lo, mut hi) = (0usize, n);
    while hi - lo > 1 {
        let mid = (lo + hi) >> 1;
        if t[off + mid] < y {
            lo = mid;
        } else {
            hi = mid;
        }
    }
    let (y0, y1) = (t[off + lo], t[off + hi]);
    (lo as f64 + if y1 > y0 { (y - y0) / (y1 - y0) } else { 0.0 }) / n as f64
}

/// Move flat barycentric coordinates to their equal-area place.
fn warp(bc: [f64; 3]) -> [f64; 3] {
    let tb = tables();
    let m = if bc[0] <= bc[1] && bc[0] <= bc[2] { 0 } else if bc[1] <= bc[2] { 1 } else { 2 };
    let t = 1.0 - 3.0 * bc[m];
    if t < 1e-9 {
        return bc;
    }
    let o = [(m + 1) % 3, (m + 2) % 3];
    let e = [1.0 / 3.0 + (bc[o[0]] - 1.0 / 3.0) / t, 1.0 / 3.0 + (bc[o[1]] - 1.0 / 3.0) / t];
    let near = if e[0] >= e[1] { 0 } else { 1 };
    let al = (2.0 * e[1 - near]).clamp(0.0, 1.0);
    let al2 = tab_inv(&tb.m, 0, NA, al);
    let row = ((al2 * NA as f64).floor() as usize).min(NA - 1) * (NT + 1);
    let t2 = tab_inv(&tb.c, row, NT, t * t);
    let (ef, en) = (1.0 - al2 / 2.0, al2 / 2.0);
    let mut out = [0.0; 3];
    out[m] = 1.0 / 3.0 - t2 / 3.0;
    out[o[near]] = 1.0 / 3.0 + (ef - 1.0 / 3.0) * t2;
    out[o[1 - near]] = 1.0 / 3.0 + (en - 1.0 / 3.0) * t2;
    out
}

fn bary2(p: [f64; 2], a: [f64; 2], b2: [f64; 2], c: [f64; 2]) -> [f64; 3] {
    let (v0x, v0y, v1x, v1y, v2x, v2y) = (b2[0] - a[0], b2[1] - a[1], c[0] - a[0], c[1] - a[1], p[0] - a[0], p[1] - a[1]);
    let d00 = v0x * v0x + v0y * v0y;
    let d01 = v0x * v1x + v0y * v1y;
    let d11 = v1x * v1x + v1y * v1y;
    let d20 = v2x * v0x + v2y * v0y;
    let d21 = v2x * v1x + v2y * v1y;
    let den = d00 * d11 - d01 * d01;
    let b1 = (d11 * d20 - d01 * d21) / den;
    let bb2 = (d00 * d21 - d01 * d20) / den;
    [1.0 - b1 - bb2, b1, bb2]
}

/// The point of the rectangle (u in [0, 2), v in [0, HT], y down) on the unit sphere.
pub fn to_sphere(u: f64, v: f64) -> [f64; 3] {
    let t = v / HT;
    let (f, uu) = if (u - 0.5).abs() <= 0.5 * (1.0 - t) {
        (0, u)
    } else if (u - 1.5).abs() <= 0.5 * (1.0 - t) {
        (2, u)
    } else if (0.5..=1.5).contains(&u) {
        (1, u)
    } else {
        (3, if u < 0.5 { u + 2.0 } else { u })
    };
    let face = &FACES[f];
    let mut bc = bary2([uu, v], face.pv[0], face.pv[1], face.pv[2]);
    for x in bc.iter_mut() {
        *x = x.max(0.0);
    }
    let sb = bc[0] + bc[1] + bc[2];
    for x in bc.iter_mut() {
        *x /= sb;
    }
    let bc = warp(bc);
    let tvs = tv();
    let mut q = [0.0; 3];
    for i in 0..3 {
        let vv = tvs[face.tv[i]];
        for j in 0..3 {
            q[j] += bc[i] * vv[j];
        }
    }
    let r = (q[0] * q[0] + q[1] * q[1] + q[2] * q[2]).sqrt();
    [q[0] / r, q[1] / r, q[2] / r]
}

/// The centre of tile (x, y) of a w by h rectangle, on the unit sphere.
pub fn tile_point(w: usize, h: usize, x: usize, y: usize) -> [f64; 3] {
    to_sphere((x as f64 + 0.5) / w as f64 * 2.0, (y as f64 + 0.5) / h as f64 * HT)
}

// ---------- deterministic angles ----------

/// atan from `+ - * /` and `sqrt`: three halvings bring any argument within tan(pi/16), where
/// a short series is exact to the last digit or so.
fn atan(x: f64) -> f64 {
    let mut z = x;
    for _ in 0..3 {
        z = z / (1.0 + (1.0 + z * z).sqrt());
    }
    let z2 = z * z;
    let (mut term, mut sum) = (z, z);
    for n in 1..13 {
        term *= -z2;
        sum += term / (2 * n + 1) as f64;
    }
    8.0 * sum
}
fn atan2(y: f64, x: f64) -> f64 {
    if x > 0.0 {
        atan(y / x)
    } else if x < 0.0 {
        if y >= 0.0 { atan(y / x) + PI } else { atan(y / x) - PI }
    } else if y > 0.0 {
        PI / 2.0
    } else if y < 0.0 {
        -PI / 2.0
    } else {
        0.0
    }
}
pub(crate) fn asin(s: f64) -> f64 {
    let s = s.clamp(-1.0, 1.0);
    atan2(s, (1.0 - s * s).sqrt())
}

// ---------- noise on the sphere ----------

fn h3(x: i32, y: i32, z: i32, s: u32) -> f64 {
    let mut h = (x as u32).wrapping_mul(374761393) ^ (y as u32).wrapping_mul(668265263) ^ (z as u32).wrapping_mul(1440662683) ^ s.wrapping_mul(2246822519);
    h = (h ^ (h >> 13)).wrapping_mul(1274126177);
    h ^= h >> 16;
    h as f64 / 4294967296.0
}
pub(crate) fn vn(x: f64, y: f64, z: f64, s: u32) -> f64 {
    let (xf, yf, zf) = (x.floor(), y.floor(), z.floor());
    let (xi, yi, zi) = (xf as i32, yf as i32, zf as i32);
    let sm = |t: f64| t * t * (3.0 - 2.0 * t);
    let (fx, fy, fz) = (sm(x - xf), sm(y - yf), sm(z - zf));
    let a = h3(xi, yi, zi, s);
    let b2 = h3(xi + 1, yi, zi, s);
    let c = h3(xi, yi + 1, zi, s);
    let d = h3(xi + 1, yi + 1, zi, s);
    let e = h3(xi, yi, zi + 1, s);
    let f = h3(xi + 1, yi, zi + 1, s);
    let g = h3(xi, yi + 1, zi + 1, s);
    let h = h3(xi + 1, yi + 1, zi + 1, s);
    let l1 = (a + (b2 - a) * fx) + ((c + (d - c) * fx) - (a + (b2 - a) * fx)) * fy;
    let l2 = (e + (f - e) * fx) + ((g + (h - g) * fx) - (e + (f - e) * fx)) * fy;
    l1 + (l2 - l1) * fz
}
fn fbm(x: f64, y: f64, z: f64, s: u32, oct: u32, f0: f64) -> f64 {
    let (mut a, mut f, mut sum, mut n) = (1.0, f0, 0.0, 0.0);
    for o in 0..oct {
        sum += a * vn(x * f + 17.3 * o as f64, y * f, z * f, s.wrapping_add(o * 101));
        n += a;
        a *= 0.5;
        f *= 2.03;
    }
    sum / n
}
fn ridged(x: f64, y: f64, z: f64, s: u32, oct: u32, f0: f64) -> f64 {
    let (mut a, mut f, mut sum, mut n, mut w) = (1.0, f0, 0.0, 0.0, 1.0);
    for o in 0..oct {
        let mut r = 1.0 - (2.0 * vn(x * f, y * f + 7.1 * o as f64, z * f, s.wrapping_add(o * 77)) - 1.0).abs();
        r *= r * w;
        w = (r * 2.0).min(1.0);
        sum += a * r;
        n += a;
        a *= 0.5;
        f *= 2.1;
    }
    sum / n
}

pub(crate) fn smooth(a: f64, b2: f64, x: f64) -> f64 {
    let t = ((x - a) / (b2 - a)).clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}
fn bell(x: f64, peak: f64, w: f64) -> f64 {
    let d = (x - peak) / w;
    (-d * d).dexp()
}

/// A binary heap of (key, value), least key first.
struct Heap {
    k: Vec<f64>,
    v: Vec<u64>,
    top: f64,
}
impl Heap {
    fn new(cap: usize) -> Self {
        Heap { k: Vec::with_capacity(cap), v: Vec::with_capacity(cap), top: 0.0 }
    }
    fn push(&mut self, key: f64, val: u64) {
        let mut i = self.k.len();
        self.k.push(key);
        self.v.push(val);
        while i > 0 {
            let p = (i - 1) >> 1;
            if self.k[p] <= key {
                break;
            }
            self.k[i] = self.k[p];
            self.v[i] = self.v[p];
            i = p;
        }
        self.k[i] = key;
        self.v[i] = val;
    }
    fn pop(&mut self) -> u64 {
        let top = self.v[0];
        self.top = self.k[0];
        let key = self.k.pop().unwrap();
        let val = self.v.pop().unwrap();
        let n = self.k.len();
        if n == 0 {
            return top;
        }
        let mut i = 0;
        loop {
            let mut c = 2 * i + 1;
            if c >= n {
                break;
            }
            if c + 1 < n && self.k[c + 1] < self.k[c] {
                c += 1;
            }
            if self.k[c] >= key {
                break;
            }
            self.k[i] = self.k[c];
            self.v[i] = self.v[c];
            i = c;
        }
        self.k[i] = key;
        self.v[i] = val;
        top
    }
    fn is_empty(&self) -> bool {
        self.k.is_empty()
    }
}

fn sorted_f32(v: &[f32]) -> Vec<f32> {
    let mut s = v.to_vec();
    s.sort_by(|a, b2| a.total_cmp(b2));
    s
}

/// The neighbours of every tile across the seams: east and west wrap; over the top edge the row
/// comes back turned half round; over the bottom edge the same, half a world along.
pub fn neighbours(w: usize, h: usize) -> Vec<u32> {
    let mut nb = vec![0u32; 8 * w * h];
    let (wi, hi) = (w as i32, h as i32);
    for y in 0..hi {
        for x in 0..wi {
            for (d, &(dx, dy)) in DIRS.iter().enumerate() {
                let (mut nx, mut ny) = (x + dx, y + dy);
                if ny < 0 {
                    ny = -ny - 1;
                    nx = wi - 1 - nx;
                } else if ny >= hi {
                    ny = 2 * hi - 1 - ny;
                    nx = wi / 2 - 1 - nx;
                }
                nx = nx.rem_euclid(wi);
                nb[8 * (y * wi + x) as usize + d] = (ny * wi + nx) as u32;
            }
        }
    }
    nb
}

/// Generator 2's world from a seed. A world that fails its checks (too little land per region,
/// a region that cannot feed people, a continent with no river, no lake at all) is made again
/// from the next seed, as in the dwarf-fortress tradition; the world keeps the seed it was asked
/// for and says how many tries it took.
pub fn generate_2(seed: u64, n_regions: usize) -> World {
    generate_ground(seed, n_regions, 2)
}

/// Generator 2 or one of its successors, which share its code and differ only where `gen` says:
/// generator 3 (0.99.0, item 410) narrows the rain's spread. A generator, once shipped, never
/// changes, so a save replays on the map it was played on.
pub fn generate_ground(seed: u64, n_regions: usize, gen: u32) -> World {
    const TRIES: u32 = 12;
    let mut last = None;
    for t in 0..TRIES {
        let (w, ok) = attempt(seed, t, n_regions, gen);
        if ok {
            return w;
        }
        last = Some(w);
    }
    last.unwrap()
}

/// Generator 4's continental crust (Raven, 5 December, 2:04 PM PT: "the continents right now are
/// very spindly. i would like some more earth like proportional continents").
///
/// Thesis (generators 2 and 3): a plate is continental or oceanic, and the crust follows it,
/// noise on top. Counter: the coasts then run along the plates' edges, which the plates' growth
/// draws as long straight lines, so the land came out as slabs and wedges cut off square, and
/// thin strips where a continental plate was narrow. Earth's continents are not plates: they
/// are old cores (cratons) with younger crust welded round them, and a plate edge runs through a
/// continent as often as along its coast (the Himalaya, the rift of East Africa). Synthesis: four
/// to seven cores of uneven size, each a cap on the sphere, stretched one way and with its edge
/// wandering on a warp, lifted over the same noise as before; the plate counts for little, so the
/// coasts no longer follow it, and where its edges cross a continent they raise ranges and open
/// rifts inland. The threshold still takes the land share, so the land is as much as it was.
/// Generator 6's continents (Raven, 22 December, 9:58 PM PT: "continental generation still
/// seems unbelievable ... have we tried a bit of fractalizing? ... its like the geology process
/// only does a couple passes instead of many").
///
/// Thesis (generator 4): four to seven stretched caps, warped once, over noise. Counter: each
/// continent is then one drawn-out oval, and two ovals that touch make the same bent bar again
/// and again; a continent on Earth is many old pieces welded, torn and welded again, and its
/// outline keeps the marks of every pass. Synthesis: do the passes without the history. Old
/// cores gather in a few clusters and weld (a continent is several lobes); the whole is bent
/// three times over, each bend finer than the last and laid on the one before; rifts are torn
/// through the welded masses and open narrow seas with a fragment beyond; and the margin is
/// frayed at every scale down to the tile, so a coast has gulfs, capes and offshore islands.
fn continents6(p: &[f64], seed: u64, tries: u32, s32: u32, warpn: &[f32], crust: &mut [f32]) {
    let n = crust.len();
    let mut rng = Rng::new(seed.wrapping_mul(7349).wrapping_add(991).wrapping_add((tries as u64) << 40));
    let unit = |v: [f64; 3]| {
        let l = (v[0] * v[0] + v[1] * v[1] + v[2] * v[2]).sqrt().max(1e-9);
        [v[0] / l, v[1] / l, v[2] / l]
    };
    let on_sphere = |rng: &mut Rng| {
        let th = rng.f64() * 2.0 * PI;
        let z = rng.f64() * 2.0 - 1.0;
        let r = (1.0 - z * z).sqrt();
        [r * th.dcos(), r * (PI / 2.0 - th).dcos(), z]
    };
    // pass 1: old cores, gathered. Three to five gatherings, each of two to six cores strewn
    // about its middle, and a few strays far from any
    let mut cores: Vec<([f64; 3], [f64; 3], f64, f64)> = vec![];
    let mut mids = vec![];
    let groups = 3 + (rng.f64() * 3.0) as usize;
    let mut wsum = 0.0;
    for g in 0..groups + 3 {
        let mid = on_sphere(&mut rng);
        let stray = g >= groups;
        let k = if stray { 1 } else { 2 + (rng.f64() * 5.0) as usize };
        let spread = if stray { 0.0 } else { 0.25 + 0.4 * rng.f64() };
        if !stray {
            mids.push(mid);
        }
        for _ in 0..k {
            let o = [rng.f64() - 0.5, rng.f64() - 0.5, rng.f64() - 0.5];
            let c = unit([mid[0] + 2.0 * spread * o[0], mid[1] + 2.0 * spread * o[1], mid[2] + 2.0 * spread * o[2]]);
            let a = [rng.f64() - 0.5, rng.f64() - 0.5, rng.f64() - 0.5];
            let d = a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
            let t = unit([a[0] - d * c[0], a[1] - d * c[1], a[2] - d * c[2]]);
            let wgt = (rng.f64().dpow(1.4) + 0.1) * if stray { 0.25 } else { 1.0 };
            let stretch = 1.0 + 0.7 * rng.f64();
            wsum += wgt;
            cores.push((c, t, wgt, stretch));
        }
    }
    let scale = (2.1 / wsum).sqrt();
    for c in cores.iter_mut() {
        c.2 = c.2.sqrt() * scale;
    }
    // pass 2's spurs (her note a minute later: "earth creates interesting continental peninsulae
    // too against archepelagos and other continents"): long narrow pieces welded to a core's
    // edge and pointing out to sea, as Italy, Malaya, Kamchatka, Baja; about half are broken
    // along their length into a chain of islands, as the Sundas or the Antilles
    let mut spurs: Vec<([f64; 3], [f64; 3], f64, f64, bool)> = vec![];
    let ns = 6 + (rng.f64() * 7.0) as usize;
    for k in 0..ns + 3 {
        // (the last three stand alone in the open sea, always broken: a chain with no mainland)
        let lone = k >= ns;
        let (c, _, r, _) = if lone { (on_sphere(&mut rng), [0.0; 3], 0.0, 0.0) } else { cores[((rng.f64() * cores.len() as f64) as usize).min(cores.len() - 1)] };
        let a = [rng.f64() - 0.5, rng.f64() - 0.5, rng.f64() - 0.5];
        let d = a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
        let out = unit([a[0] - d * c[0], a[1] - d * c[1], a[2] - d * c[2]]);
        let len = 0.16 + 0.26 * rng.f64();
        let reach = 0.75 * r + 0.6 * len;
        let at = unit([c[0] + reach * out[0], c[1] + reach * out[1], c[2] + reach * out[2]]);
        // it leaves the coast at a slant
        let b = [rng.f64() - 0.5, rng.f64() - 0.5, rng.f64() - 0.5];
        let lean = [out[0] + 0.9 * b[0], out[1] + 0.9 * b[1], out[2] + 0.9 * b[2]];
        let d2 = lean[0] * at[0] + lean[1] * at[1] + lean[2] * at[2];
        let t = unit([lean[0] - d2 * at[0], lean[1] - d2 * at[1], lean[2] - d2 * at[2]]);
        spurs.push((at, t, len, 2.2 + 1.6 * rng.f64(), lone || rng.f64() < 0.5));
    }
    // pass 4's tears: each a stretch of a great circle through a gathering's middle
    let mut rifts: Vec<([f64; 3], [f64; 3], f64, f64, f64)> = vec![];
    let nr = 3 + (rng.f64() * 4.0) as usize;
    for k in 0..nr {
        let m = mids[k % mids.len()];
        let o = [rng.f64() - 0.5, rng.f64() - 0.5, rng.f64() - 0.5];
        let at = unit([m[0] + 0.5 * o[0], m[1] + 0.5 * o[1], m[2] + 0.5 * o[2]]);
        let a = [rng.f64() - 0.5, rng.f64() - 0.5, rng.f64() - 0.5];
        let d = a[0] * at[0] + a[1] * at[1] + a[2] * at[2];
        let pole = unit([a[0] - d * at[0], a[1] - d * at[1], a[2] - d * at[2]]);
        rifts.push((pole, at, 0.35 + 0.6 * rng.f64(), 0.018 + 0.03 * rng.f64(), 0.5 + 0.5 * rng.f64()));
    }
    let folds: Vec<[f64; 3]> = [(0.0, 0.0), (1.0, 0.0), (0.5, HT), (1.5, HT)].iter().map(|&(u, v)| to_sphere(u, v)).collect();
    let w3 = |q: [f64; 3], s: u32, f0: f64, amp: f64| {
        let (wx, wy, wz) = (fbm(q[0], q[1], q[2], s, 2, f0) - 0.5, fbm(q[0], q[1], q[2], s.wrapping_add(1), 2, f0) - 0.5, fbm(q[0], q[1], q[2], s.wrapping_add(2), 2, f0) - 0.5);
        unit([q[0] + amp * wx, q[1] + amp * wy, q[2] + amp * wz])
    };
    for i in 0..n {
        let p0 = [p[3 * i], p[3 * i + 1], p[3 * i + 2]];
        // pass 3: bent three times, each bend laid on the last
        let q1 = w3(p0, s32.wrapping_add(301), 1.3, 0.55);
        let q2 = w3(q1, s32.wrapping_add(311), 3.4, 0.22);
        let q = w3(q2, s32.wrapping_add(321), 9.0, 0.07);
        // pass 2: the cores weld; where two overlap the land is fuller than either
        let mut acc = 0.0f64;
        for (c, t, r, st) in &cores {
            let v = [q[0] - c[0], q[1] - c[1], q[2] - c[2]];
            let along = v[0] * t[0] + v[1] * t[1] + v[2] * t[2];
            let across = (v[0] * v[0] + v[1] * v[1] + v[2] * v[2] - along * along).max(0.0);
            let d = ((along / st) * (along / st) + across * st).sqrt();
            // (a core three of its own reaches off adds nothing that shows)
            if d < 3.0 * r {
                acc += (7.0 * (1.0 - d / r)).dexp();
            }
        }
        for (c, t, r, st, broken) in &spurs {
            let v = [q[0] - c[0], q[1] - c[1], q[2] - c[2]];
            let along = v[0] * t[0] + v[1] * t[1] + v[2] * t[2];
            let across = (v[0] * v[0] + v[1] * v[1] + v[2] * v[2] - along * along).max(0.0);
            let d = ((along / st) * (along / st) + across * st * st).sqrt();
            if d < 2.0 * r {
                let lift = if *broken { 0.7 * (vn(p0[0] * 16.0, p0[1] * 16.0, p0[2] * 16.0, s32.wrapping_add(341)) - 0.5) - 0.1 } else { 0.0 };
                acc += (7.0 * (0.12 + lift + 0.5 * (1.0 - d / r))).dexp();
            }
        }
        let near = acc.max(1e-12).dln() / 7.0;
        let core = smooth(-0.25, 0.4, near);
        // pass 4: tears
        let mut tear = 0.0f64;
        for (pole, at, len, wid, deep) in &rifts {
            let off = q2[0] * pole[0] + q2[1] * pole[1] + q2[2] * pole[2];
            let dx = [q2[0] - at[0], q2[1] - at[1], q2[2] - at[2]];
            let far = (dx[0] * dx[0] + dx[1] * dx[1] + dx[2] * dx[2]).sqrt();
            if far < *len * 1.3 {
                // widest at its middle, pinched shut at its ends
                let open = 1.0 - smooth(0.3 * len, *len, far);
                let wd = wid * (0.4 + open);
                tear = tear.max(deep * open * (-(off / wd) * (off / wd)).dexp());
            }
        }
        // pass 5: the margin frayed at every scale
        let base = fbm(p0[0], p0[1], p0[2], s32.wrapping_add(23), 6, 1.6) - 0.5;
        let fray = 0.16 * (fbm(q2[0], q2[1], q2[2], s32.wrapping_add(331), 5, 5.5) - 0.5) + 0.07 * (ridged(q[0], q[1], q[2], s32.wrapping_add(305), 4, 3.1) - 0.3);
        // the land keeps off the four points where the map folds (item 467), and its coast bends
        // away from them as a coast, where sinking it afterwards left a star of drowned land
        let mut fold = 0.0f64;
        for f in &folds {
            let c = ((p0[0] - f[0]) * (p0[0] - f[0]) + (p0[1] - f[1]) * (p0[1] - f[1]) + (p0[2] - f[2]) * (p0[2] - f[2])).sqrt();
            if c < 1.05 {
                let k = 1.0 - c / 1.05;
                fold = fold.max(k * k.sqrt());
            }
        }
        crust[i] = (0.34 * core + 0.7 * base + fray - 0.2 * tear - 0.6 * fold + 0.05 * (warpn[i] as f64 - 0.5)) as f32;
    }
}

#[allow(clippy::too_many_arguments)]
fn cratons(p: &[f64], seed: u64, tries: u32, s32: u32, plate: &[i16], cont_plate: &[bool], warpn: &[f32], crust: &mut [f32], g6: bool) {
    let n = crust.len();
    let mut rng = Rng::new(seed.wrapping_mul(7349).wrapping_add(991).wrapping_add((tries as u64) << 40));
    let k = 4 + (rng.f64() * 4.0) as usize;
    let mut cores = vec![];
    let mut wsum = 0.0;
    for _ in 0..k {
        let th = rng.f64() * 2.0 * PI;
        let z = rng.f64() * 2.0 - 1.0;
        let r = (1.0 - z * z).sqrt();
        let c = [r * th.dcos(), r * (PI / 2.0 - th).dcos(), z];
        // the way it is drawn out: a direction along the ground at its middle
        let a = [rng.f64() - 0.5, rng.f64() - 0.5, rng.f64() - 0.5];
        let d = a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
        let v = [a[0] - d * c[0], a[1] - d * c[1], a[2] - d * c[2]];
        let l = (v[0] * v[0] + v[1] * v[1] + v[2] * v[2]).sqrt().max(1e-9);
        let t = [v[0] / l, v[1] / l, v[2] / l];
        // uneven sizes: most small, one or two large, as Afro-Eurasia beside Australia
        let wgt = rng.f64().dpow(CORE_TAIL) + 0.12;
        let stretch = 1.0 + CORE_STRETCH * rng.f64();
        wsum += wgt;
        cores.push((c, t, wgt, stretch));
    }
    // their reach, so the caps together cover a little more than the land needs
    let scale = (CORE_AREA / wsum).sqrt();
    let cores: Vec<([f64; 3], [f64; 3], f64, f64)> = cores.into_iter().map(|(c, t, w, st)| (c, t, w.sqrt() * scale, st)).collect();
    for i in 0..n {
        let (x, y, z) = (p[3 * i], p[3 * i + 1], p[3 * i + 2]);
        let (wx, wy, wz) = (fbm(x, y, z, s32.wrapping_add(301), 3, 1.7) - 0.5, fbm(x, y, z, s32.wrapping_add(302), 3, 1.7) - 0.5, fbm(x, y, z, s32.wrapping_add(303), 3, 1.7) - 0.5);
        let (qx, qy, qz) = (x + CORE_WARP * wx, y + CORE_WARP * wy, z + CORE_WARP * wz);
        let ql = (qx * qx + qy * qy + qz * qz).sqrt();
        let q = [qx / ql, qy / ql, qz / ql];
        let mut near = -1.0f64;
        for (c, t, r, st) in &cores {
            let v = [q[0] - c[0], q[1] - c[1], q[2] - c[2]];
            let along = v[0] * t[0] + v[1] * t[1] + v[2] * t[2];
            let across = (v[0] * v[0] + v[1] * v[1] + v[2] * v[2] - along * along).max(0.0);
            let d = ((along / st) * (along / st) + across * st).sqrt();
            near = near.max(1.0 - d / r);
        }
        let core = smooth(-0.2, 0.35, near);
        crust[i] = (0.3 * core + (fbm(x, y, z, s32.wrapping_add(23), 6, 1.6) - 0.5) + if g6 { 0.07 * (ridged(q[0], q[1], q[2], s32.wrapping_add(305), 4, 3.1) - 0.3) } else if cont_plate[plate[i] as usize] { 0.03 } else { -0.03 } + 0.05 * (warpn[i] as f64 - 0.5)) as f32;
    }
}

fn attempt(seed: u64, tries: u32, n_regions: usize, gen: u32) -> (World, bool) {
    let w = width_of(gen);
    let rkm = r_km(gen);
    let hgt = rows(w);
    let n = w * hgt;
    let s32 = (seed as u32).wrapping_add(tries.wrapping_mul(7919));
    let mut rng = Rng::new(seed.wrapping_mul(9973).wrapping_add(17).wrapping_add((tries as u64) << 40));
    let deg = 180.0 / PI;
    let g6 = gen >= 6;

    // --- geometry ---
    let mut p = vec![0f64; 3 * n];
    for y in 0..hgt {
        for x in 0..w {
            let q = to_sphere((x as f64 + 0.5) / w as f64 * 2.0, (y as f64 + 0.5) / hgt as f64 * HT);
            let i = 3 * (y * w + x);
            p[i] = q[0];
            p[i + 1] = q[1];
            p[i + 2] = q[2];
        }
    }
    let nb = neighbours(w, hgt);
    let chord = |i: usize, j: usize| {
        let (a, c) = (3 * i, 3 * j);
        let (dx, dy, dz) = (p[a] - p[c], p[a + 1] - p[c + 1], p[a + 2] - p[c + 2]);
        (dx * dx + dy * dy + dz * dz).sqrt()
    };
    let lat: Vec<f64> = (0..n).map(|i| asin(p[3 * i])).collect();
    let mut area = vec![0f32; n];
    {
        let mut tot = 0.0;
        let mut raw = vec![0f64; n];
        for i in 0..n {
            let (e, s) = (nb[8 * i + 1] as usize, nb[8 * i + 2] as usize);
            let (ax, ay, az) = (p[3 * e] - p[3 * i], p[3 * e + 1] - p[3 * i + 1], p[3 * e + 2] - p[3 * i + 2]);
            let (bx, by, bz) = (p[3 * s] - p[3 * i], p[3 * s + 1] - p[3 * i + 1], p[3 * s + 2] - p[3 * i + 2]);
            let (cx, cy, cz) = (ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx);
            raw[i] = (cx * cx + cy * cy + cz * cz).sqrt();
            tot += raw[i];
        }
        let mean = tot / n as f64;
        for i in 0..n {
            area[i] = (raw[i] / mean) as f32;
        }
    }

    // --- plates ---
    let k_pl = plates_of(gen);
    let mut plate = vec![-1i16; n];
    let (mut rate, mut pole, mut omega, mut cont_plate) = (vec![], vec![], vec![], vec![]);
    let warpn: Vec<f32> = (0..n).map(|i| fbm(p[3 * i], p[3 * i + 1], p[3 * i + 2], s32.wrapping_add(11), 4, 2.2) as f32).collect();
    let rough6: Vec<f32> = if g6 { (0..n).map(|j| (0.45 + 1.1 * fbm(p[3 * j], p[3 * j + 1], p[3 * j + 2], s32.wrapping_add(12), 3, 7.0)) as f32).collect() } else { vec![] };
    let mut heap = Heap::new(n);
    let big_n = (k_pl as f64 * 0.45).ceil() as usize;
    for k in 0..k_pl {
        rate.push(if k < big_n { 0.8 + rng.f64() * 0.7 } else { 0.35 + rng.f64() * 0.35 });
        let th = rng.f64() * 2.0 * PI;
        let z = rng.f64() * 2.0 - 1.0;
        let r = (1.0 - z * z).sqrt();
        pole.push([r * th.dcos(), r * (PI / 2.0 - th).dcos(), z]);
        let mag = 0.25 + rng.f64() * 0.75;
        omega.push(if rng.f64() < 0.5 { -mag } else { mag });
        cont_plate.push(rng.f64() < 0.42);
        let start = (rng.f64() * n as f64) as usize;
        heap.push(0.0, (k * n + start) as u64);
    }
    while !heap.is_empty() {
        let kv = heap.pop() as usize;
        let c = heap.top;
        let (k, i) = (kv / n, kv % n);
        if plate[i] >= 0 {
            continue;
        }
        plate[i] = k as i16;
        for d in 0..if g6 { 8 } else { 4 } {
            let j = nb[8 * i + d] as usize;
            if plate[j] < 0 {
                let rough = if g6 { rough6[j] as f64 } else { 1.0 };
                heap.push(c + chord(i, j) * (0.35 + 1.6 * warpn[j] as f64) * rough / rate[k], (k * n + j) as u64);
            }
        }
    }
    let vel = |k: usize, q: [f64; 3]| {
        let e = pole[k];
        let wv = omega[k];
        [wv * (e[1] * q[2] - e[2] * q[1]), wv * (e[2] * q[0] - e[0] * q[2]), wv * (e[0] * q[1] - e[1] * q[0])]
    };
    let pt = |i: usize| [p[3 * i], p[3 * i + 1], p[3 * i + 2]];

    // --- crust: continents and oceans ---
    let mut crust = vec![0f32; n];
    if g6 {
        continents6(&p, seed, tries, s32, &warpn, &mut crust);
    } else if gen >= 4 {
        cratons(&p, seed, tries, s32, &plate, &cont_plate, &warpn, &mut crust, g6);
    } else {
        for i in 0..n {
            let (x, y, z) = (p[3 * i], p[3 * i + 1], p[3 * i + 2]);
            crust[i] = (fbm(x, y, z, s32.wrapping_add(23), 6, 1.3) + if cont_plate[plate[i] as usize] { 0.09 } else { -0.09 } + 0.05 * (warpn[i] as f64 - 0.5)) as f32;
        }
    }
    // continental crust a little more than the land wanted, so shelves ring the coasts
    let cth = sorted_f32(&crust)[((1.0 - (LAND + 0.07).min(0.8)) * n as f64) as usize] as f64;

    // --- plate edges: where plates meet, part, slide ---
    let mut bconv = vec![0f32; n];
    let mut is_b = vec![false; n];
    let mut other = vec![-1i32; n];
    for i in 0..n {
        for d in 0..4 {
            let j = nb[8 * i + d] as usize;
            if plate[j] == plate[i] {
                continue;
            }
            let va = vel(plate[i] as usize, pt(i));
            let vb = vel(plate[j] as usize, pt(i));
            let (nx, ny, nz) = (p[3 * j] - p[3 * i], p[3 * j + 1] - p[3 * i + 1], p[3 * j + 2] - p[3 * i + 2]);
            let nl = (nx * nx + ny * ny + nz * nz).sqrt();
            let nl = if nl == 0.0 { 1.0 } else { nl };
            bconv[i] = (((va[0] - vb[0]) * nx + (va[1] - vb[1]) * ny + (va[2] - vb[2]) * nz) / nl) as f32;
            is_b[i] = true;
            other[i] = j as i32;
            break;
        }
    }
    let mut boc = vec![0f32; n];
    if g6 {
        // the meeting is read tile by tile off a stepped edge, so it flickers from step to step and
        // the ranges came out combed; a range answers to how the plates meet over a long reach
        for i in 0..n {
            if is_b[i] {
                boc[i] = smooth(cth - 0.03, cth + 0.03, crust[other[i] as usize] as f64) as f32;
            }
        }
        for _ in 0..14 {
            let (old, oldc) = (bconv.clone(), boc.clone());
            for i in 0..n {
                if !is_b[i] {
                    continue;
                }
                let (mut sm, mut so, mut c) = (old[i] as f64 * 2.0, oldc[i] as f64 * 2.0, 2.0);
                for d in 0..8 {
                    let j = nb[8 * i + d] as usize;
                    if is_b[j] && plate[j] == plate[i] {
                        sm += old[j] as f64;
                        so += oldc[j] as f64;
                        c += 1.0;
                    }
                }
                bconv[i] = (sm / c) as f32;
                boc[i] = (so / c) as f32;
            }
        }
    }
    // distance from every tile to its nearest plate edge (km), and which edge
    const MAXKM: f64 = 1500.0;
    let mut bd = vec![1e9f64; n];
    let mut bsrc = vec![-1i32; n];
    for i in 0..n {
        if is_b[i] {
            bd[i] = 0.0;
            bsrc[i] = i as i32;
            heap.push(0.0, i as u64);
        }
    }
    while !heap.is_empty() {
        let i = heap.pop() as usize;
        let c = heap.top;
        if c > bd[i] {
            continue;
        }
        for d in 0..8 {
            let j = nb[8 * i + d] as usize;
            if plate[j] != plate[i] {
                continue;
            }
            let nc = c + chord(i, j) * rkm;
            if nc < bd[j] && nc < MAXKM {
                bd[j] = nc;
                bsrc[j] = bsrc[i];
                heap.push(nc, j as u64);
            }
        }
    }
    let mut elev = vec![0f32; n];
    let mut setting = vec![0u8; n];
    let mut upl = vec![0f32; n];
    for i in 0..n {
        let own = smooth(cth - 0.03, cth + 0.03, crust[i] as f64);
        let cr = crust[i] as f64;
        let e = -0.9 + 0.95 * own + if own > 0.5 { 0.6 * (cr - cth) } else { 0.0 } + 0.12 * if own < 0.5 { cr - cth } else { 0.0 };
        let (mut up, mut st, mut best) = (0.0f64, 0u8, 0.03f64);
        let s = bsrc[i];
        if s >= 0 && g6 {
            // Generator 6. The crest wanders to either side of the edge, the range stands in
            // massifs with passes between, and the kinds of meeting shade into one another along
            // an edge, where each was one wall of one height that changed at a step.
            let s = s as usize;
            let j = other[s] as usize;
            let q = pt(i);
            let side: f64 = if plate[s] > plate[j] { 1.0 } else { -1.0 };
            let off = if own > 0.0 { 2600.0 * (fbm(q[0], q[1], q[2], s32.wrapping_add(71), 2, 2.6) - 0.5) + 700.0 * (fbm(q[0], q[1], q[2], s32.wrapping_add(73), 2, 8.0) - 0.5) } else { 0.0 };
            // (the sea floor keeps its lines where the plates set them: own is 0 there)
            // the edge the ground answers to is the plates' edge moved over by `off`; a tile between
            // the two stands on the far side of it
            let sd = bd[i] - side * off * own;
            let side = if sd < 0.0 { -side } else { side };
            let km = sd.abs();
            let along = 0.25 + 1.6 * fbm(q[0], q[1], q[2], s32.wrapping_add(72), 2, 3.4);
            let conv = (bconv[s] as f64 / 0.9).clamp(-1.0, 1.0) * along;
            let (c, dv) = (conv.max(0.0), (-conv).max(0.0));
            let (me, oc) = (own, boc[s] as f64);
            let terms = [
                (c * me * oc * (0.9 * bell(km, 0.0, 300.0) + 0.3 * bell(km, 450.0, 520.0)), 1u8),
                (c * me * (1.0 - oc) * 0.8 * bell(km, 200.0, 230.0), 2),
                (-c * (1.0 - me) * oc * 0.45 * bell(km, 40.0, 110.0), 6),
                (c * (1.0 - me) * (1.0 - oc) * if side > 0.0 { 0.95 * bell(km, 150.0, 90.0) * (0.4 + 1.2 * vn(q[0] * 14.0, q[1] * 14.0, q[2] * 14.0, s32.wrapping_add(5))) } else { 0.0 }, 3),
                (-c * (1.0 - me) * (1.0 - oc) * if side > 0.0 { 0.0 } else { 0.4 * bell(km, 40.0, 60.0) }, 6),
                (dv * me * (-2.0 * RIFT_4 * bell(km, 0.0, 130.0) + 0.1 * bell(km, 300.0, 160.0)), 4),
                (dv * (1.0 - me) * 0.13 * bell(km, 0.0, 140.0) * (0.6 + 0.8 * warpn[i] as f64), 5),
            ];
            for (v, kind) in terms {
                up += v;
                if v.abs() > best {
                    best = v.abs();
                    st = kind;
                }
            }
        } else if s >= 0 {
            let s = s as usize;
            let km = bd[i];
            let conv = (bconv[s] as f64 / 0.9).clamp(-1.0, 1.0);
            let j = other[s] as usize;
            let oc = smooth(cth - 0.03, cth + 0.03, crust[j] as f64);
            let me = smooth(cth - 0.03, cth + 0.03, crust[s] as f64);
            let mut add = |v: f64, kind: u8| {
                up += v;
                if v.abs() > best {
                    best = v.abs();
                    st = kind;
                }
            };
            if conv > 0.0 {
                if me > 0.5 && oc > 0.5 {
                    // two continents: a great range and a plateau
                    add(conv * (1.05 * bell(km, 140.0, 170.0) + 0.35 * bell(km, 450.0, 380.0)), 1);
                } else if me > 0.5 {
                    // ocean under continent: a coastal range
                    add(conv * 0.85 * bell(km, 170.0, 150.0), 2);
                } else if oc > 0.5 {
                    // the ocean side: a trench
                    add(-conv * 0.45 * bell(km, 40.0, 70.0), 6);
                } else if plate[s] > plate[j] {
                    // island arc
                    let q = pt(i);
                    add(conv * 0.95 * bell(km, 150.0, 55.0) * (0.4 + 1.2 * vn(q[0] * 14.0, q[1] * 14.0, q[2] * 14.0, s32.wrapping_add(5))), 3);
                } else {
                    add(-conv * 0.4 * bell(km, 40.0, 60.0), 6);
                }
            } else if conv < 0.0 {
                let dv = -conv;
                if me > 0.5 {
                    // a rift valley with shoulders
                    // (generator 4: a rift inside a continent is a valley with its lakes, as the
                    // great rifts are; at generator 3's depth it cut a straight seaway)
                    add(-dv * if gen >= 4 { RIFT_4 } else { 0.3 } * bell(km, 0.0, 55.0) + dv * 0.1 * bell(km, 130.0, 60.0), 4);
                } else {
                    // a mid-ocean ridge
                    add(dv * 0.13 * bell(km, 0.0, 140.0) * (0.6 + 0.8 * warpn[i] as f64), 5);
                }
            }
        }
        upl[i] = up as f32;
        setting[i] = st;
        elev[i] = (e + up) as f32;
    }
    // hotspots: a plume under a moving plate leaves a chain of islands behind it
    let nhot = 3 + (rng.f64() * 4.0) as usize;
    let mut bumps: Vec<([f64; 3], f64, f64)> = vec![];
    for _ in 0..nhot {
        let i0 = (rng.f64() * n as f64) as usize;
        let k = plate[i0] as usize;
        let mut q = pt(i0);
        for m in 0..9 {
            bumps.push((q, 0.95 * 0.8f64.dpowi(m), (55.0 + rng.f64() * 45.0) / rkm));
            let v = vel(k, q);
            let vl = (v[0] * v[0] + v[1] * v[1] + v[2] * v[2]).sqrt();
            let vl = if vl == 0.0 { 1.0 } else { vl };
            let st = 240.0 / rkm;
            let q2 = [q[0] - v[0] / vl * st, q[1] - v[1] / vl * st, q[2] - v[2] / vl * st];
            let ql = (q2[0] * q2[0] + q2[1] * q2[1] + q2[2] * q2[2]).sqrt();
            q = [q2[0] / ql, q2[1] / ql, q2[2] / ql];
        }
    }
    for &(q, ht, r) in &bumps {
        // within three radii, by the chord (2 sin(3r/2)); the angle from the chord, 2 asin(c/2),
        // stays exact near zero where an arc cosine would not
        let cmax = 2.0 * (PI / 2.0 - 1.5 * r).dcos();
        for i in 0..n {
            let (dx, dy, dz) = (p[3 * i] - q[0], p[3 * i + 1] - q[1], p[3 * i + 2] - q[2]);
            let c = (dx * dx + dy * dy + dz * dz).sqrt();
            if c > cmax {
                continue;
            }
            let a = 2.0 * asin(c / 2.0) / r;
            let bump = ht * (-a * a).dexp();
            elev[i] += bump as f32;
            if bump > 0.2 {
                setting[i] = 7;
            }
        }
    }
    // detail: fractal relief everywhere, sharp ridges where the crust was raised
    for i in 0..n {
        let (x, y, z) = (p[3 * i], p[3 * i + 1], p[3 * i + 2]);
        if g6 {
            // old worn belts and swells inside the continents, so the land between the young
            // ranges is not one plain; and the ranges' own ridges bent, not combed
            let (wx, wy, wz) = (fbm(x, y, z, s32.wrapping_add(81), 2, 4.0) - 0.5, fbm(x, y, z, s32.wrapping_add(82), 2, 4.0) - 0.5, fbm(x, y, z, s32.wrapping_add(83), 2, 4.0) - 0.5);
            let (qx, qy, qz) = (x + 0.12 * wx, y + 0.12 * wy, z + 0.12 * wz);
            let dry = smooth(-0.25, 0.0, elev[i] as f64);
            let old = if dry > 0.0 {
                let belt = smooth(0.48, 0.62, fbm(x, y, z, s32.wrapping_add(84), 3, 2.1));
                (if belt > 0.0 { 0.24 * belt * (ridged(qx, qy, qz, s32.wrapping_add(85), 5, 4.2) - 0.3) } else { 0.0 }) + 0.1 * (fbm(x, y, z, s32.wrapping_add(86), 4, 2.6) - 0.5)
            } else {
                0.0
            };
            elev[i] += (0.18 * (fbm(qx, qy, qz, s32.wrapping_add(31), 6, 5.0) - 0.5) + dry * old + 0.7 * (upl[i] as f64 * 1.6).clamp(0.0, 1.0) * (ridged(qx, qy, qz, s32.wrapping_add(37), 5, 6.0) - 0.4)) as f32;
            continue;
        }
        elev[i] += (0.16 * (fbm(x, y, z, s32.wrapping_add(31), 6, 5.0) - 0.5) + 0.55 * (upl[i] as f64 * 1.6).clamp(0.0, 1.0) * (ridged(x, y, z, s32.wrapping_add(37), 5, 7.0) - 0.35)) as f32;
    }
    // what made the relief is not needed again (the page keeps what a browser cannot give back)
    drop((crust, bconv, is_b, other, bsrc, warpn));
    // Open sea where the map folds (item 467, Raven's note of 9 December). Thesis: true tiling
    // turns the land half round over the top and bottom edges, and that is the sphere. Counter:
    // at the four points where an edge folds back on itself, a continent that crosses meets its
    // own turned copy, and the map shows a bowtie no coast on a globe draws. Synthesis: the crust
    // sinks toward those four points, so the folds lie mostly under open sea and the land share
    // is kept by the sea level read after it. Generator 5 (0.132.0): generators 2 to 4 are frozen.
    let folds: Vec<[f64; 3]> = if gen >= 5 { [(0.0, 0.0), (1.0, 0.0), (0.5, HT), (1.5, HT)].iter().map(|&(u, v)| to_sphere(u, v)).collect() } else { vec![] };
    for i in 0..n {
        let (x, y, z) = (p[3 * i], p[3 * i + 1], p[3 * i + 2]);
        for f in &folds {
            let c = ((x - f[0]) * (x - f[0]) + (y - f[1]) * (y - f[1]) + (z - f[2]) * (z - f[2])).sqrt();
            let reach = if g6 { 0.64 } else { FOLD_REACH };
            if c < reach {
                let k = 1.0 - c / reach;
                elev[i] -= (FOLD_SEA * k * k) as f32;
            }
        }
    }
    let sea = sorted_f32(&elev)[((1.0 - LAND) * n as f64) as usize];
    let mut h: Vec<f32> = elev.iter().map(|&e| e - sea).collect(); // 1.0 = 5 km
    drop(elev);

    // --- climate ---
    let mut wind = vec![0f64; 3 * n];
    for i in 0..n {
        let (px, py, pz) = (p[3 * i], p[3 * i + 1], p[3 * i + 2]);
        let cl = (py * py + pz * pz).sqrt();
        let cl = if cl == 0.0 { 1e-6 } else { cl };
        let (ex, ey, ez) = (0.0, -pz / cl, py / cl); // east
        let (nx, ny, nz) = (py * ez - pz * ey, pz * ex - px * ez, px * ey - py * ex); // north = p x east
        let ll = lat[i] * deg;
        let al = ll.abs();
        let sg = if ll < 0.0 { -1.0 } else { 1.0 };
        // trade winds, westerlies, polar easterlies, blended where the belts meet
        let a1 = smooth(24.0, 36.0, al);
        let a2 = smooth(55.0, 66.0, al);
        let mut u = -1.0 + 2.1 * a1 - 1.8 * a2;
        let mut v = sg * (-0.45 + 0.75 * a1 - 0.55 * a2);
        let wv = vn(px * 3.0, py * 3.0, pz * 3.0, s32.wrapping_add(41)) - 0.5;
        u += wv * 0.5;
        v += wv * 0.4;
        wind[3 * i] = u * ex + v * nx;
        wind[3 * i + 1] = u * ey + v * ny;
        wind[3 * i + 2] = u * ez + v * nz;
    }
    // the air at a tile comes from its three most upwind neighbours, weighted, so moisture
    // spreads with the wind and not along the rows of the grid
    let mut up3 = vec![0u32; 3 * n];
    let mut uw3 = vec![0f32; 3 * n];
    for i in 0..n {
        let mut cand = [(0f64, 0u32); 8];
        let wl = (wind[3 * i] * wind[3 * i] + wind[3 * i + 1] * wind[3 * i + 1] + wind[3 * i + 2] * wind[3 * i + 2]).sqrt();
        let wl = if wl == 0.0 { 1.0 } else { wl };
        for d in 0..8 {
            let j = nb[8 * i + d] as usize;
            let (dx, dy, dz) = (p[3 * j] - p[3 * i], p[3 * j + 1] - p[3 * i + 1], p[3 * j + 2] - p[3 * i + 2]);
            let l = (dx * dx + dy * dy + dz * dz).sqrt();
            let l = if l == 0.0 { 1.0 } else { l };
            cand[d] = (-(dx * wind[3 * i] + dy * wind[3 * i + 1] + dz * wind[3 * i + 2]) / (l * wl), j as u32);
        }
        // stable, most upwind first
        cand.sort_by(|a, b2| b2.0.total_cmp(&a.0));
        let mut tw = 0.0;
        let mut ws = [0f64; 3];
        for k in 0..3 {
            let c = cand[k].0.max(0.0).dpowi(3) + 1e-6;
            up3[3 * i + k] = cand[k].1;
            ws[k] = c;
            tw += c;
        }
        for k in 0..3 {
            uw3[3 * i + k] = (ws[k] / tw) as f32;
        }
    }
    drop(wind);
    let mut tmean = vec![0f32; n];
    let mut tcold = vec![0f32; n];
    let mut twarm = vec![0f32; n];
    let mut pet = vec![0f32; n];
    let mut rain = vec![0f32; n];
    let mut ocean_d = vec![0f64; n];
    let climate = |hh: &[f32], heap: &mut Heap, tmean: &mut [f32], tcold: &mut [f32], twarm: &mut [f32], pet: &mut [f32], rain: &mut [f32], ocean_d: &mut [f64]| {
        // distance to the sea, for how continental a climate is
        for v in ocean_d.iter_mut() {
            *v = 1e9;
        }
        for i in 0..n {
            if hh[i] <= 0.0 {
                ocean_d[i] = 0.0;
                heap.push(0.0, i as u64);
            }
        }
        while !heap.is_empty() {
            let i = heap.pop() as usize;
            let c = heap.top;
            if c > ocean_d[i] {
                continue;
            }
            for d in 0..8 {
                let j = nb[8 * i + d] as usize;
                let nc = c + chord(i, j) * rkm;
                if nc < ocean_d[j] && nc < 3000.0 {
                    ocean_d[j] = nc;
                    heap.push(nc, j as u64);
                }
            }
        }
        for i in 0..n {
            let cphi = lat[i].dcos();
            let alt = (hh[i] as f64).max(0.0) * 5.0;
            let t = -22.0 + 49.0 * cphi.max(0.0).dpow(1.1) - 6.5 * alt;
            let kap = ocean_d[i].min(3000.0) / 1500.0;
            let kap = kap.min(1.0);
            let sinl = (PI / 2.0 - lat[i]).dcos().abs();
            let amp = (1.5 + 22.0 * sinl) * (0.3 + 0.7 * kap);
            tmean[i] = t as f32;
            tcold[i] = (t - amp) as f32;
            twarm[i] = (t + amp) as f32;
            pet[i] = (34.0 * (t + 3.0)).max(0.0) as f32;
        }
        // moisture rides the wind off warm seas and is wrung out over rising ground
        let mut m = vec![0f32; n];
        let mut pr = vec![0f32; n];
        let iters = (w as f64 * 0.7 + 0.5).floor() as usize;
        for i in 0..n {
            if hh[i] <= 0.0 {
                m[i] = ((tmean[i] as f64 + 8.0) / 34.0).clamp(0.05, 1.1) as f32;
            }
        }
        // Only land takes part, in the order of a sweep over every tile that skips the sea. What
        // a tile wrings out of the air depends on the ground alone, so it is worked out once;
        // only the moisture carried changes from sweep to sweep.
        struct Cell {
            i: u32,
            up: [u32; 3],
            w: [f64; 3],
            frac: f64,
        }
        let cells: Vec<Cell> = (0..n)
            .filter(|&i| hh[i] > 0.0)
            .map(|i| {
                let up = [up3[3 * i], up3[3 * i + 1], up3[3 * i + 2]];
                let w = [uw3[3 * i] as f64, uw3[3 * i + 1] as f64, uw3[3 * i + 2] as f64];
                let hu = (hh[up[0] as usize] as f64).max(0.0) * w[0] + (hh[up[1] as usize] as f64).max(0.0) * w[1] + (hh[up[2] as usize] as f64).max(0.0) * w[2];
                let lift = (hh[i] as f64 - hu).max(0.0);
                let frac = (0.016 + lift * 9.0 + if hh[i] > 0.25 { 0.02 } else { 0.0 }).min(0.85);
                Cell { i: i as u32, up, w, frac }
            })
            .collect();
        for it in 0..iters {
            let last = it + 1 == iters;
            for c in &cells {
                let mu = m[c.up[0] as usize] as f64 * c.w[0] + m[c.up[1] as usize] as f64 * c.w[1] + m[c.up[2] as usize] as f64 * c.w[2];
                let pp = mu * c.frac;
                if last {
                    pr[c.i as usize] = pp as f32;
                }
                m[c.i as usize] = (mu - pp * 0.62) as f32; // some rain returns to the air from leaf and soil
            }
        }
        for i in 0..n {
            let ld = lat[i] * deg;
            let l = ld.abs();
            let band = (1.0 + 1.1 * (-(ld / 9.0) * (ld / 9.0)).dexp()) * (1.0 - 0.62 * (-((l - 26.0) / 8.0) * ((l - 26.0) / 8.0)).dexp()) * (1.0 - 0.55 * smooth(58.0, 82.0, l));
            rain[i] = (if hh[i] <= 0.0 { m[i] as f64 * band } else { pr[i] as f64 * band }) as f32;
        }
        // the rain settles: two passes of a light blur over land
        for _ in 0..2 {
            let mut r2 = rain.to_vec();
            for i in 0..n {
                if hh[i] <= 0.0 {
                    continue;
                }
                let (mut s, mut c) = (rain[i] as f64 * 2.0, 2.0);
                for d in 0..8 {
                    let j = nb[8 * i + d] as usize;
                    if hh[j] > 0.0 {
                        s += rain[j] as f64;
                        c += 1.0;
                    }
                }
                r2[i] = (s / c) as f32;
            }
            rain.copy_from_slice(&r2);
        }
        let mut lr: Vec<f32> = (0..n).step_by(3).filter(|&i| hh[i] > 0.0).map(|i| rain[i]).collect();
        lr.sort_by(|a, b2| a.total_cmp(b2));
        let med = if lr.is_empty() { 1.0 } else { lr[lr.len() >> 1] as f64 };
        let med = if med == 0.0 { 1.0 } else { med };
        let sc = 620.0 / med;
        // Generator 3 (item 410). Thesis: the winds carry the sea's water inland and drop it on
        // the slopes, and the rain is what they drop. Counter, measured on generator 2's maps by
        // its tile card: what one sweep upwind drops spreads far wider than the Earth's rain,
        // one land tile in six at the 5,200 mm ceiling and the driest tenth under 30 mm, where
        // under one land tile in a hundred gets 5,000 mm. The real air mixes, turns and is
        // stirred by storms, and no one sweep says how much falls. Synthesis: keep the sweep's
        // order (the wet coasts, the rain shadows, the dry hearts of continents) and pull its
        // spread in about the median, as a power of the ratio to it.
        for v in rain.iter_mut() {
            let x = *v as f64 * sc;
            let x = if gen < 3 {
                x
            } else {
                // (and the wettest bend toward a ceiling no sweep can pass: Earth's wettest
                // places get ten to twelve metres, its wet tropics two to four)
                let r = (x / 620.0).max(1e-6);
                let y = 620.0 * r.dpow(if r > 1.0 { RAIN_SPREAD[1] } else { RAIN_SPREAD[0] });
                if y > 620.0 { y * (1.0 + 620.0 / RAIN_BEND) / (1.0 + y / RAIN_BEND) } else { y }
            };
            *v = x.clamp(10.0, 5200.0) as f32;
        }
    };
    climate(&h, &mut heap, &mut tmean, &mut tcold, &mut twarm, &mut pet, &mut rain, &mut ocean_d);

    // --- water: priority flood, flow, erosion ---
    let mut fill = vec![0f32; n];
    let mut recv = vec![-1i32; n];
    let mut order: Vec<u32> = Vec::with_capacity(n);
    let mut acc = vec![0f32; n];
    let mut runoff = vec![0f32; n];
    // generator 6: water on an even slope took the grid's eight ways and ran in ruled parallel
    // lines; a few metres of unevenness, the same every time, lets it gather as it does
    let jit = |j: usize| if g6 { 0.0016 * ((j as u32).wrapping_mul(2654435761).wrapping_add(s32).wrapping_mul(40503) >> 16 & 1023) as f64 / 1023.0 } else { 0.0 };
    let flood = |hh: &[f32], heap: &mut Heap, fill: &mut [f32], recv: &mut [i32], order: &mut Vec<u32>| {
        let mut done = vec![false; n];
        order.clear();
        for i in 0..n {
            if hh[i] <= 0.0 {
                fill[i] = hh[i];
                recv[i] = -1;
                done[i] = true;
                order.push(i as u32);
                for d in 0..8 {
                    let j = nb[8 * i + d] as usize;
                    if hh[j] > 0.0 && !done[j] {
                        done[j] = true;
                        fill[j] = hh[j];
                        recv[j] = i as i32;
                        heap.push(hh[j] as f64 + jit(j), j as u64);
                    }
                }
            }
        }
        while !heap.is_empty() {
            let i = heap.pop() as usize;
            order.push(i as u32);
            for d in 0..8 {
                let j = nb[8 * i + d] as usize;
                if done[j] {
                    continue;
                }
                done[j] = true;
                fill[j] = hh[j].max(fill[i] + 1e-6);
                recv[j] = i as i32;
                heap.push(fill[j] as f64 + jit(j), j as u64);
            }
        }
    };
    let accumulate = |acc: &mut [f32], runoff: &[f32], order: &[u32], recv: &[i32], sink: Option<&[bool]>| {
        acc.copy_from_slice(runoff);
        for k in (0..order.len()).rev() {
            let i = order[k] as usize;
            let r = recv[i];
            if r >= 0 && !sink.map_or(false, |s| s[i]) {
                acc[r as usize] += acc[i];
            }
        }
    };
    let set_runoff = |runoff: &mut [f32], h: &[f32], rain: &[f32], pet: &[f32]| {
        for i in 0..n {
            runoff[i] = if h[i] > 0.0 { (rain[i] as f64 - 0.8 * (rain[i].min(pet[i]) as f64)).max(4.0) as f32 } else { 0.0 };
        }
    };
    set_runoff(&mut runoff, &h, &rain, &pet);
    for _ in 0..EROSION {
        flood(&h, &mut heap, &mut fill, &mut recv, &mut order);
        accumulate(&mut acc, &runoff, &order, &recv, None);
        let amax = acc.iter().fold(1f32, |a, &x| a.max(x)) as f64;
        let ka = 1.0 / amax.sqrt();
        for k in (0..order.len()).rev() {
            let i = order[k] as usize;
            let r = recv[i];
            if r < 0 || h[i] <= 0.0 {
                continue;
            }
            let drop_ = fill[i] as f64 - fill[r as usize] as f64;
            if drop_ <= 0.0 {
                continue;
            }
            let sa = (acc[i] as f64).sqrt() * ka;
            let ero = (drop_ * 0.55).min(0.9 * sa * drop_ + 0.0004 * sa);
            h[i] = (h[i] as f64 - ero).max(0.0008) as f32;
        }
        // sediment settles into pits and flats; steep slopes slump
        for i in 0..n {
            if h[i] > 0.0 && fill[i] > h[i] {
                h[i] += (fill[i] - h[i]) * 0.25;
            }
        }
        let mut hn = h.clone();
        for i in 0..n {
            if h[i] <= 0.0 {
                continue;
            }
            let mut s = 0.0f64;
            for d in 0..4 {
                s += h[nb[8 * i + d] as usize] as f64;
            }
            let df = h[i] as f64 - s / 4.0;
            if df > 0.06 {
                hn[i] = (h[i] as f64 - (df - 0.06) * 0.5) as f32;
            }
        }
        h = hn;
    }
    climate(&h, &mut heap, &mut tmean, &mut tcold, &mut twarm, &mut pet, &mut rain, &mut ocean_d);
    set_runoff(&mut runoff, &h, &rain, &pet);
    drop((up3, uw3));

    // --- lakes, fresh and salt; rivers ---
    flood(&h, &mut heap, &mut fill, &mut recv, &mut order);
    accumulate(&mut acc, &runoff, &order, &recv, None);
    let mut lake = vec![-1i32; n];
    let mut lake_cells: Vec<Vec<u32>> = vec![];
    let mut lake_salt: Vec<bool> = vec![];
    let mut lake_in: Vec<f64> = vec![];
    let mut lake_ev: Vec<f64> = vec![];
    for i in 0..n {
        if h[i] <= 0.0 || lake[i] >= 0 || fill[i] - h[i] < 0.0025 {
            continue;
        }
        let id = lake_cells.len() as i32;
        let mut cells = vec![i as u32];
        lake[i] = id;
        let mut q = 0;
        while q < cells.len() {
            let c = cells[q] as usize;
            q += 1;
            for d in 0..8 {
                let j = nb[8 * c + d] as usize;
                if lake[j] < 0 && h[j] > 0.0 && fill[j] - h[j] >= 0.0025 {
                    lake[j] = id;
                    cells.push(j as u32);
                }
            }
        }
        let (mut inflow, mut evap) = (0f64, 0f64);
        for &c in &cells {
            let c = c as usize;
            if recv[c] >= 0 && lake[recv[c] as usize] != id {
                inflow = inflow.max(acc[c] as f64);
            }
            evap += 1.25 * pet[c] as f64 + 60.0;
        }
        if inflow == 0.0 {
            for &c in &cells {
                inflow = inflow.max(acc[c as usize] as f64);
            }
        }
        lake_salt.push(evap > inflow);
        lake_in.push(inflow);
        lake_ev.push(evap);
        lake_cells.push(cells);
    }
    let mut sink = vec![false; n];
    let mut salt_flat = vec![false; n];
    for l in 0..lake_cells.len() {
        if !lake_salt[l] {
            continue;
        }
        // a closed basin: the sun takes what the rivers bring; the lake shrinks to its deepest part
        let cells = &mut lake_cells[l];
        let keep = ((cells.len() as f64 * (lake_in[l] / lake_ev[l]).min(1.0) + 0.5).floor() as usize).max(1);
        cells.sort_by(|&a, &b2| {
            let (da, db) = (fill[a as usize] - h[a as usize], fill[b2 as usize] - h[b2 as usize]);
            db.total_cmp(&da)
        });
        for (k, &c) in cells.iter().enumerate() {
            let c = c as usize;
            sink[c] = true;
            if k >= keep {
                salt_flat[c] = true;
                lake[c] = -1;
            }
        }
    }
    accumulate(&mut acc, &runoff, &order, &recv, Some(&sink));
    let mut land_acc: Vec<f32> = (0..n).step_by(2).filter(|&i| h[i] > 0.0 && lake[i] < 0).map(|i| acc[i]).collect();
    land_acc.sort_by(|a, b2| a.total_cmp(b2));
    let q_at = |q: f64| if land_acc.is_empty() { 1.0 } else { land_acc[(land_acc.len() as f64 * q) as usize] };
    let (r1, r2, r3) = (q_at(0.93), q_at(0.982), q_at(0.996));
    let mut river = vec![0u8; n];
    let mut rdir = vec![-1i8; n];
    for i in 0..n {
        if h[i] > 0.0 && lake[i] < 0 && !salt_flat[i] {
            river[i] = if acc[i] >= r3 { 3 } else if acc[i] >= r2 { 2 } else if acc[i] >= r1 { 1 } else { 0 };
        }
        if recv[i] >= 0 {
            for d in 0..8 {
                if nb[8 * i + d] as i32 == recv[i] {
                    rdir[i] = d as i8;
                    break;
                }
            }
        }
    }

    drop((order, runoff, recv, sink));

    // --- slope, rock, groundwater, soil, biomes, fertility ---
    let mut slope = vec![0f32; n];
    let mut coast8 = vec![false; n];
    for i in 0..n {
        let (mut mx, mut wet) = (0f64, false);
        for d in 0..8 {
            let j = nb[8 * i + d] as usize;
            mx = mx.max((h[i] as f64 - h[j] as f64).abs() * 5000.0 / (chord(i, j) * rkm));
            if h[j] <= 0.0 {
                wet = true;
            }
        }
        slope[i] = mx as f32;
        coast8[i] = h[i] > 0.0 && wet;
    }
    let mut rock = vec![0u8; n];
    for i in 0..n {
        if h[i] <= 0.0 {
            rock[i] = if h[i] > -0.06 { 4 } else { 0 };
            continue;
        }
        let st = setting[i];
        rock[i] = if salt_flat[i] || (lake[i] >= 0 && lake_salt[lake[i] as usize]) {
            7
        } else if st == 3 || st == 7 || (st == 2 && upl[i] > 0.25) {
            1
        } else if st == 1 && upl[i] > 0.3 {
            2
        } else if river[i] >= 2 && slope[i] < 4.0 {
            6
        } else if bd[i] > 900.0 && h[i] < 0.18 {
            3
        } else if (lat[i] * deg).abs() < 35.0 && ocean_d[i] < 500.0 && vn(p[3 * i] * 9.0, p[3 * i + 1] * 9.0, p[3 * i + 2] * 9.0, s32.wrapping_add(61)) > 0.55 {
            5
        } else {
            4
        };
    }
    const POROUS: [f64; 8] = [0.0, 0.3, 0.2, 0.15, 0.8, 0.9, 1.0, 0.1];
    const SOIL: [f64; 8] = [0.0, 0.95, 0.5, 0.42, 0.75, 0.72, 1.0, 0.0];
    let mut biome = vec![0u8; n];
    let mut fert = vec![0f32; n];
    let mut aquifer = vec![0f32; n];
    let mut water = vec![0u8; n];
    for i in 0..n {
        let l = (lat[i] * deg).abs();
        let (tm, tc, tw, r) = (tmean[i] as f64, tcold[i] as f64, twarm[i] as f64, rain[i] as f64);
        let aa = r / (pet[i] as f64).max(1.0);
        if h[i] <= 0.0 {
            let ice = tc + 14.0 * (vn(p[3 * i] * 11.0, p[3 * i + 1] * 11.0, p[3 * i + 2] * 11.0, s32.wrapping_add(3)) - 0.5) < -13.0 && l > 50.0;
            biome[i] = if ice { b::SEA_ICE } else if h[i] > -0.06 { b::SHELF_SEA } else { b::DEEP_OCEAN };
            water[i] = 7;
            continue;
        }
        if lake[i] >= 0 {
            let salt = lake_salt[lake[i] as usize];
            biome[i] = if salt { b::SALT_LAKE } else { b::FRESH_LAKE };
            water[i] = if salt { 4 } else { 3 };
            continue;
        }
        if salt_flat[i] {
            biome[i] = b::SALT_FLAT;
            water[i] = 6;
            continue;
        }
        let flat = slope[i] < 2.5;
        let hi = h[i] as f64;
        let bi = if tm < -11.0 || tw < -1.0 {
            b::ICE_SHEET
        } else if hi > 0.48 || (hi > 0.3 && slope[i] > 14.0) {
            if tw < 9.0 && tm < -8.0 { b::ICE_SHEET } else { b::ALPINE }
        } else if tw < 9.5 {
            b::TUNDRA
        } else if flat && ((river[i] >= 2 && aa > 0.9) || (aa > 2.6 && fill[i] as f64 - hi > 0.0005)) && tm > -2.0 {
            if coast8[i] && tm > 22.0 { b::MANGROVE } else { b::WETLAND }
        } else if tm < 2.0 {
            if aa < 0.35 { b::COLD_DESERT } else { b::TAIGA }
        } else if tm < 18.0 {
            if aa < 0.2 {
                if tm > 11.0 { b::HOT_DESERT } else { b::COLD_DESERT }
            } else if aa < 0.5 {
                if l > 27.0 && l < 44.0 && ocean_d[i] < 400.0 { b::DRY_SCRUB } else { b::STEPPE }
            } else if aa < 0.75 {
                b::STEPPE
            } else if aa < 1.9 || gen >= 3 && (aa < 2.8 || r < 1400.0) {
                // (generator 3: a temperate rainforest takes rain the year round, 1,400 mm and
                // more, as on the coasts that hold them; with generator 2's wider rain they
                // covered one land tile in six, where the Earth's hold under one in fifty)
                b::TEMPERATE_FOREST
            } else {
                b::TEMPERATE_RAINFOREST
            }
        } else if aa < 0.18 {
            b::HOT_DESERT
        } else if aa < 0.42 {
            b::DRY_SCRUB
        } else if aa < 0.85 {
            b::SAVANNA
        } else if aa < 1.35 {
            b::TROPICAL_DRY_FOREST
        } else {
            b::TROPICAL_RAINFOREST
        };
        biome[i] = bi;
        let aq = (r / 900.0).min(1.0) * POROUS[rock[i] as usize];
        aquifer[i] = aq as f32;
        // which water a tile can reach
        let mut wat = 0u8;
        if aq > 0.25 {
            wat = 1;
        }
        if river[i] >= 1 {
            wat = 2;
        }
        if coast8[i] && (river[i] >= 2 || (aa < 0.35 && aq > 0.1)) {
            wat = 5; // river mouths and dry coasts: brackish
        }
        water[i] = wat;
        // fertility: soil x warmth x water, less on slopes and leached ground
        let grow = smooth(6.0, 20.0, tw) * smooth(-14.0, 8.0, tm);
        let mut wet = (aa / 0.95).min(1.0);
        if river[i] > 0 {
            wet = wet.max(0.55 + 0.15 * river[i] as f64);
        }
        wet = wet.max(0.45 * aq);
        let mut f = SOIL[rock[i] as usize] * grow * wet * (1.0 - (slope[i] as f64 / 22.0).min(0.85));
        if bi == b::TROPICAL_RAINFOREST {
            f *= 0.62;
        }
        if bi == b::WETLAND || bi == b::MANGROVE {
            f *= 0.6;
        }
        if bi == b::ALPINE || bi == b::TUNDRA {
            f *= 0.35;
        }
        if wat == 5 {
            f *= 0.8;
        }
        fert[i] = (f * 1.25).clamp(0.0, 1.0) as f32;
    }

    // --- deposits, placed by geology ---
    let mut res = vec![-1i8; n];
    let mut rich = vec![0f32; n];
    let mut deposits = vec![0u16; n];
    let is_forest = |bi: u8| matches!(bi, b::TAIGA | b::TEMPERATE_FOREST | b::TEMPERATE_RAINFOREST | b::TROPICAL_DRY_FOREST | b::TROPICAL_RAINFOREST | b::MANGROVE);
    for i in 0..n {
        let (x, y, z) = (p[3 * i] * 18.0, p[3 * i + 1] * 18.0, p[3 * i + 2] * 18.0);
        let (st, rk, land) = (setting[i], rock[i], h[i] > 0.0);
        let l = (lat[i] * deg).abs();
        let nz = |r: u32| fbm(x, y, z, s32.wrapping_add(300 + r * 13), 3, 1.0);
        let mut cand: Vec<(u8, f64, f64)> = Vec::with_capacity(6);
        if land && (st == 1 || st == 2 || st == 3 || st == 7 || rk == 1 || rk == 2) {
            cand.push((0, nz(0), 0.6));
        }
        if land && (rk == 3 || rk == 4) {
            cand.push((1, nz(1), if rk == 3 { 0.6 } else { 0.68 }));
        }
        if land && (rk == 4 || rk == 6) && h[i] < 0.25 {
            cand.push((2, nz(2), 0.64));
        }
        if (rk == 4 && ocean_d[i] < 450.0) || (!land && h[i] > -0.06) {
            cand.push((3, nz(3), 0.69));
        }
        if rk == 7 || salt_flat[i] {
            cand.push((4, 1.0, 0.5));
        } else if land && coast8[i] && rain[i] as f64 / (pet[i] as f64).max(1.0) < 0.3 {
            cand.push((4, nz(4), 0.55));
        }
        if land && (rk == 2 || rk == 1 || rk == 5) {
            cand.push((5, nz(5), 0.62));
        }
        if land && rk == 6 {
            cand.push((6, nz(6), 0.48));
        }
        if land && is_forest(biome[i]) {
            cand.push((7, 0.5 + 0.5 * nz(7), 0.5));
        }
        if !land && h[i] > -0.06 {
            let l2 = if l > 12.0 && l < 42.0 { 0.12 } else { 0.0 };
            cand.push((8, nz(8) + l2 + if l > 45.0 { 0.08 } else { 0.0 }, 0.58));
        }
        if lake[i] >= 0 && !lake_salt[lake[i] as usize] {
            cand.push((8, 0.75, 0.6));
        }
        let (mut best_r, mut best_v, mut mask) = (-1i8, 0f64, 0u16);
        for &(r, v, thr) in &cand {
            if v > thr {
                let rv = (v - thr) / (1.0 - thr);
                mask |= 1 << r;
                if rv > best_v {
                    best_v = rv;
                    best_r = r as i8;
                }
            }
        }
        res[i] = best_r;
        rich[i] = best_v as f32;
        deposits[i] = mask;
    }

    // --- regions: seats on good land, borders on ridges and rivers ---
    let mut pop = vec![0f32; n];
    for i in 0..n {
        if h[i] > 0.0 && lake[i] < 0 {
            pop[i] = ((fert[i] as f64).dpow(1.3) * (1.0 + if river[i] > 0 { 0.8 } else { 0.0 } + if coast8[i] { 0.4 } else { 0.0 }) + 0.02) as f32;
        }
    }
    let land_idx: Vec<u32> = (0..n).filter(|&i| h[i] > 0.0 && lake[i] < 0 && !salt_flat[i]).map(|i| i as u32).collect();
    // Seats stand only on land masses big enough to hold half a region; smaller islands fall to
    // the nearest seat across the water.
    let seat_land: Vec<u32> = {
        let mut mass = vec![u32::MAX; n];
        let mut sizes: Vec<usize> = vec![];
        let is_land = |i: usize| h[i] > 0.0 && lake[i] < 0 && !salt_flat[i];
        for &s0 in &land_idx {
            let s0 = s0 as usize;
            if mass[s0] != u32::MAX {
                continue;
            }
            let id = sizes.len() as u32;
            let (mut stack, mut size) = (vec![s0], 0usize);
            mass[s0] = id;
            while let Some(i) = stack.pop() {
                size += 1;
                for d in 0..4 {
                    let j = nb[8 * i + d] as usize;
                    if is_land(j) && mass[j] == u32::MAX {
                        mass[j] = id;
                        stack.push(j);
                    }
                }
            }
            sizes.push(size);
        }
        let need = land_idx.len() / (2 * n_regions.max(1));
        let big: Vec<u32> = land_idx.iter().cloned().filter(|&i| sizes[mass[i as usize] as usize] >= need).collect();
        if big.is_empty() { land_idx.clone() } else { big }
    };
    let mut region = vec![-1i32; n];
    let mut seeds: Vec<usize> = vec![];
    let mut mind = vec![9f32; n];
    // seats keep apart by most of the distance between them if the land were shared evenly
    // (a region's share of the land, as a patch of the unit sphere, and its width)
    let spacing = 0.75 * (4.0 * PI * seat_land.len() as f64 / n as f64 / n_regions.max(1) as f64).sqrt();
    for r in 0..n_regions {
        if seat_land.is_empty() {
            break;
        }
        let (mut best, mut bs) = (0usize, -1f64);
        for _ in 0..900 {
            let i = seat_land[(rng.f64() * seat_land.len() as f64) as usize] as usize;
            let sc = (if r == 0 { 1.0 } else { (mind[i] as f64 / spacing).min(1.0) }) * (0.25 + pop[i] as f64);
            if sc > bs {
                bs = sc;
                best = i;
            }
        }
        seeds.push(best);
        for &i in &seat_land {
            let c = chord(i as usize, best) as f32;
            if c < mind[i as usize] {
                mind[i as usize] = c;
            }
        }
    }
    let mut rcost = vec![1e9f64; n];
    for (r, &s) in seeds.iter().enumerate() {
        rcost[s] = 0.0;
        heap.push(0.0, (r * n + s) as u64);
    }
    while !heap.is_empty() {
        let kv = heap.pop() as usize;
        let c = heap.top;
        let (r, i) = (kv / n, kv % n);
        if region[i] >= 0 {
            continue;
        }
        region[i] = r as i32;
        for d in 0..8 {
            let j = nb[8 * i + d] as usize;
            if region[j] >= 0 {
                continue;
            }
            let wet = h[j] <= 0.0 || lake[j] >= 0;
            let rough = vn(p[3 * j] * 30.0, p[3 * j + 1] * 30.0, p[3 * j + 2] * 30.0, s32.wrapping_add(71));
            let step = chord(i, j) * rkm * (1.0 + slope[j] as f64 / 4.0 + if river[j] >= 2 { 1.5 } else { 0.0 } + if wet { 14.0 } else { 0.0 } + 2.5 * rough);
            let nc = c + step;
            if nc < rcost[j] {
                rcost[j] = nc;
                heap.push(nc, (r * n + j) as u64);
            }
        }
    }
    for i in 0..n {
        if h[i] <= 0.0 || lake[i] >= 0 {
            region[i] = -1;
        }
    }
    // ruins of the old world: where the old cities stood (coasts, rivers, mild climates)
    let mut ruins = vec![0f32; n];
    for i in 0..n {
        if h[i] > 0.0 {
            let v = vn(p[3 * i] * 40.0, p[3 * i + 1] * 40.0, p[3 * i + 2] * 40.0, s32.wrapping_add(91));
            ruins[i] = (pop[i] as f64 * (0.6 + if coast8[i] { 0.5 } else { 0.0 }) * smooth(-2.0, 12.0, tmean[i] as f64) * (v - 0.45) * 2.0).max(0.0) as f32;
        }
    }
    // minerals, for generator 1's field: the richest ore, metal, coal or stone here
    let mut minerals = vec![0f32; n];
    for i in 0..n {
        if h[i] > 0.0 && matches!(res[i], 0 | 1 | 2 | 5) {
            minerals[i] = rich[i];
        }
    }

    // --- region summaries, in generator 1's units ---
    let nr = seeds.len();
    let coast4 = |i: usize| h[i] > 0.0 && (0..4).any(|d| h[nb[8 * i + d] as usize] <= 0.0);
    let mut sums = vec![[0f64; 6]; nr];
    let mut people = vec![0f64; nr];
    let mut nbrs: Vec<Vec<usize>> = vec![vec![]; nr];
    for i in 0..n {
        let r = region[i];
        if r < 0 {
            continue;
        }
        let r = r as usize;
        let a = area[i] as f64;
        let s = &mut sums[r];
        s[0] += a;
        s[1] += fert[i] as f64 * a;
        s[2] += minerals[i] as f64 * a;
        s[3] += ruins[i] as f64 * a;
        if river[i] >= 1 {
            s[4] += a;
        }
        if coast4(i) {
            s[5] += a;
        }
        people[r] += pop[i] as f64 * a;
        for d in 0..4 {
            let o = region[nb[8 * i + d] as usize];
            if o >= 0 && o as usize != r && !nbrs[r].contains(&(o as usize)) {
                nbrs[r].push(o as usize);
            }
        }
    }
    let mut regions: Vec<RegionGeo> = (0..nr)
        .map(|r| {
            let s = sums[r];
            RegionGeo {
                id: r,
                name: String::new(),
                tiles: (s[0] * K_TILES + 0.5).floor() as usize,
                fertility: s[1] * K_FERT * if gen >= 4 { K3_FERT * K4_FERT } else if gen >= 3 { K3_FERT } else { 1.0 } * if gen >= 6 { K6_FERT } else { 1.0 },
                minerals: s[2] * K_MIN * if gen >= 4 { K4_MIN } else { 1.0 } * if gen >= 6 { K6_MIN } else { 1.0 },
                ruins: s[3] * K_RUINS * if gen >= 4 { K3_RUINS * K4_RUINS } else if gen >= 3 { K3_RUINS } else { 1.0 } * if gen >= 6 { K6_RUINS } else { 1.0 },
                river_tiles: (s[4] * K_RIVER + 0.5).floor() as usize,
                coast_tiles: (s[5] * K_COAST + 0.5).floor() as usize,
                capital: (seeds[r] % w, seeds[r] / w),
                neighbours: nbrs[r].clone(),
                sea_links: vec![],
                culture: 0,
            }
        })
        .collect();
    // sea links between coastal regions whose seats lie within a sea voyage
    for a in 0..nr {
        for c in (a + 1)..nr {
            if regions[a].coast_tiles == 0 || regions[c].coast_tiles == 0 || regions[a].neighbours.contains(&c) {
                continue;
            }
            if chord(seeds[a], seeds[c]) * rkm < SEA_KM {
                regions[a].sea_links.push(c);
                regions[c].sea_links.push(a);
            }
        }
    }

    // --- cultures: a few hearths, spread over land borders, so neighbours sound related ---
    // (generator 4's world is larger, and has as many peoples to the same ground)
    let k = if gen >= 4 { ((4 + rng.usize(3)) * nr + 18) / 36 } else { 4 + rng.usize(3) }.min(nr.max(1));
    let mut hearths = vec![rng.usize(nr.max(1))];
    while hearths.len() < k {
        let far = (0..nr)
            .max_by(|&x, &y| {
                let dist = |r: usize| hearths.iter().map(|&hh| chord(seeds[r], seeds[hh])).fold(f64::MAX, f64::min);
                dist(x).total_cmp(&dist(y))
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
    let mut frontier: Vec<usize> = vec![];
    for (c, &hh) in hearths.iter().enumerate() {
        owner[hh] = c;
        frontier.push(hh);
    }
    while !frontier.is_empty() {
        let pick = rng.usize(frontier.len());
        let r = frontier.swap_remove(pick);
        let open: Vec<usize> = regions[r].neighbours.iter().cloned().filter(|&o| owner[o] == usize::MAX).collect();
        for o in open {
            owner[o] = owner[r];
            frontier.push(o);
        }
    }
    for r in 0..nr {
        let c = if owner[r] == usize::MAX { r % k } else { owner[r] };
        regions[r].culture = c;
        regions[r].name = cultures[c].place(&mut rng);
    }

    // --- the checks: a world that fails is made again from the next seed ---
    let ok = {
        let land_tiles = land_idx.len() as f64 / n as f64;
        let mean_people = people.iter().sum::<f64>() / nr.max(1) as f64;
        let enough_regions = nr == n_regions;
        // every region holds land enough and some people: an eighth of the mean land (generator
        // 1's smallest region in twenty seeds held 0.12 of its mean) and a twentieth of the people
        let mean_tiles = regions.iter().map(|g| g.tiles as f64).sum::<f64>() / nr.max(1) as f64;
        let fair = regions.iter().zip(people.iter()).all(|(g, &pp)| g.tiles as f64 >= 0.125 * mean_tiles && pp >= 0.05 * mean_people);
        // at least one river on every continent (a land mass of 2% of the land or more), and a lake somewhere
        let rivers_ok = continents_have_rivers(&h, &lake, &river, &nb, n);
        let lakes_ok = !lake_cells.is_empty();
        (0.22..=0.36).contains(&land_tiles) && enough_regions && fair && rivers_ok && lakes_ok
    };

    let biome_old: Vec<Biome> = biome.iter().map(|&bi| BIOMES[bi as usize].1).collect();
    let temp: Vec<f32> = tmean.iter().map(|&t| ((t as f64 + 25.0) / 55.0).clamp(0.0, 1.0) as f32).collect();
    let rain01: Vec<f32> = rain.iter().map(|&r| (r as f64 / 2000.0).min(1.0) as f32).collect();
    let ground = Ground {
        biome,
        rock,
        river: river.clone(),
        rdir,
        water,
        lake,
        lake_salt,
        deposits,
        res,
        rich,
        plate: plate.iter().map(|&x| x as u8).collect(),
        setting,
        tmean,
        tcold,
        twarm,
        rain_mm: rain,
        pet,
        aquifer,
        lat: lat.iter().map(|&x| x as f32).collect(),
        area,
        tries,
    };
    let world = World {
        seed,
        w,
        h: hgt,
        gen,
        elev: h,
        sea: 0.0,
        temp,
        rain: rain01,
        flow: acc,
        river: river.iter().map(|&r| r >= 1).collect(),
        biome: biome_old,
        fert,
        minerals,
        ruins,
        region,
        regions,
        cultures,
        ground: Some(Box::new(ground)),
    };
    (world, ok)
}

/// Every continent (a connected land mass of 2% of the land or more) has a river.
fn continents_have_rivers(h: &[f32], lake: &[i32], river: &[u8], nb: &[u32], n: usize) -> bool {
    let land = |i: usize| h[i] > 0.0 && lake[i] < 0;
    let total = (0..n).filter(|&i| land(i)).count();
    let mut mass = vec![-1i32; n];
    let mut id = 0;
    for s in 0..n {
        if !land(s) || mass[s] >= 0 {
            continue;
        }
        let mut stack = vec![s];
        mass[s] = id;
        let (mut size, mut has_river) = (0usize, false);
        while let Some(i) = stack.pop() {
            size += 1;
            has_river |= river[i] >= 1;
            for d in 0..4 {
                let j = nb[8 * i + d] as usize;
                if land(j) && mass[j] < 0 {
                    mass[j] = id;
                    stack.push(j);
                }
            }
        }
        if size as f64 >= 0.02 * total as f64 && !has_river {
            return false;
        }
        id += 1;
    }
    true
}

// Generator 2's tiles in generator 1's units (item 396: nothing in the balance moves until slice
// 3). Each is the ratio of generator 1's mean per region (24 regions, seeds 1 to 20) to generator
// 2's (36 regions, same seeds), measured by `cargo run --release --example groundcal`.
const K_TILES: f64 = 0.22432;
const K_FERT: f64 = 0.33160;
const K_MIN: f64 = 1.39783;
const K_RUINS: f64 = 0.98058;
const K_RIVER: f64 = 0.22396;
const K_COAST: f64 = 0.15802;
/// Generator 3's own corrections on top (its gentler rain makes more ground fertile and leaves
/// more old works standing): `GEN=3 cargo run --release --example groundcal`, seeds 1 to 20.
const K3_FERT: f64 = 0.90647;
const K3_RUINS: f64 = 0.90454;
/// Generator 4's on top of those (its land lies higher and further from the sea, so less of it
/// is fertile and fewer old works stand): `GEN=4 cargo run --release --example groundcal`, seeds 1
/// to 20. Its coasts are left as they fall: a chunkier continent has more regions inland, and that
/// is the change asked for.
const K4_FERT: f64 = 1.10809;
const K4_MIN: f64 = 0.96664;
const K4_RUINS: f64 = 1.14019;
// Generator 6 (item 768): rougher land with more of it wet and old, so a region came out 6%
// more fertile, 4% richer in ore and 8% richer in ruins than generator 5's. These hold the mean
// region where generator 5 left it (seeds 1 to 20, `GEN=6 cargo run --release --example groundcal`).
const K6_FERT: f64 = 0.94577;
const K6_MIN: f64 = 0.96493;
const K6_RUINS: f64 = 0.92382;
/// Generator 3's rain: the power of its ratio to the median land rain, below the median and
/// above it (1 keeps generator 2's). The wet side was the wider by far.
pub const RAIN_SPREAD: [f64; 2] = [0.75, 0.5];
/// Where generator 3's wettest rain bends toward its ceiling (it never passes 1.1 times this).
pub const RAIN_BEND: f64 = 6000.0;
/// Generator 4's continental cores: how unequal their sizes (the power on a uniform draw), how
/// far one may be drawn out (up to 1.9 to 1), how far their edges wander, and how much of the
/// sphere their caps cover together (the sum of their reaches squared, in radians).
const CORE_TAIL: f64 = 1.6;
const CORE_STRETCH: f64 = 0.9;
const CORE_WARP: f64 = 0.4;
const CORE_AREA: f64 = 1.7;
/// How deep a rift inside a continent cuts under generator 4 (generator 3: 0.3, a seaway).
const RIFT_4: f64 = 0.04;
/// Seats of two coastal regions within this many km have a sea link: generator 1's 2.66 sea
/// links a region, on the same seeds.
const SEA_KM: f64 = 4170.0;

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn angles_match_the_library_closely() {
        for k in -20..=20 {
            let x = k as f64 * 0.37;
            assert!((atan(x) - x.atan()).abs() < 1e-14, "atan {x}");
            let s = (k as f64 / 20.0).clamp(-1.0, 1.0);
            assert!((asin(s) - s.asin()).abs() < 1e-12, "asin {s}");
        }
        assert!((atan2(-1.0, -1.0) - (-1.0f64).atan2(-1.0)).abs() < 1e-14);
    }

    #[test]
    fn seams_meet() {
        let (w, h) = (16, rows(16));
        let nb = neighbours(w, h);
        // walking north off the top and back south returns home
        for x in 0..w {
            let up = nb[8 * x] as usize;
            assert_eq!(nb[8 * up] as usize, x, "over the top at {x}");
            let i = (h - 1) * w + x;
            let down = nb[8 * i + 2] as usize;
            assert_eq!(nb[8 * down + 2] as usize, i, "over the bottom at {x}");
        }
    }

    /// The design measured 98 tiles in 100 within 36% of each other's area at 512 wide; a tile's
    /// area is read from its east and south neighbours, so the bottom row (whose south is across
    /// the seam) is left out.
    #[test]
    fn tiles_hold_near_equal_shares() {
        let w = WIDTH;
        let h = rows(w);
        let nb = neighbours(w, h);
        let mut p = vec![[0.0; 3]; w * h];
        for y in 0..h {
            for x in 0..w {
                p[y * w + x] = to_sphere((x as f64 + 0.5) / w as f64 * 2.0, (y as f64 + 0.5) / h as f64 * HT);
            }
        }
        let mut a: Vec<f64> = (0..w * (h - 1))
            .map(|i| {
                let (e, s) = (nb[8 * i + 1] as usize, nb[8 * i + 2] as usize);
                let u = [p[e][0] - p[i][0], p[e][1] - p[i][1], p[e][2] - p[i][2]];
                let v = [p[s][0] - p[i][0], p[s][1] - p[i][1], p[s][2] - p[i][2]];
                let c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
                (c[0] * c[0] + c[1] * c[1] + c[2] * c[2]).sqrt()
            })
            .collect();
        a.sort_by(|x, y| x.total_cmp(y));
        let ratio = a[a.len() * 99 / 100] / a[a.len() / 100];
        assert!(ratio < 1.4, "p99/p1 area {ratio}");
    }
}
