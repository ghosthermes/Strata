//! Tiers of government (item 930): who holds each region's offices, and what they keep.
//!
//! Design approved by Ghosthermes on 2026-12-24 (https://claude.ai/artifact/7VpmVGXw41uMwRPy35WiJC).
//!
//! Thesis: give every province a vote on the realm's laws. Counter-case, measured on sixteen
//! worlds: a province's classes would reject a law the realm backs 2% of the time under capital,
//! 8% under the councils and never under the Directorate, so the vote would change nothing.
//! Synthesis: a tier's say comes from what it holds. Every region under an order has a local
//! body, and every region but the seat a provincial government too. Each belongs to the class
//! strong enough there to hold it, and between them they keep back part of the take.
//!
//! SLICE 1, a reading: this module writes only `Sim::kept`, which nothing in the engine reads,
//! and it draws no random number, so a world runs bit for bit as it did without it.

use crate::history::{role, Role, Sim};
use crate::laws::{CLOUT_MEANS, CLOUT_PROPERTY};
use crate::society::{ClassKind, Mode};

/// A local body counts property and means at this much of what the centre does: it rests more on
/// the people who live there. (At a quarter the ruled held 39% of capital's local bodies and 80%
/// of the Directorate's; at a half, 2% and 22%.)
pub const LOCAL_PROPERTY: f64 = 0.5;
/// The share of the seats at which the ruled hold an office.
pub const MAJORITY: f64 = 0.5;

/// The share of the take the law lets a region keep, while no law speaks of it.
pub const LEGAL_CUSTOM: f64 = 0.15;
/// How far the holders' organisation, less the centre's reach, moves the share from the law's.
pub const PULL: f64 = 0.6;
pub const KEPT_MIN: f64 = 0.02;
pub const KEPT_MAX: f64 = 0.5;
/// How far the share moves toward what its causes call for, a year.
pub const KEPT_RATE: f64 = 0.1;

/// The centre's reach: its rulers' organisation, consent here, a level of courts, and a people
/// of another speech than the seat's.
pub const REACH_ORG: f64 = 0.5;
pub const REACH_CONSENT: f64 = 0.5;
pub const REACH_COURTS: f64 = 0.1;
pub const REACH_FOREIGN: f64 = -0.15;

/// How an office's holders stand to the order the region lives under.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Stand {
    /// The class the order belongs to: under the councils, the commoners.
    Rulers,
    /// Another class that owns or directs: landlords, petty owners, the councils' cadre.
    Others,
    /// The class the order lives on.
    Ruled,
}

/// One office in one region.
#[derive(Clone, Copy, Debug)]
pub struct Office {
    pub holder: ClassKind,
    pub stand: Stand,
    /// The holders' organisation, 0 to 1.
    pub org: f64,
    /// The share of its seats the ruled have.
    pub ruled: f64,
}

/// What a region keeps, and why.
#[derive(Clone, Copy, Debug)]
pub struct Tiers {
    /// None in the seat, which the centre governs itself.
    pub province: Option<Office>,
    pub local: Office,
    /// The share kept now, the share its causes call for, and the share the law allows.
    pub kept: f64,
    pub target: f64,
    pub legal: f64,
    /// What moves the target from the law's share, in shares of the take: the holders'
    /// organisation, the centre's, consent, the courts, another speech.
    pub by: [f64; 5],
}

/// Who holds an office, by its class clout (`Sim::clout_weighed`).
fn office(mode: Mode, clout: &[(ClassKind, f64, f64, f64)]) -> Option<Office> {
    let below = |k: ClassKind| matches!(role(k), Role::Exploited | Role::Unwaged);
    let ruled: f64 = clout.iter().filter(|c| below(c.0)).map(|c| c.1).sum();
    // (the clout list is sorted, strongest first)
    let own = clout.iter().find(|c| !below(c.0));
    let working = clout.iter().find(|c| role(c.0) == Role::Exploited);
    let c = if ruled > MAJORITY { working.or(own) } else { own.or(working) }?;
    let stand = match (mode, c.0) {
        (Mode::Communal, ClassKind::Commoners) => Stand::Rulers,
        (Mode::Communal, _) => Stand::Others,
        (Mode::Tributary, ClassKind::Lords) | (Mode::Capitalist, ClassKind::Capital) | (Mode::Directorate, ClassKind::Cadre) => Stand::Rulers,
        (_, k) if below(k) => Stand::Ruled,
        _ => Stand::Others,
    };
    Some(Office { holder: c.0, stand, org: c.3, ruled })
}

impl Sim {
    /// Region `i`'s tiers of government, or none where no order stands.
    pub fn tiers(&self, i: usize) -> Option<Tiers> {
        let r = &self.regions[i];
        if r.mode == Mode::Collapsed || r.pop <= 0.0 {
            return None;
        }
        let p = r.polity;
        let cap = self.capital_of(p);
        let local = office(r.mode, &self.clout_weighed(&[i], CLOUT_PROPERTY * LOCAL_PROPERTY, CLOUT_MEANS * LOCAL_PROPERTY))?;
        let province = if i == cap { None } else { office(r.mode, &self.clout_in(&[i])) };
        // (two offices share what a province keeps, and pull on it alike)
        let org = province.map(|o| (o.org + local.org) / 2.0).unwrap_or(local.org);
        let c = &self.regions[cap];
        let centre = c.ruling().map(|k| c.classes[k].org).unwrap_or(0.0);
        let courts = r.app[crate::superstructure::COURTS] as f64 * self.staffed(p);
        let foreign = self.world.regions[i].culture != self.world.regions[cap].culture;
        let by = [
            PULL * org,
            -PULL * REACH_ORG * centre,
            -PULL * REACH_CONSENT * self.consent_at(i),
            -PULL * REACH_COURTS * courts,
            if foreign { -PULL * REACH_FOREIGN } else { 0.0 },
        ];
        let legal = LEGAL_CUSTOM;
        let target = (legal + by.iter().sum::<f64>()).clamp(KEPT_MIN, KEPT_MAX);
        let kept = self.kept.get(i).copied().filter(|&k| k > 0.0).unwrap_or(target);
        Some(Tiers { province, local, kept, target, legal, by })
    }

    /// A year of the kept shares. A region that has just come under an order starts at what its
    /// causes call for.
    pub(crate) fn tiers_year(&mut self) {
        self.kept = (0..self.regions.len()).map(|i| self.tiers(i).map(|t| t.kept + KEPT_RATE * (t.target - t.kept)).unwrap_or(0.0)).collect();
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::world::{generate_gen, regions_of, PINNED};

    fn world(seed: u64, years: i32) -> Sim {
        let mut sim = Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed);
        for y in 1..=years {
            sim.step(y);
        }
        sim
    }

    /// Every region under an order has a local body; only the seat lacks a provincial
    /// government; the share stays inside its bounds and is the law's share plus its causes.
    #[test]
    fn every_order_has_its_tiers() {
        let (mut seats, mut provinces) = (0, 0);
        for seed in [3, 5] {
            let sim = world(seed, 160);
            for i in 0..sim.regions.len() {
                let Some(t) = sim.tiers(i) else {
                    assert_eq!(sim.regions[i].mode, Mode::Collapsed);
                    continue;
                };
                let seat = sim.capital_of(sim.regions[i].polity) == i;
                assert_eq!(t.province.is_none(), seat, "region {i}");
                if seat { seats += 1 } else { provinces += 1 }
                assert!((KEPT_MIN..=KEPT_MAX).contains(&t.kept) && (KEPT_MIN..=KEPT_MAX).contains(&t.target));
                let sum = (t.legal + t.by.iter().sum::<f64>()).clamp(KEPT_MIN, KEPT_MAX);
                assert!((sum - t.target).abs() < 1e-12);
                for o in t.province.iter().chain([&t.local]) {
                    assert!((0.0..=1.0).contains(&o.ruled));
                    assert_eq!(o.ruled > MAJORITY, matches!(role(o.holder), Role::Exploited), "region {i}: {o:?}");
                }
            }
        }
        assert!(seats > 0 && provinces > 0, "{seats} seats, {provinces} provinces: the worlds show both");
    }

    /// Each cause moves the share the way the design says.
    #[test]
    fn each_cause_moves_it_its_own_way() {
        let mut sim = world(3, 160);
        let i = (0..sim.regions.len()).find(|&i| sim.tiers(i).map(|t| t.province.is_some() && t.target > KEPT_MIN + 0.05 && t.target < KEPT_MAX - 0.15).unwrap_or(false)).expect("a province with room to move");
        let cap = sim.capital_of(sim.regions[i].polity);
        let was = sim.tiers(i).unwrap();
        let read = |sim: &Sim| sim.tiers(i).unwrap().target;

        let k = sim.regions[cap].ruling().unwrap();
        let org = sim.regions[cap].classes[k].org;
        sim.regions[cap].classes[k].org = org * 0.8;
        assert!(read(&sim) > was.target, "rulers who pull apart at the seat reach less far");
        sim.regions[cap].classes[k].org = org;

        let h = sim.hegs[i];
        sim.hegs[i] = h * 0.8;
        assert!(read(&sim) > was.target, "a region that consents less keeps more");
        sim.hegs[i] = h;

        // (every class here at once, so that the holders stay the holders)
        let mut looser = sim.clone();
        looser.regions[i].classes.iter_mut().for_each(|c| c.org *= 0.8);
        assert!(read(&looser) < was.target, "holders who pull apart keep less");

        let mut courts = sim.clone();
        courts.regions[i].app[crate::superstructure::COURTS] = 2;
        let p = courts.regions[i].polity;
        courts.intel[p].n = 100.0;
        assert!(read(&courts) < was.target, "courts carry the centre further");
        assert_eq!(read(&sim), was.target);

        let foreign = |sim: &Sim| sim.world.regions[i].culture != sim.world.regions[cap].culture;
        assert_eq!(was.by[4] > 0.0, foreign(&sim), "another speech keeps more, the same speech is no cause");
    }

    /// The share goes a tenth of the way a year, and never past.
    #[test]
    fn it_moves_a_tenth_of_the_way() {
        let mut sim = world(3, 80);
        let i = (0..sim.regions.len()).find(|&i| sim.tiers(i).is_some()).unwrap();
        let target = sim.tiers(i).unwrap().target;
        sim.kept[i] = KEPT_MAX;
        sim.tiers_year();
        assert!((sim.kept[i] - (KEPT_MAX + KEPT_RATE * (target - KEPT_MAX))).abs() < 1e-12);
        sim.kept[i] = 0.0;
        sim.tiers_year();
        assert_eq!(sim.kept[i], target, "a new order starts at what its causes call for");
    }

    /// Nothing reads the share: a world where it is spoiled every year runs bit for bit the same.
    #[test]
    fn nothing_acts_on_it() {
        let (mut a, mut b) = (world(3, 0), world(3, 0));
        for y in 1..=90 {
            a.step(y);
            b.step(y);
            b.kept.iter_mut().for_each(|k| *k = KEPT_MAX);
        }
        for (x, z) in a.regions.iter().zip(&b.regions) {
            assert_eq!(x.pop.to_bits(), z.pop.to_bits());
            assert_eq!(x.tools.to_bits(), z.tools.to_bits());
            assert_eq!(x.unrest.to_bits(), z.unrest.to_bits());
        }
    }
}
