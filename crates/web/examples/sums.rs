//! Prints the world checksum year by year for a few worlds, from the native build of the same
//! code the browser runs. `tools/same-engine.js` prints the same from the wasm; the two must match.
fn main() {
    for seed in [11u32, 77, 4242, 909] {
        strata_web::new_game_at(seed, -1, 0);
        println!("{seed} map {:08x}", strata_web::map_print());
        for y in 1..=120 {
            for _ in 0..12 {
                strata_web::step();
            }
            if y % 10 == 0 {
                println!("{seed} {y} {:08x}", strata_web::checksum());
            }
        }
    }
}
