//! The history simulation: three centuries after the Severance, yearly ticks.
//! Base -> production -> relations -> computed classes -> struggle -> institutions -> base.

use crate::det::Det;
use crate::heuristics::{Fit, CHECK_EVERY};
use crate::names;
use crate::rng::Rng;
use crate::society::*;
use crate::world::World;
use std::collections::BTreeMap;

#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Role {
    Ruling,
    Middle,
    Exploited,
    Unwaged,
}

pub fn role(k: ClassKind) -> Role {
    match k {
        // (landlords rule beside capital, as capital does beside the cadre under a Directorate:
        // the first ruling class in an order's layout is the one `Region::ruling` finds)
        ClassKind::Lords | ClassKind::Capital | ClassKind::Cadre | ClassKind::Landlords => Role::Ruling,
        ClassKind::Traders | ClassKind::PettyOwners => Role::Middle,
        ClassKind::Peasants | ClassKind::Proletariat | ClassKind::Commoners => Role::Exploited,
        ClassKind::Unwaged => Role::Unwaged,
    }
}

#[derive(Clone, Debug)]
pub struct Polity {
    /// What it is called now: the word for its ruling order, and its own word.
    pub name: String,
    /// Its own word, which it keeps through every change of ruling order.
    pub word: String,
    pub founded: i32,
    pub capital_region: usize,
    pub alive: bool,
    /// Its treasury and building sites while nobody plays it (see `rulers.rs`).
    pub purse: crate::rulers::Purse,
}

/// The share of what a realm turns out a head below which a household is in want, however rich the realm.
pub const ENOUGH_SHARE: f64 = 0.70;
/// What storming the quotas costs a Directorate each year, for each point the quota stands
/// above the norm: the share of its plant worn out, and how fast the worn-out organise.
const STORM_WEAR: f64 = 0.1;
const STORM_ORG: f64 = 0.06;
/// The share of output a commune under full siege turns over to arms, and what a share so
/// spent adds to what it can field (the state's own share counts three for one).
/// What the lords' villages turn out beside what their land and tools give (M4 close, 0.90).
/// Thesis (to 0.89): a village turns out what its land and tools give, as any order does.
/// Counter: then the peasants' mean income sat on the bread line itself (1.10 against 1.10 in
/// year one, 192 provinces), so half of every village was in want in an ordinary year: 57% in
/// year one, 0.43 as the median of the lords' first eighty years, 68% in the first year of
/// Raven's seat (seed 13). That is a famine every year, and it is not the record: the great
/// famines came in runs of bad harvests (1315 to 1317), and between them the village lived by
/// more than its strips: the commons and the waste, gleaning, a cow and a pig, spinning and
/// carting in the slack months (by-employments, the cottage side of the economy). The peasant
/// held his own means of production (Capital I, ch. 26 to 27, on what enclosure took away).
/// Synthesis: the village turns out `VILLAGE` times what its land and tools give. Year one in
/// want: 0.28 (from 0.57), year five 0.19, year twenty 0.43 as the lords' take climbs; seed 13's
/// seat 29% (from 68%). Capital still turns out far more a head, by its tools (6 to 1 in the
/// first eighty years). The table: the lords hold 65% of the map in years 0 to 80 (from 45%),
/// changes of ruling order fall back into their band, and capital's early hunger too.
pub const VILLAGE: f64 = 1.15;

pub const ARMS_LEVY: f64 = 0.10;
/// How much the standing army a commune's arms levy raises counts toward the caste (`councils_parts`).
pub const ARMY_CASTE: f64 = 3.0;
/// The share of the assemblies away under arms at a full arms levy (`councils_parts`).
pub const MOBILISED: f64 = 0.4;
pub const ARMS_YIELD: f64 = 3.0;
#[derive(Clone, Debug)]
pub struct Region {
    pub id: usize,
    pub name: String,
    pub short: String,
    pub polity: usize,
    pub mode: Mode,
    pub mode_since: i32,
    pub pop: f64,
    pub capacity: f64,
    /// Means of production per head (tools, machines, pools), in labour-years.
    pub tools: f64,
    pub fert: f64,
    pub salvage: f64,
    pub minerals: f64,
    pub info_base: f64,
    pub coastal: bool,
    pub classes: Vec<Strip>,
    /// Accumulation corners (capitalist meaning: wage share, employment, debt/output).
    pub w: f64,
    pub v: f64,
    pub d: f64,
    pub tribute: f64,
    pub rotors: [Rotor; 4],
    pub insts: Vec<Institution>,
    pub pressure: Pressure,
    pub chunks: Vec<Chunk>,
    pub output: f64,
    pub profit_share: f64,
    pub profit_rate: f64,
    pub state_share: f64,
    pub unrest: f64,
    /// What policy and events have done to the mood, apart from conditions: fear after a
    /// crackdown, patience after a concession, anger after a broken promise. Unrest is worked
    /// out afresh every year from how people live and how clearly they see it; this is the
    /// part that is memory. It fades by a quarter a year.
    pub temper: f64,
    /// What made this year's unrest, in the order the page lists it: the vanguard, a cadre grown
    /// into a caste, the aware who go without, the organised who go without, famine, what forts
    /// and granaries damp (negative), what fear holds down (negative). What is left of unrest
    /// after these is the mood: `temper` and whatever has swayed it since. Kept only to be shown.
    pub why_unrest: [f64; 7],
    /// What made this year's hunger: the ruled below enough, and goods the market could not supply.
    pub why_hunger: [f64; 2],
    /// Last year's births and deaths of each class, as shares of its people (item 442), and the
    /// region's people born and dead that year.
    pub vital: Vec<[f64; 2]>,
    pub born_died: [f64; 2],
    /// Levels of the building for each good, where they are counted (see `plant.rs`).
    pub plant: [f64; crate::goods::N],
    /// What the ground gives and allows here (`land.rs`, M8 slice 3): room for farms, mines and
    /// fuel works, what water and the season do to a farm's yield, the cold's fuel. `None` on
    /// a world without a ground (generator 1).
    pub land: Option<crate::land::Land>,
    /// Levels' worth the ground refused: what sites that finished on ground another queue had
    /// just filled could not add (each such site adds only the room left). Kept so every level
    /// paid for is accounted for.
    pub refused: f64,
    /// What the usual pace of building had put up when the buildings were last counted. The
    /// rest of `plant` is what a ruler ordered beyond it, and that part is kept as trades and
    /// people move.
    pub usual_was: [f64; crate::goods::N],
    /// The apparatuses standing here, a level each (`superstructure.rs`, item 430).
    pub app: [u8; crate::superstructure::N_APP],
    /// The apparatuses others own here, by owner (`superstructure::OWNERS`: capital, the church,
    /// the movement) and kind, a level each (slice 5, item 433). The state's line does not reach them.
    pub held: [[u8; crate::superstructure::N_APP]; crate::superstructure::N_OWN],
    /// The production method the realm works each building by here (item 228, `plant::METHODS`):
    /// set each month from the player's choice or the ruler's habit. Under capital, capital's
    /// own levels go by `plant::method_of_prod` instead.
    pub method: [u8; crate::goods::N],
    /// Who holds the levels of each building: shares that sum to 1, in the order of
    /// `owners::NAMES` (the realm, capital, the estates, those who work it). See `owners.rs`.
    pub owners: [[f64; crate::owners::N_OWNERS]; crate::goods::N],
    /// Capital held here from abroad (item 40, `abroad.rs`): for each realm whose capital holds
    /// levels here, the share of capital's levels of each building that are that realm's. The
    /// rest of capital's share is at home.
    pub abroad: Vec<(usize, [f64; crate::goods::N])>,
    /// Are this region's buildings counted level by level? True where the player rules.
    pub counted: bool,
    /// The share of this region's housed hands that are out on strike or in the streets this
    /// month (0 to 0.6). Set only where buildings are counted: see `causes::Sim::causes_month`.
    pub struck: f64,
    /// People who arrived here and who left in the last year's movement of people
    /// (`migration.rs`, item 418), in the units of `pop`.
    pub came: f64,
    pub went: f64,
    /// The share of the lords' land taken into consolidated farms (`enclosure.rs`, item 439),
    /// last year's change in it, and the share of it whose tenants were bought out.
    pub enclosed: f64,
    pub enclosing: f64,
    pub tenants: f64,
    /// Years the foreign engineers have left here (`skills.rs`, item 440).
    pub engineers: f64,
    /// What the pithead smelts at home adds to tools a head, as it stood last year (`plant::SMELT`).
    pub smelted: f64,
    /// The crafts here by law under the lords (item 275, `laws::Law::crafts`): 1 free (labour
    /// follows what an hour fetches further, and a trade gathered past the usual pace gains its
    /// scale), -1 bound by guild charter, 0 custom. Set each month by the market.
    pub crafts: i8,
    /// How far forts and granaries damp the mood that conditions make (1: not at all).
    pub calm: f64,
    /// Encirclement, 0 to 1: how far realms of the owning orders on a commune's borders outweigh
    /// what it can put in the field. Nothing for any other order.
    pub siege: f64,
    /// Alarm, 0 to 1: how far the rulers of this region fear the example of a commune on
    /// their realm's border whose working people out-live their own (`war::LEAD_FULL`).
    /// Nothing under councils, and nothing in a realm the player rules: her arms and her
    /// border are hers to set.
    pub alarm: f64,
    /// How far this region is called up for a war its realm is fighting, 0 to 1 (see
    /// `war::MOBIL_HANDS`): hands under arms make nothing, and the army buys arms here.
    pub mobilised: f64,
    /// The realm whose army holds this region in war, if any (war slice W2, item 469): its
    /// output is halved and a share of it requisitioned until the peace, when the hold lifts.
    /// The region stays its own realm's; only a treaty moves a border.
    pub held_by: Option<usize>,
    /// Raided this day by an enemy whose plan is to raid and burn (W4, `war::RAIDED_OUTPUT`).
    pub raided: bool,
    /// The share of output a besieged commune turns over to arms.
    pub arms: f64,
    pub deprivation: f64,
    pub tension: f64,
    pub trade: f64,
    pub capital_in: f64,
    pub superprofit: f64,
    pub famine: bool,
    pub principal: usize,
    pub tools_prev: f64,
    pub market: crate::goods::Market,
    /// What has been built here, and what is being built.
    pub works: Vec<crate::works::Work>,
    /// Money organisations have put aside for the next strike here.
    pub strike_fund: f64,
    /// Gearbox: drive each rotor receives from the one before it in the backbone cycle.
    pub gear: [f64; 4],
    /// Each rotor's slow mean energy, so resonance means "unusually high together".
    pub ebar: [f64; 4],
    /// How strongly the rotors are surging at once (0 = calm).
    pub resonance: f64,
    /// Running scriptlets (data-driven chunks).
    pub data_chunks: Vec<crate::scriptlets::Active>,
    /// Last year each scriptlet started here.
    pub chunk_last: BTreeMap<usize, i32>,
    /// Fitted stand-ins, per class and poverty line.
    pub fits: BTreeMap<(ClassKind, usize), Fit>,
    /// The contradiction engine's five triangles, read in shadow (see `triangles.rs`).
    pub tri: crate::triangles::Triangles,
    /// The working class's customary real income: what it has lived on over a generation, in
    /// goods at par prices. Read under capital (on since 0.25.0).
    pub custom: f64,
    /// What the owners' plant is worth on their books against what it would cost new (1):
    /// written down in a crisis, restored as new plant replaces old. Read under capital (on since 0.25.0).
    pub book: f64,
    /// The owners' plant by year of purchase, youngest first, as shares (empty until used).
    /// Read only under `STRATA_WAVES=1`.
    pub ages: Vec<f64>,
    /// Goods held unsold last year, as a share of a year's demand (`triangles::unsold`).
    /// Read under capital (investment follows sales).
    pub held_was: f64,
    /// The rate of interest the works paid on their debt `d` this year: the bank law's
    /// (`debt::terms`; the credit triangle, slice 1). 0 outside capital.
    pub interest: f64,
    /// The year a bank run broke here and waits on the ruler's answer (the credit triangle,
    /// slice 3; `debt.rs`). 0: none.
    pub run: i32,
    /// Years the banks lend the works here nothing, after a run.
    pub lend_shut: i32,
    /// Improvement rent (item 444): the land-work levels raised on the estates' ground since the
    /// last lease ran out, the levels counted at the last look, and the rent the lease ends have
    /// added so far, as a share of what the land yields (`triangles::ground_rent`).
    pub improved: f64,
    pub land_was: f64,
    pub lease_rent: f64,
    /// How far the realm's income a head has stood above the producers' over a generation
    /// (`triangles::keep_custom`): read only by the social element of enough (`STRATA_SOCIAL`).
    pub custom_ratio: f64,
    /// How much of their own plots the wage workers still hold here since the lords fell (item
    /// 1098): 1 at the turn, 0 when the last strip is gone.
    pub plots: f64,
    /// The home workers' slice of last year's dividends from capital placed abroad (output
    /// units): the labour aristocracy, paid in wages (`triangles::ARISTOCRACY`, item 40).
    pub aristocracy: f64,
    /// The councils' working day this year against the one their assemblies set: below 1 where
    /// a better production method is partly taken as free time (item 228,
    /// `triangles::councils_day`). 1 in every other order.
    pub hours: f64,
    /// How hard the working day is driven under capital, against the usual (1): the Pace of
    /// work lever where the player rules, the rulers' own setting elsewhere (item 512).
    pub pace: f64,
    /// Wage pressure as the rulers here have set it where nobody plays (item 512, slice 3):
    /// the player's lever of that name, read by the same rules.
    pub squeeze: f64,
    /// The concentration of capital here, 0 to 1: how much of the plant a few houses hold
    /// (item 514; `triangles.rs`, "concentration"). Zero outside capital.
    pub conc: f64,
    /// The year a ruler nobody plays last answered a trust that had cornered a market here.
    pub cornered: i32,
    /// Who handed over this year's take (the treasury's inflow), as shares that sum to 1 or
    /// less (the rest is what the realm's own works drew): item 276, display only.
    pub take_by: Vec<(ClassKind, f64)>,
    /// Labour productivity under capital, against the plant a building had when it was first
    /// reckoned (1): it rises as owners deepen their plant, and a building then needs
    /// `plant::HANDS / prod` hands (`triangles::accumulate_law`, Marx's general law, Capital I ch. 25).
    pub prod: f64,
    /// Last year's growth of `prod`: the Goodwin rotor's productivity growth under the law.
    pub prod_growth: f64,
    /// Ground rent paid this year to the estates (output units): see `triangles::ground_rent`.
    pub rent: f64,
    /// What each kind of owner drew this year (output units, in the order of `owners::NAMES`):
    /// rent to the estates, and profit of enterprise not ploughed back by owned share.
    pub dividend: [f64; crate::owners::N_OWNERS],
}

/// Want at which a year counts against the order (item 1005): four of the ruled in five go short.
pub const WANT_LONG: f64 = 0.8;
/// How many such years an order is given before they begin to tell.
pub const WANT_BORNE: u32 = 5;

impl Region {
    /// Want as a crisis reads it: the mean of this year and the two before, so that a single bad
    /// harvest does not bring an order down (item 1005). `want_memory` 1 on the sheet reads the year alone.
    pub fn want_felt(&self) -> f64 {
        if crate::balance::sheet().want_memory < 3.0 {
            return self.deprivation;
        }
        let [a, b] = self.pressure.want_was;
        (self.deprivation + a + b) / 3.0
    }
    /// How far long want has worn the order here: `want_wear` for each year of it past `WANT_BORNE`.
    /// What holds the order up is divided by one more than this, whichever order it is: a people that
    /// goes short for a generation neither works for its rulers nor fears them as it did.
    pub fn worn(&self) -> f64 {
        let b = crate::balance::sheet();
        (b.want_wear * self.pressure.want_years.saturating_sub(WANT_BORNE) as f64).min(b.want_worn_most)
    }
    /// How far that wear has turned the people of a commune to those who want the market back.
    pub fn turned_by_want(&self) -> f64 {
        crate::balance::sheet().want_turns * self.worn()
    }
    pub fn class(&self, k: ClassKind) -> Option<usize> {
        self.classes.iter().position(|c| c.kind == k)
    }
    pub fn by_role(&self, r: Role) -> Option<usize> {
        // the largest class of that role
        let mut best: Option<usize> = None;
        for (i, c) in self.classes.iter().enumerate() {
            if role(c.kind) == r && best.map(|b| self.classes[b].share < c.share).unwrap_or(true) {
                best = Some(i);
            }
        }
        best
    }
    /// Policy or an event sways the mood: unrest moves now, and the sway is remembered.
    /// What a crash does to a province under capital (the crisis block in `Sim::crisis`, kept in
    /// one place so that a crash that spreads, item 204, can call it too): the deeper the pile of
    /// unsold goods, the harder the crash that clears it.
    pub(crate) fn crash(&mut self, year: i32) {
        self.pressure.crisis_years += 1;
        self.pressure.last_crisis = year;
        let oh = self.pressure.overhang;
        // (the houses that fail are bought up by those that stand: item 514)
        self.concentrate(crate::triangles::CONC_CRISIS);
        self.v = (self.v - 0.08 - 0.10 * oh).max(0.45);
        self.d *= 0.6;
        self.w = (self.w - 0.04).max(0.3);
        self.tools *= 0.96 - 0.12 * oh;
        if crate::triangles::waves_on() {
            // what goes under first is the oldest works
            crate::triangles::scrap_oldest(&mut self.ages, 0.04 + 0.12 * oh);
        }
        if crate::triangles::marx_accumulation() {
            // and what survives changes hands at what it can still earn
            self.book = crate::triangles::devalue(self);
        }
        self.sway(0.25 * oh);
        self.pressure.overhang = oh * 0.35;
    }

    pub fn sway(&mut self, delta: f64) {
        self.unrest = (self.unrest + delta).clamp(0.0, 1.0);
        self.temper = (self.temper + delta).clamp(-0.4, 0.4);
    }
    /// What counts as enough to live on here. Bread is the floor, but the measure is social: a
    /// household with less than a set share of what the realm turns out a head is in want,
    /// however rich the realm. So want comes from how the product is divided: what rulers take
    /// and what is set aside for new plant both come off the table. Where the product is shared
    /// evenly, only scarcity and the pace of building bring want. (Starving is not social: that
    /// line stays put.)
    pub fn enough(&self) -> f64 {
        // What people have actually lived on (Raven's gate of 2026-12-01, question 6): under
        // every order, enough is the producers' own custom, as it has been under capital since
        // 0.25.0. A tribute or a quota is borne against what the villages and the works are
        // used to, not against a fixed share of output. Held off for now: see
        // `triangles::custom_everywhere`.
        // Marx's social element (Raven's card of 2026-12-02, "Turn it on as measured"; on since 0.66):
        // outside capital, the old social share is lifted by how far the realm has pulled ahead of
        // the producers since their custom formed. See `triangles::social_on`.
        if crate::triangles::social_on() && self.mode != Mode::Capitalist && self.custom > 0.0 {
            return (ENOUGH_SHARE * self.output / self.pop.max(1.0)).max(1.1) * (1.0 + crate::triangles::gamma() * crate::triangles::social_gap(self));
        }
        if crate::triangles::marx_accumulation() && self.mode == Mode::Capitalist {
            return self.necessary();
        }
        if crate::triangles::marx_accumulation() && crate::triangles::custom_everywhere() {
            return self.necessary().max(ENOUGH_SHARE * self.output / self.pop.max(1.0));
        }
        (ENOUGH_SHARE * self.output / self.pop.max(1.0)).max(1.1)
    }
    /// Necessary labour, measured materially (on since 0.25.0, capital only): what the working
    /// class here has been used to living on, at today's prices. Marx: the value of labour power
    /// holds "a historical and moral element" (Capital I ch. 6), the habits and comfort the class
    /// was formed in. So the line is the class's own real income over a generation, never below
    /// the bread line.
    pub fn necessary(&self) -> f64 {
        // (and labour power spent faster costs more to bring back the next day: item 512)
        (crate::triangles::CUSTOM * self.custom * self.market.living_cost * crate::triangles::pace_wear(self)).max(1.1)
    }
    /// Set how hard the day is driven here (item 512). The same output needs fewer hands, so
    /// a share of the change is taken out of employment at once: the reserve army grows.
    pub fn set_pace(&mut self, pace: f64) {
        let pace = pace.clamp(0.5, 2.0);
        if (pace - self.pace).abs() > 1e-12 {
            self.v = (self.v * (self.pace / pace).dpow(crate::triangles::PACE_SHED)).clamp(0.05, 0.995);
            self.pace = pace;
        }
    }
    /// How far the cadre has hardened into a caste (0 to about 0.25): its unity past the point
    /// where it answers to itself rather than to the assemblies.
    pub fn caste(&self) -> f64 {
        self.class(ClassKind::Cadre).map(|c| (self.classes[c].org - 0.75).max(0.0)).unwrap_or(0.0)
    }
    pub fn exploited(&self) -> Option<usize> {
        self.by_role(Role::Exploited)
    }
    pub fn ruling(&self) -> Option<usize> {
        self.by_role(Role::Ruling)
    }
    pub fn inst(&self, k: InstKind) -> f64 {
        self.insts.iter().filter(|i| i.kind == k && i.dissolved.is_none()).map(|i| i.strength).fold(0.0, f64::max)
    }
    pub fn has(&self, k: InstKind) -> bool {
        self.insts.iter().any(|i| i.kind == k && i.dissolved.is_none())
    }
    pub fn repression(&self) -> f64 {
        (self.state_share * 3.0 + self.inst(InstKind::Militia) * 0.2).clamp(0.0, 1.0)
    }
    pub fn vanguard(&self) -> f64 {
        self.exploited().map(|e| self.classes[e].sub_split()[3]).unwrap_or(0.0)
    }
    pub fn reaction(&self) -> f64 {
        self.exploited().map(|e| self.classes[e].sub_split()[2]).unwrap_or(0.0)
    }
    pub fn ruling_income_share(&self) -> f64 {
        let tot: f64 = self.classes.iter().map(|c| c.share * c.income).sum();
        let rul: f64 = self.classes.iter().filter(|c| role(c.kind) == Role::Ruling).map(|c| c.share * c.income).sum();
        if tot > 0.0 { rul / tot } else { 0.0 }
    }
}

/// What the page calls each antagonism of an order whose crises come from the contradiction
/// engine (layers 1 to 3 of `triangles::LAYERS`), in words that say what is measured.
fn antagonism_words(mode: Mode, k: usize) -> &'static str {
    match (mode, k) {
        (Mode::Capitalist, 1) => "unsold goods, and people nobody will hire",
        (Mode::Capitalist, 2) => "profits too low to replace worn-out machines, or wages too low to live on",
        (Mode::Capitalist, _) => "organised workers against the owners and the state",
        (Mode::Tributary, 1) => "more tools than the villages can use under tribute",
        (Mode::Tributary, 2) => "villages going short",
        (Mode::Tributary, _) => "organised villages against the lords and their armed men",
        (_, 1) => "no new tools being built while people go short",
        (_, 2) => "people's needs not met",
        (_, _) => "people who want the market back, and officials turning into a privileged caste",
    }
}

/// How close a region is to a crisis of its order (see `Sim::risk`).
pub struct Risk {
    /// 0 to 1 and a little over: 1 is the point at which a crisis can break.
    pub near: f64,
    /// The chance in a year that one does, as things stand.
    pub chance: f64,
    /// If it broke now, the chance the ruling order would not survive it.
    pub fall: f64,
    /// The order most likely to replace it.
    pub to: Mode,
    /// Years before any crisis can break (a new order settling, or a slump just past).
    pub grace: i32,
    /// The grace is a new order settling in (otherwise it is a slump just past).
    pub settling: bool,
    /// What feeds it, each as a share of the way to breaking.
    pub feeds: Vec<(&'static str, f64)>,
    /// A contradiction not yet at its limit that stands to reach it in about two years, where
    /// the engine can project one. So far that is only capital's surplus layer, read forward
    /// from hiring and wages (`Triangles::outlook`); the other layers' outlooks are a plain
    /// trend and are not shown as a forecast.
    pub ahead: Option<&'static str>,
    /// Under lords whose crises come from the contradictions: the balance of class power
    /// (those below against the lords and their men), how a crisis would end as things stand
    /// (1 the lords tighten, 2 they give ground, 3 they turn landlords and capital follows,
    /// 4 the order gives way), and how far the villages are bound to the soil (0 to 1).
    pub lords: Option<(f64, u8, f64)>,
    /// Under switched councils (`Sim::councils_end`): the assemblies' weight (the commoners'
    /// organisation times their clarity), the caste's (the cadre's organisation as far as it
    /// has grown into a caste), the market's (those who want it back, stronger under siege),
    /// and how a crisis would end as things stand: 0 the assemblies argue it out, 1 they recall
    /// the cadre, 2 the cadre makes a Directorate, 3 the market returns.
    pub councils: Option<(f64, f64, f64, u8)>,
}

#[derive(Clone)]
pub struct Sim {
    /// The map, fixed once made: shared between a game and its forks rather than copied (a
    /// generator 2 world is megabytes, and the bite check forks thousands of times).
    pub world: std::sync::Arc<World>,
    /// Each region's land and sea links (`links`), fixed with the map, kept once.
    pub(crate) links_of: Vec<Vec<(usize, bool)>>,
    pub regions: Vec<Region>,
    pub polities: Vec<Polity>,
    pub events: Vec<Event>,
    pub figures: Vec<Figure>,
    pub snapshots: Vec<Snapshot>,
    pub decades: Vec<DecadeSnap>,
    rng: Rng,
    exports: BTreeMap<(usize, usize), i32>,
    /// Organisations, the player's among them. They act only through stats.
    pub orgs: Vec<crate::org::Org>,
    /// Orders for this year, by organisation index. Orgs without an order follow their own policy.
    pub orders: Vec<(usize, crate::org::Verb)>,
    /// A separate stream, so orgs never shift the world's own random history.
    pub(crate) org_rng: Rng,
    /// Scriptlets (data/chunks.txt) on or off. Tests run with them off too.
    pub scriptlets_on: bool,
    /// The budget for trouble (`Sim::budget`). Off: the dice ignore how the realm is faring.
    pub budget_on: bool,
    pub(crate) chunk_rng: Rng,
    /// (W6) The front turning's own dice. Thesis: one stream of chance for the whole world.
    /// Counter: a mutiny is rolled each day of a war whose front is ready to turn, so one more
    /// day of readiness shifted every later roll of the shared stream, and two copies of a world
    /// that differ by a single law drifted apart on things the law never touched (the bite gate
    /// read eight peacetime options 1-3 points low). Synthesis: the turning keeps its own stream,
    /// so what it does is all it changes.
    pub(crate) turn_rng: Rng,
    /// Fitted stand-ins for the slow metabolism rotor (off by default; see heuristics.rs).
    pub heuristics_on: bool,
    /// The player's seat of power, if a person is playing.
    pub seat: Option<crate::player::Seat>,
    /// Wars being fought now (see war.rs).
    pub wars_on: Vec<crate::war::War>,
    /// Reparations still owed under a peace (`war::Due`), paid day by day.
    pub dues: Vec<crate::war::Due>,
    /// Soldiers due home from a war (W6): the realm, the year they come home, the class that
    /// fought most.
    pub veterans: Vec<(usize, i32, ClassKind)>,
    /// How the player's last forceful answer to a cause came out.
    pub last_try: Option<crate::causes::Try>,
    /// Movements below the state: see `causes.rs`.
    pub causes: Vec<crate::causes::Cause>,
    pub(crate) next_cause: u32,
    pub heuristic_answers: u64,
    pub full_answers: u64,
    /// Grants of investment rights between realms (item 40, `abroad.rs`).
    pub rights: Vec<crate::abroad::Right>,
    /// Provinces being remade after their realm's order (item 167, `remake.rs`).
    pub remakes: Vec<crate::remake::Remake>,
    /// Foreign capital taken by a change of order this year, as (region, realm, levels): the
    /// year's end reckons it (`abroad_year`).
    pub(crate) seized: Vec<(usize, usize, f64)>,
    /// The world's climate, worked out once from its ground (`weather.rs`), and this week's
    /// weather. Neither is saved: the weather is made from the seed and the week, so a replay
    /// meets it again.
    pub climate: std::sync::Arc<crate::weather::Climate>,
    pub wx: crate::weather::Week,
    /// What crossed each open lane at the week's market (item 91, for the map's caravans and
    /// trade chart): (region a, region b, by sea, what went from a to b of each good, less what
    /// came back). A record only: nothing in the engine reads it, and it is not saved.
    /// What each realm's customs house does this month (`customs.rs`, item 715).
    pub customs: Vec<crate::customs::Customs>,
    /// The trade agreements in force (`accords.rs`, item 716).
    pub accords: Vec<crate::accords::Accord>,
    /// Who lives on whom, the embargoes, and the balance of hours (`dependence.rs`, item 718).
    pub ties: crate::dependence::Ties,
    /// What merchants made carrying goods between realms, and who paid for it (item 719).
    pub haul: crate::carriers::Haul,
    pub carried: Vec<(usize, usize, bool, [f64; crate::goods::N])>,
    /// Who moved between regions in the last year (`migration.rs`, item 418): a record for the
    /// map and the legends, rebuilt every year from the engine's own figures, so not saved.
    pub moves: Vec<crate::migration::Move>,
    /// What the know-how leaking in multiplies each region's investment in tools by this year
    /// (`skills.rs`, item 440), read at the year's start; empty with skills off.
    pub(crate) learn: Vec<f64>,
    /// Each realm's intellectuals (by polity) and each region's hour this year
    /// (`superstructure.rs`, item 430); empty with the superstructure off.
    pub intel: Vec<crate::superstructure::Stratum>,
    pub(crate) hours: Vec<f64>,
    /// Each region's hegemony last year (slice 3, item 431): what it collects, what force
    /// costs and how far laws are obeyed; empty with the superstructure off.
    pub(crate) hegs: Vec<f64>,
    /// The share of each region's take kept at home (`tiers.rs`, item 930), nought where there
    /// is no order to keep it; the offices that keep it, as the year found them (the province's
    /// first, the local body last); and what stayed of the year's take, in output units.
    pub(crate) kept: Vec<f64>,
    pub(crate) offices: Vec<Vec<crate::tiers::Office>>,
    pub(crate) stayed: Vec<f64>,
    /// The realm whose charter each region holds, and the years its local body stays shut to the ruled.
    pub(crate) charters: Vec<Option<usize>>,
    pub(crate) shut: Vec<u8>,
}

#[derive(Clone, Debug)]
pub struct RegionSnap {
    pub mode: Mode,
    pub polity: usize,
    pub pop: f64,
    pub tools: f64,
    pub unrest: f64,
    pub principal: usize,
    pub clarity: f64,
    pub org: f64,
    pub ruling_share: f64,
    pub w: f64,
    pub v: f64,
    pub energies: [f64; 4],
    pub resonance: f64,
    pub strain: f64,
    pub readout: String,
}

#[derive(Clone, Debug)]
pub struct DecadeSnap {
    pub year: i32,
    pub regions: Vec<RegionSnap>,
    pub polity_names: Vec<String>,
    /// Site zoom: each region capital's districts at this decade.
    pub districts: Vec<Vec<crate::site::District>>,
}

/// Strips at a moment, for the readout (class kind, share, 100 incomes).
#[derive(Clone, Debug)]
pub struct Snapshot {
    pub year: i32,
    pub strips: Vec<Vec<(ClassKind, f64, Vec<f64>, [f64; 4])>>,
}

/// Landlords under capital when the estates hold next to nothing: a class in name only.
pub const LANDLORDS_FLOOR: f64 = 0.0002;
/// The usual size of each class under an order (share of the people, and a second figure).
pub fn layout_of(mode: Mode) -> Vec<(ClassKind, f64, f64)> {
    layout(mode)
}

pub(crate) fn layout(mode: Mode) -> Vec<(ClassKind, f64, f64)> {
    match mode {
        Mode::Tributary => vec![
            (ClassKind::Lords, 0.03, 0.4),
            (ClassKind::Traders, 0.06, 0.5),
            (ClassKind::Peasants, 0.86, 0.16),
            (ClassKind::Unwaged, 0.05, 0.3),
        ],
        Mode::Capitalist => vec![
            (ClassKind::Capital, 0.02 - LANDLORDS_FLOOR, 0.8),
            // (how many live by rent follows what the estates still hold: `Region::shape_jobs`)
            (ClassKind::Landlords, LANDLORDS_FLOOR, 0.7),
            (ClassKind::PettyOwners, 0.12, 0.5),
            (ClassKind::Proletariat, 0.78, 0.3),
            (ClassKind::Unwaged, 0.08, 0.3),
        ],
        Mode::Communal => vec![(ClassKind::Cadre, 0.04, 0.15), (ClassKind::Commoners, 0.96, 0.12)],
        Mode::Directorate => vec![
            (ClassKind::Cadre, 0.03, 0.4),
            (ClassKind::Capital, 0.01, 0.6),
            (ClassKind::Proletariat, 0.84, 0.3),
            (ClassKind::Unwaged, 0.12, 0.3),
        ],
        Mode::Collapsed => vec![(ClassKind::Lords, 0.02, 0.6), (ClassKind::Unwaged, 0.98, 0.5)],
    }
}

fn occupation(k: ClassKind, r: &Region, rng: &mut Rng) -> String {
    let mut opts: Vec<&str> = match k {
        ClassKind::Peasants => vec!["rice farmer", "herder", "terrace farmer"],
        ClassKind::Proletariat => vec!["foundry hand", "freight hauler", "assembly worker"],
        ClassKind::Capital => vec!["foundry owner", "financier", "freight magnate"],
        ClassKind::Lords => vec!["warlord", "tribute-taker", "fortress lord"],
        ClassKind::Traders => vec!["salt trader", "scrap broker", "river merchant"],
        ClassKind::PettyOwners => vec!["workshop owner", "grafter", "stall-keeper"],
        ClassKind::Cadre => vec!["council delegate", "planner", "political officer"],
        ClassKind::Landlords => vec!["landlord", "rentier", "estate holder"],
        ClassKind::Commoners => vec!["commune farmer", "commune machinist", "commune teacher"],
        ClassKind::Unwaged => vec!["day labourer", "scavenger", "courier"],
    };
    if r.coastal {
        match k {
            ClassKind::Peasants => opts.push("fisher"),
            ClassKind::Proletariat => opts.push("dockworker"),
            ClassKind::Capital => opts.push("shipping magnate"),
            _ => {}
        }
    }
    if r.salvage > 0.4 {
        match k {
            ClassKind::Peasants | ClassKind::Unwaged => opts.push("salvage-picker"),
            ClassKind::Proletariat => opts.push("data-pool tech"),
            ClassKind::Capital => opts.push("pool-holder"),
            _ => {}
        }
    }
    if r.minerals > 0.25 && k == ClassKind::Proletariat {
        opts.push("miner");
    }
    opts[rng.usize(opts.len())].to_string()
}

/// The change in a ruled class's clarity over a year: want, danger at work and the gap to the
/// rulers' income teach, as far as news reaches it; propaganda and time wear it away.
/// (Propaganda fails on the hungry, with the superstructure on: its pull is multiplied by one
/// minus the class's want, the guard against idealism.)
fn clarity_year(clarity: f64, dep: f64, danger: f64, ineq: f64, info: f64, propaganda: f64) -> f64 {
    0.07 * (dep + danger).max(0.0) * info * (1.0 - clarity) + 0.006 * ineq * (1.0 - clarity)
        - 0.03 * propaganda * clarity * if crate::superstructure::on() { 1.0 - dep } else { 1.0 }
        - 0.01 * clarity
}

impl Sim {
    pub fn new(mut world: World, seed: u64) -> Self {
        // (item 1000: the map's names as they are read. The generator's own spelling is what the
        // map's fingerprint is taken over, so it is eased here, after the map is made.)
        for g in world.regions.iter_mut() {
            g.name = names::ease(&g.name);
        }
        for c in world.cultures.iter_mut() {
            c.name = names::ease(&c.name);
        }
        let mut rng = Rng::new(seed ^ 0x5EED_1A55);
        let mut regions = Vec::new();
        let mut polities = Vec::new();
        let lands = crate::land::lands(&world);
        for g in &world.regions {
            let capacity = (g.fertility * 120.0 + g.ruins * 40.0 + g.tiles as f64 * 5.0).max(200.0);
            let short = g.name.split_whitespace().next().unwrap_or(&g.name).to_string();
            let mut classes = Vec::new();
            for (k, share, spread) in layout(Mode::Tributary) {
                let (c, o) = match role(k) {
                    Role::Ruling => (0.7, 0.4),
                    Role::Middle => (0.4, 0.15),
                    _ => (rng.range(0.1, 0.25), rng.range(0.05, 0.15)),
                };
                classes.push(Strip::new(k, share, spread, c, o, &mut rng));
                // year 0 as it will be once the first harvest is in, so the opening screen is not a blank
                classes.last_mut().unwrap().income = match k {
                    ClassKind::Lords => 2.3,
                    ClassKind::Traders => 0.85,
                    ClassKind::Unwaged => 0.6,
                    _ => 1.15,
                };
            }
            let salvage = (g.ruins / g.tiles.max(1) as f64 * 2.0).min(1.0);
            let info_base = ((g.river_tiles as f64 / g.tiles.max(1) as f64) * 2.0
                + (g.coast_tiles as f64 / g.tiles.max(1) as f64) * 1.5
                + salvage * 0.4)
                .clamp(0.1, 1.0);
            let word = names::word(&mut rng);
            polities.push(Polity {
                name: format!("{} {}", Mode::Tributary.polity_word(), word),
                word,
                founded: 0,
                capital_region: g.id,
                alive: true,
                purse: crate::rulers::Purse::founded(),
            });
            regions.push(Region {
                id: g.id,
                name: g.name.clone(),
                short,
                polity: g.id,
                mode: Mode::Tributary,
                mode_since: 0,
                pop: capacity * rng.range(0.45, 0.65),
                capacity,
                tools: rng.range(0.85, 1.1),
                fert: 1.0,
                salvage,
                minerals: (g.minerals / g.tiles.max(1) as f64 * 3.0).min(1.0),
                info_base,
                coastal: g.coast_tiles > 0,
                classes,
                w: 0.75,
                v: 0.92,
                d: 0.2,
                tribute: rng.range(0.11, 0.16),
                rotors: [
                    Rotor::new("accumulation", ["wage share", "employment", "debt"], [0.75, 0.92, 0.2]),
                    Rotor::new("power", ["capital", "labour", "state"], [0.5, 0.2, 0.3]),
                    Rotor::new("consciousness", ["conditions", "information", "organisation"], [0.2, info_base, 0.1]),
                    Rotor::new("metabolism", ["extraction", "fertility", "population"], [0.6, 1.0, 0.55]),
                ],
                insts: vec![],
                pressure: Pressure::default(),
                chunks: vec![],
                output: 0.0,
                profit_share: 0.15,
                profit_rate: 0.05,
                state_share: 0.05,
                unrest: 0.0,
                deprivation: 0.0,
                temper: 0.0,
                why_unrest: [0.0; 7],
                why_hunger: [0.0; 2],
                vital: vec![],
                born_died: [0.0; 2],
                plant: [0.0; crate::goods::N],
                usual_was: [0.0; crate::goods::N],
                app: [0; crate::superstructure::N_APP],
                held: [[0; crate::superstructure::N_APP]; crate::superstructure::N_OWN],
                land: lands[g.id].clone(),
                refused: 0.0,
                method: [0; crate::goods::N],
                owners: [[0.0; crate::owners::N_OWNERS]; crate::goods::N],
                abroad: vec![],
                counted: false,
                struck: 0.0,
                came: 0.0,
                went: 0.0,
                enclosed: 0.0,
                enclosing: 0.0,
                tenants: 0.0,
                engineers: 0.0,
                smelted: 0.0,
                crafts: 0,
                calm: 1.0,
                siege: 0.0,
                alarm: 0.0,
                mobilised: 0.0,
                held_by: None,
                raided: false,
                arms: 0.0,
                tension: 0.0,
                trade: 0.0,
                capital_in: 0.0,
                superprofit: 0.0,
                famine: false,
                principal: 0,
                tools_prev: 1.0,
                market: Default::default(),
                works: vec![],
                strike_fund: 0.0,
                gear: [0.0; 4],
                ebar: [0.3; 4],
                tri: Default::default(),
            custom: 0.0,
            book: 1.0,
            ages: vec![],
            held_was: 0.0,
            interest: 0.0,
            run: 0,
            lend_shut: 0,
            improved: 0.0,
            land_was: -1.0,
            lease_rent: 0.0,
            custom_ratio: 0.0,
            plots: 0.0,
            aristocracy: 0.0,
            hours: 1.0,
            pace: 1.0,
            squeeze: 0.0,
            conc: 0.0,
            cornered: 0,
            take_by: Vec::new(),
            prod: 1.0,
            prod_growth: crate::triangles::ALPHA0,
            rent: 0.0,
            dividend: [0.0; crate::owners::N_OWNERS],
                resonance: 0.0,
                data_chunks: vec![],
                chunk_last: BTreeMap::new(),
                fits: BTreeMap::new(),
            });
        }
        let links_of: Vec<Vec<(usize, bool)>> = world.regions.iter().map(|g| g.neighbours.iter().map(|&n| (n, false)).chain(g.sea_links.iter().map(|&n| (n, true))).collect()).collect();
        let climate = std::sync::Arc::new(crate::weather::Climate::new(&world));
        let mut sim = Sim {
            links_of,
            world: std::sync::Arc::new(world),
            climate,
            wx: crate::weather::Week::default(),
            customs: vec![],
            accords: vec![],
            ties: Default::default(),
            haul: Default::default(),
            carried: vec![],
            moves: vec![],
            learn: vec![],
            intel: vec![],
            hours: vec![],
            hegs: vec![],
            kept: vec![],
            offices: vec![],
            stayed: vec![],
            charters: vec![],
            shut: vec![],
            regions,
            polities,
            events: vec![],
            figures: vec![],
            snapshots: vec![],
            decades: vec![],
            rng,
            exports: BTreeMap::new(),
            orgs: vec![],
            orders: vec![],
            org_rng: Rng::new(seed ^ 0x0A6_5EED),
            scriptlets_on: true,
            budget_on: true,
            chunk_rng: Rng::new(seed ^ 0xC4_0C5),
            turn_rng: Rng::new(seed ^ 0x7_0A9),
            heuristics_on: false,
            seat: None,
            wars_on: vec![],
            dues: vec![],
            veterans: vec![],
            last_try: None,
            causes: vec![],
            next_cause: 0,
            heuristic_answers: 0,
            full_answers: 0,
            rights: vec![],
            remakes: vec![],
            seized: vec![],
        };
        for i in 0..sim.regions.len() {
            let lord = sim.figure(i, ClassKind::Lords, Sub::Vanguard, 0);
            let (r, p) = (&sim.regions[i], &sim.polities[sim.regions[i].polity]);
            let text = format!(
                "Year 0: In the red dark after the Severance, {} seized {} and declared the {}.",
                sim.figures[lord].name, r.name, p.name
            );
            sim.event(0, Some(i), EventKind::Founding, text, vec![lord]);
        }
        sim.warm_start();
        sim
    }

    /// A world in motion (item 217). Thesis (v0): the simulation opens at the Severance with
    /// nothing reckoned: no output, and markets that have never traded. Counter, measured:
    /// every seed then reads hunger 0.55 to 1.0 in year one (the market's want alone 0.39),
    /// because the first year's stalls are stocked out of an output of nothing by a division
    /// of labour nobody has tried. A famine in every world at once is the start-up, not
    /// history, and a seat taken at the Severance inherits it. Synthesis (Raven's rule: the
    /// player is fresh, the world is in media res): the world opens with last year behind it.
    /// A scratch copy lives one year of work and trade; the world keeps of it only what a
    /// year leaves standing in any economy: what was turned out, and the markets (prices,
    /// who works at what, what is in store). Nothing else of the copy's year happened.
    fn warm_start(&mut self) {
        if !warm_on() {
            return;
        }
        let mut past = self.clone();
        for i in 0..past.regions.len() {
            past.produce(i, 0);
        }
        for m in 0..crate::goods::MONTHS {
            for _ in 0..crate::goods::TICKS {
                past.market(0, m);
            }
        }
        for (r, was) in self.regions.iter_mut().zip(past.regions) {
            r.output = was.output;
            r.market = was.market;
        }
    }

    pub(crate) fn event(&mut self, year: i32, region: Option<usize>, kind: EventKind, text: String, cast: Vec<usize>) {
        let id = self.events.len();
        for &f in &cast {
            if let Some(fig) = self.figures.get_mut(f) {
                fig.deeds.push(id);
            }
        }
        self.events.push(Event { year, region, kind, text, cast });
    }

    /// Draw a named person from a region's class and sub-class cells.
    /// Prefers someone who already exists there, so legends have recurring figures.
    pub fn figure(&mut self, region: usize, class: ClassKind, sub: Sub, year: i32) -> usize {
        let cands: Vec<usize> = self
            .figures
            .iter()
            .enumerate()
            .filter(|(_, f)| {
                f.region == region && f.class == class && f.sub == sub && f.died.is_none() && year - f.born < 68
            })
            .map(|(i, _)| i)
            .collect();
        if !cands.is_empty() && self.rng.chance(0.55) {
            return cands[self.rng.usize(cands.len())];
        }
        let (lo, hi) = if role(class) == Role::Ruling {
            (80, 99)
        } else {
            match sub {
                Sub::Vanguard => (25, 75),
                Sub::Reaction => (40, 92),
                Sub::Aware => (10, 60),
                Sub::Atomised => (0, 45),
            }
        };
        let pct = lo + self.rng.usize(hi - lo + 1);
        let occ = occupation(class, &self.regions[region], &mut self.rng);
        let f = Figure {
            name: self.world.cultures[self.world.regions[region].culture].person(&mut self.rng),
            born: year - 20 - self.rng.usize(26) as i32,
            died: None,
            region,
            class,
            sub,
            percentile: pct.min(99),
            occupation: occ,
            deeds: vec![],
        };
        self.figures.push(f);
        self.figures.len() - 1
    }

    pub(crate) fn who(&self, f: usize) -> String {
        let fig = &self.figures[f];
        // how rich, said only at the two ends of the class (item 953: "from the 96th percentile
        // of the capital" was a table's words in a sentence)
        // (a ruling class sends only its richest, so there the word would tell nothing)
        let rich = match fig.percentile {
            _ if role(fig.class) == Role::Ruling => "",
            80.. => "better-off ",
            0..=19 => "poor ",
            _ => "",
        };
        let art = if rich.is_empty() && fig.occupation.starts_with(['a', 'e', 'i', 'o', 'u']) { "an" } else { "a" };
        format!("{}, {} {}{}", fig.name, art, rich, fig.occupation)
    }

    pub(crate) fn set_mode(&mut self, i: usize, mode: Mode, year: i32) {
        let old = self.regions[i].classes.clone();
        let carry = |r: Role| old.iter().filter(|c| role(c.kind) == r).max_by(|a, b| a.share.partial_cmp(&b.share).unwrap()).map(|c| (c.clarity, c.org));
        let mut classes = Vec::new();
        for (k, share, spread) in layout(mode) {
            let (c, o) = match (role(k), mode) {
                // revolutionaries become the new cadre
                (Role::Ruling, Mode::Communal) => carry(Role::Exploited).map(|(c, o)| (c.max(0.6), o.max(0.6))).unwrap_or((0.7, 0.6)),
                (Role::Ruling, _) => carry(Role::Ruling).map(|(c, o)| (c.max(0.6), o)).unwrap_or((0.7, 0.4)),
                (Role::Exploited, Mode::Communal) => carry(Role::Exploited).map(|(c, o)| (c, o * 0.8)).unwrap_or((0.5, 0.4)),
                (Role::Exploited, Mode::Capitalist) => carry(Role::Exploited).map(|(c, o)| (c * 0.8, o * 0.6)).unwrap_or((0.2, 0.1)),
                (Role::Exploited, _) => carry(Role::Exploited).unwrap_or((0.2, 0.1)),
                (Role::Middle, _) => carry(Role::Middle).unwrap_or((0.4, 0.2)),
                (Role::Unwaged, _) => carry(Role::Unwaged).or(carry(Role::Exploited)).map(|(c, o)| (c * 0.8, o * 0.5)).unwrap_or((0.15, 0.05)),
            };
            classes.push(Strip::new(k, share, spread, c, o, &mut self.rng));
        }
        // (item 1006) A movement belongs to a class, and the order it stood in has just lost its
        // classes. It goes on among whoever now does that class's work: the commoners' society is
        // the wage workers' society. Left on the old name it found no one, and was read as people
        // with next to no organisation for as long as it lived.
        if crate::balance::sheet().causes_pass >= 1.0 {
            for c in self.causes.iter_mut().filter(|c| c.region == i && !classes.iter().any(|n| n.kind == c.class)) {
                if let Some(n) = classes.iter().filter(|n| role(n.kind) == role(c.class)).max_by(|a, b| a.share.total_cmp(&b.share)) {
                    c.class = n.kind;
                }
            }
        }
        // (item 1098) The free labourer is made by degrees (Capital I ch. 27). Thesis: at the turn
        // the villager is a wage worker, and lives on the wage. Counter: measured, the first wage
        // paid a sixth less than the living they were used to, and want went from 5% to 83% in one
        // year in every lords' realm that fell. Synthesis: they start from the living they had,
        // keep their strips and commons for `plots_years`, and count a little less as enough.
        let b = crate::balance::sheet();
        let falls = self.regions[i].mode == Mode::Tributary && mode == Mode::Capitalist && b.plots_yield > 0.0;
        if falls {
            let had = old.iter().find(|c| role(c.kind) == Role::Exploited).map(|c| c.income);
            for c in classes.iter_mut().filter(|c| role(c.kind) == Role::Exploited) {
                c.income = had.unwrap_or(c.income);
            }
        }
        let r = &mut self.regions[i];
        r.plots = if falls { 1.0 } else { 0.0 };
        if falls {
            r.custom *= b.plots_custom;
        }
        r.classes = classes;
        r.chunks.clear();
        r.data_chunks.clear();
        r.fits.clear();
        for rot in r.rotors.iter_mut() {
            rot.fresh = true;
            rot.energy *= 0.5;
        }
        r.gear = [0.0; 4];
        r.resonance = 0.0;
        // new relations, new struggle: the strike record starts over
        r.pressure.broken_strikes = 0;
        r.pressure.strikes_won = 0;
        // (what the old order let the people go without is not held against the new one)
        r.pressure.want_years = 0;
        r.mode = mode;
        r.mode_since = year;
        match mode {
            Mode::Capitalist => {
                r.w = 0.72;
                r.v = 0.9;
                r.d = 0.3;
            }
            Mode::Directorate => {
                r.w = 0.7;
                r.v = 0.88;
            }
            Mode::Tributary => r.tribute = 0.2,
            _ => {}
        }
        // A new order is given time. Old grievances were against the old masters; whatever
        // anger was carried is set down, and for a few years people wait to see.
        if mode != Mode::Collapsed {
            r.temper = r.temper.min(0.0);
            r.sway(-0.12);
        }
        // Institutions that cannot survive the new relations.
        let kill: &[InstKind] = match mode {
            Mode::Communal => &[InstKind::Militia, InstKind::Cartel],
            Mode::Collapsed => &[InstKind::RationLaw, InstKind::Cartel, InstKind::Council],
            Mode::Capitalist | Mode::Tributary => &[InstKind::Council],
            Mode::Directorate => &[InstKind::Council],
        };
        for inst in r.insts.iter_mut() {
            if kill.contains(&inst.kind) && inst.dissolved.is_none() {
                inst.dissolved = Some(year);
            }
        }
    }

    fn found(&mut self, i: usize, kind: InstKind, year: i32, founders: Vec<usize>, cause: String) {
        let noun = kind.noun(self.regions[i].mode);
        let word = if self.rng.chance(0.5) { self.regions[i].short.clone() } else { self.world.cultures[self.world.regions[i].culture].word(&mut self.rng) };
        let name = format!("{} {}", word, noun);
        let who = if founders.is_empty() {
            String::new()
        } else {
            let ws: Vec<String> = founders.iter().map(|&f| self.who(f)).collect();
            format!(" by {}", ws.join(", and "))
        };
        let text = format!("Year {}: The {} was founded in {}{}, {}.", year, name, self.regions[i].name, who, cause);
        self.regions[i].insts.push(Institution {
            kind,
            name,
            founded: year,
            strength: 0.3,
            founders: founders.clone(),
            cause,
            dissolved: None,
        });
        self.event(year, Some(i), EventKind::InstitutionFounded, text, founders);
    }

    /// A whole year: twelve months, the last of which closes the books.
    pub fn step(&mut self, year: i32) {
        for m in 0..crate::goods::MONTHS {
            self.month(year, m);
        }
    }

    /// One month. Markets, stocks and trade move every week; everything slower is
    /// reckoned when the twelfth month closes the year.
    /// One month, as thirty days. Bots and tests step by the month; the game steps by the day.
    pub fn month(&mut self, year: i32, m: usize) {
        for d in 0..crate::goods::DAYS {
            self.day(year, m, d);
        }
    }

    /// One day. Nothing in the world moves at one rhythm. The front and the treasury move
    /// every day. Building sites are paid and worked every week, and so are markets (since 0.91). Causes are
    /// reckoned once a month, on their own day. The slow things (classes, the mood, crisis,
    /// the questions put to the ruler) are reckoned when the year closes, on its last day.
    pub fn day(&mut self, year: i32, m: usize, d: usize) {
        use crate::goods::{DAYS, MONTHS};
        // weekly: days 0, 7, 14 and 21, the week's weather first (`weather.rs`)
        if d % 7 == 0 && d < 28 {
            self.weather_week(year, m, d);
            self.works_week(year);
            self.remakes_week(year);
        }
        // monthly, each on its own day
        if d == 8 {
            self.causes_month(year, m);
        }
        // weekly since 0.91 (item 194): days 0, 7, 14 and 21, after the week's building
        if d % 7 == 0 && d < 7 * crate::goods::TICKS {
            self.market(year, m);
        }
        if d == 1 {
            self.leagues_month(year);
            self.step_bill(year);
            self.realm_bills_month(year);
        }
        // daily
        self.step_wars(year, 1.0 / (MONTHS * DAYS) as f64);
        // the ruler's orders: carried out the day after they are given, and the levers turn
        self.seat_orders(year);
        self.lever_day();
        let closing = m + 1 == MONTHS && d + 1 == DAYS;
        if closing {
            self.year_end(year);
        }
        self.seat_day(closing);
        self.purse_day(closing);
        if closing {
            // interest and defaults, on the books just closed (item 303, `debt.rs`)
            self.credit_year(year);
            self.concentration_year(year);
            self.debt_year(year);
        }
    }

    /// The week's weather (item 75, `weather.rs`): worked out from the seed and the week, it
    /// spoils what is in store where cyclones, blizzards and floods lie, and the chronicle
    /// records a harvest that one cause has cut by a twentieth or more. The market reads the
    /// rest (what is reaped, how open the roads and the sea lanes are).
    fn weather_week(&mut self, year: i32, m: usize, d: usize) {
        if !self.climate.on() {
            return;
        }
        use crate::goods::{FUEL, GRAIN, N};
        use crate::weather::*;
        let south: Vec<bool> = self.regions.iter().map(|r| r.land.as_ref().map_or(false, |l| l.south)).collect();
        let wx = Week::next(&self.climate, week_of(year, m, d), &south, &self.wx);
        for (i, s) in wx.spoil.iter().enumerate() {
            let st = &mut self.regions[i].market.stock;
            for g in 0..N {
                st[g] *= 1.0 - s[if g == GRAIN { 0 } else if g == FUEL { 1 } else { 2 }];
            }
        }
        for &(i, cause, lost) in &wx.news {
            let name = self.regions[i].name.clone();
            let pc = (lost * 100.0).round();
            let text = match cause {
                DROUGHT => format!("Year {}: Drought in {}. The rains have failed through the growing months, and the harvest is already {}% short.", year, name, pc),
                FLOOD => format!("Year {}: The rivers of {} are over their banks. The bottomlands' grain is lost, {}% of the year's harvest so far.", year, name, pc),
                CYCLONE => format!("Year {}: A cyclone came ashore on {}, flattening the coast's fields and breaking open its granaries: {}% of the harvest lost.", year, name, pc),
                FRONT => format!("Year {}: Rain at the reaping in {}. The grain rotted where it stood: {}% of the harvest lost.", year, name, pc),
                DUST => format!("Year {}: Dust off the desert has buried the fields and grazing of {}: {}% of the harvest lost.", year, name, pc),
                STORMS => format!("Year {}: Storm after storm over {} has beaten down the grain: {}% of the harvest lost.", year, name, pc),
                _ => format!("Year {}: Blizzards over {} have cost {}% of the harvest.", year, name, pc),
            };
            self.event(year, Some(i), EventKind::Weather, text, vec![]);
        }
        self.wx = wx;
    }

    fn year_end(&mut self, year: i32) {
        self.seat_decisions(year);
        self.encirclement(year);
        self.learn_year();
        self.super_year(year);
        self.tiers_year();
        for i in 0..self.regions.len() {
            self.produce(i, year);
            self.metabolism(i, year);
            self.enclose_year(i);
            self.consciousness(i);
            self.rotors(i);
            self.gearbox(i);
            self.institutions(i, year);
            self.chunks(i, year);
            let fall = self.risk(i, year).fall;
            crate::triangles::keep_custom(&mut self.regions[i]);
            self.regions[i].tri = crate::triangles::Triangles::read(&self.regions[i], year, fall);
            self.crisis(i, year);
        }
        self.works_year(year);
        self.count_plant();
        self.rulers_year(year);
        self.rulers_press();
        self.realm_laws_year(year);
        if crate::owners::pools_on() {
            self.pools_year();
        }
        self.owners_law_year(year);
        self.abroad_year(year);
        self.accords_year(year);
        self.dependence_year(year);
        self.causes_year(year);
        self.step_orgs(year);
        self.step_scriptlets(year);
        // (a new hand's years are counted down in `seat_year`; her exposure for this year's
        // wars is read before)
        let quiet = self.exposure();
        self.seat_year(year);
        self.trade_and_capital(year);
        // Rulers weigh war every year since 0.33, at a fifth of the old chance (it used to be
        // one reckoning in five years, and every war in the world began in the same year).
        if crate::war::fought() || year % 5 == 4 {
            self.wars(year, quiet);
        }
        self.tidy_polities();
        // People move once the year is reckoned: hunger, work and land as they stood, the
        // fronts as they are now (item 418, `migration.rs`).
        self.migrate_year();
        self.migration_legends(year);
        self.carried_skill();
        if year % 10 == 9 {
            self.epoch(year);
        }
        if year % 10 == 9 {
            self.snapshot(year);
        }
        // natural deaths
        for f in self.figures.iter_mut() {
            if f.died.is_none() && year - f.born > 62 && self.rng.chance(0.08) {
                f.died = Some(year);
            }
        }
    }

    fn produce(&mut self, i: usize, year: i32) {
        // (feast days are working days given to rest: `superstructure.rs`)
        let holiday = self.apparatus_inputs(i)[4];
        // the player's levers, if the player rules here (None: the AI ruling class decides)
        let lv = self.seat_levers(i);
        let lvx = |k: usize, d: f64| lv.as_ref().and_then(|v| v.get(k).cloned()).unwrap_or(d);
        // under a new hand the markets wait too, less each year (see `WHEEL_YEARS`)
        let exposed = self.exposed(i);
        // where buildings are counted, who works how follows from what has been built
        self.regions[i].shape_jobs();
        let inflow;
        // what the realm's own buildings drew under capital, paid to its ruler (item 326)
        let mut realm_drew = 0.0;
        // what the owners put into their investment pool this year, and whose it is (item 302)
        let mut pooled = (crate::owners::STATE, 0.0);
        let mut communal_seen: Option<(f64, f64)> = None;
        // (a world with weather loses its harvests to droughts, floods and storms that have a
        // place and a season, `weather.rs`; one without keeps the old roll, drought or blight)
        let weather = self.climate.on();
        let shock = {
            let rng = &mut self.rng;
            let mut s = (0.05 * rng.normal()).dexp();
            if !weather && rng.chance(0.025) {
                s *= 0.72; // drought or blight
            }
            s
        };
        // the poorest land in use in this realm, whose grain sets the price the rest sells at:
        // the margin differential rent is measured from (`STRATA_MARGIN=world`: anywhere)
        let pol = self.regions[i].polity;
        // (W4) who pays for the realm's war, while it lasts (`war::PAYS`)
        let bill = self.bill_of(pol);
        // Export of capital (item 40, Raven's card of 2026-12-02): what capital from abroad holds
        // here, and whether capital from here has anywhere to go
        let held_abroad = if crate::triangles::export_on() { self.regions[i].owned_abroad() } else { vec![] };
        let can_export = crate::triangles::export_on()
            && self.regions[i].mode == Mode::Capitalist
            && self.exports_capital(pol)
            && (0..self.polities.len()).any(|q| self.may_invest(pol, q))
            || (crate::triangles::export_on() && self.regions[i].mode == Mode::Capitalist && self.exports_capital(pol) && self.neighbours_of(pol).into_iter().any(|q| self.grants(q, pol, year)));
        // what the merchants here made on foreign trade in the year, and what was lost to merchants
        // of either end (item 719)
        let crate::carriers::Year { carried: haul_in, asked: haul_sold, lost: haul_out } = self.carry_close(i);
        // (and what its works were paid over the price is their owners': item 717)
        let mut plough = 0.0;
        let mut exported = 0.0;
        let mut paid_home: Vec<(usize, f64)> = vec![];
        let world = std::env::var("STRATA_MARGIN").map(|v| v == "world").unwrap_or(false);
        let margin = self.regions.iter().filter(|q| q.pop > 1.0 && (world || q.polity == pol)).map(crate::triangles::land_factor).fold(f64::INFINITY, f64::min);
        // what hegemony lets the rulers collect, and what their force costs them (slice 3)
        let (collect, force) = (self.collection(i), self.force_cost(i));
        // who takes the ground rent (item 443): the estates, or the treasury in part or whole
        let land_take = crate::triangles::land_take(self.land_here(i));
        let nation = land_take >= 1.0;
        // who lends to the works, and at what rate (the credit triangle, slice 1)
        let bank = self.terms_of(pol);
        let mut interest_paid = 0.0;
        // The credit triangle, slice 2: what the banks may lend here this year. Thesis (Keen):
        // banks create what they lend, and debt leads investment. Counter: credit creates no
        // value; a bank lends what some hoard already holds (Capital III ch. 27), and the
        // engine's owners accumulate out of surplus. Synthesis: the banks advance capital's own
        // idle pool to the works, each region its share by what it makes, so the loan is capped
        // by surplus already made and lying idle. In output units, like `pooled`.
        let hoard = if crate::owners::pools_on() && crate::debt::lend_on() && self.regions[i].mode == Mode::Capitalist && self.regions[i].lend_shut == 0 {
            let base = self.regions[self.polities[pol].capital_region].output.max(1.0);
            let made: f64 = self.regions.iter().filter(|q| q.polity == pol && q.mode == Mode::Capitalist).map(|q| q.output).sum();
            (self.polities[pol].purse.pools[crate::owners::CAPITAL].max(0.0) * base / 1000.0) * self.regions[i].output / made.max(1.0)
        } else {
            0.0
        };
        // (item 511: owners who risk only their stake borrow more of what is offered)
        let hoard = hoard * (1.0 + (crate::debt::LIMITED_BORROW - 1.0) * self.shares_here(i));
        // (item 544: the gap each class's conditions call for, read before the year moves them)
        let gap_want = if crate::gap::on() { self.gap_wanted(i) } else { Vec::new() };
        // (lent to the works less paid back by them this year: out of the pool, below)
        let mut pool_out = 0.0;
        let r = &mut self.regions[i];
        let land = (r.capacity * r.fert / r.pop.max(1.0)).max(0.05).dpow(0.35);
        let salv = 1.0 + 0.3 * r.salvage;
        let commoner_clarity = r.class(ClassKind::Commoners).map(|c| r.classes[c].clarity).unwrap_or(0.0);
        let (eff, labour) = match r.mode {
            Mode::Tributary => (VILLAGE, 0.92),
            Mode::Capitalist => (1.1, 0.14 * 0.9 + 0.86 * r.v),
            Mode::Communal => (0.98 + 0.12 * commoner_clarity, 0.95),
            Mode::Directorate => (1.0, 0.96 * r.v),
            Mode::Collapsed => (0.6, 0.7),
        };
        // the pace of work under capital: the player's lever, or what the rulers here have set.
        // The same output needs fewer hands, so a share of a faster pace is taken out of
        // employment at once (the fourth countertendency fed by the first).
        if r.mode == Mode::Capitalist {
            r.set_pace(lvx(3, r.pace));
        } else {
            r.pace = 1.0;
            r.squeeze = 0.0;
        }
        // player intensity: Directorate quotas, communal working hours
        let intensity = match r.mode {
            Mode::Directorate => lvx(0, 1.0),
            Mode::Communal => lvx(1, 0.95) / 0.95,
            _ => 1.0,
        };
        // (and under the councils, what a better method saves is partly taken as a shorter day:
        // item 228, `triangles::councils_day`)
        r.hours = crate::triangles::councils_day(r);
        let intensity = intensity * r.hours;
        // roads, workshops and quays are a standing gain in what labour turns out, as is a favoured sector
        let built = 1.0 + 0.15 * r.level(crate::works::ROAD) as f64 + 0.12 * r.level(crate::works::WORKSHOP) as f64 + 0.10 * r.level(crate::works::PORT) as f64;
        // and so are buildings, where they are counted: hands with room in one turn out more
        let built = if r.counted { built * r.plant_mean() } else { built };
        let prod_pc = r.tools.max(0.05).dpow(0.35) * land * salv * eff * shock * built * crate::goods::favoured_yield(&r.market);
        // The general law's other half (Capital I ch. 12, relative surplus value): deepened plant
        // needs fewer hands because each hand turns out more. Where `prod` sheds hands, it also
        // raises what a hand makes, so output per building holds while employment falls.
        // (and that gain is relative surplus value: it does not reach the worker, whose real wage
        // stays where custom and the wage cycle set it. `yf` divides the wage share wherever
        // wages and profits are split below.)
        let yf = if r.mode == Mode::Capitalist && crate::triangles::law_on() { r.prod.max(1.0).dpow(crate::triangles::prod_yield()) } else { 1.0 };
        // The first countertendency (Capital III ch. 14; item 512): the day driven harder. Each
        // hand turns out more in the same hours for the same wage, so the gain is surplus, as
        // above. What it sheds in hands is taken from `v` where the pace is set, below.
        let yf = if r.mode == Mode::Capitalist { yf * r.pace } else { yf };
        let prod_pc = prod_pc * yf;
        let y = r.pop * prod_pc * labour * intensity * (1.0 - holiday);
        r.output = y;
        let y_pc = y / r.pop.max(1.0);
        r.tools_prev = r.tools;
        let union = r.inst(InstKind::Union);
        // (skill past the order's usual bargains as a union does: the premium, item 476. Only
        // past it: thesis, skill below the usual bargains for less, a discount as the premium's
        // mirror. Counter, measured: then every works that hires plain hands (the Fuel works,
        // the Weaving mill) cut the wage of the region it was built to relieve, and both read
        // 7-9% on the bite gate. Synthesis: the approved design is a premium, up to half again;
        // hands with no rare skill are paid what hands are paid. Weaving mill 14-15%.)
        let skilled = crate::trades::PREMIUM * crate::trades::tempers(r)[2].max(0.0);
        let ration = r.inst(InstKind::RationLaw);
        let militia = r.inst(InstKind::Militia);
        let cartel = r.inst(InstKind::Cartel);
        let mut invest;
        let mut incomes: BTreeMap<ClassKind, f64> = BTreeMap::new();
        match r.mode {
            Mode::Tributary => {
                // the lords keep squeezing back toward what their force can extract
                let lord_org = r.class(ClassKind::Lords).map(|c| r.classes[c].org).unwrap_or(0.3);
                let target = 0.11 + 0.08 * lord_org + 0.04 * militia;
                match &lv {
                    // the player sets the tribute; collecting a change takes a season or two
                    Some(v) => r.tribute += 0.5 * (v[0] - r.tribute),
                    None => r.tribute += 0.05 * (target - r.tribute),
                }
                // (what the villages withhold where they do not consent stays in the villages)
                let lords_take = r.tribute * y * (1.0 + 0.3 * militia) * collect;
                let (retain, relief) = (lvx(1, 0.3), lvx(2, 0.0));
                // (the traders' take grows with their numbers: towns that are built trade more)
                let towns = if r.counted { r.class(ClassKind::Traders).map(|c| r.classes[c].share / 0.06).unwrap_or(1.0) } else { 1.0 };
                let traders_take = (towns * (0.05 * y + 0.5 * r.trade)).min(0.25 * y);
                let rest = (y - lords_take - traders_take - haul_out).max(0.0);
                // (what they carry abroad is theirs beside it: item 719)
                let traders_take = traders_take + haul_in;
                // Concessions to capital from abroad (mines, plantations) are worked for a wage
                // and what they make above it leaves for the realm that owns them: it comes out
                // of what the villages would have had.
                let enclave: f64 = held_abroad.iter().map(|a| a.1).sum::<f64>() * y * crate::triangles::ENCLAVE_DRAW;
                let enclave = enclave.min(0.5 * rest);
                if enclave > 0.0 {
                    let all: f64 = held_abroad.iter().map(|a| a.1).sum::<f64>().max(1e-9);
                    paid_home = held_abroad.iter().map(|a| (a.0, enclave * a.1 / all)).collect();
                }
                let rest = rest - enclave;
                let ls = r.class(ClassKind::Lords).map(|c| r.classes[c].share).unwrap_or(0.03);
                let ts = r.class(ClassKind::Traders).map(|c| r.classes[c].share).unwrap_or(0.06);
                let ps = r.class(ClassKind::Peasants).map(|c| r.classes[c].share).unwrap_or(0.86);
                let us = r.class(ClassKind::Unwaged).map(|c| r.classes[c].share).unwrap_or(0.05);
                let pop = r.pop.max(1.0);
                let ration_tr = (ration * 0.08 + relief * if r.famine { 1.0 } else { 0.7 }) * lords_take;
                let peasant_pc = (rest + ration_tr) / (pop * (ps + 0.5 * us));
                // (an alarmed lord arms against the commune next door out of what he keeps, and
                // no more than two fifths of it: `r.arms` is what was in fact bought)
                let kept = (lords_take * (1.0 - retain) - ration_tr).max(0.0);
                let armed = (r.arms * y).min(0.4 * kept);
                r.arms = armed / y.max(1.0);
                let kept = kept - armed;
                incomes.insert(ClassKind::Lords, kept * 0.6 / (pop * ls));
                inflow = kept * 0.4;
                // (handed over by the lords out of the tribute they keep)
                r.take_by = vec![(ClassKind::Lords, 1.0)];
                incomes.insert(ClassKind::Traders, traders_take * 0.75 / (pop * ts));
                incomes.insert(ClassKind::Peasants, peasant_pc * 0.97);
                incomes.insert(ClassKind::Unwaged, peasant_pc * 0.5);
                // (the same pay buys fewer armed men where nobody consents: slice 3)
                r.state_share = retain * lords_take / force / y.max(1.0);
                if lv.is_some() {
                    // armed men on the roads keep the villages quiet; grain handed back keeps them patient
                    r.sway(-0.08 * (retain - 0.3) - 0.1 * (relief - 0.25));
                }
                invest = lords_take * 0.08 + traders_take * 0.25 + rest * 0.02 + r.capital_in * 0.5;
                // (of what the lords put back into their estates, a share raises new ones: item 302)
                if crate::owners::pools_on() {
                    pooled = (crate::owners::LANDED, crate::owners::pool_share() * lords_take * 0.08);
                    invest -= pooled.1;
                }
                r.profit_share = (lords_take + traders_take) / y.max(1.0);
                r.profit_rate = 0.03 + 0.2 * traders_take / y.max(1.0);
            }
            Mode::Capitalist | Mode::Directorate => {
                // Goodwin-Keen accumulation rotor, integrated in quarter-year steps.
                let (nu, delta, alpha, rate) = (3.0, 0.05, 0.02, 0.03);
                let vacancy = r.vacancy();
                let beta = 0.01;
                let dir = r.mode == Mode::Directorate;
                // Under capital, accumulation follows Marx (triangles.rs): owners invest out of
                // surplus by how well capital pays, and the capital-output ratio rises with plant.
                let marx = !dir && crate::triangles::marx_accumulation();
                // The credit triangle, slice 1 (Raven's approval, 16 Dec). Thesis: the works'
                // debt paid a fixed 3% to nobody. Counter: interest is a part of the surplus
                // that one fraction of capital pays another (Capital III ch. 23); a rate with
                // no lender and no receiver is a leak, not a relation. Synthesis: the rate is
                // the bank law's, and what is paid goes into capital's pool below, as the
                // money owners' take.
                let rate = if marx { bank.interest } else { rate };
                r.interest = if marx { rate } else { 0.0 };
                let nu = if marx { crate::triangles::capital_output_of(r) } else { nu };
                // under the general law, productivity grows as fast as owners deepen their plant
                let alpha = if marx && crate::triangles::law_on() { r.prod_growth } else { alpha };
                // plant leaves the owners' accounts by wear and, under Marx, by obsolescence
                let delta = if marx && crate::triangles::waves_on() {
                    crate::triangles::retiring(&r.ages)
                } else if marx {
                    crate::triangles::wear()
                } else {
                    delta
                };
                // (under a Central bank the rate it sets is what money earns lent out: owners weigh
                // the works' rate of profit less the rate's distance from its rest, `Terms::dear`)
                // (and a cartel keeps plant back to keep prices up: `triangles::HOLD_BACK`)
                let held = 1.0 - crate::triangles::HOLD_BACK * crate::triangles::trust(r);
                let kappa_of = |pi: f64| if marx { held * crate::triangles::invest_share(pi - bank.dear * nu, nu) } else { (-0.0065 + crate::det::e_minus_5() * (20.0 * pi).dexp()).clamp(-0.05, 0.6) };
                // ground rent comes off the surplus before capital sees its profit (Capital III
                // ch. 37): what the owners plough back and what they owe is out of the rest
                if marx {
                    crate::triangles::lease_year(r, i, year, land_take);
                }
                let rent = if marx { crate::triangles::ground_rent(r, y, margin, nation) } else { 0.0 };
                let rent_share = rent / y.max(1.0);
                let mut lent = 0.0;
                for _ in 0..4 {
                    let dt = 0.25;
                    let pi = 1.0 - r.w / yf - rate * r.d - rent_share;
                    // what the banks advance this quarter, a year's share of output
                    let lend = if marx && hoard > 0.0 { bank.reach * crate::triangles::borrow_will(pi, nu, rate) * hoard / y.max(1.0) } else { 0.0 };
                    lent += dt * lend;
                    let kappa = kappa_of(pi) + lend;
                    let g = kappa / nu - delta;
                    let phi = 0.0000641 / (1.0 - r.v).max(0.01).dpowi(2) - 0.0401 + 0.02 * union + skilled - if crate::triangles::trust_on() && !dir { 0.0 } else { 0.015 * cartel }
                        - if dir { 0.02 } else { 0.0 };
                    let squeeze = if dir { 0.0 } else { 0.035 * lvx(0, r.squeeze) };
                    // A new hand on the seat. Thesis: a calm seat read at the top of the wage
                    // cycle is three years from a lean stretch whatever the player does, and that
                    // is no room to learn in. Counter: stop the cycle and the levers mean nothing;
                    // hold only the wage and employment falls for five years instead (measured).
                    // Synthesis: for the years of grace the whole rotor turns at a quarter speed
                    // (owners and hands both wait to see what the new hand will do), so the lean
                    // stretch is seen coming for years, while the player's own squeeze bites at
                    // full speed as always.
                    // (0.43: from a quarter speed on her first day to full speed as her
                    // training wheels come off, with no day on which it jumps)
                    let slow = crate::player::GRACE_ROTOR + (1.0 - crate::player::GRACE_ROTOR) * exposed;
                    r.w += dt * r.w * (slow * (phi - alpha) - squeeze);
                    // Wages are also demand. Held below what the labour market would pay,
                    // they leave goods unsold and hands idle: the squeeze that fattens
                    // profit today is the overproduction crisis of tomorrow.
                    let glut = if dir { 0.0 } else { 0.05 * lvx(0, r.squeeze) * (0.62 - r.w).max(0.0) / 0.3 };
                    // buildings standing short of hands take on the unwaged
                    r.v += dt * r.v * (slow * (g - alpha - beta) - glut) + dt * crate::plant::HIRING * vacancy * (1.0 - r.v);
                    if marx && crate::debt::lend_on() {
                        // the works' debt grows by what is lent and falls as loans are paid
                        // back and as output outgrows it
                        r.d += dt * slow * (lend - crate::debt::REPAY * r.d - r.d * g);
                    } else {
                        r.d += dt * slow * (kappa - pi - r.d * g);
                    }
                    r.w = r.w.clamp(0.3, 0.97);
                    r.v = r.v.clamp(0.45, 0.995);
                    r.d = r.d.clamp(if marx { 0.0 } else { -1.0 }, 12.0);
                }
                let pi = 1.0 - r.w / yf - rate * r.d - rent_share;
                if marx {
                    interest_paid = rate * r.d * y;
                    if crate::debt::lend_on() {
                        pool_out = (lent - crate::debt::REPAY * r.d) * y;
                    }
                }
                r.rent = rent;
                // goods made this year and left in the warehouses: surplus not realised
                let (held, unsold_now) = if marx && crate::triangles::sales_on() {
                    let u = crate::triangles::unsold(r);
                    (u, (u - r.held_was).max(0.0))
                } else {
                    (0.0, 0.0)
                };
                let kappa = if marx && crate::triangles::sales_on() {
                    // owners plough back only the surplus they sold
                    kappa_of(pi - unsold_now).max(0.0)
                } else {
                    kappa_of(pi).max(0.0)
                };
                // (the owners' own ploughing back, which feeds the pool, and with it what the
                // banks lent, which does not: lent money is the pool's own, on its way back)
                let own_kappa = kappa;
                let kappa = kappa + lent;
                if marx && crate::triangles::sales_on() {
                    r.held_was = held;
                }
                // Surplus neither ploughed back nor eaten by the owners finds no buyer (Marx's
                // realisation problem): it piles up as unsold goods, toward the overproduction crisis.
                if marx {
                    r.book = crate::triangles::renew_book(r.book, kappa, nu);
                    if crate::triangles::waves_on() {
                        crate::triangles::age_plant(&mut r.ages, kappa / nu);
                    }
                }
                let unrealised = if marx { (pi * (1.0 - crate::triangles::OWNERS_EAT) - kappa).max(0.0).max(unsold_now) } else { 0.0 };
                r.profit_share = pi;
                r.profit_rate = pi / nu;
                let pop = r.pop.max(1.0);
                // class shares follow employment (and, where buildings are counted, who is left working on their own account)
                let work = if r.counted { r.wage_share_of_people() } else if dir { 0.96 } else { 0.86 };
                if let Some(p) = r.class(ClassKind::Proletariat) {
                    r.classes[p].share = work * r.v;
                }
                if let Some(u) = r.class(ClassKind::Unwaged) {
                    r.classes[u].share = work * (1.0 - r.v);
                }
                let petty_share = r.class(ClassKind::PettyOwners).map(|c| r.classes[c].share).unwrap_or(0.0);
                let petty_income = petty_share * pop * y_pc * 1.15;
                // (merchants hire: of what they made, the hands on the quays and the carts are paid
                // as the hands in the works are, and the rest is profit, Capital III ch. 17)
                let haul = if dir { 0.0 } else { haul_in } - haul_out;
                let core = (y - petty_income + haul).max(0.0);
                let wages = r.w / yf * core;
                let us = r.class(ClassKind::Unwaged).map(|c| r.classes[c].share).unwrap_or(0.0);
                let welfare = us * pop * (0.35 + 0.35 * ration);
                let state = if dir { lvx(1, 0.16) } else if lv.is_some() { lvx(2, 0.05) + 0.03 * militia } else { 0.03 + 0.05 * militia } * y;
                // welfare and the state are levied on wages and profits alike, by their shares
                let levy = (welfare + state).min(0.5 * core);
                let wages = (wages - levy * r.w / yf).max(0.0) + std::mem::take(&mut r.aristocracy);
                let profits = ((1.0 - r.w / yf) * (core - levy) + r.superprofit - rent).max(0.0);
                // Arms against a commune next door (`war::ALARM_ARMS`) come out of the rulers'
                // table and nobody else's: under capital out of profit, before any of it is
                // ploughed back or eaten, and no more than two fifths of it; under a
                // Directorate out of the cadre's cut of the state (below). `r.arms` is what was
                // in fact bought.
                let armed = if dir { 0.0 } else { (r.arms * y).min(0.4 * profits) };
                if !dir {
                    r.arms = armed / y.max(1.0);
                }
                let profits = profits - armed;
                // (the same pay buys less force where nobody consents: slice 3, `force_cost`)
                r.state_share = state / force / y.max(1.0);
                let ps = r.class(ClassKind::Proletariat).map(|c| r.classes[c].share).unwrap_or(0.7);
                incomes.insert(ClassKind::Proletariat, wages / (pop * ps.max(0.01)));
                incomes.insert(ClassKind::Unwaged, welfare / (pop * us.max(0.01)));
                if petty_share > 0.0 {
                    incomes.insert(ClassKind::PettyOwners, petty_income / (pop * petty_share));
                }
                let cs = r.class(ClassKind::Capital).map(|c| r.classes[c].share).unwrap_or(0.02);
                // what is not reinvested is consumed by the owners
                let reinvest = if dir { 0.5 } else { lvx(1, 0.5) };
                // What each owner draws. The trinity formula (Capital, vol. 3): the landowner's
                // revenue is ground rent and the capitalist's is profit. An estate's buildings
                // under capital are let to those who run them, so the estates' line is the
                // rent and nothing else, and the profit that is not ploughed back is capital's,
                // on the estates' plant as on its own. What the realm's own buildings earn is
                // entered on the realm's line, and since 0.46 is paid to its ruler's treasury
                // (item 326, after Victoria 3's state-owned buildings): capital eats only what
                // its own plant drew.
                let owned = r.owned();
                let drawn = profits * (1.0 - reinvest);
                // Co-operatives (item 304): levels those who work them own. Under capital they
                // must still compete, plough back and pay interest like any firm (Capital III
                // ch. 27: the co-operative factory is its own capitalist), but what they draw is
                // the workers', not capital's: it goes to the wage earners' income.
                let coop = if dir { 0.0 } else { owned[crate::owners::WORKERS] };
                let capital_owns = (1.0 - owned[crate::owners::STATE] - coop).max(0.0);
                // (item 443: what the land law takes of the rent is the treasury's, not the estates')
                let taxed = rent * land_take;
                let rent = rent - taxed;
                r.dividend = [drawn * owned[crate::owners::STATE], drawn * capital_owns, rent, drawn * coop];
                // (under capital only: a Directorate's surplus is the cadre's cut of the state, below)
                realm_drew = taxed + if dir { haul_in } else { 0.0 } + if !dir && crate::owners::realm_paid() { r.dividend[crate::owners::STATE] } else { 0.0 };
                let mut eaten = drawn - (realm_drew - taxed) - r.dividend[crate::owners::WORKERS];
                // what capital from abroad holds here draws for its home realm, not for this table
                if !dir && owned[crate::owners::CAPITAL] > 1e-9 {
                    for &(q, share) in &held_abroad {
                        let out = (r.dividend[crate::owners::CAPITAL] * share / owned[crate::owners::CAPITAL]).min(eaten.max(0.0));
                        eaten -= out;
                        paid_home.push((q, out));
                    }
                }
                if coop > 0.0 {
                    incomes.insert(ClassKind::Proletariat, (wages + r.dividend[crate::owners::WORKERS]) / (pop * ps.max(0.01)));
                }
                // Who eats it (0.39, ownership slice 2): where the landlords are a class
                // (`Region::has_landlords`) they eat the rent and capital eats the rest; rent
                // is consumed, never ploughed back. Where they are a class in name only, or no
                // rent was paid this year, there is one table and they eat as capital does.
                let ls = r.class(ClassKind::Landlords).map(|c| r.classes[c].share).unwrap_or(0.0);
                if r.has_landlords() && rent > 0.0 {
                    incomes.insert(ClassKind::Capital, eaten / (pop * cs));
                    incomes.insert(ClassKind::Landlords, rent / (pop * ls));
                } else {
                    incomes.insert(ClassKind::Capital, (eaten + rent) / (pop * (cs + ls)));
                    incomes.insert(ClassKind::Landlords, (eaten + rent) / (pop * (cs + ls)));
                }
                let mut inv_mult = (reinvest / 0.5).dpowi(2);
                // Thesis: a levy on the owners' table is free money and a calmer street. Counter-case
                // (Victoria 3's investment pool): what the owners may not enjoy they do not plough
                // back either. Synthesis: under capital a levy on luxuries thins investment.
                if !dir && r.market.push[crate::goods::LUX] < 0.0 {
                    inv_mult *= (1.0 + crate::goods::SPITE * r.market.push[crate::goods::LUX]).max(0.4);
                }
                if !dir && lv.is_some() {
                    // profit ploughed back is new plant; profit eaten is owners who dine together
                    r.tools *= 1.0 + 0.03 * (reinvest - 0.5);
                    if let Some(c) = r.ruling() {
                        r.classes[c].org = (r.classes[c].org + 0.04 * (0.5 - reinvest)).clamp(0.01, 0.99);
                    }
                }
                if dir {
                    let cad = r.class(ClassKind::Cadre).map(|c| r.classes[c].share).unwrap_or(0.03);
                    let skim = (1.5 - lvx(2, 1.0)).max(0.0);
                    // (an alarmed Directorate's arms come out of the cadre's cut, two fifths of it at most)
                    let cut = state * (0.2 + 0.2 * skim);
                    let armed = (r.arms * y).min(0.4 * cut);
                    r.arms = armed / y.max(1.0);
                    incomes.insert(ClassKind::Cadre, (cut - armed) / (pop * cad));
                    // new plant against the cadre's pockets: the squeeze on either compounds
                    inv_mult = lvx(2, 1.0).dpowi(2);
                    inflow = state * 0.3;
                    // (the state is levied on wages and on the plan's surplus, which the cadre commands)
                    let ws = (r.w / yf).clamp(0.0, 1.0);
                    r.take_by = vec![(ClassKind::Proletariat, ws), (ClassKind::Cadre, 1.0 - ws)];
                    if lv.is_some() {
                        // a cadre that is paid holds together; one that is squeezed for plant does not
                        if let Some(c) = r.ruling() {
                            r.classes[c].org = (r.classes[c].org + 0.06 * (skim - 0.5)).clamp(0.01, 0.99);
                        }
                    }
                    // quotas above normal wear people down, and slack below it is felt as ease
                    if let Some(e) = r.exploited() {
                        let q = (lvx(0, 1.0) - 1.0).max(0.0);
                        r.classes[e].clarity += 0.04 * q * (1.0 - r.classes[e].clarity);
                        r.sway(0.3 * (lvx(0, 1.0) - 1.0));
                        // Storming is borrowed from the future. Machines run through their
                        // repair shifts wear out, and people who are worn out together on the
                        // same floor find each other, bureaus or no bureaus.
                        r.tools *= 1.0 - STORM_WEAR * q;
                        let c = &mut r.classes[e];
                        c.org = (c.org + STORM_ORG * q * (1.0 - c.org)).clamp(0.01, 0.99);
                        if lv.is_some() {
                            // where the bureaus are thin, people find each other
                            let c = &mut r.classes[e];
                            c.org = (c.org + 0.3 * (0.18 - lvx(1, 0.18)) * (1.0 - c.org)).clamp(0.01, 0.99);
                        }
                    }
                } else {
                    inflow = profits * (1.0 - reinvest) * 0.3;
                    // (out of the profit drawn, by who owns the plant; the realm's own levels pay
                    // themselves, booked as nobody's)
                    r.take_by = vec![(ClassKind::Capital, capital_owns), (ClassKind::Proletariat, coop)];
                    // and those squeezed notice who is squeezing
                    let sq = lvx(0, r.squeeze);
                    if sq > 0.0 {
                        if let Some(e) = r.exploited() {
                            r.classes[e].clarity += 0.024 * sq * (1.0 - r.classes[e].clarity);
                            r.classes[e].org = (r.classes[e].org + 0.006 * sq).min(0.99);
                        }
                        r.sway(0.06 * sq + 0.05 * sq * r.pressure.overhang);
                        // the squeeze is on the wage itself
                        r.w = (r.w * (1.0 - 0.05 * sq)).max(0.3);
                    }
                    // The squeeze pays now: cheaper labour is more surplus to plough back.
                    // And it runs up a bill: goods pile up that wages cannot buy. Easing off
                    // lets the pile clear slowly; holding the squeeze ends in a crash.
                    inv_mult *= 1.0 + 0.45 * sq;
                    // Surplus capital that finds no placement at home goes abroad where it may
                    // (Capital III ch. 14 to 15; Lenin, Imperialism ch. 4): a share of it, so less
                    // piles up here. The counteracting tendency to the overproduction crisis.
                    let unrealised = if can_export && !dir {
                        exported = crate::triangles::EXPORT_SHARE * unrealised * exposed;
                        unrealised - exported
                    } else {
                        unrealised
                    };
                    let pile = 0.07 * sq + 0.15 * (0.42 - r.w).max(0.0) - 0.035 * (1.0 - sq) + unrealised;
                    // A crash held off while the pile went on growing would only be a deeper crash
                    // on the day the grace ran out (measured: it cost capital's stewards ten years).
                    // While people wait on a new hand, credit holds: the pile can clear, not grow.
                    // (0.43: it grows by her exposure, and clears in full)
                    let pile = if pile > 0.0 { pile * exposed } else { pile };
                    r.pressure.overhang = (r.pressure.overhang + pile).clamp(0.0, 1.5);
                }
                invest = kappa * y * inv_mult + r.capital_in * 0.5;
                plough = if dir { 0.0 } else { reinvest };
                // (merchants plough back their share of what they carried, and what the works lost
                // to them is not there to plough back: item 719)
                if haul != 0.0 {
                    invest = (invest + reinvest * (1.0 - r.w / yf) * haul).max(0.0);
                }
                // Of the profit ploughed back on capital's own plant, a share raises new buildings
                // of its own (item 302: the investment pool) and the rest deepens the plant there
                // is. Widening and deepening out of the same accumulation, not new money.
                if !dir && crate::owners::pools_on() {
                    // (co-operatives plough back into their own plant, and keep no pool: item 304)
                    let own = (1.0 - r.owned()[crate::owners::STATE] - r.owned()[crate::owners::WORKERS]).max(0.0);
                    pooled = (crate::owners::CAPITAL, crate::owners::pool_share() * own_kappa * y * inv_mult * own);
                    invest -= pooled.1;
                }
            }
            Mode::Communal => {
                let pop = r.pop.max(1.0);
                let cad = r.class(ClassKind::Cadre).map(|c| r.classes[c].share).unwrap_or(0.04);
                let com = 1.0 - cad;
                let plan = lvx(0, 0.14);
                // (and below the middle the cadre's share climbs faster: until 0.64 Equality at its
                // lowest read 10% on the bite check, item 295; nothing changes at or above 0.5,
                // where every council nobody plays stands)
                let premium = 1.0 + 0.8 * (1.0 - lvx(2, 0.5)) + 0.6 * (0.5 - lvx(2, 0.5)).max(0.0);
                // A ringed commune arms: a levy on everything made, and it comes off the table
                // exactly as new plant does.
                r.arms = ARMS_LEVY * r.siege;
                let consume = (y * (0.98 - plan - r.arms) - haul_out).max(0.0);
                // (carried before the councils took the trade over)
                realm_drew = haul_in;
                let per = consume / (pop * (com + premium * cad));
                incomes.insert(ClassKind::Commoners, per);
                incomes.insert(ClassKind::Cadre, per * premium);
                invest = y * plan;
                inflow = invest * 0.3;
                // (the plan is set aside before anyone is paid: everyone by what they would have had)
                let all = (com + premium * cad).max(1e-9);
                r.take_by = vec![(ClassKind::Commoners, com / all), (ClassKind::Cadre, premium * cad / all)];
                if lv.is_some() {
                    // privilege pulls the cadre together and apart from everyone else
                    if let Some(c) = r.class(ClassKind::Cadre) {
                        r.classes[c].org = (r.classes[c].org + 0.12 * (premium - 1.3)).clamp(0.01, 0.99);
                    }
                    // and everyone can see who got the flats
                    r.sway(0.1 * (premium - 1.32));
                    communal_seen = Some(((1.1 - lvx(1, 0.95) * r.hours).max(0.0), per));
                }
                r.state_share = 0.02;
                r.profit_share = 0.14;
                r.profit_rate = 0.0;
                r.w = 0.84;
                r.v = 0.95;
                r.d = 0.0;
            }
            Mode::Collapsed => {
                let pop = r.pop.max(1.0);
                let boss = r.class(ClassKind::Lords).map(|c| r.classes[c].share).unwrap_or(0.02);
                let take = lvx(0, 0.2) * y;
                inflow = take * 0.3;
                r.take_by = vec![(ClassKind::Unwaged, 1.0)];
                incomes.insert(ClassKind::Lords, (take + haul_in) / (pop * boss));
                incomes.insert(ClassKind::Unwaged, (y - take - haul_out).max(0.0) / (pop * (1.0 - boss)));
                r.state_share = 0.04;
                invest = 0.0;
            }
        }
        if haul_sold.iter().any(|x| *x > 0.0) {
            if r.mode == Mode::Tributary {
                plough = 0.08;
            }
            invest += r.standing_paid(haul_sold, plough, &mut incomes);
        }
        // (W4) the war's bill: taken from the incomes it falls on, and from what is invested
        if bill != 0 {
            let take = crate::war::BILL_TAKE[crate::war::step5(bill)];
            let on: &[ClassKind] = match bill {
                -2 => &[ClassKind::Peasants, ClassKind::Commoners],
                -1 => &[ClassKind::Proletariat],
                1 => &[ClassKind::Capital, ClassKind::Landlords, ClassKind::Traders],
                _ => &[ClassKind::Capital, ClassKind::Landlords],
            };
            for k in on {
                if let Some(x) = incomes.get_mut(k) {
                    *x *= 1.0 - take;
                }
            }
            // (the owners' gain from a wage stop goes to capital and the landlords alike: under
            // capital they draw from one table, `tests/owners.rs`)
            if bill == -1 {
                for k in [ClassKind::Capital, ClassKind::Landlords] {
                    if let Some(x) = incomes.get_mut(&k) {
                        *x *= 1.0 + crate::war::WAGE_STOP_GAIN;
                    }
                }
            }
            if bill > 0 {
                invest *= crate::war::BILL_INVEST[(bill - 1) as usize];
            }
        }
        // What the plots yield never reaches the owners (item 1098): half comes off what they eat
        // and half off what they build, neither by more than three fifths, so nothing is made of it.
        if r.plots > 0.0 && r.mode == Mode::Capitalist {
            let b = crate::balance::sheet();
            let share = |k: ClassKind| r.class(k).map(|c| r.classes[c].share).unwrap_or(0.0) * r.pop.max(1.0);
            // (landlords with a table of their own lose nothing: what the plots cost is capital's)
            let landed = if r.has_landlords() && r.dividend[crate::owners::LANDED] > 0.0 { 0.0 } else { share(ClassKind::Landlords) };
            let (hands, owners) = (share(ClassKind::Proletariat), share(ClassKind::Capital) + landed);
            let yields = b.plots_yield * r.plots * hands;
            let table = incomes.get(&ClassKind::Capital).copied().unwrap_or(0.0) * owners;
            let eaten = (yields * 0.5).min(0.6 * table.min(r.dividend[crate::owners::CAPITAL])).max(0.0);
            let built = (yields - eaten).min(0.6 * invest.max(0.0));
            if hands > 0.0 && owners > 0.0 {
                invest -= built;
                r.dividend[crate::owners::CAPITAL] -= eaten;
                *incomes.entry(ClassKind::Capital).or_insert(0.0) -= eaten / owners;
                if landed > 0.0 {
                    *incomes.entry(ClassKind::Landlords).or_insert(0.0) -= eaten / owners;
                }
                *incomes.entry(ClassKind::Proletariat).or_insert(0.0) += (eaten + built) / hands;
            }
            r.plots = (r.plots - 1.0 / b.plots_years.max(1.0)).max(0.0);
            if r.plots < 1e-9 {
                r.plots = 0.0;
            }
        }
        r.capital_in *= 0.5;
        r.superprofit *= 0.5;
        let depreciation = if r.mode == Mode::Collapsed { 0.05 } else { 0.022 };
        let tools_was = r.tools;
        // (know-how leaking in from richer partners makes each unit of investment buy more: `skills.rs`)
        let learn = self.learn.get(i).copied().unwrap_or(1.0);
        r.tools = (r.tools * (1.0 - depreciation) + invest / r.pop.max(1.0) * 0.55 * learn).max(0.1);
        if r.mode == Mode::Capitalist && crate::triangles::law_on() {
            crate::triangles::accumulate_law(r, tools_was);
        }
        // Income shapes drift (multiplicative noise), then each class takes this year's mean.
        let rng = &mut self.rng;
        for c in r.classes.iter_mut() {
            let spread = match role(c.kind) {
                Role::Ruling => 0.06,
                Role::Middle => 0.05,
                _ => 0.03,
            };
            for s in c.shape.iter_mut() {
                *s *= (spread * rng.normal()).dexp();
            }
            // mean reversion keeps the shape from diverging forever
            let mean = c.shape.iter().sum::<f64>() / c.shape.len() as f64;
            for s in c.shape.iter_mut() {
                *s = 0.98 * *s + 0.02 * mean;
            }
            normalise(&mut c.shape);
            // (item 544: then the class's conditions part its incomes or close them, `gap.rs`)
            if let Some(w) = gap_want.iter().find(|w| w.kind == c.kind) {
                let now = c.gap();
                crate::gap::stretch(&mut c.shape, now, w.gap);
                normalise(&mut c.shape);
            }
            if let Some(&inc) = incomes.get(&c.kind) {
                c.income = inc.max(0.05);
            }
        }
        let _ = year;
        if exported > 0.0 {
            let y = self.regions[i].output;
            self.export_income(pol, exported * y);
        }
        for (q, amount) in paid_home {
            crate::triangles::dividend_home(self, q, amount);
        }
        if pooled.1 > 0.0 {
            self.pool_income(self.regions[i].polity, pooled.0, pooled.1);
        }
        if pool_out != 0.0 {
            let base = self.regions[self.polities[pol].capital_region].output.max(1.0);
            let x = &mut self.polities[pol].purse.pools[crate::owners::CAPITAL];
            *x = (*x - 1000.0 * pool_out / base).max(0.0);
        }
        if interest_paid > 0.0 && crate::owners::pools_on() {
            self.pool_income(self.regions[i].polity, crate::owners::CAPITAL, interest_paid);
        }
        // (tribute is collected at the source, above; tax and levies here)
        let inflow = if self.regions[i].mode == Mode::Tributary { inflow } else { inflow * collect };
        // (of what was collected, the region's own offices keep a share and spend it there)
        let inflow = self.keep_home(i, inflow);
        if lv.is_some() {
            let y = self.regions[i].output;
            self.seat_income(i, inflow, y);
            self.seat_dividend(realm_drew);
            if let Some((ft, per)) = communal_seen {
                self.seat_communal(i, ft, per);
            }
        } else {
            self.purse_income(i, inflow + realm_drew);
        }
    }

    pub(crate) fn found_public(&mut self, i: usize, kind: InstKind, year: i32, cause: String) {
        self.found(i, kind, year, vec![], cause);
    }

    fn metabolism(&mut self, i: usize, year: i32) {
        let use_fits = self.heuristics_on;
        let r = &mut self.regions[i];
        // the starving tail: cells below subsistence, weighted by class share
        let enough = r.enough();
        let mut below = vec![[0.0f64; 2]; r.classes.len()];
        for (k, c) in r.classes.iter().enumerate() {
            for (j, line) in [0.72, enough].into_iter().enumerate() {
                below[k][j] = if use_fits {
                    let x = (line / c.income.max(0.01)).dln();
                    let fit = r.fits.entry((c.kind, j)).or_insert_with(Fit::new);
                    let due = !fit.active || year - fit.checked >= CHECK_EVERY;
                    match fit.predict(x) {
                        Some(p) if !due => {
                            self.heuristic_answers += 1;
                            p
                        }
                        _ => {
                            let truth = c.below(line);
                            fit.check(x, truth, year);
                            fit.observe(x, truth);
                            self.full_answers += 1;
                            truth
                        }
                    }
                } else {
                    c.below(line)
                };
            }
        }
        let starving: f64 = r.classes.iter().zip(&below).map(|(c, b)| c.share * b[0]).sum();
        let poor: f64 = r.classes.iter().zip(&below).map(|(c, b)| c.share * b[1]).sum();
        r.pressure.want_was = [r.deprivation, r.pressure.want_was[0]];
        r.deprivation = (r.exploited().map(|e| below[e][1]).unwrap_or(poor) + r.market.want).clamp(0.0, 1.0);
        r.why_hunger = [r.exploited().map(|e| below[e][1]).unwrap_or(poor), r.market.want];
        let mean_inc: f64 = r.classes.iter().map(|c| c.share * c.income).sum();
        // Not Malthus: numbers stop growing while people still have enough, as households that can
        // feed their children choose how many to have. Hunger then comes from how the product is
        // divided, not from the headcount pressing on the land.
        // And the more a region lives by tools rather than by hands on the land, the fewer
        // children it has: numbers level off as the works grow, so what the works add can raise
        // what each person gets instead of being eaten by more mouths.
        let tooled = r.tools / 6.0;
        let births = 1.0 / (1.0 + tooled * tooled);
        let room = (0.02 * (mean_inc - 1.15)).clamp(-0.01, 0.022);
        // (item 441: by class, each on its own income; `STRATA_BIRTHS=off` keeps the single rate)
        let growth = if crate::births::on() {
            r.vital = crate::births::vital(r, &below);
            let all: f64 = r.classes.iter().map(|c| c.share).sum::<f64>().max(1e-9);
            r.born_died = [0, 1].map(|k| r.pop * r.classes.iter().zip(&r.vital).map(|(c, v)| c.share * v[k]).sum::<f64>() / all);
            crate::births::growth(r, &below)
        } else {
            (if room > 0.0 { room * births } else { room }) - starving * 0.12
        };
        r.pop = (r.pop * (1.0 + growth)).max(20.0);
        let load = r.pop / r.capacity;
        r.fert = (r.fert + 0.015 * (1.0 - r.fert) - 0.02 * (load - 0.9).max(0.0)).clamp(0.3, 1.0);
        r.salvage = (r.salvage - 0.002 * load).max(0.0);
        let famine = starving > 0.12;
        r.famine = famine;
        if famine {
            r.pressure.famine_years.push(year);
        }
        r.pressure.famine_years.retain(|&y| year - y < 12);
    }

    /// What region `i`'s people hear in a year, (information, propaganda), given what its
    /// apparatuses add (`app`) and what the state's line multiplies (`line`, propaganda first).
    /// Apart from `consciousness` so that the page can ask what another line, or another level
    /// of an apparatus, would do (item 1100).
    pub(crate) fn heard(&self, i: usize, app: [f64; 5], line: (f64, f64)) -> (f64, f64) {
        let r = &self.regions[i];
        let info = (r.info_base * line.1 + 0.25 * r.inst(InstKind::CourierGuild) + 0.02 * r.trade.dln_1p() + 0.15 * r.inst(InstKind::Union) + app[0]).clamp(0.05, 1.0);
        let propaganda = match r.mode {
            Mode::Directorate => 0.6,
            Mode::Capitalist => 0.35,
            Mode::Tributary => 0.25,
            Mode::Communal => 0.1,
            Mode::Collapsed => 0.1,
        } * line.0 + 0.5 * r.inst(InstKind::Sect) + r.on_file() + app[1];
        (info, propaganda)
    }

    /// The change in the clarity of region `i`'s exploited class over a year of hearing `heard`.
    pub(crate) fn clarity_under(&self, i: usize, heard: (f64, f64)) -> f64 {
        let r = &self.regions[i];
        let Some(e) = r.exploited() else { return 0.0 };
        let c = &r.classes[e];
        let ruling_inc = r.ruling().map(|k| r.classes[k].income).unwrap_or(1.0);
        let ineq = (ruling_inc / c.income.max(0.05)).dln().max(0.0);
        clarity_year(c.clarity, c.below(r.enough()), crate::trades::DANGER_WANT * crate::trades::tempers(r)[1], ineq, heard.0, heard.1)
    }

    fn consciousness(&mut self, i: usize) {
        // what the apparatuses add (item 430): information, propaganda, the two classes' organisation
        let app = self.apparatus_inputs(i);
        let [_, _, app_org_ruling, app_org_ruled, _] = app;
        let (info, propaganda) = self.heard(i, app, self.line_of(i));
        let r = &mut self.regions[i];
        let union = r.inst(InstKind::Union);
        let sect = r.inst(InstKind::Sect);
        let council = r.inst(InstKind::Council);
        let guild = r.inst(InstKind::CourierGuild);
        let repression = r.repression();
        // How thickly the ruled are gathered, which is how fast they can organise.
        // Thesis (v0): a constant of the order. The wage relation gathers the class, the manor
        // scatters it across its strips.
        // Counter: since 0.12 the buildings say where people actually work. A capitalist
        // region whose every trade is still done at home organised as fast as one that is all
        // mills, and "gathered under one roof they organise faster" was carried only by the
        // flat bonus of a union, which no other gain resembles (item 296).
        // Synthesis: the order's relation sets the base, and the share of working hands with
        // room in a building scales it: half housed, the usual pace, is the old figure
        // exactly; all housed is a quarter faster, none a quarter slower (`GATHER0`). Marx's
        // point that the factory gathers the class is then read off what was built, by
        // whoever built it. (Measured at 0.30.0: at twice this slope one realm came to hold
        // more than half the map by year 300, a Directorate fused against a gathered class.)
        // (since 0.134, item 475: gathered as the trades housed gather, `trades::gathered`;
        // the share housed exactly where they gather as the order's usually do)
        let density = match r.mode {
            Mode::Capitalist | Mode::Directorate => 1.0,
            Mode::Communal => 0.9,
            _ => 0.55,
        } * if gathered_on() { GATHER0 + 2.0 * (1.0 - GATHER0) * crate::trades::gathered(r) } else { 1.0 };
        // what the work does to the body teaches too (item 475): danger past the order's usual
        let danger = crate::trades::DANGER_WANT * crate::trades::tempers(r)[1];
        let ruling_inc = r.ruling().map(|c| r.classes[c].income).unwrap_or(1.0);
        let ex = r.exploited();
        let threat = r.vanguard();
        let enough = r.enough();
        // Under the councils nothing threatens the cadre into unity. It hardens on its own: the
        // more plant there is to administer, the more those who administer it are needed and
        // know it. What holds it back is how clearly the assemblies see what it is doing.
        let furnished = r.furnished();
        let filed = r.filed();
        let harden = if r.mode == Mode::Communal {
            let sight = ex.map(|e| r.classes[e].clarity).unwrap_or(0.5);
            // A siege needs commanders and quartermasters, and they are drawn from the cadre.
            Some(0.16 * (r.tools / (r.tools + 6.0)) * (1.0 - 0.7 * sight) * (1.0 + r.siege))
        } else {
            None
        };
        for (k, c) in r.classes.iter_mut().enumerate() {
            // (item 544: a class whose ends stand far apart gathers more slowly, `gap.rs`)
            let org_was = c.org;
            match role(c.kind) {
                Role::Exploited | Role::Unwaged => {
                    let dep = c.below(enough);
                    let ineq = (ruling_inc / c.income.max(0.05)).dln().max(0.0);
                    let primary = Some(k) == ex;
                    c.clarity += clarity_year(c.clarity, dep, if primary { danger } else { 0.0 }, ineq, info, propaganda);
                    c.org += 0.045 * (dep + 0.15) * density * (1.0 - c.org)
                        + if primary { 0.04 * union + 0.03 * sect + 0.05 * council } else { 0.01 * union } * if crate::triangles::taper_on() { 1.0 - c.org } else { 1.0 }
                        + app_org_ruled * (1.0 - c.org)
                        - 0.09 * repression * c.org
                        - filed * c.org
                        - 0.014 * c.org;
                }
                Role::Ruling => {
                    c.clarity += 0.02 * (0.8 - c.clarity);
                    c.org += (harden.unwrap_or(0.05 * threat) + furnished + app_org_ruling) * (1.0 - c.org) - 0.012 * c.org;
                }
                Role::Middle => {
                    c.clarity += 0.01 * (0.5 - c.clarity);
                    c.org += 0.01 * (0.25 - c.org) + 0.01 * guild;
                }
            }
            if c.org > org_was && crate::gap::on() {
                c.org = org_was + (c.org - org_was) * (1.0 - crate::gap::split(c.gap(), role(c.kind)));
            }
            c.clarity = c.clarity.clamp(0.01, 0.99);
            c.org = c.org.clamp(0.01, 0.99);
        }
        // unrest: the clear and the organised among the deprived, plus hunger
        if let Some(e) = ex {
            let c = &r.classes[e];
            let sp = c.sub_split();
            let dep = c.below(enough);
            // Under the councils the clear and organised are the order, not its enemy. They do not
            // rise against it, but they are the ones who say in the assemblies that the table is
            // thin: there unrest is want voiced, by them and by those who want the old order back.
            let van = if r.mode == Mode::Communal { sp[3] * dep } else { sp[3] * (0.4 + dep) };
            // A cadre that has pulled together into a caste apart is itself a grievance: the
            // assemblies quarrel with it in the open, the louder the tighter it holds.
            let caste = if r.mode == Mode::Communal { 1.5 * r.caste() } else { 0.0 };
            // conditions set the mood; what has been done to these people moves it from there
            // fear keeps people off the streets too: what police and soldiers hold down is not
            // gone (strain still counts it), but it is not out in the open either
            let fear = 1.0 - 0.4 * repression;
            r.unrest = ((van + caste + sp[1] * dep * 0.7 + sp[2] * dep * 0.6 + if r.famine { 0.2 } else { 0.0 }).clamp(0.0, 1.0) * r.calm * fear + r.temper).clamp(0.0, 1.0);
            // the same sum, kept apart term by term so the page can say what pushes unrest
            let terms = [van, caste, sp[1] * dep * 0.7, sp[2] * dep * 0.6, if r.famine { 0.2 } else { 0.0 }];
            let raw: f64 = terms.iter().sum();
            let k = if raw > 1.0 { 1.0 / raw } else { 1.0 };
            let made = raw.min(1.0);
            r.why_unrest = [terms[0] * k, terms[1] * k, terms[2] * k, terms[3] * k, terms[4] * k, made * (r.calm - 1.0), made * r.calm * (fear - 1.0)];
        } else {
            r.unrest = (if r.famine { 0.3 } else { 0.05 } + r.temper).clamp(0.0, 1.0);
            r.why_unrest = [0.0, 0.0, 0.0, 0.0, if r.famine { 0.3 } else { 0.05 }, 0.0, 0.0];
        }
        r.temper *= 0.75;
        r.rotors[2].update([r.deprivation, info, ex.map(|e| r.classes[e].org).unwrap_or(0.0)]);
    }

    fn rotors(&mut self, i: usize) {
        let r = &mut self.regions[i];
        let ex = r.exploited();
        let ru = r.ruling();
        let union = r.inst(InstKind::Union);
        let cp = r.ruling_income_share() * (0.5 + ru.map(|c| r.classes[c].org).unwrap_or(0.3));
        let lp = ex
            .map(|e| {
                let c = &r.classes[e];
                c.org * (0.5 + 0.5 * c.clarity) * c.share.sqrt() * (1.0 + union)
            })
            .unwrap_or(0.05);
        let sp = r.state_share * 4.0 + 0.3 * r.inst(InstKind::Militia);
        let tot = (cp + lp + sp).max(1e-6);
        r.rotors[1].update([cp / tot, lp / tot, sp / tot]);
        let acc = match r.mode {
            Mode::Tributary => [r.tribute, 0.92, r.tools],
            Mode::Collapsed => [0.5, 0.7, r.tools],
            _ => [r.w, r.v, r.d.max(0.0)],
        };
        r.rotors[0].update(acc);
        r.rotors[3].update([r.output / r.capacity, r.fert, r.pop / r.capacity]);
        let mut best = 0;
        for k in 1..4 {
            if r.rotors[k].energy > r.rotors[best].energy {
                best = k;
            }
        }
        r.principal = best;
    }

    /// The gearbox. The backbone triangle (economy, state, consciousness) turns one way:
    /// economic turbulence educates (accumulation and metabolism drive consciousness),
    /// consciousness organises (it drives the power rotor), and power redistributes
    /// (it drives accumulation). Each gear is a lagged copy of the energy upstream, so
    /// shocks travel round the triangle instead of landing everywhere at once.
    /// Resonance is several rotors moving beyond their usual wobble at once: the kinetic
    /// side of a contradiction. The potential side is strain (`tension`, set in `crisis`):
    /// debt, stagnation, famine, unrest, stored up while things look calm. v0's finding:
    /// ruptures come from strain, and resonance follows them (see the emergence tests).
    fn gearbox(&mut self, i: usize) {
        let r = &mut self.regions[i];
        let e: [f64; 4] = [r.rotors[0].energy, r.rotors[1].energy, r.rotors[2].energy, r.rotors[3].energy];
        // upstream of each rotor: accumulation <- power, power <- consciousness,
        // consciousness <- accumulation and metabolism, metabolism <- accumulation
        let drive = [e[1], e[2], 0.6 * e[0] + 0.4 * e[3], e[0] * 0.5];
        let mut surge = [0.0; 4];
        for k in 0..4 {
            r.gear[k] = 0.8 * r.gear[k] + 0.2 * drive[k];
            r.ebar[k] = 0.97 * r.ebar[k] + 0.03 * e[k];
            // a rotor surges when it moves beyond its usual wobble (energy 1 = usual)
            surge[k] = (e[k] - 1.0).max(0.0);
        }
        let mut res = 0.0;
        for a in 0..4 {
            for b in (a + 1)..4 {
                res += (surge[a] * surge[b]).sqrt();
            }
        }
        r.resonance = 0.6 * r.resonance + 0.4 * (res / 3.0).min(2.0);
        // the gears act on the next rotor's inputs
        let (g_acc, g_pow, g_con) = (r.gear[0], r.gear[1], r.gear[2]);
        let labour_leads = r.rotors[1].leading() == 1;
        if let Some(x) = r.exploited() {
            let c = &mut r.classes[x];
            c.clarity = (c.clarity + 0.006 * g_con * (1.0 - c.clarity)).min(0.99);
            c.org = (c.org + 0.004 * g_pow * (1.0 - c.org)).min(0.99);
        }
        if matches!(r.mode, Mode::Capitalist | Mode::Directorate) {
            let dir = if labour_leads { 1.0 } else { -1.0 };
            r.w = (r.w + dir * 0.003 * g_acc).clamp(0.3, 0.97);
        }
    }

    /// A one-line reading of the region's principal contradiction, for the UI and legends.
    pub fn readout(&self, i: usize) -> String {
        let r = &self.regions[i];
        let p = r.principal;
        let corners = if p == 0 && matches!(r.mode, Mode::Tributary | Mode::Collapsed) {
            ["tribute", "labour", "tools"]
        } else {
            r.rotors[p].corners
        };
        let mut second = if p == 0 { 1 } else { 0 };
        for k in 0..4 {
            if k != p && r.rotors[k].energy > r.rotors[second].energy {
                second = k;
            }
        }
        // thresholds from the measured spread over 4 worlds x 300 years (examples/quantiles.rs):
        // strain median 0.84, p90 3.4; resonance median 0.03, p90 0.5
        let strain = if r.tension > 2.5 { "strain is high" } else if r.tension > 1.2 { "strain is building" } else { "strain is low" };
        let motion = if r.resonance > 0.6 { ", and several contradictions are surging together" } else if r.resonance > 0.2 { ", and more than one contradiction is stirring" } else { "" };
        let calm = format!("{}{}", strain, motion);
        // what troubles the councils, said in place
        let mut councils = String::new();
        if r.mode == Mode::Communal {
            if r.siege > 0.15 {
                councils += &format!(
                    " Encirclement: {} in every 100 made goes to the arms levy{}.",
                    (r.arms * 100.0).round() as i32,
                    if r.siege > 0.5 { ", and the owning realms next door keep a blockade" } else { "" }
                );
            }
            // who arms against the example it sets (0.40)
            let p = r.polity;
            let alarmed: Vec<String> = self.neighbours_of(p).into_iter().filter(|&q| self.alarm_toward(q, p) >= 0.15).map(|q| format!("the {}", self.polities[q].name)).collect();
            if !alarmed.is_empty() {
                councils += &format!(" Alarm: {} {} against the example your people set, and {} with you less.", match alarmed.len() { 1 => alarmed[0].clone(), n => format!("{} and {}", alarmed[..n - 1].join(", "), alarmed[n - 1]) }, if alarmed.len() == 1 { "arms" } else { "arm" }, if alarmed.len() == 1 { "trades" } else { "trade" });
            }
            if r.caste() > 0.05 {
                councils += if r.caste() > 0.15 { " The cadre has hardened into a caste." } else { " The cadre is hardening into a caste." };
            }
        }
        format!(
            "Principal contradiction: {}, with {} leading. Secondary: {}. {}.{}",
            ROTOR_NAMES[p],
            corners[r.rotors[p].leading()],
            ROTOR_NAMES[second],
            calm[..1].to_uppercase() + &calm[1..],
            councils
        )
    }

    fn institutions(&mut self, i: usize, year: i32) {
        // strength dynamics and dissolution
        let (mode, repression, dep) = (self.regions[i].mode, self.regions[i].repression(), self.regions[i].deprivation);
        let mut dissolved = vec![];
        {
            let r = &mut self.regions[i];
            for (k, inst) in r.insts.iter_mut().enumerate() {
                if inst.dissolved.is_some() {
                    continue;
                }
                // (a cartel is as strong as capital here is concentrated, and ends when it is
                // not: item 514, slice 2)
                if inst.kind == InstKind::Cartel && mode == Mode::Capitalist && crate::triangles::trust_on() {
                    inst.strength = (inst.strength + 0.3 * (r.conc - inst.strength)).clamp(0.0, 1.0);
                    if r.conc < crate::triangles::CARTEL_END {
                        inst.dissolved = Some(year);
                        dissolved.push(k);
                    }
                    continue;
                }
                let decay = match inst.kind {
                    InstKind::Union => 0.18 * repression * if mode == Mode::Directorate { 1.5 } else { 0.5 },
                    InstKind::Sect => 0.05 * (0.3 - dep).max(0.0) * 10.0,
                    InstKind::RationLaw => if r.pressure.famine_years.is_empty() { 0.02 } else { 0.0 },
                    InstKind::Militia => if r.unrest < 0.1 { 0.03 } else { 0.0 },
                    _ => 0.005,
                };
                inst.strength = (inst.strength + 0.07 * (1.0 - inst.strength) - decay).clamp(0.0, 1.0);
                if inst.strength < 0.08 {
                    inst.dissolved = Some(year);
                    dissolved.push(k);
                }
            }
        }
        for k in dissolved {
            let (name, kind) = (self.regions[i].insts[k].name.clone(), self.regions[i].insts[k].kind);
            let why = match kind {
                InstKind::Union if mode == Mode::Directorate => "outlawed by the Directorate".to_string(),
                InstKind::Union => "broken by repression".to_string(),
                InstKind::Sect => "abandoned: its followers drifted away as hunger eased".to_string(),
                InstKind::RationLaw => "repealed once the famines passed".to_string(),
                InstKind::Militia => "disbanded in the quiet years".to_string(),
                _ => "faded away".to_string(),
            };
            let text = format!("Year {}: The {} in {} was {}.", year, name, self.regions[i].name, why);
            self.event(year, Some(i), EventKind::InstitutionDissolved, text, vec![]);
        }

        // pressures that harden into institutions
        let r = &self.regions[i];
        let unrest = r.unrest;
        if unrest > 0.28 {
            self.regions[i].pressure.unrest_years += 1;
        } else {
            self.regions[i].pressure.unrest_years = self.regions[i].pressure.unrest_years.saturating_sub(1);
        }
        let r = &mut self.regions[i];
        if r.want_felt() >= WANT_LONG {
            r.pressure.want_years += 1;
        } else {
            r.pressure.want_years = r.pressure.want_years.saturating_sub(2);
        }
        let r = &self.regions[i];
        let ex_clarity = r.exploited().map(|e| r.classes[e].clarity).unwrap_or(0.5);
        let sect_cond = r.deprivation > 0.3 && ex_clarity < 0.3;
        if sect_cond {
            self.regions[i].pressure.sect_years += 1;
        } else {
            self.regions[i].pressure.sect_years = 0;
        }
        if self.regions[i].trade > 4.0 {
            self.regions[i].pressure.trade_years += 1;
        }
        let r = &self.regions[i];
        let p = r.pressure.clone();
        let mode = r.mode;

        if p.famine_years.len() >= 2 && !r.has(InstKind::RationLaw) && mode != Mode::Collapsed {
            let ys: Vec<String> = p.famine_years.iter().map(|y| y.to_string()).collect();
            let cause = format!("after famines in years {}", ys.join(", "));
            self.found(i, InstKind::RationLaw, year, vec![], cause);
        }
        let r = &self.regions[i];
        if p.unrest_years >= 3 && !r.has(InstKind::Militia) && matches!(mode, Mode::Tributary | Mode::Capitalist | Mode::Directorate) {
            let ruler = r.ruling().map(|c| r.classes[c].kind).unwrap_or(ClassKind::Lords);
            let f = self.figure(i, ruler, Sub::Vanguard, year);
            let cause = format!("after {} restless years frightened {}", p.unrest_years, ruler.named());
            self.found(i, InstKind::Militia, year, vec![f], cause);
        }
        let r = &self.regions[i];
        let trust = crate::triangles::trust_on() && mode == Mode::Capitalist;
        let conc = r.conc;
        let ripe = if trust { conc >= crate::triangles::CARTEL_AT } else { p.profit_falls >= 3 };
        if ripe && !r.has(InstKind::Cartel) && matches!(mode, Mode::Capitalist | Mode::Directorate) {
            let f = self.figure(i, ClassKind::Capital, Sub::Vanguard, year);
            let cause = if trust { format!("once a few houses held {:.0} in 100 of the plant", 100.0 * conc) } else { format!("after {} years of falling profits", p.profit_falls) };
            self.found(i, InstKind::Cartel, year, vec![f], cause);
            self.regions[i].pressure.profit_falls = 0;
        }
        let r = &self.regions[i];
        if p.sect_years >= 4 && !r.has(InstKind::Sect) {
            let k = r.exploited().map(|e| r.classes[e].kind).unwrap_or(ClassKind::Unwaged);
            let f = self.figure(i, k, Sub::Reaction, year);
            let cause = "preaching that the hunger was a judgement, not a harvest".to_string();
            self.found(i, InstKind::Sect, year, vec![f], cause);
        }
        let r = &self.regions[i];
        if p.trade_years >= 6 && !r.has(InstKind::CourierGuild) && mode != Mode::Collapsed {
            let k = r.by_role(Role::Middle).map(|c| r.classes[c].kind).unwrap_or(ClassKind::Unwaged);
            let f = self.figure(i, k, Sub::Aware, year);
            let cause = "because messages between the data pools still had to be carried by hand".to_string();
            self.found(i, InstKind::CourierGuild, year, vec![f], cause);
        }
        // union founding is a staged chunk
        let r = &self.regions[i];
        let has_union_chunk = r.chunks.iter().any(|c| matches!(c, Chunk::UnionFounding { .. }));
        let ex_org = r.exploited().map(|e| r.classes[e].org).unwrap_or(0.0);
        let recent_union = r.insts.iter().any(|x| x.kind == InstKind::Union && year - x.dissolved.unwrap_or(year) < 10);
        if !r.has(InstKind::Union)
            && !recent_union
            && !has_union_chunk
            && (p.broken_strikes >= 2 || p.broken_strikes + p.strikes_won >= 3)
            && ex_org > 0.25
            && matches!(mode, Mode::Tributary | Mode::Capitalist | Mode::Directorate)
        {
            let k = r.exploited().map(|e| r.classes[e].kind).unwrap_or(ClassKind::Proletariat);
            let mut founders: Vec<usize> = self
                .events
                .iter()
                .rev()
                .filter(|e| e.region == Some(i) && matches!(e.kind, EventKind::StrikeBroken | EventKind::StrikeWon | EventKind::Revolt | EventKind::Massacre))
                .flat_map(|e| e.cast.clone())
                .filter(|&f| self.figures[f].died.is_none() && self.figures[f].class == k)
                .take(2)
                .collect();
            founders.dedup();
            if founders.is_empty() {
                founders.push(self.figure(i, k, Sub::Vanguard, year));
            }
            self.regions[i].chunks.push(Chunk::UnionFounding { stage: 0, started: year, founders });
        }
    }

    fn chunks(&mut self, i: usize, year: i32) {
        // Start a strike?
        let r = &self.regions[i];
        let striking = r.chunks.iter().any(|c| matches!(c, Chunk::Strike { .. }));
        let ex = r.exploited();
        if !striking && matches!(r.mode, Mode::Tributary | Mode::Capitalist | Mode::Directorate) {
            if let Some(e) = ex {
                let c = &r.classes[e];
                let dep = c.below(r.enough());
                let wage_fall = r.rotors[0].x[0] < r.rotors[0].ema[0] - 0.01;
                let p = 0.1 * c.org * (1.0 + 2.0 * dep) * if wage_fall { 1.5 } else { 1.0 };
                if c.org > 0.2 && year - r.pressure.last_strike >= 4 && (dep > 0.12 || wage_fall) && self.rng.chance(p) {
                    let k = c.kind;
                    let leader = self.figure(i, k, Sub::Vanguard, year);
                    self.regions[i].pressure.last_strike = year;
                    self.regions[i].chunks.push(Chunk::Strike { stage: 0, started: year, leader });
                }
            }
        }
        // Advance chunks: each stage is re-checked against the sim and can fail.
        let chunks = std::mem::take(&mut self.regions[i].chunks);
        let mut keep = vec![];
        for ch in chunks {
            match ch {
                Chunk::Strike { stage: 0, started, leader } if started < year => {
                    keep.push(Chunk::Strike { stage: 1, started, leader });
                }
                Chunk::Strike { stage: 1, leader, .. } => {
                    self.resolve_strike(i, year, leader);
                }
                Chunk::UnionFounding { stage: 0, started, founders } if started < year => {
                    let r = &self.regions[i];
                    let org = r.exploited().map(|e| r.classes[e].org).unwrap_or(0.0);
                    let rep = r.repression();
                    if org > 0.22 && !self.rng.chance(rep * 0.6) {
                        keep.push(Chunk::UnionFounding { stage: 1, started, founders });
                    } else {
                        let ws: Vec<String> = founders.iter().map(|&f| self.figures[f].name.clone()).collect();
                        let text = format!(
                            "Year {}: Secret meetings in {} were broken up before a {} could be founded; {} went into hiding.",
                            year,
                            self.regions[i].name,
                            InstKind::Union.noun(self.regions[i].mode),
                            ws.join(" and ")
                        );
                        self.event(year, Some(i), EventKind::StrikeFizzled, text, founders);
                    }
                }
                Chunk::UnionFounding { stage: 1, founders, .. } => {
                    let p = &self.regions[i].pressure;
                    let r = &self.regions[i];
                    let (one, many) = if r.mode == Mode::Tributary { ("revolt", "revolts") } else { ("strike", "strikes") };
                    let who = r.exploited().map(|e| r.classes[e].kind.name()).unwrap_or("workers");
                    let cause = if p.broken_strikes > 0 {
                        let n = p.broken_strikes;
                        format!("after {} crushed {} taught the {} that no one wins alone", n, if n == 1 { one } else { many }, who)
                    } else {
                        format!("after {} {} showed the {} what they could win together", p.strikes_won, many, who)
                    };
                    self.found(i, InstKind::Union, year, founders, cause);
                }
                other => keep.push(other),
            }
        }
        self.regions[i].chunks.extend(keep);
    }

    fn resolve_strike(&mut self, i: usize, year: i32, leader: usize) {
        let r = &self.regions[i];
        let Some(e) = r.exploited() else { return };
        let org = r.classes[e].org;
        let tributary = r.mode == Mode::Tributary;
        let noun = if tributary { "revolt" } else { "strike" };
        if org < 0.17 {
            let text = format!(
                "Year {}: A {} called by {}, in {} came to nothing: too few would {}.",
                year,
                noun,
                self.who(leader),
                r.name,
                if tributary { "rise" } else { "walk out" }
            );
            self.event(year, Some(i), EventKind::StrikeFizzled, text, vec![leader]);
            return;
        }
        let union = r.inst(InstKind::Union);
        // a strike fund lets strikers hold out: the bonus is material, paid in subsistence
        let fund = (r.strike_fund / (r.pop * r.classes[e].share * 0.05).max(1.0)).min(1.0);
        let lab = r.rotors[1].x[1] + 0.2 * union + 0.1 * r.classes[e].clarity + 0.35 * fund;
        let opp = r.rotors[1].x[0] * 0.6 + r.rotors[1].x[2] * 1.1;
        let p_win = lab / (lab + opp).max(1e-6);
        let funded = r.strike_fund > 0.0;
        let rep = r.repression();
        let win = self.rng.chance(p_win);
        let who = self.who(leader);
        let name = self.regions[i].name.clone();
        if win {
            let r = &mut self.regions[i];
            r.pressure.strikes_won += 1;
            if tributary {
                r.tribute *= 0.85;
            } else {
                r.w = (r.w + 0.03).min(0.95);
            }
            let c = &mut r.classes[e];
            c.clarity += 0.12 * (1.0 - c.clarity);
            c.org = (c.org + 0.04).min(0.99);
            let gain = if tributary { "the tribute was cut" } else { "wages rose" };
            let backing = match (funded, tributary) {
                (true, true) => " Grain the organisers had set aside kept the rebels fed.",
                (true, false) => " A strike fund kept the strikers fed.",
                _ => "",
            };
            let text = format!("Year {}: In {}, {}, led a {} that won: {}.{}", year, name, who, noun, gain, backing);
            let kind = if tributary { EventKind::Revolt } else { EventKind::StrikeWon };
            self.event(year, Some(i), kind, text, vec![leader]);
        } else {
            let killed = self.rng.chance(0.15 + 0.5 * rep);
            let r = &mut self.regions[i];
            r.pressure.broken_strikes += 1;
            let c = &mut r.classes[e];
            c.org = (c.org - if union > 0.0 { 0.04 } else { 0.09 }).max(0.01);
            c.clarity += 0.06 * (1.0 - c.clarity);
            if tributary {
                r.pop *= 0.992;
            }
            let fate = if killed { "was killed" } else { "was jailed" };
            let text = if tributary {
                format!("Year {}: The lords of {} crushed a revolt led by {}. Villages burned, and the leader {}.", year, name, who, fate)
            } else {
                format!("Year {}: A strike in {} led by {}, was broken, and the leader {}.", year, name, who, fate)
            };
            if killed {
                self.figures[leader].died = Some(year);
            }
            let kind = if tributary { EventKind::Massacre } else { EventKind::StrikeBroken };
            self.event(year, Some(i), kind, text, vec![leader]);
        }
        if funded {
            self.regions[i].strike_fund *= 0.3;
        }
    }

    /// What a crisis in region `i` could turn into, and the weight of each outcome. The four
    /// readings of the region and `unrest0` are taken before a capitalist crash is applied.
    /// Returns the outcomes, their weights, and the unrest the outcome is judged at.
    #[allow(clippy::too_many_arguments)]
    fn crisis_outcomes(&self, i: usize, year: i32, vanguard: f64, reaction: f64, repression: f64, ruling_org: f64, unrest0: f64) -> (Vec<(Mode, f64, &'static str)>, Vec<f64>, f64) {
        let mode = self.regions[i].mode;
        let since = year - self.regions[i].mode_since;
        let unrest = unrest0;
        let r = &self.regions[i];
        let union = r.inst(InstKind::Union);
        let middle_org = r.by_role(Role::Middle).map(|c| r.classes[c].org * r.classes[c].share * 10.0).unwrap_or(0.0);
        // Bonapartism: owners hand power to the security apparatus only when labour threatens.
        // a crash that clears a deep pile of unsold goods is felt at once, and discredits the owners
        let crash = ((r.unrest - unrest).max(0.0) / 0.25).min(1.5);
        let unrest = r.unrest.max(unrest);
        // A vanguard does not make a revolution out of a quiet country. The clear and organised
        // can only lead a mood that is there: calm streets leave them a sect, angry ones an army.
        let mood = (0.25 + 1.5 * unrest).min(1.5);
        let threat = (vanguard * 2.0 * mood.min(1.0) + union * 0.3 + unrest * 0.5).min(1.0);
        let memory = if r.pressure.directorate_fell > 0 { ((year - r.pressure.directorate_fell) as f64 / 40.0).min(1.0) } else { 1.0 };
        let options: Vec<(Mode, f64, &str)> = match mode {
            Mode::Tributary => vec![
                (Mode::Capitalist, middle_org * 2.0 + (r.tools - 1.0).max(0.0) * 3.0 + r.capital_in.min(2.0) + r.trade.min(20.0) * 0.03, "the traders and workshop masters overthrew the lords"),
                (Mode::Communal, vanguard * 3.0 * mood, "the peasant leagues seized the land in common"),
                (Mode::Tributary, 0.6 + ruling_org * repression * 3.0, "the lords held on, and the tribute was renegotiated"),
                (Mode::Collapsed, if r.famine { 0.5 } else { 0.08 }, "order dissolved into hunger and gangs"),
            ],
            Mode::Capitalist => vec![
                // a calm population lets a crisis pass as a business matter; an angry one makes it a question of power
                (Mode::Capitalist, (4.0 + 2.0 * union + 6.0 * (1.0 - unrest * 1.5).max(0.0)) * (1.0 - 0.75 * crash).max(0.1), "the owners conceded reforms, and the debts were written down"),
                (Mode::Communal, vanguard * 4.0 * (0.4 + union) * (1.0 - repression * 0.7) * mood, "the workers' councils took the foundries and the pools"),
                (Mode::Directorate, (ruling_org * 0.6 + reaction * 3.0) * (0.4 + repression * 2.0) * threat * memory, "capital and the security contractors fused into a Directorate"),
                (Mode::Collapsed, 0.03, "the markets froze and the sprawl fell apart"),
            ],
            Mode::Directorate => vec![
                (Mode::Directorate, (1.0 + repression) * (0.5 + 1.2 * ruling_org), "its bureaus closed ranks"),
                (Mode::Communal, vanguard * 4.0 * (1.0 - repression * 0.5) * mood, "a general rising overthrew the Directorate and founded councils"),
                (Mode::Capitalist, (middle_org * 0.5 + 0.2 + (r.pressure.stagnant_years as f64 / 20.0).min(1.0) * (r.want_felt() * 2.5).min(1.0)) * (1.2 - threat).max(0.15), "the Directorate gave way to a liberal charter"),
                (Mode::Collapsed, 0.1, "the Directorate fell apart into warring bureaus"),
            ],
            Mode::Communal => {
                let cad = r.class(ClassKind::Cadre).map(|c| r.classes[c].org).unwrap_or(0.5);
                let com = r.class(ClassKind::Commoners).map(|c| r.classes[c].org).unwrap_or(0.5);
                vec![
                    (Mode::Communal, 0.6 + com * 1.5, "the councils renewed themselves"),
                    (Mode::Directorate, cad * (1.0 - com) * 3.0, "the cadre turned the councils into a Directorate"),
                    // a thin table and angry assemblies are the market reformers' whole argument
                    (Mode::Capitalist, reaction * 1.0 + (r.pressure.stagnant_years as f64 / 60.0).min(1.0) * r.want_felt() * 2.0 + r.want_felt() * unrest * 3.0, "market reformers dismantled the councils"),
                    (Mode::Collapsed, 0.04, "the commune broke apart"),
                ]
            }
            Mode::Collapsed => vec![
                (Mode::Tributary, 1.0, "a warlord imposed tribute on the ruins"),
                (Mode::Communal, vanguard * 3.0, "scavenger crews federated into a commune"),
                (Mode::Collapsed, 0.6, "the gangs kept fighting"),
            ],
        };
        // A new order consolidates: young regimes rarely fall to the next crisis.
        let settle = (since as f64 / 25.0).min(1.0);
        let weights: Vec<f64> = options.iter().map(|o| if o.0 == mode { o.1 / (1.0 + r.worn()) } else { o.1 * settle }).collect();
        (options, weights, unrest)
    }

    /// Shake the dice. A forecast runs on a copy of the game, and a copy with the same dice
    /// would be the future itself, not a forecast of it.
    pub fn reroll(&mut self, salt: u64) {
        self.rng = Rng::new(self.rng.next_u64() ^ salt.wrapping_mul(0x9E37_79B9_7F4A_7C15));
    }

    /// How close region `i` is to a crisis, what feeds it, and what a crisis would do: the
    /// same reckoning `crisis` makes, read without rolling the dice. `year` is the year that
    /// will be judged next.
    pub fn risk(&self, i: usize, year: i32) -> Risk {
        let r = &self.regions[i];
        let since = year - r.mode_since;
        let unrest = r.unrest;
        let repression = r.repression();
        let ruling_org = r.ruling().map(|c| r.classes[c].org).unwrap_or(0.3);
        let famine = if r.famine { 1.0 } else { 0.0 };
        let (feeds, chance, grace): (Vec<(&'static str, f64)>, f64, i32) = match r.mode {
            Mode::Tributary => {
                let ts = r.class(ClassKind::Traders).map(|c| r.classes[c].share * r.classes[c].income).unwrap_or(0.0)
                    / r.classes.iter().map(|c| c.share * c.income).sum::<f64>().max(1e-6);
                let t = (r.tools - 1.05).max(0.0) * 2.5 + ts * 2.0 + famine * 0.4 + unrest;
                let fy = r.pressure.famine_years.len() as f64;
                let p = 1.0 - (1.0 - if t > 1.2 { 0.04 } else { 0.0 }) * (1.0 - if fy >= 4.0 { 0.2 } else { 0.0 }) * (1.0 - if unrest > 0.6 { 0.15 } else { 0.0 });
                (
                    vec![
                        ("tools outgrowing the tribute", (r.tools - 1.05).max(0.0) * 2.5 / 1.2),
                        ("traders grown rich", ts * 2.0 / 1.2),
                        ("famine", (famine * 0.4 / 1.2).max(fy / 4.0)),
                        ("unrest", unrest / 0.6),
                    ],
                    p,
                    21 - since,
                )
            }
            Mode::Capitalist => {
                let pi = r.profit_share;
                let over = if r.w < 0.45 && r.v < 0.85 { 1.0 } else { r.pressure.overhang };
                // (the debt line reads the credit triangle: interest against the surplus above the floor)
                let feeds = vec![("debt", if crate::triangles::marx_accumulation() { r.tri.credit } else { r.d / 3.5 }), ("squeezed profit", ((0.1 - pi) / 0.1).clamp(0.0, 1.0)), ("unsold goods", over), ("anger in the streets", unrest / 0.65)];
                let met = r.d > 3.5 || pi < 0.0 || over >= 1.0 || unrest > 0.65;
                (feeds, if met { 1.0 } else { 0.0 }, (7 - (year - r.pressure.last_crisis)).max(6 - since))
            }
            Mode::Directorate => {
                let stuck = 0.25 * (r.pressure.stagnant_years as f64 / 25.0).min(1.0) * (r.want_felt() * 2.5).min(1.0);
                let t = unrest * 1.2 + (1.0 - repression) * 0.4 + famine * 0.3 + (1.0 - ruling_org) * 0.5 + stuck + r.worn();
                (
                    vec![
                        ("unrest", unrest * 1.2 / 0.75),
                        ("too few police and guards", (1.0 - repression) * 0.4 / 0.75),
                        ("famine", famine * 0.3 / 0.75),
                        ("officials who no longer work together", (1.0 - ruling_org) * 0.5 / 0.75),
                        ("no new tools being built while people go short", stuck / 0.75),
                        ("long years of want", r.worn() / 0.75),
                    ],
                    if t > 0.75 { 0.06 * (1.0 + r.worn()) } else { 0.0 },
                    6 - since,
                )
            }
            Mode::Communal => {
                let stuck = (r.pressure.stagnant_years as f64 / 15.0).min(2.0) * r.want_felt() * 1.5;
                let t = stuck + r.reaction() * 2.0 + unrest * 1.3 + r.caste() * 2.0;
                (
                    vec![
                        ("unmet needs with nothing being built to meet them", stuck),
                        ("people who want the market back", r.reaction() * 2.0),
                        ("anger in the assemblies", unrest * 1.3),
                        ("the cadre grown into a caste", r.caste() * 2.0),
                    ],
                    if t > 1.0 { 0.05 } else { 0.0 },
                    6 - since,
                )
            }
            Mode::Collapsed => (vec![("no order at all", since as f64 / 12.0)], if since > 12 { 0.12 } else { 0.0 }, 13 - since),
        };
        // the threshold kinds add up to their strain; capital's are separate triggers, so the nearest one counts
        let near = if matches!(r.mode, Mode::Capitalist | Mode::Tributary) { feeds.iter().map(|f| f.1).fold(0.0, f64::max) } else { feeds.iter().map(|f| f.1).sum() };
        let near = if r.mode == Mode::Tributary { near.max((feeds[0].1 + feeds[1].1 + if r.famine { 0.4 / 1.2 } else { 0.0 } + unrest / 1.2).min(1.0)) } else { near };
        let grace = grace.max(0);
        let settling = since < if r.mode == Mode::Tributary { 21 } else if r.mode == Mode::Collapsed { 13 } else { 6 };
        let (options, weights, _) = self.crisis_outcomes(i, year, r.vanguard(), r.reaction(), repression, ruling_org, unrest);
        let total: f64 = weights.iter().sum::<f64>().max(1e-9);
        let stay: f64 = options.iter().zip(&weights).filter(|(o, _)| o.0 == r.mode).map(|(_, w)| *w).sum();
        let to = options.iter().zip(&weights).filter(|(o, _)| o.0 != r.mode).max_by(|a, b| a.1.partial_cmp(b.1).unwrap()).map(|(o, _)| o.0).unwrap_or(r.mode);
        // switched orders: the triangles decide whether a crisis comes (triangles.rs)
        let chance = if crate::triangles::switched(r.mode) { if r.tri.crisis { 1.0 } else { 0.0 } } else { chance };
        // What the page is shown must be what decides. For a switched order that is no longer the
        // strain feeds above but how near each of its antagonisms stands to its limit (1 is the
        // limit; it breaks after standing there `HOLD_YEARS`), so those are the feeds it reads.
        let (near, feeds) = if crate::triangles::switched(r.mode) {
            let feeds: Vec<(&'static str, f64)> = (0..5).filter(|&k| crate::triangles::ANTAGONISTIC[k]).map(|k| (antagonism_words(r.mode, k), r.tri.tension[k])).collect();
            (feeds.iter().map(|f| f.1).fold(0.0, f64::max), feeds)
        } else {
            (near, feeds)
        };
        let ahead = (crate::triangles::switched(r.mode) && r.mode == Mode::Capitalist && r.tri.outlook[2] >= 1.0 && r.tri.tension[2] < 1.0).then(|| antagonism_words(r.mode, 2));
        // Under switched lords the weights above do not decide how a crisis ends: the balance of
        // class power does (`lords_end`). The page is shown that, not the old odds.
        let (fall, to, lords) = if r.mode == Mode::Tributary && crate::triangles::switched(r.mode) {
            let (b, end) = self.lords_end(i, year);
            match end {
                Some(Some(m)) => (1.0, m, Some((b, 3, r.tri.bound))),
                Some(None) => (1.0, to, Some((b, 4, r.tri.bound))),
                None => (0.0, r.mode, Some((b, if b < crate::triangles::LORDS_TIGHTEN { 1 } else { 2 }, r.tri.bound))),
            }
        } else {
            (1.0 - stay / total, to, None)
        };
        // Under switched councils the balance between the assemblies and their rivals decides
        // (`councils_end`), the same rule `crisis` applies.
        let (fall, to, councils) = if r.mode == Mode::Communal && crate::triangles::switched(r.mode) {
            let (a, c, m, end) = self.councils_parts(i, year);
            let recall = r.caste() > 0.05 && c.max(m) / a.max(0.05) < 0.5;
            match end {
                Some(e) => (1.0, e, Some((a, c, m, if e == Mode::Directorate { 2 } else { 3 }))),
                None => (0.0, r.mode, Some((a, c, m, if recall { 1 } else { 0 }))),
            }
        } else {
            (fall, to, None)
        };
        Risk { near: near.min(1.5), chance: if grace > 0 { 0.0 } else { chance * self.exposed(i) }, fall, to, grace, settling, feeds, ahead, lords, councils }
    }

    /// How a lords' crisis would end in region `i` as things stand (the engine design
    /// thread's rule, after Brenner: see `triangles::lords_balance`). Returns the balance of
    /// class power and: None where the order stands (the lords tighten below
    /// `LORDS_TIGHTEN`, give ground above it), Some(None) where it gives way to whatever the
    /// villages and towns can make of it, Some(Some(mode)) where the road is set.
    pub fn lords_end(&self, i: usize, year: i32) -> (f64, Option<Option<Mode>>) {
        let b = crate::triangles::lords_balance(&self.regions[i], year);
        // the fettered forces stand at their limit, carried by the towns (whichever layer broke)
        let through_forces = self.regions[i].tri.at_limit[1] >= crate::triangles::HOLD_YEARS;
        // The order gives way only where the villages outweigh the lords and also cannot bear
        // what is taken (the surplus layer at its limit) or the crisis condenses: lords who
        // have merely lost their unity over content villages give ground instead (Lenin's
        // two conditions: the upper classes cannot, the lower classes will not).
        // Over-extraction has its own end (the crisis of the fourteenth century: Bois,
        // Brenner): where the lords would tighten but the harvest itself is failing, there
        // is nothing left to wring out, and the order gives way whatever the balance.
        let exhausted = b < crate::triangles::LORDS_TIGHTEN && self.regions[i].tri.tension[0] >= 1.0;
        let end = if (b >= crate::triangles::LORDS_GIVE_WAY && (self.regions[i].tri.revolution || self.regions[i].tri.tension[2] >= 1.0)) || exhausted {
            Some(None)
        } else if b >= crate::triangles::LORDS_TIGHTEN && (through_forces || (crate::enclosure::on() && self.regions[i].enclosed >= crate::enclosure::LANDLORD_ROAD)) {
            // (and where the land is already enclosed, the lords who give ground turn landlords
            // instead: Brenner's English road, item 439)
            Some(Some(Mode::Capitalist))
        } else {
            None
        };
        (b, end)
    }

    /// How a crisis of the councils ends, once the councils' crises come from the triangles
    /// (`STRATA_TRIANGLES` names `councils`). Raven's line (2026-11-29): what troubles a
    /// commune is scarcity first, then the cadre becoming a caste, then encirclement; and the
    /// theory, Marx and Engels first, then Lenin and Mao, then Stalin and Trotsky, with world
    /// conditions picking. The producers hold the order: the commoners' organisation, as far
    /// as they see clearly. Against them stand two forces. One is the market's return: those
    /// who want it back, stronger with every hostile realm on the borders (Lenin on the NEP,
    /// Mao on capitalist roaders). The other is the cadre grown into a caste (Trotsky,
    /// The Revolution Betrayed). Either wins only where it outweighs the assemblies and the
    /// commune is in want or the crisis condenses: "the basis of bureaucratic command is the
    /// poverty of society". A caste can also win under siege (war communism). Returns the
    /// stronger threat against the producers, and None (the councils hold), Some(Capitalist)
    /// or Some(Directorate).
    pub fn councils_end(&self, i: usize, year: i32) -> (f64, Option<Mode>) {
        let (a, c, m, end) = self.councils_parts(i, year);
        (c.max(m) / a.max(0.05), end)
    }
    /// The parts of `councils_end`: the assemblies', the caste's and the market's weight, and
    /// the ending.
    pub fn councils_parts(&self, i: usize, _year: i32) -> (f64, f64, f64, Option<Mode>) {
        let r = &self.regions[i];
        // The siege's two works on the councils (Engels, Origin ch. 9: the public power is "special
        // bodies of armed men"; Lenin, State and Revolution ch. 1). What the arms levy raises is a
        // standing army, a body apart from the producers that the cadre commands, so it counts
        // with the caste; and the producers under arms are out of the assemblies, so the
        // assemblies thin by them. Both act on what the levy takes, never on a mood.
        // Only while the realm is at war: in peace a commune's arms are the armed people, not a
        // standing army ("the suppression of the standing army, and the substitution for it of
        // the armed people", Marx, The Civil War in France). Measured 2026-12-02: read in peace
        // too, nearly every unplayed commune under the ring turned Directorate within years and
        // the Directorate held 70% of the late map. `STRATA_ARMY=off` reads the councils without them.
        let (ka, kp) = if std::env::var("STRATA_ARMY").map(|v| v == "off").unwrap_or(false) { (0.0, 0.0) } else { (ARMY_CASTE, MOBILISED) };
        let at_war = self.wars_on.iter().any(|w| w.a.contains(&r.polity) || w.b.contains(&r.polity));
        let (ka, kp) = if at_war { (ka, kp) } else { (0.0, 0.0) };
        let under_arms = r.arms / ARMS_LEVY;
        let producers = r.class(ClassKind::Commoners).map(|c| r.classes[c].org * r.classes[c].clarity).unwrap_or(0.1) * (1.0 - kp * under_arms) / (1.0 + r.worn());
        // (a table bare for a generation is the market's whole argument, where no caste has grown
        // to be blamed for it as much as where one has)
        let market = (r.reaction() + r.turned_by_want()) * (1.0 + r.siege);
        let cadre = r.class(ClassKind::Cadre).map(|c| r.classes[c].org).unwrap_or(0.0);
        let caste = cadre * ((r.caste() + ka * r.arms) / 0.25).min(1.0);
        let b = market.max(caste) / producers.max(0.05);
        let want = r.tri.tension[2] >= 1.0 || r.tri.revolution;
        let end = if b < 1.0 {
            None
        } else if caste >= market && (want || r.siege >= 0.5) {
            // (a caste rules where there is want to administer or a siege to command: success
            // makes the councils safe from it only until the owning orders close in, item 325)
            Some(Mode::Directorate)
        } else if market > caste && want {
            Some(Mode::Capitalist)
        } else {
            None
        };
        (producers, caste, market, end)
    }

    fn crisis(&mut self, i: usize, year: i32) {
        let r = &self.regions[i];
        let mode = r.mode;
        // track falling profits and stagnation
        let pi = r.profit_share;
        let prev_pi = r.rotors[0].ema[0];
        let _ = prev_pi;
        if matches!(mode, Mode::Capitalist | Mode::Directorate) {
            let falling = r.rotors[0].x[0] > r.rotors[0].ema[0] + 0.005; // wage share rising = profit share falling
            if falling {
                self.regions[i].pressure.profit_falls += 1;
            } else {
                self.regions[i].pressure.profit_falls = self.regions[i].pressure.profit_falls.saturating_sub(1);
            }
        }
        let r = &self.regions[i];
        let growth = r.tools / r.tools_prev.max(1e-6) - 1.0;
        if growth < 0.003 {
            self.regions[i].pressure.stagnant_years += 1;
        } else {
            self.regions[i].pressure.stagnant_years = 0;
        }
        let r = &self.regions[i];
        let since = year - r.mode_since;
        if since < 6 {
            return;
        }
        let vanguard = r.vanguard();
        let reaction = r.reaction();
        let repression = r.repression();
        let ruling_org = r.ruling().map(|c| r.classes[c].org).unwrap_or(0.3);
        let unrest = r.unrest;
        let tension;
        let (crisis, label): (bool, String) = match mode {
            Mode::Tributary => {
                let ts = r.class(ClassKind::Traders).map(|c| r.classes[c].share * r.classes[c].income).unwrap_or(0.0)
                    / r.classes.iter().map(|c| c.share * c.income).sum::<f64>().max(1e-6);
                let t = (r.tools - 1.05).max(0.0) * 2.5 + ts * 2.0 + if r.famine { 0.4 } else { 0.0 } + unrest;
                tension = t;
                let c = since > 20 && ((t > 1.2 && self.rng.chance(0.04)) || (r.pressure.famine_years.len() >= 4 && self.rng.chance(0.2)) || (unrest > 0.6 && self.rng.chance(0.15)));
                (c, "The old tribute could no longer hold".to_string())
            }
            Mode::Capitalist => {
                let debt = r.d > 3.5;
                let squeeze = pi < 0.0;
                let over = (r.w < 0.45 && r.v < 0.85) || r.pressure.overhang >= 1.0;
                tension = (r.d / 2.5).max((0.1 - pi).max(0.0) * 8.0);
                // the cycle needs time to rebuild before it can break again
                // a crisis can also come from below: anger past bearing is a crisis of rule,
                // whatever the books say
                let revolt = unrest > 0.65;
                if (debt || squeeze || over || revolt) && year - r.pressure.last_crisis >= 7 {
                    let kind = if debt { "debt" } else if squeeze { "profit-squeeze" } else if over { "overproduction" } else { "" };
                    if kind.is_empty() { (true, "A wave of strikes and riots shook the order".to_string()) } else { (true, format!("A {} crisis struck", kind)) }
                } else {
                    (false, String::new())
                }
            }
            Mode::Directorate => {
                // No clock runs against a Directorate. What undoes it is anger it cannot hold down,
                // bureaus that no longer pull together, and plant that has stopped growing.
                let t = unrest * 1.2 + (1.0 - repression) * 0.4 + if r.famine { 0.3 } else { 0.0 } + (1.0 - ruling_org) * 0.5 + 0.25 * (r.pressure.stagnant_years as f64 / 25.0).min(1.0) * (r.want_felt() * 2.5).min(1.0) + r.worn();
                tension = t;
                let worn = r.worn();
                (t > 0.75 && self.rng.chance(0.06 * (1.0 + worn)), "The Directorate's grip slipped".to_string())
            }
            Mode::Communal => {
                // the councils' own troubles: stagnation, those who want the market back, anger in
                // the assemblies, and a cadre that has grown into a caste
                let caste = r.caste();
                // (plant that has stopped growing is no trouble to people who have enough: a commune
                // can rest. It is trouble where needs go unmet and nothing is being built to meet them.)
                let stuck = (r.pressure.stagnant_years as f64 / 15.0).min(2.0) * r.want_felt() * 1.5;
                let t = stuck + reaction * 2.0 + unrest * 1.3 + caste * 2.0;
                tension = t;
                (t > 1.0 && self.rng.chance(0.05), "The commune stagnated and quarrelled".to_string())
            }
            Mode::Collapsed => {
                tension = since as f64 / 20.0;
                (since > 12 && self.rng.chance(0.12), "New powers rose from the wreckage".to_string())
            }
        };
        // Switched orders: the triangles decide (triangles.rs). The dice above were still thrown,
        // and what they said is set aside. Capital keeps its seven years to rebuild.
        let (crisis, label) = if crate::triangles::switched(mode) {
            let r = &self.regions[i];
            // a layer that stays at its limit breaks the order again every seven years, not every year
            let due = |k: usize| (r.tri.at_limit[k] - crate::triangles::HOLD_YEARS) % 7 == 0;
            let rebuilt = mode != Mode::Capitalist || year - r.pressure.last_crisis >= 7;
            match crate::triangles::breaking(&r.tri) {
                Some(k) if rebuilt && (mode == Mode::Capitalist || due(k)) => (true, crate::triangles::crisis_label(mode, k).to_string()),
                _ => (false, String::new()),
            }
        } else {
            (crisis, label)
        };
        self.regions[i].tension = tension;
        if mode == Mode::Communal && self.regions[i].caste() > 0.1 && year - self.regions[i].pressure.last_quarrel >= 20 && self.rng.chance(0.15 * self.exposed(i)) {
            self.regions[i].pressure.last_quarrel = year;
            let text = format!("Year {}: The assemblies of {} charged their cadre with living as a caste apart: its own shops, its own flats, its children in its offices.", year, self.regions[i].name);
            self.event(year, Some(i), EventKind::Crisis, text, vec![]);
        }
        // a new hand on the seat: what would break in its realm this year is let through by
        // her exposure (`player::WHEEL_YEARS`), and otherwise waits
        if !crisis || !self.let_through(i) {
            return;
        }
        // a programme that eases crises: a share of what would land on the player's realm
        // passes it by (item 821). No dice are thrown anywhere else.
        // (It is spent all the same: the years an order has to rebuild are counted from it, or
        // the crisis that passed by this year would only land the next.)
        if self.ruled(i) && self.eased(crate::programme::Ease::Crisis) && !self.rng.chance(crate::balance::sheet().prog_crisis) {
            self.regions[i].pressure.last_crisis = year;
            return;
        }
        let mut plain: Option<String> = None;
        // Capitalist crisis effects happen whatever the political outcome.
        if mode == Mode::Capitalist {
            let r = &mut self.regions[i];
            r.crash(year);
            plain = Some(format!(
                "Year {}: {} in {}. {}% were thrown out of work.",
                year,
                label,
                r.name,
                ((1.0 - r.v) * 100.0).round()
            ));
        }
        // Switched orders: a crisis puts the order itself in question only where it condenses,
        // class power at its limit together with a base layer and the ruled ready to make it
        // theirs (Triangles::revolution; Althusser's overdetermination, Lenin's "the lower
        // classes do not want and the upper classes cannot"). Otherwise it is a slump: its
        // material effects above stand, and the order rides it out.
        // Under the lords the balance of class power decides how the crisis ends (Brenner,
        // Raven's choice of 2026-12-01; `triangles::lords_balance` says how). `lords_end` is
        // None where the order stands, Some(None) where it gives way to whatever the villages
        // and towns can make of it, Some(Some(mode)) where the road is set.
        let lords_end: Option<Option<Mode>> = if mode == Mode::Tributary && crate::triangles::switched(mode) {
            // (the decision itself is `lords_end`, so that the page's rupture risk reads the same rule)
            let (b, end) = self.lords_end(i, year);
            if end.is_some() {
                end
            } else {
                let r = &mut self.regions[i];
                r.pressure.last_crisis = year;
                let text = if b < crate::triangles::LORDS_TIGHTEN {
                    r.tribute = (r.tribute * 1.08).min(0.3);
                    // the villages' leagues are broken up and their leaders hanged, and bound
                    // villages let their plant run down: a lord's grip is paid for in tools
                    if let Some(e) = r.exploited() {
                        r.classes[e].org *= 0.75;
                    }
                    r.tri.bound = (r.tri.bound + 0.25).min(1.0);
                    r.tools *= 0.95;
                    format!("Year {}: {} in {}, and the lords tightened their grip: the villages were bound closer and the tribute raised.", year, label, r.name)
                } else {
                    r.tribute *= 0.85;
                    r.tri.bound *= 0.5;
                    format!("Year {}: {} in {}, and the lords gave ground: the tribute was lowered.", year, label, r.name)
                };
                self.event(year, Some(i), EventKind::Crisis, text, vec![]);
                return;
            }
        } else {
            None
        };
        // Under the councils the balance between the assemblies and their two rivals decides
        // (`councils_end`). Where the assemblies hold, the crisis is met in the open: a caste
        // is recalled, or the reformers are answered, and the councils stand.
        let councils_to: Option<Mode> = if mode == Mode::Communal && crate::triangles::switched(mode) {
            let (b, end) = self.councils_end(i, year);
            if end.is_none() {
                let r = &mut self.regions[i];
                r.pressure.last_crisis = year;
                // only assemblies with twice the caste's weight can recall it
                let recall = r.caste() > 0.05 && b < 0.5;
                if recall {
                    if let Some(c) = r.class(ClassKind::Cadre) {
                        r.classes[c].org *= 0.85;
                    }
                }
                let how = if recall { "the assemblies recalled their cadre" } else { "the assemblies argued it out, and the councils held" };
                let text = format!("Year {}: {} in {}, but {}.", year, label, r.name, how);
                self.event(year, Some(i), EventKind::Crisis, text, vec![]);
                return;
            }
            end
        } else {
            None
        };
        if crate::triangles::switched(mode) && crate::triangles::slumps_only() && !self.regions[i].tri.revolution {
            let text = plain.unwrap_or_else(|| format!("Year {}: {} in {}, and the order rode it out.", year, label, self.regions[i].name));
            self.event(year, Some(i), EventKind::Crisis, text, vec![]);
            return;
        }
        // Weighted, contingent outcomes: the theory grounds causes, never endings.
        let (options, weights, unrest) = self.crisis_outcomes(i, year, vanguard, reaction, repression, ruling_org, unrest);
        let weights: Vec<f64> = match lords_end {
            Some(None) => options.iter().zip(&weights).map(|(o, w)| if o.0 == mode { 0.0 } else { *w }).collect(),
            Some(Some(to)) => options.iter().map(|o| if o.0 == to { 1.0 } else { 0.0 }).collect(),
            None => match councils_to {
                Some(to) => options.iter().map(|o| if o.0 == to { 1.0 } else { 0.0 }).collect(),
                None => weights,
            },
        };
        let pick = self.rng.weighted(&weights);
        let (new_mode, _, how) = options[pick];
        if new_mode == mode {
            if let Some(text) = plain {
                self.event(year, Some(i), EventKind::Crisis, text, vec![]);
            } else if mode != Mode::Collapsed {
                let text = format!("Year {}: {} in {}, but {}.", year, label, self.regions[i].name, how);
                self.event(year, Some(i), EventKind::Crisis, text, vec![]);
            }
            if mode == Mode::Tributary {
                self.regions[i].tribute *= 0.92;
            }
            // owners who keep power through an angry crisis keep it by giving ground: reform is
            // what holding on costs them, and it is felt in the wage packet
            if mode == Mode::Capitalist && unrest > 0.5 {
                let r = &mut self.regions[i];
                r.w = (r.w + 0.08 * unrest).min(0.8);
                r.sway(-0.1);
            }
            return;
        }
        // A province does not simply walk out of a realm. Where a capital still holds the
        // polity, a break in a province is a rising, and the realm answers it: the player by
        // choice, everyone else by how firmly their rulers sit.
        let pol = self.regions[i].polity;
        let capital = self.capital_of(pol);
        // (A province that comes round to the order its capital already has is not rising: it is joining.)
        if capital != i && new_mode != Mode::Collapsed && new_mode != self.regions[capital].mode {
            if year < self.regions[i].pressure.quelled_until {
                return;
            }
            let (label, how) = (label.clone(), how.to_string());
            if self.player_polity() == Some(pol) && self.seat.as_ref().map(|s| s.pending.is_none()).unwrap_or(false) {
                self.raise_rising(i, new_mode, label, how, year);
                return;
            }
            if self.rng.chance(self.hold(pol, i)) {
                let r = &mut self.regions[i];
                r.pressure.quelled_until = year + 3;
                r.sway(0.05);
                if let Some(e) = r.exploited() {
                    r.classes[e].org *= 0.85;
                }
                let text = format!("Year {}: {} in {}. The province rose to break from the {}, and the rising was put down.", year, label, self.regions[i].name, self.polities[pol].name);
                self.event(year, Some(i), EventKind::Crisis, text, vec![]);
                return;
            }
        }
        // (820) The order of the seat itself: the fall waits a year on the ruler's last act.
        if crate::balance::sheet().reign_arc >= 1.0 && capital == i && self.player_polity() == Some(pol) && self.seat.as_ref().map(|s| s.region == i && !s.over).unwrap_or(false) {
            if year < self.regions[i].pressure.quelled_until {
                // an order that was fought for and held is not put in question again so soon
                let text = format!("Year {}: {} in {}, and the order, lately fought for, held.", year, label, self.regions[i].name);
                self.event(year, Some(i), EventKind::Crisis, text, vec![]);
                return;
            }
            if self.raise_last_act(i, new_mode, label.clone(), how.to_string(), year) {
                return;
            }
        }
        self.transition(i, new_mode, &label, how, year);
    }

    /// Keep every realm's books straight at the year's end: a realm with no region left is dead,
    /// a realm that lost its capital has a new one, each is called by the order its capital lives
    /// under, and no two living realms share a name.
    pub(crate) fn tidy_polities(&mut self) {
        let n = self.polities.len();
        let mut held = vec![0usize; n];
        for r in &self.regions {
            held[r.polity] += 1;
        }
        let me = self.player_polity();
        let seat = self.seat.as_ref().map(|s| s.region);
        let mut taken: std::collections::BTreeSet<String> = std::collections::BTreeSet::new();
        for p in 0..n {
            self.polities[p].alive = held[p] > 0;
            if held[p] == 0 {
                continue;
            }
            let cap = if me == Some(p) { seat.unwrap_or(self.capital_of(p)) } else { self.capital_of(p) };
            self.polities[p].capital_region = cap;
            let word = self.regions[cap].mode.polity_word();
            let mut name = format!("{} {}", word, self.polities[p].word);
            if taken.contains(&name) {
                // Two realms of one order with one word: the later takes its capital's full name
                // for good, or failing that the name of another region it holds, or "New" before its own.
                let mut tries: Vec<String> = vec![self.regions[cap].name.clone()];
                tries.extend(self.regions.iter().filter(|r| r.polity == p && r.id != cap).map(|r| r.name.clone()));
                tries.push(format!("New {}", self.polities[p].word));
                tries.push(format!("New {}", self.regions[cap].name));
                if let Some(w) = tries.into_iter().find(|w| !taken.contains(&format!("{} {}", word, w))) {
                    self.polities[p].word = w;
                    name = format!("{} {}", word, self.polities[p].word);
                }
            }
            taken.insert(name.clone());
            self.polities[p].name = name;
        }
    }

    /// The seat of a polity's power: its capital while it still holds it, else its largest region.
    pub fn capital_of(&self, pol: usize) -> usize {
        let c = self.polities[pol].capital_region;
        if self.regions[c].polity == pol {
            return c;
        }
        (0..self.regions.len()).filter(|&j| self.regions[j].polity == pol).max_by(|&a, &b| self.regions[a].pop.partial_cmp(&self.regions[b].pop).unwrap()).unwrap_or(c)
    }

    /// The odds that a realm puts down a rising in province `i`: rulers who pull together and
    /// can pay for soldiers hold their provinces; a capital in uproar cannot spare them. Every
    /// further province stretches the same soldiers thinner, and people of another speech
    /// than the capital's are harder to hold, as is a province whose offices belong to another
    /// class than the rulers' (`tiers.rs`).
    pub fn hold(&self, pol: usize, i: usize) -> f64 {
        let cap = self.capital_of(pol);
        let c = &self.regions[cap];
        let org = c.ruling().map(|k| c.classes[k].org).unwrap_or(0.3);
        let provinces = self.regions.iter().filter(|r| r.polity == pol).count() as f64;
        let foreign = if self.world.regions[i].culture != self.world.regions[cap].culture { 0.15 } else { 0.0 };
        // and a province at white heat is past putting down
        let heat = 0.6 * (self.regions[i].unrest - 0.6).max(0.0);
        (0.15 + 0.45 * org + 0.3 * c.repression() - 0.3 * c.unrest - 0.03 * (provinces - 2.0).max(0.0) - foreign - heat + self.holders_hold(i)).clamp(0.05, 0.8)
    }

    /// Region `i` passes to a new ruling order. A province breaks away with it; a capital carries
    /// with it the provinces where the same contradiction was ripe, and the rest hold out.
    pub(crate) fn transition(&mut self, i: usize, new_mode: Mode, label: &str, how: &str, year: i32) {
        let mode = self.regions[i].mode;
        // Cast: who led it, drawn from the sub-class cells that made it happen.
        let r = &self.regions[i];
        let ex_kind = r.exploited().map(|e| r.classes[e].kind).unwrap_or(ClassKind::Unwaged);
        let lead = match new_mode {
            Mode::Communal => self.figure(i, ex_kind, Sub::Vanguard, year),
            Mode::Directorate => {
                let k = r.ruling().map(|c| r.classes[c].kind).unwrap_or(ClassKind::Capital);
                self.figure(i, k, Sub::Reaction, year)
            }
            Mode::Capitalist => {
                let k = r.by_role(Role::Middle).map(|c| r.classes[c].kind).unwrap_or(ClassKind::Capital);
                self.figure(i, k, Sub::Vanguard, year)
            }
            Mode::Tributary | Mode::Collapsed => self.figure(i, ClassKind::Lords, Sub::Reaction, year),
        };
        let old_name = mode.name();
        if mode == Mode::Directorate {
            self.regions[i].pressure.directorate_fell = year;
        }
        let pol = self.regions[i].polity;
        let was_capital = self.capital_of(pol) == i;
        let strain = self.regions[i].tension.max(0.1);
        self.set_mode(i, new_mode, year);
        if new_mode == Mode::Communal {
            let cause = "to hold the means of production in common".to_string();
            self.found(i, InstKind::Council, year, vec![lead], cause);
        }
        let text = format!(
            "Year {}: {} in {}, and {}. Led by {}, the region passed from {} to {} relations.",
            year,
            label,
            self.regions[i].name,
            how,
            self.who(lead),
            old_name,
            new_mode.name()
        );
        self.event(year, Some(i), EventKind::Transition, text, vec![lead]);
        let others: Vec<usize> = (0..self.regions.len()).filter(|&j| j != i && self.regions[j].polity == pol).collect();
        // a realm keeps its own word through a change of order; a province that leaves takes its region's
        let name = if was_capital && new_mode != Mode::Collapsed { format!("{} {}", new_mode.polity_word(), self.polities[pol].word) } else { format!("{} {}", new_mode.polity_word(), self.regions[i].short) };
        if others.is_empty() {
            if new_mode == Mode::Collapsed {
                self.polities[pol].word = self.regions[i].short.clone();
            }
            self.polities[pol].name = name;
            return;
        }
        if !was_capital && new_mode == self.regions[self.capital_of(pol)].mode {
            // a province that takes up the order its capital already has stays, and is now ruled like the rest
            let text = format!("Year {}: {} took up the order of the {} and was joined to it in full.", year, self.regions[i].name, self.polities[pol].name);
            self.event(year, Some(i), EventKind::Transition, text, vec![lead]);
            return;
        }
        if !was_capital || new_mode == Mode::Collapsed {
            // A province that goes its own way, or a capital that falls apart, leaves the realm.
            let takes = self.charter_purse(i);
            self.polities.push(Polity { name: name.clone(), word: self.regions[i].short.clone(), founded: year, capital_region: i, alive: true, purse: crate::rulers::Purse::founded() });
            let old = self.polities[pol].name.clone();
            self.regions[i].polity = self.polities.len() - 1;
            if was_capital {
                self.polities[pol].capital_region = self.capital_of(pol);
            }
            let text = format!("Year {}: {} broke away from the {} and became the {}.", year, self.regions[i].name, old, name);
            self.event(year, Some(i), EventKind::Secession, text, vec![lead]);
            // (a chartered province has its own chest and its own guard, and they go with it)
            if let Some(purse) = takes {
                self.charters[i] = None;
                let p = self.regions[i].polity;
                self.polities[p].purse.treasury += purse;
                if !self.regions[i].has(InstKind::Militia) {
                    self.found_public(i, InstKind::Militia, year, "out of the province's own guard".into());
                }
                self.chunk_apply(i, None, &[crate::scriptlets::Effect { var: "militia".into(), delta: crate::tiers::CHARTER_GUARD }]);
            }
            return;
        }
        // The capital has gone over, and the realm goes with it where it can. A province under
        // the old order follows if the same strain was ripe there (more readily among people of
        // the capital's own speech); the others hold out for the old order as a realm of their own.
        let old = self.polities[pol].name.clone();
        self.polities[pol].name = name.clone();
        let culture = self.world.regions[i].culture;
        let (mut came, mut held): (Vec<usize>, Vec<usize>) = (vec![], vec![]);
        for j in others {
            if self.regions[j].mode != mode {
                continue;
            }
            let ripe = (self.regions[j].tension / strain).min(1.0);
            let kin = if self.world.regions[j].culture == culture { 0.2 } else { 0.0 };
            if self.rng.chance((0.2 + 0.6 * ripe + kin).min(0.95)) { came.push(j) } else { held.push(j) }
        }
        for &j in &came {
            self.set_mode(j, new_mode, year);
            if new_mode == Mode::Communal {
                self.found(j, InstKind::Council, year, vec![lead], "to hold the means of production in common".to_string());
            }
        }
        let list = |v: &[usize], rs: &[Region]| v.iter().map(|&j| rs[j].name.clone()).collect::<Vec<_>>().join(", ");
        let mut text = format!("Year {}: The {} became the {}.", year, old, name);
        if !came.is_empty() {
            text.push_str(&format!(" {} went over with the capital.", list(&came, &self.regions)));
        }
        if !held.is_empty() {
            let seat = *held.iter().max_by(|&&a, &&b| self.regions[a].pop.partial_cmp(&self.regions[b].pop).unwrap()).unwrap();
            let rump = format!("{} {}", mode.polity_word(), self.regions[seat].short);
            self.polities.push(Polity { name: rump.clone(), word: self.regions[seat].short.clone(), founded: year, capital_region: seat, alive: true, purse: crate::rulers::Purse::founded() });
            let q = self.polities.len() - 1;
            for &j in &held {
                self.regions[j].polity = q;
            }
            text.push_str(&format!(" {} held out for the old order as the {}.", list(&held, &self.regions), rump));
            self.event(year, Some(seat), EventKind::Secession, text, vec![lead]);
        } else if !came.is_empty() {
            self.event(year, Some(i), EventKind::Transition, text, vec![lead]);
        }
    }

    pub(crate) fn links(&self, i: usize) -> Vec<(usize, bool)> {
        self.links_of[i].clone()
    }

    fn trade_and_capital(&mut self, year: i32) {
        let n = self.regions.len();
        let mut trade = vec![0.0; n];
        for a in 0..n {
            for (b, sea) in self.links(a) {
                if b <= a {
                    continue;
                }
                let (ra, rb) = (&self.regions[a], &self.regions[b]);
                if ra.mode == Mode::Collapsed || rb.mode == Mode::Collapsed {
                    continue;
                }
                let vol = 0.012 * ra.output.min(rb.output).sqrt() * if sea { 1.5 } else { 1.0 };
                trade[a] += vol;
                trade[b] += vol;
            }
        }
        for (r, t) in self.regions.iter_mut().zip(trade) {
            r.trade = t;
        }
        // Capital export: where profit at home falls below what cheap labour and salvage promise abroad.
        // (Before 0.65: retired by the engine's export of capital, item 40; `STRATA_EXPORT=old` keeps it.)
        let mut flows = vec![];
        for a in (0..n).filter(|_| !crate::triangles::export_on()) {
            let ra = &self.regions[a];
            if !matches!(ra.mode, Mode::Capitalist | Mode::Directorate) || ra.profit_rate <= -1.0 {
                continue;
            }
            let mut best = None;
            let mut best_r = ra.profit_rate + 0.015;
            for (b, _) in self.links(a) {
                let rb = &self.regions[b];
                let rr = match rb.mode {
                    Mode::Tributary => 0.04 + 0.05 * rb.salvage + 0.03 * rb.minerals + 0.03 * (1.2 - rb.classes.iter().map(|c| c.share * c.income).sum::<f64>()).max(0.0),
                    Mode::Capitalist => rb.profit_rate,
                    Mode::Collapsed => 0.03 * rb.salvage,
                    _ => -1.0,
                };
                if rr > best_r {
                    best_r = rr;
                    best = Some(b);
                }
            }
            if let Some(b) = best {
                let gap = best_r - ra.profit_rate;
                let f = (0.02 * ra.tools * ra.pop * gap * 10.0).min(0.05 * ra.tools * ra.pop);
                flows.push((a, b, f));
            }
        }
        for (a, b, f) in flows {
            {
                let ra = &mut self.regions[a];
                ra.tools -= 0.3 * f / ra.pop.max(1.0);
                ra.superprofit += 0.25 * f;
                // a slice of superprofit reaches the home workers: the labour aristocracy
                ra.w = (ra.w + 0.002).min(0.95);
                if let Some(e) = ra.exploited() {
                    ra.classes[e].clarity = (ra.classes[e].clarity - 0.004).max(0.01);
                }
            }
            {
                let rb = &mut self.regions[b];
                rb.capital_in += f;
                if let Some(t) = rb.by_role(Role::Middle) {
                    rb.classes[t].org = (rb.classes[t].org + 0.01).min(0.99);
                }
            }
            // log only a new venture: no flow on this route for 20 years
            let last = self.exports.insert((a, b), year);
            let src = self.exports.get(&(a, usize::MAX)).cloned();
            if last.map(|y| year - y > 20).unwrap_or(true) && src.map(|y| year - y >= 25).unwrap_or(true) {
                self.exports.insert((a, usize::MAX), year);
                let ka = if self.regions[a].mode == Mode::Directorate { ClassKind::Cadre } else { ClassKind::Capital };
                let f1 = self.figure(a, ka, Sub::Vanguard, year);
                let text = format!(
                    "Year {}: With profits thin at home, capital from {} poured into {}, chasing cheaper labour and salvage. {}, led the venture.",
                    year,
                    self.regions[a].name,
                    self.regions[b].name,
                    self.who(f1)
                );
                self.event(year, Some(b), EventKind::CapitalExport, text, vec![f1]);
            }
        }
    }

    /// Encirclement. A commune is measured against the strongest realm of an owning order on
    /// its borders: lords, capital or a Directorate, none of which can leave councils standing
    /// next door. The more that neighbour outweighs it, the more of what the commune makes goes
    /// to arms (which is why the pressure settles instead of running away), the faster its
    /// cadre hardens, and past half the border is shut against it (goods.rs).
    fn encirclement(&mut self, year: i32) {
        let np = self.polities.len();
        let modes: Vec<Mode> = (0..np).map(|p| if self.polities[p].alive { self.polity_mode(p) } else { Mode::Collapsed }).collect();
        let mil: Vec<f64> = (0..np).map(|p| if self.polities[p].alive { self.military(p) } else { 0.0 }).collect();
        let hostile = |m: Mode| matches!(m, Mode::Tributary | Mode::Capitalist | Mode::Directorate);
        // Alarm (0.40, `war::LEAD_FULL`): each owning realm against the commune on its border
        // whose working people most out-live its own. Not the player's realm: her arms and
        // her border are hers. And toward a commune under a new hand the neighbours wait.
        let living: Vec<f64> = (0..np).map(|p| if self.polities[p].alive { self.living_of(p) } else { 0.0 }).collect();
        let me = self.player_polity();
        let exposure = self.exposure();
        let mut fear = vec![0.0f64; np];
        for p in (0..np).filter(|&p| modes[p] == Mode::Communal) {
            // (toward a commune under a new hand the neighbours' fear is eased by her exposure)
            let ease = if me == Some(p) { exposure } else { 1.0 };
            for q in self.neighbours_of(p) {
                if hostile(modes[q]) && me != Some(q) && living[q] > 0.0 {
                    let lead = (living[p] / living[q] - 1.0).max(0.0);
                    fear[q] = fear[q].max(ease * (lead / crate::war::alarm_tune(0)).min(1.0));
                }
            }
        }
        for r in self.regions.iter_mut() {
            let target = if hostile(r.mode) { fear[r.polity] } else { 0.0 };
            r.alarm += 0.3 * (target - r.alarm);
            // (and a realm the player has just sat down in drops it at once: the choice is hers now)
            if r.alarm < 0.005 || me == Some(r.polity) {
                r.alarm = 0.0;
            }
        }
        let mut ring: Vec<(f64, Option<usize>)> = vec![(0.0, None); np];
        for p in 0..np {
            if modes[p] != Mode::Communal {
                continue;
            }
            let mut worst: Option<(usize, f64)> = None;
            for q in self.neighbours_of(p) {
                if hostile(modes[q]) && worst.map(|w| mil[q] > w.1).unwrap_or(true) {
                    worst = Some((q, mil[q]));
                }
            }
            if let Some((q, them)) = worst {
                // The ring is all of them (0.40): the strongest owning neighbour in full, and
                // each of the others as far as it is alarmed. A commune no single neighbour
                // can outweigh is outweighed by those its success has brought together.
                let them = them + self.neighbours_of(p).into_iter().filter(|&o| o != q && hostile(modes[o])).map(|o| self.alarm_toward(o, p) * mil[o]).sum::<f64>();
                let ratio = them / (them + mil[p]).max(1.0);
                let mut s = ((ratio - 0.35) / 0.4).clamp(0.0, 1.0);
                if self.wars_on.iter().any(|w| (w.a.contains(&p) && w.b.iter().any(|&e| hostile(modes[e]))) || (w.b.contains(&p) && w.a.iter().any(|&e| hostile(modes[e])))) {
                    s = s.max(0.6);
                }
                ring[p] = (s, Some(q));
            }
        }
        for i in 0..self.regions.len() {
            let p = self.regions[i].polity;
            let (target, by) = if self.regions[i].mode == Mode::Communal { ring[p] } else { (0.0, None) };
            let was = self.regions[i].siege;
            // (under a new hand the ring may loosen but does not tighten: the neighbours wait too)
            let now = if self.regions[i].mode == Mode::Communal { let n = was + 0.3 * (target - was); if n > was { was + self.exposed(i) * (n - was) } else { n } } else { 0.0 };
            self.regions[i].siege = now;
            if self.regions[i].mode != Mode::Communal {
                // an alarmed realm arms, out of its rulers' table (see `produce`)
                self.regions[i].arms = ARMS_LEVY * crate::war::alarm_tune(1) * self.regions[i].alarm;
            }
            // the chronicle marks the year the ring closes, once a generation
            if was < 0.5 && now >= 0.5 && year - self.regions[i].pressure.last_siege >= 25 {
                self.regions[i].pressure.last_siege = year;
                if let Some(q) = by {
                    let text = format!(
                        "Year {}: Ringed by the {}, the assemblies of {} voted an arms levy on everything made, and the border was shut against them.",
                        year, self.polities[q].name, self.regions[i].name
                    );
                    // (item 1002: not a war, and it was told and stopped the clock as one)
                    self.event(year, Some(i), EventKind::Ringed, text, vec![]);
                }
            }
        }
    }

    /// How far owning realm `q` is alarmed by commune `p` in particular: the alarm its rulers
    /// feel (the most of its regions', which may be at another commune), and no more than
    /// this commune's own lead over it warrants.
    pub fn alarm_toward(&self, q: usize, p: usize) -> f64 {
        let felt = self.regions.iter().filter(|r| r.polity == q).map(|r| r.alarm).fold(0.0, f64::max);
        if felt <= 0.0 {
            return 0.0;
        }
        let (mine, theirs) = (self.living_of(q), self.living_of(p));
        if mine <= 0.0 { 0.0 } else { felt.min(((theirs / mine - 1.0).max(0.0) / crate::war::alarm_tune(0)).min(1.0)) }
    }

    /// The arms a ruler alarmed by commune `pb` can count on beside its own `pa`: every other
    /// owning realm on the commune's border that is at peace, as far as it is alarmed. Not the
    /// player's: nobody speaks for her.
    pub fn alarmed_beside(&self, pa: usize, pb: usize, mil: &[f64]) -> f64 {
        let me = self.player_polity();
        let busy = |q: usize| self.wars_on.iter().any(|w| w.a.contains(&q) || w.b.contains(&q));
        self.neighbours_of(pb).into_iter().filter(|&q| q != pa && Some(q) != me && !busy(q)).map(|q| self.alarm_toward(q, pb) * mil[q]).sum()
    }

    /// What the working people of realm `p` have to live on a head (1.00 is bare
    /// subsistence): the income of the exploited class, over its regions by their numbers.
    pub fn living_of(&self, p: usize) -> f64 {
        let (mut sum, mut n) = (0.0, 0.0);
        for r in self.regions.iter().filter(|r| r.polity == p) {
            if let Some(e) = r.exploited() {
                let heads = r.pop * r.classes[e].share;
                sum += heads * r.classes[e].income;
                n += heads;
            }
        }
        if n > 0.0 { sum / n } else { 0.0 }
    }

    /// Each polity's strength in arms as the yearly reckoning of wars counts it.
    pub(crate) fn raw_mil(&self) -> Vec<f64> {
        let mut mil = vec![0.0; self.polities.len()];
        for r in &self.regions {
            let org_bonus = if r.mode == Mode::Communal { 1.0 + r.classes.iter().map(|c| c.org * c.share).sum::<f64>() } else { 1.0 };
            mil[r.polity] += r.pop * (r.state_share * 3.0 + r.arms * ARMS_YIELD + 0.05 + 0.2 * r.inst(InstKind::Militia)) * r.tools.sqrt() * org_bonus;
        }
        mil
    }

    /// Whether the rulers of region `a` are the kind that make war on their neighbours.
    pub(crate) fn aggressive(&self, a: usize) -> bool {
        let ra = &self.regions[a];
        matches!(ra.mode, Mode::Directorate)
            || (ra.mode == Mode::Tributary && ra.ruling().map(|c| ra.classes[c].org > 0.45).unwrap_or(false))
            || (ra.mode == Mode::Capitalist && ra.inst(InstKind::Cartel) > 0.3)
    }

    /// A thing that would happen to region `i` this year: does it, for a hand still on its
    /// training wheels (`Sim::exposed`)? Always, anywhere else, and then no dice are thrown.
    pub(crate) fn let_through(&mut self, i: usize) -> bool {
        let e = self.exposed(i);
        e >= 1.0 || self.rng.chance(e)
    }

    fn wars(&mut self, year: i32, quiet: f64) {
        let np = self.polities.len();
        let mut mil = self.raw_mil();
        let mut held = vec![0.0f64; np];
        for r in &self.regions {
            held[r.polity] += 1.0;
        }
        // A subject nobody plays throws its overlord off once it has the arms to (0.41,
        // `war::SUBJECT_BREAK`): it is free at once, and at war with the realm it was sworn to.
        for s in 0..np {
            let Some(o) = self.overlord_of(s) else { continue };
            let busy = self.wars_on.iter().any(|w| w.a.contains(&s) || w.b.contains(&s) || w.a.contains(&o) || w.b.contains(&o));
            // (and, as every ruler nobody plays declares, only with a year of its soldiers' pay in
            // hand: a throw-off is a war. Seen at 0.72, a subject threw off with an empty chest)
            if self.played(s) || busy || mil[s] <= crate::war::SUBJECT_BREAK * mil[o] || self.polities[s].purse.treasury < self.upkeep_of(s) {
                continue;
            }
            // (against an overlord on her training wheels, by her exposure)
            if self.rng.chance(crate::war::SUBJECT_BREAK_ODDS * if self.played(o) { quiet } else { 1.0 }) {
                self.polities[s].purse.declared_with = self.polities[s].purse.treasury;
                self.break_free(s, o, year);
            }
        }
        for a in 0..self.regions.len() {
            // a subject declares no wars of its own
            if self.overlord_of(self.regions[a].polity).is_some() {
                continue;
            }
            // Who makes war: the warlike (`aggressive`), on anyone weaker; and rulers alarmed by
            // a commune next door (`war::ALARM_WAR`), on that commune only.
            let warlike = self.aggressive(a);
            // (and a realm whose capital was seized, on the realm that seized it: `abroad.rs`)
            let pa0 = self.regions[a].polity;
            let grudge = self.polities[pa0].purse.seized_by.values().any(|&y| year - y < crate::abroad::SEIZED_YEARS);
            if !warlike && !grudge && self.regions[a].alarm < crate::war::alarm_tune(4) {
                continue;
            }
            let ra = &self.regions[a];
            let pa = ra.polity;
            let targets: Vec<usize> = self.world.regions[a].neighbours.iter().cloned().filter(|&b| self.regions[b].polity != pa).collect();
            for b in targets {
                let pb = self.regions[b].polity;
                let commune = self.regions[b].mode == Mode::Communal;
                let alarm = if commune && self.regions[a].alarm > 0.0 { self.alarm_toward(self.regions[a].polity, pb) } else { 0.0 };
                let wronged = self.wronged_by(pa, pb, year);
                if !warlike && !wronged && alarm < crate::war::alarm_tune(4) {
                    continue;
                }
                // (and the alarmed are readier to declare on what alarms them: `war::ALARM_ODDS`)
                let keen = (1.0 + crate::war::alarm_tune(2) * alarm) * if wronged { crate::abroad::SEIZED_KEEN } else { 1.0 };
                // (and slower to declare on the realm their bread or fuel comes from: item 718)
                let keen = keen * self.lean_keen(pa, pb);
                // (and count on the others it alarms to come in beside them: `step_wars`)
                let beside = if alarm > 0.0 { self.alarmed_beside(self.regions[a].polity, pb, &mil) } else { 0.0 };
                // (whoever attacks a subject or an overlord meets both: `declare_war`)
                let shield: f64 = self.subjects_of(pb).into_iter().chain(self.overlord_of(pb)).map(|q| mil[q]).sum();
                let beside = beside + self.subjects_of(self.regions[a].polity).into_iter().map(|q| mil[q]).sum::<f64>();
                let player = self.player_polity();
                if player.is_some() && (player == Some(pa) || player == Some(pb)) {
                    // the player's wars are fought out over years (war.rs); an aggressive
                    // neighbour declares on a weaker player, never conquers in one stroke
                    if player == Some(pb) && mil[pa] + beside > 1.3 * (mil[pb] + shield) && !self.at_war(pa, pb) && !(crate::war::will_rule() && self.fresh_will(pa) <= crate::war::WHITE_WILL) && self.truce_until(pa) <= year && self.rng.chance(quiet * keen * if crate::war::fought() { 0.06 / 5.0 } else { 0.06 }) {
                        let goal = self.goal_toward(pa, pb, alarm);
                        if self.declare_for(pa, pb, goal, year) {
                            let wi = self.wars_on.len() - 1;
                            self.intervene(wi, year);
                        }
                    }
                    continue;
                }
                // Thesis (to 0.32): a realm nobody plays with two and a half times its
                // neighbour's strength took a province in one stroke, one reckoning in ten.
                // Counter: the player's wars last years, cost lives, coin and patience, and
                // can be lost by the stronger side; every other war in the world cost nothing
                // and could not fail. Synthesis (item 28): one rule. A ruler declares on a
                // weaker neighbour on the terms a neighbour declares on the player (strength
                // by 1.3, no truce standing, six chances in a hundred a border), pays nothing to
                // declare, as the player pays nothing, and the war is fought in war.rs like any other.
                // A ruler with a war on its hands does not open another.
                if !crate::war::fought() {
                    // (`STRATA_WARS=old`, native only: conquest in one stroke, as before 0.33)
                    if self.at_war(pa, pb) {
                        continue;
                    }
                    // an empire garrisons what it holds: every province ties down soldiers who cannot march
                    let spare = (1.0 - 0.07 * (held[pa] - 1.0)).max(0.15);
                    if mil[pa] * spare > 2.5 * mil[pb] && self.rng.chance(0.1) {
                        let old = self.polities[pb].name.clone();
                        self.regions[b].polity = pa;
                        let imposed = self.rng.chance(0.3) && self.regions[b].mode != self.regions[a].mode;
                        let newmode = self.regions[a].mode;
                        if imposed {
                            self.set_mode(b, newmode, year);
                        }
                        let ruler = self.regions[a].ruling().map(|c| self.regions[a].classes[c].kind).unwrap_or(ClassKind::Lords);
                        let general = self.figure(a, ruler, Sub::Reaction, year);
                        let mut tail = if imposed { format!(" and imposed {} relations", newmode.name()) } else { String::new() };
                        // The national question: foreign rule stirs unrest but splits the exploited
                        // along lines of speech, blunting class clarity on both sides.
                        let (ca, cb) = (self.world.regions[a].culture, self.world.regions[b].culture);
                        if ca != cb {
                            let rb = &mut self.regions[b];
                            rb.sway(0.15);
                            if let Some(e) = rb.exploited() {
                                rb.classes[e].clarity = (rb.classes[e].clarity - 0.08).max(0.01);
                            }
                            let ra = &mut self.regions[a];
                            if let Some(e) = ra.exploited() {
                                ra.classes[e].clarity = (ra.classes[e].clarity - 0.03).max(0.01);
                            }
                            tail.push_str(&format!(", putting the {}-speaking people under foreign rule", self.world.cultures[cb].name));
                        }
                        let text = format!(
                            "Year {}: The {} conquered {} from the {}{}. {}, commanded.",
                            year,
                            self.polities[pa].name,
                            self.regions[b].name,
                            old,
                            tail,
                            self.who(general)
                        );
                        self.event(year, Some(b), EventKind::Annexation, text, vec![general]);
                        if !self.regions.iter().any(|r| r.polity == pb) {
                            self.polities[pb].alive = false;
                        }
                        mil[pa] += 0.0;
                        break;
                    }
                    continue;
                }
                let busy = |p: usize| self.wars_on.iter().any(|w| w.a.contains(&p) || w.b.contains(&p));
                // (nor while it is still worn from its last war: `war::fresh_will`, item 310 b)
                if self.at_war(pa, pb) || busy(pa) || crate::war::will_rule() && self.fresh_will(pa) <= crate::war::WHITE_WILL {
                    continue;
                }
                if mil[pa] + beside > crate::war::tune(0) * (mil[pb] + shield) && self.truce_between(pa, pb) <= year && self.polities[pa].purse.treasury >= self.upkeep_of(pa) && self.rng.chance(keen * crate::war::tune(1) / 5.0) {
                    // (nothing is paid to declare, by anyone, since 0.37; a ruler nobody plays
                    // still waits until it has a year of its soldiers' pay in hand; alarmed by a
                    // commune, it goes to war to put its order down: `war::W_REGIME`)
                    let goal = self.goal_toward(pa, pb, alarm);
                    self.polities[pa].purse.declared_with = self.polities[pa].purse.treasury;
                    if self.declare_for(pa, pb, goal, year) {
                        let wi = self.wars_on.len() - 1;
                        self.intervene(wi, year);
                    }
                    break;
                }
            }
        }
        let _ = (&mut mil, &held);
    }

    fn epoch(&mut self, year: i32) {
        let mut tot = [0.0; 4];
        let mut hot = [(0usize, 0.0f64); 4];
        for r in &self.regions {
            for k in 0..4 {
                tot[k] += r.rotors[k].energy;
                if r.rotors[k].energy > hot[k].1 {
                    hot[k] = (r.id, r.rotors[k].energy);
                }
            }
        }
        let mut best = 0;
        for k in 1..4 {
            if tot[k] > tot[best] {
                best = k;
            }
        }
        let reg = &self.regions[hot[best].0];
        let corners = if best == 0 && matches!(reg.mode, Mode::Tributary | Mode::Collapsed) {
            ["tribute", "labour", "tools"]
        } else if best == 0 && reg.mode == Mode::Communal {
            ["consumption", "labour", "investment"]
        } else {
            reg.rotors[best].corners
        };
        let lead = corners[reg.rotors[best].leading()];
        // backbone triangle: economy (accumulation + metabolism), state (power), consciousness
        let economy = tot[0] + tot[3];
        let backbone = [("economy", economy), ("the state", tot[1]), ("consciousness", tot[2])];
        let lead_back = backbone.iter().cloned().fold(("", f64::MIN), |a, b| if b.1 > a.1 { b } else { a }).0;
        let modes: Vec<String> = [Mode::Tributary, Mode::Capitalist, Mode::Communal, Mode::Directorate, Mode::Collapsed]
            .iter()
            .filter_map(|m| {
                let c = self.regions.iter().filter(|r| r.mode == *m).count();
                if c > 0 { Some(format!("{} {}", c, m.name())) } else { None }
            })
            .collect();
        let text = format!(
            "Years {}–{}: The principal contradiction of the decade was {}, with {} leading, sharpest in {}. History was led by {}. Regions: {}.",
            year - 9,
            year,
            ROTOR_NAMES[best],
            lead,
            reg.name,
            lead_back,
            modes.join(", ")
        );
        self.event(year, None, EventKind::Epoch, text, vec![]);
        let snaps = self
            .regions
            .iter()
            .map(|r| {
                let ex = r.exploited();
                RegionSnap {
                    mode: r.mode,
                    polity: r.polity,
                    pop: r.pop,
                    tools: r.tools,
                    unrest: r.unrest,
                    principal: r.principal,
                    clarity: ex.map(|e| r.classes[e].clarity).unwrap_or(0.0),
                    org: ex.map(|e| r.classes[e].org).unwrap_or(0.0),
                    ruling_share: r.ruling_income_share(),
                    w: r.w,
                    v: r.v,
                    energies: [r.rotors[0].energy, r.rotors[1].energy, r.rotors[2].energy, r.rotors[3].energy],
                    resonance: r.resonance,
                    strain: r.tension,
                    readout: self.readout(r.id),
                }
            })
            .collect();
        let polity_names = self.polities.iter().map(|p| p.name.clone()).collect();
        let districts = (0..self.regions.len()).map(|i| self.districts(i)).collect();
        self.decades.push(DecadeSnap { year, regions: snaps, polity_names, districts });
    }

    fn snapshot(&mut self, year: i32) {
        let strips = self
            .regions
            .iter()
            .map(|r| r.classes.iter().map(|c| (c.kind, c.share, (0..CELLS).map(|k| c.cell(k)).collect(), c.sub_split())).collect())
            .collect();
        self.snapshots.push(Snapshot { year, strips });
    }
}

pub struct Chronicle {
    pub seed: u64,
    pub years: i32,
    pub sim: Sim,
}

pub fn simulate(seed: u64, years: i32) -> Chronicle {
    let world = crate::world::generate(seed, 24);
    let mut sim = Sim::new(world, seed);
    for y in 1..=years {
        sim.step(y);
    }
    Chronicle { seed, years, sim }
}

/// Run a world with a hand on the wheel: `each_year` is called before every year's step,
/// where it can found organisations and give orders. This is the player hook.
pub fn simulate_with(seed: u64, years: i32, mut each_year: impl FnMut(&mut Sim, i32)) -> Chronicle {
    let world = crate::world::generate(seed, 24);
    let mut sim = Sim::new(world, seed);
    for y in 1..=years {
        each_year(&mut sim, y);
        sim.step(y);
    }
    Chronicle { seed, years, sim }
}

/// What a region with no trade housed keeps of its order's pace of organising; half housed
/// it is 1, and with every trade housed as far above 1 as this is below (see
/// `Sim::consciousness`).
pub const GATHER0: f64 = 0.75;
/// (switch while item 296 is measured, native runs only: `STRATA_GATHER=0` restores the constant)
pub fn gathered_on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_GATHER").map(|v| v != "0").unwrap_or(true))
}

/// (switch while item 217 is measured, native runs only: `STRATA_COLD_START=1` opens the world
/// with nothing reckoned, as before 0.30.2)
pub fn warm_on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_COLD_START").is_err())
}

#[cfg(test)]
mod standing_want {
    use super::*;

    fn world() -> Sim {
        let mut sim = Sim::new(crate::world::generate(1, 24), 1);
        for y in 1..=160 {
            sim.step(y);
        }
        sim
    }

    /// Item 1005: one bad year is not a crisis, and long want wears out what holds an order up.
    #[test]
    fn long_want_wears_an_order_and_one_bad_harvest_does_not() {
        let mut sim = world();
        let r = &mut sim.regions[0];
        r.pressure.want_was = [0.0; 2];
        r.pressure.want_years = 0;
        r.deprivation = 0.9;
        assert!((r.want_felt() - 0.3).abs() < 1e-9, "one bad year in three");
        r.pressure.want_was = [0.9; 2];
        assert!((r.want_felt() - 0.9).abs() < 1e-9);
        r.pressure.want_years = WANT_BORNE;
        assert_eq!(r.worn(), 0.0, "the first years are borne");
        r.pressure.want_years = WANT_BORNE + 10;
        let ten = r.worn();
        r.pressure.want_years = WANT_BORNE + 20;
        assert!(ten > 0.0 && r.worn() > ten);
        r.pressure.want_years = 10_000;
        assert_eq!(r.worn(), crate::balance::sheet().want_worn_most);
    }

    /// Under every order, the years of want bring the risk nearer, by the rule the crisis uses.
    #[test]
    fn the_years_of_want_count_against_every_order() {
        let sim = world();
        for mode in [Mode::Capitalist, Mode::Communal, Mode::Directorate] {
            let i = (0..sim.regions.len()).find(|&i| sim.regions[i].mode == mode).unwrap_or_else(|| panic!("no {mode:?} at year 160"));
            let hold = |years: u32| {
                let mut s = sim.clone();
                s.regions[i].pressure.want_years = years;
                let r = &s.regions[i];
                let (ends, odds, _) = s.crisis_outcomes(i, 161, r.vanguard(), r.reaction(), r.repression(), 0.5, r.unrest);
                let stay = odds[ends.iter().position(|e| e.0 == mode).unwrap()];
                (stay, crate::triangles::Triangles::read(r, 161, 0.0).tension[3], s.risk(i, 161).near)
            };
            let (calm, worn) = (hold(0), hold(40));
            let fight = |years: u32| {
                let mut s = sim.clone();
                s.regions[i].pressure.want_years = years;
                s.last_odds(i)
            };
            assert!(fight(40) < fight(0) || fight(0) <= 0.05, "{mode:?}: and its last fight is harder to win");
            assert!(worn.0 < calm.0, "{mode:?}: the order is less likely to ride a crisis out");
            assert!(worn.1 >= calm.1 && worn.2 >= calm.2, "{mode:?}: and a crisis stands no further off");
        }
    }

    /// Item 1006: a movement whose class is gone goes on among those who do its work.
    #[test]
    fn a_movement_passes_to_the_class_that_does_its_work() {
        let mut sim = world();
        let k = sim.causes.iter().position(|c| sim.regions[c.region].classes.iter().any(|x| x.kind == c.class)).expect("a movement at year 160");
        let (i, id, was) = (sim.causes[k].region, sim.causes[k].id, sim.causes[k].class);
        let to = if sim.regions[i].mode == Mode::Communal { Mode::Capitalist } else { Mode::Communal };
        sim.set_mode(i, to, 161);
        let c = sim.causes.iter().find(|c| c.id == id).expect("it goes on");
        assert!(sim.regions[i].classes.iter().any(|x| x.kind == c.class), "{was:?} became {:?}, which is not there", c.class);
        assert_eq!(role(c.class), role(was));
        assert_eq!(sim.regions[i].pressure.want_years, 0);
    }
}
