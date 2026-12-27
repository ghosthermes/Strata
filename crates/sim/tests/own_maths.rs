//! The simulation never asks the machine for a logarithm, a power or a sine (item 1121). Those
//! differ in the last digit between the browser and a native build, and one digit is enough to
//! give a world another history. Use `det.rs`. (`sqrt`, `round` and `abs` are exact everywhere.)
use std::path::Path;

const BANNED: [&str; 24] = [
    "ln", "ln_1p", "log", "log2", "log10", "exp", "exp2", "exp_m1", "powf", "powi", "sin", "cos",
    "tan", "sin_cos", "asin", "acos", "atan", "atan2", "sinh", "cosh", "tanh", "cbrt", "hypot",
    "mul_add",
];

/// The machine's functions named on this line, as a method (`x.ln()`) or a path (`f64::ln`).
fn machine_maths(line: &str) -> Vec<&'static str> {
    let code = line.split("//").next().unwrap();
    BANNED
        .into_iter()
        .filter(|f| {
            code.contains(&format!(".{f}("))
                || ["f64::", "f32::"].iter().any(|t| {
                    code.split(&format!("{t}{f}"))
                        .skip(1)
                        .any(|rest| !rest.starts_with(|c: char| c.is_alphanumeric() || c == '_' || c == ':'))
                })
        })
        .collect()
}

/// The source without its `#[cfg(test)]` modules, as (line number, line).
fn played(src: &str) -> Vec<(usize, &str)> {
    let (mut out, mut lines) = (vec![], src.lines().enumerate());
    while let Some((n, line)) = lines.next() {
        if line == "#[cfg(test)]" {
            // Test modules stand at the left margin, so theirs is the next brace that does.
            lines.by_ref().find(|(_, l)| *l == "}");
        } else {
            out.push((n + 1, line));
        }
    }
    out
}

#[test]
fn the_simulation_uses_its_own_maths() {
    let mut found = vec![];
    for f in std::fs::read_dir(Path::new(env!("CARGO_MANIFEST_DIR")).join("src")).unwrap() {
        let path = f.unwrap().path();
        let src = std::fs::read_to_string(&path).unwrap();
        for (n, line) in played(&src) {
            for f in machine_maths(line) {
                found.push(format!("{}:{n} uses {f}", path.file_name().unwrap().to_string_lossy()));
            }
        }
    }
    assert!(found.is_empty(), "use the engine's own maths (det.rs) instead:\n{}", found.join("\n"));
}

#[test]
fn the_check_sees_what_it_should() {
    assert_eq!(machine_maths("let a = (x / y).ln().min(1.0);"), ["ln"]);
    assert_eq!(machine_maths("xs.map(f64::exp)"), ["exp"]);
    assert_eq!(machine_maths("let a = x.dln() + x.sqrt(); // not x.ln()"), [] as [&str; 0]);
    let src = "a.ln()\n#[cfg(test)]\nmod t {\n    b.ln()\n}\nc.ln()";
    assert_eq!(played(src), [(1, "a.ln()"), (6, "c.ln()")]);
}
