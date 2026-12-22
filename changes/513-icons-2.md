### 513 Icons, second set: goods, classes and levers. 525 What a good is made from and goes into

- Twenty-nine more pixel marks on the 11 by 11 grid: six goods (fuel, ore, cloth, arms, luxuries, data; grain and tools reuse the figures' marks), the ten classes (lords a crown, peasants a hayfork, traders scales, capital a top hat, petty owners a stall, proletariat a cog, unwaged a hearth, commoners heads together, cadre a star, landlords a key) and the levers (Tribute, Retainers, Relief, Wage pressure, Reinvestment, Security, Quotas, Investment, Plan investment, Working hours, Equality, Take, Pace of work).
- The goods' marks stand wherever a good was shown by a type-face sign: the market's table, the works shop, the product window and the trade view's picker.
- 525 (asked for in the first comment on the itch page): a good's tooltip now says what it is made from and what it goes into, with the goods in those lines opening their own tooltips. Tools and arms are made from ore and fuel; the tooltips of tools and fuel give what a works draws by method, in the engine's own figures.
- For the pages: `goodIcon(g)`, `classIcon(c)`, `leverIcon(name)` return a mark or nothing; `chainMarks(g)` is a good's chain as one small row of marks. The class and lever marks and the row of marks are drawn and tested but not yet placed on the pages.
- Test `tools/page/icons.js` (24 checks).
