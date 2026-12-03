//! Heuristics for the slowest rotor: "relativity instead of quantum gravity".
//!
//! The metabolism rotor (people, land, hunger) moves on Braudel's longest tempo. Its
//! costly step is reading every class's 100-cell strip to count who is below a line.
//! A heuristic here is a stand-in fitted from the full model's own output, never
//! written by hand. For each class in each region it learns
//!     logit(share below line) ~ a + b * ln(line / mean income)
//! while the full model runs. Once it has seen enough, it answers instead of the strip,
//! but only for inputs inside the range it was trained on. Every few years it checks
//! itself against the full model, and it hands control back when it errs or when the
//! world moves outside what it has seen.

use crate::det::Det;
#[derive(Clone, Debug, Default)]
pub struct Fit {
    n: f64,
    sx: f64,
    sy: f64,
    sxx: f64,
    sxy: f64,
    xmin: f64,
    xmax: f64,
    a: f64,
    b: f64,
    /// Is the stand-in answering right now?
    pub active: bool,
    /// Worst error seen at the last check.
    pub err: f64,
    pub checked: i32,
}

/// Samples needed before a fit may take over, and its error budget.
pub const MIN_SAMPLES: f64 = 24.0;
/// (0.04 until 0.59.0: with trade following prices the stand-ins answered within 0.04 yet left
/// population 11% higher over 48 worlds; at 0.03 they hand back sooner and stay within the test.)
pub const MAX_ERR: f64 = 0.03;
pub const CHECK_EVERY: i32 = 8;

fn logit(y: f64) -> f64 {
    let y = y.clamp(0.005, 0.995);
    (y / (1.0 - y)).dln()
}

impl Fit {
    pub fn new() -> Self {
        Fit {
            xmin: f64::MAX,
            xmax: f64::MIN,
            ..Default::default()
        }
    }

    /// Learn from one answer of the full model.
    pub fn observe(&mut self, x: f64, y: f64) {
        let ly = logit(y);
        self.n += 1.0;
        self.sx += x;
        self.sy += ly;
        self.sxx += x * x;
        self.sxy += x * ly;
        self.xmin = self.xmin.min(x);
        self.xmax = self.xmax.max(x);
        let den = self.n * self.sxx - self.sx * self.sx;
        if den.abs() > 1e-9 {
            self.b = (self.n * self.sxy - self.sx * self.sy) / den;
            self.a = (self.sy - self.b * self.sx) / self.n;
        }
    }

    pub fn raw(&self, x: f64) -> f64 {
        // The fit never saw anything outside 0.5% to 99.5% (see `logit`), so it cannot tell
        // "nobody" from "almost nobody". Left alone it answered that half a percent were
        // starving where no one was, and that drag, tiny each year, cost a world a sixth of
        // its people over three centuries. At the edges it answers nobody, or everybody.
        let p = 1.0 / (1.0 + (-(self.a + self.b * x)).dexp());
        if p < 0.0075 {
            0.0
        } else if p > 0.9925 {
            1.0
        } else {
            p
        }
    }

    /// The stand-in's answer, or None when the full model must run.
    pub fn predict(&self, x: f64) -> Option<f64> {
        let margin = 0.05 * (self.xmax - self.xmin).abs();
        if self.active && x >= self.xmin - margin && x <= self.xmax + margin {
            Some(self.raw(x))
        } else {
            None
        }
    }

    /// Compare with the full model; switch on when good, hand back when not.
    pub fn check(&mut self, x: f64, truth: f64, year: i32) {
        self.err = (self.raw(x) - truth).abs();
        self.checked = year;
        self.active = self.n >= MIN_SAMPLES && self.err <= MAX_ERR;
    }
}
