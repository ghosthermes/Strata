//! The codex's figures (item 1099), read out of the engine when the page is built.
//!
//! Thesis: the exact rules want their numbers written out. Counter: fifty numbers in the page's
//! words had gone stale by 24 December, because a number copied is a number forgotten. Synthesis:
//! `text/codex.txt` names the figure and the build fills it in. `{hold_years}` is the number,
//! `{pool%}` the number as a percentage, `{custom-%}` what it leaves of a whole, `{taxed_arms+%}`
//! how far it stands over one, `{bought_out*}` a share written as points of 100. A name the engine does not have stops the build.
//!
//! Whole tables (levers, decisions, laws, programmes, works, buildings, acts) come the same way.

use strata_sim::*;

macro_rules! figs {
    ($n:expr; $($k:literal => $v:expr),* $(,)?) => { match $n { $($k => Some($v as f64),)* _ => None } };
}

fn value(name: &str) -> Option<f64> {
    let b = balance::sheet();
    figs![name;
        // the clock, crises and want
        "hold_years" => triangles::HOLD_YEARS, "custom" => triangles::CUSTOM, "enough" => history::ENOUGH_SHARE,
        "custom_years_up" => b.custom_years_up, "custom_years_down" => b.custom_years_down, "want_memory" => b.want_memory, "want_wear" => b.want_wear,
        "tighten" => triangles::LORDS_TIGHTEN, "give_way" => triangles::LORDS_GIVE_WAY, "landlord_road" => enclosure::LANDLORD_ROAD,
        "enclosed_max" => enclosure::MAX, "plots_years" => b.plots_years,
        // reigns
        "legacy_aim_1" => player::LEGACY_AIM[0], "legacy_aim_2" => player::LEGACY_AIM[1], "legacy_aim_3" => player::LEGACY_AIM[2],
        "legacy_work" => player::LEGACY_WORK, "legacy_law" => player::LEGACY_LAW, "legacy_region" => player::LEGACY_REGION, "legacy_fed" => player::LEGACY_FED,
        "toll_year" => player::TOLL_YEAR, "toll_blow" => player::TOLL_BLOW, "estate_wear" => player::ESTATE_WEAR,
        "quiet_want" => b.prog_quiet_want, "quiet_unrest" => b.prog_quiet_unrest, "line_unrest" => b.prog_line_unrest,
        "start_treasury" => rulers::START,
        // levers
        "turn_days" => player::TURN_DAYS, "turn_most" => 1.0 + player::TURN_RESIST,
        // causes
        "climb_strike" => causes::CLIMB[0], "climb_rising" => causes::CLIMB[1], "sponsor" => causes::SPONSOR_COST,
        "strike_months" => b.strike_months, "strike_regroup" => b.strike_regroup, "rising_spent" => b.rising_spent,
        "rising_costs" => b.rising_costs_strength,
        "buy_base" => b.buyoff_cost_base, "buy_more" => b.buyoff_cost_strength, "buy_cut" => b.buyoff_cut, "bought_headless" => causes::BOUGHT_HEADLESS, "spurned" => causes::SPURNED,
        "send_base" => b.repress_cost_base, "send_more" => b.repress_cost_strength, "send_cut" => b.repress_cut,
        "struck_strike" => plant::STRUCK[0], "struck_rising" => plant::STRUCK[1],
        // moving
        "move_cap" => migration::CAP, "refugees" => migration::REFUGEES, "road" => migration::ROAD, "papers" => migration::PAPERS_EXIT, "carry" => skills::CARRY,
        // the market and buildings
        "levy" => goods::TAKE[1], "levy_hard" => goods::TAKE[2], "levy_pays" => goods::LEVY_PAYS, "levy_pays_lords" => goods::LEVY_PAYS_LORDS, "aid" => goods::SUBSIDY[1], "aid_heavy" => goods::SUBSIDY[2],
        "duty_lets_in" => customs::lets_in(1), "bounty_one" => customs::bounty(-1).0 - 1.0, "bounty_one_pays" => customs::bounty(-1).1, "bounty_two" => customs::bounty(-2).0 - 1.0, "bounty_two_pays" => customs::bounty(-2).1,
        "accord_years" => accords::TERM, "accord_most" => accords::MOST, "door_goods" => accords::DOOR_GOODS, "w_door" => war::W_DOOR,
        "tariff_open" => goods::TARIFF_OPEN, "tolls_open" => goods::TOLLS_OPEN, "toll" => goods::TOLL, "shelter" => goods::SPITE,
        "hands" => plant::HANDS, "pit_hands" => plant::HANDS * plant::PIT, "usual" => plant::HOUSED0, "at_home" => plant::COTTAGE, "housed" => plant::HOUSED,
        "scale" => plant::SCALE, "scale_max" => plant::SCALE_MAX, "sites_base" => b.sites_base, "queue" => plant::QUEUE, "works_most" => works::MAX_LEVEL,
        "method_tools" => plant::METHOD_TOOLS[1], "method_power" => plant::METHOD_TOOLS[2], "yield_tools" => plant::METHOD_YIELD[1], "yield_power" => plant::METHOD_YIELD[2],
        "school_tools" => works::SCHOOL_TOOLS, "leak" => skills::LEAK, "partner_shut" => skills::SHUT,
        // money and owners
        "hoard" => history::Sim::HOARD, "credit_months" => debt::CREDIT_MONTHS, "interest" => debt::INTEREST, "shut_years" => debt::SHUT_YEARS,
        "pool" => owners::POOL, "remember" => owners::REMEMBER, "bought_out" => owners::BOUGHT_OUT, "bought_cheap" => owners::BOUGHT_CHEAP,
        "abs_rent" => triangles::ABS_RENT, "lease_years" => triangles::LEASE_YEARS, "land_tax" => triangles::LAND_TAX, "nation_yearly" => triangles::NATION_YEARLY,
        "seize_at" => abroad::SEIZE_AT, "seized_years" => abroad::SEIZED_YEARS, "aristocracy" => triangles::ARISTOCRACY,
        // laws
        "backing" => laws::BACKING, "push" => laws::PUSH, "propose_cost" => laws::PROPOSE_COST, "push_cost" => laws::PUSH_COST, "league_pull" => laws::LEAGUE_PULL, "league_cap" => laws::LEAGUE_CAP, "marginal" => laws::MARGINAL,
        "bloc_weight" => laws::BLOC_WEIGHT, "bloc_wait" => laws::BLOC_WAIT, "bloc_max" => laws::BLOC_MAX, "repeal" => laws::REPEAL, "standing" => laws::STANDING, "promise_years" => laws::PROMISE_YEARS,
        "clout_property" => laws::CLOUT_PROPERTY * 2.0, "clout_means" => laws::CLOUT_MEANS * 2.0, "clout_numbers" => laws::CLOUT_NUMBERS * 2.0,
        // ideas
        "organic" => superstructure::ORGANIC, "collect_floor" => superstructure::COLLECT_FLOOR, "force_top" => superstructure::FORCE_TOP, "force_floor" => superstructure::FORCE_TOP - 1.0,
        "keep" => superstructure::KEEP, "raise" => superstructure::RAISE, "keep_ceiling" => superstructure::CEILING_SHARE, "strata_grow" => superstructure::GROW, "strata_shrink" => superstructure::SHRINK, "retire" => superstructure::RETIRE,
        "congress_every" => doctrine::EVERY, "amends" => doctrine::AMENDS, "amend_cost" => doctrine::COST, "schism_steps" => doctrine::SCHISM,
        // regions
        "kept_custom" => tiers::LEGAL_CUSTOM, "kept_held" => tiers::LEGAL_HELD, "kept_let_go" => tiers::LEGAL_LET_GO, "kept_min" => tiers::KEPT_MIN, "kept_max" => tiers::KEPT_MAX, "kept_rate" => tiers::KEPT_RATE,
        "tier_defies" => b.tier_defies, "tier_force" => b.tier_force,
        // questions
        "question_chance" => b.question_chance, "question_gap" => b.question_gap, "answer_stands" => dilemmas::STANDS, "linger" => dilemmas::LINGER, "linger_years" => dilemmas::LINGER_YEARS, "reel_blow" => dilemmas::REEL_BLOW, "reel_keep" => dilemmas::REEL_KEEP, "calm_from" => b.calm_from,
        // the last act
        "last_base" => b.last_fight_base, "last_org" => b.last_fight_org, "last_force" => b.last_fight_repression, "last_unrest" => b.last_fight_unrest, "last_hold_org" => b.last_hold_org, "last_hold_years" => b.last_hold_years,
        "last_fall_tools" => b.last_fall_tools, "last_fall_treasury" => b.last_fall_treasury, "last_share" => b.last_bargain_share, "last_cap" => b.last_bargain_cap, "last_bargain_unrest" => b.last_bargain_unrest, "last_aside_unrest" => b.last_aside_unrest,
        // war
        "crisis_months" => war::CRISIS_YEARS * 12.0, "fuel_short" => war::MUNITIONS_SHORT, "ore_short" => war::MUNITIONS_ORE_SHORT, "occupied" => war::OCCUPIED_OUTPUT, "requisition" => war::REQUISITION,
        "w_humble" => war::W_HUMBLE, "w_rights" => war::W_RIGHTS, "w_pay" => war::W_PAY, "w_province" => war::W_PROVINCE, "w_subject" => war::W_SUBJECT, "w_regime" => war::W_REGIME, "w_annex" => war::W_ANNEX, "land_front" => war::LAND_FRONT * 100.0,
        "truce" => war::TRUCE, "humbled_truce" => war::HUMBLED_TRUCE, "humbled_org" => war::HUMBLED_ORG, "tribute_subject" => war::SUBJECT_TRIBUTE, "subject_break" => war::SUBJECT_BREAK, "subject_odds" => war::SUBJECT_BREAK_ODDS,
        "league_at" => war::LEAGUE_AT, "league_odds" => war::LEAGUE_ODDS, "infamy_fades" => 1.0 / war::FADES, "hold_infamy" => war::HOLD_INFAMY, "raid_infamy" => war::RAID_INFAMY, "terror_infamy" => war::TERROR_INFAMY,
        "turn_will" => war::TURN_WILL, "turn_soldiers" => war::TURN_SOLDIERS, "turn_clarity" => war::TURN_CLARITY, "turn_odds" => war::MUTINY_ODDS,
        "plan_months" => war::PLAN_YEARS * 12.0, "plan_change" => war::PLAN_CHANGE, "attrition" => war::ATTRITION_STRENGTH,
        // alarm
        "lead_full" => war::LEAD_FULL, "alarm_arms" => war::ALARM_ARMS * history::ARMS_LEVY, "alarm_odds" => 1.0 + war::ALARM_ODDS, "alarm_embargo" => war::ALARM_EMBARGO, "alarm_join" => war::ALARM_JOIN, "arms_levy" => history::ARMS_LEVY,
        // land, people, the other rulers
        "famine" => triangles::FAMINE, "starve_death" => births::STARVE_DEATH, "water_cut" => births::WATER_CUT,
        "reserve_months" => rulers::RESERVE_MONTHS, "build_share" => rulers::BUILD_SHARE, "fund_years" => rulers::FUND_YEARS,
        // the kinds of ruler
        "want_limit" => triangles::WANT_LIMIT, "idle_limit" => triangles::IDLE_LIMIT,
        "cartel_at" => triangles::CARTEL_AT, "cartel_end" => triangles::CARTEL_END, "cartel_price" => triangles::MONOPOLY_PRICE, "cartel_holds" => triangles::HOLD_BACK, "conc_crisis" => triangles::CONC_CRISIS,
        "pace_shed" => triangles::PACE_SHED, "call_debt" => debt::CALL_DEBT,
    ]
}

fn number(x: f64) -> String {
    let s = format!("{:.2}", x);
    let s = s.trim_end_matches('0').trim_end_matches('.');
    // thousands apart, as the page writes them
    let (whole, rest) = s.split_once('.').map(|(a, b)| (a, format!(".{b}"))).unwrap_or((s, String::new()));
    let mut out = String::new();
    for (i, c) in whole.chars().enumerate() {
        if i > 0 && (whole.len() - i) % 3 == 0 && !out.ends_with('-') {
            out.push(',');
        }
        out.push(c);
    }
    out + &rest
}
fn percent(x: f64) -> String {
    format!("{}%", number((x * 1000.0).round() / 10.0))
}

/// A line of the codex with its figures filled in.
pub fn fill(line: &str) -> String {
    let mut out = String::new();
    let mut rest = line;
    while let Some(a) = rest.find('{') {
        let z = a + rest[a..].find('}').unwrap_or_else(|| panic!("codex.txt: a {{ with no }}: {line}"));
        let key = &rest[a + 1..z];
        let (name, how) = match key {
            k if k.ends_with("-%") => (&k[..k.len() - 2], 2),
            k if k.ends_with("+%") => (&k[..k.len() - 2], 3),
            k if k.ends_with('*') => (&k[..k.len() - 1], 4),
            k if k.ends_with('%') => (&k[..k.len() - 1], 1),
            k => (k, 0),
        };
        let v = value(name).unwrap_or_else(|| panic!("codex.txt: no figure called `{name}`: {line}"));
        out.push_str(&rest[..a]);
        out.push_str(&match how {
            1 => percent(v),
            2 => percent(1.0 - v),
            3 => percent(v - 1.0),
            4 => number((v * 1000.0).round() / 10.0),
            _ => number(v),
        });
        rest = &rest[z + 1..];
    }
    out + rest
}

const MODES: [society::Mode; 5] = [society::Mode::Tributary, society::Mode::Capitalist, society::Mode::Communal, society::Mode::Directorate, society::Mode::Collapsed];

/// One row of a table: `[order or -1, name, figures, words]`.
type Row = (i32, String, String, String);

/// The engine's own lists, by the name an entry asks for them under (`table = works`).
pub fn tables() -> Vec<(&'static str, Vec<Row>)> {
    let row = |m: i32, a: &str, b: String, c: &str| (m, a.to_string(), b, c.to_string());
    let works = works::DEFS.iter().map(|d| row(-1, d.name, format!("costs {}, takes {} months", number(d.cost * d.months), number(d.months)), &format!("{}.", d.effects))).collect();
    let buildings = plant::DEFS.iter().map(|d| row(-1, d.name, format!("costs {}, takes {} months", number(d.cost * d.months), number(d.months)), d.help)).collect();
    let acts = acts::ACTS.iter().map(|a| row(-1, a.name, format!("{}, again after {} months", if a.cost > 0.0 { format!("costs {}", number(a.cost)) } else { "free".into() }, a.rest), &format!("{}.", a.effects))).collect();
    let mut levers = vec![];
    let mut decisions = vec![];
    let mut programmes = vec![];
    for m in MODES {
        let mi = m as i32;
        for l in player::levers(m) {
            // (the five settings, as the page spaces them: `stepVals`, page/12-politics.js)
            let (lo, hi, d) = (l.lo, l.hi, l.default);
            let v = if d > lo && d < hi { [lo, (lo + d) / 2.0, d, (d + hi) / 2.0, hi] } else { [0.0, 0.25, 0.5, 0.75, 1.0].map(|k| lo + (hi - lo) * k) };
            levers.push(row(mi, l.name, v.map(percent).join(", "), l.help));
        }
        for d in player::decisions().iter().filter(|d| d.modes.contains(&m)) {
            let need = if d.tools > 0.0 { format!(", needs {} tools a head", number(d.tools)) } else { String::new() };
            decisions.push(row(mi, &d.label, if d.cost > 0.0 { format!("costs {}, again after {} years{}", number(d.cost), d.cooldown, need) } else { format!("free, again after {} years{}", d.cooldown, need) }, ""));
        }
        if m != society::Mode::Collapsed {
            let tiers = player::aim_tiers(m);
            for p in programme::programmes(m) {
                use programme::{Aim, Ease};
                let aims: Vec<String> = p.aims.iter().map(|a| match *a {
                    Aim::Line(k) => format!("goal number ×{}", number(tiers[k])),
                    Aim::Laws(n) => format!("{n} laws"),
                    Aim::Quiet(n) => format!("{n} quiet years"),
                    Aim::Land(1) => "1 region gained".into(),
                    Aim::Land(n) => format!("{n} regions gained"),
                    Aim::People(x) => format!("{} more people", percent(x - 1.0)),
                    Aim::NoBlow(n) => format!("{n} years in a row with no disaster"),
                    Aim::Fed(x) => format!("{} more people fed or freed", number(x)),
                }).collect();
                let b = balance::sheet();
                let ease = match p.ease {
                    Ease::Works => format!("Building costs {} less", percent(1.0 - b.prog_works)),
                    Ease::Bills => format!("Laws that are moving forward move {} faster", percent(b.prog_bills - 1.0)),
                    Ease::Crisis => format!("{} of the crises that would hit you pass by", percent(1.0 - b.prog_crisis)),
                };
                programmes.push(row(mi, p.name, String::new(), &format!("Aims: {}. {}. {} cannot go {} its usual setting.", aims.join(", then "), ease, p.bind.0, if p.bind.1 { "above" } else { "below" })));
            }
        }
    }
    let laws = laws::laws().iter().flat_map(|l| l.modes.iter().map(move |&m| (m as i32, l.label.clone(), l.group.clone(), l.text.clone()))).collect();
    vec![("works", works), ("buildings", buildings), ("acts", acts), ("levers", levers), ("decisions", decisions), ("programmes", programmes), ("laws", laws)]
}
