//! Weather (M8 slice 4, item 75).
//!
//! Thesis (the ground prototype): weather as drifting clouds, for atmosphere. Counter (Raven,
//! 4 Dec: motion follows change; "uninteresting things shouldn't draw attention to themselves"):
//! a cloud that does nothing is decoration that draws the eye, and the engine's own weather until
//! now was a dice roll (one year in forty a region's whole output fell by 28%, "drought or
//! blight") with no place, no season and no cause a player could see. Synthesis (gate A's design):
//! every system is an engine event, made from the world's seed and the week so a save replays it
//! exactly, formed where the climate allows and carried on the same winds that made the rain, so
//! it crosses the map's seams as if they were not there. Each touches the harvests, the stores and
//! the roads of the regions it crosses. Five kinds move: cyclones off warm seas, fronts in the
//! westerlies, storm cells in the wet tropics, dust off the deserts, blizzards over cold land.
//! Two build over a season and do not move: droughts, which pale the ground, and floods, which
//! widen the rivers. They take the dice roll's place; a world without a ground (generator 1, which
//! old saves replay on) has nowhere to put weather and keeps the roll.
//!
//! Every figure acts on things (the grain reaped, what lies in store, how open a road or a sea
//! lane is), never on moods (rule 289): hunger, prices and unrest follow from those as they do
//! from any short harvest.
//!
//! Nothing here is kept in a save. A week's weather is worked out from the seed, the world and
//! the week alone (the systems that formed in the weeks before it, carried day by day on the
//! winds), so a game replayed from its orders meets the same storms on the same days.

use crate::det::Det;
use crate::goods::HARVEST;
use crate::ground::{asin, smooth, tile_point, vn, R_KM};
use crate::rng::Rng;
use crate::world::World;

pub const CYCLONE: usize = 0;
pub const FRONT: usize = 1;
pub const STORMS: usize = 2;
pub const DUST: usize = 3;
pub const BLIZZARD: usize = 4;
pub const DROUGHT: usize = 5;
pub const FLOOD: usize = 6;
/// The kinds that move, and every cause a harvest can be lost to.
pub const MOVING: usize = 5;
pub const CAUSES: usize = 7;
pub const NAMES: [&str; CAUSES] = ["cyclone", "front", "storm cells", "dust", "blizzard", "drought", "flood"];

/// How a kind of system forms, lives and travels.
pub struct Kind {
    /// Systems formed a week in each half of the world, at the height of their season.
    pub rate: f64,
    /// Days it lives, fewest and most.
    pub life: (u32, u32),
    /// How far it goes in a day on a wind of strength 1, in km.
    pub km_day: f64,
    /// How far from its middle it reaches, in km.
    pub reach_km: f64,
    /// How readily it forms in each month of its half's year (the north's months: in the south
    /// the year turns six months on, as the harvest does in `land.rs`).
    pub season: [f64; 12],
}

/// The table gate A approved (where each forms is in `forms`). Speeds and sizes are the Earth's
/// own, roughly: a cyclone crawls at about 15 km an hour, a front runs at 25 to 30, a storm cell
/// hardly moves. How many form is set so a region in a front's belt sees one most weeks and a
/// coast in a cyclone's belt one or two a year, as the Earth's do.
pub const KINDS: [Kind; MOVING] = [
    // off warm seas, from the height of summer into the autumn
    Kind { rate: 0.5, life: (8, 16), km_day: 360.0, reach_km: 550.0, season: [0.0, 0.0, 0.0, 0.0, 0.1, 0.4, 0.7, 1.0, 1.0, 0.8, 0.3, 0.05] },
    // in the westerlies all year, most in the cold half
    Kind { rate: 2.0, life: (4, 9), km_day: 650.0, reach_km: 1500.0, season: [1.0, 1.0, 0.9, 0.8, 0.6, 0.5, 0.5, 0.6, 0.8, 1.0, 1.0, 1.0] },
    // the wet tropics, all year
    Kind { rate: 1.5, life: (2, 5), km_day: 120.0, reach_km: 260.0, season: [1.0; 12] },
    // off the deserts in the dry, hot months
    Kind { rate: 0.4, life: (3, 7), km_day: 400.0, reach_km: 480.0, season: [0.3, 0.4, 0.7, 1.0, 1.0, 0.9, 0.8, 0.6, 0.4, 0.3, 0.3, 0.3] },
    // over cold land in winter
    Kind { rate: 0.8, life: (3, 7), km_day: 350.0, reach_km: 560.0, season: [1.0, 1.0, 0.7, 0.2, 0.0, 0.0, 0.0, 0.0, 0.0, 0.2, 0.7, 1.0] },
];

/// Droughts and floods a year in each half of the world, on average (some years none, some
/// several), how far each reaches and how deep it cuts at its worst. Thesis: the old roll took
/// 28% of everything a region made, one year in forty. Counter: a failed rain takes the harvest,
/// not the forge's iron, and it fails over a country, not a province. Synthesis: a drought is a
/// patch of the world a thousand km or so across whose growing months go dry, worst at the
/// reaping; a flood is the rivers of a smaller patch running over their banks in the thaw and the
/// summer rains. Each costs only grain (and a flood the grain in store by the river).
pub const DROUGHTS: f64 = 1.0;
pub const FLOODS: f64 = 0.8;
pub const DROUGHT_KM: (f64, f64) = (700.0, 1500.0);
pub const DROUGHT_DEPTH: (f64, f64) = (0.25, 0.6);
pub const FLOOD_KM: (f64, f64) = (300.0, 800.0);
pub const FLOOD_DEPTH: (f64, f64) = (0.2, 0.5);
/// How a drought builds through its half's year: nothing until the spring, then worse each month
/// to the reaping.
pub const DROUGHT_RAMP: [f64; 12] = [0.0, 0.0, 0.0, 0.0, 0.25, 0.5, 0.75, 1.0, 1.0, 1.0, 0.0, 0.0];
/// When the rivers run high: the thaw and the summer rains.
pub const FLOOD_SHAPE: [f64; 12] = [0.0, 0.0, 0.0, 0.0, 0.6, 1.0, 1.0, 0.5, 0.0, 0.0, 0.0, 0.0];

/// What each system does where it lies over all of a region's fields for a whole week, at full
/// strength. A part of the fields for a part of the week does that share of it.
/// A cyclone: the week's harvest on the coast, the grain and goods in store by the water, the
/// sea lanes shut and the roads half so.
pub const CYCLONE_GRAIN: f64 = 0.7;
pub const CYCLONE_STORE: [f64; 3] = [0.15, 0.10, 0.10];
pub const CYCLONE_LANES: f64 = 0.9;
pub const CYCLONE_ROADS: f64 = 0.4;
/// A front: rain in the growing months (a gain), a bad week's rain at the reaping rots the grain
/// in the field, and at other times flattens it; the roads turn to mud.
pub const FRONT_RAIN: f64 = 0.05;
pub const FRONT_RUIN: f64 = 0.6;
pub const FRONT_LODGE: f64 = 0.15;
pub const FRONT_ROADS: f64 = 0.15;
/// How hard a front must hit to be a bad week (severity runs 0.4 to 1, and about one front in six
/// passes this).
pub const FRONT_BAD: f64 = 0.8;
/// Storm cells: brief, heavy rain.
pub const STORMS_GRAIN: f64 = 0.1;
pub const STORMS_ROADS: f64 = 0.3;
/// Dust: grazing and standing grain buried and thinned.
pub const DUST_GRAIN: f64 = 0.35;
/// A blizzard: the roads shut, and what is in store eaten and burned while nothing can come.
pub const BLIZZARD_ROADS: f64 = 0.85;
pub const BLIZZARD_STORE: [f64; 3] = [0.06, 0.12, 0.0];
/// A flood: the roads washed out, the grain in store by the river spoiled.
pub const FLOOD_ROADS: f64 = 0.5;
pub const FLOOD_STORE: f64 = 0.03;
/// The share of a year's grain one cause must take from a region in its year before the chronicle
/// records it.
pub const NEWS_AT: f64 = 0.05;
/// Points of each region's ground the weather is read at.
const POINTS: usize = 48;

/// A region's ground, as the weather sees it: points spread over its land, each weighted by the
/// fields it stands for.
#[derive(Clone, Debug, Default)]
struct Patch {
    mid: [f64; 3],
    /// The angle from `mid` to the farthest point, in radians.
    spread: f64,
    pts: Vec<[f64; 3]>,
    /// The fields each point stands for; the same on the coast (a cyclone comes ashore and spends
    /// itself, so inland fields count a quarter); the same by rivers and in wetlands (a flood).
    farm: Vec<f64>,
    coast: Vec<f64>,
    wet: Vec<f64>,
    /// The sums of each weighting, and for each moving kind the cosine of its reach plus this
    /// patch's spread (nearer than that, a system may touch the patch).
    sums: [f64; 4],
    near: [f64; MOVING],
    /// The seat, where the region's roads meet, and which points lie on the shore (unweighted:
    /// the quays are where the sea lanes start, whatever the fields behind them).
    seat: [f64; 3],
    shore: Vec<f64>,
}

/// What the weather of one world needs, worked out once from its ground.
#[derive(Clone, Debug, Default)]
pub struct Climate {
    seed: u64,
    /// The seed the generator made the winds with.
    s32: u32,
    w: usize,
    h: usize,
    /// The tiles where each kind forms (and where droughts and floods centre), in the north and in
    /// the south.
    born: Vec<[Vec<u32>; 2]>,
    patch: Vec<Patch>,
    /// The cosine of each moving kind's reach.
    reach: [f64; MOVING],
    /// The sphere's radius in km (generator 4's is larger), and how many times generator 2's
    /// surface it has: as many storms form on each part of it, so a larger world has more.
    pub rk: f64,
    more: f64,
}

/// Whether a tile is open sea (not a lake, not sea ice).
fn sea(b: u8) -> bool {
    b == 0 || b == 1
}

impl Climate {
    /// The climate of a world. Empty (no weather) for a world without a ground, and, native only,
    /// with `STRATA_WEATHER=off` (to measure what the weather does).
    pub fn new(w: &World) -> Climate {
        let off = std::env::var("STRATA_WEATHER").map_or(false, |v| v == "off");
        let Some(g) = w.ground.as_ref().filter(|_| !off) else { return Climate::default() };
        let n = w.w * w.h;
        let rk = crate::ground::r_km(w.gen);
        let deg = 180.0 / std::f64::consts::PI;
        let mut born: Vec<[Vec<u32>; 2]> = (0..CAUSES).map(|_| [Vec::new(), Vec::new()]).collect();
        for i in 0..n {
            let lat = g.lat[i] as f64 * deg;
            let (al, h) = (lat.abs(), if lat < 0.0 { 1 } else { 0 });
            let land = w.region[i] >= 0;
            let b = g.biome[i];
            let forms = [
                sea(b) && g.tmean[i] > 24.0 && al > 7.0 && al < 22.0,
                al > 38.0 && al < 62.0,
                al < 12.0 && g.rain_mm[i] > 1400.0,
                land && (b == 12 || b == 13 || b == 20),
                land && al > 52.0 && g.tcold[i] < -12.0,
                // a drought centres where the rain is enough to farm by but not to spare
                land && g.rain_mm[i] > 250.0 && g.rain_mm[i] < 1500.0 && !matches!(b, 5 | 12 | 13 | 20),
                land && g.river[i] >= 2,
            ];
            for (k, f) in forms.iter().enumerate() {
                if *f {
                    born[k][h].push(i as u32);
                }
            }
        }
        // each region's land, a point for every so many of its tiles
        let nr = w.regions.len();
        let mut tiles: Vec<Vec<u32>> = vec![Vec::new(); nr];
        for i in 0..n {
            if w.region[i] >= 0 {
                tiles[w.region[i] as usize].push(i as u32);
            }
        }
        let nb = crate::ground::neighbours(w.w, w.h);
        let patch = tiles
            .iter()
            .enumerate()
            .map(|(r, ts)| {
                let k = ts.len().min(POINTS);
                let mut p = Patch::default();
                let (sx, sy) = w.regions[r].capital;
                p.seat = tile_point(w.w, w.h, sx.min(w.w - 1), sy.min(w.h - 1));
                for j in 0..k {
                    let i = ts[j * ts.len() / k] as usize;
                    let q = tile_point(w.w, w.h, i % w.w, i / w.w);
                    let fields = g.area[i] as f64 * (w.fert[i] as f64 + 0.05);
                    let shore = (0..8).any(|d| sea(g.biome[nb[8 * i + d] as usize]));
                    let wet = g.river[i] >= 1 || matches!(g.biome[i], 17 | 18) || g.lake[i] >= 0;
                    p.pts.push(q);
                    p.farm.push(fields);
                    p.coast.push(fields * if shore { 1.0 } else { 0.25 });
                    p.wet.push(fields * if wet { 1.0 } else { 0.25 });
                    p.shore.push(if shore { 1.0 } else { 0.0 });
                }
                let mut m = [0.0; 3];
                for q in &p.pts {
                    for a in 0..3 {
                        m[a] += q[a];
                    }
                }
                let l = (m[0] * m[0] + m[1] * m[1] + m[2] * m[2]).sqrt();
                p.mid = if l > 0.0 { [m[0] / l, m[1] / l, m[2] / l] } else { [1.0, 0.0, 0.0] };
                let least = p.pts.iter().chain(std::iter::once(&p.seat)).map(|q| dot(*q, p.mid)).fold(1.0f64, f64::min);
                p.spread = angle(least);
                p.sums = [p.farm.iter().sum(), p.coast.iter().sum(), p.wet.iter().sum(), p.shore.iter().sum()];
                p.near = std::array::from_fn(|k| (KINDS[k].reach_km / rk + p.spread).min(std::f64::consts::PI).dcos());
                p
            })
            .collect();
        let reach = std::array::from_fn(|k| (KINDS[k].reach_km / rk).dcos());
        let more = (rk / R_KM) * (rk / R_KM);
        Climate { seed: w.seed, s32: (w.seed as u32).wrapping_add(g.tries.wrapping_mul(7919)), w: w.w, h: w.h, born, patch, reach, rk, more }
    }

    /// Whether this world has weather.
    pub fn on(&self) -> bool {
        !self.patch.is_empty()
    }

    fn point(&self, t: u32) -> [f64; 3] {
        let t = t as usize;
        tile_point(self.w, self.h, t % self.w, t / self.w)
    }
}

fn dot(a: [f64; 3], b: [f64; 3]) -> f64 {
    a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
}

/// The angle whose cosine is `c`, in radians.
fn angle(c: f64) -> f64 {
    std::f64::consts::FRAC_PI_2 - asin(c)
}

/// East and north at a point (the first axis is the pole, as the generator measures latitude).
pub fn axes(p: [f64; 3]) -> ([f64; 3], [f64; 3]) {
    let (px, py, pz) = (p[0], p[1], p[2]);
    let cl = (py * py + pz * pz).sqrt();
    let cl = if cl == 0.0 { 1e-6 } else { cl };
    let e = [0.0, -pz / cl, py / cl];
    (e, [py * e[2] - pz * e[1], pz * e[0] - px * e[2], px * e[1] - py * e[0]])
}

/// A day's travel. The wind is the generator's (`ground.rs`, the climate): trade winds,
/// westerlies and polar easterlies, blended where the belts meet, with the same noise, so a
/// system goes where the rain went. A cyclone is steered more than blown: it drifts west and
/// poleward in the trade winds, then the westerlies take it and it curves away east.
pub fn travel(p: [f64; 3], kind: usize, s32: u32, rk: f64) -> [f64; 3] {
    let (e, n) = axes(p);
    let al = asin(p[0]).abs() * 180.0 / std::f64::consts::PI;
    let sg = if p[0] < 0.0 { -1.0 } else { 1.0 };
    let a1 = smooth(24.0, 36.0, al);
    let a2 = smooth(55.0, 66.0, al);
    let mut u = -1.0 + 2.1 * a1 - 1.8 * a2;
    let mut v = sg * (-0.45 + 0.75 * a1 - 0.55 * a2);
    let wv = vn(p[0] * 3.0, p[1] * 3.0, p[2] * 3.0, s32.wrapping_add(41)) - 0.5;
    u += wv * 0.5;
    v += wv * 0.4;
    if kind == CYCLONE {
        let pole = if al < 26.0 { 0.55 } else { 0.2 };
        u *= 0.8;
        v = 0.8 * v + sg * pole;
    }
    let d = KINDS[kind].km_day / rk;
    let q = [p[0] + (u * e[0] + v * n[0]) * d, p[1] + (u * e[1] + v * n[1]) * d, p[2] + (u * e[2] + v * n[2]) * d];
    let l = (q[0] * q[0] + q[1] * q[1] + q[2] * q[2]).sqrt();
    [q[0] / l, q[1] / l, q[2] / l]
}

/// The first day of week `w` (counted from year 0's first day) and how many days it has: weeks
/// begin on the 1st, 8th, 15th and 22nd, and the last takes the month's end, as the markets do.
pub fn week_days(w: i64) -> (i64, u32) {
    let (mm, k) = (w.div_euclid(4), w.rem_euclid(4));
    (mm * 30 + 7 * k, if k == 3 { 9 } else { 7 })
}

/// The week a day falls in.
pub fn week_of(year: i32, m: usize, d: usize) -> i64 {
    (year as i64 * 12 + m as i64) * 4 + (d / 7).min(3) as i64
}

fn poisson(rng: &mut Rng, mean: f64) -> usize {
    if mean <= 0.0 {
        return 0;
    }
    let lim = (-mean).dexp();
    let (mut p, mut k) = (rng.f64(), 0);
    while p > lim && k < 20 {
        p *= rng.f64();
        k += 1;
    }
    k
}

/// A system over the world this week.
#[derive(Clone, Debug)]
pub struct System {
    pub kind: usize,
    /// The day it formed and the days it lives.
    pub born: i64,
    pub life: u32,
    /// How hard it hits, 0.4 to 1.
    pub sev: f64,
    /// 1 in the north, -1 in the south: which way a cyclone turns.
    pub spin: i8,
    /// A number for the page to draw its pattern by.
    pub seed: u32,
    /// Where it stands at the start of each day of the week, and at the week's end.
    pub track: Vec<[f64; 3]>,
}

impl System {
    pub fn alive(&self, day: i64) -> bool {
        day >= self.born && day < self.born + self.life as i64
    }
}

/// A drought or a flood, for the season it belongs to.
#[derive(Clone, Debug)]
pub struct Spell {
    pub kind: usize,
    pub at: [f64; 3],
    /// How far it reaches (radians) and how deep it cuts at its worst.
    pub reach: f64,
    pub depth: f64,
    pub south: bool,
    /// How far it has built this week, 0 to 1.
    pub now: f64,
}

/// The systems formed in week `w`: kind, day, life, severity, turn, pattern, where.
fn formed(c: &Climate, w: i64) -> Vec<(usize, i64, u32, f64, i8, u32, u32)> {
    let (first, days) = week_days(w);
    let month = w.div_euclid(4).rem_euclid(12) as usize;
    let mut rng = Rng::new(c.seed ^ (w as u64).wrapping_mul(0xD6E8_FEB8_6659_FD93) ^ 0x5745_4154_4845);
    let mut out = Vec::new();
    for (k, kind) in KINDS.iter().enumerate() {
        for h in 0..2 {
            let n = poisson(&mut rng, kind.rate * c.more * kind.season[(month + 6 * h) % 12]);
            let cands = &c.born[k][h];
            if cands.is_empty() {
                continue;
            }
            for _ in 0..n {
                let t = cands[rng.usize(cands.len())];
                let day = first + rng.usize(days as usize) as i64;
                let life = kind.life.0 + rng.usize((kind.life.1 - kind.life.0 + 1) as usize) as u32;
                let u = rng.f64();
                let seed = rng.next_u64() as u32;
                out.push((k, day, life, 0.4 + 0.6 * u * u, if h == 0 { 1 } else { -1 }, seed, t));
            }
        }
    }
    out
}

/// The droughts and floods of one half of the world in one of its years.
fn spells(c: &Climate, year: i64, h: usize) -> Vec<Spell> {
    let mut rng = Rng::new(c.seed ^ (year as u64).wrapping_mul(0x9FB2_1C65_1E98_DF25) ^ (h as u64 + 1).wrapping_mul(0xC6A4_A793_5BD1_E995) ^ 0x5350_454C);
    let mut out = Vec::new();
    for (kind, mean, km, depth) in [(DROUGHT, DROUGHTS, DROUGHT_KM, DROUGHT_DEPTH), (FLOOD, FLOODS, FLOOD_KM, FLOOD_DEPTH)] {
        let n = poisson(&mut rng, mean * c.more);
        let cands = &c.born[kind][h];
        if cands.is_empty() {
            continue;
        }
        for _ in 0..n {
            let at = c.point(cands[rng.usize(cands.len())]);
            let reach = rng.range(km.0, km.1) / c.rk;
            out.push(Spell { kind, at, reach, depth: rng.range(depth.0, depth.1), south: h == 1, now: 0.0 });
        }
    }
    out
}

/// The share of a region's fields (by `wt`) under something, through the week: each point
/// counts for the days it lies within `reach` of where the thing stood that day. `near` skips a
/// region the thing never came close to.
/// (`cr`, `cn`: the cosines of the reach, and of the reach and the patch's spread; `alive`: a bit
/// for each of the `days` the thing is there; `all`: the sum of `wt`.)
fn cover(p: &Patch, wt: &[f64], all: f64, at: &[[f64; 3]], alive: u32, days: u32, cr: f64, cn: f64) -> f64 {
    let mut live = [0usize; 16];
    let mut nl = 0;
    for d in 0..days as usize {
        if alive & (1 << d) != 0 && dot(p.mid, at[d]) > cn {
            live[nl] = d;
            nl += 1;
        }
    }
    if nl == 0 || all <= 0.0 {
        return 0.0;
    }
    let mut hit = 0.0;
    for (j, q) in p.pts.iter().enumerate() {
        let n = live[..nl].iter().filter(|&&d| dot(*q, at[d]) > cr).count();
        hit += wt[j] * n as f64;
    }
    hit / (all * days as f64)
}

/// The weather of one week, and what it has done to each region this year.
#[derive(Clone, Debug, Default)]
pub struct Week {
    /// Which week (from year 0's first), its first day and how many days it has.
    pub at: i64,
    pub first: i64,
    pub days: u32,
    pub systems: Vec<System>,
    pub spells: Vec<Spell>,
    /// What each region reaps this week against a calm one (1).
    pub grain: Vec<f64>,
    /// How open each region's roads, and its sea lanes, are this week (1: as open as ever).
    pub roads: Vec<f64>,
    pub lanes: Vec<f64>,
    /// The share of what each region has in store lost this week: grain, fuel, everything else.
    pub spoil: Vec<[f64; 3]>,
    /// The harvest each region has lost so far in its year, by cause, as shares of a year's
    /// grain (gains not counted), and which year (its half's) that is.
    pub lost: Vec<[f64; CAUSES]>,
    pub year: Vec<i64>,
    /// What is left standing of each region's crop through its growing and reaping months, by
    /// what flattened or buried the rest (a cyclone, dust): 1 untouched.
    pub stand: Vec<[f64; CAUSES]>,
    /// What the chronicle should record this week: region, cause, the year's harvest lost to it.
    pub news: Vec<(usize, usize, f64)>,
}

impl Week {
    /// A region's harvest this week against a calm one; 1 where the weather has not been worked
    /// out (a world without a ground, or the year a new world opens with behind it).
    pub fn grain_at(&self, r: usize) -> f64 {
        self.grain.get(r).copied().unwrap_or(1.0)
    }

    /// How open the way between two regions is this week: by land, the worse of their roads; by
    /// sea, the worse of their lanes.
    pub fn way(&self, a: usize, b: usize, by_sea: bool) -> f64 {
        let v = if by_sea { &self.lanes } else { &self.roads };
        v.get(a).copied().unwrap_or(1.0).min(v.get(b).copied().unwrap_or(1.0))
    }

    /// Week `w`'s weather, from the climate alone; `prev` carries only what lasts past a week
    /// (each region's tally for its year, and its crop still standing). `south`: the regions
    /// whose year turns six months on.
    pub fn next(c: &Climate, w: i64, south: &[bool], prev: &Week) -> Week {
        let (first, days) = week_days(w);
        // The systems alive this week: formed in it or in the three before, still living. A
        // system alive this week that formed before it was alive on the last week's last day, so
        // when `prev` is the week before, its systems go on from where that week left them (the
        // same steps from the same point: the same track to the bit, `tests/weather.rs` checks);
        // otherwise each is carried from where it formed.
        let mut systems = Vec::new();
        let carry = prev.at == w - 1 && prev.first + prev.days as i64 == first && !prev.grain.is_empty();
        let end = first + days as i64;
        // (from where it stood on day `at`; before it forms, where it will form)
        let walk = |kind: usize, from: [f64; 3], mut at: i64| {
            let mut p = from;
            let mut track = Vec::with_capacity(days as usize + 1);
            for day in first..=end {
                while at < day {
                    p = travel(p, kind, c.s32, c.rk);
                    at += 1;
                }
                track.push(p);
            }
            track
        };
        if carry {
            for s in prev.systems.iter().filter(|s| s.born + s.life as i64 > first) {
                let track = walk(s.kind, *s.track.last().unwrap(), first);
                systems.push(System { track, ..s.clone() });
            }
        }
        for back in if carry { 0..1 } else { 0..4 } {
            for (kind, born, life, sev, spin, seed, t) in formed(c, w - back) {
                if born + life as i64 <= first || born >= end {
                    continue;
                }
                let track = walk(kind, c.point(t), born);
                systems.push(System { kind, born, life, sev, spin, seed, track });
            }
        }
        systems.sort_by_key(|s| (s.born, s.kind, s.seed));
        // the season's droughts and floods, in each half's own year
        let mut spells_now = Vec::new();
        for h in 0..2 {
            let lm = w.div_euclid(4) + 6 * h as i64;
            let (yr, m) = (lm.div_euclid(12), lm.rem_euclid(12) as usize);
            for mut s in spells(c, yr, h) {
                s.now = if s.kind == DROUGHT { DROUGHT_RAMP[m] } else { FLOOD_SHAPE[m] };
                spells_now.push(s);
            }
        }
        let spell_cos: Vec<f64> = spells_now.iter().map(|sp| sp.reach.dcos()).collect();
        let nr = c.patch.len();
        let mut wk = Week {
            at: w,
            first,
            days,
            grain: vec![1.0; nr],
            roads: vec![1.0; nr],
            lanes: vec![1.0; nr],
            spoil: vec![[0.0; 3]; nr],
            lost: prev.lost.clone(),
            year: prev.year.clone(),
            stand: prev.stand.clone(),
            ..Week::default()
        };
        wk.lost.resize(nr, [0.0; CAUSES]);
        wk.year.resize(nr, i64::MIN);
        wk.stand.resize(nr, [1.0; CAUSES]);
        for (r, p) in c.patch.iter().enumerate() {
            let s = south.get(r).copied().unwrap_or(false);
            let lm = w.div_euclid(4) + if s { 6 } else { 0 };
            let (yr, m) = (lm.div_euclid(12), lm.rem_euclid(12) as usize);
            if wk.year[r] != yr {
                wk.year[r] = yr;
                wk.lost[r] = [0.0; CAUSES];
            }
            // this week's share of the year's grain
            let share = HARVEST[m] / 48.0;
            let reaping = HARVEST[m] >= 1.5;
            let growing = (3..=7).contains(&m);
            // Thesis: a system takes the grain of the week it passes. Counter: a cyclone that
            // flattens the fields in the summer, or dust that buries them, takes the crop that
            // would have come in over the weeks to the reaping's end, not one week's: a coast's
            // whole harvest can go in a night. Synthesis: from the spring to the reaping's end
            // what they ruin stays ruined, and each week reaps only what still stands.
            let in_field = (4..=9).contains(&m);
            if !in_field {
                wk.stand[r] = [1.0; CAUSES];
            }
            let was = wk.lost[r];
            let take = |wk: &mut Week, cause: usize, loss: f64| {
                wk.grain[r] *= 1.0 - loss;
                wk.lost[r][cause] += share * loss.max(0.0);
            };
            for sy in &systems {
                let alive = (0..days).fold(0u32, |m, d| if sy.alive(first + d as i64) { m | 1 << d } else { m });
                let (wt, all) = if sy.kind == CYCLONE { (&p.coast, p.sums[1]) } else { (&p.farm, p.sums[0]) };
                let (cr, cn) = (c.reach[sy.kind], p.near[sy.kind]);
                let f = cover(p, wt, all, &sy.track, alive, days, cr, cn);
                // Thesis: the roads are shut as far as the storm lies over the region. Counter:
                // a region is a country a thousand km and more across, and a blizzard over half
                // of it for half a week then shuts its roads by a fifth, which is nothing; but
                // the roads out of a region run from its seat, and a seat snowed in is a region
                // cut off. Synthesis: the roads read the weather at the seat, the sea lanes along
                // the shore, the harvest over the fields.
                let at_seat = (0..days as usize).filter(|&d| alive & (1 << d) != 0 && dot(p.seat, sy.track[d]) > cr).count() as f64 / days as f64;
                if f < 0.005 && at_seat == 0.0 {
                    continue;
                }
                let x = f * sy.sev;
                match sy.kind {
                    CYCLONE => {
                        if in_field {
                            wk.stand[r][CYCLONE] *= 1.0 - CYCLONE_GRAIN * x;
                        } else {
                            take(&mut wk, CYCLONE, CYCLONE_GRAIN * x);
                        }
                        for g in 0..3 {
                            wk.spoil[r][g] += CYCLONE_STORE[g] * x;
                        }
                        let quays = cover(p, &p.shore, p.sums[3], &sy.track, alive, days, cr, cn);
                        wk.lanes[r] *= 1.0 - CYCLONE_LANES * quays;
                        wk.roads[r] *= 1.0 - CYCLONE_ROADS * at_seat;
                    }
                    FRONT => {
                        let loss = if sy.sev > FRONT_BAD { (if reaping { FRONT_RUIN } else { FRONT_LODGE }) * x } else if growing { -FRONT_RAIN * f } else { 0.0 };
                        take(&mut wk, FRONT, loss);
                        wk.roads[r] *= 1.0 - FRONT_ROADS * at_seat;
                    }
                    STORMS => {
                        take(&mut wk, STORMS, STORMS_GRAIN * x);
                        wk.roads[r] *= 1.0 - STORMS_ROADS * at_seat;
                    }
                    DUST if in_field => wk.stand[r][DUST] *= 1.0 - DUST_GRAIN * x,
                    DUST => take(&mut wk, DUST, DUST_GRAIN * x),
                    _ => {
                        // (the snow lies on the roads as long again after the storm has passed)
                        wk.roads[r] *= 1.0 - BLIZZARD_ROADS * (2.0 * at_seat).min(1.0) * sy.sev;
                        for g in 0..3 {
                            wk.spoil[r][g] += BLIZZARD_STORE[g] * x;
                        }
                    }
                }
            }
            for (sp, &cr) in spells_now.iter().zip(&spell_cos).filter(|(sp, _)| sp.south == s && sp.now > 0.0) {
                let (wt, all) = if sp.kind == FLOOD { (&p.wet, p.sums[2]) } else { (&p.farm, p.sums[0]) };
                let cn = (sp.reach + p.spread).min(std::f64::consts::PI).dcos();
                let f = cover(p, wt, all, std::slice::from_ref(&sp.at), 1, 1, cr, cn);
                if f < 0.005 {
                    continue;
                }
                let x = f * sp.now;
                take(&mut wk, sp.kind, sp.depth * x);
                if sp.kind == FLOOD {
                    wk.roads[r] *= 1.0 - FLOOD_ROADS * x;
                    wk.spoil[r][0] += FLOOD_STORE * x;
                }
            }
            for k in [CYCLONE, DUST] {
                let gone = 1.0 - wk.stand[r][k];
                if gone > 0.0 {
                    take(&mut wk, k, gone);
                }
            }
            wk.grain[r] = wk.grain[r].max(0.05);
            for g in 0..3 {
                wk.spoil[r][g] = wk.spoil[r][g].min(0.5);
            }
            for k in 0..CAUSES {
                if was[k] < NEWS_AT && wk.lost[r][k] >= NEWS_AT {
                    wk.news.push((r, k, wk.lost[r][k]));
                }
            }
        }
        wk.systems = systems;
        wk.spells = spells_now.into_iter().filter(|s| s.now > 0.0).collect();
        wk
    }

    /// Point `d` of a system's track, between the start of a day and the next.
    pub fn place(&self, s: &System, day: f64) -> [f64; 3] {
        let t = (day - self.first as f64).clamp(0.0, self.days as f64);
        let (i, f) = (t.floor() as usize, t - t.floor());
        let (a, b) = (s.track[i.min(s.track.len() - 1)], s.track[(i + 1).min(s.track.len() - 1)]);
        let q = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
        let l = (q[0] * q[0] + q[1] * q[1] + q[2] * q[2]).sqrt();
        [q[0] / l, q[1] / l, q[2] / l]
    }
}

/// Where each kind can form, for the tests: (kind, half, tiles).
pub fn forming(c: &Climate) -> Vec<(usize, usize, usize)> {
    (0..CAUSES).flat_map(|k| (0..2).map(move |h| (k, h, c.born[k][h].len()))).collect()
}

/// Where a system formed (its first day's point), for the tests.
pub fn formed_at(c: &Climate, w: i64) -> Vec<(usize, [f64; 3], i64, u32)> {
    formed(c, w).into_iter().map(|(k, day, life, _, _, _, t)| (k, c.point(t), day, life)).collect()
}
