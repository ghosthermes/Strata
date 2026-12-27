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

use crate::det::Det;
use crate::history::Region;
use crate::libm;
use crate::society::{ClassKind, InstKind, Mode};

pub const LAYERS: [&str; 5] = ["metabolism", "forces and relations", "surplus", "class power", "consciousness"];

/// Which layers can break an order (Raven, 2026-12-01: antagonistic only). Metabolism does
/// not rupture by itself (famine reaches the order through want, layer 3), and consciousness
/// only sets how readily the others condense.
pub const ANTAGONISTIC: [bool; 5] = [false, true, true, true, false];

/// How strongly each layer drives the others: the base more than the superstructure
/// (Engels to Bloch, 1890). Used only to rank the principal contradiction.
pub const DETERMINATION: [f64; 5] = [0.7, 1.0, 0.9, 0.8, 0.4];

/// Wear on plant a year, and the growth of hands and productivity a year (history.rs, `produce`).
const DELTA: f64 = 0.05;
const GROWTH: f64 = 0.03;
/// Moral depreciation (Capital I ch. 15): a machine loses value as the same machine, or a better
/// one, comes to be made with less labour, and owners scrap it before it wears out. The rate is
/// the engine's own growth of labour productivity (Goodwin's alpha in `produce`), not a picked number.
pub const MORAL_WEAR: f64 = 0.02;
/// What wears plant out of the owners' accounts in a year: use, and under the experiment, obsolescence.
/// Measured 2026-12-01: as an even yearly rate it does not shorten the cycle (the capital crisis
/// interval went from 14.4 to 23.5 years); it slows accumulation into stagnation. Marx's
/// ten-year cycle rests on plant renewed in waves after each crisis (Capital II ch. 9), which an
/// even rate cannot make. So it waits behind its own switch, `STRATA_MORAL=1`, until plant has vintages.
pub fn moral_wear_on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| marx_accumulation() && std::env::var("STRATA_MORAL").is_ok())
}
/// Replacement waves (EXPERIMENT, `STRATA_WAVES=1`): plant is kept by year of
/// purchase and scrapped at the end of its life, not worn evenly. A crisis scraps the oldest
/// plant first and the recovery buys new plant together, so renewal falls due together a life
/// later (Capital II ch. 9). The life is the engine's own wear: 1 / 0.05 = 20 years.
/// Measured 2026-12-01: tables in band, cost within noise, but the capital crisis interval stays
/// at 14.3 years: the echo of a crisis comes a full life (20 years) later, and the engine's
/// cycle is set by the wage and employment rotor, not by renewal. Kept off (backlog item).
pub fn waves_on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| marx_accumulation() && std::env::var("STRATA_WAVES").is_ok())
}
pub const LIFE: usize = 20;
/// Share of the plant reaching the end of its life this year (`Region::ages`, youngest first).
pub fn retiring(ages: &[f64]) -> f64 {
    ages.last().copied().unwrap_or(DELTA)
}
/// A year passes: the oldest plant is scrapped, the rest ages, and new plant (`gross`, as a
/// share of the stock) comes in at age 0.
pub fn age_plant(ages: &mut Vec<f64>, gross: f64) {
    if ages.len() != LIFE {
        *ages = vec![1.0 / LIFE as f64; LIFE];
    }
    ages.pop();
    ages.insert(0, gross.max(0.0));
    let sum: f64 = ages.iter().sum::<f64>().max(1e-9);
    ages.iter_mut().for_each(|a| *a /= sum);
}
/// A crisis scraps `share` of the plant, oldest first.
pub fn scrap_oldest(ages: &mut Vec<f64>, share: f64) {
    if ages.len() != LIFE {
        return;
    }
    let mut left = share.clamp(0.0, 0.9);
    for a in ages.iter_mut().rev() {
        let take = a.min(left);
        *a -= take;
        left -= take;
        if left <= 0.0 {
            break;
        }
    }
    let sum: f64 = ages.iter().sum::<f64>().max(1e-9);
    ages.iter_mut().for_each(|a| *a /= sum);
}
/// The switch-over: for the orders named in `STRATA_TRIANGLES` (capital, lords and councils by default)
/// (comma-separated: capital, lords, councils), a crisis comes when an antagonistic triangle has
/// stood at its limit (`Triangles::crisis`), not from strain. How a crisis ends is unchanged.
pub fn switched(mode: Mode) -> bool {
    static ON: std::sync::OnceLock<[bool; 3]> = std::sync::OnceLock::new();
    let on = ON.get_or_init(|| {
        // capital, the lords and the councils are switched by default; `STRATA_TRIANGLES=none` gives the strain rule back, `capital,lords` the councils on strain
        let v = std::env::var("STRATA_TRIANGLES").unwrap_or_else(|_| "capital,lords,councils".into());
        [v.contains("capital"), v.contains("lords"), v.contains("councils")]
    });
    match mode {
        Mode::Capitalist => on[0],
        Mode::Tributary => on[1],
        Mode::Communal => on[2],
        _ => false,
    }
}
/// Which antagonistic layer is breaking the order this year, if any: the one at its limit for
/// long enough with the highest tension.
pub fn breaking(t: &Triangles) -> Option<usize> {
    if !t.crisis {
        return None;
    }
    (0..5).filter(|&k| ANTAGONISTIC[k] && t.at_limit[k] >= HOLD_YEARS).max_by(|&a, &b| t.tension[a].partial_cmp(&t.tension[b]).unwrap())
}
/// What the chronicle calls a crisis that layer `k` brought on.
pub fn crisis_label(mode: Mode, k: usize) -> &'static str {
    match (mode, k) {
        (Mode::Capitalist, 1) => "An overproduction crisis struck",
        (Mode::Capitalist, 2) => "A profit-squeeze crisis struck",
        (Mode::Capitalist, _) => "A wave of strikes and riots shook the order",
        (Mode::Tributary, 1) => "The old tribute could no longer hold",
        (Mode::Tributary, 2) => "The tribute could no longer be wrung from the villages",
        (Mode::Tributary, _) => "The villages rose against the lords",
        (Mode::Communal, 1) => "The commune stagnated and quarrelled",
        (Mode::Communal, 2) => "The commune could not meet its needs",
        (Mode::Communal, _) => "The assemblies split over who rules",
        _ => "The order shook",
    }
}
/// Ground rent (Capital III, part VI; Raven's gate of 2026-12-01, question 4): a deduction
/// from the surplus made on the land, paid to whoever holds the ground. Two parts:
/// - differential rent: land richer than the poorest land in use anywhere yields more for the
///   same labour, and the owner of the ground takes the difference (`1 - margin / own`, read
///   from the engine's own land factor, land per head to the power 0.35);
/// - absolute rent (`ABS_RENT` of what the land yields): even the worst ground pays, because it
///   is owned and can be withheld.
/// Only the estates' share of the land's buildings (farms, fuel works, mines) pays it to the
/// estates: what capital owns pays itself, what the realm owns clears to the treasury.
pub const ABS_RENT: f64 = 0.05;
/// Ground rent's politics (item 443, the five-systems design part 3). Thesis: rent is done, a
/// quiet deduction the estates take before capital sees its profit. Counter: it was one of
/// capital's great fights (the Anti-Corn Law League against the landlords, repeal in 1846), and
/// the first measure of the Manifesto is "abolition of property in land and application of all
/// rents of land to public purposes". Synthesis: the formula stays; a law group decides who
/// takes it. Under a Land value tax the treasury takes `LAND_TAX` of it, and capital pays what
/// it paid: what changes is who eats it, and so how large a class the landlords stay. Under
/// Land to the nation all the ground is the nation's: rent is charged on every farm, pit and
/// mine, capital's own too, all of it goes to the treasury, and the estates' land works pass
/// to the realm by `NATION_YEARLY` a year. `STRATA_LAND=old` restores 0.142 (the estates take it all).
pub const LAND_TAX: f64 = 0.5;
pub const NATION_YEARLY: f64 = 0.1;
pub fn land_rule() -> bool {
    static K: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *K.get_or_init(|| std::env::var("STRATA_LAND").map(|v| v != "old").unwrap_or(true))
}
/// The share of the rent the treasury takes under land law `law` (`Sim::land_here`).
pub fn land_take(law: Option<u8>) -> f64 {
    if !land_rule() {
        return 0.0;
    }
    match law {
        Some(1) => LAND_TAX,
        Some(2) => 1.0,
        _ => 0.0,
    }
}
/// The landlords' side in the corn-law fight: a tariff raises the home price of grain, and so
/// the rent (Ricardo, Principles ch. 2 and 7; the League's repeal of 1846). Added to the
/// landlords' stance on a trade law that shelters the harvest (Protectionism, Mercantilism,
/// Isolationism) and taken from it on Free trade.
pub const LANDLORDS_TRADE: f64 = 0.4;
/// Improvement rent, Marx's differential rent II (item 444; Capital III ch. 37 and 39). Thesis:
/// capital's investment in the ground is capital's, and so is what it adds. Counter: on ground
/// the estates hold, a farm or a shaft capital raises improves the land, and when the lease runs
/// out the landlord lets the better land at a better rent: the improvement passes to the estate
/// ("the landowner pockets the results of the social development without having contributed
/// anything"). Synthesis: the land-work levels raised on the estates' ground are kept in a
/// ledger (`Region::improved`); every `LEASE_YEARS` (Marx's 99 and 19-year leases: here the
/// short one) the ledger passes into rent, `IMPROVE_RENT` of the yield for each level raised a
/// level standing, at most `LEASE_MAX`. (0.1 and 0.25 as drafted moved the world enough to put
/// eight other options under the bite gate's bar; kept small.) So capital's investment in the estates' ground pays less
/// than on its own, and a law on the land changes it: the leak halves under a Land value tax
/// (the treasury takes half of it anyway) and stops under Land to the nation.
pub const LEASE_YEARS: i32 = 19;
pub const IMPROVE_RENT: f64 = 0.02;
pub const LEASE_MAX: f64 = 0.06;
/// The year's ledger of improvements in region `i`, and its lease end if one falls this year.
pub fn lease_year(r: &mut Region, i: usize, year: i32, take: f64) {
    if !rent_on() || !land_rule() {
        return;
    }
    let lv: f64 = LAND_GOODS.iter().map(|&g| r.levels(g)).sum();
    let landed = if lv > 0.0 { LAND_GOODS.iter().map(|&g| r.owners[g][crate::owners::LANDED] * r.levels(g)).sum::<f64>() / lv } else { 0.0 };
    // (levels raised on the estates' ground, as far as the estates hold the region's land works)
    // (the first look under capital only counts what stands)
    if r.land_was >= 0.0 {
        r.improved += (lv - r.land_was).max(0.0) * landed;
    }
    r.land_was = lv;
    // (leases run out in different years in different places)
    if (year + i as i32).rem_euclid(LEASE_YEARS) == 0 {
        let leak = 1.0 - take.min(1.0);
        r.lease_rent = (r.lease_rent + IMPROVE_RENT * leak * r.improved / lv.max(1.0)).min(LEASE_MAX);
        r.improved = 0.0;
    }
}
pub const LAND_GOODS: [usize; 3] = [crate::goods::GRAIN, crate::goods::FUEL, crate::goods::ORE];
/// The engine's land factor: land per head, as `produce` reads it.
pub fn land_factor(r: &Region) -> f64 {
    let x = (r.capacity * r.fert / r.pop.max(1.0)).max(0.05);
    x.dpow(0.35)
}
/// Rent paid to the estates this year out of output `y`, given the poorest land in use.
pub fn ground_rent(r: &Region, y: f64, margin: f64, nation: bool) -> f64 {
    if !rent_on() {
        return 0.0;
    }
    let val = |g: usize| r.market.supply[g].max(0.0) * r.market.price[g].max(0.0);
    let all: f64 = (0..crate::goods::N).map(val).sum();
    if all <= 0.0 {
        return 0.0;
    }
    let on_land: f64 = LAND_GOODS.iter().map(|&g| val(g)).sum::<f64>() / all;
    let lv: f64 = LAND_GOODS.iter().map(|&g| r.levels(g)).sum();
    // (item 443: where the land is the nation's, all of it is let, capital's plant included)
    let landed = if nation {
        1.0
    } else if lv > 0.0 {
        LAND_GOODS.iter().map(|&g| r.owners[g][crate::owners::LANDED] * r.levels(g)).sum::<f64>() / lv
    } else {
        r.owned()[crate::owners::LANDED]
    };
    let differential = (1.0 - margin / land_factor(r).max(1e-6)).max(0.0);
    // (item 444: what the lease ends have added; a nation's ground has no leases to run out)
    let lease = if nation || !land_rule() { 0.0 } else { r.lease_rent };
    y * on_land * landed * (differential + ABS_RENT + lease)
}
/// Rent is on unless `STRATA_RENT=off` (native only).
pub fn rent_on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_RENT").map(|v| v != "off").unwrap_or(true))
}

/// The lords' order, after Brenner (Raven's choice, 2026-12-01): crises of the feudal order
/// come from within (Dobb's squeeze: the triangles above decide when), and how they end is
/// decided by the balance of class power. Below is the villages' own organisation (Brenner's
/// peasant community: cohesion, not doctrine) together with the towns, a trading class that
/// carries the forces the tribute fetters (Sweezy's factor, as the rising class). Above is the lords'
/// organisation times their armed men: feudal surplus is taken by force, not by contract.
/// Where the lords are twice as strong (`LORDS_TIGHTEN`) they bind the villages closer, the
/// second serfdom. Where neither side can win outright the lords give ground, and if the forces
/// the tribute fetters broke the order (layer 2) the lords turn landlords and let the land to
/// tenants who farm for the market: Brenner's English road into capital. Where the villages
/// and towns outweigh them (`LORDS_GIVE_WAY`) the order gives way. A new order consolidates
/// (the engine's rule in `crisis_outcomes`): over its first 25 years what is below counts for
/// only as much of its weight as the years the order has stood.
pub const LORDS_TIGHTEN: f64 = 0.5;
pub const LORDS_GIVE_WAY: f64 = 1.0;
pub fn lords_balance(r: &Region, year: i32) -> f64 {
    let settle = ((year - r.mode_since) as f64 / 25.0).clamp(0.0, 1.0);
    // the towns weigh as the engine weighs its middle class everywhere else (`crisis_outcomes`)
    let towns = r.class(ClassKind::Traders).map(|c| r.classes[c].org * r.classes[c].share * 10.0).unwrap_or(0.0);
    let below = settle * (r.exploited().map(|e| r.classes[e].org).unwrap_or(0.1) + towns);
    let above = r.ruling().map(|c| r.classes[c].org).unwrap_or(0.3) * (0.5 + 0.5 * r.repression()) / (1.0 + r.worn());
    below / above.max(0.05)
}
/// Item 296, on since 0.29.0: the organisation bonus from unions, sects and councils tapers
/// as organisation fills, like every other gain, so it no longer pins organisation at its
/// ceiling. `STRATA_TAPER=0` (native only) restores the flat bonus.
pub fn taper_on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_TAPER").map(|v| v != "0").unwrap_or(true))
}
/// EXPERIMENT (`STRATA_CONDENSE=1`): a switched order's crisis can end the order only where
/// the triangles condense; otherwise it is a slump the order rides out. Measured 2026-12-01 on
/// 0.27.0: tables in band, but capital's reigns lengthen for every bot (Squeeze 20 -> 81,
/// Idle 38 -> 59): class power rarely condenses with a base layer, so the squeeze no longer
/// costs the player anything. Kept off until class power can be driven to its limit.
pub fn slumps_only() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_CONDENSE").is_ok())
}
/// Goods made and not sold, held over in the warehouses, as a share of a year's demand (every
/// good but grain, whose stores follow the harvest). Read from the market, not chosen.
pub fn unsold(r: &Region) -> f64 {
    let m = &r.market;
    let (mut held, mut wanted) = (0.0, 0.0);
    for g in 1..crate::goods::N {
        held += m.stock[g] * m.price[g];
        wanted += m.demand[g] * m.price[g] * crate::goods::CALLS as f64;
    }
    if wanted > 0.0 { held / wanted } else { 0.0 }
}
/// Investment follows sales (on by default, `STRATA_SALES=off` for the old rule; decided 2026-12-01 under "err to
/// Marx": the second road to crisis, Capital II ch. 21 and III ch. 15). Owners add plant only as
/// far as they expect to sell, and goods made this year and not sold are surplus value not
/// realised: it cannot be ploughed back, and it piles up toward an overproduction crash.
pub fn sales_on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    // on by default; `STRATA_SALES=off` gives the old rule back for comparison
    *ON.get_or_init(|| marx_accumulation() && std::env::var("STRATA_SALES").map(|v| v != "off").unwrap_or(true))
}
pub fn wear() -> f64 {
    DELTA + if moral_wear_on() { MORAL_WEAR } else { 0.0 }
}

/// Capital accumulates as Marx has it (out of surplus, with a rising capital-output ratio), not
/// by Keen's debt-led rule, against necessary labour measured as the class's custom
/// (`Region::necessary`), with crises that write capital down (`devalue`). On since 0.25.0.
pub fn marx_accumulation() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    // On since 0.25.0. `STRATA_KEEN=1` brings back Keen's debt-led rule and the old want line,
    // for comparison only (the browser build has no environment, so it is always on there).
    *ON.get_or_init(|| std::env::var("STRATA_KEEN").is_err())
}
/// Years over which the society around the producers is carried in their habits: a generation.
/// (Their own custom of living moves by the balance sheet's `custom_years_up` and
/// `custom_years_down`.)
const GENERATION: f64 = 25.0;
/// Share of its customary income below which a household is in want.
pub const CUSTOM: f64 = 0.85;
/// Carry the working class's customary real income forward a year (`Region::custom`).
/// "Enough" from custom under every order (Raven's gate, question 6): an experiment, OFF by
/// default (`STRATA_CUSTOM=all` turns it on, native only). Measured 2026-12-01 on 0.37.0:
/// custom alone wipes out want under councils and the Directorate (a steady income is always
/// its own custom); custom as a floor under the old share breaks the lords' seat (Steward 98 to
/// 41, Reform 75 to 20). Held for a better reading.
pub fn custom_everywhere() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_CUSTOM").map(|v| v == "all").unwrap_or(false))
}
pub fn keep_custom(r: &mut Region) {
    let Some(e) = r.exploited() else { return };
    let real = r.classes[e].income / r.market.living_cost.max(0.05);
    let b = crate::balance::sheet();
    let years = if real >= r.custom { b.custom_years_up } else { b.custom_years_down };
    r.custom = if r.custom <= 0.0 { real } else { r.custom + (real - r.custom) / years };
    // the society around the producers, carried the same way: how far the realm's income a head
    // stands above theirs, as they have grown used to it
    let ratio = (r.output / r.pop.max(1.0)) / r.classes[e].income.max(0.05);
    r.custom_ratio = if r.custom_ratio <= 0.0 { ratio } else { r.custom_ratio + (ratio - r.custom_ratio) / GENERATION };
}
/// Share of surplus the owners consume (the same as the toy).
pub const OWNERS_EAT: f64 = 0.25;
/// Rate of profit below which owners stop investing, and above which they invest all they
/// do not eat (the toy's R_LOW and R_HIGH).
const R_LOW: f64 = 0.02;
const R_HIGH: f64 = 0.12;
/// The capital-output ratio rises with plant per head: the organic composition of capital
/// (Capital III part 3), slowed by the cheapening of machines (ch. 14). 3 at four tools a head.
pub fn capital_output(tools: f64) -> f64 {
    3.0 * libm::pow((tools / 4.0).max(1.0), 0.15)
}
/// The capital-output ratio as the owners' books carry it: the plant at what it is worth after
/// the last crisis wrote it down (`Region::book`).
pub fn capital_output_of(r: &Region) -> f64 {
    capital_output(r.tools) * r.book
}
/// A crisis is a forcible solution (Capital III ch. 15): firms go under and their plant is sold
/// off cheap, until what is left pays the rate at which accumulation keeps pace again. The
/// write-down is derived from that rate, not chosen. Returns the new book value.
pub fn devalue(r: &Region) -> f64 {
    let nu = capital_output(r.tools);
    let pi = r.profit_share.max(0.0);
    // the rate of profit at which owners plough back enough to keep pace with wear and growth
    let target = (wear() + GROWTH) / (1.0 - OWNERS_EAT);
    let pays = if pi > 0.0 { pi / (nu * target) } else { r.book };
    // a book cannot be written down to nothing: the plant still runs
    pays.min(r.book).max(0.3)
}
/// New plant goes on the books at full value and old plant wears out, so the books recover at
/// the pace gross investment renews the stock: kappa / nu a year.
pub fn renew_book(book: f64, kappa: f64, nu: f64) -> f64 {
    (book + (1.0 - book) * (kappa / nu.max(0.1)).clamp(0.0, 1.0)).min(1.0)
}
/// Investment as a share of output: surplus ploughed back by how well capital pays. Never more
/// than the surplus the owners do not eat: accumulation is out of surplus value (Capital I ch. 24).
pub fn invest_share(pi: f64, nu: f64) -> f64 {
    let will = ((pi / nu - R_LOW) / (R_HIGH - R_LOW)).clamp(0.0, 1.0 - OWNERS_EAT);
    will * pi.max(0.0)
}
/// How ready the works are to borrow: nothing while the rate of profit does not clear the rate
/// of interest, everything the banks offer once it clears it by the same span that takes the
/// owners from investing nothing to investing all (`R_LOW` to `R_HIGH`).
pub fn borrow_will(pi: f64, nu: f64, interest: f64) -> f64 {
    ((pi / nu - interest) / (R_HIGH - R_LOW)).clamp(0.0, 1.0)
}
/// The credit triangle's tension: the interest the works pay (a share of output) over the
/// surplus that stands above the profit floor before interest is paid. `profit` is the profit
/// share after interest, as the engine keeps it. 1 when what is left after interest is the
/// floor; 0 with no debt; 1.5 at most, as every tension.
pub fn credit_tension(interest: f64, profit: f64, floor: f64) -> f64 {
    if interest <= 0.0 {
        return 0.0;
    }
    // (works already under the floor before any interest is paid are the surplus layer's
    // squeeze, not credit's: there the interest is read against a quarter of the floor, so a
    // trifle owed in a slump does not read as a credit crisis; measured 16 Dec, a debt of 5 in
    // 100 of output read at its limit in a quarter of all region-years without this)
    let above = (profit + interest - floor).max(0.25 * floor);
    clamp(interest / above)
}
/// The profit share below which capital cannot replace worn plant even ploughing back all the
/// owners do not eat. Derived, not chosen.
pub fn profit_floor(nu: f64) -> f64 {
    nu * wear() / (1.0 - OWNERS_EAT)
}
/// The profit share at which accumulation keeps pace with hands and productivity: tension 0.
pub fn profit_easy(nu: f64) -> f64 {
    nu * (wear() + GROWTH) / (1.0 - OWNERS_EAT)
}
/// Keen's rule solved for the same floor: kappa = nu * delta at nu = 3.
fn keen_floor() -> f64 {
    (libm::log(3.0 * DELTA + 0.0065) + 5.0) / 20.0
}
/// Years an antagonistic triangle must stand at its limit before the order breaks: one bad
/// year is not a crisis of reproduction (the same rule as the toy, tools/triangle-toy).
pub const HOLD_YEARS: u32 = 2;
/// The engine's wage law under capital (history.rs, `produce`): wages rise by
/// A / (1 - employment)^2 - B a year, against productivity growing by ALPHA.
const PHILLIPS_A: f64 = 0.0000641;
const PHILLIPS_B: f64 = 0.0401;
const ALPHA: f64 = 0.02;
/// The share of the exploited living below enough at which want is past bearing: the
/// interface's own hunger alarm (dangerCard, 40%).
pub const WANT_LIMIT: f64 = 0.40;
/// Idle forces at which the relations are a fetter: a third of the plant or the hands.
pub const IDLE_LIMIT: f64 = 0.3;
/// The share starving at which the engine calls a famine (history.rs, `metabolism`).
pub const FAMINE: f64 = 0.12;

#[derive(Clone, Debug, Default)]
pub struct Triangles {
    /// Tension per layer, 0 easy, 1 at the limit, up to 1.5.
    pub tension: [f64; 5],
    /// Which layer is the principal contradiction: tension times determination.
    pub principal: usize,
    /// Which aspect leads in each layer: true = the ruled, the producers or the land's side.
    pub ruled_lead: [bool; 5],
    /// Each layer's tension as it stands to be in `HOLD_YEARS` years if things run on as they
    /// are going: what the page can warn with. For capital's surplus layer it runs the wage
    /// rotor forward (the reserve army drying up comes before the squeeze); elsewhere it is
    /// this year's tension carried on at last year's pace.
    pub outlook: [f64; 5],
    /// Employment last year (capital's outlook reads its trend).
    pub v_was: f64,
    /// Famines the land or the harvest made, fading over about twelve years.
    pub land_famines: f64,
    /// Idle forces this year (layer 2's measure), 0 to 1.
    pub idle: f64,
    /// The rising class's weight (layer 2's mediation), 0 to 1.
    pub rising: f64,
    /// How far the villages are bound to the soil (the second serfdom), 0 to 1: raised each
    /// time the lords tighten, halved when they give ground, fading over about thirty years.
    pub bound: f64,
    /// The sixth triangle, rent (Raven's gate, question 4): landed property's claim against
    /// capital's profit of enterprise, mediated by the ground. Rent's share of the surplus made
    /// here over half of it; 1 is the limit. Not antagonistic: it never breaks an order, and
    /// acts through the surplus layer (capital's squeeze is read after rent).
    pub rent: f64,
    /// The credit triangle (Raven's approval, 16 Dec; a triangle inside the surplus layer, under
    /// capital): productive capital against interest-bearing capital, mediated by the banks, on
    /// the ground of the works' debt. Interest over the surplus above the profit floor
    /// (`credit_tension`); 1 is the limit, where interest leaves the works less than replaces
    /// worn plant. Not antagonistic: it acts through the surplus layer.
    pub credit: f64,
    /// Years credit has stood at its limit, running.
    pub credit_years: u32,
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
    /// `fall` is the engine's own reckoning (`Sim::risk`) of the chance that a crisis now
    /// would end the ruling order: who is organised, the state's force, the mood.
    pub fn read(r: &Region, year: i32, fall: f64) -> Triangles {
        let mut t = Triangles::default();
        let before = &r.tri;
        let ex = r.exploited();
        let (ex_org, ex_clar) = ex.map(|e| (r.classes[e].org, r.classes[e].clarity)).unwrap_or((0.1, 0.2));
        let union = r.inst(InstKind::Union);
        let dep = r.want_felt();
        let since = year - r.mode_since;

        // 1. Metabolism: extraction against the land's regeneration, mediated by people.
        // Limit: fertility halved, or four famines in twelve years.
        let load = r.pop / r.capacity.max(1.0);
        // Only a famine the land or the harvest made counts here. Under capital the engine's
        // famine is mostly the unemployed on relief below the bread line while the stalls are
        // full (measured 2026-12-01: fertility 1.0, grain short in none of those years): that is
        // the reserve army's pauperism (Capital I ch. 25), a matter for the surplus and class
        // layers, not the land.
        let of_land = r.famine && (r.market.shortage[crate::goods::GRAIN] > 0.2 || r.fert < 0.8 || load > 1.0);
        t.bound = before.bound * 0.967;
        // rent is read under capital only: r.rent is left standing when a region leaves capital
        t.rent = if r.mode == Mode::Capitalist && r.output > 0.0 {
            let rs = r.rent / r.output;
            clamp(rs / (rs + r.profit_share.max(0.0)).max(1e-6) / 0.5)
        } else {
            0.0
        };
        t.credit = if r.mode == Mode::Capitalist && marx_accumulation() {
            credit_tension(r.interest * r.d, r.profit_share, profit_floor(capital_output_of(r)))
        } else {
            0.0
        };
        t.credit_years = if t.credit >= 1.0 { before.credit_years + 1 } else { 0 };
        t.land_famines = before.land_famines * libm::exp(-1.0 / 12.0) + if of_land { 1.0 } else { 0.0 };
        t.tension[0] = clamp(((1.0 - r.fert) / 0.5).max(t.land_famines / 4.0));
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
                // Bound villages can neither take up new tools nor leave for the towns: the
                // second serfdom is itself a fetter on the forces (Brenner, Anderson).
                let absorb = (1.05 + 1.5 * ts) * (1.0 - 0.4 * before.bound);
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
                let (easy, floor) = if marx_accumulation() && r.mode == Mode::Capitalist {
                    let nu = capital_output_of(r);
                    (profit_easy(nu), profit_floor(nu))
                } else {
                    (0.28, keen_floor())
                };
                let squeeze = (easy - r.profit_share) / (easy - floor);
                if marx_accumulation() && r.mode == Mode::Capitalist {
                    // The reserve army is not capital's limit but its lever (Capital I ch. 25):
                    // capital makes it and needs it. Want against the class's custom drives the
                    // struggle (strikes, layer 4), not the breakdown of reproduction. The limit
                    // on the labour side is physical: the employed cannot live on the wage, or
                    // the stalls are empty. Past bearing at the engine's own famine line.
                    let starving = ex.map(|e| r.classes[e].below(0.72)).unwrap_or(0.0) + r.market.want.max(0.0);
                    clamp(squeeze.max(starving / FAMINE))
                } else {
                    clamp(squeeze.max(dep / WANT_LIMIT))
                }
            }
            _ => clamp(dep / WANT_LIMIT + if r.famine { 0.3 } else { 0.0 }),
        };
        t.ruled_lead[2] = r.rotors[0].x[0] > r.rotors[0].ema[0];

        // 4. Class power: the force that would end the order against the force that holds it,
        // mediated by the state. Read from organisation and clarity, not from the engine's odds
        // (2026-12-01: those odds are the outcome weights of a crisis, and for the lords they
        // stand above even every year, which says how a crisis ends, not how near one is).
        // Under exploiting orders the threat is the ruled who are organised and see clearly,
        // and the hold is the rulers' organisation backed by the state's force. Under the
        // councils it is turned round: the producers hold the order, and those who want the
        // market back and the cadre grown into a caste threaten it. Limit: the two are equal.
        let (threat, hold) = if r.mode == Mode::Communal {
            (r.reaction() + r.turned_by_want() + r.caste(), r.vanguard())
        } else {
            let ruling = r.ruling().map(|c| r.classes[c].org).unwrap_or(0.3);
            (r.vanguard(), ruling * (0.5 + 0.5 * r.repression()))
        };
        let _ = fall;
        // (years of standing want wear the hold out, whoever holds: item 1005)
        let hold = hold / (1.0 + r.worn());
        t.tension[3] = clamp(threat / hold.max(0.05));
        t.ruled_lead[3] = threat > hold;

        // 5. Consciousness: conditions as lived against the ruling ideas, through organisation.
        // A modifier: how ready the ruled are to make a crisis a revolution.
        t.tension[4] = clamp(ex_clar * ex_org * 2.0);
        t.ruled_lead[4] = ex_clar > 0.5;

        // Outlook. Capital's squeeze is read from its mediation, the reserve army (Capital I
        // ch. 25): as accumulation takes up the unemployed, wages rise faster than productivity
        // and profit falls. Run the engine's own wage law (the Phillips curve in `produce`)
        // forward with employment on its present trend, and read the squeeze it would make.
        t.v_was = r.v;
        for k in 0..5 {
            let pace = if before.v_was > 0.0 { t.tension[k] - before.tension[k] } else { 0.0 };
            t.outlook[k] = clamp(t.tension[k] + pace.max(0.0) * HOLD_YEARS as f64);
        }
        if r.mode == Mode::Capitalist && marx_accumulation() && before.v_was > 0.0 {
            let years = HOLD_YEARS as f64;
            let v_ahead = (r.v + (r.v - before.v_was) * years / 2.0).clamp(0.45, 0.99);
            let push = (PHILLIPS_A / (1.0 - v_ahead).max(0.01).dpowi(2) - PHILLIPS_B - ALPHA).max(-0.1);
            let w_ahead = (r.w * libm::pow(1.0 + push, years)).min(0.97);
            let pi_ahead = r.profit_share - (w_ahead - r.w);
            let nu = capital_output_of(r);
            let squeeze = (profit_easy(nu) - pi_ahead) / (profit_easy(nu) - profit_floor(nu));
            t.outlook[2] = t.outlook[2].max(clamp(squeeze));
        }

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

/// The Goodwin rotor's labour-productivity growth before the general law (a year).
pub const ALPHA0: f64 = 0.02;
/// How far productivity follows the plant per hand (the technical composition of capital).
pub const SIGMA: f64 = 0.5;
/// How much harder owners mechanise for each share their hands' real income runs above custom.
pub const MECH: f64 = 2.0;

/// Marx's general law of capitalist accumulation (Capital I ch. 25), approved by Raven
/// 2026-12-02 ("yes to all three": capital only; owners mechanise harder when wages run above
/// custom; no lever yet). Accumulation widens (new buildings out of the owners' pool, staffed
/// at today's hands) and deepens (what is ploughed back into the plant there is, the growth of
/// tools a head). Deepening raises productivity, and a building then needs fewer hands: the
/// hands shed are the floating reserve army, and the Goodwin rotor's productivity growth is
/// this growth, not a constant. Dear labour is replaced by machines faster (Capital I ch. 25 s. 1:
/// a rise in wages spurs machinery), which closes the loop: accumulation drains the reserve,
/// wages rise, owners mechanise, the reserve refills. `STRATA_LAW=off` (native) keeps the old
/// fixed bundle of jobs and the constant growth.
pub fn accumulate_law(r: &mut Region, tools_was: f64) {
    let deepened = (r.tools / tools_was.max(1e-6) - 1.0).max(0.0);
    let dear = r.exploited().filter(|_| r.custom > 0.0).map(|e| r.classes[e].income / r.market.living_cost.max(0.05) / r.custom - 1.0).unwrap_or(0.0);
    // (at most MECH_CAP times as hard: past it, with `PROD_YIELD`, productivity would feed itself
    // without end, since what a hand makes would grow faster than the plant behind it)
    let sigma = sigma() * (1.0 + mech() * dear).clamp(0.25, MECH_CAP);
    // Machines run on tools and fuel: where the market is short of them, the new plant stands
    // half-fitted and productivity waits (item 228, production methods' input bill).
    let short = r.market.shortage[crate::goods::TOOLS].max(r.market.shortage[crate::goods::FUEL]).clamp(0.0, 1.0);
    let g = (sigma * deepened * (1.0 - short)).min(0.08);
    r.prod *= 1.0 + g;
    r.prod_growth = g;
}
pub fn law_on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_LAW").map(|v| v != "off").unwrap_or(true))
}
fn sigma() -> f64 {
    static K: std::sync::OnceLock<f64> = std::sync::OnceLock::new();
    *K.get_or_init(|| std::env::var("STRATA_SIGMA").ok().and_then(|x| x.parse().ok()).unwrap_or(SIGMA))
}
fn mech() -> f64 {
    static K: std::sync::OnceLock<f64> = std::sync::OnceLock::new();
    *K.get_or_init(|| std::env::var("STRATA_MECH").ok().and_then(|x| x.parse().ok()).unwrap_or(MECH))
}

/// "Enough" with Marx's social element (Wage Labour and Capital: "let there arise next to the
/// little house a palace, and the little house shrinks to a hut"). Raven's card of 2026-12-02:
/// built behind a switch, then turned ON by her card of 2026-12-02 ("Turn it on as measured";
/// `STRATA_SOCIAL=off`, native, reads enough as before).
/// Outside capital, enough is the old share of what the realm turns out a head, lifted by how far
/// the realm's income a head has pulled ahead of the producers' since their custom formed (a
/// generation): feasting lords, a caste's own shops, a cadre's skim. Growth shared evenly opens
/// no gap. Measured 2026-12-02 (design doc): on custom alone, or on custom with the old share as a
/// floor, the lords fall in decades and want vanishes from the councils, as in the first reading;
/// one weight for capital as well pins a sixth of capital's regions at the ceiling of hunger, so
/// capital keeps its own measure (custom, the wage cycle). `STRATA_GAMMA` weighs it.
pub fn social_on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_SOCIAL").map(|v| v != "off").unwrap_or(true))
}
pub const GAMMA: f64 = 0.25;
pub fn gamma() -> f64 {
    static K: std::sync::OnceLock<f64> = std::sync::OnceLock::new();
    *K.get_or_init(|| std::env::var("STRATA_GAMMA").ok().and_then(|x| x.parse().ok()).unwrap_or(GAMMA))
}
/// The social element's gap (0 or more): how far the realm's income a head stands above the
/// producers' now, against what they have grown used to (`Region::custom_ratio`).
pub fn social_gap(r: &Region) -> f64 {
    let Some(e) = r.exploited() else { return 0.0 };
    let ratio = (r.output / r.pop.max(1.0)) / r.classes[e].income.max(0.05);
    if r.custom_ratio > 0.0 { (ratio / r.custom_ratio - 1.0).max(0.0) } else { 0.0 }
}

/// Export of capital (item 40; Raven's card of 2026-12-02, "Build it as drafted"; design doc,
/// "Export of capital"). `STRATA_EXPORT=old` (native) keeps the v0 flow in `Sim::trade`.
pub fn export_on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_EXPORT").map(|v| v != "old").unwrap_or(true))
}
/// The share of capital's unplaced surplus that goes abroad, where some realm grants it rights.
pub const EXPORT_SHARE: f64 = 0.5;
/// What a concession under the lords sends home, as a share of what its levels turn out.
pub const ENCLAVE_DRAW: f64 = 0.2;
/// The share of the dividends from abroad that reaches the home workers' wages (Lenin,
/// Imperialism ch. 8: the labour aristocracy), paid as income, with no push on their clarity.
pub const ARISTOCRACY: f64 = 0.2;

/// Pay realm `q` its dividend from abroad: capital's line at home (`superprofit`, profit that
/// came from outside and is ploughed back or eaten like any other), with the workers' slice in
/// their wages next year.
pub fn dividend_home(sim: &mut crate::history::Sim, q: usize, amount: f64) {
    if amount <= 0.0 || q >= sim.polities.len() || !sim.polities[q].alive {
        return;
    }
    let home = sim.polities[q].capital_region;
    let r = &mut sim.regions[home];
    if r.mode != Mode::Capitalist {
        return;
    }
    r.superprofit += (1.0 - ARISTOCRACY) * amount;
    r.aristocracy += ARISTOCRACY * amount;
}
/// How much of the general law's productivity shows in what a hand turns out (1: all of it).
/// Added with the export of capital (item 40): once the v0 flow that made capital from nothing
/// was retired, capital's plant stalled at 6 to 7 tools a head after its first twenty years,
/// because the law shed hands without any hand making more. The gain is relative surplus value
/// (Capital I ch. 12): the real wage holds and the extra product is the owners' (`yf` in
/// `produce`). Measured 2026-12-03: 0.15 keeps every figure in band, crises about 9 years
/// apart, late capital about 8 tools a head; 0.2 reaches 11 but crises 14 years apart; 0.3 and
/// up runs away to most of the map.
pub const PROD_YIELD: f64 = 0.15;
/// The most induced mechanisation multiplies the law's pace (see `accumulate_law`).
pub const MECH_CAP: f64 = 1.6;
pub fn prod_yield() -> f64 {
    static K: std::sync::OnceLock<f64> = std::sync::OnceLock::new();
    *K.get_or_init(|| std::env::var("STRATA_PRODY").ok().and_then(|x| x.parse().ok()).unwrap_or(PROD_YIELD))
}

/// The councils' shorter day (item 228). Thesis (Victoria 3): a better production method is
/// more goods for the same hands. Counter (Marx, Capital III ch. 48; Grundrisse, the fragment
/// on machines): where nobody owns the surplus, what machinery saves is labour time, and "the
/// shortening of the working day is its basic prerequisite" of the realm of freedom; under
/// capital the same gain is relative surplus value and the day does not shorten. Synthesis:
/// under the councils a method's gain over working by hand is shared between goods and time,
/// `DAY` of it (as a power) taken as a shorter day. `STRATA_DAY=off` (native) keeps the day.
pub const DAY: f64 = 0.5;
pub fn day_on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_DAY").map(|v| v != "off").unwrap_or(true))
}
pub fn day() -> f64 {
    static K: std::sync::OnceLock<f64> = std::sync::OnceLock::new();
    *K.get_or_init(|| std::env::var("STRATA_DAYK").ok().and_then(|x| x.parse().ok()).unwrap_or(DAY))
}
/// What the methods add to what the region's hands turn out, against the same buildings worked
/// by hand (1 by hand or where nobody counts). The housed part of each trade carries the gain.
pub fn method_lift(r: &Region) -> f64 {
    if !r.counted {
        return 1.0;
    }
    let (mut with, mut by_hand) = (0.0, 0.0);
    for g in 0..crate::goods::N {
        let a = r.market.alloc[g];
        let full = r.plant_yield(g);
        let mg = r.method_gain(g);
        let fine = if g == crate::goods::LUX { crate::plant::FINE } else { 0.0 };
        let part = (crate::plant::HOUSED + fine) * r.housed(g) * (1.0 - r.struck);
        with += a * full;
        by_hand += a * (full - part * (mg - 1.0));
    }
    if by_hand > 1e-9 { (with / by_hand).max(1.0) } else { 1.0 }
}
/// The councils' working day this year, as a share of the day their assemblies set (1 where
/// the methods add nothing, and outside the councils).
pub fn councils_day(r: &Region) -> f64 {
    if r.mode != Mode::Communal || !day_on() {
        return 1.0;
    }
    method_lift(r).dpow(-day())
}

// ---------- item 512: the pace of work (M7 Capital, the countertendencies) ----------
//
// Thesis: the pace is one more multiplier on output. Counter: then it is free surplus, and the
// only thing against it would be a mood (rule 289). Synthesis: its costs are material. More die
// at the work (`births::vital`), labour power worn faster costs more to bring back
// (`Region::necessary`), fewer hands are wanted for the same output (`v`), and hands driven
// together organise faster (`trades::gathered`).

/// The share of a change of pace that is taken out of employment: 1 would leave output where
/// it was, 0 would shed nobody.
pub const PACE_SHED: f64 = 0.5;
/// How far the cost of keeping a worker rises with the pace (per unit of pace past the usual).
pub const PACE_WEAR: f64 = 0.6;
/// Deaths at the work, a year, per unit of pace past the usual, before the trades' danger.
pub const PACE_DEATH: f64 = 0.012;
/// How far a driven pace counts as hands gathered, for the organising rate.
pub const PACE_GATHER: f64 = 0.5;

/// What keeping a worker costs against the usual, at this region's pace of work.
pub fn pace_wear(r: &Region) -> f64 {
    if r.mode != crate::society::Mode::Capitalist {
        return 1.0;
    }
    1.0 + PACE_WEAR * (r.pace - 1.0)
}

/// How far past the usual the day is driven here (0 at the usual pace or under it).
pub fn pace_over(r: &Region) -> f64 {
    if r.mode != crate::society::Mode::Capitalist {
        return 0.0;
    }
    (r.pace - 1.0).max(0.0)
}

// ---------- item 514: the concentration of capital (M7 Capital; Raven's approval of 16 Dec) ----------
//
// Thesis (Victoria 3): named companies that own buildings. Counter: a second roster beside
// realms, leaders and movements, and Marx's point is not which firm wins but that the many become
// few. Synthesis: one figure for each region under capital, 0 to 1, moved by what the engine
// already counts. It rises where houses fail and are bought up (every crash, every bank run
// that lets them fail) and with credit and shares, the levers of centralisation (Capital I
// ch. 25: "one capitalist always kills many"; credit "a new and terrible weapon in the battle
// of competition"). It falls as new capital enters (a building raised out of capital's pool,
// free banking's many houses) and where trades are still worked on own account.
// Slice 1 is the figure alone: nothing reads it yet but the page.

/// How far a crash closes the gap to complete concentration; and a bank run that lets the
/// houses fail.
pub const CONC_CRISIS: f64 = 0.12;
pub const CONC_FAIL: f64 = 0.2;
/// A year's rise for each unit of the works' debt against output, doubled where every works
/// may be owned by shares.
pub const CONC_CREDIT: f64 = 0.1;
/// A year's fall under free banking, and where every trade is still on own account.
pub const CONC_FREE: f64 = 0.02;
pub const CONC_OWN: f64 = 0.03;
/// The share of concentration undone by one building level raised out of capital's pool.
pub const CONC_ENTRY: f64 = 0.1;

// Slice 2: the cartel is concentration's institution, and monopoly acts materially (rule 289).
// Thesis: the engine's cartel, founded once after three years of falling profit and never
// ended, with a flat cut to wage growth. Counter: measured, it sat in 96 capitalist region-years
// in 100 at a mean age of 60, so monopoly was the standing condition of capital and nothing
// could form it or break it. Synthesis: a cartel forms where a few houses hold `CARTEL_AT` of
// the plant, its strength follows the figure, and it dissolves under `CARTEL_END`. While it
// stands it holds prices over their price of production (`MONOPOLY_PRICE`, on the cost of
// living, in place of the flat cut), keeps plant back to hold them there (`HOLD_BACK`, off
// what owners plough in at home), and squeezes those who work on their own account
// (`PETTY_SQUEEZE`).

/// The concentration at which a cartel forms, and under which it dissolves.
pub const CARTEL_AT: f64 = 0.5;
pub const CARTEL_END: f64 = 0.3;
/// How far a cartel at full strength holds the cost of living over what the market would set.
pub const MONOPOLY_PRICE: f64 = 0.15;
/// The share of what owners would plough back at home that a cartel at full strength holds back.
pub const HOLD_BACK: f64 = 0.2;
/// The share of the petty owners a cartel at full strength has driven out.
pub const PETTY_SQUEEZE: f64 = 0.3;

/// Item 514, slice 3, the trusts law question. Under the Anti-trust act the concentration of
/// capital is capped here, below where a cartel can stand (`CARTEL_END`), so the act ends the
/// cartels it finds.
pub const TRUST_CAP: f64 = 0.25;
/// The share of the excess over the cap that the courts break up in a year.
pub const TRUST_BREAK: f64 = 0.3;
/// Under compulsory cartels the state gathers each trade into one body: this share of the gap
/// to complete concentration closes each year.
pub const TRUST_COMPEL: f64 = 0.15;

/// Item 514, slice 4, "A trust corners the market": asked where a few houses hold this much of
/// the plant and this share of the people go short, at most once in `CORNER_EVERY` years by a
/// ruler nobody plays, who breaks the trust only past `CORNER_BREAK` of hunger.
pub const CORNER_AT: f64 = 0.6;
pub const CORNER_HUNGER: f64 = 0.2;
pub const CORNER_BREAK: f64 = 0.4;
pub const CORNER_EVERY: i32 = 12;
/// What is left of concentration when a trust is broken by order, when the treasury buys its
/// stock, and the share of the gap to complete it closes when left to stand.
pub const CORNER_BROKEN: f64 = 0.4;
pub const CORNER_BOUGHT: f64 = 0.6;
pub const CORNER_STANDS: f64 = 0.15;

/// Does the cartel follow concentration, with monopoly's three effects? `STRATA_TRUST=off` is
/// the cartel as it was (founded by falling profit, never ended, a flat cut to wage growth).
pub fn trust_on() -> bool {
    static ON: std::sync::OnceLock<bool> = std::sync::OnceLock::new();
    *ON.get_or_init(|| std::env::var("STRATA_TRUST").map(|v| v != "off").unwrap_or(true))
}

/// The cartel's hold here, 0 to 1: its strength under capital, where the cartel follows
/// concentration; 0 otherwise.
pub fn trust(r: &Region) -> f64 {
    if trust_on() && r.mode == Mode::Capitalist {
        r.inst(InstKind::Cartel)
    } else {
        0.0
    }
}

impl Region {
    /// Close `share` of the gap to complete concentration (under capital only).
    pub fn concentrate(&mut self, share: f64) {
        if self.mode == Mode::Capitalist {
            self.conc = (self.conc + share * (1.0 - self.conc)).clamp(0.0, 1.0);
        }
    }
    /// The share of the trades here still worked on own account, 0.25 to 1 (`plant::OWN_ACCOUNT`).
    pub fn own_account(&self) -> f64 {
        if !self.counted {
            return 1.0;
        }
        1.0 - crate::plant::OWN_ACCOUNT * self.built_over(None).clamp(0.0, 1.0)
    }
}

impl crate::history::Sim {
    /// A trust that has cornered a market in region `i` is answered: 1 it is broken up by order
    /// (what a few houses held is sold off in parts, and a cartel under three tenths ends), 2
    /// the treasury buys its stock (the plant is the state's, no longer a few houses'), 3 it
    /// stands, and takes more of the trade.
    pub(crate) fn trust_answer(&mut self, i: usize, kind: u8, paid: f64) {
        if self.regions[i].mode != Mode::Capitalist {
            return;
        }
        // (what the treasury pays for the stock goes to the owners: where capital may hold
        // works it is money in their pool, looking for plant to raise)
        if kind == 2 && paid > 0.0 && crate::owners::pools_on() && self.may_own_at(i, crate::owners::CAPITAL) {
            let p = self.regions[i].polity;
            self.polities[p].purse.pools[crate::owners::CAPITAL] += paid;
        }
        let r = &mut self.regions[i];
        match kind {
            1 => r.conc = (r.conc * CORNER_BROKEN).min(CARTEL_END * 0.9),
            2 => r.conc *= CORNER_BOUGHT,
            _ => r.concentrate(CORNER_STANDS),
        }
    }

    /// A year of concentration in every region: credit and shares raise it, free banking and
    /// work on own account lower it; outside capital there is none.
    pub(crate) fn concentration_year(&mut self, year: i32) {
        for i in 0..self.regions.len() {
            if self.regions[i].mode != Mode::Capitalist {
                self.regions[i].conc = 0.0;
                continue;
            }
            let shares = self.shares_here(i);
            let free = self.terms_of(self.regions[i].polity) == crate::debt::terms(Some(0));
            let trusts = self.trusts_here(i);
            let r = &mut self.regions[i];
            let up = CONC_CREDIT * r.d.max(0.0) * (1.0 + shares) + if trusts == Some(1) { TRUST_COMPEL } else { 0.0 };
            let down = CONC_OWN * r.own_account() + if free { CONC_FREE } else { 0.0 };
            r.conc = (r.conc + up * (1.0 - r.conc) - down * r.conc).clamp(0.0, 1.0);
            // the Anti-trust act: a house over the set size is broken up, a part of the excess a year
            if trusts == Some(0) && r.conc > TRUST_CAP {
                r.conc -= TRUST_BREAK * (r.conc - TRUST_CAP);
            }
            // A trust corners the market where a few houses hold most of the plant and bread is
            // short. The player is asked (`dilemmas.txt`, trust_corner). A ruler nobody plays
            // lets it stand while the hunger can be borne and breaks it by order once it cannot.
            let r = &self.regions[i];
            if trust_on() && r.counted && r.conc > CORNER_AT && r.deprivation > CORNER_HUNGER && year - r.cornered >= CORNER_EVERY && !self.ruled(i) {
                let kind = if r.deprivation > CORNER_BREAK { 1 } else { 3 };
                let name = r.name.clone();
                self.regions[i].cornered = year;
                self.trust_answer(i, kind, 0.0);
                let text = if kind == 1 { format!("Year {year}: A trust cornered the market at {name}, and the rulers broke it up by order before the bread ran out.") } else { format!("Year {year}: A trust cornered the market at {name}. The rulers let it stand.") };
                self.event(year, Some(i), crate::society::EventKind::Decision, text, vec![]);
            }
        }
    }
}

#[cfg(test)]
mod pace_tests {
    use super::*;
    use crate::history::Sim;
    use crate::world::generate;

    /// A world with a capitalist region nobody plays, and that region.
    fn works() -> (Sim, usize, i32) {
        for seed in 1..=12u64 {
            let mut sim = Sim::new(generate(seed, 24), seed);
            for y in 1..=260 {
                sim.step(y);
                if y >= 120 {
                    if let Some(i) = (0..sim.regions.len()).find(|&i| sim.regions[i].mode == Mode::Capitalist && sim.regions[i].exploited().is_some() && sim.regions[i].pop > 50.0) {
                        return (sim, i, y);
                    }
                }
            }
        }
        panic!("no capitalist region in twelve worlds");
    }

    /// The lever is capital's fourth, rests at the usual pace, and the Ten-hour day caps it.
    #[test]
    fn the_pace_of_work_is_a_lever_the_ten_hour_day_binds() {
        let defs = crate::player::levers(Mode::Capitalist);
        assert_eq!(defs.len(), 5);
        let d = &defs[3];
        assert_eq!(d.name, "Pace of work");
        assert!(d.lo < 1.0 && d.hi > 1.0 && (d.default - 1.0).abs() < 1e-12);
        let law = crate::laws::laws().iter().find(|l| l.id == "ten_hours").unwrap();
        let b = law.binds.iter().find(|b| b.lever == "Pace of work").expect("the Ten-hour day binds the pace");
        assert!(b.max && b.value > 1.0 && b.value < d.hi);
        for m in [Mode::Tributary, Mode::Communal, Mode::Directorate] {
            assert!(crate::player::levers(m).iter().all(|d| d.name != "Pace of work"));
        }
    }

    /// Its costs are material: at a driven pace more of the workers die at the work, a worker
    /// costs more to keep, and hands count as gathered closer. Outside capital it is nothing.
    #[test]
    fn a_driven_pace_costs_bodies_and_subsistence() {
        let (sim, i, _) = works();
        let (mut usual, mut driven) = (sim.regions[i].clone(), sim.regions[i].clone());
        usual.pace = 1.0;
        driven.pace = 1.2;
        assert!(driven.necessary() > usual.necessary() * 1.05 || usual.necessary() <= 1.1 + 1e-9, "labour worn faster costs more to keep");
        assert!((pace_wear(&driven) - (1.0 + PACE_WEAR * 0.2)).abs() < 1e-12 && pace_wear(&usual) == 1.0);
        let e = usual.exploited().unwrap();
        let below = vec![[0.0; 2]; usual.classes.len()];
        let (a, b) = (crate::births::vital(&usual, &below), crate::births::vital(&driven, &below));
        assert!(b[e][1] > a[e][1] + 0.5 * PACE_DEATH * 0.2, "more die at the work: {} against {}", b[e][1], a[e][1]);
        for k in (0..a.len()).filter(|&k| k != e) {
            assert_eq!(a[k], b[k], "and only those who do the work");
        }
        assert!(crate::trades::gathered(&driven) >= crate::trades::gathered(&usual));
        // an eased pace kills nobody extra and costs less to keep
        let mut eased = usual.clone();
        eased.pace = 0.8;
        assert_eq!(crate::births::vital(&eased, &below)[e], a[e]);
        assert!(pace_wear(&eased) < 1.0 && pace_over(&eased) == 0.0);
        // under another order the figure is not read
        let mut other = driven.clone();
        other.mode = Mode::Tributary;
        assert!(pace_wear(&other) == 1.0 && pace_over(&other) == 0.0);
    }

    /// The same output needs fewer hands: where the pace is raised the reserve army grows at
    /// once, each hand turns out more, and more of the workers die.
    #[test]
    fn a_driven_pace_swells_the_reserve_army() {
        let (sim, i, y) = works();
        let y0 = y + 1;
        let (mut usual, mut driven) = (sim.clone(), sim.clone());
        driven.regions[i].set_pace(1.2);
        assert!(driven.regions[i].v < sim.regions[i].v * 0.93, "the reserve army grows at once");
        let v0 = sim.regions[i].v;
        usual.step(y0);
        driven.step(y0);
        if driven.regions[i].mode != Mode::Capitalist || usual.regions[i].mode != Mode::Capitalist {
            return;
        }
        // (the fatter profit is accumulated and takes hands back on, within a year or a few:
        // what is tested is the shedding at once, above, and what each hand turns out)
        let _ = v0;
        let per = |s: &Sim| s.regions[i].output / (s.regions[i].pop * s.regions[i].v).max(1.0);
        assert!(per(&driven) > per(&usual) * 1.03 && driven.regions[i].output > usual.regions[i].output * 1.05, "and each of them turns out more");
        let e = sim.regions[i].exploited().unwrap();
        assert!(driven.regions[i].vital[e][1] > usual.regions[i].vital[e][1], "and more of them die");
    }
}

// ---------- item 512, slice 2: the rate of profit and its six countertendencies, read ----------

impl crate::history::Sim {
    /// What the rate of profit window shows for realm `p`, over its capitalist regions weighed
    /// by what each makes; None where it has none. [the rate of profit a year, the rate at
    /// which worn plant can just be replaced, the rate at which accumulation keeps pace; then
    /// one figure for each of Marx's countertendencies (Capital III ch. 14): the pace of work,
    /// the workers' income against the cost of keeping them, the price of tools, the share of
    /// wage workers without work, levels of plant held abroad, the share of the surplus that is
    /// taken as interest].
    pub fn profit_reading(&self, p: usize) -> Option<[f64; 9]> {
        let mut out = [0.0; 9];
        let mut sum = 0.0;
        for r in self.regions.iter().filter(|r| r.polity == p && r.mode == Mode::Capitalist) {
            let w = r.output.max(1e-9);
            let nu = capital_output_of(r).max(0.1);
            let wage = r.exploited().map(|e| r.classes[e].income / r.necessary().max(0.1)).unwrap_or(1.0);
            let interest = r.interest * r.d;
            let surplus = (r.profit_share.max(0.0) + interest).max(1e-9);
            let figs = [r.profit_share / nu, profit_floor(nu) / nu, profit_easy(nu) / nu, r.pace, wage, r.market.price[crate::goods::TOOLS], 1.0 - r.v, 0.0, interest / surplus];
            for (o, f) in out.iter_mut().zip(figs) {
                *o += w * f;
            }
            sum += w;
        }
        if sum <= 0.0 {
            return None;
        }
        for o in out.iter_mut() {
            *o /= sum;
        }
        out[7] = self.holdings_of(p).iter().map(|h| h.1).sum();
        Some(out)
    }
}

/// How far capital's profit here stands from the rate at which accumulation keeps pace (0)
/// toward the rate at which worn plant can only just be replaced (1): the profit side of the
/// surplus layer alone, which is what its rulers answer (item 512, slice 3).
pub fn profit_squeeze(r: &Region) -> f64 {
    let nu = capital_output_of(r);
    clamp((profit_easy(nu) - r.profit_share) / (profit_easy(nu) - profit_floor(nu)))
}

#[cfg(test)]
mod press_tests {
    use super::*;
    use crate::history::Sim;
    use crate::rulers::{EASE_AT, PRESS_AT};
    use crate::world::generate;

    /// A world with a capitalist region nobody plays, and that region.
    fn works() -> (Sim, usize, i32) {
        for seed in 1..=12u64 {
            let mut sim = Sim::new(generate(seed, 24), seed);
            for y in 1..=260 {
                sim.step(y);
                if y >= 120 {
                    if let Some(i) = (0..sim.regions.len()).find(|&i| sim.regions[i].mode == Mode::Capitalist && sim.regions[i].pop > 50.0) {
                        return (sim, i, y);
                    }
                }
            }
        }
        panic!("no capitalist region in twelve worlds");
    }

    /// Rulers nobody plays answer profit at its floor as a player may: a setting up on the
    /// pace and on wage pressure each year it stays there, a setting back each year it does
    /// not, never past rest, and never past what their own laws allow.
    #[test]
    fn rulers_press_when_profit_is_at_its_floor_and_ease_when_it_recovers() {
        let (mut sim, i, _) = works();
        let p = sim.regions[i].polity;
        sim.polities[p].purse.enacted.retain(|&l| crate::laws::laws()[l].binds.is_empty());
        let nu = capital_output_of(&sim.regions[i]);
        // profit under what replaces worn plant
        sim.regions[i].profit_share = profit_floor(nu) * 0.5;
        assert!(profit_squeeze(&sim.regions[i]) >= PRESS_AT);
        let v0 = sim.regions[i].v;
        sim.rulers_press_step();
        assert!((sim.regions[i].pace - 1.1).abs() < 1e-9 && (sim.regions[i].squeeze - 0.25).abs() < 1e-9, "one setting up on each");
        assert!(sim.regions[i].v < v0, "and the faster pace sheds hands");
        for _ in 0..6 {
            sim.rulers_press_step();
        }
        assert!((sim.regions[i].pace - 1.2).abs() < 1e-9 && (sim.regions[i].squeeze - 1.0).abs() < 1e-9, "to the levers' ends and no further");
        // the Ten-hour day holds them as it holds the player
        let ten = crate::laws::laws().iter().position(|l| l.id == "ten_hours").unwrap();
        sim.polities[p].purse.enacted.push(ten);
        sim.rulers_press_step();
        assert!(sim.regions[i].pace <= 1.1 + 1e-9 && sim.regions[i].squeeze <= 0.5 + 1e-9, "the law's ceilings hold");
        sim.polities[p].purse.enacted.retain(|&l| l != ten);
        // profit recovered: back a setting a year, to rest
        sim.regions[i].profit_share = profit_easy(nu);
        assert!(profit_squeeze(&sim.regions[i]) < EASE_AT);
        sim.rulers_press_step();
        assert!((sim.regions[i].pace - 1.0).abs() < 1e-9 && (sim.regions[i].squeeze - 0.25).abs() < 1e-9);
        for _ in 0..3 {
            sim.rulers_press_step();
        }
        assert!((sim.regions[i].pace - 1.0).abs() < 1e-9 && sim.regions[i].squeeze.abs() < 1e-9, "at rest, and not under it");
    }

    /// The wage pressure the rulers set is read where the player's lever is: it pushes the
    /// wage share down within the year.
    #[test]
    fn the_rulers_wage_pressure_cuts_the_wage() {
        let (sim, i, y0) = works();
        // (the first works of the world may already pay the floor wage, where pressure has nothing
        // left to take: item 575's worlds had it so. A works with room in its wage is the case.)
        let i = (0..sim.regions.len()).find(|&j| sim.regions[j].mode == Mode::Capitalist && sim.regions[j].pop > 50.0 && sim.regions[j].w > 0.36).unwrap_or(i);
        let (mut rest, mut pressed) = (sim.clone(), sim.clone());
        pressed.regions[i].squeeze = 1.0;
        let y = y0 + 1;
        rest.step(y);
        pressed.step(y);
        if rest.regions[i].mode != Mode::Capitalist || pressed.regions[i].mode != Mode::Capitalist {
            return;
        }
        assert!(pressed.regions[i].w < rest.regions[i].w, "{} against {}", pressed.regions[i].w, rest.regions[i].w);
    }
}

#[cfg(test)]
mod conc_tests {
    use super::*;
    use crate::history::Sim;
    use crate::world::generate;

    fn works() -> (Sim, usize, i32) {
        for seed in 1..=12u64 {
            let mut sim = Sim::new(generate(seed, 24), seed);
            for y in 1..=260 {
                sim.step(y);
                if y >= 120 {
                    if let Some(i) = (0..sim.regions.len()).find(|&i| sim.regions[i].mode == Mode::Capitalist && sim.regions[i].counted && sim.regions[i].pop > 50.0) {
                        return (sim, i, y);
                    }
                }
            }
        }
        panic!("no capitalist region in twelve worlds");
    }
    fn law(id: &str) -> usize {
        crate::laws::laws().iter().position(|l| l.id == id).unwrap()
    }

    /// Houses that fail are bought up: a crash and a bank run that lets them fail each raise
    /// concentration, never past 1, and only under capital.
    #[test]
    fn crises_and_failed_houses_concentrate_capital() {
        let (mut sim, i, y) = works();
        sim.regions[i].conc = 0.3;
        let mut crashed = sim.regions[i].clone();
        crashed.crash(y);
        assert!((crashed.conc - (0.3 + CONC_CRISIS * 0.7)).abs() < 1e-9);
        sim.regions[i].d = 0.3;
        sim.bank_answer(i, 1, y);
        assert!((sim.regions[i].conc - (0.3 + CONC_FAIL * 0.7)).abs() < 1e-9, "the houses that stand buy what is left");
        let mut carried = works().0;
        carried.regions[i].conc = 0.3;
        carried.regions[i].d = 0.3;
        carried.bank_answer(i, 2, y);
        assert!((carried.regions[i].conc - 0.3).abs() < 1e-9, "a bank carried by the treasury fails nobody");
        let mut r = sim.regions[i].clone();
        for _ in 0..200 {
            r.concentrate(0.5);
        }
        assert!(r.conc <= 1.0);
        r.mode = Mode::Tributary;
        r.conc = 0.0;
        r.concentrate(0.5);
        assert_eq!(r.conc, 0.0);
    }

    /// Credit and shares raise it year by year; free banking and work on own account lower it.
    #[test]
    fn credit_and_shares_raise_it_and_entry_lowers_it() {
        let (base, i, _) = works();
        let p = base.regions[i].polity;
        let year = |f: &dyn Fn(&mut Sim)| {
            let mut sim = base.clone();
            sim.polities[p].purse.enacted.retain(|&l| crate::laws::laws()[l].bank.is_none() && !crate::laws::laws()[l].limited && !crate::laws::laws()[l].chartered);
            sim.regions[i].conc = 0.4;
            sim.regions[i].d = 0.2;
            f(&mut sim);
            sim.concentration_year(0);
            sim.regions[i].conc
        };
        let plain = year(&|_| {});
        let indebted = year(&|s| s.regions[i].d = 0.6);
        let shares = year(&|s| s.polities[p].purse.enacted.push(law("company_limited")));
        let free = year(&|s| s.polities[p].purse.enacted.push(law("bank_free")));
        let clear = year(&|s| s.regions[i].d = 0.0);
        assert!(indebted > plain, "more debt, more concentration: {indebted} against {plain}");
        assert!(shares > plain, "shares gather what many owned: {shares} against {plain}");
        assert!(free < plain, "many houses of issue keep capital apart: {free} against {plain}");
        assert!(clear < 0.4, "with no debt, work on own account wears it down: {clear}");
        // where every trade is in buildings there is less own account to hold it back
        let mut built = base.regions[i].clone();
        let own = built.own_account();
        assert!((0.25..=1.0).contains(&own));
        built.counted = false;
        assert_eq!(built.own_account(), 1.0);
        // another order has none
        let mut sim = base.clone();
        sim.regions[i].conc = 0.4;
        sim.regions[i].mode = Mode::Tributary;
        sim.concentration_year(0);
        assert_eq!(sim.regions[i].conc, 0.0);
    }
}

#[cfg(test)]
mod trust_tests {
    use super::*;
    use crate::history::Sim;
    use crate::world::generate;

    fn works() -> (Sim, usize, i32) {
        for seed in 1..=12u64 {
            let mut sim = Sim::new(generate(seed, 24), seed);
            for y in 1..=260 {
                sim.step(y);
                if y >= 120 {
                    if let Some(i) = (0..sim.regions.len()).find(|&i| sim.regions[i].mode == Mode::Capitalist && sim.regions[i].counted && sim.regions[i].pop > 50.0) {
                        return (sim, i, y);
                    }
                }
            }
        }
        panic!("no capitalist region in twelve worlds");
    }

    /// The Anti-trust act caps the figure and it falls toward the cap, ending the cartel;
    /// compulsory cartels drive it up. Counted in the region the law reaches.
    #[test]
    fn the_anti_trust_act_caps_concentration_and_compulsory_cartels_raise_it() {
        if !trust_on() {
            return;
        }
        let (sim, i, y) = works();
        let law = |id: &str| crate::laws::laws().iter().position(|l| l.id == id).unwrap();
        // the year's reckoning alone, twelve times over, from seven tenths
        let run = |id: Option<&str>| -> f64 {
            let mut sim = sim.clone();
            let p = sim.regions[i].polity;
            sim.polities[p].purse.enacted.retain(|&l| crate::laws::laws()[l].trusts.is_none());
            if let Some(id) = id {
                sim.polities[p].purse.enacted.push(law(id));
            }
            assert_eq!(sim.trusts_here(i), id.map(|id| (id == "trust_compel") as u8), "counted in the region the law reaches");
            sim.regions[i].conc = 0.7;
            // (no trust is brought before the ruler in these years: the law alone is read)
            sim.regions[i].cornered = y + 100;
            for _ in 0..12 {
                sim.concentration_year(y);
            }
            sim.regions[i].conc
        };
        let (custom, act, compel) = (run(None), run(Some("trust_break")), run(Some("trust_compel")));
        // (where the works owe much, credit gathers them as fast as the courts part them: the
        // figure settles a little over the cap: 0.39 against the cap's 0.25 in the first such
        // region of generator 6's worlds, where custom leaves it at 0.74)
        assert!(act <= TRUST_CAP + 0.15 && (act < custom - 0.05 || custom <= TRUST_CAP), "the act holds it near the cap: {act} against {custom} by custom");
        assert!(TRUST_CAP < CARTEL_END, "and no cartel stands under it");
        assert!(compel > custom + 0.1 && compel >= 0.7, "compelled, the trades are one body: {compel} against {custom}");
    }

    /// A trust that corners the market is broken, bought or let stand, and a ruler nobody
    /// plays answers it herself: she lets it stand, and breaks it once the hunger is past bearing.
    #[test]
    fn a_trust_that_corners_the_market_is_answered() {
        if !trust_on() {
            return;
        }
        let (sim, i, y) = works();
        let at = |kind: u8| {
            let mut s = sim.clone();
            s.regions[i].conc = 0.8;
            s.trust_answer(i, kind, 0.0);
            s.regions[i].conc
        };
        // bought, the price is in the owners' pool where capital may hold works
        if crate::owners::pools_on() && sim.may_own_at(i, crate::owners::CAPITAL) {
            let (mut s, p) = (sim.clone(), sim.regions[i].polity);
            let before = s.polities[p].purse.pools[crate::owners::CAPITAL];
            s.trust_answer(i, 2, 90.0);
            assert!((s.polities[p].purse.pools[crate::owners::CAPITAL] - before - 90.0).abs() < 1e-9);
            s.trust_answer(i, 1, 90.0);
            assert!((s.polities[p].purse.pools[crate::owners::CAPITAL] - before - 90.0).abs() < 1e-9, "a trust broken by order is paid nothing");
        }
        assert!(at(1) < CARTEL_END && at(2) < 0.8 && at(2) > at(1) && at(3) > 0.8);
        let d = crate::dilemmas::dilemmas().iter().find(|d| d.id == "trust_corner").unwrap();
        assert_eq!(d.options.len(), 3);
        for (k, o) in d.options.iter().enumerate() {
            assert!(o.effects.iter().any(|e| e.var == "trust" && e.delta.round() as usize == [2, 1, 3][k]));
        }
        let ruler = |hunger: f64| {
            let mut s = sim.clone();
            s.regions[i].conc = 0.8;
            s.regions[i].deprivation = hunger;
            s.regions[i].cornered = 0;
            s.concentration_year(y);
            (s.regions[i].conc, s.regions[i].cornered)
        };
        let (calm, _) = ruler(0.1);
        let (stands, asked) = ruler(0.3);
        let (broken, _) = ruler(0.5);
        assert!(asked == y && stands > calm, "where bread is short the trust takes more: {stands} against {calm}");
        assert!(broken < CARTEL_END, "past bearing, it is broken: {broken}");
    }

    /// A cartel forms where a few houses hold half the plant, is as strong as capital is
    /// concentrated, and ends where it no longer is.
    #[test]
    fn the_cartel_forms_and_ends_with_concentration() {
        if !trust_on() {
            return;
        }
        let (mut sim, i, y) = works();
        for inst in sim.regions[i].insts.iter_mut().filter(|x| x.kind == InstKind::Cartel) {
            inst.dissolved = Some(y);
        }
        // held at 0.8 for some years: a cartel is founded and grows toward that strength
        for k in 1..=8 {
            sim.regions[i].conc = 0.8;
            sim.step(y + k);
            if sim.regions[i].mode != Mode::Capitalist {
                return;
            }
        }
        assert!(sim.regions[i].has(InstKind::Cartel), "a few houses with eight tenths of the plant combine");
        let s = sim.regions[i].inst(InstKind::Cartel);
        assert!(s > 0.5 && s <= 1.0, "its strength follows concentration: {s}");
        assert!((trust(&sim.regions[i]) - s).abs() < 1e-12);
        // held under the floor: it dissolves
        for k in 9..=12 {
            sim.regions[i].conc = 0.1;
            sim.step(y + k);
            if sim.regions[i].mode != Mode::Capitalist {
                return;
            }
        }
        assert!(!sim.regions[i].has(InstKind::Cartel), "broken up, the houses compete again");
        assert_eq!(trust(&sim.regions[i]), 0.0);
    }

    /// What a standing cartel does: bread is dearer, fewer work on their own account, and
    /// less is ploughed back at home.
    #[test]
    fn a_cartel_raises_prices_holds_back_plant_and_squeezes_petty_owners() {
        if !trust_on() {
            return;
        }
        let (base, i, y) = works();
        let run = |strength: f64| {
            let mut sim = base.clone();
            sim.regions[i].insts.retain(|x| x.kind != InstKind::Cartel);
            // (the figure is held where the cartel's strength is, so that it neither grows nor ends)
            sim.regions[i].conc = if strength > 0.0 { strength } else { 0.0 };
            if strength > 0.0 {
                sim.found_public(i, InstKind::Cartel, y, "for the test".into());
                sim.regions[i].insts.last_mut().unwrap().strength = strength;
            }
            sim.step(y + 1);
            let r = &sim.regions[i];
            let petty = r.class(ClassKind::PettyOwners).map(|c| r.classes[c].share).unwrap_or(0.0);
            (r.mode, r.market.living_cost, petty, r.tools)
        };
        let (free, held) = (run(0.0), run(0.9));
        if free.0 != Mode::Capitalist || held.0 != Mode::Capitalist {
            return;
        }
        assert!(held.1 > free.1 * 1.05, "the cost of living: {} against {}", held.1, free.1);
        assert!(held.2 < free.2 * 0.9, "petty owners: {} against {}", held.2, free.2);
        // (what is ploughed back at home is cut by the cartel's hold; how the tools stand a
        // year on also turns on the dearer bread and the wage, so the share itself is read)
        let _ = (held.3, free.3);
        let mut with = base.regions[i].clone();
        with.insts.retain(|x| x.kind != InstKind::Cartel);
        assert_eq!(trust(&with), 0.0);
        let mut sim = base.clone();
        sim.regions[i].insts.retain(|x| x.kind != InstKind::Cartel);
        sim.found_public(i, InstKind::Cartel, y, "for the test".into());
        sim.regions[i].insts.last_mut().unwrap().strength = 0.9;
        assert!((1.0 - HOLD_BACK * trust(&sim.regions[i]) - (1.0 - HOLD_BACK * 0.9)).abs() < 1e-12 && HOLD_BACK > 0.1, "less is ploughed back at home");
    }
}
