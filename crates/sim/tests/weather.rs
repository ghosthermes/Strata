//! Item 75 (0.103.0): weather as engine events. Each system forms where the climate allows, rides
//! the generator's winds, and is made from the seed and the week alone, so a game replayed from
//! its orders meets the same storms; each touches the harvests, stores and roads it crosses.
use strata_sim::history::Sim;
use strata_sim::weather::{axes, forming, formed_at, Climate, Week, BLIZZARD, CAUSES, CYCLONE, DROUGHT, DUST, FLOOD, FRONT, MOVING, STORMS};
use strata_sim::world::{generate_gen, regions_of, PINNED};

fn lat(p: [f64; 3]) -> f64 {
    p[0].clamp(-1.0, 1.0).asin().to_degrees()
}

#[test]
fn every_kind_has_somewhere_to_form() {
    let w = generate_gen(1, regions_of(PINNED), PINNED).unwrap();
    let c = Climate::new(&w);
    assert!(c.on());
    for (k, h, n) in forming(&c) {
        // (blizzards need cold land past 52 degrees: a half of the world may have none)
        if k != BLIZZARD && k != DUST {
            assert!(n > 0, "kind {k} has nowhere to form in half {h}");
        }
    }
}

#[test]
fn systems_form_where_the_climate_allows() {
    let w = generate_gen(2, regions_of(PINNED), PINNED).unwrap();
    let c = Climate::new(&w);
    let g = w.ground.as_ref().unwrap();
    let mut seen = [0usize; MOVING];
    for wk in 0..96 {
        for (k, p, _, _) in formed_at(&c, 4 * 12 * 10 + wk) {
            seen[k] += 1;
            let al = lat(p).abs();
            match k {
                CYCLONE => assert!(al > 6.5 && al < 22.5, "a cyclone formed at {al:.1} degrees"),
                FRONT => assert!(al > 37.5 && al < 62.5, "a front formed at {al:.1} degrees"),
                STORMS => assert!(al < 12.5, "storm cells formed at {al:.1} degrees"),
                BLIZZARD => assert!(al > 51.5, "a blizzard formed at {al:.1} degrees"),
                _ => {}
            }
        }
    }
    assert!(seen[FRONT] > seen[CYCLONE] && seen[CYCLONE] > 0 && seen[STORMS] > 0, "formed in two years: {seen:?}");
    // a cyclone needs a warm sea: none in the cold half of its year
    let _ = g;
    let winter: usize = (0..8).map(|k| formed_at(&c, 4 * 12 * 10 + 4 + k).iter().filter(|(kind, p, _, _)| *kind == CYCLONE && lat(*p) > 0.0).count()).sum();
    assert_eq!(winter, 0, "cyclones formed in the north in February and March");
}

#[test]
fn the_winds_carry_them() {
    let w = generate_gen(3, regions_of(PINNED), PINNED).unwrap();
    let c = Climate::new(&w);
    let south = vec![false; w.regions.len()];
    let (mut east, mut fronts, mut west, mut young) = (0.0, 0, 0.0, 0);
    let mut wk = Week::default();
    for x in 0..200 {
        wk = Week::next(&c, 4 * 12 * 20 + x, &south, &wk);
        for s in &wk.systems {
            let (a, b) = (s.track[0], s.track[s.track.len() - 1]);
            let (e, _) = axes(a);
            let moved = (b[0] - a[0]) * e[0] + (b[1] - a[1]) * e[1] + (b[2] - a[2]) * e[2];
            if s.kind == FRONT && s.alive(wk.first) {
                east += moved;
                fronts += 1;
            }
            // a cyclone's first week, in the trade winds
            if s.kind == CYCLONE && s.born >= wk.first && lat(a).abs() < 20.0 {
                west += moved;
                young += 1;
            }
        }
    }
    assert!(fronts > 50 && east > 0.0, "fronts go east with the westerlies ({fronts}, {east:.3})");
    assert!(young > 3 && west < 0.0, "young cyclones go west in the trade winds ({young}, {west:.3})");
}

#[test]
fn a_week_is_the_same_however_it_is_reached() {
    let w = generate_gen(4, regions_of(PINNED), PINNED).unwrap();
    let c = Climate::new(&w);
    let south: Vec<bool> = (0..w.regions.len()).map(|r| r % 3 == 0).collect();
    let mut wk = Week::default();
    for x in 0..30 {
        let at = 4 * 12 * 30 + x;
        let carried = Week::next(&c, at, &south, &wk);
        // worked out cold, from the week alone, with only last week's tallies
        let cold = Week::next(&c, at, &south, &Week { lost: wk.lost.clone(), year: wk.year.clone(), stand: wk.stand.clone(), ..Week::default() });
        assert_eq!(carried.systems.len(), cold.systems.len(), "week {at}");
        for (a, b) in carried.systems.iter().zip(&cold.systems) {
            assert_eq!((a.kind, a.born, a.seed), (b.kind, b.born, b.seed));
            assert!(a.track.iter().zip(&b.track).all(|(p, q)| p.iter().zip(q).all(|(x, y)| x.to_bits() == y.to_bits())), "week {at}: a track differs");
        }
        assert!(carried.grain.iter().zip(&cold.grain).all(|(x, y)| x.to_bits() == y.to_bits()), "week {at}: a harvest differs");
        wk = carried;
    }
}

#[test]
fn harvests_stores_and_roads_feel_it() {
    let w = generate_gen(5, regions_of(PINNED), PINNED).unwrap();
    let c = Climate::new(&w);
    let south = vec![false; w.regions.len()];
    let mut wk = Week::default();
    let (mut years, mut worst, mut sum, mut causes) = (0, 0.0f64, 0.0, [0.0; CAUSES]);
    let (mut shut, mut spoiled) = (0, 0);
    for x in 0..48 * 20 {
        wk = Week::next(&c, 4 * 12 * 10 + x, &south, &wk);
        assert!(wk.grain.iter().all(|&g| (0.05..=1.06).contains(&g)), "a week's harvest out of bounds");
        shut += wk.roads.iter().filter(|&&r| r < 0.75).count() + wk.lanes.iter().filter(|&&r| r < 0.75).count();
        spoiled += wk.spoil.iter().filter(|s| s.iter().any(|&x| x > 0.01)).count();
        // the north's year ends with its twelfth month's last week
        if x % 48 == 47 {
            for l in &wk.lost {
                let t: f64 = l.iter().sum();
                worst = worst.max(t);
                sum += t;
                years += 1;
                for k in 0..CAUSES {
                    causes[k] += l[k];
                }
            }
        }
    }
    let mean = sum / years as f64;
    assert!(mean > 0.003 && mean < 0.05, "the weather takes {:.1}% of a year's harvest on average", mean * 100.0);
    assert!(worst > 0.1, "in twenty years no region lost a tenth of a harvest ({:.1}%)", worst * 100.0);
    assert!(causes[DROUGHT] > 0.0 && causes[FRONT] > 0.0, "droughts and fronts both cost grain: {causes:?}");
    let _ = FLOOD;
    assert!(shut > 0 && spoiled > 0, "roads shut {shut} times, stores spoiled {spoiled}");
}

#[test]
fn a_game_replays_its_weather_and_an_old_map_has_none() {
    let seed = 6;
    let mut a = Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed);
    let mut b = Sim::new(generate_gen(seed, regions_of(PINNED), PINNED).unwrap(), seed);
    for y in 1..=3 {
        a.step(y);
        b.step(y);
    }
    assert!(!a.wx.systems.is_empty());
    assert_eq!(a.wx.at, b.wx.at);
    assert!(a.wx.grain.iter().zip(&b.wx.grain).all(|(x, y)| x.to_bits() == y.to_bits()));
    let ea: Vec<&str> = a.events.iter().filter(|e| e.kind == strata_sim::society::EventKind::Weather).map(|e| e.text.as_str()).collect();
    let eb: Vec<&str> = b.events.iter().filter(|e| e.kind == strata_sim::society::EventKind::Weather).map(|e| e.text.as_str()).collect();
    assert_eq!(ea, eb);
    // generator 1 has no ground, and no weather
    let mut old = Sim::new(generate_gen(seed, 24, 1).unwrap(), seed);
    old.step(1);
    assert!(!old.climate.on() && old.wx.grain.is_empty());
}
