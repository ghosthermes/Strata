# Release kit

Everything needed to put a build on itch.io. Nothing here is game code; lane 4 ("Ship") owns
this folder.

- `itch/PAGE.md`: the store page, ready to paste, with the settings table and the AI disclosure.
- `itch/scan.sh`: runs `docs/voice-scan.py` over the page copy. Run it after any edit.
- `devlog/01-jonun-block.md`: the first dev post (item 449), one province's 180 years from world 7's chronicle, every quote checked.
- `PLAYTEST.md`: the stranger playtest kit (items 308, 360): who, what to send, seven questions.
- `../tools/promo/record.js`: one uncut take of a seeded world as .webm and .mp4 (item 447).
- `itch/package.sh`: makes `out/itch/strata-web-<version>.zip` (browser embed) and
  `out/itch/strata-offline-<version>.html` (the download) from `docs/index.html`.

## What needs Raven's hands (about 40 minutes in all)

1. Make or sign in to an itch.io account, and set up payouts (Settings, Payouts: PayPal or
   Stripe; itch asks for tax information before the first payout).
2. Create the project (Dashboard, Create new project) and paste the settings and body from
   `itch/PAGE.md`. Keep it a draft, or "Restricted" with a secret link for the stranger playtest.
3. Upload the two files from `package.sh` and the cover (630 x 500) and screenshots from
   `/mnt/project-files/strata/promo/release/` once they exist.
4. On release day, set it Public, then post once a day for a week (the plan doc lists where).

## Order on release day

1. The release candidate is merged and `docs/index.html` is rebuilt at its 0.x version.
2. `sh release/itch/package.sh`, then upload both files and remove the candidate's.
3. Tag it in git (`v0.<minor>.0-ea`). `v1.0.0` waits until every 1.0 goal is met.
