//! Prints the "does it bite" table. `cargo run --release --example bite`
//! `ONLY=cause cargo run --release --example bite` tries only the options whose name holds that text.
fn main() {
    let only = std::env::var("ONLY").ok();
    let rows = strata_sim::bite::report_of(|name| only.as_ref().map(|o| name.contains(o.as_str())).unwrap_or(true));
    let toothless: Vec<_> = rows.iter().filter(|r| !r.bites).collect();
    for r in &rows {
        println!("{} {:<82} forks {:>3}  uses {:>5}  {:<18} moved {:>5.0}%", if r.bites { "ok  " } else { "FAIL" }, r.name, r.forks, r.uses, strata_sim::bite::OUTCOMES[r.best], r.moved * 100.0);
    }
    println!("\n{} of {} options bite; {} do not", rows.len() - toothless.len(), rows.len(), toothless.len());
}
