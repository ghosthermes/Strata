//! Prints the "does it bite" table. `cargo run --release --example bite`
//! `ONLY=cause cargo run --release --example bite` tries only the options whose name holds that text.
//! `WHY=1` prints every outcome with and without the option, summed over the forks.
fn main() {
    let only = std::env::var("ONLY").ok();
    let rows = strata_sim::bite::report_of(|name| {
        only.as_ref()
            .map(|o| name.contains(o.as_str()))
            .unwrap_or(true)
    });
    let toothless: Vec<_> = rows.iter().filter(|r| !r.bites).collect();
    for r in &rows {
        println!(
            "{} {:<82} forks {:>3}  uses {:>5}  {:<18} moved {:>5.0}%",
            if r.bites { "ok  " } else { "FAIL" },
            r.name,
            r.forks,
            r.uses,
            strata_sim::bite::OUTCOMES[r.best],
            r.moved * 100.0
        );
        if std::env::var("WHY").is_ok() {
            for (k, o) in strata_sim::bite::OUTCOMES.iter().enumerate() {
                println!(
                    "       {:<18} with {:>10.3}  without {:>10.3}",
                    o, r.with[k], r.without[k]
                );
            }
        }
    }
    println!(
        "\n{} of {} options bite; {} do not",
        rows.len() - toothless.len(),
        rows.len(),
        toothless.len()
    );
}
