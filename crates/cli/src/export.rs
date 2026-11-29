//! Writes a chronicle as JSON for the viewer. Hand-rolled to keep zero dependencies.

use std::fmt::Write;
use strata_sim::society::ROTOR_NAMES;
use strata_sim::world::{H, W};
use strata_sim::Chronicle;

fn esc(s: &str) -> String {
    let mut o = String::with_capacity(s.len() + 2);
    o.push('"');
    for c in s.chars() {
        match c {
            '"' => o.push_str("\\\""),
            '\\' => o.push_str("\\\\"),
            '\n' => o.push_str("\\n"),
            '<' => o.push_str("\\u003c"),
            c if (c as u32) < 0x20 => {
                let _ = write!(o, "\\u{:04x}", c as u32);
            }
            c => o.push(c),
        }
    }
    o.push('"');
    o
}

fn num(x: f64, dp: usize) -> String {
    if !x.is_finite() {
        return "0".into();
    }
    let s = format!("{:.*}", dp, x);
    let s = if s.contains('.') { s.trim_end_matches('0').trim_end_matches('.').to_string() } else { s };
    if s == "-0" { "0".into() } else { s }
}

fn list<T>(xs: impl IntoIterator<Item = T>, f: impl Fn(T) -> String) -> String {
    let v: Vec<String> = xs.into_iter().map(f).collect();
    format!("[{}]", v.join(","))
}

pub fn chronicle_json(ch: &Chronicle) -> String {
    let s = &ch.sim;
    let w = &s.world;
    let mut o = String::new();
    o.push('{');
    let _ = write!(o, "\"seed\":{},\"years\":{},\"W\":{},\"H\":{},", ch.seed, ch.years, W, H);
    let glyphs: String = (0..W * H).map(|i| if w.river[i] && !w.biome[i].is_water() { '~' } else { w.biome[i].glyph() }).collect();
    let _ = write!(o, "\"glyph\":{},", esc(&glyphs));
    let _ = write!(o, "\"biome\":{},", list(0..W * H, |i| (w.biome[i] as u8).to_string()));
    let _ = write!(o, "\"river\":{},", esc(&(0..W * H).map(|i| if w.river[i] { '1' } else { '0' }).collect::<String>()));
    let _ = write!(o, "\"elev\":{},", list(0..W * H, |i| num((w.elev[i] - w.sea) as f64, 2)));
    let _ = write!(o, "\"region\":{},", list(0..W * H, |i| w.region[i].to_string()));
    let _ = write!(
        o,
        "\"regions\":{},",
        list(w.regions.iter(), |g| format!(
            "{{\"name\":{},\"cul\":{},\"cap\":[{},{}],\"tiles\":{},\"fert\":{},\"min\":{},\"ruins\":{},\"nb\":{}}}",
            esc(&g.name),
            g.culture,
            g.capital.0,
            g.capital.1,
            g.tiles,
            num(g.fertility, 2),
            num(g.minerals, 2),
            num(g.ruins, 2),
            list(g.neighbours.iter(), |n| n.to_string())
        ))
    );
    let _ = write!(o, "\"rotors\":{},", list(ROTOR_NAMES.iter(), |n| esc(n)));
    let _ = write!(o, "\"cultures\":{},", list(w.cultures.iter(), |c| esc(&c.name)));
    let _ = write!(
        o,
        "\"decades\":{},",
        list(s.decades.iter(), |d| format!(
            "{{\"y\":{},\"pn\":{},\"ds\":{},\"r\":{}}}",
            d.year,
            list(d.polity_names.iter(), |n| esc(n)),
            list(d.districts.iter(), |ds| list(ds.iter(), |x| format!(
                "[{},{},{},{},{},{},{}]",
                esc(&x.name),
                esc(&x.kind.glyph().to_string()),
                num(x.pop, 0),
                num(x.income, 2),
                num(x.poor, 2),
                num(x.unrest, 2),
                list(x.by_class.iter(), |(k, p)| format!("[{},{}]", *k as u8, num(*p, 0)))
            ))),
            list(d.regions.iter(), |r| format!(
                "[{},{},{},{},{},{},{},{},{},{},{},{},{},{},{}]",
                r.mode.index(),
                r.polity,
                num(r.pop, 0),
                num(r.tools, 2),
                num(r.unrest, 2),
                r.principal,
                num(r.clarity, 2),
                num(r.org, 2),
                num(r.ruling_share, 2),
                num(r.w, 2),
                num(r.v, 2),
                list(r.energies.iter(), |e| num(*e, 2)),
                num(r.resonance, 2),
                num(r.strain, 2),
                esc(&r.readout)
            ))
        ))
    );
    let _ = write!(
        o,
        "\"strips\":{},",
        list(s.snapshots.iter(), |sn| format!(
            "{{\"y\":{},\"r\":{}}}",
            sn.year,
            list(sn.strips.iter(), |classes| list(classes.iter(), |(k, share, cells, sub)| format!(
                "[{},{},{},{}]",
                *k as u8,
                num(*share, 3),
                list(sub.iter(), |x| num(*x, 2)),
                list(cells.iter(), |c| num(*c, 2))
            )))
        ))
    );
    let _ = write!(
        o,
        "\"events\":{},",
        list(s.events.iter(), |e| format!(
            "[{},{},{},{},{}]",
            e.year,
            e.region.map(|r| r as i64).unwrap_or(-1),
            e.kind as u8,
            esc(&e.text),
            list(e.cast.iter(), |c| c.to_string())
        ))
    );
    let _ = write!(
        o,
        "\"orgs\":{},",
        list(s.orgs.iter(), |g| format!(
            "[{},{},{},{},{},{},{},{},{}]",
            esc(&g.name),
            esc(g.kind.name()),
            g.home,
            g.founded,
            g.dissolved.unwrap_or(-1),
            num(g.members, 3),
            num(g.funds, 0),
            num(g.cadre, 0),
            g.player
        ))
    );
    let _ = write!(
        o,
        "\"figures\":{}",
        list(s.figures.iter(), |f| format!(
            "[{},{},{},{},{},{},{},{}]",
            esc(&f.name),
            f.class as u8,
            f.sub as u8,
            f.percentile,
            esc(&f.occupation),
            f.born,
            f.died.unwrap_or(-1),
            f.region
        ))
    );
    o.push('}');
    o
}
