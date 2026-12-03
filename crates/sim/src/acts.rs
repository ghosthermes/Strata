//! Small acts: what a ruling power does between the great decisions.
//!
//! Thesis: a ruler who only sets yearly dials and answers pop-ups is watching, not ruling.
//! Counter: a hundred free buttons is noise, and free money ends the game.
//! Synthesis: a handful of acts, each aimed at one region, each paid for, each with a
//! cost that comes back later, each resting a few months before it can be used again.

use crate::goods::{GRAIN, N};
use crate::history::Sim;

pub struct Act {
    pub name: &'static str,
    pub cost: f64,
    /// Months before it can be used in the same region again.
    pub rest: i32,
    pub effects: &'static str,
    pub help: &'static str,
}

pub const ACTS: [Act; 4] = [
    Act { name: "Send grain", cost: 12.0, rest: 3, effects: "grain stock +2 months, hunger − for a season", help: "The treasury buys grain and carts it in: two months of this region's bread, straight into its stores. It feeds people now and does nothing about why they were hungry." },
    Act { name: "Garrison", cost: 8.0, rest: 6, effects: "unrest −5, clarity +2", help: "Troops in the squares. The streets go quiet for a season, and people see plainly who the troops are for." },
    Act { name: "Hear petitions", cost: 4.0, rest: 4, effects: "unrest −2, organisation +1", help: "The ruling power sits and listens. It costs little and cools tempers, and it teaches people that turning up together gets a hearing." },
    Act { name: "Sell the stores", cost: 0.0, rest: 12, effects: "treasury +, stocks halved, hunger + for a season, unrest +5", help: "Half of everything in this region's warehouses is sold off, the grain reserve included. Coin now, and a thin spring: nothing held back for the next shortage." },
];

impl Sim {
    /// Months until act `k` can be used again in region `i` (0: ready).
    pub fn act_wait(&self, k: usize, i: usize, now: i32) -> i32 {
        let Some(s) = &self.seat else { return 0 };
        s.acted
            .get(&(k, i))
            .map(|&t| (t + ACTS[k].rest - now).max(0))
            .unwrap_or(0)
    }

    /// Do act `k` in region `i`. `now` counts months since year 0.
    pub fn act(&mut self, k: usize, i: usize, now: i32) -> bool {
        if k >= ACTS.len()
            || i >= self.regions.len()
            || !self.ruled(i)
            || self.act_wait(k, i, now) > 0
        {
            return false;
        }
        let a = &ACTS[k];
        if self
            .seat
            .as_ref()
            .map(|s| s.funds() < a.cost)
            .unwrap_or(true)
        {
            return false;
        }
        let base: f64 = {
            let p = self.regions[i].polity;
            self.regions
                .iter()
                .filter(|r| r.polity == p)
                .map(|r| r.output)
                .sum()
        };
        let r = &mut self.regions[i];
        let mut gain = 0.0;
        match k {
            0 => {
                r.market.stock[GRAIN] += 2.0 * r.market.demand[GRAIN];
                // handed out at the granary door for a season, to those who could not have bought it
                r.market.relief = 3;
                let ease = r.deprivation.min(0.04);
                r.market.want -= ease;
                r.deprivation -= ease;
            }
            1 => {
                r.sway(-0.05);
                if let Some(e) = r.exploited() {
                    r.classes[e].clarity = (r.classes[e].clarity + 0.02).min(1.0);
                }
            }
            2 => {
                r.sway(-0.02);
                if let Some(e) = r.exploited() {
                    r.classes[e].org = (r.classes[e].org + 0.01).min(1.0);
                }
            }
            _ => {
                for g in 0..N {
                    {
                        gain += 0.5 * r.market.stock[g] * r.market.price[g];
                        r.market.stock[g] *= 0.5;
                    }
                }
                // the grain that left on the carts is missed for a season
                r.market.relief = -4;
                r.sway(0.05);
                // the same scale the tariff pays at: a year of the realm's output is 1000
                gain = 1000.0 * gain / base.max(1.0);
            }
        }
        let s = self.seat.as_mut().unwrap();
        s.gain(crate::player::B_STORES, gain);
        s.spend(crate::player::B_ACTS, a.cost);
        s.acted.insert((k, i), now);
        true
    }
}
