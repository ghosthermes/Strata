//! Laws: policy the ruling power tries to pass.
//!
//! Thesis: the player wants agency over the shape of the state, as in Victoria.
//! Counter: in a materialist sim a law is not a switch; the state is a relation of class
//! forces, and paper that no class will enforce is only paper.
//! Synthesis: a law is a bill. Each year it moves by the organised weight of the classes
//! for it minus those against (the same clarity and organisation numbers everything else
//! reads), plus what the player spends pushing it. The fight itself moves the numbers:
//! a class resisting a bill grows angrier or less united while it is on the table. So a
//! bill can be used to reform, to react, or to sharpen a contradiction on purpose.
//!
//! A law that has passed is not an event either. Thesis: enacting it should change the
//! numbers, once. Counter: then it is a decision with a slower button, and nothing about
//! the realm is different afterwards. Synthesis: a law in force binds the ruler's own hand.
//! It sets a floor or a ceiling on a lever (`bind`), for as long as it stands, and it can
//! only be taken off the books the way it was put on: by a bill, against whoever it serves.
//!
//! Laws stand in groups. Thesis: each law is its own switch, on or off. Counter (Victoria 3's):
//! a realm never has no rule on who works how long or who bears arms; it has custom until it
//! has a law, and two laws that answer the same question cannot both stand. Synthesis: every
//! law names the question it answers (`group`). One law to a question: the day a rival passes,
//! the law it answers is struck from the books, with all that a repeal undoes.

use crate::history::Sim;
use crate::player::ruler_name;
use crate::scriptlets::{effects, Effect};
use crate::society::{ClassKind, EventKind, InstKind, Mode};
use std::sync::OnceLock;

#[derive(Clone, Debug)]
pub struct Law {
    pub id: String,
    pub modes: Vec<Mode>,
    pub label: String,
    pub kind: String,
    /// The question this law answers. Laws of one group cannot stand together.
    pub group: String,
    /// ruling, exploited, middle: -1 against .. +1 for. The record of who a law was written
    /// against; since 0.50 a bill is fought by `creeds`.
    pub stance: [f64; 3],
    /// Each creed's stance (the order of `causes::creeds()`), -1 against .. +1 for. Empty
    /// when the law names no creeds (the warbands' laws).
    pub creeds: Vec<f64>,
    pub effects: Vec<Effect>,
    /// What the law holds the ruler's levers to while it stands.
    pub binds: Vec<Bind>,
    /// Who may own what while the law stands (item 303, Victoria 3's economic system laws):
    /// `owns = realm -` (may not), `owns = workers +` (may), `owns = realm cheap` (the realm
    /// buys out at the written-down price). Owner kinds by their key in `owners::KEYS`.
    pub owns: Vec<(usize, crate::owners::Own)>,
    /// The trade policy the law sets (item 253, Victoria 3's trade laws): the stance the realm
    /// takes at every border while it stands, 0 free trade, 1 protectionism, 2 isolationism,
    /// 3 mercantilism (imports cut and taxed, exports free). With none, custom rules
    /// (`goods::rulers_stance`), and custom keeps no customs house.
    pub trade: Option<u8>,
    /// What the law does to the guilds (item 275): `crafts = free` (1) lifts their limits, so
    /// hands go where an hour sells as far as `goods::FREE_PULL` takes them and a trade
    /// gathered past the usual pace gains its scale (`plant::Region::scale`); `crafts = bound`
    /// (-1) seals them, so no hand leaves its craft for what pays (`goods::BOUND_PULL`). 0: custom.
    pub crafts: i8,
    /// Who may cross the realm's borders (item 418, release 2, after Victoria 3's migration
    /// laws): `border = free` (0) opens exits and entries to all, `papers` (1) halves the exits
    /// and lets in only those who come to fill open hands, `closed` (2) lets no one cross either
    /// way, `residence` (3) is papers at the border and holds peasants and commoners in their own
    /// regions inside the realm too. None: custom (`migration::OTHER_REALM`).
    pub border: Option<u8>,
    /// Who may own a press (superstructure slice 5, item 433): `press = licensed` (0) lets
    /// capital hold one level a region by the state's licence, `free` (1) lets capital and the
    /// movements raise their own, `state` (2) takes every press into the state's hands.
    pub press: Option<u8>,
    /// Faith and the state (slice 5): `faith = established` (0) makes every temple the state's,
    /// `tolerated` (1) lets the church raise its own beside the state's, kept by a tithe on the
    /// ruled, `separated` (2) gives the temples to the church, one level a region at most, and
    /// the state raises none.
    pub faith: Option<u8>,
    /// Who takes the ground rent under capital (item 443, The land): `land = estates` (0) leaves
    /// it to the estates (the custom, so no law says it), `tax` (1) takes `triangles::LAND_TAX`
    /// of it into the treasury, `nation` (2) charges it on every land work, capital's too, takes
    /// all of it, and passes the estates' land works to the realm, a tenth a year.
    pub land: Option<u8>,
    /// Who lends to the realm, and on what terms (item 495, The banks; the Capital expansion's
    /// first law group, after Victoria 3's banking laws): `bank = free` (0), `chartered` (1) or
    /// `central` (2). None: custom, the financiers' houses as built in 0.56. The terms each
    /// sets are `debt::terms`.
    pub bank: Option<u8>,
    /// Company law (item 511, Capital's second law group): `company = limited` lets a works be
    /// owned by shares whose holders risk their stake and no more. Unset: custom, every partner
    /// answers for the works' debts with all he has. What it changes is in `debt.rs`.
    pub limited: bool,
    /// `company = chartered`: shares only in the companies the state charters, a few great ones.
    pub chartered: bool,
    /// The trusts (item 514): `trusts = break` (0), an Anti-trust act that caps the concentration
    /// of capital, or `compel` (1), compulsory cartels that drive it up. None: custom, under
    /// which combination among owners is lawful and unregulated.
    pub trusts: Option<u8>,
    /// Who runs the localities (item 930, slice 3): `local = centre` (0), offices held from the
    /// centre, or `home` (1), let go to those who live there. None: custom. The share of the take
    /// each lets a region keep, and what each costs, is in `tiers.rs`.
    pub local: Option<u8>,
    /// May the ruled keep their own halls (slice 5): `halls = legal` (1) or `closed` (-1).
    pub halls: i8,
    /// The buildings the law forbids (item 275, slice 2, after Victoria 3's laws that outlaw a
    /// building): `bars = Weaving mill` in laws.txt, by `plant::DEFS` name. While it stands no
    /// new level of them is ordered in the realm's regions of the law's order, by the realm, its
    /// owners or capital from abroad, and orders on them are struck (`Sim::bars`). Levels
    /// already raised stand: a law forbids building, it does not pull down.
    pub bars: Vec<usize>,
    /// The buildings the law opens to owners other than the crown (item 275, slice 3, after
    /// Victoria 3's laws that permit a building): `opens = Mine`. Some buildings are the ruler's
    /// alone under an order (`plant::CROWN_ONLY`); while such a law stands, the realm's owners
    /// and capital from abroad may raise and buy them too, in the law's order.
    pub opens: Vec<usize>,
    /// The buildings the law keeps to the crown (`crown = Fuel works`): the reverse of `opens`.
    pub crown: Vec<usize>,
    /// The tools a head a realm needs before the law can be put to it (item 25, slice 2):
    /// `tools = 5` in laws.txt. Nothing below it opens: no bill, no league, no movement.
    pub tools: f64,
    pub text: String,
    pub done: String,
}

/// A floor (`max` false) or a ceiling (`max` true) a law sets on a lever.
#[derive(Clone, Debug)]
pub struct Bind {
    pub lever: String,
    pub max: bool,
    pub value: f64,
}

/// A law on the table: to be enacted, or (`repeal`) to be struck from the books.
#[derive(Clone, Debug)]
pub struct Bill {
    pub law: usize,
    pub since: i32,
    /// -0.5 (defeated) .. 1.0 (enacted)
    pub progress: f64,
    /// what the classes move it in a year, before pushing
    pub backing: f64,
    /// the ruler is pushing it, and for how many more months the push is paid
    pub pushed: bool,
    pub push_left: u8,
    pub repeal: bool,
}

/// A class's movement over one named law (item 305, slice 2, after Victoria 3's political
/// movements): to see it made law (`keep` false), or to keep it on the books while a bill on
/// the table would strike it (`keep` true).
///
/// Thesis (Victoria 3): movements form around one law, for or against, and their support
/// moves the law's chances. Counter: until now every movement in this world came from below,
/// out of a grievance; owners only ever sat and weighed a bill. Synthesis: every class with
/// clout and organisation presses for the law its creed wants most, and closes ranks behind a
/// law it backs when the table threatens it. Its strength grows with the class's clout and
/// organisation while the cause stands, and fades when it is won or lost. It adds to a bill
/// it wants, and resists a bill that would strike what it keeps. A movement from below that
/// wants a law (a cause) is not doubled by one of these. Ignoring a movement costs nothing yet:
/// that comes with approval and the bloc (slice 3).
#[derive(Clone, Debug)]
pub struct League {
    pub law: usize,
    pub keep: bool,
    pub class: ClassKind,
    /// 0..1
    pub strength: f64,
    pub since: i32,
    /// it has been announced (it grew past `LEAGUE_SHOWN`)
    pub shown: bool,
}

/// A class presses for a law when its stance reaches this, and keeps one it backs this much.
pub const LEAGUE_PRESS: f64 = 0.6;
pub const LEAGUE_KEEP: f64 = 0.4;
/// A class must be this organised to found a league.
pub const LEAGUE_ORG: f64 = 0.35;
/// What a league at full strength adds to (or takes from) a bill in a year, and the cap on all of them.
pub const LEAGUE_PULL: f64 = 0.15;
pub const LEAGUE_CAP: f64 = 0.4;
/// The strength at which a league is news.
pub const LEAGUE_SHOWN: f64 = 0.2;

/// The bloc (item 305, slice 3, after Victoria 3's government): how many classes can be taken
/// in beside the ruling class, how much more their stance weighs on a bill, and the years
/// between changes.
pub const BLOC_MAX: usize = 2;
pub const BLOC_WEIGHT: f64 = 1.5;
pub const BLOC_WAIT: i32 = 2;
/// A month's organising by a class outside the bloc at full anger (approval -1).
pub const ANGER_ORG: f64 = 0.003;
/// An ally this angry leaves the bloc.
pub const BLOC_LEAVES: f64 = -0.5;
/// A month's organisation the ruling class gains by the root of the clout its allies bring:
/// a broader bloc is a firmer state. Lost again, and some, when an ally walks out.
/// (0.011 until 0.60.0: with capital's mechanisation held by a tools or fuel shortage, taking
/// the petty owners or the workers into a capitalist bloc fell to 8 and 9% on the bite check.
/// Raised, they read 10 and 11%: still thin, item 295. Capital's rulers sit near the top of
/// their grip, so a larger push here buys little more. 0.02 until 0.63.0: with capital's
/// realms passing tariff laws they fell to 9% again; at 0.03 they read 14 and 15%.)
pub const BLOC_GRIP: f64 = 0.03;
/// What a month in the bloc takes from an allied class's own organisation: its organisers are
/// given office, its unions and leagues answer to the state, and what it wins it wins through
/// the state (Gramsci's trasformismo; the corporatist union). Added at 0.65.0: with capital's
/// growth retuned the blocs read 9 and 10% on the bite check, and the grip alone could not lift
/// them, since rulers sit near the top of theirs (item 295).
pub const BLOC_TAME: f64 = 0.006;
/// What a month with a middle class in the bloc takes from the ruled's clarity: the shopkeeper,
/// the clerk and the master tell the rulers' story from inside the ruled's own streets
/// (Gramsci: hegemony is consent organised by the strata between). Added at 0.65.0 with
/// `BLOC_TAME`: taking the petty owners into capital's bloc read 10% (item 295).
pub const BLOC_VOICE: f64 = 0.004;
pub const WALKOUT_GRIP: f64 = 0.05;
/// Years a promise of a law holds a cause (item 245), and years a broken one is remembered.
pub const PROMISE_YEARS: i32 = 5;
pub const BROKEN_YEARS: i32 = 5;

/// The share of a law's one-off push on the mood that is undone when it is repealed.
pub const REPEAL: f64 = 0.5;

pub const PROPOSE_COST: f64 = 40.0;
pub const PUSH_COST: f64 = 60.0;
/// What a year's push adds to a bill's progress.
pub const PUSH: f64 = 0.25;
/// The share of a law's effects that is felt again every year it stands.
pub const STANDING: f64 = 0.1;
/// Clout (`Sim::clout`): the weight of what a class holds, of what it has above bread, and of
/// its numbers acting together; and the share of property and means it brings unorganised.
pub const CLOUT_PROPERTY: f64 = 1.0;
pub const CLOUT_MEANS: f64 = 0.5;
pub const CLOUT_NUMBERS: f64 = 1.5;
pub const CLOUT_ORG: f64 = 0.25;
/// A class with less clout than this is marginal: its stance on a bill is not counted.
pub const MARGINAL: f64 = 0.05;
/// What a bill moves in a year when every class with clout is wholly for it.
pub const BACKING: f64 = 0.3;

const SOURCE: &str = include_str!("../data/laws.txt");

pub fn laws() -> &'static [Law] {
    static D: OnceLock<Vec<Law>> = OnceLock::new();
    D.get_or_init(|| {
        let mut out: Vec<Law> = vec![];
        for line in SOURCE.lines() {
            let line = line.trim();
            if line.is_empty() || line.starts_with('#') {
                continue;
            }
            if line.starts_with('[') {
                out.push(Law { id: line.trim_matches(|c| c == '[' || c == ']').into(), modes: vec![], label: String::new(), kind: "reform".into(), group: String::new(), stance: [0.0; 3], creeds: vec![], effects: vec![], binds: vec![], owns: vec![], trade: None, crafts: 0, border: None, press: None, faith: None, land: None, bank: None, limited: false, chartered: false, trusts: None, local: None, halls: 0, bars: vec![], opens: vec![], crown: vec![], tools: 0.0, text: String::new(), done: String::new() });
                continue;
            }
            let (k, v) = line.split_once('=').expect("laws.txt: bad line");
            let (k, v) = (k.trim(), v.trim());
            let d = out.last_mut().expect("laws.txt: key before [id]");
            match k {
                "mode" => {
                    d.modes = v
                        .split_whitespace()
                        .map(|m| match m {
                            "tributary" => Mode::Tributary,
                            "capitalist" => Mode::Capitalist,
                            "communal" => Mode::Communal,
                            "directorate" => Mode::Directorate,
                            _ => Mode::Collapsed,
                        })
                        .collect()
                }
                "label" => d.label = v.into(),
                "kind" => d.kind = v.into(),
                "group" => d.group = v.into(),
                "stance" => {
                    let p: Vec<f64> = v.split_whitespace().map(|x| x.parse().expect("laws.txt: stance")).collect();
                    assert!(p.len() == 3, "laws.txt: stance needs three numbers");
                    d.stance = [p[0], p[1], p[2]];
                }
                "creeds" => {
                    // `creeds = levellers 0.9, ledger 0.2`: by key (item 338); a creed not named stands at 0
                    let mut st = vec![0.0; crate::causes::creeds().len()];
                    for part in v.split(',') {
                        let p: Vec<&str> = part.split_whitespace().collect();
                        assert!(p.len() == 2, "laws.txt: creeds takes `key stance` pairs, not `{part}`");
                        let k = crate::causes::creed_key(p[0]).unwrap_or_else(|| panic!("laws.txt: no creed `{}`", p[0]));
                        st[k] = p[1].parse().expect("laws.txt: creed stance");
                    }
                    d.creeds = st;
                }
                "effects" => d.effects = effects(v),
                "bind" => {
                    // `bind = Wage pressure max 0.5`: the lever's name, floor or ceiling, the setting
                    let p: Vec<&str> = v.split_whitespace().collect();
                    assert!(p.len() >= 3, "laws.txt: bind needs a lever, max or min, and a number");
                    let max = match p[p.len() - 2] {
                        "max" => true,
                        "min" => false,
                        other => panic!("laws.txt: bind needs max or min, not `{other}`"),
                    };
                    d.binds.push(Bind { lever: p[..p.len() - 2].join(" "), max, value: p[p.len() - 1].parse().expect("laws.txt: bind number") });
                }
                "owns" => {
                    let p: Vec<&str> = v.split_whitespace().collect();
                    assert!(p.len() == 2, "laws.txt: owns needs an owner and +, - or cheap");
                    let k = crate::owners::key(p[0]).unwrap_or_else(|| panic!("laws.txt: no owner `{}`", p[0]));
                    let o = match p[1] {
                        "+" => crate::owners::Own::May,
                        "-" => crate::owners::Own::MayNot,
                        "cheap" => crate::owners::Own::Cheap,
                        "builds" => crate::owners::Own::Builds,
                        other => panic!("laws.txt: owns takes +, -, cheap or builds, not `{other}`"),
                    };
                    d.owns.push((k, o));
                }
                "crafts" => {
                    d.crafts = match v {
                        "free" => 1,
                        "bound" => -1,
                        other => panic!("laws.txt: crafts takes free or bound, not `{other}`"),
                    };
                }
                "border" => {
                    d.border = Some(match v {
                        "free" => 0,
                        "papers" => 1,
                        "closed" => 2,
                        "residence" => 3,
                        other => panic!("laws.txt: border takes free, papers, closed or residence, not `{other}`"),
                    });
                }
                "press" => {
                    d.press = Some(match v {
                        "licensed" => 0,
                        "free" => 1,
                        "state" => 2,
                        other => panic!("laws.txt: press takes licensed, free or state, not `{other}`"),
                    });
                }
                "faith" => {
                    d.faith = Some(match v {
                        "established" => 0,
                        "tolerated" => 1,
                        "separated" => 2,
                        other => panic!("laws.txt: faith takes established, tolerated or separated, not `{other}`"),
                    });
                }
                "land" => {
                    d.land = Some(match v {
                        "estates" => 0,
                        "tax" => 1,
                        "nation" => 2,
                        other => panic!("laws.txt: land takes estates, tax or nation, not `{other}`"),
                    });
                }
                "bank" => {
                    d.bank = Some(match v {
                        "free" => 0,
                        "chartered" => 1,
                        "central" => 2,
                        other => panic!("laws.txt: bank takes free, chartered or central, not `{other}`"),
                    });
                }
                "trusts" => {
                    d.trusts = Some(match v {
                        "break" => 0,
                        "compel" => 1,
                        other => panic!("laws.txt: trusts takes break or compel, not `{other}`"),
                    });
                }
                "local" => {
                    d.local = Some(match v {
                        "centre" => 0,
                        "home" => 1,
                        other => panic!("laws.txt: local takes centre or home, not `{other}`"),
                    });
                }
                "company" => {
                    match v {
                        "limited" => d.limited = true,
                        "chartered" => d.chartered = true,
                        other => panic!("laws.txt: company takes limited or chartered, not `{other}`"),
                    }
                }
                "halls" => {
                    d.halls = match v {
                        "legal" => 1,
                        "closed" => -1,
                        other => panic!("laws.txt: halls takes legal or closed, not `{other}`"),
                    };
                }
                "bars" => {
                    for name in v.split(',').map(str::trim).filter(|x| !x.is_empty()) {
                        let g = crate::plant::DEFS.iter().position(|x| x.name.eq_ignore_ascii_case(name)).unwrap_or_else(|| panic!("laws.txt: bars takes building names, not `{name}`"));
                        d.bars.push(g);
                    }
                }
                "opens" | "crown" => {
                    for name in v.split(',').map(str::trim).filter(|x| !x.is_empty()) {
                        let g = crate::plant::DEFS.iter().position(|x| x.name.eq_ignore_ascii_case(name)).unwrap_or_else(|| panic!("laws.txt: {k} takes building names, not `{name}`"));
                        if k == "opens" { d.opens.push(g) } else { d.crown.push(g) }
                    }
                }
                "tools" => d.tools = v.parse().unwrap_or_else(|_| panic!("laws.txt: tools takes a number, not `{v}`")),
                "trade" => {
                    d.trade = Some(match v {
                        "free" => 0,
                        "protect" => 1,
                        "closed" => 2,
                        "mercantile" => 3,
                        other => panic!("laws.txt: trade takes free, protect, closed or mercantile, not `{other}`"),
                    })
                }
                "text" => d.text = v.into(),
                "done" => d.done = v.into(),
                _ => panic!("laws.txt: unknown key {k}"),
            }
        }
        for l in &out {
            assert!(l.modes.contains(&Mode::Collapsed) || !l.creeds.is_empty(), "laws.txt: {} has no creeds", l.id);
            for b in &l.binds {
                assert!(l.modes.iter().any(|m| crate::player::levers(*m).iter().any(|d| d.name == b.lever && b.value >= d.lo && b.value <= d.hi)), "laws.txt: {} binds `{}`, which is no lever of its mode or is out of its range", l.id, b.lever);
            }
        }
        // (a game from before this question was asked is played on without it: its laws keep their
        // places in the file, since saves name them by place, and no order can take them)
        if crate::balance::sheet().tier_law <= 0.0 {
            out.iter_mut().filter(|l| l.local.is_some()).for_each(|l| l.modes.clear());
        }
        out
    })
}

impl Sim {
    /// The weight each side brings against a lever turned, in the capital: (ruling, exploited,
    /// middle). Bills were fought by these until 0.50; they are fought by `clout` now.
    pub fn class_weights(&self) -> [f64; 3] {
        let Some(s) = &self.seat else { return [0.0; 3] };
        let r = &self.regions[s.region];
        let ru = r.ruling().map(|c| r.classes[c].org).unwrap_or(0.3);
        let ex = r.exploited().map(|c| r.classes[c].org * (0.5 + r.classes[c].clarity)).unwrap_or(0.0);
        // The middle counts for what it is: a fifth at its usual size, more where buildings
        // have swollen it (the traders of built-up towns), less where they have thinned it
        // (those on their own account under capital).
        let mid = r
            .by_role(crate::history::Role::Middle)
            .map(|c| {
                let kind = r.classes[c].kind;
                let usual = crate::history::layout_of(r.mode).into_iter().find(|x| x.0 == kind).map(|x| x.1).unwrap_or(r.classes[c].share);
                0.2 * (r.classes[c].share / usual.max(0.01)).clamp(0.25, 2.0)
            })
            .unwrap_or(0.2);
        [ru, ex, mid]
    }

    /// Names of the three sides in the capital, for the page.
    pub fn class_sides(&self) -> [String; 3] {
        let Some(s) = &self.seat else { return [String::new(), String::new(), String::new()] };
        let r = &self.regions[s.region];
        [r.ruling().map(|c| r.classes[c].kind.named()).unwrap_or_else(|| ruler_name(s.mode()).to_string()), r.exploited().map(|c| r.classes[c].kind.named()).unwrap_or_else(|| "the people".into()), "the middle layers".to_string()]
    }

    /// The classes of the realm with their clout (item 305, after Victoria 3's interest
    /// groups), largest first: (class, clout 0..1, clarity, organisation).
    ///
    /// Thesis: Victoria 3 weighs a group's political strength by its wealth, so the rich rule.
    /// Counter: wealth is not what rules. Counted by income, the workers of a grown capitalist
    /// realm outweigh capital six times over, organised or not, and no state has ever been
    /// run on that sum. A class rules because it holds the means of production and the state
    /// that guards them; the many count only when they act together and see who rules them.
    /// Synthesis: three sources, all material, each a share of the realm's whole.
    /// - Property: the share of the realm's plant and land a class holds (`Region::owned`,
    ///   weighed by output). What the realm itself holds is commanded by the order's ruling
    ///   class: the crown's by the lords, the state's by the cadre or by capital, and a
    ///   commune's plan by the delegates who run it.
    /// - Means: the share of what the realm has above bare subsistence. The middle layers count
    ///   by this, as do wages above bread.
    /// - Numbers: a class's share of the people, at its organisation and clarity.
    /// Property and means are spent through organisation; numbers are organisation. Counted
    /// over every region of the realm, not the capital alone.
    pub fn clout(&self) -> Vec<(ClassKind, f64, f64, f64)> {
        self.clout_in(&self.realm())
    }

    /// `clout` over any set of regions: the player's realm, or another ruler's (`law_realm`).
    pub fn clout_in(&self, realm: &[usize]) -> Vec<(ClassKind, f64, f64, f64)> {
        self.clout_weighed(realm, CLOUT_PROPERTY, CLOUT_MEANS)
    }

    /// `clout_in` with its own weights for property and means: a local body rests less on them
    /// than the centre does (`tiers.rs`, item 930).
    pub fn clout_weighed(&self, realm: &[usize], property: f64, means: f64) -> Vec<(ClassKind, f64, f64, f64)> {
        use crate::history::Role;
        let realm = realm.to_vec();
        let out_tot: f64 = realm.iter().map(|&j| self.regions[j].output.max(0.0)).sum::<f64>().max(1e-9);
        let pop_tot: f64 = realm.iter().map(|&j| self.regions[j].pop.max(0.0)).sum::<f64>().max(1e-9);
        let above: f64 = realm.iter().flat_map(|&j| self.regions[j].classes.iter().map(move |c| (j, c))).map(|(j, c)| self.regions[j].pop.max(0.0) * c.share * (c.income - 1.0).max(0.0)).sum::<f64>().max(1e-9);
        // class: property, means, numbers, people, clarity * people, organisation * people
        let mut by: Vec<(ClassKind, [f64; 6])> = vec![];
        let mut add = |k: ClassKind, i: usize, x: f64| match by.iter_mut().find(|b| b.0 == k) {
            Some(b) => b.1[i] += x,
            None => {
                let mut v = [0.0; 6];
                v[i] = x;
                by.push((k, v));
            }
        };
        for &j in &realm {
            let r = &self.regions[j];
            let has = |k: ClassKind| r.classes.iter().any(|c| c.kind == k && c.share > 0.0);
            let ruling = r.ruling().map(|c| r.classes[c].kind);
            let holder = |k: usize| -> Option<ClassKind> {
                match k {
                    crate::owners::CAPITAL if has(ClassKind::Capital) => Some(ClassKind::Capital),
                    crate::owners::LANDED if has(ClassKind::Lords) => Some(ClassKind::Lords),
                    crate::owners::LANDED if has(ClassKind::Landlords) => Some(ClassKind::Landlords),
                    crate::owners::WORKERS => r.by_role(Role::Exploited).map(|c| r.classes[c].kind).or(ruling),
                    _ => ruling,
                }
            };
            let mut own = r.owned();
            // (capital held from abroad gives no class here its weight: `abroad.rs`)
            own[crate::owners::CAPITAL] = (own[crate::owners::CAPITAL] - r.owned_abroad().iter().map(|a| a.1).sum::<f64>()).max(0.0);
            // (item 715: works behind a duty give whoever owns them more weight)
            if let Some(c) = self.customs.get(r.polity).filter(|c| c.exposed != 0 || c.set.iter().any(|s| *s > 0)) {
                let more = r.sheltered_by_owner(&c.set, c.exposed);
                for k in 0..own.len() {
                    own[k] += crate::balance::sheet().customs_clout * more[k];
                }
            }
            for (k, x) in own.iter().enumerate() {
                if let Some(c) = holder(k) {
                    add(c, 0, r.output.max(0.0) / out_tot * x);
                }
            }
            // (those who work where stopping work stops the rest weigh more: hold, item 475)
            let ex = r.exploited().map(|e| r.classes[e].kind);
            let hold = (1.0 + crate::trades::HOLD_CLOUT * crate::trades::tempers(r)[3]).max(0.0);
            for c in &r.classes {
                let n = r.pop.max(0.0) * c.share;
                let held = if Some(c.kind) == ex { hold } else { 1.0 };
                add(c.kind, 1, n * (c.income - 1.0).max(0.0) / above);
                add(c.kind, 2, n / pop_tot * c.org * c.clarity * held);
                add(c.kind, 3, n);
                add(c.kind, 4, n * c.clarity);
                add(c.kind, 5, n * c.org);
            }
        }
        let raw: Vec<(ClassKind, f64, f64, f64)> = by
            .iter()
            .map(|(k, v)| {
                let (cl, org) = (v[4] / v[3].max(1e-9), v[5] / v[3].max(1e-9));
                (*k, (property * v[0] + means * v[1]) * (CLOUT_ORG + org) + CLOUT_NUMBERS * v[2], cl, org)
            })
            .collect();
        let tot: f64 = raw.iter().map(|x| x.1).sum::<f64>().max(1e-9);
        let mut out: Vec<(ClassKind, f64, f64, f64)> = raw.into_iter().map(|x| (x.0, x.1 / tot, x.2, x.3)).collect();
        out.sort_by(|a, b| b.1.partial_cmp(&a.1).unwrap().then((a.0 as u8).cmp(&(b.0 as u8))));
        out
    }

    /// The stance of a class on law `l`, from -1 to +1: its own creed's, as far as it sees who
    /// rules it, and the creed of the order it lives under for the rest. Half is its own at
    /// any clarity: people know their hours are long before they know why.
    pub fn class_stance(&self, kind: ClassKind, clarity: f64, l: usize) -> f64 {
        let mode = self.seat.as_ref().map(|s| s.mode()).unwrap_or(Mode::Collapsed);
        match self.seat.as_ref().map(|s| self.regions[s.region].polity) {
            Some(p) => self.stance_at(p, mode, kind, clarity, l),
            None => stance_in(mode, kind, clarity, l),
        }
    }

    /// How far a bill for law `l` would move in a year without pushing: each class with more
    /// than a twentieth of the clout pulls by its clout and its stance (Victoria 3: a marginal
    /// group's view is not counted).
    pub fn bill_backing(&self, l: usize) -> f64 {
        if laws()[l].creeds.is_empty() {
            return 0.0;
        }
        BACKING * self.clout().iter().filter(|c| c.1 >= MARGINAL).map(|c| c.1 * self.class_stance(c.0, c.2, l) * self.bloc_weight(c.0)).sum::<f64>()
    }

    /// How far the bill on the table moves in a year without pushing: a repeal is backed by
    /// whoever was against the law, and resisted by whoever was for it.
    fn table_backing(&self, b: &Bill) -> f64 {
        let x = self.bill_backing(b.law);
        if b.repeal { -x } else { x }
    }

    /// Laws open to the seat's mode: (index, enacted).
    pub fn open_laws(&self) -> Vec<(usize, bool)> {
        let Some(s) = &self.seat else { return vec![] };
        let mode = s.mode();
        laws().iter().enumerate().filter(|(_, l)| l.modes.contains(&mode)).map(|(i, _)| (i, s.enacted.contains(&i))).collect()
    }

    /// The law in force that answers the same question as law `l`, if one does.
    pub fn rival_in_force(&self, l: usize) -> Option<usize> {
        let g = &laws()[l].group;
        if g.is_empty() {
            return None;
        }
        self.seat.as_ref()?.enacted.iter().copied().find(|&x| x != l && &laws()[x].group == g)
    }

    /// Has realm `p` the forces of production law `l` needs (`Law::tools`)? Victoria 3 opens laws
    /// by technology; here, as the production methods (`plant::method_open`), by tools a head.
    pub fn law_open(&self, p: usize, l: usize) -> bool {
        let need = laws()[l].tools;
        need <= 0.0 || self.tools_a_head(p) >= need
    }

    /// The player's realm, for `law_open`.
    pub fn law_open_here(&self, l: usize) -> bool {
        self.seat.as_ref().map_or(true, |s| self.law_open(self.regions[s.region].polity, l))
    }

    pub fn propose(&mut self, l: usize, year: i32) -> bool {
        let ok = self.open_laws().iter().any(|&(i, done)| i == l && !done) && self.law_open_here(l);
        let Some(s) = self.seat.as_mut() else { return false };
        if !ok || s.bill.is_some() || s.funds() < PROPOSE_COST {
            return false;
        }
        s.spend(crate::player::B_POLITICS, PROPOSE_COST);
        s.bill = Some(Bill { law: l, since: year, progress: 0.0, backing: 0.0, pushed: false, push_left: 0, repeal: false });
        let i = s.region;
        let text = format!("Year {}: {} put {} before {}.", year, cap(ruler_name(s.mode())), laws()[l].named(), self.regions[i].name);
        self.event(year, Some(i), EventKind::Decision, text, vec![]);
        true
    }

    /// Put the repeal of a law in force on the table. It is a bill like any other, and the
    /// classes line up the other way round.
    pub fn propose_repeal(&mut self, l: usize, year: i32) -> bool {
        let Some(s) = self.seat.as_mut() else { return false };
        if !s.enacted.contains(&l) || s.bill.is_some() || s.funds() < PROPOSE_COST {
            return false;
        }
        s.spend(crate::player::B_POLITICS, PROPOSE_COST);
        s.bill = Some(Bill { law: l, since: year, progress: 0.0, backing: 0.0, pushed: false, push_left: 0, repeal: true });
        let i = s.region;
        let text = format!("Year {}: {} moved to repeal {} at {}.", year, cap(ruler_name(s.mode())), laws()[l].named(), self.regions[i].name);
        self.event(year, Some(i), EventKind::Decision, text, vec![]);
        true
    }

    /// Spend to push the bill for the next twelve months.
    pub fn push_bill(&mut self) -> bool {
        let Some(s) = self.seat.as_mut() else { return false };
        let funds = s.funds();
        match s.bill.as_mut() {
            Some(b) if !b.pushed && funds >= PUSH_COST => {
                b.pushed = true;
                b.push_left = crate::goods::MONTHS as u8;
                s.spend(crate::player::B_POLITICS, PUSH_COST);
                true
            }
            _ => false,
        }
    }

    pub fn withdraw_bill(&mut self, year: i32) -> bool {
        let Some(s) = self.seat.as_mut() else { return false };
        let Some(b) = s.bill.take() else { return false };
        let i = s.region;
let text = format!("Year {}: {} was withdrawn at {}.", year, bill_words(&laws()[b.law], b.repeal), self.regions[i].name);
        self.event(year, Some(i), EventKind::Decision, text, vec![]);
        true
    }

    /// A law is not an event. Each year it stands, a tenth of what it did when it passed is
    /// done again to the things that have a level of their own to return to: the mood, how
    /// organised and how clear each side is, the wage share, the tribute. What a law built
    /// or broke once (tools, land, militias, unions) is not built or broken again.
    pub(crate) fn standing_laws(&mut self) {
        let Some(s) = &self.seat else { return };
        if s.over || s.enacted.is_empty() {
            return;
        }
        let (_, bench) = standing_parts(&s.enacted, &s.decreed);
        // (what was inherited echoes on material things only, as it did abroad; and under the
        // hidden training wheels what she found on the books bears on her as fully as history
        // would only as her exposure rises, item 43.0's rule)
        let k = self.exposure();
        let by_law: Vec<(usize, Vec<Effect>)> = s
            .enacted
            .iter()
            .map(|&l| {
                if s.inherited.contains(&l) {
                    (l, standing_parts(&[l], &[]).0.into_iter().filter(material).map(|e| Effect { var: e.var, delta: e.delta * k }).collect())
                } else {
                    (l, standing_parts(&[l], &s.decreed).0)
                }
            })
            .collect();
        let p = self.player_polity().unwrap_or(0);
        let fits = self.fits(p, &by_law);
        for j in self.realm() {
            let part = self.standing_obeyed(j, &by_law, &fits);
            self.chunk_apply(j, None, &part);
            if bench != 0.0 && self.ruled(j) {
                self.regions[j].tools *= 1.0 + bench;
            }
        }
        self.schools_by_law();
    }

    /// A schooling law in force (an effect `school`) keeps a school in every district: one is
    /// begun wherever the realm has none and none is rising, as soon as the builders have room
    /// (see `work_blocked`), and paid month by month from the treasury like any work. Called
    /// when the law passes and each year it stands, so a province that joins the realm gets
    /// its school too. This is what the law does: nothing is pushed on anyone's mood.
    pub(crate) fn schools_by_law(&mut self) {
        let Some(s) = &self.seat else { return };
        if s.over || !s.enacted.iter().any(|&l| laws()[l].effects.iter().any(|e| e.var == "school")) {
            return;
        }
        for j in self.realm() {
            let r = &self.regions[j];
            if self.ruled(j) && !r.works.iter().any(|w| w.kind == crate::works::SCHOOL) && self.work_blocked(crate::works::SCHOOL, j).is_none() {
                self.start_school(j);
            }
        }
    }

    /// Put a law in force: what its passing does is done across the realm, and from now on it
    /// binds the levers. `decree`: it did not come by a bill but by the ruler's word.
    pub(crate) fn enact_law(&mut self, l: usize, year: i32, decree: bool) {
        let Some(s) = &self.seat else { return };
        if s.enacted.contains(&l) {
            return;
        }
        // one law to a question: the law this one answers goes off the books first
        if let Some(old) = self.rival_in_force(l) {
            self.strike_law(old, year);
        }
        // (a new trade law starts with the full duty on every good: item 715)
        if let Some(s) = self.seat.as_mut().filter(|_| laws()[l].trade.is_some()) {
            s.customs = [None; crate::goods::N];
        }
        let Some(s) = &self.seat else { return };
        let i = s.region;
        let law = &laws()[l];
        for j in self.realm() {
            for (var, kind, why) in [("militia", InstKind::Militia, "under the new law"), ("union", InstKind::Union, "under the new law")] {
                if law.effects.iter().any(|e| e.var == var && e.delta > 0.0) && !self.regions[j].has(kind) {
                    self.found_public(j, kind, year, why.into());
                }
            }
            // (what falls on the ruled is obeyed as far as the law's compliance there: slice 3)
            let fx = self.obeyed(j, l, &law.effects);
            self.chunk_apply(j, None, &fx);
        }
        self.schools_by_law();
        let text = format!("Year {}: {}{}", year, law.done.replace("{region}", &self.regions[i].name), if decree { " It came by decree, without a bill." } else { "" });
        self.event(year, Some(i), EventKind::Decision, text, vec![]);
        let s = self.seat.as_mut().unwrap();
        s.enacted.push(l);
        if decree {
            s.decreed.push(l);
        }
        // a law carried against resistance is to the rulers' credit; a decree signed in a war is not
        if !decree {
            if let Some(r) = s.reigns.last_mut() {
                r.laws += 1;
            }
        }
        // a bill for the same law has nothing left to do
        if s.bill.as_ref().map(|b| b.law == l && !b.repeal).unwrap_or(false) {
            s.bill = None;
        }
    }

    /// Take a law off the books: its hold on the levers ends with it, the yearly echo stops,
    /// and half of what its passing did to the mood and to each side is undone. What it built
    /// or broke stays built or broken.
    pub(crate) fn strike_law(&mut self, l: usize, year: i32) {
        let Some(s) = &self.seat else { return };
        if !s.enacted.contains(&l) {
            return;
        }
        let i = s.region;
        let law = &laws()[l];
        // (an inherited law's passing never pushed the mood here: only its material part is undone)
        let theirs = s.inherited.contains(&l);
        let back: Vec<Effect> = law
            .effects
            .iter()
            .filter(|e| {
                matches!(
                    e.var.as_str(),
                    "unrest"
                        | "ex.org"
                        | "ex.clarity"
                        | "ruling.org"
                        | "cadre.org"
                        | "w"
                        | "tribute"
                        | "info"
                        | "hunger"
                ) && (!theirs || material(e))
            })
            .map(|e| Effect {
                var: e.var.clone(),
                delta: -e.delta * REPEAL,
            })
            .collect();
        for j in self.realm() {
            self.chunk_apply(j, None, &back);
        }
        let text = format!("Year {}: {} was repealed at {}.", year, cap(&law.named()), self.regions[i].name);
        self.event(year, Some(i), EventKind::Decision, text, vec![]);
        let s = self.seat.as_mut().unwrap();
        s.enacted.retain(|&x| x != l);
        s.decreed.retain(|&x| x != l);
        s.inherited.retain(|&x| x != l);
        if s.bill.as_ref().map(|b| b.law == l && b.repeal).unwrap_or(false) {
            s.bill = None;
        }
    }

    /// Whether a bill on the table would strike law `l` from the books: its repeal, or a rival
    /// that answers the same question.
    pub fn threatens(&self, l: usize) -> bool {
        let Some(s) = &self.seat else { return false };
        let Some(b) = &s.bill else { return false };
        s.enacted.contains(&l) && ((b.repeal && b.law == l) || (!b.repeal && b.law != l && !laws()[l].group.is_empty() && laws()[b.law].group == laws()[l].group))
    }

    /// What the classes' movements pull a bill by in a year: those that want its law push it,
    /// those keeping a law it would strike resist. Capped either way.
    pub fn leagues_on(&self, b: &Bill) -> f64 {
        let Some(s) = &self.seat else { return 0.0 };
        let mut x = 0.0;
        for g in &s.leagues {
            if !g.keep && g.law == b.law && !b.repeal {
                x += LEAGUE_PULL * g.strength;
            }
            if g.keep && self.threatens(g.law) {
                x -= LEAGUE_PULL * g.strength;
            }
        }
        x.clamp(-LEAGUE_CAP, LEAGUE_CAP)
    }

    /// What the movements would pull a bill for law `l` by, were it tabled now (for the page).
    pub fn leagues_for(&self, l: usize) -> f64 {
        let Some(s) = &self.seat else { return 0.0 };
        (s.leagues.iter().filter(|g| !g.keep && g.law == l).map(|g| LEAGUE_PULL * g.strength).sum::<f64>()).min(LEAGUE_CAP)
    }

    /// A month of the classes' movements over laws: each class with clout and organisation
    /// presses for the one law its creed wants most and is not law, and closes ranks behind
    /// each law it backs that the table threatens. A league grows while its reason stands,
    /// and fades when the law is won, lost, or no longer wanted.
    pub(crate) fn leagues_month(&mut self, year: i32) {
        self.approval_month(year);
        let Some(s) = self.seat.as_ref().filter(|s| !s.over) else { return };
        let (mode, enacted) = (s.mode(), s.enacted.clone());
        let cl = self.clout();
        let open: Vec<usize> = self.open_laws().into_iter().map(|x| x.0).filter(|&l| self.law_open_here(l)).collect();
        // laws a movement from below already presses for: not doubled
        let from_below: Vec<usize> = crate::causes::KINDS.iter().filter_map(|&k| crate::causes::law_wanted(k, mode)).collect();
        // what each class wants now: (class, law, keep, its pull per month)
        let mut want: Vec<(ClassKind, usize, bool, f64)> = vec![];
        for c in cl.iter().filter(|c| c.1 >= MARGINAL && c.3 >= LEAGUE_ORG) {
            let grow = c.1 * c.3 * 0.25;
            let best = open
                .iter()
                .copied()
                .filter(|l| !enacted.contains(l) && !from_below.contains(l))
                .map(|l| (l, self.class_stance(c.0, c.2, l)))
                .filter(|x| x.1 >= LEAGUE_PRESS)
                .max_by(|a, b| a.1.partial_cmp(&b.1).unwrap().then(b.0.cmp(&a.0)));
            if let Some((l, _)) = best {
                want.push((c.0, l, false, grow));
            }
            for &l in &enacted {
                if self.threatens(l) && self.class_stance(c.0, c.2, l) >= LEAGUE_KEEP {
                    want.push((c.0, l, true, grow * 2.0));
                }
            }
        }
        let i = self.seat.as_ref().unwrap().region;
        let mut news: Vec<String> = vec![];
        let s = self.seat.as_mut().unwrap();
        for g in s.leagues.iter_mut() {
            match want.iter().find(|w| w.0 == g.class && w.1 == g.law && w.2 == g.keep) {
                Some(w) => g.strength = (g.strength + w.3).min(1.0),
                None => g.strength -= 0.1,
            }
        }
        for w in &want {
            if !s.leagues.iter().any(|g| g.class == w.0 && g.law == w.1 && g.keep == w.2) {
                s.leagues.push(League { law: w.1, keep: w.2, class: w.0, strength: w.3, since: year, shown: false });
            }
        }
        s.leagues.retain(|g| g.strength > 0.0);
        for g in s.leagues.iter_mut().filter(|g| !g.shown && g.strength >= LEAGUE_SHOWN) {
            g.shown = true;
            news.push(if g.keep {
                format!("{} closed ranks to keep {}, which the bill on the table would strike.", cap(&g.class.named()), laws()[g.law].named())
            } else {
                format!("{} formed a league to see {} made law.", cap(&g.class.named()), laws()[g.law].named())
            });
        }
        for t in news {
            self.event(year, Some(i), EventKind::Organisation, format!("Year {year}: {t}"), vec![]);
        }
    }

    /// The classes that govern: the order's ruling class in the capital, and those taken in.
    /// The governing classes: the ruling class, the order's founding partner, then the classes
    /// taken in (`Seat::bloc`).
    pub fn bloc_classes(&self) -> Vec<ClassKind> {
        let Some(s) = &self.seat else { return vec![] };
        let r = &self.regions[s.region];
        let mut v: Vec<ClassKind> = r.ruling().map(|c| r.classes[c].kind).into_iter().collect();
        v.extend(founding(s.mode()));
        for &k in &s.bloc {
            if !v.contains(&k) {
                v.push(k);
            }
        }
        v
    }

    /// How much more a class's stance weighs on a bill: half again for a class taken into the
    /// bloc. The ruling class is the baseline every bill was weighed against before the bloc.
    pub fn bloc_weight(&self, k: ClassKind) -> f64 {
        if self.seat.as_ref().map(|s| s.bloc.contains(&k)).unwrap_or(false) { BLOC_WEIGHT } else { 1.0 }
    }

    /// Legitimacy (Victoria 3): the share of the realm's clout that governs.
    pub fn legitimacy(&self) -> f64 {
        let b = self.bloc_classes();
        self.clout().iter().filter(|c| b.contains(&c.0)).map(|c| c.1).sum::<f64>().min(1.0)
    }

    /// How far a year's push carries a bill: in full while the bloc holds half the clout or
    /// more, less below it (a government of a few cannot force much through).
    pub fn push_reach(&self) -> f64 {
        (0.5 + self.legitimacy()).min(1.0)
    }

    /// How a class stands toward the realm, -1 to +1 (Victoria 3's approval), from material
    /// things and what was done to it: the laws in force, read through its creed (half); the
    /// share of it below subsistence; a movement of its own left without a bill; a promise
    /// broken; a seat in the bloc. Each part is listed for the page.
    pub fn approval(&self, kind: ClassKind) -> (f64, Vec<(&'static str, f64)>) {
        let Some(s) = &self.seat else { return (0.0, vec![]) };
        let cl = self.clout();
        let clarity = cl.iter().find(|c| c.0 == kind).map(|c| c.2).unwrap_or(0.5);
        let mut parts: Vec<(&'static str, f64)> = vec![];
        if !s.enacted.is_empty() {
            let m = s.enacted.iter().map(|&l| self.class_stance(kind, clarity, l)).sum::<f64>() / s.enacted.len() as f64;
            parts.push(("the laws in force", 0.5 * m));
        }
        let (mut n, mut short) = (0.0, 0.0);
        for j in self.realm() {
            let r = &self.regions[j];
            for c in r.classes.iter().filter(|c| c.kind == kind) {
                n += r.pop * c.share;
                short += r.pop * c.share * c.below(1.0);
            }
        }
        if n > 0.0 && short > 0.0 {
            parts.push(("going short of bread", -0.6 * short / n));
        }
        let waiting = s.leagues.iter().filter(|g| g.class == kind && !g.keep && s.bill.as_ref().map(|b| b.law != g.law).unwrap_or(true)).map(|g| g.strength).fold(0.0, f64::max);
        if waiting > 0.0 {
            parts.push(("its movement has no bill", -0.25 * waiting));
        }
        if s.broken.iter().any(|b| b.0 == kind) {
            parts.push(("a promise broken", -0.3));
        }
        // (item 304: owners remember the works the realm bought out of their hands, and the
        // more so when it paid them half what their books said)
        let last = s.line.last().map(|p| p.0).unwrap_or(0).max(s.taken_from.iter().map(|t| t.1).max().unwrap_or(0));
        let taken: f64 = s.taken_from.iter().filter(|t| last - t.1 < crate::owners::REMEMBER && crate::owners::holder(s.mode(), t.0) == Some(kind)).map(|t| if t.2 { crate::owners::BOUGHT_CHEAP } else { crate::owners::BOUGHT_OUT }).sum();
        if taken > 0.0 {
            parts.push(("its works bought out", -taken.min(0.5)));
        }
        // (item 716: an agreement is judged as a bill is, by those whose trades it opened and by
        // those who buy what comes in)
        if let Some(c) = self.player_polity().and_then(|p| self.customs.get(p)).filter(|c| c.exposed != 0) {
            match (0..crate::owners::N_OWNERS).find(|&k| crate::owners::holder(s.mode(), k) == Some(kind)) {
                Some(k) if c.rivalled[k] > 0.0 => parts.push(("its trades opened by an agreement", -crate::balance::sheet().accord_anger * c.rivalled[k])),
                Some(_) => {}
                None => {
                    let x = crate::accords::of_basket(c.exposed);
                    if x > 0.0 {
                        parts.push(("cheaper goods by an agreement", crate::balance::sheet().accord_cheer * x));
                    }
                }
            }
        }
        if self.bloc_classes().contains(&kind) {
            parts.push(("a seat in the bloc", 0.2));
        }
        parts.extend(self.doctrine_approval(kind, last));
        (parts.iter().map(|p| p.1).sum::<f64>().clamp(-1.0, 1.0), parts)
    }

    /// Take a class into the bloc, or let it go. Once every `BLOC_WAIT` years; the ruling
    /// class is always in. 1 if done.
    pub fn set_bloc(&mut self, kind: ClassKind, on: bool, year: i32) -> bool {
        let born: Vec<ClassKind> = self.bloc_classes().into_iter().filter(|k| !self.seat.as_ref().map(|s| s.bloc.contains(k)).unwrap_or(false)).collect();
        // (a marginal class cannot govern, as in Victoria 3)
        let present = self.clout().iter().any(|c| c.0 == kind && c.1 >= MARGINAL);
        let Some(s) = self.seat.as_mut() else { return false };
        if s.over || born.contains(&kind) || year - s.bloc_since < BLOC_WAIT || s.bloc.contains(&kind) == on || (on && (s.bloc.len() >= BLOC_MAX || !present)) {
            return false;
        }
        if on { s.bloc.push(kind) } else { s.bloc.retain(|&k| k != kind) }
        s.bloc_since = year;
        let i = s.region;
        let text = if on { format!("Year {year}: {} joined the governing bloc.", cap(&kind.named())) } else { format!("Year {year}: {} let {} go from the governing bloc.", cap(ruler_name(self.regions[i].mode)), kind.named()) };
        self.event(year, Some(i), EventKind::Decision, text, vec![]);
        true
    }

    /// Promise a law to the causes that want it (item 245, after Crusader Kings 3's promises):
    /// they wait as if it were on the table, for `PROMISE_YEARS`. Free, one promise to a law,
    /// and none to a class that holds a broken one against the realm. 1 if done.
    pub fn promise_law(&mut self, l: usize, year: i32) -> bool {
        let Some(s) = &self.seat else { return false };
        let mode = s.mode();
        let wanted = self.causes.iter().any(|c| self.ruled(c.region) && crate::causes::law_wanted(c.kind, self.regions[c.region].mode) == Some(l));
        let classes: Vec<ClassKind> = self.causes.iter().filter(|c| self.ruled(c.region) && crate::causes::law_wanted(c.kind, mode) == Some(l)).map(|c| c.class).collect();
        if s.over || !wanted || s.enacted.contains(&l) || s.promised.iter().any(|p| p.0 == l) || s.broken.iter().any(|b| classes.contains(&b.0)) {
            return false;
        }
        let i = s.region;
        self.seat.as_mut().unwrap().promised.push((l, year + PROMISE_YEARS));
        self.event(year, Some(i), EventKind::Decision, format!("Year {year}: {} promised {} within {} years.", cap(ruler_name(mode)), laws()[l].named(), PROMISE_YEARS), vec![]);
        true
    }

    /// A year of the bloc and of promises: a promise falls due (kept if the law stands or is on
    /// the table; broken otherwise, and its causes come back stronger and better organised), a
    /// broken promise is forgotten in time.
    pub(crate) fn promises_year(&mut self, year: i32) {
        let Some(s) = self.seat.as_mut().filter(|s| !s.over) else { return };
        s.broken.retain(|b| b.1 > year);
        let due: Vec<usize> = s.promised.iter().filter(|p| p.1 <= year).map(|p| p.0).collect();
        let i = s.region;
        for l in due {
            let s = self.seat.as_mut().unwrap();
            let tabled = s.bill.as_ref().map(|b| b.law == l && !b.repeal).unwrap_or(false);
            if tabled {
                continue;
            }
            s.promised.retain(|p| p.0 != l);
            if s.enacted.contains(&l) {
                continue;
            }
            let mut classes: Vec<ClassKind> = vec![];
            for k in 0..self.causes.len() {
                let c = &self.causes[k];
                if !self.ruled(c.region) || crate::causes::law_wanted(c.kind, self.regions[c.region].mode) != Some(l) {
                    continue;
                }
                let (j, class) = (c.region, c.class);
                self.causes[k].strength = (self.causes[k].strength + 0.15).min(1.0);
                if let Some(e) = self.regions[j].class(class) {
                    self.regions[j].classes[e].org = (self.regions[j].classes[e].org + 0.03).min(0.99);
                }
                if !classes.contains(&class) {
                    classes.push(class);
                }
            }
            let s = self.seat.as_mut().unwrap();
            for c in &classes {
                s.broken.retain(|b| b.0 != *c);
                s.broken.push((*c, year + BROKEN_YEARS));
            }
            self.event(year, Some(i), EventKind::Organisation, format!("Year {year}: {} was promised and never put on the table.{}", cap(&laws()[l].named()), if classes.is_empty() { "" } else { " Those who waited for it are organising to win it themselves." }), vec![]);
        }
    }

    /// A month of approval: a class outside the bloc that disapproves organises faster (anger
    /// is organised, not felt: rule 289), and an ally that disapproves enough leaves the bloc.
    pub(crate) fn approval_month(&mut self, year: i32) {
        let Some(s) = self.seat.as_ref().filter(|s| !s.over) else { return };
        let i = s.region;
        let bloc = self.bloc_classes();
        let allies = s.bloc.clone();
        let cl = self.clout();
        let kinds: Vec<ClassKind> = cl.iter().map(|c| c.0).collect();
        // the allies put their organisation behind the state
        // (in proportion to the root of the clout brought: a second ally adds less than the first)
        let brought: f64 = cl.iter().filter(|c| allies.contains(&c.0)).map(|c| c.1).sum::<f64>().sqrt();
        if brought > 0.0 {
            for j in self.realm() {
                let r = &mut self.regions[j];
                if let Some(c) = r.ruling() {
                    r.classes[c].org = (r.classes[c].org + BLOC_GRIP * brought).min(0.99);
                }
                // a middle class in the bloc tells the rulers' story to the ruled
                if allies.iter().any(|&k| crate::history::role(k) == crate::history::Role::Middle) {
                    for c in r.classes.iter_mut().filter(|c| matches!(crate::history::role(c.kind), crate::history::Role::Exploited | crate::history::Role::Unwaged)) {
                        c.clarity = (c.clarity * (1.0 - BLOC_VOICE)).max(0.01);
                    }
                }
                // and the allies' own organisation is taken into the state's
                for &k in &allies {
                    if let Some(e) = r.class(k).filter(|&e| Some(e) != r.ruling()) {
                        let c = &mut r.classes[e];
                        c.org = (c.org * (1.0 - BLOC_TAME)).max(0.01);
                    }
                }
            }
        }
        for k in kinds {
            let a = self.approval(k).0;
            if !bloc.contains(&k) && a < 0.0 {
                for j in self.realm() {
                    if let Some(e) = self.regions[j].class(k) {
                        let c = &mut self.regions[j].classes[e];
                        c.org = (c.org + ANGER_ORG * -a).min(0.99);
                    }
                }
            }
            if allies.contains(&k) && a <= BLOC_LEAVES {
                for j in self.realm() {
                    let r = &mut self.regions[j];
                    if let Some(c) = r.ruling() {
                        r.classes[c].org = (r.classes[c].org - WALKOUT_GRIP).max(0.01);
                    }
                }
                let s = self.seat.as_mut().unwrap();
                s.bloc.retain(|&x| x != k);
                s.bloc_since = year;
                self.event(year, Some(i), EventKind::Organisation, format!("Year {year}: {} walked out of the governing bloc. The realm is ruled against their interest, and they no longer back the government.", cap(&k.named())), vec![]);
            }
        }
    }

    /// (842) What moves the bill on the table in a year, as `step_bill` reckons it this month:
    /// (the sides, causes and leagues together; what a paid push adds while it lasts). The
    /// page's forecast and the pin read this, so neither promises what the step will not do.
    pub fn bill_pace(&self) -> Option<(f64, f64)> {
        let bill = self.seat.as_ref().filter(|s| !s.over).and_then(|s| s.bill.as_ref())?;
        let behind = self.causes_behind(bill.law) * if bill.repeal { -1.0 } else { 1.0 };
        Some((self.table_backing(bill) + behind + self.leagues_on(bill), PUSH * self.push_reach()))
    }

    /// One month of the fight over the bill: a twelfth of what the classes and the ruler's
    /// push move it in a year. It passes, or is thrown out, in the month it gets there.
    pub(crate) fn step_bill(&mut self, year: i32) {
        let Some(bill) = self.seat.as_ref().filter(|s| !s.over).and_then(|s| s.bill.clone()) else { return };
        let part = 1.0 / crate::goods::MONTHS as f64;
        let law = &laws()[bill.law];
        // (a cause that wants this law pushes it; one that wanted the law now up for repeal resists)
        let behind = self.causes_behind(bill.law) * if bill.repeal { -1.0 } else { 1.0 };
        let backing = self.table_backing(&bill) + behind + self.leagues_on(&bill);
        let moved = backing + if bill.pushed { PUSH * self.push_reach() } else { 0.0 };
        // (a programme that eases bills: what moves forward moves faster, item 821)
        let moved = if moved > 0.0 && self.eased(crate::programme::Ease::Bills) { moved * crate::balance::sheet().prog_bills } else { moved };
        let progress = bill.progress + part * moved;
        let i = self.seat.as_ref().unwrap().region;
        // a repeal turns every side round; the rulers and the ruled react by their own stance
        let turn = if bill.repeal { -1.0 } else { 1.0 };
        let cl = self.clout();
        let r0 = &self.regions[i];
        let side = |c: Option<usize>| c.map(|c| r0.classes[c].kind).and_then(|k| cl.iter().find(|x| x.0 == k)).map(|x| self.class_stance(x.0, x.2, bill.law) * turn).unwrap_or(0.0);
        let stance = [side(r0.ruling()), side(r0.exploited())];
        // who sank it: the class that pulled hardest against it
        let sank = cl.iter().filter(|c| c.1 >= MARGINAL).map(|c| (c.0, c.1 * self.class_stance(c.0, c.2, bill.law) * turn)).min_by(|a, b| a.1.partial_cmp(&b.1).unwrap()).map(|c| c.0.named());
        // the fight itself: whoever is against it reacts while it is on the table
        for j in self.realm() {
            let r = &mut self.regions[j];
            if stance[1] < 0.0 {
                r.sway(-0.025 * part * stance[1]);
                if let Some(e) = r.exploited() {
                    r.classes[e].clarity = (r.classes[e].clarity - 0.012 * part * stance[1]).min(0.99);
                }
            }
            if stance[0] < 0.0 {
                if let Some(c) = r.ruling() {
                    r.classes[c].org = (r.classes[c].org + 0.012 * part * stance[0]).max(0.01);
                }
            }
        }
        if progress >= 1.0 && bill.repeal {
            self.strike_law(bill.law, year);
            self.seat.as_mut().unwrap().bill = None;
        } else if progress >= 1.0 {
            self.enact_law(bill.law, year, false);
            self.seat.as_mut().unwrap().bill = None;
        } else if progress <= -0.5 {
            let who = sank.unwrap_or_else(|| self.class_sides()[0].clone());
            let text = format!("Year {}: {} was defeated at {}. {} would not have it.", year, bill_words(law, bill.repeal), self.regions[i].name, cap(&who));
            self.event(year, Some(i), EventKind::Decision, text, vec![]);
            self.seat.as_mut().unwrap().bill = None;
        } else if let Some(b) = self.seat.as_mut().unwrap().bill.as_mut() {
            b.progress = progress;
            b.backing = backing;
            if b.pushed {
                b.push_left = b.push_left.saturating_sub(1);
                b.pushed = b.push_left > 0;
            }
        }
    }
}

/// A bill as a sentence opens with it: the law, or its repeal.
fn bill_words(law: &Law, repeal: bool) -> String {
    if repeal { format!("The repeal of {}", law.named()) } else { cap(&law.named()) }
}

impl Law {
    /// The law's name inside a sentence. An act, a charter or a bank takes "the"; a freedom or a
    /// policy does not: "the Central bank", but "Free banking" and "Closed borders".
    pub fn named(&self) -> String {
        let words: Vec<&str> = self.label.split(' ').collect();
        let (first, last) = (words[0], words[words.len() - 1]);
        let the = matches!(first, "Charter" | "Right" | "Peace" | "Law" | "Rotation" | "Thaw")
            || matches!(last, "law" | "act" | "decree" | "bank" | "list" | "plan" | "day" | "week" | "charter" | "tax" | "right" | "church")
            || self.label == "State press";
        if the { format!("the {}", self.label) } else { self.label.clone() }
    }
}

fn cap(s: &str) -> String {
    let mut c = s.chars();
    match c.next() {
        Some(f) => f.to_uppercase().collect::<String>() + c.as_str(),
        None => String::new(),
    }
}

/// The class an order governs with from its founding, beside its ruling class: under the
/// councils the commoners are the councils (the cadre alone holds about 6% of the clout).
/// Like the ruling class it can be neither taken in nor let go, and it brings no grip: it is
/// the order itself, not an ally bought.
pub fn founding(mode: Mode) -> Option<ClassKind> {
    match mode {
        Mode::Communal => Some(ClassKind::Commoners),
        _ => None,
    }
}

/// The stance of a class on law `l` under order `mode` (see `Sim::class_stance`).
pub fn stance_in(mode: Mode, kind: ClassKind, clarity: f64, l: usize) -> f64 {
    // (a law that names no creed: as before 0.58, no stance; a realm's amended creed is
    // `doctrine::stance`, and this is it with no amendments)
    crate::doctrine::stance(mode, kind, clarity, l, None)
}

/// What the laws in force do again each year (`Sim::standing_laws`), for any realm: the
/// effects with a level of their own to return to, a tenth of their passing, and the yearly
/// skill a trade taught at the bench adds.
fn standing_parts(enacted: &[usize], decreed: &[usize]) -> (Vec<Effect>, f64) {
    let mut part: Vec<Effect> = vec![];
    for &l in enacted {
        // Thesis: a law in force keeps working every year. Counter: then a decree signed in a
        // war, which cost no fight in the capital, is the cheapest law there is, and war pays
        // for itself (measured: the wartime strike ban gave capital at war nine more years).
        // Synthesis: a decree holds by the ruler's word alone. It did its work the day it was
        // signed and it binds the levers, but year on year it only teaches and angers: what
        // would go on breaking the ruled or steadying the rulers needs a law carried.
        let decree = decreed.contains(&l);
        for e in &laws()[l].effects {
            let for_rulers = match e.var.as_str() {
                "ex.org" | "ex.clarity" | "unrest" => e.delta < 0.0,
                "ruling.org" | "cadre.org" | "tribute" => e.delta > 0.0,
                "w" => e.delta < 0.0,
                "hunger" => e.delta > 0.0,
                _ => false,
            };
            if decree && for_rulers {
                continue;
            }
            // (bread made dearer or cheaper by a law stays so while it stands: item 288 put the
            // old pushes on unrest there, and a push that worked each year must still)
            if matches!(
                e.var.as_str(),
                "unrest"
                    | "ex.org"
                    | "ex.clarity"
                    | "ruling.org"
                    | "cadre.org"
                    | "w"
                    | "tribute"
                    | "hunger"
            ) {
                part.push(Effect {
                    var: e.var.clone(),
                    delta: e.delta * STANDING,
                });
            }
        }
    }
    // A trade taught at the bench or in the institutes: skill is added every year the law
    // stands, where a school adds it for as long as the school stands. Not for a decree's
    // lack of a fight: teaching is work done, whoever signed for it.
    let bench: f64 = enacted.iter().flat_map(|&l| laws()[l].effects.iter()).filter(|e| e.var == "bench").map(|e| e.delta).sum();
    (part, bench)
}

/// The stance a ruling class must hold on a law before its ruler tables it (item 305 slice 4).
pub const RULER_WANTS: f64 = 0.4;
/// Years a ruler waits after a bill of its own is defeated before it tables another.
pub const BILL_WAIT: i32 = 5;
/// How hard the causes that want a law must press (`causes_behind_in`) before a ruler nobody
/// plays tables it against its own class's wishes: about a chapter on strike.
pub const CONCEDE: f64 = 0.3;

/// (`STRATA_REALM_LAWS=off`, native only: only the player's realm passes laws, as before 0.54)
pub fn realm_laws_on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_REALM_LAWS").map(|x| x != "off").unwrap_or(true))
}

/// Other realms pass laws (item 305 slice 4, with 275; item 291: one set of rules).
///
/// Thesis (Victoria 3): every country has laws and a government that changes them; the AI
/// tables the laws its ruling interest groups want and pushes them through. Counter: until
/// 0.54 only the player's realm had laws, so a cause abroad that wanted one could never be
/// answered, and a seat taken in the middle of history found a realm with no law on its books.
/// Synthesis: a realm nobody plays keeps laws in force and one bill on its table, fought by the
/// same clout and creeds as the player's (`clout_in`, `stance_in`). Its ruler tables the law its
/// ruling class wants most (stance `RULER_WANTS` or more), or the law the causes in its realm
/// press for hardest once they press as hard as a strike (`CONCEDE`), if it would be carried,
/// pays `PROPOSE_COST` and a year's `PUSH_COST` out of its treasury as she does, and pushes it as
/// far as its legitimacy reaches. A law carried does there what it does in hers, and stands
/// there as in hers. A seat taken in such a realm finds its laws in force.
/// Still the player's alone, labelled: the bloc, promises, movements over laws (leagues), a
/// repeal tabled on purpose, schools begun by a schooling law (a realm nobody plays builds its
/// works out of its own fund), and the laws' old direct pushes on the mood (unrest, clarity,
/// organisation). Those are item 288's to rework onto material ground; spread over every realm
/// for three centuries they pinned capital's clarity at 0.99 and broke nine bands of the table,
/// so other realms' laws do only what they do to material things (tools, wages, tribute,
/// militias, unions, skill, capacity) until then (`material`).
impl Sim {
    /// The regions a ruler's laws hold in: its realm under its capital's order.
    pub fn law_realm(&self, p: usize) -> Vec<usize> {
        let mode = self.regions[self.polities[p].capital_region].mode;
        (0..self.regions.len()).filter(|&j| self.regions[j].polity == p && self.regions[j].mode == mode).collect()
    }

    /// Is law `l` in force where region `i` is: in the player's realm by her books, elsewhere by
    /// its ruler's.
    pub fn law_in_force(&self, i: usize, l: usize) -> bool {
        if self.ruled(i) {
            return self.seat.as_ref().map(|s| s.enacted.contains(&l)).unwrap_or(false);
        }
        let p = self.regions[i].polity;
        laws()[l].modes.contains(&self.regions[i].mode) && self.polities.get(p).map(|x| x.purse.enacted.contains(&l)).unwrap_or(false)
    }

    /// How far a bill for law `l` would move in a year in realm `p` without pushing (see `bill_backing`).
    pub fn backing_in(&self, p: usize, l: usize) -> f64 {
        if laws()[l].creeds.is_empty() {
            return 0.0;
        }
        let mode = self.regions[self.polities[p].capital_region].mode;
        BACKING * self.clout_in(&self.law_realm(p)).iter().filter(|c| c.1 >= MARGINAL).map(|c| c.1 * self.stance_at(p, mode, c.0, c.2, l)).sum::<f64>()
    }

    /// How far a year's push carries in realm `p`: by the share of the clout its ruling class
    /// (and the order's founding partner) hold, as in hers (`push_reach`).
    pub fn reach_in(&self, p: usize) -> f64 {
        let cap = self.polities[p].capital_region;
        let r = &self.regions[cap];
        let mut gov: Vec<ClassKind> = r.ruling().map(|c| r.classes[c].kind).into_iter().collect();
        gov.extend(founding(r.mode));
        let legit: f64 = self.clout_in(&self.law_realm(p)).iter().filter(|c| gov.contains(&c.0)).map(|c| c.1).sum::<f64>().min(1.0);
        (0.5 + legit).min(1.0)
    }

    /// Every other ruler's year at law: what its laws in force do again, and whether to table a bill.
    pub(crate) fn realm_laws_year(&mut self, year: i32) {
        if !realm_laws_on() {
            return;
        }
        let me = self.seat.as_ref().filter(|s| !s.over).map(|s| self.regions[s.region].polity);
        for p in 0..self.polities.len() {
            if !self.polities[p].alive || Some(p) == me {
                continue;
            }
            let mode = self.regions[self.polities[p].capital_region].mode;
            // a change of order leaves the old order's laws with nobody to keep them
            {
                let x = &mut self.polities[p].purse;
                x.enacted.retain(|&l| laws()[l].modes.contains(&mode));
                if x.bill.as_ref().map(|b| !laws()[b.law].modes.contains(&mode)).unwrap_or(false) {
                    x.bill = None;
                }
            }
            if mode == Mode::Collapsed {
                continue;
            }
            let realm = self.law_realm(p);
            if !self.polities[p].purse.enacted.is_empty() {
                let (_, bench) = standing_parts(&self.polities[p].purse.enacted, &[]);
                let by_law: Vec<(usize, Vec<Effect>)> = self.polities[p].purse.enacted.iter().map(|&l| (l, standing_parts(&[l], &[]).0.into_iter().filter(material).collect())).collect();
                let fits = self.fits(p, &by_law);
                for &j in &realm {
                    let part = self.standing_obeyed(j, &by_law, &fits);
                    self.chunk_apply(j, None, &part);
                    if bench != 0.0 {
                        self.regions[j].tools *= 1.0 + bench;
                    }
                }
            }
            // a bill being pushed is paid for a year at a time, while the treasury can
            let reserve = crate::rulers::RESERVE_MONTHS * self.polities[p].purse.rate.max(0.0);
            let x = &mut self.polities[p].purse;
            if let Some(b) = x.bill.as_mut() {
                if !b.pushed && x.treasury >= PUSH_COST + reserve {
                    b.pushed = true;
                    b.push_left = crate::goods::MONTHS as u8;
                    x.treasury -= PUSH_COST;
                }
                continue;
            }
            if year < self.polities[p].purse.bill_after || self.polities[p].purse.treasury < PROPOSE_COST + PUSH_COST + reserve {
                continue;
            }
            // the law its ruling class wants most, of those it would carry
            let cap = self.polities[p].capital_region;
            let Some((rk, rc)) = self.regions[cap].ruling().map(|c| (self.regions[cap].classes[c].kind, self.regions[cap].classes[c].clarity)) else { continue };
            let reach = self.reach_in(p);
            let enacted = self.polities[p].purse.enacted.clone();
            let mut best: Option<(f64, usize)> = None;
            for (l, law) in laws().iter().enumerate() {
                // (not a schooling law: its schools are begun out of her treasury, see above)
                if !law.modes.contains(&mode) || enacted.contains(&l) || law.creeds.is_empty() || law.effects.iter().any(|e| e.var == "school") || !self.law_open(p, l) {
                    continue;
                }
                // what its ruling class wants, or what the street presses for hard enough that
                // giving it is cheaper than facing it (Victoria 3's AI enacts a movement's law)
                let street = self.causes_behind_in(p, l);
                let want = self.stance_at(p, mode, rk, rc, l).max(if street >= CONCEDE { RULER_WANTS + street } else { f64::MIN });
                if want < RULER_WANTS || self.backing_in(p, l) + street + PUSH * reach <= 0.1 {
                    continue;
                }
                if best.map(|b| want > b.0).unwrap_or(true) {
                    best = Some((want, l));
                }
            }
            let Some((_, l)) = best else { continue };
            let x = &mut self.polities[p].purse;
            x.treasury -= PROPOSE_COST + PUSH_COST;
            x.bill = Some(Bill { law: l, since: year, progress: 0.0, backing: 0.0, pushed: true, push_left: crate::goods::MONTHS as u8, repeal: false });
        }
    }

    /// A month of every other realm's bill (as `step_bill` is hers, without the movements over
    /// laws and the bloc, which are hers alone).
    pub(crate) fn realm_bills_month(&mut self, year: i32) {
        if !realm_laws_on() {
            return;
        }
        let me = self.seat.as_ref().filter(|s| !s.over).map(|s| self.regions[s.region].polity);
        let part = 1.0 / crate::goods::MONTHS as f64;
        for p in 0..self.polities.len() {
            if !self.polities[p].alive || Some(p) == me {
                continue;
            }
            let Some(bill) = self.polities[p].purse.bill.clone() else { continue };
            // (a cause that wants the law pushes it, as in hers)
            let backing = self.backing_in(p, bill.law) + self.causes_behind_in(p, bill.law);
            let progress = bill.progress + part * (backing + if bill.pushed { PUSH * self.reach_in(p) } else { 0.0 });
            if progress >= 1.0 {
                self.polities[p].purse.bill = None;
                self.enact_in(p, bill.law, year);
            } else if progress <= -0.5 {
                let x = &mut self.polities[p].purse;
                x.bill = None;
                x.bill_after = year + BILL_WAIT;
            } else if let Some(b) = self.polities[p].purse.bill.as_mut() {
                b.progress = progress;
                b.backing = backing;
                if b.pushed {
                    b.push_left = b.push_left.saturating_sub(1);
                    b.pushed = b.push_left > 0;
                }
            }
        }
    }

    /// Put law `l` in force in realm `p`, as `enact_law` does in hers.
    fn enact_in(&mut self, p: usize, l: usize, year: i32) {
        let law = &laws()[l];
        let g = &law.group;
        let realm = self.law_realm(p);
        // one law to a question: the law this one answers goes off the books first, half its
        // passing undone, as in hers
        if !g.is_empty() {
            if let Some(old) = self.polities[p].purse.enacted.iter().copied().find(|&x| x != l && &laws()[x].group == g) {
                let back: Vec<Effect> = laws()[old].effects.iter().filter(|e| matches!(e.var.as_str(), "w" | "tribute")).map(|e| Effect { var: e.var.clone(), delta: -e.delta * REPEAL }).collect();
                for &j in &realm {
                    self.chunk_apply(j, None, &back);
                }
                self.polities[p].purse.enacted.retain(|&x| x != old);
            }
        }
        let fx: Vec<Effect> = law.effects.iter().filter(|e| material(e)).cloned().collect();
        for &j in &realm {
            for (var, kind) in [("militia", InstKind::Militia), ("union", InstKind::Union)] {
                if law.effects.iter().any(|e| e.var == var && e.delta > 0.0) && !self.regions[j].has(kind) {
                    self.found_public(j, kind, year, "under the new law".into());
                }
            }
            let fx = self.obeyed(j, l, &fx);
            self.chunk_apply(j, None, &fx);
        }
        self.polities[p].purse.enacted.push(l);
        let cap = self.polities[p].capital_region;
        let text = format!("Year {}: In {}, {} carried {}.", year, self.polities[p].name, ruler_name(self.regions[cap].mode), law.named());
        self.event(year, Some(cap), EventKind::Organisation, text, vec![]);
    }
}

/// Does a law's effect act on a material thing (item 289), rather than push the mood directly?
fn material(e: &Effect) -> bool {
    !matches!(e.var.as_str(), "unrest" | "ex.org" | "ex.clarity" | "ruling.org" | "cadre.org")
}

/// (`STRATA_INHERIT=off`, native only: a seat taken finds no laws on its books, as before 0.54)
pub fn inherit_on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_INHERIT").map(|x| x != "off").unwrap_or(true))
}

#[cfg(test)]
mod named {
    use super::*;

    /// Every law's name reads as a name inside a sentence, with "the" only where it wants one.
    #[test]
    fn a_law_takes_the_only_where_it_wants_it() {
        let named = |label: &str| laws().iter().find(|l| l.label == label).unwrap_or_else(|| panic!("no law {label}")).named();
        for label in ["Free banking", "Closed borders", "Votes for all", "Freedom of the press", "Papers", "Toleration", "Laissez-faire"] {
            assert_eq!(named(label), label);
        }
        for label in ["Central bank", "Combination act", "Charter of the commons", "Right to combine", "State press", "Ten-hour day"] {
            assert_eq!(named(label), format!("the {label}"));
        }
        assert_eq!(ClassKind::Capital.named(), "capital");
        assert_eq!(ClassKind::Landlords.named(), "the landlords");
    }
}
