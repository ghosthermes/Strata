# 1000 to 1006: engine faults from the playtest of 24 December

For the first patch after Wuliuan. The words on the page change; no world, map print, checksum,
save or pinned figure does. Nothing needs re-pinning. (1005 and 1006 are measured here and not built.)

- 1000, names. Two parts of a name could meet on the same letter three times over ("Haaair").
  No name now writes a letter more than twice running. The rolls and the world's print are taken from the
  word as it was, so old saves open on the same map with the name mended, the story so far included.
- 1001, a movement's Support counted people it had no part in. Fixed on the page in PR 213.
- 1002, a commune voting an arms levy was filed as war news, though no war was on. It has a kind of its
  own (`EventKind::Ringed`, 24 on the page): banner "Arms levy", the warning sound, and in your own
  legends when it stands in your land or names your realm. It never stops the clock. (985 to 988 said that
  your own commune ringed still stopped it. It did not: the line names the region and the realm around
  it, and the test looked for your realm's name.)
- 1003, a crisis settled before the shooting was told twice, once as "backed down … without a shot
  fired" and once as peace "after some weeks of war". It is one line now, filed under Peace.

## 1004: questions that come back under a Directorate (measured, nothing built)

`cargo run --release --example repeats`: 16 reigns, 996 years. 17.5 questions a century, 53% of
them already asked in the same reign, none more than four times in one. The commonest: The plan
was missed 4.3 a century, Pamphlets 4.0, Lists on your desk 3.5, Arrivals at the gates 3.4.
An answer stands 20 years and is then asked again, and a Directorate has few questions of its own.
PR 137's two new questions and its words for a returning question help; the rate stays 53%. Picking
questions another way would change played games, so it belongs in an Update.

## 1005: want at 80% and over for 150 years (measured, nothing built)

`cargo run --release --example want [worlds] [years]`; `LEVERS=1` holds every lever at the top.

- Played with the usual levers it does not happen: Directorate land over 150 years in 8 worlds
  stands at 80% want or more in 20.5% of its years, 9 years at the longest.
- With one lever at the top it does, and the ruler gains by it. Mean over 8 seats, 150 years:

| Order | Levers | Years at 80% want or more | Mean reign | Held all 150 years |
|---|---|---|---|---|
| Councils | usual | 3% | 72 | 1 of 8 |
| Councils | plan investment at the top | 83% | 95 | 3 of 8 |
| Councils | all at the top | 81% | 122 | 5 of 8 |
| Directorate | usual | 20% | 89 | 3 of 8 |
| Directorate | security at the top | 67% | 101 | 4 of 8 |

- Want also jumps 23 points from one year to the next under a Directorate (councils 3, capital 13 to
  15). Pay sits close to the line, so a small move in pay carries most of the class across it.

Any cure changes the rules of a reign, so it waits for Ghosthermes.

## 1006: movements left without a class (measured, held)

A movement keeps the class it began with. When its region changes order that class is gone: "the
commoners'" society goes on under capital, where there are no commoners. Everything the engine asks
of that class then finds no one. Its people read as hardly organised, so it gathers slowly, and what it
wins teaches nobody. In 14 worlds over 300 years this was 17% of movements at any time; in the
player's realm 24%, and nearly half of the years with a movement at home had one.

The cure hands the movement to the class that does the same work in the new order. It moves every
world and every save, so it waits for an Update and a re-pin. With it, councils hold 12% of the map in
years 240 to 300 where they held 7%, a Directorate 44% where it held 49%, and two more figures leave
their bands (median organisation under councils 0.91 and 0.92, against 0.90).
