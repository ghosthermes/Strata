//! The contradiction engine's five triangles, in shadow.
//!
//! Design approved by Raven on 2026-12-01 (https://claude.ai/artifact/MAeh2vB7nuZN18dfpj2knE).
//! A triangle is two aspects in struggle and the mediation their struggle passes through.
//! Its tension is how near it stands to the edge of the range its order can reproduce:
//! 0 is easy, 1 is at the limit. It is not volatility.
//!
//! SHADOW: this module reads the region and writes only `Region::tri`. Nothing in the world
//! reads `tri` yet, it uses no dice, and the balance table must stay byte-identical with it.
//! The switch-over replaces strain with these tensions one layer at a time.
//!
//! The corners are fed by today's numbers (triangles first, ledger later, as Raven chose).

use crate::history::Region;
use crate::society::{ClassKind, InstKind, Mode};

pub const LAYERS: [&str; 5] = ["metabolism", "forces and relations", "surplus", "class power", "consciousness"];

/// Which layers can break an order (Raven, 2026-12-01: antagonistic only). Metabolism does
/// not rupture by itself (famine reaches the order through want, layer 3), and consciousness
/// only sets how readily the others condense.
pub const ANTAGONISTIC: [bool; 5] = [false, true, true, true, false];

/// How strongly each layer drives the others: the base more than the superstructure
/// (Engels to Bloch, 1890). Used only to rank the principal contradiction.
pub const DETERMINATION: [f64; 5] = [0.7, 1.0, 0.9, 0.8, 0.4];

/// Goodwin-Keen's own constants (history.rs, `produce`): the capital-output ratio and wear.
const NU: f64 = 3.0;
const DELTA: f64 = 0.05;
/// The profit share at which investment can no longer replace worn plant: Keen's investment
/// function solved for kappa = nu * delta. Derived from the engine, not chosen.
pub fn profit_floor() -> f64 {
    ((NU * DELTA + 0.0065).ln() + 5.0) / 20.0
}
/// A boom's profit share, tension 0: the top tenth of profit shares capital reaches in the
/// engine today (measured over 16 worlds: p90 0.28).
const PI_EASY: f64 = 0.28;
/// Years an antagonistic triangle must stand at its limit before the order breaks: one bad
/// year is not a crisis of reproduction (the same rule as the toy, tools/triangle-toy).
const HOLD_YEARS: u32 = 2;
/// The share of the exploited living below enough at which want is past bearing: the
/// interface's own hunger alarm (dangerCard, 40%) less a margin for the quiet years.
const WANT_LIMIT: f64 = 0.35;
/// Idle forces at which the relations are a fetter: a third of the plant or the hands.
const IDLE_LIMIT: f64 = 0.3;

#[derive(Clone, Debug, Default)]
pub struct Triangles {
    /// Tension per layer, 0 easy, 1 at the limit, up to 1.5.
    pub tension: [f64; 5],
    /// Which layer is the principal contradiction: tension times determination.
    pub principal: usize,
    /// Which aspect leads in each layer: true = the ruled, the producers or the land's side.
    pub ruled_lead: [bool; 5],
    /// Idle forces this year (layer 2's measure), 0 to 1.
    pub idle: f64,
    /// The rising class's weight (layer 2's mediation), 0 to 1.
    pub rising: f64,
    /// Years each layer has stood at its limit, running.
    pub at_limit: [u32; 5],
    /// Would an antagonistic triangle break the order this year?
    pub crisis: bool,
    /// Would it condense into a revolution: class power and a base layer at their limits together?
    pub revolution: bool,
}

fn clamp(x: f64) -> f64 {
    x.clamp(0.0, 1.5)
}

impl Triangles {
    pub fn read(r: &Region, year: i32) -> Triangles {
        let mut t = Triangles::default();
        let before = &r.tri;
        let ex = r.exploited();
        let ruling_org = r.ruling().map(|c| r.classes[c].org).unwrap_or(0.3);
        let (ex_org, ex_clar) = ex.map(|e| (r.classes[e].org, r.classes[e].clarity)).unwrap_or((0.1, 0.2));
        let union = r.inst(InstKind::Union);
        let dep = r.deprivation;
        let famines = r.pressure.famine_years.len() as f64;
        let since = year - r.mode_since;

        // 1. Metabolism: extraction against the land's regeneration, mediated by people.
        // Limit: fertility halved, or four famines in twelve years.
        let load = r.pop / r.capacity.max(1.0);
        t.tension[0] = clamp(((1.0 - r.fert) / 0.5).max(famines / 4.0));
        t.ruled_lead[0] = r.fert >= load.min(1.0);

        // 2. Forces and relations: plant the relations leave idle, through the rising class.
        let total_inc: f64 = r.classes.iter().map(|c| c.share * c.income).sum::<f64>().max(1e-6);
        let inc_share = |k: ClassKind| r.class(k).map(|c| r.classes[c].share * r.classes[c].income / total_inc).unwrap_or(0.0);
        let org_of = |k: ClassKind| r.class(k).map(|c| r.classes[c].org).unwrap_or(0.0);
        let stagnant = (r.pressure.stagnant_years as f64 / 20.0).min(1.0);
        let (idle, rising) = match r.mode {
            Mode::Tributary => {
                // The strip and the hand loom use only so many tools; what the traders' market
                // can take up is the rest. Beyond that, tools lie idle under tribute.
                let ts = inc_share(ClassKind::Traders);
                let absorb = 1.05 + 1.5 * ts;
                (((r.tools - absorb) / r.tools.max(0.1)).max(0.0), (ts * 4.0).min(1.0) * (0.5 + 0.5 * org_of(ClassKind::Traders)))
            }
            Mode::Capitalist => {
                // Goods that cannot be sold at a profit, and hands the plant will not employ
                // beyond the usual reserve.
                let unsold = r.pressure.overhang / 1.5;
                let reserve = (0.85 - r.v).max(0.0) * 2.0;
                ((unsold + reserve).min(1.0), ex_org * (0.5 + 0.5 * ex_clar) * (1.0 + union).min(1.5) / 1.5)
            }
            Mode::Directorate => (stagnant * (dep * 2.5).min(1.0), org_of(ClassKind::PettyOwners).max(r.vanguard())),
            Mode::Communal => (stagnant * (dep * 2.5).min(1.0), r.reaction()),
            Mode::Collapsed => ((since as f64 / 20.0).min(1.0), 0.0),
        };
        t.idle = idle;
        t.rising = rising.clamp(0.0, 1.0);
        t.tension[1] = clamp(idle / IDLE_LIMIT * (0.5 + t.rising));
        t.ruled_lead[1] = idle > 0.0;

        // 3. Surplus: necessary against surplus labour, through the reserve army or the harvest.
        t.tension[2] = match r.mode {
            Mode::Capitalist | Mode::Directorate => {
                let squeeze = (PI_EASY - r.profit_share) / (PI_EASY - profit_floor());
                clamp(squeeze.max(dep / WANT_LIMIT))
            }
            _ => clamp(dep / WANT_LIMIT + if r.famine { 0.3 } else { 0.0 }),
        };
        t.ruled_lead[2] = r.rotors[0].x[0] > r.rotors[0].ema[0];

        // 4. Class power: the rulers' organisation against the ruled's, mediated by the state.
        let mood = (0.25 + 1.5 * r.unrest).min(1.5);
        let threat = r.vanguard() * 2.0 * mood.min(1.0) + union * 0.3 + r.unrest * 0.5;
        let hold = 0.2 + 0.5 * ruling_org + 0.4 * r.repression();
        t.tension[3] = match r.mode {
            // Under the councils: the cadre against the assemblies.
            Mode::Communal => clamp(r.caste() * 4.0 + r.unrest * 0.8),
            Mode::Collapsed => clamp(threat),
            _ => clamp(threat / hold),
        };
        t.ruled_lead[3] = threat > hold;

        // 5. Consciousness: conditions as lived against the ruling ideas, through organisation.
        // A modifier: how ready the ruled are to make a crisis a revolution.
        t.tension[4] = clamp(ex_clar * ex_org * 2.0);
        t.ruled_lead[4] = ex_clar > 0.5;

        let mut best = 0;
        for k in 1..5 {
            if t.tension[k] * DETERMINATION[k] > t.tension[best] * DETERMINATION[best] {
                best = k;
            }
        }
        t.principal = best;
        // A young order is not yet at its own limits (the engine's settling years).
        let settled = since >= 6;
        for k in 0..5 {
            t.at_limit[k] = if t.tension[k] >= 1.0 { before.at_limit[k] + 1 } else { 0 };
        }
        t.crisis = settled && (0..5).any(|k| ANTAGONISTIC[k] && t.at_limit[k] >= HOLD_YEARS);
        // Overdetermination: class power at its limit together with a base layer, and the
        // ruled ready enough to make it theirs.
        let base = t.tension[1].max(t.tension[2]);
        t.revolution = t.crisis && t.tension[3] >= 0.8 && base >= 0.8 && t.tension[4] >= 0.3;
        t
    }
}
