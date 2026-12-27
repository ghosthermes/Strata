//! The balance sheet (item 570): the figures tuned for how the game plays, read from
//! `data/balance.txt`.
//!
//! Thesis: a figure sits beside the rule it feeds, where its reasons are written. Counter
//! (Ghosthermes, 2026-12-22: "we can tweak the balance without adjusting the determinism of the
//! engine, so rebalancing on each update isnt a nightmare"): then every rebalance is a hunt
//! through the rules, and a tuning change reads in the diff like a change of rule. Synthesis:
//! the rule stays where it is and names its figure; the figure lives on one sheet. The sheet is
//! compiled in, so a build has one balance and the same seed gives the same history.
//!
//! `STRATA_BALANCE="name=value,name=value"` overrides figures for one native run, to measure a
//! change before it is written down. The browser build has no environment and reads the sheet
//! alone.

macro_rules! sheet {
    ($($name:ident),* $(,)?) => {
        /// Every figure on the sheet, by name.
        #[derive(Clone, Debug)]
        pub struct Sheet { $(pub $name: f64),* }
        /// The names the engine reads: the sheet must give each of them, and nothing else.
        pub const NAMES: &[&str] = &[$(stringify!($name)),*];
        impl Sheet {
            fn from(get: &dyn Fn(&str) -> f64) -> Sheet { Sheet { $($name: get(stringify!($name))),* } }
            /// A figure by its name, for the data files: an effect written `tools @closed_borders_tools`
            /// takes its number from the sheet (`scriptlets::effects`).
            pub fn named(&self, name: &str) -> Option<f64> {
                match name { $(stringify!($name) => Some(self.$name),)* _ => None }
            }
        }
    };
}

sheet!(
    custom_years_up,
    custom_years_down,
    question_chance,
    question_gap,
    reel_spares,
    calm_from,
    calm_adds,
    strike_months,
    strike_regroup,
    rising_spent,
    last_fight_base,
    last_fight_org,
    last_fight_repression,
    last_fight_unrest,
    last_hold_org,
    last_hold_unrest,
    last_hold_years,
    last_fall_tools,
    last_fall_treasury,
    last_bargain_share,
    last_bargain_cap,
    last_bargain_reeling,
    last_bargain_unrest,
    last_aside_unrest,
    last_aside_reeling,
    prog_works,
    prog_bills,
    prog_crisis,
    prog_quiet_want,
    prog_quiet_unrest,
    prog_line_unrest,
    strike_costs_strength,
    strike_leaves_org,
    rising_costs_strength,
    rising_leaves_org,
    rising_leaves_sway,
    bread_concession,
    buyoff_cut,
    repress_cut,
    closed_borders_tools,
    buyoff_cost_base,
    buyoff_cost_strength,
    repress_cost_base,
    repress_cost_strength,
    sites_base,
    sites_per_region,
    corvee_capacity, corvee_tools, combination_org, emergency_org, short_week_tools, staple_tools, kings_peace_unity, one_man_tools, papers_tools, state_press_clarity, established_church_clarity, plan_reserve_bread, extra_shift_tools, glut_wage_cut_bread, glut_write_off_tools, engineers_struck_tools, lower_quota_tools, board_seat_org, virgin_lands_capacity, new_commons_tools,
    party_propaganda, party_org_ruling, literacy_info, literacy_skill, revival_propaganda, closed_list_unrest, settle_tools, press_licensing_clarity, rival_shrine_unity, port_draws_people, arrivals_work_wage, arrivals_work_v, arrivals_work_bread, union_known_wage, union_known_bread, raise_wage, raise_bread, grades_wage, grades_bread, general_met_grip, turned_back_v, turned_back_hunger, pace_low,
    inherited_floors,
    want_memory, want_wear, want_worn_most, want_turns, causes_pass, water_saves,
    reign_arc, toleration_org,
    plots_yield, plots_years, plots_custom,
    customs_by_good, duty_lets_in, bounty_widens, bounty_pays, bounty_outlet, duty_draws, bounty_draws, customs_side, customs_clout, accords, accord_widens, accord_draws, accord_reach, accord_plan, accord_own_plan, accord_rulers, accord_anger, accord_cheer, leans, lean_war, press_base, press_lean, press_rulers, drain_cause, drain_reach, open_door, carry_pays, carry_most, standing_pays, forge_gain,
    binding_plan_tools, tier_keeps, tier_org, tier_defies, tier_force, tier_hold, tier_law, tier_held_org, tier_charter,
);

const SOURCE: &str = include_str!("../data/balance.txt");

/// The `name = value` lines of a sheet's text.
pub fn parse(text: &str) -> Result<Vec<(String, f64)>, String> {
    let mut out: Vec<(String, f64)> = vec![];
    for line in text.lines().map(str::trim).filter(|l| !l.is_empty() && !l.starts_with('#')) {
        let (name, value) = line.split_once('=').ok_or_else(|| format!("balance: no '=' in `{line}`"))?;
        let (name, value) = (name.trim(), value.trim());
        let v: f64 = value.parse().map_err(|_| format!("balance: `{value}` is not a number, for {name}"))?;
        if !v.is_finite() {
            return Err(format!("balance: {name} is not finite"));
        }
        if !NAMES.contains(&name) {
            return Err(format!("balance: nothing reads `{name}`"));
        }
        if out.iter().any(|(n, _)| n == name) {
            return Err(format!("balance: `{name}` is given twice"));
        }
        out.push((name.to_string(), v));
    }
    Ok(out)
}

/// Figures to try in place of the sheet's, given by index into `NAMES` before the sheet is first
/// read (`try_figure`).
static TRIED: std::sync::Mutex<Vec<(usize, f64)>> = std::sync::Mutex::new(Vec::new());
static SHEET: std::sync::OnceLock<Sheet> = std::sync::OnceLock::new();

/// Try one figure for this run, by its place in `NAMES`. Only before the sheet is first read
/// (before any world is made): a run has one balance from its first day to its last. This is
/// how the browser build, which has no environment, is handed a figure to try, and how a
/// recorded game is replayed under the sheet it was recorded on. False if it came too late or
/// names nothing.
pub fn try_figure(index: usize, value: f64) -> bool {
    if SHEET.get().is_some() || index >= NAMES.len() || !value.is_finite() {
        return false;
    }
    TRIED.lock().map(|mut t| t.push((index, value))).is_ok()
}

/// The sheet as written, before anything tried: (name, figure) in the order of `NAMES`.
pub fn written() -> Vec<(&'static str, f64)> {
    let given = parse(SOURCE).unwrap_or_default();
    NAMES.iter().map(|n| (*n, given.iter().find(|(g, _)| g == n).map(|g| g.1).unwrap_or(f64::NAN))).collect()
}

fn build(over: Option<&str>) -> Result<Sheet, String> {
    let mut given = parse(SOURCE)?;
    if let Some(missing) = NAMES.iter().find(|n| !given.iter().any(|(g, _)| g == *n)) {
        return Err(format!("balance: the sheet does not give `{missing}`"));
    }
    if let Some(over) = over {
        for (name, v) in parse(&over.replace(',', "\n"))? {
            given.iter_mut().find(|(g, _)| *g == name).unwrap().1 = v;
        }
    }
    if let Ok(tried) = TRIED.lock() {
        for &(k, v) in tried.iter() {
            given.iter_mut().find(|(g, _)| g == NAMES[k]).unwrap().1 = v;
        }
    }
    Ok(Sheet::from(&|name| given.iter().find(|(g, _)| g == name).unwrap().1))
}

/// The sheet in force for this run.
pub fn sheet() -> &'static Sheet {
    SHEET.get_or_init(|| build(std::env::var("STRATA_BALANCE").ok().as_deref()).unwrap_or_else(|e| panic!("{e}")))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn the_sheet_gives_every_figure_the_engine_reads_and_no_other() {
        let s = build(None).expect("the sheet reads");
        assert_eq!(parse(SOURCE).unwrap().len(), NAMES.len());
        // figures that are spans of time or shares must be usable as such
        for (name, v) in [("custom_years_up", s.custom_years_up), ("custom_years_down", s.custom_years_down), ("strike_months", s.strike_months)] {
            assert!(v >= 1.0, "{name} must be at least 1, is {v}");
        }
        for (name, v) in [("question_chance", s.question_chance), ("reel_spares", s.reel_spares)] {
            assert!((0.0..=1.0).contains(&v), "{name} must be a share, is {v}");
        }
    }

    #[test]
    fn an_override_changes_one_figure_and_a_wrong_name_is_refused() {
        let base = build(None).unwrap();
        let tried = build(Some("question_gap=2")).unwrap();
        assert_eq!(tried.question_gap, 2.0);
        assert_eq!(tried.question_chance, base.question_chance);
        assert!(build(Some("question_gapp=2")).is_err());
        assert!(build(Some("question_gap=soon")).is_err());
    }
}

/// A number in a data file: written out, or `@name` for a figure on the sheet (item 575: the
/// apparatuses and the drives name their tuned rates this way, as the laws do).
pub fn number(v: &str) -> Option<f64> {
    match v.trim().strip_prefix('@') {
        Some(name) => sheet().named(name.trim()),
        None => v.trim().parse().ok(),
    }
}
