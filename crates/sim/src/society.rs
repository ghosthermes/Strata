//! Classes, strips, sub-classes, rotors and institutions: the data of the
//! Historical Materialism Engine. Behaviour lives in `history.rs`.

use crate::det::Det;
pub const CELLS: usize = 100;

#[derive(Clone, Copy, PartialEq, Eq, Debug, Hash)]
pub enum Mode {
    /// Warlord fiefs after the Severance: lords take tribute from peasants.
    Tributary,
    /// Owners of capital hire wage labour; the accumulation rotor turns.
    Capitalist,
    /// Councils hold the means in common.
    Communal,
    /// A corporate-military state: capital fused with police power.
    Directorate,
    /// No stable relations of production: scavenging and gangs.
    Collapsed,
}

impl Mode {
    /// The order named in data: tributary, capitalist, communal, directorate, collapsed.
    pub fn from_key(s: &str) -> Option<Mode> {
        Some(match s {
            "tributary" => Mode::Tributary,
            "capitalist" => Mode::Capitalist,
            "communal" => Mode::Communal,
            "directorate" => Mode::Directorate,
            "collapsed" => Mode::Collapsed,
            _ => return None,
        })
    }
    pub fn name(self) -> &'static str {
        match self {
            Mode::Tributary => "tributary",
            Mode::Capitalist => "capitalist",
            Mode::Communal => "communal",
            Mode::Directorate => "directorate",
            Mode::Collapsed => "collapsed",
        }
    }
    pub fn polity_word(self) -> &'static str {
        match self {
            Mode::Tributary => "Fiefs",
            Mode::Capitalist => "Combine",
            Mode::Communal => "Free Commune",
            Mode::Directorate => "Directorate",
            Mode::Collapsed => "Wastes",
        }
    }
    pub fn index(self) -> usize {
        match self {
            Mode::Tributary => 0,
            Mode::Capitalist => 1,
            Mode::Communal => 2,
            Mode::Directorate => 3,
            Mode::Collapsed => 4,
        }
    }
}

#[derive(Clone, Copy, PartialEq, Eq, Debug, Hash, PartialOrd, Ord)]
pub enum ClassKind {
    Lords,
    Peasants,
    Traders,
    Capital,
    PettyOwners,
    Proletariat,
    Unwaged,
    Commoners,
    Cadre,
    /// Those who live by rent under capital: the estates the old order left standing (0.39).
    Landlords,
}

/// Every class kind, in the order of its `as u8` place.
pub const CLASS_KINDS: [ClassKind; 10] = [ClassKind::Lords, ClassKind::Peasants, ClassKind::Traders, ClassKind::Capital, ClassKind::PettyOwners, ClassKind::Proletariat, ClassKind::Unwaged, ClassKind::Commoners, ClassKind::Cadre, ClassKind::Landlords];

impl ClassKind {
    pub fn name(self) -> &'static str {
        match self {
            ClassKind::Lords => "lords",
            ClassKind::Peasants => "peasants",
            ClassKind::Traders => "traders",
            ClassKind::Capital => "capital",
            ClassKind::PettyOwners => "petty owners",
            ClassKind::Proletariat => "proletariat",
            ClassKind::Unwaged => "unwaged",
            ClassKind::Commoners => "commoners",
            ClassKind::Cadre => "cadre",
            ClassKind::Landlords => "landlords",
        }
    }
    /// The class inside a sentence: "the landlords", but "capital".
    pub fn named(self) -> String {
        if self == ClassKind::Capital { self.name().to_string() } else { format!("the {}", self.name()) }
    }
    /// Does this class own or command the means of production?
    pub fn rules(self) -> bool {
        matches!(self, ClassKind::Lords | ClassKind::Capital | ClassKind::Cadre)
    }
}

/// Sub-classes: the consciousness grid inside every class.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Sub {
    Atomised,
    Aware,
    Reaction,
    Vanguard,
}

impl Sub {
    pub fn name(self) -> &'static str {
        match self {
            Sub::Atomised => "atomised",
            Sub::Aware => "aware",
            Sub::Reaction => "reaction",
            Sub::Vanguard => "vanguard",
        }
    }
}

/// One class in one region: a population share, 100 income percentiles
/// (in subsistence units, sorted ascending), and the class's subjectivity.
#[derive(Clone, Debug)]
pub struct Strip {
    pub kind: ClassKind,
    pub share: f64,
    /// Relative income shape, mean 1.0, sorted ascending.
    pub shape: Vec<f64>,
    /// Mean income per head this year, in subsistence units.
    pub income: f64,
    /// Clarity: how closely belief matches material position (0..1).
    pub clarity: f64,
    /// Organisation: cohesion and discipline (0..1).
    pub org: f64,
}

impl Strip {
    pub fn new(kind: ClassKind, share: f64, spread: f64, clarity: f64, org: f64, rng: &mut crate::rng::Rng) -> Self {
        let mut shape: Vec<f64> = (0..CELLS).map(|_| (rng.normal() * spread).dexp()).collect();
        normalise(&mut shape);
        Strip { kind, share, shape, income: 1.0, clarity, org }
    }
    pub fn cell(&self, i: usize) -> f64 {
        self.shape[i] * self.income
    }
    /// The class's poorest tenth, its middle and its richest tenth: what a head of each has to
    /// live on, in subsistence units (item 544). A reading of the cells; it changes nothing.
    pub fn tenths(&self) -> [f64; 3] {
        // (the cells stand in ascending order: `normalise` leaves them so every year)
        let v = &self.shape;
        let n = v.len();
        if n == 0 {
            return [self.income; 3];
        }
        let t = (n / 10).max(1);
        let low = v[..t].iter().sum::<f64>() / t as f64;
        let high = v[n - t..].iter().sum::<f64>() / t as f64;
        [low * self.income, v[n / 2] * self.income, high * self.income]
    }
    /// The gap inside the class: what its richest tenth has over what its poorest tenth has.
    pub fn gap(&self) -> f64 {
        let [low, _, high] = self.tenths();
        high / low.max(1e-6)
    }
    /// Share of the class's cells below a threshold income (the tail that revolts or starves).
    pub fn below(&self, threshold: f64) -> f64 {
        self.shape.iter().filter(|&&s| s * self.income < threshold).count() as f64 / CELLS as f64
    }
    pub fn sub_split(&self) -> [f64; 4] {
        let (c, o) = (self.clarity, self.org);
        [(1.0 - c) * (1.0 - o), c * (1.0 - o), (1.0 - c) * o, c * o]
    }
}

pub fn normalise(shape: &mut Vec<f64>) {
    // Thesis: the shape must be sorted every year. Counter: a year's drift barely reorders it,
    // and a general sort pays for chaos that isn't there. Synthesis: a stable insertion sort,
    // which on nearly sorted cells is a single pass and leaves exactly the order a stable sort would.
    for i in 1..shape.len() {
        let v = shape[i];
        assert!(!v.is_nan(), "income shape holds NaN");
        let mut j = i;
        while j > 0 && shape[j - 1] > v {
            shape[j] = shape[j - 1];
            j -= 1;
        }
        shape[j] = v;
    }
    assert!(shape.first().map_or(true, |v| !v.is_nan()), "income shape holds NaN");
    let mean = shape.iter().sum::<f64>() / shape.len() as f64;
    if mean > 0.0 {
        for s in shape.iter_mut() {
            *s /= mean;
        }
    }
}

/// A triangle contradiction: three stats in cyclic tension.
/// Energy is distance from its own slow-moving mean; phase is which corner leads.
#[derive(Clone, Debug)]
pub struct Rotor {
    pub name: &'static str,
    pub corners: [&'static str; 3],
    pub x: [f64; 3],
    pub ema: [f64; 3],
    /// Each corner's usual distance from its mean.
    pub wobble: [f64; 3],
    pub energy: f64,
    /// Set when the stats behind the corners change meaning (a new mode): the next
    /// update re-anchors the means instead of reading the jump as energy.
    pub fresh: bool,
}

impl Rotor {
    pub fn new(name: &'static str, corners: [&'static str; 3], x: [f64; 3]) -> Self {
        Rotor { name, corners, x, ema: x, wobble: [0.02; 3], energy: 0.0, fresh: false }
    }
    pub fn update(&mut self, x: [f64; 3]) {
        self.x = x;
        if self.fresh {
            self.ema = x;
            self.fresh = false;
        }
        // Energy: how far each corner is from its own recent mean, measured against
        // that corner's usual wobble, so a rotor's energy means "unusual for this rotor".
        let mut e = 0.0;
        for k in 0..3 {
            self.ema[k] = 0.92 * self.ema[k] + 0.08 * x[k];
            let dev = (x[k] - self.ema[k]).abs();
            let floor = 0.03 * self.ema[k].abs() + 0.005;
            self.wobble[k] = 0.95 * self.wobble[k] + 0.05 * dev.max(floor);
            e += (dev / self.wobble[k].max(floor)).dpowi(2) / 3.0;
        }
        self.energy = 0.7 * self.energy + 0.3 * e.sqrt();
    }
    /// The corner furthest above its mean: where the rotor is pushing now.
    pub fn leading(&self) -> usize {
        let mut best = 0;
        let mut bv = f64::MIN;
        for k in 0..3 {
            let d = (self.x[k] - self.ema[k]) / self.wobble[k].max(1e-4);
            if d > bv {
                bv = d;
                best = k;
            }
        }
        best
    }
}

pub const ROTOR_NAMES: [&str; 4] = ["accumulation", "power", "consciousness", "metabolism"];

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum InstKind {
    Union,
    RationLaw,
    Militia,
    Cartel,
    Sect,
    CourierGuild,
    Council,
}

impl InstKind {
    pub fn noun(self, mode: Mode) -> &'static str {
        match (self, mode) {
            (InstKind::Union, Mode::Tributary) => "peasant league",
            (InstKind::Union, _) => "union",
            (InstKind::RationLaw, _) => "ration law",
            (InstKind::Militia, Mode::Capitalist) => "security contract",
            (InstKind::Militia, Mode::Directorate) => "enforcement bureau",
            (InstKind::Militia, _) => "militia",
            (InstKind::Cartel, _) => "cartel",
            (InstKind::Sect, _) => "sect",
            (InstKind::CourierGuild, _) => "courier guild",
            (InstKind::Council, _) => "council",
        }
    }
}

#[derive(Clone, Debug)]
pub struct Institution {
    pub kind: InstKind,
    pub name: String,
    pub founded: i32,
    pub strength: f64,
    pub founders: Vec<usize>,
    /// Why it exists: the repeated pressure that hardened into it.
    pub cause: String,
    pub dissolved: Option<i32>,
}

/// The staged organisation-event chunks (v0 builds them in code).
#[derive(Clone, Debug)]
pub enum Chunk {
    /// A strike (or, under tributary relations, a revolt): build-up, then rupture.
    Strike { stage: u8, started: i32, leader: usize },
    /// Secret meetings, then a founding congress.
    UnionFounding { stage: u8, started: i32, founders: Vec<usize> },
}

#[derive(Clone, Debug, Default)]
pub struct Pressure {
    pub broken_strikes: u32,
    pub strikes_won: u32,
    pub famine_years: Vec<i32>,
    pub unrest_years: u32,
    pub profit_falls: u32,
    pub sect_years: u32,
    pub trade_years: u32,
    pub crisis_years: u32,
    pub stagnant_years: u32,
    /// Want last year and the year before: a crisis reads want over three years, so one bad
    /// harvest does not bring it on (item 1005, `Region::want_felt`).
    pub want_was: [f64; 2],
    /// Years the people here have lived with want of `WANT_LONG` or over; relief takes two off a year.
    pub want_years: u32,
    pub last_strike: i32,
    pub last_crisis: i32,
    /// Goods made that wages cannot buy back (0 to 1.5): the bill a wage squeeze runs up.
    pub overhang: f64,
    /// Year the last Directorate here fell (0 if none): the memory of dictatorship.
    pub directorate_fell: i32,
    /// Year the assemblies last charged the cadre with being a caste (a legend line, once a generation).
    pub last_quarrel: i32,
    pub last_siege: i32,
    /// A rising here was answered: no new one before this year.
    pub quelled_until: i32,
}

#[derive(Clone, Debug)]
pub struct Figure {
    pub name: String,
    pub born: i32,
    pub died: Option<i32>,
    pub region: usize,
    pub class: ClassKind,
    pub sub: Sub,
    pub percentile: usize,
    pub occupation: String,
    pub deeds: Vec<usize>,
}

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum EventKind {
    Founding,
    Strike,
    StrikeWon,
    StrikeBroken,
    StrikeFizzled,
    Revolt,
    Massacre,
    Famine,
    InstitutionFounded,
    InstitutionDissolved,
    Crisis,
    Transition,
    CapitalExport,
    Annexation,
    Secession,
    Epoch,
    Death,
    /// Something an organisation (the player's or another) did or suffered.
    Organisation,
    /// A step of a staged, organised action (a scriptlet from data/chunks.txt).
    Action,
    /// Something the player's ruling power decided, or the end of a reign.
    Decision,
    /// A war declared, widened or turned (20).
    War,
    /// A peace made (21).
    Peace,
    /// A harvest cut by the weather (22, `weather.rs`).
    Weather,
    /// People who left one region for another (item 418, release 3).
    Migration,
    /// A commune ringed by hostile realms votes an arms levy (24). No war has begun.
    Ringed,
}

#[derive(Clone, Debug)]
pub struct Event {
    pub year: i32,
    pub region: Option<usize>,
    pub kind: EventKind,
    pub text: String,
    pub cast: Vec<usize>,
}
