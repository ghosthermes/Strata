# The play log receiver

The copy of Strata played in the browser on itch.io sends a play log unless the player turns it
off (item 533). This folder is the whole receiving end: one Cloudflare Worker and one D1 table,
both inside Cloudflare's free plan. The game's side is `crates/cli/assets/page/08-playlog.js`.

## Deploy, once

Run these from this folder, signed in to the Cloudflare account that owns `blr-guardbot.workers.dev`.

```
npx wrangler login
npx wrangler d1 create strata-playlog
```

Copy the `database_id` it prints into `wrangler.toml`. Then:

```
npx wrangler d1 execute strata-playlog --remote --file schema.sql
openssl rand -hex 24 | npx wrangler secret put READ_KEY
npx wrangler deploy
```

Run the `openssl` line on its own first if you want to see the key; it is the only way to read
the logs, so keep it out of the repository. `wrangler deploy` prints the address. The game expects

```
https://strata-playlog.blr-guardbot.workers.dev/log
```

If the address printed differs, change `PLOG_URL` in `08-playlog.js` and the default in
`tools/playlog-read.js` to match, and the address in `tools/page/itchlog.js`.

## Check it

```
curl -s -X POST https://strata-playlog.blr-guardbot.workers.dev/log \
  -H 'origin: https://html-classic.itch.zone' \
  --data '{"id":"deploytest1","lines":["hello"]}'
STRATA_LOG_KEY=<the key> node ../playlog-read.js --remote
STRATA_LOG_KEY=<the key> node ../playlog-read.js --remote deploytest1
curl -s -X DELETE -H 'authorization: Bearer <the key>' https://strata-playlog.blr-guardbot.workers.dev/run/deploytest1
```

## Read the logs

```
STRATA_LOG_KEY=<the key> node tools/playlog-read.js --remote --since 2026-12-18
STRATA_LOG_KEY=<the key> node tools/playlog-read.js --remote <run id>
```

For a Claude session to read them, its environment needs the host
`strata-playlog.blr-guardbot.workers.dev` on its network allowlist and the key as the secret
`STRATA_LOG_KEY`.

## Update a receiver deployed before item 595

The browser's number needs one new column. Run the migration first, then deploy:

```
npx wrangler d1 execute strata-playlog --remote --file migrate-2.sql
npx wrangler deploy
```

Until this is done the old receiver keeps taking logs and drops the number, so nothing breaks.

## Who came back

```
STRATA_LOG_KEY=<the key> node tools/playlog-read.js --remote --players
```

## What it keeps

The document the game sent, cut down to the fields `clean()` names, and the time it arrived. It
does not read or store the caller's network address, user agent or referrer. A run is filed under
a random id the game makes for that one game. Since item 595 a log also carries a random number
kept in the player's browser, so two games from one browser can be told as one player's. It is not
derived from anything about the player, and the game deletes it when logs are turned off.

A player who asks for their logs to be removed gives the number shown when the mouse rests on
"send play logs" in the game's menu (it is gone from their browser once they turn logs off). Remove every run under it:

```
curl -s -X DELETE -H 'authorization: Bearer <the key>' https://strata-playlog.blr-guardbot.workers.dev/player/<number>
```

For a game from before the number, they give the seed and date; delete that run with the
`DELETE /run/<id>` line above.

## Turn it off

Set `LOGS = "off"` in `wrangler.toml` and deploy. The game gets a 410 and stops sending.

## Test

```
node tools/playlog-worker/test.js
node tools/page/itchlog.js      # the game's side, against a stand-in receiver
```
