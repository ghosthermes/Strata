//! Remaking a province's order (item 167), after Crusader Kings' conversion of a county.
//!
//! Thesis (to 0.71): a province of another order inside a realm (taken in war, or one that
//! rose) could not be governed, only waited on until it joined or rose again. A ruler nobody
//! plays remade what it conquered at a stroke, three times in ten; the player never could.
//! Counter: an order is relations between classes, and conquest moves a border, not the
//! relations under it (Marx, Grundrisse, introduction: a conqueror may impose its own mode, leave
//! the old one standing and take tribute, or let the two act on each other). Neither "never" nor
//! "a stroke" is how that happens. Synthesis: a realm can set to remaking a province, as
//! Crusader Kings converts a county: it costs the treasury every week the work goes on (officials,
//! garrisons, the new owners' titles), and it goes as slowly as the old rulers there are
//! organised to hold on to what is theirs. When it is done the province is put under the
//! realm's order (`Sim::set_mode`): new rulers, new classes, the old ones broken. Every ruler
//! remakes by this rule; a ruler nobody plays sets to it on what it conquers.
//!
//! Material effects only (rule 289): it moves nobody's mood; the cost is the treasury's and the
//! resistance is the old rulers' organisation.
use crate::history::Sim;
use crate::society::{EventKind, Mode};

/// How much of the way a remaking goes in a year where the old rulers have no organisation at
/// all; it goes at `PACE / (1 + org)`, so about six years against rulers organised at 0.9, four
/// and a half against rulers at 0.3.
pub const PACE: f64 = 0.3;
/// What a remaking costs its treasury a week (20 a month): about half of what a realm of three
/// regions puts by in a quiet year (measured: 40 to 100 a year at year 160).
pub const COST: f64 = 5.0;
const WEEKS: f64 = 48.0;

/// (`STRATA_REMAKE=off`, native only: no remaking; a conqueror nobody plays imposes its order
/// three times in ten at once, as before 0.72)
pub fn remake_on() -> bool {
    static K: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *K.get_or_init(|| std::env::var("STRATA_REMAKE").map(|x| x != "off").unwrap_or(true))
}

#[derive(Clone, Debug)]
pub struct Remake {
    pub region: usize,
    /// The realm doing the remaking.
    pub by: usize,
    /// How far it has gone, 0 to 1.
    pub done: f64,
    pub since: i32,
    /// Whether this week's cost was paid (the page says so when it was not).
    pub paid: bool,
}

impl Sim {
    /// Can realm `p` set to remaking region `i` after its own order?
    pub fn remake_open(&self, p: usize, i: usize) -> bool {
        remake_on()
            && p < self.polities.len()
            && i < self.regions.len()
            && self.polities[p].alive
            && self.regions[i].polity == p
            && self.polity_mode(p) != Mode::Collapsed
            && self.regions[i].mode != self.polity_mode(p)
            && !self.remakes.iter().any(|r| r.region == i && r.by == p)
    }

    /// The share of the way a remaking of region `i` goes in a year.
    pub fn remake_pace(&self, i: usize) -> f64 {
        let r = &self.regions[i];
        let org = r.ruling().map(|c| r.classes[c].org).unwrap_or(0.0);
        PACE / (1.0 + org.clamp(0.0, 1.0))
    }

    /// Set realm `p` to remaking region `i`.
    pub fn start_remake(&mut self, p: usize, i: usize, year: i32) -> bool {
        if !self.remake_open(p, i) {
            return false;
        }
        // (a remaking begun by the province's last holder ended when it changed hands)
        self.remakes.retain(|r| r.region != i);
        self.remakes.push(Remake { region: i, by: p, done: 0.0, since: year, paid: true });
        true
    }

    /// The player sets to remaking region `i`, which flies her flag under another order.
    pub fn player_remake(&mut self, i: usize, year: i32) -> bool {
        match self.player_polity() {
            Some(me) => self.start_remake(me, i, year),
            None => false,
        }
    }

    /// Stop the remaking of region `i`: what was done is lost.
    pub fn stop_remake(&mut self, i: usize) -> bool {
        let me = self.player_polity();
        let n = self.remakes.len();
        self.remakes.retain(|r| !(r.region == i && Some(r.by) == me));
        self.remakes.len() < n
    }

    /// A week of every remaking: paid out of its realm's treasury (the player's into the
    /// politics book), and done when it reaches the end.
    pub(crate) fn remakes_week(&mut self, year: i32) {
        let me = self.player_polity();
        let mut k = 0;
        while k < self.remakes.len() {
            let Remake { region: i, by: p, .. } = self.remakes[k];
            // (a province lost, or one that came over by itself, is no longer being remade)
            if !self.polities[p].alive || self.regions[i].polity != p || self.regions[i].mode == self.polity_mode(p) || self.polity_mode(p) == Mode::Collapsed {
                self.remakes.remove(k);
                continue;
            }
            let paid = if Some(p) == me {
                match self.seat.as_mut() {
                    Some(s) if s.funds() >= COST => {
                        s.spend(crate::player::B_POLITICS, COST);
                        true
                    }
                    _ => false,
                }
            } else {
                let purse = &mut self.polities[p].purse;
                if purse.funds() >= COST {
                    purse.treasury -= COST;
                    true
                } else {
                    false
                }
            };
            let pace = self.remake_pace(i);
            let r = &mut self.remakes[k];
            r.paid = paid;
            if paid {
                r.done += pace / WEEKS;
            }
            if r.done >= 1.0 {
                self.remakes.remove(k);
                let mode = self.polity_mode(p);
                let old = self.regions[i].mode;
                self.set_mode(i, mode, year);
                let text = format!("Year {}: The {} remade {} after its own order: {} relations gave way to {}.", year, self.polities[p].name, self.regions[i].name, old.name(), mode.name());
                self.event(year, Some(i), EventKind::Transition, text, vec![]);
                continue;
            }
            k += 1;
        }
    }
}
