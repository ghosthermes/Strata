//! Prints the "does it bite" table. `cargo run --release --example bite`
fn main() {
    let rows = strata_sim::bite::report();
    let toothless: Vec<_> = rows.iter().filter(|r| !r.bites).collect();
    for r in &rows {
        println!("{} {:<70} uses {:>5}  {:<20} moved {:>5.0}%  noise {:>4.0}%", if r.bites { "ok  " } else { "FAIL" }, r.name, r.uses, if r.clarity { "clarity" } else { strata_sim::bite::OUTCOMES[r.best] }, r.moved * 100.0, r.noise * 100.0);
    }
    println!("\n{} of {} options bite; {} do not", rows.len() - toothless.len(), rows.len(), toothless.len());
}
