-- One row for each game played. `doc` is the log as the game sent it, after worker.js clean().
CREATE TABLE IF NOT EXISTS runs (
  id     TEXT PRIMARY KEY,   -- the run's random id, made by the game for that one game
  first  TEXT NOT NULL,      -- when the first log of the run arrived (UTC)
  upd    TEXT NOT NULL,      -- when the newest arrived
  v      TEXT, seed INTEGER, era INTEGER, y INTEGER, over INTEGER, nlines INTEGER,
  doc    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS runs_upd ON runs (upd);
