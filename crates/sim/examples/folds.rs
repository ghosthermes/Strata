//! Where the map folds (item 467): points on the top and bottom edges that land on the same
//! point of the sphere. The top edge meets itself turned round about u = 0 and u = 1, the bottom
//! about u = 0.5 and u = 1.5: those four are the fold points `ground` sinks under the sea.
use strata_sim::ground::to_sphere;
fn main() {
    let ht = 3f64.sqrt() / 2.0;
    let d = |a: [f64; 3], b: [f64; 3]| ((a[0] - b[0]).powi(2) + (a[1] - b[1]).powi(2) + (a[2] - b[2]).powi(2)).sqrt();
    for (name, v) in [("top", 0.0), ("bottom", ht)] {
        for &u in &[0.1, 0.3, 0.6, 1.1, 1.3, 1.6] {
            let p = to_sphere(u, v);
            let best = (0..200).map(|k| k as f64 * 0.01).filter(|&w| (w - u).abs() > 0.02).map(|w| (d(p, to_sphere(w, v)), w)).fold((9.0, 0.0), |a, b| if b.0 < a.0 { b } else { a });
            println!("{name} u {u}: same point at u {:.2} (gap {:.4})", best.1, best.0);
        }
    }
}
