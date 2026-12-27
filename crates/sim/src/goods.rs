//! Goods: what the economy is actually made of.
//!
//! Each region's labour is spread over eight sectors. What a sector turns out depends on
//! the land under it. Classes buy their needs out of their incomes, the state buys arms,
//! investment buys tools. Prices move with shortage, labour follows price, and neighbours
//! trade surplus for shortage. Unmet needs come back as hunger, anger and lost investment.
//!
//! No random numbers are drawn here: the market is a consequence, not a dice roll.
use crate::det::Det;
use crate::history::{Region, Sim};
use crate::society::{ClassKind, Mode};
use crate::works::{GRANARY, PORT, ROAD, WORKSHOP};

pub const N: usize = 8;
pub const GRAIN: usize = 0;
pub const FUEL: usize = 1;
pub const ORE: usize = 2;
pub const CLOTH: usize = 3;
pub const TOOLS: usize = 4;
pub const ARMS: usize = 5;
pub const LUX: usize = 6;
pub const DATA: usize = 7;
pub const NAMES: [&str; N] = ["grain", "fuel", "ore", "cloth", "tools", "arms", "luxuries", "data"];

/// Basic needs per head per year, in output units at price 1: grain, fuel, cloth.
pub const NEED: [(usize, f64); 3] = [(GRAIN, 0.45), (FUEL, 0.12), (CLOTH, 0.10)];

/// The needs where a home burns `heat` times the usual fuel (the cold, `land.rs`).
pub fn needs(heat: f64) -> [(usize, f64); 3] {
    [NEED[0], (FUEL, NEED[1].1 * heat), NEED[2]]
}

/// What the cold does to the fuel a home burns here (1 on a world without a ground).
pub fn heat(r: &Region) -> f64 {
    r.land.as_ref().map_or(1.0, |l| l.heat)
}

/// How far a head living on `income` goes short of each basic need here (item 276, the class
/// cards), in the order of `NEED`: what its income cannot buy at the stalls' prices, needs
/// first as the households buy them, and then what the stalls lack for everyone.
pub fn short_of(m: &Market, income: f64, heat: f64) -> [f64; 3] {
    let mut spent = 0.0;
    let mut out = [0.0; 3];
    for (k, (g, need)) in needs(heat).iter().enumerate() {
        let can = (income - spent).max(0.0) / m.price[*g].max(0.05);
        let q = need.min(can);
        spent += q * m.price[*g];
        out[k] = 1.0 - (q / need) * (1.0 - m.shortage[*g]);
    }
    out
}
pub(crate) const BASKET: f64 = 0.67;
/// Output units to goods: set so an average region with average land just meets its demand.
const YIELD: f64 = 1.3;
/// Months in a year.
pub const MONTHS: usize = 12;
/// Times a month the markets are reckoned: every week since 0.91 (item 194), on days 0, 7, 14
/// and 21, as building sites are worked. Flows in `market` are per reckoning; rates are written
/// per year and scaled by `DT`. Thesis (0.8 to 0.90): markets move once a month, on the 15th.
/// Counter: the clock ticks by the day and the player's orders land the next day, so a price
/// she moves waited up to a month to answer, and the page's prices sat still for weeks, where
/// Victoria 3's move every week. Synthesis: a week, with every monthly rate taken to its weekly
/// root, so a month of four weeks moves as one month did.
pub const TICKS: usize = 4;
/// Market reckonings in a year.
pub const CALLS: usize = MONTHS * TICKS;
/// Days in a month. The clock's smallest tick is a day; a year is 360 of them.
pub const DAYS: usize = 30;
/// The days of the month on which something other than the daily beat runs: the page reads the
/// world again after these.
pub const BEATS: [usize; 6] = [0, 7, 8, 14, 21, 29];
const DT: f64 = 1.0 / CALLS as f64;
/// Share of the year's grain that comes in each month (sums to 12): thin through winter
/// and spring, then the harvest. What is not stored then is not eaten later.
pub const HARVEST: [f64; 12] = [0.55, 0.55, 0.6, 0.7, 0.8, 0.9, 1.0, 1.5, 2.1, 1.7, 0.9, 0.7];

#[derive(Clone, Debug, Default)]
pub struct Market {
    /// Share of labour in each sector (sums to 1).
    pub alloc: [f64; N],
    pub price: [f64; N],
    pub supply: [f64; N],
    pub demand: [f64; N],
    /// Net imports this month (negative: exports).
    pub imports: [f64; N],
    /// Of those, what came across a border from another realm (negative: sent abroad).
    pub abroad: [f64; N],
    /// Share of demand left unmet after trade (0 to 1).
    pub shortage: [f64; N],
    /// Price of the basic basket against its price at par (1.0).
    pub living_cost: f64,
    /// Investment spending, smoothed over a few years: orders for tools do not stop and start with every swing.
    pub invest: f64,
    /// Goods held over (at most a year's demand; a tenth spoils each year).
    pub stock: [f64; N],
    /// Goods drawn this month by works under construction.
    pub build: [f64; N],
    /// Hunger the market is adding: empty stalls and dear bread, averaged over the last half year.
    /// It can go below zero while relief grain is being handed out.
    pub want: f64,
    /// Months of relief grain still being handed out to those who cannot buy.
    pub relief: i32,
    /// What the rulers here are pushing this month, and whether a tariff shelters the works:
    /// the year's output reads both.
    pub favoured: Option<usize>,
    pub sheltered: bool,
    /// How far a duty shelters each good's works (1 in full), what that comes to over all the
    /// labour here, and what bounties on exports add to what is turned out (`customs.rs`).
    pub duty: [f64; N],
    pub shelter: f64,
    pub outlet: f64,
    /// The state's hand on each good this month, as a strength: above zero a subsidy (1 is
    /// what a favoured good gets), below zero a levy. Zero everywhere the player does not rule.
    pub push: [f64; N],
}

impl Market {
    fn start(mode: Mode) -> Market {
        let alloc = match mode {
            Mode::Tributary | Mode::Collapsed => [0.56, 0.08, 0.03, 0.12, 0.05, 0.04, 0.10, 0.02],
            _ => [0.34, 0.11, 0.07, 0.11, 0.13, 0.05, 0.12, 0.07],
        };
        Market { alloc, price: [1.0; N], living_cost: 1.0, ..Default::default() }
    }
}

/// 0.97 a month, taken weekly: the same number every call, so worked out once.
fn keep_weekly() -> f64 {
    static K: std::sync::OnceLock<f64> = std::sync::OnceLock::new();
    *K.get_or_init(|| 0.97f64.dpow(1.0 / TICKS as f64))
}

/// `(1 - rot)^DT`, remembered by `rot`: the market asked for the same few numbers (a tenth, or
/// grain's tenth over its bins) eight times a week in every region. Same function, same bits.
fn rot_weekly(rot: f64) -> f64 {
    thread_local! { static SEEN: std::cell::RefCell<Vec<(u64, f64)>> = const { std::cell::RefCell::new(Vec::new()) }; }
    SEEN.with(|s| {
        let key = rot.to_bits();
        if let Some(&(_, v)) = s.borrow().iter().find(|(k, _)| *k == key) {
            return v;
        }
        let v = (1.0 - rot).dpow(DT);
        let mut s = s.borrow_mut();
        if s.len() < 64 {
            s.push((key, v));
        }
        v
    })
}

/// What a unit of labour turns out in each sector here, from the land and the tools.
pub fn productivity(r: &Region) -> [f64; N] {
    let land = (r.capacity * r.fert / r.pop.max(1.0)).clamp(0.2, 3.0).dpow(0.35);
    let t = r.tools.min(12.0);
    // (water and the growing season: `land.rs`, 1 on a world without a ground)
    let reap = r.land.as_ref().map_or(1.0, |l| l.grain);
    [
        (0.55 + 0.75 * r.fert * land) * reap,
        0.50 + 0.45 * r.salvage + 0.60 * r.minerals,
        0.30 + 1.40 * r.minerals,
        0.70 + 0.40 * r.fert,
        (0.50 + 0.10 * t) * (1.0 + 0.15 * r.level(WORKSHOP) as f64),
        (0.55 + 0.08 * t) * (1.0 + 0.15 * r.level(WORKSHOP) as f64),
        0.60 + 0.06 * t + if r.coastal { 0.25 } else { 0.0 } + 0.15 * r.level(PORT) as f64,
        0.20 + 1.20 * r.info_base + 0.40 * r.salvage,
    ]
}

/// What pushing a sector past demand, or sheltering the works behind a tariff, adds to what
/// the region turns out. A level, not a growth rate: it stops when the push does. (Shelter was
/// 1.12 until 0.89, when the lords' Mercantilism and Protectionism fell to 10% and 9% on the bite
/// check in the world the new cost of remaking made; at 1.15 they read 12% and 11%, and 22%
/// under capital. 1.2 since 0.90, when the lords' richer villages left both at 9%: they read 11%
/// to 12% in three sets of worlds, and 28% to 34% under capital. Still on item 295's list.)
/// Under capital, how much of its investment a levy on luxuries costs for each point of the
/// levy's strength: owners taxed at the table plough back less.
pub const SPITE: f64 = 0.2;

pub fn favoured_yield(m: &Market) -> f64 {
    (match m.favoured {
        Some(TOOLS) => 1.2,
        Some(ORE) => 1.18,
        Some(FUEL) => 1.06,
        _ => 1.0,
    }) * if m.sheltered { 1.0 + 0.2 * m.shelter } else { 1.0 }
        * (1.0 + m.outlet)
        * ((1.0 + 0.2 * m.push[TOOLS]) * (1.0 + 0.18 * m.push[ORE]) * (1.0 + 0.06 * m.push[FUEL]))
}

/// The state's hand on a good. Thesis (Victoria 3): tax what people buy and subsidise what
/// the realm needs, good by good. Counter: this market has no money prices that a tax could
/// ride on, only labour moving toward what is short, and the old lever (one favoured good,
/// free) already steered that. Synthesis: the favoured good becomes a five-step lever on
/// every good, and both ends are material. A subsidy is the favoured good, paid for: more
/// hands than demand asks, and the realm has what that good is for. A levy takes a share of
/// what is made out of the market and sells it for the treasury: the realm goes short of it,
/// and gets the opposite of what that good is for.
///
/// Indexed by how far the lever is pushed (0, 1, 2).
/// The share of what is made that a levy takes out of the home market.
pub const TAKE: [f64; 3] = [0.0, 0.08, 0.18];
/// What the treasury sees of the value a levy takes (the rest goes on collecting and carting).
pub const LEVY_PAYS: f64 = 0.5;
/// Under the lords most goods never meet a coin: a levy in kind is gathered by the lord's own
/// men, who keep half again.
pub const LEVY_PAYS_LORDS: f64 = 0.25;
/// What a subsidy pays, on the value of what is made.
pub const SUBSIDY: [f64; 3] = [0.0, 0.06, 0.14];
/// How hard a subsidy pushes (1 is what a favoured good gets). A levy bears down as hard.
pub const PUSH: [f64; 3] = [0.0, 1.0, 1.7];
/// A state that sells off what it knows is blinder than one that buys is sharp: a levy on
/// data frees the ruled this many times as much as a subsidy binds them.
pub const BLIND: f64 = 2.5;
/// And a levy on arms takes them from the rulers' own men first.
pub const DISARM: f64 = 1.5;

/// The hand's strength on a good: above zero pushes, below zero bears down. A subsidy the
/// treasury cannot pay is not a subsidy.
pub fn hand_strength(level: i8, broke: bool) -> f64 {
    match level {
        1 | 2 if !broke => PUSH[level as usize],
        -2 | -1 => -PUSH[(-level) as usize],
        _ => 0.0,
    }
}

/// How far labour follows what an hour fetches rather than what the household needs made at
/// home (item 88). Thesis: under commodity production labour is shared out by the law of
/// value; hands go where an hour sells dearest, so a region makes what its land makes cheaply
/// and buys the rest, and trade carries the difference. Counter: production for use does not
/// ask what an hour fetches; a lord's village and a commune make what they eat and wear, and a
/// region bound wholly to what sells starves when the road is cut. Synthesis: every order
/// first asks what is needed; how far it then leans toward what pays is set by the order. Under
/// capital furthest (the law of value rules), the plan part way (it weighs costs), the councils
/// less (they make for use but trade among themselves), the lords hardly at all (custom), the
/// broken lands not at all. An exponent on the ratio of an hour's return here to the average.
/// How far labour follows what an hour fetches under the lords where the crafts are free
/// (item 275): the guilds no longer fix who may work at what, so hands move as they do under
/// the plan, though the villages still eat first. Capital I ch. 14 sec. 5 and ch. 28.
pub const FREE_PULL: f64 = 1.2;
/// And where a guild charter seals them: no hand leaves its craft for what pays elsewhere.
pub const BOUND_PULL: f64 = 0.0;
pub const VALUE_PULL: [(Mode, f64); 5] = [(Mode::Capitalist, 2.5), (Mode::Directorate, 1.2), (Mode::Communal, 0.8), (Mode::Tributary, 0.3), (Mode::Collapsed, 0.0)];

pub fn value_pull(mode: Mode) -> f64 {
    static K: std::sync::OnceLock<Option<[f64; 5]>> = std::sync::OnceLock::new();
    let k = K.get_or_init(|| {
        let v = std::env::var("STRATA_VALUE").ok()?;
        if v == "off" {
            return Some([0.0; 5]);
        }
        let x: Vec<f64> = v.split(',').filter_map(|t| t.parse().ok()).collect();
        (x.len() == 5).then(|| [x[0], x[1], x[2], x[3], x[4]])
    });
    let i = VALUE_PULL.iter().position(|(m, _)| *m == mode).unwrap_or(4);
    k.map(|k| k[i]).unwrap_or(VALUE_PULL[i].1)
}

/// How hard merchants carry a good from where it is cheap to where it is dear, on top of
/// moving surplus to shortage (item 88). Thesis (to 0.58): trade moves what is left over to
/// where stalls are empty, so a region that makes enough of everything trades nothing, and
/// every region makes enough of everything: 2 to 4 in 100 of any good crossed a line.
/// Counter: merchant capital lives on buying cheap and selling dear (Victoria 3's markets
/// make one price wherever goods can travel); where prices differ, goods move, and the dearer
/// side stops making what it makes badly. Synthesis: both flows, over the same roads and
/// borders and stopped by the same wars and blockades. Per month, on the relative gap between
/// the two prices past `ARB_FRICTION`, times the goods on hand, at most `ARB_SHARE` of what
/// the cheap end has left.
pub const ARBITRAGE: f64 = 2.0;
pub const ARB_FRICTION: f64 = 0.03;
pub const ARB_SHARE: f64 = 0.4;

pub fn arbitrage() -> f64 {
    static K: std::sync::OnceLock<f64> = std::sync::OnceLock::new();
    *K.get_or_init(|| std::env::var("STRATA_ARB").ok().and_then(|x| if x == "off" { Some(0.0) } else { x.parse().ok() }).unwrap_or(ARBITRAGE))
}

/// Move a share (clarity, organisation) toward 1 by `rate`, or shrink it by `-rate`.
fn lean(x: f64, rate: f64) -> f64 {
    if rate >= 0.0 { (x + rate * (1.0 - x)).min(0.99) } else { (x * (1.0 + rate)).max(0.02) }
}

/// What a ruling order pushes its realm to make more of, left to itself.
pub fn rulers_priority(mode: Mode, hungry: bool) -> Option<usize> {
    match mode {
        Mode::Directorate => Some(if hungry { GRAIN } else { TOOLS }),
        Mode::Communal if hungry => Some(GRAIN),
        Mode::Tributary => Some(ARMS),
        _ => None,
    }
}

/// What a customs house costs the stalls (item 253): hunger's relief lost where a trade law
/// shelters the works, in full once a quarter of the basket comes from abroad, and in
/// proportion below that. Until 0.63 it was 0.08 flat and the player's alone; laid on every
/// realm that keeps a customs house it was paid where nothing was imported, and the share of
/// regions pinned at the ceiling of hunger rose to 13% late in the table.
pub const SHELTER_DEAR: f64 = 0.08;
/// What a customs house lets through a tariffed border (and into a mercantile realm), and what
/// custom's tolls let through where no trade law stands: a customs house is enforced, tolls are
/// porous (item 253; until 0.63 both were 0.35). Sized by the bite check: at 0.35 for both the
/// lords' protectionism moved their realms 14%.
pub const TARIFF_OPEN: f64 = 0.25;
pub const TOLLS_OPEN: f64 = 0.5;
/// The customs house's cut of what crosses, to its own treasury.
pub const TOLL: f64 = 0.15;


/// How a ruling order treats a border when nobody is steering it: 0 open, 1 tariff, 2 closed.
pub fn rulers_stance(mine: Mode, theirs: Mode) -> u8 {
    match (mine, theirs) {
        (Mode::Collapsed, _) | (_, Mode::Collapsed) => 0,
        // lords live on tolls
        (Mode::Tributary, _) => 1,
        // capital wants every door open
        (Mode::Capitalist, _) => 0,
        // the plan trades with its own kind and shuts out the market
        (Mode::Directorate, Mode::Directorate) | (Mode::Directorate, Mode::Communal) => 0,
        (Mode::Directorate, Mode::Capitalist) => 2,
        (Mode::Directorate, _) => 1,
        // the councils trade freely with each other and warily with owners
        (Mode::Communal, Mode::Communal) | (Mode::Communal, Mode::Directorate) => 0,
        (Mode::Communal, _) => 1,
    }
}

impl Sim {
    /// Polity `p`'s trade stance toward polity `q`.
    /// 0 open, 1 tariff, 2 closed, 3 mercantile (imports cut and taxed, exports free): the
    /// trade law in force, else the custom of its order; and a border the player has shut.
    pub fn stance_toward(&self, p: usize, q: usize, modes: &[Mode]) -> u8 {
        let by_law = || self.trade_policy(p, modes).unwrap_or_else(|| rulers_stance(modes[p], modes[q]));
        match &self.seat {
            Some(s) if self.regions[s.region].polity == p => s.border.get(&q).copied().unwrap_or_else(by_law),
            _ => by_law(),
        }
    }

    /// Realm `p`'s tools a head: its regions' tools, weighted by their people.
    pub fn tools_a_head(&self, p: usize) -> f64 {
        let (mut t, mut n) = (0.0, 0.0);
        for r in self.regions.iter().filter(|r| r.polity == p) {
            t += r.tools * r.pop;
            n += r.pop;
        }
        if n > 0.0 { t / n } else { 0.0 }
    }

    /// The crafts in polity `p` by law (`laws::Law::crafts`, item 275): 1 free, -1 bound, 0 custom.
    pub fn crafts_law(&self, p: usize) -> i8 {
        let all = crate::laws::laws();
        let books = match &self.seat {
            Some(s) if self.regions[s.region].polity == p => &s.enacted,
            _ => match self.polities.get(p) {
                Some(x) => &x.purse.enacted,
                None => return 0,
            },
        };
        books.iter().find_map(|&l| all.get(l).map(|x| x.crafts).filter(|c| *c != 0)).unwrap_or(0)
    }

    /// The border law in force in polity `p` (`laws::Law::border`, item 418): None is custom.
    pub fn border_law(&self, p: usize) -> Option<u8> {
        let all = crate::laws::laws();
        let books = match &self.seat {
            Some(s) if self.regions[s.region].polity == p => &s.enacted,
            _ => &self.polities.get(p)?.purse.enacted,
        };
        books.iter().find_map(|&l| all.get(l).and_then(|x| x.border))
    }

    /// Whether the law `id` stands on polity `p`'s books (the player's by her own books).
    pub fn law_stands(&self, p: usize, id: &str) -> bool {
        let all = crate::laws::laws();
        let books = match &self.seat {
            Some(s) if self.regions[s.region].polity == p => &s.enacted,
            _ => match self.polities.get(p) {
                Some(x) => &x.purse.enacted,
                None => return false,
            },
        };
        books.iter().any(|&l| all.get(l).map(|x| x.id == id).unwrap_or(false))
    }

    /// The trade law in force in polity `p` (item 253), if any: the player's by her books,
    /// another realm's by its ruler's.
    pub fn trade_policy(&self, p: usize, modes: &[Mode]) -> Option<u8> {
        if modes.get(p).map_or(true, |m| *m == Mode::Collapsed) {
            return None;
        }
        let all = crate::laws::laws();
        let books = match &self.seat {
            Some(s) if self.regions[s.region].polity == p => &s.enacted,
            _ => &self.polities.get(p)?.purse.enacted,
        };
        books.iter().find_map(|&l| all.get(l).and_then(|x| x.trade))
    }

    /// One year of markets, after production and before the next year's decisions.
    pub fn market(&mut self, _year: i32, month: usize) {
        let n = self.regions.len();
        // 0. the production method each realm works its buildings by this month (item 228)
        let me = self.seat.as_ref().filter(|s| !s.over).map(|s| (self.regions[s.region].polity, s.method));
        let short: Vec<bool> = (0..self.polities.len()).map(|p| self.regions.iter().any(|r| r.polity == p && r.market.shortage[TOOLS].max(r.market.shortage[FUEL]) > 0.1)).collect();
        // (as far as the realm's forces of production reach: `plant::METHOD_TOOLS`, item 25)
        let open: Vec<u8> = (0..self.polities.len()).map(|p| crate::plant::method_open(self.tools_a_head(p))).collect();
        for i in 0..n {
            let p = self.regions[i].polity;
            let m = match me {
                Some((q, m)) if q == p => m,
                _ => [crate::plant::method_habit(self.regions[i].mode, short[p]); N],
            };
            self.regions[i].method = m.map(|x| x.min(open[p]));
        }
        // 1. supply and demand in each region
        for i in 0..n {
            // (what the week's weather leaves of the harvest: `weather.rs`)
            let weather = self.wx.grain_at(i);
            let r = &mut self.regions[i];
            let fresh = r.market.price[0] <= 0.0;
            if fresh {
                r.market = Market::start(r.mode);
            }
            let prod = productivity(r);
            let y = r.output.max(1.0);
            let pop = r.pop.max(1.0);
            let counted = r.counted;
            let r_mobilised = r.mobilised;
            // (W3) the levy comes out of its own classes' labour: on the land, or in the works
            let (lev_land, lev_rest) = crate::war::levy_split(r);
            // (W2) land an enemy army holds turns out half (`war::OCCUPIED_OUTPUT`)
            let held = (if r.held_by.is_some() && crate::war::fronts_rule() { crate::war::OCCUPIED_OUTPUT } else { 1.0 }) * if r.raided { crate::war::RAIDED_OUTPUT } else { 1.0 };
            let heat_here = heat(r);
            let (yields, parts) = r.plant_yields();
            let parts: [f64; N] = if counted { parts } else { [0.0; N] };
            let inputs: [(f64, f64); N] = std::array::from_fn(|g| r.method_inputs(g));
            // (as `plant_mean`, from the yields just made)
            let mean = (if counted { (0..N).map(|g| r.market.alloc[g] * yields[g]).sum() } else { 1.0f64 }).max(0.05);
            let m = &mut r.market;
            let mut supply = [0.0; N];
            // hands under arms make nothing (`war::MOBIL_HANDS`)
            for g in 0..N {
                let at_work = (1.0 - crate::war::MOBIL_HANDS * r_mobilised * if g == GRAIN { lev_land } else { lev_rest }).max(0.0) * held;
                supply[g] = DT * YIELD * y * m.alloc[g] * prod[g] * at_work;
            }
            // (output already carries the buildings' average; each good gets its own building's share of it)
            if counted {
                for g in 0..N {
                    supply[g] *= yields[g] / mean;
                }
            }
            // (a duty on some goods shelters their works and not the rest: output already carries
            // the average, and each good gets its own share of it, item 715)
            if m.sheltered && m.duty != [1.0; N] {
                for g in 0..N {
                    supply[g] *= (1.0 + 0.2 * m.duty[g]) / (1.0 + 0.2 * m.shelter);
                }
            }
            // (south of the equator the year turns the other way: `land.rs`)
            let south = r.land.as_ref().map_or(false, |l| l.south);
            supply[GRAIN] *= HARVEST[(month + if south { 6 } else { 0 }) % 12] * weather;
            // toolmaking eats ore and fuel; without them the works stand idle. (0.30.2: a forge
            // short of either loses 0.85 of its output for each point short, down to 0.15, where
            // it was 0.6 and 0.3. Thesis: a forge half fed runs at most of its pace. Counter,
            // measured once the world opened with a year of trade behind it: ore was then seldom
            // so short that a Mine changed anything (9% on the bite check), so the one building
            // whose whole purpose is to feed the forges fed nothing. Synthesis: a forge cannot
            // make iron out of what it has not got; the loss is nearly the shortfall.)
            let fed = (1.0 - 0.85 * m.shortage[ORE].max(m.shortage[FUEL])).max(0.15);
            supply[TOOLS] *= fed;
            supply[ARMS] *= fed;
            let mut demand = [0.0; N];
            // what the production methods draw (item 228, `plant::METHOD_IN`)
            for g in 0..N {
                let (t, f) = inputs[g];
                demand[TOOLS] += t * supply[g] * parts[g];
                demand[FUEL] += f * supply[g] * parts[g];
            }
            demand[ORE] += 0.30 * supply[TOOLS] + 0.25 * supply[ARMS];
            demand[FUEL] += 0.20 * supply[TOOLS] + 0.10 * supply[ARMS];
            // households: needs first, then what is left goes on comfort
            for c in r.classes.iter() {
                let heads = c.share * pop * DT;
                let budget = heads * c.income;
                let mut spent = 0.0;
                for (g, need) in needs(heat_here) {
                    let want = heads * need;
                    let can = (budget - spent).max(0.0) / m.price[g].max(0.05);
                    let q = want.min(can);
                    // a need that cannot be paid for is still a need
                    demand[g] += want;
                    spent += q * m.price[g];
                }
                let left = (budget - spent).max(0.0);
                let rich = matches!(c.kind, ClassKind::Lords | ClassKind::Capital | ClassKind::Cadre | ClassKind::Traders | ClassKind::PettyOwners | ClassKind::Landlords);
                let split: [(usize, f64); 4] = if rich { [(LUX, 0.55), (DATA, 0.20), (CLOTH, 0.15), (FUEL, 0.10)] } else { [(LUX, 0.35), (DATA, 0.15), (CLOTH, 0.25), (FUEL, 0.25)] };
                for (g, f) in split {
                    demand[g] += left * f / m.price[g].max(0.05);
                }
            }
            // the state arms itself; investment buys tools
            let state = r.state_share * y * DT;
            demand[ARMS] += state * 0.6 / m.price[ARMS].max(0.05);
            // an army in the field buys its arms in the realm's own markets (`war::MOBIL_ARMS`)
            demand[ARMS] += crate::war::MOBIL_ARMS * r_mobilised * y * DT / m.price[ARMS].max(0.05);
            // (W2) and it burns coal and iron: rails, shells, horseshoes (`war::MUNITIONS`)
            if crate::war::fronts_rule() {
                demand[FUEL] += crate::war::munx(0) * r_mobilised * y * DT / m.price[FUEL].max(0.05);
                demand[ORE] += crate::war::munx(1) * r_mobilised * y * DT / m.price[ORE].max(0.05);
            }
            demand[FUEL] += state * 0.2 / m.price[FUEL].max(0.05);
            demand[DATA] += state * 0.2 / m.price[DATA].max(0.05);
            let now = ((r.tools - r.tools_prev * 0.978).max(0.0) * pop / 0.55).max(0.02 * y);
            // (0.97 a month, taken weekly)
            let keep = keep_weekly();
            m.invest = if m.invest > 0.0 { keep * m.invest + (1.0 - keep) * now } else { now };
            let invest = m.invest * DT;
            demand[TOOLS] += invest * 0.7 / m.price[TOOLS].max(0.05);
            demand[ORE] += invest * 0.15 / m.price[ORE].max(0.05);
            for g in 0..N {
                // (the sites' draw is reckoned as a month's)
                demand[g] += m.build[g] / TICKS as f64;
            }
            if fresh {
                // a world in motion has last autumn's grain in store
                let seasons: f64 = (1..=6).map(|k| 1.0 - HARVEST[(month + k) % 12]).filter(|x| *x > 0.0).sum();
                m.stock[GRAIN] = demand[GRAIN] * seasons * TICKS as f64;
            }
            m.supply = supply;
            m.demand = demand;
            m.imports = [0.0; N];
            m.abroad = [0.0; N];
        }
        // 2. trade: surplus flows to shortage across land borders and sea lanes, not across a war
        let mut avail: Vec<[f64; N]> = self.regions.iter().map(|r| r.market.supply).collect();
        let me = self.seat.as_ref().map(|s| self.regions[s.region].polity);
        // who rules each realm this month: its borders and its favoured good follow from that
        let modes: Vec<Mode> = (0..self.polities.len()).map(|p| if self.polities[p].alive { self.polity_mode(p) } else { Mode::Collapsed }).collect();
        let hungry: Vec<bool> = (0..self.polities.len()).map(|p| self.regions.iter().any(|r| r.polity == p && r.market.shortage[GRAIN] > 0.1)).collect();
        // The state's hand on each good, in every realm: the player's own where she rules,
        // and elsewhere the ruler's by habit (0.32: before, other rulers named one favoured
        // good and pushed it for nothing; see `Sim::ruler_hand`). One rule for the levy
        // taken and the subsidy paid, into and out of each realm's own treasury.
        let hands: Vec<[i8; N]> = (0..self.polities.len())
            .map(|p| if Some(p) == me { self.seat.as_ref().map(|s| s.hand).unwrap_or([0; N]) } else if crate::rulers::hands() { self.ruler_hand(p, modes[p], hungry[p]) } else { [0; N] })
            .collect();
        let broke: Vec<bool> = (0..self.polities.len()).map(|p| if Some(p) == me { self.seat.as_ref().map(|s| s.funds() <= 0.0).unwrap_or(true) } else { self.polities[p].purse.funds() <= 0.0 }).collect();
        let (mut levied, mut paid) = (vec![0.0; self.polities.len()], vec![0.0; self.polities.len()]);
        for i in 0..n {
            let p = self.regions[i].polity;
            let hand = &hands[p];
            if hand.iter().all(|h| *h == 0) {
                continue;
            }
            let pays = if self.regions[i].mode == Mode::Tributary { LEVY_PAYS_LORDS } else { LEVY_PAYS };
            let m = &self.regions[i].market;
            for g in 0..N {
                if hand[g] < 0 {
                    // a levy is taken in kind and sold away: it never reaches the stalls here
                    let take = TAKE[(-hand[g]) as usize] * m.supply[g];
                    avail[i][g] -= take;
                    levied[p] += pays * m.price[g] * take;
                } else if hand[g] > 0 && !broke[p] {
                    paid[p] += SUBSIDY[hand[g] as usize] * m.price[g] * m.supply[g];
                }
            }
        }
        // (a closed border shelters the works at home at least as well as a tariff does, and the
        // stalls pay for it as dearly: until 0.60 only the tariff did, and closing read 10% on
        // the bite check once trade followed prices)
        // Only a trade law keeps a customs house (item 253): the tariff's revenue and the
        // shelter go with the law, in every realm; custom shuts a border and takes nothing.
        let policy: Vec<Option<u8>> = (0..self.polities.len()).map(|p| self.trade_policy(p, &modes)).collect();
        let shelter: Vec<bool> = policy.iter().map(|x| matches!(x, Some(1..=3))).collect();
        // Which goods, and how far (item 715, `customs.rs`): with the switch off every good is
        // under the full duty wherever a law keeps a customs house at all.
        let by_good = crate::customs::on();
        let steps: Vec<[i8; N]> = (0..self.polities.len())
            .map(|p| match policy[p] {
                Some(1) | Some(3) if by_good => self.customs_of(p, policy[p]),
                Some(_) => [crate::customs::FULL; N],
                None => [0; N],
            })
            .collect();
        let mut tariff = vec![0.0; self.polities.len()];
        // (what came in and went out over each realm's borders this week, at its price)
        let mut crossed = vec![([0.0; N], [0.0; N]); self.polities.len()];
        let arb = arbitrage();
        // Each border's terms (who trades, how open, at what prices) are set before the two
        // passes and do not change between them: worked out once (M8 slice 1), then the goods
        // move twice over the same lanes, in the same order as before.
        let mut lanes = Vec::new();
        {
            for a in 0..n {
                for &(b, sea) in &self.links_of[a] {
                    if b <= a {
                        continue;
                    }
                    let (ra, rb) = (&self.regions[a], &self.regions[b]);
                    if ra.mode == Mode::Collapsed || rb.mode == Mode::Collapsed || self.at_war(ra.polity, rb.polity) {
                        continue;
                    }
                    let foreign = ra.polity != rb.polity;
                    // a border is as shut as its more wary side wants it
                    let (sa_, sb_) = if foreign { (self.stance_toward(ra.polity, rb.polity, &modes), self.stance_toward(rb.polity, ra.polity, &modes)) } else { (0, 0) };
                    // (mercantilism shuts only the way in: see below)
                    let wary = |x: u8| if x == 3 { 0 } else { x };
                    let mut stance = wary(sa_).max(wary(sb_));
                    let mut ringed = false;
                    // Blockade: an owning order shuts its border on a commune it has ringed.
                    // (The player's own border stays hers to set.)
                    if foreign {
                        let shut = |c: &crate::history::Region, o: &crate::history::Region| {
                            c.mode == Mode::Communal && c.siege > 0.5 && matches!(modes[o.polity], Mode::Tributary | Mode::Capitalist | Mode::Directorate) && Some(o.polity) != me
                        };
                        if shut(ra, rb) || shut(rb, ra) {
                            stance = 2;
                            ringed = true;
                        }
                    }
                    // (nor does anything cross where one of the two holds an embargo: item 718)
                    if foreign && !self.ties.embargoes.is_empty() && self.embargoed(ra.polity, rb.polity).is_some() {
                        continue;
                    }
                    // the goods each side's border is open to by agreement, whatever its law says
                    // (item 716); a blockade stops them all the same
                    let (fa, fb) = if foreign && !ringed && !self.accords.is_empty() { (self.opened(ra.polity, rb.polity), self.opened(rb.polity, ra.polity)) } else { (0, 0) };
                    if stance == 2 && fa | fb == 0 {
                        continue;
                    }
                    let (pola, polb) = (ra.polity, rb.polity);
                    // a side's customs house: its own law's stance, if a law set it
                    let (ca, cb) = (if foreign && policy[pola].is_some() { sa_ } else { 0 }, if foreign && policy[polb].is_some() { sb_ } else { 0 });
                    let built = if sea { 1.0 + 0.2 * (ra.level(PORT) + rb.level(PORT)) as f64 } else { 1.0 + 0.25 * (ra.level(ROAD) + rb.level(ROAD)) as f64 };
                    // Embargo short of blockade (0.40): an owning realm alarmed by a commune on
                    // its border trades with it less, as far as it is alarmed (`war::ALARM_EMBARGO`).
                    let embargo = if foreign && (ra.mode == Mode::Communal) != (rb.mode == Mode::Communal) {
                        let (c, o) = if ra.mode == Mode::Communal { (ra, rb) } else { (rb, ra) };
                        if o.alarm > 0.0 { 1.0 - crate::war::alarm_tune(3) * self.alarm_toward(o.polity, c.polity) } else { 1.0 }
                    } else {
                        1.0
                    };
                    // (and as open as the week's weather leaves the roads or the sea: `weather.rs`)
                    // (a tariff's door is each good's own, item 715; a custom's toll is one for all)
                    let door: [f64; N] = std::array::from_fn(|g| {
                        let side = |s: u8, c: u8, p: usize, free: u8| if free & (1 << g) != 0 { 1.0 } else if s == 2 { 0.0 } else if s != 1 { 1.0 } else if c == 1 { crate::customs::lets_in(steps[p][g]) } else { TOLLS_OPEN };
                        if stance >= 1 { side(sa_, ca, pola, fa).min(side(sb_, cb, polb, fb)) } else { 1.0 }
                    });
                    let way = self.wx.way(a, b, sea);
                    let wide: [f64; N] = std::array::from_fn(|g| if (fa | fb) & (1 << g) != 0 { door[g] * crate::balance::sheet().accord_widens } else { door[g] });
                    let open = wide.map(|d| (if foreign { 0.3 } else { 0.6 } * if sea { 1.2 } else { 1.0 } * d * built * embargo).min(0.95) * way);
                    let (da, db) = (ra.market.demand, rb.market.demand);
                    let (pa, pb) = (ra.market.price, rb.market.price);
                    lanes.push((a, b, sea, foreign, door, fa, fb, sa_, sb_, ca, cb, pola, polb, open, da, db, pa, pb));
                }
            }
        }
        let drives: Vec<[f64; N]> = (0..self.polities.len()).map(|p| if by_good && matches!(policy[p], Some(1) | Some(3)) { self.customs_drive(p, steps[p], broke[p]) } else { [0.0; N] }).collect();
        // (and an agreement draws hands to what a realm sells under it: `Sim::accord_drives`)
        let drives = self.accord_drives(drives);
        // (what each lane carried, both passes, kept for the map: `Sim::carried`)
        let mut carried = vec![[0.0; N]; lanes.len()];
        // (and what the merchants made on it: `carriers.rs`)
        let mut hauled = vec![0.0; lanes.len()];
        // (what sellers with weight in the world's make asked over the price: `standing.rs`)
        let shares = if crate::standing::on() { self.world_shares() } else { vec![] };
        let mut asked: Vec<crate::carriers::Asked> = vec![];
        for _pass in 0..2 {
            for (li, &(a, b, _sea, foreign, door, fa, fb, sa_, sb_, ca, cb, pola, polb, open, da, db, pa, pb)) in lanes.iter().enumerate() {
                    for g in 0..N {
                        let open = open[g];
                        let (sa, sb) = (avail[a][g] - da[g], avail[b][g] - db[g]);
                        let mut q = if sa > 0.0 && sb < 0.0 { open * sa.min(-sb) } else if sb > 0.0 && sa < 0.0 { -open * sb.min(-sa) } else { 0.0 };
                        // and the merchants carry from where it is cheap to where it is dear
                        // (item 88, `ARBITRAGE`), out of what is left at the cheap end
                        let gap = (pb[g] - pa[g]) / (pa[g] + pb[g]).max(1e-6);
                        let (mut moved, mut all) = (0.0, 0.0);
                        if arb > 0.0 && gap.abs() > ARB_FRICTION {
                            let from = if gap > 0.0 { a } else { b };
                            let left = (avail[from][g] - q * if from == a { 1.0 } else { -1.0 }).max(0.0);
                            let vol = 0.5 * (avail[a][g] + avail[b][g]);
                            let carry = (arb * open * (gap.abs() - ARB_FRICTION) * vol).min(ARB_SHARE * left);
                            q += if gap > 0.0 { carry } else { -carry };
                            (moved, all) = (carry, q.abs());
                        }
                        // a mercantile realm lets a quarter in, where the border is otherwise open
                        let into_a = q < 0.0;
                        let (free_a, free_b) = (fa & (1 << g) != 0, fb & (1 << g) != 0);
                        if foreign && door[g] == 1.0 && !(if into_a { free_a } else { free_b }) && ((into_a && sa_ == 3) || (!into_a && sb_ == 3)) {
                            q *= if (if into_a { ca } else { cb }) == 3 { crate::customs::lets_in(steps[if into_a { pola } else { polb }][g]) } else { TARIFF_OPEN };
                        }
                        // (a bounty: the realm it leaves pays the carrier, and more is carried,
                        // as far as there is any left to carry)
                        let (out, from) = if into_a { (polb, b) } else { (pola, a) };
                        if foreign && steps[out][g] < 0 && (if into_a { cb } else { ca }) == 3 && !broke[out] {
                            let (widens, pays) = crate::customs::bounty(steps[out][g]);
                            q = q.signum() * (q.abs() * widens).min(avail[from][g].max(0.0)).max(q.abs());
                            paid[out] += pays * q.abs() * 0.5 * (pa[g] + pb[g]);
                        }
                        let value = q.abs() * 0.5 * (pa[g] + pb[g]);
                        let toll = TOLL * q.abs() * 0.5 * (pa[g] + pb[g]);
                        if (ca == 1 || (ca == 3 && into_a)) && steps[pola][g] > 0 && !free_a {
                            tariff[pola] += toll;
                        }
                        if (cb == 1 || (cb == 3 && !into_a)) && steps[polb][g] > 0 && !free_b {
                            tariff[polb] += toll;
                        }
                        if foreign {
                            let into = if into_a { pola } else { polb };
                            crossed[into].0[g] += value;
                            crossed[out].1[g] += value;
                        }
                        // (of what crossed in the end, duties and bounties and all, the part the
                        // merchants moved: they keep the gap past the friction on it)
                        if foreign && moved > 0.0 && all > 1e-12 {
                            hauled[li] += (moved * q.abs() / all).min(q.abs()) * (gap.abs() - ARB_FRICTION) * (pa[g] + pb[g]);
                        }
                        if foreign && !shares.is_empty() && value > 0.0 {
                            let (seller, buyer, to) = if into_a { (polb, pola, a) } else { (pola, polb, b) };
                            let over = crate::standing::margin(shares[seller][g], shares[buyer][g], crate::triangles::trust(&self.regions[from]));
                            if over > 0.0 {
                                asked.push(crate::carriers::Asked { from, to, g, pays: over * value });
                            }
                        }
                        avail[a][g] -= q;
                        avail[b][g] += q;
                        carried[li][g] += q;
                        self.regions[a].market.imports[g] -= q;
                        self.regions[b].market.imports[g] += q;
                        if foreign {
                            self.regions[a].market.abroad[g] -= q;
                            self.regions[b].market.abroad[g] += q;
                        }
                    }
            }
        }
        let hauled: Vec<(usize, usize, bool, f64)> = lanes.iter().zip(hauled).filter(|(l, x)| l.3 && *x > 0.0).map(|(l, x)| (l.0, l.1, l.2, x)).collect();
        self.carried = lanes.iter().zip(carried).map(|(l, q)| (l.0, l.1, l.2, q)).collect();
        self.ties_week();
        self.carry_week(hauled, asked);
        // 3. prices, where labour goes next year, and what shortage does to people
        let crafts: Vec<i8> = (0..self.polities.len()).map(|p| self.crafts_law(p)).collect();
        for i in 0..n {
            let r = &mut self.regions[i];
            // (the guilds' limits lifted by law, item 275: under the lords only, where they stand)
            r.crafts = if r.mode == Mode::Tributary { crafts.get(r.polity).copied().unwrap_or(0) } else { 0 };
            let slow = match r.mode {
                Mode::Tributary | Mode::Collapsed => 0.5,
                _ => 1.0,
            };
            let bins = r.level(GRANARY) as f64;
            // the granary and the warehouse: surplus is kept, shortage draws it down
            for g in 0..N {
                let d = r.market.demand[g];
                let gap = d - avail[i][g];
                if gap > 0.0 {
                    let out = gap.min(r.market.stock[g]);
                    r.market.stock[g] -= out;
                    avail[i][g] += out;
                } else {
                    let keep = if g == GRAIN { 0.9 } else { 0.5 };
                    let room = if g == GRAIN { 1.0 + 0.5 * bins } else { 1.0 };
                    r.market.stock[g] = (r.market.stock[g] + keep * -gap).min(d * CALLS as f64 * room);
                }
                // a tenth spoils each year; grain in a granary keeps twice as long per bin
                let rot: f64 = if g == GRAIN { 0.1 / (1.0 + bins) } else { 0.1 };
                r.market.stock[g] *= rot_weekly(rot);
            }
            let mine = Some(r.polity) == me;
            // (the old free favour, for `STRATA_HANDS=off` only)
            let favoured = if mine || crate::rulers::hands() { None } else { rulers_priority(modes[r.polity], hungry[r.polity]) };
            let mut push: [f64; N] = std::array::from_fn(|g| hand_strength(hands[r.polity][g], broke[r.polity]));
            // (a duty or a bounty on one good more than on the rest draws hands to it, as a
            // subsidy does, as far as the good crosses at all: `Sim::customs_drive`)
            let drive = &drives[r.polity];
            for g in 0..N {
                if drive[g] != 0.0 {
                    push[g] += drive[g];
                }
            }
            let prod = productivity(r);
            // labour moves toward what is wanted: fast where profit or a plan steers it,
            // slowly where custom does
            let mut need = [0.0; N];
            let mut need_sum = 0.0;
            let mut pw = 0.0;
            let mut dw = 0.0;
            for g in 0..N {
                let d = r.market.demand[g].max(1e-6);
                let a = avail[i][g].max(1e-6);
                r.market.shortage[g] = (1.0 - a / d).clamp(0.0, 1.0);
                // prices move in weeks, not years: three times the old yearly pace
                r.market.price[g] = (r.market.price[g].dpow(1.0 - 0.45 * DT) * (d / a).dpow(0.9 * DT)).clamp(0.25, 6.0);
                // labour this good would need to meet its demand at home, net of what trade brings
                need[g] = ((d - r.market.imports[g].max(0.0) * 0.5) / prod[g]).max(0.0);
                need_sum += need[g];
                pw += r.market.price[g] * d;
                dw += d;
            }
            // prices are relative: the average good costs 1
            let level = (pw / dw.max(1e-6)).max(0.05);
            for g in 0..N {
                r.market.price[g] = (r.market.price[g] / level).clamp(0.25, 6.0);
            }
            // what an hour here fetches in each trade, against the average hour (item 88)
            let pull = match r.crafts {
                1 => FREE_PULL.max(value_pull(r.mode)),
                -1 => BOUND_PULL,
                _ => value_pull(r.mode),
            };
            // (a subsidy is paid on what is made, and a levy takes a share of it: both are part
            // of what the hour fetches)
            // (and so is a bounty, on the share of it that is sold abroad)
            let aided: [f64; N] = std::array::from_fn(|g| if steps[r.polity][g] < 0 && !broke[r.polity] { crate::customs::bounty(steps[r.polity][g]).1 } else { 0.0 });
            let sent: [f64; N] = std::array::from_fn(|g| (-r.market.abroad[g] / r.market.supply[g].max(1e-6)).clamp(0.0, 1.0));
            let ret: [f64; N] = std::array::from_fn(|g| {
                let h = hands[r.polity][g];
                let paid = if h > 0 && !broke[r.polity] { 1.0 + SUBSIDY[h as usize] } else if h < 0 { 1.0 - TAKE[(-h) as usize] } else { 1.0 };
                r.market.price[g] * prod[g] * paid * (1.0 + aided[g] * sent[g])
            });
            let mean_ret = (0..N).map(|g| need[g] * ret[g]).sum::<f64>() / need_sum.max(1e-6);
            let mut total = 0.0;
            for g in 0..N {
                let mut target = need[g] / need_sum.max(1e-6) * if favoured == Some(g) { 1.6 } else { 1.0 };
                if pull > 0.0 {
                    target *= (ret[g] / mean_ret.max(1e-6)).clamp(0.2, 5.0).dpow(pull);
                }
                // a subsidy draws hands as a favoured good does; a levy leaves the trade as it was
                if push[g] > 0.0 {
                    target *= 1.0 + 0.6 * push[g];
                }
                // jobs draw hands: a building with room pulls people toward it, past what demand asks
                if r.counted {
                    let room = r.plant[g] * r.room_per(g) / r.pop.max(1.0);
                    target += crate::plant::PULL * (room - r.market.alloc[g]).max(0.0);
                }
                r.market.alloc[g] = (r.market.alloc[g] + 0.22 * DT * slow * (target - r.market.alloc[g])).max(0.01);
                total += r.market.alloc[g];
            }
            for g in 0..N {
                r.market.alloc[g] /= total;
            }
            let need_here = needs(heat(r));
            let m = &r.market;
            let cost: f64 = need_here.iter().map(|(g, need)| need * m.price[*g]).sum::<f64>() / BASKET;
            let unmet: f64 = need_here.iter().map(|(g, need)| need * m.shortage[*g]).sum::<f64>() / BASKET;
            let (lux, tools, grain) = (m.shortage[LUX], m.shortage[TOOLS], m.shortage[GRAIN]);
            // the share of the basket that comes from abroad, and pays the customs house
            // (each good as far as a duty stands on it: item 715)
            let duty: [f64; N] = if shelter[r.polity] { steps[r.polity].map(crate::customs::shelters) } else { [0.0; N] };
            let abroad_need = r.abroad_need(&duty);
            // (a cartel sells over the price of production: the same wage buys less, item 514)
            r.market.living_cost = cost * (1.0 + crate::triangles::MONOPOLY_PRICE * crate::triangles::trust(r));
            // bread first: empty stalls are hunger whatever the wage says
            // hunger from the market is a rolling year of empty stalls and dear bread
            let was = r.market.want;
            // relief grain is given, not sold: it reaches the people the wage never fed
            // and stores sold off for coin are bread that is not there when the stalls run short
            let mut relief = if r.market.relief > 0 {
                r.market.relief -= 1;
                0.18
            } else if r.market.relief < 0 {
                r.market.relief += 1;
                -0.18
            } else {
                0.0
            } + match favoured {
                // a realm that grows more grain than it is asked for eats; one that is warm needs less
                Some(GRAIN) => 0.10,
                Some(FUEL) => 0.08,
                _ => 0.0,
            } - if shelter[r.polity] { SHELTER_DEAR * (4.0 * abroad_need).min(1.0) } else { 0.0 };
            relief += 0.10 * push[GRAIN] + 0.08 * push[FUEL];
            // a granary covers part of what the stalls lack
            let covered = 1.0 + 1.5 * r.level(GRANARY) as f64;
            r.market.want += 2.0 * DT * (0.45 * unmet / covered + 0.12 * (cost - 1.0).clamp(0.0, 2.0) - relief - was);
            // What the favoured good is for. Pushing a sector past what demand asks for is a
            // decision about what the realm is: fed, warm, clothed, tooled, armed, flattered or watched.
            match favoured {
                // (fuel, ore and tools show in what the realm turns out: see `favoured_yield`)
                Some(CLOTH) => r.sway(-0.05 * DT),
                Some(ARMS) => {
                    if let Some(e) = r.exploited() {
                        r.classes[e].org *= 1.0 - 0.06 * DT;
                    }
                    if let Some(k) = r.ruling() {
                        r.classes[k].org = (r.classes[k].org + 0.04 * DT * (1.0 - r.classes[k].org)).min(0.99);
                    }
                }
                Some(LUX) => {
                    if let Some(k) = r.ruling() {
                        r.classes[k].org = (r.classes[k].org + 0.16 * DT * (1.0 - r.classes[k].org)).min(0.99);
                    }
                    // and everyone else can see what the works are busy with instead of bread
                    r.sway(0.05 * DT);
                }
                Some(DATA) => {
                    // in the rulers' hands, data is what is known about everyone
                    if let Some(e) = r.exploited() {
                        r.classes[e].clarity *= 1.0 - 0.05 * DT;
                        r.classes[e].org *= 1.0 - 0.02 * DT;
                    }
                }
                _ => {}
            }
            // The state's hand does for each good what favouring it does, by its strength, and
            // a levy does the opposite: cloth calms or chafes, arms and luxuries tighten or
            // loosen the rulers, data watches the ruled or leaves them unwatched.
            if push.iter().any(|x| *x != 0.0) {
                // (luxuries made past demand are the rulers' and everyone sees it; where there
                // are no rulers' tables to envy, comforts are everyone's and a levy on them is
                // austerity for all)
                let envy = if r.mode == Mode::Communal { -push[LUX] } else { push[LUX] };
                r.sway((-0.05 * push[CLOTH] + 0.05 * envy) * DT);
                let watch = if push[DATA] < 0.0 { BLIND * push[DATA] } else { push[DATA] };
                let armed = if push[ARMS] < 0.0 { DISARM * push[ARMS] } else { push[ARMS] };
                if let Some(e) = r.exploited() {
                    let c = &mut r.classes[e];
                    c.org = lean(c.org, (-0.06 * armed - 0.02 * watch) * DT);
                    c.clarity = lean(c.clarity, -0.05 * watch * DT);
                }
                if let Some(k) = r.ruling() {
                    r.classes[k].org = lean(r.classes[k].org, (0.04 * armed + 0.16 * push[LUX]) * DT);
                }
            }
            r.market.push = push;
            // a tariff shelters the works at home, and the people pay for it at the stalls
            r.market.favoured = favoured;
            r.market.sheltered = shelter[r.polity];
            r.market.duty = duty;
            r.market.shelter = if duty == [1.0; N] { 1.0 } else { (0..N).map(|g| r.market.alloc[g] * duty[g]).sum() };
            // (works with a market abroad run fuller than the home market alone would let them:
            // the glut is sold off, and the treasury pays for the selling)
            r.market.outlet = if aided == [0.0; N] { 0.0 } else { crate::balance::sheet().bounty_outlet * (0..N).map(|g| aided[g] * sent[g] * r.market.alloc[g]).sum::<f64>() };
            r.deprivation = (r.deprivation + r.market.want - was).clamp(0.0, 1.0);
            r.sway(DT * (0.02 * grain + 0.01 * unmet));
            // investment that finds no tools to buy is not investment
            r.tools *= 1.0 - 0.012 * tools * DT;
            if let Some(k) = r.ruling() {
                r.classes[k].org = (r.classes[k].org - 0.004 * lux * DT).max(0.02);
            }
        }
        for p in 0..self.polities.len() {
            if !(levied[p] > 0.0 || paid[p] > 0.0 || tariff[p] > 0.0) {
                continue;
            }
            let base: f64 = self.regions.iter().filter(|r| r.polity == p).map(|r| r.output).sum();
            if Some(p) == me {
                if let Some(seat) = self.seat.as_mut() {
                    if tariff[p] > 0.0 {
                        seat.gain(crate::player::B_TARIFF, 1000.0 * tariff[p] / base.max(1.0));
                    }
                    if levied[p] > 0.0 {
                        seat.gain(crate::player::B_LEVY, 1000.0 * levied[p] / base.max(1.0));
                    }
                    if paid[p] > 0.0 {
                        seat.spend(crate::player::B_SUBSIDY, (1000.0 * paid[p] / base.max(1.0)).min(seat.funds().max(0.0)));
                    }
                }
            } else {
                let x = &mut self.polities[p].purse;
                x.treasury += 1000.0 * (levied[p] + tariff[p]) / base.max(1.0);
                x.treasury -= (1000.0 * paid[p] / base.max(1.0)).min(x.funds().max(0.0));
            }
        }
        self.customs = (0..self.polities.len()).map(|p| if by_good && matches!(policy[p], Some(1) | Some(3)) { self.customs_felt(p, steps[p]) } else { self.customs_felt(p, [0; N]) }).collect();
        let week = 1.0 / CALLS as f64;
        for p in 0..self.polities.len() {
            let x = &mut self.polities[p].purse;
            for g in 0..N {
                x.came[g] += week * (crossed[p].0[g] * CALLS as f64 - x.came[g]);
                x.went[g] += week * (crossed[p].1[g] * CALLS as f64 - x.went[g]);
            }
            x.customs = self.customs[p].set;
            if Some(p) != me {
                x.hand = hands[p];
            }
        }
    }
}
