-- Item 595: a column for the browser's random number. Run once on the live table, BEFORE deploying
-- the worker that writes it:
--   npx wrangler d1 execute strata-playlog --remote --file migrate-2.sql
-- Rows already there keep '' and read as before.
ALTER TABLE runs ADD COLUMN pid TEXT NOT NULL DEFAULT '';
CREATE INDEX IF NOT EXISTS runs_pid ON runs (pid);
