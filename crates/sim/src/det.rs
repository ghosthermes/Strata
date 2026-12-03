//! Maths that comes out the same on every machine.
//!
//! `exp`, `ln`, `powf`, `cos` and `powi` are not pinned down by the floating point standard: the
//! browser build and the native build each bring their own, and they differ in the last bit for
//! some inputs. One bit is enough: history is chaotic, so the browser (what players see) and the
//! native build (what tests and bots measure) drifted into different histories within ten years.
//!
//! Everything here is built from `+ - * /` only, which the standard does pin down, so a seed gives
//! one history everywhere. Accuracy is about fifteen digits, which is all the simulation asks.

const LN2_HI: f64 = 6.93147180369123816490e-01;
const LN2_LO: f64 = 1.90821492927058770002e-10;
const LN2: f64 = std::f64::consts::LN_2;
const HALF_PI_HI: f64 = 1.57079632673412561417e+00;
const HALF_PI_LO: f64 = 6.07710050650619224932e-11;

/// 2^k for any k, by steps that stay inside what a float can hold.
fn scale(mut x: f64, mut k: i32) -> f64 {
    while k > 1000 {
        x *= f64::from_bits((1000u64 + 1023) << 52);
        k -= 1000;
    }
    while k < -1000 {
        x *= f64::from_bits((1023u64 - 1000) << 52);
        k += 1000;
    }
    x * f64::from_bits(((k + 1023) as u64) << 52)
}

pub fn exp(x: f64) -> f64 {
    if x.is_nan() {
        return x;
    }
    if x > 709.79 {
        return f64::INFINITY;
    }
    if x < -745.2 {
        return 0.0;
    }
    // x = k ln2 + r, with r small; e^x = 2^k e^r
    let k = (x / LN2).round();
    let r = (x - k * LN2_HI) - k * LN2_LO;
    let mut s = 1.0;
    let mut n = 15.0;
    while n >= 1.0 {
        s = 1.0 + s * r / n;
        n -= 1.0;
    }
    scale(s, k as i32)
}

pub fn ln(x: f64) -> f64 {
    if x.is_nan() || x < 0.0 {
        return f64::NAN;
    }
    if x == 0.0 {
        return f64::NEG_INFINITY;
    }
    if x.is_infinite() {
        return x;
    }
    // x = m 2^e with m near 1
    let (mut x, mut e) = (x, 0i32);
    if x < f64::MIN_POSITIVE {
        x *= f64::from_bits((54u64 + 1023) << 52);
        e -= 54;
    }
    let bits = x.to_bits();
    e += ((bits >> 52) & 0x7ff) as i32 - 1023;
    let mut m = f64::from_bits((bits & 0x000f_ffff_ffff_ffff) | (1023u64 << 52));
    if m > std::f64::consts::SQRT_2 {
        m *= 0.5;
        e += 1;
    }
    // ln m = 2 (s + s^3/3 + s^5/5 + ...), s = (m-1)/(m+1)
    let s = (m - 1.0) / (m + 1.0);
    let s2 = s * s;
    let mut sum = 0.0;
    let mut n = 27.0;
    while n >= 1.0 {
        sum = 1.0 / n + s2 * sum;
        n -= 2.0;
    }
    let e = e as f64;
    e * LN2_HI + (e * LN2_LO + 2.0 * s * sum)
}

pub fn ln_1p(x: f64) -> f64 {
    let u = 1.0 + x;
    if u == 1.0 {
        x
    } else {
        ln(u) * x / (u - 1.0)
    }
}

pub fn powi(x: f64, n: i32) -> f64 {
    let (mut base, mut k, mut out) = (x, n.unsigned_abs(), 1.0);
    while k > 0 {
        if k & 1 == 1 {
            out *= base;
        }
        base *= base;
        k >>= 1;
    }
    if n < 0 {
        1.0 / out
    } else {
        out
    }
}

pub fn pow(x: f64, y: f64) -> f64 {
    if y == 0.0 || x == 1.0 {
        return 1.0;
    }
    if x.is_nan() || y.is_nan() {
        return f64::NAN;
    }
    if y == y.trunc() && y.abs() <= 64.0 {
        return powi(x, y as i32);
    }
    if x == 0.0 {
        return if y > 0.0 { 0.0 } else { f64::INFINITY };
    }
    if x < 0.0 {
        return f64::NAN;
    }
    exp(y * ln(x))
}

pub fn cos(x: f64) -> f64 {
    if !x.is_finite() {
        return f64::NAN;
    }
    // x = k (pi/2) + r, with r within a quarter turn of zero
    let k = (x / std::f64::consts::FRAC_PI_2).round();
    let r = (x - k * HALF_PI_HI) - k * HALF_PI_LO;
    let r2 = r * r;
    let cos_r = || {
        let (mut s, mut n) = (1.0, 22.0);
        while n >= 2.0 {
            s = 1.0 - s * r2 / (n * (n - 1.0));
            n -= 2.0;
        }
        s
    };
    let sin_r = || {
        let (mut s, mut n) = (1.0, 23.0);
        while n >= 3.0 {
            s = 1.0 - s * r2 / (n * (n - 1.0));
            n -= 2.0;
        }
        r * s
    };
    match (k as i64).rem_euclid(4) {
        0 => cos_r(),
        1 => -sin_r(),
        2 => -cos_r(),
        _ => sin_r(),
    }
}

/// The same, as methods, so call sites read like the standard ones they replace.
pub trait Det {
    fn dexp(self) -> f64;
    fn dln(self) -> f64;
    fn dln_1p(self) -> f64;
    fn dpow(self, y: f64) -> f64;
    fn dpowi(self, n: i32) -> f64;
    fn dcos(self) -> f64;
}
impl Det for f64 {
    fn dexp(self) -> f64 {
        exp(self)
    }
    fn dln(self) -> f64 {
        ln(self)
    }
    fn dln_1p(self) -> f64 {
        ln_1p(self)
    }
    fn dpow(self, y: f64) -> f64 {
        pow(self, y)
    }
    fn dpowi(self, n: i32) -> f64 {
        powi(self, n)
    }
    fn dcos(self) -> f64 {
        cos(self)
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    fn close(a: f64, b: f64) -> bool {
        (a - b).abs() <= 4e-15 * b.abs().max(1e-300) || (a == b)
    }
    #[test]
    fn they_agree_with_the_standard_ones() {
        let mut x = -700.0;
        while x < 700.0 {
            assert!(
                close(exp(x), x.exp()),
                "exp({x}) = {} not {}",
                exp(x),
                x.exp()
            );
            x += 0.37;
        }
        let mut x = 1e-300;
        while x < 1e300 {
            assert!(
                (ln(x) - x.ln()).abs() <= 4e-15 * x.ln().abs().max(1.0),
                "ln({x}) = {} not {}",
                ln(x),
                x.ln()
            );
            x *= 1.7;
        }
        let mut x = -50.0;
        while x < 50.0 {
            assert!(
                (cos(x) - x.cos()).abs() <= 4e-15,
                "cos({x}) = {} not {}",
                cos(x),
                x.cos()
            );
            x += 0.013;
        }
        for (a, b) in [
            (2.0, 0.5),
            (0.3, 1.7),
            (10.0, -2.5),
            (1.5, 30.0),
            (0.0, 2.0),
            (7.0, 3.0),
            (0.97, 12.0),
        ] {
            assert!(
                close(pow(a, b), f64::powf(a, b)),
                "pow({a},{b}) = {} not {}",
                pow(a, b),
                f64::powf(a, b)
            );
        }
        for x in [1e-18, 1e-9, 0.001, 0.5, 3.0, 1e6] {
            assert!(close(ln_1p(x), f64::ln_1p(x)), "ln_1p({x})");
        }
        assert!(close(powi(1.1, 7), 1.1f64.powi(7)) && close(powi(2.0, -3), 0.125));
    }
}
