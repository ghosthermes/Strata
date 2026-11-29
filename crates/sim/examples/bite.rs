//! Prints the "does it bite" table. `cargo run --release --example bite`
fn main() {
    let rows = strata_sim::bite::report();
    let toothless: Vec<_> = rows.iter().filter(|r| !r.bites).collect();
    for r in &rows {
        println!("{} {:<82} forks {:>3}  uses {:>5}  {:<18} moved {:>5.0}%", if r.bites { "ok  " } else { "FAIL" }, r.name, r.forks, r.uses, strata_sim::bite::OUTCOMES[r.best], r.moved * 100.0);
    }
    println!("\n{} of {} options bite; {} do not", rows.len() - toothless.len(), rows.len(), toothless.len());
}
