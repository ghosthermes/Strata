//! Logarithm, exponential and power, worked out the same way on every machine.
//!
//! A frozen copy of `log`, `exp`, `pow` and `scalbn` from Rust's `libm` 0.2.16
//! (https://github.com/rust-lang/compiler-builtins, MIT), itself from FreeBSD's msun; their
//! notices stand below. This is the maths the browser engine has always used for `f64::ln`,
//! `exp` and `powf`. A native build would use its own system's instead, which differs in the last
//! digit, and one last digit is enough to give a world another history.
//!
//! NEVER EDIT THE ARITHMETIC HERE, and never swap it for a newer copy: every save is replayed
//! through it. New simulation code uses `det.rs`. These three are for the places that were
//! written with the standard ones and must keep giving old saves the same numbers (item 1121).
//!
//! Left out of the copy: the x87 path, and the lines that only raise floating-point flags.
//!
//! libm is used under the MIT licence:
//!
//! Permission is hereby granted, free of charge, to any person obtaining a copy of this software
//! and associated documentation files (the "Software"), to deal in the Software without
//! restriction, including without limitation the rights to use, copy, modify, merge, publish,
//! distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the
//! Software is furnished to do so, subject to the following conditions:
//!
//! The above copyright notice and this permission notice shall be included in all copies or
//! substantial portions of the Software.
//!
//! THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING
//! BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND
//! NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM,
//! DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
//! OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

#![allow(clippy::all)]

pub use self::{exp::exp, log::log, pow::pow};

fn high_word(x: f64) -> u32 {
    (x.to_bits() >> 32) as u32
}
fn with_high_word(x: f64, hi: u32) -> f64 {
    f64::from_bits((x.to_bits() & 0xffff_ffff) | (hi as u64) << 32)
}
fn with_low_word(x: f64, lo: u32) -> f64 {
    f64::from_bits((x.to_bits() & 0xffff_ffff_0000_0000) | lo as u64)
}

/// `x * 2^n`, without rounding twice near zero.
fn scalbn(mut x: f64, mut n: i32) -> f64 {
    let two = |e: i32| f64::from_bits(((1023 + e) as u64) << 52);
    if n > 1023 {
        x *= two(1023);
        n -= 1023;
        if n > 1023 {
            x *= two(1023);
            n = (n - 1023).min(1023);
        }
    } else if n < -1022 {
        let mul = two(-1022) * two(53);
        x *= mul;
        n += 1022 - 53;
        if n < -1022 {
            x *= mul;
            n = (n + 1022 - 53).max(-1022);
        }
    }
    x * two(n)
}

mod log {
    /* origin: FreeBSD /usr/src/lib/msun/src/e_log.c */
    /*
     * ====================================================
     * Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.
     *
     * Developed at SunSoft, a Sun Microsystems, Inc. business.
     * Permission to use, copy, modify, and distribute this
     * software is freely granted, provided that this notice
     * is preserved.
     * ====================================================
     */
    /* log(x)
     * Return the logarithm of x
     *
     * Method :
     *   1. Argument Reduction: find k and f such that
     *                      x = 2^k * (1+f),
     *         where  sqrt(2)/2 < 1+f < sqrt(2) .
     *
     *   2. Approximation of log(1+f).
     *      Let s = f/(2+f) ; based on log(1+f) = log(1+s) - log(1-s)
     *               = 2s + 2/3 s**3 + 2/5 s**5 + .....,
     *               = 2s + s*R
     *      We use a special Remez algorithm on [0,0.1716] to generate
     *      a polynomial of degree 14 to approximate R The maximum error
     *      of this polynomial approximation is bounded by 2**-58.45. In
     *      other words,
     *                      2      4      6      8      10      12      14
     *          R(z) ~ Lg1*s +Lg2*s +Lg3*s +Lg4*s +Lg5*s  +Lg6*s  +Lg7*s
     *      (the values of Lg1 to Lg7 are listed in the program)
     *      and
     *          |      2          14          |     -58.45
     *          | Lg1*s +...+Lg7*s    -  R(z) | <= 2
     *          |                             |
     *      Note that 2s = f - s*f = f - hfsq + s*hfsq, where hfsq = f*f/2.
     *      In order to guarantee error in log below 1ulp, we compute log
     *      by
     *              log(1+f) = f - s*(f - R)        (if f is not too large)
     *              log(1+f) = f - (hfsq - s*(hfsq+R)).     (better accuracy)
     *
     *      3. Finally,  log(x) = k*ln2 + log(1+f).
     *                          = k*ln2_hi+(f-(hfsq-(s*(hfsq+R)+k*ln2_lo)))
     *         Here ln2 is split into two floating point number:
     *                      ln2_hi + ln2_lo,
     *         where n*ln2_hi is always exact for |n| < 2000.
     *
     * Special cases:
     *      log(x) is NaN with signal if x < 0 (including -INF) ;
     *      log(+INF) is +INF; log(0) is -INF with signal;
     *      log(NaN) is that NaN with no signal.
     *
     * Accuracy:
     *      according to an error analysis, the error is always less than
     *      1 ulp (unit in the last place).
     *
     * Constants:
     * The hexadecimal values are the intended ones for the following
     * constants. The decimal values may be used, provided that the
     * compiler will convert from decimal to binary accurately enough
     * to produce the hexadecimal values shown.
     */

    const LN2_HI: f64 = 6.93147180369123816490e-01; /* 3fe62e42 fee00000 */
    const LN2_LO: f64 = 1.90821492927058770002e-10; /* 3dea39ef 35793c76 */
    const LG1: f64 = 6.666666666666735130e-01; /* 3FE55555 55555593 */
    const LG2: f64 = 3.999999999940941908e-01; /* 3FD99999 9997FA04 */
    const LG3: f64 = 2.857142874366239149e-01; /* 3FD24924 94229359 */
    const LG4: f64 = 2.222219843214978396e-01; /* 3FCC71C5 1D8E78AF */
    const LG5: f64 = 1.818357216161805012e-01; /* 3FC74664 96CB03DE */
    const LG6: f64 = 1.531383769920937332e-01; /* 3FC39A09 D078C69F */
    const LG7: f64 = 1.479819860511658591e-01; /* 3FC2F112 DF3E5244 */

    /// The natural logarithm of `x` (f64).
    pub fn log(mut x: f64) -> f64 {
        let x1p54 = f64::from_bits(0x4350000000000000); // 0x1p54 === 2 ^ 54

        let mut ui = x.to_bits();
        let mut hx: u32 = (ui >> 32) as u32;
        let mut k: i32 = 0;

        if (hx < 0x00100000) || ((hx >> 31) != 0) {
            /* x < 2**-126  */
            if ui << 1 == 0 {
                return -1. / (x * x); /* log(+-0)=-inf */
            }
            if hx >> 31 != 0 {
                return (x - x) / 0.0; /* log(-#) = NaN */
            }
            /* subnormal number, scale x up */
            k -= 54;
            x *= x1p54;
            ui = x.to_bits();
            hx = (ui >> 32) as u32;
        } else if hx >= 0x7ff00000 {
            return x;
        } else if hx == 0x3ff00000 && ui << 32 == 0 {
            return 0.;
        }

        /* reduce x into [sqrt(2)/2, sqrt(2)] */
        hx += 0x3ff00000 - 0x3fe6a09e;
        k += ((hx >> 20) as i32) - 0x3ff;
        hx = (hx & 0x000fffff) + 0x3fe6a09e;
        ui = ((hx as u64) << 32) | (ui & 0xffffffff);
        x = f64::from_bits(ui);

        let f: f64 = x - 1.0;
        let hfsq: f64 = 0.5 * f * f;
        let s: f64 = f / (2.0 + f);
        let z: f64 = s * s;
        let w: f64 = z * z;
        let t1: f64 = w * (LG2 + w * (LG4 + w * LG6));
        let t2: f64 = z * (LG1 + w * (LG3 + w * (LG5 + w * LG7)));
        let r: f64 = t2 + t1;
        let dk: f64 = k as f64;
        s * (hfsq + r) + dk * LN2_LO - hfsq + f + dk * LN2_HI
    }
}

mod exp {
    use super::scalbn;

    /* origin: FreeBSD /usr/src/lib/msun/src/e_exp.c */
    /*
     * ====================================================
     * Copyright (C) 2004 by Sun Microsystems, Inc. All rights reserved.
     *
     * Permission to use, copy, modify, and distribute this
     * software is freely granted, provided that this notice
     * is preserved.
     * ====================================================
     */
    /* exp(x)
     * Returns the exponential of x.
     *
     * Method
     *   1. Argument reduction:
     *      Reduce x to an r so that |r| <= 0.5*ln2 ~ 0.34658.
     *      Given x, find r and integer k such that
     *
     *               x = k*ln2 + r,  |r| <= 0.5*ln2.
     *
     *      Here r will be represented as r = hi-lo for better
     *      accuracy.
     *
     *   2. Approximation of exp(r) by a special rational function on
     *      the interval [0,0.34658]:
     *      Write
     *          R(r**2) = r*(exp(r)+1)/(exp(r)-1) = 2 + r*r/6 - r**4/360 + ...
     *      We use a special Remez algorithm on [0,0.34658] to generate
     *      a polynomial of degree 5 to approximate R. The maximum error
     *      of this polynomial approximation is bounded by 2**-59. In
     *      other words,
     *          R(z) ~ 2.0 + P1*z + P2*z**2 + P3*z**3 + P4*z**4 + P5*z**5
     *      (where z=r*r, and the values of P1 to P5 are listed below)
     *      and
     *          |                  5          |     -59
     *          | 2.0+P1*z+...+P5*z   -  R(z) | <= 2
     *          |                             |
     *      The computation of exp(r) thus becomes
     *                              2*r
     *              exp(r) = 1 + ----------
     *                            R(r) - r
     *                                 r*c(r)
     *                     = 1 + r + ----------- (for better accuracy)
     *                                2 - c(r)
     *      where
     *                              2       4             10
     *              c(r) = r - (P1*r  + P2*r  + ... + P5*r   ).
     *
     *   3. Scale back to obtain exp(x):
     *      From step 1, we have
     *         exp(x) = 2^k * exp(r)
     *
     * Special cases:
     *      exp(INF) is INF, exp(NaN) is NaN;
     *      exp(-INF) is 0, and
     *      for finite argument, only exp(0)=1 is exact.
     *
     * Accuracy:
     *      according to an error analysis, the error is always less than
     *      1 ulp (unit in the last place).
     *
     * Misc. info.
     *      For IEEE double
     *          if x >  709.782712893383973096 then exp(x) overflows
     *          if x < -745.133219101941108420 then exp(x) underflows
     */


    const HALF: [f64; 2] = [0.5, -0.5];
    const LN2HI: f64 = 6.93147180369123816490e-01; /* 0x3fe62e42, 0xfee00000 */
    const LN2LO: f64 = 1.90821492927058770002e-10; /* 0x3dea39ef, 0x35793c76 */
    const INVLN2: f64 = 1.44269504088896338700e+00; /* 0x3ff71547, 0x652b82fe */
    const P1: f64 = 1.66666666666666019037e-01; /* 0x3FC55555, 0x5555553E */
    const P2: f64 = -2.77777777770155933842e-03; /* 0xBF66C16C, 0x16BEBD93 */
    const P3: f64 = 6.61375632143793436117e-05; /* 0x3F11566A, 0xAF25DE2C */
    const P4: f64 = -1.65339022054652515390e-06; /* 0xBEBBBD41, 0xC5D26BF1 */
    const P5: f64 = 4.13813679705723846039e-08; /* 0x3E663769, 0x72BEA4D0 */

    /// Exponential, base *e* (f64)
    ///
    /// Calculate the exponential of `x`, that is, *e* raised to the power `x`
    /// (where *e* is the base of the natural system of logarithms, approximately 2.71828).
    pub fn exp(mut x: f64) -> f64 {
        let x1p1023 = f64::from_bits(0x7fe0000000000000); // 0x1p1023 === 2 ^ 1023

        let hi: f64;
        let lo: f64;
        let c: f64;
        let xx: f64;
        let y: f64;
        let k: i32;
        let sign: i32;
        let mut hx: u32;

        hx = (x.to_bits() >> 32) as u32;
        sign = (hx >> 31) as i32;
        hx &= 0x7fffffff; /* high word of |x| */

        /* special cases */
        if hx >= 0x4086232b {
            /* if |x| >= 708.39... */
            if x.is_nan() {
                return x;
            }
            if x > 709.782712893383973096 {
                /* overflow if x!=inf */
                x *= x1p1023;
                return x;
            }
            if x < -708.39641853226410622 {
                /* underflow if x!=-inf */
                if x < -745.13321910194110842 {
                    return 0.;
                }
            }
        }

        /* argument reduction */
        if hx > 0x3fd62e42 {
            /* if |x| > 0.5 ln2 */
            if hx >= 0x3ff0a2b2 {
                /* if |x| >= 1.5 ln2 */
                k = (INVLN2 * x + HALF[sign as usize]) as i32;
            } else {
                k = 1 - sign - sign;
            }
            hi = x - k as f64 * LN2HI; /* k*ln2hi is exact here */
            lo = k as f64 * LN2LO;
            x = hi - lo;
        } else if hx > 0x3e300000 {
            /* if |x| > 2**-28 */
            k = 0;
            hi = x;
            lo = 0.;
        } else {
            return 1. + x;
        }

        /* x is now in primary range */
        xx = x * x;
        c = x - xx * (P1 + xx * (P2 + xx * (P3 + xx * (P4 + xx * P5))));
        y = 1. + (x * c / (2. - c) - lo + hi);
        if k == 0 { y } else { scalbn(y, k) }
    }
}

mod pow {
    use super::{high_word, scalbn, with_high_word, with_low_word};

    /* origin: FreeBSD /usr/src/lib/msun/src/e_pow.c */
    /*
     * ====================================================
     * Copyright (C) 2004 by Sun Microsystems, Inc. All rights reserved.
     *
     * Permission to use, copy, modify, and distribute this
     * software is freely granted, provided that this notice
     * is preserved.
     * ====================================================
     */

    // pow(x,y) return x**y
    //
    //                    n
    // Method:  Let x =  2   * (1+f)
    //      1. Compute and return log2(x) in two pieces:
    //              log2(x) = w1 + w2,
    //         where w1 has 53-24 = 29 bit trailing zeros.
    //      2. Perform y*log2(x) = n+y' by simulating multi-precision
    //         arithmetic, where |y'|<=0.5.
    //      3. Return x**y = 2**n*exp(y'*log2)
    //
    // Special cases:
    //      1.  (anything) ** 0  is 1
    //      2.  1 ** (anything)  is 1
    //      3.  (anything except 1) ** NAN is NAN
    //      4.  NAN ** (anything except 0) is NAN
    //      5.  +-(|x| > 1) **  +INF is +INF
    //      6.  +-(|x| > 1) **  -INF is +0
    //      7.  +-(|x| < 1) **  +INF is +0
    //      8.  +-(|x| < 1) **  -INF is +INF
    //      9.  -1          ** +-INF is 1
    //      10. +0 ** (+anything except 0, NAN)               is +0
    //      11. -0 ** (+anything except 0, NAN, odd integer)  is +0
    //      12. +0 ** (-anything except 0, NAN)               is +INF, raise divbyzero
    //      13. -0 ** (-anything except 0, NAN, odd integer)  is +INF, raise divbyzero
    //      14. -0 ** (+odd integer) is -0
    //      15. -0 ** (-odd integer) is -INF, raise divbyzero
    //      16. +INF ** (+anything except 0,NAN) is +INF
    //      17. +INF ** (-anything except 0,NAN) is +0
    //      18. -INF ** (+odd integer) is -INF
    //      19. -INF ** (anything) = -0 ** (-anything), (anything except odd integer)
    //      20. (anything) ** 1 is (anything)
    //      21. (anything) ** -1 is 1/(anything)
    //      22. (-anything) ** (integer) is (-1)**(integer)*(+anything**integer)
    //      23. (-anything except 0 and inf) ** (non-integer) is NAN
    //
    // Accuracy:
    //      pow(x,y) returns x**y nearly rounded. In particular
    //                      pow(integer,integer)
    //      always returns the correct integer provided it is
    //      representable.
    //
    // Constants :
    // The hexadecimal values are the intended ones for the following
    // constants. The decimal values may be used, provided that the
    // compiler will convert from decimal to binary accurately enough
    // to produce the hexadecimal values shown.
    //

    const BP: [f64; 2] = [1.0, 1.5];
    const DP_H: [f64; 2] = [0.0, 5.84962487220764160156e-01]; /* 0x3fe2b803_40000000 */
    const DP_L: [f64; 2] = [0.0, 1.35003920212974897128e-08]; /* 0x3E4CFDEB, 0x43CFD006 */
    const TWO53: f64 = 9007199254740992.0; /* 0x43400000_00000000 */
    const HUGE: f64 = 1.0e300;
    const TINY: f64 = 1.0e-300;

    // poly coefs for (3/2)*(log(x)-2s-2/3*s**3:
    const L1: f64 = 5.99999999999994648725e-01; /* 0x3fe33333_33333303 */
    const L2: f64 = 4.28571428578550184252e-01; /* 0x3fdb6db6_db6fabff */
    const L3: f64 = 3.33333329818377432918e-01; /* 0x3fd55555_518f264d */
    const L4: f64 = 2.72728123808534006489e-01; /* 0x3fd17460_a91d4101 */
    const L5: f64 = 2.30660745775561754067e-01; /* 0x3fcd864a_93c9db65 */
    const L6: f64 = 2.06975017800338417784e-01; /* 0x3fca7e28_4a454eef */
    const P1: f64 = 1.66666666666666019037e-01; /* 0x3fc55555_5555553e */
    const P2: f64 = -2.77777777770155933842e-03; /* 0xbf66c16c_16bebd93 */
    const P3: f64 = 6.61375632143793436117e-05; /* 0x3f11566a_af25de2c */
    const P4: f64 = -1.65339022054652515390e-06; /* 0xbebbbd41_c5d26bf1 */
    const P5: f64 = 4.13813679705723846039e-08; /* 0x3e663769_72bea4d0 */
    const LG2: f64 = 6.93147180559945286227e-01; /* 0x3fe62e42_fefa39ef */
    const LG2_H: f64 = 6.93147182464599609375e-01; /* 0x3fe62e43_00000000 */
    const LG2_L: f64 = -1.90465429995776804525e-09; /* 0xbe205c61_0ca86c39 */
    const OVT: f64 = 8.0085662595372944372e-017; /* -(1024-log2(ovfl+.5ulp)) */
    const CP: f64 = 9.61796693925975554329e-01; /* 0x3feec709_dc3a03fd =2/(3ln2) */
    const CP_H: f64 = 9.61796700954437255859e-01; /* 0x3feec709_e0000000 =(float)cp */
    const CP_L: f64 = -7.02846165095275826516e-09; /* 0xbe3e2fe0_145b01f5 =tail of cp_h*/
    const IVLN2: f64 = 1.44269504088896338700e+00; /* 0x3ff71547_652b82fe =1/ln2 */
    const IVLN2_H: f64 = 1.44269502162933349609e+00; /* 0x3ff71547_60000000 =24b 1/ln2*/
    const IVLN2_L: f64 = 1.92596299112661746887e-08; /* 0x3e54ae0b_f85ddf44 =1/ln2 tail*/

    /// Returns `x` to the power of `y` (f64).
    pub fn pow(x: f64, y: f64) -> f64 {
        let t1: f64;
        let t2: f64;

        let (hx, lx): (i32, u32) = ((x.to_bits() >> 32) as i32, x.to_bits() as u32);
        let (hy, ly): (i32, u32) = ((y.to_bits() >> 32) as i32, y.to_bits() as u32);

        let mut ix: i32 = hx & 0x7fffffff_i32;
        let iy: i32 = hy & 0x7fffffff_i32;

        /* x**0 = 1, even if x is NaN */
        if ((iy as u32) | ly) == 0 {
            return 1.0;
        }

        /* 1**y = 1, even if y is NaN */
        if hx == 0x3ff00000 && lx == 0 {
            return 1.0;
        }

        /* NaN if either arg is NaN */
        if ix > 0x7ff00000
            || (ix == 0x7ff00000 && lx != 0)
            || iy > 0x7ff00000
            || (iy == 0x7ff00000 && ly != 0)
        {
            return x + y;
        }

        /* determine if y is an odd int when x < 0
         * yisint = 0       ... y is not an integer
         * yisint = 1       ... y is an odd int
         * yisint = 2       ... y is an even int
         */
        let mut yisint: i32 = 0;
        let mut k: i32;
        let mut j: i32;
        if hx < 0 {
            if iy >= 0x43400000 {
                yisint = 2; /* even integer y */
            } else if iy >= 0x3ff00000 {
                k = (iy >> 20) - 0x3ff; /* exponent */

                if k > 20 {
                    j = (ly >> (52 - k)) as i32;

                    if (j << (52 - k)) == (ly as i32) {
                        yisint = 2 - (j & 1);
                    }
                } else if ly == 0 {
                    j = iy >> (20 - k);

                    if (j << (20 - k)) == iy {
                        yisint = 2 - (j & 1);
                    }
                }
            }
        }

        if ly == 0 {
            /* special value of y */
            if iy == 0x7ff00000 {
                /* y is +-inf */

                return if ((ix - 0x3ff00000) | (lx as i32)) == 0 {
                    /* (-1)**+-inf is 1 */
                    1.0
                } else if ix >= 0x3ff00000 {
                    /* (|x|>1)**+-inf = inf,0 */
                    if hy >= 0 { y } else { 0.0 }
                } else {
                    /* (|x|<1)**+-inf = 0,inf */
                    if hy >= 0 { 0.0 } else { -y }
                };
            }

            if iy == 0x3ff00000 {
                /* y is +-1 */
                return if hy >= 0 { x } else { 1.0 / x };
            }

            if hy == 0x40000000 {
                /* y is 2 */
                return x * x;
            }

            if hy == 0x3fe00000 {
                /* y is 0.5 */
                if hx >= 0 {
                    /* x >= +0 */
                    return x.sqrt();
                }
            }
        }

        let mut ax: f64 = x.abs();
        if lx == 0 {
            /* special value of x */
            if ix == 0x7ff00000 || ix == 0 || ix == 0x3ff00000 {
                /* x is +-0,+-inf,+-1 */
                let mut z: f64 = ax;

                if hy < 0 {
                    /* z = (1/|x|) */
                    z = 1.0 / z;
                }

                if hx < 0 {
                    if ((ix - 0x3ff00000) | yisint) == 0 {
                        z = (z - z) / (z - z); /* (-1)**non-int is NaN */
                    } else if yisint == 1 {
                        z = -z; /* (x<0)**odd = -(|x|**odd) */
                    }
                }

                return z;
            }
        }

        let mut s: f64 = 1.0; /* sign of result */
        if hx < 0 {
            if yisint == 0 {
                /* (x<0)**(non-int) is NaN */
                return (x - x) / (x - x);
            }

            if yisint == 1 {
                /* (x<0)**(odd int) */
                s = -1.0;
            }
        }

        /* |y| is HUGE */
        if iy > 0x41e00000 {
            /* if |y| > 2**31 */
            if iy > 0x43f00000 {
                /* if |y| > 2**64, must o/uflow */
                if ix <= 0x3fefffff {
                    return if hy < 0 { HUGE * HUGE } else { TINY * TINY };
                }

                if ix >= 0x3ff00000 {
                    return if hy > 0 { HUGE * HUGE } else { TINY * TINY };
                }
            }

            /* over/underflow if x is not close to one */
            if ix < 0x3fefffff {
                return if hy < 0 {
                    s * HUGE * HUGE
                } else {
                    s * TINY * TINY
                };
            }
            if ix > 0x3ff00000 {
                return if hy > 0 {
                    s * HUGE * HUGE
                } else {
                    s * TINY * TINY
                };
            }

            /* now |1-x| is TINY <= 2**-20, suffice to compute
            log(x) by x-x^2/2+x^3/3-x^4/4 */
            let t: f64 = ax - 1.0; /* t has 20 trailing zeros */
            let w: f64 = (t * t) * (0.5 - t * (0.3333333333333333333333 - t * 0.25));
            let u: f64 = IVLN2_H * t; /* ivln2_h has 21 sig. bits */
            let v: f64 = t * IVLN2_L - w * IVLN2;
            t1 = with_low_word(u + v, 0);
            t2 = v - (t1 - u);
        } else {
            // double ss,s2,s_h,s_l,t_h,t_l;
            let mut n: i32 = 0;

            if ix < 0x00100000 {
                /* take care subnormal number */
                ax *= TWO53;
                n -= 53;
                ix = high_word(ax) as i32;
            }

            n += (ix >> 20) - 0x3ff;
            j = ix & 0x000fffff;

            /* determine interval */
            let k: i32;
            ix = j | 0x3ff00000; /* normalize ix */
            if j <= 0x3988E {
                /* |x|<sqrt(3/2) */
                k = 0;
            } else if j < 0xBB67A {
                /* |x|<sqrt(3)   */
                k = 1;
            } else {
                k = 0;
                n += 1;
                ix -= 0x00100000;
            }
            ax = with_high_word(ax, ix as u32);

            /* compute ss = s_h+s_l = (x-1)/(x+1) or (x-1.5)/(x+1.5) */
            let u: f64 = ax - BP[k as usize]; /* bp[0]=1.0, bp[1]=1.5 */
            let v: f64 = 1.0 / (ax + BP[k as usize]);
            let ss: f64 = u * v;
            let s_h = with_low_word(ss, 0);

            /* t_h=ax+bp[k] High */
            let t_h: f64 = with_high_word(
                0.0,
                ((ix as u32 >> 1) | 0x20000000) + 0x00080000 + ((k as u32) << 18),
            );
            let t_l: f64 = ax - (t_h - BP[k as usize]);
            let s_l: f64 = v * ((u - s_h * t_h) - s_h * t_l);

            /* compute log(ax) */
            let s2: f64 = ss * ss;
            let mut r: f64 = s2 * s2 * (L1 + s2 * (L2 + s2 * (L3 + s2 * (L4 + s2 * (L5 + s2 * L6)))));
            r += s_l * (s_h + ss);
            let s2: f64 = s_h * s_h;
            let t_h: f64 = with_low_word(3.0 + s2 + r, 0);
            let t_l: f64 = r - ((t_h - 3.0) - s2);

            /* u+v = ss*(1+...) */
            let u: f64 = s_h * t_h;
            let v: f64 = s_l * t_h + t_l * ss;

            /* 2/(3log2)*(ss+...) */
            let p_h: f64 = with_low_word(u + v, 0);
            let p_l = v - (p_h - u);
            let z_h: f64 = CP_H * p_h; /* cp_h+cp_l = 2/(3*log2) */
            let z_l: f64 = CP_L * p_h + p_l * CP + DP_L[k as usize];

            /* log2(ax) = (ss+..)*2/(3*log2) = n + dp_h + z_h + z_l */
            let t: f64 = n as f64;
            t1 = with_low_word(((z_h + z_l) + DP_H[k as usize]) + t, 0);
            t2 = z_l - (((t1 - t) - DP_H[k as usize]) - z_h);
        }

        /* split up y into y1+y2 and compute (y1+y2)*(t1+t2) */
        let y1: f64 = with_low_word(y, 0);
        let p_l: f64 = (y - y1) * t1 + y * t2;
        let mut p_h: f64 = y1 * t1;
        let z: f64 = p_l + p_h;
        let mut j: i32 = (z.to_bits() >> 32) as i32;
        let i: i32 = z.to_bits() as i32;
        // let (j, i): (i32, i32) = ((z.to_bits() >> 32) as i32, z.to_bits() as i32);

        if j >= 0x40900000 {
            /* z >= 1024 */
            if (j - 0x40900000) | i != 0 {
                /* if z > 1024 */
                return s * HUGE * HUGE; /* overflow */
            }

            if p_l + OVT > z - p_h {
                return s * HUGE * HUGE; /* overflow */
            }
        } else if (j & 0x7fffffff) >= 0x4090cc00 {
            /* z <= -1075 */
            // FIXME: instead of abs(j) use unsigned j

            if (((j as u32) - 0xc090cc00) | (i as u32)) != 0 {
                /* z < -1075 */
                return s * TINY * TINY; /* underflow */
            }

            if p_l <= z - p_h {
                return s * TINY * TINY; /* underflow */
            }
        }

        /* compute 2**(p_h+p_l) */
        let i: i32 = j & 0x7fffffff_i32;
        k = (i >> 20) - 0x3ff;
        let mut n: i32 = 0;

        if i > 0x3fe00000 {
            /* if |z| > 0.5, set n = [z+0.5] */
            n = j + (0x00100000 >> (k + 1));
            k = ((n & 0x7fffffff) >> 20) - 0x3ff; /* new k for n */
            let t: f64 = with_high_word(0.0, (n & !(0x000fffff >> k)) as u32);
            n = ((n & 0x000fffff) | 0x00100000) >> (20 - k);
            if j < 0 {
                n = -n;
            }
            p_h -= t;
        }

        let t: f64 = with_low_word(p_l + p_h, 0);
        let u: f64 = t * LG2_H;
        let v: f64 = (p_l - (t - p_h)) * LG2 + t * LG2_L;
        let mut z: f64 = u + v;
        let w: f64 = v - (z - u);
        let t: f64 = z * z;
        let t1: f64 = z - t * (P1 + t * (P2 + t * (P3 + t * (P4 + t * P5))));
        let r: f64 = (z * t1) / (t1 - 2.0) - (w + z * w);
        z = 1.0 - (r - z);
        j = high_word(z) as i32;
        j += n << 20;

        if (j >> 20) <= 0 {
            /* subnormal output */
            z = scalbn(z, n);
        } else {
            z = with_high_word(z, j as u32);
        }

        s * z
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The bits libm 0.2.16 gives. If this fails, the copy was edited: put it back, because
    /// every save made so far is replayed through it.
    #[test]
    fn the_copy_is_unchanged() {
        assert_eq!(log(1.5).to_bits(), 0x3fd9f323ecbf984c);
        assert_eq!(exp(-1.0 / 12.0).to_bits(), 0x3fed7100fbf669bd);
        assert_eq!(pow(2.5, 0.15).to_bits(), 0x3ff25b7e0c462331);
        let mix = |h: u64, x: f64| (h ^ x.to_bits()).wrapping_mul(0x100000001b3);
        let (mut l, mut e, mut p) = (0xcbf29ce484222325, 0xcbf29ce484222325, 0xcbf29ce484222325);
        for i in 1..=20_000 {
            let x = i as f64 * 0.0173;
            l = mix(l, log(x));
            e = mix(e, exp(x - 173.0));
            p = mix(p, pow(x, (i % 37) as f64 * 0.31 - 5.0));
        }
        assert_eq!((l, e, p), (0x064e63585cb01fda, 0xddfc7b452995319e, 0xcd0f2bb5fbc65b11));
    }
}
