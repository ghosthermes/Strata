-- Item 808: a column for the seconds each set of instruments was heard in a run. Run once on the
-- live table, BEFORE deploying the worker that writes it:
--   npx wrangler d1 execute strata-playlog --remote --file migrate-3.sql
-- Rows already there keep '' and are left out of the sums.
ALTER TABLE runs ADD COLUMN kits TEXT NOT NULL DEFAULT '';
