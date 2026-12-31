-- Run in the existing olimpo-db database. Safe to run more than once.
-- Existing scores and presence tables are not touched.
CREATE TABLE IF NOT EXISTS invasion_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  player_hash TEXT NOT NULL UNIQUE CHECK (length(player_hash) = 64),
  player TEXT NOT NULL,
  character TEXT NOT NULL CHECK (character IN ('Aster','Nerea')),
  score INTEGER NOT NULL CHECK (score BETWEEN 0 AND 1000000),
  level INTEGER NOT NULL CHECK (level BETWEEN 1 AND 5),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_invasion_records_ranking
ON invasion_records(score DESC, level DESC, id ASC);
