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
//! Slice T1 (item 474) reads and shows these; nothing in the engine reads them yet.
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
    &trades()[g][(r.method[g] as usize).min(2)]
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
