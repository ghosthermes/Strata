//! Enclosure and the flight from the land (item 439; design approved by Raven on 6 December
//! 2026: https://claude.ai/artifact/NtXi1JCGerr34mu4BJf7ou, section 1).
//!
//! Thesis (the agricultural-revolution reading, and Victoria 3's, where land reform is a
//! productivity law): enclosure made farming efficient and freed hands for industry, so the
//! game pays it in grain. Counter (Capital I, ch. 27; Allen, Enclosure and the Yeoman): the
//! point of enclosure was expropriation. It made a class with nothing to sell but its labour
//! power, and roughly doubled rents while yields rose only modestly; a game that pays it in
//! grain teaches the apologia. Synthesis: each lords' region carries one new figure,
//! `Region::enclosed` (0 to `MAX`), the share of its commons and open strips taken into
//! consolidated farms. Its outputs are people without land (the lords' unwaged grow with it,
//! and migration already walks them to the towns where hands are wanted) and rent (the lords'
//! take rises); the harvest gain is real but small. Past `LANDLORD_ROAD` it is Brenner's bridge:
//! a lords' crisis that would have them give ground turns them into landlords instead.
//!
//! The yearly step: enclosed += `PACE` x drive x law, where drive = 1 + `DRIVE` x the traders'
//! growth over their base share (the towns' demand for grain and wool) and law is `ACT` under
//! an Enclosure act, 1 under custom and `CHARTER` under the Charter of the commons (the commons
//! come back). Nothing is saved: a save replays the game. `STRATA_ENCLOSURE=off` is the engine
//! as before, bit for bit.
use crate::history::Sim;
use crate::society::{ClassKind, Mode};

/// The most of a region's land that can be enclosed.
pub const MAX: f64 = 0.6;
/// A year's enclosing under custom, before the towns' drive.
pub const PACE: f64 = 0.002;
/// How much the traders' growth over their base share drives it.
pub const DRIVE: f64 = 2.0;
/// The law's hand: an Enclosure act races it, the Charter of the commons turns it back.
pub const ACT: f64 = 5.0;
pub const CHARTER: f64 = -2.0;
/// The lords' unwaged: their base share, and how many more each enclosed share makes.
pub const UNWAGED_BASE: f64 = 0.05;
pub const UNWAGED_PER: f64 = 0.35;
/// Consolidated farms feed a little more...
pub const YIELD: f64 = 0.15;
/// ...and the lords take money rent from enclosed land.
pub const RENT: f64 = 0.1;
/// Past this, a lords' crisis that would end with the lords giving ground ends with them turned landlords.
pub const LANDLORD_ROAD: f64 = 0.3;

/// Enclosure on (the default) or off (`STRATA_ENCLOSURE=off`).
pub fn on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_ENCLOSURE").map(|v| v != "off").unwrap_or(true))
}

/// The lords' unwaged and peasants as enclosure leaves them: the evicted labour by the day,
/// less those whose tenancies were bought out (they keep a farm). Peasants take the rest.
pub fn shares(r: &mut crate::history::Region) {
    if !on() || r.mode != Mode::Tributary {
        return;
    }
    let landless = (r.enclosed - r.tenants).max(0.0);
    if let Some(u) = r.class(ClassKind::Unwaged) {
        r.classes[u].share = UNWAGED_BASE + UNWAGED_PER * landless;
    }
    let others: f64 = r.classes.iter().filter(|c| c.kind != ClassKind::Peasants).map(|c| c.share).sum();
    if let Some(p) = r.class(ClassKind::Peasants) {
        r.classes[p].share = (1.0 - others).max(0.3);
    }
}

impl Sim {
    /// A year of enclosure in region `i` (called in the year's reckoning, after the harvest).
    pub(crate) fn enclose_year(&mut self, i: usize) {
        if !on() {
            return;
        }
        let r = &self.regions[i];
        if r.mode != Mode::Tributary {
            self.regions[i].enclosing = 0.0;
            return;
        }
        let p = r.polity;
        let law = if self.law_stands(p, "enclosure_act") {
            ACT
        } else if self.law_stands(p, "commons_charter") {
            CHARTER
        } else {
            1.0
        };
        let base = crate::history::layout(Mode::Tributary).into_iter().find(|x| x.0 == ClassKind::Traders).map(|x| x.1).unwrap_or(0.06);
        let traders = r.class(ClassKind::Traders).map(|c| r.classes[c].share).unwrap_or(base);
        let drive = 1.0 + DRIVE * (traders / base - 1.0).max(0.0);
        let r = &mut self.regions[i];
        let was = r.enclosed;
        r.enclosed = (was + PACE * drive * law).clamp(0.0, MAX);
        let d = r.enclosed - was;
        r.enclosing = d;
        r.tenants = r.tenants.min(r.enclosed);
        if d != 0.0 {
            r.capacity *= (1.0 + YIELD * r.enclosed) / (1.0 + YIELD * was);
            r.tribute = (r.tribute + RENT * d).clamp(0.03, 0.4);
        }
        shares(r);
    }

    /// Give back the commons or buy out the tenants (the hedges come down, item 439): the
    /// dilemma's own effects, `enclosed` (a share of the land given back) and `tenants` (a share
    /// of the enclosed whose tenants the treasury bought out, so they keep a farm).
    pub(crate) fn unenclose(&mut self, i: usize, var: &str, delta: f64) {
        let r = &mut self.regions[i];
        match var {
            "enclosed" => {
                let was = r.enclosed;
                r.enclosed = (was + delta).clamp(0.0, MAX);
                r.tenants = r.tenants.min(r.enclosed);
                r.capacity *= (1.0 + YIELD * r.enclosed) / (1.0 + YIELD * was);
                r.tribute = (r.tribute + RENT * (r.enclosed - was)).clamp(0.03, 0.4);
            }
            _ => r.tenants = (r.tenants + delta).clamp(0.0, r.enclosed),
        }
        shares(r);
    }
}
