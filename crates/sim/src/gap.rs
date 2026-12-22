//! The gap inside a class (item 544): what its richest tenth has over what its poorest tenth has.
//!
//! Thesis (Victoria 3): pops carry a wealth level, and wealth sorts them into strata with their
//! own weight in politics. Counter-case: Strata's classes are relations to production, and three
//! income bands laid over them would let income decide politics. Synthesis: the class stays the
//! unit and wealth works inside it. Each class keeps a hundred incomes round its mean
//! (`society::Strip::shape`); chance alone used to move them. Here the class's conditions call
//! for a gap, and each year its incomes stretch or close a little toward it: concentration
//! parts big capital from small, skill parts the trades, debt and enclosure part the strong
//! farm from the ruined one, and the laws that level do level. The poor end of a class is who
//! starves, riots and leaves (`Strip::below`), so a wider gap bites with no further rule.
//!
//! The yearly chance step is untouched and no random number is drawn here, so the engine draws
//! exactly what it drew before. `STRATA_GAP=off` gives the old chance-only drift.

use crate::history::{role, Role, Sim};
use crate::society::{ClassKind, Mode};

/// How far a class's incomes move toward the gap its conditions call for, a year.
pub const GAP_RATE: f64 = 0.15;
/// The most a year may stretch or close the incomes (the power their spread is raised to).
pub const GAP_STEP: f64 = 0.05;
/// The gap chance alone holds a class at: rulers, the middle, the rest (measured on the old drift).
pub const GAP_REST: [f64; 3] = [3.6, 2.7, 1.8];

/// Capital: the plant in a few houses' hands, and shares that let a house grow past its owner.
pub const BY_CONC: f64 = 1.2;
pub const BY_SHARES: f64 = 0.2;
pub const BY_ANTITRUST: f64 = -0.25;
/// Labour: schooling parts the skilled trades from the rest; one wage scale closes them.
pub const BY_SKILL: f64 = 0.8;
pub const BY_UNION: f64 = -0.2;
/// Those who work their own: debt and a cartel's prices ruin the weak, enclosure takes their
/// ground; cooperatives and a charter of commons hold them level.
pub const BY_DEBT: f64 = 0.35;
pub const BY_CARTEL: f64 = 0.25;
pub const BY_ENCLOSURE: f64 = 0.25;
pub const BY_COOP: f64 = -0.3;
pub const BY_COMMONS: f64 = -0.25;
/// Rent: a tax on land's value falls on the great estates first; land to the nation ends them.
pub const BY_LAND_TAX: f64 = -0.3;
pub const BY_LAND_NATION: f64 = -0.6;
/// Office: rule by experts and the cadre's own schools raise a few; rotation and levelled pay do
/// not let them rise.
pub const BY_EXPERTS: f64 = 0.3;
pub const BY_CADRE_SCHOOLS: f64 = 0.2;
pub const BY_ROTATION: f64 = -0.3;
pub const BY_LEVELLED: f64 = -0.4;

/// The causes, by the place the page names them from (`CAUSES`).
pub const CAUSES: [&str; 14] = [
    "concentration", "share companies", "the Anti-trust act", "the skilled trades", "union rights", "debt", "the cartel's prices", "enclosure",
    "cooperatives", "the charter of commons", "the land tax", "land to the nation", "rule by experts and cadre schools", "rotation and levelled pay",
];

pub fn on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_GAP").map(|v| v != "off").unwrap_or(true))
}

/// One class's wanted gap in one region, with what moves it: (cause, its weight in the gap's
/// logarithm; above nought widens).
pub struct Wanted {
    pub kind: ClassKind,
    pub gap: f64,
    pub by: Vec<(usize, f64)>,
}

impl Sim {
    /// The gap each class's conditions call for in region `i`.
    pub fn gap_wanted(&self, i: usize) -> Vec<Wanted> {
        let r = &self.regions[i];
        let all = crate::laws::laws();
        let here = self.laws_here(i);
        let law = |id: &str| here.iter().any(|&l| all[l].id == id);
        let capital = r.mode == Mode::Capitalist;
        r.classes
            .iter()
            .map(|c| {
                let mut by: Vec<(usize, f64)> = Vec::new();
                let mut add = |k: usize, x: f64| {
                    if x.abs() > 1e-9 {
                        by.push((k, x));
                    }
                };
                match c.kind {
                    ClassKind::Capital => {
                        add(0, BY_CONC * r.conc);
                        add(1, BY_SHARES * self.shares_here(i));
                        if self.trusts_here(i) == Some(0) {
                            add(2, BY_ANTITRUST);
                        }
                    }
                    ClassKind::Proletariat => {
                        add(3, BY_SKILL * (crate::trades::skill_stock(r) - crate::trades::SKILL0).max(0.0));
                        if law("union_rights") {
                            add(4, BY_UNION);
                        }
                    }
                    ClassKind::PettyOwners | ClassKind::Peasants | ClassKind::Commoners => {
                        if capital {
                            add(5, BY_DEBT * r.d.clamp(0.0, 1.5));
                            if r.conc >= crate::triangles::CARTEL_AT {
                                add(6, BY_CARTEL);
                            }
                        }
                        if law("enclosure_act") {
                            add(7, BY_ENCLOSURE);
                        }
                        if law("cooperatives") {
                            add(8, BY_COOP);
                        }
                        if law("commons_charter") {
                            add(9, BY_COMMONS);
                        }
                    }
                    ClassKind::Landlords => {
                        if law("enclosure_act") {
                            add(7, BY_ENCLOSURE);
                        }
                        match self.land_here(i) {
                            Some(1) => add(10, BY_LAND_TAX),
                            Some(2) => add(11, BY_LAND_NATION),
                            _ => {}
                        }
                    }
                    ClassKind::Cadre => {
                        add(12, if law("experts") { BY_EXPERTS } else { 0.0 } + if law("cadre_schools") { BY_CADRE_SCHOOLS } else { 0.0 });
                        add(13, if law("rotation") { BY_ROTATION } else { 0.0 } + if law("levelled_pay") { BY_LEVELLED } else { 0.0 });
                    }
                    _ => {}
                }
                let rest = rest_of(role(c.kind));
                let gap = crate::det::exp(crate::det::ln(rest) + by.iter().map(|x| x.1).sum::<f64>()).clamp(1.2, 20.0);
                Wanted { kind: c.kind, gap, by }
            })
            .collect()
    }
}

/// The gap past which a class stops acting as one, as a multiple of the gap chance holds it at.
pub const SPLIT_FROM: f64 = 1.25;
/// The most of a year's gathering a class loses to its own division, reached at twice that gap.
pub const SPLIT_MOST: f64 = 0.5;

fn rest_of(role: Role) -> f64 {
    match role {
        Role::Ruling => GAP_REST[0],
        Role::Middle => GAP_REST[1],
        _ => GAP_REST[2],
    }
}

/// How far a class is split by its own gap: nought up to `SPLIT_FROM` times its resting gap,
/// then rising to `SPLIT_MOST` at twice that. The share of a year's gain in organisation the
/// class loses (a labour aristocracy is a brake on the unions; big capital does not speak for
/// small), and how far its ends lean apart on a law.
pub fn split(gap: f64, role: Role) -> f64 {
    let from = rest_of(role) * SPLIT_FROM;
    if gap <= from {
        return 0.0;
    }
    (crate::det::ln(gap / from) / std::f64::consts::LN_2).clamp(0.0, 1.0) * SPLIT_MOST
}

/// How far a wholly split class's stance on a law moves toward the stance of the class its rich
/// end resembles (at `SPLIT_MOST` the class's reading is a quarter the other's).
pub const LEAN_APART: f64 = 0.5;

/// The class a class's rich end resembles under an order: the middle class for those who work
/// (the rulers where the order has no middle), the rulers for the middle. None for the rulers
/// and the unwaged.
pub fn above(mode: Mode, kind: ClassKind) -> Option<ClassKind> {
    match (mode, kind) {
        (Mode::Tributary, ClassKind::Peasants) => Some(ClassKind::Traders),
        (Mode::Tributary, ClassKind::Traders) => Some(ClassKind::Lords),
        (Mode::Capitalist, ClassKind::Proletariat) => Some(ClassKind::PettyOwners),
        (Mode::Capitalist, ClassKind::PettyOwners) => Some(ClassKind::Capital),
        (Mode::Communal, ClassKind::Commoners) => Some(ClassKind::Cadre),
        (Mode::Directorate, ClassKind::Proletariat) => Some(ClassKind::Cadre),
        _ => None,
    }
}

impl Sim {
    /// How far class `kind` is split in realm `p` (`split`), weighed by its people in each region.
    pub fn split_in(&self, p: usize, kind: ClassKind) -> f64 {
        let (mut n, mut s) = (0.0, 0.0);
        for r in self.regions.iter().filter(|r| r.polity == p) {
            if let Some(c) = r.classes.iter().find(|c| c.kind == kind) {
                let w = r.pop * c.share;
                n += w;
                s += w * split(c.gap(), role(kind));
            }
        }
        if n > 0.0 {
            s / n
        } else {
            0.0
        }
    }
}

/// What an answer does to a class's incomes at one stroke: the power they are raised to.
pub const ANSWER_CLOSE: f64 = 0.75;
pub const ANSWER_PART: f64 = 1.2;

impl Sim {
    /// The answer to a class dividing (`dilemmas.txt`, craft_union and strong_farms): 1 draws
    /// labour's incomes together, 2 parts them, 3 draws together those who work their own, 4
    /// parts them.
    pub(crate) fn gap_answer(&mut self, i: usize, kind: u8) {
        let r = &mut self.regions[i];
        let who = if kind <= 2 { r.exploited() } else { r.classes.iter().position(|c| matches!(role(c.kind), Role::Middle)) };
        if let Some(c) = who {
            let k = if kind % 2 == 1 { ANSWER_CLOSE } else { ANSWER_PART };
            for s in r.classes[c].shape.iter_mut() {
                *s = crate::det::pow(s.max(1e-9), k);
            }
            crate::society::normalise(&mut r.classes[c].shape);
        }
    }
}

/// A year's step of a class's incomes toward the gap its conditions call for: every income is
/// raised to one power, a little over one to part them, a little under to close them. The mean
/// is put back to one by the caller (`society::normalise`).
pub fn stretch(shape: &mut [f64], now: f64, want: f64) {
    let (a, b) = (crate::det::ln(now.max(1.05)), crate::det::ln(want.max(1.05)));
    let k = (1.0 + GAP_RATE * (b / a - 1.0)).clamp(1.0 - GAP_STEP, 1.0 + GAP_STEP);
    for s in shape.iter_mut() {
        *s = crate::det::pow(s.max(1e-9), k);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn a_class_at_rest_is_whole_and_a_class_far_apart_is_split() {
        assert_eq!(split(GAP_REST[2], Role::Exploited), 0.0);
        assert_eq!(split(GAP_REST[0] * SPLIT_FROM, Role::Ruling), 0.0);
        let half = split(GAP_REST[2] * SPLIT_FROM * 2.0, Role::Exploited);
        assert!((half - SPLIT_MOST).abs() < 1e-6, "{half}");
        assert!(split(40.0, Role::Middle) <= SPLIT_MOST + 1e-9);
    }
    #[test]
    fn incomes_stretch_toward_the_gap_called_for() {
        let mut shape: Vec<f64> = (0..100).map(|i| 0.5 + i as f64 / 99.0).collect();
        let gap = |v: &[f64]| v[90..].iter().sum::<f64>() / v[..10].iter().sum::<f64>();
        let was = gap(&shape);
        stretch(&mut shape, was, was * 2.0);
        assert!(gap(&shape) > was, "wider called for, wider got");
        let wide = gap(&shape);
        stretch(&mut shape, wide, 1.2);
        assert!(gap(&shape) < wide, "closer called for, closer got");
    }
}
