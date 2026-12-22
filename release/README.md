# Release kit

Everything needed to put a build on itch.io. Nothing here is game code; lane 4 ("Ship") owns
this folder.

- `../docs/RUNNING-ALONE.md`: every release job as short steps, for running Strata without an assistant.
- `promo-kit/JANUARY.md`: the four January posts, their images and the posting order.
- `itch/PAGE.md`: the store page, ready to paste, with the settings table and the AI disclosure.
- `itch/scan.sh`: runs `docs/voice-scan.py` over the page copy. Run it after any edit.
- `devlog/01-jonun-block.md`: the first dev post (item 449), one province's 180 years from world 7's chronicle, every quote checked.
- `PLAYTEST.md`: the stranger playtest kit (items 308, 360): who, what to send, seven questions.
- `../tools/promo/record.js`: one uncut take of a seeded world as .webm and .mp4 (item 447).
- `itch/package.sh`: makes `out/itch/strata-web-<version>.zip` (browser embed) and
  `out/itch/strata-offline-<version>.html` (the download) from `docs/index.html`.
- `../.github/workflows/itch.yml`: packages `docs/index.html` and pushes it to itch.io with
  butler, as two channels (`html` for the browser, `offline` for the download), stamped with
  the game's version. It runs only from the Actions tab ("itch", Run workflow); a merge never
  pushes. Tick "dry run" to see what would change without pushing.

## What needs Raven's hands (about 40 minutes in all)

1. Make or sign in to an itch.io account, and set up payouts (Settings, Payouts: PayPal or
   Stripe; itch asks for tax information before the first payout).
2. Create the project (Dashboard, Create new project) and paste the settings and body from
   `itch/PAGE.md`. Keep it a draft, or "Restricted" with a secret link for the stranger playtest.
3. Connect the page to butler, once (about 5 minutes):
   - Create the page first and leave it a Draft: Kind of project = HTML. butler can only push
     to a page that exists.
   - Get an API key at https://itch.io/user/settings/api-keys (Generate new API key).
   - On GitHub, Strata, Settings, Secrets and variables, Actions: add the secret
     `BUTLER_API_KEY` (the key), and under Variables add `ITCH_GAME` = `user/game` from the
     page's address (`user.itch.io/game`).
   - Run the "itch" workflow once from the Actions tab. Pushing to a Draft page shows nothing
     to anyone. Then, on the page's Edit screen, tick "This file will be played in the browser"
     on the `html` upload and set the embed size. Later pushes keep both settings.
4. Upload the cover (630 x 500) and screenshots from `/mnt/project-files/strata/promo/release/`
   once they exist.
5. On release day, set it Public, then post once a day for a week (the plan doc lists where).

## Order on release day

1. The release candidate is merged and `docs/index.html` is rebuilt at its 0.x version.
2. Run the "itch" workflow (Actions tab). It packages and pushes both channels; the uploads
   on the page are replaced in place.
   **While Actions is out of minutes (to about 1 January 2027), upload by hand instead:**
   `sh release/itch/package.sh` (or take the two files the release thread posts), then on
   the page's Edit game screen, Uploads: on the `html` upload choose Replace and pick
   `strata-web-<version>.zip`; on the `offline` upload choose Replace and pick
   `strata-offline-<version>.html`. Replacing keeps "played in the browser" ticked. Save.
3. Tag it in git (`v0.<minor>.0-ea`). `v1.0.0` waits until every 1.0 goal is met.
