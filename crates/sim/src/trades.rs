//! Trades and their tempers (items 474-477; design approved by Raven, cards 9 Dec 2026).
//!
//! Thesis (Victoria 3): a building hires professions, and a profession leans to an interest
//! group. Counter: in Strata class is a relation to the means of production, set by the order
//! and by what is built (`Region::shape_jobs`); a mill hand under capital and one under the
//! councils are not the same class. Synthesis: the trade sits inside the class the order makes.
//! It sets the temper, never the class: how many work together (gather), what the work does to
//! the body (danger), the years it takes to learn (skill), and how much stopping it stops the
//! others (hold, read from what the other trades draw).
//!
//! Slice T1 (item 474) reads and shows these. Slice T2 (item 475) makes gather, danger and hold
//! act, each as its excess over its order's mean mix (`MEAN`), so a region that works as its
//! order usually does runs as the engine ran before, and one that builds pits and mills runs
//! hotter. `STRATA_TRADES=off` keeps T1's engine bit for bit.
use crate::goods::N;
use crate::history::Region;
use crate::plant::METHODS;
use std::sync::OnceLock;

#[derive(Clone, Debug, Default)]
pub struct Trade {
    pub name: String,
    pub gather: f64,
    pub danger: f64,
    pub skill: f64,
}

/// What hands not housed in a building count as: at home, scattered, unschooled in a trade.
pub const AT_HOME: [f64; 3] = [0.1, 0.1, 0.2];
/// Grain's hold: everyone eats, but a harvest is not stopped in a week.
pub const GRAIN_HOLD: f64 = 0.5;

const KEYS: [&str; N] = ["grain", "fuel", "ore", "cloth", "tools", "arms", "lux", "data"];

/// Every trade, by good and method.
pub fn trades() -> &'static [[Trade; 3]; N] {
    static T: OnceLock<[[Trade; 3]; N]> = OnceLock::new();
    T.get_or_init(|| {
        let mut out: [[Trade; 3]; N] = Default::default();
        let mut seen = [[false; 3]; N];
        let mut at: Option<(usize, usize)> = None;
        for line in include_str!("../data/trades.txt").lines().map(str::trim).filter(|l| !l.is_empty() && !l.starts_with('#')) {
            if line.starts_with('[') {
                let p: Vec<&str> = line.trim_matches(|c| c == '[' || c == ']').split_whitespace().collect();
                assert!(p.len() == 2, "trades.txt: a header is [good method], not {line}");
                let g = KEYS.iter().position(|k| *k == p[0]).unwrap_or_else(|| panic!("trades.txt: no good `{}`", p[0]));
                let m: usize = p[1].parse().expect("trades.txt: method");
                assert!(m < METHODS.len(), "trades.txt: method {m}");
                seen[g][m] = true;
                at = Some((g, m));
                continue;
            }
            let (g, m) = at.expect("trades.txt: a key before any header");
            let (k, v) = line.split_once('=').map(|(k, v)| (k.trim(), v.trim())).unwrap_or_else(|| panic!("trades.txt: {line}"));
            let t = &mut out[g][m];
            let num = || -> f64 {
                let x: f64 = v.parse().unwrap_or_else(|_| panic!("trades.txt: {k} takes a number"));
                assert!((0.0..=1.0).contains(&x), "trades.txt: {k} from 0 to 1");
                x
            };
            match k {
                "name" => t.name = v.into(),
                "gather" => t.gather = num(),
                "danger" => t.danger = num(),
                "skill" => t.skill = num(),
                _ => panic!("trades.txt: unknown key {k}"),
            }
        }
        assert!(seen.iter().all(|r| r.iter().all(|&x| x)), "trades.txt: every good needs all three methods");
        out
    })
}

/// The trade good `g` hires here, by the method it is worked by.
pub fn trade_here(r: &Region, g: usize) -> &'static Trade {
    &trades()[g][staffed(r, g, (r.method[g] as usize).min(2))]
}

/// How much stopping good `g` stops the rest here (0 to 1): the share of the other hands whose
/// method draws on it. Tools feed every method above the hand; fuel every powered one; grain
/// feeds everyone, at `GRAIN_HOLD`.
pub fn hold(r: &Region, g: usize) -> f64 {
    let alloc = &r.market.alloc;
    let others: f64 = (0..N).filter(|&h| h != g).map(|h| alloc[h]).sum();
    if others <= 0.0 {
        return 0.0;
    }
    let draws = |h: usize| -> bool {
        let m = r.method[h] as usize;
        match g {
            crate::goods::TOOLS => crate::plant::METHOD_IN[m.min(2)].0 > 0.0,
            crate::goods::FUEL => crate::plant::METHOD_IN[m.min(2)].1 > 0.0,
            _ => false,
        }
    };
    if g == crate::goods::GRAIN {
        return GRAIN_HOLD;
    }
    (0..N).filter(|&h| h != g && draws(h)).map(|h| alloc[h]).sum::<f64>() / others
}

/// The region's tempers, weighted by hands: [gather, danger, skill, hold]. Hands not housed
/// count at `AT_HOME` and hold nothing.
pub fn figures(r: &Region) -> [f64; 4] {
    let mut out = [0.0; 4];
    for g in 0..N {
        let a = r.market.alloc[g];
        if a <= 0.0 {
            continue;
        }
        let housed = r.housed(g);
        let t = trade_here(r, g);
        out[0] += a * (housed * t.gather + (1.0 - housed) * AT_HOME[0]);
        out[1] += a * (housed * t.danger + (1.0 - housed) * AT_HOME[1]);
        out[2] += a * (housed * t.skill + (1.0 - housed) * AT_HOME[2]);
        out[3] += a * housed * hold(r, g);
    }
    out
}

pub fn on() -> bool {
    static ON: OnceLock<bool> = OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_TRADES").map(|v| v != "off").unwrap_or(true))
}

/// The usual tempers of housed hands under each order (by `Mode as usize`): gather, danger,
/// skill, hold. Measured by `examples/tempers.rs` over sixteen worlds, years 40 to 300, at 0.133.
pub const MEAN: [[f64; 4]; 5] = [
    [0.173, 0.201, 0.339, 0.065],
    [0.392, 0.338, 0.357, 0.110],
    [0.447, 0.373, 0.360, 0.163],
    [0.618, 0.442, 0.403, 0.338],
    [0.179, 0.223, 0.289, 0.055],
];
/// Danger past the usual, as want: half its weight in what teaches the ruled who rules them.
pub const DANGER_WANT: f64 = 0.5;
/// Danger past the usual, as deaths among those who work: a year, at a whole point.
pub const DANGER_DEATH: f64 = 0.01;
/// Hold past the usual, on the organised weight of those who work and on how far a strike reaches.
pub const HOLD_CLOUT: f64 = 1.0;
/// Thesis: a strike in a held trade reaches as far again as its hold. Counter, measured at 0.134:
/// the pit towns gather, organise and strike, and at full weight their strikes took back most of
/// what a Fuel works or a Mine relieves, so building either read 8-9% in the bite gate, under
/// rule 295. Synthesis: half weight. A held trade's strike still costs more than another's, and
/// the works it stops are still worth building (16% and 12% over sixteen worlds).
pub const HOLD_STRIKE: f64 = 0.5;

/// The share of hands housed, and the housed hands' tempers weighted by hands.
pub fn housed_means(r: &Region) -> (f64, [f64; 4]) {
    let mut m = [0.0; 4];
    let mut w = 0.0;
    for g in 0..N {
        let a = r.market.alloc[g] * r.housed(g);
        if a <= 0.0 {
            continue;
        }
        let t = trade_here(r, g);
        m[0] += a * t.gather;
        m[1] += a * t.danger;
        m[2] += a * t.skill;
        m[3] += a * hold(r, g);
        w += a;
    }
    if w > 0.0 {
        for x in m.iter_mut() {
            *x /= w;
        }
    }
    (r.housed_all(), m)
}

/// How far the region's housed trades stand from its order's usual, times the share housed:
/// [gather, danger, skill, hold]; zero with trades off or where buildings are not counted.
pub fn tempers(r: &Region) -> [f64; 4] {
    if !on() || !r.counted {
        return [0.0; 4];
    }
    let (h, m) = housed_means(r);
    let base = MEAN[r.mode as usize];
    [h * (m[0] - base[0]), h * (m[1] - base[1]), h * (m[2] - base[2]), h * (m[3] - base[3])]
}

/// What the organising rate reads as the share gathered: the share housed, scaled by how many
/// work together in the housed trades against the order's usual (item 475; the share housed
/// alone with trades off).
pub fn gathered(r: &Region) -> f64 {
    // (hands driven past the usual pace count as gathered closer: item 498)
    let driven = 1.0 + crate::triangles::PACE_GATHER * crate::triangles::pace_over(r);
    if !on() || !r.counted {
        return (r.housed_all() * driven).clamp(0.0, 1.0);
    }
    let (h, m) = housed_means(r);
    let base = MEAN[r.mode as usize][0];
    if base <= 0.0 {
        return (h * driven).clamp(0.0, 1.0);
    }
    (h * m[0] / base * driven).clamp(0.0, 1.0)
}
/// How much worse a dangerous trade makes a driven pace (item 498).
pub const DANGER_PACE: f64 = 4.0;

// ---------- slice T3 (item 476): skill ----------
//
// Thesis (the design, gate 2): a skilled trade draws a premium, needs the skill to staff it,
// and its workers drift to the creed of whoever pays the premium (the labour aristocracy).
// Counter: a premium written as a wage multiplier would sit outside the wage cycle the engine
// already turns (`w` in the accumulation step), and a drift written as a mood is rule 289's
// idealism. Synthesis: the premium is bargaining power in that cycle, as a union's is (skill
// past the order's usual raises the wage's pull); the drift is the share of the class whose
// stance is the payer's creed, in proportion to that same skill; and staffing is counted
// against the region's schools.

/// What a region's people know without a school, and what each level of school adds: the
/// skill a trade asks (`Trade::skill`) above this and it works one method lower.
pub const SKILL0: f64 = 0.65;
pub const SKILL_SCHOOL: f64 = 0.15;
/// The pull of skill past the usual on the wage, beside a union's 0.02 (`history.rs`).
pub const PREMIUM: f64 = 0.2;
/// The share of the class that takes the payer's creed, per point of skill past the usual.
pub const DRIFT: f64 = 3.0;
/// The most of a class that drifts.
pub const DRIFT_MAX: f64 = 0.5;

/// The skill region `r` can staff a trade with.
pub fn skill_stock(r: &Region) -> f64 {
    SKILL0 + SKILL_SCHOOL * r.level(crate::works::SCHOOL) as f64
}

/// The method trade `g` is worked by here, out of the method `m` ordered: one lower where the
/// trade asks more skill than the region has (never below by hand).
pub fn staffed(r: &Region, g: usize, m: usize) -> usize {
    if m == 0 || !on() || !r.counted {
        return m;
    }
    if trades()[g][m.min(2)].skill > skill_stock(r) + 1e-9 {
        m - 1
    } else {
        m
    }
}

/// The creed the skilled drift to under each order: whoever pays the premium. Capital and the
/// lords' burghers pay from profit (the Open Ledger); the councils and the Directorate from the
/// plan (the Doctrine of Order).
pub fn payer_creed(mode: crate::society::Mode) -> Option<usize> {
    use crate::society::Mode;
    let key = match mode {
        Mode::Capitalist | Mode::Tributary => "ledger",
        Mode::Communal | Mode::Directorate => "order",
        _ => return None,
    };
    crate::causes::creed_key(key)
}
