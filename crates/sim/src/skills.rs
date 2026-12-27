//! Skills that travel (item 440; design approved by Raven on 6 December 2026:
//! https://claude.ai/artifact/NtXi1JCGerr34mu4BJf7ou, section 4).
//!
//! Thesis (diffusion, as most strategy games do it, and mainstream growth theory's
//! convergence): technology spreads to neighbours over time, so laggards catch up. Counter:
//! tools in this engine are means of production, not ideas; machines are built or bought out
//! of surplus, and history shows divergence as often as convergence (Frank's development of
//! underdevelopment, the Great Divergence). A free spread of tools would teach that
//! backwardness cures itself. Synthesis: what is free is kept apart from what costs. Know-how
//! leaks along the trade lanes and over the borders; machines cost. The leak raises what each
//! unit of a region's own investment buys, so catching up still takes accumulation: Trotsky's
//! uneven and combined development, the latecomer installing the newest plant at once.
//!
//! The rule adds no state but the engineers' years: the year's investment in tools is
//! multiplied by 1 + `LEAK` x gap x reach, where gap = min(1, ln(frontier / own tools)) (0
//! where the region leads), the frontier is the mean of its land neighbours' and lane
//! partners' tools (partners weighted by the goods that crossed, a partner behind a tariff or
//! mercantilism at half, none across a war), and reach = `REACH0` + (1 - `REACH0`) x the
//! school level / 3. Migrants carry skill too: proletarians and petty owners arriving from a
//! region with better tools raise the tools here by `CARRY` x their share of the people x the
//! gap. `LEAK` was drafted at 0.8 and halved: at 0.8 late capital's tools rose 40% and the
//! Weaving mill and the Mine stopped biting (rule 295). `STRATA_SKILLS=off` is the engine as
//! before, bit for bit.
use crate::history::Sim;
use crate::libm::log;
use crate::society::ClassKind;

/// How much the gap can raise what investment buys, at full reach.
pub const LEAK: f64 = 0.4;
/// The reach of a region with no school.
pub const REACH0: f64 = 0.3;
/// How much a lane partner counts against a land neighbour, at its whole share of the lanes.
pub const LANE: f64 = 2.0;
/// A partner behind a tariff or mercantilism counts at this much (Britain banned the export of
/// machinery and skilled artisans until 1843).
pub const SHUT: f64 = 0.5;
/// What skilled arrivals carry: tools rise by this x their share of the people x the gap.
pub const CARRY: f64 = 0.5;
/// The years the foreign engineers stay (Hire foreign engineers, Buy the foreign plant).
pub const ENGINEERS: f64 = 5.0;

/// Skills on (the default) or off (`STRATA_SKILLS=off`).
pub fn on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_SKILLS").map(|v| v != "off").unwrap_or(true))
}

impl Sim {
    /// The tools of the regions region `i` learns from, against its own: (frontier, best partner).
    pub fn frontier(&self, i: usize) -> (f64, f64) {
        let n = self.regions.len();
        let p = self.regions[i].polity;
        let modes: Vec<crate::society::Mode> = (0..self.polities.len()).map(|q| if self.polities[q].alive { self.polity_mode(q) } else { crate::society::Mode::Collapsed }).collect();
        let shut = |q: usize| matches!(self.trade_policy(q, &modes), Some(1) | Some(2) | Some(3));
        let mut w = vec![0.0; n];
        for &(j, sea) in &self.links_of[i] {
            if !sea {
                w[j] += 1.0;
            }
        }
        let lanes: Vec<(usize, f64)> = self
            .carried
            .iter()
            .filter(|l| l.0 == i || l.1 == i)
            .map(|l| (if l.0 == i { l.1 } else { l.0 }, l.3.iter().map(|q| q.abs()).sum::<f64>()))
            .collect();
        let all: f64 = lanes.iter().map(|x| x.1).sum();
        if all > 0.0 {
            for (j, v) in lanes {
                w[j] += LANE * v / all;
            }
        }
        let (mut sum, mut tot, mut best) = (0.0, 0.0, 0.0f64);
        for j in 0..n {
            if w[j] <= 0.0 || j == i {
                continue;
            }
            let q = self.regions[j].polity;
            if q != p && self.at_war(p, q) {
                continue;
            }
            let wj = w[j] * if q != p && shut(q) { SHUT } else { 1.0 };
            sum += wj * self.regions[j].tools;
            tot += wj;
            best = best.max(self.regions[j].tools);
        }
        (if tot > 0.0 { sum / tot } else { 0.0 }, best)
    }

    /// What the know-how leaking into region `i` multiplies its investment in tools by this year.
    pub fn learning(&self, i: usize) -> f64 {
        if !on() {
            return 1.0;
        }
        let r = &self.regions[i];
        let (mean, best) = self.frontier(i);
        // the engineers bring the best partner's plant and double what the region takes in
        let hired = r.engineers > 0.0;
        let front = if hired { best } else { mean };
        let gap = if front > r.tools && r.tools > 0.0 { log(front / r.tools).min(1.0) } else { 0.0 };
        let reach = (REACH0 + (1.0 - REACH0) * (r.level(crate::works::SCHOOL) as f64 / 3.0).min(1.0)) * if hired { 2.0 } else { 1.0 };
        1.0 + LEAK * gap * reach
    }

    /// The year's learning for every region, read before any region's year is reckoned (read
    /// all, then write: the order the regions are reckoned in changes nothing).
    pub(crate) fn learn_year(&mut self) {
        if !on() {
            self.learn.clear();
            return;
        }
        self.learn = (0..self.regions.len()).map(|i| self.learning(i)).collect();
        for r in self.regions.iter_mut() {
            r.engineers = (r.engineers - 1.0).max(0.0);
        }
    }

    /// Skill in the migrants' hands (after the year's movement of people): proletarians and
    /// petty owners who came from a region with better tools raise the tools where they came.
    pub(crate) fn carried_skill(&mut self) {
        if !on() {
            return;
        }
        let n = self.regions.len();
        let mut rise = vec![0.0; n];
        for m in &self.moves {
            if !matches!(m.class, ClassKind::Proletariat | ClassKind::PettyOwners) {
                continue;
            }
            let (from, to) = (&self.regions[m.from], &self.regions[m.to]);
            if from.tools > to.tools && to.tools > 0.0 {
                let gap = log(from.tools / to.tools).min(1.0);
                rise[m.to] += CARRY * m.n / to.pop.max(1.0) * gap;
            }
        }
        for (r, x) in self.regions.iter_mut().zip(rise) {
            if x > 0.0 {
                r.tools *= 1.0 + x;
            }
        }
    }
}
