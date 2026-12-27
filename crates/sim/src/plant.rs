//! Buildings: where the work is done.
//!
//! Thesis (Victoria 3): an economy is its buildings. Each level gives work to so many hands,
//! what is not built is not made, and the ruler's main verb is "build".
//! Counter: this world already works without them. Labour drifts to what is wanted, most of
//! the map is not the player's, and a world that stands still until somebody queues a farm is
//! not history. A build menu laid over that would be a shop of flat bonuses.
//! Synthesis: every trade has two ways of working. At home: the strip, the hand loom, the pit
//! dug with a spade. And in a building: the farm, the mill, the mine, where the same hands
//! turn out more than twice as much. A level gives room to a fixed number of hands, so a growing
//! people outgrows what was built for it. Hands move toward buildings with room, so what is
//! built decides what the realm makes, past what the market alone would ask for.
//!
//! Since 0.26 this runs in every realm, not only the player's (item 291). Rulers and owners
//! everywhere build at the usual pace by themselves: room for half the hands in every trade,
//! following the trade up and down. What a ruler orders goes beyond that and stands whatever
//! the trade does, through a change of order and through a conquest. Only the player orders
//! buildings so far: other rulers keep to the usual pace until they are given the same verb.
//!
//! Copied from Victoria 3: levels, a construction queue worked a few sites at a time, an
//! employment bar for each building, and building that goes on without the ruler (their
//! investment pool; here, the usual pace), production methods (0.60) and economy of scale
//! (0.69, `SCALE`, on the levels built past the usual pace).
//! Ownership began in 0.35 (`owners.rs`): who holds each level is kept, and not yet read.

use crate::goods::{FUEL, MONTHS, N, ORE, TOOLS};
use crate::history::{Region, Sim};
use crate::society::{ClassKind, Mode};

/// Working people a level gives room to.
pub const HANDS: f64 = 100.0;
/// How many more hands a level of the Fuel works or the Mine holds than a level of other works.
/// Thesis (to 0.133): every level is a hundred hands, a pit like a mill. Counter, measured once
/// the trades acted (0.134): colliers and miners gather, organise, strike and die, and at a
/// hundred hands a level the coal and ore a pit adds no longer outweighed what its town costs,
/// so either building read 7-11% in the bite gate (rule 295), whatever its price. Synthesis:
/// coal and ore were dug by many hands with little machinery, so a pit level holds half again
/// as many. More fuel and ore for a level, and a bigger pit town to reckon with: 16-17% on two
/// paired runs over sixteen worlds, both buildings.
pub const PIT: f64 = 1.5;
/// `PIT` for the pits, 1 for every other building.
pub fn pit(g: usize) -> f64 {
    if g == crate::goods::FUEL || g == crate::goods::ORE {
        PIT
    } else {
        1.0
    }
}
/// The share of every trade's hands that is housed where nobody is counting: the pace at
/// which rulers and owners have always built. At this share a region turns out exactly what
/// it did before buildings were counted.
pub const HOUSED0: f64 = 0.5;
/// What a pair of hands turns out at home and in a building, against the old average of 1.
pub const COTTAGE: f64 = 0.6;
pub const HOUSED: f64 = 1.4;
/// How much wider the gap between home and building is for fine goods: a craftsman at home
/// turns out `COTTAGE - FINE`, one in an atelier `HOUSED + FINE`. Glass, print and drink are
/// the trades where the division of labour in one workshop does most (Marx's manufacture, and
/// Smith's pins before him). At the usual half housed a region still turns out exactly what
/// it did. Added at 0.33.0: the Atelier read 9% on the bite check, and Raven's rule of that
/// day is that an option matters by 15% when made. Data too, since 0.89 (the Archive read 9% on
/// the gate's worlds and in one set of three others): the clerks' office is where the division
/// of mental labour was first done, de Prony's tables cut among sixty computers who only added,
/// which Babbage took as his model (On the Economy of Machinery and Manufactures, 1832, ch. 19).
/// It reads 17% to 21% in four sets of worlds.
pub const FINE: f64 = 0.3;
/// What powered work adds in the Mine beyond any other trade (0.68). The first engines were
/// built to pump mines dry (Newcomen, 1712; Watt's first customers were Cornish tin mines):
/// below the water table a pit worked by hand is drowned, and one with a pump goes on down.
/// Added when the councils' shorter day left the Mine at 10% on the bite check.
pub const PUMP: f64 = 0.35;
/// What a shaft adds to what a housed hand digs, and a pit takes from one that is not, as
/// `FINE` does for fine goods (0.89, item 295). Thesis: a mine is a building like any other,
/// and a level adds what a level of any trade adds. Counter: hand-dug pits and bell pits reach
/// only the ore near the surface and flood below it; the shaft, the adit and the winding gear
/// are what open the seam (Agricola, De re metallica, 1556). A level of Mine that added only
/// what a weaving shed adds read 7% to 9% on the bite check in three sets of worlds at 0.89,
/// and a larger pump (0.5, 0.6, which helps only powered work) read 14% in one and 7% and 9%
/// in others. Synthesis: hands in pits dig `COTTAGE - DEEP`, hands in shafts `HOUSED + DEEP`;
/// at the usual half housed a region digs what it did. Measured at 0.45: 15%, 23% and 21%.
pub const DEEP: f64 = 0.45;
/// Economy of scale (item 228, 0.69), after Victoria 3, where every level past the first adds a
/// share to a building's throughput, to a cap. Thesis (Victoria 3): concentrate a trade and it
/// turns out more a hand. Counter: here the usual pace already builds in proportion to the
/// people, so a bonus on every level would make a crowded region richer for being crowded, a
/// flat gift and not a choice (why slice 1 dropped it), and the usual pace would no longer turn
/// out what it did. Synthesis, after Marx on cooperation and manufacture (Capital I, chapters
/// 11 and 12) and Smith's market that limits the division of labour: scale is what is gathered
/// past what the people's own numbers raise, a trade made the region's specialty. Each level
/// over the usual adds `SCALE` to what a housed hand of that trade turns out, to `SCALE_MAX`.
pub const SCALE: f64 = 0.02;
pub const SCALE_MAX: f64 = 0.2;
/// What a housed hand of trade `g` turns out over the usual gain, and one at home under it.
/// (The forge joined the fine trades and the shaft with item 716: once tools also came in by
/// agreement, a Forge raised at home moved a realm by just under a tenth. As with the others,
/// a region at the usual half housed turns out what it did.)
fn extra(g: usize) -> f64 {
    match g {
        crate::goods::LUX | crate::goods::DATA => FINE,
        crate::goods::ORE => DEEP,
        crate::goods::TOOLS => crate::balance::sheet().forge_gain,
        _ => 0.0,
    }
}
/// Production methods (item 228), after Victoria 3, on the engine thread's reading of Marx
/// (Capital I, chapters 13 to 15: handicraft, manufacture, machinery). Thesis (Victoria 3):
/// every building has its methods, and the player picks the one that pays. Counter: under
/// capital the method is not anybody's lever; it is the technical composition of capital,
/// which the owners raise as they accumulate (`triangles::accumulate_law`), and Raven ruled on
/// 2 Dec that players get no lever on mechanisation there for now. Synthesis: one ladder, not
/// two. Under capital, capital's levels show the method its accumulation has reached
/// (`method_of_prod`) and draw that method's inputs; the gain is already in what its hands
/// turn out. The realm's own levels, and every level under the lords, the plan and the
/// councils, go by the method the realm picks: a housed hand turns out `METHOD_YIELD` times as
/// much, and the trade draws `METHOD_IN` of tools and fuel for each unit it makes. Short of
/// those inputs, the gain falls back toward working by hand.
pub const METHODS: [&str; 3] = ["By hand", "With tools", "Powered"];
/// (With tools 1.3 until 0.119: once people moved and a housed pithead kept its iron, the
/// councils' choice to work by hand read 10% on the bite gate, the gap between the two too narrow.)
/// (Powered 1.75 until 0.134: once powered trades gathered and endangered their hands, the
/// councils' choice to power read 10% on output a head.)
pub const METHOD_YIELD: [f64; 3] = [1.0, 1.4, 1.85];
/// Tools and fuel drawn for each unit a housed hand turns out, by method.
pub const METHOD_IN: [(f64, f64); 3] = [(0.0, 0.0), (0.06, 0.0), (0.08, 0.12)];
/// How much of a method's gain a shortage of its inputs takes, for each point short.
pub const METHOD_STARVED: f64 = 0.85;

/// The method capital's accumulation has reached, read from the plant's depth (`Region::prod`):
/// by hand under 1.5, with tools to 3, powered above.
pub fn method_of_prod(prod: f64) -> usize {
    if prod < 1.5 {
        0
    } else if prod < 3.0 {
        1
    } else {
        2
    }
}

/// The method a ruler nobody plays works its buildings by, and the one a new seat finds in
/// place. The lords by hand; the councils with tools; the plan, which lives on heavy
/// industry, powered; capital's realm with tools. A step lower while any region of the realm
/// is short of tools or fuel by a tenth.
/// Forces of production (item 25, after Victoria 3's production methods opened by technology):
/// the tools a head a realm must have before it can work its buildings by a method. Not a menu
/// of inventions: a realm that has not accumulated the tools cannot run powered works, whatever
/// it orders. Thesis: any realm could set any method from the first day. Counter: a powered
/// mill in a realm of hand tools is a mill with nothing to drive it; the forces of production
/// are what accumulation has built, not a choice. Synthesis: the realm's tools a head (its
/// people's average) opens each method; below it the works run one method lower.
pub const METHOD_TOOLS: [f64; 3] = [0.0, 1.2, 5.0];

/// The highest method a realm with `tools` a head can work by.
pub fn method_open(tools: f64) -> u8 {
    (0..3).rev().find(|&k| tools >= METHOD_TOOLS[k]).unwrap_or(0) as u8
}

pub fn method_habit(mode: Mode, short: bool) -> u8 {
    let m: u8 = match mode {
        Mode::Tributary | Mode::Collapsed => 0,
        Mode::Communal | Mode::Capitalist => 1,
        Mode::Directorate => 2,
    };
    if short { m.saturating_sub(1) } else { m }
}

/// How hard open room in a building pulls hands toward it, against what demand alone asks.
pub const PULL: f64 = 2.0;
/// What an army armed from arsenals gains over one armed from armourers' benches, and loses
/// when the arms trade has no building at all (see `Region::arsenal`).
pub const ARSENAL: f64 = 0.4;
/// How fast plentiful fine goods gather the rulers' unity, a year (see
/// `Region::furnished`): what the state's favour for luxuries does.
pub const ATELIER: f64 = 0.16;
/// What plentiful data adds to the rulers' propaganda (see `Region::on_file`). Propaganda
/// wears clarity at 0.03 a year for each point, so this is 0.05 a year where data is
/// plentiful: what the state's favour for data takes. (1.0 until 0.30.2; the Archive then
/// read 9 to 12% on the bite check; 5/3 until 0.119, when people moving and the pithead's iron
/// left data plentiful nearly everywhere and the Archive read 10% again.)
pub const FILES: f64 = 2.5;
/// What plentiful data takes from the organisation of the ruled each year, where there is a
/// state to keep files: the organisers are known, the lists are kept, and a meeting costs more
/// to hold (see `Region::on_file`). Added at 0.65.0: the Archive read 10% on the bite check
/// once capital's growth was retuned (item 295); 0.03 until 0.119; 0.07 in 0.121, when the
/// border laws left the Archive at 9.7% on CI's bite check; 0.05 again from 0.123, counted past plenty by `KNOWN_MAX`.)
pub const FILES_ORG: f64 = 0.05;
/// How far past plenty the police's files keep counting (see `Region::known`).
pub const KNOWN_MAX: f64 = 2.0;
/// How much more a coin must buy than at par for a good to count as plentiful (see
/// `Region::plenty`): about a seventh more, which is a price an eighth under par. (A quarter
/// more until 0.30.2: the Atelier and Archive then read 9 to 12% on the bite check, flipping
/// under the bar with any change to the world.)
pub const PLENTY: f64 = 0.15;
/// How much faster tools a head grow in a year when every toolmaker has room in a forge, and
/// how much slower when none has.
pub const FORGE: f64 = 0.012;
/// Ore worked where it is dug (item 418, Raven's cards of 5 Dec, "Smelt at the pithead", then
/// "Draft a stronger pithead channel"). Thesis: ore is a raw material, and what it is worth is
/// settled where it is sold. Counter: once people can move, a Mine's jobs and wages are matched
/// by neighbours moving in and its ore sells to the world, so a Mine changed its own region by 4
/// to 8% on the bite gate. A growth rate like `FORGE`'s (0.012 a year) moved it 4% and, compounded
/// over three centuries, tripled late tools a head and pushed late capital's hunger out of band.
/// Synthesis: a level, not a rate. Where the shafts are housed, smelter and smithy stand at the
/// pithead and the iron stays: the region holds more tools a head, by up to `SMELT` where housed
/// miners are a tenth of its hands (`SMELT_REF`), less where they are fewer. It is a stock held,
/// not a pace, so it lifts a mining region once and does not compound; when the shafts empty, it
/// is lost again.
pub const SMELT: f64 = 0.25;
pub const SMELT_REF: f64 = 0.1;
/// Jobs. How far the middle strata shrink or swell as buildings take over a trade: under
/// capital, people working on their own account; under the lords, the traders of the towns.
pub const OWN_ACCOUNT: f64 = 0.75;
/// How far the cadre grows with the plant it has to run (councils and the Directorate).
pub const OFFICES: f64 = 0.5;
/// How fast buildings standing short of hands take on the unwaged, a year, per share of the
/// people the empty room could hold.
pub const HIRING: f64 = 0.6;
/// What gathering people under one roof adds to their organisation each year, fully housed.
pub const GATHERED: f64 = 0.006;
/// Politics. What a strike takes out of the buildings, as a share of housed hands for each
/// point of the cause's strength: a strike, and a rising.
pub const STRUCK: [f64; 2] = [0.2, 0.45];
/// What built-up towns add each year to the organisation of the traders who live by them,
/// and what a grown plant adds to the unity of the cadre that runs it, fully built.
pub const TOWNS_ORGANISE: f64 = 0.012;
pub const OFFICES_HARDEN: f64 = 0.012;
/// Sites an owners' pool or a fund abroad works at once; the rest of the queue waits its turn.
/// (A realm's own builders work `sites_for` its regions.)
pub const SITES: usize = 2;
/// Sites the builders of a realm of `regions` work at once: the balance sheet's `sites_base`,
/// and `sites_per_region` more for each region it holds (item 571). A realm of many provinces
/// has many gangs of builders.
pub fn sites_for(regions: usize) -> usize {
    let b = crate::balance::sheet();
    ((b.sites_base + b.sites_per_region * regions as f64).floor() as usize).max(1)
}
/// Orders the queue holds.
pub const QUEUE: usize = 30;
/// The most of those who live by owning that can be landlords. Under a half, so that capital
/// stays the larger of the two ruling classes and is the one a change of order carries over.
pub const LANDLORDS: f64 = 0.4;
/// The share of the owners' table that must be ground rent for the landlords to be a class.
pub const LANDED_CLASS: f64 = 0.02;

/// Buildings that only the ruler may raise or hold under an order, until a law opens them
/// (item 275, slice 3). Thesis: who may sink a shaft is a question of profit, as for any trade.
/// Counter: under the lords it was a question of right. The ore under the ground was the
/// prince's regale, the Bergregal of the German lands; a lord who dug without the prince's
/// grant dug for the prince. Synthesis: under the lords a mine is the ruler's to raise; the
/// lords may hold one only when a law of mining freedom (the Bergfreiheit of the mining towns)
/// opens the ground to whoever finds the ore and pays the tithe.
pub const CROWN_ONLY: &[(Mode, usize)] = &[(Mode::Tributary, ORE)];

pub struct Def {
    pub name: &'static str,
    /// What the same trade is called when it is done at home.
    pub home: &'static str,
    pub months: f64,
    /// Treasury a month while building. Thesis (0.12): a level is cheap, so the ruler's limit is
    /// the queue. Counter, measured when every realm was given a treasury: a level cost 2 to 9
    /// in all against a yearly take of 30 to 170, so money limited nobody and any ruler free
    /// to order had the realm built out in two generations. Counter to the counter: at what
    /// equipping a hundred hands would really cost, ten times as much, a builder's line under
    /// capital gained 5.2% a year against a steward's 5.0%, and building no longer paid.
    /// Synthesis: three times the old price. A level is 7 to 27 in all, a real slice of a
    /// year's take, the queue is paced by money, and a builder's line still climbs twice as
    /// fast as a steward's (9.6% against 4.6%, 48 worlds).
    pub cost: f64,
    /// Share of the region's monthly output it draws as tools, ore and fuel while building.
    pub draw: f64,
    pub help: &'static str,
}

/// One building for each good, in the order of `goods::NAMES`.
pub const DEFS: [Def; N] = [
    Def { name: "Farm", home: "strips and gardens", months: 1.5, cost: 4.5, draw: 0.004, help: "Enclosed fields, barns and a threshing floor. Grain is hunger's first answer: build farms where people go short of bread." },
    Def { name: "Fuel works", home: "woodcutting and scavenging", months: 2.0, cost: 2.5, draw: 0.006, help: "Coal faces, charcoal ovens, cell-breaking sheds. Homes burn fuel, and so do the forges and arsenals." },
    Def { name: "Mine", home: "hand-dug pits", months: 2.25, cost: 4.5, draw: 0.007, help: "Shafts, pumps and a tramway. Ore feeds the forges and arsenals; without it they stand idle. Rich only where the ground is." },
    Def { name: "Weaving mill", home: "spinning and weaving at home", months: 2.0, cost: 6.0, draw: 0.006, help: "Looms under one roof. Cloth is a need for everyone and a comfort for those with money left over." },
    Def { name: "Forge", home: "smiths and tinkers", months: 3.0, cost: 9.0, draw: 0.010, help: "Furnaces, lathes and a pattern shop. Tools are what investment buys: a realm short of them cannot grow, and every building site eats them." },
    Def { name: "Arsenal", home: "armourers' benches", months: 3.0, cost: 9.0, draw: 0.010, help: "Powder mills and gun shops. The state buys arms; an army short of them fights worse." },
    Def { name: "Atelier", home: "craft work at home", months: 2.0, cost: 7.5, draw: 0.006, help: "Glass, print, drink, fine goods. What the comfortable buy. Where they are cheap a ruling class is kept in them and holds together; one short of them loses its unity." },
    Def { name: "Archive", home: "scavengers and copyists", months: 2.5, cost: 7.5, draw: 0.006, help: "Recovered machines, clerks and wires. Data is bought by the rich and by the state, and it is what is known about everyone: where it is cheap the state buys more of it, and the ruled see less clearly." },
];

/// An order in the realm's construction queue: one more level of a building in a region.
#[derive(Clone, Debug)]
pub struct Site {
    pub region: usize,
    pub good: usize,
    /// Whose it will be when it stands (`owners::STATE` for a treasury's order).
    pub owner: usize,
    /// Months of work done; finished at the building's `months`.
    pub done: f64,
}

impl Region {
    /// The levels of building `g` the ground still has room for here (`land.rs`): infinite
    /// where the ground sets no limit, below 0 where history built past it on older rules.
    pub fn room(&self, g: usize) -> f64 {
        match &self.land {
            Some(l) => l.cap[g] - self.plant[g],
            None => f64::INFINITY,
        }
    }

    /// Whether the ground has no room left for one more level of building `g` here (half a
    /// level of room counts as room: a level is raised whole and rounds the ground's figure).
    pub fn full(&self, g: usize) -> bool {
        self.room(g) < 0.5
    }

    /// The most levels of building `g` the ground holds here.
    pub fn cap(&self, g: usize) -> f64 {
        self.land.as_ref().map_or(f64::INFINITY, |l| l.cap[g])
    }

    /// People working in trade `g` here.
    pub fn hands(&self, g: usize) -> f64 {
        self.market.alloc[g] * self.pop
    }

    /// What the usual pace of building puts up for trade `g` here: room for exactly half its
    /// hands (so a part of a level: a barn half raised). A seat that orders nothing is then
    /// exactly as well off as a region nobody counts.
    pub fn usual(&self, g: usize) -> f64 {
        HOUSED0 * self.hands(g) / (HANDS * pit(g))
    }

    /// Levels of the building for good `g`. Where nobody is counting, the usual.
    pub fn levels(&self, g: usize) -> f64 {
        if self.counted {
            self.plant[g]
        } else {
            self.usual(g)
        }
    }

    /// The hands a level of building needs here: `HANDS`, and under capital fewer as owners
    /// deepen the plant (`triangles::accumulate_law`).
    /// The hands a level of the building for good `g` holds here: `hands_per`, and half again
    /// in the pits (`PIT`).
    pub fn room_per(&self, g: usize) -> f64 {
        self.hands_per() * pit(g)
    }

    pub fn hands_per(&self) -> f64 {
        if self.mode == crate::society::Mode::Capitalist && crate::triangles::law_on() {
            HANDS / self.prod.max(1.0)
        } else {
            HANDS
        }
    }

    /// The share of the trade's hands that have room in a building (0 to 1).
    pub fn housed(&self, g: usize) -> f64 {
        if !self.counted {
            return HOUSED0;
        }
        let hands = self.hands(g);
        if hands <= 0.0 {
            1.0
        } else {
            (self.plant[g] * self.room_per(g) / hands).min(1.0)
        }
    }

    /// The share of the building's room that is filled (its employment bar, 0 to 1).
    pub fn staffed(&self, g: usize) -> f64 {
        let room = self.levels(g) * self.room_per(g);
        if room <= 0.0 {
            0.0
        } else {
            (self.hands(g) / room).min(1.0)
        }
    }

    /// What the buildings do to what the trade turns out, against the old average of 1.
    /// Exactly 1 where nobody is counting.
    pub fn plant_yield(&self, g: usize) -> f64 {
        if !self.counted {
            return 1.0;
        }
        let h = self.housed(g);
        // fine goods and files gain most from many hands under one roof, and lose most without
        // it; ore
        // most of all from a shaft against a pit (`DEEP`)
        let fine = extra(g);
        // (hands out on strike leave their buildings standing empty: see `struck`)
        (COTTAGE - fine) * (1.0 - h) + (HOUSED + fine) * h * (1.0 - self.struck) * self.method_gain(g) * self.scale(g)
    }

    /// What a level of the building for good `g` is worth here, for choosing where to order
    /// one: what a hand of the trade turns out from this ground (`goods::productivity`) at what
    /// the good sells for. (Not 0 where the trade is housed already: room draws hands to the
    /// trade, and past the usual pace there is scale. Measured: with that rule the Mine read 14%.)
    ///
    /// Item 242 (0.71). Thesis (0.69): order a building where its good is dearest. Counter: ore
    /// is dearest where the ground has none, so a Mine sunk there dug little (11% on the bite
    /// check) though its card says it is "rich only where the ground is". Synthesis: the worth
    /// of a level is the good's price times what the ground gives a hand, which is how
    /// Victoria 3 shows a building's productivity before it is built.
    pub fn level_worth(&self, g: usize) -> f64 {
        self.market.price[g] * crate::goods::productivity(self)[g]
    }

    /// Economy of scale in trade `g`: 1 at the usual pace or under it, up to `1 + SCALE_MAX`.
    pub fn scale(&self, g: usize) -> f64 {
        // (under capital's law the concentration of capital is already in `prod`, as its methods
        // are: the general law deepens and gathers plant, Capital I ch. 25, and a second bonus
        // on top would count it twice)
        // (and under the lords the guilds fix how many hands a master may set to work, which is
        // what held manufacture back until capital broke them: Capital I ch. 14, section 5)
        // (unless a law has freed the crafts: item 275)
        if !self.counted || !scale_on() || self.mode == Mode::Tributary && self.crafts != 1 || self.mode == Mode::Capitalist && crate::triangles::law_on() {
            return 1.0;
        }
        1.0 + (SCALE * (self.plant[g] - self.usual(g)).max(0.0)).min(SCALE_MAX)
    }

    /// The shares of trade `g`'s levels by the method each works by: [by hand, with tools,
    /// powered], and whether that share's gain counts here (capital's own levels under its law
    /// carry theirs in `prod` already).
    fn method_shares(&self, g: usize) -> [(f64, usize, bool); 2] {
        let realm = self.method[g].min(2) as usize;
        if self.mode == Mode::Capitalist && crate::triangles::law_on() {
            // (the realm's own levels too: under capital the realm owns as an owner among owners,
            // and its works keep pace with everyone's)
            [(1.0, method_of_prod(self.prod), false), (0.0, 0, false)]
        } else {
            [(1.0, realm, true), (0.0, 0, false)]
        }
    }

    /// What the methods add to what a housed hand turns out in trade `g` (1 by hand), after
    /// any shortage of their inputs.
    pub fn method_gain(&self, g: usize) -> f64 {
        let m = &self.market;
        self.method_shares(g)
            .iter()
            .map(|&(share, k, counts)| {
                let (t, f) = METHOD_IN[k];
                let short = if t > 0.0 { m.shortage[TOOLS] } else { 0.0 }.max(if f > 0.0 { m.shortage[FUEL] } else { 0.0 });
                let pump = if g == crate::goods::ORE && k == 2 { PUMP } else { 0.0 };
                let gain = if counts { 1.0 + (METHOD_YIELD[k] + pump - 1.0) * (1.0 - METHOD_STARVED * short).max(0.0) } else { 1.0 };
                share * gain
            })
            .sum()
    }

    /// Tools and fuel trade `g`'s methods draw for each unit its housed hands turn out. A works
    /// short of its inputs draws less of them, as it gains less from them: it falls back toward
    /// working by hand rather than outbidding the households for their heating.
    pub fn method_inputs(&self, g: usize) -> (f64, f64) {
        let m = &self.market;
        self.method_shares(g).iter().fold((0.0, 0.0), |(t, f), &(share, k, _)| {
            let (ti, fi) = METHOD_IN[k];
            let short = if ti > 0.0 { m.shortage[TOOLS] } else { 0.0 }.max(if fi > 0.0 { m.shortage[FUEL] } else { 0.0 });
            let run = (1.0 - METHOD_STARVED * short).max(0.0);
            (t + share * ti * run, f + share * fi * run)
        })
    }

    /// The share of what trade `g` turns out that comes from housed hands.
    /// `plant_yield` and `housed_part` for every trade at once, each factor worked out once
    /// (M8 slice 1: the market asked for them three times a week per region). The same
    /// expressions in the same order as the two functions, so the same bits.
    pub fn plant_yields(&self) -> ([f64; N], [f64; N]) {
        if !self.counted {
            return ([1.0; N], [HOUSED0 * HOUSED; N]);
        }
        let mut ys = [0.0; N];
        let mut parts = [0.0; N];
        for g in 0..N {
            let h = self.housed(g);
            let (mg, sc) = (self.method_gain(g), self.scale(g));
            let fine = extra(g);
            let y = (COTTAGE - fine) * (1.0 - h) + (HOUSED + fine) * h * (1.0 - self.struck) * mg * sc;
            let fine_h = if g == crate::goods::LUX { FINE } else { 0.0 };
            ys[g] = y;
            parts[g] = if y <= 0.0 { 0.0 } else { (HOUSED + fine_h) * h * (1.0 - self.struck) * mg * sc / y };
        }
        (ys, parts)
    }

    pub fn housed_part(&self, g: usize) -> f64 {
        if !self.counted {
            return HOUSED0 * HOUSED;
        }
        let fine = if g == crate::goods::LUX { FINE } else { 0.0 };
        let y = self.plant_yield(g);
        if y <= 0.0 { 0.0 } else { (HOUSED + fine) * self.housed(g) * (1.0 - self.struck) * self.method_gain(g) * self.scale(g) / y }
    }

    /// How far trade `g` is housed above or below the usual half, from -1 (none) to 1 (all).
    /// Nothing where nobody is counting.
    pub fn housed_over(&self, g: usize) -> f64 {
        if !self.counted {
            return 0.0;
        }
        (self.housed(g) - HOUSED0) / (1.0 - HOUSED0)
    }

    /// How much more of good `g` a coin buys here than at par: 0 at par or dearer, 1 where it
    /// buys `PLENTY` more or better, cut by what the stalls could not supply. Demand in `goods.rs` is a
    /// budget over the price, so this is how much more of the good is actually bought and
    /// used by those who buy it.
    pub fn plenty(&self, g: usize) -> f64 {
        ((1.0 / self.market.price[g].max(0.05) - 1.0) / PLENTY).clamp(0.0, 1.0) * (1.0 - self.market.shortage[g]).clamp(0.0, 1.0)
    }

    /// What fine goods on the rulers' tables do for their unity, a year.
    /// Thesis (0.12): an atelier is a building like any other, and fine goods are a good like
    /// any other. Counter, measured at 0.29.0: once owners stopped ploughing back what they
    /// could not sell, more luxuries changed no outcome by a tenth; a lower price for the
    /// building and counting the warehouses moved nothing. Yet the card said a ruling class
    /// needs them, and only a shortage (rare) or the state's hand ever acted on that.
    /// First answer (0.29.0): the building itself gathers the rulers. Counter (the gate rule,
    /// item 289): that is a push on cohesion from a wall standing, with nothing material in
    /// between. Synthesis (0.30.1): the route is consumption. The comfortable spend a budget
    /// on luxuries, so where an atelier (or trade, or a subsidy) makes them cheap, more glass,
    /// print and drink is actually on their tables, and a class kept in them holds together:
    /// up to `ATELIER` a year where they are plentiful. Not under the councils,
    /// where comforts are everyone's and the cadre hardens by its own rule.
    pub fn furnished(&self) -> f64 {
        if self.mode == Mode::Collapsed || self.mode == Mode::Communal {
            0.0
        } else {
            ATELIER * self.plenty(crate::goods::LUX)
        }
    }

    /// What the files the state and the rich have bought add to the rulers' story, on the
    /// scale of `propaganda` in `Sim::consciousness`. The same case as `furnished`: the card
    /// says data "is what is known about everyone". The state spends a budget on data, so
    /// where it is cheap more is bought and more is known, and what is known is used: the
    /// telling works better. Up to `FILES` where it is plentiful.
    pub fn on_file(&self) -> f64 {
        FILES * self.plenty(crate::goods::DATA)
    }

    /// And what the files take from the ruled's organisation, a year (`FILES_ORG`): nothing
    /// under the councils or with no order, where nobody keeps a police.
    pub fn filed(&self) -> f64 {
        match self.mode {
            Mode::Communal | Mode::Collapsed => 0.0,
            _ => FILES_ORG * self.known(),
        }
    }

    /// How much is on file, for what the files take from organising: `plenty` of data, but
    /// counted on past plenty up to `KNOWN_MAX`. Thesis (0.30): data past a price an eighth
    /// under par is plentiful, and plenty is plenty. Counter, measured at 0.123 (item 439):
    /// once migration and enclosure left data plentiful nearly everywhere, `plenty` stood at its
    /// ceiling in most regions and another Archive changed nothing (9% on the bite check):
    /// a state with twice the files at half the price knows twice as many organisers.
    /// Synthesis: for the police's files the count goes on past plenty, to twice it.
    pub fn known(&self) -> f64 {
        let g = crate::goods::DATA;
        ((1.0 / self.market.price[g].max(0.05) - 1.0) / PLENTY).clamp(0.0, KNOWN_MAX) * (1.0 - self.market.shortage[g]).clamp(0.0, 1.0)
    }

    /// What the arsenals do for the army raised here: arms made in quantity and to a pattern.
    pub fn arsenal(&self) -> f64 {
        1.0 + ARSENAL * self.housed_over(crate::goods::ARMS)
    }

    /// The share of all working hands here that have room in a building (0 to 1).
    pub fn housed_all(&self) -> f64 {
        if !self.counted {
            return HOUSED0;
        }
        (0..N).map(|g| self.market.alloc[g] * self.housed(g)).sum()
    }

    /// The same against the usual half, from -1 to 1; with `skip`, leaving one trade out.
    pub fn built_over(&self, skip: Option<usize>) -> f64 {
        if !self.counted {
            return 0.0;
        }
        let (mut h, mut w) = (0.0, 0.0);
        for g in (0..N).filter(|g| Some(*g) != skip) {
            h += self.market.alloc[g] * self.housed(g);
            w += self.market.alloc[g];
        }
        if w <= 0.0 {
            0.0
        } else {
            ((h / w - HOUSED0) / (1.0 - HOUSED0)).clamp(-1.0, 1.0)
        }
    }

    /// Room in buildings that nobody fills, as a share of the people here (0 to 0.5).
    pub fn vacancy(&self) -> f64 {
        if !self.counted {
            return 0.0;
        }
        let pop = self.pop.max(1.0);
        // (a building driven harder wants fewer hands for the same output: item 512)
        let want = if self.mode == Mode::Capitalist { crate::det::Det::dpow(self.pace.max(0.5), -crate::triangles::PACE_SHED) } else { 1.0 };
        (0..N).map(|g| (self.plant[g] * self.room_per(g) * want / pop - self.market.alloc[g]).max(0.0)).sum::<f64>().min(0.5)
    }

    /// Under capital and the Directorate: the share of the people who live by a wage or wait
    /// for one. Everyone who is not an owner, an official, or working on their own account.
    pub fn wage_share_of_people(&self) -> f64 {
        let rest: f64 = self.classes.iter().filter(|c| !matches!(c.kind, ClassKind::Proletariat | ClassKind::Unwaged)).map(|c| c.share).sum();
        (1.0 - rest).clamp(0.5, 0.99)
    }

    /// Who works how follows from what has been built. Thesis (Victoria 3): a building hires
    /// its own mix of people, so what you build is who your people are. Counter: this world
    /// has a handful of classes for each order, not a dozen professions, and they are whole
    /// distributions, not job slots. Synthesis: the building decides the relation people work
    /// under. Under capital a trade moved into buildings is a trade whose masters and
    /// smallholders have become hands: those working on their own account shrink and wage
    /// workers grow. Under the lords, built-up trades other than farming are towns, and towns
    /// are traders. Under the councils and the Directorate, plant needs offices: the cadre
    /// grows with what it has to run. Half housed is the old world exactly.
    pub fn shape_jobs(&mut self) {
        if !self.counted {
            return;
        }
        let base = |k: ClassKind, mode: Mode| crate::history::layout(mode).into_iter().find(|x| x.0 == k).map(|x| x.1).unwrap_or(0.0);
        let mode = self.mode;
        let set = |r: &mut Region, k: ClassKind, share: f64| {
            if let Some(c) = r.class(k) {
                r.classes[c].share = share;
            }
        };
        match mode {
            Mode::Capitalist => {
                let over = self.built_over(None);
                // (and a cartel drives out those who work on their own account: item 514)
                let squeeze = 1.0 - crate::triangles::PETTY_SQUEEZE * crate::triangles::trust(self);
                set(self, ClassKind::PettyOwners, base(ClassKind::PettyOwners, mode) * (1.0 - OWN_ACCOUNT * over) * squeeze);
                // Those who own split by what they live on (0.39, ownership slice 2).
                // Thesis (Victoria 3): whoever holds a building's levels draws its dividends,
                // so the estates' heirs are as many as the plant they hold.
                // Counter (Capital, vol. 3, the trinity formula): the landowner's revenue is
                // ground rent and the capitalist's is profit. An estate's buildings under
                // capital are let to those who run them; what the estate draws for them is
                // rent, and the profit of enterprise is the tenant's.
                // Synthesis: of the two in a hundred who live by owning, as many are landlords
                // as last year's rent is of all the owners drew, at most `LANDLORDS`; the rest
                // are capital. Rent falls as the estates' plant wears out and capital's
                // replaces it, and the landlords dwindle with it. Where rent is under
                // `LANDED_CLASS` of the owners' table they are a class in name only.
                let owning = 0.02;
                let by_rent = self.rent_of_table();
                let lords = if by_rent >= LANDED_CLASS { owning * by_rent.min(LANDLORDS) } else { crate::history::LANDLORDS_FLOOR };
                set(self, ClassKind::Landlords, lords);
                set(self, ClassKind::Capital, owning - lords);
                // (wage workers and the unwaged take the rest: see `wage_share_of_people`)
            }
            Mode::Tributary => {
                let over = self.built_over(Some(crate::goods::GRAIN));
                let traders = base(ClassKind::Traders, mode) * (1.0 + OWN_ACCOUNT * over);
                set(self, ClassKind::Traders, traders);
                let others: f64 = self.classes.iter().filter(|c| c.kind != ClassKind::Peasants).map(|c| c.share).sum();
                set(self, ClassKind::Peasants, (1.0 - others).max(0.5));
                // the evicted labour by the day (item 439)
                crate::enclosure::shares(self);
            }
            Mode::Communal => {
                let cadre = base(ClassKind::Cadre, mode) * (1.0 + OFFICES * self.built_over(None));
                set(self, ClassKind::Cadre, cadre);
                set(self, ClassKind::Commoners, 1.0 - cadre);
            }
            Mode::Directorate => {
                let cadre = base(ClassKind::Cadre, mode) * (1.0 + OFFICES * self.built_over(None));
                set(self, ClassKind::Cadre, cadre);
            }
            Mode::Collapsed => {}
        }
    }

    /// Ground rent as a share of all that the owners drew last year (0 where nothing was).
    pub fn rent_of_table(&self) -> f64 {
        let table: f64 = self.dividend.iter().sum();
        // (item 443: the estates' own line, what the land law leaves them of the rent)
        let rent = if crate::triangles::land_rule() { self.dividend[crate::owners::LANDED] } else { self.rent };
        if self.mode == Mode::Capitalist && table > 0.0 { (rent / table).clamp(0.0, 1.0) } else { 0.0 }
    }

    /// Is there a landlord class here worth the name: under capital, does rent keep at least
    /// `LANDED_CLASS` of those who own? (Read from the class's own size, which `shape_jobs`
    /// sets at the turn of each year, so that it and the incomes of that year agree.)
    pub fn has_landlords(&self) -> bool {
        self.mode == Mode::Capitalist && self.counted && self.class(ClassKind::Landlords).map(|c| self.classes[c].share >= 0.02 * LANDED_CLASS * 0.999).unwrap_or(false)
    }

    /// Put the class shares back to their usual sizes (when a region stops being counted).
    pub(crate) fn unshape_jobs(&mut self) {
        for (k, share, _) in crate::history::layout(self.mode) {
            if let Some(c) = self.class(k) {
                if !matches!(k, ClassKind::Proletariat | ClassKind::Unwaged) || !matches!(self.mode, Mode::Capitalist | Mode::Directorate) {
                    self.classes[c].share = share;
                }
            }
        }
    }

    /// The same over the whole region: every trade's yield weighted by its hands.
    pub fn plant_mean(&self) -> f64 {
        if !self.counted {
            return 1.0;
        }
        (0..N).map(|g| self.market.alloc[g] * self.plant_yield(g)).sum()
    }
}

/// Every realm's buildings are counted, level by level, since 0.26 (item 291: one set of rules
/// for the player's realm and everyone else's). `STRATA_SEAT_ONLY=1` (native runs only) puts back
/// the rule of 0.12 to 0.25, where only the player's were, so the two worlds can be compared.
/// `STRATA_SCALE=off` (native only) leaves economy of scale out, for paired runs.
pub fn scale_on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_SCALE").map(|v| v != "off").unwrap_or(true))
}

pub fn count_all() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_SEAT_ONLY").is_err())
}

impl Sim {
    /// Count the buildings of every region. A region counted for the first time starts with
    /// what the usual pace had put up.
    pub(crate) fn count_plant(&mut self) {
        let all = count_all();
        // (a region whose order has just changed is still held: its buildings outlast the order
        // that raised them, as every revolution has found. So do they outlast a conquest.)
        let home = self.seat.as_ref().filter(|s| !s.over).map(|s| self.regions[s.region].polity);
        let allowed: Vec<[bool; crate::owners::N_OWNERS]> = (0..self.regions.len()).map(|i| self.law_allows(i)).collect();
        let shields: Vec<Vec<usize>> = (0..self.regions.len()).map(|i| self.shield_at(i)).collect();
        let mut seized: Vec<(usize, usize, f64)> = vec![];
        for i in 0..self.regions.len() {
            let mine = all || self.ruled(i);
            let held = all || home == Some(self.regions[i].polity);
            let r = &mut self.regions[i];
            if mine && !r.counted {
                // (as far as the ground has room: `land.rs`)
                let now: [f64; N] = std::array::from_fn(|g| r.usual(g).min(r.cap(g)));
                r.plant = now;
                r.usual_was = now;
                r.owners = crate::owners::founded(r.mode);
                r.abroad.clear();
                r.counted = true;
            } else if r.counted && held {
                // Thesis: what the ruler does not order is not built, so a ruler must build or
                // watch her people outgrow their buildings. Counter: that is a chore, not a
                // choice, and nowhere else does a realm wait on its ruler to raise a barn
                // (measured: an idle seat under the lords fell in 26 years instead of 70).
                // Synthesis (Victoria 3's investment pool): owners, lords and communes keep up
                // the usual pace by themselves. The ruler's orders are what goes beyond it.
                //
                // And the usual pace follows its trade down as well as up. Until 0.26 a trade
                // kept the most the usual pace had ever given it, so as hands moved between
                // trades from year to year the room piled up for nothing (measured with every
                // region counted: room for 68 in 100 after twenty years and for more people
                // than there were after 160, a tenth to a fifth more turned out, and nobody had
                // ordered a thing). Only what a ruler ordered stands whatever the trade does.
                //
                // Whose it is (0.35, `owners.rs`): an order that has just changed takes from the
                // owners it does not suffer, and what the usual pace adds is the founding
                // owner's of the order in force.
                let mut lost = vec![];
                r.expropriate(allowed[i], &shields[i], &mut lost);
                seized.extend(lost.into_iter().map(|(q, lv)| (i, q, lv)));
                let to = crate::owners::founder(r.mode);
                for g in 0..N {
                    let before = r.plant[g];
                    let ordered = if all { (r.plant[g] - r.usual_was[g]).max(0.0) } else { (r.plant[g] - r.usual(g)).max(0.0) };
                    // (the usual pace fills what room the ground has left beside what was
                    // ordered: past it, the trade's hands work at home)
                    r.usual_was[g] = r.usual(g).min((r.cap(g) - ordered).max(0.0));
                    r.plant[g] = r.usual_was[g] + ordered;
                    r.own_change(g, to, before, r.plant[g]);
                }
            } else if r.counted {
                r.abroad.clear();
                r.counted = false;
                r.struck = 0.0;
                r.unshape_jobs();
            }
        }
        // (a change of order that does not suffer foreign capital takes it: `abroad.rs`)
        self.seized.extend(seized);
        if let Some(s) = self.seat.as_mut() {
            // (a building site goes with the ground it stands on)
            let regions = &self.regions;
            s.sites.retain(|x| regions[x.region].counted && home == Some(regions[x.region].polity));
        }
    }

    /// The buildings barred by law in each region (item 275, slice 2), one bit for each good:
    /// a law in its realm's books that bars them, of the order the region is under (a law of
    /// the lords' does not reach a province of another order under the same flag).
    pub fn bars(&self) -> Vec<u8> {
        let all = crate::laws::laws();
        let books: Vec<Vec<usize>> = (0..self.polities.len())
            .map(|p| match &self.seat {
                Some(s) if !s.over && self.regions[s.region].polity == p => s.enacted.clone(),
                _ => self.polities[p].purse.enacted.clone(),
            })
            .collect();
        self.regions
            .iter()
            .map(|r| {
                let mut m = 0u8;
                for &l in books.get(r.polity).map(|b| b.as_slice()).unwrap_or(&[]) {
                    if let Some(law) = all.get(l).filter(|x| x.modes.contains(&r.mode)) {
                        for &g in &law.bars {
                            m |= 1 << g;
                        }
                    }
                }
                m
            })
            .collect()
    }

    /// The buildings closed to every owner but the crown in each region (item 275, slice 3), one
    /// bit for each good: those `CROWN_ONLY` keeps to the ruler under the region's order, less
    /// what a law of its order in the realm's books opens (`Law::opens`). The ruler still builds
    /// them; the owners may neither raise nor buy them, and capital from abroad may not either.
    pub fn crown_only(&self) -> Vec<u8> {
        (0..self.regions.len()).map(|i| self.crown_at(i)).collect()
    }

    /// `crown_only` for region `i` alone.
    pub fn crown_at(&self, i: usize) -> u8 {
        let Some(r) = self.regions.get(i) else { return 0 };
        let mut m = 0u8;
        for &(mode, g) in CROWN_ONLY {
            if r.mode == mode {
                m |= 1 << g;
            }
        }
        let all = crate::laws::laws();
        for &l in self.books(i) {
            if let Some(law) = all.get(l).filter(|x| x.modes.contains(&r.mode)) {
                for &g in &law.crown {
                    m |= 1 << g;
                }
                for &g in &law.opens {
                    m &= !(1 << g);
                }
            }
        }
        m
    }

    /// The laws in force over region `i`: the seat's books in the player's realm, the realm's
    /// own elsewhere.
    pub fn books(&self, i: usize) -> &[usize] {
        let Some(r) = self.regions.get(i) else { return &[] };
        match &self.seat {
            Some(s) if !s.over && self.regions[s.region].polity == r.polity => &s.enacted,
            _ => self.polities.get(r.polity).map(|p| p.purse.enacted.as_slice()).unwrap_or(&[]),
        }
    }

    /// The law that bars building `g` in region `i`, if one does.
    pub fn barred_by(&self, g: usize, i: usize) -> Option<usize> {
        let r = self.regions.get(i)?;
        let all = crate::laws::laws();
        let books = match &self.seat {
            Some(s) if !s.over && self.regions[s.region].polity == r.polity => &s.enacted,
            _ => &self.polities.get(r.polity)?.purse.enacted,
        };
        books.iter().copied().find(|&l| all.get(l).map_or(false, |x| x.modes.contains(&r.mode) && x.bars.contains(&g)))
    }

    /// Why one more level of building `g` cannot be ordered in region `i`, if it cannot.
    pub fn site_blocked(&self, g: usize, i: usize) -> Option<&'static str> {
        if g >= N || i >= self.regions.len() {
            return Some("no such building");
        }
        if !self.ruled(i) || !self.regions[i].counted {
            return Some("not your region");
        }
        if self.regions[i].mode == Mode::Collapsed {
            return Some("nothing can be built in a collapsed region");
        }
        if self.barred_by(g, i).is_some() {
            return Some("a law of the realm forbids it");
        }
        // the ground's room, less what is already on order here (`land.rs`)
        let queued = self.seat.as_ref().map_or(0, |s| s.sites.iter().filter(|x| x.region == i && x.good == g).count()) as f64;
        if self.regions[i].room(g) - queued < 0.5 {
            return Some(match g {
                crate::goods::GRAIN => "the land here holds no more farms",
                crate::goods::ORE => "the ground here holds no more mines",
                _ => "the ground here holds no more fuel works",
            });
        }
        match &self.seat {
            Some(s) if s.sites.len() >= QUEUE => Some("the queue is full"),
            Some(_) => None,
            None => Some("no seat"),
        }
    }

    /// The player orders one more level of the building for good `g` in region `i`. It joins
    /// the end of the queue; nothing is paid until builders reach it.
    pub fn order_building(&mut self, g: usize, i: usize) -> bool {
        if self.site_blocked(g, i).is_some() {
            return false;
        }
        let to = self.builds_for(i);
        self.seat.as_mut().unwrap().sites.push(Site { region: i, good: g, owner: to, done: 0.0 });
        true
    }

    /// Strike the `k`th order from the queue. What was already laid is lost.
    pub fn cancel_site(&mut self, k: usize) -> bool {
        match self.seat.as_mut() {
            Some(s) if k < s.sites.len() => {
                s.sites.remove(k);
                true
            }
            _ => false,
        }
    }

    /// Move the `k`th order to the front of the queue.
    pub fn hurry_site(&mut self, k: usize) -> bool {
        match self.seat.as_mut() {
            Some(s) if k > 0 && k < s.sites.len() => {
                let x = s.sites.remove(k);
                s.sites.insert(0, x);
                true
            }
            _ => false,
        }
    }

    /// A week on every realm's building sites: the first `SITES` orders of each are paid for
    /// and worked, a quarter of a month each, the player's out of her treasury and every other
    /// ruler's out of theirs. Returns what each region's sites drew from its market.
    pub(crate) fn sites_week(&mut self) -> Vec<[f64; N]> {
        let mut draw = vec![[0.0; N]; self.regions.len()];
        // (orders on a building a law has barred are struck, whoever placed them: item 275)
        let bars = self.bars();
        if bars.iter().any(|m| *m != 0) {
            let open = |s: &Site| bars.get(s.region).map_or(true, |m| m & (1 << s.good) == 0);
            if let Some(s) = self.seat.as_mut() {
                s.sites.retain(open);
            }
            for x in self.polities.iter_mut() {
                x.purse.sites.retain(open);
                x.purse.private.retain(open);
                x.purse.abroad_sites.retain(open);
            }
        }
        // (and the owners' orders on what is the crown's alone: a law of freedom repealed, or a
        // province come under the lords)
        let crown = self.crown_only();
        if crown.iter().any(|m| *m != 0) {
            let open = |s: &Site| crown.get(s.region).map_or(true, |m| m & (1 << s.good) == 0);
            for x in self.polities.iter_mut() {
                x.purse.private.retain(open);
                x.purse.abroad_sites.retain(open);
            }
        }
        let home = self.seat.as_ref().filter(|s| !s.over).map(|s| self.regions[s.region].polity);
        // how many sites each realm's builders work at once, by the regions it holds
        let mut held = vec![0usize; self.polities.len()];
        for r in &self.regions {
            held[r.polity] += 1;
        }
        let at_once: Vec<usize> = held.iter().map(|&n| sites_for(n)).collect();
        if let Some(s) = self.seat.as_mut().filter(|s| !s.over) {
            let room = s.credit();
            let crate::player::Seat { sites, treasury, book, estate, raised, last_raised, .. } = s;
            let up = work_sites(sites, at_once[home.unwrap()], &mut self.regions, &mut draw, |a| {
                if *treasury + room < a {
                    return false;
                }
                // (as `Seat::spend` under works: out of the treasury, into the book and the estate)
                *treasury -= a;
                book[crate::player::B_WORKS] -= a;
                *estate += a;
                true
            });
            *raised += up.len() as u32;
            if let Some(x) = up.last() {
                *last_raised = Some(*x);
            }
        }
        for p in 0..self.polities.len() {
            if !self.polities[p].alive || home == Some(p) || self.polities[p].purse.sites.is_empty() {
                continue;
            }
            let room = self.polities[p].purse.credit();
            let crate::rulers::Purse { sites, treasury, raised, .. } = &mut self.polities[p].purse;
            let up = work_sites(sites, at_once[p], &mut self.regions, &mut draw, |a| {
                if *treasury + room < a {
                    return false;
                }
                *treasury -= a;
                true
            });
            *raised += up.len() as u32;
        }
        // Owners' orders (item 302): paid for out of their pool when ordered, worked here by
        // the same rule as a treasury's, in every realm, hers too.
        for p in 0..self.polities.len() {
            if !self.polities[p].alive || self.polities[p].purse.private.is_empty() {
                continue;
            }
            let crate::rulers::Purse { private, owners_raised, .. } = &mut self.polities[p].purse;
            let up = work_sites(private, SITES, &mut self.regions, &mut draw, |_| true);
            *owners_raised += up.len() as u32;
        }
        // Capital's orders abroad (item 40, `abroad.rs`): paid out of the export fund when
        // ordered, worked where they stand, and the levels the exporter's when done.
        for p in 0..self.polities.len() {
            if !self.polities[p].alive || self.polities[p].purse.abroad_sites.is_empty() {
                continue;
            }
            let crate::rulers::Purse { abroad_sites, abroad_raised, .. } = &mut self.polities[p].purse;
            let up = work_sites(abroad_sites, SITES, &mut self.regions, &mut draw, |_| true);
            *abroad_raised += up.len() as u32;
            for (i, g) in up {
                self.regions[i].credit_abroad(g, p);
            }
        }
        draw
    }
}

/// (native runs only: what a level costs against the price on its card. `STRATA_PRICE=0.333`
/// is the price of 0.12 to 0.27, for comparison.)
pub fn price() -> f64 {
    static K: std::sync::OnceLock<f64> = std::sync::OnceLock::new();
    *K.get_or_init(|| std::env::var("STRATA_PRICE").ok().and_then(|x| x.parse().ok()).unwrap_or(1.0))
}

/// Work the first `at_once` orders of one queue for a week. `pay` takes the week's bill out of
/// whoever's treasury it is and says whether it could.
fn work_sites(sites: &mut Vec<Site>, at_once: usize, regions: &mut [Region], draw: &mut [[f64; N]], mut pay: impl FnMut(f64) -> bool) -> Vec<(usize, usize)> {
    const WEEKS: f64 = 4.0;
    let mut up = vec![];
    let n = sites.len().min(at_once);
    let mut k = 0;
    for _ in 0..n {
        let (i, g) = (sites[k].region, sites[k].good);
        let d = &DEFS[g];
        if !pay(price() * d.cost / WEEKS) {
            k += 1;
            continue;
        }
        let r = &regions[i];
        let want = d.draw * r.output / MONTHS as f64;
        draw[i][TOOLS] += 0.5 * want;
        draw[i][ORE] += 0.3 * want;
        draw[i][FUEL] += 0.2 * want;
        // short of tools or ore, the site stands half idle
        let pace = 1.0 - 0.7 * r.market.shortage[TOOLS].max(r.market.shortage[ORE]);
        sites[k].done += pace / WEEKS;
        if sites[k].done >= d.months {
            let x = sites.remove(k);
            up.push((i, g));
            // what a treasury pays for is the realm's (Raven: "when polities pay for buildings
            // they're usually nationalized buildings, not privatized, yet"); what an owner's
            // pool pays for is that owner's (item 302)
            // (as much as the ground still has room for: two queues may have aimed at the last
            // of it)
            let before = regions[i].plant[g];
            let add = regions[i].room(g).clamp(0.0, 1.0);
            regions[i].plant[g] += add;
            regions[i].refused += 1.0 - add;
            regions[i].own_change(g, x.owner, before, before + add);
            // (a building raised out of capital's pool is new capital entering: item 514)
            if x.owner == crate::owners::CAPITAL {
                regions[i].conc *= 1.0 - (crate::triangles::CONC_ENTRY * add).min(1.0);
            }
        } else {
            k += 1;
        }
    }
    up
}
