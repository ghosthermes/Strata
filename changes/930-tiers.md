- **Who runs it:** the Realm page's Provinces box now says who holds each region's offices. Every region has a local body, and every region but the seat a provincial government. Each belongs to the class strong enough there to hold it: green for the class the order belongs to, yellow for another class, red for the class the order lives on. The box stands for a realm of one region too, and a region's own page carries the same line (item 930, slice 1).
- **Kept at home:** the offices keep part of what their region pays, 15% by law and more where their holders are organised and the seat's reach is short. It never arrives in your treasury. Owners add it to their income, the ruled share it as food and relief, and the holders organise on it. Each row gives the share and what it cost last year, and on hover the figures that move it (item 930, slice 2).
- **Who holds the offices counts:** laws the holders oppose are obeyed less, force costs more where the ruled hold them, and a province run by your own class is easier to hold in a rising (item 930, slice 2).
- **Who runs the localities:** a new law question in all four orders, two answers each. Hold the offices from the centre and a region may keep 5% of its take, at the cost of an intellectual in every region: King's officers, Appointed prefects, Plenipotentiaries of the bureau, One plan, one office. Let them go and it may keep 30%: Charters of liberties, Elected councils, Regional economic councils, All power to the assemblies. The law's window shows what it would do to your treasury before you bring the bill (item 930, slice 3).
- **Charters and the two powers:** a charter granted to a rising province now lasts for as long as you hold it, and when the ruled win a local body you are asked whether to recognise it, dissolve it or wait (item 930, slice 4).
- A game saved before this plays on under its old rules. The figures are `tier_*` on the balance sheet.

Measured on 40 worlds, 150 years from year 160, with items 1005, 1006, 1098 and the reign arc in
(`topped 40 150`; mean reign in years; the first column is PR 250's reading):

| order | levers | tiers off | tiers on |
|---|---|---|---|
| councils | usual | 66 | 70 |
| councils | Plan investment at the top | 35 | 41 |
| councils | every lever at the top | 49 | 68 |
| Directorate | usual | 98 | 89 |
| Directorate | Security at the top | 82 | 69 |

Starving the people still does not pay (item 1005). `tier_org` holds that: at 0.5, councils with
every lever at the top stood 80 years against 57.

With every `tier_*` figure at nought the unplayed table matched its pinned copy to the byte. With
them on it is pinned again, 2 figures outside their bands, as before.

Three thin options read again on the bite gate and strengthened, each by its figure on the sheet:
Closed borders under capital (`closed_borders_tools` -0.3 to -0.36, 8% to 15%) and Binding plan
(`binding_plan_tools`, new, 0.14 to 0.18, 10% to 12%). Setting newcomers to work takes less from the wage
(`arrivals_work_wage` -0.08 to -0.04, 11%); that answer moves no unplayed world.

**Slice 3, measured** (bite gate, the outcome each answer moves most; the aim is 15%): King's officers
39%, Charters of liberties 15%, Appointed prefects 15%, Elected councils 20%, Plenipotentiaries 15%,
Regional economic councils 15%, One plan, one office 16%, All power to the assemblies 19%. The kept
share alone moved six of them 2% to 9%, so those six also carry effects on plant, capacity and
organisation, as the other laws do. None pushes unrest or clarity.

With the law in, `topped 40 150` reads: councils usual 68, Plan investment at the top 43, every
lever 53; Directorate usual 85, Security 68, every lever 50. The table is pinned again, 1 figure
outside its band. Realms nobody plays pass Charters of liberties, One plan, one office and
Plenipotentiaries by themselves. Capital's owners would like prefects no more than a free press:
at 0.8 five realms in six passed them and the councils' organisation left its band, so 0.7. With
`tier_law` at nought the table matches slice 2's to the byte.

**Slice 4: charters that last, and the two powers.** "Grant them a charter", the terms offered to a
province that rises, now lasts: the province may keep 30% of its take whatever the realm's law says,
for as long as it is the realm's. If it leaves, a year of what its offices kept and its own guard go
with it. Where the ruled have won a local body and hold no charter for it, a question is asked:
recognise it (a charter), dissolve it (closed to the ruled for ten years), or wait. The Provinces box
shows "chartered" and "shut to the ruled", with the years left, and "The ruled hold a local body" is
among the alerts. A game saved before this is played on without (`tier_charter`).

Bite gate, the outcome each answer moves most: Recognise it 39%, Dissolve it 87%. The answers to a
rising keep their place far above the gate. Unplayed worlds are asked nothing, so the table is the
one pinned for slice 3. `topped 40 150` for the Directorate: usual 86, Security 71, every lever 66, so
a starved realm still falls sooner than one ruled with the usual levers. `tools/page/twopowers.js` plays both answers on the built page.

**Found on the way:** a great question put to the player as they press play, because another stop came
first the same day, was not counted among the year's two stops, so a peace could make a third
(era 240, world 101, year 255). It counts now (`play` in 17-cards.js). `tools/page/localities.js`
reads the law's window; `enclosure.rs` allows for a region that passes to its lords and back in a year.
