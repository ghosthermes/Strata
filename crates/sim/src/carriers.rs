//! Who carries the trade, and who keeps the gap (item 719; approved design, 26 Dec 2026).
//!
//! Thesis (Victoria 3): trade centres are buildings with owners and jobs, their level is trade
//! capacity, and they need merchant marine from ports.
//! Counter: ports and roads here already widen a lane, and a second building that does the same
//! is one in without one deepened. Merchant capital makes nothing: its profit is a share of a
//! surplus made elsewhere (Capital III ch. 16 to 20).
//! Synthesis: no new building. On every lane between two realms the carrying is split between
//! its two ends by their ports (by sea) or roads (by land). What merchants move from cheap to
//! dear earns its carrier the gap less the friction, and both ends pay for it alike: the makers
//! sell under the middle price and the buyers buy over it. A realm with no port on a busy lane
//! is carried by others. Under the lords the gain is the traders'; under capital it goes with
//! the profit, to whoever owns the plant; under councils and a Directorate foreign trade is a
//! monopoly of the state, and the gain is the treasury's.
//!
//! `STRATA_CARRIERS=off` (native only), or `carry_pays = 0` on the balance sheet: the merchants
//! move the same goods and nobody is paid for it, as before.

use crate::balance::sheet;
use crate::goods::CALLS;
use crate::history::Sim;
use crate::society::Mode;
use std::collections::BTreeMap;

/// What the merchants of each region earned by carrying, and what its people lost to the
/// merchants of either end (output units).
#[derive(Clone, Debug, Default)]
pub struct Haul {
    /// This year so far, region by region: earned and not yet paid out to a class, and lost.
    pub year: Vec<[f64; 2]>,
    /// The year that closed.
    pub last: Vec<[f64; 2]>,
    /// The running year of each lane between two realms, by its two ends and whether by sea:
    /// what the merchants of the first end made on it, and those of the second.
    pub lanes: BTreeMap<(usize, usize, bool), [f64; 2]>,
}

pub fn on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_CARRIERS").map(|x| x != "off").unwrap_or(true) && sheet().carry_pays > 0.0)
}

/// The share of a lane's carrying done from its first end, by the ports or roads at each: half
/// where neither has any.
pub fn split(first: usize, second: usize) -> f64 {
    if first + second == 0 {
        return 0.5;
    }
    first as f64 / (first + second) as f64
}

/// Is foreign trade the state's own business under this order?
pub fn monopoly(mode: Mode) -> bool {
    matches!(mode, Mode::Communal | Mode::Directorate)
}

impl Sim {
    /// The ports (by sea) or roads (by land) region `i` has for a lane.
    pub fn berths(&self, i: usize, sea: bool) -> usize {
        self.regions[i].level(if sea { crate::works::PORT } else { crate::works::ROAD })
    }

    /// The week's carrying is paid for: `made` is what the merchants made on each lane between
    /// two realms, the gap past the friction times what they moved.
    pub(crate) fn carry_week(&mut self, made: Vec<(usize, usize, bool, f64)>) {
        if !on() {
            return;
        }
        let n = self.regions.len();
        self.haul.year.resize(n, [0.0; 2]);
        let keep = 1.0 - 1.0 / CALLS as f64;
        self.haul.lanes.retain(|_, x| {
            x.iter_mut().for_each(|v| *v *= keep);
            x[0] + x[1] > 1e-6
        });
        // (no end loses more in a week than it can spare: a lane is paid as far as its poorer end can)
        let mut asked = vec![0.0; n];
        for &(a, b, _, x) in &made {
            asked[a] += 0.5 * sheet().carry_pays * x;
            asked[b] += 0.5 * sheet().carry_pays * x;
        }
        let spares: Vec<f64> = (0..n).map(|i| (sheet().carry_most * self.regions[i].output / CALLS as f64 / asked[i].max(1e-12)).min(1.0)).collect();
        let mut state = vec![0.0; self.polities.len()];
        for (a, b, sea, x) in made {
            let x = sheet().carry_pays * x * spares[a].min(spares[b]);
            if x <= 0.0 {
                continue;
            }
            let share = split(self.berths(a, sea), self.berths(b, sea));
            let got = [x * share, x * (1.0 - share)];
            for (i, got) in [(a, got[0]), (b, got[1])] {
                self.haul.year[i][1] += 0.5 * x;
                if monopoly(self.regions[i].mode) {
                    state[self.regions[i].polity] += got;
                } else {
                    self.haul.year[i][0] += got;
                }
            }
            let lane = self.haul.lanes.entry((a, b, sea)).or_default();
            lane[0] += got[0];
            lane[1] += got[1];
        }
        for (p, x) in state.into_iter().enumerate().filter(|x| x.1 > 0.0) {
            let base: f64 = self.regions.iter().filter(|r| r.polity == p).map(|r| r.output).sum();
            let coin = 1000.0 * x / base.max(1.0);
            if self.player_polity() == Some(p) {
                if let Some(s) = self.seat.as_mut() {
                    s.gain(crate::player::B_CARRY, coin);
                }
            } else {
                self.polities[p].purse.treasury += coin;
            }
        }
    }

    /// Region `i` closes its year: what its merchants earned and what it lost to merchants.
    pub(crate) fn carry_close(&mut self, i: usize) -> [f64; 2] {
        if !on() || self.haul.year.is_empty() {
            return [0.0; 2];
        }
        self.haul.last.resize(self.regions.len(), [0.0; 2]);
        let x = std::mem::take(&mut self.haul.year[i]);
        self.haul.last[i] = x;
        x
    }

    /// The end, in realm `p`, of the lane to another realm on which merchants make the most, by
    /// sea or by land, among the regions `can` allows.
    pub fn busiest_end(&self, p: usize, sea: bool, can: impl Fn(usize) -> bool) -> Option<usize> {
        let ends = self.haul.lanes.iter().filter(|(k, _)| k.2 == sea).filter_map(|(&(a, b, _), x)| {
            let (pa, pb) = (self.regions[a].polity, self.regions[b].polity);
            let end = if pa == pb { None } else if pa == p { Some(a) } else if pb == p { Some(b) } else { None };
            end.map(|i| (i, x[0] + x[1]))
        });
        ends.filter(|e| can(e.0)).max_by(|x, y| x.1.partial_cmp(&y.1).unwrap().then(y.0.cmp(&x.0))).map(|e| e.0)
    }
}
