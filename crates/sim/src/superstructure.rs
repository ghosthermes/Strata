//! The superstructure, slice 1 (item 429): hegemony read. Consent, hegemony, the fit and
//! compliance of the laws in force, and the hour are computed and shown. Nothing acts yet:
//! every figure here is read from what the engine already holds, and nothing writes back, so a
//! world runs bit for bit as before (the sums say so).
//!
//! Thesis (Victoria 3, Crusader Kings 3): legitimacy is one number, raised by decree.
//! Counter (Gramsci): rule is consent armoured by coercion, and consent is read, not decreed.
//! A class reads its world partly through the ruling creed and partly through its own; how
//! far the two agree on the laws actually in force is how far it consents.
//! Synthesis: consent per class from clarity and the creeds' stances on the laws in force;
//! hegemony as consent over everyone outside the ruling class; the hour from how fettered the
//! forces are and how near a crisis stands. Slice 2 makes hegemony act (collection, the cost
//! of force, compliance); slice 1 only lets the player see it.

use crate::causes::{creed_of, creeds};
use crate::history::Sim;
use crate::laws::{laws, stance_in};
use crate::society::ClassKind;

/// Hegemony under which a region is in organic crisis, when no rival creed holds the reading
/// of half the ruled: the old cannot rule and the new cannot be born.
pub const ORGANIC: f64 = 0.35;
/// The hour's bands: settled under, open over.
pub const STIRRING: f64 = 0.9;
pub const OPEN: f64 = 1.5;
/// The share of the way to a crisis from which the risk counts toward the hour.
pub const RISK_FROM: f64 = 0.5;

/// One class's consent in a region.
#[derive(Clone, Debug)]
pub struct Consent {
    pub kind: ClassKind,
    /// Its share of the region's people.
    pub share: f64,
    /// The share of its reading done through its own creed (0.5 + 0.5 x clarity).
    pub own: f64,
    /// How far the ruling creed agrees with its own on the laws in force, 0 to 1.
    pub agree: f64,
    /// Consent, 0 to 1: (1 - own) + own x agree.
    pub consent: f64,
    /// Its own creed (index into `creeds()`).
    pub creed: usize,
    /// The laws in force on which its creed and the ruling creed stand furthest apart (up to 3).
    pub against: Vec<usize>,
}

/// A region's hegemony read.
#[derive(Clone, Debug)]
pub struct Read {
    /// The ruling creed (None where no creed leads toward the region's order: collapse).
    pub ruling: Option<usize>,
    pub classes: Vec<Consent>,
    /// Consent averaged by people over everyone outside the ruling class.
    pub hegemony: f64,
    /// The hour, 0.5 to 2, and what raised it: layer 2's fetter and the crisis risk's share.
    pub hour: f64,
    pub fetter: f64,
    pub risk: f64,
    /// The largest share of the ruled any rival creed holds the reading of.
    pub rival: f64,
    /// That creed (None where every ruled class holds the ruling creed).
    pub rival_creed: Option<usize>,
    pub organic: bool,
}

/// The hour's name: 0 settled, 1 stirring, 2 open.
pub fn band(hour: f64) -> u8 {
    if hour > OPEN {
        2
    } else if hour >= STIRRING {
        1
    } else {
        0
    }
}

/// How far two creeds agree over a set of laws: 1 - mean |stance gap| / 2 (stances run -1..1),
/// 0.5 where no law in force names a creed. With the laws furthest apart, worst first.
fn agreement(ruling: usize, own: usize, in_force: &[usize]) -> (f64, Vec<usize>) {
    let mut gaps: Vec<(f64, usize)> = in_force
        .iter()
        .filter(|&&l| !laws()[l].creeds.is_empty())
        .map(|&l| {
            let st = &laws()[l].creeds;
            ((st[ruling] - st[own]).abs() / 2.0, l)
        })
        .collect();
    if gaps.is_empty() {
        return (0.5, vec![]);
    }
    let a = 1.0 - gaps.iter().map(|g| g.0).sum::<f64>() / gaps.len() as f64;
    gaps.sort_by(|x, y| y.0.total_cmp(&x.0).then(x.1.cmp(&y.1)));
    (a.clamp(0.0, 1.0), gaps.iter().filter(|g| g.0 > 0.25).take(3).map(|g| g.1).collect())
}

impl Sim {
    /// The laws in force where region `i` is.
    pub fn laws_here(&self, i: usize) -> Vec<usize> {
        (0..laws().len()).filter(|&l| self.law_in_force(i, l)).collect()
    }

    /// Region `i`'s hegemony read (see the module's note).
    pub fn hegemony(&self, i: usize, year: i32) -> Read {
        let r = &self.regions[i];
        let ruling = creeds().iter().position(|c| c.toward == r.mode);
        let in_force = self.laws_here(i);
        let rc = r.ruling();
        let mut classes = vec![];
        for (n, c) in r.classes.iter().enumerate() {
            if c.share <= 0.0 || Some(n) == rc {
                continue;
            }
            let creed = creed_of(c.kind);
            let own = 0.5 + 0.5 * c.clarity.clamp(0.0, 1.0);
            let (agree, against) = match ruling {
                Some(k) if k == creed => (1.0, vec![]),
                Some(k) => agreement(k, creed, &in_force),
                None => (0.0, vec![]),
            };
            let consent = match ruling {
                Some(k) if k == creed => 1.0,
                Some(_) => (1.0 - own) + own * agree,
                None => 0.0,
            };
            classes.push(Consent { kind: c.kind, share: c.share, own, agree, consent, creed, against });
        }
        let people: f64 = classes.iter().map(|c| c.share).sum::<f64>();
        let hegemony = if people > 0.0 { classes.iter().map(|c| c.share * c.consent).sum::<f64>() / people } else { 1.0 };
        // A rival creed's hold on the ruled: the reading its classes do through it.
        let mut held = vec![0.0; creeds().len()];
        for c in &classes {
            if Some(c.creed) != ruling {
                held[c.creed] += c.share * c.own;
            }
        }
        let top = (0..held.len()).filter(|&k| held[k] > 0.0).max_by(|&a, &b| held[a].total_cmp(&held[b]).then(b.cmp(&a)));
        let rival = match top {
            Some(k) if people > 0.0 => held[k] / people,
            _ => 0.0,
        };
        let fetter = r.tri.tension[1].clamp(0.0, 1.0);
        // Thesis (the design's starting value): the risk's share of the way to breaking, whole.
        // Counter (measured, examples/hegemony.rs): the engine's realms stand half to three
        // quarters of the way to a crisis in ordinary decades (median 0.55 to 0.89), so read
        // whole it called four regions in five open in every century, and an hour that is always
        // open tells the player nothing about when to spend. Synthesis: a crisis counts toward the
        // hour only past halfway to breaking (RISK_FROM), and in full at the brink.
        let risk = ((self.risk(i, year).near - RISK_FROM) / (1.0 - RISK_FROM)).clamp(0.0, 1.0);
        let hour = (0.5 + 1.5 * fetter.max(risk)).clamp(0.5, 2.0);
        let organic = ruling.is_some() && hegemony < ORGANIC && rival < 0.5;
        Read { ruling, classes, hegemony, hour, fetter, risk, rival, rival_creed: top, organic }
    }

    /// How far the balance of class forces in realm `p` backs law `l`, 0 to 1: one half, plus
    /// half the clout-weighted stances (as a bill is backed). 0.5 for a law that names no creed.
    pub fn fit(&self, p: usize, l: usize) -> f64 {
        if laws()[l].creeds.is_empty() {
            return 0.5;
        }
        let mode = self.regions[self.polities[p].capital_region].mode;
        let s: f64 = self.clout_in(&self.law_realm(p)).iter().map(|c| c.1 * stance_in(mode, c.0, c.2, l)).sum();
        (0.5 + 0.5 * s).clamp(0.0, 1.0)
    }

    /// A law's compliance in a region of hegemony `h`: 0.3 + 0.7 x (half its fit, half `h`).
    /// Read only in slice 1; slice 2 makes a law's effects on the ruled work at it.
    pub fn compliance(fit: f64, h: f64) -> f64 {
        0.3 + 0.7 * (0.5 * fit + 0.5 * h)
    }
}
