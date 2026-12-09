//! Births and deaths by class (item 441; design "Strata's remaining 1.0 systems", part 2).
//!
//! Thesis (Victoria 3): birth and death rates fall as each pop's standard of living rises.
//! Counter (Marx, Capital I ch. 25; Engels, 1845): one rate per region hides the class gap in
//! who dies; but a model where workers' births swell the proletariat is Malthus by the back
//! door, since capital's surplus population is made by accumulation. Synthesis: rates by
//! class, shares by structure. Each class grows or shrinks by its own income and its own
//! starving share; the region grows by their people-weighted sum; the order and its plant still
//! decide who owns and who works, so more workers' children mean more hands for the order to
//! place, not more proletarians by birth.
//!
//! Calibration (the first draft, (tools/6)² births against a fixed death floor, left 297k
//! people at year 300 where the single rate left 937k): each class takes the single rate's own
//! curve on its own income, so a region whose classes all live alike grows as before, and the
//! gap between them is what is new.

use crate::history::Region;
use crate::society::ClassKind;

/// Deaths a year added by a class's starving share (as the single rate had).
pub const STARVE_DEATH: f64 = 0.12;

/// `STRATA_BIRTHS=off`: the old single rate on the region's mean income, bit for bit.
pub fn on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_BIRTHS").map(|x| x != "off").unwrap_or(true))
}

/// What a child is to the household, against the mean household's 1.
pub fn weight(k: ClassKind) -> f64 {
    match k {
        // children are hands on the family's land
        ClassKind::Peasants => 1.15,
        // they earn from young, and there is nothing to inherit
        ClassKind::Proletariat | ClassKind::Unwaged | ClassKind::Commoners => 1.0,
        // a shop or workshop goes to one heir
        ClassKind::PettyOwners | ClassKind::Traders => 0.85,
        // property passes whole; few heirs
        ClassKind::Lords | ClassKind::Capital | ClassKind::Landlords | ClassKind::Cadre => 0.7,
    }
}

/// The single rate's curve: growth a year at mean income `inc`, with `fewer` the fall in births
/// as the works grow and `starving` the share below the hunger line.
pub fn curve(inc: f64, fewer: f64, starving: f64) -> f64 {
    let room = (0.02 * (inc - 1.15)).clamp(-0.01, 0.022);
    (if room > 0.0 { room * fewer } else { room }) - starving * STARVE_DEATH
}

/// Each class's net growth a year, from its income and its shares starving (`below[k][0]`).
pub fn by_class(r: &Region, below: &[[f64; 2]]) -> Vec<f64> {
    let tooled = r.tools / 6.0;
    let fewer = 1.0 / (1.0 + tooled * tooled);
    r.classes
        .iter()
        .zip(below)
        .map(|(c, b)| {
            let room = (0.02 * (c.income - 1.15)).clamp(-0.01, 0.022);
            (if room > 0.0 { room * fewer * weight(c.kind) } else { room }) - b[0] * STARVE_DEATH
        })
        .collect()
}

/// The region's growth this year: the people-weighted sum of its classes'.
pub fn growth(r: &Region, below: &[[f64; 2]]) -> f64 {
    let g = by_class(r, below);
    let all: f64 = r.classes.iter().map(|c| c.share).sum::<f64>().max(1e-9);
    r.classes.iter().zip(&g).map(|(c, x)| c.share * x).sum::<f64>() / all
}
