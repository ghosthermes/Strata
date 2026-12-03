//! Causes: people outside the palace who want one thing and organise to get it.
//!
//! Thesis: a lever with no one angry about it is a dial; history needs actors below the state.
//! Counter: actors thrown up by dice are great-man history, and three kinds of actor are
//! three shallow systems.
//! Synthesis: one thing, a cause. It has a base (a class in a region), a grievance (a
//! number the simulation already tracks), a demand (something the game can actually do),
//! a ladder (petition, strike, rising) and a face (a named person). Two rules hold it to
//! the ground: no cause is born without its grievance, and a cause that loses its leader
//! finds another for as long as the grievance lasts.

use crate::goods::{CLOTH, GRAIN, MONTHS, N, TOOLS};
use crate::history::{Region, Sim};
use crate::society::{ClassKind, EventKind, Mode, Sub};
use crate::works::{GRANARY, ROAD, SCHOOL};

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Kind {
    Bread,
    Ease,
    FreeTrade,
    Protection,
    Peace,
    School,
    Road,
    /// The three below are born only of what a ruler has built (storm 3b): each grows out of
    /// a class that buildings have enlarged or gathered, and each wants a law.
    /// The traders of built-up towns under the lords.
    Charter,
    /// Wage hands gathered under one roof.
    Hours,
    /// Commoners under a planning office grown large.
    Rotation,
}

pub const KINDS: [Kind; 10] = [
    Kind::Bread,
    Kind::Ease,
    Kind::FreeTrade,
    Kind::Protection,
    Kind::Peace,
    Kind::School,
    Kind::Road,
    Kind::Charter,
    Kind::Hours,
    Kind::Rotation,
];

/// The law a cause of this kind wants under this order, if it wants one: its index in `laws()`.
pub fn law_wanted(kind: Kind, mode: Mode) -> Option<usize> {
    let id = match (kind, mode) {
        (Kind::Charter, Mode::Tributary) => "trade_charter",
        (Kind::Hours, Mode::Capitalist) => "ten_hours",
        (Kind::Hours, Mode::Directorate) => "thaw",
        (Kind::Rotation, Mode::Communal) => "rotation",
        // the lamp societies want schooling made law, as Victoria 3's education movements do
        (Kind::School, Mode::Capitalist) => "common_schools",
        (Kind::School, Mode::Directorate) => "cadre_schools",
        (Kind::School, Mode::Communal) => "open_schools",
        // the Open Gates and Home Goods want a trade law, as Victoria 3's trade movements do (item 253)
        (Kind::FreeTrade, _) => "trade_free",
        (Kind::Protection, _) => "trade_protect",
        _ => return None,
    };
    // (only where the order has that law: under capital free trade is the custom)
    crate::laws::laws()
        .iter()
        .position(|l| l.id == id && l.modes.contains(&mode))
}
pub const RUNGS: [&str; 3] = ["petition", "strike", "rising"];
/// Strength at which a cause climbs to a strike, and to a rising.
pub const CLIMB: [f64; 2] = [0.35, 0.7];
/// The share of that bar a chapter needs to come out once its movement is out.
pub const FOLLOW: [f64; 2] = [0.5, 0.5];
/// The strength at which a chapter of a movement carries word to the rest of its realm.
pub const JOIN: f64 = 0.25;

impl Kind {
    pub fn index(self) -> usize {
        KINDS.iter().position(|k| *k == self).unwrap()
    }
    /// The grievance must pass this for a cause to be born, and stay above 70% of it to keep growing.
    pub fn line(self) -> f64 {
        match self {
            Kind::Bread => 0.5,
            Kind::Ease => 0.40,
            Kind::FreeTrade => 0.30,
            Kind::Protection => 0.40,
            Kind::Peace => 0.50,
            Kind::School => 0.40,
            Kind::Road => 0.45,
            Kind::Charter | Kind::Hours => 0.30,
            Kind::Rotation => 0.35,
        }
    }
    fn title(self, region: &str) -> String {
        match self {
            Kind::Bread => format!("Bread League of {region}"),
            Kind::Ease => format!("{region} Committee of the Squeezed"),
            Kind::FreeTrade => format!("Open Gates Society of {region}"),
            Kind::Protection => format!("Home Goods League of {region}"),
            Kind::Peace => format!("{region} Mothers Against the War"),
            Kind::School => format!("Lamp Society of {region}"),
            Kind::Road => format!("{region} Carters' Road Petition"),
            Kind::Charter => format!("Guild of the Towns of {region}"),
            Kind::Hours => format!("Shop Floor League of {region}"),
            Kind::Rotation => format!("Recall League of {region}"),
        }
    }
    /// How far up the ladder this kind of cause will go: people strike for a school, they do not storm the palace for one.
    pub fn top_rung(self) -> usize {
        match self {
            Kind::Bread | Kind::Ease | Kind::Peace | Kind::Hours => 2,
            _ => 1,
        }
    }
    /// Whether what it wants can only be given by the whole realm: an easier take, open or
    /// shut borders, peace, a law. Its causes across one realm are then chapters of one
    /// movement (item 261, after Victoria 3's movements; see `Sim::bodies_month`). A want
    /// that one place can be given (bread, a road) stays a local cause. Schooling is a law
    /// since 0.34 (item 306): one school built answers the chapter where it stands.
    pub fn wide(self) -> bool {
        matches!(
            self,
            Kind::Ease
                | Kind::FreeTrade
                | Kind::Protection
                | Kind::Peace
                | Kind::School
                | Kind::Charter
                | Kind::Hours
                | Kind::Rotation
        )
    }
    /// What a movement of this kind is called, as a body.
    pub fn movement(self) -> &'static str {
        match self {
            Kind::Ease => "The Squeezed",
            Kind::FreeTrade => "The Open Gates movement",
            Kind::Protection => "The Home Goods movement",
            Kind::Peace => "The peace movement",
            Kind::Charter => "The Guilds of the Towns",
            Kind::Hours => "The Shop Floor movement",
            Kind::Rotation => "The Recall movement",
            Kind::School => "The Lamp Societies",
            _ => "A movement",
        }
    }
    /// Whether a strike for this leaves the buildings standing empty.
    pub fn stops_work(self) -> bool {
        matches!(
            self,
            Kind::Bread | Kind::Ease | Kind::Peace | Kind::Charter | Kind::Hours | Kind::Rotation
        )
    }
    pub fn grievance_words(self) -> &'static str {
        match self {
            Kind::Bread => "hunger and empty grain stalls",
            Kind::Ease => "anger at what is taken, and the cost of living",
            Kind::FreeTrade => "shut or taxed borders while goods run short",
            Kind::Protection => "foreign goods undercutting what is made at home",
            Kind::Peace => "a war that has gone on too long",
            Kind::School => "people who see clearly and have nowhere to learn",
            Kind::Road => "goods that cannot get in or out",
            Kind::Charter => "towns grown rich under lords who still take their tolls",
            Kind::Hours => "hands gathered by the thousand under roofs they do not own",
            Kind::Rotation => "a planning office grown large and answering to itself",
        }
    }
    pub fn demand_words(self) -> &'static str {
        match self {
            Kind::Bread => "grain sent here, or a granary built here",
            Kind::Ease => "your main lever eased a step",
            Kind::FreeTrade => "every border open",
            Kind::Protection => "a tariff on the borders",
            Kind::Peace => "peace",
            Kind::School => "schooling made law, or a school built here",
            Kind::Road => "a road built here",
            Kind::Charter => "the Charter of the market towns made law",
            Kind::Hours => "a law for those who work: the Ten-hour day under capital, the Thaw under a Directorate",
            Kind::Rotation => "the Rotation of delegates made law",
        }
    }
}

/// Who is at the head of a cause. The same cause behaves differently under each.
///
/// Thesis: movements, zealots and adventurers are three kinds of actor.
/// Counter: three systems would each be shallow, and a zealot with no grievance to speak to
/// is a great man out of nowhere.
/// Synthesis: they are three faces one cause can wear. A zealot is what a cause gets where
/// people already see clearly; an adventurer is what a leaderless cause gets where order is
/// breaking down. Neither can start one without the grievance.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Face {
    /// Someone from the district who wants the thing asked for, and goes home when it is given.
    Movement,
    /// Holds a creed. Cannot be bought, and does not go home: given what it asked, it takes up the next grievance.
    Zealot,
    /// Out for himself. Takes any cause all the way to a rising, and moves on when it is spent.
    Adventurer,
}

impl Face {
    pub fn index(self) -> usize {
        match self {
            Face::Movement => 0,
            Face::Zealot => 1,
            Face::Adventurer => 2,
        }
    }
}

/// A worldview someone can hold: what the world should become. Zealots carry one now;
/// parties, sects and whole realms will later.
pub struct Creed {
    /// The creed's key in data (`creeds.txt`, and the stances in `laws.txt`).
    pub key: String,
    pub name: String,
    pub toward: Mode,
    pub words: String,
    /// The classes whose zealots hold it (and every class no creed names, for the default).
    pub classes: Vec<ClassKind>,
    pub default: bool,
}

const CREEDS_SOURCE: &str = include_str!("../data/creeds.txt");

/// The creeds, from `creeds.txt` (item 338: keyed by name, so an expansion adds a tendency as
/// data). Their order is their index everywhere else.
pub fn creeds() -> &'static [Creed] {
    static C: std::sync::OnceLock<Vec<Creed>> = std::sync::OnceLock::new();
    C.get_or_init(|| {
        let mut out: Vec<Creed> = vec![];
        for line in CREEDS_SOURCE
            .lines()
            .map(str::trim)
            .filter(|l| !l.is_empty() && !l.starts_with('#'))
        {
            if line.starts_with('[') {
                out.push(Creed {
                    key: line.trim_matches(|c| c == '[' || c == ']').into(),
                    name: String::new(),
                    toward: Mode::Collapsed,
                    words: String::new(),
                    classes: vec![],
                    default: false,
                });
                continue;
            }
            let (k, v) = line.split_once('=').expect("creeds.txt: bad line");
            let (k, v) = (k.trim(), v.trim());
            let c = out.last_mut().expect("creeds.txt: key before [id]");
            match k {
                "name" => c.name = v.into(),
                "toward" => {
                    c.toward =
                        Mode::from_key(v).unwrap_or_else(|| panic!("creeds.txt: no order `{v}`"))
                }
                "words" => c.words = v.into(),
                "default" => c.default = v == "yes",
                "classes" => {
                    c.classes = v
                        .split_whitespace()
                        .map(|x| {
                            *crate::society::CLASS_KINDS
                                .iter()
                                .find(|k| k.name().replace(' ', "_") == x)
                                .unwrap_or_else(|| panic!("creeds.txt: no class `{x}`"))
                        })
                        .collect()
                }
                _ => panic!("creeds.txt: unknown key {k}"),
            }
        }
        assert!(
            out.iter().filter(|c| c.default).count() == 1,
            "creeds.txt: exactly one creed is the default"
        );
        out
    })
}

/// The index of the creed with this key.
pub fn creed_key(key: &str) -> Option<usize> {
    creeds().iter().position(|c| c.key == key)
}

/// The creed a zealot of this class holds.
pub fn creed_of(class: ClassKind) -> usize {
    let all = creeds();
    all.iter()
        .position(|c| c.classes.contains(&class))
        .or_else(|| all.iter().position(|c| c.default))
        .unwrap_or(0)
}

/// What it costs the player to back a cause in someone else's realm.
pub const SPONSOR_COST: f64 = 15.0;

#[derive(Clone, Debug)]
pub struct Cause {
    pub id: u32,
    pub kind: Kind,
    pub region: usize,
    pub class: ClassKind,
    pub name: String,
    /// 0 to 1. How many will turn out for it.
    pub strength: f64,
    /// 0 petition, 1 strike, 2 rising.
    pub rung: usize,
    pub born: i32,
    /// Months on the present rung.
    pub on_rung: i32,
    pub leader: Option<usize>,
    /// Months until a new leader comes forward (after one is bought or jailed).
    pub headless: i32,
    /// The grievance when it was last measured.
    pub grievance: f64,
    /// What stood when it was born, to tell whether the demand has since been met.
    mark: f64,
    pub face: Face,
    /// Which creed its zealot holds (an index into `creeds()`); only read when the face is a zealot.
    pub creed: usize,
    /// The realm paying for it from across a border, if any.
    pub backer: Option<usize>,
    /// The region whose example it followed, if it was not the first of its kind.
    pub from: Option<usize>,
    /// Months before it can climb past a petition again. A rising that burned out leaves its
    /// people spent: the same cause does not fill the streets again for years.
    pub rest: i32,
    /// Months before its leader can be offered a pension again, after one was read out in the hall.
    pub spurned: i32,
}

/// Months a cause will hear of no pension after its leader has read one out.
pub const SPURNED: i32 = 24;
/// Months a cause goes without a leader after its leader takes a pension, and months before it
/// can climb a rung again.
pub const BOUGHT_HEADLESS: i32 = 12;
pub const BOUGHT_REST: i32 = 18;

/// How the player's last forceful answer to a cause came out (see `Sim::answer_odds`).
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Try {
    pub id: u32,
    pub what: usize,
    pub ok: bool,
    pub odds: f64,
}

/// How long a cause lies low after its rising has burned out, in months.
pub const SPENT: i32 = 60;
/// How long a strike holds out unanswered, in months, and how long its people then need
/// before they can come out again (item 298).
///
/// Thesis (0.15 to 0.48): a strike stands until it is answered or its grievance passes.
/// Counter (measured, `examples/strikes.rs`): a realm of four regions that answers nothing
/// then has four strikes standing every year for fifteen years, and under the councils none
/// ever ends; a realm permanently on strike reads as noise, the pacing Raven named on 29 Nov.
/// And strikers eat: no wage comes in while they are out, and a strike fund runs dry.
/// Synthesis: as a rising is spent after a year, a strike is spent after a year. The strikers
/// go back with nothing won, poorer (the cause's strength falls) and better organised (they
/// learned to stand together), and their cause goes back to a petition and gathers again.
pub const STRIKE_MONTHS: i32 = 12;
pub const REGROUP: i32 = 24;

impl Sim {
    fn polity_stance(&self, p: usize, modes: &[Mode]) -> f64 {
        let ns = self.neighbours_of(p);
        if ns.is_empty() {
            return 0.0;
        }
        // (mercantilism taxes what comes in as a tariff does)
        ns.iter()
            .map(|&q| match self.stance_toward(p, q, modes) {
                3 => 1.0,
                x => x as f64,
            })
            .sum::<f64>()
            / ns.len() as f64
    }

    fn war_years(&self, p: usize, _year: i32) -> Option<f64> {
        self.wars_on
            .iter()
            .filter(|w| w.a.contains(&p) || w.b.contains(&p))
            .map(|w| w.age)
            .fold(None, |a: Option<f64>, y| Some(a.map_or(y, |x| x.max(y))))
    }

    /// The class that would carry a cause of this kind here, if it is present in numbers.
    fn base_of(&self, kind: Kind, r: &Region) -> Option<ClassKind> {
        let has = |k: ClassKind| {
            r.class(k)
                .map(|i| r.classes[i].share > 0.03)
                .unwrap_or(false)
        };
        let ex = r.exploited().map(|e| r.classes[e].kind);
        match kind {
            Kind::Bread | Kind::Ease | Kind::Peace | Kind::School => ex,
            Kind::FreeTrade | Kind::Road => [
                ClassKind::Traders,
                ClassKind::Capital,
                ClassKind::PettyOwners,
            ]
            .into_iter()
            .find(|k| has(*k)),
            Kind::Protection => [
                ClassKind::PettyOwners,
                ClassKind::Peasants,
                ClassKind::Proletariat,
            ]
            .into_iter()
            .find(|k| has(*k)),
            Kind::Charter => Some(ClassKind::Traders).filter(|k| has(*k)),
            Kind::Hours => Some(ClassKind::Proletariat).filter(|k| has(*k)),
            Kind::Rotation => Some(ClassKind::Commoners).filter(|k| has(*k)),
        }
    }

    /// What kind of leader steps forward here. Where order is breaking down and the cause has
    /// lost its head, an adventurer takes it; where its people already see clearly, a zealot;
    /// otherwise someone from the district.
    fn face_for(&self, i: usize, class: ClassKind, replacing: bool) -> Face {
        let r = &self.regions[i];
        let clarity = r.class(class).map(|e| r.classes[e].clarity).unwrap_or(0.0);
        if replacing && r.unrest >= 0.55 {
            Face::Adventurer
        } else if clarity >= if replacing { 0.7 } else { 0.8 } {
            Face::Zealot
        } else {
            Face::Movement
        }
    }

    /// The sharpest grievance in region `i` that no cause there has taken up and that has a
    /// class to carry it, if any passes `bar` times its line.
    fn open_grievance(&self, i: usize, bar: f64, year: i32, modes: &[Mode]) -> Option<(Kind, f64)> {
        let mut best: Option<(Kind, f64)> = None;
        for kind in KINDS {
            if self.causes.iter().any(|c| c.region == i && c.kind == kind)
                || self.base_of(kind, &self.regions[i]).is_none()
            {
                continue;
            }
            let g = self.grievance(kind, i, year, modes);
            if g > bar * kind.line() && best.map(|b| g / kind.line() > b.1).unwrap_or(true) {
                best = Some((kind, g / kind.line()));
            }
        }
        best
    }

    fn room_for_cause(&self, i: usize) -> bool {
        self.regions[i].mode != Mode::Collapsed
            && self.causes.iter().filter(|c| c.region == i).count()
                < if self.ruled(i) { 2 } else { 1 }
    }

    /// The grievance in words, for the place it is in. Hunger has two sources, and a league
    /// names its own: Raven, 1 Dec, with a full grain row and three Bread Leagues: "my grain
    /// market says met! why is everyone still making bread leagues". The stalls were full and
    /// half of those who work could not pay at them.
    pub fn grievance_at(&self, kind: Kind, i: usize) -> &'static str {
        let r = &self.regions[i];
        if matches!(kind, Kind::Bread)
            && r.why_hunger[0] > r.why_hunger[1].max(2.0 * r.market.shortage[GRAIN])
        {
            "hunger beside full grain stalls, where too many earn less than a living costs"
        } else {
            kind.grievance_words()
        }
    }

    /// How sharp the grievance behind a kind of cause is in region `i` right now (0 to 1).
    pub fn grievance(&self, kind: Kind, i: usize, year: i32, modes: &[Mode]) -> f64 {
        let r = &self.regions[i];
        if r.mode == Mode::Collapsed {
            return 0.0;
        }
        let m = &r.market;
        let g = match kind {
            Kind::Bread => r.deprivation.max(2.0 * m.shortage[GRAIN]),
            Kind::Ease => {
                if matches!(r.mode, Mode::Communal) {
                    0.0
                } else {
                    0.6 * r.unrest + 0.8 * (m.living_cost - 1.0).clamp(0.0, 0.5)
                }
            }
            // (the councils and the Directorate have no trade laws yet: their plan trades, item 253)
            Kind::FreeTrade | Kind::Protection
                if matches!(r.mode, Mode::Communal | Mode::Directorate) =>
            {
                0.0
            }
            Kind::FreeTrade => {
                let shut = self.polity_stance(r.polity, modes) / 2.0;
                let short = (1..N).map(|g| m.shortage[g]).fold(0.0, f64::max);
                if shut <= 0.0 {
                    0.0
                } else {
                    shut * (0.4 + 2.0 * short).min(1.0)
                }
            }
            Kind::Protection => {
                if self.polity_stance(r.polity, modes) > 0.5 {
                    0.0
                } else {
                    let share = |g: usize| (m.imports[g].max(0.0) / m.demand[g].max(1e-6)).min(1.0);
                    2.0 * share(GRAIN).max(share(CLOTH)).max(share(TOOLS))
                }
            }
            Kind::Peace => match self.war_years(r.polity, year) {
                Some(y) if y >= 2.0 => 0.3 + 0.05 * y.min(8.0) + 0.5 * r.unrest,
                _ => 0.0,
            },
            Kind::School => {
                // (nothing where her schooling law stands: the school is on its way)
                let by_law = law_wanted(kind, r.mode)
                    .map(|l| self.law_in_force(i, l))
                    .unwrap_or(false);
                if r.level(SCHOOL) > 0 || r.mode == Mode::Tributary || by_law {
                    0.0
                } else {
                    r.exploited().map(|e| r.classes[e].clarity).unwrap_or(0.0)
                }
            }
            Kind::Road => {
                if r.level(ROAD) > 0 {
                    0.0
                } else {
                    0.3 + 2.0 * m.shortage.iter().sum::<f64>() / N as f64
                }
            }
            // Born of what was built: nothing where nobody counts the buildings, nothing where
            // the law they want already stands or this order has no such law.
            Kind::Charter | Kind::Hours | Kind::Rotation => {
                // (every realm keeps a statute book since 0.54: the laws of the realm it is in)
                // (nor where the forces of production have not opened it yet: item 25)
                let wanted = law_wanted(kind, r.mode)
                    .filter(|&l| !self.law_in_force(i, l) && self.law_open(r.polity, l));
                if !r.counted || wanted.is_none() {
                    0.0
                } else {
                    let org = |k: ClassKind| r.class(k).map(|c| r.classes[c].org).unwrap_or(0.0);
                    match kind {
                        // towns as far past the usual as they can go, and traders who act as one
                        Kind::Charter => {
                            r.built_over(Some(GRAIN)).max(0.0)
                                * (0.5 + 0.5 * org(ClassKind::Traders))
                        }
                        // hands under one roof, and how organised they already are
                        Kind::Hours => {
                            r.built_over(None).max(0.0) * (0.4 + 0.8 * org(ClassKind::Proletariat))
                        }
                        // a plant, and a cadre grown with it that answers to itself
                        _ => r.built_over(None).max(0.0) * (0.4 + 0.8 * org(ClassKind::Cadre)),
                    }
                }
            }
        };
        g.clamp(0.0, 1.0)
    }

    fn mark_of(&self, kind: Kind, i: usize) -> f64 {
        let r = &self.regions[i];
        match kind {
            Kind::Bread => {
                r.level(GRANARY) as f64
                    + r.works.iter().filter(|w| w.kind == GRANARY).count() as f64 * 0.01
            }
            Kind::Ease => match &self.seat {
                Some(s) if self.ruled(i) => s.levers.first().copied().unwrap_or(0.0),
                _ => 0.0,
            },
            Kind::School => r.works.iter().filter(|w| w.kind == SCHOOL).count() as f64,
            Kind::Road => r.works.iter().filter(|w| w.kind == ROAD).count() as f64,
            _ => 0.0,
        }
    }

    /// Has what the cause asked for been done?
    fn demand_met(&self, c: &Cause, year: i32, modes: &[Mode]) -> bool {
        let r = &self.regions[c.region];
        match c.kind {
            Kind::Bread => {
                self.mark_of(c.kind, c.region) > c.mark + 0.005 || c.grievance < 0.5 * c.kind.line()
            }
            Kind::Ease => self.ruled(c.region) && self.mark_of(c.kind, c.region) < c.mark - 1e-6,
            Kind::FreeTrade => self.polity_stance(r.polity, modes) <= 0.0,
            Kind::Protection => self.polity_stance(r.polity, modes) >= 0.5,
            Kind::Peace => self.war_years(r.polity, year).is_none(),
            Kind::Road => self.mark_of(c.kind, c.region) > c.mark,
            // a school begun here answers the chapter here; the law answers every chapter
            Kind::School => {
                self.mark_of(c.kind, c.region) > c.mark
                    || law_wanted(c.kind, r.mode)
                        .map(|l| self.law_in_force(c.region, l))
                        .unwrap_or(false)
            }
            Kind::Charter | Kind::Hours | Kind::Rotation => law_wanted(c.kind, r.mode)
                .map(|l| self.law_in_force(c.region, l))
                .unwrap_or(false),
        }
    }

    fn cause_event(&mut self, year: i32, i: usize, text: String, cast: Vec<usize>) {
        self.event(
            year,
            Some(i),
            EventKind::Organisation,
            format!("Year {year}: {text}"),
            cast,
        );
    }

    /// Whether a chapter is free to step up from the rung it stands on: its people are not
    /// spent or bought, no new hand is on the seat above a strike, and its law is not before
    /// the realm.
    pub fn stands(&self, k: usize) -> bool {
        let c = &self.causes[k];
        let i = c.region;
        let tabled = law_wanted(c.kind, self.regions[i].mode)
            .map(|l| {
                self.seat
                    .as_ref()
                    .and_then(|s| s.bill.as_ref())
                    .map(|b| b.law == l && !b.repeal)
                    .unwrap_or(false)
            })
            .unwrap_or(false);
        // (a law promised to it holds it as a bill on the table does, until the promise falls due: item 245)
        let promised = law_wanted(c.kind, self.regions[i].mode)
            .map(|l| {
                self.seat
                    .as_ref()
                    .map(|s| s.promised.iter().any(|p| p.0 == l))
                    .unwrap_or(false)
            })
            .unwrap_or(false);
        // (a class taken into the governing bloc presses through the bloc, not the street: its
        // causes come out only as strong as a rising would need: item 305, slice 3)
        let governs = self.ruled(i)
            && self
                .seat
                .as_ref()
                .map(|s| s.bloc.contains(&c.class))
                .unwrap_or(false)
            && c.strength < CLIMB[1];
        c.rest == 0
            && !governs
            && !((c.rung >= 1 && c.on_rung < self.climb_wait(i) as i32)
                || (self.ruled(i) && (tabled || promised)))
    }

    /// The months a cause in region `i` that has come to a strike stays there before it can
    /// climb: six, and under a new hand six over her `exposure` (0.43: it was "none rises" for
    /// five years). Ten years on the first day, a year by the seventh, six months after ten.
    pub fn climb_wait(&self, i: usize) -> u32 {
        (6.0 / self.exposed(i).max(0.05)).ceil() as u32
    }

    /// The chapters of the movement of `kind` in realm `p`.
    pub fn body(&self, p: usize, kind: Kind) -> Vec<usize> {
        (0..self.causes.len())
            .filter(|&k| {
                self.causes[k].kind == kind && self.regions[self.causes[k].region].polity == p
            })
            .collect()
    }

    /// Whether a cause of this kind in region `i` is a chapter of a realm-wide movement.
    /// Schooling is a matter of law only where a statute book is kept, and today that is the
    /// player's realm (item 275): elsewhere a lamp society stays a local cause, answered by a
    /// school built where it stands, so the world nobody plays is as it was.
    pub fn wide_at(&self, kind: Kind, i: usize) -> bool {
        kind.wide() && (kind != Kind::School || self.ruled(i))
    }

    /// The rung a chapter's movement stands on: the highest any chapter of it has reached.
    pub fn body_rung(&self, k: usize) -> usize {
        let c = &self.causes[k];
        if !self.wide_at(c.kind, c.region) {
            return c.rung;
        }
        self.body(self.regions[c.region].polity, c.kind)
            .iter()
            .map(|&j| self.causes[j].rung)
            .max()
            .unwrap_or(c.rung)
    }

    /// Whether chapter `k` is behind its movement and has the numbers to catch up a rung.
    pub fn follows(&self, k: usize) -> bool {
        let c = &self.causes[k];
        let top = if c.face == Face::Adventurer {
            2
        } else {
            c.kind.top_rung()
        };
        self.wide_at(c.kind, c.region)
            && c.rung < top
            && c.rung < self.body_rung(k)
            && self.stands(k)
            && c.strength >= FOLLOW[c.rung] * CLIMB[c.rung]
    }

    /// One body, one ladder (item 261, the engine half; Victoria 3's movements).
    ///
    /// Thesis (0.15 to 0.30): a cause lives in one region and climbs alone, even when what
    /// it wants can only be given by the whole realm. The page showed such causes as one
    /// movement with chapters; the engine did not know they were one. A realm could face a
    /// strike for the ten-hour day in one province and a petition for it in the next,
    /// neither moving the other.
    /// Counter (tried first, and measured): pool them. The movement steps up when the
    /// strength of all its chapters, weighed by their people, passes the bar. Then every
    /// region that joins a movement makes it weaker, a broad movement is slower than its
    /// hottest district, and the lords' villages, which have never moved as one mass, went
    /// quiet (median unrest under the lords fell below its band).
    /// Synthesis: the chapters of one want in one realm stand on one ladder, and the ladder
    /// is climbed from the front. The strongest chapter steps up when it has the numbers a
    /// lone cause would need; the rung it reaches is the movement's. Every other chapter
    /// then needs only half the bar to come out too, a rung at a time, six months after
    /// its last step: nobody has to be first twice. A chapter whose people are spent or
    /// bought, or whose law is before the realm, sits out. So a strike that one province
    /// began is the realm's within the year wherever the grievance is shared, and breaking
    /// one chapter of a movement that is out holds only until the rest pull it back.
    /// A movement with a single chapter climbs exactly as a lone cause does.
    fn bodies_month(&mut self, year: i32) {
        let mut seen: Vec<(usize, Kind)> = vec![];
        for k0 in 0..self.causes.len() {
            let kind = self.causes[k0].kind;
            let p = self.regions[self.causes[k0].region].polity;
            if !self.wide_at(kind, self.causes[k0].region) || seen.contains(&(p, kind)) {
                continue;
            }
            seen.push((p, kind));
            let ks = self.body(p, kind);
            let rung = ks.iter().map(|&k| self.causes[k].rung).max().unwrap_or(0);
            // (people strike for a charter, they do not storm the palace for one, unless an adventurer leads them)
            let free = |sim: &Sim, k: usize| {
                let c = &sim.causes[k];
                c.rung
                    < (if c.face == Face::Adventurer {
                        2
                    } else {
                        c.kind.top_rung()
                    })
                    && c.on_rung >= 6
                    && sim.stands(k)
            };
            let lead: Vec<usize> = ks
                .iter()
                .copied()
                .filter(|&k| {
                    self.causes[k].rung == rung
                        && self.causes[k].strength >= CLIMB[rung.min(1)]
                        && free(self, k)
                })
                .collect();
            let follow: Vec<usize> = ks
                .iter()
                .copied()
                .filter(|&k| {
                    self.causes[k].rung < rung
                        && self.causes[k].strength
                            >= FOLLOW[self.causes[k].rung] * CLIMB[self.causes[k].rung]
                        && free(self, k)
                })
                .collect();
            for (led, mut up) in [(true, lead), (false, follow)] {
                if up.is_empty() {
                    continue;
                }
                for &k in &up {
                    let c = &mut self.causes[k];
                    c.rung += 1;
                    c.on_rung = 0;
                }
                // one line for the movement, not one for each chapter
                up.sort_by(|a, b| {
                    self.causes[*b]
                        .strength
                        .partial_cmp(&self.causes[*a].strength)
                        .unwrap()
                        .then(a.cmp(b))
                });
                let head = up[0];
                let (i, now) = (self.causes[head].region, self.causes[head].rung);
                if !(self.ruled(i) || now == 2) {
                    continue;
                }
                let cast: Vec<usize> = up.iter().filter_map(|&k| self.causes[k].leader).collect();
                let places: Vec<String> = up
                    .iter()
                    .map(|&k| self.regions[self.causes[k].region].name.clone())
                    .collect();
                let places = match places.len() {
                    1 => places[0].clone(),
                    n => format!("{} and {}", places[..n - 1].join(", "), places[n - 1]),
                };
                let name = self.causes[head].name.clone();
                let text = match (led, up.len(), now) {
                    (true, 1, 1) => format!("The {} called a strike in {}. Petitions had not been answered.", name, places),
                    (true, 1, _) => format!("The {} rose in {}. It began with a petition nobody answered.", name, places),
                    (true, _, 1) => format!("{} called a strike in {}. Petitions had not been answered.", kind.movement(), places),
                    (true, _, _) => format!("{} rose in {}. It began with petitions nobody answered.", kind.movement(), places),
                    (false, 1, 1) => format!("The {} came out on strike in {}. The rest of its movement was already out.", name, places),
                    (false, 1, _) => format!("The {} rose in {}. The rest of its movement had risen already.", name, places),
                    (false, _, 1) => format!("{} is on strike in {} as well now. The rest of the movement was already out.", kind.movement(), places),
                    (false, _, _) => format!("{} has risen in {} as well now.", kind.movement(), places),
                };
                self.cause_event(year, i, text, cast);
            }
        }
    }

    /// A month in the life of every cause, and the birth of new ones.
    pub(crate) fn causes_month(&mut self, year: i32, m: usize) {
        let modes: Vec<Mode> = (0..self.polities.len())
            .map(|p| {
                if self.polities[p].alive {
                    self.polity_mode(p)
                } else {
                    Mode::Collapsed
                }
            })
            .collect();
        let dt = 1.0 / MONTHS as f64;
        let mut spreads: Vec<(Kind, usize, bool, usize, String, bool)> = vec![];
        let mut wanderers: Vec<(usize, usize)> = vec![];
        // 1. the living
        let mut k = 0;
        while k < self.causes.len() {
            let (kind, i) = (self.causes[k].kind, self.causes[k].region);
            // leaders are mortal. One who has died, of age or in someone else's crackdown, leads nothing.
            if let Some(f) = self.causes[k].leader {
                if self.figures[f].died.is_some() {
                    let c = &mut self.causes[k];
                    c.leader = None;
                    c.headless = 4;
                    c.face = Face::Movement;
                    if self.ruled(i) {
                        let (who, name) =
                            (self.figures[f].name.clone(), self.causes[k].name.clone());
                        self.cause_event(year, i, format!("{}, who led the {}, has died. The cause is without a voice for now. Its reason has not died with them.", who, name), vec![f]);
                    }
                }
            }
            let g = self.grievance(kind, i, year, &modes);
            self.causes[k].grievance = g;
            let mine = self.ruled(i);
            if self.regions[i].mode == Mode::Collapsed {
                self.causes.remove(k);
                continue;
            }
            if self.demand_met(&self.causes[k], year, &modes) && self.causes[k].face == Face::Zealot
            {
                // a zealot was never only after the school. Given it, the creed takes up the next thing.
                let next = self.open_grievance(i, 0.7, year, &modes);
                if let Some((kind, over)) = next {
                    if let Some(class) = self.base_of(kind, &self.regions[i]) {
                        let (was, rn, mark) = (
                            self.causes[k].name.clone(),
                            self.regions[i].name.clone(),
                            self.mark_of(kind, i),
                        );
                        let c = &mut self.causes[k];
                        c.kind = kind;
                        c.class = class;
                        c.name = kind.title(&rn);
                        c.strength = (c.strength * 0.6).max(0.1);
                        c.rung = 0;
                        c.on_rung = 0;
                        c.grievance = (over * kind.line()).min(1.0);
                        c.mark = mark;
                        if mine {
                            let (now, creed, leader) =
                                (c.name.clone(), creeds()[c.creed].name.as_str(), c.leader);
                            let who = leader
                                .map(|f| self.figures[f].name.clone())
                                .unwrap_or_else(|| "Its people".into());
                            self.cause_event(year, i, format!("The {} got what it asked for in {}, and did not go home. {} holds to {}, and the cause was never only that. It is now the {}: it grew out of {}.", was, rn, who, creed, now, kind.grievance_words()), leader.into_iter().collect());
                        }
                        k += 1;
                        continue;
                    }
                }
            }
            if self.demand_met(&self.causes[k], year, &modes) {
                let c = self.causes.remove(k);
                let r = &mut self.regions[i];
                r.sway(-0.06 * (0.5 + c.strength));
                if let Some(e) = r.class(c.class) {
                    // they got it by turning out together, and they will remember that
                    r.classes[e].org = (r.classes[e].org + 0.03 * (0.5 + c.strength)).min(0.99);
                }
                if mine || c.rung >= 1 {
                    let name = self.regions[i].name.clone();
                    self.cause_event(year, i, format!("The {} got what it asked for in {}: {}. People there learned that turning out together works.", c.name, name, c.kind.demand_words()), c.leader.into_iter().collect());
                }
                continue;
            }
            let org = self.regions[i]
                .class(self.causes[k].class)
                .map(|e| self.regions[i].classes[e].org)
                .unwrap_or(0.1);
            let line = kind.line();
            // in the player's realm a cause gathers slower among a people still spent from the
            // last blow, and faster where a long calm has let claimants collect (see `Sim::budget`)
            let spent = if mine {
                self.budget().clamp(0.5, 1.3)
            } else {
                1.0
            };
            let c = &mut self.causes[k];
            if g >= 0.7 * line {
                // it grows with the grievance and with how organised its people already are; slower without a leader
                let lead = if c.leader.is_none() {
                    0.35
                } else {
                    match c.face {
                        Face::Movement => 1.0,
                        Face::Zealot => 1.2,
                        Face::Adventurer => 1.4,
                    }
                } * if c.backer.is_some() { 1.8 } else { 1.0 };
                c.strength = (c.strength
                    + dt * lead * spent * (0.12 + 0.4 * org) * (g / line).min(2.0))
                .min(1.0);
            } else {
                c.strength -= dt * 0.45;
            }
            c.on_rung += 1;
            c.rest = (c.rest - 1).max(0);
            if c.strength <= 0.03 {
                let c = self.causes.remove(k);
                if mine {
                    let name = self.regions[i].name.clone();
                    self.cause_event(
                        year,
                        i,
                        format!(
                            "The {} faded in {}. What it was angry about had passed.",
                            c.name, name
                        ),
                        vec![],
                    );
                }
                continue;
            }
            if c.spurned > 0 {
                c.spurned -= 1;
            }
            // a new face comes forward while the grievance holds
            if c.leader.is_none() {
                c.headless -= 1;
                if c.headless <= 0 && g >= 0.7 * line {
                    let class = c.class;
                    let face = self.face_for(i, class, true);
                    let f = self.figure(i, class, Sub::Aware, year);
                    let c = &mut self.causes[k];
                    c.leader = Some(f);
                    c.face = face;
                    c.creed = creed_of(class);
                    if mine {
                        let (who, name) = (self.who(f), self.causes[k].name.clone());
                        let tail = match face {
                            Face::Movement => "The grievance had not gone anywhere, so neither had the cause.".to_string(),
                            Face::Zealot => format!("This one holds to {}: {}. A post and a pension will not move that.", creeds()[creed_of(class)].name, creeds()[creed_of(class)].words),
                            Face::Adventurer => "Nobody local would. This one is out for himself, and a rising suits him better than an answer.".to_string(),
                        };
                        self.cause_event(
                            year,
                            i,
                            format!("{} took up the {}. {}", who, name, tail),
                            vec![f],
                        );
                    }
                }
            }
            // under a new hand a cause may come to a strike, and waits there longer (`climb_wait`);
            // and a cause whose
            // law is before the realm waits to see what becomes of the bill
            let tabled = law_wanted(kind, self.regions[i].mode)
                .map(|l| {
                    self.seat
                        .as_ref()
                        .and_then(|s| s.bill.as_ref())
                        .map(|b| b.law == l && !b.repeal)
                        .unwrap_or(false)
                })
                .unwrap_or(false);
            let held = (self.causes[k].rung >= 1
                && self.causes[k].on_rung < self.climb_wait(i) as i32)
                || (mine && tabled);
            let wide = self.wide_at(kind, i);
            let c = &mut self.causes[k];
            // (a movement climbs as one body: see `bodies_month`)
            if !wide
                && !held
                && c.rung
                    < (if c.face == Face::Adventurer {
                        2
                    } else {
                        c.kind.top_rung()
                    })
                && c.strength >= CLIMB[c.rung]
                && c.on_rung >= 6
                && c.rest == 0
            {
                c.rung += 1;
                c.on_rung = 0;
                let (rung, name, leader) = (c.rung, c.name.clone(), c.leader);
                if mine || rung == 2 {
                    let rn = self.regions[i].name.clone();
                    let text = if rung == 1 {
                        format!(
                            "The {} called a strike in {}. Petitions had not been answered.",
                            name, rn
                        )
                    } else {
                        format!(
                            "The {} rose in {}. It began with a petition nobody answered.",
                            name, rn
                        )
                    };
                    self.cause_event(year, i, text, leader.into_iter().collect());
                }
            }
            // a strike cannot hold out for ever either: after a year the fund is dry (item 298)
            if self.causes[k].rung == 1 && self.causes[k].on_rung >= STRIKE_MONTHS {
                let c = &mut self.causes[k];
                c.rung = 0;
                c.on_rung = 0;
                c.rest = REGROUP;
                c.strength = (c.strength - 0.2).max(0.06);
                let (name, class) = (c.name.clone(), c.class);
                if let Some(e) = self.regions[i].class(class) {
                    self.regions[i].classes[e].org =
                        (self.regions[i].classes[e].org + 0.02).min(0.99);
                }
                if mine {
                    let rn = self.regions[i].name.clone();
                    self.cause_event(year, i, format!("The strike of the {} in {} is over. After a year out the strikers went back with nothing won, poorer, and better organised than they went out; the cause is a petition again.", name, rn), vec![]);
                }
            }
            // a rising cannot stay in the streets for ever: after a year it is spent. It leaves
            // the place angrier and better organised than it found it, and starts again from a petition.
            if self.causes[k].rung == 2 && self.causes[k].on_rung >= 12 {
                let c = &mut self.causes[k];
                c.rung = 0;
                c.on_rung = 0;
                c.rest = SPENT;
                c.strength = (c.strength - 0.5).max(0.06);
                let (name, class) = (c.name.clone(), c.class);
                let r = &mut self.regions[i];
                r.sway(0.06);
                if let Some(e) = r.class(class) {
                    r.classes[e].org = (r.classes[e].org + 0.03).min(0.99);
                }
                if mine {
                    let rn = self.regions[i].name.clone();
                    self.cause_event(year, i, format!("The rising of the {} in {} burned itself out. Nothing it asked for was given, and nobody there has forgotten.", name, rn), vec![]);
                }
                // an adventurer does not stay for the aftermath: he goes where the next fire is
                if self.causes[k].face == Face::Adventurer {
                    if let Some(f) = self.causes[k].leader.take() {
                        self.causes[k].headless = 6;
                        self.causes[k].face = Face::Movement;
                        wanderers.push((f, i));
                    }
                }
            }
            // example: a strike that holds teaches the districts next door, wherever the same
            // grievance waits. And a chapter of a movement carries word through its own realm
            // from the day it has people enough to send, on strike or not.
            {
                let c = &self.causes[k];
                let abroad =
                    c.rung >= 1 && c.strength >= if c.face == Face::Zealot { 0.35 } else { 0.5 };
                let home = self.wide_at(c.kind, i) && c.strength >= JOIN;
                if c.on_rung % 6 == 3 && (abroad || home) {
                    spreads.push((
                        c.kind,
                        i,
                        c.face == Face::Zealot,
                        c.creed,
                        c.name.clone(),
                        abroad,
                    ));
                }
            }
            // what a cause on the march does to the place it marches in
            let (rung, class) = (self.causes[k].rung, self.causes[k].class);
            let r = &mut self.regions[i];
            if rung >= 1 {
                if self.causes[k].face == Face::Zealot {
                    // a creed explains as it organises
                    if let Some(e) = r.class(class) {
                        r.classes[e].clarity += 0.004 * (1.0 - r.classes[e].clarity);
                    }
                }
                r.sway(if rung == 2 { 0.006 } else { 0.002 });
                if let Some(e) = r.class(class) {
                    r.classes[e].org =
                        (r.classes[e].org + if rung == 2 { 0.004 } else { 0.0015 }).min(0.99);
                    if rung == 2 {
                        r.classes[e].clarity += 0.006 * (1.0 - r.classes[e].clarity);
                    }
                }
            }
            k += 1;
        }
        // 2. example crosses borders, but only to where the same grievance is already waiting.
        // A shut border stops word of a strike. It does not stop a creed.
        self.bodies_month(year);
        for (kind, i, zealot, creed, source, abroad) in spreads {
            let mut ns: Vec<usize> = vec![];
            if self.wide_at(kind, i) {
                // a movement is one body: any region of its realm can join it, the sharpest grievance first
                let p = self.regions[i].polity;
                let mut home: Vec<(f64, usize)> = (0..self.regions.len())
                    .filter(|&j| j != i && self.regions[j].polity == p)
                    .map(|j| (self.grievance(kind, j, year, &modes), j))
                    .collect();
                home.sort_by(|a, b| b.0.partial_cmp(&a.0).unwrap().then(a.1.cmp(&b.1)));
                ns.extend(home.into_iter().map(|x| x.1));
            }
            if abroad {
                for j in self.world.regions[i].neighbours.clone() {
                    if !ns.contains(&j) {
                        ns.push(j);
                    }
                }
            }
            for j in ns {
                if !self.room_for_cause(j)
                    || self.causes.iter().any(|c| c.region == j && c.kind == kind)
                {
                    continue;
                }
                let (p, q) = (self.regions[i].polity, self.regions[j].polity);
                if p != q
                    && !zealot
                    && (self.stance_toward(p, q, &modes) >= 2
                        || self.stance_toward(q, p, &modes) >= 2)
                {
                    continue;
                }
                let Some(class) = self.base_of(kind, &self.regions[j]) else {
                    continue;
                };
                let g = self.grievance(kind, j, year, &modes);
                if g < 0.7 * kind.line() {
                    continue;
                }
                let f = self.figure(j, class, Sub::Aware, year);
                let name = kind.title(&self.regions[j].name);
                self.next_cause += 1;
                let face = if zealot { Face::Zealot } else { Face::Movement };
                self.causes.push(Cause {
                    id: self.next_cause,
                    kind,
                    region: j,
                    class,
                    name: name.clone(),
                    strength: 0.2,
                    rung: 0,
                    born: year,
                    on_rung: 0,
                    leader: Some(f),
                    headless: 0,
                    grievance: g,
                    mark: self.mark_of(kind, j),
                    face,
                    creed,
                    backer: None,
                    from: Some(i),
                    rest: 0,
                    spurned: 0,
                });
                if self.ruled(j) || self.ruled(i) {
                    let (who, from, to) = (
                        self.who(f),
                        self.regions[i].name.clone(),
                        self.regions[j].name.clone(),
                    );
                    let how = if p != q {
                        if zealot {
                            "The border did not stop it: a creed travels in people's heads."
                        } else {
                            "It came over the border with the carters."
                        }
                    } else {
                        ""
                    };
                    self.cause_event(year, j, format!("Word of the {} in {} reached {}. {} founded the {}. The same grievance was waiting there: {}. {}", source, from, to, who, name, self.grievance_at(kind, j), how).trim_end().to_string(), vec![f]);
                }
                break;
            }
        }
        // 3. adventurers on the road: each goes to the angriest district next door that has a grievance to ride
        for (f, i) in wanderers {
            let mut ns = self.world.regions[i].neighbours.clone();
            ns.sort_by(|a, b| {
                self.regions[*b]
                    .unrest
                    .partial_cmp(&self.regions[*a].unrest)
                    .unwrap()
                    .then(a.cmp(b))
            });
            for j in ns {
                if !self.room_for_cause(j) {
                    continue;
                }
                let Some((kind, over)) = self.open_grievance(j, 1.0, year, &modes) else {
                    continue;
                };
                let Some(class) = self.base_of(kind, &self.regions[j]) else {
                    continue;
                };
                self.figures[f].region = j;
                let name = kind.title(&self.regions[j].name);
                self.next_cause += 1;
                self.causes.push(Cause {
                    id: self.next_cause,
                    kind,
                    region: j,
                    class,
                    name: name.clone(),
                    strength: 0.3,
                    rung: 0,
                    born: year,
                    on_rung: 0,
                    leader: Some(f),
                    headless: 0,
                    grievance: (over * kind.line()).min(1.0),
                    mark: self.mark_of(kind, j),
                    face: Face::Adventurer,
                    creed: 0,
                    backer: None,
                    from: Some(i),
                    rest: 0,
                    spurned: 0,
                });
                if self.ruled(j) || self.ruled(i) {
                    let (who, from, to) = (
                        self.figures[f].name.clone(),
                        self.regions[i].name.clone(),
                        self.regions[j].name.clone(),
                    );
                    self.cause_event(year, j, format!("{} left the ashes in {} and turned up in {}, at the head of the {}. He did not make the grievance there: {}. He means to use it.", who, from, to, name, self.grievance_at(kind, j)), vec![f]);
                }
                break;
            }
        }
        // 4. the newborn: one region in twelve is looked at each month, so births are spread over the year
        for i in 0..self.regions.len() {
            if (i + m) % MONTHS != 0 || !self.room_for_cause(i) {
                continue;
            }
            // the sharpest grievance here that nobody has yet taken up
            let Some((kind, over)) = self.open_grievance(i, 1.0, year, &modes) else {
                continue;
            };
            let class = self.base_of(kind, &self.regions[i]).unwrap();
            let face = self.face_for(i, class, false);
            let f = self.figure(i, class, Sub::Aware, year);
            let name = kind.title(&self.regions[i].name);
            self.next_cause += 1;
            let c = Cause {
                id: self.next_cause,
                kind,
                region: i,
                class,
                name: name.clone(),
                strength: 0.12,
                rung: 0,
                born: year,
                on_rung: 0,
                leader: Some(f),
                headless: 0,
                grievance: (over * kind.line()).min(1.0),
                mark: self.mark_of(kind, i),
                face,
                creed: creed_of(class),
                backer: None,
                from: None,
                rest: 0,
                spurned: 0,
            };
            self.causes.push(c);
            if self.ruled(i) {
                let who = self.who(f);
                let tail = if face == Face::Zealot {
                    format!(
                        " Its founder holds to {}: {}.",
                        creeds()[creed_of(class)].name,
                        creeds()[creed_of(class)].words
                    )
                } else {
                    String::new()
                };
                self.cause_event(
                    year,
                    i,
                    format!(
                        "{} founded the {}. It grew out of {}. It wants {}.{}",
                        who,
                        name,
                        self.grievance_at(kind, i),
                        kind.demand_words(),
                        tail
                    ),
                    vec![f],
                );
            }
        }
        // 5. where buildings are counted, a strike or a rising leaves them standing empty: the
        // more of a trade is under a roof, the more those who work under it can stop
        for i in 0..self.regions.len() {
            if !self.regions[i].counted {
                continue;
            }
            // (people stop work over bread, the squeeze, a war and their own standing, not over
            // a school or a road; and nobody can stay out for ever: past a year the strike thins)
            let out = self
                .causes
                .iter()
                .filter(|c| c.region == i && c.rung >= 1 && c.kind.stops_work())
                .map(|c| {
                    crate::plant::STRUCK[c.rung - 1]
                        * c.strength
                        * (12.0 / (c.on_rung.max(12) as f64))
                })
                .fold(0.0, f64::max);
            self.regions[i].struck = out.min(0.6);
        }
    }

    /// The push the realm's causes give a bill on the table: a cause that wants this law is
    /// its people turned out for it, in every region where one stands.
    /// The same in realm `p`, for a ruler nobody plays (item 305 slice 4).
    pub fn causes_behind_in(&self, p: usize, l: usize) -> f64 {
        let mode = self.regions[self.polities[p].capital_region].mode;
        self.causes
            .iter()
            .filter(|c| {
                self.regions[c.region].polity == p
                    && self.regions[c.region].mode == mode
                    && law_wanted(c.kind, mode) == Some(l)
            })
            .map(|c| 0.15 * c.strength * (1.0 + c.rung as f64))
            .sum::<f64>()
            .min(0.6)
    }

    pub fn causes_behind(&self, l: usize) -> f64 {
        self.causes
            .iter()
            .filter(|c| {
                self.ruled(c.region) && law_wanted(c.kind, self.regions[c.region].mode) == Some(l)
            })
            .map(|c| 0.15 * c.strength * (1.0 + c.rung as f64))
            .sum::<f64>()
            .min(0.6)
    }

    /// The player backs a cause in a neighbouring realm with money and printed sheets.
    /// It grows faster for as long as it lives. If that realm breaks or buys the cause it
    /// finds out who paid, and answers in kind.
    pub fn sponsor_cause(&mut self, id: u32, year: i32) -> bool {
        let Some(k) = self.causes.iter().position(|c| c.id == id) else {
            return false;
        };
        let i = self.causes[k].region;
        let Some(me) = self.seat.as_ref().map(|s| self.regions[s.region].polity) else {
            return false;
        };
        let q = self.regions[i].polity;
        if q == me || self.causes[k].backer.is_some() || !self.neighbours_of(me).contains(&q) {
            return false;
        }
        let Some(s) = self.seat.as_mut() else {
            return false;
        };
        if s.funds() < SPONSOR_COST {
            return false;
        }
        s.spend(crate::player::B_POLITICS, SPONSOR_COST);
        let c = &mut self.causes[k];
        c.backer = Some(me);
        c.strength = (c.strength + 0.3).min(1.0);
        c.headless = c.headless.min(1);
        // a press and a strike fund: the people there organise, and the mood turns
        let r = &mut self.regions[i];
        if let Some(e) = r.exploited() {
            r.classes[e].org = (r.classes[e].org + 0.06).min(0.99);
        }
        r.sway(0.06);
        let c = &mut self.causes[k];
        let (name, rn, pn) = (
            c.name.clone(),
            self.regions[i].name.clone(),
            self.polities[q].name.clone(),
        );
        self.cause_event(year, i, format!("Your money reached the {} in {}, inside the {}. You did not make their grievance. You made sure it has a press and a strike fund.", name, rn, pn), vec![]);
        true
    }

    /// A realm that has just broken or bought a cause finds foreign money behind it, and pays
    /// the backer back in kind: the strongest unbacked cause in the backer's own realm gets a patron.
    fn expose_backer(&mut self, k: usize, year: i32) {
        let Some(b) = self.causes[k].backer.take() else {
            return;
        };
        let q = self.regions[self.causes[k].region].polity;
        let back_at = (0..self.causes.len())
            .filter(|&j| {
                self.regions[self.causes[j].region].polity == b && self.causes[j].backer.is_none()
            })
            .max_by(|x, y| {
                self.causes[*x]
                    .strength
                    .partial_cmp(&self.causes[*y].strength)
                    .unwrap()
                    .then(y.cmp(x))
            });
        let mine = self.seat.as_ref().map(|s| self.regions[s.region].polity) == Some(b);
        let (name, pn) = (self.causes[k].name.clone(), self.polities[q].name.clone());
        match back_at {
            Some(j) => {
                self.causes[j].backer = Some(q);
                self.causes[j].strength = (self.causes[j].strength + 0.15).min(1.0);
                if mine {
                    let (i2, n2) = (self.causes[j].region, self.causes[j].name.clone());
                    self.cause_event(year, i2, format!("The {} found your money behind the {}. Within the season the {} at home had a new press and a strike fund, and nobody asked where from.", pn, name, n2), vec![]);
                }
            }
            None if mine => {
                let i = self.causes[k].region;
                self.cause_event(year, i, format!("The {} found your money behind the {}. It has no cause in your realm to pay back through, for now.", pn, name), vec![]);
            }
            None => {}
        }
    }

    /// The chance that a forceful answer to cause `k` works: 1 buying off its leader, 2 repressing it.
    ///
    /// Thesis: an answer does what its button says, so a ruler can plan.
    /// Counter: then repression is a lever, not a gamble. Soldiers sent against a crowd have
    /// broken it and have been broken by it; a leader offered a pension has taken it and has
    /// read it out in the hall. Raven: options are "not even always obviously guaranteed to
    /// work out", and a risky choice rolls against "the realm's own figures".
    /// Synthesis: the two answers that use force or money on a cause can fail. The chance is
    /// reckoned from what the realm has in that place, not from a ruler's talents, and it is
    /// shown before the choice is made.
    /// - Repression: the armed force kept in the region (`Region::repression`, the armed-men
    ///   lever and the militia) against the crowd (the cause's strength, and how organised its
    ///   class is). A strike is harder to break than a petition, a rising harder still, and
    ///   unpaid soldiers break nothing.
    /// - A pension: a leader with a strong cause behind him, among people who see clearly who
    ///   rules, has more to lose than the treasury can pay. An adventurer always takes it; a
    ///   zealot never does.
    pub fn answer_odds(&self, k: usize, what: usize) -> f64 {
        let c = &self.causes[k];
        let r = &self.regions[c.region];
        let class = r.class(c.class).map(|e| &r.classes[e]);
        match what {
            1 => match c.face {
                _ if c.leader.is_none() || c.spurned > 0 => 0.0,
                Face::Zealot => 0.0,
                Face::Adventurer => 1.0,
                Face::Movement => {
                    (1.05 - 0.45 * c.strength - 0.4 * class.map(|x| x.clarity).unwrap_or(0.0))
                        .clamp(0.15, 0.95)
                }
            },
            2 => {
                let crowd = c.strength * (0.5 + class.map(|x| x.org).unwrap_or(0.0));
                let unpaid = if self
                    .seat
                    .as_ref()
                    .map(|s| s.funds() <= 0.0)
                    .unwrap_or(false)
                {
                    0.2
                } else {
                    0.0
                };
                (0.55 + 0.6 * r.repression() - 0.5 * crowd - 0.1 * c.rung as f64 - unpaid)
                    .clamp(0.1, 0.95)
            }
            _ => 1.0,
        }
    }

    /// The throw for one answer. It comes from the cause's own state and the month, not from the
    /// world's dice, so asking does not change what happens anywhere else.
    fn answer_roll(&self, k: usize, what: usize, now: i32) -> f64 {
        let c = &self.causes[k];
        let h = (c.id as u64).wrapping_mul(0x9E37_79B9_7F4A_7C15)
            ^ ((now as u64) << 20)
            ^ ((what as u64) << 4)
            ^ c.strength.to_bits()
            ^ self.regions[c.region].pop.to_bits().rotate_left(17)
            ^ ((c.on_rung as u64) << 40);
        let mut rng = crate::rng::Rng::new(h);
        rng.f64();
        rng.f64()
    }

    /// What it costs the player to buy off a cause's leader.
    pub fn buy_cost(&self, c: &Cause) -> f64 {
        (10.0 + 40.0 * c.strength).round()
    }

    /// The player answers a cause: 0 concede (do what it asks, where that is one act),
    /// 1 buy off its leader, 2 repress it.
    pub fn answer_cause(&mut self, id: u32, what: usize, year: i32, now: i32) -> bool {
        let Some(k) = self.causes.iter().position(|c| c.id == id) else {
            return false;
        };
        let (i, kind) = (self.causes[k].region, self.causes[k].kind);
        if !self.ruled(i) {
            return false;
        }
        match what {
            0 => match kind {
                Kind::Bread => {
                    if let Some(s) = self.seat.as_mut() {
                        s.acted.remove(&(0, i));
                    }
                    if self.act(0, i, now) {
                        // carted grain answers the petition for now; the league stands down a step
                        let c = &mut self.causes[k];
                        c.strength = (c.strength - 0.3).max(0.0);
                        true
                    } else {
                        false
                    }
                }
                Kind::Ease => {
                    let Some(s) = self.seat.as_mut() else {
                        return false;
                    };
                    let def = &crate::player::levers(s.mode())[0];
                    let step = (def.hi - def.lo) / 4.0;
                    if s.levers[0] <= def.lo + 1e-9 {
                        return false;
                    }
                    // a concession is in force the day it is made, and the order goes with it
                    s.levers[0] = (s.levers[0] - step).max(def.lo);
                    s.orders[0] = s.orders[0].min(s.levers[0]);
                    true
                }
                Kind::Peace => false,
                Kind::School if law_wanted(kind, self.regions[i].mode).is_none() => {
                    self.build(SCHOOL, i)
                }
                Kind::Road => self.build(ROAD, i),
                // what they want is a law, and a law has to be fought through: conceding is
                // putting the bill before the realm. The cause stands down a step and waits.
                // under capital the Open Gates want the tariff law struck off: free trade is the custom
                Kind::FreeTrade if law_wanted(kind, self.regions[i].mode).is_none() => {
                    let Some(l) = self.seat.as_ref().and_then(|s| {
                        s.enacted
                            .iter()
                            .copied()
                            .find(|&l| matches!(crate::laws::laws()[l].trade, Some(1..=3)))
                    }) else {
                        return false;
                    };
                    if self.propose_repeal(l, year) {
                        let c = &mut self.causes[k];
                        c.strength = (c.strength - 0.2).max(0.05);
                        if c.rung > 0 {
                            c.rung -= 1;
                            c.on_rung = 0;
                        }
                        true
                    } else {
                        false
                    }
                }
                Kind::School
                | Kind::Charter
                | Kind::Hours
                | Kind::Rotation
                | Kind::FreeTrade
                | Kind::Protection => {
                    let Some(l) = law_wanted(kind, self.regions[i].mode) else {
                        return false;
                    };
                    if self.propose(l, year) {
                        let c = &mut self.causes[k];
                        c.strength = (c.strength - 0.2).max(0.05);
                        if c.rung > 0 {
                            c.rung -= 1;
                            c.on_rung = 0;
                        }
                        true
                    } else {
                        false
                    }
                }
            },
            1 => {
                let cost = self.buy_cost(&self.causes[k]);
                let Some(s) = self.seat.as_mut() else {
                    return false;
                };
                if s.funds() < cost
                    || self.causes[k].leader.is_none()
                    || self.causes[k].face == Face::Zealot
                    || self.causes[k].spurned > 0
                {
                    return false;
                }
                let odds = self.answer_odds(k, 1);
                let ok = self.answer_roll(k, 1, now) < odds;
                self.last_try = Some(Try { id, what, ok, odds });
                if !ok {
                    // the offer is read out: no coin changes hands, and the cause is the stronger for it
                    let c = &mut self.causes[k];
                    c.spurned = SPURNED;
                    c.strength = (c.strength + 0.05).min(1.0);
                    let (f, name) = (c.leader.unwrap(), c.name.clone());
                    let who = self.who(f);
                    self.cause_event(year, i, format!("{} read the rulers' offer of a post and a pension aloud to the {}. Nobody there will hear of one for two years.", who, name), vec![f]);
                    return true;
                }
                let s = self.seat.as_mut().unwrap();
                s.spend(crate::player::B_POLITICS, cost);
                let c = &mut self.causes[k];
                let f = c.leader.take().unwrap();
                // a bought leader is the rulers' creature now, and will not lead this again
                self.figures[f].sub = Sub::Reaction;
                let c = &mut self.causes[k];
                // Nobody steps into a bought leader's place for a year, and a cause that has seen
                // its voice sold calls nothing new for a year and a half. (Retuned in 0.25.0: on
                // capital's new base a cause regrows in months, and eight months without a voice
                // moved risings 4%. Organisation, not mood: the grievance is untouched.)
                c.headless = BOUGHT_HEADLESS;
                c.rest = c.rest.max(BOUGHT_REST);
                c.face = Face::Movement;
                c.strength = (c.strength - 0.25).max(0.04);
                if c.rung > 0 {
                    c.rung -= 1;
                    c.on_rung = 0;
                }
                let (who, name) = (self.who(f), self.causes[k].name.clone());
                self.cause_event(year, i, format!("{} left the {} for a post and a pension. The cause lost its voice, not its reason.", who, name), vec![f]);
                true
            }
            2 => {
                let odds = self.answer_odds(k, 2);
                let ok = self.answer_roll(k, 2, now) < odds;
                self.last_try = Some(Try { id, what, ok, odds });
                if !ok {
                    // the soldiers are met in the street and give way: a cause that has seen the
                    // state blink climbs, and a fifth of the arms kept in the place stay in the
                    // street. (Material things only, by Raven's rule of 2026-12-01: a choice does
                    // not push unrest or clarity directly. The mood follows from the strike.)
                    let c = &mut self.causes[k];
                    c.strength = (c.strength + 0.1).min(1.0);
                    if c.rung < 2 {
                        c.rung += 1;
                        c.on_rung = 0;
                    }
                    let (name, rung) = (c.name.clone(), c.rung);
                    self.regions[i].market.stock[crate::goods::ARMS] *= 0.8;
                    self.cause_event(year, i, format!("Security moved on the {} and was met in the street. The soldiers gave way; the {} did not, and it is {} now.", name, name, ["a petition", "a strike", "a rising"][rung]), vec![]);
                    return true;
                }
                let c = &mut self.causes[k];
                let f = c.leader.take();
                c.headless = 10;
                c.strength = (c.strength - 0.3).max(0.04);
                c.rung = 0;
                c.on_rung = 0;
                let (name, class) = (c.name.clone(), c.class);
                let r = &mut self.regions[i];
                r.sway(0.04);
                if let Some(e) = r.class(class) {
                    r.classes[e].clarity += 0.06 * (1.0 - r.classes[e].clarity);
                }
                let text = match f {
                    Some(f) => {
                        self.figures[f].died = Some(year);
                        format!("Security broke up the {} and {} did not come home. Everyone in the district knows why.", name, self.figures[f].name)
                    }
                    None => format!("Security broke up a meeting of the {}. It had no leader to take, so it took the hall.", name),
                };
                self.cause_event(year, i, text, f.into_iter().collect());
                true
            }
            _ => false,
        }
    }

    /// Once a year, other realms answer the causes in their own regions, each after its kind.
    pub(crate) fn causes_year(&mut self, year: i32) {
        for k in 0..self.causes.len() {
            let i = self.causes[k].region;
            if self.ruled(i) || self.causes[k].rung == 0 {
                continue;
            }
            // A ruler answers one strike in two while one or two places are out. Past that
            // the soldiers, the purse and the hall are spread over every place at once, and
            // the realm gets to about one of them a year: a movement out across a realm
            // cannot be put down province by province. (0.31: before, every strike was
            // answered one year in two however many there were, and once a movement's
            // chapters followed each other out the lords broke each while it was still weak.)
            let out = (0..self.causes.len())
                .filter(|&j| {
                    self.causes[j].rung >= 1
                        && self.regions[self.causes[j].region].polity == self.regions[i].polity
                })
                .count();
            let roll = self.chunk_rng.f64();
            if roll > 1.0 / (out.max(2) as f64) {
                continue;
            }
            let class = self.causes[k].class;
            // whatever it does next, it goes through the cause's books first
            if !matches!(self.regions[i].mode, Mode::Communal) {
                self.expose_backer(k, year);
            }
            match self.regions[i].mode {
                // lords and the Directorate send troops
                Mode::Tributary | Mode::Directorate => {
                    let c = &mut self.causes[k];
                    if let Some(f) = c.leader.take() {
                        self.figures[f].died = Some(year);
                    }
                    let c = &mut self.causes[k];
                    c.headless = 10;
                    c.strength = (c.strength - 0.3).max(0.04);
                    c.rung = 0;
                    c.on_rung = 0;
                    let r = &mut self.regions[i];
                    r.sway(0.04);
                    if let Some(e) = r.class(class) {
                        r.classes[e].clarity += 0.06 * (1.0 - r.classes[e].clarity);
                    }
                }
                // capital buys the leader, unless the leader cannot be bought
                Mode::Capitalist => {
                    if self.causes[k].face == Face::Zealot {
                        continue;
                    }
                    if let Some(f) = self.causes[k].leader.take() {
                        self.figures[f].sub = Sub::Reaction;
                    }
                    let c = &mut self.causes[k];
                    // (the same pension the player's realm pays: see `BOUGHT_REST`)
                    if crate::plant::count_all() {
                        c.headless = BOUGHT_HEADLESS;
                        c.rest = c.rest.max(BOUGHT_REST);
                    } else {
                        c.headless = 8;
                    }
                    c.strength = (c.strength - 0.25).max(0.04);
                    c.rung -= 1;
                    c.on_rung = 0;
                }
                // the councils argue it out and mostly give way
                _ => {
                    let c = &mut self.causes[k];
                    c.strength = (c.strength - 0.4).max(0.0);
                }
            }
        }
        // a realm at war with the player, or one whose order cannot live beside the player's,
        // pays for trouble in the player's realm when it finds some
        let Some(me) = self.seat.as_ref().map(|s| self.regions[s.region].polity) else {
            return;
        };
        let modes: Vec<Mode> = (0..self.polities.len())
            .map(|p| {
                if self.polities[p].alive {
                    self.polity_mode(p)
                } else {
                    Mode::Collapsed
                }
            })
            .collect();
        let foes: Vec<usize> = self
            .neighbours_of(me)
            .into_iter()
            .filter(|&q| {
                self.at_war(me, q) || crate::goods::rulers_stance(modes[q], modes[me]) >= 2
            })
            .collect();
        if foes.is_empty() {
            return;
        }
        for k in 0..self.causes.len() {
            let i = self.causes[k].region;
            if !self.ruled(i) || self.causes[k].backer.is_some() || self.causes[k].strength < 0.25 {
                continue;
            }
            let roll = self.chunk_rng.f64();
            if roll > 0.2 {
                continue;
            }
            let q = foes[(self.chunk_rng.f64() * foes.len() as f64) as usize % foes.len()];
            self.causes[k].backer = Some(q);
            self.causes[k].strength = (self.causes[k].strength + 0.15).min(1.0);
            let (name, pn) = (self.causes[k].name.clone(), self.polities[q].name.clone());
            self.cause_event(year, i, format!("Money and printed sheets from the {} reached the {}. They did not make the grievance. They are making sure it is heard.", pn, name), vec![]);
        }
    }
}
