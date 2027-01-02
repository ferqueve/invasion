-- Ejecutar DESPUÉS de 04_perfiles.sql. No modifica ranking ni partidas existentes.
CREATE TABLE IF NOT EXISTS invasion_mission_claims (
 player_hash TEXT NOT NULL CHECK(length(player_hash)=64),
 mission_id TEXT NOT NULL,
 period TEXT NOT NULL,
 xp INTEGER NOT NULL CHECK(xp BETWEEN 1 AND 1000),
 claimed_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 PRIMARY KEY(player_hash,mission_id,period)
);
CREATE INDEX IF NOT EXISTS idx_invasion_runs_daily
 ON invasion_profile_runs(player_hash,created_at);
CREATE INDEX IF NOT EXISTS idx_invasion_runs_victory
 ON invasion_profile_runs(player_hash,character,revived,health) WHERE victory=1;
-- A claim and the experience credit are one atomic SQLite operation.
CREATE TRIGGER IF NOT EXISTS invasion_mission_award
AFTER INSERT ON invasion_mission_claims BEGIN
 INSERT INTO invasion_profiles(player_hash,xp) VALUES(NEW.player_hash,NEW.xp)
 ON CONFLICT(player_hash) DO UPDATE SET xp=xp+excluded.xp,updated_at=CURRENT_TIMESTAMP;
END;
