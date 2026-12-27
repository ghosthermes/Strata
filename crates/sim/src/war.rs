//! War and peace.
//!
//! Thesis: a grand strategy game lets you move armies.
//! Counter: the player here is not a general. She is the zeitgeist of a polity: its
//! economy, its classes, its de-personified leadership. Armies are an outcome of that.
//! Synthesis: the player decides the politics of war (declare, widen, make peace) and the
//! economy fights it. Strength is people, tools, the state's share and how organised a
//! society is. A war is a score that drifts toward the stronger side while both sides pay
//! in lives, treasure and war-weariness, and the losing side's ruled learn who sent them.
//!
//! Until 0.32 only wars that involved the player's polity were fought out over years; the
//! other polities settled theirs in one stroke. Since 0.33 every war is fought here, by one
//! rule (item 28): a realm nobody plays declares, pays its soldiers out of its treasury,
//! tires, writes for terms and gives in exactly as the player's does. What is written
//! below as "mine" and "theirs" is the player's view of a rule that is kept by side.

use crate::det::Det;
use crate::history::Sim;
use crate::society::{ClassKind, EventKind, InstKind, Mode, Sub};

#[derive(Clone, Debug)]
pub struct War {
    /// Polities on each side; index 0 is the one that declared / was declared on.
    pub a: Vec<usize>,
    pub b: Vec<usize>,
    pub since: i32,
    /// How long the war has lasted, in years, counted by the day. Everything that asks how old
    /// a war is reads this. Until 0.37.1 it was `year - since`: a war declared in December was
    /// a year old on the first of January, and its side's will to fight paid for a year of war
    /// after a month of it (Raven, 1 Dec: "war exhaustion is counting something smaller than a
    /// year as a year of war exhaustion").
    pub age: f64,
    /// -1 (b is winning) .. +1 (a is winning). At either end a region changes hands.
    pub score: f64,
    /// Regions taken so far by each side.
    pub taken: (u32, u32),
    /// People each side has lost at the front (in the units of `pop`). A count, read by nothing.
    pub dead: (f64, f64),
    /// What the other side has put on the table, in the player's terms (see `peace_open`):
    /// 0 a white peace, 1 they cede a region, 2 they demand one.
    pub offer: Option<usize>,
    /// Years the offer still stands.
    pub offer_left: f64,
    /// Years before the other side will write again.
    pub offer_wait: f64,
    /// What the side that declared said it was fighting for (0.42): see `Sim::declare_for`.
    pub goal: Deal,
    /// Infamy the side that declared paid when it named its goal, not yet matched by land
    /// taken: a province named is not counted a second time when it changes hands.
    pub prepaid: f64,
    /// One front for each pair of enemy realms that touch (W2): see `Line`.
    pub lines: Vec<Line>,
    /// The last battles of this war, newest last (`BATTLES_KEPT` at most), for the page.
    pub battles: Vec<Battle>,
    /// The dead of each side by class kind (`ClassKind as usize`), W3.
    pub dead_by: [[f64; 10]; 2],
    /// Each side's war plan (`PLANS`, or `NO_PLAN`), and years left of a change of plan (W4).
    pub plan: [u8; 2],
    pub plan_wait: [f64; 2],
    /// Years left of the crisis before the shooting starts (W5, `CRISIS_YEARS`; 0 once fought).
    pub crisis: f64,
}

/// A front between two enemy realms that touch (war slice W2, item 469).
///
/// Thesis (to 0.135): one front per war, shared by every border, and a breakthrough moved a
/// border with no treaty. Counter: a war is fought on its borders, each by the people who live
/// there, and land taken by arms is held, not owned, until a peace says so. Synthesis, after
/// Victoria 3: a line for each pair of realms that touch, moved by battles; at either end the
/// side pushing occupies a region across it (or frees one of its own), and only the peace
/// moves a border.
#[derive(Clone, Debug)]
pub struct Line {
    /// The realm on the side that declared, and the one on the other side.
    pub p: usize,
    pub q: usize,
    /// -1 (q is pushing into p) .. +1 (p is pushing into q).
    pub x: f64,
}

/// One battle on a line, for the War page: when, between whom, who won it, the dead.
#[derive(Clone, Debug)]
pub struct Battle {
    pub year: i32,
    pub p: usize,
    pub q: usize,
    /// Did the side that declared win it?
    pub a_won: bool,
    /// The dead on each side (in the units of `pop`).
    pub dead: (f64, f64),
}

/// What a peace carries beyond the end of the fighting (0.38).
///
/// Raven, 1 Dec, on the War page of 0.37: "it seems I can defeat enemies without taking any
/// war goal? not ideal. at the bare minimum it should humiliate, but better yet a player
/// should be able to make war end concessions as a peace deal menu, investment rights,
/// annexation, vassalize etc."
///
/// Thesis (0.15 to 0.37): a peace is one of three things, nothing, their province or yours.
/// Counter: a province is the least of what wars are fought over. A war can be won and the
/// map left as it was: a rival's rulers discredited before their own people, a rival made to
/// pay for the war it lost. And a realm that is losing should have something to offer
/// short of its land.
/// Synthesis, after Victoria 3's peace deals: a peace is a set of concessions, each with a
/// weight, and a side can ask for as much as its position commands (`Sim::position`): where
/// the front stands, and how spent the other side's will to fight is. A side that gives in
/// is always humbled, whatever else it loses. This slice carries three concessions; a
/// subject realm, annexation and rights to invest come after it (item 311).
#[derive(Clone, Copy, Debug, Default, PartialEq)]
pub struct Deal {
    /// The province the terms name passes to the winning side (`pick_prize`).
    pub province: bool,
    /// The losing side is humbled: see `HUMBLED_ORG`, `HUMBLED_TRUCE`.
    pub humble: bool,
    /// The losing side pays reparations: see `REPARATIONS`.
    pub pay: bool,
    /// The losing realm becomes the winner's subject: see `SUBJECT_TRIBUTE`.
    pub subject: bool,
    /// The losing realm, a small one (`ANNEX_MOST`), is taken whole.
    pub annex: bool,
    /// The losing realm takes the winner's order: see `W_REGIME`.
    pub regime: bool,
    /// The losing realm grants the winner's capital the right to invest in its land: see
    /// `W_RIGHTS` (0.70, item 311 d).
    pub rights: bool,
    /// The losing realm's border opens to the winner's goods for a term: see `W_DOOR` (item 716).
    pub door: bool,
}

/// What each concession weighs against a side's position.
pub const W_HUMBLE: f64 = 25.0;
pub const W_PAY: f64 = 35.0;
pub const W_PROVINCE: f64 = 50.0;
pub const W_SUBJECT: f64 = 70.0;
pub const W_ANNEX: f64 = 90.0;
/// Investment rights at the peace table (0.70, item 311 d), after Victoria 3's war goal of that
/// name and Lenin's spheres of influence. Raven, 1 Dec: "investment rights, annexation,
/// vassalize etc." Thesis: rights to invest are granted by a host's own politics
/// (`abroad::grants`), creed by creed. Counter: the opening of China and Japan, the Ottoman
/// capitulations and the concessions were signed at gunpoint; a realm whose capital cannot
/// place its surplus at home goes to war for an outlet as much as for land. Synthesis: a peace
/// can grant the winner's capital the right to invest in the loser's land, as if the host had
/// signed it, for as long as the host does not seize (`abroad::seize`). Only a realm that
/// exports capital (`exports_capital`) can ask it. It costs no infamy when named, as a
/// humbling and reparations do not: the neighbours count land and crowns.
pub const W_RIGHTS: f64 = 30.0;
/// The open door (item 716), after the treaty ports: the goods the winner sells best cross the
/// loser's border freely for `accords::TERM` years, with no duty, whatever the loser's trade law
/// says, and the winner's own border stays as its law has it. As investment rights do, it takes
/// no land and costs half of one infamy when named.
pub const W_DOOR: f64 = 30.0;
/// Regime change (0.45, item 335), after Victoria 3's war goal of that name. Raven, 30 Nov:
/// success should breed its own threats.
///
/// Thesis (0.40 to 0.44): an owning realm alarmed by a commune next door arms, shuts its
/// border and goes to war for a province. Counter (measured on 0.44, item 334): a commune
/// that fed its people well had every neighbour at full alarm and the ring past a half for
/// decades, and held its first reign 98 years in 100 all the same, because a province was
/// all anyone came for and a humbling bought them off. No owning order ever went to war
/// with a commune for a province: 1918 to 1920, Hungary 1919, Bavaria 1919 were wars to put
/// the old order back. Synthesis: a war can be declared to change the other realm's order.
/// The loser takes the winner's order in every region it holds, its capital first, and
/// keeps its borders. It is named only against a realm of another order, with a humbling
/// or reparations beside it and nothing else, costs one infamy when named, and needs the
/// front won, as a province does. An owning realm alarmed by a commune (`ALARM_WAR`) names
/// it, and so may the player, against any realm of another order: a commune may carry its
/// order abroad by the same rule. `STRATA_REGIME=off` (native only): alarmed realms name a
/// province, as before.
pub const W_REGIME: f64 = 80.0;
pub fn hold_rule() -> bool {
    static K: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *K.get_or_init(|| std::env::var("STRATA_HOLD").map(|x| x != "off").unwrap_or(true))
}
/// (`STRATA_OVERRUN=off`, native only: a front broken in a war for no land costs nothing, as before 0.45)
pub fn overrun_rule() -> bool {
    static K: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *K.get_or_init(|| std::env::var("STRATA_OVERRUN").map(|x| x != "off").unwrap_or(true))
}
fn mine_in(me: Option<usize>, w: &War) -> bool {
    me.map(|m| w.a.contains(&m) || w.b.contains(&m)).unwrap_or(false)
}
/// (`STRATA_WILL=off`, native only: a ruler declares however worn it is, as before 0.45)
pub fn will_rule() -> bool {
    static K: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *K.get_or_init(|| std::env::var("STRATA_WILL").map(|x| x != "off").unwrap_or(true))
}
/// (`STRATA_ORDER_GOALS=off`, native only: every ruler nobody plays goes to war for a
/// province, as before 0.70)
pub fn order_goals() -> bool {
    static K: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *K.get_or_init(|| std::env::var("STRATA_ORDER_GOALS").map(|x| x != "off").unwrap_or(true))
}
/// How much stronger than its neighbour a lord or a directorate must be to make it a subject
/// rather than take a province of it (`goal_toward`).
pub const SUBJECT_ODDS: f64 = 2.0;
pub fn regime_rule() -> bool {
    static K: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *K.get_or_init(|| std::env::var("STRATA_REGIME").map(|x| x != "off").unwrap_or(true))
}
/// A subject realm (0.41, item 311 slice 2), after Victoria 3's subjects and Crusader Kings'
/// tributaries. Raven, 1 Dec: "a player should be able to make war end concessions as a peace
/// deal menu, investment rights, annexation, vassalize etc."
///
/// Thesis: a war won takes land or nothing. Counter: land is the dearest way to win. A
/// beaten realm that keeps its own rulers costs nothing to hold and pays every year, which is
/// why empires were mostly made of tributaries, not provinces. Synthesis: a subject keeps its
/// order, its rulers and its borders. It pays its overlord a share of what its treasury
/// takes in (`SUBJECT_TRIBUTE`), declares no wars of its own, is called into its overlord's
/// wars, and cannot be attacked without its overlord standing beside it. Neither may declare
/// on the other, except that a subject may throw its overlord off, which is a war. A subject
/// nobody plays does so once its arms are `SUBJECT_BREAK` of its overlord's.
///
/// The share of a subject's income (what its treasury takes in over a year) paid as tribute.
pub const SUBJECT_TRIBUTE: f64 = 0.2;
/// A subject nobody plays throws its overlord off once its arms are this share of the
/// overlord's, `SUBJECT_BREAK_ODDS` chances a year.
pub const SUBJECT_BREAK: f64 = 0.8;
pub const SUBJECT_BREAK_ODDS: f64 = 0.1;
/// The most regions a realm may hold and still be annexed whole at a peace table.
pub const ANNEX_MOST: usize = 2;
/// A realm humbled in a peace: its rulers led it into a war and lost it, and everyone at home
/// saw. Their organisation falls by this much in every region they rule (and a ruling class
/// that cannot hold together is how a lost war becomes a change of order: 1905, 1917, 1918).
pub const HUMBLED_ORG: f64 = 0.10;
/// And the truce after it holds this long, where a peace holds `TRUCE`.
pub const HUMBLED_TRUCE: i32 = 10;
/// Reparations: for as long as the truce holds, the loser pays the winner this many times a
/// year of its own soldiers' pay (`upkeep_of`), out of its treasury, as far as the treasury goes.
pub const REPARATIONS: f64 = 2.0;

/// A province is given up only when the front has won it: the score the asking side needs,
/// whatever else its position commands. Measured (0.38, 48 worlds, a lords' seat that only
/// makes war): with land weighed against the whole position, exhaustion and all, a conqueror
/// gained 19 regions in a first reign, against 8 with this rule, the rule of 0.15 to 0.37.
/// Exhaustion buys a humbling and reparations; it does not move a border.
pub const LAND_FRONT: f64 = 0.5;
/// (tuning, native only: STRATA_POSX="weight of exhaustion, front a province needs")
pub fn posx(i: usize) -> f64 {
    static K: std::sync::OnceLock<[f64; 2]> = std::sync::OnceLock::new();
    K.get_or_init(|| {
        let mut k = [1.0, LAND_FRONT];
        if let Ok(x) = std::env::var("STRATA_POSX") {
            for (j, v) in x.split(',').enumerate().take(2) {
                if let Ok(v) = v.parse() { k[j] = v; }
            }
        }
        k
    })[i]
}

impl Deal {
    pub fn weight(self) -> f64 {
        (if self.province { W_PROVINCE } else { 0.0 }) + (if self.humble { W_HUMBLE } else { 0.0 }) + (if self.pay { W_PAY } else { 0.0 }) + (if self.subject { W_SUBJECT } else { 0.0 }) + (if self.regime { W_REGIME } else { 0.0 }) + (if self.annex { W_ANNEX } else { 0.0 }) + (if self.rights { W_RIGHTS } else { 0.0 }) + (if self.door { W_DOOR } else { 0.0 })
    }
    pub fn is_empty(self) -> bool {
        !self.province && !self.humble && !self.pay && !self.subject && !self.annex && !self.regime && !self.rights && !self.door
    }
    /// From the bits the page sends: 1 the province, 2 humbled, 4 reparations, 16 a subject
    /// realm, 32 annexed whole, 64 regime change, 128 investment rights, 256 an open door. (8 is the page's own:
    /// she offers, not asks.)
    /// The page's bits for these terms (see `from_bits`).
    pub fn bits(self) -> u32 {
        (self.province as u32) | (self.humble as u32) << 1 | (self.pay as u32) << 2 | (self.subject as u32) << 4 | (self.annex as u32) << 5 | (self.regime as u32) << 6 | (self.rights as u32) << 7 | (self.door as u32) << 8
    }
    /// Does a war for this goal move a border?
    pub fn land(self) -> bool {
        self.province || self.annex
    }
    pub fn from_bits(m: u32) -> Deal {
        Deal { province: m & 1 != 0, humble: m & 2 != 0, pay: m & 4 != 0, subject: m & 16 != 0, annex: m & 32 != 0, regime: m & 64 != 0, rights: m & 128 != 0, door: m & 256 != 0 }
    }
    pub const LAND: Deal = Deal { province: true, humble: false, pay: false, subject: false, annex: false, regime: false, rights: false, door: false };
    pub const REGIME: Deal = Deal { province: false, humble: false, pay: false, subject: false, annex: false, regime: true, rights: false, door: false };
}

/// Reparations owed under a peace: realm `from` pays realm `to` `yearly` a year until `until`.
#[derive(Clone, Debug)]
pub struct Due {
    pub from: usize,
    pub to: usize,
    pub until: i32,
    pub yearly: f64,
}

/// A side's will to go on with a war, 0 to 100, and what moves it.
///
/// Thesis: a war is a score on a front; it ends when the front says so.
/// Counter: no war in history ended because a line on a map reached a mark. They end when one
/// side can no longer make its people carry it: the years, the dead, the hungry rear, the
/// unpaid soldier. Raven, on the War page of 0.15: "no clear idea of war exhaustion, no clear
/// idea of demands."
/// Synthesis: the front still decides what can be taken, but each side's support for the war is
/// reckoned from what the war has cost it, shown with its causes (Victoria 3's war support), and
/// a side that runs low writes to the other with terms. The front is the argument; exhaustion
/// is who gives in first.
#[derive(Clone, Debug)]
pub struct Support {
    pub now: f64,
    /// (cause, points); the points sum, with 100, to `now` before it is held to 0..100.
    pub causes: Vec<(&'static str, f64)>,
    /// (W3) each class kind on the side: (kind as u8, its own will 0..100, its weight in the
    /// side's will 0..1), for the War page.
    pub classes: Vec<(u8, f64, f64)>,
}

/// Years an offer from the other side stands, and the wait before the next.
pub const OFFER_STANDS: f64 = 1.0;
pub const OFFER_WAIT: f64 = 3.0;

/// What a war draws out of the realm that fights it, while it fights (0.37). Raven, 1 Dec:
/// "declaring war shouldn't cost treasury. war itself should be economically costly by its own
/// dynamics." Thesis (0.15 to 0.36): a declaration costs 80, so that war is not a free button.
/// Counter: a fee at the door is a price tag, not a dynamic; it is paid once, by the treasury,
/// and touches nothing anyone eats or makes. Synthesis, after Victoria 3's mobilisation: nothing
/// is paid to declare, by anyone. A realm at war calls up its people: this share of its working
/// hands is under arms and makes nothing (`MOBIL_HANDS`), and the army's wants are bought in
/// the realm's own markets, this share of a year's output in arms (`MOBIL_ARMS`), which pulls
/// hands toward the arsenals and away from bread and tools. `Region::mobilised` rises to 1 within
/// half a year of the first day of war and falls away over a year of peace.
pub const MOBIL_HANDS: f64 = 0.03;
pub const MOBIL_ARMS: f64 = 0.02;
/// What an army at war burns besides its arms, as shares of the region's output: fuel (rails,
/// forges at the front) and ore (shot, shoes, rails) (W2). Thesis (to 0.135): coal and ore
/// were wanted only by the tool and arms works, so a pit was a poor choice whatever the times.
/// Counter: no war was fought without them; the pits are what an army runs on. Synthesis: an
/// army in the field buys both in its realm's markets, and short of fuel it moves slowly
/// (`MUNITIONS_SHORT`), so pits matter most when they are most needed.
pub const MUNITIONS: [f64; 2] = [0.06, 0.04];
/// The share of an army's strength lost with no fuel at all in its markets.
pub const MUNITIONS_SHORT: f64 = 0.3;
/// Tuning switch while the pits are calibrated (native only): STRATA_MUNX="fuel,ore,short,ore_short".
pub fn munx(i: usize) -> f64 {
    static K: std::sync::OnceLock<[f64; 4]> = std::sync::OnceLock::new();
    K.get_or_init(|| {
        let mut k = [MUNITIONS[0], MUNITIONS[1], MUNITIONS_SHORT, MUNITIONS_ORE_SHORT];
        if let Ok(x) = std::env::var("STRATA_MUNX") {
            for (j, v) in x.split(',').enumerate().take(4) {
                if let Ok(v) = v.parse() { k[j] = v; }
            }
        }
        k
    })[i]
}
/// The share lost with no ore: shot and shoes.
pub const MUNITIONS_ORE_SHORT: f64 = 0.2;
/// The reserves: a realm that calls them up (the answer "Call up the reserves" when the front
/// gives way) doubles its call-up for as long as the war lasts, and its army is this much
/// stronger for it. Until 0.37 the answer cost unrest by decree; now it costs what a second
/// levy costs, hands and arms, and buys what it buys, men.
pub const RESERVES: f64 = 0.25;
pub const CALL_COST: f64 = 50.0;
pub const WAR_UPKEEP: f64 = 12.0;
/// Years a peace holds before either side may declare again.
pub const TRUCE: i32 = 5;

/// Years after which a war has dragged, and a white peace is taken by anyone offered one.
pub const DRAGGED: f64 = 8.0;
/// The will to fight at or under which the side that declared a war signs a white peace (the
/// same figure at which it offers one itself).
pub const WHITE_WILL: f64 = 50.0;
/// (`STRATA_GOALS=old`, native only: a goal named binds nothing at the table, as before 0.42)
pub fn goal_rule() -> bool {
    static K: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *K.get_or_init(|| std::env::var("STRATA_GOALS").map(|x| x != "old").unwrap_or(true))
}
/// (`STRATA_WHITE=old`, native only: the rule before 0.41, for the paired bot runs)
pub fn white_rule() -> bool {
    static K: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *K.get_or_init(|| std::env::var("STRATA_WHITE").map(|x| x != "old").unwrap_or(true))
}
/// How fast the front moves toward the stronger side: the score gained in a year by a side
/// with all the strength there is.
pub const DRIFT: f64 = 0.5;
pub fn drift() -> f64 {
    static K: std::sync::OnceLock<f64> = std::sync::OnceLock::new();
    *K.get_or_init(|| std::env::var("STRATA_DRIFT").ok().and_then(|x| x.parse().ok()).unwrap_or(DRIFT))
}
/// Fronts, occupation and battles (W2). `STRATA_FRONTS=old` (native only): one front a war,
/// borders moved by breakthroughs, as to 0.135.
pub fn fronts_rule() -> bool {
    static K: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *K.get_or_init(|| std::env::var("STRATA_FRONTS").map(|x| x != "old").unwrap_or(true))
}
/// The levy by class (war slice W3, item 470). Thesis (to 0.137): the call-up took 3 in a
/// hundred of every region's hands, evenly. Counter: no army was drawn evenly. The lords ride
/// and the peasants march; owners' sons are officers and workers the infantry; that is the
/// whole class content of war. Synthesis: each order draws its army by a table of weights a
/// head, the soldiers come out of their own class's labour, and the dead come from the classes
/// that were sent, officers at four tenths the rate. `STRATA_LEVY=old` (native) draws evenly.
pub fn levy_rule() -> bool {
    static K: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *K.get_or_init(|| fronts_rule() && std::env::var("STRATA_LEVY").map(|x| x != "old").unwrap_or(true))
}
/// The weight a head of class `k` carries in the levy of an order `mode`.
pub fn levy_weight(mode: Mode, k: ClassKind) -> f64 {
    use ClassKind::*;
    match mode {
        // the peasants march; the lords ride with their retinues
        Mode::Tributary => match k { Peasants => 1.0, Lords => 0.5, _ => 0.3 },
        // the unwaged enlist for pay; workers fill the ranks; owners buy commissions
        Mode::Capitalist => match k { Unwaged => 1.2, Proletariat => 1.0, PettyOwners => 0.6, Traders | Landlords => 0.3, Capital => 0.2, _ => 0.5 },
        // one militia
        Mode::Communal => match k { Commoners | Cadre => 1.0, _ => 0.5 },
        Mode::Directorate => match k { Proletariat | Unwaged => 1.0, Capital => 0.1, _ => 0.5 },
        _ => 1.0,
    }
}
/// The war comes home (war slice W6, item 473). Thesis (to 0.140): a lost war humbles the
/// rulers and teaches the exploited a little. Counter: a lost war is where the modern
/// revolutions came from (Paris 1871, Petrograd 1917, Kiel 1918), and a war puts rifles in the
/// hands of the class sent to fight it. Synthesis: when the exploited class's will is spent
/// while it is under arms in numbers and sees who sent it, the front may turn; the rulers
/// answer with odds read from the realm's own figures (rule 273), and an unanswered turn is an
/// armed rising at the capital. A war won or lost sends veterans home with a demand two years
/// on. `STRATA_TURN=old` restores 0.140.
pub fn turn_rule() -> bool {
    static K: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *K.get_or_init(|| crisis_rule() && std::env::var("STRATA_TURN").map(|x| x != "old").unwrap_or(true))
}
/// The front may turn when the exploited class's will is at or under `TURN_WILL`, its soldiers
/// are `TURN_SOLDIERS` of the realm's people or more, and its clarity `TURN_CLARITY`; then by
/// `MUTINY_ODDS` a year, twice that when the side is losing.
/// (Measured, `examples/wars.rs`, 8 worlds of 300 years: the design's 15 and 0.3 turned 185
/// fronts and made 33 changes of order, in all 8 worlds; 10 and 0.1 turn 35 and make 6, in 4
/// of 8: "in some worlds and not most", as the design asks.)
pub const TURN_WILL: f64 = 10.0;
pub const TURN_SOLDIERS: f64 = 0.02;
pub const TURN_CLARITY: f64 = 0.4;
pub const MUTINY_ODDS: f64 = 0.1;
/// Shooting the ringleaders, when it works: weariness shed and what the class learns.
pub const SHOT_WEARY: f64 = 2.0;
pub const SHOT_CLARITY: f64 = 0.05;
/// A voice given: weariness shed.
pub const VOICE_WEARY: f64 = 1.5;
/// Years after a peace that the soldiers come home with a demand.
pub const VETERANS_YEARS: i32 = 2;
/// What veterans whose demand is already met add to their class's organisation.
pub const VETERANS_ORG: f64 = 0.03;

/// The crisis before a war (war slice W5, item 472). Thesis (to 0.139): a declaration starts
/// the shooting that day. Counter: the best of a war is the stand-off before it, who backs down
/// and who joins (Victoria 3's diplomatic play; July 1914), and a war seen coming can be
/// watched building. Synthesis: a declaration opens `CRISIS_YEARS` of crisis; both sides call up
/// and pay as at war, nobody fights, allies may be called and leagues may join; either side may
/// back down (the side declared on gives what was named and is humbled; the declarer is
/// humbled and keeps the infamy it paid). `STRATA_CRISIS=old` restores 0.139.
pub fn crisis_rule() -> bool {
    static K: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *K.get_or_init(|| levers_rule() && std::env::var("STRATA_CRISIS").map(|x| x != "old").unwrap_or(true))
}
pub const CRISIS_YEARS: f64 = 0.5;
/// Rulers nobody plays back down when the crisis ends with their side's strength, allies
/// counted, under this share of the other's: the side declared on, and the declarer.
/// (Measured, `examples/wars.rs`, 8 worlds: the design's 0.5 had 65 declarations in 100 end
/// in a back-down, 0.3 36, 0.2 22; the design asks one in five to one in three: 0.25.)
pub const BACK_DOWN_B: f64 = 0.25;
pub const BACK_DOWN_A: f64 = 1.0 / 1.3;
/// (tuning, native only: STRATA_BACKX="declared on, declarer")
pub fn backx(i: usize) -> f64 {
    static K: std::sync::OnceLock<[f64; 2]> = std::sync::OnceLock::new();
    K.get_or_init(|| {
        let mut k = [BACK_DOWN_B, BACK_DOWN_A];
        if let Ok(x) = std::env::var("STRATA_BACKX") {
            for (j, v) in x.split(',').enumerate().take(2) {
                if let Ok(v) = v.parse() { k[j] = v; }
            }
        }
        k
    })[i]
}

/// The three levers of a war (war slice W4, item 471). Thesis (to 0.138): between declaring
/// and the peace the player had one dilemma, the reserves, and nothing else to decide.
/// Counter: the player is the realm's ruling order, never its general (Raven, 29 Nov), so the
/// verbs cannot be orders to armies. Synthesis: three class decisions in the five-button form,
/// who is sent (the call-up), who pays (the bill) and the war plan, one plan to a side of a
/// war, never one to a front. `STRATA_LEVERS=old` restores 0.138.
pub fn levers_rule() -> bool {
    static K: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *K.get_or_init(|| levy_rule() && std::env::var("STRATA_LEVERS").map(|x| x != "old").unwrap_or(true))
}
/// The call-up, -2 (stand down) to +2 (total), 0 the steady partial call-up: hands under arms
/// as a multiple of `MOBIL_HANDS`, the army's strength and the weariness a year of war brings.
/// General (+1) replaces the reserves dilemma's answer.
pub const CALLUP: [&str; 5] = ["Stand down", "Garrison", "Partial", "General", "Total"];
pub const CALLUP_UNDER: [f64; 5] = [0.3, 0.6, 1.0, 1.6, 2.4];
pub const CALLUP_STRENGTH: [f64; 5] = [0.55, 0.8, 1.0, 1.25, 1.45];
pub const CALLUP_WEARY: [f64; 5] = [0.5, 0.75, 1.0, 1.35, 1.8];
/// Who pays for the war, -2 to +2, 0 the steady default (borrowing, `debt.rs`): the bill
/// falls on the land, on the workers' wages, on nobody now, on profits, or on the owners of
/// the arms works. Anything but borrowing feeds the soldiers off the treasury's books.
pub const PAYS: [&str; 5] = ["Requisition", "Wage stop", "Borrow", "Profits tax", "Expropriate"];
/// What the bill takes from the incomes it falls on while the war lasts (the steps in order).
pub const BILL_TAKE: [f64; 5] = [0.08, 0.10, 0.0, 0.10, 0.20];
/// What a wage stop hands the owners, of their own income.
pub const WAGE_STOP_GAIN: f64 = 0.10;
/// Investment kept under a profits tax and under expropriation.
pub const BILL_INVEST: [f64; 2] = [0.9, 0.85];
/// Strength the arms bought with a profits tax give, and the arms works under the state's
/// hand. (Measured on the bite gate: a profits tax that only slowed investment moved nothing
/// by more than 1% in five years; the owners hold a twentieth of the say, so their will barely
/// shifts a side's. What the tax buys is arms: 1.15 read 9%, so 1.2. Expropriation at 1.1
/// read 7%; 1.3 reads 21%.)
pub const TAXED_ARMS: f64 = 1.3;
pub const EXPROPRIATED_ARMS: f64 = 1.3;
/// Will a class loses while the bill falls on it; the owners expropriated lose more.
pub const BILL_WILL: f64 = 15.0;
pub const EXPROPRIATED_WILL: f64 = 40.0;
/// War plans: three any side may take, and one for each order. `NO_PLAN`: the officers' own.
pub const PLANS: [&str; 7] = ["Hold the line", "Offensive", "Attrition", "Raid and burn", "Buy the war", "People's war", "Shock and terror"];
pub const NO_PLAN: u8 = 255;
/// Years a change of plan costs, at `PLAN_CHANGE` of the side's strength.
pub const PLAN_YEARS: f64 = 0.25;
pub const PLAN_CHANGE: f64 = 0.9;
/// Battles a year (as a multiple), the side's own dead, its advance when it wins, per plan.
pub const PLAN_BATTLES: [f64; 7] = [0.6, 1.5, 0.35, 1.0, 1.0, 1.0, 1.6];
pub const PLAN_DEAD: [f64; 7] = [0.7, 1.4, 1.0, 1.0, 1.0, 1.0, 1.0];
pub const PLAN_ADVANCE: [f64; 7] = [0.5, 1.3, 1.0, 1.0, 1.0, 1.0, 1.4];
/// Attrition: the enemy's arms short (x 0.9) and its weariness doubled, with battles at x 0.35
/// (0.139: x 0.965, half again and x 0.5 read 6 to 9.9% in the bite gate once wars settled
/// sooner; now 11%).
pub const ATTRITION_STRENGTH: f64 = 0.9;
pub const ATTRITION_WEARY: f64 = 2.0;
/// Raid and burn: no land held; the regions facing the raiders turn out `RAIDED_OUTPUT` and
/// the raiders carry off `PLUNDER` of their revenue a year; infamy a year.
pub const RAIDED_OUTPUT: f64 = 0.8;
pub const PLUNDER: f64 = 0.15;
pub const RAID_INFAMY: f64 = 0.5;
/// Buy the war: strength for twice the soldiers' pay.
/// (1.2 and 1.3 read 6-10%: twice the pay empties a treasury and unpaid soldiers fight at
/// three quarters, so the bought war must buy more)
/// (0.141: 1.5 -> 1.7, and Shock and terror battles 1.3 -> 1.6, advance 1.25 -> 1.4: once
/// fronts can turn, both read under a tenth in the bite gate)
/// (item 544: 1.7 -> 1.85, read 10% short of the line once a split class gathers more slowly)
pub const BOUGHT_STRENGTH: f64 = 1.85;
/// People's war (defending only): the occupier advances at 0.7, takes no requisition, and the
/// defenders tire at 0.8.
/// (0.7 and 0.8 read 9% on the bite gate, 0.5 and 0.7 8%: the partisans behind the lines also
/// cost the occupier `PEOPLES_STRENGTH` of its strength against them)
pub const PEOPLES_ADVANCE: f64 = 0.5;
pub const PEOPLES_WEARY: f64 = 0.7;
/// (item 544: 0.7 -> 0.6, the plan read 7% on the same shift of the world)
pub const PEOPLES_STRENGTH: f64 = 0.6;
/// Shock and terror: infamy a year.
pub const TERROR_INFAMY: f64 = 1.0;
/// The plan an order may take beside the three common ones.
pub fn order_plan(mode: Mode) -> Option<u8> {
    match mode {
        Mode::Tributary => Some(3),
        Mode::Capitalist => Some(4),
        Mode::Communal => Some(5),
        Mode::Directorate => Some(6),
        _ => None,
    }
}
/// Will class `k` loses to bill `bill` (-2..2), as `war::PAYS` lays it.
pub fn bill_will(bill: i8, k: ClassKind) -> f64 {
    use ClassKind::*;
    match (bill, k) {
        (-2, Peasants | Commoners) | (-1, Proletariat) | (1, Capital | Landlords | Traders) => BILL_WILL,
        (2, Capital | Landlords) => EXPROPRIATED_WILL,
        _ => 0.0,
    }
}
/// Index into the five-step tables for a setting -2..2.
pub fn step5(x: i8) -> usize {
    (x.clamp(-2, 2) + 2) as usize
}
/// Effects of a side's plan (battles, own dead, own advance), `NO_PLAN` neutral.
pub fn plan_fx(plan: u8) -> (f64, f64, f64) {
    if levers_rule() && (plan as usize) < PLANS.len() {
        let k = plan as usize;
        (PLAN_BATTLES[k], PLAN_DEAD[k], PLAN_ADVANCE[k])
    } else {
        (1.0, 1.0, 1.0)
    }
}

/// Does class `k` give an order `mode` its officers (who die at `OFFICERS_DIE` the rate)?
pub fn officers(mode: Mode, k: ClassKind) -> bool {
    use ClassKind::*;
    match mode {
        Mode::Tributary => k == Lords,
        Mode::Capitalist => matches!(k, Capital | Landlords),
        Mode::Communal | Mode::Directorate => k == Cadre,
        _ => false,
    }
}
pub const OFFICERS_DIE: f64 = 0.4;
/// Will a class loses for its dead, as a share of its people (400 points for all of them), and
/// for its hands under arms (250 points for all of them: 7.5 for the usual three in a hundred).
pub const WILL_DEAD: f64 = 400.0;
pub const WILL_HANDS: f64 = 250.0;
/// The share of region `r`'s soldiers each of its classes gives (in the order of `r.classes`).
pub fn levy_of(r: &crate::history::Region) -> Vec<f64> {
    let w: Vec<f64> = r.classes.iter().map(|c| c.share * if levy_rule() { levy_weight(r.mode, c.kind) } else { 1.0 }).collect();
    let t: f64 = w.iter().sum::<f64>().max(1e-12);
    w.into_iter().map(|x| x / t).collect()
}
/// How hard the levy falls on the land against the rest of the region's work: (on the grain,
/// on everything else), each 1 where the levy falls evenly. The soldiers come out of their own
/// class's labour: a peasant levy cuts the grain, a workers' levy the mills.
pub fn levy_split(r: &crate::history::Region) -> (f64, f64) {
    if !levy_rule() {
        return (1.0, 1.0);
    }
    let land = |k: ClassKind| matches!(k, ClassKind::Peasants | ClassKind::Commoners);
    let lv = levy_of(r);
    let (mut sold, mut pop) = (0.0, 0.0);
    for (c, x) in r.classes.iter().zip(&lv) {
        if land(c.kind) {
            sold += x;
            pop += c.share;
        }
    }
    let a = if pop > 0.01 { (sold / pop).min(3.0) } else { 1.0 };
    let b = if pop < 0.99 { ((1.0 - sold) / (1.0 - pop)).min(3.0) } else { 1.0 };
    (a, b)
}

/// Battles on a line in a year. Each moves the line `drift() / BATTLES_A_YEAR` toward its
/// winner, and the winner is drawn by strength, so the yearly move expected is the drift of
/// old (thesis kept: the stronger side gains as fast as before; only the steps are now events).
pub const BATTLES_A_YEAR: f64 = 12.0;
/// Of the people of the regions on a line, the share a battle kills: the flat 0.3 in a hundred
/// a year at the front of old, spread over the year's battles; the loser buries three of every
/// four dead.
pub const BATTLE_DEAD: f64 = 0.003 / BATTLES_A_YEAR;
/// What an occupied region turns out, against peace.
pub const OCCUPIED_OUTPUT: f64 = 0.5;
/// The share of an occupied region's revenue its occupier takes for itself.
pub const REQUISITION: f64 = 0.1;
/// Infamy a realm gathers in a year for each region its armies hold of another's (W2). Thesis
/// (to 0.136): infamy was counted when a province changed hands, and breakthroughs changed
/// many. Counter: with borders moved only at a peace, the leagues that ringed a conqueror
/// almost never formed (`tests/wars.rs`, four worlds: feared realm-years 574 at 0.136, 18).
/// Synthesis: neighbours fear an army standing in another realm's land, as they feared land
/// taken; holding two regions ten years counts as taking two (feared realm-years 360, leagues
/// joined 84 against 128 at 0.136).
pub const HOLD_INFAMY: f64 = 0.1;
/// War score: weights of the people held (occupied over all) and of the lines' mean.
pub const SCORE_HELD: f64 = 0.6;
pub const SCORE_LINES: f64 = 0.4;
/// Where a line stands after it breaks through and a region is taken or freed.
pub const LINE_AFTER: f64 = 0.35;
/// Battles kept for the page.
pub const BATTLES_KEPT: usize = 64;
/// The war score (for the winner) from which a peace may name a province nobody occupies.
pub const SCORE_PROVINCE: f64 = 0.5;

/// (`STRATA_WARS=old`, native only: wars the player is not in are settled in one stroke, as before 0.33)
/// Infamy at which a realm's neighbours begin to join whoever it is fighting.
pub const LEAGUE_AT: f64 = 2.0;
/// The chance in a year of war that one of them does, at that infamy; one more for each
/// point above it.
pub const LEAGUE_ODDS: f64 = 0.4;
/// Infamy shed in a year.
pub const FADES: f64 = 0.05;

/// Encirclement that grows with success (0.40, item 325).
///
/// Thesis (to 0.39): a commune is ringed as far as the strongest owning realm on its borders
/// outweighs it in arms. So a commune that does well grows strong and the ring falls away:
/// the best-run commune had no threat left (measured on the councils' switch: a Builder
/// lasted 96 years of 100).
/// Counter: that is backwards. No owning order ever left alone a neighbour whose working
/// people lived visibly better than its own; the better the commune did, the less it could
/// be suffered. Success is the threat.
/// Synthesis: alarm. An owning realm is alarmed by a commune on its border as far as the
/// commune's working people out-live its own (`Sim::living_of`: what the exploited class has
/// to live on a head). Alarm is material on both sides of the border: the alarmed realm arms
/// out of its rulers' table (`ALARM_ARMS` of the levy a ringed commune pays), trades with the
/// commune less (`ALARM_EMBARGO`), and is readier to declare on it (`ALARM_ODDS`). Its arms
/// are what tightens the ring: siege is still read from arms against arms.
///
/// The lead at which alarm is full: the commune's people live half again as well.
pub const LEAD_FULL: f64 = 0.5;
/// Arms an alarmed realm buys, as a share of `history::ARMS_LEVY`, at full alarm.
pub const ALARM_ARMS: f64 = 0.5;
/// How much likelier a declaration on the commune is at full alarm (times 1 + this).
pub const ALARM_ODDS: f64 = 2.0;
/// The share of trade across the border that full alarm shuts.
pub const ALARM_EMBARGO: f64 = 0.7;
/// The chance in a year of war that an owning realm at full alarm comes in against the commune.
pub const ALARM_JOIN: f64 = 0.5;
/// Alarm from which a realm that would not otherwise make war declares on a commune.
pub const ALARM_WAR: f64 = 0.5;

/// Tuning switches for alarm (native only): STRATA_SIEGEX="lead,arms,odds,embargo,war";
/// STRATA_SIEGEX=off is the rule before 0.40.
pub fn alarm_tune(i: usize) -> f64 {
    static K: std::sync::OnceLock<[f64; 5]> = std::sync::OnceLock::new();
    K.get_or_init(|| {
        let mut k = [LEAD_FULL, ALARM_ARMS, ALARM_ODDS, ALARM_EMBARGO, ALARM_WAR];
        if let Ok(x) = std::env::var("STRATA_SIEGEX") {
            if x == "off" {
                return [f64::INFINITY, 0.0, 0.0, 0.0, f64::INFINITY];
            }
            for (j, v) in x.split(',').enumerate().take(5) {
                if let Ok(v) = v.parse() { k[j] = v; }
            }
        }
        k
    })[i]
}

/// Tuning switches while the rule is being balanced (native only): STRATA_WARX="edge,chance,demand".
pub fn tune(i: usize) -> f64 {
    static K: std::sync::OnceLock<[f64; 6]> = std::sync::OnceLock::new();
    K.get_or_init(|| {
        let mut k = [1.3, 0.06, 1.0, LEAGUE_AT, LEAGUE_ODDS, FADES];
        if let Ok(x) = std::env::var("STRATA_WARX") {
            for (j, v) in x.split(',').enumerate().take(6) {
                if let Ok(v) = v.parse() { k[j] = v; }
            }
        }
        k
    })[i]
}

pub fn fought() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_WARS").map(|x| x != "old").unwrap_or(true))
}

/// A war's length in words: "7 months", "a year", "3 years".
pub fn lasted(age: f64) -> String {
    let months = (age * 12.0).round() as i64;
    match months {
        m if m < 1 => "some weeks".to_string(),
        1 => "a month".to_string(),
        m if m < 12 => format!("{m} months"),
        m if m < 18 => "a year".to_string(),
        m => format!("{} years", (m as f64 / 12.0).round() as i64),
    }
}

impl Sim {
    pub fn player_polity(&self) -> Option<usize> {
        self.seat.as_ref().filter(|s| !s.over).map(|s| self.regions[s.region].polity)
    }

    /// What a polity can put in the field: people, tools, the state's share, organisation.
    pub fn military(&self, p: usize) -> f64 {
        // soldiers who are not paid fight badly: an empty treasury in wartime costs a quarter of the army
        // (W4: unless the bill falls on a class, which feeds them whatever the treasury holds)
        let unpaid = self.treasury_of(p) <= 0.0 && self.wars_on.iter().any(|w| w.a.contains(&p) || w.b.contains(&p)) && (!levers_rule() || self.polities[p].purse.pays == 0);
        let paid = if unpaid { 0.75 } else { 1.0 };
        let levers = self.call_strength(p);
        let reserves = |m: f64| if levers_rule() { 1.0 } else { 1.0 + RESERVES * (m - 1.0).max(0.0) };
        levers * paid * self.regions
            .iter()
            .filter(|r| r.polity == p)
            .map(|r| {
                let org_bonus = if r.mode == Mode::Communal { 1.0 + r.classes.iter().map(|c| c.org * c.share).sum::<f64>() } else { 1.0 };
                // an angry rear fights badly
                reserves(r.mobilised) * r.arsenal() * r.pop * (r.state_share * 3.0 + r.arms * crate::history::ARMS_YIELD + 0.05 + 0.2 * r.inst(InstKind::Militia)) * r.tools.sqrt() * org_bonus * (1.0 - 0.5 * r.unrest) * (1.0 - 0.35 * r.market.shortage[crate::goods::ARMS]) * (1.0 - if fronts_rule() { munx(2) * r.market.shortage[crate::goods::FUEL] + munx(3) * r.market.shortage[crate::goods::ORE] } else { 0.0 }) * (1.0 + 0.2 * r.level(crate::works::FORT) as f64)
            })
            .sum::<f64>()
    }

    pub fn at_war(&self, p: usize, q: usize) -> bool {
        self.wars_on.iter().any(|w| (w.a.contains(&p) && w.b.contains(&q)) || (w.a.contains(&q) && w.b.contains(&p)))
    }

    pub fn polity_mode(&self, p: usize) -> Mode {
        let cap = self.polities[p].capital_region;
        if self.regions[cap].polity == p {
            return self.regions[cap].mode;
        }
        self.regions.iter().filter(|r| r.polity == p).max_by(|x, y| x.pop.partial_cmp(&y.pop).unwrap()).map(|r| r.mode).unwrap_or(Mode::Collapsed)
    }

    /// Polities that share a border with `p`.
    pub fn neighbours_of(&self, p: usize) -> Vec<usize> {
        let mut out = vec![];
        for r in self.regions.iter().filter(|r| r.polity == p) {
            for &n in &self.world.regions[r.id].neighbours {
                let q = self.regions[n].polity;
                if q != p && !out.contains(&q) {
                    out.push(q);
                }
            }
        }
        out
    }

    /// Where a war is being fought: (region of side a, region of side b) pairs that touch.
    pub fn fronts(&self, w: &War) -> Vec<(usize, usize)> {
        let mut out = vec![];
        for r in self.regions.iter().filter(|r| w.a.contains(&r.polity)) {
            for &n in &self.world.regions[r.id].neighbours {
                if w.b.contains(&self.regions[n].polity) {
                    out.push((r.id, n));
                }
            }
        }
        out
    }

    /// The realm `p` is a subject of, if that realm still stands.
    pub fn overlord_of(&self, p: usize) -> Option<usize> {
        self.polities[p].purse.overlord.filter(|&o| o != p && self.polities[o].alive && self.polities[p].alive)
    }

    /// The realms that are subjects of `o`.
    pub fn subjects_of(&self, o: usize) -> Vec<usize> {
        (0..self.polities.len()).filter(|&s| self.overlord_of(s) == Some(o)).collect()
    }

    /// What realm `p`'s treasury takes in over a year, at last year's pace.
    pub fn income_of(&self, p: usize) -> f64 {
        let month = if self.played(p) { self.seat.as_ref().map(|s| s.rate).unwrap_or(0.0) } else { self.polities[p].purse.rate };
        (12.0 * month).max(0.0)
    }

    /// The tribute subject `s` pays its overlord in a year.
    pub fn tribute_of(&self, s: usize) -> f64 {
        SUBJECT_TRIBUTE * self.income_of(s)
    }

    /// Realm `s` becomes the subject of `o`. A subject holds no subjects: whatever `s` held
    /// goes free.
    pub(crate) fn make_subject(&mut self, s: usize, o: usize) {
        for q in self.subjects_of(s) {
            self.polities[q].purse.overlord = None;
        }
        self.polities[s].purse.overlord = Some(o);
    }

    /// The player's realm throws off its overlord: it is free at once, and at war with the
    /// realm it was subject to.
    pub fn throw_off(&mut self, year: i32) -> bool {
        let Some(me) = self.player_polity() else { return false };
        let Some(o) = self.overlord_of(me) else { return false };
        self.break_free(me, o, year)
    }

    pub(crate) fn break_free(&mut self, s: usize, o: usize, year: i32) -> bool {
        self.polities[s].purse.overlord = None;
        let text = format!("Year {}: The {} threw off the {} and paid it no more tribute.", year, self.polities[s].name, self.polities[o].name);
        let cap = self.polities[s].capital_region;
        self.event(year, Some(cap), EventKind::War, text, vec![]);
        // (no truce stands between a subject and the realm it was sworn to)
        self.set_truce(s, o, year);
        self.set_truce(o, s, year);
        if self.played(s) {
            if let Some(r) = self.seat.as_mut().and_then(|x| x.reigns.last_mut()) {
                r.wars += 1;
            }
        }
        // (it fights to be let go, and to have its old overlord seen to fail)
        self.declare_for(s, o, Deal { humble: true, ..Deal::default() }, year);
        true
    }

    /// What a ruler who names nothing in particular goes to war for: a province on the
    /// border, or the realm itself where it holds only one (as a one-region realm that gave
    /// in was always annexed: item 292).
    pub fn default_goal(&self, pb: usize) -> Deal {
        if self.regions.iter().filter(|r| r.polity == pb).count() <= 1 { Deal { annex: true, ..Deal::default() } } else { Deal::LAND }
    }

    /// Can realm `pa` go to war on `pb` for `goal`, and what infamy does naming it cost?
    /// None: not a goal a war can be declared for.
    ///
    /// War goals after Victoria 3 (0.42, item 311 c). Thesis (to 0.41): a war is declared
    /// for nothing in particular, and what it was for is decided at the table by whoever is
    /// winning. Counter: then the neighbours cannot judge a war until it is over, an attacker
    /// has nothing it came for and so can be sent home with a gesture (a ruler who offered
    /// to be humbled once the front was -30 lost nothing by being attacked: measured, 0.41),
    /// and a realm that gives in has no terms to give in to. Synthesis: the side that
    /// declares names its goal, a set of the concessions of the peace table.
    /// - Its infamy is counted when the goal is named, whether or not the war is won: one
    ///   for a province, one for a subject, one for each region of a realm annexed. A
    ///   humbling and reparations cost none; investment rights and an open door half of one each.
    /// - It can ask at the table for no more than it named (by weight).
    /// - While it has the front and the will, it accepts nothing lighter than it came for.
    /// - A defender that gives in gives what was named, and is humbled.
    pub fn goal_cost(&self, pa: usize, pb: usize, goal: Deal) -> Option<f64> {
        let held = self.regions.iter().filter(|r| r.polity == pb).count();
        if goal.is_empty() || goal.annex && (held > ANNEX_MOST || goal.province || goal.pay || goal.subject || goal.humble || goal.rights || goal.door) {
            return None;
        }
        // (rights are asked only by a realm whose capital looks abroad, of one that has not
        // granted them already, and within the grants a capital can hold)
        if goal.rights && !self.rights_open(pa, pb) {
            return None;
        }
        if goal.door && !self.door_open(pa, pb) {
            return None;
        }
        // (a realm of one region has no province to give short of itself)
        if goal.province && held <= 1 {
            return None;
        }
        if goal.subject && (self.overlord_of(pa).is_some() || self.overlord_of(pb).is_some()) {
            return None;
        }
        // (an order is changed only to another, and with nothing beside it but a humbling or reparations)
        if goal.regime && (goal.province || goal.subject || goal.annex || goal.rights || goal.door || !self.orders_differ(pa, pb)) {
            return None;
        }
        Some(if goal.annex { held as f64 } else { goal.province as u8 as f64 + goal.subject as u8 as f64 + goal.regime as u8 as f64 + 0.5 * goal.rights as u8 as f64 + 0.5 * goal.door as u8 as f64 })
    }

    /// Can realm `pa`'s capital be granted investment rights in `pb`'s land at a peace table
    /// (`W_RIGHTS`)?
    pub fn rights_open(&self, pa: usize, pb: usize) -> bool {
        pa != pb && self.exports_capital(pa) && !self.rights.iter().any(|r| r.from == pa && r.to == pb) && self.rights.iter().filter(|r| r.from == pa).count() < crate::abroad::RIGHTS_MAX && (0..self.regions.len()).any(|i| self.regions[i].polity == pb && self.hosts_foreign(i))
    }

    /// Do realms `pa` and `pb` live under different orders (by their capitals), neither of
    /// them fallen apart? (Who can name regime change against whom.)
    pub fn orders_differ(&self, pa: usize, pb: usize) -> bool {
        let (ma, mb) = (self.polity_mode(pa), self.polity_mode(pb));
        ma != mb && ma != Mode::Collapsed && mb != Mode::Collapsed
    }

    /// What a ruler nobody plays goes to war for (`W_REGIME`): to put down the order of a
    /// commune that alarms it (`alarm`, from `alarm_toward`), and otherwise what its order
    /// wants of a neighbour.
    ///
    /// Item 311, rule 291 (0.70). Thesis (to 0.69): every ruler nobody plays went to war for
    /// a province, whatever it was, so the whole peace table was hers alone. Counter: an
    /// order wants of its neighbours what its ruling class lives on (Victoria 3 gives each
    /// AI its war goals by its interests). Synthesis:
    /// - Capital whose own land is too dear for it (`exports_capital`) goes to war for the
    ///   right to invest in a neighbour's land, and to have it humbled: land costs soldiers
    ///   to hold, a market abroad pays (Lenin, Imperialism ch. 4).
    /// - Lords and a directorate far the stronger (`SUBJECT_ODDS`) make the neighbour a
    ///   subject, which pays tribute and keeps its own rulers: the tributary relation itself
    ///   (Wickham, Framing ch. 2). Otherwise they take a province.
    /// - Councils take a province: a commune has no tribute to take nor capital to send.
    /// - A realm of one region is annexed, as before.
    pub fn goal_toward(&self, pa: usize, pb: usize, alarm: f64) -> Deal {
        if regime_rule() && alarm >= alarm_tune(4) && self.polity_mode(pb) == Mode::Communal && self.goal_cost(pa, pb, Deal::REGIME).is_some() {
            return Deal::REGIME;
        }
        let base = self.default_goal(pb);
        if !order_goals() || base.annex {
            return base;
        }
        let rights = Deal { rights: true, humble: true, ..Deal::default() };
        let subject = Deal { subject: true, ..Deal::default() };
        match self.polity_mode(pa) {
            Mode::Capitalist if self.goal_cost(pa, pb, rights).is_some() => rights,
            Mode::Tributary | Mode::Directorate if self.military(pa) >= SUBJECT_ODDS * self.military(pb) && self.goal_cost(pa, pb, subject).is_some() => subject,
            _ => base,
        }
    }

    /// Capital that has won what its position would let it charge for takes a market instead of
    /// a payment where there is one to take (item 716): reparations end with the truce, and
    /// trade makes customers. For rulers nobody plays; the player picks her own terms.
    fn door_or_pay(&self, deal: Deal, winner: usize, loser: usize) -> Deal {
        if deal.pay && !deal.annex && !deal.regime && !self.played(winner) && self.polity_mode(winner) == Mode::Capitalist && self.door_open(winner, loser) {
            Deal { pay: false, door: true, ..deal }
        } else {
            deal
        }
    }

    /// War declared for nothing named: `default_goal`.
    pub fn declare_war(&mut self, pa: usize, pb: usize, year: i32) -> bool {
        let goal = self.default_goal(pb);
        self.declare_for(pa, pb, goal, year)
    }

    pub fn declare_for(&mut self, pa: usize, pb: usize, goal: Deal, year: i32) -> bool {
        if pa == pb || self.at_war(pa, pb) || !self.polities[pa].alive || !self.polities[pb].alive {
            return false;
        }
        let Some(prepaid) = self.goal_cost(pa, pb, goal) else { return false };
        // neither a subject nor its overlord declares on the other (`throw_off` frees first)
        if self.overlord_of(pa) == Some(pb) || self.overlord_of(pb) == Some(pa) {
            return false;
        }
        // Subjects are called into their overlord's wars, and an overlord stands beside a
        // subject that is attacked (`SUBJECT_TRIBUTE`). A realm with a war on its hands
        // already stays where it is.
        let busy = |p: usize| self.wars_on.iter().any(|w| w.a.contains(&p) || w.b.contains(&p));
        let mut a = vec![pa];
        a.extend(self.subjects_of(pa).into_iter().filter(|&s| s != pb && !busy(s)));
        let mut b = vec![pb];
        b.extend(self.subjects_of(pb).into_iter().filter(|&s| !a.contains(&s) && !busy(s)));
        if let Some(o) = self.overlord_of(pb).filter(|&o| !a.contains(&o) && !busy(o)) {
            b.push(o);
        }
        self.wars_on.push(War { a, b, since: year, age: 0.0, score: 0.0, taken: (0, 0), dead: (0.0, 0.0), offer: None, offer_left: 0.0, offer_wait: 1.0, goal, prepaid, lines: vec![], battles: vec![], dead_by: [[0.0; 10]; 2], plan: [NO_PLAN; 2], plan_wait: [0.0; 2], crisis: if crisis_rule() { CRISIS_YEARS } else { 0.0 } });
        // the neighbours count what a realm sets out to take, the day it says so
        self.polities[pa].purse.infamy += prepaid;
        // (who came in with whom is said once, in the chronicle)
        let w = self.wars_on.last().unwrap().clone();
        for (side, lead) in [(&w.a, pa), (&w.b, pb)] {
            for &q in side.iter().filter(|&&q| q != lead) {
                let text = format!("Year {}: The {} entered the war beside the {}, {}.", year, self.polities[q].name, self.polities[lead].name, if self.overlord_of(q) == Some(lead) { "its overlord" } else { "its subject" });
                let cap = self.polities[q].capital_region;
                self.event(year, Some(cap), EventKind::War, text, vec![]);
            }
        }
        let at = self.fronts(self.wars_on.last().unwrap()).first().map(|f| f.1).unwrap_or(self.polities[pb].capital_region);
        // a war has a face: whoever commands for the side that declared it
        let seat = self.regions.iter().position(|r| r.polity == pa).unwrap_or(at);
        let ruler = self.regions[seat].ruling().map(|c| self.regions[seat].classes[c].kind).unwrap_or(ClassKind::Lords);
        let general = self.figure(seat, ruler, Sub::Reaction, year);
        let text = format!("Year {}: The {} declared war on the {} {}. {} commands for the {}.", year, self.polities[pa].name, self.polities[pb].name, Self::goal_words(goal), self.figures[general].name, self.polities[pa].name);
        self.event(year, Some(at), EventKind::War, text, vec![general]);
        true
    }

    /// The will to fight realm `p` would bring to a new war today (`side_support` on its first
    /// day): what its earlier wars left, its unrest, its pay chest. Item 310 (b), seen in 0.42: a
    /// ruler declared with its will already at 50 and was spent the day it declared, so its
    /// war ended in a white peace within weeks. A ruler nobody plays does not declare, and an
    /// alarmed realm does not come in, at `WHITE_WILL` or under.
    pub fn fresh_will(&self, p: usize) -> f64 {
        let (mut pop, mut un) = (0.0, 0.0);
        for r in self.regions.iter().filter(|r| r.polity == p) {
            pop += r.pop;
            un += r.pop * r.unrest;
        }
        let unrest = if pop > 0.0 { un / pop } else { 0.0 };
        let unpaid = if self.treasury_of(p) <= 0.0 { 20.0 } else { 0.0 };
        (100.0 - (6.0 * self.weary_of(p)).min(60.0) - 40.0 * unrest - unpaid).clamp(0.0, 100.0)
    }

    /// Does side a (or b) of war `wi` hold the front at `LAND_FRONT` or better? Such a side is
    /// not spent by its will alone (0.45). Thesis (0.41): the side that declared goes home with
    /// nothing once its will is at `WHITE_WILL`. Counter (measured on 0.45's interventions): the
    /// will of a side that is winning wears with the years as fast as the loser's, so a ring
    /// that had beaten a commune to -0.8 was spent first and signed a white peace from the
    /// front it held. Synthesis: what a side has won at the front keeps it at the table; with
    /// the front at +50 it holds out for terms until the war drags (`DRAGGED`) or the front
    /// turns. `STRATA_HOLD=off`, native only, restores the rule before.
    pub fn holds_front(&self, wi: usize, a: bool) -> bool {
        let Some(w) = self.wars_on.get(wi) else { return false };
        // (the side that declared only: it came for something, and holds out for it. The side
        // declared on signs as before, so a conqueror beaten back is not held to a war it lost)
        hold_rule() && a && w.score >= LAND_FRONT
    }

    /// The intervention (0.45): a war declared to put down a commune's order is every alarmed
    /// owner's war from its first day. Each owning realm on the commune's border that is at
    /// peace and alarmed past `ALARM_WAR` comes in beside the declarer at once, as the ring it
    /// already is; the rest may still come in later (`ALARM_JOIN`). Not the player: she chooses.
    pub fn intervene(&mut self, wi: usize, year: i32) {
        let w = self.wars_on[wi].clone();
        if !w.goal.regime {
            return;
        }
        let commune = w.b[0];
        if self.polity_mode(commune) != Mode::Communal {
            return;
        }
        let me = self.player_polity();
        let owning = |s: &Self, p: usize| matches!(s.polity_mode(p), Mode::Tributary | Mode::Capitalist | Mode::Directorate);
        let busy = |s: &Self, q: usize| s.wars_on.iter().any(|x| x.a.contains(&q) || x.b.contains(&q));
        let come: Vec<usize> = self.neighbours_of(commune).into_iter().filter(|&q| self.polities[q].alive && Some(q) != me && owning(self, q) && !busy(self, q) && self.overlord_of(q).is_none() && self.alarm_toward(q, commune) >= alarm_tune(4) && self.fresh_will(q) > WHITE_WILL).collect();
        for q in come {
            self.wars_on[wi].a.push(q);
            let text = format!("Year {}: The {} entered the war beside the {}, to make an end of the example the {} sets.", year, self.polities[q].name, self.polities[w.a[0]].name, self.polities[commune].name);
            let cap = self.polities[q].capital_region;
            self.event(year, Some(cap), EventKind::War, text, vec![]);
        }
    }

    /// A goal in the chronicle's words: "to take a province and humble it".
    pub fn goal_words(goal: Deal) -> String {
        let mut parts: Vec<&str> = vec![];
        if goal.annex { parts.push("annex it whole") }
        if goal.province { parts.push("take a province") }
        if goal.subject { parts.push("make it a subject") }
        if goal.regime { parts.push("put down its order") }
        if goal.rights { parts.push("open its land to its capital") }
        if goal.door { parts.push("open its border to its goods") }
        if goal.pay { parts.push("make it pay") }
        if goal.humble { parts.push("humble it") }
        let n = parts.len();
        match n {
            0 => "for nothing it would name".to_string(),
            1 => format!("to {}", parts[0]),
            _ => format!("to {} and {}", parts[..n - 1].join(", "), parts[n - 1]),
        }
    }

    /// The neighbours that could declare war on the player, by the same test `wars` makes at each
    /// reckoning (every fifth year): (polity, chance of a declaration at the next reckoning, its
    /// strength in arms against the player's).
    /// A neighbour is listed while it is the kind of realm that makes war, even when it is too
    /// weak to try: that is the warning.
    pub fn war_threats(&self, year: i32) -> Vec<(usize, f64, f64)> {
        let Some(me) = self.player_polity() else { return vec![] };
        let mil = self.raw_mil();
        let mut out: Vec<(usize, f64, f64)> = vec![];
        for a in 0..self.regions.len() {
            let pa = self.regions[a].polity;
            if pa == me || !self.aggressive(a) {
                continue;
            }
            let borders = self.world.regions[a].neighbours.iter().filter(|&&b| self.regions[b].polity == me).count();
            if borders == 0 {
                continue;
            }
            let open = mil[pa] > 1.3 * mil[me] && !self.at_war(pa, me) && self.truce_until(pa) <= year;
            let ratio = mil[pa] / mil[me].max(1e-9);
            let pairs = if open { borders as i32 } else { 0 };
            match out.iter_mut().find(|t| t.0 == pa) {
                Some(t) => t.1 += pairs as f64,
                None => out.push((pa, pairs as f64, ratio)),
            }
        }
        // each border crossing is one roll a year at a fifth of six in a hundred (one roll of
        // six in a hundred every fifth year, until 0.33): the chance over five years
        // (and against a hand still on its training wheels, by her exposure, as `wars` rolls it)
        let e = self.exposure();
        let miss = if fought() { (1.0f64 - e * 0.06 / 5.0).dpowi(5) } else { 1.0 - 0.06 * e };
        for t in out.iter_mut() {
            t.1 = 1.0 - miss.dpowi(t.1 as i32);
        }
        out
    }

    /// The first year the player's realm and `q` may go to war again (0: no truce stands).
    pub fn truce_until(&self, q: usize) -> i32 {
        self.player_polity().map(|m| self.truce_between(m, q)).unwrap_or(0)
    }

    /// The first year realms `p` and `q` may go to war again (0: no truce stands). Each keeps
    /// its own record: the player's on her seat, a ruler's with its treasury.
    pub fn truce_between(&self, p: usize, q: usize) -> i32 {
        let rec = |x: usize, y: usize| if self.played(x) { self.seat.as_ref().and_then(|s| s.truce.get(&y).copied()) } else { self.polities[x].purse.truce.get(&y).copied() }.unwrap_or(0);
        rec(p, q).max(rec(q, p))
    }

    fn set_truce(&mut self, p: usize, q: usize, until: i32) {
        if self.played(p) {
            if let Some(s) = self.seat.as_mut() {
                s.truce.insert(q, until);
            }
        } else {
            self.polities[p].purse.truce.insert(q, until);
        }
    }

    /// A realm's infamy: provinces taken by war and not yet forgotten.
    pub fn infamy_of(&self, p: usize) -> f64 {
        self.polities.get(p).map(|x| x.purse.infamy).unwrap_or(0.0)
    }

    /// The chance in a year of war that a neighbour joins the enemies of a realm with this
    /// much infamy.
    pub fn league_odds(infamy: f64) -> f64 {
        if infamy < tune(3) { 0.0 } else { (tune(4) * (infamy - tune(3) + 1.0)).min(1.0) }
    }

    /// Years of war realm `p` has not yet slept off.
    /// What realm `p`'s call-up and bill do to its army (W4): the call-up's strength, and the
    /// arms works under the state's hand while it expropriates them at war.
    pub fn call_strength(&self, p: usize) -> f64 {
        if !levers_rule() {
            return 1.0;
        }
        let x = &self.polities[p].purse;
        let at_war = x.pays > 0 && self.wars_on.iter().any(|w| w.a.contains(&p) || w.b.contains(&p));
        CALLUP_STRENGTH[step5(x.call)] * if !at_war { 1.0 } else if x.pays == 2 { EXPROPRIATED_ARMS } else { TAXED_ARMS }
    }

    /// Who pays for realm `p`'s wars now: its bill (-2..2) while it is at war, else 0.
    pub fn bill_of(&self, p: usize) -> i8 {
        if !levers_rule() || p >= self.polities.len() || !self.wars_on.iter().any(|w| w.a.contains(&p) || w.b.contains(&p)) {
            return 0;
        }
        self.polities[p].purse.pays
    }

    /// The player's war levers: the call-up and the bill, -2..2.
    pub fn set_call(&mut self, v: i8) {
        if let Some(me) = self.player_polity() {
            self.polities[me].purse.call = v.clamp(-2, 2);
        }
    }
    pub fn set_pays(&mut self, v: i8) {
        if let Some(me) = self.player_polity() {
            self.polities[me].purse.pays = v.clamp(-2, 2);
        }
    }

    /// The plans the player's side of war `wi` may take: the three common ones, her order's
    /// own, and the people's war only on the side declared on.
    pub fn plans_open(&self, wi: usize) -> Vec<u8> {
        let (Some(me), Some(w)) = (self.player_polity(), self.wars_on.get(wi)) else { return vec![] };
        let mut out = vec![0, 1, 2];
        if let Some(k) = order_plan(self.polity_mode(me)) {
            if k != 5 || w.b.contains(&me) {
                out.push(k);
            }
        }
        out
    }

    /// The player sets her side's plan in war `wi` (`NO_PLAN` to leave it to the officers). A
    /// change costs `PLAN_YEARS` at `PLAN_CHANGE` of the side's strength.
    pub fn set_plan(&mut self, wi: usize, plan: u8) -> bool {
        let Some(me) = self.player_polity() else { return false };
        if plan != NO_PLAN && !self.plans_open(wi).contains(&plan) {
            return false;
        }
        let Some(w) = self.wars_on.get_mut(wi) else { return false };
        let side = if w.a.contains(&me) { 0 } else { 1 };
        if w.plan[side] != plan {
            if w.plan[side] != NO_PLAN || plan != NO_PLAN {
                w.plan_wait[side] = PLAN_YEARS;
            }
            w.plan[side] = plan;
        }
        true
    }

    /// Unplayed rulers' war levers, by a script per order (W4): called up generally when their
    /// lines are lost, the bill on the ruled when the treasury cannot pay, a plan by the odds.
    fn rulers_levers(&mut self, dt: f64) {
        let me = self.player_polity();
        for k in 0..self.wars_on.len() {
            let w = self.wars_on[k].clone();
            let sa: f64 = w.a.iter().map(|&p| self.military(p)).sum::<f64>().max(1.0);
            let sb: f64 = w.b.iter().map(|&p| self.military(p)).sum::<f64>().max(1.0);
            let mean = if w.lines.is_empty() { 0.0 } else { w.lines.iter().map(|l| l.x).sum::<f64>() / w.lines.len() as f64 };
            for side in 0..2 {
                let lead = if side == 0 { w.a[0] } else { w.b[0] };
                if Some(lead) == me {
                    continue;
                }
                let (ours, theirs, x) = if side == 0 { (sa, sb, mean) } else { (sb, sa, -mean) };
                let plan = if ours > 1.3 * theirs && x > -0.2 {
                    1
                } else if x < -0.3 {
                    if side == 1 && self.polity_mode(lead) == Mode::Communal { 5 } else { 0 }
                } else {
                    NO_PLAN
                };
                if self.wars_on[k].plan[side] != plan {
                    self.wars_on[k].plan[side] = plan;
                    self.wars_on[k].plan_wait[side] = PLAN_YEARS;
                }
            }
        }
        for p in 0..self.polities.len() {
            if Some(p) == me || !self.polities[p].alive {
                continue;
            }
            let lines: Vec<f64> = self.wars_on.iter().flat_map(|w| w.lines.iter().filter_map(|l| if l.p == p { Some(l.x) } else if l.q == p { Some(-l.x) } else { None }).collect::<Vec<_>>()).collect();
            if !self.wars_on.iter().any(|w| w.a.contains(&p) || w.b.contains(&p)) {
                self.polities[p].purse.call = 0;
                self.polities[p].purse.pays = 0;
                continue;
            }
            let mean = if lines.is_empty() { 0.0 } else { lines.iter().sum::<f64>() / lines.len() as f64 };
            self.polities[p].purse.call = if mean < -0.4 { 1 } else { 0 };
            let broke = self.polities[p].purse.funds() < self.upkeep_of(p) * 0.25;
            self.polities[p].purse.pays = if !broke {
                0
            } else {
                match self.polity_mode(p) {
                    Mode::Tributary | Mode::Communal => -2,
                    Mode::Capitalist | Mode::Directorate => -1,
                    _ => 0,
                }
            };
        }
        let _ = dt;
    }

    pub fn weary_of(&self, p: usize) -> f64 {
        if self.played(p) { self.seat.as_ref().map(|s| s.weary).unwrap_or(0.0) } else { self.polities[p].purse.weary }
    }

    /// What realm `p` has in its treasury: the player's on her seat, a ruler's in its purse.
    pub fn treasury_of(&self, p: usize) -> f64 {
        if self.played(p) { self.seat.as_ref().map(|s| s.treasury).unwrap_or(0.0) } else { self.polities[p].purse.treasury }
    }

    /// What a year of one war costs realm `p`: the soldiers of every region it holds.
    pub fn upkeep_of(&self, p: usize) -> f64 {
        let held = self.regions.iter().filter(|r| r.polity == p).count() as f64;
        WAR_UPKEEP * (1.0 + 0.5 * (held - 1.0).max(0.0))
    }

    /// What a year of one war costs the player's treasury: the soldiers of every region she holds.
    pub fn war_upkeep(&self) -> f64 {
        self.player_polity().map(|me| self.upkeep_of(me)).unwrap_or(0.0)
    }

    /// The player declares war on a neighbouring polity.
    pub fn player_declare(&mut self, target: usize, year: i32) -> bool {
        let goal = self.default_goal(target);
        self.player_declare_for(target, goal, year)
    }

    /// The player declares war on `target` for `goal` (`goal_cost`).
    pub fn player_declare_for(&mut self, target: usize, goal: Deal, year: i32) -> bool {
        let Some(me) = self.player_polity() else { return false };
        if self.goal_cost(me, target, goal).is_none() {
            return false;
        }
        if !self.neighbours_of(me).contains(&target) || self.at_war(me, target) || self.seat.is_none() || self.truce_until(target) > year {
            return false;
        }
        // a subject declares no wars of its own, and nobody declares on their own subject
        if self.overlord_of(me).is_some() || self.overlord_of(target) == Some(me) {
            return false;
        }
        // (nothing is paid to declare: see `MOBIL_HANDS`)
        if let Some(r) = self.seat.as_mut().and_then(|s| s.reigns.last_mut()) {
            r.wars += 1;
        }
        // those who will do the dying notice
        for j in self.realm() {
            self.regions[j].sway(0.03);
        }
        self.declare_for(me, target, goal, year)
    }

    /// Would polity `q` answer the player's call against the player's enemies in war `wi`?
    pub fn would_join(&self, wi: usize, q: usize) -> bool {
        let Some(me) = self.player_polity() else { return false };
        let Some(w) = self.wars_on.get(wi) else { return false };
        if w.a.contains(&q) || w.b.contains(&q) || !self.polities[q].alive {
            return false;
        }
        if !w.a.contains(&me) && !w.b.contains(&me) {
            return false;
        }
        let theirs = if w.a.contains(&me) { &w.b } else { &w.a };
        // it must border the enemy, and either share our mode of production against a
        // different one (solidarity of a kind), or smell a weak neighbour
        let borders = theirs.iter().any(|&e| self.neighbours_of(q).contains(&e));
        if !borders {
            return false;
        }
        let kin = self.polity_mode(q) == self.polity_mode(me) && theirs.iter().any(|&e| self.polity_mode(e) != self.polity_mode(q));
        let enemy: f64 = theirs.iter().map(|&e| self.military(e)).sum();
        kin || self.military(q) > 1.5 * enemy
    }

    /// The player calls polity `q` into war `wi`.
    pub fn call_ally(&mut self, wi: usize, q: usize, year: i32) -> bool {
        if !self.would_join(wi, q) || self.seat.as_ref().map(|s| s.funds() < CALL_COST).unwrap_or(true) {
            return false;
        }
        let me = self.player_polity().unwrap();
        self.seat.as_mut().unwrap().spend(crate::player::B_WAR, CALL_COST);
        let w = &mut self.wars_on[wi];
        if w.a.contains(&me) { w.a.push(q) } else { w.b.push(q) }
        let text = format!("Year {}: The {} joined the war beside the {}.", year, self.polities[q].name, self.polities[me].name);
        let cap = self.polities[q].capital_region;
        self.event(year, Some(cap), EventKind::War, text, vec![]);
        true
    }

    /// The first war the player's realm is in, by its place in `wars_on`. Other realms' wars
    /// stand in the same list since 0.33, so nothing may take the first entry for hers.
    pub fn my_war(&self) -> Option<usize> {
        let me = self.player_polity()?;
        self.wars_on.iter().position(|w| w.a.contains(&me) || w.b.contains(&me))
    }

    /// The war's score from the player's side (+ is winning), if the player is in it.
    pub fn my_score(&self, wi: usize) -> Option<f64> {
        let me = self.player_polity()?;
        let w = self.wars_on.get(wi)?;
        if w.a.contains(&me) { Some(w.score) } else if w.b.contains(&me) { Some(-w.score) } else { None }
    }

    /// What one side's position in war `wi` commands at a peace (`a`: the side that declared):
    /// a hundred times the front as it stands for that side, and a point for every point the
    /// other side's will to fight has fallen below 60. A side can ask for concessions up to
    /// this weight (`Deal::weight`); a province besides needs the front itself half way to a
    /// breakthrough (`LAND_FRONT`), as it always did.
    pub fn position(&self, wi: usize, a: bool, year: i32) -> f64 {
        let Some(w) = self.wars_on.get(wi) else { return 0.0 };
        let score = if a { w.score } else { -w.score };
        100.0 * score + posx(0) * (60.0 - self.side_support(wi, !a, year).now).max(0.0)
    }

    /// Would the other side sign this today? `demand`: the player asks the concessions of them;
    /// otherwise she offers them. An empty deal is a white peace either way.
    /// - A white peace is taken by a side that is not winning (the front at -15 or better for
    ///   her), or by anyone once the war has dragged.
    /// - What she asks must weigh no more than her position commands, and a province is asked
    ///   only with the front at `LAND_FRONT` or better.
    /// - What she offers is taken if it weighs what the front has won them, less the same
    ///   15; a province offered is always taken.
    /// - Terms that name a province are open only while there is a province to name, and she
    ///   cannot offer her last.
    pub fn deal_open(&self, wi: usize, demand: bool, deal: Deal, year: i32) -> bool {
        let Some(s) = self.my_score(wi) else { return false };
        let w = &self.wars_on[wi];
        let me = self.player_polity().unwrap();
        let (take, give) = self.prizes(wi);
        if deal.province {
            let mine: usize = self.regions.iter().filter(|r| r.polity == me).count();
            if if demand { take.is_none() } else { give.is_none() || mine <= 1 } {
                return false;
            }
        }
        let them = if w.a.contains(&me) { w.b[0] } else { w.a[0] };
        let lead = w.a[0] == me || w.b[0] == me;
        if deal.annex {
            // a small realm taken whole, and then there is nobody left to cede, pay or swear
            let held = self.regions.iter().filter(|r| r.polity == them).count();
            if !demand || held > ANNEX_MOST || deal.province || deal.pay || deal.subject || deal.regime || deal.rights || deal.door {
                return false;
            }
        }
        // (rights go to the winner's capital: the asker's when she asks, theirs when she offers)
        if deal.rights && !if demand { self.rights_open(me, them) } else { self.rights_open(them, me) } {
            return false;
        }
        if deal.door && !if demand { self.door_open(me, them) } else { self.door_open(them, me) } {
            return false;
        }
        if deal.subject {
            // a subject holds no subjects, and only the realm that leads a side can swear it away
            if if demand { self.overlord_of(me).is_some() || self.overlord_of(them) == Some(me) } else { !lead || self.overlord_of(me) == Some(them) } {
                return false;
            }
        }
        if deal.regime && (deal.province || deal.subject || deal.rights || deal.door || !self.orders_differ(me, them)) {
            return false;
        }
        // Thesis (0.15): a white peace is signed by anyone who is not winning. Counter: a realm
        // that declared on her this morning signed one this afternoon, so a war declared on the
        // player cost her nothing and bound the aggressor to a truce; no ring could close on a
        // commune that way (the engine thread's finding, 0.40). Synthesis, after Victoria 3 and
        // Crusader Kings: the side that declared came for something. It goes home with nothing
        // only once the front has turned against it, its will to fight is at `WHITE_WILL` or
        // under (when it would write the letter itself), or the war has dragged. The side that
        // was declared on signs as before.
        let i_am_a = w.a.contains(&me);
        // (has the side that declared on her lost the front, its will, or eight years to it?)
        // (0.45: a side that holds the front at +50 is not spent by its will alone: `holds_front`)
        let held = self.holds_front(wi, !i_am_a);
        let spent = w.age >= DRAGGED && !held || s >= 0.15 || self.side_support(wi, true, year).now <= WHITE_WILL && !held;
        let white = w.age >= DRAGGED && !held || if i_am_a || !white_rule() { s >= -0.15 } else { spent };
        if deal.is_empty() {
            white
        } else if demand {
            // (a border, a crown or a whole realm is given up only when the front has won it;
            // and the side that declared asks for no more than it named: `goal_cost`)
            (!(deal.province || deal.subject || deal.annex || deal.regime) || s >= posx(1)) && deal.weight() <= self.position(wi, w.a.contains(&me), year) + 1e-9 && (!i_am_a || !goal_rule() || deal.weight() <= w.goal.weight() + 1e-9)
        } else {
            let heard = deal.province || w.age >= DRAGGED || deal.weight() >= -100.0 * s - 15.0;
            // (while the side that declared has the front and the will, nothing lighter than
            // what it came for sends it home)
            // (and one that came to put down her order takes nothing in its place: tribute and
            // land are not what an intervention is for, 0.45)
            heard && (i_am_a || spent || !goal_rule() || deal.weight() >= w.goal.weight() - 1e-9 && (!w.goal.regime || deal.regime))
        }
    }

    /// Put a peace to the other side: signed and in force if they would sign it (`deal_open`).
    pub fn propose_peace(&mut self, wi: usize, demand: bool, deal: Deal, year: i32) -> bool {
        if !self.deal_open(wi, demand, deal, year) {
            return false;
        }
        let me = self.player_polity().unwrap();
        let i_am_a = self.wars_on[wi].a.contains(&me);
        self.settle(wi, if deal.is_empty() { None } else { Some(i_am_a == demand) }, deal, year);
        true
    }

    /// The three peaces of 0.15, kept for the bots and the tests: 0 white peace, 1 demand the
    /// province named, 2 cede the province named.
    pub fn peace_open(&self, wi: usize, year: i32) -> [bool; 3] {
        [self.deal_open(wi, true, Deal::default(), year), self.deal_open(wi, true, Deal::LAND, year), self.deal_open(wi, false, Deal::LAND, year)]
    }

    /// Make peace on `terms` (see `peace_open`).
    pub fn make_peace(&mut self, wi: usize, terms: usize, year: i32) -> bool {
        match terms {
            0 => self.propose_peace(wi, true, Deal::default(), year),
            1 => self.propose_peace(wi, true, Deal::LAND, year),
            2 => self.propose_peace(wi, false, Deal::LAND, year),
            _ => false,
        }
    }

    /// The regions named in the terms of war `wi`: (the one the player would take, the one she
    /// would give up). The same pick a breakthrough makes.
    pub fn prizes(&self, wi: usize) -> (Option<usize>, Option<usize>) {
        let (Some(me), Some(w)) = (self.player_polity(), self.wars_on.get(wi)) else { return (None, None) };
        if !w.a.contains(&me) && !w.b.contains(&me) {
            return (None, None);
        }
        let i_am_a = w.a.contains(&me);
        (self.pick_prize(w, i_am_a).map(|p| p.1), self.pick_prize(w, !i_am_a).map(|p| p.1))
    }

    /// The province a side of war `wi` gives up when it gives in, and whether it is the last
    /// its holder has: the one the terms name. A realm that gives in with one region left is
    /// annexed, as a capitulation in Victoria 3 ends a country whose last state was the goal.
    pub fn gives_up(&self, wi: usize, mine: bool) -> Option<(usize, bool)> {
        let (me, w) = (self.player_polity()?, self.wars_on.get(wi)?);
        self.side_gives(wi, mine == w.a.contains(&me))
    }

    /// The same, by side (`a`: the side that declared, or the other).
    pub fn side_gives(&self, wi: usize, a: bool) -> Option<(usize, bool)> {
        let w = self.wars_on.get(wi)?;
        let r = self.pick_prize(w, !a)?.1;
        let p = self.regions[r].polity;
        Some((r, self.regions.iter().filter(|x| x.polity == p).count() <= 1))
    }

    /// The province a side would put in a letter: the same one, but never its holder's last.
    /// No realm writes itself out of existence; only a spent will or a broken front ends one.
    pub fn yields(&self, wi: usize, mine: bool) -> Option<usize> {
        self.gives_up(wi, mine).filter(|g| !g.1).map(|g| g.0)
    }

    /// Support for war `wi` on the player's side (`mine`) or the other.
    pub fn war_support(&self, wi: usize, mine: bool, year: i32) -> Support {
        let none = Support { now: 0.0, causes: vec![], classes: vec![] };
        let (Some(me), Some(w)) = (self.player_polity(), self.wars_on.get(wi)) else { return none };
        if !w.a.contains(&me) && !w.b.contains(&me) {
            return none;
        }
        self.side_support(wi, mine == w.a.contains(&me), year)
    }

    /// Support for war `wi` on one side of it (`a`: the side that declared), whoever rules there.
    pub fn side_support(&self, wi: usize, a: bool, _year: i32) -> Support {
        let none = Support { now: 0.0, causes: vec![], classes: vec![] };
        let Some(w) = self.wars_on.get(wi) else { return none };
        let side = if a { &w.a } else { &w.b };
        let score = if a { w.score } else { -w.score };
        let years = w.age;
        // a realm carries every war it has not slept off, not only this one
        // (tried in 0.45 and dropped: letting the side's leader alone speak for its will made
        // every league against a conqueror tireless, and a ruler who only makes war lost its
        // realm in twice as many worlds. An intervention is kept fresh instead: only realms not
        // worn from their last war come in, `fresh_will`.)
        let carried = side.iter().map(|&p| self.weary_of(p)).fold(years, f64::max);
        let lost = if a { w.taken.1 } else { w.taken.0 } as f64;
        let (mut pop, mut un) = (0.0, 0.0);
        for r in self.regions.iter().filter(|r| side.contains(&r.polity)) {
            pop += r.pop;
            un += r.pop * r.unrest;
        }
        let unrest = if pop > 0.0 { un / pop } else { 0.0 };
        let mut causes: Vec<(&'static str, f64)> = vec![];
        // (said as two causes since 0.37.1: this war's own years, and what earlier wars left)
        causes.push(("years at war", -(6.0 * years).min(60.0)));
        if carried > years + 0.05 {
            causes.push(("earlier wars not yet slept off", -(6.0 * carried).min(60.0) + (6.0 * years).min(60.0)));
        }
        causes.push((if score >= 0.0 { "winning at the front" } else { "losing at the front" }, if score >= 0.0 { 15.0 * score } else { 30.0 * score }));
        causes.push(("provinces lost or overrun", -15.0 * lost));
        causes.push(("unrest at home", -40.0 * unrest));
        if self.treasury_of(side[0]) <= 0.0 && (!levers_rule() || self.polities[side[0]].purse.pays == 0) {
            causes.push(("soldiers unpaid", -20.0));
        }
        // (W3) will to fight by class: each class tires by its own dead and its own hands under
        // arms, and the side's will is the classes' wills weighed by their power in the state
        // (their people, by half again their organisation, the ruling class twice over), so the
        // peace stays a decision of whoever rules
        let mut classes = vec![];
        if levy_rule() {
            let sd = if a { 0 } else { 1 };
            let (mut pk, mut sk, mut ok, mut rk, mut bk) = ([0.0f64; 10], [0.0f64; 10], [0.0f64; 10], [false; 10], [0.0f64; 10]);
            for r in self.regions.iter().filter(|r| side.contains(&r.polity)) {
                let lv = levy_of(r);
                let ruling = r.ruling().map(|c| r.classes[c].kind as usize);
                let bill = self.bill_of(r.polity);
                for (c, x) in r.classes.iter().zip(lv) {
                    let k = c.kind as usize;
                    pk[k] += r.pop * c.share;
                    // (W4) and by the bill, on the classes it falls on
                    bk[k] += r.pop * c.share * bill_will(bill, c.kind);
                    ok[k] += r.pop * c.share * c.org;
                    sk[k] += r.pop * MOBIL_HANDS * r.mobilised * x;
                    rk[k] |= ruling == Some(k);
                }
            }
            let (mut dead, mut hands, mut paying, mut power) = (0.0, 0.0, 0.0, 0.0);
            let common = causes.iter().map(|c| c.1).sum::<f64>();
            for k in 0..10 {
                if pk[k] < 1e-9 {
                    continue;
                }
                let pw = pk[k] * (0.5 + ok[k] / pk[k]) * if rk[k] { 2.0 } else { 1.0 };
                let (dk, hk, bkk) = (-WILL_DEAD * w.dead_by[sd][k] / pk[k], -WILL_HANDS * sk[k] / pk[k], -bk[k] / pk[k]);
                dead += pw * dk;
                hands += pw * hk;
                paying += pw * bkk;
                power += pw;
                classes.push((k as u8, (100.0 + common + dk + hk + bkk).clamp(0.0, 100.0), pw));
            }
            if power > 0.0 {
                causes.push(("the dead, by the classes that bury them", dead / power));
                causes.push(("hands under arms, by the classes that give them", hands / power));
                causes.push(("the war's bill, by the classes that pay it", paying / power));
                for c in classes.iter_mut() {
                    c.2 /= power;
                }
            }
        }
        causes.retain(|c| c.1.abs() >= 0.5);
        let now = (100.0 + causes.iter().map(|c| c.1).sum::<f64>()).clamp(0.0, 100.0);
        Support { now, causes, classes }
    }

    /// What the other side would put on the table today, if anything (see `War::offer`).
    /// An exhausted enemy gives more than the front has won: a white peace while it is still
    /// ahead, a province before the line has broken. A confident one names its price.
    fn would_offer(&self, wi: usize, year: i32) -> Option<usize> {
        let (me, w) = (self.player_polity()?, self.wars_on.get(wi)?);
        if !w.a.contains(&me) && !w.b.contains(&me) {
            return None;
        }
        self.side_offer(wi, !w.a.contains(&me), year)
    }

    /// What one side of war `wi` would put to the other today, in the terms of the side that
    /// reads the letter: 0 a white peace, 1 the writer gives up a province, 2 the writer
    /// names one as its price.
    fn side_offer(&self, wi: usize, from_a: bool, year: i32) -> Option<usize> {
        let w = self.wars_on.get(wi)?;
        // the reader's score
        let s = if from_a { -w.score } else { w.score };
        let theirs = self.side_support(wi, from_a, year).now;
        let yields = |a: bool| self.side_gives(wi, a).filter(|g| !g.1).is_some();
        // no realm writes itself out of existence: a letter never names a side's last region
        if theirs <= 25.0 && s >= 0.2 && yields(from_a) {
            Some(1)
        } else if theirs <= 50.0 && s < 0.5 && !self.holds_front(wi, from_a) {
            // (a side holding the front at +50 does not write for a white peace: `holds_front`)
            Some(0)
        } else if theirs >= 60.0 && s <= -0.5 && yields(!from_a) && (!from_a || w.goal.land()) {
            Some(2)
        } else {
            None
        }
    }

    /// The player answers what the other side put on the table in war `wi`. Taking it ends the
    /// war on those terms. Sending a generous offer back has a price once the cheering is over:
    /// the realm learns that peace was to be had and was refused.
    pub fn answer_offer(&mut self, wi: usize, accept: bool, year: i32) -> bool {
        let Some(terms) = self.wars_on.get(wi).and_then(|w| w.offer) else { return false };
        if self.my_score(wi).is_none() {
            return false;
        }
        if accept {
            self.conclude(wi, terms, year);
        } else {
            self.offer_refused(wi, terms);
        }
        true
    }

    /// Unrest added across the realm when an offer of a white peace or a province is sent back,
    /// or left to lapse, by a realm that has carried war for two years or more.
    pub const REFUSAL_UNREST: f64 = 0.03;

    fn offer_refused(&mut self, wi: usize, terms: usize) {
        let w = &mut self.wars_on[wi];
        w.offer = None;
        w.offer_left = 0.0;
        w.offer_wait = OFFER_WAIT;
        let weary = self.seat.as_ref().map(|s| s.weary).unwrap_or(0.0);
        if terms < 2 && weary >= 2.0 {
            for j in self.realm() {
                self.regions[j].sway(Self::REFUSAL_UNREST);
            }
        }
    }

    fn conclude(&mut self, wi: usize, terms: usize, year: i32) {
        let me = self.player_polity().unwrap();
        let i_am_a = self.wars_on[wi].a.contains(&me);
        self.settle(wi, match terms { 1 => Some(i_am_a), 2 => Some(!i_am_a), _ => None }, Deal::LAND, year);
    }

    /// A new hand on the seat of polity `p`: every war it leads ends in a white peace, it
    /// leaves any war it only joined, and the truces its last ruler signed pass to the seat.
    pub(crate) fn new_hand_peace(&mut self, p: usize, year: i32) {
        let signed = std::mem::take(&mut self.polities[p].purse.truce);
        if let Some(s) = self.seat.as_mut() {
            s.truce = signed;
        }
        for wi in (0..self.wars_on.len()).rev() {
            let w = &self.wars_on[wi];
            if w.a[0] == p || w.b[0] == p {
                self.settle(wi, None, Deal::default(), year);
            } else if w.a.contains(&p) || w.b.contains(&p) {
                let foes = if w.a.contains(&p) { w.b.clone() } else { w.a.clone() };
                let w = &mut self.wars_on[wi];
                w.a.retain(|&q| q != p);
                w.b.retain(|&q| q != p);
                for q in foes {
                    self.set_truce(p, q, year + TRUCE);
                    self.set_truce(q, p, year + TRUCE);
                }
            }
        }
    }

    /// War `wi` ends in a peace: the winning side (if there is one) gets what the deal
    /// carries, and both sides keep a truce.
    pub(crate) fn settle(&mut self, wi: usize, winner_is_a: Option<bool>, deal: Deal, year: i32) {
        let w = self.wars_on[wi].clone();
        // (W6) the soldiers of a war that was fought come home two years on, the class that
        // died most at their head
        if turn_rule() && w.age > 0.25 {
            for (side, ps) in [(0, &w.a), (1, &w.b)] {
                let most = (0..10).max_by(|&x, &y| w.dead_by[side][x].total_cmp(&w.dead_by[side][y])).unwrap_or(0);
                if w.dead_by[side][most] <= 0.0 {
                    continue;
                }
                let kind = crate::society::CLASS_KINDS.get(most).copied();
                if let Some(kind) = kind {
                    for &p in ps.iter() {
                        self.veterans.push((p, year + VETERANS_YEARS, kind));
                    }
                }
            }
        }
        // (item 1003: a crisis settled before the shooting is told as what it was. It was told twice,
        // as a side backing down "without a shot fired" and as a peace "after some weeks of war")
        let bloodless = w.crisis > 0.0 || w.age <= 0.0;
        let mut tail = String::new();
        let mut truce = TRUCE;
        if let Some(a_wins) = winner_is_a {
            let (won, lost_side) = if a_wins { (&w.a, &w.b) } else { (&w.b, &w.a) };
            if deal.annex {
                // a small realm taken whole: every region it holds, its seat last
                let (winner, loser) = (won[0], lost_side[0]);
                let (old, seat) = (self.polities[loser].name.clone(), self.polities[loser].capital_region);
                let mut theirs: Vec<usize> = (0..self.regions.len()).filter(|&j| self.regions[j].polity == loser).collect();
                theirs.sort_by_key(|&j| j == seat);
                let from = self.regions.iter().position(|r| r.polity == winner);
                if let Some(from) = from {
                    for j in theirs {
                        self.take_region(from, j, year, true);
                        self.named(wi, a_wins);
                    }
                    self.polities[loser].alive = false;
                    tail = format!(" The {} was annexed whole by the {}.", old, self.polities[winner].name);
                }
            }
            if deal.province && !deal.annex {
                if let Some((taker, lost)) = self.pick_prize(&w, a_wins) {
                    let name = self.regions[lost].name.clone();
                    self.take_region(taker, lost, year, true);
                    self.named(wi, a_wins);
                    tail = format!(" {} passed to the {}.", name, self.polities[self.regions[lost].polity].name);
                    // (W2) and with it every other region the winner's armies hold, as a peace
                    // signs over the land occupied (Victoria 3's occupied states): a war of long
                    // advances still takes many provinces, each counted against the taker's name.
                    // Never the loser's last.
                    if fronts_rule() {
                        let mut more = vec![];
                        while let Some((t, l)) = self.pick_prize(&w, a_wins) {
                            let lp = self.regions[l].polity;
                            let held = self.regions[l].held_by.map(|h| won.contains(&h)).unwrap_or(false);
                            if !held || self.regions.iter().filter(|r| r.polity == lp).count() <= 1 {
                                break;
                            }
                            more.push(self.regions[l].name.clone());
                            self.take_region(t, l, year, true);
                            self.named(wi, a_wins);
                        }
                        if !more.is_empty() {
                            tail = format!(" {} and {} passed to the {}.", name, more.join(", "), self.polities[self.regions[lost].polity].name);
                        }
                    }
                }
            }
            let (winner, loser) = (won[0], lost_side[0]);
            if deal.regime && !deal.annex && self.polities[loser].alive && self.polities[winner].alive && self.orders_differ(winner, loser) {
                let (to, old) = (self.polity_mode(winner), self.polities[loser].name.clone());
                let seat = self.polities[loser].capital_region;
                let mut theirs: Vec<usize> = (0..self.regions.len()).filter(|&j| self.regions[j].polity == loser && self.regions[j].mode != to && self.regions[j].mode != Mode::Collapsed).collect();
                // (its capital first, so the realm is named for its new order and the provinces join it)
                theirs.sort_by_key(|&j| j != seat);
                // (every region at once, as Victoria 3 changes a whole government: a change of order
                // from within splits a realm by how ripe each province is, `transition`; one put in
                // from outside does not ask)
                let from = self.regions[seat].mode.name();
                for &j in &theirs {
                    if self.regions[j].mode == Mode::Directorate {
                        self.regions[j].pressure.directorate_fell = year;
                    }
                    self.set_mode(j, to, year);
                    if to == Mode::Communal {
                        self.found_public(j, crate::society::InstKind::Council, year, "to hold the means of production in common".to_string());
                    }
                }
                let text = format!("Year {}: The {} lost its war with the {}, and the victors put their own order in: {} passed from {} to {} relations.", year, old, self.polities[winner].name, theirs.iter().map(|&j| self.regions[j].name.clone()).collect::<Vec<_>>().join(", "), from, to.name());
                self.event(year, Some(seat), EventKind::Transition, text, vec![]);
                if a_wins && self.wars_on[wi].prepaid >= 1.0 {
                    self.wars_on[wi].prepaid -= 1.0;
                } else {
                    self.polities[winner].purse.infamy += 1.0;
                }
                tail.push_str(&format!(" The {} must live under {} relations, as the {} does.", old, to.name(), self.polities[winner].name));
                // (a commune's reign is counted by the people it feeds and frees: these it freed)
                if to == Mode::Communal && self.played(winner) {
                    let freed: f64 = theirs.iter().map(|&j| self.regions[j].pop).sum();
                    if let Some(r) = self.seat.as_mut().and_then(|s| s.reigns.last_mut()) {
                        r.freed += freed;
                    }
                }
            }
            if deal.humble && self.polities[loser].alive {
                truce = HUMBLED_TRUCE;
                // Under the councils it is not the cadre that a lost war weakens (0.42, the
                // engine thread's reading: defeat and a war economy concentrate command, they do
                // not disperse it). It is the assemblies: the organised went to the front and
                // did not come back, as Petrograd's workers did not in 1918 to 1920. A loss of
                // people who held the councils up, not a mood.
                for r in self.regions.iter_mut().filter(|r| lost_side.contains(&r.polity)) {
                    let who = if r.mode == Mode::Communal { r.class(ClassKind::Commoners) } else { r.ruling() };
                    if let Some(k) = who {
                        r.classes[k].org = (r.classes[k].org - HUMBLED_ORG).max(0.02);
                    }
                }
                let how = if self.polity_mode(loser) == Mode::Communal { if bloodless { "its assemblies stand weaker, the organised having been called up" } else { "its assemblies stand weaker, the organised having gone to the front" } } else { "its rulers stand weaker at home" };
                tail.push_str(&format!(" The {} was humbled before the {}: {}, and the truce holds {} years.", self.polities[loser].name, self.polities[winner].name, how, HUMBLED_TRUCE));
            }
            if deal.subject && !deal.annex && self.polities[loser].alive && self.polities[winner].alive {
                self.make_subject(loser, winner);
                // (the neighbours count a realm brought under as they count a province taken:
                // when it was named, for the side that declared for it, and now otherwise)
                if a_wins && self.wars_on[wi].prepaid >= 1.0 {
                    self.wars_on[wi].prepaid -= 1.0;
                } else {
                    self.polities[winner].purse.infamy += 1.0;
                }
                tail.push_str(&format!(" The {} became a subject of the {}: it keeps its rulers and its borders, pays tribute, and fights its overlord's wars.", self.polities[loser].name, self.polities[winner].name));
            }
            if deal.rights && self.polities[loser].alive && self.polities[winner].alive && self.rights_open(winner, loser) {
                // (signed at the table, as the host's own rulers would sign it: `abroad::grants`)
                self.rights.push(crate::abroad::Right { from: winner, to: loser, since: year });
                tail.push_str(&format!(" The {} must open its land to the capital of the {}.", self.polities[loser].name, self.polities[winner].name));
            }
            if deal.door && self.polities[loser].alive && self.polities[winner].alive && self.door_open(winner, loser) {
                let goods = self.force_door(winner, loser, year);
                tail.push_str(&format!(" The {} must open its border to {} from the {}, free of duty, until year {}.", self.polities[loser].name, goods, self.polities[winner].name, year + crate::accords::TERM));
            }
            if deal.pay && self.polities[loser].alive {
                let yearly = REPARATIONS * self.upkeep_of(loser);
                let until = year + truce;
                self.dues.retain(|d| !(d.from == loser && d.to == winner));
                self.dues.push(Due { from: loser, to: winner, until, yearly });
                tail.push_str(&format!(" The {} pays the {} {:.0} a year until year {}.", self.polities[loser].name, self.polities[winner].name, yearly, until));
            }
        }
        let mine = self.player_polity().filter(|m| w.a.contains(m) || w.b.contains(m));
        let (first, second, cap) = match mine {
            Some(m) => (m, if w.a.contains(&m) { w.b[0] } else { w.a[0] }, self.seat.as_ref().unwrap().region),
            None => (w.a[0], w.b[0], self.polities[w.a[0]].capital_region),
        };
        let text = match winner_is_a {
            Some(a_wins) if bloodless => {
                let (to, who) = if a_wins { (w.a[0], w.b[0]) } else { (w.b[0], w.a[0]) };
                format!("Year {}: The {} backed down before the {} without a shot fired.{}", year, self.polities[who].name, self.polities[to].name, tail)
            }
            None if bloodless => format!("Year {}: The {} and the {} stood their soldiers down without a shot fired.{}", year, self.polities[first].name, self.polities[second].name, tail),
            _ => format!("Year {}: The {} and the {} made peace after {} of war.{}", year, self.polities[first].name, self.polities[second].name, lasted(w.age), tail),
        };
        self.event(year, Some(cap), EventKind::Peace, text, vec![]);
        self.wars_on.remove(wi);
        for &p in &w.a {
            for &q in &w.b {
                self.set_truce(p, q, year + truce);
                self.set_truce(q, p, year + truce);
            }
        }
        // peace is popular (in the player's realm only: one of the older direct pushes on
        // mood that item 288 keeps in sight, and not one to hand to every realm)
        if mine.is_some() {
            for j in self.realm() {
                self.regions[j].sway(-0.06);
            }
        }
    }

    /// The front region the winning side would take: the weakest held by the losers that
    /// touches the winners. A polity's capital is passed over while anything else of the
    /// losers' lies on the front; where the front is nothing but capitals, a capital is the
    /// prize and its realm moves its seat (`take_region`).
    ///
    /// Until 0.37 a capital was never named while its realm held anything else, so a war
    /// fought across a capital's border had no prize: terms that said "cede a province"
    /// ended the war and nothing changed hands (Raven, 1 Dec: "cede peace deals don't always
    /// seem to work? even if war ends", "I can defeat enemies without taking any war goal").
    fn pick_prize(&self, w: &War, a_wins: bool) -> Option<(usize, usize)> {
        // (W2) a peace names a region the winner's army holds, the most peopled; one it does
        // not hold only from a war score of `SCORE_PROVINCE`
        if fronts_rule() {
            let (win, lose) = if a_wins { (&w.a, &w.b) } else { (&w.b, &w.a) };
            let held = (0..self.regions.len())
                .filter(|&i| lose.contains(&self.regions[i].polity) && self.regions[i].held_by.map(|h| win.contains(&h)).unwrap_or(false))
                .filter(|&i| { let lp = self.regions[i].polity; self.polities[lp].capital_region != i || self.regions.iter().filter(|r| r.polity == lp).count() <= 1 })
                .max_by(|&x, &y| self.regions[x].pop.total_cmp(&self.regions[y].pop));
            if let Some(i) = held {
                let h = self.regions[i].held_by.unwrap();
                return Some((self.polities[h].capital_region, i));
            }
            if (if a_wins { w.score } else { -w.score }) < SCORE_PROVINCE {
                return None;
            }
        }
        // (taker, lost, people there), for provinces that are not a seat and for those that are
        let mut best: [Option<(usize, usize, f64)>; 2] = [None, None];
        for (ra, rb) in self.fronts(w) {
            let (taker, lost) = if a_wins { (ra, rb) } else { (rb, ra) };
            let lp = self.regions[lost].polity;
            let holdings = self.regions.iter().filter(|r| r.polity == lp).count();
            let seat = (holdings > 1 && self.polities[lp].capital_region == lost) as usize;
            let v = self.regions[lost].pop;
            if best[seat].map(|b| v < b.2).unwrap_or(true) {
                best[seat] = Some((taker, lost, v));
            }
        }
        best[0].or(best[1]).map(|b| (b.0, b.1))
    }

    /// A region has just passed to one side of war `wi` and been counted against its taker's
    /// name (`take_region`). Where the side that declared paid for it when it named its goal,
    /// it is not counted twice.
    fn named(&mut self, wi: usize, a_took: bool) {
        let w = &mut self.wars_on[wi];
        if a_took && w.prepaid >= 1.0 {
            w.prepaid -= 1.0;
            let pa = w.a[0];
            self.polities[pa].purse.infamy = (self.polities[pa].purse.infamy - 1.0).max(0.0);
        }
    }

    /// Region `lost` passes to the polity that holds `taker`.
    fn take_region(&mut self, taker: usize, lost: usize, year: i32, treaty: bool) {
        let pa = self.regions[taker].polity;
        let pb = self.regions[lost].polity;
        // the neighbours count what a realm takes by war
        self.polities[pa].purse.infamy += 1.0;
        let old = self.polities[pb].name.clone();
        self.regions[lost].polity = pa;
        let (ca, cb) = (self.world.regions[taker].culture, self.world.regions[lost].culture);
        let mut tail = String::new();
        // A conqueror nobody plays sets to remaking what it takes after its own order, by the
        // rule the player remakes by (item 167, `remake.rs`); before 0.72 it imposed its order
        // at a stroke three times in ten, and the player never could.
        if crate::remake::remake_on() {
            if !self.played(pa) && self.start_remake(pa, lost, year) {
                tail = " and set to remaking it after its own order".to_string();
            }
        } else if !self.played(pa) && self.regions[lost].mode != self.regions[taker].mode && self.chunk_rng.chance(0.3) {
            let newmode = self.regions[taker].mode;
            self.set_mode(lost, newmode, year);
            tail = format!(" and imposed {} relations", newmode.name());
        }
        if ca != cb {
            let rb = &mut self.regions[lost];
            rb.sway(0.15);
            if let Some(e) = rb.exploited() {
                rb.classes[e].clarity = (rb.classes[e].clarity - 0.08).max(0.01);
            }
            tail.push_str(&format!(", putting the {}-speaking people under foreign rule", self.world.cultures[cb].name));
        }
        let ruler = self.regions[taker].ruling().map(|c| self.regions[taker].classes[c].kind).unwrap_or(ClassKind::Lords);
        let general = self.figure(taker, ruler, Sub::Reaction, year);
        let text = format!(
            "Year {}: The {} {} {} from the {}{}. {}, commanded.",
            year,
            self.polities[pa].name,
            if treaty { "was ceded" } else { "took" },
            self.regions[lost].name,
            old,
            tail,
            self.who(general)
        );
        self.event(year, Some(lost), EventKind::Annexation, text, vec![general]);
        // A realm whose capital is taken moves its seat to what it still holds; the player's
        // seat goes with her realm, never with its conqueror. A realm with nothing left is gone.
        let mine = self.seat.as_ref().map(|s| !s.over && s.region == lost).unwrap_or(false);
        let reign = self.seat.as_ref().map(|s| s.mode());
        let left: Vec<usize> = (0..self.regions.len()).filter(|&j| self.regions[j].polity == pb).collect();
        if left.is_empty() {
            self.polities[pb].alive = false;
            if mine {
                let by = self.polities[pa].name.clone();
                self.fall_how(year, &old, &by, treaty);
            }
        } else if self.polities[pb].capital_region == lost || mine {
            let size = |j: &usize| self.regions[*j].pop;
            let to = if mine {
                // her own order's largest region if one is left, else the largest of any
                left.iter().filter(|&&j| Some(self.regions[j].mode) == reign).max_by(|a, b| size(a).partial_cmp(&size(b)).unwrap()).or(left.iter().max_by(|a, b| size(a).partial_cmp(&size(b)).unwrap()))
            } else {
                left.iter().max_by(|a, b| size(a).partial_cmp(&size(b)).unwrap())
            };
            let to = *to.unwrap();
            self.polities[pb].capital_region = to;
            if mine {
                if let Some(s) = self.seat.as_mut() {
                    s.region = to;
                }
            }
            let text = format!("Year {}: With {} lost, the {} moved its seat to {}.", year, self.regions[lost].name, old, self.regions[to].name);
            self.event(year, Some(to), EventKind::Annexation, text, vec![]);
        }
    }

    /// One year of every war.
    /// The people of realm `p`'s regions that touch realm `q` (W2: a realm's strength goes to
    /// its lines by the people on each).
    fn people_on(&self, p: usize, q: usize) -> f64 {
        self.regions
            .iter()
            .filter(|r| r.polity == p && self.world.regions[r.id].neighbours.iter().any(|&n| self.regions[n].polity == q))
            .map(|r| r.pop)
            .sum()
    }

    /// Does realm `p` control region `i`: its own and not held by another, or held by `p`?
    fn controls(&self, p: usize, i: usize) -> bool {
        let r = &self.regions[i];
        r.held_by == Some(p) || (r.polity == p && r.held_by.is_none())
    }

    /// A line has broken through toward `q`'s side, pushed by `p`: `p` frees one of its own
    /// regions that `q` holds, or else occupies the most peopled region of `q`'s next to land
    /// `p` controls. Returns the region, if any changed hands.
    fn break_line(&mut self, p: usize, q: usize, year: i32, mine: bool) -> Option<usize> {
        let touches = |s: &Sim, i: usize| s.world.regions[i].neighbours.iter().any(|&n| s.controls(p, n));
        let freed = (0..self.regions.len()).filter(|&i| self.regions[i].polity == p && self.regions[i].held_by == Some(q) && touches(self, i)).max_by(|&x, &y| self.regions[x].pop.total_cmp(&self.regions[y].pop));
        let taken = freed.or_else(|| (0..self.regions.len()).filter(|&i| self.regions[i].polity == q && self.regions[i].held_by != Some(p) && touches(self, i)).max_by(|&x, &y| self.regions[x].pop.total_cmp(&self.regions[y].pop)))?;
        let free = freed.is_some();
        self.regions[taken].held_by = if free { None } else { Some(p) };
        if mine {
            let text = if free {
                format!("Year {}: The {} drove the {} out of {}.", year, self.polities[p].name, self.polities[q].name, self.regions[taken].name)
            } else {
                format!("Year {}: The {} broke through and occupied {}, a region of the {}. It is held until the peace; no border moves.", year, self.polities[p].name, self.regions[taken].name, self.polities[q].name)
            };
            self.event(year, Some(taken), EventKind::War, text, vec![]);
        }
        Some(taken)
    }

    /// The war score of war `k` for the side that declared (W2): six parts the people held
    /// (the share of the other side's people its army holds, less the same for the other side)
    /// and four parts where the lines stand on average.
    pub fn war_score(&self, k: usize) -> f64 {
        let w = &self.wars_on[k];
        let held = |side: &Vec<usize>, by: &Vec<usize>| {
            let all: f64 = self.regions.iter().filter(|r| side.contains(&r.polity)).map(|r| r.pop).sum();
            let h: f64 = self.regions.iter().filter(|r| side.contains(&r.polity) && r.held_by.map(|x| by.contains(&x)).unwrap_or(false)).map(|r| r.pop).sum();
            if all > 0.0 { h / all } else { 0.0 }
        };
        let lines = if w.lines.is_empty() { 0.0 } else { w.lines.iter().map(|l| l.x).sum::<f64>() / w.lines.len() as f64 };
        (SCORE_HELD * (held(&w.b, &w.a) - held(&w.a, &w.b)) + SCORE_LINES * lines).clamp(-1.0, 1.0)
    }

    /// A season's fighting on war `k`'s lines (W2): each pair of enemy realms that touch has
    /// its line; battles move it, kill on both sides, and at either end a region is occupied
    /// or freed. Returns the war score.
    fn fight_lines(&mut self, k: usize, year: i32, dt: f64, mine: bool) -> f64 {
        let k_war = k;
        let w = self.wars_on[k].clone();
        let mut pairs: Vec<(usize, usize)> = vec![];
        for (ra, rb) in self.fronts(&w) {
            let pq = (self.regions[ra].polity, self.regions[rb].polity);
            if !pairs.contains(&pq) {
                pairs.push(pq);
            }
        }
        let mut lines: Vec<Line> = pairs.iter().map(|&(p, q)| w.lines.iter().find(|l| l.p == p && l.q == q).cloned().unwrap_or(Line { p, q, x: 0.0 })).collect();
        // each side's strength, shared among its lines by the people on each
        let sa: f64 = w.a.iter().map(|&p| self.military(p)).sum::<f64>().max(1.0);
        let sb: f64 = w.b.iter().map(|&p| self.military(p)).sum::<f64>().max(1.0);
        // (W4) the plans: strength bought or lost to a change of plan or a blockade, battles
        // sought or shunned, the dead, the advance
        let plan_str = |side: usize| -> f64 {
            if !levers_rule() {
                return 1.0;
            }
            let (mine, theirs) = (w.plan[side], w.plan[1 - side]);
            (if mine == 4 { BOUGHT_STRENGTH } else { 1.0 }) * (if w.plan_wait[side] > 0.0 { PLAN_CHANGE } else { 1.0 }) * (if theirs == 2 { ATTRITION_STRENGTH } else { 1.0 }) * (if theirs == 5 { PEOPLES_STRENGTH } else { 1.0 })
        };
        let (sa, sb) = (sa * plan_str(0), sb * plan_str(1));
        let (fxa, fxb) = (plan_fx(w.plan[0]), plan_fx(w.plan[1]));
        let on: Vec<(f64, f64)> = lines.iter().map(|l| (self.people_on(l.p, l.q), self.people_on(l.q, l.p))).collect();
        let (ta, tb) = (on.iter().map(|x| x.0).sum::<f64>().max(1.0), on.iter().map(|x| x.1).sum::<f64>().max(1.0));
        let step = drift() / BATTLES_A_YEAR;
        for (n, l) in lines.iter_mut().enumerate() {
            if !self.chunk_rng.chance((BATTLES_A_YEAR * fxa.0 * fxb.0 * dt).min(1.0)) {
                continue;
            }
            let (fa, fb) = (sa * on[n].0 / ta, sb * on[n].1 / tb);
            let a_won = self.chunk_rng.chance(fa / (fa + fb).max(1e-9));
            // (a people's war slows whoever pushes into the land that wages it)
            let slow = |loser: usize| if levers_rule() && w.plan[loser] == 5 { PEOPLES_ADVANCE } else { 1.0 };
            l.x = (l.x + if a_won { step * fxa.2 * slow(1) } else { -step * fxb.2 * slow(0) }).clamp(-1.0, 1.0);
            // the dead: of the people on the line, the loser three in four
            let toll = BATTLE_DEAD * (on[n].0 + on[n].1);
            let (da, db) = if a_won { (0.5 * toll, 1.5 * toll) } else { (1.5 * toll, 0.5 * toll) };
            let (da, db) = (da * fxa.1, db * fxb.1);
            for (p, q, d) in [(l.p, l.q, da), (l.q, l.p, db)] {
                let people = self.people_on(p, q).max(1.0);
                let side = if w.a.contains(&p) { 0 } else { 1 };
                for i in 0..self.regions.len() {
                    if self.regions[i].polity == p && self.world.regions[i].neighbours.iter().any(|&m| self.regions[m].polity == q) {
                        let r = &mut self.regions[i];
                        let before = r.pop;
                        r.pop = (r.pop - d * r.pop / people).max(r.pop * 0.5);
                        // (W3) the dead are counted by the classes that were sent, officers at four tenths
                        let fell = before - r.pop;
                        let lv = levy_of(r);
                        let wt: Vec<f64> = r.classes.iter().zip(&lv).map(|(c, x)| x * if officers(r.mode, c.kind) { OFFICERS_DIE } else { 1.0 }).collect();
                        let t: f64 = wt.iter().sum::<f64>().max(1e-12);
                        let kinds: Vec<usize> = r.classes.iter().map(|c| c.kind as usize).collect();
                        for (k, x) in kinds.into_iter().zip(wt) {
                            self.wars_on[k_war].dead_by[side][k] += fell * x / t;
                        }
                    }
                }
            }
            self.wars_on[k].dead.0 += da;
            self.wars_on[k].dead.1 += db;
            let b = &mut self.wars_on[k].battles;
            b.push(Battle { year, p: l.p, q: l.q, a_won, dead: (da, db) });
            if b.len() > BATTLES_KEPT {
                b.remove(0);
            }
            if l.x >= 1.0 || l.x <= -1.0 {
                let (p, q) = if l.x > 0.0 { (l.p, l.q) } else { (l.q, l.p) };
                // (raiders hold nothing: they burn and go back to the line)
                let raid = levers_rule() && w.plan[if w.a.contains(&p) { 0 } else { 1 }] == 3;
                if raid {
                    l.x = LINE_AFTER * l.x.signum();
                    continue;
                }
                l.x = if self.break_line(p, q, year, mine).is_some() { LINE_AFTER * l.x.signum() } else { l.x.signum() };
                if l.x.abs() < 1.0 {
                    if l.p == p { self.wars_on[k].taken.0 += 1 } else { self.wars_on[k].taken.1 += 1 }
                }
            }
        }
        self.wars_on[k].lines = lines;
        self.war_score(k)
    }

    /// An occupied region's revenue, in a year, that its occupier takes (`REQUISITION`): its
    /// share by people of what its own realm takes in.
    fn requisitioned(&self, i: usize) -> f64 {
        let r = &self.regions[i];
        let all: f64 = self.regions.iter().filter(|x| x.polity == r.polity).map(|x| x.pop).sum::<f64>().max(1.0);
        REQUISITION * self.income_of(r.polity) * r.pop / all
    }

    pub(crate) fn step_wars(&mut self, year: i32, dt: f64) {
        let me = self.player_polity();
        // wars end when a side is gone or no longer touches the other
        let mut k = 0;
        while k < self.wars_on.len() {
            let w = self.wars_on[k].clone();
            // (0.66) A war belongs to the realm that declared it and the realm it was declared
            // on: its goal is theirs. Where either is gone, the war ends with it, though allies
            // still stand, as Crusader Kings 3 ends a war whose claimant is gone. Until 0.66 a
            // side lived on in its allies, and a realm could give in to one already gone.
            let dead = !self.polities[w.a[0]].alive || !self.polities[w.b[0]].alive;
            let stale = self.fronts(&w).is_empty() || w.age > 25.0;
            let orphan = !fought() && me.map(|m| !w.a.contains(&m) && !w.b.contains(&m)).unwrap_or(true);
            if dead || stale || orphan {
                let how = if dead { "ended, one side being no more" } else { "guttered out" };
                let text = format!("Year {}: The war between the {} and the {} {}.", year, self.polities[w.a[0]].name, self.polities[w.b[0]].name, how);
                let cap = self.polities[w.a[0]].capital_region;
                self.event(year, Some(cap), EventKind::Peace, text, vec![]);
                for &p in &w.a {
                    for &q in &w.b {
                        self.set_truce(p, q, year + TRUCE);
                        self.set_truce(q, p, year + TRUCE);
                    }
                }
                self.wars_on.remove(k);
            } else {
                k += 1;
            }
        }
        // (W2) a hold lifts when the war between holder and holder's enemy is over; while it
        // stands, the occupier takes its share of what the region pays
        for i in 0..self.regions.len() {
            let Some(h) = self.regions[i].held_by else { continue };
            if !self.polities[h].alive || !self.at_war(h, self.regions[i].polity) {
                self.regions[i].held_by = None;
                continue;
            }
            // (only in a war for land: an army that holds a province in a war for reparations
            // will hand it back at the peace, and the neighbours know it)
            let o = self.regions[i].polity;
            if self.wars_on.iter().any(|w| ((w.a.contains(&h) && w.b.contains(&o)) || (w.b.contains(&h) && w.a.contains(&o))) && w.goal.land()) {
                self.polities[h].purse.infamy += HOLD_INFAMY * dt;
            }
            let peoples = levers_rule() && self.wars_on.iter().any(|w| (w.a.contains(&o) && w.b.contains(&h) && w.plan[0] == 5) || (w.b.contains(&o) && w.a.contains(&h) && w.plan[1] == 5));
            let took = if peoples { 0.0 } else { self.requisitioned(i) * dt };
            if self.played(h) {
                if let Some(s) = self.seat.as_mut() {
                    s.gain(crate::player::B_WAR, took);
                }
            } else {
                self.polities[h].purse.treasury += took;
            }
        }
        // (W4) the plans run on: a change wears off, raiders and terror gather infamy, the raided
        // regions turn out less and the raiders carry off their revenue
        let np = self.polities.len();
        let mut weary_x = vec![1.0f64; np];
        for r in self.regions.iter_mut() {
            r.raided = false;
        }
        if levers_rule() {
            self.rulers_levers(dt);
            for k in 0..self.wars_on.len() {
                for side in 0..2 {
                    let x = &mut self.wars_on[k].plan_wait[side];
                    *x = (*x - dt).max(0.0);
                }
                let w = self.wars_on[k].clone();
                for side in 0..2 {
                    let ours = if side == 0 { &w.a } else { &w.b };
                    let plan = w.plan[side];
                    for &p in ours {
                        weary_x[p] *= if plan == 5 { PEOPLES_WEARY } else { 1.0 } * if w.plan[1 - side] == 2 { ATTRITION_WEARY } else { 1.0 };
                        if plan == 3 {
                            self.polities[p].purse.infamy += RAID_INFAMY * dt;
                        } else if plan == 6 {
                            self.polities[p].purse.infamy += TERROR_INFAMY * dt;
                        }
                    }
                    if plan == 3 {
                        for l in w.lines.iter() {
                            let (raider, prey) = if ours.contains(&l.p) { (l.p, l.q) } else { (l.q, l.p) };
                            for i in 0..self.regions.len() {
                                if self.regions[i].polity == prey && self.world.regions[i].neighbours.iter().any(|&m| self.regions[m].polity == raider) {
                                    self.regions[i].raided = true;
                                    let took = PLUNDER * self.requisitioned(i) / REQUISITION * dt;
                                    if self.played(raider) {
                                        if let Some(s) = self.seat.as_mut() {
                                            s.gain(crate::player::B_WAR, took);
                                        }
                                    } else {
                                        self.polities[raider].purse.treasury += took;
                                    }
                                }
                            }
                        }
                    }
                }
            }
            for p in 0..np {
                weary_x[p] *= CALLUP_WEARY[step5(self.polities[p].purse.call)];
            }
        }
        // Every realm carries its wars: a year of weariness for each year at war, shed at half
        // that pace in peace. One war after another finds a people with no cheer left in it.
        let fighting: Vec<bool> = (0..np).map(|p| self.wars_on.iter().any(|w| w.crisis <= 0.0 && (w.a.contains(&p) || w.b.contains(&p)))).collect();
        for p in 0..np {
            let step = |x: f64| if fighting[p] { (x + dt * weary_x[p]).min(20.0) } else { (x - 0.5 * dt).max(0.0) };
            if self.played(p) {
                if let Some(s) = self.seat.as_mut() {
                    s.weary = step(s.weary);
                }
            } else {
                let x = &mut self.polities[p].purse;
                x.weary = step(x.weary);
            }
        }
        let weary: Vec<f64> = (0..np).map(|p| self.weary_of(p)).collect();
        for p in 0..np {
            let x = &mut self.polities[p].purse;
            x.infamy = (x.infamy - tune(5) * dt).max(0.0);
        }
        // every realm in a war is called up, and stands down over a year of peace
        let warring: Vec<bool> = (0..np).map(|p| self.wars_on.iter().any(|w| w.a.contains(&p) || w.b.contains(&p))).collect();
        let call_under: Vec<f64> = (0..np).map(|p| CALLUP_UNDER[step5(self.polities[p].purse.call)]).collect();
        for r in self.regions.iter_mut() {
            // (reserves called stand past the usual measure until the peace; then all go home within the year)
            r.mobilised = if warring[r.polity] && levers_rule() {
                // (W4) toward the call-up's measure: up within half a year, down within one
                let to = call_under[r.polity];
                if r.mobilised < to { (r.mobilised + 2.0 * to * dt).min(to) } else { (r.mobilised - to.max(1.0) * dt).max(to) }
            } else if warring[r.polity] {
                r.mobilised.max((r.mobilised + 2.0 * dt).min(1.0))
            } else {
                (r.mobilised - r.mobilised.max(1.0) * dt).max(0.0)
            };
        }
        // reparations: paid by the day out of the loser's treasury, as far as it goes
        let mut k = 0;
        while k < self.dues.len() {
            let d = self.dues[k].clone();
            if year >= d.until || !self.polities[d.from].alive || !self.polities[d.to].alive {
                self.dues.remove(k);
                continue;
            }
            let paid = (d.yearly * dt).min(self.treasury_of(d.from).max(0.0));
            for (p, sign) in [(d.from, -1.0), (d.to, 1.0)] {
                if self.played(p) {
                    if let Some(s) = self.seat.as_mut() {
                        if sign < 0.0 { s.spend(crate::player::B_WAR, paid) } else { s.gain(crate::player::B_WAR, paid) }
                    }
                } else {
                    self.polities[p].purse.treasury += sign * paid;
                }
            }
            k += 1;
        }
        // tribute: a subject pays its overlord a share of what its treasury takes in, by the day
        for s in 0..np {
            let Some(o) = self.overlord_of(s) else { continue };
            let paid = (self.tribute_of(s) * dt).min(self.treasury_of(s).max(0.0));
            for (p, sign) in [(s, -1.0), (o, 1.0)] {
                if self.played(p) {
                    if let Some(x) = self.seat.as_mut() {
                        if sign < 0.0 { x.spend(crate::player::B_WAR, paid) } else { x.gain(crate::player::B_WAR, paid) }
                    }
                } else {
                    self.polities[p].purse.treasury += sign * paid;
                }
            }
        }
        // (war, the side that wins it if any): settled once the year's fighting is reckoned
        let mut ended: Vec<(usize, Option<Option<bool>>)> = vec![];
        let mut backs: Vec<(usize, bool)> = vec![];
        for k in 0..self.wars_on.len() {
            let w = self.wars_on[k].clone();
            // (W5) a crisis: both sides called up and paying, nobody fighting; when it runs out
            // a ruler nobody plays whose side is far the weaker backs down
            if w.crisis > 0.0 {
                for &p in w.a.iter().chain(w.b.iter()) {
                    if self.polities[p].purse.pays != 0 {
                        continue;
                    }
                    let due = self.upkeep_of(p) * dt;
                    if self.played(p) {
                        if let Some(s) = self.seat.as_mut() {
                            let paid = due.min(s.funds().max(0.0));
                            s.spend(crate::player::B_WAR, paid);
                        }
                    } else {
                        let x = &mut self.polities[p].purse;
                        x.treasury -= due.min(x.funds().max(0.0));
                    }
                }
                self.wars_on[k].crisis = (w.crisis - dt).max(0.0);
                if self.wars_on[k].crisis <= 0.0 {
                    let sa: f64 = w.a.iter().map(|&p| self.military(p)).sum::<f64>().max(1.0);
                    let sb: f64 = w.b.iter().map(|&p| self.military(p)).sum::<f64>().max(1.0);
                    if !self.played(w.b[0]) && sb < backx(0) * sa {
                        backs.push((k, false));
                    } else if !self.played(w.a[0]) && sa < backx(1) * sb {
                        backs.push((k, true));
                    } else if mine_in(me, &w) {
                        let text = format!("Year {}: The {} and the {} found no terms in time. The war has begun.", year, self.polities[w.a[0]].name, self.polities[w.b[0]].name);
                        let cap = self.seat.as_ref().map(|s| s.region).unwrap_or(0);
                        self.event(year, Some(cap), EventKind::War, text, vec![]);
                    }
                }
                continue;
            }
            let lines = fronts_rule();
            let mine_war = mine_in(me, &w);
            let mut score = if lines {
                self.fight_lines(k, year, dt, mine_war)
            } else {
                let sa: f64 = w.a.iter().map(|&p| self.military(p)).sum::<f64>().max(1.0);
                let sb: f64 = w.b.iter().map(|&p| self.military(p)).sum::<f64>().max(1.0);
                w.score + dt * drift() * (sa - sb) / (sa + sb) + (self.chunk_rng.f64() - 0.5) * 0.08 * dt.sqrt()
            };
            // the cost of it, on both sides: lives at the front (W2: in the battles), weariness everywhere
            self.wars_on[k].age += dt;
            let years = w.age + dt;
            let fronts = if lines { vec![] } else { self.fronts(&w) };
            for (ra, rb) in &fronts {
                for (side, &i) in [ra, rb].into_iter().enumerate() {
                    let before = self.regions[i].pop;
                    self.regions[i].pop *= 0.997f64.dpow(dt);
                    let fell = before - self.regions[i].pop;
                    if side == 0 { self.wars_on[k].dead.0 += fell } else { self.wars_on[k].dead.1 += fell }
                }
            }
            for r in self.regions.iter_mut().filter(|r| w.a.contains(&r.polity) || w.b.contains(&r.polity)) {
                let losing = if w.a.contains(&r.polity) { score < -0.2 } else { score > 0.2 };
                // a short rally, then weariness that grows with the years; a realm counts the
                // years of every war it has not yet slept off
                let carried = weary[r.polity].max(years);
                r.sway(dt * if carried < 2.0 { -0.03 } else { 0.02 + 0.006 * carried.min(12.0) });
                if losing {
                    if let Some(e) = r.exploited() {
                        r.classes[e].clarity += 0.024 * dt * (1.0 - r.classes[e].clarity);
                    }
                }
            }
            // every realm in it pays its soldiers, out of its own treasury
            for &p in w.a.iter().chain(w.b.iter()) {
                // (W4: twice for a bought war; nothing from the treasury when the bill falls on a class)
                let side = if w.a.contains(&p) { 0 } else { 1 };
                let due = if !levers_rule() {
                    self.upkeep_of(p) * dt
                } else if self.polities[p].purse.pays != 0 {
                    0.0
                } else {
                    self.upkeep_of(p) * dt * if w.plan[side] == 4 { 2.0 } else { 1.0 }
                };
                if self.played(p) {
                    if let Some(s) = self.seat.as_mut() {
                        let paid = due.min(s.funds().max(0.0));
                        s.spend(crate::player::B_WAR, paid);
                    }
                } else {
                    let x = &mut self.polities[p].purse;
                    x.treasury -= due.min(x.funds().max(0.0));
                }
            }
            // a breakthrough: a region changes hands and the front settles again
            // (0.42: only where land is what the war is for. A side that declared to humble
            // or to be paid holds the front it has won and takes nothing; the side declared
            // on takes what it can, as it never chose the war.)
            if !lines && score.abs() >= 1.0 {
                let a_wins = score > 0.0;
                if a_wins && !w.goal.land() && goal_rule() {
                    // Overrun (0.45, item 310 a and c). Thesis (0.42): a side that came for no
                    // land holds the front it has won and takes nothing. Counter (measured on
                    // 0.45's interventions): a commune beaten to -1 at the front by a ring eight
                    // times its strength lost no will by it, waited out the eight years and was
                    // offered a white peace; a front broken cost the loser nothing while no border
                    // moved. Synthesis, after Victoria 3's occupation: the front breaks and the land
                    // behind it is overrun, held until the peace. The loser counts it as it counts a
                    // province lost (`side_support`); no border moves.
                    if overrun_rule() {
                        self.wars_on[k].taken.1 += 1;
                        // (the front holds where it broke: what was won is kept, `holds_front`)
                        score = LAND_FRONT;
                        let (lost, won) = (w.b[0], w.a[0]);
                        if mine_in(me, &w) {
                            let cap = self.polities[lost].capital_region;
                            let text = format!("Year {}: The front of the {} broke before the {}. Its land is overrun and held until the peace; no border moves.", year, self.polities[lost].name, self.polities[won].name);
                            self.event(year, Some(cap), EventKind::War, text, vec![]);
                        }
                    } else {
                        score = 1.0;
                    }
                } else {
                    if let Some((taker, lost)) = self.pick_prize(&w, a_wins) {
                        self.take_region(taker, lost, year, false);
                        self.named(k, a_wins);
                        if a_wins { self.wars_on[k].taken.0 += 1 } else { self.wars_on[k].taken.1 += 1 }
                    }
                    score = if a_wins { 0.35 } else { -0.35 };
                }
            }
            self.wars_on[k].score = score;
            let mine = me.map(|m| w.a.contains(&m) || w.b.contains(&m)).unwrap_or(false);
            if mine {
                // letters between the camps: an offer stands a year, then the other side waits
                if self.wars_on[k].offer.is_some() {
                    self.wars_on[k].offer_left -= dt;
                    let terms = self.wars_on[k].offer.unwrap();
                    if self.wars_on[k].offer_left <= 0.0 || self.would_offer(k, year).is_none() && terms == 2 {
                        self.offer_refused(k, terms);
                    }
                } else if self.wars_on[k].offer_wait > 0.0 {
                    self.wars_on[k].offer_wait -= dt;
                } else if let Some(terms) = self.would_offer(k, year) {
                    let w = &mut self.wars_on[k];
                    w.offer = Some(terms);
                    w.offer_left = OFFER_STANDS;
                    let m = me.unwrap();
                    let other = if w.a.contains(&m) { w.b[0] } else { w.a[0] };
                    let (take, give) = self.prizes(k);
                    let what = match terms {
                        1 => format!("offered to give up {} for peace", take.map(|r| self.regions[r].name.clone()).unwrap_or_default()),
                        2 => format!("named its price for peace: {}", give.map(|r| self.regions[r].name.clone()).unwrap_or_default()),
                        _ => "offered a peace with nothing changing hands".to_string(),
                    };
                    let text = format!("Year {}: The {} {}.", year, self.polities[other].name, what);
                    let cap = self.seat.as_ref().map(|s| s.region).unwrap_or(0);
                    self.event(year, Some(cap), EventKind::War, text, vec![]);
                }
            } else if self.wars_on[k].offer_wait > 0.0 {
                self.wars_on[k].offer_wait -= dt;
            } else {
                // Two rulers nobody plays write to each other as one would write to the player.
                // A province offered is taken. A white peace is taken by a side that would
                // have written for one itself (its will at half or under), or once the war
                // has dragged eight years. A price named is never paid for the asking: a
                // side gives up a province when its own will says so.
                let mut letter = None;
                for from_a in [true, false] {
                    match self.side_offer(k, from_a, year) {
                        Some(1) => letter = Some(Some(!from_a)),
                        // the price a winning side names is paid, as hers is when she stands
                        // half way to a breakthrough (`peace_open`)
                        Some(2) if tune(2) > 0.0 => letter = Some(Some(from_a)),
                        Some(0) if !self.holds_front(k, !from_a) && (years >= DRAGGED || self.side_support(k, !from_a, year).now <= WHITE_WILL) => letter = Some(None),
                        _ => continue,
                    }
                    break;
                }
                match letter {
                    Some(winner) => ended.push((k, Some(winner))),
                    None => self.wars_on[k].offer_wait = OFFER_WAIT,
                }
            }
            // a side whose will to fight has run out gives in (settled after the year's fighting)
            if self.side_support(k, true, year).now <= 0.0 || self.side_support(k, false, year).now <= 0.0 {
                ended.retain(|e| e.0 != k);
                ended.push((k, None));
            }
            // escalation: a side that is losing may find a friend of its own kind
            if self.chunk_rng.chance(0.06 * dt) {
                let (losers_a, losing) = (score < -0.3, score.abs() > 0.3);
                if losing {
                    let (mine, theirs) = if losers_a { (w.a.clone(), w.b.clone()) } else { (w.b.clone(), w.a.clone()) };
                    if me.map(|m| !mine.contains(&m)).unwrap_or(true) {
                        let lm = self.polity_mode(mine[0]);
                        // (a realm with a war on its hands stays where it is, as in every other way
                        // of coming in: until 0.89 a friend could join a second war against the
                        // realm it was already fighting, and the peace of the one then set a truce
                        // over the other while it ran)
                        let busy = |q: usize| self.wars_on.iter().any(|x| x.a.contains(&q) || x.b.contains(&q));
                        let cand = (0..self.polities.len()).find(|&q| {
                            self.polities[q].alive && !busy(q) && !mine.contains(&q) && !theirs.contains(&q) && Some(q) != me && self.polity_mode(q) == lm && theirs.iter().any(|&e| self.neighbours_of(q).contains(&e) && self.polity_mode(e) != lm)
                        });
                        if let Some(q) = cand {
                            if losers_a { self.wars_on[k].a.push(q) } else { self.wars_on[k].b.push(q) }
                            let text = format!("Year {}: The {} entered the war beside the {}.", year, self.polities[q].name, self.polities[mine[0]].name);
                            let cap = self.polities[q].capital_region;
                            self.event(year, Some(cap), EventKind::War, text, vec![]);
                        }
                    }
                }
            }
            // The league, after Victoria 3's infamy: a realm that has taken provinces by war is
            // feared, and a neighbour of it that is at peace may join whoever it is fighting.
            // Success breeds its own threat. Nobody joins for the player: she chooses her wars.
            if fought() {
                for dreaded_a in [true, false] {
                    let w = self.wars_on[k].clone();
                    let (side, other) = if dreaded_a { (&w.a, &w.b) } else { (&w.b, &w.a) };
                    let Some(&feared) = side.iter().max_by(|&&p, &&q| self.infamy_of(p).total_cmp(&self.infamy_of(q))) else { continue };
                    let odds = Self::league_odds(self.infamy_of(feared));
                    if odds <= 0.0 || !self.chunk_rng.chance((odds * dt).min(1.0)) {
                        continue;
                    }
                    let busy = |q: usize| self.wars_on.iter().any(|x| x.a.contains(&q) || x.b.contains(&q));
                    let cand = (0..self.polities.len())
                        .filter(|&q| self.polities[q].alive && Some(q) != me && !busy(q) && side.iter().any(|&p| self.neighbours_of(q).contains(&p)))
                        .max_by(|&p, &q| self.military(p).total_cmp(&self.military(q)));
                    if let Some(q) = cand {
                        let text = format!("Year {}: The {} entered the war beside the {}, fearing the {}.", year, self.polities[q].name, self.polities[other[0]].name, self.polities[feared].name);
                        if dreaded_a { self.wars_on[k].b.push(q) } else { self.wars_on[k].a.push(q) }
                        let cap = self.polities[q].capital_region;
                        self.event(year, Some(cap), EventKind::War, text, vec![]);
                    }
                }
            }
        }
        // The intervention (0.40, `ALARM_JOIN`): a war between a commune and an owning realm
        // is every alarmed owner's war. Each owning realm on the commune's border that is at
        // peace may come in against it, as far as it is alarmed. Not the player: she chooses.
        if fought() && alarm_tune(1) > 0.0 {
            for k in 0..self.wars_on.len() {
                for commune_a in [true, false] {
                    let w = self.wars_on[k].clone();
                    let (side, other) = if commune_a { (&w.a, &w.b) } else { (&w.b, &w.a) };
                    let owning = |p: usize| matches!(self.polity_mode(p), Mode::Tributary | Mode::Capitalist | Mode::Directorate);
                    let Some(&commune) = side.iter().find(|&&p| self.polity_mode(p) == Mode::Communal) else { continue };
                    if !other.iter().any(|&p| owning(p)) {
                        continue;
                    }
                    let busy = |q: usize| self.wars_on.iter().any(|x| x.a.contains(&q) || x.b.contains(&q));
                    let cand = self.neighbours_of(commune).into_iter().filter(|&q| self.polities[q].alive && Some(q) != me && owning(q) && !busy(q)).map(|q| (q, self.alarm_toward(q, commune))).filter(|x| x.1 > 0.0).max_by(|x, y| (x.1 * self.military(x.0)).total_cmp(&(y.1 * self.military(y.0))));
                    let Some((q, al)) = cand else { continue };
                    if !self.chunk_rng.chance((ALARM_JOIN * al * dt).min(1.0)) {
                        continue;
                    }
                    let text = format!("Year {}: The {} entered the war beside the {}, to make an end of the example the {} sets.", year, self.polities[q].name, self.polities[other[0]].name, self.polities[commune].name);
                    if commune_a { self.wars_on[k].b.push(q) } else { self.wars_on[k].a.push(q) }
                    let cap = self.polities[q].capital_region;
                    self.event(year, Some(cap), EventKind::War, text, vec![]);
                }
            }
        }
        // Capitulation, after Victoria 3: a side that can no longer make its people carry the
        // war gives up the province the terms name, and a realm whose last province that is
        // ends with it. Nothing is thrown for it: the will to fight is the realm's own figures.
        // Both spent at once go home with nothing changing hands. And a letter taken ends
        // the war on its terms.
        let mut todo: Vec<(usize, Result<Option<Option<bool>>, bool>)> = ended.into_iter().map(|(k, h)| (k, Ok(h))).chain(backs.into_iter().map(|(k, a)| (k, Err(a)))).collect();
        todo.sort_by_key(|x| x.0);
        for (k, how) in todo.into_iter().rev() {
            let how = match how {
                Err(a_backs) => {
                    self.back_down(k, a_backs, year);
                    continue;
                }
                Ok(h) => h,
            };
            match how {
                None => self.give_in(k, year),
                // (a letter that hands the side that declared its victory hands it what it
                // declared for, as a side that gives in does: item 311)
                Some(Some(true)) if goal_rule() && order_goals() => {
                    let goal = self.wars_on[k].goal;
                    let held = self.regions.iter().filter(|r| r.polity == self.wars_on[k].b[0]).count();
                    let g = if goal.annex && held > ANNEX_MOST { Deal::LAND } else { goal };
                    self.settle(k, Some(true), g, year)
                }
                Some(winner) => self.settle(k, winner, Deal::LAND, year),
            }
        }
        self.war_comes_home(year, dt);
    }

    /// A side backs down in a crisis (W5): the side declared on gives what was named and is
    /// humbled; the declarer is humbled, keeps the infamy it paid and takes nothing. `settle`
    /// writes the one line the chronicle keeps of it.
    pub(crate) fn back_down(&mut self, k: usize, a_backs: bool, year: i32) {
        let Some(w) = self.wars_on.get(k).cloned() else { return };
        if a_backs {
            self.settle(k, Some(false), Deal { humble: true, ..Deal::default() }, year);
        } else {
            // (what was named passes as if the front had won it: the province the peace names
            // need not be held)
            self.wars_on[k].score = 1.0;
            let held = self.regions.iter().filter(|r| r.polity == w.b[0]).count();
            let g = if w.goal.annex && held > ANNEX_MOST { Deal::LAND } else { w.goal };
            self.settle(k, Some(true), Deal { humble: !g.annex, ..g }, year);
        }
    }

    /// The player backs down in a crisis she is in (W5). True if it was a crisis and she did.
    pub fn player_back_down(&mut self, wi: usize, year: i32) -> bool {
        let Some(me) = self.player_polity() else { return false };
        let Some(w) = self.wars_on.get(wi) else { return false };
        if w.crisis <= 0.0 || (w.a[0] != me && w.b[0] != me) {
            return false;
        }
        let a = w.a[0] == me;
        self.back_down(wi, a, year);
        true
    }

    /// (W6) Whether realm `p`'s front can turn: the war it leads in, and whether its side is losing.
    pub fn turn_ready(&self, p: usize, year: i32) -> Option<(usize, bool)> {
        if !turn_rule() || !self.polities[p].alive {
            return None;
        }
        let k = self.wars_on.iter().position(|w| w.crisis <= 0.0 && (w.a[0] == p || w.b[0] == p))?;
        let w = &self.wars_on[k];
        let a = w.a[0] == p;
        let ex = {
            let r = &self.regions[self.capital_of(p)];
            r.exploited().map(|e| r.classes[e].kind)?
        };
        let sup = self.side_support(k, a, year);
        let will = sup.classes.iter().find(|c| c.0 == ex as u8).map(|c| c.1)?;
        if will > TURN_WILL {
            return None;
        }
        let (mut pop, mut sold, mut cpop, mut clar) = (0.0, 0.0, 0.0, 0.0);
        for r in self.regions.iter().filter(|r| r.polity == p) {
            pop += r.pop;
            let lv = levy_of(r);
            for (c, x) in r.classes.iter().zip(lv) {
                if c.kind == ex {
                    sold += r.pop * MOBIL_HANDS * r.mobilised * x;
                    cpop += r.pop * c.share;
                    clar += r.pop * c.share * c.clarity;
                }
            }
        }
        if pop <= 0.0 || cpop <= 0.0 || sold / pop < TURN_SOLDIERS || clar / cpop < TURN_CLARITY {
            return None;
        }
        Some((k, if a { w.score < -0.2 } else { w.score > 0.2 }))
    }

    /// (W6) The odds that shooting the ringleaders works for realm `p`: the armed force it keeps
    /// at its capital against how organised its exploited class is there (as repressing a
    /// cause is reckoned), less a fifth when the treasury cannot pay.
    pub fn turn_odds(&self, p: usize) -> f64 {
        let r = &self.regions[self.capital_of(p)];
        let org = r.exploited().map(|e| r.classes[e].org).unwrap_or(0.0);
        let unpaid = if self.treasury_of(p) <= 0.0 && self.polities[p].purse.pays == 0 { 0.2 } else { 0.0 };
        (0.45 + 0.6 * r.repression() - 0.6 * org - unpaid).clamp(0.1, 0.9)
    }

    /// (W6) Realm `p`'s side gives the war up: what the other side asks, as when its will runs out.
    fn concede_war(&mut self, k: usize, p: usize, year: i32) {
        let w = self.wars_on[k].clone();
        let winner_a = !w.a.contains(&p);
        let pay = self.position(k, winner_a, year) >= W_PROVINCE + W_HUMBLE + W_PAY;
        let deal = if winner_a && goal_rule() {
            let held = self.regions.iter().filter(|r| r.polity == w.b[0]).count();
            let g = if w.goal.annex && held > ANNEX_MOST { Deal::LAND } else { w.goal };
            self.door_or_pay(Deal { humble: !g.annex, pay: !g.annex && (pay || g.pay), ..g }, w.a[0], w.b[0])
        } else {
            Deal { province: true, humble: true, pay, ..Deal::default() }
        };
        if deal.province {
            self.wars_on[k].score = if winner_a { 1.0 } else { -1.0 };
        }
        self.settle(k, Some(winner_a), deal, year);
    }

    /// (W6) The soldiers turn their rifles on the capital: it passes to the order of the class
    /// that was sent (the councils; a commune's soldiers make a Directorate), and the new power
    /// gives the war up.
    fn insurrection(&mut self, p: usize, year: i32) {
        let cap = self.capital_of(p);
        let to = if self.regions[cap].mode == Mode::Communal { Mode::Directorate } else { Mode::Communal };
        if let Some(k) = self.wars_on.iter().position(|w| w.a[0] == p || w.b[0] == p) {
            self.concede_war(k, p, year);
        }
        let name = self.polities[p].name.clone();
        self.transition(cap, to, "The front turned", &format!("the soldiers of the {} marched home with their rifles", name), year);
    }

    /// (W6) The player answers the front turning (`dilemmas.txt`, front_turns).
    pub(crate) fn answer_turn(&mut self, how: u8, year: i32) {
        let Some(me) = self.player_polity() else { return };
        if let Some(s) = self.seat.as_mut() {
            s.turned = false;
        }
        let k = self.wars_on.iter().position(|w| w.a[0] == me || w.b[0] == me);
        match how {
            1 => {
                if let Some(k) = k {
                    self.concede_war(k, me, year);
                }
            }
            // (shooting and letting it run need a war that turned: never without one)
            2 if k.is_some() => {
                let odds = self.turn_odds(me);
                if self.turn_rng.chance(odds) {
                    self.shot(me);
                } else {
                    let text = format!("Year {}: The firing squads were not obeyed. The regiments of the {} turned.", year, self.polities[me].name);
                    let cap = self.capital_of(me);
                    self.event(year, Some(cap), EventKind::War, text, vec![]);
                    self.insurrection(me, year);
                }
            }
            3 => {
                if let Some(s) = self.seat.as_mut() {
                    s.weary = (s.weary - VOICE_WEARY).max(0.0);
                }
            }
            4 if k.is_some() => self.insurrection(me, year),
            _ => {}
        }
    }

    /// (W6) The ringleaders shot, and it held: the war goes on, and the class has learned.
    fn shot(&mut self, p: usize) {
        if self.played(p) {
            if let Some(s) = self.seat.as_mut() {
                s.weary = (s.weary - SHOT_WEARY).max(0.0);
            }
        } else {
            let x = &mut self.polities[p].purse;
            x.weary = (x.weary - SHOT_WEARY).max(0.0);
        }
        for r in self.regions.iter_mut().filter(|r| r.polity == p) {
            if let Some(e) = r.exploited() {
                r.classes[e].clarity = (r.classes[e].clarity + SHOT_CLARITY).min(1.0);
            }
        }
    }

    /// (W6) Each day: fronts that turn, and veterans coming home.
    fn war_comes_home(&mut self, year: i32, dt: f64) {
        if !turn_rule() {
            return;
        }
        let me = self.player_polity();
        for p in 0..self.polities.len() {
            if Some(p) == me && self.seat.as_ref().map(|s| s.turned).unwrap_or(false) {
                continue;
            }
            let Some((_, losing)) = self.turn_ready(p, year) else { continue };
            if !self.turn_rng.chance((MUTINY_ODDS * if losing { 2.0 } else { 1.0 } * dt).min(1.0)) {
                continue;
            }
            let cap = self.capital_of(p);
            let text = format!("Year {}: The front of the {} has turned: its soldiers will not go forward, and their committees ask who sent them.", year, self.polities[p].name);
            self.event(year, Some(cap), EventKind::War, text, vec![]);
            if Some(p) == me {
                if let Some(s) = self.seat.as_mut() {
                    s.turned = true;
                }
                continue;
            }
            // rulers nobody plays: the lords and the Directorate shoot, capital and the councils give a voice
            match self.polity_mode(p) {
                Mode::Tributary | Mode::Directorate => {
                    if self.turn_rng.chance(self.turn_odds(p)) {
                        self.shot(p);
                    } else {
                        self.insurrection(p, year);
                    }
                }
                _ => {
                    let x = &mut self.polities[p].purse;
                    x.weary = (x.weary - VOICE_WEARY).max(0.0);
                    for r in self.regions.iter_mut().filter(|r| r.polity == p) {
                        if let Some(c) = r.ruling() {
                            r.classes[c].org = (r.classes[c].org - 0.15).max(0.01);
                        }
                        if let Some(e) = r.exploited() {
                            r.classes[e].org = (r.classes[e].org + 0.05).min(0.99);
                        }
                    }
                }
            }
        }
        // veterans: two years after a peace, the class that fought most comes home with a demand
        let mut k = 0;
        while k < self.veterans.len() {
            let (p, due, class) = self.veterans[k];
            if year < due {
                k += 1;
                continue;
            }
            self.veterans.remove(k);
            if !self.polities[p].alive {
                continue;
            }
            let kind = match class {
                ClassKind::Peasants => crate::causes::Kind::Ease,
                ClassKind::Proletariat | ClassKind::Unwaged => crate::causes::Kind::Hours,
                ClassKind::Commoners => crate::causes::Kind::Rotation,
                _ => continue,
            };
            self.veterans_home(p, kind, class, year);
        }
    }

    fn give_in(&mut self, k: usize, year: i32) {
        // (a realm taken whole earlier this year, in another war, neither gives in nor is given
        // in to: its wars end with it when the year's wars are next counted)
        if !self.polities[self.wars_on[k].a[0]].alive || !self.polities[self.wars_on[k].b[0]].alive {
            return;
        }
        let (a_spent, b_spent) = (self.side_support(k, true, year).now <= 0.0, self.side_support(k, false, year).now <= 0.0);
        let goal = self.wars_on[k].goal;
        let named = goal_rule();
        let winner = match (a_spent, b_spent) {
            (true, true) => None,
            (true, false) if self.side_gives(k, true).is_some() => Some(false),
            // (a side declared on gives what was named; only a province needs one to give)
            (false, true) if self.side_gives(k, false).is_some() || named && !goal.province => Some(true),
            _ => return,
        };
        let w = &self.wars_on[k];
        let (a, b) = (w.a[0], w.b[0]);
        let text = match winner {
            None => {
                // (the player's realm is named first, as it always was)
                let (x, y) = if self.played(b) { (b, a) } else { (a, b) };
                format!("Year {}: Neither the {} nor the {} could make its people carry the war another season. Both armies went home.", year, self.polities[x].name, self.polities[y].name)
            }
            Some(a_wins) => {
                let (lost, won) = if a_wins { (b, a) } else { (a, b) };
                format!("Year {}: The {} could no longer make its people carry the war against the {}, and gave in.", year, self.polities[lost].name, self.polities[won].name)
            }
        };
        let mine = self.player_polity().filter(|m| w.a.contains(m) || w.b.contains(m)).is_some();
        let cap = if mine { self.seat.as_ref().map(|s| s.region).unwrap_or(0) } else { self.polities[if winner == Some(true) { b } else { a }].capital_region };
        self.event(year, Some(cap), EventKind::War, text, vec![]);
        // A side that gives in is humbled whatever else it loses, and one beaten at the front
        // as well pays for the war: everything the winner's position commands.
        // (0.42) What it gives up is what the war was declared for, where it is the side
        // declared on that gives in; a side that declared and gives in loses a province, as
        // before.
        let pay = winner.map(|a| self.position(k, a, year) >= W_PROVINCE + W_HUMBLE + W_PAY).unwrap_or(false);
        let deal = if winner == Some(true) && named {
            let held = self.regions.iter().filter(|r| r.polity == b).count();
            // (a realm that grew past annexing while the war ran loses a province instead)
            let g = if goal.annex && held > ANNEX_MOST { Deal::LAND } else { goal };
            self.door_or_pay(Deal { humble: !g.annex, pay: !g.annex && (pay || g.pay), ..g }, a, b)
        } else {
            Deal { province: true, humble: true, pay, ..Deal::default() }
        };
        self.settle(k, winner, deal, year);
    }
}
