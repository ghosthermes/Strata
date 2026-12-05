//! The ground as capacity (M8 slice 3, item 396).
//!
//! Thesis (Victoria 3, the standing rule): a state's ground is a set of limits. Arable land says
//! how many farms it holds, and each resource is so many slots, so a realm can build only what
//! its ground allows and trades for the rest. Counter: Strata's regions are one market each and
//! eight trades, not Victoria's dozens of buildings, and its people already live by their land
//! (capacity from fertility, ore from minerals): limits laid on top could count the ground
//! twice, or bite nowhere. Synthesis: the ground limits what is housed, not what is worked. A
//! farm, a mine or a fuel works is room for a hundred hands under one roof, and only so much
//! room fits the land: arable land and the fish off the coast for farms, the metals and iron
//! underground for mines, the coal, the timber and the ruins to break for fuel works. Hands past
//! that room still work, at home, as they always have: a land-poor city feeds itself worse and
//! buys grain, a region without ore buys it. Water and the growing season set what a farm hand
//! reaps, the cold sets what a home burns, and south of the equator the harvest comes six
//! months later. Every figure acts on things (grain, fuel, room), never on moods (rule 289), and
//! each is a stock the M7 Ground expansion can draw down: soil worn out, seams worked out.
//!
//! Only a world with a ground (generator 2 and on) has any of this; generator 1's worlds, which
//! old saves replay on, play as they did.

use crate::goods::{FUEL, GRAIN, N, ORE};
use crate::world::World;

/// Farm levels a unit of arable land holds (a region's fertility in generator 1's units, about
/// 90 in the middling region): the measure, on generator 3's worlds before any limit, was a
/// median of 0.05 farm levels a unit by year 240 and a tenth of regions past 0.28.
pub const FARMS_PER: f64 = 0.25;
/// Farm levels a unit of fish off the coast holds (fishing boats and smokehouses count as farms:
/// they feed people).
pub const FISH_PER: f64 = 2.0;
/// Mine levels a unit of metals or iron holds.
pub const MINES_PER: f64 = 2.0;
/// Fuel works levels a unit of coal or timber holds, and a unit of ruins to break for cells and
/// scrap (the world before is fuel too).
pub const FUEL_PER: f64 = 1.0;
pub const RUIN_FUEL: f64 = 0.2;
/// A deposit that is not the tile's richest counts at this richness.
pub const DEP_OTHER: f64 = 0.4;

/// What the ground gives and allows one region.
#[derive(Clone, Debug, Default)]
pub struct Land {
    /// The most levels of each building the ground holds (infinite where it sets no limit).
    pub cap: [f64; N],
    /// What the region's water and growing season do to what a farm hand reaps (1 for the mean).
    pub grain: f64,
    /// What the cold does to the fuel a home burns (1 for the mean).
    pub heat: f64,
    /// South of the equator the year turns the other way: the harvest comes six months later.
    pub south: bool,
    /// For the page: arable land, fish, the nine deposits (in generator 1's tiles, weighted by
    /// richness), the water's part in the yield, the growing months and the coldest month.
    pub arable: f64,
    pub fish: f64,
    pub deposits: [f64; 9],
    pub water: f64,
    pub season: f64,
    pub cold: f64,
}

/// cos(2 pi m / 12), m = 0..12, written out so every machine agrees on it.
const COS12: [f64; 12] = [1.0, 0.8660254037844387, 0.5, 0.0, -0.5, -0.8660254037844387, -1.0, -0.8660254037844387, -0.5, 0.0, 0.5, 0.8660254037844387];

/// Months whose mean is above 6 degrees, the growing season, from the coldest and warmest
/// month: the year is taken as a cosine between them.
pub fn season_months(cold: f64, warm: f64) -> f64 {
    let (mid, amp) = ((warm + cold) / 2.0, (warm - cold) / 2.0);
    COS12.iter().filter(|&&c| mid + amp * c > 6.0).count() as f64
}

/// What the growing season does to a year's harvest: one harvest in nine months or more, a
/// second in the tropics, less where the summer is short.
fn season_yield(months: f64) -> f64 {
    0.45 + 0.55 * months.min(9.0) / 9.0 + 0.1 * (months - 9.0).max(0.0) / 3.0
}

/// What water does to a farm's yield on a tile: rivers, fresh lakes and good wells raise it;
/// brackish water lowers it.
fn water_score(river: u8, water: u8, aquifer: f64, fresh_lake: bool, salt_near: bool) -> f64 {
    let mut s = 0.1 * river.min(3) as f64 + 0.15 * aquifer;
    if fresh_lake {
        s += 0.15;
    }
    if water == 5 {
        s -= 0.2;
    }
    if salt_near {
        s -= 0.1;
    }
    s.clamp(-0.3, 0.45)
}

/// The means over generator 3's worlds (seeds 1 to 20, `examples/landcal.rs`), so the ground
/// moves yields and fuel between regions without moving the world's total.
pub const MEAN_GRAIN: f64 = 1.1202;
pub const MEAN_HEAT: f64 = 0.9315;

/// What heating a home takes in a region whose coldest month averages `cold` degrees.
fn heat_need(cold: f64) -> f64 {
    (1.0 + 0.02 * (5.0 - cold)).clamp(0.7, 1.5)
}

/// Generator 1's tile in generator 2's: the ground's sums read in the units the regions do.
const K_TILES: f64 = 0.22432;

/// Each region's ground, or `None` for every region of a world without one.
pub fn lands(w: &World) -> Vec<Option<Land>> {
    let nr = w.regions.len();
    // (`STRATA_LAND=off`, native only: the same world with the ground's economy left out, to
    // measure what it does)
    if std::env::var("STRATA_LAND").map_or(false, |v| v == "off") {
        return vec![None; nr];
    }
    let Some(g) = w.ground.as_ref() else { return vec![None; nr] };
    let n = w.w * w.h;
    let nb = crate::ground::neighbours(w.w, w.h);
    let mut area = vec![0.0f64; nr];
    let mut arable = vec![0.0f64; nr];
    let mut wat = vec![0.0f64; nr];
    let mut seas = vec![0.0f64; nr];
    let mut cold = vec![0.0f64; nr];
    let mut fish = vec![0.0f64; nr];
    let mut dep = vec![[0.0f64; 9]; nr];
    let lake_fresh = |j: usize| g.lake[j] >= 0 && !g.lake_salt[g.lake[j] as usize];
    let lake_salt = |j: usize| (g.lake[j] >= 0 && g.lake_salt[g.lake[j] as usize]) || g.water[j] == 6;
    for i in 0..n {
        let r = w.region[i];
        if r < 0 {
            // fish off a coast or in a fresh lake feed the region of the first land beside them
            if g.deposits[i] & (1 << 8) != 0 {
                if let Some(o) = (0..8).map(|d| w.region[nb[8 * i + d] as usize]).find(|&o| o >= 0) {
                    let rich = if g.res[i] == 8 { g.rich[i] as f64 } else { DEP_OTHER };
                    fish[o as usize] += g.area[i] as f64 * rich * K_TILES;
                }
            }
            continue;
        }
        let r = r as usize;
        let a = g.area[i] as f64;
        let f = w.fert[i] as f64;
        area[r] += a;
        arable[r] += a * f;
        let near = |p: &dyn Fn(usize) -> bool| (0..8).any(|d| p(nb[8 * i + d] as usize));
        wat[r] += a * f * water_score(g.river[i], g.water[i], g.aquifer[i] as f64, near(&lake_fresh), near(&lake_salt));
        seas[r] += a * f * season_yield(season_months(g.tcold[i] as f64, g.twarm[i] as f64));
        cold[r] += a * g.tcold[i] as f64;
        for k in 0..9 {
            if g.deposits[i] & (1 << k) != 0 {
                let rich = if g.res[i] == k as i8 { g.rich[i] as f64 } else { DEP_OTHER };
                dep[r][k] += a * rich * K_TILES;
            }
        }
    }
    // (`STRATA_LAND_SKIP=caps,grain,heat,south`, native only: leave those parts out)
    let skip = std::env::var("STRATA_LAND_SKIP").unwrap_or_default();
    let skip = |part: &str| skip.split(',').any(|x| x == part);
    (0..nr)
        .map(|r| {
            let geo = &w.regions[r];
            let ar = arable[r].max(1e-9);
            let water = wat[r] / ar;
            let season_f = seas[r] / ar;
            let cold_r = cold[r] / area[r].max(1e-9);
            let (cx, cy) = geo.capital;
            let mut cap = [f64::INFINITY; N];
            cap[GRAIN] = FARMS_PER * geo.fertility + FISH_PER * fish[r];
            cap[ORE] = MINES_PER * (dep[r][0] + dep[r][1]);
            cap[FUEL] = FUEL_PER * (dep[r][2] + dep[r][7]) + RUIN_FUEL * geo.ruins;
            // the months that are warm enough, as the page tells them: the seat's own
            let ci = cy * w.w + cx;
            Some(Land {
                cap: if skip("caps") { [f64::INFINITY; N] } else { cap },
                grain: if skip("grain") { 1.0 } else { (1.0 + water) * season_f / MEAN_GRAIN },
                heat: if skip("heat") { 1.0 } else { heat_need(cold_r) / MEAN_HEAT },
                south: !skip("south") && g.lat[ci] < 0.0,
                arable: geo.fertility,
                fish: fish[r],
                deposits: dep[r],
                water,
                season: season_months(g.tcold[ci] as f64, g.twarm[ci] as f64),
                cold: cold_r,
            })
        })
        .collect()
}
